"""Generate Visual Studio solution folders over the original runtime files."""
from pathlib import Path
from xml.etree import ElementTree as ET
import argparse, re

HERE = Path(__file__).resolve().parent
APP = HERE.parent
SOLUTION = HERE / 'SchoolManagement.slnx'
RULES = [
    ('reports',r'report|print|certificate|layouts/|result.template|school-card'),
    ('settings',r'setting|appearance|school-language|school-english|school-guide|school-manager-guide|school-setup|school-identity|school-provision|license|first-run|branch'),
    ('uniform',r'uniform|tailor'),
    ('transport',r'^transport|^bus-'),
    ('books',r'book'),
    ('inventory',r'inventory|purchase|warehouse|stock|supplier'),
    ('finance',r'accounting|finance|financial|invoice|ledger|payment|billing|installment|currency|expense|fee-|erp|cash|voucher'),
    ('employees',r'staff|employee|payroll|salary|salaries'),
    ('attendance',r'attendance|floor-supervisor'),
    ('school-years',r'year-|close-readiness|promotion'),
    ('students',r'student|registration|family|guardian|parent|enroll|historical-import'),
    ('teachers',r'teacher|homework'),
    ('exams',r'grade-|exam|result|grade[0-9]'),
    ('academic',r'academic|class-|schedule|timetable|study-|curriculum|holiday'),
    ('archive',r'document|attachment|media|archive'),
    ('accounts',r'account-|admin-roles|role-|password|security|session|permission|device-|credential|first-login|entry-|login|portal-proof|phone-policy'),
    ('sync',r'sync|baseline|hybrid|school-server|school-connection|school-https|school-link|hosted|workspace|local-|operation-|delta|server-restore|backup|lazy-record'),
    ('messages',r'notif|message|communicat|request-decision|data-request'),
    ('dashboard',r'dashboard|overview|portal|home-|bottom-tab|navigation'),
    ('shared',r'.')
]

def collect():
    folders = {}
    for p in sorted((APP/'Resources/Raw').rglob('*')):
        if not p.is_file() or p.suffix.lower() not in ('.js','.css','.html','.xlsx','.json'): continue
        rel = p.relative_to(APP/'Resources/Raw').as_posix()
        folder = next(name for name, pattern in RULES if re.search(pattern, rel, re.I))
        folders.setdefault(folder,[]).append(p)
    folders['native'] = sorted(APP.glob('*.cs'))
    folders['installer'] = sorted((APP/'Tools/SchoolSetup').glob('*.cs'))
    for device in ['Windows','Android']:
        folders['native/'+device] = sorted((APP/'Platforms'/device).glob('*.cs'))
    return folders

def solution(folders):
    root = ET.Element('Solution')
    for name, paths in sorted(folders.items()):
        folder = ET.SubElement(root,'Folder',Name='/'+name+'/')
        for p in paths:
            ET.SubElement(folder,'File',Path='../'+p.relative_to(APP).as_posix())
    ET.SubElement(root,'Project',Path='../SchoolManagement.Mobile.csproj')
    ET.indent(root)
    return ET.tostring(root,encoding='unicode')+'\n'

def links(dest, folders):
    # Never copy or overwrite an independent file. A link points at its
    # actual target even when the editor replaces the target atomically.
    if dest == APP or APP in dest.parents: raise SystemExit('Select an empty path outside the project')
    dest.mkdir(parents=True,exist_ok=False)
    for name, paths in folders.items():
        for p in paths:
            raw = APP/'Resources/Raw'
            out = dest/name/(p.relative_to(raw) if raw in p.parents else p.name)
            out.parent.mkdir(parents=True,exist_ok=True)
            out.symlink_to(p)

if __name__ == '__main__':
    args = argparse.ArgumentParser()
    mode = args.add_mutually_exclusive_group()
    mode.add_argument('--check',action='store_true')
    mode.add_argument('--links',type=Path,help='New directory outside the project for optional filesystem symlinks')
    options = args.parse_args()
    groups = collect()
    content = solution(groups)
    if options.check:
        if SOLUTION.read_text(encoding='utf8') != content: raise SystemExit('Regenerate the solution folders with organize.py')
    elif options.links: links(options.links.resolve(),groups)
    else: SOLUTION.write_text(content,encoding='utf8')
    print(sum(map(len,groups.values())), 'linked source files in',len(groups),'folders')
