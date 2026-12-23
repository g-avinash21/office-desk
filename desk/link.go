package main

// The ITC Desk link: the same rules as "ITC Desk.bat". Reads are plain Export requests only; the only writes are new Journal vouchers.

import (
	"regexp"
	"strings"
)

var (
	readNeed    = regexp.MustCompile(`(?i)^\s*(<\?xml[^>]*\?>\s*)?<ENVELOPE>`)
	readAnyReq  = regexp.MustCompile(`(?i)<\s*TALLYREQUEST`)
	readExport  = regexp.MustCompile(`(?i)<TALLYREQUEST>\s*Export(\s+Data)?\s*</TALLYREQUEST>`)
	readForbid  = regexp.MustCompile(`(?i)<!|<\s*(TALLYMESSAGE|IMPORTDATA|REQUESTDATA|FUNCTION|ACTIONS?)\b|\bACTION\s*=|<TYPE>\s*(Action|Function|TDLAction)`)
	pushNeed1   = regexp.MustCompile(`(?i)<TALLYREQUEST>\s*Import Data\s*</TALLYREQUEST>`)
	pushNeed2   = regexp.MustCompile(`(?i)<REPORTNAME>\s*Vouchers\s*</REPORTNAME>`)
	pushForbid  = regexp.MustCompile(`(?i)<!|<\?xml-stylesheet|<TDL|<(LEDGER|GROUP|STOCKITEM|STOCKGROUP|STOCKCATEGORY|UNIT|GODOWN|COSTCENTRE|COSTCATEGORY|CURRENCY|VOUCHERTYPE|COMPANY|BUDGET|EMPLOYEE|EMPLOYEEGROUP|ATTENDANCETYPE|SCENARIO|TAXUNIT|TAXCLASSIFICATION|PAYHEAD|PRICELEVEL)[\s/>]|<TALLYREQUEST>\s*(Export|Execute)`)
	pushMsg     = regexp.MustCompile(`(?is)<TALLYMESSAGE\b[^>]*>(.*?)</TALLYMESSAGE>`)
	pushOne     = regexp.MustCompile(`(?is)^\s*<VOUCHER\b[^>]*>.*</VOUCHER>\s*$`)
	pushVch     = regexp.MustCompile(`(?i)<VOUCHER\b[^>]*>`)
	pushVchAny  = regexp.MustCompile(`(?i)<VOUCHER\b`)
	pushJournal = regexp.MustCompile(`(?i)\bVCHTYPE\s*=\s*"Journal"`)
	pushCreate  = regexp.MustCompile(`(?i)\bACTION\s*=\s*"Create"`)
	pushAction  = regexp.MustCompile(`(?i)\bACTION\s*=\s*"([^"]*)"`)
	pushVtName  = regexp.MustCompile(`(?i)<VOUCHERTYPENAME>\s*([^<]*?)\s*</VOUCHERTYPENAME>`)
)

func readOK(x string) bool {
	return readNeed.MatchString(x) && len(readAnyReq.FindAllString(x, 3)) == 1 && len(readExport.FindAllString(x, 3)) == 1 && !readForbid.MatchString(x)
}

// pushWhy returns why a push is refused, or "" when it holds new Journal vouchers and nothing else.
func pushWhy(x string) string {
	if !pushNeed1.MatchString(x) || !pushNeed2.MatchString(x) {
		return "not an import of vouchers"
	}
	if pushForbid.MatchString(x) {
		return "only Journal vouchers may be written: no masters and no other requests"
	}
	msgs := pushMsg.FindAllStringSubmatch(x, -1)
	if len(msgs) < 1 {
		return "no voucher in the request"
	}
	for _, m := range msgs {
		if !pushOne.MatchString(m[1]) || len(pushVchAny.FindAllString(m[1], 3)) != 1 {
			return "each message must hold one voucher and nothing else"
		}
	}
	vs := pushVch.FindAllString(x, -1)
	if len(vs) != len(msgs) {
		return "a voucher outside a message"
	}
	for _, v := range vs {
		if !pushJournal.MatchString(v) || !pushCreate.MatchString(v) {
			return "only new Journal vouchers (ACTION Create) may be written"
		}
	}
	for _, a := range pushAction.FindAllStringSubmatch(x, -1) {
		if a[1] != "Create" {
			return "only ACTION Create is allowed"
		}
	}
	for _, t := range pushVtName.FindAllStringSubmatch(x, -1) {
		if strings.TrimSpace(t[1]) != "Journal" {
			return "only Journal vouchers may be written"
		}
	}
	return ""
}
