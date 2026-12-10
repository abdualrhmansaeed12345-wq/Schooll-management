'use strict';
const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const UI = fs.readFileSync(path.resolve(__dirname,'../../Resources/Raw/inventory-management292.js'),'utf8');

test('grade uniform policies are edited in uniform management with a link from both catalog views',()=>{
  assert.match(UI,/function uniformOverview561\(\)/);
assert.doesNotMatch(UI,/catalogShell326\(\)\+uniformOverview561\(\)/);
  assert.match(UI,/policyOverview:uniformOverview561/);
  assert.match(UI,/modal\('سياسة الزي المدرسي لكل صف',uniformOverview561\(\)\+/);
  assert.match(UI,/data-uniform-overview561/);
  assert.match(UI,/سياسات الزي المدرسي المحفوظة حسب الصف/);
});
test('policy summary reads the persisted grade definitions and respects existing inventory view permission',()=>{
  const start=UI.indexOf('function uniformOverview561(){');
  const end=UI.indexOf('function items(){',start);
  assert(start>=0&&end>start);
  const summary=UI.slice(start,end);
  assert(summary.includes("if(!api||!can('view'))return ''"));
  assert(summary.includes('api.details(D(),grade.id)'));
  assert(summary.includes("filter(x=>!!x.parent)"));
  assert(summary.includes('x.parent.salePrice'));
  assert(summary.includes('x.components.map(c=>c.name)'));
  assert(summary.includes('x.parent.tailorSupplierId'));
  assert(!/rows\('students'\)|rows\('guardians'\)|rows\('invoices'\)/.test(summary));
});
test('success is reported only after local persistence, preserving uncertain-save treatment',()=>{
  const pos=UI.indexOf('await w.SchoolOfflineData.committed()');
  const success=UI.indexOf('notify(message+');
  assert(pos>=0&&success>pos);
  assert(UI.includes("persistDefinition567(f,'اعتماد سياسة زي الصف'"));
  assert(UI.includes('uncertain=attempted&&!confirmed'));
  assert(UI.includes('حفظ التعريف غير مؤكد'));
});
