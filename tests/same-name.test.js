'use strict';
// Two functions of the same name in one module: the later one silently replaces the earlier (24 Dec 2026, "why" in the bank screens).
const test = require('node:test'), assert = require('node:assert'), fs = require('fs'), path = require('path');
test('no module defines two functions of the same name', () => {
  const s = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8'), bad = [];
  for (const m of s.matchAll(/<script id="([^"]+)">([\s\S]*?)<\/script>/g)) { if (m[2].length > 400000) continue; const seen = new Set(); for (const f of m[2].matchAll(/^(?:async )?function (\w+)\(/gm)) { if (seen.has(f[1])) bad.push(`${m[1]}: ${f[1]}`); seen.add(f[1]); } }
  assert.deepStrictEqual(bad, []);
});
