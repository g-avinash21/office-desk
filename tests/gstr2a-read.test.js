// GSTR-2A portal JSON: its own field names (idt, val, cdn / nt_num / nt_dt); and the bridge that serves the page
const test = require('node:test'), assert = require('node:assert'), fs = require('fs'), path = require('path'), vm = require('vm');
const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8'), bat = fs.readFileSync(path.join(__dirname, '..', 'desk', 'testdata', 'old-launcher.txt'), 'utf8');
const fn = n => { const a = html.indexOf(`function ${n}(`), b = html.indexOf('\n}', a); assert.ok(a > 0, n); return html.slice(a, b + 2); };
const line = s => { const a = html.indexOf(s); assert.ok(a > 0, s); return html.slice(a, html.indexOf('\n', a)).replace(/^const /, 'var '); };
const sb = { console }; vm.createContext(sb); vm.runInContext([fn('grNormalizeDate'), line('const grItms = '), line('const p2IsRet = ').replace(', p2KindOk', '; var p2KindOk')].join('\n'), sb);
test('portal dates in every form the 2A and 2B use', () => {
  ['05-11-2026', '5/11/2026', '05.11.2026', '05-Nov-2026', '20261105', '2026-11-05'].forEach(d => assert.strictEqual(sb.grNormalizeDate(d), '2026-11-05', d)); });
test('2A lines are opened for invoices and for credit notes', () => {
  const o = sb.grItms({ b2b: [{ inv: [{ itms: [{ itm_det: { rt: 5 } }] }] }], cdn: [{ nt: [{ itms: [{ itm_det: { rt: 18 } }] }] }] });
  assert.strictEqual(o.b2b[0].inv[0].items[0].rt, 5); assert.strictEqual(o.cdn[0].nt[0].items[0].rt, 18); });
test('the reader takes the 2A names for date, value and credit notes', () => {
  const f = fn('flattenGstPortalPayload'); ['inv.idt', 'inv.val', 'docData.cdn ', 'nt.nt_num', 'nt.nt_dt'].forEach(k => assert.ok(f.includes(k), k)); });
test('an invoice is never matched with a purchase return', () => {
  assert.strictEqual(sb.p2KindOk({ vt: 'Debit Note' }, { kind: 'INV' }), false); assert.strictEqual(sb.p2KindOk({ vt: 'Purchase' }, { kind: 'INV' }), true);
  assert.strictEqual(sb.p2KindOk({ vt: 'Debit Note' }, { kind: 'CN' }), true); });
test('Office Desk Auto serves the page itself, on this computer only', () => {
  assert.ok(bat.includes('$listener.Prefixes.Add("http://127.0.0.1:$Port/")')); assert.ok(bat.includes('"page":true')); assert.ok(!/start "" "%%~?F"/.test(bat)); });
test('the 2B check asks Tally for its days only, leaves sales behind, and is proved by the purchase total', () => {
  const f = fn('p2ReadBooks'); assert.ok(f.includes('for (const more of [TDF_PUR')); assert.ok(f.includes('Purchase Accounts')); assert.ok(f.includes('P2.quickOff = co'));
  const s2 = { ...sb, odPerYmd: x => x, spIso: d => '2026-12-23', tdFyR: () => ({ s: '2026-04-01' }) }; vm.createContext(s2); vm.runInContext(fn('odTypedDates'), s2);
  const x = '<TALLYREQUEST>Export</TALLYREQUEST><TYPE>Collection</TYPE><STATICVARIABLES></STATICVARIABLES><TYPE>Voucher</TYPE><SYSTEM>$Date &gt;= $$Date:"1-Nov-2026" AND $Date &lt;= $$Date:"30-Nov-2026" AND NOT ($$IsSales:$VoucherTypeName)</SYSTEM>';
  assert.match(s2.odTypedDates(x), /<SVFROMDATE TYPE="Date">1-Nov-2026<\/SVFROMDATE><SVTODATE TYPE="Date">30-Nov-2026/); });
test('Office Desk Auto: permanent install, and only our own site may ask for a hand-over word', () => {
  assert.ok(bat.includes('###SETUP###')); assert.ok(bat.includes("$origin -eq 'https://g-avinash21.github.io') { $token")); assert.ok(/api\/quit[^\n]*if \(\$origin\) \{ \$code = 403/.test(bat)); });
test('bill numbers: only a real financial year is taken off, and another year is another bill', () => {
  const s3 = { ...sb }; vm.createContext(s3); const one = n => { const a = html.indexOf(`function ${n}(`), nl = html.indexOf('\n', a); return n === 'grFyOut' ? html.slice(a, nl) : fn(n); };
  const a = html.indexOf('function grFyFind('), z = html.indexOf('function grFyOut('); vm.runInContext([line('const p2Norm = '), line('const p2Loose = '), html.slice(a, z), one('grFyOut'), line('const r6FyOf = '), line('const p2Fy = '), line('const p2FyClash = '), line('const p2Same = ')].join('\n'), s3);
  const { p2Fy, p2Same } = s3, d = '2026-11-05';
  assert.notStrictEqual(p2Fy('SI-26/27-3275'), p2Fy('SI-26/27-4474')); assert.ok(!p2Same('SI-26/27-3275', d, 'SI-26/27-4474', d));
  assert.ok(p2Same('3623/2026-27', d, '3623', d)); assert.ok(p2Same('INV-152/2627', d, 'INV-152', d)); assert.ok(p2Same('INV/26-27/045', d, 'INV/045', d));
  assert.ok(!p2Same('SRM/25-26/304', '2025-09-30', 'SRM/26-27/304', '2026-04-08')); assert.ok(!p2Same('KR2526B2B2122', '2025-06-14', 'KR2526B2B2627', '2025-06-30')); assert.ok(!p2Same('A/12-3456', d, 'A/12-9999', d)); });
