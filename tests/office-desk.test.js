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
  const ctx = vm.createContext({ console, Date, Math, JSON, RegExp, String, Number, Array, Object, Set, Map, Symbol, isNaN, parseFloat, parseInt, TD_WINK: null, ...extra });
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
  const { grCore } = sandbox(['grCore']);
  assert.equal(grCore('99/26-27'), '99');
  assert.equal(grCore('SVT-545/26-27'), '545');
  assert.equal(grCore('2026-27/45'), '45');
  assert.equal(grCore('1340/2025-26'), '1340');
  assert.equal(grCore('A/24-25/0012'), '12');
  assert.equal(grCore('12-34'), '34', '12-34 is not a financial year, so it is not removed');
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
