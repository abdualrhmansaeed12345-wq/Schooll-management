#!/usr/bin/env python3
"""Run regression suites; retain exact commands and unmodified TAP evidence."""
from pathlib import Path
import argparse,json,os,re,subprocess
ROOT=Path(__file__).resolve().parents[2]
def main():
 p=argparse.ArgumentParser();p.add_argument('--output',type=Path,required=True);a=p.parse_args();a.output.mkdir(parents=True,exist_ok=True)
 folders=['Login492','Roles495','LocalConfirmation765','Update535','Update534','Update533','Update532','Update531','Update530','Update529','Update528','Update527','Update526','Update525','Transport509','Driver519','MediaSettings522','Finance524','LocalValidation512','YearCycle518','Registration496','AccountWorkspace495','SchoolLogin523','RegistrationApproval521','RegistrationSync510','RegistrationDiscount511','RolePermissions453']
 files=[x for f in folders for x in sorted((ROOT/'Tests'/f).glob('*.test.cjs')) if 'browser' not in x.name and x.name not in ('release.test.cjs','current-release.test.cjs')]
 files.append(ROOT/'Tests/AutomaticLogin441/login.test.cjs')
 files.extend(ROOT/f for f in ['Tests/ReportsDevices471/credential-workflow.test.cjs','Tests/ReportsDevices471/printing-accounts.test.cjs','Tests/Hosted494/isolated-login-baseline494.test.cjs','Tests/FinanceReview504/accounting.test.cjs','Tests/FinanceReview504/flows.test.cjs','Tests/Reports489/academic-record.test.cjs','Tests/Sync445/manual-adjustments.test.cjs','Tests/Sync445/financial-management.test.cjs'])
 # Some Node releases silently ignore missing positional files alongside valid ones.
 missing=[str(f.relative_to(ROOT)) for f in files if not f.is_file()]
 missing.extend('Tests/'+folder+'/*.test.cjs' for folder in folders if not any(f.parent.name==folder for f in files))
 if missing:
  report={'ok':False,'missing':missing,'tests':0,'exitCode':2}
  (a.output/'UNIT535.json').write_text(json.dumps(report,indent=2)+'\n')
  print(json.dumps(report))
  return 2
 command=['node','--test','--test-reporter=tap',*map(str,files)];env={**os.environ,'SCHOOL_SOURCE515':str(ROOT),'SCHOOL_SOURCE453':str(ROOT)}
 r=subprocess.run(command,cwd=ROOT,env=env,capture_output=True,text=True);(a.output/'unit535.tap').write_text(r.stdout+r.stderr)
 totals={k:int(v) for k,v in re.findall(r'^# (tests|pass|fail|cancelled|skipped|todo) (\d+)\s*$',r.stdout,re.M)}
 complete=(totals.get('tests',0)>0 and totals.get('pass')==totals['tests'] and
           all(totals.get(k)==0 for k in ('fail','cancelled','skipped','todo')))
 status=r.returncode or (0 if complete else 1)
 report={'ok':status==0,'tests':totals.get('tests'),'totals':totals,'files':[str(f.relative_to(ROOT)) for f in files],'excluded':['Historical release identity checks pinned to previous version numbers','Windows PowerShell VPN CLI requires Windows'],'command':command,'exitCode':status}
 (a.output/'UNIT535.json').write_text(json.dumps(report,indent=2)+'\n');print(json.dumps({k:v for k,v in report.items() if k not in ('files','command')}));return status
if __name__=='__main__':raise SystemExit(main())
