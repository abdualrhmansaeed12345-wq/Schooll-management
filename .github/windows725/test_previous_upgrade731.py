"""Require original730 bytes and completed upgrade evidence before731 delivery."""
import copy
import importlib.util
import json
from pathlib import Path
import re
import unittest


HERE = Path(__file__).resolve().parent


def load(name, filename):
    spec = importlib.util.spec_from_file_location(name, HERE / filename)
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


previous = load('previous731', 'previous_inputs731.py')
historical = load('historical730', 'test_release730_adapters.py')


class PreviousUpgradeFixture731(unittest.TestCase):
    def setUp(self):
        self.builder = (HERE / 'build.ps1').read_text(encoding='utf-8')
        config = json.loads((HERE.parent / 'school725/inputs.json').read_text(encoding='utf-8'))
        self.app = historical.ROOT / config['applicationPath']
        self.body = self.builder.split('\nfunction VerifyPreviousReleaseUpgrade {\n', 1)[1].split('\n}\n', 1)[0]

    def test_fixture_schools_satisfy_production_service_and_host_rules(self):
        fixtures = re.findall(r"PreparePending725\s+\$\w+\s+'([^']+)'\s+('[^']+'|\$previousLabel)", self.builder)
        self.assertEqual({label for _, label in fixtures}, {"'baseline722'", '$previousLabel', "'fresh725'"})
        self.assertEqual(len({school for school, _ in fixtures}), len(fixtures), 'Each pending school must have a distinct service.')
        source = (self.app / 'Tools/SchoolSetup/SetupHostCompatibility722.cs').read_text(encoding='utf-8')
        service_pattern = re.search(r'IsServiceName\(string name\) => Regex\.IsMatch\(name, @"([^"]+)"', source).group(1)
        # This rule uses an ASCII character class and a .NET absolute end anchor.
        # Python's equivalent is \Z; read the production rule instead of copying it.
        self.assertTrue(service_pattern.endswith(r'\z'))
        service_rule = re.compile(service_pattern[:-2] + r'\Z')
        runtime = (self.app / 'Tools/SchoolSetup/Runtime.ps1').read_text(encoding='utf-8-sig')
        runtime_rule = re.compile(re.search(r"\$SchoolId -cnotmatch '([^']+)'", runtime).group(1))
        initializer = (self.app / 'Deployment/Hybrid435/Initialize-LocalSchool435.ps1').read_text(encoding='utf-8-sig')
        initialize_rule = re.compile(re.search(r"\[ValidatePattern\('([^']+)'\)\]\[string\]\$SchoolId", initializer).group(1))
        for school, label in fixtures:
            with self.subTest(fixture=label):
                self.assertIsNotNone(service_rule.fullmatch('IntegratedSchool-' + school))
                self.assertIsNotNone(runtime_rule.fullmatch(school))
                self.assertIsNotNone(initialize_rule.fullmatch(school))
        for invalid in ('SCH-UPTEST731', 'SCH-UPTEST730', 'SCH-ABC'):
            with self.subTest(rejected=invalid):
                self.assertIsNone(service_rule.fullmatch('IntegratedSchool-' + invalid))
                self.assertIsNone(runtime_rule.fullmatch(invalid))
                self.assertIsNone(initialize_rule.fullmatch(invalid))
        self.assertIsNone(service_rule.fullmatch('IntegratedSchool-SCH-PRVTEST\n'))

    def test_previous_fixture_uses_one_owned_identity_through_cleanup(self):
        school = re.search(r"PreparePending725 \$directory '([^']+)' \$previousLabel", self.body).group(1)
        service = 'IntegratedSchool-' + school
        inspections = re.findall(r"@\('--setup-service-info','([^']+)'\)", self.body)
        self.assertEqual(inspections, [service, service], 'Post-upgrade and post-cleanup checks must inspect the prepared service.')
        self.assertEqual(re.findall(r"@\('delete','([^']+)'\)", self.body), [service])
        self.assertEqual(re.findall(r"--service (SCH-[^']+)'", self.body), [school])
        # The old baseline is removed before this fixture, and this fixture's
        # absence is confirmed before the fresh school's preparation begins.
        call = self.builder.index('\n VerifyPreviousReleaseUpgrade\n')
        self.assertLess(self.builder.index("'upgraded-service-removal-confirmed'"), call)
        self.assertLess(call, self.builder.index("PreparePending725 $fresh"))
        self.assertLess(self.body.index("'delete',"), self.body.index("'-service-removal-confirmed'"))
        self.assertIn("Check725 (!$removed.Exists)", self.body)


class PreviousUpgrade731(unittest.TestCase):
    def setUp(self):
        self.fixture = historical.ReleaseAdapters730()
        self.fixture.setUp()
        self.addCleanup(self.fixture.tearDown)
        f = self.fixture
        # This fixture verifies the historical731 delivery and its original730
        # predecessor; relocating the current732 build does not relocate them.
        f.config.update(repository='abdu2053lrahman-a11y/School-managment',
                        versionCode=731, versionName='13.10.539',
                        windowsPreviousRelease=copy.deepcopy(previous.EXPECTED))
        f.write_config()

    def prepare_delivery(self):
        f = self.fixture
        f.delivery_fixture()
        f.binary = f.binary.rename(f.delivery / 'SchoolSetup-731-x64.exe')
        for filename in ('WINDOWS725_BUILD.json', 'DESKTOP725_UI.json', 'COMPILED_COMPONENTS725.json'):
            f.proofs[filename]['release'] = 731
        compiled = f.proofs['COMPILED_COMPONENTS725.json']
        compiled.update(displayVersion='13.10.539')
        compiled['client'].update(SchoolClientBuild='731', SchoolClientVersion='13.10.539')
        f.proofs['FULL_PACKAGE_BUILD462.json'].update(releaseNumber=731, clientVersion='13.10.539')
        f.proofs['WINDOWS725_BUILD.json']['previousReleaseUpgrade'] = {
            **{key: previous.EXPECTED[key] for key in ('release', 'run', 'sourceCommit', 'applicationTree')},
            'installerSha256': previous.EXPECTED['x64']['sha256'], 'architecture': 'x64',
            'passed': True, 'allComponentsUpdated': True, 'idempotent': True,
            'serviceRemainsUnapproved': True, 'exactUnmanagedFilesPreserved': 12,
        }
        f.write_proofs()

    def test_resolves_exact_both_original_architectures(self):
        for arch in ('x64', 'x86'):
            result = previous.resolve(self.fixture.config, arch)
            self.assertEqual(result['run'], 47714385512)
            self.assertEqual(result['filename'], 'SchoolSetup-730-' + arch + '.exe')
            self.assertEqual(result['sha256'], previous.EXPECTED[arch]['sha256'])

    def test_rejects_changed_original_provenance_and_non_increasing_version(self):
        for kind in ('repository', 'run', 'hash', 'source', 'old-version', 'bool-version', 'architecture'):
            with self.subTest(kind=kind):
                config = copy.deepcopy(self.fixture.config)
                if kind == 'repository': config['repository'] = 'another/repository'
                if kind == 'run': config['windowsPreviousRelease']['run'] += 1
                if kind == 'hash': config['windowsPreviousRelease']['x64']['sha256'] = '0' * 64
                if kind == 'source': config['windowsPreviousRelease']['sourceCommit'] = '0' * 40
                if kind == 'old-version': config['versionCode'] = 730
                if kind == 'bool-version': config['versionCode'] = True
                with self.assertRaises(ValueError):
                    previous.resolve(config, 'arm64' if kind == 'architecture' else 'x64')

    def test_current_delivery_binds_successful730_upgrade(self):
        self.prepare_delivery()
        f = self.fixture
        result = f.split()
        self.assertEqual(result.returncode, 0, result.stderr)
        receipt = json.loads((f.delivery / 'WINDOWS725_DELIVERY.json').read_text())
        self.assertEqual(receipt['release'], 731)
        self.assertEqual(receipt['previousReleaseUpgrade'], f.proofs['WINDOWS725_BUILD.json']['previousReleaseUpgrade'])
        self.assertEqual((f.delivery / 'Parts/SchoolSetup-731-x64.exe.part00').read_bytes(), f.binary.read_bytes())

    def test_no_delivery_parts_when730_upgrade_evidence_is_absent_or_wrong(self):
        self.prepare_delivery()
        f = self.fixture
        good = copy.deepcopy(f.proofs)
        for kind in ('absent', 'failed', 'old-run', 'wrong-source', 'wrong-exe', 'wrong-architecture',
                     'not-all-components', 'non-idempotent', 'service-approved', 'no-preservation'):
            with self.subTest(kind=kind):
                f.proofs = copy.deepcopy(good)
                proof = f.proofs['WINDOWS725_BUILD.json']['previousReleaseUpgrade']
                if kind == 'absent': del f.proofs['WINDOWS725_BUILD.json']['previousReleaseUpgrade']
                if kind == 'failed': proof['passed'] = False
                if kind == 'old-run': proof['run'] -= 1
                if kind == 'wrong-source': proof['sourceCommit'] = '0' * 40
                if kind == 'wrong-exe': proof['installerSha256'] = '0' * 64
                if kind == 'wrong-architecture': proof['architecture'] = 'x86'
                if kind == 'not-all-components': proof['allComponentsUpdated'] = False
                if kind == 'non-idempotent': proof['idempotent'] = False
                if kind == 'service-approved': proof['serviceRemainsUnapproved'] = False
                if kind == 'no-preservation': proof['exactUnmanagedFilesPreserved'] = 0
                f.write_proofs()
                self.assertNotEqual(f.split().returncode, 0)
                self.assertFalse((f.delivery / 'Parts').exists())


if __name__ == '__main__':
    unittest.main()
