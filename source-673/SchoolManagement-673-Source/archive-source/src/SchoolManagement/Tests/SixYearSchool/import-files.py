"""Build annual import files from the generator's original source rows."""
import argparse
import csv
import io
import json
from pathlib import Path
from zipfile import ZipFile, ZIP_DEFLATED

def encode(rows):
    output=io.StringIO(newline='')
    csv.writer(output).writerows(rows)
    return output.getvalue().encode('utf-8-sig')

def main():
    parser=argparse.ArgumentParser()
    parser.add_argument('school',type=Path)
    parser.add_argument('media',type=Path)
    parser.add_argument('output',type=Path)
    args=parser.parse_args()
    grade_names=['الأول الأساسي','الثاني الأساسي','الثالث الأساسي','الرابع الأساسي','الخامس الأساسي','السادس الأساسي','السابع الأساسي','الثامن الأساسي','التاسع الأساسي','الأول الثانوي','الثاني الثانوي','الثالث الثانوي']
    students=['رقم الطالب','اسم الطالب','الجنس','الصف','الشعبة','اسم ولي الأمر','هاتف ولي الأمر','رقم شهادة الميلاد','الدولة','المحافظة','المديرية']
    grades=['رقم الطالب','اسم الطالب','المادة','ترتيب الصف','الفصل الدراسي','نوع التقييم','ترتيب الشهر']
    inventory={}
    with ZipFile(args.output,'w',ZIP_DEFLATED,compresslevel=4) as archive:
        for year in range(1,7):
            period=f'{2022+year}-{2023+year}'
            annual=json.loads((args.school/f'intake-{year}.json').read_text())
            for sex in ['male','female']:
                rows=[students]
                for s in annual:
                    if s['gender']==sex:
                        rows.append([s['studentNo'],s['name'],'ذكر' if sex=='male' else 'أنثى',grade_names[int(s['classOrder'])-1],'أ',s['guardianName'],s['guardianPhone'],s['birthCertificateNo'],s['country'],s['governorate'],s['directorate']])
                name=f'{period}/students-{sex}.csv'
                archive.writestr(name,encode(rows));inventory[name]=len(rows)-1
            groups={}
            for line in (args.school/f'grades-{year}.jsonl').open():
                r=json.loads(line); group=(r['term'],r['mode'],r['monthNumber'])
                labels=list(r['values'])
                rows=groups.setdefault(group,[grades+labels])
                assert rows[0]==grades+labels
                rows.append([r['studentNo'],r['name'],r['subject'],r['gradeOrder'],r['term'],r['mode'],r['monthNumber'],*[r['values'][v] for v in labels]])
            for (term,mode,month),rows in groups.items():
                assert 0<len(rows)-1<=10000
                name=f'{period}/grades-term{term}-{mode}-{month or "final"}.csv'
                archive.writestr(name,encode(rows));inventory[name]=len(rows)-1
        used=set()
        for i in range(1,1301):
            code=f'QA{i:05d}'
            types=['studentPhoto','birthCertificate','guardianId']
            if i in {45,545}:types+=['external2','external3','return']
            for kind in types:
                f=args.media/f'{code}-{kind}.png'
                archive.write(f,f'attachments/{code}/{f.name}')
                used.add(f.name)
        assert len(used)==3906
        archive.writestr('counts.json',json.dumps(inventory,indent=2))
        archive.writestr('README-AR.txt',('الملفات بيانات تدريب اصطناعية لمدرسة الآفاق.\nتتضمن النسخة الاحتياطية جميع السجلات والمرفقات. استخدم هذه الحزمة لإعادة الاختبار في مدرسة تدريب مستقلة.\nافتح سنة الدراسة المقصودة واختر الفرع المناسب ثم استيراد الطلاب، واعرض المطابقة بالصف والشعبة قبل الاعتماد. كشوف الطلاب تسجل المقيدين في تلك السنة، وقد يظهر الطالب في سنوات متعددة بنفس الرقم.\nملفات الدرجات مرتبة بحسب السنة والفصل ونوع التقييم وترتيب الشهر، وبكل دفعة أقل من 10000 سطر، وتحتاج تعريف الصفوف والمادتين وسياسة الدرجات أولًا. حافظ على الأصفار في أرقام الهواتف عند فتح CSV في Excel.\nأسماء ملفات الصور تحمل أرقام الطلاب. وثائق العائدين الإضافية للطالبين QA00045 وQA00545.\n').encode('utf-8-sig'))
    with ZipFile(args.output) as archive:assert archive.testzip() is None
    print(len(inventory),'import files;',sum(v for k,v in inventory.items() if 'grades' in k),'assessment source rows;',len(used),'images')
if __name__=='__main__':main()
