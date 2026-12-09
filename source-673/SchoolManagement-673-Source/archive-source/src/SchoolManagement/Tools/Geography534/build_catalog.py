"""Build a deterministic name/parent catalog from retained primary source tables.

Input directory contains the HDX CSO workbook, hdx-metadata.json and the
Saudipedia table extracts in saudi/tables.json and saudi/centers.json.
Only names, their explicit administrative parents and provenance are shipped.
The catalog deliberately does not claim a complete village register.
"""
from pathlib import Path
import argparse, hashlib, json, re
import openpyxl
p=argparse.ArgumentParser();p.add_argument('--input',type=Path,required=True);p.add_argument('--output',type=Path,required=True);a=p.parse_args();base=a.input
source=base/'yem_admin_boundaries.xlsx'
assert hashlib.sha256(source.read_bytes()).hexdigest()=='85864561186541e44df7b55a4ef6725e4de40175881d5ce162eac8b9e9577135'
w=openpyxl.load_workbook(source,read_only=True,data_only=True)
catalog={'id':'YE-SA-534-20261121','completeVillageRegister':False,'countries':[{'key':'YE','name':'اليمن','code':'YE','dialCode':'967'},{'key':'SA','name':'السعودية','code':'SA','dialCode':'966'}],'governorates':[],'directorates':[],'uzlas':[],'localities534':[],'sources':[]}
for sheet,table,n in [('yem_admin1','governorates',1),('yem_admin2','directorates',2)]:
    values=list(w[sheet].values)
    for values_row in values[1:]:
        r=dict(zip(values[0],values_row));catalog[table].append({'key':r[f'adm{n}_pcode'],'parentKey':r[f'adm{n-1}_pcode'],'name':r[f'adm{n}_name1'].strip(),'kind':'governorate' if n==1 else 'district'})
assert len(catalog['governorates'])==22 and len(catalog['directorates'])==335
catalog['sources'].append({'country':'YE','publisher':'OCHA Yemen / HDX','origin':'Central Statistical Organization (CSO)','url':'https://data.humdata.org/dataset/cod-ab-yem','sourceSha256':hashlib.sha256(source.read_bytes()).hexdigest(),'reviewed':'2024-12-23','coverage':'22 governorates and 335 districts. Subdistricts and villages are not included.','license':'CC BY-IGO'})
def norm(value):
    s=re.sub(r'^(?:محافظة|مجافظة|مدينة|مقر إمارة|إمارة)\s+','',value).strip()
    return re.sub(r'\s+',' ',s).translate(str.maketrans('أإآةى','اااهي'))
aliases={'ضرما':'ضرماء','بقيق':'أبقيق','محايل عسير':'محايل','بلجرشي':'بالجرشي','فرسان':'جزر فرسان'}
governors=json.loads((base/'saudi/tables.json').read_text())
for r in governors:
    rk='SA:'+r['region'];catalog['governorates'].append({'key':rk,'parentKey':'SA','name':'المنطقة الشرقية' if r['region']=='الشرقية' else 'منطقة '+r['region'],'kind':'region'})
    for row in (r.get('tables')or[[]])[0][1:]:
        if len(row)<2 or not row[0]:continue
        name=row[0] if 'مقر' in row[1] else re.sub(r'^(?:محافظة|مجافظة)\s+','',row[0])
        catalog['directorates'].append({'key':rk+':'+name,'parentKey':rk,'name':name,'kind':'city' if 'مقر' in row[1] else 'governorate'})
    if not r.get('error'):catalog['sources'].append({'country':'SA','publisher':'Saudipedia / Saudi Ministry of Media','url':r['url'],'coverage':'Governorates and regional administrative seat as explicitly listed.'})
unmatched=[];seen=set()
for r in json.loads((base/'saudi/centers.json').read_text()):
    if r.get('error'):raise ValueError(r)
    rk='SA:'+r['region']
    for row in [x for t in r.get('tables',[]) for x in t[1:] if len(x)>=2]:
        parent_name=re.sub(r'^(?:محافظة|مدينة)\s+','',row[0]);wanted=norm(aliases.get(parent_name,parent_name))
        parent=next((x for x in catalog['directorates'] if x['parentKey']==rk and norm(x['name'])==wanted),None)
        if parent is None and r['region']=='تبوك':
            name=row[0] if row[0].startswith('مدينة') else parent_name;parent={'key':rk+':'+name,'parentKey':rk,'name':name,'kind':'city' if row[0].startswith('مدينة') else 'governorate'};catalog['directorates'].append(parent)
        if parent is None:unmatched.append([r['region'],row[0]]);continue
        for name in [s.strip(' .،؛-–\u200f') for s in re.split(r'\s*[-–،,؛]\s*',row[1]) if s.strip(' .،؛-–\u200f')]:
            identity=parent['key']+':'+norm(name)
            if identity in seen:continue
            seen.add(identity);catalog['uzlas'].append({'key':parent['key']+':'+name,'parentKey':parent['key'],'name':name,'kind':'center'})
    catalog['sources'].append({'country':'SA','publisher':'Saudipedia / Saudi Ministry of Media','url':r['url'],'coverage':'Administrative centers as explicitly listed; not a full village register.'})
assert not unmatched,unmatched
known={r['key']for r in catalog['countries']}
for table in ['governorates','directorates','uzlas']:
    for r in catalog[table]:assert r['parentKey']in known and r['key']not in known;known.add(r['key'])
payload=json.dumps(catalog,ensure_ascii=False,separators=(',',':'))
text="/* Administrative names and parents; sources and coverage are part of the catalog. */\n(function(root){'use strict';const catalog="+payload+";if(typeof module==='object'&&module.exports)module.exports=catalog;else root.SchoolGeographyCatalog534=catalog;})(typeof window==='undefined'?globalThis:window);\n"
a.output.parent.mkdir(parents=True,exist_ok=True);a.output.write_text(text,encoding='utf-8')
print(json.dumps({'sha256':hashlib.sha256(text.encode()).hexdigest(),'counts':{k:len(catalog[k])for k in ['countries','governorates','directorates','uzlas']},'completeVillageRegister':False}))
