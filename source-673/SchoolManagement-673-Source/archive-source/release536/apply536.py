"""Apply release536 as small additive changes to the verified 535 source."""
from pathlib import Path
import hashlib, json, sys
root=Path(sys.argv[1]).resolve()
def replace(path,old,new):
    file=root/path
    source=file.read_text(encoding="utf-8")
    if source.count(old)!=1: raise RuntimeError("Unsafe source anchor: "+path)
    file.write_text(source.replace(old,new,1),encoding="utf-8")
replace("Resources/Raw/workspace.js",
 "const cards=users.map(u=>{const role=C.role(u)",
 "const cards=users.map(u=>{const connectionCode=w.SchoolConnection.forAccount(u);const role=C.role(u)")
replace("Resources/Raw/workspace.js",
 "return{schoolName:cfg.schoolName||D().v12?.schoolProfile?.name||'المدرسة',schoolCode,role:labels[role]||role",
 "return{schoolName:cfg.schoolName||D().v12?.schoolProfile?.name||'المدرسة',schoolCode,connectionCode,role:labels[role]||role")
replace("Resources/Raw/school-connection.js",
 "'\\nرمز المدرسة: '+school+'\\nكلمة المرور المؤقتة: '+password",
 "'\\nرمز المدرسة المختصر: '+school+'\\nرمز الربط الكامل لأول مرة: '+forAccount(account)+'\\nكلمة المرور المؤقتة: '+password")
replace("Resources/Raw/credential-print465.js",
 "+line('رمز المدرسة',card.schoolCode)+line('اسم المستخدم',card.username)",
 "+line('رمز المدرسة المختصر',card.schoolCode)+(card.connectionCode?'<div class=\"uc-long-code\">'+line('رمز ربط المدرسة لأول مرة (SCH1)',card.connectionCode)+'</div>':'')+line('اسم المستخدم',card.username)")
replace("Resources/Raw/credential-print465.js",
 ".uc-line b{font-size:9pt;overflow-wrap:anywhere;unicode-bidi:plaintext}",
 ".uc-line b{font-size:9pt;overflow-wrap:anywhere;unicode-bidi:plaintext}.uc-long-code .uc-line b{font-size:6pt;direction:ltr;line-height:1.25;word-break:break-all;overflow-wrap:anywhere}.uc-long-code .uc-line{border:1px solid #d3dee5;padding:1mm}")
replace("Resources/Raw/portal.js",
 "function avatar(s){const girl=",
 "function avatar(s){const photo=String(s?.photo||s?.photoData||'');if(/^data:image\\/(?:png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(photo)&&photo.length<2000000)return '<img class=\"sp-avatar\" src=\"'+esc(photo)+'\" alt=\"صورة الطالب\" style=\"object-fit:cover;border-radius:50%\">';const girl=")
replace("Resources/Raw/index.html",
 "<button class=\"sv6-btn outline small\" onclick=\"schoolV6OpenStaffForm('${schoolV6Escape(row.id)}')\">تعديل</button>",
 "<button class=\"sv6-btn outline small\" onclick=\"schoolV6OpenStaffForm('${schoolV6Escape(row.id)}')\">تعديل</button><button class=\"sv6-btn outline small\" onclick=\"schoolV6PrintStaffCard536('${schoolV6Escape(row.id)}')\">طباعة بطاقة</button>")
index=root/"Resources/Raw/index.html"
src=index.read_text(encoding="utf-8")
anchor="</body>"
if not src.endswith("</html>\n") or src.count(anchor)<1 or src.rfind(anchor)<src.find(anchor):raise RuntimeError("Invalid index anchor")
src=src[:src.rfind(anchor)]+'<script src="staff-card536.js"></script>\n'+src[src.rfind(anchor):]
index.write_text(src,encoding="utf-8")
card=Path(__file__).with_name("staff-card536.js").read_bytes()
(root/"Resources/Raw/staff-card536.js").write_bytes(card)
changed=["Resources/Raw/"+name for name in ["workspace.js","school-connection.js","credential-print465.js","portal.js","index.html","staff-card536.js"]]
print(json.dumps({"ok":True,"modified":{n:hashlib.sha256((root/n).read_bytes()).hexdigest() for n in changed}},ensure_ascii=False))
