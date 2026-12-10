"""Owned synthetic build/test paths and exact source-change guard; no school access."""
from pathlib import Path
import hashlib,json,os,shutil,subprocess,sys,zipfile
from package_release import inventory
TOOLS=Path(__file__).resolve().parent
S=TOOLS.parents[1]
WORK=Path(os.environ['SCHOOL531_CHECK_AREA']).resolve()
ROOT=WORK
E=WORK/'evidence'
D=WORK/'delivery'
E.mkdir(parents=True,exist_ok=True)
_baseline=None
EXCLUDED={'.git','bin','obj','artifacts','node_modules','__pycache__'}
def sha(path):
 with Path(path).open('rb') as f:return hashlib.file_digest(f,'sha256').hexdigest()
def read(path):return json.loads(Path(path).read_text())
def write(path,value):
 path=Path(path);path.parent.mkdir(parents=True,exist_ok=True);path.write_text(json.dumps(value,indent=2)+'\n')
def source():
 global _baseline
 rows,digest=inventory(S)
 if _baseline is not None and digest!=_baseline:raise RuntimeError('Source changed during the real HTTP tests')
 _baseline=digest;write(E/'PLATFORM_SOURCE531.json',{'sourceAggregateSha256':digest,'files':rows,'count':len(rows)})
def verify_source(root):source()
def run(command,label=None,cwd=None,env=None):
 label=label or ('nested-'+str(len(list(E.glob('*.log')))))
 log=E/(label+'.log');command=list(map(str,command))
 print(json.dumps({'phase':label}),flush=True)
 with log.open('w') as f:r=subprocess.run(command,cwd=cwd or S,env=env or os.environ,stdout=f,stderr=subprocess.STDOUT)
 if r.returncode:raise RuntimeError(label+' failed with '+str(r.returncode)+'; '+str(log))
 return log
