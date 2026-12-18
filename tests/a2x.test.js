// GSTR-2A one line per invoice: reading the portal CSV, the invoices, the right-file checks, the workbook
const test = require('node:test'), assert = require('node:assert'), fs = require('fs'), path = require('path'), vm = require('vm');
const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
const a = html.indexOf("if (typeof TAB_META !== 'undefined') TAB_META.a2x"), b = html.indexOf('const A2X2gst = ');
const code = html.slice(a, html.indexOf('\n', b)).replace(/^const /gm, 'var ');
const sb = { localStorage: { getItem: () => null, setItem() {} }, console }; vm.createContext(sb); vm.runInContext(code, sb);
const CSV = ['Goods and Services Tax - GSTR-2A', 'Taxable inward supplies received from registered persons',
  'GSTIN of supplier,Invoice number,Invoice type,Invoice Date,Invoice Value (₹),Place of supply,Supply Attract Reverse Charge,Rate (%),Taxable Value,Integrated Tax,Central Tax,State/UT tax,Cess,GSTR-1/IFF/GSTR-1A/GSTR-5 Filing Status,GSTR-3B Filing Status,Amendment made if any,Tax Period in which Amended,Effective date of cancellation,Source,IRN,IRN Date',
  '"29ADLFS9324F1ZM","AG2111","R"," 05-11-2026","78030","Karnataka","N","0","64480","0","0","0","0","Y","N","-","-","-","-","-"," -"',
  '"29ADLFS9324F1ZM","AG2111","R"," 05-11-2026","78030","Karnataka","N","5","12904.72","0","322.62","322.62","0","Y","N","-","-","-","-","-"," -"',
  '"29ADLFS9324F1ZM","AG2111","R"," 05-11-2026","78030","Karnataka","N",""-,"77384.72","0","322.62","322.62","0","Y","N","-","-","-","-","-"," -",', '',
  '"29BMQPA1013E1ZI","2088","R"," 12-11-2026","1780","Karnataka","N","5","1695.24","0","42.38","42.38","0","N","Y","-","-","-","-","-"," -"',
  '"29BMQPA1013E1ZI","2088","R"," 12-11-2026","1780","Karnataka","N",""-,"1695.24","0","42.38","42.38","0","N","Y","-","-","-","-","-"," -",', ''].join('\r\n');
test('2A CSV: the ""- subtotal line is read as "-", one invoice per GSTIN + no., subtotal never added', () => {
  const S = sb.a2xFromCsv(CSV, 'x.csv'); assert.ok(!S.err, S.err); const { I } = sb.a2xInvoices(S);
  assert.strictEqual(I.length, 2); const g = I[0]; assert.strictEqual(g.no, 'AG2111'); assert.strictEqual(g.d, '2026-11-05');
  assert.strictEqual(+g.rates[0].toFixed(2), 64480); assert.strictEqual(+g.rates[5].toFixed(2), 12904.72); assert.strictEqual(+g.tx.toFixed(2), 77384.72); assert.strictEqual(g.chk, 0);
  assert.strictEqual(I[1].no, '2088'); assert.strictEqual(I[1].g1, 'N'); });
test('2A: the right month only, wrong kind of file refused', () => {
  const S = sb.a2xFromCsv(CSV, 'x.csv'), { I } = sb.a2xInvoices(S), J = (per, o) => sb.a2xJudge(S, I, Object.assign({ per, known: new Set() }, o)).blocks.length;
  assert.strictEqual(J('2026-11'), 0); assert.ok(J('2026-10') > 0); assert.ok(J('2026-12') > 0);
  const three = { I: [...I, { g: '29CCCCC1111C1Z5', no: 'X1', d: '2026-11-03', rates: {}, tx: 0 }] }; const known = new Set(['29AAAAA0000A1Z5', '29BBBBB0000B1Z5', '29CCCCC0000C1Z5', '29DDDDD0000D1Z5', '29EEEEE0000E1Z5']);
  assert.ok(sb.a2xJudge(S, three.I, { per: '2026-11', known }).blocks.some(x => /another client/.test(x)), 'suppliers of another client');
  assert.match(sb.a2xFromJson({ data: { docdata: {} } }).err, /2B/); assert.match(sb.a2xFromCsv('a,b\n1,2').err, /not the GSTR-2A/);
  const J2 = sb.a2xFromJson({ gstin: '29AJXPB0161H1Z4', fp: '112026', b2b: [] }); assert.ok(sb.a2xJudge(J2, [], { per: '2026-11', cg: '29AEUPN0036R1ZN' }).blocks.some(x => /not of this client/.test(x))); });
test('2A workbook: invoice no. as text, formulas carry their results, rounding per rate', () => {
  const S = sb.a2xFromCsv(CSV, 'x.csv'), { I } = sb.a2xInvoices(S), W = sb.a2xWorkbook({ S, I, names: {}, per: '2026-11', round: 'TRUNC' });
  assert.deepStrictEqual([...W.rates], [0, 5]); assert.strictEqual(W.ok, true);
  const sum = W.sheets[0], row = sum.rows[12]; assert.strictEqual(row[3].v, '2088'); assert.ok(!row[3].f);
  const parts = sb.a2xBookParts(W.sheets, W.names), s1 = parts.find(p => p[0] === 'xl/worksheets/sheet1.xml')[1];
  assert.match(s1, /<c r="D13" s="1" t="inlineStr"><is><t xml:space="preserve">2088</);
  assert.match(s1, /SUMIFS\(A2_Taxable,A2_Key,\$B12&amp;&quot;\|&quot;&amp;\$D12,A2_Rate,F\$11\)<\/f><v>64480<\/v>/);
  assert.strictEqual(sb.a2xRound(584.76, 'TRUNC'), 584); assert.strictEqual(sb.a2xRound(584.76, 'ROUND'), 585); assert.strictEqual(sb.a2xRound(2209.5, 'ROUNDUP'), 2210); assert.strictEqual(sb.a2xRound(-584.76, 'TRUNC'), -584); });
