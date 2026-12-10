"""Require the exact delivered731 baseline before releasing732 installers."""
import copy
import importlib.util
import json
from pathlib import Path
import unittest


HERE = Path(__file__).resolve().parent


def load(name, filename):
    spec = importlib.util.spec_from_file_location(name, HERE / filename)
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


previous = load('previous732', 'previous_inputs732.py')
historical = load('historical730_for732', 'test_release730_adapters.py')


class PreviousUpgrade732(unittest.TestCase):
    def setUp(self):
        self.fixture = historical.ReleaseAdapters730()
        self.fixture.setUp()
        self.addCleanup(self.fixture.tearDown)
        self.fixture.config.update(repository=previous.ORIGIN_REPOSITORY,
                                   versionCode=732, versionName='13.10.540',
                                   windowsPreviousRelease=copy.deepcopy(previous.EXPECTED))
        self.fixture.write_config()
        self.architecture = 'x64'

    def transfer_fixture(self):
        # Synthetic metadata exercises relocation only; it is never a production pin.
        return {
            'format': 1, 'repository': previous.TARGET_REPOSITORY,
            'branch': 'transfer/732-prerequisites',
            'workflowPath': '.github/workflows/prerequisites732-transfer.yml',
            'sourceRepository': previous.ORIGIN_REPOSITORY,
            'sourceRun': previous.EXPECTED['run'], 'sourceCommit': previous.EXPECTED['sourceCommit'],
            'applicationTree': previous.EXPECTED['applicationTree'],
            'artifactName': previous.EXPECTED['x64']['artifactName'],
            'filename': previous.EXPECTED['x64']['filename'], 'sha256': previous.EXPECTED['x64']['sha256'],
            'completed': True, 'bytesChanged': False, 'transferRun': 900001, 'transferAttempt': 1,
            'transferCommit': '1' * 40, 'encryptedRequestGitBlob': '2' * 40,
            'artifactId': 900002, 'artifactSha256': '3' * 64,
        }

    def transferred_config(self):
        config = copy.deepcopy(self.fixture.config)
        config['repository'] = previous.TARGET_REPOSITORY
        config['windowsBase']['transferRun'] = self.transfer_fixture()['transferRun']
        return config

    def test_new_repository_uses_transfer_run_without_rewriting_origin731(self):
        config, transfer = self.transferred_config(), self.transfer_fixture()
        original = copy.deepcopy(config['windowsPreviousRelease'])
        result = previous.resolve(config, 'x64', transfer)
        self.assertEqual(result['run'], transfer['transferRun'])
        self.assertEqual(result['sha256'], previous.EXPECTED['x64']['sha256'])
        self.assertEqual(config['windowsPreviousRelease'], original)
        self.assertEqual(config['windowsPreviousRelease']['run'], 47746024564)
        with self.assertRaisesRegex(ValueError, 'x64'):
            previous.resolve(config, 'x86', transfer)

    def test_transfer_rejects_missing_receipt_wrong_origin_or_invented_approval(self):
        for key, value in (
            ('completed', False), ('bytesChanged', True), ('transferRun', None), ('transferRun', True),
            ('transferAttempt', 0), ('artifactId', None), ('artifactSha256', 'invalid'),
            ('repository', previous.ORIGIN_REPOSITORY), ('sourceRun', 1),
            ('sha256', '0' * 64), ('sourceCommit', '0' * 40),
            ('filename', 'SchoolSetup-731-x86.exe'), ('branch', 'another/branch'),
            ('workflowPath', '.github/workflows/another.yml'), ('encryptedRequestGitBlob', None),
        ):
            with self.subTest(key=key, value=value):
                transfer = self.transfer_fixture()
                transfer[key] = value
                with self.assertRaises(ValueError):
                    previous.resolve(self.transferred_config(), 'x64', transfer)
        config = self.transferred_config()
        config['windowsBase']['transferRun'] += 1
        with self.assertRaises(ValueError):
            previous.resolve(config, 'x64', self.transfer_fixture())
        transfer = self.transfer_fixture()
        transfer['temporaryUrl'] = 'never-permitted-in-public-pin'
        with self.assertRaises(ValueError):
            previous.checked_transfer(transfer)

    def test_transfer_metadata_requires_success_same_run_and_unexpired_exact_artifact(self):
        pin = self.transfer_fixture()
        run = dict(id=pin['transferRun'], run_attempt=1, head_sha=pin['transferCommit'],
                   head_branch=pin['branch'], path=pin['workflowPath'], event='push',
                   status='completed', conclusion='success')
        artifact = dict(id=pin['artifactId'], name=pin['artifactName'], expired=False,
                        digest='sha256:' + pin['artifactSha256'])
        artifacts = dict(total_count=1, artifacts=[artifact])
        previous.checked_transfer_metadata(pin, run, artifacts)
        for key, value in (('id', 1), ('run_attempt', 2), ('head_sha', '0' * 40),
                           ('head_branch', 'another'), ('path', 'another'), ('conclusion', 'failure')):
            bad = {**run, key: value}
            with self.assertRaises(ValueError):
                previous.checked_transfer_metadata(pin, bad, artifacts)
        for key, value in (('id', 1), ('expired', True), ('digest', 'sha256:' + '0' * 64)):
            bad = dict(total_count=1, artifacts=[{**artifact, key: value}])
            with self.assertRaises(ValueError):
                previous.checked_transfer_metadata(pin, run, bad)
        with self.assertRaises(ValueError):
            previous.checked_transfer_metadata(pin, run, dict(total_count=2, artifacts=[artifact]))

    def test_new_repository_cli_and_downloaded_receipt_keep_original_executable(self):
        f, pin = self.fixture, self.transfer_fixture()
        f.config = self.transferred_config()
        f.write_config()
        (f.root / '.github/windows725/windows-transfer732.json').write_text(json.dumps(pin))
        receipt = {key: value for key, value in pin.items() if key not in ('artifactId', 'artifactSha256')}
        path = f.root / 'WINDOWS_TRANSFER732.json'
        path.write_text(json.dumps(receipt))
        result = f.run_adapter('previous_inputs732.py', '--json-only', '--verify-receipt', str(path))
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(json.loads(result.stdout), previous.resolve(f.config, 'x64', pin))
        receipt['sha256'] = '0' * 64
        path.write_text(json.dumps(receipt))
        self.assertNotEqual(f.run_adapter('previous_inputs732.py', '--json-only', '--verify-receipt', str(path)).returncode, 0)

    def prepare_delivery(self, architecture='x64'):
        self.architecture = architecture
        f = self.fixture
        f.delivery_fixture()
        f.binary = f.binary.rename(f.delivery / f'SchoolSetup-732-{architecture}.exe')
        for filename in ('WINDOWS725_BUILD.json', 'DESKTOP725_UI.json', 'COMPILED_COMPONENTS725.json'):
            f.proofs[filename]['release'] = 732
        for filename in ('WINDOWS725_BUILD.json', 'DESKTOP725_UI.json'):
            f.proofs[filename]['architecture'] = architecture
        compiled = f.proofs['COMPILED_COMPONENTS725.json']
        compiled.update(displayVersion='13.10.540')
        compiled['client'].update(SchoolClientBuild='732', SchoolClientVersion='13.10.540')
        base = f.config['windowsBase'][architecture]['sha256']
        f.proofs['FULL_PACKAGE_BUILD462.json'].update(releaseNumber=732, clientVersion='13.10.540',
                                                    baseInstallerSha256=base)
        build = f.proofs['WINDOWS725_BUILD.json']
        build['baseInstallerSha256'] = base
        build['previousReleaseUpgrade'] = {
            **{key: previous.EXPECTED[key] for key in ('release', 'run', 'sourceCommit', 'applicationTree')},
            'installerSha256': previous.EXPECTED[architecture]['sha256'], 'architecture': architecture,
            'passed': True, 'allComponentsUpdated': True, 'idempotent': True,
            'serviceRemainsUnapproved': True, 'exactUnmanagedFilesPreserved': 12,
        }
        f.write_proofs()

    def split(self):
        f = self.fixture
        return f.run_adapter('split_delivery.py', '--directory', str(f.delivery),
                             '--architecture', self.architecture, '--source', 'a' * 40,
                             '--application-tree', f.config['applicationTree'], '--run', '42')

    def test_resolves_both_exact_delivered731_architectures(self):
        for architecture in ('x64', 'x86'):
            with self.subTest(architecture=architecture):
                result = previous.resolve(self.fixture.config, architecture)
                self.assertEqual(result['run'], 47746024564)
                self.assertEqual(result['name'], f'SchoolSetup-731-{architecture}')
                self.assertEqual(result['filename'], f'SchoolSetup-731-{architecture}.exe')
                self.assertEqual(result['sha256'], previous.EXPECTED[architecture]['sha256'])

    def test_rejects_changed_baseline_or_unreviewed_release_identity(self):
        cases = ('repository', 'run', 'source', 'tree', 'prior-release', 'hash', 'artifact', 'filename',
                 'same-version', 'future-version', 'bool-version', 'string-version', 'display', 'architecture')
        for kind in cases:
            with self.subTest(kind=kind):
                config = copy.deepcopy(self.fixture.config)
                pinned = config['windowsPreviousRelease']
                if kind == 'repository': config['repository'] = 'another/repository'
                if kind == 'run': pinned['run'] += 1
                if kind == 'source': pinned['sourceCommit'] = '0' * 40
                if kind == 'tree': pinned['applicationTree'] = '0' * 40
                if kind == 'prior-release': pinned['release'] = 730
                if kind == 'hash': pinned['x64']['sha256'] = '0' * 64
                if kind == 'artifact': pinned['x64']['artifactName'] = 'SchoolSetup-731-x86'
                if kind == 'filename': pinned['x64']['filename'] = 'SchoolSetup-731-x86.exe'
                if kind == 'same-version': config['versionCode'] = 731
                if kind == 'future-version': config['versionCode'] = 733
                if kind == 'bool-version': config['versionCode'] = True
                if kind == 'string-version': config['versionCode'] = '732'
                if kind == 'display': config['versionName'] = '13.10.539'
                with self.assertRaises(ValueError):
                    previous.resolve(config, 'arm64' if kind == 'architecture' else 'x64')

    def test_cli_uses_the_same_pin_with_and_without_workflow_output(self):
        f = self.fixture
        for architecture in ('x64', 'x86'):
            f.env['SCHOOL_ARCH'] = architecture
            result = f.run_adapter('previous_inputs732.py', '--json-only')
            self.assertEqual(result.returncode, 0, result.stderr)
            self.assertEqual(json.loads(result.stdout), previous.resolve(f.config, architecture))
        self.assertFalse(f.output.exists(), 'Builder validation must not append unrelated step outputs')
        result = f.run_adapter('previous_inputs732.py')
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertIn('run=47746024564\nname=SchoolSetup-731-x86\n', f.output.read_text())

    def assert_bound_delivery(self, architecture):
        self.prepare_delivery(architecture)
        f = self.fixture
        result = self.split()
        self.assertEqual(result.returncode, 0, result.stderr)
        receipt = json.loads((f.delivery / 'WINDOWS725_DELIVERY.json').read_text())
        self.assertEqual(receipt['release'], 732)
        self.assertEqual(receipt['displayVersion'], '13.10.540')
        self.assertEqual(receipt['architecture'], architecture)
        self.assertEqual(receipt['previousReleaseUpgrade'], f.proofs['WINDOWS725_BUILD.json']['previousReleaseUpgrade'])
        self.assertEqual(receipt['previousReleaseUpgrade']['release'], 731)
        self.assertEqual(receipt['sha256'], f.sha)
        self.assertEqual((f.delivery / f'Parts/SchoolSetup-732-{architecture}.exe.part00').read_bytes(), f.binary.read_bytes())

    def test_delivery_binds_exact731_upgrade_and_x64_bytes(self):
        self.assert_bound_delivery('x64')

    def test_delivery_binds_exact731_upgrade_and_x86_bytes(self):
        self.assert_bound_delivery('x86')

    def test_no_parts_when_upgrade_proof_is_missing_wrong_or_incomplete(self):
        self.prepare_delivery()
        f = self.fixture
        good = copy.deepcopy(f.proofs)
        cases = ('absent', 'failed', 'old-release', 'old-run', 'wrong-source', 'wrong-tree', 'wrong-exe',
                 'wrong-architecture', 'not-all-components', 'non-idempotent', 'service-approved', 'no-preservation')
        for kind in cases:
            with self.subTest(kind=kind):
                f.proofs = copy.deepcopy(good)
                proof = f.proofs['WINDOWS725_BUILD.json']['previousReleaseUpgrade']
                if kind == 'absent': del f.proofs['WINDOWS725_BUILD.json']['previousReleaseUpgrade']
                if kind == 'failed': proof['passed'] = False
                if kind == 'old-release': proof['release'] = 730
                if kind == 'old-run': proof['run'] -= 1
                if kind == 'wrong-source': proof['sourceCommit'] = '0' * 40
                if kind == 'wrong-tree': proof['applicationTree'] = '0' * 40
                if kind == 'wrong-exe': proof['installerSha256'] = '0' * 64
                if kind == 'wrong-architecture': proof['architecture'] = 'x86'
                if kind == 'not-all-components': proof['allComponentsUpdated'] = False
                if kind == 'non-idempotent': proof['idempotent'] = False
                if kind == 'service-approved': proof['serviceRemainsUnapproved'] = False
                if kind == 'no-preservation': proof['exactUnmanagedFilesPreserved'] = 0
                f.write_proofs()
                self.assertNotEqual(self.split().returncode, 0)
                self.assertFalse((f.delivery / 'Parts').exists())

    def test_matching_but_unreviewed_config_and_proof_cannot_replace_original731(self):
        self.prepare_delivery()
        f = self.fixture
        good_config, good_proofs = copy.deepcopy(f.config), copy.deepcopy(f.proofs)
        for kind in ('run', 'sourceCommit', 'applicationTree', 'sha256'):
            with self.subTest(kind=kind):
                f.config, f.proofs = copy.deepcopy(good_config), copy.deepcopy(good_proofs)
                pinned = f.config['windowsPreviousRelease']
                proof = f.proofs['WINDOWS725_BUILD.json']['previousReleaseUpgrade']
                if kind == 'sha256': pinned['x64'][kind] = proof['installerSha256'] = '0' * 64
                else: pinned[kind] = proof[kind] = pinned[kind] + 1 if kind == 'run' else '0' * 40
                f.write_config()
                f.write_proofs()
                self.assertNotEqual(self.split().returncode, 0)
                self.assertFalse((f.delivery / 'Parts').exists())


if __name__ == '__main__':
    unittest.main()
