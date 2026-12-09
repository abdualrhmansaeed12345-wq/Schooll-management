"""Read-only verification of the complete source delivery."""
import hashlib,json,sys
from pathlib import Path
r=Path(__file__).resolve().parent
m=json.loads((r/'SOURCE_DELIVERY_MANIFEST513.json').read_text(encoding='utf-8'))
errors=[]
for row in m['files']:
 p=r/row['path']
 if not p.is_file() or p.is_symlink():errors.append(row['path']+': missing/linked');continue
 if p.stat().st_size!=row['bytes'] or hashlib.sha256(p.read_bytes()).hexdigest()!=row['sha256']:errors.append(row['path']+': changed')
print(json.dumps({'ok':not errors,'release':513,'checked':len(m['files']),'errors':errors},ensure_ascii=False,indent=2))
sys.exit(1 if errors else 0)
