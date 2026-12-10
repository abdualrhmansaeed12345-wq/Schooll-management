from pathlib import Path
import hashlib
p=Path('archive-source/src/SchoolManagement/Resources/Raw/index.html')
raw=p.read_bytes()
assert hashlib.sha256(raw).hexdigest()=='72f199111e745579859d38d50930cf473964f97f74dbd301558e75456a8eb277','Unexpected baseline; refuse blind modification'
s=raw.decode('utf-8')
def once(a,b):
 global s
 assert s.count(a)==1, a[:160]
 s=s.replace(a,b)
anchor='    API.updateHistoricalSheetSelection=function()'
helper="""    function historicalYearComparison566(chosen,root){
        if(!root||!chosen.length)return;
        const choice=byId('v1393tHistoricalYear')?.value;
        const selection={yearId:choice==='new'?null:choice,newYearLabel:choice==='new'?String(byId('v1393tHistoricalNewYear')?.value||'').trim():''};
        const comparison=window.SchoolHistoricalImport452Core?.compareYears566?.(D(),selection,chosen);
        if(!comparison)return;
        const labels={candidateNew:'جديد محتمل',promoted:'ترفيع مطابق',repeated:'إعادة صف مطابقة',mismatch:'اختلاف الصف',review:'للمراجعة'};
        if(!comparison.ready){root.insertAdjacentHTML('beforeend','<p class="alert">'+esc(comparison.reason)+'</p>');return;}
        const counts=Object.fromEntries(Object.keys(labels).map(k=>[k,comparison.rows.filter(row=>row.status===k).length]));
        const summary=Object.keys(labels).map(k=>esc(labels[k])+': '+counts[k]).join(' • ');
        const records=comparison.rows.map(row=>[esc(row.sheet),esc(row.row),esc(row.name),esc(row.number),esc(row.previousClass),esc(labels[row.status]||row.status),esc(row.reason)]);
        const absent=comparison.missing.map(row=>[esc(row.name),esc(row.number),esc(row.previousClass),esc(row.result),esc(row.reason)]);
        root.insertAdjacentHTML('beforeend','<section class="v1393t-card section"><h3>مقارنة أكاديمية قبل الحفظ — دون رسوم</h3><p>'+esc(comparison.previousYear?'السنة السابقة: '+comparison.previousYear:'لا توجد سنة سابقة مطابقة؛ تحقق من هويات الطلاب')+'</p><p>'+summary+'</p><details><summary>تفاصيل الطلاب ('+records.length+')</summary><div style="overflow-x:auto">'+reportTableHtml(['الكشف','ترتيب الطالب في الكشف','اسم الطالب','الرقم الأكاديمي','الصف السابق','المقارنة','سبب المراجعة'],records)+'</div></details><details><summary>غير موجودين في الكشوف المختارة ('+absent.length+')</summary><p>هذه القائمة لا تعني أن الطالب منقول أو متخرج أو متسرب، ولا تعدل حالة أي طالب.</p><div style="overflow-x:auto">'+reportTableHtml(['اسم الطالب','الرقم الأكاديمي','الصف السابق','النتيجة السابقة','المراجعة'],absent)+'</div></details><p>المعاينة للمراجعة فقط. لا تعتمد نقلًا أو تخرجًا أو دمج هوية، ولا تنشئ رسومًا. الحفظ المحلي ليس اعتماد الخادم.</p></section>');
    }
"""
once(anchor,helper+anchor)
once("const save=byId('v1393tHistoricalCommit');if(save)save.disabled=!chosen.length;};","historicalYearComparison566(chosen,root);const save=byId('v1393tHistoricalCommit');if(save)save.disabled=!chosen.length;};")
once("onchange=\"document.getElementById('v1393tHistoricalNewYear').hidden=this.value!=='new'\"","onchange=\"document.getElementById('v1393tHistoricalNewYear').hidden=this.value!=='new';SchoolV1393Targeted.updateHistoricalSheetSelection()\"")
once('id="v1393tHistoricalNewYear" class="input" placeholder="مثال: 2024 / 2025" hidden','id="v1393tHistoricalNewYear" class="input" placeholder="مثال: 2024 / 2025" onchange="SchoolV1393Targeted.updateHistoricalSheetSelection()" hidden')
once("newYear.hidden=year.value!=='new';} }","newYear.hidden=year.value!=='new';API.updateHistoricalSheetSelection();} }")
p.write_bytes(s.encode('utf-8'))
print('Historical comparison preview patched',hashlib.sha256(p.read_bytes()).hexdigest())
