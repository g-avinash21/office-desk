package main

import (
	"context"
	"fmt"
	"io"
	"math/rand"
	"net/http"
	"net/http/httptest"
	"os"
	"regexp"
	"strings"
	"sync"
	"sync/atomic"
	"testing"
	"time"
)

// a stand-in for TallyPrime, with its habits: altering moves the counter, deleting does not
type mockVch struct {
	id, ver, day int
	text         string
}
type mockTally struct {
	mu                    sync.Mutex
	v                     []mockVch
	ver, mst              int
	full, lists           atomic.Int32
	wrong, noProof, quiet bool
	wait                  time.Duration
	now, most             atomic.Int32
}

var dayRe = regexp.MustCompile(`DAYS (\d+) (\d+)`)

func (m *mockTally) answer(q string) string {
	m.mu.Lock()
	defer m.mu.Unlock()
	if strings.Contains(q, "<TYPE>Company</TYPE>") {
		return fmt.Sprintf(`<ENVELOPE><COMPANY NAME="A &amp; B"><ALTMSTID TYPE="Number"> %d</ALTMSTID></COMPANY></ENVELOPE>`, m.mst)
	}
	if strings.Contains(q, "PARAM>##SVCurrentCompany") {
		return `<RESULT TYPE="String">A &amp; B</RESULT>`
	}
	var a, b int
	d := dayRe.FindStringSubmatch(q)
	if d != nil {
		fmt.Sscan(d[1]+" "+d[2], &a, &b)
	}
	s := "<ENVELOPE>"
	proof := strings.Contains(q, "DKProof")
	if proof {
		m.lists.Add(1)
		if m.noProof {
			return "<ENVELOPE><LINEERROR>x</LINEERROR></ENVELOPE>"
		}
	} else {
		m.full.Add(1)
	}
	for _, v := range m.v {
		if v.day < a || v.day > b {
			continue
		}
		if proof {
			s += fmt.Sprintf("<DKID>%d</DKID><DKVER>%d</DKVER>", v.id, v.ver)
		} else {
			s += "<VS>1</VS><V00>" + v.text + "</V00>"
		}
	}
	return s + "</ENVELOPE>"
}

func question(a, b int) string {
	return fmt.Sprintf(`<ENVELOPE><HEADER><VERSION>1</VERSION><TALLYREQUEST>Export</TALLYREQUEST><TYPE>Data</TYPE><ID>TDFlatV</ID></HEADER><BODY><DESC><STATICVARIABLES><SVEXPORTFORMAT>XML (Data Interchange)</SVEXPORTFORMAT><SVFROMDATE>1-Apr-2026</SVFROMDATE><SVTODATE>30-Apr-2026</SVTODATE></STATICVARIABLES><TDL><TDLMESSAGE><REPORT NAME="TDFlatV"><FORMS>F</FORMS></REPORT><COLLECTION NAME="TDFlatC"><TYPE>Voucher</TYPE><FETCH>Date</FETCH><FILTER>In</FILTER></COLLECTION><SYSTEM TYPE="Formulae" NAME="In">DAYS %d %d</SYSTEM></TDLMESSAGE></TDL></DESC></BODY></ENVELOPE>`, a, b)
}

func mock(t *testing.T) *mockTally {
	m := &mockTally{ver: 100, mst: 7}
	f := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		n := m.now.Add(1)
		defer m.now.Add(-1)
		if n > m.most.Load() {
			m.most.Store(n)
		}
		b, _ := io.ReadAll(r.Body)
		time.Sleep(m.wait)
		io.WriteString(w, m.answer(string(b)))
	}))
	old := tallyBase
	tallyBase = f.URL + "/"
	t.Setenv("DESK_DIR", t.TempDir())
	eng.Lock()
	eng.off, eng.asked, eng.shared, eng.used, eng.checks, eng.saved = false, 0, 0, 0, 0, 0
	eng.readMS, eng.proofMS, eng.uses, eng.failed, eng.again = nil, nil, nil, nil, nil
	eng.Unlock()
	t.Cleanup(func() { tallyBase = old; f.Close() })
	return m
}

// 3000 random steps: whatever happens in Tally, the engine's answer must always be the one Tally would give now
func TestEngineNeverStale(t *testing.T) {
	m := mock(t)
	r := rand.New(rand.NewSource(43))
	id := 0
	add := func() {
		id++
		m.ver++
		m.v = append(m.v, mockVch{id, m.ver, r.Intn(30), fmt.Sprint("bill ", id, " ", r.Intn(9e6))})
	}
	for i := 0; i < 80; i++ {
		add()
	}
	for i := 0; i < 3000; i++ {
		m.mu.Lock()
		switch k := r.Intn(20); {
		case k == 0:
			add()
		case k == 1 && len(m.v) > 5: // delete: no counter moves
			j := r.Intn(len(m.v))
			m.v = append(m.v[:j:j], m.v[j+1:]...)
		case k == 2: // alter
			j := r.Intn(len(m.v))
			m.ver++
			m.v[j].ver, m.v[j].text = m.ver, fmt.Sprint("altered ", i)
		case k == 3: // another date
			j := r.Intn(len(m.v))
			m.ver++
			m.v[j].ver, m.v[j].day = m.ver, r.Intn(30)
		case k == 4 && r.Intn(4) == 0:
			m.mst++
		}
		m.mu.Unlock()
		a := r.Intn(3) * 10
		q := question(a, a+9)
		b, _, err := askTally("9000", []byte(q), time.Minute)
		if err != nil {
			t.Fatal(err)
		}
		n := m.full.Load()
		if w := m.answer(q); w != string(b) {
			t.Fatal("step", i, "an old answer was given")
		}
		m.full.Store(n)
	}
	eng.Lock()
	defer eng.Unlock()
	if eng.off || eng.used < 1000 {
		t.Fatal(eng.off, eng.used)
	}
	t.Log("full readings", m.full.Load(), "used again", eng.used, "checked in full", eng.checks)
}

func TestEngineRefusesToGuess(t *testing.T) {
	m := mock(t)
	m.v = []mockVch{{1, 1, 1, "a"}, {2, 2, 2, "b"}}
	get := func(q string) string { b, _, _ := askTally("9000", []byte(q), time.Minute); return string(b) }
	m.noProof = true
	for i := 0; i < 5; i++ {
		get(question(0, 9))
	}
	if m.full.Load() != 5 || m.lists.Load() != 3 {
		t.Fatal("reused without proof, or kept asking for it", m.full.Load(), m.lists.Load())
	}
	m.noProof = false
	eng.again = nil
	for i := 0; i < 12; i++ { // first reading, eight checked in full, then three from the kept answer
		get(question(0, 9))
	}
	if m.full.Load() != 14 {
		t.Fatal(m.full.Load())
	}
	m.mu.Lock()
	m.v[0].text = "changed without a new version" // should Tally ever do this, the check finds it
	m.mu.Unlock()
	for i := 0; i < 40; i++ {
		get(question(0, 9))
	}
	if !eng.off {
		t.Fatal("the check did not find the difference")
	}
	if d, _ := os.ReadDir(engDir()); len(d) != 0 {
		t.Fatal("kept answers stay")
	}
	for _, q := range []string{
		strings.Replace(question(0, 9), "Export", "Import Data", 1),
		strings.Replace(question(0, 9), "<REPORT", "<FIELD NAME=\"P\"><SET>##SVFromDate</SET></FIELD><REPORT", 1),
		strings.Replace(question(0, 9), "<TYPE>Voucher</TYPE>", "<TYPE>Ledger</TYPE>", 1),
		strings.Replace(question(0, 9), "<FETCH>Date", "<FETCH>Date,ClosingBalance", 1),
		strings.Replace(question(0, 9), "</COLLECTION>", "</COLLECTION><COLLECTION NAME=\"X\"><TYPE>Ledger</TYPE></COLLECTION>", 1),
		askCompany, jv, rd,
	} {
		if _, _, ok := proofOf(q); ok {
			t.Fatal("must not be reused", q)
		}
	}
}

func TestEngineOneAtATime(t *testing.T) {
	m := mock(t)
	m.wait = 60 * time.Millisecond
	m.v = []mockVch{{1, 1, 1, "a"}}
	var g sync.WaitGroup
	for i := 0; i < 24; i++ {
		g.Add(1)
		go func() {
			defer g.Done()
			if b, _, err := askTally("9000", []byte(question(0, i%2)), time.Minute); err != nil || !strings.Contains(string(b), "ENVELOPE") {
				t.Error(err)
			}
		}()
	}
	g.Wait()
	if m.most.Load() != 1 || m.full.Load() != 2 {
		t.Fatal("together", m.most.Load(), "readings", m.full.Load())
	}
	// a window that was closed: its waiting question never reaches Tally
	m.wait = 400 * time.Millisecond
	go askTally("9000", []byte(question(3, 4)), time.Minute)
	time.Sleep(50 * time.Millisecond)
	ctx, stop := context.WithTimeout(context.Background(), 50*time.Millisecond)
	defer stop()
	n := m.full.Load() + m.lists.Load()
	if _, _, err := askFor(ctx, "9000", []byte(strings.Replace(question(5, 6), "<SVFROMDATE>1-Apr-2026</SVFROMDATE>", "", 1)), time.Minute); err == nil {
		t.Fatal("answered")
	}
	if m.full.Load()+m.lists.Load() > n+1 {
		t.Fatal("a dropped question went to Tally")
	}
}
