"""Run all historical logout assertions against the 739 version contract and the actual app files."""
from pathlib import Path
import os
import subprocess
import tempfile
app=Path(__file__).resolve().parents[2]/'source-673/SchoolManagement-673-Source/archive-source/src/SchoolManagement'
source=(app/'Tests/Logout735/mounted-login.test.cjs').read_text()
for old,new,count in [("?.[1], '737'", "?.[1], '739'",1),("'13.10.545'", "'13.10.547'",2),
                      ("w.SchoolUpdateNotice250.BUILD, 737", "w.SchoolUpdateNotice250.BUILD, 739",1)]:
    if source.count(old)!=count:
        raise ValueError('Review the metadata assertions for this release before running this adapter')
    source=source.replace(old,new)
with tempfile.TemporaryDirectory() as tmp:
    test=Path(tmp)/'mounted-login739.test.cjs'
    test.write_text(source.replace('737 release metadata','739 release metadata').replace('fallback matches737','fallback matches739'))
    subprocess.run(['node','--test',str(test)],env={**os.environ,'SCHOOL_LOGOUT735_SOURCE':str(app)},check=True)
