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
  assert.match(HTML, /const tx = v\.ents\.filter\(e => cpCat\(e\.l\) === 'sales'\)/, 'sales are credits, and Tally sends credits as plus');
  assert.ok(!/const tx = -v\.ents\.filter\(e => cpCat\(e\.l\) === 'sales'\)/.test(HTML));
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
