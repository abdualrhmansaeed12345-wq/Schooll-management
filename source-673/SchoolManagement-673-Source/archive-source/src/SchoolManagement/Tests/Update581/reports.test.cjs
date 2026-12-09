'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {host}=require('../ReportPermissions497/harness.cjs');
const {parseHTML}=require('linkedom');

test('report departments restrict the selector and clear the previous report when switching',()=>{
 const h=host({role:'accountant'});
 const field=key=>parseHTML(h.content.innerHTML).document.querySelector('[data-r292-field="'+key+'"]');
 h.center.show();
 assert.ok(field('category'));
 assert.ok(field('selectedReportId').hasAttribute('disabled'));
 h.center.openCategory('المالية');
 const reports=Array.from(field('selectedReportId').querySelectorAll('option[value]'),opt=>opt.value).filter(Boolean);
 assert.deepEqual(reports,Array.from(h.center.visibleReports()).filter(r=>r.category==='المالية').map(r=>r.id));
 h.center.open('invoicesAll');
 h.center.openCategory('الطلاب');
 assert.equal(h.center.centerState.selectedReportId,'');
 assert.ok(!field('selectedReportId').querySelector('option[value="invoicesAll"]'));
 assert.ok(field('selectedReportId').querySelector('option[value="studentsAll"]'));
 h.permissions({finance:{view:false}});
 h.center.openCategory('المالية');
 assert.ok(!field('category').querySelector('option[value="المالية"]'));
 assert.ok(!field('selectedReportId').querySelector('option[value="cashbox"]'));
});
