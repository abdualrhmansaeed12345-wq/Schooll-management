from pathlib import Path
import hashlib
p=Path('archive-source/src/SchoolManagement/Resources/Raw/index.html')
s=p.read_bytes()
def sha(data): return hashlib.sha256(data).hexdigest()
assert sha(s)=='2f7e48f8174c8b66e705be98f394398721d4d7cf685dfaa2c69583e4428d515f', 'Unexpected source baseline; refusing blind edit'
start=s.index(b'function schoolV8OpenAccountForm(')
end=s.index(b'function schoolV8PartyOptions(',start)
seg=s[start:end].decode('utf-8')
def change(old,new):
    global seg
    assert seg.count(old)==1, 'Source anchor mismatch'
    seg=seg.replace(old,new)
change('<label>الرصيد الافتتاحي</label><input id="sv8OpeningBalance" type="number" inputmode="decimal" step="any" class="sv8-input ltr" value="${schoolV8Num(a.openingBalance)}">','<label>الرصيد الافتتاحي (للعرض فقط)</label><input id="sv8OpeningBalance" type="number" inputmode="decimal" step="any" class="sv8-input ltr" readonly value="${schoolV8Num(a.openingBalance)}"><small>يُسجل الرصيد عبر إجراء الأرصدة الافتتاحية المعتمد، وليس تعديل تعريف الحساب.</small>')
old=" if(visible&&!bankNo)return schoolV8Toast('أدخل رقم الحساب البنكي قبل عرضه لولي الأمر.');"
change(old,old+"\n // Keep the opening balance under the existing financial operation guard.\n var openingField=document.getElementById('sv8OpeningBalance'),openingText=openingField?String(openingField.value??'').trim():'',openingBefore=Number(old?.openingBalance??0),openingInput=Number(openingText);\n if(!openingText||!Number.isFinite(openingInput)||!Number.isFinite(openingBefore)||Math.abs(openingBefore)>1e12||openingInput!==openingBefore)return schoolV8Toast('الرصيد الافتتاحي لا يُعدّل من تعريف الصندوق أو البنك؛ استخدم إجراء الأرصدة الافتتاحية المعتمد.');")
change("openingBalance:schoolV8Num((document.getElementById('sv8OpeningBalance')||{}).value)","openingBalance:old?.openingBalance??0")
out=s[:start]+seg.encode('utf-8')+s[end:]
assert sha(out)=='72f199111e745579859d38d50930cf473964f97f74dbd301558e75456a8eb277', 'Unexpected patched source'
p.write_bytes(out)
print('FUND_OPENING_BALANCE_PREFLIGHT_PATCH_VERIFIED',sha(out))
