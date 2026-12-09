import hashlib, os
from pathlib import Path
source=Path('source-673/SchoolManagement-673-Source/archive-source/src/SchoolManagement/Resources/Raw/index.html')
raw=source.read_bytes()
old=b"    setUser(null);\n    byId('shellView')?.classList.add('hidden');\n    byId('loginView')?.classList.remove('hidden');\n    window.__v113SessionPassword"
new=old.replace(b"    window.__v113SessionPassword",b"    byId('loginView')?.removeAttribute('aria-hidden');\n    window.__v113SessionPassword")
assert raw.count(old)==1, 'The reviewed logout transition changed'
patched=raw.replace(old,new)
assert hashlib.sha256(patched).hexdigest()=='554951346cef6afd7346f3fb7897355fab33549f26572bb0ae2d24245326cfaa'
out=Path(os.environ['RUNNER_TEMP'])/'logout734-index'/'index.html'
out.parent.mkdir(exist_ok=False)
out.write_bytes(patched)
assert source.read_bytes()==raw
print('Prepared exactly the reviewed one-line diagnostic correction')
