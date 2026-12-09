"""Negative tests for the explicit734 carrier/735 transport contract."""
import copy
import hashlib
import json
import os
from pathlib import Path
import tempfile
import unittest
from unittest import mock

import carrier735 as C
import carrier_receiver as R


def pin():
    return {'format': 1, 'route': C.ROUTE, 'repository': C.REPOSITORY, 'repositoryId': C.REPOSITORY_ID,
            'run': 12345, 'attempt': 1, 'sourceCommit': 'c' * 40, 'branch': C.TRANSFER_BRANCH,
            'workflow': C.TRANSFER_WORKFLOW, 'artifactId': 98765,
            'artifactName': 'School-734-Windows-Carrier-Verified-12345-1',
            'archiveBytes': C.BYTES + 9000, 'archiveSha256': 'd' * 64, 'receiptSha256': 'e' * 64}


def metadata(p):
    run = {'id': p['run'], 'run_attempt': p['attempt'], 'head_sha': p['sourceCommit'],
           'head_branch': p['branch'], 'event': 'push', 'status': 'completed', 'conclusion': 'success',
           'path': p['workflow'], 'repository': {'full_name': C.REPOSITORY, 'id': C.REPOSITORY_ID},
           'head_repository': {'id': C.REPOSITORY_ID}}
    artifact = {'id': p['artifactId'], 'name': p['artifactName'], 'size_in_bytes': p['archiveBytes'],
                'expired': False, 'digest': 'sha256:' + p['archiveSha256'],
                'workflow_run': {'id': p['run'], 'head_sha': p['sourceCommit'], 'head_branch': p['branch'],
                                 'repository_id': C.REPOSITORY_ID, 'head_repository_id': C.REPOSITORY_ID}}
    return run, {'total_count': 1, 'artifacts': [artifact]}


def receipt(p):
    return {'format': 1, 'route': C.ROUTE, **C.HONEST_FLAGS,
            'sourceKind': 'recovered-saved-file-copy', 'sourceTransport': 'verified-git-chunks',
            'verifiedFileName': C.NAME, 'verifiedBytes': C.BYTES, 'verifiedSha256': C.SHA256,
            'historicalReceiptSha256': C.HISTORY_SHA256,
            'historicalOriginRecorded': {**C.ORIGIN, 'liveReverified': False},
            'receiver': {'repository': C.REPOSITORY, 'repositoryId': C.REPOSITORY_ID,
                         'branch': p['branch'], 'workflowCommit': p['sourceCommit'],
                         'runId': p['run'], 'runAttempt': p['attempt']},
            'chunkManifestSha256': R.MANIFEST_SHA256, 'chunkManifestGitBlobSha1': R.MANIFEST_GIT_SHA1,
            'sourceTree': 'b' * 40, 'verifiedChunkCount': 192,
            'payloadVerification': {'payloadManifestSha256': C.MANIFEST_SHA256, 'allPayloadEntriesVerified': True}}


class CarrierContract(unittest.TestCase):
    def test_valid_transfer_metadata(self):
        p = pin()
        C.checked_metadata(p, *metadata(p))

    def test_pin_cannot_relabel_or_omit_identity(self):
        for key, bad in [('repository', 'abdualr/Schoolmanagement'), ('run', True), ('attempt', 0),
                         ('artifactId', False), ('archiveBytes', C.BYTES - 1),
                         ('archiveBytes', C.BYTES + 1024 * 1024 + 1), ('sourceCommit', 'c' * 39),
                         ('branch', 'main'), ('workflow', '.github/workflows/school734-windows.yml'),
                         ('artifactName', 'SchoolSetup-732-x64')]:
            with self.subTest(key=key, value=bad):
                p = pin(); p[key] = bad
                with self.assertRaises(ValueError): C.checked_transfer_pin(p)
        p = pin(); del p['receiptSha256']
        with self.assertRaises(ValueError): C.checked_transfer_pin(p)

    def test_failed_wrong_attempt_fork_and_partial_metadata_are_rejected(self):
        for key, bad in [('conclusion', 'failure'), ('status', 'in_progress'), ('event', 'workflow_dispatch'),
                         ('head_sha', 'a' * 40), ('run_attempt', 2), ('id', True), ('head_branch', 'main')]:
            p = pin(); run, arts = metadata(p); run[key] = bad
            with self.subTest(key=key):
                with self.assertRaises(ValueError): C.checked_metadata(p, run, arts)
        for change in [lambda r,a: r['head_repository'].update(id=123),
                       lambda r,a: a.update(total_count=2),
                       lambda r,a: a['artifacts'][0].update(expired=True),
                       lambda r,a: a['artifacts'][0]['workflow_run'].update(head_sha='f'*40),
                       lambda r,a: a['artifacts'][0].update(digest='sha256:'+'0'*64),
                       lambda r,a: a.update(artifacts=a['artifacts']*2,total_count=2)]:
            p=pin(); run,arts=metadata(p);change(run,arts)
            with self.assertRaises(ValueError): C.checked_metadata(p,run,arts)

    def test_receipt_honesty_survives_repinning(self):
        def validate(value):
            data=json.dumps(value,sort_keys=True).encode(); p=pin();p['receiptSha256']=hashlib.sha256(data).hexdigest()
            return C.checked_receipt(p,data)
        validate(receipt(pin()))
        for key in C.HONEST_FLAGS:
            value=receipt(pin());value[key]=not value[key]
            with self.subTest(key=key):
                with self.assertRaises(ValueError):validate(value)
        for key,bad in [('verifiedFileName','SchoolSetup-722-base-x64.exe'),('verifiedSha256','0'*64),
                        ('sourceTransport','unverified-url'),('verifiedChunkCount',True)]:
            value=receipt(pin());value[key]=bad
            with self.assertRaises(ValueError):validate(value)
        value=receipt(pin());value['historicalOriginRecorded']['release']=732
        with self.assertRaises(ValueError):validate(value)
        value=receipt(pin());value['receiver']['runAttempt']=2
        with self.assertRaises(ValueError):validate(value)

    def test_duplicate_json_keys_are_not_accepted(self):
        with self.assertRaises(ValueError):C.unique_json('{"release":734,"release":732}')

    def test_original_history_bytes_are_exact(self):
        data=(Path(__file__).parent/'carrier734-history.json').read_bytes()
        self.assertEqual(C.checked_history(data)['sha256'],C.SHA256)
        with self.assertRaises(ValueError):C.checked_history(data+b'\n')

    def test_target735_and_original_identity_are_mandatory(self):
        config={'repository':C.REPOSITORY,'applicationId':C.APPLICATION_ID,'versionCode':735,
                'versionName':'13.10.543','applicationTree':'a'*40}
        C.checked_config(config)
        for key,bad in [('versionCode',734),('versionName','13.10.542'),('applicationId','other.app')]:
            wrong=dict(config);wrong[key]=bad
            with self.assertRaises(ValueError):C.checked_config(wrong)
        with self.assertRaises(ValueError):C.checked_config(config,'x86')


class ChunkJoin(unittest.TestCase):
    def fixture(self, root):
        data=[b'first chunk',b'second chunk']
        rows=[]
        for index,part in enumerate(data):
            name=f'windows735-carrier/chunks/part-{index:03d}.bin';p=root/name;p.parent.mkdir(parents=True,exist_ok=True);p.write_bytes(part)
            rows.append({'path':name,'bytes':len(part),'sha256':hashlib.sha256(part).hexdigest(),'gitBlobSha1':R.blob_sha(part)})
        return {'chunks':rows},b''.join(data)

    def test_join_is_exact_and_committed_modes_are_checked(self):
        with tempfile.TemporaryDirectory() as temp:
            root=Path(temp);manifest,data=self.fixture(root);out=root/'out.exe'
            index={c['path']:'100644 '+c['gitBlobSha1']+' 0\t'+c['path'] for c in manifest['chunks']}
            with mock.patch.object(C,'BYTES',len(data)),mock.patch.object(C,'SHA256',hashlib.sha256(data).hexdigest()),mock.patch.object(R,'git',side_effect=lambda *a:index[a[-1]]):
                R.join_chunks(root,manifest,out)
            self.assertEqual(out.read_bytes(),data)

    def test_corrupt_chunk_removes_only_owned_partial(self):
        with tempfile.TemporaryDirectory() as temp:
            root=Path(temp);manifest,data=self.fixture(root);out=root/'out.exe'
            path=root/manifest['chunks'][1]['path'];path.write_bytes(b'X'*path.stat().st_size)
            with self.assertRaises(ValueError):R.join_chunks(root,manifest,out,verify_git=False)
            self.assertFalse(out.exists())
            out.write_bytes(b'existing-result')
            with self.assertRaises(FileExistsError):R.join_chunks(root,manifest,out,verify_git=False)
            self.assertEqual(out.read_bytes(),b'existing-result')

    def test_symlink_chunk_is_rejected(self):
        with tempfile.TemporaryDirectory() as temp:
            root=Path(temp);manifest,_=self.fixture(root);p=root/manifest['chunks'][0]['path']
            replacement=root/'source.bin';replacement.write_bytes(p.read_bytes());p.unlink();p.symlink_to(replacement)
            with self.assertRaises(ValueError):R.join_chunks(root,manifest,root/'out.exe',verify_git=False)
            self.assertFalse((root/'out.exe').exists())

    def test_wrong_git_mode_is_rejected(self):
        with tempfile.TemporaryDirectory() as temp:
            root=Path(temp);manifest,_=self.fixture(root)
            with mock.patch.object(R,'git',return_value='120000 '+'a'*40+' 0\t'+manifest['chunks'][0]['path']):
                with self.assertRaises(ValueError):R.join_chunks(root,manifest,root/'out.exe')

    def test_receiver_rejects_wrong_branch_before_git_read(self):
        env={'GITHUB_REPOSITORY':C.REPOSITORY,'GITHUB_REPOSITORY_ID':str(C.REPOSITORY_ID),
             'GITHUB_REF':'refs/heads/main','GITHUB_EVENT_NAME':'push'}
        with mock.patch.dict(os.environ,env,clear=True),mock.patch.object(R,'git') as git:
            with self.assertRaises(ValueError):R.checked_receiver()
            git.assert_not_called()


if __name__=='__main__':unittest.main()
