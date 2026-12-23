// GSTR-2A portal JSON: its own field names (idt, val, cdn / nt_num / nt_dt); and the bridge that serves the page
const test = require('node:test'), assert = require('node:assert'), fs = require('fs'), path = require('path'), vm = require('vm');
const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8'), bat = fs.readFileSync(path.join(__dirname, '..', 'Office Desk Auto.bat'), 'utf8');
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
