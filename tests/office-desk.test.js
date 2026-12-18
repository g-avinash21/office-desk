// Office Desk regression tests. No dependencies: run with `node --test` from the repository folder.
// The tool is one HTML file, so the tests read Office_Desk.html, take the functions they need out of it by name,
// and run them in a small sandbox. Screens that need a browser (Tally push, letters, the 2B page) are tested
// separately with a real browser before each release; these tests cover the rules underneath them.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const ROOT = path.join(__dirname, '..');
const HTML = fs.readFileSync(path.join(ROOT, 'Office_Desk.html'), 'utf8');

// ---- take one top-level definition out of the page source: the shortest piece from its start that compiles ----
function grab(name) {
  const heads = [`async function ${name}(`, `function ${name}(`, `const ${name} = `, `let ${name} = `];
  let at = -1;
  for (const h of heads) { const re = new RegExp('(^|\\n)\\s*' + h.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'g'); let m; while ((m = re.exec(HTML))) at = Math.max(at, m.index + m[1].length); }
  if (at < 0) throw new Error(`${name} not found in Office_Desk.html`);
  const src = HTML.slice(at, at + 200000);
  for (let i = src.search(/[};]/); i >= 0; i = src.slice(i + 1).search(/[};]/) < 0 ? -1 : i + 1 + src.slice(i + 1).search(/[};]/)) {
    const piece = src.slice(0, i + 1) + (src[i] === '}' && src[i + 1] === ';' ? ';' : '');
    try { new vm.Script(piece); return piece; } catch (e) { /* keep going */ }
  }
  throw new Error(`could not cut out ${name}`);
}
function sandbox(names, extra = {}) {
  const ctx = vm.createContext({ document: { getElementById: () => null, querySelector: () => null, querySelectorAll: () => [] }, console, Date, Math, JSON, RegExp, String, Number, Array, Object, Set, Map, Symbol, isNaN, parseFloat, parseInt, TD_WINK: null, ...extra });
  ctx.window = ctx;
  for (const n of names) vm.runInContext(grab(n).replace(/^(\s*)(const|let) /, '$1var '), ctx, { filename: n });
  return ctx;
}

test('index.html and Office_Desk.html are the same file', () => {
  assert.ok(fs.readFileSync(path.join(ROOT, 'index.html')).equals(fs.readFileSync(path.join(ROOT, 'Office_Desk.html'))));
});

test('every script in the page compiles', () => {
  const re = /<script\b([^>]*)>([\s\S]*?)<\/script>/gi; let m, n = 0;
  while ((m = re.exec(HTML))) { const type = (m[1].match(/\btype=["']([^"']*)["']/i) || [])[1]; if (type && !/^(text|application)\/javascript$/i.test(type)) continue; if (/\bsrc=/i.test(m[1]) || !m[2].trim()) continue; n++; assert.doesNotThrow(() => new vm.Script(m[2]), `script #${n} has a syntax error`); }
  assert.ok(n > 5, 'expected the app scripts');
});

test('bill numbers: the financial year is taken off, other numbers stay', () => {
  const { grCore } = sandbox(['grFyFind', 'grFyOut', 'grCore']);
  assert.equal(grCore('99/26-27'), '99');
  assert.equal(grCore('SVT-545/26-27'), '545');
  assert.equal(grCore('2026-27/45'), '45');
  assert.equal(grCore('1340/2025-26'), '1340');
  assert.equal(grCore('A/24-25/0012'), '12');
  assert.equal(grCore('12-34'), '34', '12-34 is not a financial year, so it is not removed');
  // the year run together (Dec 2026, SAI BENAKA ENTERPRISES): INV-152/2627 is bill 152, not 2627
  assert.equal(grCore('INV-152/2627'), '152');
  assert.equal(grCore('INV-2974/2627'), '2974');
  assert.equal(grCore('SB/2627/045'), '45');
  assert.equal(grCore('2627'), '2627', 'a bill numbered just 2627 keeps its number');
  assert.equal(grCore('INV-1516/7'), '7', '1516 followed by a one-figure piece is not taken as a year');
});

test('2B matching only compares bills within 31 days, in their original order', () => {
  const { grNearBy } = sandbox(['grNearBy']);
  const P = [{ docDate: '2026-11-30', n: 'a' }, { docDate: '2026-07-01', n: 'b' }, { docDate: '', n: 'c' }, { docDate: '2026-11-01', n: 'd' }, { docDate: 'bad', n: 'e' }];
  assert.equal(JSON.stringify(grNearBy(P, { docDate: '2026-11-15' }).map(p => p.n)), '["a","d","e"]');
  assert.equal(grNearBy(P, { docDate: '' }).length, 0, 'a bill with no date never pairs');
  assert.equal(grNearBy(P, { docDate: 'odd' }).length, P.length, 'a date that cannot be read is compared with every bill, as before');
});

test('supplier names: ALL-CAPS to normal case, short forms and codes kept', () => {
  const { tcLine } = sandbox(['TC_KEEP', 'TC_MAP', 'TC_SMALL', 'tcWord', 'tcLine']);
  assert.equal(tcLine('SRI LAKSHMI MOTORS SERVICES PVT LTD'), 'Sri Lakshmi Motors Services Pvt Ltd');
  assert.equal(tcLine('V M S TYRES'), 'V M S Tyres');
  assert.equal(tcLine('NO.12, 3RD CROSS, MG ROAD, BANGALORE - 560058'), 'No.12, 3rd Cross, MG Road, Bangalore - 560058');
  assert.equal(tcLine('IGST PURCHASE @ 18 %'), 'IGST Purchase @ 18 %');
  assert.equal(tcLine('Riga Engineers'), 'Riga Engineers', 'mixed case is left alone');
  assert.equal(tcLine('29AAHCS8995G1ZH'), '29AAHCS8995G1ZH');
});

test('ledger names in a push take Tally’s own spelling', () => {
  const { tdpSpell } = sandbox(['tdpKey', 'tdpIndex', 'tdpSpell']);
  const x = '<LEDGERNAME>SGST @ 9%</LEDGERNAME><LEDGERNAME>Sales</LEDGERNAME><LEDGERNAME>IGST @ 18%</LEDGERNAME><LEDGERNAME>Bank &amp; Cash</LEDGERNAME>';
  const out = tdpSpell(x, ['SGST @  9%', 'sales', 'IGST @ 18%', 'IGST @ 18 %', 'BANK & CASH']);
  assert.match(out, /<LEDGERNAME>SGST @ {2}9%<\/LEDGERNAME>/, 'double space as Tally has it');
  assert.match(out, /<LEDGERNAME>sales<\/LEDGERNAME>/, 'case as Tally has it');
  assert.match(out, /<LEDGERNAME>IGST @ 18%<\/LEDGERNAME>/, 'two ledgers differ only by spacing: the exact one is kept');
  assert.match(out, /<LEDGERNAME>BANK &amp; CASH<\/LEDGERNAME>/, '& stays escaped');
});

test('pushes: never more than 50 vouchers in one envelope, answers added up', () => {
  const { tdqSplit, tdqMerge } = sandbox(['tdqSplit', 'tdqMerge']);
  const v = i => `<TALLYMESSAGE><VOUCHER ACTION="Create"><VOUCHERNUMBER>${i}</VOUCHERNUMBER></VOUCHER></TALLYMESSAGE>`;
  const master = '<TALLYMESSAGE><LEDGER NAME="New Party" ACTION="Create"></LEDGER></TALLYMESSAGE>';
  const env = b => `<ENVELOPE><HEADER><TALLYREQUEST>Import Data</TALLYREQUEST></HEADER><BODY><IMPORTDATA><REQUESTDATA>${b}</REQUESTDATA></IMPORTDATA></BODY></ENVELOPE>`;
  const parts = tdqSplit(env(master + Array.from({ length: 120 }, (_, i) => v(i + 1)).join('')), 50);
  assert.equal(parts.map(p => (p.match(/<VOUCHER\b/g) || []).length).join(','), '50,50,20');
  assert.ok(parts[0].indexOf('New Party') < parts[0].indexOf('<VOUCHER'), 'masters go first, in the first part');
  assert.ok(parts.every(p => /<\/ENVELOPE>$/.test(p) && /<TALLYREQUEST>Import Data/.test(p)));
  assert.equal(tdqSplit(env(Array.from({ length: 50 }, (_, i) => v(i)).join('')), 50), null, '50 or fewer: sent whole');
  const m = tdqMerge(['<RESPONSE><CREATED>50</CREATED><ERRORS>0</ERRORS></RESPONSE>', '<RESPONSE><CREATED>49</CREATED><ERRORS>1</ERRORS><LINEERROR>Ledger X does not exist!</LINEERROR></RESPONSE>']);
  assert.match(m, /<CREATED>99<\/CREATED>/); assert.match(m, /<ERRORS>1<\/ERRORS>/); assert.match(m, /<LINEERROR>Ledger X does not exist!<\/LINEERROR>/);
});

test('the Tally note shows the period being read', () => {
  const { tdqLabel } = sandbox(['tdqLabel']);
  assert.equal(tdqLabel('<TALLYREQUEST>Export</TALLYREQUEST>$Date &gt;= $$Date:"1-Oct-2026" AND $Date &lt;= $$Date:"31-Oct-2026"'), 'Reading Tally: 01-10-2026 to 31-10-2026');
  assert.equal(tdqLabel('<TALLYREQUEST>Export</TALLYREQUEST><SVFROMDATE>20260401</SVFROMDATE><SVTODATE>20270331</SVTODATE>'), 'Reading Tally: 01-04-2026 to 31-03-2027');
  assert.equal(tdqLabel('<TALLYREQUEST>Import Data</TALLYREQUEST><VOUCHER/><VOUCHER/>'), 'Sending 2 vouchers to Tally');
});

test('Tally requests: one at a time with a breather, and the 50-voucher cap in the old push path', () => {
  assert.match(HTML, /const p = queue\.then\(run, run\); queue = p\.catch\(\(\) => \{\}\)\.then\(\(\) => new Promise\(r => setTimeout\(r,/);
  assert.match(HTML, /chunk = Math\.min\(Math\.max\(1, \+chunk \|\| 50\), 50\);/);
  assert.match(HTML, /id="trChunk" type="number" value="50" min="10" max="50"/);
});

test('letters: Rephrase changes the words, never the figures, dates or sections', () => {
  const { lkrSentence } = sandbox(['LKR_BANK', 'lkrAsk', 'lkrSentence']);
  const s = 'On checking our GSTR-2A as on 15-12-2026, these invoices are not correctly reflected, and so we cannot take the input tax credit on them (section 16(2)(aa) of the CGST Act, 2017).';
  const nums = t => (t.match(/\d+/g) || []).join(' ');
  for (const n of [1, 2]) { const r = lkrSentence(s, n); assert.notEqual(r, s); assert.equal(nums(r), nums(s)); }
  assert.equal(lkrSentence('Kindly do the needful and confirm to us by 22-12-2026', 2), 'We request your confirmation by 22-12-2026');
  assert.equal(lkrSentence(s, 0), s, 'wording 1 is the original');
});

test('long tables: 200 rows a page, back to page 1 when the list changes', () => {
  const ctx = sandbox(['odPaged']);
  const rows = Array.from({ length: 450 }, (_, i) => i);
  assert.equal(ctx.odPaged('t', rows).length, 200);
  ctx.OD_PG.t.p = 2; assert.equal(ctx.odPaged('t', rows).join(','), rows.slice(400).join(','));
  assert.equal(ctx.odPaged('t', rows.slice(0, 300))[0], 0, 'a different list starts again at page 1');
});

test('settings backup keeps only Office Desk items', () => {
  const { OD_KEY } = sandbox(['OD_KEY']);
  for (const k of ['od_itc_dec_v1', 'td_mb_rules', 'tallydesk_bridge_url', 'opentally_history']) assert.ok(OD_KEY(k), k);
  for (const k of ['itc_desk_settings', 'findesk', 'other_tool', '']) assert.ok(!OD_KEY(k), k);
});

// ---- 2B matching rules, run through the real engine taken out of the page ----
const ENGINE = ['GrAppState', 'grFmtD', 'grSwapped', 'grFormatINR', 'grRound2', 'grSanitizeAmount', 'grNormalizeDocNo', 'grNormalizeDate', 'grIsValidGstin', 'canonicalizeRecord', 'assignSequenceOrdinals', 'grDaysBetween', 'computeRisk', 'tdD', 'grLev', 'grFyFind', 'grFyOut', 'grCore', 'grDigits', 'grNearBy', 'reconcileDatasets', 'grRepair', 'grMaybe'];
function reco(bookNo, portalNo, { bookGst = 900, portalGst = 900, bookDate = '2026-07-03', portalDate = '2026-07-04' } = {}) {
  const ctx = sandbox(ENGINE), g = '29AYSPN4925H1ZR';
  const B = [{ id: 'B1', ctin: g, rawDocNo: bookNo, docDate: bookDate, taxableValue: bookGst / 0.18, igst: 0, cgst: bookGst / 2, sgst: bookGst / 2, cess: 0 }];
  const P = [{ id: 'P1', ctin: g, tradeName: 'Supplier', rawDocNo: portalNo, docDate: portalDate, taxableValue: portalGst / 0.18, igst: 0, cgst: portalGst / 2, sgst: portalGst / 2, cess: 0 }];
  const cfg = { activeGstin: '', period: '', periods: null, exactTol: 1, nearTol: 1, dateDriftDays: 5, filerType: 'MONTHLY', post14th: 'YES', reversalLedger: 'ITC Reversal', inputGstLedger: 'Input GST', evalDate: '2026-12-15' };
  const out = ctx.reconcileDatasets({ books: B, ims: [], gstr2b: P, gstr2a: [] }, cfg); ctx.grRepair(out, cfg); ctx.grMaybe(out, cfg);
  return out.rows.map(r => ({ bucket: r.bucket, maybe: !!r.maybe, flags: [...(r.flags || [])].join(' | ') }));
}
const paired = rows => rows.length === 1 && /EXACT|NEAR/.test(rows[0].bucket);

test('2B: H-227 vs H-167 (two digits off, same GST, one day apart) is a Possible pair, never matched', () => {
  const rows = reco('H-227', 'H-167');
  assert.equal(rows.length, 2, 'both bills stay separate');
  assert.equal(rows.map(r => r.bucket).sort().join(','), 'BOOKS_ONLY,IMS_2B_ONLY');
  assert.ok(rows.every(r => r.maybe && /Possible pair/.test(r.flags)), 'both are marked Possible pair');
  for (const [a, b] of [['4989', '4991'], ['566', '570'], ['3586', '3856'], ['KHE/26-27/181', 'KHE/26-27/177'], ['CR-63', '328']]) assert.ok(!paired(reco(a, b)), `${a} vs ${b} must not be matched`);
});

test('2B: one character off with the same GST is still matched', () => {
  for (const [a, b] of [['TOSO/12', 'T0SO/12'], ['NE/277', 'NE/2177'], ['SRS500597', 'SRS00597']]) assert.ok(paired(reco(a, b)), `${a} vs ${b}`);
  for (const [a, b] of [['99/26-27', '99'], ['SVT-545/26-27', '545'], ['INV-847', 'INV2627-847'], ['EAM 26', 'EAM-26']]) assert.ok(paired(reco(a, b)), `${a} vs ${b}: same number, other format`);
  assert.ok(!paired(reco('TOSO/12', 'T0SO/12', { portalGst: 450 })), 'one character off but a different GST: not matched');
});

test('2B screen: a Possible pair bill is left unticked so it is not pushed by mistake', () => {
  assert.ok(HTML.includes("else if (o.st === 'ready' && r && r.maybe) { st = 'enter'; if (!o._p2rHold) { o._p2rHold = 1; o.tick = false; }"));
  assert.ok(HTML.includes("if (o.st === 'ready' && r && r.maybe && !todo.startsWith('Possible pair')) { if (!o._p2rHold) { o._p2rHold = 1; o.tick = false; }"), 'the note survives the ITC notes');
});

test('amounts in words (Indian system)', () => {
  const { formatIndianCurrencyWords: w, tdWords } = sandbox(['formatIndianCurrencyWords', 'tdWords']);
  assert.equal(w(0), 'Zero Only');
  assert.equal(w(1000), 'One Thousand Only');
  assert.equal(w(100000), 'One Lakh Only');
  assert.equal(w(2111878.00), 'Twenty-One Lakh Eleven Thousand Eight Hundred Seventy-Eight Only');
  assert.equal(w(999999999.99), 'Ninety-Nine Crore Ninety-Nine Lakh Ninety-Nine Thousand Nine Hundred Ninety-Nine Rupees and Ninety-Nine Paise Only');
  assert.equal(w(1000.5), 'One Thousand Rupees and Fifty Paise Only');
  assert.equal(w(0.75), 'Seventy-Five Paise Only');
  assert.equal(w(-2500), 'Minus Two Thousand Five Hundred Only');
  assert.equal(w(27599.995), 'Twenty-Seven Thousand Six Hundred Only', 'rounded to the paisa first');
  assert.equal(tdWords(9000), 'Rupees Nine Thousand Only');
  assert.equal(tdWords(1000.5), 'Rupees One Thousand and Fifty Paise Only');
});

test('wrong file guard: the month in a portal file name', () => {
  const { odPerFromName: p } = sandbox(['odPerFromName']);
  assert.equal(p('returns_R2B_29AAVFN5206E1Z0_112026.json'), '112026');
  assert.equal(p('B2B_112026_29AEUPN0036R1ZN_GSTR2B_15122026.xlsx'), '112026');
  assert.equal(p('IMS_B2B_29AEUPN0036R1ZN_15122026.csv'), '', 'a download date is not a return month');
  assert.ok(HTML.includes('it is for GSTIN ${x.gstin}') && HTML.includes('Clear first to load another month'), 'files of another client or month are refused');
});

test('bank narrations: the party name without dates, amounts, UPI ids and codes', () => {
  const ctx = sandbox(['NB_SKIP', 'NB_MON', 'nbPatternClean', 'nbWords', 'tdNarrParty']);
  assert.equal(ctx.tdNarrParty('TO TRANSFER-INB 12/11/2026 Rs 25,000 KRISHNA HARDWARE KA01'), 'KRISHNA HARDWARE');
  assert.equal(ctx.tdNarrParty('UPI-SHREE GANESH TRADERS-shreeganesh@okaxis-HDFC0001234-512345678901-rent dec'), 'SHREE GANESH TRADERS');
  assert.equal(ctx.tdNarrParty('UPI/DR/412345678901/RAMESH KUMAR/YESB/ramesh.k@ybl/Payment'), 'RAMESH KUMAR');
});

test('Rephrase plain English keeps every figure', () => {
  const { lkrSentence } = sandbox(['LKR_BANK', 'LKR_PLAIN', 'lkrPlain', 'lkrAsk', 'lkrSentence']);
  const s = 'For the invoices marked “s.16(4) date over”, the last date to take input tax credit under section 16(4) of the CGST Act, 2017 has passed and we have lost the credit of ₹9,000.00 because they were not uploaded in time.';
  const r = lkrSentence(s, 3), nums = t => (t.match(/\d[\d,.]*/g) || []).sort().join(' ');
  assert.notEqual(r, s); assert.equal(nums(r), nums(s)); assert.ok(r.split('. ').length >= 2, 'split into short sentences');
  assert.equal(lkrSentence('Kindly do the needful and confirm to us by 22-12-2026', 3), 'Please fix this and confirm by 22-12-2026.');
});

test('office rule: no ITC for Porter (trade name, legal name or PAN), like bank charges', () => {
  assert.ok(HTML.includes("mswipe, instamojo, porter'"));
  assert.ok(HTML.includes("String(o.g || '').slice(2, 12) === 'AAGCR8772D'"));
});

test('2B page: a bill in Tally is matched on its total when the GST lines are not read', () => {
  assert.ok(HTML.includes('P2R.basis[g + \'|\' + grCore(v.no || v.vno)] = { amt, tot, ok: !amt || Math.abs(amt - tot) <= 1 }'));
  assert.ok(HTML.includes("found by ${o.how || 'GSTIN + bill no.'}"), 'each line says how it was found');
});

test('180 days without bill-wise details: payments settle the oldest bills first', () => {
  const { r37Fifo } = sandbox(['tdR2', 'r37Fifo']);
  const B = [{ no: 'A-1', date: '2026-05-10', amt: 100000 }, { no: 'A-3', date: '2026-11-01', amt: 50000 }, { no: 'A-2', date: '2026-06-20', amt: 80000 }];
  const f = r37Fifo(150000, B);
  assert.equal(JSON.stringify(f.out.map(b => [b.no, b.bal])), JSON.stringify([['A-3', 50000], ['A-2', 80000], ['A-1', 20000]]));
  assert.equal(f.rest, 0);
  assert.equal(r37Fifo(300000, B).rest, 70000, 'balance above this year\'s bills is last year\'s');
  assert.equal(r37Fifo(0, B).out.length, 0);
});

test('2B push: Accounting Invoice, company GST registration and Place of Supply on the voucher', () => {
  const sb = sandbox(['P2CR', 'p2CmpGstin', 'p2CmpState', 'p2GstFix'], { P2: { gstin: '29AAVFN5206E1Z0' }, p2StateOf: g => g.slice(0, 2) === '29' ? 'Karnataka' : '' });
  const x = '<TALLYMESSAGE><VOUCHER VCHTYPE="Purchase" ACTION="Create" OBJVIEW="Accounting Voucher View"><DATE>20261102</DATE><PLACEOFSUPPLY>33</PLACEOFSUPPLY><ISINVOICE>No</ISINVOICE><PERSISTEDVIEW>Accounting Voucher View</PERSISTEDVIEW><NARRATION>Inv 6252</NARRATION><ALLLEDGERENTRIES.LIST><LEDGERNAME>A</LEDGERNAME></ALLLEDGERENTRIES.LIST></VOUCHER></TALLYMESSAGE>';
  const y = sb.p2GstFix(x);
  assert.match(y, /OBJVIEW="Invoice Voucher View"/);
  assert.match(y, /<ISINVOICE>Yes<\/ISINVOICE><PERSISTEDVIEW>Invoice Voucher View<\/PERSISTEDVIEW>/);
  assert.match(y, /<GSTREGISTRATION TAXTYPE="GST" TAXREGISTRATION="29AAVFN5206E1Z0">Karnataka Registration<\/GSTREGISTRATION><CMPGSTIN>29AAVFN5206E1Z0<\/CMPGSTIN><CMPGSTREGISTRATIONTYPE>Regular<\/CMPGSTREGISTRATIONTYPE><CMPGSTSTATE>Karnataka<\/CMPGSTSTATE><PLACEOFSUPPLY>Karnataka<\/PLACEOFSUPPLY>/);
  assert.equal((y.match(/PLACEOFSUPPLY>/g) || []).length, 2, 'only one Place of Supply');
  assert.match(y, /<LEDGERENTRIES\.LIST><LEDGERNAME>A<\/LEDGERNAME><\/LEDGERENTRIES\.LIST>/);
  const z = sb.p2GstFix('<VOUCHER OBJVIEW="Accounting Voucher View"><PARTYLEDGERNAME>Thirumala Steel Traders</PARTYLEDGERNAME><PARTYGSTIN>29AATFT9529J1Z3</PARTYGSTIN><ISINVOICE>No</ISINVOICE><NARRATION>x</NARRATION></VOUCHER>');
  assert.match(z, /<PARTYNAME>Thirumala Steel Traders<\/PARTYNAME><PARTYMAILINGNAME>Thirumala Steel Traders<\/PARTYMAILINGNAME>/, 'supplier on the voucher (Party Details)');
  assert.match(z, /<COUNTRYOFRESIDENCE>India<\/COUNTRYOFRESIDENCE>/);
  assert.match(z, /<STATENAME>Karnataka<\/STATENAME>/);
});

test('JSON totals: a near rate is not enough, the GST must fit the rate (CN 683: 0% + 5% looked like 3%)', () => {
  const s = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
  assert.ok(s.includes('Math.abs((ig + cg + sg) - tx * rt / 100) > Math.max(0.1, (ig + cg + sg) * 0.006)'));
  const mixed = (tx, tax, rt) => Math.abs(tax - tx * rt / 100) > Math.max(0.1, tax * 0.006);
  assert.equal(mixed(843.19, 24.82, 3), true, '683');
  assert.equal(mixed(316.65, 15.84, 5), false, '512 is one rate');
});

// GSTR-2A: one line per invoice (Dec 2026) — the office's Excel rules, tested on the St. Antony Nov 2026 2A
test('2A summary: rounding modes are whole rupees, toward / away from zero, halves away', () => {
  const { a2Round } = sandbox(['a2Round']);
  assert.equal(a2Round(2209.5, 'TRUNC'), 2209); assert.equal(a2Round(2209.5, 'ROUNDUP'), 2210); assert.equal(a2Round(2209.5, 'ROUND'), 2210);
  assert.equal(a2Round(584.76, 'TRUNC'), 584); assert.equal(a2Round(584.49, 'ROUND'), 584); assert.equal(a2Round(584.01, 'ROUNDUP'), 585);
  assert.equal(a2Round(-10.5, 'TRUNC'), -10); assert.equal(a2Round(-10.5, 'ROUNDUP'), -11); assert.equal(a2Round(-10.5, 'ROUND'), -11);
  assert.equal(a2Round(300, 'ROUNDUP'), 300, 'a whole rupee stays');
});
test('2A summary: key is GSTIN + invoice no., subtotal never added, same-rate lines add, rounded lines then added', () => {
  const { a2Summary } = sandbox(['A2_RATES', 'a2R2', 'a2Round', 'a2Summary'], { fmt: n => Number(n || 0).toFixed(2) });
  const L = (r, tx, cg, total) => ({ r, tx, ig: 0, cg, sg: cg, ce: 0, total: !!total });
  const S = a2Summary([
    { g: '29AIQPV8263N1ZX', no: 3813, d: '2026-11-16', lines: [L(5, 2209.5, 55.24), L(18, 584.76, 52.63), L(null, 2794.26, 107.87, true)] },
    { g: '29ADLFS9324F1ZM', no: 'AG2111', d: '2026-11-05', lines: [L(0, 64480, 0), L(5, 12904.72, 322.62), L(null, 77384.72, 322.62, true)] },
    { g: '29BMQPA1013E1ZI', no: '3813', d: '2026-11-12', lines: [L(5, 1000, 25), L(5, 695.24, 17.38), L(null, 1695.24, 42.38, true)] }], 'TRUNC');
  assert.equal(S.rows.length, 3, 'same invoice no. 3813 from two suppliers stays two invoices; 3813 as a number and as text is one key');
  const r = S.rows.find(x => x.g === '29AIQPV8263N1ZX');
  assert.deepEqual(Array.from(r.cols), [0, 2209.5, 0, 584.76, 0]); assert.equal(r.tx, 2794.26); assert.deepEqual(Array.from(r.rcols), [0, 2209, 0, 584, 0]); assert.equal(r.rtx, 2793, 'lines rounded first, then added: 2,793 not 2,794');
  const a = S.rows.find(x => x.no === 'AG2111'); assert.deepEqual(Array.from(a.cols), [64480, 12904.72, 0, 0, 0]); assert.equal(a.tx, 77384.72, 'the subtotal line is not added in');
  const b = S.rows.find(x => x.g === '29BMQPA1013E1ZI'); assert.equal(b.cols[1], 1695.24, 'two lines at 5% add up');
  assert.ok(S.checks.a && S.checks.b && S.checks.c);
});
test('2A summary: the three checks turn red', () => {
  const { a2Summary } = sandbox(['A2_RATES', 'a2R2', 'a2Round', 'a2Summary'], { fmt: n => Number(n || 0).toFixed(2) });
  const L = (r, tx, total) => ({ r, tx, ig: 0, cg: 0, sg: 0, ce: 0, total: !!total });
  const S1 = a2Summary([{ g: '29AWJPV9597L1Z1', no: 'INV-5027', lines: [L(3, 895.3), L(null, 895.3, true)] }], '');
  assert.equal(S1.checks.a, false, '3% has no column'); assert.ok(/3%/.test(S1.bad[0].msg));
  const S2 = a2Summary([{ g: '29AWJPV9597L1Z1', no: 'INV-5027', lines: [L(5, 895.3), L(null, 995.3, true)] }], '');
  assert.equal(S2.checks.b, false, 'subtotal 995.30 is not 895.30');
  const S3 = a2Summary([{ g: '29AWJPV9597L1Z1', no: 'INV-5027', lines: [L(5, 895.3), L(null, 895.3, true)] }], '', { tx: 1790.6, n: 2 });
  assert.equal(S3.checks.c, false, 'the file has a line the summary does not');
});
