from pathlib import Path
import hashlib
p=Path('archive-source/src/SchoolManagement/Resources/Raw/historical-import452-core.js')
b=p.read_bytes()
assert hashlib.sha256(b).hexdigest()=='f5c6bff8ccdba724505d9915b4431f555ae286e087451d76f7254e4079d322c0'
old=b"if(record561&&(!text(student.studentNo)||/^HIST-/.test(text(student.studentNo))))student.studentNo=record561;"
new=b"""if(record561&&(!text(student.studentNo)||/^HIST-/.test(text(student.studentNo)))){
    // matching() indexes append-only collections. This particular edit also
    // changes an indexed key on an existing row; update that bucket in place.
    // Do not rebuild the full student index for every converted legacy number.
    const index=indices.get('students|record561'),previous=text(student.studentNo).toUpperCase(),sid=String(student.id);
    if(index&&previous!==record561){
     const remaining=(index.keys.get(previous)||[]).filter(value=>value!==sid);
     if(remaining.length)index.keys.set(previous,remaining);else index.keys.delete(previous);
     const bucket=index.keys.get(record561)||[];if(!bucket.includes(sid))bucket.push(sid);index.keys.set(record561,bucket);
    }
    student.studentNo=record561;
   }"""
assert b.count(old)==1
out=b.replace(old,new)
assert hashlib.sha256(out).hexdigest()=='fec9f9639c459b24ee529e1e7844edaf31df464871fa0b6c79dadbf99f99005b'
p.write_bytes(out)
print('HISTORICAL_ACADEMIC_INDEX_FIX_VERIFIED')
