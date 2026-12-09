'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const H=require('../Inventory495/harness.cjs'),L=require('../../Resources/Raw/ledger250-core.js');
test('gift-only schools reconcile issue and return with their own inventory cost journals',()=>{
 const f=H.fixture({gift:true}),item=f.I.deliverStudentItem(f.db,f.actor,f.delivery);
 const issues=()=>L.book(f.db).diagnostics.filter(text=>text.includes('تكلفة'));
 assert.deepEqual(issues(),[]);
 f.I.returnStudentItem(f.db,f.actor,item.id,{reason:'إرجاع الكتاب للمخزن'});
 assert.deepEqual(issues(),[]);
 const gift=f.db.bookDistributions[0],original=gift.giftReturnJournalId392;
 gift.giftReturnJournalId392=gift.giftJournalId392;
 assert.equal(issues().length,1);
 gift.giftReturnJournalId392=original;
 f.db.v12.journalLines.find(line=>line.accountId==='1104-BOOKS'&&line.journalId===gift.giftJournalId392).credit=1;
 assert.equal(issues().length,1);
});
