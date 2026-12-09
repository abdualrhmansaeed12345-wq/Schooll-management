#!/usr/bin/env python3
"""Verify a previously delivered archive against the512 installed-package guard.

The archive is read only. Extraction occurs in an owned temporary directory; no
file from the archive is executed and no service or database is accessed.
"""
import argparse
import hashlib
import importlib.util
import json
from pathlib import Path
import re
import stat
import sys
import tempfile
import zipfile

sys.dont_write_bytecode = True
SOURCE = Path(__file__).resolve().parents[2]
DEPLOY = SOURCE/'Deployment/Hosted512'
sys.path.insert(0,str(DEPLOY))
spec = importlib.util.spec_from_file_location('contract_previous512', DEPLOY/'hosted_contract494.py')
C = importlib.util.module_from_spec(spec)
spec.loader.exec_module(C)
windows_spec = importlib.util.spec_from_file_location('actual_windows_operator512', DEPLOY/'hosted-windows508.py')
W = importlib.util.module_from_spec(windows_spec)
windows_spec.loader.exec_module(W)


def digest(path):
    with path.open('rb') as stream:
        return hashlib.file_digest(stream,'sha256').hexdigest()


def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--archive',type=Path,required=True)
    parser.add_argument('--sha256',required=True)
    parser.add_argument('--runtime',choices=['linux-x64','win-x64'],required=True)
    parser.add_argument('--report',type=Path,required=True)
    args=parser.parse_args()
    C.reject_links(args.archive.absolute());C.reject_links(args.report.absolute())
    C.require(re.fullmatch('[a-f0-9]{64}',args.sha256) is not None,'BASELINE_HASH_INVALID')
    C.require(digest(args.archive)==args.sha256,'BASELINE_ARCHIVE_CHANGED')
    C.require(not args.report.exists(),'REPORT_ALREADY_EXISTS')
    legacy=C.legacy_manifest((DEPLOY/'legacy492-manifest.json').read_bytes())
    with tempfile.TemporaryDirectory(prefix='previous512-') as temporary:
        root=Path(temporary)
        with zipfile.ZipFile(args.archive) as archive:
            C.require(len(archive.infolist())<=C.MAX_FILES+40,'ARCHIVE_FILE_COUNT_LIMIT')
            C.require(sum(i.file_size for i in archive.infolist())<1024*1024*1024,'ARCHIVE_SIZE_LIMIT')
            seen=set();prefixes=set()
            for entry in archive.infolist():
                name=entry.filename.rstrip('/')
                C.relative_path(name)
                C.require(name.casefold() not in seen,'ARCHIVE_COLLISION')
                seen.add(name.casefold());prefixes.add(name.split('/')[0])
                C.require(not stat.S_ISLNK(entry.external_attr>>16),'ARCHIVE_LINK')
                target=root/name
                if entry.is_dir():target.mkdir(parents=True,exist_ok=True)
                else:
                    C.require(0<entry.file_size<=C.MAX_FILE_BYTES,'ARCHIVE_ENTRY_SIZE_INVALID')
                    target.parent.mkdir(parents=True,exist_ok=True)
                    with target.open('xb') as stream:stream.write(archive.read(entry))
        C.require(len(prefixes)==1,'ARCHIVE_ROOT_INVALID')
        package=root/next(iter(prefixes))
        proof=C.verify_package(package,legacy,current=False)
        expected={'SchoolManagement.SyncApi-'+str(v)+'-'+args.runtime for v in (508,509,510,511)}
        C.require(proof['manifest']['package'] in expected,'INSTALLED_RELEASE_UNSUPPORTED')
        if args.runtime=='linux-x64':C.verify_previous(package,{},legacy)
        else:W.verify(package,current=False)
        try:C.verify_package(package,legacy)
        except C.ContractError as error:C.require(error.code=='CANDIDATE_RELEASE_UNSUPPORTED','WRONG_CANDIDATE_FAILURE')
        else:raise C.ContractError('OLD_RELEASE_ACCEPTED_AS_CANDIDATE')
    C.require(digest(args.archive)==args.sha256,'ORIGINAL_ARCHIVE_CHANGED')
    report={'format':512,'ok':True,'archiveSha256':args.sha256,'package':proof['manifest']['package'],
            'files':len(proof['manifest']['files']),'manifestSha256':proof['manifestSha256'],
            'completeInstalledManifestVerified':True,'actualPlatformVerifierPassed':True,'oldCandidateRejected':True,
            'originalArchiveUnchanged':True,'temporaryExtractionRemoved':True,
            'filesExecuted':False,'servicesChanged':False,'databasesChanged':False,
            'contractSha256':digest(DEPLOY/'hosted_contract494.py')}
    args.report.parent.mkdir(parents=True,exist_ok=True)
    with args.report.open('x',encoding='utf-8') as stream:json.dump(report,stream,indent=2);stream.write('\n')
    print(json.dumps(report))


if __name__=='__main__':main()
