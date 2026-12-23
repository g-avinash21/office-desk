package main

// The Tally engine: every question of the four desks to TallyPrime goes through here.
//
//   - One question at a time for each Tally. The same question from two windows is asked once.
//   - A question whose window was closed is dropped before it reaches Tally.
//   - After a heavy question Tally gets a short rest, so the person working in it is not held up.
//   - When Tally stops answering, the next question first knocks; nothing piles up on a busy Tally.
//   - An answer with vouchers is kept on this PC and used again only when it is PROVED to be still right:
//     Tally is asked for the id and version of every voucher the question covers (a few numbers each), and for its counter of
//     ledgers and other masters. A voucher added, altered or deleted changes that list. A deleted voucher does not move Tally's
//     own counters, so the counters alone are never trusted.
//   - It checks itself: an answer is kept only if it holds as many vouchers as the list; and used answers are compared with a
//     full fresh reading, the first eight times after Desk starts and every 25th use of each. One difference, and the engine stops reusing until Desk is started again.
//
// Methods learnt from: tally-database-loader (Dhananjay Gokhale, MIT) for ids and versions, TallyConnector for the master counter,
// golang/sync singleflight and golang/groupcache for asking once, sony/gobreaker for knocking first, gregjones/httpcache for
// validating before use. The code here is our own.

import (
	"bytes"
	"context"
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"errors"
	"io"
	"net/http"
	"os"
	"path/filepath"
	"regexp"
	"sort"
	"strings"
	"sync"
	"time"
)

type answer struct {
	b  []byte // as Tally wrote it
	ct string
}

// ---------- one at a time ----------
type line struct {
	turn chan struct{}
	mu   sync.Mutex
	slow time.Time // when Tally last failed to answer in time
	name string    // the company last seen
	free time.Time // Tally is left alone until then, so its own screen stays quick
}

var (
	linesMu sync.Mutex
	lines   = map[string]*line{}
	errBusy = errors.New("TallyPrime is busy and does not answer. Wait until it is free, then try again")
)

func lineOf(port string) *line {
	linesMu.Lock()
	defer linesMu.Unlock()
	l := lines[port]
	if l == nil {
		l = &line{turn: make(chan struct{}, 1)}
		lines[port] = l
	}
	return l
}

func post(port string, body []byte, wait time.Duration) (answer, error) {
	c := *tallyWeb
	c.Timeout = wait
	r, err := c.Post(tallyBase+port, "text/xml; charset=utf-8", bytes.NewReader(body))
	if err != nil {
		return answer{}, err
	}
	defer r.Body.Close()
	b, err := io.ReadAll(r.Body)
	return answer{b, r.Header.Get("Content-Type")}, err
}

func late(err error) bool {
	var t interface{ Timeout() bool }
	return errors.As(err, &t) && t.Timeout()
}

func ask(ctx context.Context, port string, body []byte, wait time.Duration) (answer, error) {
	l := lineOf(port)
	select {
	case l.turn <- struct{}{}:
	case <-ctx.Done():
		return answer{}, ctx.Err()
	}
	defer func() { <-l.turn }()
	if ctx.Err() != nil {
		return answer{}, ctx.Err()
	}
	l.mu.Lock()
	slow := !l.slow.IsZero() && time.Since(l.slow) < 5*time.Minute
	l.mu.Unlock()
	if slow { // knock first
		if _, err := post(port, []byte(askCompany), 6*time.Second); err != nil {
			if late(err) {
				return answer{}, errBusy
			}
			return answer{}, err
		}
	}
	l.mu.Lock()
	rest := time.Until(l.free)
	l.mu.Unlock()
	if rest > 0 {
		select {
		case <-time.After(rest):
		case <-ctx.Done():
			return answer{}, ctx.Err()
		}
	}
	began := time.Now()
	a, err := post(port, body, wait)
	l.mu.Lock()
	if took := time.Since(began); took > 800*time.Millisecond { // after a heavy question a pause of a quarter of its time, 1.5 seconds at most
		l.free = time.Now().Add(min(took/4, 1500*time.Millisecond))
	}
	if err != nil && late(err) && wait >= 30*time.Second {
		l.slow = time.Now()
	} else if err == nil {
		l.slow = time.Time{}
	}
	l.mu.Unlock()
	return a, err
}

// ---------- which questions can be proved ----------
var (
	eExport  = regexp.MustCompile(`(?i)<TALLYREQUEST>\s*Export(\s+Data)?\s*</TALLYREQUEST>`)
	eReq     = regexp.MustCompile(`(?i)<\s*TALLYREQUEST`)
	eUnsafe  = regexp.MustCompile(`(?i)<\s*(TALLYMESSAGE|IMPORTDATA|REQUESTDATA|FUNCTION|ACTIONS?|WALK|SOURCECOLLECTION|COLLECTIONS|COMPUTE|AGGRCOMPUTE|CHILDOF|BELONGSTO|OBJECTS?)\b|\bACTION\s*=|Balance|##SV(CurrentDate|FromDate|ToDate)|\$\$(MachineDate|SysInfo)|<TYPE>\s*(Function|Action|TDLAction)`)
	eColl    = regexp.MustCompile(`(?is)<COLLECTION\b([^>]*)>(.*?)</COLLECTION>`)
	eCollAny = regexp.MustCompile(`(?i)<COLLECTION\b`)
	eName    = regexp.MustCompile(`(?i)\bNAME\s*=\s*"([^"]+)"`)
	eVch     = regexp.MustCompile(`(?i)<TYPE>\s*Vouchers?\s*</TYPE>`)
	eTypes   = regexp.MustCompile(`(?i)<TYPE>`)
	eFilter  = regexp.MustCompile(`(?is)<FILTERS?>.*?</FILTERS?>`)
	eSystem  = regexp.MustCompile(`(?is)<SYSTEM\b[^>]*>.*?</SYSTEM>`)
	eStatic  = regexp.MustCompile(`(?is)<STATICVARIABLES>(.*?)</STATICVARIABLES>`)
	eFormat  = regexp.MustCompile(`(?is)<SVEXPORTFORMAT>.*?</SVEXPORTFORMAT>`)
	eRow     = regexp.MustCompile(`(?is)<DKID>\s*([\d,]+)\s*</DKID>\s*<DKVER>\s*([\d,]+)\s*</DKVER>`)
	eMst     = regexp.MustCompile(`(?i)<ALTMSTID[^>]*>\s*(\d+)`)
	eCo      = regexp.MustCompile(`(?i)<COMPANY\b[^>]*\bNAME="([^"]*)"`)
	eRowTag  = regexp.MustCompile(`(?i)<VOUCHER\b`)
	eFail    = regexp.MustCompile(`(?i)<LINEERROR>|<STATUS>\s*0\s*</STATUS>|Unknown Request`)
)

func isRead(x string) bool {
	return len(eReq.FindAllString(x, 3)) == 1 && len(eExport.FindAllString(x, 3)) == 1 && !strings.Contains(strings.ToUpper(x), "<TALLYMESSAGE")
}

// proofOf writes the two small questions that prove an answer: the same collection of vouchers, with the same dates (or the same want
// of dates) and the same filters, but only ids and versions; and the master counter of the same company. ok is false when the question is of another kind.
func proofOf(x string) (list, masters string, ok bool) {
	if !isRead(x) || eUnsafe.MatchString(x) || len(eCollAny.FindAllString(x, 3)) != 1 {
		return
	}
	c := eColl.FindStringSubmatch(x)
	st := eStatic.FindStringSubmatch(x)
	if c == nil || st == nil || !eVch.MatchString(c[2]) || len(eTypes.FindAllString(c[2], 3)) != 1 || eName.FindStringSubmatch(c[1]) == nil {
		return
	}
	sv := eFormat.ReplaceAllString(st[1], "")
	sys := strings.Join(eSystem.FindAllString(x, -1), "")
	head := func(kind, id, format string) string {
		return `<ENVELOPE><HEADER><VERSION>1</VERSION><TALLYREQUEST>Export</TALLYREQUEST><TYPE>` + kind + `</TYPE><ID>` + id + `</ID></HEADER><BODY><DESC><STATICVARIABLES><SVEXPORTFORMAT>` + format + `</SVEXPORTFORMAT>` + sv + `</STATICVARIABLES><TDL><TDLMESSAGE>`
	}
	const tail = `</TDLMESSAGE></TDL></DESC></BODY></ENVELOPE>`
	list = head("Data", "DKProof", "XML (Data Interchange)") +
		`<REPORT NAME="DKProof"><FORMS>DKForm</FORMS></REPORT><FORM NAME="DKForm"><PARTS>DKPart</PARTS></FORM>` +
		`<PART NAME="DKPart"><LINES>DKLine</LINES><REPEAT>DKLine : DKVch</REPEAT><SCROLLED>Vertical</SCROLLED></PART>` +
		`<LINE NAME="DKLine"><FIELDS>DKFid,DKFver</FIELDS></LINE>` +
		`<FIELD NAME="DKFid"><SET>$$String:$MasterID</SET><XMLTAG>DKID</XMLTAG></FIELD><FIELD NAME="DKFver"><SET>$$String:$AlterID</SET><XMLTAG>DKVER</XMLTAG></FIELD>` +
		`<COLLECTION NAME="DKVch"><TYPE>Voucher</TYPE><FETCH>MasterID,AlterID,Date</FETCH>` + strings.Join(eFilter.FindAllString(c[2], -1), "") + `</COLLECTION>` + sys + tail
	masters = head("Collection", "DKAlt", "$$SysName:XML") +
		`<COLLECTION NAME="DKAlt" ISMODIFY="No"><TYPE>Company</TYPE><FETCH>Name,AltMstId</FETCH><FILTER>DKCur</FILTER></COLLECTION><SYSTEM TYPE="Formulae" NAME="DKCur">$$IsEqual:##SVCurrentCompany:$Name</SYSTEM>` + tail
	return list, masters, true
}

type proof struct {
	Sum string `json:"sum"` // fingerprint of company, master counter and every id with its version
	N   int    `json:"n"`   // vouchers
}

func takeProof(ctx context.Context, port, list, masters string) (p proof, ok bool) {
	m, err := ask(ctx, port, []byte(masters), 30*time.Second)
	if err != nil {
		return
	}
	mt := string(text(m.b, m.ct))
	id, co := eMst.FindStringSubmatch(mt), eCo.FindAllStringSubmatch(mt, 3)
	if id == nil || len(co) != 1 {
		return
	}
	a, err := ask(ctx, port, []byte(list), 60*time.Second)
	if err != nil {
		return
	}
	lt := text(a.b, a.ct)
	if eFail.Match(lt) {
		return
	}
	rows := eRow.FindAllSubmatch(lt, -1)
	if len(rows) != len(regexp.MustCompile(`(?i)<DKID>`).FindAll(lt, -1)) { // a row that could not be read
		return
	}
	h := sha256.New()
	io.WriteString(h, co[0][1]+"\n"+id[1]+"\n")
	for _, r := range rows {
		h.Write(r[1])
		h.Write([]byte{' '})
		h.Write(r[2])
		h.Write([]byte{'\n'})
	}
	return proof{hex.EncodeToString(h.Sum(nil)), len(rows)}, true
}

// vouchersIn counts the vouchers of an answer: a VOUCHER each, or a VS or F01 mark each in the light reports of Office Desk and GSTR-9 Desk
func vouchersIn(t []byte) int {
	for _, mark := range []string{"<VS>", "<F01>V</F01>", "<F01>"} {
		if n := bytes.Count(t, []byte(mark)); n > 0 {
			return n
		}
	}
	return len(eRowTag.FindAll(t, -1))
}

// ---------- kept answers ----------
type kept1 struct {
	Proof proof  `json:"proof"`
	CT    string `json:"ct"`
	Took  int64  `json:"took"` // milliseconds the full reading took
	Uses  int    `json:"uses"`
}

const keepBytes, keepDays = 300 << 20, 45

var eng struct {
	sync.Mutex
	off                         bool // a used answer once differed from a fresh one
	proofMS, readMS             map[string]int64
	uses                        map[string]int
	failed                      map[string]int // proofs in a row that Tally could not give, for each port
	again                       map[string]time.Time
	asked, shared, used, checks int
	saved                       int64
}

func engDir() string { return filepath.Join(dataDir(), "engine") }

func load1(k string) (r kept1, a answer, ok bool) {
	b, err := os.ReadFile(filepath.Join(engDir(), k+".gz"))
	if err != nil {
		return
	}
	if b, err = gunzip(b); err != nil {
		return
	}
	i := bytes.IndexByte(b, '\n')
	if i < 0 || json.Unmarshal(b[:i], &r) != nil {
		return
	}
	return r, answer{b[i+1:], r.CT}, true
}

func save1(k string, r kept1, a answer) {
	if len(a.b) > 60<<20 {
		return
	}
	r.CT = a.ct
	h, _ := json.Marshal(r)
	f := filepath.Join(engDir(), k+".gz")
	os.MkdirAll(engDir(), 0o700)
	if os.WriteFile(f+".new", gz(append(append(h, '\n'), a.b...)), 0o600) == nil {
		os.Rename(f+".new", f)
	}
}

// trimKept: answers not used for long go first, and the folder stays small
func trimKept() {
	d, _ := os.ReadDir(engDir())
	type f struct {
		n string
		s int64
		t time.Time
	}
	var l []f
	var sum int64
	for _, e := range d {
		i, err := e.Info()
		if err != nil {
			continue
		}
		if time.Since(i.ModTime()) > keepDays*24*time.Hour || strings.HasSuffix(e.Name(), ".new") {
			os.Remove(filepath.Join(engDir(), e.Name()))
			continue
		}
		l = append(l, f{e.Name(), i.Size(), i.ModTime()})
		sum += i.Size()
	}
	sort.Slice(l, func(i, j int) bool { return l[i].t.Before(l[j].t) })
	for _, x := range l {
		if sum <= keepBytes {
			return
		}
		os.Remove(filepath.Join(engDir(), x.n))
		sum -= x.s
	}
}

// ---------- the question itself ----------
type flight struct {
	done chan struct{}
	a    answer
	err  error
}

var (
	flyMu sync.Mutex
	fly   = map[string]*flight{}
)

func askTally(port string, body []byte, wait time.Duration) ([]byte, string, error) {
	return askFor(context.Background(), port, body, wait)
}

func askFor(ctx context.Context, port string, body []byte, wait time.Duration) ([]byte, string, error) {
	x := string(body)
	if !isRead(x) { // a push, or anything that is not a plain reading: always by itself, never twice
		a, err := ask(ctx, port, body, wait)
		return a.b, a.ct, err
	}
	h := sha256.Sum256([]byte(port + "\n" + x))
	k := hex.EncodeToString(h[:16])
	for {
		flyMu.Lock()
		f := fly[k]
		if f == nil {
			f = &flight{done: make(chan struct{})}
			fly[k] = f
			flyMu.Unlock()
			f.a, f.err = read(ctx, port, k, body, wait)
			flyMu.Lock()
			delete(fly, k)
			flyMu.Unlock()
			close(f.done)
			return f.a.b, f.a.ct, f.err
		}
		flyMu.Unlock()
		select {
		case <-f.done:
			if errors.Is(f.err, context.Canceled) && ctx.Err() == nil { // the other window was closed: ask ourselves
				continue
			}
			eng.Lock()
			eng.shared++
			eng.Unlock()
			return f.a.b, f.a.ct, f.err
		case <-ctx.Done():
			return nil, "", ctx.Err()
		}
	}
}

func read(ctx context.Context, port, k string, body []byte, wait time.Duration) (answer, error) {
	fresh := func() (answer, int64, error) {
		t := time.Now()
		a, err := ask(ctx, port, body, wait)
		ms := time.Since(t).Milliseconds()
		eng.Lock()
		eng.asked++
		eng.Unlock()
		return a, ms, err
	}
	list, masters, can := proofOf(string(body))
	eng.Lock()
	// when proving costs more than half of reading, reading is the better way
	if eng.off || time.Now().Before(eng.again[port]) || eng.readMS[port] > 2000 && eng.proofMS[port]*2 > eng.readMS[port] {
		can = false
	}
	eng.Unlock()
	if !can {
		a, _, err := fresh()
		return a, err
	}
	t := time.Now()
	p, ok := takeProof(ctx, port, list, masters) // before the reading: a change in between shows next time
	pms := time.Since(t).Milliseconds()
	proved(port, ok)
	if !ok {
		a, _, err := fresh()
		return a, err
	}
	r, old, have := load1(k)
	have = have && r.Proof == p
	if have {
		r.Uses = countUse(k, r.Uses)
		eng.Lock()
		sure := eng.checks >= 8 && r.Uses%25 != 0
		eng.Unlock()
		if sure {
			eng.Lock()
			eng.used++
			eng.saved += max(0, r.Took-pms)
			eng.Unlock()
			if r.Uses%5 == 0 {
				save1(k, r, old)
			}
			return old, nil
		}
	}
	a, ms, err := fresh()
	if err != nil {
		return a, err
	}
	plain := text(a.b, a.ct)
	if have {
		p2, ok := takeProof(ctx, port, list, masters)
		same := bytes.Equal(plain, text(old.b, old.ct))
		eng.Lock()
		eng.checks++
		if !same && ok && p2 == p { // nothing changed in Tally, yet the answers differ: not to be trusted
			eng.off = true
		}
		off := eng.off
		eng.Unlock()
		if off {
			os.RemoveAll(engDir())
			return a, nil
		}
		if !same {
			return a, nil
		}
	}
	eng.Lock()
	if eng.readMS == nil {
		eng.readMS, eng.proofMS = map[string]int64{}, map[string]int64{}
	}
	eng.readMS[port] += ms
	eng.proofMS[port] += pms
	eng.Unlock()
	if !eFail.Match(plain) && vouchersIn(plain) == p.N {
		uses := 0
		if have {
			uses = r.Uses
		}
		save1(k, kept1{Proof: p, Took: ms, Uses: uses}, a)
	}
	return a, nil
}

// proved: a Tally that does not give the proof three times in a row is not asked for it again for an hour
func proved(port string, ok bool) {
	eng.Lock()
	defer eng.Unlock()
	if eng.failed == nil {
		eng.failed, eng.again = map[string]int{}, map[string]time.Time{}
	}
	if ok {
		eng.failed[port] = 0
	} else if eng.failed[port]++; eng.failed[port] >= 3 {
		eng.failed[port], eng.again[port] = 0, time.Now().Add(time.Hour)
	}
}

// countUse: how often a kept answer was wanted, over all runs of Desk (written down with every fifth use)
func countUse(k string, kept int) int {
	eng.Lock()
	defer eng.Unlock()
	if eng.uses == nil {
		eng.uses = map[string]int{}
	}
	eng.uses[k] = max(eng.uses[k], kept) + 1
	return eng.uses[k]
}

// engineState: figures for whoever wants to see what the engine does (nothing of a client is in it)
func engineState(w http.ResponseWriter) {
	eng.Lock()
	defer eng.Unlock()
	sendJSON(w, 200, map[string]any{"on": !eng.off, "asked": eng.asked, "asked_once_for_two": eng.shared, "used_again": eng.used, "checked_in_full": eng.checks, "seconds_saved": eng.saved / 1000})
}
