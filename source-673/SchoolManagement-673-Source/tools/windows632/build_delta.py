"""Build an exact installer reconstruction delta; never writes installed files."""
import hashlib, json, pathlib, shutil, struct, sys, zipfile
MARKER=b"SCHOOLSETUP_PAYLOAD_V1"
def hashfile(p):
    with open(p,"rb") as f: return hashlib.file_digest(f,"sha256").hexdigest()
def spans(path):
    size=path.stat().st_size
    with path.open("rb") as f:
        f.seek(-len(MARKER)-8,2)
        length=struct.unpack("<Q",f.read(8))[0]
        if f.read()!=MARKER or length<=0 or length>=size-len(MARKER)-8: raise ValueError("Invalid installer footer")
    start=size-len(MARKER)-8-length
    with zipfile.ZipFile(path) as z:
        offsets=sorted(i.header_offset for i in z.infolist())
        if not offsets or offsets[0]!=start or z.start_dir<=offsets[-1]: raise ValueError("Unexpected payload offsets")
        bounds=sorted(set([0,start,*offsets,z.start_dir,size]))
    return [(a,b-a) for a,b in zip(bounds,bounds[1:])]
def copy(f,out,offset,length):
    f.seek(offset)
    h=hashlib.sha256()
    while length:
        b=f.read(min(length,1024*1024))
        if not b: raise ValueError("Unexpected EOF")
        h.update(b)
        if out is not None: out.write(b)
        length-=len(b)
    return h.hexdigest()
def build(old,new,output,script):
    old,new,output,script=map(pathlib.Path,(old,new,output,script))
    manifest={"format":1,"old_sha256":hashfile(old),"new_sha256":hashfile(new),"new_length":new.stat().st_size,"parts":[]}
    if manifest["old_sha256"]!="7e16d90730b635c29cc25054e58d46873880db7568813b0de30afeddc1869819": raise ValueError("Exact original 630 installer required")
    tmp=output.parent/(output.stem+"-staging")
    tmp.mkdir(exist_ok=False)
    with old.open("rb") as o,new.open("rb") as n,(tmp/"new.bin").open("wb") as blob:
        index={(length,copy(o,None,offset,length)):offset for offset,length in spans(old)}
        for offset,length in spans(new):
            digest=copy(n,None,offset,length)
            key=(length,digest)
            if key in index: source,pos="old",index[key]
            else:
                source,pos="new",blob.tell()
                copy(n,blob,offset,length)
            manifest["parts"].append({"source":source,"offset":pos,"length":length})
    (tmp/"patch.json").write_text(json.dumps(manifest,indent=2),encoding="utf-8")
    shutil.copyfile(script,tmp/"Rebuild-SchoolSetup.ps1")
    with zipfile.ZipFile(output,"x",compression=zipfile.ZIP_DEFLATED,compresslevel=3) as z:
        for p in tmp.iterdir(): z.write(p,p.name)
    if output.stat().st_size>=new.stat().st_size: raise ValueError("Delta is not smaller than full installer")
    print("DELTA_BYTES",output.stat().st_size,"FULL_BYTES",new.stat().st_size)
if __name__=="__main__":
    build(*sys.argv[1:])
