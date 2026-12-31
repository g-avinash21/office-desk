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
  assert.equal(tcLine('29AAECE2005E1Z5'), '29AAECE2005E1Z5');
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
  const ctx = sandbox(ENGINE), g = '29AAHPH2008H1ZZ';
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
  assert.equal(p('returns_R2B_29AAGFG2007G1ZP_112026.json'), '112026');
  assert.equal(p('B2B_112026_29AABPB2002B1ZT_GSTR2B_15122026.xlsx'), '112026');
  assert.equal(p('IMS_B2B_29AABPB2002B1ZT_15122026.csv'), '', 'a download date is not a return month');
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
  const sb = sandbox(['P2CR', 'p2CmpGstin', 'p2CmpState', 'p2GstFix'], { P2: { gstin: '29AAGFG2007G1ZP' }, p2StateOf: g => g.slice(0, 2) === '29' ? 'Karnataka' : '' });
  const x = '<TALLYMESSAGE><VOUCHER VCHTYPE="Purchase" ACTION="Create" OBJVIEW="Accounting Voucher View"><DATE>20261102</DATE><PLACEOFSUPPLY>33</PLACEOFSUPPLY><ISINVOICE>No</ISINVOICE><PERSISTEDVIEW>Accounting Voucher View</PERSISTEDVIEW><NARRATION>Inv 6252</NARRATION><ALLLEDGERENTRIES.LIST><LEDGERNAME>A</LEDGERNAME></ALLLEDGERENTRIES.LIST></VOUCHER></TALLYMESSAGE>';
  const y = sb.p2GstFix(x);
  assert.match(y, /OBJVIEW="Invoice Voucher View"/);
  assert.match(y, /<ISINVOICE>Yes<\/ISINVOICE><PERSISTEDVIEW>Invoice Voucher View<\/PERSISTEDVIEW>/);
  assert.match(y, /<GSTREGISTRATION TAXTYPE="GST" TAXREGISTRATION="29AAGFG2007G1ZP">Karnataka Registration<\/GSTREGISTRATION><CMPGSTIN>29AAGFG2007G1ZP<\/CMPGSTIN><CMPGSTREGISTRATIONTYPE>Regular<\/CMPGSTREGISTRATIONTYPE><CMPGSTSTATE>Karnataka<\/CMPGSTSTATE><PLACEOFSUPPLY>Karnataka<\/PLACEOFSUPPLY>/);
  assert.equal((y.match(/PLACEOFSUPPLY>/g) || []).length, 2, 'only one Place of Supply');
  assert.match(y, /<LEDGERENTRIES\.LIST><LEDGERNAME>A<\/LEDGERNAME><\/LEDGERENTRIES\.LIST>/);
  const z = sb.p2GstFix('<VOUCHER OBJVIEW="Accounting Voucher View"><PARTYLEDGERNAME>Sample Steel Traders</PARTYLEDGERNAME><PARTYGSTIN>29AAFFF2006F1ZU</PARTYGSTIN><ISINVOICE>No</ISINVOICE><NARRATION>x</NARRATION></VOUCHER>');
  assert.match(z, /<PARTYNAME>Sample Steel Traders<\/PARTYNAME><PARTYMAILINGNAME>Sample Steel Traders<\/PARTYMAILINGNAME>/, 'supplier on the voucher (Party Details)');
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

test('TDS on purchase of goods [194Q]: limit, returns, one PAN in two ledgers, no PAN, office rounding, late challan', () => {
  const from = HTML.indexOf('const Q194_LIMIT = '), to = HTML.indexOf('const q194Key = '), tdR2 = n => Math.round((+n + Number.EPSILON) * 100) / 100, box = { tdR2 };
  vm.createContext(box); vm.runInContext(HTML.slice(from, to).replace(/^const /gm, 'var '), box);
  const cat = l => /^Pur/.test(l) ? 'purchase' : /GST|TDS/.test(l) ? 'duty' : /Bank/.test(l) ? 'bank' : 'creditor';
  const B = (date, p, v) => ({ date, type: 'Purchase', party: p, ents: [{ l: 'Pur', a: -v }, { l: 'CGST', a: -v * 0.05 }, { l: p, a: v * 1.05 }] });
  const run = (V, o) => box.q194Calc({ V, cat, tdsLed: 'TDS', fyStart: '2026-04-01', asOn: '2026-07-31', ...o });
  assert.equal(run([B('2026-04-02', 'A', 5000000)]).L[0].due, 0);
  assert.deepEqual([...run([B('2026-04-02', 'A', 6000000), B('2026-05-02', 'A', -500000), B('2026-06-02', 'A', 800000)]).L[0].M.map(m => m.tds)], [1000, 0, 300, 0]);
  const two = run([B('2026-04-02', 'A', 3000000), B('2026-04-03', 'B', 3000000)], { info: { A: { pan: 'AAAFS1234A' }, B: { gstin: '29AAAFS1234A1Z5' } } }).L; assert.equal(two.length, 1); assert.equal(two[0].due, 1000);
  assert.equal(run([B('2026-04-02', 'A', 6000000)], { panSet: { 'L:a': 'no' } }).L[0].due, 50000);
  const R = run([B('2026-04-02', 'A', 5000000), B('2026-05-02', 'A', 16347516), { date: '2026-05-31', type: 'Journal', party: 'A', ents: [{ l: 'A', a: -16348 }, { l: 'TDS', a: 16348 }] }, { date: '2026-07-09', type: 'Payment', ents: [{ l: 'TDS', a: -16348 }, { l: 'Bank', a: 16348 }] }]);
  assert.equal(R.L[0].diff, 0); assert.equal(R.ded[0].bal, 0); assert.equal(R.ded[0].int, 736); // May to July: 3 months at 1.5%
  const J = { date: '2026-04-30', type: 'Journal', party: 'A', ents: [{ l: 'A', a: -800 }, { l: 'TDS', a: 800 }] }, P = (date, v) => ({ date, type: 'Payment', ents: [{ l: 'TDS', a: -v }, { l: 'Bank', a: v }] }), ch = [{ date: '2026-05-05', tax: 800, fy: 'this' }];
  const a = run([J], { challans: ch }); assert.equal(a.ded[0].bal, 0); assert.equal(a.ded[0].int, 0); assert.ok(!a.CH[0].inTally); // paid at the bank, not in Tally
  const b = run([J, P('2026-05-07', 800)], { challans: ch }); assert.equal(b.CH[0].inTally, '2026-05-07'); assert.equal(b.unpaidExtra, 0); // already in Tally: once
  const d = run([J, P('2026-04-29', 5000)], { open: 5000 }).ded; assert.equal(d[0].bal, 0); assert.equal(d[1].bal, 800); // last year's balance is cleared first
  assert.equal(box.q194Due('2027-03'), '2027-04-30'); assert.equal(box.q194Due('2026-12'), '2027-01-07');
});

test('TDS on expenses: limits are tested bill by bill, with the catch-up', () => {
  const from = HTML.indexOf('const TDX_N = '), a = HTML.indexOf('function tdxBills('), to = HTML.indexOf('\nfunction ', a + 10), box = { tdR2: n => Math.round((+n + Number.EPSILON) * 100) / 100 };
  vm.createContext(box); vm.runInContext(HTML.slice(from, to).replace(/^const /gm, 'var '), box);
  const t = (L, k, r) => [...box.tdxBills(L.map(([date, amt]) => ({ date, amt })), box.TDX_N[k], r).map(b => b.tds)];
  assert.deepEqual(t([['2026-04-01', 40000], ['2026-05-01', 20000], ['2026-06-01', 45000]], 'contract', 1), [400, 0, 650]);
  assert.deepEqual(t([['2026-04-01', 25000], ['2026-05-01', 25000], ['2026-06-01', 25000], ['2026-07-01', 25000]], 'contract', 2), [0, 0, 0, 0]);
  assert.deepEqual(t([['2026-04-01', 30000], ['2026-05-01', 30000]], 'prof', 10), [0, 6000]);
  assert.deepEqual(t([['2026-04-05', 30000], ['2026-04-25', 30000]], 'rent', 10), [0, 6000]);
});

test('Advance tax: an instalment not yet due carries no interest', () => {
  const a = HTML.indexOf('const AT_ISO = '), b = HTML.indexOf('function atNow('), box = { atY: () => 2026, atW: k => k };
  vm.createContext(box); vm.runInContext((HTML.slice(a, HTML.indexOf('\n', a)) + '\n' + HTML.slice(b, HTML.indexOf('\nfunction ', b + 10))).replace(/^const /gm, 'var '), box);
  const r = { rows: [['jun', 15, 1404], ['sep', 45, 4212], ['dec', 75, 7020], ['mar', 100, 3120]].map(([when, pct, int]) => ({ when, pct, need: 3120 * pct, int })), totPaid: 0, due: 312000, balance: 0 };
  const n = box.atNow(r, '2026-12-22'); assert.equal(n.intSoFar, 12636); assert.equal(n.next.when, 'mar'); assert.equal(n.pay, 312000);
  assert.equal(box.atNow(r, '2026-12-15').intSoFar, 5616); // the due date itself is still in time
});

test('Dates go to Tally as typed dates for lists, and reports are left as they are', () => {
  const a = HTML.indexOf('function odTypedDates('), box = {}; vm.createContext(box); vm.runInContext(HTML.slice(a, HTML.indexOf('\n}\n', a) + 3), box); const f = box.odTypedDates;
  const col = (sv, flt) => `<ENVELOPE><HEADER><TALLYREQUEST>Export</TALLYREQUEST><TYPE>Collection</TYPE><ID>X</ID></HEADER><STATICVARIABLES>${sv}</STATICVARIABLES><TYPE>Voucher</TYPE>${flt}</ENVELOPE>`;
  assert.match(f(col('<SVFROMDATE>20260501</SVFROMDATE><SVTODATE>20260531</SVTODATE>', '')), /<SVFROMDATE TYPE="Date">1-May-2026<\/SVFROMDATE><SVTODATE TYPE="Date">31-May-2026<\/SVTODATE>/);
  assert.match(f(col('', '<SYSTEM TYPE="Formulae" NAME="F">$Date &gt;= $$Date:"1-May-2026" AND $Date &lt;= $$Date:"8-May-2026"</SYSTEM>')), /<SVFROMDATE TYPE="Date">1-May-2026<\/SVFROMDATE><SVTODATE TYPE="Date">8-May-2026/);
  const pl = '<ENVELOPE><HEADER><TALLYREQUEST>Export</TALLYREQUEST><TYPE>Data</TYPE><ID>Profit and Loss</ID></HEADER><SVFROMDATE>20260501</SVFROMDATE></ENVELOPE>'; assert.equal(f(pl), pl);
  const im = '<ENVELOPE><HEADER><TALLYREQUEST>Import Data</TALLYREQUEST></HEADER><SVFROMDATE>20260501</SVFROMDATE></ENVELOPE>'; assert.equal(f(im), im);
});

test('GST and cess rates are read from a ledger name however it is written', () => {
  const a = HTML.indexOf('function gaNameRate('), box = {}; vm.createContext(box); vm.runInContext(HTML.slice(HTML.indexOf('const odLev = '), HTML.indexOf('\n// a tax / settlement ledger', a)).replace(/^const /gm, 'var '), box);
  const c = { 'GST SALES @ 28%+ CESS @ 28.37': [28, 28.37], 'GST Sales @ 28% + Cess @ 168 %': [28, 168], 'Gst Pur 28+Cess 95.6%': [28, 95.6], 'GST PUR @28+CESS(80.40%)': [28, 80.4], 'GST SALES @ 28+Cess': [28, null], 'GST SALES@40%': [40, 0], 'GST  PUR @3%': [3, 0], 'RENT RECEIVED - GST': [null, 0], 'Sales 2025-26': [null, 0], 'APMC Cess 1%': [null, 0] };
  Object.entries(c).forEach(([n, [r, z]]) => { const o = box.gaNameRate(n); assert.equal(o.r, r, n); assert.equal(o.cess, z, n); });
});

test('GST words misspelt by the staff are read right, and genuine words are left alone', () => {
  const a = HTML.indexOf('const odLev = '), b = HTML.indexOf('// a tax / settlement ledger', a), box = {}; vm.createContext(box); vm.runInContext(HTML.slice(a, b).replace(/^const /gm, 'var '), box);
  ['Urd Examted Purchases', 'GST Sales Exemted', 'GST PURCHASE EXEMPTED', 'Exmpt Sales', 'Excempted', 'Sales Nill Rated'].forEach(n => assert.ok(box.odExempt(n), n));
  ['GST PURCHASE @ 5%', 'Export Sales', 'Except Sales', 'Vanilla Sales 18%', 'Nilgiris Purchase', 'Anil Traders', 'Extra Charges'].forEach(n => { assert.ok(!box.odExempt(n), n); assert.equal(box.odFix(n), n); });
  assert.equal(box.odFix('CGTS @ 9%'), 'CGST @ 9%'); assert.equal(box.odFix('Input SGTS'), 'Input SGST'); assert.equal(box.odFix('Reserve & Surplus'), 'Reserve & Surplus'); assert.equal(box.gaNameRate('GST SALES 18 PERCENT').r, 18);
});

test('VERSION.txt carries the same stamp as the page, so an old copy can be told', () => {
  const v = require('fs').readFileSync(require('path').join(__dirname, '..', 'VERSION.txt'), 'utf8').trim(), m = HTML.match(/Updated on (\d\d-\d\d-\d{4} \d\d:\d\d) IST/); assert.equal(v, m[1]);
});

test('3B vs GSTR-1 vs books: a total that agrees does not hide a wrong head or a wrong table', () => {
  const a = HTML.indexOf('function g3Why('), box = { tdR2: n => Math.round(n * 100) / 100, fmt: n => String(n), ga: { books: {} } }; vm.createContext(box); vm.runInContext(HTML.slice(a, HTML.indexOf('\n  return out; }', a) + 16), box);
  const o = (tx, ex, ig, cg) => ({ tx, ex, v: tx + ex, ig, cg, sg: cg, ce: 0, gst: ig + 2 * cg }), run = r => box.g3Why({ fy: 2025, rows: [{ m: 'July', ...r }] }).map(w => w.t);
  assert.equal(run({ r1: o(100, 50, 0, 9), r3: o(100, 50, 0, 9), bk: o(100, 50, 0, 9) }).length, 0);
  assert.match(run({ r1: o(100, 50, 0, 9), r3: o(150, 0, 0, 9), bk: o(100, 50, 0, 9) })[0], /books agree with GSTR-1, so GSTR-3B looks wrong/);
  assert.match(run({ r1: o(100, 0, 18, 0), r3: o(100, 0, 0, 9), bk: o(100, 0, 0, 9) })[0], /so GSTR-1 looks wrong/);
  assert.match(run({ r1: o(200, 0, 0, 18), r3: o(100, 0, 0, 9) })[0], /s\.50 CGST Act/);
});

test('Signs from Tally: a normal sale is plus, a credit note is minus, and a bank with money in it is plus', () => {
  assert.ok(HTML.includes("tx = v.ents.filter(e => line(v, e) && !isEx(e.l)).reduce((s, e) => s + e.a, 0)"), 'sales are credits, and Tally sends credits as plus');
  assert.ok(!/tx = -v\.ents\.filter\(e => line/.test(HTML));
  assert.ok(!/return L \? (tdR2\()?-L\.v/.test(HTML), 'gaParseGS already gives a debit balance as plus');
});
test('Example data stays off unless the address asks for it', () => {
  const at = HTML.indexOf('<script id="demoTally">'), head = HTML.slice(at, at + 200);
  assert.ok(at > 0 && /if \(!\/\[\?&\]demo\\b\/\.test\(location\.search\)\) return;/.test(head));
  assert.match(HTML.slice(HTML.indexOf('<script id="demoFill">'), HTML.indexOf('<script id="demoFill">') + 120), /if \(!window\.DEMO\) return;/);
});

test('GSTR-3B against books, With inventory: a sales or purchase ledger is a value even when its name says IGST or Cess', () => {
  const src = grab('gaRateBooks');
  assert.match(src, /head = n => n in hMemo \? hMemo\[n\] : \(hMemo\[n\] = isVal\(n\) \|\| gstVal\(n\) \? null :/, 'the Tally group is asked before the words of the name');
  assert.match(src, /if \(whole && it\.some\(i => i\.r != null\)\) it\.forEach/, 'item rates are used when the items add up to the ledger line');
  assert.match(src, /rateIn = n => odExempt\(n\) \? 0 : tdRateIn\(n\)/, 'an exempt ledger is exempt by its name');
});

test('GST TDS with the tax head "State Cess" is not SGST, and real GST ledgers keep their head', async () => {
  const led = (n, p, tt, d) => ({ getAttribute: () => n, querySelector: t => ({ textContent: { PARENT: p, TAXTYPE: tt, GSTDUTYHEAD: d }[t] || '' }) });
  const L = [led('GST TDS', 'Duties & Taxes', 'Others', 'State Cess'), led('GST TCS', 'Duties & Taxes', 'Others', 'State Tax'), led('SGST @ 9 %', 'Duties & Taxes', 'GST', 'SGST/UTGST'), led('Input SGST', 'Duties & Taxes', 'GST', 'State Tax'), led('CGST @ 9 %', 'Duties & Taxes', 'GST', 'CGST'), led('Igst @ 18%', 'Duties & Taxes', 'GST', 'IGST'), led('Cess', 'Duties & Taxes', 'GST', 'Cess'), led('GST PUR @ 18%', 'Purchase Accounts', 'Others', 'CGST')];
  for (const ledgers of [[], L.map(l => ({ name: l.getAttribute(), parent: l.querySelector('PARENT').textContent }))]) {
    const box = sandbox(['tdPrimary', 'tdLoadDutyHeads'], { state: { ledgers, groupParent: {} }, tdLedgerMap: {}, tdCollection: async () => ({ querySelectorAll: () => L }) });
    await box.tdLoadDutyHeads();
    assert.deepEqual({ ...box.state.ledHead }, { 'sgst @ 9 %': 's', 'input sgst': 's', 'cgst @ 9 %': 'c', 'igst @ 18%': 'i', cess: 'z' });
  }
});

test('GST Abstract: the ledger list is read before the bills, and the title carries no DRAFT line', () => {
  assert.match(grab('gaGstFromLedgers'), /^async function gaGstFromLedgers\([^)]*\) \{\s*await gaLedList0\(\);/);
  assert.ok(!/DRAFT, DO NOT USE/.test(HTML));
  const box = sandbox(['gaCheckNote']);
  assert.equal(box.gaCheckNote('NOT READ: the bills'), 'Check before filing: not read from Tally: the bills. Fetch the books again.');
});

test('Guard: CGST and SGST must be equal, both ways, and the check names the ledger and the voucher', () => {
  const box = sandbox(['gaHalfOf', 'gaHalfGap', 'gaHalfChecks'], { tdR2: n => Math.round(n * 100) / 100, fmt: n => (+n).toFixed(2), tdD: d => d, tdIso: d => d, GA_MON: ['April', 'May', 'June', 'July'] });
  const hd = n => /cgst/i.test(n) ? 'c' : /sgst|sgt tds/i.test(n) ? 's' : '', b = { d: '20250430', no: '1', vt: 'Journal', party: 'Platform' }, run = (ents, sale) => { const H = []; box.gaHalfOf(H, ents, hd, sale, b); return H; };
  assert.equal(run([{ n: 'CGST', a: -90 }, { n: 'SGST', a: -90.5 }], false).length, 0, 'rounding is left alone');
  const h = run([{ n: 'SGT TDS', a: -566.48 }, { n: 'Platform', a: 566.48 }], false), c = run([{ n: 'CGST', a: 50 }, { n: 'Party', a: -50 }], true);
  const out = box.gaHalfChecks({ 0: { itCg: 1000, itSg: 1566.48, cg: 10, sg: 10, half: h }, 1: { cg: 60, sg: 10, itCg: 5, itSg: 5, half: c }, 2: { cg: 5, sg: 5.9, itCg: 7, itSg: 7 }, 3: { itCg: 0, itSg: 20, cg: 0, sg: 0 } });
  assert.equal(out.map(x => x.m).join(), 'April,May,July');
  assert.match(out[0].detail, /SGST is ₹566\.48 more.*"SGT TDS".*Journal 1 of 20250430/); assert.match(out[1].what, /output tax/); assert.match(out[1].detail, /CGST is ₹50\.00 more/); assert.match(out[2].detail, /Check the GST ledgers/);
  assert.ok(HTML.indexOf("cat: 'CGST and SGST not equal'") < HTML.indexOf("cat: 'ITC lost (time limit)'"), 'an unequal half is never called lost ITC');
});

// ---- faults seen on five real companies, 23 Dec 2026 ----
test('Main groups: Tally\'s "Primary" is the top, not a group, so a sales ledger is under Sales Accounts', () => {
  const box = sandbox(['tdPrimary'], { state: {} }); box.state = { ledgers: [{ name: 'Sales', parent: 'Sales Accounts' }, { name: 'Shop', parent: 'Local' }], groupParent: { 'sales accounts': 'primary', local: 'purchase accounts', 'purchase accounts': '' } };
  assert.equal(box.tdPrimary('Sales'), 'sales accounts'); assert.equal(box.tdPrimary('Shop'), 'purchase accounts');
  assert.ok(HTML.includes("toLowerCase().replace(/^\\W*primary$/, '')"), 'the word Primary is taken off when the groups are read');
});

test('Credit and debit notes: the ledger decides output or input tax, not the voucher type', () => {
  const G = { Sales: 'sales accounts', Purchase: 'purchase accounts', Party: 'current liabilities' }, box = sandbox(['gaSaleSide'], {}); box.tdPrimary = n => G[n] || '';
  assert.equal(box.gaSaleSide('Credit Note', ['Party', 'Purchase']), false); assert.equal(box.gaSaleSide('Debit Note', ['Party', 'Sales']), true);
  assert.equal(box.gaSaleSide('Credit Note', ['Party', 'Sales']), true); assert.equal(box.gaSaleSide('Debit Note', ['Party', 'Purchase']), false); assert.equal(box.gaSaleSide('Journal', ['Party']), false);
});

test('Reverse charge on an IGST ledger is IGST, else CGST and SGST', () => {
  const box = sandbox(['gaRcmRt', 'gaRcmAdd'], {}); box.rcmGrp = () => ''; box.odFix = n => n; box.gaNameRate = () => ({ r: null }); const o = { rcTx: 0, rcIg: 0, rcCg: 0, rcSg: 0 };
  box.gaRcmAdd(o, 'Freight Charges-IGST RCM', 1000); box.gaRcmAdd(o, 'Shop Rent RCM', 1000); assert.deepEqual({ ...o }, { rcTx: 2000, rcIg: 50, rcCg: 90, rcSg: 90 });
});

test('Only the group in Tally makes a ledger tax, and "NO RCM" is not reverse charge', () => {
  const G = { 'igst services @ 18%': 'sales accounts', 'alpha integrated solutions': 'sundry creditors', 'igst @ 18%': 'duties & taxes', 'rent received': 'indirect incomes', 'packing charges-igst': 'indirect expenses' };
  const box = sandbox(['gstVal', 'rcmName', 'rcmNot', 'gaOtherSupply'], {}); box.gstPure = () => false; box.GST_PARTY_GRP = /^x$/; box.odFix = n => n; box.odExempt = () => false; box.tdPrimary = n => G[n.toLowerCase()] || ''; box.tdUnder = (n, re) => re.test(G[n.toLowerCase()] || ''); box.GST_VAL_GRP = /^(sales accounts|sundry creditors|indirect incomes|indirect expenses)$/; box.gaNameRate = n => ({ r: +((n.match(/(\d+)%/) || [])[1] || 0) || null });
  assert.equal(box.gstVal('IGST SERVICES @ 18%'), true); assert.equal(box.gstVal('Alpha Integrated Solutions'), true); assert.equal(box.gstVal('IGST @ 18%'), false);
  ['Labour Charges (Rcm)', 'Tour Expenses -Rcm', 'Rent Reverse Charge'].forEach(n => assert.equal(box.rcmName(n), true, n));
  ['Tour Expenses-NO RCM', 'Freight (without RCM)', 'Rent - RCM not applicable', 'Not liable to RCM', 'ITC Reversed'].forEach(n => assert.equal(box.rcmName(n), false, n));
  const hd = n => n === 'IGST @ 18%' ? 'i' : '';
  assert.deepEqual({ ...box.gaOtherSupply([{ n: 'IGST SERVICES @ 18%', a: 100000 }, { n: 'Packing Charges-Igst', a: 1500 }, { n: 'IGST @ 18%', a: 18270 }], hd, 0) }, { 'Packing Charges-Igst': 1500 });
  assert.deepEqual({ ...box.gaOtherSupply([{ n: 'IGST SERVICES @ 18%', a: 100000 }, { n: 'Packing Charges-Igst', a: 1500 }, { n: 'IGST @ 18%', a: 18000 }], hd, 0) }, {}); // no GST charged on the packing
});

const GRP = { 'igst @ 18%': 'duties & taxes', 'cgst on purchase 9%': 'duties & taxes', 'sgst @ 9%': 'duties & taxes', 'cgst @ 9%': 'duties & taxes', 'odd name': 'duties & taxes', 'alpha integrated traders': 'sundry creditors', 'central traders advance': 'loans & advances (asset)', 'input igst': 'loans & advances (asset)', 'igst sales': 'sales accounts', 'office rent': 'indirect incomes', 'old machine': 'fixed assets', 'bank': 'bank accounts', 'purchase': 'purchase accounts' };
const gstBox = names => { const box = sandbox(names, {}); Object.assign(box, { rcmGrp: () => '', rcmLed: n => /rcm/i.test(n), odFix: n => n, state: { ledHead: { 'odd name': 'c' } }, tdPrimary: n => GRP[String(n).toLowerCase()] || '', tdUnder: (n, re) => re.test(GRP[String(n).toLowerCase()] || ''), GST_VAL_GRP: /^(sales accounts|purchase accounts|indirect incomes|fixed assets|sundry creditors|bank accounts)$/, GST_PARTY_GRP: /^(sundry creditors|bank accounts)$/, gstPure: n => /^(output )?igst @ \d+%$/i.test(n) }); return box; };
test('Tax ledger: the group first, then the duty head, then the name', () => {
  const box = gstBox(['gstVal', 'gstHead']); Object.entries({ 'IGST @ 18%': 'i', 'CGST on Purchase 9%': 'c', 'Odd Name': 'c', 'Input IGST': 'i', 'Alpha Integrated Traders': '', 'Central Traders Advance': '', 'IGST Sales': '' }).forEach(([n, h]) => assert.equal(box.gstHead(n), h, n));
});
test('Rent, commission or an asset sold by Journal is output tax; an asset bought is not', () => {
  const box = gstBox(['gstVal', 'gstHead', 'gaIncLed', 'gaOutTax', 'gaSaleSide']), J = (...E) => box.gaSaleSide('Journal', E.map(e => e[0]), E.map(([n, a]) => ({ n, a })), box.gstHead);
  assert.equal(J(['Party', -11800], ['Office Rent', 10000], ['CGST @ 9%', 900], ['SGST @ 9%', 900]), true); assert.equal(J(['Party', -118], ['Old Machine', 100], ['CGST @ 9%', 9], ['SGST @ 9%', 9]), true);
  assert.equal(J(['Party', 118], ['Old Machine', -100], ['CGST @ 9%', -9], ['SGST @ 9%', -9]), false); assert.equal(J(['Party', 118], ['Purchase', -100], ['CGST @ 9%', -9], ['SGST @ 9%', -9]), false); assert.equal(J(['CGST @ 9%', -9], ['Bank', 9]), false);
});
test('The return is never copied into the books: a different RCM rate is named', () => {
  assert.equal(HTML.includes('gaRcmFromReturn'), false); const box = sandbox(['tdR2', 'gaRcmRate'], {}), b = { rcTx: 10000, rcIg: 0, rcCg: 900, rcSg: 900 };
  assert.deepEqual({ ...box.gaRcmRate({ rcTx: 10000, rcIg: 0, rcCg: 250, rcSg: 250 }, b) }, { ret: 5, bk: 18 }); assert.equal(b.rcCg, 900); assert.equal(box.gaRcmRate({ ...b }, b), null);
});
test('Set-off: cess is in the liability and only cess credit pays it', () => {
  const box = sandbox(['tdR2', 'gaSetoffMonth', 'gaSetoff'], {}); box.GA_MON = ['April', 'May']; box.ga = { r3: { 0: { ig: 100, cg: 0, sg: 0, ce: 50, itIg: 100, itCe: 20, cash: 30 }, 1: { ig: 0, cg: 0, sg: 0, ce: 10, itIg: 40, itCe: 0, cash: 10 } } };
  const S = box.gaSetoff(); assert.equal(S[0].opt, 30); assert.equal(S[0].extra, 0); assert.equal(S[1].opt, 10); assert.equal(S[1].extra, 0);
});
test('Orders and memorandum vouchers are not entries, and foreign currency is read in rupees', () => {
  const box = sandbox(['VCH_NOT', 'vchOut', 'tdAmt'], {}); box.state = { vchBase: { 'so-local': 'Sales Order', 'credit sales': 'Sales' } };
  ['Sales Order', 'SO-Local', 'Purchase Order', 'Memorandum', 'Reversing Journal', 'Delivery Note'].forEach(t => assert.equal(box.vchOut(t), true, t)); ['Sales', 'Credit Sales', 'Journal', 'Purchase'].forEach(t => assert.equal(box.vchOut(t), false, t));
  Object.entries({ '-$1,000.00 @ ₹ 83.00/$ = -₹ 83,000.00': -83000, '$1000.00 @ ₹ 83.00/$ = ₹ 83000.00': 83000, '-1234.50': -1234.5, '1,00,000.00': 100000, '': 0 }).forEach(([t, v]) => assert.equal(box.tdAmt(t), v, t));
});
test('No "pay by DRC-03" while the double check differs or the bills do not tally', () => {
  const a = HTML.indexOf('  const NOPAY = '), box = sandbox([], {}); vm.runInContext(HTML.slice(a, HTML.indexOf('\n', a)).replace(/^\s*const /, 'var '), box); box.gaDraft = () => 'DOUBLE CHECK DIFFERS: x';
  const t = 'Short paid: pay with interest (DRC-03) and show in GSTR-9.'; assert.equal(/DRC-03|[Ss]hort paid/.test(box.held(t)), false); assert.match(box.held(t), /not proved yet/); box.gaDraft = () => ''; assert.equal(box.held(t), t);
});

// ---- entries that could damage the books (25 Dec 2026) ----
const oneBox = () => { const box = sandbox(['tdR2', 'p2Norm', 'p2Loose', 'grFyFind', 'grFyOut', 'p2Fy', 'r6FyOf', 'p2FyClash', 'p2Same', 'p2YrOff', 'p2OneVch'], {}); return box; };
const PV = (vno, no, d, amt, x = {}) => ({ vt: 'Purchase', vno, no, d, vd: d, party: 'Sup', gst: 'G1', ents: [{ l: 'Sup', a: amt }], amt, ...x });
test('A bill finds its own voucher: the full number, the year and the amount, or none', () => {
  const box = oneBox(), A = PV('1', 'GST/101', '2025-07-05', 500), S = PV('2', 'SVC/101', '2025-07-06', 900), O = PV('3', '12', '2024-05-01', 700), N = PV('45', 'X-9', '2025-07-09', 100);
  assert.equal(box.p2OneVch([A, S, O, N], 'G1', 'Sup', 'SVC/101', '2025-07-06', 900), S); assert.equal(box.p2OneVch([A], 'G1', 'Sup', 'SVC/101', '2025-07-06', 900), null);
  assert.equal(box.p2OneVch([O], 'G1', 'Sup', '12', '2025-05-02', 700), null, 'last year\'s bill 12'); assert.equal(box.p2OneVch([N], 'G1', 'Sup', '45', '2025-07-09', 100), null, 'Tally\'s own voucher number is not the bill number');
  assert.equal(box.p2OneVch([A, PV('9', 'GST/101', '2025-07-05', 500)], 'G1', 'Sup', 'GST/101', '2025-07-05', 500), null, 'two that fit: none');
});
test('Bank lines: a payment and its return on one day are told apart by direction', () => {
  const box = sandbox(['bkInTally'], {}), V = [{ date: '2025-07-01', type: 'Receipt', ents: [{ l: 'Bank', a: -500 }, { l: 'X', a: 500 }] }];
  assert.deepEqual([...box.bkInTally([{ date: '2025-07-01', wd: 500 }, { date: '2025-07-01', dep: 500 }], V, 'Bank', () => false, 1)], [1]);
});
test('A blocked bill (s.17(5)) is posted with its GST in the cost', () => {
  const box = sandbox(['tdR2', 'p2Plan'], {}); Object.assign(box, { p2Party: () => ({ n: 'Sup' }), p2PurLed: () => ({ n: 'Purchase 18%' }), p2TaxLed: h => ({ n: 'Input ' + h }), p2RoLed: () => ({ n: 'Round Off' }) });
  const o = { parts: [{ r: 18, tx: 1000, ig: 0, cg: 90, sg: 90, ce: 0 }], tot: 1180, itc: { k: 'blk' } }; assert.equal(JSON.stringify(box.p2Plan(o).lines.map(l => [l.n, l.a])), '[["Purchase 18%",1180]]'); o.itc = null; assert.equal(box.p2Plan(o).lines.length, 3);
});
test('Move to next month changes the date in place and never sends a delete', () => { const src = grab('nfMove'); assert.equal(/ACTION="Delete"/i.test(src), false); assert.match(src, /setAttribute\('ACTION', 'Alter'\)/); assert.match(src, /not proved/); });
test('Loan schedule: a balance of principal is not the principal paid, and opening less closing proves it', () => {
  const box = sandbox(['tdR2', 'LD_DATE_STRICT', 'LD_DATE', 'ldNum', 'ldIso', 'ldSchedule'], {}); box.ldReceipts = () => []; Object.assign(box, { tdIsoDate: d => d.replace(/(\d\d)\/(\d\d)\/(\d{4})/, '$3-$2-$1') });
  const R = [[100000, 9000, 1000, 8000], [92000, 9000, 920, 8080], [83920, 9000, 839, 8161], [75759, 9000, 758, 8242]];
  const L = ['Due Date  Opening Principal  EMI  Interest  Principal  Closing Principal', ...R.map(([o, e, i, p], k) => `05/0${k + 4}/2025  ${o}.00  ${e}.00  ${i}.00  ${p}.00  ${o - p}.00`)], S = box.ldSchedule(L);
  assert.equal(S.length, 4); assert.equal(S[0].int, 1000); assert.equal(S[0].prin, 8000); assert.equal(!!S.unsure, false);
  const T = box.ldSchedule(['Due Date  EMI  Principal Outstanding  Interest', ...R.map(([o, e, i, p], k) => `05/0${k + 4}/2025  ${e}.00  ${i}.00  ${p}.00`)]); assert.equal(!!T.unsure, true, 'not proved: not posted');
});
test('Pasted amounts cut by their own comma are refused', () => {
  const box = sandbox(['ixCut'], {}), c = l => l.split(',');
  assert.equal(box.ixCut('01-07-2025,Payment,Rent,Cash,12,500', c('01-07-2025,Payment,Rent,Cash,12,500'), 4), true); assert.equal(box.ixCut('01-07-2025,Payment,Rent,Cash,12500,July rent', c('01-07-2025,Payment,Rent,Cash,12500,July rent'), 4), false);
  const src = grab('buildBulkVouchers'); assert.match(src, /is not a GST rate/); assert.match(src, /has no amount/);
});
test('A purchase entered by Journal with TDS payable is read; a set-off is not', () => {
  const box = gstBox(['tdR2', 'gstVal', 'gstHead', 'rcmName', 'rcmNot', 'tdGstJournal']); GRP['tds payable'] = 'duties & taxes'; GRP['audit fees'] = 'indirect expenses'; const v = { querySelector: t => ({ textContent: t === 'PARTYLEDGERNAME' ? 'Alpha Integrated Traders' : '' }) }, g = { 'Alpha Integrated Traders': '29ABCDE1234F1Z5' };
  const j = box.tdGstJournal(v, [{ l: 'Audit Fees', a: -10000 }, { l: 'CGST @ 9%', a: -900 }, { l: 'SGST @ 9%', a: -900 }, { l: 'TDS Payable', a: 1000 }, { l: 'Alpha Integrated Traders', a: 10800 }], g); assert.equal(j.cg, 900); assert.equal(j.sg, 900); assert.equal(j.ig, 0); assert.equal(j.tx, 10000);
  assert.equal(box.tdGstJournal(v, [{ l: 'CGST @ 9%', a: -900 }, { l: 'IGST @ 18%', a: 900 }], g), null);
});
test('A GST challan needs more than the same amount', () => {
  const box = sandbox(['gycEvid'], {}); box.gstVal = () => false; const no = () => false, r = { ref: '25072900012345' };
  assert.equal(!!box.gycEvid({ narr: 'NEFT shop rent July', ents: [{ l: 'Shop Rent', a: -2000 }] }, r, no), false); assert.equal(!!box.gycEvid({ narr: 'CBIC GST', ents: [{ l: 'Shop Rent', a: -2000 }] }, r, no), true); assert.equal(!!box.gycEvid({ narr: 'UTR 25072900012345', ents: [{ l: 'X', a: -1 }] }, r, no), true);
  const src = grab('gycWork'); assert.match(src, /gycFileChecks\(sc\)\.filter\(c => c\.block\)/);
});
test('Day book: the old form of a voucher goes only after the new one is read back', () => {
  const src = grab('ovDbSave'); assert.ok(src.indexOf('gone.push(d)') > src.indexOf('tdVouchersByMonth')); assert.ok(src.indexOf('gone.map(d => d.xml)') > src.indexOf('gone.push(d)')); assert.equal(/out\.push\(ibDel/.test(grab('dbExportAlteredXml')), false);
});

test('GST Abstract: the company of the returns is found by GSTIN, then by name and year', () => {
  const a = HTML.indexOf("  const nm = x => String(x || '').toUpperCase().replace(/\\b(M\\/S|THE|AND|PVT|LTD|PRIVATE|LIMITED)\\b|\\b(F"), box = sandbox([], {}); vm.runInContext(HTML.slice(a, HTML.indexOf('  const memo = {}, re =', a)).replace(/^\s*const /gm, 'var '), box); box.fuzzyScore = (a, b) => a === b ? 1 : 0;
  const A = '29ABCDE1234F1Z5', B = '29PQRST6789K1Z2', P = (L, g, t, fy = '2025-26') => (box.gaPickCo(L, g, t, fy) || {}).name;
  assert.equal(P([{ name: 'Shri Lakshmi Traders', gst: [A] }, { name: 'Best Shop', gst: [B] }], A, 'SRI LAXMI TRADERS'), 'Shri Lakshmi Traders', 'spelt differently, same GSTIN');
  assert.equal(P([{ name: 'SRI LAXMI TRADERS', gst: [B] }], A, 'SRI LAXMI TRADERS'), undefined, 'same name, another GSTIN');
  const L = [{ name: 'Sunrise- 2024-25', gst: [A] }, { name: 'Sunrise- 2025-26', gst: [A] }, { name: 'Best Shop', gst: [] }]; assert.equal(P(L, A, 'X'), L[1].name); assert.equal(P(L, A, 'X', '2023-24'), undefined);
  assert.equal(P([{ name: 'M/s Sunrise Services', gst: [] }], A, 'SUNRISE SERVICES'), 'M/s Sunrise Services', 'no GSTIN in Tally: the name');
});

test('A pure tax ledger kept under a party group is still tax; a supplier or a sales ledger is not', () => {
  const box = gstBox(['gstPure', 'gstVal', 'gstHead']); GRP['igst @ 28%'] = 'sundry creditors'; GRP['output igst'] = 'sales accounts'; assert.equal(box.gstHead('IGST @ 28%'), 'i'); assert.equal(box.gstHead('Alpha Integrated Traders'), ''); assert.equal(box.gstHead('Output IGST'), ''); assert.equal(box.gstPure('IGST SERVICES @ 18%'), false);
});

test('Reverse charge by the ledger or by a group above it; "No RCM" wins, and a "No Rev Charge" group needs the ledger to say so', () => {
  const box = sandbox(['rcmName', 'rcmNot', 'rcmGrp', 'rcmLed'], {}); box.odFix = n => String(n).replace(/\brev[a-z]*\.?\s*ch[a-z]*g[a-z]*\b/gi, 'Reverse Charge');
  const P = { 'mr. a labour': 'Labour Charges Rev Charge', 'tour-no rcm': 'Tour Rev Charge', 'mr. b labour': 'Labour No Rev Charge', 'c lab rcm': 'Labour No Rev Charge', 'office': 'Indirect Expenses', 'deep': 'Team A' };
  box.ledIx = () => ({ by: new Map(Object.entries(P).map(([n, parent]) => [n, { name: n, parent }])) }); box.state = { groupParent: { 'team a': 'labour rev. charges', 'labour rev. charges': 'indirect expenses', 'labour charges rev charge': 'indirect expenses' } };
  assert.deepEqual(['Mr. A Labour', 'Tour-No RCM', 'Mr. B Labour', 'C Lab RCM', 'Office', 'Deep'].map(n => box.rcmLed(n)), [true, false, false, true, false, true]);
});
test('3B: Table 4(A)(3) is compared with 3.1(d) by itself and never becomes purchase ITC', () => {
  const box = sandbox(['tdR2', 'gaVal', 'gaR3Gap'], {}); box.fmt = String; box.GA_MON = ['April', 'May']; const r = { itIg: 2905, itCg: 900, itSg: 900, rcIg: 290.5, rcCg: 900, rcSg: 900, r3Ig: 2905, r3Cg: 900, r3Sg: 900 }; box.ga = { r3: { 1: r, 0: { ...r, r3Ig: 290.5 } } };
  assert.equal(box.gaVal(r, 'itIg'), 0); const g = box.gaR3Gap(1); assert.equal(g[4], 2614.5); assert.match(g[6], /RCM credit does not equal RCM tax/); assert.equal(box.gaR3Gap(0), null);
  assert.equal(box.gaVal({ itIg: 1000, rcIg: 300 }, 'itIg'), 700, 'an older 3B without the row: the RCM tax');
});

test('No code is hidden behind a // comment on the same line', () => {
  const bad = HTML.split('\n').filter(l => l.length < 4000 && /[;{})\w] \/\/ [^"'`]*[a-z)] if \([^)]*\) \{ .*;/.test(l) && !/^\s*\/\//.test(l)); assert.deepEqual(bad.map(l => l.trim().slice(0, 120)), []);
});

test('Balances are asked with both dates, and the period is put back with a report', () => {
  const box = sandbox(['odTypedDates'], {}), MM = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']; box.odPerYmd = s => { const m = String(s).match(/(\d+)-(\w{3})-(\d{4})/); return m[3] + String(MM.indexOf(m[2]) + 1).padStart(2, '0') + m[1].padStart(2, '0'); }; box.spIso = () => '2026-12-23'; box.tdFyR = () => ({ s: '2026-04-01', e: '2027-03-31' });
  const q = (f, sv) => `<ENVELOPE><HEADER><TALLYREQUEST>Export</TALLYREQUEST><TYPE>Collection</TYPE><ID>TDFetch</ID></HEADER><STATICVARIABLES>${sv}</STATICVARIABLES><COLLECTION><TYPE>Ledger</TYPE><FETCH>${f}</FETCH></COLLECTION></ENVELOPE>`;
  const a = box.odTypedDates(q('Name,ClosingBalance', '<SVTODATE>20260331</SVTODATE>')); assert.match(a, /<SVTODATE TYPE="Date">31-Mar-2026</); assert.match(a, /<SVFROMDATE TYPE="Date">1-Apr-2025</);
  const b = box.odTypedDates(q('Name,ClosingBalance', '')); assert.match(b, /1-Apr-2026/); assert.match(b, /23-Dec-2026/); assert.ok(!/SVFROMDATE/.test(box.odTypedDates(q('Name,Parent', ''))));
  assert.match(HTML, /<TYPE>Data<\/TYPE><ID>ODPerFY<\/ID>/);
});

test('Statements: personal payments under Capital Account are drawings, not one more partner', () => {
  const box = sandbox(['vfsPersonal'], {}); assert.ok(box.vfsPersonal({ name: 'Lic', cy: 93514, py: 0 })); assert.ok(box.vfsPersonal({ name: 'Income Tax Paid', cy: 199721, py: 0 }));
  assert.ok(!box.vfsPersonal({ name: 'Capital', cy: -15220912, py: -15220912 })); assert.ok(!box.vfsPersonal({ name: 'Partner A', cy: 500, py: 0 }));
});

test('Double check: SQLite adds the bills up again, and a wrong figure is named', async () => {
  const zlib = require('node:zlib'), js = HTML.slice(HTML.indexOf("const TD_SQLJS_GZ"), HTML.indexOf('</script>', HTML.indexOf("const TD_SQLJS_GZ"))), un = n => zlib.gunzipSync(Buffer.from(js.match(new RegExp(n + " = '([^']+)'"))[1], 'base64'));
  const m = { exports: {} }; new Function('module', 'exports', 'require', '__dirname', '__filename', un('TD_SQLJS_GZ').toString())(m, m.exports, require, __dirname, __filename); const SQL = await m.exports({ wasmBinary: un('TD_SQLWASM_GZ') });
  const G = { 'sales accounts': 'primary', 'purchase accounts': '', 'duties & taxes': 'current liabilities', 'current liabilities': '', 'sundry debtors': 'current assets', 'current assets': '', 'bank accounts': 'current assets', 'indirect incomes': '' };
  const a = HTML.indexOf('const odLev = '), box = sandbox(['tdR2'], { TextDecoder, Uint8Array, console }); vm.runInContext(HTML.slice(a, HTML.indexOf('// a tax / settlement ledger', a)).replace(/^const /gm, 'var '), box); vm.runInContext(js.slice(js.indexOf('const DBL = ')).replace(/^const /gm, 'var '), box);
  Object.assign(box, { tdAmt: x => parseFloat(x) || 0, vchOut: t => /^(sales order|memorandum)$/i.test(t || ''), tdUnder: () => false, gstPure: () => false, rcmLed: n => /\brcm\b/i.test(n), rcmGrp: () => '', rcmName: n => /\brcm\b/i.test(n), gstVal: n => /party|bank|round|sales|purchase/i.test(n), gaIncLed: () => false });
  box.DBL.SQL = SQL; box.GA_MON = ['April']; box.fmt = String; box.state = { ledHead: {}, groupParent: G, ledgers: [['Sales', 'Sales Accounts'], ['Purchase', 'Purchase Accounts'], ['CGST', 'Duties & Taxes'], ['SGST', 'Duties & Taxes'], ['Party', 'Sundry Debtors'], ['Bank', 'Bank Accounts'], ['Round Off', 'Indirect Incomes']].map(([name, parent]) => ({ name, parent })) };
  const V = (t, E, live = true) => ({ d: '20250405', t, n: '1', id: '', live, E }), raw = () => [V('Sales', [['Party', '-118'], ['Sales', '100'], ['CGST', '9'], ['SGST', '9']]), V('Sales', [['Party', '-50'], ['Sales', '50']]), V('Sales', [['Party', '-70'], ['Sales', '70']], false),
    V('Credit Note', [['Party', '236'], ['Purchase', '-200'], ['CGST', '-18'], ['SGST', '-18']]), V('Journal', [['CGST', '-7'], ['Bank', '6.5'], ['Round Off', '0.5']])];
  const B = () => ({ 0: { tx: 100, ex: 50, pur: 200, exIn: 0, ig: 0, cg: 9, sg: 9, itB: { i: 0, c: 18, s: 18 } } });
  box.DBL.raw = raw(); let d = await box.dblGst(B(), 2025, true); assert.equal(d.ok, true, JSON.stringify(d.diff)); assert.equal(d.vouchers, 5);
  // a supplier called "... Integrated ..." is never tax, "CGST on Purchase 9%" is, a commission journal is output, orders are left out by dblTake
  box.gaIncLed = n => n === 'Commission'; box.state.ledgers.push({ name: 'Alpha Integrated Traders', parent: 'Sundry Creditors' }, { name: 'CGST on Purchase 9%', parent: 'Duties & Taxes' }, { name: 'IGST', parent: 'Duties & Taxes' }, { name: 'Commission', parent: 'Indirect Incomes' }, { name: 'Machine', parent: 'Fixed Assets' }); G['sundry creditors'] = 'current liabilities'; G['fixed assets'] = '';
  box.DBL.raw = [V('Purchase', [['Alpha Integrated Traders', '118000'], ['Purchase', '-100000'], ['IGST', '-18000']]), V('Purchase', [['Party', '1180'], ['Purchase', '-1000'], ['CGST on Purchase 9%', '-90'], ['SGST', '-90']]), V('Journal', [['Party', '-11800'], ['Commission', '10000'], ['CGST', '900'], ['SGST', '900']]), V('Journal', [['Party', '-118'], ['Machine', '100'], ['CGST', '9'], ['SGST', '9']]), V('Payment', [['CGST', '-700'], ['Bank', '700']])];
  const good = { 0: { tx: 0, ex: 0, pur: 101000, exIn: 0, ig: 0, cg: 909, sg: 909, itB: { i: 18000, c: 90, s: 90 } } }; d = await box.dblGst(good, 2025, true); assert.equal(d.ok, true, JSON.stringify(d.diff));
  const w = B(); w[0].itB.c = 25; box.DBL.raw = raw(); d = await box.dblGst(w, 2025, true); assert.equal(d.ok, false); assert.equal(d.diff[0].what, 'ITC CGST on bills'); assert.equal(d.diff[0].b, 18);
});

// ---- Standalone (24 Dec 2026) ----
test('Passbook converter: a printed balance proves the entries before it, and a jump is shown, never corrected', () => {
  const box = sandbox(['tdR2', 'pbWalk', 'pbProve'], {}); box.r2 = box.tdR2; const R = (wd, dep, bal, src = 'a', x = {}) => ({ wd, dep, bal, src, ...x }), st = A => A.rows.map(r => r.st).join(' ');
  let A = box.pbProve({ open: 100, rows: [R(10, 0, 90), R(0, 5, null), R(5, 0, 90), R(1, 0, 80), R(0, 20, 100)] }); assert.equal(st(A), 'ok next ok bad ok'); assert.equal(A.rows[3].jump, -9); assert.equal(A.close, 100);
  A = box.pbProve({ open: 100, rows: [R(10, 0, 90), R(0, 5, 200, 'b'), R(1, 0, 199, 'b')] }); assert.equal(st(A), 'ok gap ok'); assert.equal(A.rows[1].jump, 105);
  A = box.pbProve({ open: 0, rows: [R(25000, 0, 25000), R(50, 0, 25050), R(0, 50, 25000)] }); assert.ok(A.owed, 'loan account: what is owed'); assert.equal(st(A), 'ok ok ok'); assert.equal(A.close, -25000);
  A = box.pbProve({ open: 0, card: true, rows: [R(0, 100, null), R(30, 0, -430)] }); assert.equal(A.open, -500); assert.ok(A.guess, 'the opening is worked back and said so');
  A = box.pbProve({ open: 50, rows: [R(10, 0, 40), R(0, 0, 40, 'a', { failed: 99 }), R(10, 0, 30)] }); assert.equal(st(A), 'ok fail ok');
});

test('Purchase register from any software: columns by heading, one bill on two lines, a missing column is named', () => {
  const box = sandbox(['tdR2', 'num', 'rgRead'], {}); box.r2 = box.tdR2; box.tdGridDate = c => /^\d{4}-\d\d-\d\d$/.test(c) ? c : ''; box.tdIsoDate = c => c; const g = '29ABCDE1234F1Z5', d = '2026-11-05';
  let r = box.rgRead([['Purchase Register'], ['Invoice Date', 'Invoice No.', 'Supplier Name', 'GSTIN of Supplier', 'Taxable Value', 'IGST Rate', 'IGST Amount', 'CGST Amount', 'SGST Amount', 'Cess'], [d, 'A1', 'X', g, '1,000', '', '', '90', '90', ''], [d, 'A1', 'X', g, '500', '', '', '12.5', '12.5', ''], [d, 'U1', 'Y', '', '100', '', '', '9', '9', ''], ['', 'Total', '', '', '1600', '', '', '111.5', '111.5', '']], 'f');
  assert.equal(r.rows.length, 1); assert.equal(r.rows[0].cgst, 102.5); assert.equal(r.rows[0].taxableValue, 1500); assert.equal(r.noG, 1);
  r = box.rgRead([['Date', 'Particulars', 'Voucher Type', 'Voucher No.', 'Supplier Invoice No.', 'Supplier Invoice Date', 'GSTIN/UIN', 'Gross Total', 'IGST PURCHASE @ 18%', 'Input IGST'], [d, 'X', 'Debit Note', '1', 'C9', d, g, '1180', '1000', '180']], 'f'); assert.equal(r.rows[0].igst, 180); assert.equal(r.rows[0].taxableValue, 1000); assert.equal(r.rows[0].docType, 'CN'); assert.equal(r.rows[0].rawDocNo, 'C9');
  assert.throws(() => box.rgRead([['Party', 'Bill No', 'Amount', 'GSTIN'], ['A', '1', '5', g]], 'f'), /invoice date, IGST/);
});

test('Standalone: the first script on the page stops every question to Tally', () => {
  assert.ok(HTML.indexOf('<script id="soloGate">') === HTML.indexOf('<script'), 'before any other script');
  const js = HTML.slice(HTML.indexOf('<script id="soloGate">') + 22, HTML.indexOf('</script>')), run = on => { const asked = [], c = { localStorage: { getItem: () => on ? '1' : null }, location: { search: '', href: 'http://127.0.0.1:9190/office-desk/', port: '9190' }, URL, Promise, TypeError, Error, XMLHttpRequest: function () {}, String }; c.window = c; c.fetch = u => { asked.push(u); return Promise.resolve(); }; c.XMLHttpRequest.prototype.open = () => {}; vm.runInContext(js, vm.createContext(c)); ['http://127.0.0.1:9000/', '/api/tally', 'http://localhost:9190/api/ping', '/desk/status', 'https://g-avinash21.github.io/office-desk/VERSION.txt'].forEach(u => Promise.resolve(c.window.fetch(u)).catch(() => {})); return asked.length; };
  assert.equal(run(false), 5); assert.equal(run(true), 2);
});

test('Passbook converter: an amount the OCR took from the balance is never shown as agreeing, unless the user corrects it', () => {
  const box = sandbox(['tdR2', 'pbWalk', 'pbProve'], {}); box.r2 = box.tdR2; const R = x => ({ wd: 10, dep: 0, bal: 90, src: 'a', ...x });
  assert.equal(box.pbProve({ open: 100, rows: [R({ ocr: 'amount taken from the running balance: check' })] }).rows[0].st, 'ocr'); assert.equal(box.pbProve({ open: 100, rows: [R({ ocr: 'x', ed: true })] }).rows[0].st, 'ok');
});

test('XML files for Tally carry the UTF-16 mark, so the rupee sign arrives as it is', () => {
  let got = null; const box = sandbox(['odXmlBlob'], { Blob: function (p) { got = p[0]; }, Uint8Array }); box.odXmlBlob('<A>\u20b9</A>'); assert.equal(got[0], 0xFF); assert.equal(got[1], 0xFE); assert.equal(Buffer.from(got.slice(2)).toString('utf16le'), '<A>\u20b9</A>');
  assert.ok(!/headers: \{ 'Content-Type': 'text\/plain' \}/.test(HTML), 'direct requests name their charset');
});

test('Bank statement PDF: the first entry takes its side from the column it is printed in, not from a guess', () => {
  const box = sandbox(['tdR2', 'pbFirst'], {}); box.r2 = box.tdR2; const c = (x2, s) => ({ x2, s }), L = [[90, '3,70,000.00', 240], [70, '17.70', 240], [50, '2,90,000.00', 305]].map(([y, s, x]) => ({ p: 1, y, text: s, cells: [c(x, s)] }));
  const rows = () => [{ p: 1, y: 90, wd: 0, dep: 370000, bal: 3288.89 }, { p: 1, y: 70, wd: 17.7, dep: 0, bal: 3271.19 }, { p: 1, y: 50, wd: 0, dep: 290000, bal: 293271.19 }];
  const P = box.pbFirst({ open: -366711.11, rows: rows() }, L); assert.equal(P.rows[0].wd, 370000); assert.equal(P.rows[0].dep, 0); assert.equal(P.open, 373288.89);
  assert.ok(!box.pbFirst({ open: -366711.11, rows: rows() }, [...L, { p: 1, y: 200, text: 'Opening Balance -3,66,711.11', cells: [] }]).flipped, 'a printed opening balance is stronger');
});

const a2dBox = () => sandbox(['tdR2', 'a2dMon', 'a2dOut', 'a2dName', 'a2dGst', 'a2dSpan', 'a2dList', 'a2dMatch', 'r37Fifo', 'a2dUnpaid'], { fmt: v => v.toFixed(2), tdD: d => d.split('-').reverse().join('-'), n2Last164: d => `${+d.slice(0, 4) + (+d.slice(5, 7) >= 4 ? 1 : 0)}-11-30`, n2Key: s => String(s).toUpperCase().replace(/[^A-Z0-9]/g, ''), grCore: s => (String(s).match(/\d+/g) || ['']).pop() });
test('2A / 2B, April to date: each result, and a missing 2B is never read as "not filed"', () => {
  const box = a2dBox(), G = '29AAACA1111A1Z1', bk = (no, date, cg, o = {}) => ({ kind: 'INV', party: 'S', ctin: G, no, vno: no, date, vdate: date, tx: 1000, ig: 0, cg, sg: cg, ce: 0, ...o }), pr = (no, d, cg, per, o = {}) => ({ g: G, nm: 'S', no, d, kind: 'INV', tx: 1000, ig: 0, cg, sg: cg, ce: 0, per, ...o });
  const run = hasB => box.a2dMatch({ books: [bk('A-1', '2026-04-05', 90), bk('A-2', '2026-04-06', 80), bk('A-3', '2026-05-07', 70), bk('A-4', '2026-05-08', 60), bk('A-5', '2026-12-02', 50), bk('A-106', '2026-05-09', 40, { ctin: '29BBBCB2222B1Z2' }), bk('77', '2026-05-10', 30)],
    b: [pr('A1', '2026-04-05', 90, '2026-04'), pr('A-2', '2026-04-06', 90, '2026-05'), pr('A-106', '2026-05-09', 40, '2026-05'), pr('X-9', '2026-05-20', 10, '2026-05'), pr('INV/77', '2026-05-10', 30, '2026-05')], a: [pr('A-3', '2026-05-07', 70, '2026-05', { f1: 'N' })],
    hasA: new Set(['2026-05']), hasB: new Set(hasB), today: '2026-12-24', fyS: '2026-04-01', fyE: '2027-03-31', plain: {}, skip: null });
  const all = ['04', '05', '06', '07', '08', '09', '10', '11'].map(m => '2026-' + m), R = run(all), st = n => R.rows.find(r => r.no === n);
  assert.equal(box.a2dOut('2026-12-13'), '2026-10', 'the 2B of November comes on 14 December'); assert.equal(box.a2dOut('2026-12-14'), '2026-11');
  assert.equal(st('A-1').st, 'ok'); assert.equal(st('A-2').st, 'diff'); assert.equal(st('A-2').per, '2026-05'); assert.equal(st('A-2').dif, -20); assert.equal(st('A-3').st, 'a'); assert.equal(st('A-3').m, 'notin'); assert.equal(st('A-4').st, 'n'); assert.equal(st('A-4').m, 'notin');
  assert.equal(st('A-5').wait, 1, 'December is not out yet'); assert.equal(st('A-106').st, 'diff'); assert.match(st('A-106').todo, /GSTIN in Tally is 29BBBCB2222B1Z2/); assert.equal(st('A-106').m, '', 'our own mistake: no letter'); assert.equal(st('77').st, 'ok'); assert.equal(st('X-9').st, 't');
  assert.equal(R.tot.p, 520, "every line of the 2Bs counted once"); assert.equal(R.tot.dif, box.tdR2(R.tot.t - R.tot.off - R.tot.p));
  const Q = run(all.filter(m => m !== '2026-05')).rows.find(r => r.no === 'A-4'); assert.equal(Q.st, 'x'); assert.equal(Q.m, ''); const Z = run(all.filter(m => m !== '2026-08')).rows.find(r => r.no === 'A-4'); assert.equal(Z.m, '', 'a later 2B is missing: no letter'); assert.match(Z.todo, /Aug 2026/);
});
test('180 days: unpaid part, ITC on it, oldest bills paid first, reverse charge left out', () => {
  const box = a2dBox(), v = (party, no, date, tot, tax) => ({ party, no, vno: no, date, tot, tax, ctin: '' });
  const U = box.a2dUnpaid({ today: '2026-12-24', closing: { p: { party: 'P', bal: 700 }, q: { party: 'Q', bal: 1180 }, z: { party: 'Z', bal: 500 } }, bills: [{ party: 'P', name: '1', date: '2026-05-01', bal: 500 }, { party: 'P', name: '2', date: '2026-07-10', bal: 500 }, { party: 'Z', name: '9', date: '2026-04-01', bal: 500 }],
    vou: [v('P', '1', '2026-05-01', 1180, 180), v('P', '2', '2026-07-10', 590, 90), v('Q', '5', '2026-04-10', 1180, 180), v('Q', '6', '2026-11-10', 1180, 180), v('Z', '9', '2026-04-01', 500, 0)] });
  const r = n => U.rows.find(x => x.no === n); assert.equal(U.adj, 1); assert.equal(r('1').bal, 200, '₹300 paid on account settles the oldest bill first'); assert.equal(r('1').itc, 30.51); assert.equal(r('1').end, '2026-10-28'); assert.equal(r('1').k, 'past'); assert.equal(r('2').k, 'soon');
  assert.equal(r('6').bal, 1180); assert.ok(!r('5'), 'the older bill is taken as paid'); assert.ok(!r('9'), 'no GST on the bill: nothing to reverse'); assert.equal(U.past.itc, 30.51);
});
test('letters: a name with & stays as it is, and "not the ones listed below" is said only of bills not filed', () => {
  assert.ok(HTML.includes(".replace(/&amp;/g, '&')))")); assert.ok(HTML.includes("filed.length && !rows.some(r => /^(diff|f3)$/"));
});
test('GST abstract: a set-off entry is never read as a bill, however GST is spelt; notes show in the Excel; months stay in view', () => {
  const m = HTML.match(/const taxish = n => .*?(\/\\bg.*?\/i)\.test/); assert.ok(m); const re = new Function('return ' + m[1])();
  ['G.S.T  Paid', 'GST PAYABLE', 'G S T Input', 'Gst Paid', 'ITC Receivable'].forEach(n => assert.ok(re.test(n), n)); assert.ok(!re.test('Freight Charges'));
  assert.ok(HTML.includes("e.n LIKE '%g.s.t%'"), 'the double check reads it the same way'); assert.ok(!HTML.includes('##,##0.00;&quot;-&quot;"/>'), 'text in an amount cell is shown, not turned into "-"');
  assert.ok(HTML.includes('<pane xSplit="1" topLeftCell="B1" activePane="topRight" state="frozen"/>'));
});
test('Statement to Tally: entries already in Tally are counted, not just seen, and an own-bank transfer may sit a day away', () => {
  const { bkInTally } = sandbox(['bkInTally']), r = (date, wd, dep) => ({ date, wd: wd || 0, dep: dep || 0 }), v = (date, a, o, type = 'Payment') => ({ date, type, ents: [{ l: 'My Bank', a }, { l: o, a: -a }] });
  const S = bkInTally([r('2026-11-02', 500), r('2026-11-02', 500), r('2026-11-05', 0, 900), r('2026-11-07', 40000), r('2026-11-09', 70)], [v('2026-11-02', 500, 'Rent'), v('2026-11-08', 40000, 'Other Bank', 'Contra'), v('2026-11-10', 70, 'Tea')], 'my bank', l => /bank/i.test(l), 1);
  assert.equal(JSON.stringify([...S].sort()), '[0,3]', 'one of the two equal debits is still to enter; a payment a day away is not the same entry');
  assert.ok(HTML.includes('filter(r => !r.off)'), 'a line without its tick is not posted'); assert.ok(HTML.includes('// only the ticked receipts'));
});
test('ITC for GSTR-3B: each bill in one line of Table 4, credit notes in minus, office-rule bills left out', () => {
  const { gkTable4 } = sandbox(['tdR2', 'gkTable4']), b = (cg, x = {}) => ({ src: '2B', st: 'ready', kind: 'INV', parts: [{ ig: 0, cg, sg: cg, ce: 0 }], ...x }), i = k => ({ itc: { k } });
  const T = gkTable4([b(100), b(10, { kind: 'CN' }), b(5, i('no')), b(7, i('blk')), b(3, i('chk')), b(9, i('na')), b(11, { rc: true }), b(13, { dt2: 'ISD' }), b(50, { st: 'dup' }), b(60, { src: '2A' })]);
  assert.equal(T.a5[1].cg, 100, '100 less credit note 10, with the blocked 7 and the doubtful 3'); assert.equal(T.blk[1].cg, 7); assert.equal(T.no[1].cg, 5); assert.equal(T.na[1].cg, 9); assert.equal(T.rc[1].cg, 11); assert.equal(T.isd[1].cg, 13); assert.equal(T.net[1].cg, 106);
  assert.ok(HTML.includes("const only2A = () =>"), 'a 2A loaded alone is listed on "This month"');
});
test('the bank of a statement is read from its head, never from an IFSC in the entries', () => {
  const { pdHeadOf } = sandbox(['pdHeadOf'], { TD_IFSC: { HDFC: 'HDFC Bank', CNRB: 'Canara Bank' } }), L = a => a.map(text => ({ text }));
  assert.equal(pdHeadOf(L(['Canara Bank', 'A/c No 1234563221', 'Date Particulars Balance', '01-02-2026 NEFT HDFC0001234 RENT 5,000.00'])).bank, 'Canara Bank');
  assert.equal(pdHeadOf(L(['Statement of account 998877', 'Date Narration Balance', '01-02-2026 NEFT HDFC0001234 RENT 5,000.00'])).bank, ''); assert.equal(pdHeadOf(L(['IFSC: CNRB0001234', 'Txn Date Details'])).bank, 'Canara Bank');
});
test('Bank reconciliation says what stops it, with a button, and never waits silently', () => {
  assert.ok(!HTML.includes('Tally is read and compared next.')); ['bconn', 'bled', 'bagain', 'banyway'].forEach(a => { assert.ok(HTML.includes(`a === '${a}'`), a); assert.ok(HTML.includes(`btn('${a}'`), a); });
});
test('exempt purchases: the reason shown is never the one of exempt sales', () => { assert.ok(HTML.includes("k === 'exIn' ? /exempt (purchase|inward)/i")); assert.ok(HTML.includes('(o.exL = o.exL || {})[l.name]')); });
test('Downloads: safe names, nothing written over, old copies leave the list', () => {
  const { dlName, dlFree, dlOld } = sandbox(['dlName', 'dlFree', 'dlOld'], { DL_DAYS: 30, DL_MAX: 200, DL_TOTAL: 300e6 });
  assert.equal(dlName('GST: A/B "Nov"?.xlsx'), 'GST A B Nov .xlsx'); assert.equal(dlName('con.pdf'), '_con.pdf'); assert.equal(dlName('a. '), 'a'); assert.ok(dlName('x'.repeat(300) + '.xlsx').endsWith('.xlsx') && dlName('x'.repeat(300) + '.xlsx').length <= 150);
  const had = new Set(['a.xlsx', 'a (2).xlsx']); assert.equal(dlFree('a.xlsx', n => had.has(n)), 'a (3).xlsx'); assert.equal(dlFree('b.xlsx', n => had.has(n)), 'b.xlsx');
  const now = 1e12, r = (id, d, size) => ({ id, at: now - d * 864e5, size, kept: true }); assert.deepEqual([...dlOld([r('new', 0, 1), r('old', 31, 1), r('big', 1, 299e6), r('big2', 2, 5e6)], now)].sort(), ['big2', 'old']);
});
test('PDF: a sheet printed again is counted once; two different sheets both stay', () => {
  const { pdSameSheets } = sandbox(['pdSameSheets']), pg = (p, a) => ['01-04-25 UPI A 10.00', '02-04-25 UPI B 20.00', a].map((s, i) => ({ p, x: 10, y: 700 - i * 10 + p / 100, s }));
  const S = pdSameSheets([...pg(1, '03-04-25 C 30.00'), ...pg(2, '03-04-25 C 30.00'), ...pg(3, '03-04-25 C 31.00')]); assert.equal(S.drop, 1); assert.deepEqual([...new Set(S.items.map(t => t.p))], [1, 3]);
});
test('PDF: page notes never enter a narration, the rest of the last entry does', () => {
  const { pdNoFoot } = sandbox(['PD_DRE', 'PD_CONT', 'pdNoFoot']);
  assert.deepEqual([...pdNoFoot(['05-04-25 UPI/1 1.00 2.00Cr', '--------------------', 'Page Total: 1.00 0.00 2.00Cr', 'Note: Cheques received', 'UPI/77/17:30/UPI/x@ibl', 'DATE PARTICULARS WITHDRAWALS BALANCE', '06-04-25 UPI/2 1.00 3.00Cr'])], ['05-04-25 UPI/1 1.00 2.00Cr', 'UPI/77/17:30/UPI/x@ibl', 'DATE PARTICULARS WITHDRAWALS BALANCE', '06-04-25 UPI/2 1.00 3.00Cr']);
});
test('a passbook that repeats entries: the same balance again is a repeat, a moved balance is a real entry', () => {
  const { pdRepeats } = sandbox(['tdR2', 'pdRepeats']), r = (narr, wd, dep, bal) => ({ date: '2025-12-03', narr, wd, dep, bal });
  const A = r('UPI 1 RAVI', 100, 0, 900), B = r('UPI 2 ASHA', 0, 500, 1400), C = r('UPI 3 TEA', 50, 0, 1350), run = rows => pdRepeats({ open: 1000, rows });
  const P = run([A, B, { ...A }, { ...B }, C]); assert.equal(P.rows.length, 3); assert.equal(P.rep, 2); assert.equal(P.verified, 3);
  const Q = run([r('TEA', 50, 0, 950), r('TEA', 50, 0, 900)]); assert.equal(Q.rows.length, 2); assert.ok(!Q.rep);
  assert.equal(run([r('TEA', 50, 0, 950), r('REV', 0, 50, 1000), r('TEA', 50, 0, 950)]).rows.length, 3);
});
test('duplicates are deleted with the voucher date, one first and read back', () => {
  const i = HTML.lastIndexOf('const delWays = ['), t = HTML.slice(i, i + 1400); assert.ok(i > 0); assert.equal((t.match(/ACTION="Delete"[^>]*><DATE>/g) || []).length, 3); assert.ok(HTML.includes('if (now.length === n0 - 1 && !now.some('));
});
test('months merged in a jumbled order are joined by the running balance; a missing month stays a break', () => {
  const { pdOrder } = sandbox(['tdR2', 'pdOrder']), M = (m, o, L) => { let b = o; return L.map((a, i) => { b += a; return { date: `2025-0${m}-0${i + 1}`, narr: 'X', wd: a < 0 ? -a : 0, dep: a > 0 ? a : 0, bal: b }; }); };
  const A = M(4, 1000, [-100, 50, 0.5]), B = M(5, 950.5, [200, -30, 0.5]), C = M(6, 1121, [-20, 400, 0.5]);
  const P = pdOrder({ rows: [...C, ...A, ...B], open: 1121, close: null }); assert.deepEqual([...P.rows.map(r => r.date.slice(5, 7))], ["04","04","04","05","05","05","06","06","06"]); assert.equal(P.open, 1000); assert.equal(P.verified, 9);
  const D = M(4, 1000, [-100, 50, 5, 5, 5, 5, 5, 5, 5]), E = M(6, 2000, [-20, 40, 5, 5, 5, 5, 5, 5, 5, 5, 5, 5]).map((x, i) => ({ ...x, date: `2025-06-${String(i + 1).padStart(2, '0')}` })), Q = pdOrder({ rows: [...E, ...D], open: 2000, close: null }); assert.equal(Q.rows[0].date, '2025-04-01'); assert.equal(Q.verified, 20);
  assert.ok(!pdOrder({ rows: [...A, ...B, ...C], open: 1000 }).jumbled);
});
test('Downloads: Desk saves into its own folder, the browser only when Desk is not there; icon only on the bar', () => { assert.ok(HTML.includes("ask('where')")); assert.ok(HTML.includes('toDesk(blob, name, cl)')); assert.ok(!HTML.includes('${IC}<span>Downloads</span>')); });
test('one place for each action: the bar offers it, the page does not repeat it, and no "Add files" beside a drop box', () => {
  assert.ok(HTML.includes('const k = once(acts()),')); assert.ok(HTML.includes("if (box && t === 'add files') gone.add(b); else if (E.includes(b) || (t && W.has(t))) hide.add(b);")); assert.ok(!/SEE = n => [^,]*xml/.test(HTML)); assert.ok(/RUN = n => \/\\\.\(xlsx\?/.test(HTML));
});

// ---- accuracy list, group 2: wrong tax, credit or advice ----
test('advance tax: the rebate is for an individual, never a HUF', () => {
  const box = sandbox(['advTaxCalc'], { atW: k => k, atY: () => 2026, tdIsoDate: x => x, ixDays: () => 0 }), t = o => box.advTaxCalc({ regime: 'new', age: 'jr', resident: 'yes', ...o }).tax;
  assert.equal(t({ type: 'ind', biz: 1200000 }), 0); assert.equal(t({ type: 'huf', biz: 1200000 }), 62400); assert.equal(t({ type: 'huf', biz: 1250000 }), 70200);
  assert.equal(t({ type: 'ind', regime: 'old', biz: 500000 }), 0); assert.equal(t({ type: 'huf', regime: 'old', biz: 500000 }), 13000);
});
test('GSTR-1: an amended bill adds only its change; without the first bill the total is not known', () => {
  const G1 = { r1: {}, inv: [], b2cs: {} }, b = { G1, tdIsoDate: d => String(d || '').split('-').reverse().join('-'), g1Key: x => String(x || '').toUpperCase().replace(/[^A-Z0-9]/g, '').replace(/^0+/, ''), g1N: v => Math.round(v * 100) / 100, g1Mon: p => p ? p.slice(2) + '-' + p.slice(0, 2) : '' };
  const box = sandbox(['g1Tax', 'g1Take1', 'g1AK', 'g1Near', 'g1Now', 'g1Amend'], b), it = v => [{ itm_det: { txval: v, camt: v * .09, samt: v * .09 } }], base = m => { const S = G1.r1[m]; S.base = { tx: S.tx, ig: S.ig, cg: S.cg, sg: S.sg, ce: S.ce }; box.g1Amend(); };
  const may = { fp: '052026', b2ba: [{ ctin: 'G', inv: [{ inum: '7', idt: '10-04-2026', oinum: '7', oidt: '10-04-2026', itms: it(110000) }] }] };
  box.g1Take1(may, 'm'); base('2026-05'); assert.deepEqual([...G1.r1['2026-05'].unk], ['7']); assert.equal(G1.r1['2026-05'].tx, 0);
  box.g1Take1({ fp: '042026', b2b: [{ ctin: 'G', inv: [{ inum: '7', idt: '10-04-2026', itms: it(100000) }] }] }, 'a'); base('2026-04');
  assert.equal(G1.r1['2026-04'].tx, 100000); assert.equal(G1.r1['2026-05'].tx, 10000); assert.equal(G1.r1['2026-05'].cg, 900); assert.equal(G1.r1['2026-05'].unk.length, 0);
  assert.equal(box.g1Now().length, 1);
});
test('2B: an amended credit note does not remove the invoice with the same number', () => {
  const box = sandbox(['grDropAmended']), L = [{ ctin: 'G', docType: 'INV', rawDocNo: '5' }, { ctin: 'G', docType: 'CN', rawDocNo: '5' }, { ctin: 'G', docType: 'CN', rawDocNo: '5A', amended: true, origDocNo: '5' }];
  assert.deepEqual(box.grDropAmended(L).map(x => x.docType + x.rawDocNo), ['INV5', 'CN5A']);
});
test('2B Excel: ITC Availability, reverse charge and every amendment sheet are read', () => {
  const said = [], box = sandbox(['tdR2', 'grDropAmended', 'grImpgRecs', 'grSheetRecs', 'grBookRecs'], { ix$: () => ({ value: '' }), tdIsoDate: d => d, toast: m => said.push(m) }), G = '29ABCDE1234F1Z5';
  const h = ['GSTIN of supplier', 'Trade/Legal name', 'Invoice number', 'Invoice Date', 'Place of supply', 'Supply Attract Reverse Charge', 'Taxable Value (₹)', 'Integrated Tax(₹)', 'Central Tax(₹)', 'State/UT Tax(₹)', 'Cess(₹)', 'ITC Availability', 'Reason'];
  const R = box.grBookRecs([{ name: 'B2B', grid: [h, [G, 'A', '1', '01-04-2026', 'Karnataka', 'No', 5000, 900, 0, 0, 0, 'Yes', ''], [G, 'A', '2', '01-04-2026', 'Karnataka', 'No', 10000, 1800, 0, 0, 0, 'No', 'POS rule'], [G, 'A', '3', '01-04-2026', 'Karnataka', 'Yes', 5000, 250, 0, 0, 0, 'Yes', '']] },
    { name: 'B2BA', grid: [['GSTIN of supplier', 'Trade/Legal name', 'Invoice number', 'Invoice Date', 'Invoice number', 'Invoice Date', 'Taxable Value', 'Integrated Tax', 'ITC Availability'], [G, 'A', '1', '01-04-2026', '1A', '01-04-2026', 6000, 1080, 'Yes']] }, { name: 'ECO', grid: [h, [G, 'E', '9', '01-04-2026', '', 'No', 100, 18, 0, 0, 0, 'Yes', '']] }], false);
  assert.deepEqual([...R].map(x => [x.rawDocNo, x.igst, x.itcAvailable2B, !!x.rcm]), [['2', 1800, 'N', false], ['3', 250, 'Y', true], ['1A', 1080, 'Y', false]]);
  assert.equal(R[0].itcRsn, 'POS rule'); assert.ok(said.some(x => /ECO/.test(x)));
});
test('TDS: one bill on two ledgers is one bill for the ₹30,000 limit', () => {
  const box = sandbox(['tdR2', 'tdxBills']), b = [{ date: '2026-05-01', vno: '4', type: 'Journal', amt: 20000 }, { date: '2026-05-01', vno: '4', type: 'Journal', amt: 20000 }], T = L => L.reduce((t, x) => t + x.tds, 0);
  assert.equal(T(box.tdxBills(b, { single: 30000, agg: 100000 }, 2)), 800); assert.equal(T(box.tdxBills([b[0], { ...b[1], vno: '5' }], { single: 30000, agg: 100000 }, 2)), 0);
});
test('180 days: bill 45 of this year is not taken as bill 45 of last year', () => {
  const box = a2dBox(), U = box.a2dUnpaid({ today: '2026-12-24', closing: { p: { party: 'P', bal: 1180 } }, bills: [{ party: 'P', name: '45', date: '2026-11-20', bal: 1180 }], vou: [{ party: 'P', no: '45', vno: '1', date: '2025-11-10', tot: 1180, tax: 180 }, { party: 'P', no: '45', vno: '9', date: '2026-11-20', tot: 1180, tax: 180 }] });
  assert.equal(U.rows[0].date, '2026-11-20'); assert.equal(U.rows[0].k, 'later');
});
test('profit card: a net purchase credit and a direct loss keep their side', () => {
  const box = sandbox(['tdR2', 'dshPL']), p = box.dshPL({ groups: { 'Sales Accounts': 1000, 'Add: Purchase Accounts': 200, 'Direct Expenses': -50, 'Indirect Expenses': -100 } });
  assert.equal(p.P, -200); assert.equal(p.gp, 1150); assert.equal(p.np, 1050);
});
test('letters: customers and deductors never get our input credit lines', () => {
  const box = sandbox(['lkdFactsPara'], { n2: { a2: {} }, P2: { inv: [] }, spIso: () => '2026-11-01', tdD: x => x }), g = { gstin: 'G', rows: [{ docDate: '2025-06-01' }] };
  assert.ok(/16\(4\)/.test(box.lkdFactsPara('g2b', g))); ['dues', 'conf', 't26'].forEach(k => assert.equal(box.lkdFactsPara(k, g), ''));
});

test('RCM difference: the one ledger that explains it is named; two possible answers name none', () => {
  const src = HTML.match(/const rcmPick = [\s\S]*?\n[^\n]*\n/)[0], pick = new Function('gaRcmRt', src + 'return rcmPick')(k => /freight/i.test(k) ? 5 : 18), n = x => x.map(q => q[0]);
  assert.deepEqual(n(pick({ A: 20000, B: 14000, C: 6000 }, 14000, 2520)), ['B']);
  assert.deepEqual(n(pick({ A: 20000, B: 14000, C: 7000 }, 34000, 6120)), ['A', 'B']);
  assert.deepEqual(n(pick({ A: 14000, B: 14000 }, 14000, 2520)), []); assert.deepEqual(n(pick({ Freight: 14000 }, 14000, 2520)), []);
});

test('RCM: a 3B made before the month was over is recognised, with the entries left out', () => {
  const box = sandbox(['tdR2', 'gaRcmCut', 'ga3bDue'], { gaRcmRt: n => /freight/i.test(n) ? 5 : 18 }), e = (d, no, n, v) => ({ d: '202509' + d, vt: 'Payment', no, n, v });
  const V = [e('03', '1', 'A', 28100), e('05', '2', 'B', 37000), e('06', '3', 'X', 46000), e('10', '4', 'C', 17200), e('15', '5', 'A', 38200), e('30', '6', 'B', 32800.3), e('30', '7', 'C', -1300)], f = 28100 + 37000 + 46000 + 17200;
  const a = box.gaRcmCut(V, f, f * .18); assert.equal(a.d, '10-09-2025'); assert.equal(a.lateV, 69700.3); assert.equal(a.late.length, 3); assert.ok(a.sure);
  const b = box.gaRcmCut(V, f - 46000, (f - 46000) * .18); assert.deepEqual([...b.out], ['X']); assert.equal(b.offV, 46000);
  assert.equal(box.gaRcmCut(V, f, f * .05), null); assert.equal(box.gaRcmCut(V, 12345, 2222.1), null);
  assert.equal(box.ga3bDue(2025, 5), '2025-10-25'); assert.equal(box.ga3bDue(2025, 8), '2026-01-20'); assert.equal(box.ga3bDue(2026, 0), '2026-05-20');
});

test('bank: a statement whose amounts run over to the next line is read cell by cell', () => {
  const c = (x, x2, s) => ({ x, x2, s }), L = [], add = (...C) => L.push({ p: 1, cells: C, text: C.map(q => q.s).join(' ') });
  add(c(90, 121, 'Detailed')); add(c(94, 101, 'Sl'), c(113, 130, 'Tran'), c(143, 165, 'Value'), c(175, 220, 'Transaction'), c(224, 269, 'Transaction'), c(273, 318, 'Cheque no /'), c(335, 379, 'Transaction'), c(397, 428, 'Withdra'), c(436, 465, 'Deposit'), c(473, 503, 'Balance'));
  const e = (n, d, narr, wd, dep, bal, frac, more) => { add(c(90, 95, String(n)), c(109, 130, 'S6390'), c(137, 171, d.slice(0, 9)), c(175, 217, d), c(224, 262, '01/04/2025'), c(322, 391, narr), ...(wd ? [c(399, 429, wd[0])] : []), ...(dep ? [c(437, 467, dep[0])] : []), c(472, 505, bal));
    add(c(109, 126, '1884'), c(137, 146, d.slice(9)), c(224, 266, '09:45:51 AM'), c(322, 376, more), ...(wd && wd[1] ? [c(421, 429, wd[1])] : []), ...(dep && dep[1] ? [c(459, 467, dep[1])] : []), c(495, 505, frac)); };
  e(1, '01/Apr/2025', 'CLG/SAMPLE MART/01148', null, ['1,14,489.', '00'], '2,14,489', '.50', '9/ABC/30.03.2025'); add(c(502, 548, 'Page 1 of2'));
  e(2, '02/Apr/2025', 'INF/NEFT/IN4253355130', ['50,000.', '00'], null, '1,64,489', '.50', '0601/SAMPLE'); e(3, '03/Apr/2025', 'NEFT-', null, ['1,980.00'], '1,66,469', '.50', 'ABCD0001'); add(c(90, 160, 'Legends used'));
  const box = sandbox(['tdR2', 'pdWrapped', 'bkProof']), P = box.pdWrapped(L); assert.equal(P.verified, 3); assert.equal(P.open, 100000.5); assert.equal(P.close, 166469.5);
  assert.deepEqual([...P.rows].map(r => [r.date, r.wd, r.dep, r.ref]), [['2025-04-01', 0, 114489, '011489'], ['2025-04-02', 50000, 0, ''], ['2025-04-03', 0, 1980, '']]);
  assert.equal(P.rows[0].narr, 'CLG/SAMPLE MART/011489/ABC/30.03.2025'); assert.equal(box.pdWrapped([{ text: 'Date Narration Balance', cells: [] }]), null);
  assert.equal(box.bkProof(P.rows), 1); assert.ok(box.bkProof([{ bal: 5, wd: 1 }, { bal: 90, wd: 2 }, { bal: 12, dep: 3 }]) < 0.5); assert.equal(box.bkProof([{ wd: 1 }]), null);
});
test('bank: "created" is said only after the entries are found in the bank ledger', async () => {
  const said = [], V = [{ date: '2025-11-01', ents: [{ l: 'Bank X', a: -500 }, { l: 'Suspense', a: 500 }] }], box = sandbox(['tdR2', 'bkProve'], { tdSleep: async () => {}, tdLedgerColl: async () => 0, tdVchOf: () => V, TD_VCH_FETCH: '', ixAddDays: (d, n) => d, tdD: d => d, fmt: x => String(x), toast: (m, k) => said.push([k, m]), bkCoName: () => 'Sample Co', window: {} });
  const R = [{ b: 'Bank X', date: '2025-11-01', dep: 500, wd: 0 }, { b: 'Bank X', date: '2025-11-01', dep: 500, wd: 0 }]; const o = await box.bkProve(R); assert.equal(o[0].miss.length, 1); assert.equal(said[0][0], 'bad'); assert.match(said[0][1], /1 of 2 are in Sample Co\. 1 did NOT go in/);
  said.length = 0; await box.bkProve([R[0]]); assert.equal(said[0][0], 'ok');
});
test('bank: a ledger is never made up when a statement is sent', () => { const f = HTML.slice(HTML.indexOf('async function mbXml(push, only)'), HTML.indexOf('const BK_NOSUS')); assert.ok(!/<LEDGER NAME/.test(f)); assert.ok(/bkNoLedger/.test(f)); });

test('2B with purchases: entries without a supplier bill number are paired one to one by GSTIN, amount and date', () => {
  const { gstPairs } = sandbox(['gstPairs']), a = (g, tx, d, o = {}) => ({ g, tx, ig: 0, cg: tx * .025, sg: tx * .025, d, ...o }), P = (A, B) => [...gstPairs(A, B)].map(x => [x[0], x[1]]);
  // the same amount on two days: each entry goes to the bill of its own day, a third entry stays alone
  assert.deepEqual(P([a('G1', 36380.96, '2025-10-14'), a('G1', 36380.96, '2025-10-08'), a('G1', 36380.96, '2025-10-14')], [a('G1', 36380.96, '2025-10-08'), a('G1', 36380.96, '2025-10-14')]).sort(), [[0, 1], [1, 0]]);
  assert.deepEqual(P([a('G2', 1000, '2025-10-01')], [a('G1', 1000, '2025-10-01')]), []); assert.deepEqual(P([a('G1', 97400, '2025-10-01')], [a('G1', 84760, '2025-09-16')]), []); assert.deepEqual(P([a('G1', 1000, '2025-10-01', { cn: true })], [a('G1', 1000, '2025-10-01')]), []);
  assert.deepEqual(P([a('G1', 840, '2025-10-01', { cg: 0, sg: 0 })], [a('G1', 840, '2025-10-01', { rc: true })]), [[0, 0]]); assert.deepEqual(P([a('G1', 840, '2025-10-01', { cg: 0, sg: 0 })], [a('G1', 840, '2025-10-01')]), []);
});
test("a Tally register without the supplier's bill number is recognised, and its reverse-charge column is an amount", () => {
  const src = HTML.slice(HTML.indexOf('function rgRead(grid, file)'), HTML.indexOf('const rgGrid = ')), num = v => parseFloat(String(v == null ? '' : v).replace(/,/g, '')) || 0, rd = new Function('num', 'r2', 'tdGridDate', 'tdIsoDate', src + 'return rgRead')(num, v => Math.round(v * 100) / 100, () => '', d => d), G = '29ABCDE1234F1Z5';
  const R = rd([['Purchase Register'], ['Date', 'Particulars', 'Voucher Type', 'Voucher No.', 'GSTIN/UIN', 'Gross Total', 'GST PURCHASE @ 5%', 'CGST@2.5%', 'SGST@2.5%', 'Frieght Charges RCM- Local'], ['2025-10-01', 'A', 'Purchase', '7', G, 1050, 1000, 25, 25, ''], ['2025-10-02', 'B', 'Purchase', '8', G, 840, '', '', '', 840]], 'x');
  assert.equal(R.noBill, true); assert.deepEqual(R.rows.map(o => [o.vno, o.taxableValue, o.cgst, o.rcm, o.noBill]), [['7', 1000, 25, false, true], ['8', 840, 0, true, true]]);
  const Q = rd([['Date', 'Particulars', 'Supplier Invoice No.', 'Voucher No.', 'GSTIN/UIN', 'Taxable Value', 'CGST', 'SGST', 'Reverse Charge'], ['2025-10-01', 'A', 'INV/1', '7', G, 1000, 25, 25, 'Yes']], 'y'); assert.equal(Q.noBill, false); assert.equal(Q.rows[0].rawDocNo, 'INV/1'); assert.equal(Q.rows[0].rcm, true);
});

test("the client's own bank is chosen only with proof: own name, own account number, or a self transfer; the other person's bank never decides it", () => {
  const src = HTML.slice(HTML.indexOf('/* OWN BANK NEEDS PROOF.'), HTML.indexOf('/* the ledger found is another bank of the client')), store = {}, banks = ['IDFC First Bank', 'Kotak Mahindra Bank', 'HDFC Bank-4321', 'Axis Bank - 7654321'];
  const win = {}, st = { company: 'Example Traders - 2025-26', ledgers: banks.map(n => ({ name: n })) };
  // the old rule, as it was: the ledger whose bank is named in the narration
  const old = n => { const u = String(n).toUpperCase(), b = [['IDFC', 0], ['KOTAK', 1], ['HDFC', 2], ['AXIS', 3]].find(x => u.includes(x[0])); return b ? banks[b[1]] : /RAVI/.test(u) ? 'Ravi Example' : 'Suspense A/c'; };
  const api = new Function('window', 'localStorage', 'state', 'tdBankLedgers', 'old', `let tdBankVouchers = async () => [], tdSuspense = () => 'Suspense A/c'; let mbXml = null, pushBankToTally = null, resolveLedger = (n, d, c) => ({ ledger: old(n), score: .92, vchType: c > 0 ? 'Receipt' : 'Payment' }), mbResolve = (n, w, d) => ({ ...resolveLedger(n, w, d), src: 'Engine' });\n${src}\nreturn { mb: n => mbResolve(n, 500, 0).ledger, inn: n => mbResolve(n, 0, 500).ledger, learn: odOwnLearn, acct: odAcctIn, proof: odOwnProof };`)(win, { getItem: k => store[k] || null, setItem: (k, v) => { store[k] = v; } }, st, () => banks.map(name => ({ name })), old);
  assert.equal(api.mb('NEFT/MB/AXOMB00000000001/Mr. Ravi Example/IDFC FIRST BANK LTD/--'), 'Ravi Example'); assert.equal(api.mb('UPI/P2A/400000000001/SAMPLE FOODS/Paymen/Kotak Mahindra Bank'), 'Suspense A/c'); assert.equal(api.mb('UPI/P2A/400000000002/RAVI EXAMPLE/Paymen/IDFC FIRST BANK'), 'Ravi Example');
  assert.equal(api.mb('NEFT/MB/AXOMB00000000002/PUREFOODS EXAMPLE/KOTAK MAHINDRA BANK/--'), 'Suspense A/c'); assert.equal(api.mb('UPI/P2A/400000000003/SAMPLE FOODS/Paymen/CANARA BANK'), 'Suspense A/c'); assert.equal(api.inn('UPI/P2A/400000000001/SAMPLE FOODS/Paymen/Kotak Mahindra Bank'), 'Suspense A/c');
  // true own transfers stay on the own bank: full name, name cut short by the bank, joined words, account number
  ['NEFT/MB/AXOMB00000000003/EXAMPLE TRADERS/IDFC FIRST BANK LTD/--', 'UPI/P2A/400000000004/EXAMPLETRA/Paymen/IDFC FIRST BANK', 'SELF TRANSFER IDFC FIRST BANK'].forEach(n => assert.equal(api.mb(n), 'IDFC First Bank', n)); assert.equal(api.mb('IMPS/400000000005/TRANSFER TO XX4321/HDFC BANK'), 'HDFC Bank-4321');
  assert.equal(api.mb('UPI/P2A/400000000006/RAVI EXAMPLE/self/HDFC BANK'), 'Ravi Example'); // "self" as a remark, but somebody else is named
  assert.equal(api.acct('UPI/P2A/400000004321/SAMPLE/HDFC BANK', 'HDFC Bank-4321'), false); assert.equal(api.acct('IMPS/912020047654321UTIB/', 'Axis Bank - 7654321'), true); // the figures inside a UPI number prove nothing
  // the owner's own name is learned from past transfers between own banks, and only from them
  assert.equal(api.mb('NEFT/MB/AXOMB1/Asha Example Rao/IDFC FIRST BANK LTD/'), 'Suspense A/c'); const own = n => ({ narr: n, ents: [{ l: banks[0] }, { l: banks[2] }] }), oth = n => ({ narr: n, ents: [{ l: banks[0] }, { l: 'Party' }] });
  api.learn([own('NEFT/1/Asha Example Rao/HDFC BANK/'), own('NEFT/2/Asha Example Rao/HDFC BANK/'), own('UPI/3/Ravi Example/HDFC BANK'), own('UPI/4/Ravi Example/HDFC BANK'), oth('UPI/5/Ravi Example/x')]); assert.equal(api.mb('NEFT/MB/AXOMB1/Asha Example Rao/IDFC FIRST BANK LTD/'), 'IDFC First Bank'); assert.equal(api.mb('UPI/P2A/7/RAVI EXAMPLE/Paymen/IDFC FIRST BANK'), 'Ravi Example');
});

test('a statement posted again: each line is found by its UPI / UTR number, extra copies are counted, and another payment of the same amount is still posted', () => {
  const src = HTML.slice(HTML.indexOf('const odRefs = n =>'), HTML.indexOf('// IS IT THE RIGHT COMPANY?')), { odSameRef, odRefs } = new Function(src + '\nreturn { odSameRef, odRefs }')();
  const bk = 'Example Bank', row = (amt, narr) => ({ b: bk, amt, narr }), v = (date, amt, narr) => ({ date, narr, ents: [{ l: bk, a: -amt }, { l: 'Suspense', a: amt }] });
  const R = [row(-500, 'UPI/411111111111/SAMPLE FOODS'), row(-500, 'UPI/422222222222/RAVI EXAMPLE'), row(900, 'NEFT CR EXMPN52025090112345678 ASHA EXAMPLE')];
  const K = odSameRef(R, [v('2025-09-01', -500, 'UPI/422222222222/RAVI EXAMPLE'), v('2025-09-01', -500, 'UPI/422222222222/RAVI EXAMPLE'), v('2025-09-02', 900, 'Being received 52025090112345678')]);
  assert.deepEqual([...K], [[1, ['2025-09-01', '2025-09-01']], [2, ['2025-09-02']]]); // line 1 is not in Tally: it must be posted, although an extra copy of line 2 has the same date and amount
  assert.equal(odSameRef([row(-500, 'UPI/411111111111/A')], [v('2025-09-01', 500, 'UPI/411111111111/A')]).size, 0); // money back is another entry
  assert.equal(odSameRef([row(-500, 'SHOP 455555555555 A'), row(-500, 'SHOP 455555555555 B')], [v('2025-09-01', -500, 'SHOP 455555555555')]).size, 0); // the shop's own number, on every line
  assert.deepEqual(odRefs('UPI/9876543210/000411111111111'), ['411111111111']); // a phone number is no reference
});
test('posting asks first when the entries are of another year than the open company', async () => {
  const src = HTML.slice(HTML.indexOf('const odCoYear = n =>'), HTML.indexOf('async function mbXml(push, only) {')), run = async (co, dates, ok, sale) => { let q = '', n = 0; const api = new Function('state', 'TDK', 'window', 'confirm', 'toast', 'tdD', 'ixAddDays', 'gaParseGS', 'sendTallyXml', 'tdSleep', src + '\nreturn odRightBooks')({ company: co }, { company: co }, {}, m => { q = m; return ok; }, () => {}, d => d, (d, k) => new Date(Date.parse(d) + k * 864e5).toISOString().slice(0, 10), x => x, async x => { n++; const f = x.match(/<SVFROMDATE>(\d+)/)[1], t = x.match(/<SVTODATE>(\d+)/)[1]; return sale && sale >= f && sale <= t ? [{ v: 100 }] : []; }, async () => {}); return [await api(dates), !!q, n]; };
  assert.deepEqual(await run('Example Traders - 2024-25', ['2025-09-01', '2025-09-20'], false), [false, true, 0]); assert.deepEqual(await run('Example Traders - 2025-26', ['2025-09-01', '2025-09-20'], false), [true, false, 0]);
  assert.deepEqual(await run('Example Traders 2024-25', ['2025-03-30', '2025-04-02'], true), [true, true, 0]);
  // no year in the name: the last sale tells
  const a = await run('Example Traders', ['2025-09-01'], false, '20250331'); assert.deepEqual(a.slice(0, 2), [false, true]); assert.deepEqual((await run('Example Traders', ['2025-09-01'], false, '20250815')).slice(0, 2), [true, false]); assert.deepEqual((await run('Example Trust', ['2025-09-01'], false, '')).slice(0, 2), [true, false]);
});
test('bank reconciliation: a bank line already matched never takes a second entry, so an extra copy is not hidden', () => {
  const i = HTML.indexOf('if (b.used) return; /* one bank line, one entry */'), line = HTML.slice(HTML.lastIndexOf('B.forEach(', i), HTML.indexOf('\n', i)), B = [{ amt: -100, date: 'd', used: true }, { amt: -100, date: 'd' }], T = [{ date: 'd', k: 1 }, { date: 'd', k: 2 }], M = [];
  new Function('B', 'byAmt', 'brsPaise', 'pair', line)(B, new Map([[-10000, T]]), v => Math.round(v * 100), (b, t) => { b.used = t.used = true; M.push([B.indexOf(b), t.k]); }); assert.deepEqual(M, [[1, 1]]); assert.equal(T[1].used, undefined);
});

// 27-12-2026: gaps found on real books. Every name and figure below is made up
const cut = (a, b) => HTML.slice(HTML.indexOf(a), HTML.indexOf(b, HTML.indexOf(a)));
test('a ledger is sure only on evidence about the payee: same payee before, or the payee is the ledger. Two ledgers before, or a common word: ask', () => {
  const L = ['Drawings', 'Wages', 'Garlic Purchase', 'Sample Foods Private Limited', 'Kumar', 'R K Enterprises', 'Sri Example Marketing'].map(n => ({ name: n, parent: 'x' })), st = { company: 'Example Traders - 2025-26', ledgers: L }, by = new Set(L.map(l => l.name.toLowerCase())), store = {};
  const api = new Function('state', 'localStorage', 'ledIx', `const TL = { train() {} }, tdSuspense = () => 'Suspense', odIsCashLed = l => /^cash/i.test(l), odOwnBank = () => false, odOwnProof = () => false, odIsName = () => false, odOwnNames = () => [], mbKeyword = n => ''; let mbResolve = (n, w, d) => ({ ledger: 'R K Enterprises', vchType: 'Payment', score: .92, src: 'Engine' });\n${cut('const OD_BANKNAME', 'const odNameKey')}\n${cut('const OD_PAYW', '/* OWN BANK NEEDS PROOF.')}\nreturn { r: n => mbResolve(n, 500, 0), t: (n, l) => TL.train(n, 'DR', 500, l, 1), p: odPayee, f: odNameFit, P: OD_PAY };`)(st, { getItem: k => store[k] || null, setItem: (k, v) => { store[k] = v; } }, () => ({ by }));
  const u = (n, q) => `UPI/P2A/41111111111${q}/${n}/Paymen/HDFC BANK`; api.t(u('RAVI EXAMPLE', 1), 'Garlic Purchase'); assert.ok(api.r(u('RAVI EXAMPLE', 2)).score < .75); api.t(u('RAVI EXAMPLE', 2), 'Garlic Purchase'); let m = api.r(u('RAVI EXAMPLE', 3)); assert.equal(m.ledger, 'Garlic Purchase'); assert.ok(m.score >= .9);
  api.t(u('ASHA SAMPLE', 1), 'Drawings'); api.t(u('ASHA SAMPLE', 2), 'Wages'); m = api.r(u('ASHA SAMPLE', 3)); assert.ok(m.score < .75); assert.match(m.src, /Drawings \(1\) and Wages \(1\)/);
  m = api.r('NEFT/MB/AXOMB1/SAMPLE FOODS PRIVATE LI/HDFC BANK/'); assert.equal(m.ledger, 'Sample Foods Private Limited'); assert.ok(m.score >= .9); m = api.r(u('SREE EXAMPLE MARKETIN', 9)); assert.equal(m.ledger, 'Sri Example Marketing');
  assert.ok(api.r(u('RANJITH KUMAR', 1)).score < .75); assert.ok(api.r('UPI/P2A/433333333333/PAID/PHONE').score < .75); // a first name or a common word proves nothing
});
test('open bills never add up to more than the balance of the party: money on account goes to the oldest bills first', () => {
  const f = new Function('tdR2', grab('odNetBills') + '\nreturn odNetBills')(v => Math.round(v * 100) / 100), B = [{ party: 'A', name: '1', date: '2025-04-01', bal: -500 }, { party: 'A', name: '2', date: '2025-06-01', bal: -300 }, { party: 'B', name: '9', date: '2025-05-01', bal: 400 }];
  let R = f(B, new Map([['a', -350], ['b', 400]])); assert.deepEqual(R.map(b => [b.name, b.bal]), [['1', -50], ['2', -300], ['9', 400]]); assert.equal(R.cut[0].amt, 450);
  R = f(B, new Map([['a', 0], ['b', 400], ['c', -90]])); assert.deepEqual(R.map(b => b.name), ['9']); assert.equal(R.none[0].k, 'c'); assert.equal(f(B, new Map()).length, 3); // the balance is not known: nothing is changed
});
test('a branch or batch number common to two payments does not make them one payment', () => {
  const { odSameRef, odOneRef } = new Function(cut('const odRefs = n =>', '// IS IT THE RIGHT COMPANY?') + '\nreturn { odSameRef, odOneRef }')(), n = q => `WDL TFRUPI/DR/${q}/SAMPLE/0097600000000 AT 00001 EXAMPLE BR`;
  assert.equal(odSameRef([{ b: 'X', amt: -80, narr: n('411111111111') }], [{ date: 'd', narr: n('422222222222'), ents: [{ l: 'X', a: 80 }] }]).size, 0); assert.equal(odSameRef([{ b: 'X', amt: -80, narr: n('411111111111') }], [{ date: 'd', narr: n('411111111111'), ents: [{ l: 'X', a: 80 }] }]).size, 1); assert.equal(odOneRef(['1', '2'], ['1']), true);
});
test('OneCard statement: repayments and refunds are credits, foreign purchases take the rupee amount above, and opening + spends - payments proves the total due', () => {
  const box = new Function('tdR2', 'ixAddDays', cut('const CC_MON', "(() => {\n  if (typeof pdParse === 'function')") + '\nreturn ccParse')(v => Math.round(v * 100) / 100, d => d), T = ['One Credit Card Statement (14 Apr 2025 - 13 May 2025)', 'SUMMARY STATEMENT ILLUSTRATION (Rupees)', 'Asha Example Opening Balance 1,000.00', '(as on 14 Apr 2025)', '4213-89XX-XXXX-0000 Interest Charges 0.00', '14 May 2025', 'Total Amount Due Paid via points - 10.00', '1,150.00', 'If the Total Amount Due is not paid by the Payment Due Date, =', 'Minimum Amount Due', '100.00 Total Amount Due 1,150.00',
    'TRANSACTION HISTORY', 'Date Merchant Name Amount (Rs.)', '15 Apr Paid With Points Repayments -100.00 10.00', '16 Apr Sample Foods Groceries POS Bangalore 10.00 500.00', '17 Apr Paid Via Upi Repayments 900.00', 'Example Taxi', '560.00', '02 May Forex Fee = 5.00 Taxi/Rick/Metro POS Dubai 11.20', 'GST @ 18% = 0.90 AED 24.00', '03 May Sample Stay Travel TOKEN_ECOM -1.00 50.00', '04 May Sample Shop Shopping POS Bangalore 1.00 50.00', 'IMPORTANT INFORMATION'];
  const P = box(T); assert.equal(P.ccTie, 'tied'); assert.equal(P.open, -1000); assert.equal(P.close, -1150); assert.deepEqual(P.rows.map(r => r.wd - r.dep), [-10, 500, -900, 560, -50, 50]); assert.match(P.rows[3].narr, /Example Taxi/); assert.match(P.rows[4].narr, /refund/);
});
test('2B with the register: same tax with other wording is not a difference, reverse charge stands apart, and one leftover bill on each side is offered as the same bill', () => {
  const f = new Function('r2', 'grCore', grab('rgSame') + '\nreturn rgSame')(v => Math.round(v * 100) / 100, x => String(x).replace(/\D/g, '').replace(/^0+/, '')), nos = x => String(x.rawDocNo).split(' / '), bill = (g, no, d, tx) => ({ ctin: g, rawDocNo: no, docDate: d, vd: d, docType: 'INV', igst: 0, cgst: tx * .09, sgst: tx * .09, cess: 0, taxableValue: tx });
  const q = [bill('G1', 'A/100', '2025-08-05', 1000), bill('G2', '777', '2025-08-06', 2000), { ...bill('G3', 'R1', '2025-08-07', 400), rcm: true }], only = (z, o) => ({ bucket: 'IMS_2B_ONLY', ctin: z.ctin, rawDocNo: z.rawDocNo, docType: 'INV', portalTax: z.cgst * 2, rcm: z.rcm, ...o }), bk = z => ({ bucket: 'BOOKS_ONLY', ctin: z.ctin, rawDocNo: z.rawDocNo, docType: 'INV', src: z, booksTax: z.cgst * 2 });
  const out = { rows: [only(q[0]), only(q[1]), only(q[2]), bk(bill('G1', '999', '2025-08-06', 1000)), bk(bill('G9', '0777', '2025-08-06', 2000)), { bucket: 'NEAR', ctin: 'G4', rawDocNo: '1 / 1/25-26', booksTax: 18, portalTax: 18, diffIgst: 0, diffCgst: 0, diffSgst: 0 }, { bucket: 'NEAR', ctin: 'G5', rawDocNo: '2', booksTax: 25, portalTax: 18, diffCgst: 3.5, diffSgst: 3.5 }] };
  f(out, q, nos); assert.deepEqual(out.rows.map(r => [r.ctin, r.bucket, r.why || '']), [['G1', 'PROB', 'no'], ['G2', 'PROB', 'gstin'], ['G3', 'RCM', ''], ['G4', 'SAME', ''], ['G5', 'NEAR', '']]);
});

test('health check: true repeats, wages in cash, 40% sales, property TDS, old rates, loan interest and GSTINs', () => {
  const G = { Cash: 'cash', 'Example Bank': 'bank', 'Suspense': 'suspense', 'Salaries & Wages': 'iexp', 'Asha Example': 'loanA', 'Example Supplies': 'creditor', 'Sample Stores': 'creditor', 'GST SALES@40%': 'sales', 'Sales Exempted': 'sales', 'Sales @ 12%': 'sales', 'Input CGST 9%': 'duty', 'Office Building': 'fixed', 'Ravi Seller': 'creditor', 'Example Finance Loan': 'loanL', 'Tds Payable': '' };
  const { odRefs, odOneRef } = new Function(cut('const odRefs = n =>', '// IS IT THE RIGHT COMPANY?') + '\nreturn { odRefs, odOneRef }')(), src = cut('function cpAnalyse(', 'function cpRender()');
  const run = new Function('cpCat', 'window', 'tdUnder', 'state', `const gstMove = () => false; const cpDr = e => e.a < 0, cpAbs = Math.abs, tdR2 = v => Math.round(v * 100) / 100, fmt = v => String(v), tdD = d => d, inTally = () => true, tdFyStart = d => d.slice(0, 4) + '-04-01', rcmLed = l => /rcm/i.test(l), rcmNot = () => false, GST_ST = {}, spIso = d => d.toISOString().slice(0, 10), ixDays = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / 864e5), ixAddDays = (d, n) => new Date(Date.parse(d) + n * 864e5).toISOString().slice(0, 10);\n${cut('const cpExpKind', 'async function cpRun()')}\n${src}\nreturn cpAnalyse;`)(l => G[l] ?? '', { odRefs, odOneRef }, () => true, { ledgers: [] });
  let n = 0; const v = (date, type, ents, narr = '', o = {}) => ({ date, type, vno: String(++n), narr, party: '', ents: ents.map(([l, a]) => ({ l, a })), ref: '', refDate: '', ...o }), pay = (d, q, amt = 50) => v(d, 'Payment', [['Suspense', -amt], ['Example Bank', amt]], q);
  const V = [pay('2025-10-01', 'UPI/411111111111/SAMPLE'), pay('2025-10-01', 'UPI/411111111111/SAMPLE'), pay('2025-10-02', 'UPI/422222222222/SAMPLE'), pay('2025-10-02', 'UPI/433333333333/SAMPLE'), v('2025-10-03', 'Payment', [['Salaries & Wages', -40000], ['Cash', 40000]]), v('2025-10-04', 'Payment', [['Asha Example', -500000], ['Cash', 500000]]),
    v('2025-10-05', 'Sales', [['Cash', -1400], ['GST SALES@40%', 1400]]), v('2025-10-05', 'Sales', [['Cash', -600], ['Sales Exempted', 600]]), v('2025-10-06', 'Sales', [['Cash', -100], ['Sales @ 12%', 100]]), v('2025-10-06', 'Purchase', [['Office Building', -1000], ['Input CGST 9%', -90], ['Example Supplies', 1090]]), v('2025-11-06', 'Journal', [['Office Building', -6000000], ['Ravi Seller', 6000000]]), v('2025-11-05', 'Payment', [['Ravi Seller', -60000], ['Example Bank', 60000]]),
    ...['04', '05', '06', '07'].map(m => v(`2025-${m}-05`, 'Payment', [['Example Finance Loan', -9000], ['Example Bank', 9000]], `EMI ${m}`))];
  const C = run({ L: Object.keys(G).map(name => ({ name, bal: 0 })), L0: [], V, bills: [], from: '2025-04-01', to: '2026-03-31', turn: '', gstin: { 'Example Supplies': '29ABCDE1234F1Z5', 'Sample Stores': '29ABCDE1234F1Z5' } }), f = t => C.find(c => t.test(c.title)) || { rows: [] };
  assert.deepEqual(f(/duplicate/).rows.map(r => [r[4], r[5]]), [['1, 2', 'Same UPI / UTR number: entered twice']]); const c = f(/^Cash payments above/); assert.equal(c.risk, 0); assert.match(c.rows[0][4], /Many people/); assert.equal(f(/^Cash paid/).rows[0][1], 'Asha Example');
  assert.equal(f(/^Exempt sales/).rows[0][0], 600); assert.match(f(/^Property/).rows[0][5], /^Found: Payment/); assert.equal(f(/^12% or 28%/).rows[0][3], 100); assert.equal(f(/^Loan instalments/).rows[0][2], 4); assert.ok(f(/^GSTIN of/).rows.some(r => /2 ledgers/.test(r[2])));
});
test('a statement in the name of somebody else, or with no name, is asked about before posting', () => {
  const w = new Function(grab('odWhoseWhy') + '\nreturn odWhoseWhy')(), co = 'Example Traders - 2025-26';
  assert.equal(w('STATEMENT EXAMPLE TRADERS A/c 1234', co, 'Example Bank', '', []), ''); assert.equal(w('Customer Name : ASHA SAMPLE Branch', co, 'Example Bank - 004321', '4321', []), ''); assert.match(w('Customer Name : ASHA SAMPLE Branch : X', co, 'Example Bank', '4321', []), /"ASHA SAMPLE"/);
  assert.equal(w('Customer Name : ASHA SAMPLE Branch : X', co, 'Example Bank', '4321', ['ASHASAMPLE']), ''); assert.match(w('STATE EXAMPLE BANK STATEMENT', co, 'Example Bank', '', []), /not printed/);
});
test('one GSTR-3B by itself: more value in 3.1(a) than its tax can carry at 5% is asked about', () => {
  const f = new Function(grab('ga31aMax') + '\nreturn ga31aMax')(); assert.deepEqual(f({ tx: 100000, cg: 1000, sg: 1000, ig: 0 }), { max: 40000 }); assert.equal(f({ tx: 40000, cg: 1000, sg: 1000, ig: 0 }), null); assert.equal(f({ tx: 10000, cg: 0, sg: 0, ig: 1800 }), null);
  assert.deepEqual(f({ tx: 0, cg: 450, sg: 450, ig: 0 }), { none: 1 }); assert.equal(f({ tx: 0, cg: 0, sg: 0, ig: 0 }), null);
});
test('bank reconciliation: money that went and came back in one Contra is two lines, and an amount on no statement is matched with Tally', () => {
  const f = new Function('tdR2', 'state', grab('brsBookFromVch') + '\nreturn brsBookFromVch')(v => Math.round(v * 100) / 100, { ledgers: [] }), v = { date: 'd', type: 'Contra', vno: '5', ents: [{ l: 'Bank A', a: -1000 }, { l: 'Bank A', a: 1000 }] };
  assert.deepEqual(f(v, 'Bank A').map(x => x.amt), [1000, -1000]); assert.equal(f({ ...v, ents: [{ l: 'Bank A', a: 5 }, { l: 'Bank B', a: -5 }] }, 'Bank A').amt, -5);
  assert.ok(/brs\.acct\.gaps/.test(HTML) && /printed on no statement/i.test(HTML));
});

test("a lender's account of dues and receipts is never a schedule, and interest is offered only when it agrees with the lender's totals", () => {
  const x = sandbox(['LD_MON', 'LD_DATE', 'ldIso', 'ldNum']); vm.runInContext('var tdR2 = v => Math.round(v * 100) / 100, ldMoney = v => "₹" + v, ldFyOf = d => { const [y, m] = d.split("-").map(Number); return m >= 4 ? y : y - 1; }, escXml = v => v;' + cut('/*lender-dues*/', '/*lender-dues-end*/'), x);
  const M = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'], f = v => (v < 0 ? '(' + (-v).toFixed(2) + ')' : v.toFixed(2)).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  let b = 120000, I = 0, P = 0, bal = 0; const rows = [], row = (d, v, w, a, dr) => { bal += dr ? a : -a; rows.push(`${d} ${v} ${w} ${f(a)} ${f(bal)}`); };
  for (let k = 0; k < 12; k++) { const m = (4 + k) % 12, y = 24 + (4 + k > 11 ? 1 : 0), d = `05-${M[m]}-${y}`, i = b * 0.01, p = 10662 - i; b -= p; I += i; P += p; row(d, d, `EMI Due for Inst.${k + 1}, ${M[m]}-${y}`, 10662, true); row(d, d, 'Receipt Chq No.:X' + k, 10662, false);
    if (k === 3) { row(`07-${M[m]}-${y}`, d, 'Bounce Chq No.:X3 Bounced, Insufficient Funds', 10662, true); row(`07-${M[m]}-${y}`, `07-${M[m]}-${y}`, 'Bounce Charge Cheque Bouncing Charges', 590, true); row(`20-${M[m]}-${y}`, `19-${M[m]}-${y}`, 'Receipt UPI', 11252, false); } }
  const paper = (int) => ['Sanction Date Loan Amount Adv. EMI Rate of Interest', '05-Apr-24 120,000.00 0.00 12.00% 5.00% 12 / 127,944.00', 'Tenure: 12', 'Int. Rate Type: Fixed', 'Current EMI: 10662.00', '1 05-Apr-24 Disbursal Fund Transfer 120,000.00', 'There is no Part-prepayment/Conversion for the loan.', 'PRIN INT', `Credits ${f(P)} ${f(int)} 0.00 590.00 0.00 ${f(P + int + 590)}`, 'Trans. Date Value Date Trans Type Particulars Debit Credit Balance', ...rows].join('\n');
  const u = x.ldDues(paper(I)); assert.equal(u.bad, 0); assert.equal(u.rows.filter(r => r.kind === 'emi').length, 12); assert.equal(u.fy[0].bounced, 1); assert.equal(u.tot.bcharge, 590);
  assert.equal(u.sched.length, 12); assert.ok(Math.abs(u.calc.int - I) < 1);
  const no = x.ldDues(paper(I + 900)); assert.ok(!no.sched); assert.match(no.why, /does not agree/);
  assert.equal(x.ldDues('Date Principal Interest EMI Balance\n05-Apr-24 9462.00 1200.00 10662.00 110538.00'), null);
});

test('a page whose only picture is the logo is drawn whole before it is read', () => {
  assert.match(HTML, /part: odd\(q\) && odd\(sideways\)/); assert.match(HTML, /ims\[i\]\.part \? await tdPjImages/);
});

test('signed accounts are read by their two sides and set against Tally line by line', () => {
  const x = sandbox([]); vm.runInContext('var tdR2 = v => Math.round(v * 100) / 100, fmt = v => String(v);' + cut('/*signed*/', '/*signed-end*/'), x);
  const it = []; let y = 700; const T = (s, x0, x2) => it.push({ p: 1, x: x0, x2: x2 || x0 + s.length * 4, y, s }), N = (s, x2) => it.push({ p: 1, x: x2 - s.length * 4, x2, y, s }), row = (a, ai, ao, b, bi, bo) => { if (a) T(a, 20); if (ai) N(ai, 180); if (ao) N(ao, 250); if (b) T(b, 260); if (bi) N(bi, 420); if (bo) N(bo, 490); y -= 12; };
  row('Profit & Loss A/c'); T('Particulars', 60); N('Amount', 180); N('Amount', 250); T('Particulars', 300); N('Amount', 420); N('Amount', 490); y -= 12;
  row('Opening Stock', '', '1,000', 'Sales Accounts', '', '9,000'); row('Purchase Accounts', '', '6,000', 'Sales @ 18%', '5,000', ''); row('', '', '', 'Sales @ 5%', '4,000', ''); row('Gross Profit c/o', '', '4,000', 'Closing Stock', '', '2,000'); row('Total', '', '11,000', 'Total', '', '11,000');
  row('Rent', '', '1,200', 'Gross Profit b/d', '', '4,000'); row('Fuel Charges', '', '300'); row('Audit Fee', '', '100'); row('Net Profit', '', '2,400'); row('Total', '', '4,000', 'Total', '', '4,000');
  const S = x.saRead(it); assert.equal(S.length, 2); assert.ok(S.every(b => b.ok)); assert.equal(S[0].R.rows[0].kids.length, 2);
  const P = (name, group, cy, py = 0) => ({ name, group, chain: group, cy, py });
  const tb = [P('Stock', 'Stock-in-Hand', 2500, 1000), P('Sales @18%', 'Sales Accounts', -5000), P('Sales @ 5 %', 'Sales Accounts', -4000), P('Purchase 18%', 'Purchase Accounts', 6000), P('RENT', 'Indirect Expenses', 1200), P('Petrol', 'Indirect Expenses', 300), P('Accounting', 'Indirect Expenses', 50)];
  const R = x.saMatch(S, tb), g = n => R.rows.find(r => r.name === n);
  assert.equal(g('Closing Stock').diff, -500); assert.equal(g('Rent').ok, true); assert.equal(g('Sales @ 18%').led, 'Sales @18%'); assert.equal(g('Fuel Charges').guess, true); assert.equal(g('Audit Fee').v, null); assert.equal(g('Net Profit').v, 2950); assert.equal(R.left[0].name, 'Accounting');
  it.find(i => i.s === '1,200').s = '1,900'; assert.equal(x.saRead(it)[1].ok, false);
});

test('health check: wrong kind of voucher, repeated bill numbers, tax head, loans given, and the turnover of filed returns', () => {
  const src = cut('/*cp-more*/', '/*cp-more-end*/'), CAT = { Cash: 'cash', 'Bank A': 'bank', 'Bank B': 'bank', 'Old bank': 'bank', 'Veg purchase': 'purchase', 'Sales 5%': 'sales', 'Rent received': 'inc', 'Alpha Foods': 'debtor', 'Beta Traders': 'creditor', 'CGST 2.5%': 'duty', 'SGST 2.5%': 'duty', 'Person M': 'loanL', Suspense: 'suspense', Van: 'fixed' };
  const cat = l => CAT[l] || (/^P\d$/.test(l) ? 'creditor' : '');
  const run = new Function('V', 'L', 'gstin', 'state', 'cpCat', 'opt', `const C = [{ title: 'Balance left in Suspense', rows: [['Suspense', -300]] }], add = o => C.push(o), cpAbs = Math.abs, tdR2 = v => Math.round(v * 100) / 100, tdD = d => d, vtBase = t => t, kindOf = t => /^sales/i.test(t) ? 'sales' : /^purchase/i.test(t) ? 'purchase' : '', used = new Set(V.flatMap(v => v.ents.map(e => e.l)));\n${src}\nreturn C;`);
  const v = (date, type, vno, ents, x = {}) => ({ date, type, vno, party: '', narr: '', g: '', ents: ents.map(([l, a]) => ({ l, a })), ...x }), bill = (n, g, p = 'Alpha Foods') => v('2025-05-0' + n, 'Sales', 'S-' + (n > 2 ? 19 : n), [[p, -1050], ['Sales 5%', 1000], ['CGST 2.5%', 25], ['SGST 2.5%', 25]], { g, party: p });
  const V = [v('2025-04-02', 'Payment', '12', [['Veg purchase', -5000], ['Bank A', 5000]]), v('2025-04-03', 'Payment', '8', [['Bank B', -5000], ['Bank A', 5000]]), v('2025-04-30', 'Journal', '4', [['Sales 5%', -900], ['Rent received', 900]]), v('2026-03-31', 'Journal', '46', [['P1', -500], ['P2', 100], ['P3', 100], ['P4', 100], ['P5', 200]]), v('2025-06-01', 'Receipt', '9', [['Bank A', -300], ['Suspense', 300]]), v('2025-07-01', 'Journal', '5', [['Alpha Foods', -700], ['Van', 700]]), bill(1, '29ABCDE1234F1Z5'), bill(2, '29ABCDE1234F1Z5'), bill(3, '29ABCDE1234F1Z5'), bill(4, '27ABCDE1234F1Z5')];
  const C = run(V, [{ name: 'Person M', parent: 'Unsecured Loans', bal: 50000 }, { name: 'Suspense', bal: -300 }, { name: 'Old bank', bal: 0 }], {}, { gstin: '29ABCDE1234F1Z5' }, cat, [{ date: '2025-04-09', type: 'Sales', vno: '50', party: 'Alpha Foods', ents: [{ l: 'Sales 5%', a: 1000 }] }]), g = t => (C.find(c => c.title.startsWith(t)) || { rows: [] }).rows;
  assert.deepEqual(g('Own transfers').map(r => r[4]), [5000]); assert.equal(g('Sales and purchases not')[0][4], 5000); assert.match(g('Sales and purchases not')[1][2], /another ledger/); assert.equal(g('Journals that adjust')[0][2], 5);
  assert.deepEqual(g('Same sales bill').map(r => [r[1], r[2]]), [['S-19', 2]]); assert.equal(g('Tax head').length, 1); assert.equal(g('Loans taken')[0][2], 50000); assert.equal(g('Ledgers in the bank')[0][0], 'Old bank'); assert.equal(g('Fixed assets')[0][3], 700); assert.equal(g('Optional')[0][3], 1000); assert.deepEqual(g('Balance left')[0].slice(1), [-300, 0, 300, 1]);
});

test('bill number gaps are looked for only inside one run of numbers', () => {
  const src = cut('/*series*/', '// ---- GST set-off (s.49'), f = new Function('let cpAnalyse = () => [];' + src + '\nreturn cpAnalyse;')(), V = [...[1, 2, 3, 5].map(n => ({ type: 'Sales', vno: 'A/' + n })), ...[2064, 2065, 2066].map(n => ({ type: 'Sales', vno: 'A/' + n })), ...[5, 900, 3000, 9000].map(n => ({ type: 'Debit Note', vno: String(n) })), { type: 'Debit Note', vno: '70812426000639' }];
  const rows = f({ V })[0].rows.filter(r => /^Sales/.test(r[0])); assert.deepEqual(rows.map(r => [r[1], r[2], r[5]]), [['A/1', 'A/5', 'A/4'], ['A/2064', 'A/2066', '–']]);
});


test('an entry printed on four heights is one line with the payer, the reference and the amounts', () => {
  const f = new Function(cut('/*rows-tall*/', '/*rows-tall-end*/') + '\nreturn pdTall;')(), L = []; let y = 700; const ln = (dy, ...c) => { y -= dy; L.push({ p: 1, y, cells: c.map(([x, s]) => ({ x, x2: x + s.length * 4, s })), text: c.map(x => x[1]).join(' ') }); };
  for (let k = 1; k <= 3; k++) { ln(16, [320, '50000000000' + k]); ln(4, [43, `0${k}-APR-2025`], [163, `UPI-CR-50000000000${k}-PERSON`]); ln(5, [103, `0${k}-APR-2025`], [378, '0.00'], [438, '300.00'], [498, `${k},300.00`]); ln(5, [43, '02:31:23'], [163, `NAME ${k}`]); }
  const o = f(L); assert.equal(o.length, 3); assert.equal(o[1].text, '02-APR-2025 UPI-CR-500000000002-PERSON NAME 2 500000000002 0.00 300.00 2,300.00');
  const plain = [{ p: 1, y: 700, cells: [{ x: 40, x2: 90, s: '01-04-2025' }, { x: 100, x2: 200, s: 'Rent' }, { x: 300, x2: 340, s: '500.00' }], text: 'x' }]; assert.equal(f(plain), plain);
});

test('two downloads of one period are joined by the balance, even when the words differ', () => {
  const x = new Function('tdR2', 'window', cut('const pdKey = r =>', '(() => {\n  if (typeof pdConvert') + '\nreturn { pdJoin };')(v => Math.round(v * 100) / 100, {}), R = (date, dep, bal, narr) => ({ date, wd: 0, dep, bal, narr });
  const j = x.pdJoin({ rows: [R('2025-08-01', 500, 900, 'UPI/one'), R('2025-08-02', 500, 1400, 'UPI/two')], file: 'a' }, { rows: [R('2025-08-02', 500, 1400, 'two UPI'), R('2025-08-03', 5, 1405, 'x')], file: 'b' });
  assert.equal(j.e.rows.length, 3); assert.equal(j.dropped, 1);
});

test('optional and cancelled vouchers, notes and orders never reach a figure', () => {
  const src = HTML.slice(HTML.indexOf('const TD_NOACC ='), HTML.indexOf('const tdVchOf =')), f = new Function(src + '\nreturn tdLiveV;')(), v = o => ({ querySelector: t => t in o ? { textContent: o[t] } : null });
  assert.equal(f(v({ VOUCHERTYPENAME: 'Sales' })), true); assert.equal(f(v({ VOUCHERTYPENAME: 'Sales', ISOPTIONAL: 'Yes' })), false); assert.equal(f(v({ VOUCHERTYPENAME: 'Sales', ISCANCELLED: 'Yes' })), false); assert.equal(f(v({ VOUCHERTYPENAME: 'Delivery Note' })), false); assert.equal(f(v({ VOUCHERTYPENAME: 'Sales', ISCANCELLED: 'Yes' }), 'cancelled too'), true);
});

// ---- 27 Dec 2026, second release: the typed sheet, the older accuracy points, the 3B Excel, one-sided accounts. Every name and figure is made up ----
const R2S = 'var tdR2 = v => Math.round(v * 100) / 100, fmt = v => String(v);';
test('Type them here: dates in short form, amounts, and the proof that Tally has the entries', () => {
  const x = sandbox(['tdIsoDate']); vm.runInContext(R2S + (cut('/*type-sheet*/', '/*type-sheet-end*/').match(/const tsAmt[\s\S]*?\nfunction tsDate[\s\S]*?\n/)[0] + cut('/*type-found*/', '/*type-found-end*/')).replace(/(^|\n)(const|let) /g, '$1var '), x);
  assert.equal(x.tsDate('5', '2025-12-01', '2025-04-01'), '2025-12-05'); assert.equal(x.tsDate('5-2', '2025-12-01', '2025-04-01'), '2026-02-05'); assert.equal(x.tsDate('31-2', '2025-12-01', '2025-04-01'), '');
  assert.equal(x.tsAmt('1,250.50'), 1250.5); assert.equal(x.tsAmt('abc'), null); assert.equal(x.tsAmt('-5'), null);
  const v = (d, a) => ({ date: d, type: 'Payment', ents: [{ l: 'Rent', a: -a }, { l: 'Bank A', a }] }), L = [v('2025-12-01', 500), v('2025-12-01', 500), v('2025-12-02', 90)];
  assert.deepEqual([...x.tsFound(L, x.tsCount([v('2025-12-01', 500)]), x.tsCount([v('2025-12-01', 500), v('2025-12-01', 500), v('2025-12-02', 90)]))], [true, false, true], 'one of the two equal entries was there before');
});

test('statement grid: a date that does not exist, month-first files, the printed closing balance, one sheet for each month', () => {
  assert.match(HTML, /new Date\(Date\.UTC\(y, mo, 0\)\)\.getUTCDate\(\)/); assert.match(HTML, /mdy = b12 > 0 && !a12/); assert.match(HTML, /the closing balance printed is/);
  const x = sandbox([]); vm.runInContext(R2S + 'var toast = m => { SAID = m; }, SAID = "", setTimeout = f => f();' + cut('/*join-sheets*/', '/*join-sheets-end*/'), x);
  const mk = (n, m, o) => { let b = o; return { n, P: { rows: [1, 2, 3].map(i => ({ date: `2025-0${m}-0${i}`, narr: 'X' + i, ref: '', wd: 100, dep: 0, bal: (b -= 100) })) } }; };
  const J = x.tdJoinSheets([mk('May', 5, 9700), mk('Apr', 4, 10000), mk('Other', 6, 500)]); assert.equal(J.length, 7); assert.equal(J[1][0], '01-04-2025'); assert.equal(J[6][5], '9400.00'); assert.match(x.SAID, /Other/);
  assert.equal(x.tdJoinSheets([mk('Apr', 4, 10000), mk('Apr copy', 4, 10000)]), null, 'the same sheet twice is one sheet');
});

test('Table 13: the financial year in a voucher number is not its running number', () => {
  const x = sandbox([]); vm.runInContext(cut('/*series*/', '/*series-end*/'), x); const f = v => { const m = x.cpSeries(v); return m && [m[1], m[2], m[3]]; };
  assert.deepEqual(f('001/25-26'), ['', '001', '/25-26']); assert.deepEqual(f('S/12/2025-26'), ['S/', '12', '/2025-26']); assert.deepEqual(f('25-26/017'), ['25-26/', '017', '']); assert.deepEqual(f('INV-7'), ['INV-', '7', '']); assert.equal(f('25/26'), null);
});

test('a GSTR-1 invoice and a credit note with the same number are two documents', () => {
  const x = sandbox(['g1Match']); const G = '29ABCDE1234F1Z5';
  vm.runInContext(`var g1N = v => Math.round(v * 100) / 100, g1Key = s => String(s).toUpperCase(), G1 = { res: null, b2cs: {}, inv: [{ m: '2025-04', kind: 'B2B', no: '5', g: '${G}', d: '2025-04-05', tx: 1000, tax: 180 }, { m: '2025-04', kind: 'Credit note', no: '5', g: '${G}', d: '2025-04-09', tx: 200, tax: 36 }], books: [{ m: '2025-04', no: '5', g: '${G}', d: '2025-04-09', tx: -200, ex: 0, tax: -36, cn: true }, { m: '2025-04', no: '5', g: '${G}', d: '2025-04-05', tx: 1000, ex: 0, tax: 180 }], r1: {} }, g1Now = () => G1.inv;`, x);
  try { x.g1Match(); } catch (e) { throw new Error('g1Match: ' + e.message); } assert.deepEqual([x.G1.res.ok, x.G1.res.miss.length, x.G1.res.diff.length, x.G1.res.extra.length], [2, 0, 0, 0]);
});

test('ITC rules: reverse charge counted once, credit notes always reduce, unknown GSTIN is not guessed, no answer is not "none"', () => {
  const x = sandbox([]); vm.runInContext(R2S + 'var P2 = { led: { byName: { "cgst in": { duty: 1, n: "CGST In" }, "cgst out": { duty: 1, n: "CGST Out" }, freight: { pur: 1 } } } }, p2Head = l => /cgst/i.test(l.n || "") ? "cg" : "";', x);
  assert.match(HTML, /reverse charge has the tax on both sides: only the input side is ITC/); assert.match(HTML, /a credit note always reduces the ITC/);
  assert.match(HTML, /tag: 'Your GSTIN is not known'/); assert.match(HTML, /tag: 'Reverse charge, no ITC'/); assert.match(HTML, /so nothing was checked/);
});

test('ledgers and letters: a later start brings the earlier entries in, vouchers move before the opening, one sentence for each matter', () => {
  assert.match(HTML, /all\.filter\(v => v\.date < f0\)/); assert.match(HTML, /vouchers first, the opening balance last/); assert.match(HTML, /not read, not nil/);
  const x = sandbox([]); vm.runInContext('var tdD = d => d;var F = { ' + HTML.slice(HTML.indexOf('plain: (g, P, x) => { const W = { lost:'), HTML.indexOf(".join('\\n\\n'); }", HTML.indexOf('plain: (g, P, x) => { const W = { lost:')) + ".join('\\n\\n'); }".length) + ' };', x);
  const t = x.F.plain({ rows: [{ m: 'notin', no: 'A1', docDate: 'd1', booksTax: 180 }, { m: 'diff', no: 'B2', docDate: 'd2', booksTax: 90, portalTax: 80 }] }, ['notin', 'diff'], { money: v => v }).split('\n\n'); assert.equal(t.length, 2); assert.match(t[0], /A1/); assert.doesNotMatch(t[0], /B2/); assert.match(t[1], /2B ₹80/);
});

test('a bill amended by the supplier is matched to the first bill number in the books', () => {
  assert.match(HTML, /K\(r\.am\) === K\(x\.b\.no\)/); assert.match(HTML, /an amended bill takes the place of the first one, and the later month wins/); assert.match(HTML, /a "CGST %" column is a rate, not money/);
});

test('the 3B Excel is checked cell by cell with the filed returns', () => {
  const x = sandbox([]); vm.runInContext(cut('/*x3*/', '/*x3-end*/').replace(/(^|\n)(const|let) /g, '$1var '), x);
  const MON = ['April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December', 'January', 'February', 'March'];
  const g = [['ALPHA TRADERS GSTR3B FY 2025-26'], ['', 'SALES', '', '', '', 'PURCHASE', '', '', 'TAX DETAILS', '', '', ''], ['MONTH', 'TAXABLE VALUE', 'IGST', 'CGST', 'SGST', 'IGST', 'CGST', 'SGST', 'TAX', 'INT', 'FEE', 'TOTAL'], ['APR', 1000, 0, 90, 90, 10, 55, 55, 60, 0, 0, 60], ['MAY', 2000, 0, 180, 180, 55, 40, 40, 200, 0, 0, 210], ['TOTAL', 3000, 0, 270, 270, 65, 95, 99, 260, 0, 0, 270]];
  const W = x.x3Read(g, MON); assert.equal(W.fy, '2025-26'); assert.equal(W.rows.length, 2); const z = { ce: 0, rcTx: 0, cash: 0, int: 0, lf: 0 };
  const C = x.x3Cmp(W, { 0: { ...z, tx: 1000, tx3a: 1000, ig: 0, cg: 90, sg: 90, itIg: 10, itCg: 55, itSg: 55, a5Ig: 10, a5Cg: 55, a5Sg: 55, cash: 60 }, 1: { ...z, tx: 2000, tx3a: 2000, ig: 0, cg: 180, sg: 180, itIg: 32, itCg: 40, itSg: 40, a5Ig: 32, a5Cg: 40, a5Sg: 40, cash: 200 }, 5: { ...z } });
  assert.deepEqual([...C.out.map(o => o.cell)], ['F5', 'L5', 'H6']); assert.match(C.out[0].why, /typed in the wrong cell/); assert.equal(C.out[0].d, 23); assert.match(C.out[1].why, /does not add up/); assert.deepEqual([...C.extra], [5]);
  assert.equal(x.x3Read([['a', 'b']], MON), null);
});

test('one-sided signed accounts are read only when the lines add up to the printed totals', () => {
  const x = sandbox([]); vm.runInContext(R2S + cut('/*signed*/', '/*signed-end*/'), x);
  const mk = (title, rows) => { const it = []; let y = 780; const N = (s, x2) => s && it.push({ p: 1, x: x2 - s.length * 4, x2, y, s }); it.push({ p: 1, x: 200, x2: 340, y: 800, s: title }); [['Particulars', 'Note', '31.03.2026', '31.03.2025'], ...rows].forEach(([a, n, p, q]) => { it.push({ p: 1, x: 40, x2: 40 + a.length * 4, y, s: a }); N(n, 330); N(p, 430); N(q, 530); y -= 14; }); return it; };
  const B = [['EQUITY AND LIABILITIES'], ['(a) Capital Account', '1', '5,00,000', '4,00,000'], ['(a) Sundry Creditors', '2', '2,50,000', '1,50,000'], ['(b) Duties & Taxes', '3', '50,000', '20,000'], ['TOTAL', '', '8,00,000', '5,70,000'], ['ASSETS'], ['Fixed Assets', '4', '2,00,000', '2,20,000'], ['Closing Stock', '5', '1,00,000', '50,000'], ['Sundry Debtors', '6', '5,00,000', '3,00,000'], ['TOTAL', '', '8,00,000', '5,70,000']];
  const b = x.saAll(mk('Balance Sheet as at 31st March 2026', B))[0]; assert.equal(b.ok, true); assert.equal(b.total, 800000); assert.deepEqual([...b.L.rows.map(r => r.name)], ['Capital Account', 'Sundry Creditors', 'Duties & Taxes']); assert.equal(b.R.rows[2].v, 500000);
  const P = [['Income'], ['Revenue from operations', '8', '9,00,000', '7,00,000'], ['Other Income', '9', '10,000', '5,000'], ['Total Income', '', '9,10,000', '7,05,000'], ['Expenses'], ['Purchases', '10', '6,00,000', '5,00,000'], ['Rent', '11', '1,60,000', '50,000'], ['Total Expenses', '', '7,60,000', '5,50,000'], ['Profit for the year', '', '1,50,000', '1,55,000']];
  const p = x.saAll(mk('Statement of Profit and Loss', P))[0]; assert.equal(p.ok, true); assert.equal(p.L.rows.at(-1).v, 150000); P[1][2] = '9,50,000'; assert.equal(x.saAll(mk('Statement of Profit and Loss', P))[0].ok, false);
});

test('ITC kept for later: found in its own month it leaves the list, found later it is claimed, and the notice comes back every time', () => {
  const x = sandbox([]); vm.runInContext(R2S + 'var p2Same = (a, d, b) => a === b;' + cut('/*itc-reg*/', '/*itc-reg-end*/'), x); const G = '29ABCDE1234F1Z5', b = (no, o = {}) => ({ g: G, no, d: '2025-04-05', parts: [{ ig: 0, cg: 9, sg: 9, ce: 0 }], ...o });
  const reg = { a: { g: G, no: 'A1', from: '042025' }, b: { g: G, no: 'B2', from: '042025' }, c: { g: G, no: 'C3', from: '042025' }, d: { g: G, no: 'D4', from: '062025' } };
  assert.equal(x.p2RegWalk(reg, [b('A1')], '042025').length, 0); assert.equal(reg.a, undefined); const may = [b('B2'), b('C3', { rc: true }), b('D4')];
  assert.equal(x.p2RegWalk(reg, may, '052025').length, 1); assert.equal(x.p2RegWalk(reg, may, '052025').length, 1, 'the notice stays on the second check'); assert.equal(reg.b.claimTax, 18); assert.equal(reg.c.claimed, undefined, 'reverse charge is not in 4(A)(5)'); assert.equal(reg.d.claimed, undefined);
  assert.equal(x.p2RegWalk(reg, [b('Z')], '052025').length, 0); assert.equal(reg.b.claimed, undefined, 'taken out of that 2B: waiting again');
});

test('purchase register: a rate column is not tax, and a total column stands for its rate columns', () => {
  const src = HTML.slice(HTML.indexOf('many = (re, no) => {') + 7, HTML.indexOf("J; } /* a \"CGST %\" column") + 4), many = new Function('lab', 'return (' + src + ')');
  const val = /purchase|value|^%/i, f = lab => many(lab)(/\bcgst\b/i, val);
  assert.deepEqual(f(['GSTIN', 'CGST %', 'CGST']), [2]); assert.deepEqual(f(['CGST 2.5%', 'CGST 9%']), [0, 1]); assert.deepEqual(f(['CGST 2.5%', 'CGST 9%', 'Total CGST']), [2]);
});

test('April to date: twelve months always, the first 2B on 14 May, late bills up to the s.16(4) date', () => {
  const x = sandbox(['a2dMon', 'a2dOut', 'a2dName', 'a2dSpan', 'a2dList', 'a2dStrip'], { tdD: d => d.split('-').reverse().join('-'), n2Last164: d => `${+d.slice(0, 4) + (+d.slice(5, 7) >= 4 ? 1 : 0)}-11-30` }), S = (y, t, b = []) => x.a2dStrip(`${y}-04-01`, `${y + 1}-03-31`, t, new Set(), new Set(b)), b = r => [...r.months.map(m => m.b)];
  const a = S(2027, '2027-04-10'); assert.equal(a.months.length, 12); assert.deepEqual(b(a).slice(0, 3), ['wait', 'later', 'later']); assert.match(a.note, /14-05-2027.*Mar 2027 and earlier/);
  assert.equal(b(S(2027, '2027-05-13'))[0], 'wait'); assert.deepEqual(b(S(2027, '2027-05-14')).slice(0, 2), ['miss', 'wait']);
  const m = S(2026, '2027-04-10'); assert.deepEqual(b(m).slice(10), ['miss', 'wait']); assert.equal(m.note, ''); assert.equal(b(S(2026, '2027-04-14'))[11], 'miss');
  const l = S(2025, '2026-12-27', ['2026-04']); assert.match(l.note, /2B of May 2026 to Oct 2026 too.*was 30-11-2026/); assert.match(S(2026, '2027-06-20').note, /Apr 2027 and May 2027 too.*is 30-11-2027/);
});

test('180 days: the month boxes count back from today, across 31 March', () => {
  const x = sandbox(['tdR2', 'a2dMon', 'a2dSpan', 'a2d180']), b = (date, k, bal, itc) => ({ date, k, bal, itc });
  const W = x.a2d180([b('2026-09-10', 'past', 100, 10), b('2026-10-05', 'past', 50, 5), b('2026-10-30', 'soon', 200, null), b('2027-03-02', 'later', 300, 30)], '2027-04-20');
  assert.equal(W.cut, '2026-10-22'); assert.deepEqual([...W.months.map(m => m.m)], ['2026-10', '2026-11', '2026-12', '2027-01', '2027-02', '2027-03', '2027-04']);
  assert.deepEqual([W.old.n, W.old.past, W.old.itc], [1, 1, 10]); assert.deepEqual([W.months[0].past, W.months[0].soon, W.months[0].bal, W.months[0].unk], [1, 1, 250, 1]); assert.equal(W.months[5].bal, 300); assert.equal(W.months[6].n, 0);
});

test('Purchases & ITC: every tab says what it answers, and no part is lost', () => {
  const m = HTML.match(/const NAV = (\[\[.*?\]\]), NAV2 = (\[\[.*?\]\]),/), a = new Function('return ' + m[1])(), b = new Function('return ' + m[2])();
  assert.equal(a.length, 5); assert.deepEqual([...a, ...b].map(x => x[0]).sort(), ['a2x', 'gstr2b', 'itc3b', 'l', 'rec', 'stage', 'u']); assert.ok([...a, ...b].every(x => x[2].length > 5 && x[2].length < 36));
});

test('books split at 31 March: last year\'s company is found by name, never guessed', () => {
  const x = sandbox(['a2dCoKey', 'a2dPrevCo']), c = (name, from, port = '9000') => ({ name, from, port }), now = 'Alpha Traders 2027-28', f = L => x.a2dPrevCo([c(now, '2027-04-01'), ...L], now, '9000', '2027-04-01');
  for (const n of ['Alpha Traders 2026-27', 'ALPHA TRADERS (26-27)', 'Alpha Traders FY 2026-2027', 'Alpha Traders - (from 1-Apr-26)', 'Alpha Traders']) assert.equal(f([c(n, '2026-04-01')]).co && f([c(n, '2026-04-01')]).co.name, n, n);
  assert.equal(f([c('Alpha Agencies 2026-27', '2026-04-01')]).co, null); assert.equal(f([c('Alpha Traders 2026-27', '2026-04-01', '9001')]).co, null);
  const two = f([c('Alpha Traders 26-27', '2026-04-01'), c('Alpha Traders 2026-27', '2026-04-01')]); assert.equal(two.co, null); assert.equal(two.many, true);
  assert.equal(f([c('Alpha Traders 2025-26', '2025-04-01'), c('Alpha Traders 2026-27', '2026-04-01')]).co.from, '2026-04-01');
  assert.equal(x.a2dPrevCo([c('Alpha Traders', '2024-04-01')], 'Alpha Traders', '9000', '2027-04-01').split, false, 'one company for all years needs nothing more');
});

test('Loan statement with no running balance: totals prove it, interest is worked by the day at each rate', () => {
  const x = sandbox(['LD_MON', 'LD_DATE', 'ldIso', 'ldNum']); vm.runInContext('var tdR2 = v => Math.round(v * 100) / 100, LD_MORE = ["Example Finance"], ldMoney = v => "₹" + v, ldFyOf = d => { const [y, m] = d.split("-").map(Number); return m >= 4 ? y : y - 1; }, escXml = v => v;' + cut('/*lender-dues*/', '/*lender-dues-end*/'), x);
  const c = v => v.toFixed(2).replace(/\B(?=(\d{3})+(?!\d))/g, ','), days = (a, b) => (Date.parse(b) - Date.parse(a)) / 864e5, M = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'], D = d => `${d.slice(8)} ${M[+d.slice(5, 7) - 1]} ${d.slice(0, 4)}`;
  // 10,00,000 on 1 Oct, 5,000 of it kept back for charges; 12% then 11% from 1 Jan; 20,000 extra paid on 20 Nov; 700 lies with the lender
  const paper = (o = {}) => { const R = [], row = (d, w, a, dr) => R.push(`${D(d)} ${D(d)} 1234 ${w} ${dr ? c(a) : '0.00'} ${dr ? '0.00' : c(a)}`); let b = 1000000, last = '2024-10-01', I = 0, n = 0;
    row(last, 'Disbursement - Tranch 1 - OLD BANK LIMITED', 995000, 1); row(last, 'Disbursement - Tranch 1', 5000, 1); row(last, 'Charge due created Processing Fee', 5000, 1); row(last, 'Charge Collection Processing Fee', 5000, 0);
    ['2024-11-05', '2024-12-05', '2025-01-05', '2025-02-05', '2025-03-05', '2025-04-05'].forEach(d => { const pts = [last, ...['2024-11-20', '2025-01-01'].filter(q => q > last && q < d), d]; let i = 0; for (let k = 0; k + 1 < pts.length; k++) { if (pts[k] === '2024-11-20') b -= 20000; i += b * (pts[k] < '2025-01-01' ? 12 : 11) / 36500 * days(pts[k], pts[k + 1]); } i = Math.round(i); I += i; b -= 22000 - i; last = d; n++; row(d, 'Due Created for the month', 22000, 1); row(d, 'Repayment Received via NACH Reference no - X' + n, 22000, 0); if (n === 1) { row('2024-11-20', 'Repayment Received via By NEFT Reference no - 777', 20000, 0); row('2024-11-22', 'Repayment Received via By NEFT Reference no - 778', 700, 0); } });
    const P = 1000000 - b; I += o.int || 0; if (o.bounce) row('2025-04-06', 'Cheque Bounced X6', 22000, 1);
    return ['Customer ROI : 11', `Amt. Disbursed (Rs) : ${c(1000000)}`, 'Unadjusted Amt (Rs): : 700', `Principal Balance (Rs) : ${b.toFixed(2)}`, `Principal Paid (Rs) : ${P.toFixed(2)}`, `Interest Paid (Rs) : ${I.toFixed(2)}`, 'Tenure : 60', 'Txn Date Value Date Txn Reference No Narration Debit(₹) Credit(₹)', ...R, 'ROI History', 'Effective Date ROI Spread PLR', '01-10-2024 12.00 5.00 7.00', '01-01-2025 11.00 5.00 6.00', 'Other Dues 5000.00 5000.00 0.00', "List of PDC/ACH's Cleared:", '1 BANK A BRANCH X1 05-Nov-2024 22000.00', '2 BANK A BRANCH 777 20-Nov-2024 40000.00', "List of PDC/ACH's Bounced:", 'Note: transactions with Example Finance.'].join('\n'); };
  const u = x.ldDuesB(paper()); assert.equal(u.why, ''); assert.equal(u.bad, 0); assert.equal(u.sched.length, 6); assert.equal(u.extra, 20000); assert.equal(u.hold, 700); assert.equal(u.facts.lender, 'Example Finance', 'not the bank whose loan was closed');
  assert.equal(u.calc.int, u.paperInt); assert.equal(u.sched[1].pre, 20000); assert.ok(u.acc[2024] > 0); assert.equal(u.paid[1].w, 'Kept back by the lender for its charges'); assert.equal(u.chq.length, 1); assert.equal(u.chq[0].got, 20000);
  assert.ok(!x.ldDuesB(paper({ bounce: 1 })).sched, 'a bounced payment: not split'); const no = x.ldDuesB(paper({ int: 900 })); assert.ok(!no.sched); assert.equal(no.bad, 1);
  assert.equal(x.ldDues(paper()), null); assert.equal(x.ldDuesB('Date Value Date Narration Debit Credit Balance\n01 Oct 2024 01 Oct 2024 1 Cash 0.00 5.00 5.00'), null);
});

test('Loan interest month by month: same total, 31 March counted once, and never on top of a yearly or a hand-made entry', () => {
  const x = sandbox([]); vm.runInContext('var tdR2 = v => Math.round(v * 100) / 100, tdD = d => d, ldFyOf = d => +d.slice(5, 7) >= 4 ? +d.slice(0, 4) : +d.slice(0, 4) - 1, spHash = s => [...s].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7), LD = { kind: "dues", due: { acc: { 2025: 40 } }, facts: { acct: "LN1" }, sched: [["2025-02-05", 90], ["2025-04-05", 100], ["2025-05-05", 99.5], ["2025-06-05", 98], ["2026-04-05", 97], ["2026-05-05", 96]].map(([date, int]) => ({ date, int })) };' + cut('/*ld-post*/', '/*ld-post-end*/').replace(/\bconst (ld\w+) =/g, 'var $1 ='), x);
  const sp = { int: 337.5, src: 'the paper' }, m = x.ldEntries(2025, 'Loan', sp, true), y = x.ldEntries(2025, 'Loan', sp, false), n1 = x.ldEntries(2026, 'Loan', { int: 153, src: 'x' }, true), sum = E => E.use.reduce((a, e) => a + e.int, 0);
  assert.equal(m.use.length, 4); assert.equal(sum(m), 337.5); assert.equal(m.use[3].date, '2026-03-31'); assert.equal(n1.use[0].int, 57, 'April: less what was booked on 31 March'); assert.equal(sum(n1), 153); assert.equal(new Set([...m.use, ...n1.use].map(e => e.rid)).size, 6); assert.equal(y.use.length, 1);
  const V = e => ({ rid: e.rid, date: e.date, ents: [{ l: 'Interest', a: -e.int }, { l: 'Loan', a: e.int }] }), n = (L, E) => x.ldAlready(L, E, 'Interest', 'Loan').length;
  assert.equal(n(m.use.map(V), m), 0, 'the same Journals again only replace'); assert.equal(n(y.use.map(V), m), 1); assert.equal(n(m.use.map(V), y), 4);
  assert.equal(n([{ rid: 'hand', date: '2025-05-05', ents: [{ l: 'Loan', a: -900 }, { l: 'Interest', a: -100 }, { l: 'Bank', a: 1000 }] }], m), 1, 'an EMI already split by hand'); assert.equal(n([{ rid: 'emi', date: '2025-05-05', ents: [{ l: 'Loan', a: -1000 }, { l: 'Bank', a: 1000 }] }], m), 0);
  const tr = [{ d: '2025-04-01', a: 5000 }, { d: '2025-06-01', a: 700 }], B = [{ date: '2025-06-03', ents: [{ l: 'Loan', a: 700 }, { l: 'Bank', a: -700 }] }]; assert.equal(JSON.stringify(x.ldMissing(B, tr, 'Loan', '2025-04-01', '2026-03-31')), JSON.stringify([tr[0]]), 'money paid straight to another lender');
  vm.runInContext('LD.acc = "out"', x); assert.equal(sum(x.ldEntries(2025, 'Loan', sp, true)), 297.5); assert.equal(n(m.use.map(V), x.ldEntries(2025, 'Loan', sp, true)), 1, 'the 31 March Journal left behind is caught');
  vm.runInContext('LD.fyOv = { 2025: { int: 5 } }', x); assert.equal(x.ldMonthly(2025), false); vm.runInContext('LD.fyOv = {}; LD.kind = "cert"', x); assert.equal(x.ldMonths(2025).length, 0);
});

test('GSTR-3B Table 5: the Non GST supply row is read with the exempt / nil row', async () => {
  const x = sandbox([]); const l = t => { const m = t.match(/^(.*?)((?:\s+(?:-|[\d,]+\.\d{2}))*)$/), c = [m[1], ...m[2].trim().split(/\s+/).filter(Boolean)]; return { text: t, cells: c.map(s => ({ s })) }; };
  const read = rows => { x.R = ['Form GSTR-3B', 'Year 2025-26', 'Period May', '(e) Non-GST outward supplies 9.00 - - - -', '5 Values of exempt, nil-rated and non-GST inward supplies', ...rows].map(l); return vm.runInContext('gaRead3B(0)', x); };
  vm.runInContext('var tdR2 = v => Math.round(v * 100) / 100, gaN = s => s === "-" ? 0 : +String(s).replace(/,/g, ""), GA_MON = ["APRIL", "MAY"], PX = { text: async () => ({ items: 0 }), lines: () => R }, gaFixLines = L => L;' + cut('async function gaRead3B(buf)', "// ---- 2. the client's GSTR-3B folder"), x);
  let o = await read(['From a supplier under composition scheme, Exempt, Nil rated supply 0.00 0.00', 'Non GST supply 1200.50 800.25']); assert.equal(o.inInter, 1200.5); assert.equal(o.inIntra, 800.25); assert.equal(o.exIn, 2000.75); assert.equal(o.inNg, 2000.75); assert.equal(o.ng, 9, 'the outward row stays apart');
  o = await read(['From a supplier under composition scheme, Exempt, Nil rated supply 100.00 50.00', 'Non GST supply 10.00 5.00']); assert.equal(o.exIn, 165); assert.equal(o.inNg, 15);
  o = await read(['From a supplier under composition scheme, Exempt, Nil rated supply 100.00 50.00', 'Non GST supply 0.00 0.00']); assert.equal(o.exIn, 150);
});

test('Passbook converter is in Standalone only: Auto never lists it, and its address opens Statement to Tally', () => {
  assert.ok(!/k\.tabs\.push\(\['pbc'/.test(HTML)); assert.ok(HTML.includes("return id === 'pbc' ? _s.call(this, 'pdf')")); assert.ok(HTML.includes("{ key: 'pbc', label: 'Passbook converter'")); assert.ok(!/odPbToTally/.test(HTML));
});

test('GSTR-3B Invoices: bills are named only when value and tax both agree, and with GSTR-1 bill by bill', async () => {
  const x = sandbox([]); vm.runInContext('var tdR2 = v => Math.round((v + Number.EPSILON) * 100) / 100, p2Loose = s => String(s).toUpperCase().replace(/[^A-Z0-9]/g, "").replace(/(\\D)0+(\\d)/g, "$1$2").replace(/^0+/, "");' + cut('/*iv-rules*/', '/*iv-rules-end*/').replace(/\bconst (IV_T|IV_K|iv\w+) =/g, 'var $1 =').replace(", IV_K = ['v'", "; var IV_K = ['v'").replace(', ivZ = () =>', '; var ivZ = () =>').replace(', ivSum = L =>', '; var ivSum = L =>').replace(', ivTax = x =>', '; var ivTax = x =>'), x);
  const b = (no, v, cg, party = 'P' + no, o = {}) => ({ no: String(no), d: '2027-09-0' + (1 + no % 9), v, un: 0, ex: 0, tv: v, ig: 0, cg, sg: cg, ce: 0, party, g: 'G' + party, ...o }), g = (v, cg) => ({ v, ig: 0, cg, sg: cg, ce: 0 }), J = v => JSON.stringify(v);
  const B = [b(1, 5120.5, 128.01), b(2, 9333.25, 840), b(3, 68945.6, 796.89, 'Alpha'), b(4, 120318.92, 2480.23, 'Alpha'), b(5, 29323.76, 515.72, 'Beta', { un: 2160 }), b(6, 7777, 0)];
  let q = await x.ivGuess(B, g(191445.47, 3266.4)); assert.equal(J(q.take.map(t => [t.b.no, !!t.part, !!t.near])), J([['5', true, false], ['3', false, true], ['4', false, true]])); assert.equal(q.left.v, 20.95); assert.equal(q.left.cg, -10.72);
  q = await x.ivGuess(B, g(9333.25, 840)); assert.equal(q.take.length + '' + q.take[0].b.no, '12'); q = await x.ivGuess(B, g(14453.75, 968.01)); assert.equal(J(q.take.map(t => t.b.no).sort()), J(['1', '2']));
  q = await x.ivGuess(B, g(9333.25, 100)); assert.equal(q.take.length, 0, 'never on value alone'); q = await x.ivGuess([...B, b(7, 9333.25, 840)], g(9333.25, 840)); assert.equal(q.take.length, 0); assert.equal(q.alt.length, 2, 'two answers: not settled');
  q = await x.ivGuess(B, g(158137.28, 3529.79)); assert.equal(q.take.length, 0, 'an item without a rate does not explain it'); assert.equal(q.un, 2160); q = await x.ivGuess(B.slice(0, 4), g(158137.28, 3529.79)); assert.equal(q.take.length, 0); q = await x.ivGuess(B, g(0.4, 0.5)); assert.equal(q.take.length, 0, 'rounding');
  q = await x.ivGuess(B, g(-3587.28, -147.36)); assert.equal(q.take.length, 0); q = await x.ivGuess([b(1, 500, 0), b(2, 900, 0)], { v: 1400 }, { noTax: true }); assert.equal(q.take.length, 2);
  // numbers run apart by 13; Tally's own 872 is another bill of the same customer
  const T = [858, 859, 860, 872].map((n, i) => ({ ...b(n, 1000 + i * 111, 25 + i, 'Alpha'), d: '2027-09-0' + (i + 1) })), R = (n, t, o = {}) => ({ g: 'GAlpha', no: String(n), d: t.d, h: { tx: t.v, ig: 0, cg: t.cg, sg: t.sg, ce: 0, ...o } });
  const Z = x.ivPair(T, [R(871, T[0]), R(873, T[2]), R(885, T[3], { tx: T[3].v - 21.45, cg: T[3].cg + 10.72 }), R('CR01', { d: '2027-09-09', v: -300, cg: -7.5, sg: -7.5 })]);
  assert.equal(J(Z.P.map(p => p.b.no + '=' + p.y.x.no)), J(['858=871', '860=873', '872=885'])); assert.equal(J(Z.onlyT.map(t => t.no)), J(['859'])); assert.equal(Z.onlyR[0].x.no, 'CR01'); assert.equal(x.ivNo(Z.onlyT[0], Z.P), '872');
  assert.equal(J(x.ivGone([1, 2, 3, 5, 6, 7].map(n => ({ no: 'A/' + n })))), J(['A/4']));
});
test('GST menu in Auto: no option twice', () => { assert.ok(HTML.includes("FULL.G.filter(g => !/^(pbc|rg2)$/.test(g[0]))")); assert.ok(!/g\.tabs\.push\(\['rg2'/.test(HTML)); assert.ok(HTML.includes("id === 'rg2' ? _s.call(this, 'gstr2b')")); assert.ok(HTML.includes("{ key: 'rg2', label: '2B with purchase register'")); });

test('Voucher IDs: the date of the entry decides, and the two switch dates never move', () => {
  assert.ok(HTML.includes("const OD_LONG_FROM = '2027-02-01'")); assert.ok(HTML.includes("OD_LONG_FROM_FY = '2027-04-01'"));
  const x = sandbox([]); vm.runInContext('var spHash = s => [...s].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7), odHash = s => "short" + spHash(String(s)).toString(36);' + cut('function odHashLong(str)', '\n// Which ID an entry gets') + '\n' + cut("const OD_LONG_FROM = '2027-02-01'", 'function odVid').replace('const ', 'var ') + HTML.slice(HTML.indexOf('function odVid('), HTML.indexOf('\n', HTML.indexOf('function odVid('))), x);
  for (const d of ['2027-01-31', '20270131', '31-01-2027', '31/01/2027', '', null]) assert.ok(x.odVid('k', d).startsWith('short'), 'short: ' + d);
  for (const d of ['2027-02-01', '20270201', '01-02-2027']) assert.ok(!x.odVid('k', d).startsWith('short'), 'long: ' + d);
  assert.ok(x.odVid('k', '2027-03-31', '2027-04-01').startsWith('short')); assert.ok(!x.odVid('k', '2027-04-01', '2027-04-01').startsWith('short'));
});

test('Bank of India loan statement printed with bars: every row proved, interest as the bank charged it, nothing offered when a balance does not follow', () => {
  const x = sandbox([]); vm.runInContext('var tdR2 = v => Math.round(v * 100) / 100, ldIso = d => d.split("-").reverse().join("-"), ldFyOf = d => +d.slice(5, 7) >= 4 ? +d.slice(0, 4) : +d.slice(0, 4) - 1;' + cut('/*boi*/', '/*boi-end*/').replace(/\bconst boiGrid =/, 'var boiGrid ='), x);
  const paper = (o = {}) => { let b = 1000000; const R = [], row = (d, w, dr, cr) => { b += dr - cr; R.push(`|${d}|${w}| | ${dr ? dr.toFixed(2) : ''}| | ${cr ? cr.toFixed(2) : ''}| | ${b.toFixed(2)} Dr|`); };
    row('28-02-2025', '111122223333:Normal Int.Coll:2', 8000, 0); R.push('28-01-2025 to 27-'); row('28-02-2025', 'Loan Coll. From999988887777', 0, 12000); row('28-04-2025', '111122223333:Normal Int.Coll:2', 7900, 0); R.push('https://example.invalid/print 01/06/2025', 'Page 3 of 3', '28-03-2025 to 27-'); row('28-04-2025', 'Loan Coll. From999988887777', 0, 12000); row('10-05-2025', 'Loan Recovery From : TELLER1', 0, 50000); row('28-05-2025', '111122223333:Normal Int.Coll:2', 7500, 0); if (o.rev) row('29-05-2025', 'Int reversal', 0, 100); if (o.bad) R[3] = R[3].replace(/(\d+)\.00 Dr\|$/, '999.00 Dr|');
    return [`| ${o.type || 'Star Home Loan'} | 111122223333 | -${b.toFixed(2)} Dr |`, `|Operative A/c Balance as on 31-05-2025 Rs. -${b.toFixed(2)} Dr |`, 'Statement of operative account 111122223333', 'For the period 01-02-2025 to 31-05-2025', '| DATE | PARTICULARS |CHQ-NO| Debit | Credit | Available Bal. |', '|B/F | | | | | | | -1000000.00 Dr |', ...R].join('\n'); };
  const u = x.ldDuesC(paper()); assert.equal(u.bad, 0); assert.equal(u.why, ''); assert.equal(u.rows.length, 6); assert.equal(u.facts.acct, '111122223333'); assert.equal(u.facts.emi, 12000);
  assert.equal(JSON.stringify(u.sched.map(r => [r.date, r.int, r.emi, r.bal])), JSON.stringify([['2025-02-28', 8000, 12000, 996000], ['2025-04-28', 7900, 62000, 941900], ['2025-05-28', 7500, 0, 949400]]));
  assert.equal(JSON.stringify(u.fy.map(y => [y.y, y.open, y.int, y.paid, y.close])), JSON.stringify([[2024, 1000000, 8000, 12000, 996000], [2025, 996000, 15400, 62000, 949400]])); assert.equal(JSON.stringify(u.none), '[]');
  const w = x.ldDuesC(paper({ bad: 1 })); assert.ok(w.bad > 0); assert.ok(!w.sched, 'a balance that does not follow: no Journal'); assert.ok(!x.ldDuesC(paper({ rev: 1 })).sched, 'reversed interest: no Journal');
  const g = x.boiGrid(x.boiRead(paper())); assert.equal(g.length, 7); assert.equal(g[1][3], '8000.00'); assert.equal(g[1][5], '-1008000.00'); assert.equal(g[2][4], '12000.00');
  assert.equal(x.boiRead('Date Narration Withdrawal Deposit Balance\n01-04-2025 X 5.00 0.00 5.00'), null);
});

test('A bank\'s loan account statement with one Amount column: loan paper, not bank entries; interest-only loan has no EMI', () => {
  const x = sandbox([]); vm.runInContext('var tdR2 = v => Math.round(v * 100) / 100, ldIso = d => d.split("-").reverse().join("-"), ldFyOf = d => +d.slice(5, 7) >= 4 ? +d.slice(0, 4) : +d.slice(0, 4) - 1, ifscBank = c => c === "UBIN0000001" ? "Union Bank of India" : "";' + cut('/*boi*/', '/*boi-end*/').replace(/\bconst boiGrid =/, 'var boiGrid ='), x);
  const t = 'Loan Account\nStatement Period 01-04-2025 to 31-03-2026\nAccount Type Loan Account\nAccount Number 111122223333\nIFSC UBIN0000001\nDate Transaction Id Remarks Amount( ) Balance( )', rows = [], I = [900, 800, 900]; I.forEach((a, k) => { rows.push({ date: `2025-0${4 + k}-23`, narr: '111122223333:N Int.:23-03-2025 to 22-04-2025', wd: a, dep: 0, bal: -100000 - a }, { date: `2025-0${4 + k}-23`, narr: 'Loan Coll. From999988887777', wd: 0, dep: a, bal: -100000 }); });
  const u = x.ldDuesC(t, { rows }); assert.equal(u.facts.lender, 'Union Bank of India'); assert.equal(u.facts.acct, '111122223333'); assert.equal(u.facts.emi, null, 'the interest repeated is not an EMI'); assert.equal(u.only, true); assert.equal(u.to, '2026-03-31');
  assert.equal(JSON.stringify(u.fy.map(y => [y.y, y.open, y.int, y.paid, y.close])), JSON.stringify([[2025, 100000, 2600, 2600, 100000]])); assert.equal(u.sched.length, 3); assert.equal(u.calc.prin, 0);
  assert.ok(!x.ldDuesC(t, { rows: rows.map((r, k) => k === 3 ? { ...r, bal: -99000 } : r) }).sched, 'a balance that does not follow: no Journal');
  assert.equal(x.ldDuesC(t.replace(/Loan Account/g, 'Savings Account'), { rows }), null, 'a savings account with a loan recovery is not a loan paper'); assert.equal(x.ldDuesC(t, { rows: rows.map(r => ({ ...r, bal: -r.bal })) }), null, 'money of the customer, not owed');
});

test('Clear: every screen that takes a file has it in the bottom bar, and Statement to Tally forgets every account, the loan paper, the ledger and the password', () => {
  const p = HTML.slice(HTML.indexOf('  function paint() { if (!bar) return;'), HTML.indexOf('  function once(k)')); assert.ok(p.includes('Clear this screen') && p.includes('Clear all screens')); assert.ok(/f === 'clearall'\) return tdClearAll\(\)/.test(HTML));
  const st = HTML.match(/\n  bank: \(\) => \{ state\.bankRows = \[\][^\n]*pdf: \(\) => \{([^\n]*?)\}, *\n/)[1]; ['mbBanks = {}', 'pdLast = null', 'LD = null', "ix$('ldCard').innerHTML = ''"].forEach(k => assert.ok(st.includes(k), k));
  assert.ok(HTML.includes("pdPick('Other Bank'); } catch (e) {} ['pdLedger', 'pdPass']")); assert.ok(/brsInfo = \[\]; \['brsLedger', 'brsFrom', 'brsTo', 'brsPass'\]/.test(HTML));
  const bar = HTML.slice(HTML.indexOf('window.gkBar ='), HTML.indexOf('const inp = (sel, root)')); assert.ok(/'itc3b'\) return \{ \.\.\.o, clear:/.test(bar)); assert.ok(/G\.ret === 'inv'\)[^\n]*clear: IVX\.busy/.test(bar)); assert.equal(HTML.split('onclick="tdClearAll()"').length, 1, 'no second Clear all in the top bar');
});

test('GST closing, set-off and payment entries are never output tax, credit or reversal, whichever group the ledgers are in; real credits and write-offs still count', () => {
  const G = {}, src = cut('const GST_MOVE_VCH', '// Tally keeps orders, memorandum'), pure = HTML.match(/\nconst gstPure = [^\n]*/)[0];
  const mv = new Function('G', `const odFix = n => n, tdUnder = (n, re) => re.test((G[n] || '').toLowerCase()), gstHead = n => /duties/i.test(G[n] || '') && /[ics]gst/i.test(n) ? 'c' : '';${pure}\n${src}\nreturn gstMove;`)(G);
  const E = o => Object.entries(o).map(([n, a]) => ({ n, a })), put = (g, h) => { ['CGST @ 9%', 'SGST @ 9%', 'IGST 18%', 'CGST @ 14%', 'Output CGST'].forEach(n => { G[n] = g; }); ['GST PAYABLE', 'GST PAID', 'Electronic Credit ledger', 'Electronic Cash Ledger'].forEach(n => { G[n] = h; }); };
  G.Cash = 'Cash-in-Hand'; G['Sample Bank'] = 'Bank Accounts'; G.Rent = 'Indirect Expenses'; G['GST Expenses'] = 'Indirect Expenses'; G['Sample Stores'] = 'Sundry Creditors'; G['CGST Purchase 9%'] = 'Purchase Accounts';
  for (const g of ['Duties & Taxes', 'Current Assets', 'Indirect Expenses', 'Sundry Creditors']) for (const h of ['Duties & Taxes', 'Loans & Advances (Asset)', 'Indirect Expenses', 'Sundry Creditors']) { put(g, h);
    assert.ok(mv(E({ 'CGST @ 9%': -500, 'SGST @ 9%': -500, 'IGST 18%': 300, 'GST PAYABLE': 700 }), 'Journal'), g + h); assert.ok(mv(E({ 'Electronic Credit ledger': -90, 'CGST @ 9%': 90 }), 'Journal')); assert.ok(mv(E({ 'CGST @ 9%': -90, Cash: -10, 'GST PAID': 60, 'Electronic Credit ledger': 40 }), 'Journal')); assert.ok(mv([{ l: 'Output CGST', a: -100 }, { l: 'Interest on GST', a: -5 }, { l: 'Sample Bank', a: 105 }], 'Payment'));
    assert.ok(!mv(E({ Rent: -1000, 'CGST @ 9%': -90, 'SGST @ 9%': -90, 'Sample Stores': 1180 }), 'Journal'), 'an expense bill'); assert.ok(!mv(E({ Rent: -90, 'CGST @ 9%': 90 }), 'Journal'), 'credit reversed to the expense'); assert.ok(!mv(E({ 'GST Expenses': -90, 'CGST @ 9%': 90 }), 'Journal'), 'credit written off');
    assert.ok(!mv(E({ Cash: -118, 'CGST @ 9%': 9, 'SGST @ 9%': 9 }), 'Sales'), 'a cash bill with stock items'); assert.ok(!mv(E({ Cash: -118, 'CGST @ 9%': 9, 'SGST @ 9%': 9 }), 'Receipt'), 'does not add up'); assert.ok(!mv(E({ 'CGST Purchase 9%': -100, Cash: 100 }), 'Journal'), 'a purchase ledger'); }
  assert.ok(!mv(E({ Cash: -10, 'Sample Bank': 10 }), 'Contra'), 'no GST in it');
  ["if (!inv.length && gstMove(led, vt)) return;", "|| gstMove(ents, kid(v, 'VOUCHERTYPENAME')) ||", "gstDr(ents) && !gstMove(ents, vt)", "(gstMove(E, vt) || E.every(", "if (gstMove(v.ents, v.type)) return; const m =", "if (k === 'duty' && !mv &&", "V.forEach(v => { if (gstMove(v.ents, v.type)) return;"].forEach(x => assert.ok(HTML.includes(x), x));
});

test('a GST closing entry whose small balance went to a party is still a closing entry; bills by Journal, RCM and reversals are not', () => {
  const G = { 'CGST @ 9%': 'Duties & Taxes', 'SGST @ 9%': 'Duties & Taxes', 'IGST 18%': 'Duties & Taxes', 'CGST RCM': 'Duties & Taxes', 'Sample Stores': 'Sundry Creditors', 'Asha Example': 'Unsecured Loans', Rent: 'Indirect Expenses', Machine: 'Fixed Assets' };
  const mv = new Function('G', `const odFix = n => n, rcmLed = n => /rcm/i.test(n), tdUnder = (n, re) => re.test((G[n] || '').toLowerCase()), gstHead = n => /duties/i.test(G[n] || '') && /[ics]gst/i.test(n) && !/rcm/i.test(n) ? 'c' : '';${HTML.match(/\nconst gstPure = [^\n]*/)[0]}\n${cut('const GST_MOVE_VCH', '// Tally keeps orders, memorandum')}\nreturn gstMove;`)(G);
  const E = o => Object.entries(o).map(([n, a]) => ({ n, a })), J = o => mv(E(o), 'Journal');
  for (const p of ['Sample Stores', 'Asha Example']) assert.ok(J({ 'CGST @ 9%': -500, 'SGST @ 9%': -500, 'IGST 18%': 990, [p]: 10 }), p);
  assert.ok(!J({ Rent: -1000, 'CGST @ 9%': -90, 'SGST @ 9%': -90, 'Sample Stores': 1180 }), 'an expense bill'); assert.ok(!J({ Machine: -1000, 'IGST 18%': -180, 'Sample Stores': 1180 }), 'an asset bill'); assert.ok(!J({ 'IGST 18%': -700, 'Sample Stores': 700 }), 'a tax-only bill');
  assert.ok(!J({ Rent: -60, 'IGST 18%': 60 }), 'credit reversed'); assert.ok(!J({ 'CGST @ 9%': -90, 'CGST RCM': 80, 'Sample Stores': 10 }), 'RCM'); assert.ok(!J({ 'CGST @ 9%': -100, 'IGST 18%': 40, 'Sample Stores': 60 }), 'the party holds more than the GST moved'); assert.ok(!mv(E({ 'CGST @ 9%': -500, 'IGST 18%': 490, 'Sample Stores': 10 }), 'Purchase'), 'a purchase voucher');
  assert.ok(/ADD COLUMN o INT; \$\{DBL_CLOSE\} UPDATE x SET o=/.test(HTML), 'the double check knows them too');
});

test('credit given up to an expense ledger is a reversal, whatever the ledger is called; GST ledgers kept under expenses are still set-off', () => {
  const G = { 'CGST @ 9%': 'Duties & Taxes', 'SGST @ 9%': 'Duties & Taxes', 'IGST 18%': 'Indirect Expenses', 'ITC Reversed': 'Indirect Expenses', 'Input Tax Lost': 'Direct Expenses', 'GST Paid': 'Indirect Expenses', 'GST Payable': 'Indirect Expenses', 'Electronic Credit Ledger': 'Indirect Expenses', 'ITC Suspended': 'Current Assets', 'GST A/c': 'Indirect Expenses', 'GST Control Account': 'Indirect Expenses', 'Input GST': 'Indirect Expenses', 'Ineligible ITC': 'Indirect Expenses' };
  const [mv, cost, trim] = new Function('G', `const odFix = n => n, rcmLed = n => /rcm/i.test(n), tdUnder = (n, re) => re.test((G[n] || '').toLowerCase()), gstHead = n => /duties/i.test(G[n] || '') && /[ics]gst/i.test(n) ? 'c' : '';${HTML.match(/\nconst gstPure = [^\n]*/)[0]}\n${cut('const GST_MOVE_VCH', '// Tally keeps orders, memorandum')}\nreturn [gstMove, gstCost, gstTrim];`)(G);
  const J = o => mv(Object.entries(o).map(([n, a]) => ({ n, a })), 'Journal');
  assert.ok(!J({ 'ITC Reversed': -90, 'CGST @ 9%': 45, 'SGST @ 9%': 45 })); assert.ok(!J({ 'Input Tax Lost': -90, 'CGST @ 9%': 90 }));
  assert.ok(J({ 'CGST @ 9%': -90, 'IGST 18%': 60, 'GST Payable': 30 })); assert.ok(J({ 'GST Paid': 50, 'Electronic Credit Ledger': 40, 'CGST @ 9%': -90 })); assert.ok(J({ 'ITC Suspended': -90, 'CGST @ 9%': 90 }));
  for (const n of ['GST A/c', 'GST Control Account', 'Input GST']) assert.ok(J({ 'CGST @ 9%': -90, 'IGST 18%': 60, [n]: 30 }), n); assert.ok(cost('Ineligible ITC'));
  { const H = { 'Output CGST': 'Duties & Taxes', 'Output SGST': 'Duties & Taxes', 'Input CGST': 'Duties & Taxes', 'Input SGST': 'Duties & Taxes' }; Object.assign(G, H); const E = Object.entries({ 'Output CGST': -5000, 'Input CGST': 9500, 'ITC Reversed': -4500 }).map(([n, a]) => ({ n, a })); E.push({ n: 'GST Payable', a: -100 }, { n: 'GST Paid', a: 100 }); trim(E, 'Journal'); assert.deepEqual(E.map(e => [e.n, e.a]), [['ITC Reversed', -4500], ['Input CGST', 4500]], 'closing and reversal in one journal');
    const B = [{ n: 'Rent', a: -100 }, { n: 'Input CGST', a: -9 }, { n: 'Input SGST', a: -9 }, { n: 'Sample Stores', a: 118 }], c = JSON.stringify(B); trim(B, 'Journal'); assert.equal(JSON.stringify(B), c, 'a bill is not touched'); }
  assert.ok(cost('ITC Reversed') && !cost('GST Paid') && !cost('IGST 18%') && !cost('ITC Suspended'));
  assert.equal(HTML.split("NOT LIKE '%income%' OR COALESCE(c.pu,0)").length, 3, 'the double check follows the same line in both places');
});

test('duplicates: only the same number ticks a repeat, and a whole group is never deleted', async () => {
  assert.match(HTML, /g\.sameRef && g\.sure \? 'checked' : ''/);
  const v = (vno, rid) => ({ vno, rid, type: 'Payment', date: '2026-05-01', party: 'Sample Stores', ents: [] }), A = v('1', 'a'), B = v('2', 'b'), C = v('3', 'c'), said = [], sent = [];
  const run = sel => new Function('cpAnalyse', 'document', 'toast', 'escXml', 'downloadXML', 'tdD', cut('async function cpDupDelete(push)', '// =====================================================================\n// THE YEAR IN THE HEADER') + '\nreturn cpDupDelete(false);')({ dups: [[A, B], [C, A]] }, { querySelectorAll: () => sel.map(([g, k]) => ({ dataset: { g, k } })) }, m => said.push(m), x => x, (n, x) => sent.push(x), d => d);
  await run([[0, 1], [1, 1]]); assert.equal(sent.length, 0); assert.match(said.pop(), /Leave one unticked/); // 2 and 1: nothing left of the first pair
  await run([[0, 1]]); assert.equal(sent.length, 1); assert.ok(sent[0].includes('REMOTEID="b"') && !sent[0].includes('REMOTEID="a"'));
});

test('small faults found while the handbook was written stay fixed', () => {
  assert.match(HTML, /receipt\|payment\|adjustment\)\$\/i\.test/); assert.match(HTML, /if \(!document\.getElementById\('tab-' \+ id\)\) return; const crumb/);
  assert.match(HTML, /const msKey = \(\) => 'td_msme_vendors' \+ \(state\.company \?/); assert.ok(!/TD-ARC-\$\{stamp\}/.test(HTML)); assert.ok(!/\|\| 'B2C Sales'/.test(HTML)); assert.ok(!/old \.xls: open it in Excel/.test(HTML)); assert.ok(!/Undo is under 2B corrections/.test(HTML));
});

test('Bulk sales reads a sales or UPI report by its headings, and only when every column is certain', () => {
  const f = new Function('tdIsoDate', cut('const BU_RATES', 'function buildBulkVouchers()') + '\nreturn buReport;')(new Function(HTML.slice(HTML.indexOf('function tdIsoDate(v) {'), HTML.indexOf('\n}\n', HTML.indexOf('function tdIsoDate(v) {')) + 3) + 'return tdIsoDate;')());
  const R = [['Sr', 'Settlement Date', 'Transaction Date', 'Payer Name', 'Fee', 'Amount (incl. GST)', 'Status', 'GST_Rate']], row = (n, st, rt, d = '01/11/2026 10:35') => [n, '03/11/2026', d, 'Asha', '2', '1,180.00', st, rt];
  let o = f([['Example Stores, Report Date, Total Amount'], ...R, row(1, 'Success', '5'), row(2, 'Failed', '5'), row(3, 'Unpaid', '5'), row(4, 'Txn broken', '5'), row(5, 'Paid', '18', '46327'), ['', '', 'Total', '', '', '2360']]);
  assert.deepEqual([...o], ['01-11-2026\tAsha\t1180\t5', '01-11-2026\tAsha\t1180\t18']); assert.match(o.note, /3 failed, pending or refunded/);
  o = f([['Date', 'Amount', 'GST %'], ['Nov 1, 2026', '100', '0.05'], ['1 Nov 2026', '200', '0.18']]); assert.deepEqual(o.map(x => x.split('\t')[3]), ['5', '18']);
  o = f([['Date', 'Item', 'Rate', 'Qty', 'Total'], ['01-11-2026', 'Soap', '5', '2', '10']]); assert.equal(o[0].split('\t')[3], ''); assert.match(o.note, /No GST rate in the file/);
  o = f([['Value Date', 'Date', 'Type', 'Amount'], ['02-11-2026', '01-11-2026', 'Credit', '50'], ['02-11-2026', '01-11-2026', 'Debit', '70']]); assert.equal(o.length, 1); assert.match(o.note, /1 debit, refund or return row/);
  assert.throws(() => f([['Date', 'Amount', 'Status'], ['01-11-2026', '50', 'Hmm']]), /not known as paid or failed/); assert.throws(() => f([['Date', 'Amount', 'Gross Amount', 'Paid Amount'].filter(x => x !== 'Amount'), ['01-11-2026', '50', '45']]), /more than one amount/);
  assert.throws(() => f([['Date', 'Amount', 'Tax Rate'], ['01-11-2026', '50', '17']]), /not GST rates/); assert.throws(() => f([['Date', 'Amount'], ['01-11-2026', '50'], ['32-11-2026', '50']]), /date/); assert.throws(() => f([['Date', 'Amount'], ['01-11-2026', '-50']]), /amount/);
  o = f([['Date', 'Party', 'Amount', 'CGST', 'SGST', 'Total'], ['01-11-2026', 'Asha', '1000', '90', '90', '1180'], ['01-11-2026', 'Day Total', '1000', '90', '90', '1180']]); assert.equal(o.length, 1); assert.equal(o[0].split('\t')[2], '1180');
  assert.throws(() => f([['Date', 'Party', 'Amount', 'CGST', 'SGST'], ['01-11-2026', 'Asha', '1000', '90', '90']]), /no total with the tax/); assert.throws(() => f([['When', 'Customer', 'Order No', 'GST Rate', 'Amount'], ['01-11-2026', 'Asha', '100234', '18', '590']]), /headings are not understood/);
  o = f([['Date', 'Amount', 'Order Status', 'Payment Status'], ['01-11-2026', '50', 'Completed', 'Failed'], ['01-11-2026', '60', 'Completed', 'Paid']]); assert.equal(o.length, 1); assert.throws(() => f([['Date', 'Type', 'Amount'], ['01-11-2026', 'Mystery', '50']]), /not known as a sale or a return/);
  o = f([['Date', 'Type', 'Amount', 'Refund Amount'], ['01-11-2026', 'Chargeback', '50', ''], ['01-11-2026', 'UPI', '50', '50'], ['01-11-2026', 'UPI', '70', '0']]); assert.equal(o.length, 1);
  assert.equal(f([['01-11-2026', 'Asha', '1180', '18'], ['01-11-2026', 'Ravi', '590', '5']]), null, 'no headings: the four columns as before');
});
