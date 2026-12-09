"""Negative fixtures for the exact Sync735 QA archive verifier."""
import copy
import hashlib
import json
from pathlib import Path
import tempfile
import unittest
import warnings
import zipfile
import sync_artifact735 as V


class SyncArtifact735Tests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.root = Path(self.temp.name)

    def tearDown(self):
        self.temp.cleanup()

    def fixture(self, change=None):
        files = {f'app/fixture-{i:03d}.dat': ('payload-' + str(i)).encode('ascii')
                 for i in range(V.MANIFEST_COUNT - 2)}
        files['BUILD_AND_QA.json'] = b'{}'
        files['app/SchoolManagement.SyncApi.deps.json'] = b'{"libraries":{}}'
        manifest = {'format': 1, 'package': V.PACKAGE, 'createdUtc': V.MANIFEST_CREATED,
                    'files': {name: hashlib.sha256(data).hexdigest() for name, data in files.items()}}
        entries = [(V.PACKAGE + '/' + name, data) for name, data in files.items()]
        if change is not None:
            change(entries, manifest)
        entries.append((V.PACKAGE + '/PACKAGE_MANIFEST.json',
                        json.dumps(manifest, separators=(',', ':')).encode('utf-8')))
        archive = self.root / 'fixture.zip'
        with warnings.catch_warnings():
            warnings.simplefilter('ignore', UserWarning)
            with zipfile.ZipFile(archive, 'w', zipfile.ZIP_DEFLATED) as output:
                for name, data in entries:
                    output.writestr(name, data)
        return archive

    def test_every_manifest_file_is_hashed_and_exact_membership_is_accepted(self):
        checked = V.verify_inner(self.fixture())
        self.assertEqual(len(checked['actualHashes']), 452)
        self.assertEqual(checked['actualHashes'], checked['manifest']['files'])

    def test_one_changed_payload_is_rejected_after_crc_consistent_repack(self):
        def corrupt(entries, manifest):
            entries[123] = (entries[123][0], b'changed')
        with self.assertRaisesRegex(ValueError, 'actual manifest file hash'):
            V.verify_inner(self.fixture(corrupt))

    def test_same_count_unlisted_path_cannot_replace_a_required_path(self):
        def replace(entries, manifest):
            entries[0] = (V.PACKAGE + '/unlisted.dat', entries[0][1])
        with self.assertRaisesRegex(ValueError, 'no unlisted or missing inner file'):
            V.verify_inner(self.fixture(replace))

    def test_missing_file_fails_complete_member_count(self):
        with self.assertRaisesRegex(ValueError, 'complete inner archive membership'):
            V.verify_inner(self.fixture(lambda entries, manifest: entries.pop()))

    def test_duplicate_zip_member_is_rejected(self):
        def duplicate(entries, manifest):
            entries[0] = entries[1]
        with self.assertRaisesRegex(ValueError, 'Duplicate archive member'):
            V.verify_inner(self.fixture(duplicate))

    def test_manifest_and_zip_cannot_agree_on_path_traversal(self):
        def unsafe(entries, manifest):
            old = entries[0][0][len(V.PACKAGE) + 1:]
            manifest['files']['../escape'] = manifest['files'].pop(old)
            entries[0] = (V.PACKAGE + '/../escape', entries[0][1])
        with self.assertRaisesRegex(ValueError, 'Unsafe archive or manifest path'):
            V.verify_inner(self.fixture(unsafe))

    def test_duplicate_json_keys_fail_before_the_last_value_can_win(self):
        with self.assertRaisesRegex(ValueError, 'Duplicate JSON key'):
            V.unique_json(b'{"productionReady":false,"productionReady":true}')

    def test_each_untested_scope_must_be_explicitly_false(self):
        reports = [{key: False for key in keys}
                   for keys in [V.BUILD_FALSE, V.PACKAGE_FALSE, V.QA_FALSE]]
        V.validate_coverage(*reports)
        for index, report in enumerate(reports):
            for key in report:
                for value in [True, None, 0]:
                    with self.subTest(report=index, key=key, value=value):
                        changed = copy.deepcopy(reports)
                        changed[index][key] = value
                        with self.assertRaisesRegex(ValueError, 'honest untested scope'):
                            V.validate_coverage(*changed)

    def metadata(self):
        run = {'id': V.PIN['run'], 'run_attempt': 1, 'head_sha': V.SOURCE,
               'head_branch': V.PIN['branch'], 'path': V.PIN['workflow'], 'event': 'push',
               'repository': {'id': V.REPOSITORY_ID, 'full_name': V.REPOSITORY},
               'head_repository': {'id': V.REPOSITORY_ID},
               'status': 'completed', 'conclusion': 'failure'}
        artifact = {'id': V.PIN['artifactId'], 'name': V.PIN['artifactName'], 'expired': False,
                    'size_in_bytes': V.PIN['archiveBytes'], 'digest': 'sha256:' + V.PIN['archiveSha256'],
                    'workflow_run': {'id': V.PIN['run'], 'head_sha': V.SOURCE,
                                     'head_branch': V.PIN['branch'], 'repository_id': V.REPOSITORY_ID,
                                     'head_repository_id': V.REPOSITORY_ID}}
        job = {'id': 148227947452, 'run_id': V.PIN['run'], 'head_sha': V.SOURCE,
               'run_attempt': 1, 'name': 'Production APK gate',
               'status': 'completed', 'conclusion': 'failure',
               'steps': [{'name': name, 'status': 'completed', 'conclusion': 'success'} for name in [
                   'Build and test the real SyncApi package from this same commit',
                   'Retain the exact server package used by the production APK gate']]}
        return run, {'total_count': 1, 'artifacts': [artifact]}, {'total_count': 1, 'jobs': [job]}

    def test_successful_sync_steps_preserve_failed_source_status_without_accepting_it(self):
        result = V.checked_metadata(*self.metadata())
        self.assertEqual(result['conclusion'], 'failure')
        self.assertIs(result['sourceWorkflowAccepted'], False)

    def test_failed_package_build_or_upload_cannot_supply_a_qa_package(self):
        for index in [0, 1]:
            run, artifacts, jobs = self.metadata()
            jobs['jobs'][0]['steps'][index]['conclusion'] = 'failure'
            with self.subTest(step=index), self.assertRaisesRegex(ValueError, 'Sync step passed'):
                V.checked_metadata(run, artifacts, jobs)

    def test_wrong_source_commit_artifact_and_attempt_are_rejected(self):
        for location, key, value in [('run', 'head_sha', '0' * 40),
                                    ('artifact', 'digest', 'sha256:' + '0' * 64),
                                    ('job', 'run_attempt', 2)]:
            run, artifacts, jobs = self.metadata()
            target = {'run': run, 'artifact': artifacts['artifacts'][0], 'job': jobs['jobs'][0]}[location]
            target[key] = value
            with self.subTest(location=location), self.assertRaises(ValueError):
                V.checked_metadata(run, artifacts, jobs)

    def test_downloader_pin_cannot_be_reused_for_a_different_artifact(self):
        changed = dict(V.PIN)
        changed['artifactId'] += 1
        with self.assertRaisesRegex(ValueError, 'fixed observed Sync735 artifact pin'):
            V.checked_transfer_pin(changed)


if __name__ == '__main__':
    unittest.main()
