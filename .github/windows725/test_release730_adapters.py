"""Exercise the existing release adapters with730 input and strict refusal cases."""
import copy
import hashlib
import json
import os
from pathlib import Path
import shutil
import subprocess
import sys
import tempfile
import unittest


ROOT = Path(__file__).resolve().parents[2]


class ReleaseAdapters730(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.root = Path(self.temp.name)
        scripts = self.root / '.github/windows725'
        scripts.mkdir(parents=True)
        for name in ('base_inputs.py', 'split_delivery.py', 'previous_inputs731.py', 'previous_inputs732.py'):
            shutil.copy2(ROOT / '.github/windows725' / name, scripts / name)
        self.config = json.loads((ROOT / '.github/school725/inputs.json').read_text())
        # This historical fixture intentionally exercises the730 contract even
        # when the production build inputs advance to a later release.
        self.config.update(versionCode=730, versionName='13.10.538')
        self.config['windowsBase']['transferRun'] = 123456
        self.config_path = self.root / '.github/school725/inputs.json'
        self.config_path.parent.mkdir()
        self.write_config()
        self.output = self.root / 'output.txt'
        self.env = dict(os.environ, SCHOOL_ARCH='x64', GITHUB_OUTPUT=str(self.output))

    def tearDown(self):
        self.temp.cleanup()

    def write_config(self):
        self.config_path.write_text(json.dumps(self.config))

    def run_adapter(self, name, *args):
        return subprocess.run([sys.executable, str(self.root / '.github/windows725' / name), *args],
                              env=self.env, text=True, capture_output=True)

    def test_prerequisite_resolution_uses_new_pinned_run_for_both_architectures(self):
        self.assertEqual(self.config['versionCode'], 730)
        self.assertEqual(self.config['versionName'], '13.10.538')
        for arch in ('x64', 'x86'):
            with self.subTest(arch=arch):
                self.env['SCHOOL_ARCH'] = arch
                result = self.run_adapter('base_inputs.py')
                self.assertEqual(result.returncode, 0, result.stderr)
                evidence = json.loads(result.stdout)
                self.assertEqual(evidence['transferRun'], 123456)
                self.assertEqual(evidence['artifactName'], 'SchoolSetup-722-base-' + arch)
                self.assertEqual(evidence['expectedSha256'], self.config['windowsBase'][arch]['sha256'])
        self.assertIn('run=123456\nname=SchoolSetup-722-base-x86\n', self.output.read_text())

    def test_prerequisite_resolution_rejects_changed_hash_run_source_or_architecture(self):
        good = copy.deepcopy(self.config)
        for kind in ('hash', 'run', 'source', 'architecture'):
            with self.subTest(kind=kind):
                self.config = copy.deepcopy(good)
                self.env['SCHOOL_ARCH'] = 'arm64' if kind == 'architecture' else 'x64'
                if kind == 'hash':
                    self.config['windowsBase']['x64']['sha256'] = '0' * 64
                if kind == 'run':
                    self.config['windowsBase']['transferRun'] = 0
                if kind == 'source':
                    self.config['windowsBase']['sourceRun'] += 1
                self.write_config()
                self.assertNotEqual(self.run_adapter('base_inputs.py').returncode, 0)

    def delivery_fixture(self):
        self.delivery = self.root / 'delivery'
        reports = self.delivery / 'Reports'
        reports.mkdir(parents=True)
        self.binary = self.delivery / 'SchoolSetup-730-x64.exe'
        self.binary.write_bytes(b'Synthetic adapter fixture; not a distributable installer.\n')
        self.sha = hashlib.sha256(self.binary.read_bytes()).hexdigest()
        common = dict(completed=True, cleanupPassed=True, release=730,
                      applicationId='com.alhumairi.schoolmanagement', sourceCommit='a' * 40,
                      applicationTree=self.config['applicationTree'], buildRun='42', architecture='x64')
        compiled = dict(sourceCommit='a' * 40, actualCompiledMetadataVerified=True, release=730,
                        displayVersion='13.10.538', client=dict(SchoolClientBuild='730',
                        SchoolClientVersion='13.10.538', sha256='b' * 64))
        build = dict(common, checks=[dict(passed=True)], allComponentsRebuilt=True,
                     actualWindowsInstall=True, actualPendingSchoolPreparation=True,
                     actualBaselineToCurrentUpgrade=True, exactUnmanagedFilesPreserved=5,
                     exactPrerequisiteAndSqlFilesPreserved=5, compiledMetadata=compiled,
                     baseRun=47447804862, baseInstallerSha256=self.config['windowsBase']['x64']['sha256'],
                     candidateAuthenticode=dict(status='NotSigned'), limitations=['Synthetic adapter test only.'])
        ui = dict(common, clientSha256='b' * 64, phases=[dict(phase=phase, passed=True,
                  originalAdmissionControlReached=True, realSapp481Request=True,
                  exactProcessPathMatched=True, normalCloseCompleted=True) for phase in ('initial', 'cold')])
        package = dict(releaseNumber=730, clientVersion='13.10.538', prerequisitesRetained=True,
                       sqlUnchanged=True, genericClient=True, noInstalledSchoolRead=True,
                       sha256=self.sha, baseInstallerSha256=build['baseInstallerSha256'])
        self.proofs = {'WINDOWS725_BUILD.json': build, 'DESKTOP725_UI.json': ui,
                       'COMPILED_COMPONENTS725.json': compiled, 'FULL_PACKAGE_BUILD462.json': package}
        self.write_proofs()

    def write_proofs(self):
        for name, value in self.proofs.items():
            (self.delivery / 'Reports' / name).write_text(json.dumps(value))

    def split(self):
        return self.run_adapter('split_delivery.py', '--directory', str(self.delivery),
                                '--architecture', 'x64', '--source', 'a' * 40,
                                '--application-tree', self.config['applicationTree'], '--run', '42')

    def test_delivery_binds730_and_splits_exact_bytes(self):
        self.delivery_fixture()
        result = self.split()
        self.assertEqual(result.returncode, 0, result.stderr)
        receipt = json.loads((self.delivery / 'WINDOWS725_DELIVERY.json').read_text())
        self.assertEqual(receipt['release'], 730)
        self.assertEqual(receipt['displayVersion'], '13.10.538')
        self.assertEqual(receipt['filename'], 'SchoolSetup-730-x64.exe')
        self.assertEqual(receipt['sha256'], self.sha)
        self.assertEqual((self.delivery / 'Parts/SchoolSetup-730-x64.exe.part00').read_bytes(), self.binary.read_bytes())

    def test_delivery_refuses_stale_build_source_version_and_incomplete_ui(self):
        self.delivery_fixture()
        good = copy.deepcopy(self.proofs)
        for kind in ('old-version', 'source', 'failed-check', 'client-hash', 'cold-phase', 'package-hash'):
            with self.subTest(kind=kind):
                self.proofs = copy.deepcopy(good)
                if kind == 'old-version': self.proofs['WINDOWS725_BUILD.json']['release'] = 726
                if kind == 'source': self.proofs['WINDOWS725_BUILD.json']['sourceCommit'] = 'c' * 40
                if kind == 'failed-check': self.proofs['WINDOWS725_BUILD.json']['checks'][0]['passed'] = False
                if kind == 'client-hash': self.proofs['DESKTOP725_UI.json']['clientSha256'] = 'c' * 64
                if kind == 'cold-phase': self.proofs['DESKTOP725_UI.json']['phases'].pop()
                if kind == 'package-hash': self.proofs['FULL_PACKAGE_BUILD462.json']['sha256'] = '0' * 64
                self.write_proofs()
                self.assertNotEqual(self.split().returncode, 0)
                self.assertFalse((self.delivery / 'Parts').exists())


if __name__ == '__main__':
    unittest.main()
