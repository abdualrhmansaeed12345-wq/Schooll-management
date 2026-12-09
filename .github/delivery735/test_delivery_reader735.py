"""Negative fixtures for the exact Sync735 QA archive verifier."""
import copy
import hashlib
import json
from pathlib import Path
import tempfile
import unittest
import warnings
import zipfile
import sync_checks735 as V
import delivery_reader735 as R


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
        manifest = {'format': 1, 'package': V.PACKAGE, 'createdUtc': '2026-12-09T11:07:15+00:00',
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

    def test_manifest_creation_timestamp_requires_explicit_utc(self):
        def change(entries, manifest):
            manifest['createdUtc'] = '2026-12-09T11:07:15'
        with self.assertRaisesRegex(ValueError, 'explicit UTC'):
            V.verify_inner(self.fixture(change))

    def metadata(self):
        pin = R.PINS['sync']
        run = {'id': R.SOURCE_RUN, 'run_attempt': 1, 'head_sha': R.SOURCE,
               'head_branch': pin['branch'], 'path': pin['workflow'], 'event': 'push',
               'repository': {'id': R.REPOSITORY_ID, 'full_name': R.REPOSITORY},
               'head_repository': {'id': R.REPOSITORY_ID}, 'status': 'completed', 'conclusion': 'success'}
        artifacts = []
        for value in R.PINS.values():
            artifacts.append({'id': value['artifactId'], 'name': value['artifactName'], 'expired': False,
                'size_in_bytes': value['archiveBytes'], 'digest': 'sha256:' + value['archiveSha256'],
                'workflow_run': {'id': R.SOURCE_RUN, 'head_sha': R.SOURCE,
                    'head_branch': pin['branch'], 'repository_id': R.REPOSITORY_ID,
                    'head_repository_id': R.REPOSITORY_ID}})
        jobs = []
        for identity, name in R.REQUIRED_JOBS.items():
            jobs.append({'id': identity, 'name': name, 'run_id': R.SOURCE_RUN,
                         'head_sha': R.SOURCE, 'run_attempt': 1,
                         'status': 'completed', 'conclusion': 'success', 'steps': []})
        steps = {
            148247010693: ['Compile and test the exact server, original operations and package',
                          'Preserve the exact accepted server package'],
            148253166966: ['Compile every current component and test fresh install, rollback and actual734 upgrade',
                          'Start and cold reopen the exact installed735 desktop application',
                          'Bind all735 proofs and split only the tested executable',
                          'Retain actual checks and failure diagnostics'],
        }
        for job in jobs:
            job['steps'] = [{'name': name, 'status': 'completed', 'conclusion': 'success'}
                            for name in steps.get(job['id'], [])]
        return run, {'total_count': len(artifacts), 'artifacts': artifacts}, {'total_count': len(jobs), 'jobs': jobs}

    def test_exact_successful_windows_metadata_accepts_all_seven_actual_jobs(self):
        result = R.checked_metadata(*self.metadata())
        self.assertEqual(set(result), set(R.REQUIRED_JOBS))

    def test_failed_windows_workflow_or_any_required_job_is_rejected(self):
        run, artifacts, jobs = self.metadata()
        run['conclusion'] = 'failure'
        with self.assertRaises(ValueError):
            R.checked_metadata(run, artifacts, jobs)
        for index in range(len(R.REQUIRED_JOBS)):
            run, artifacts, jobs = self.metadata()
            jobs['jobs'][index]['conclusion'] = 'failure'
            with self.subTest(job=index), self.assertRaises(ValueError):
                R.checked_metadata(run, artifacts, jobs)

    def test_each_actual_sync_or_windows_finalization_step_must_succeed(self):
        original = self.metadata()
        for job_index, job in enumerate(original[2]['jobs']):
            for step_index in range(len(job['steps'])):
                run, artifacts, jobs = copy.deepcopy(original)
                jobs['jobs'][job_index]['steps'][step_index]['conclusion'] = 'failure'
                with self.subTest(job=job_index, step=step_index), self.assertRaisesRegex(ValueError, 'producer step passed'):
                    R.checked_metadata(run, artifacts, jobs)

    def test_changed_artifact_hash_source_commit_and_job_attempt_are_rejected(self):
        for location, key, value in [('run', 'head_sha', '0' * 40),
                                    ('artifact', 'digest', 'sha256:' + '0' * 64),
                                    ('job', 'run_attempt', 2)]:
            run, artifacts, jobs = self.metadata()
            target = {'run': run, 'artifact': artifacts['artifacts'][0], 'job': jobs['jobs'][0]}[location]
            target[key] = value
            with self.subTest(location=location), self.assertRaises(ValueError):
                R.checked_metadata(run, artifacts, jobs)

    def test_downloader_cannot_read_the_full_installer_or_an_unpinned_artifact(self):
        for pin in R.PINS.values():
            R.checked_transfer_pin(pin)
        changed = dict(R.PINS['reports'])
        changed['artifactId'] = 16275299407
        changed['archiveBytes'] = 601735150
        with self.assertRaisesRegex(ValueError, 'Only the two fixed'):
            R.checked_transfer_pin(changed)


if __name__ == '__main__':
    unittest.main()
