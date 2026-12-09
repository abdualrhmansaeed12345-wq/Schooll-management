#!/usr/bin/env python3
"""Require consistent reviewed native/server versions without compiling a fake APK."""
import ast
import importlib.util
import json
import os
from pathlib import Path
import runpy
import sys
import tempfile
import unittest
from unittest.mock import patch

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))


def load(name, filename):
    spec = importlib.util.spec_from_file_location(name, HERE / filename)
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


gate = load('first_download_release730', 'first-download725.py')
builder = load('sync_release730', 'build-sync725.py')


class ReleaseIdentityTests(unittest.TestCase):
    def release_sources(self, code, version):
        config_path = HERE / 'inputs.json'
        config = json.loads(config_path.read_text(encoding='utf-8'))
        config.update(versionCode=code, versionName=version)
        original_read = Path.read_text

        def reviewed_inputs(path, *args, **kwargs):
            if path == config_path:
                return json.dumps(config)
            return original_read(path, *args, **kwargs)

        with patch.object(Path, 'read_text', reviewed_inputs):
            return tuple(gate.adapted(name)[0] for name in
                         ('prepare-first-download724.py', 'run-first-download724.py'))

    def test_arabic_sources_and_generated_files_survive_windows_default_encoding(self):
        original_open = Path.open

        def windows_default_open(path, mode='r', buffering=-1, encoding=None,
                                 errors=None, newline=None):
            if 'b' not in mode and encoding in (None, 'locale'):
                encoding = 'cp1252'
            return original_open(path, mode, buffering, encoding, errors, newline)

        expected_prepare, _ = gate.adapted('prepare-first-download724.py')
        expected_runner, _ = gate.adapted('run-first-download724.py')
        expected_seed, _ = gate.adapted_seed()
        with tempfile.TemporaryDirectory() as temporary:
            root = Path(temporary)
            sample = root / 'arabic.py'
            sample.write_bytes('# ملف مدرسة\n'.encode('utf-8'))
            expected_packager, _ = builder.prepare_packager(root / 'utf8', 731, '13.10.539')
            with patch.object(Path, 'open', windows_default_open):
                # Exercise actual decoding, including byte0x81 that Windows
                # cp1252 rejects. Explicit UTF-8 must preserve Arabic bytes.
                with self.assertRaises(UnicodeDecodeError):
                    sample.read_text()
                prepared, _ = gate.adapted('prepare-first-download724.py')
                runner, _ = gate.adapted('run-first-download724.py')
                seed, _ = gate.adapted_seed()
                packager, _ = builder.prepare_packager(root / 'windows', 731, '13.10.539')
            self.assertEqual(prepared, expected_prepare)
            self.assertEqual(runner, expected_runner)
            self.assertEqual(seed, expected_seed)
            self.assertEqual(packager.read_bytes(), expected_packager.read_bytes())
            self.assertEqual((packager.parent / 'school-sync-731.sh.in').read_bytes(),
                             (expected_packager.parent / 'school-sync-731.sh.in').read_bytes())

    def test_production_apk_and_server_gate_use_current_reviewed_release(self):
        config = json.loads((HERE / 'inputs.json').read_text(encoding='utf-8'))
        code, version = config['versionCode'], config['versionName']
        prepared, _ = gate.adapted('prepare-first-download724.py')
        runner, _ = gate.adapted('run-first-download724.py')
        self.assertIn(f'report["versionCode"] == {code} and report["versionName"] == "{version}"', prepared)
        self.assertIn(f"versionCode='{code}' versionName='{version}'", prepared)
        self.assertIn(f'placeholder-{code}.apk.tmp', prepared)
        self.assertIn(f'SYNC{code}-PACKAGE-REPORT.json', prepared)
        self.assertIn(f'SchoolManagement.SyncApi-{code}-linux-x64-QA.zip', prepared)
        for source in (prepared, runner):
            self.assertIn(f'SchoolManagement-{code}-first-download-QA.apk', source)
            self.assertIn(f'"versionCode": {code}', source)
            compile(source, '<adapted-production-gate>', 'exec')
        self.assertIn('report["buildCommit"] == source and report["buildRun"] == build', prepared)
        self.assertIn('digest(inputs / name) == expected', prepared)
        self.assertIn('navigation_reopened730 = navigate730', runner)

    def test_packager_keeps_old_release_and_admits_exact_730_identity(self):
        with tempfile.TemporaryDirectory() as temporary:
            for code, version in ((725, '13.10.533'), (730, '13.10.538'), (731, '13.10.539'), (732, '13.10.540')):
                path, proof = builder.prepare_packager(Path(temporary) / str(code), code, version)
                with patch.dict(os.environ, {'SCHOOL_PACKAGE_RELEASE': str(code),
                                             'SCHOOL_RUNTIME_SOURCE_SHA': 'a' * 40}):
                    namespace = runpy.run_path(str(path), run_name='metadata_test')
                self.assertEqual(namespace['RELEASE'], str(code))
                self.assertEqual(namespace['VERSION'], version)
                self.assertEqual(namespace['NAME'], f'SchoolManagement.SyncApi-{code}-linux-x64')
                self.assertTrue((path.parent / f'school-sync-{code}.sh.in').is_file())
                self.assertFalse(proof['applicationOrServerSourceModified'])
                # Hashes, safe archive extraction and original corruption checks
                # stay in the untouched packager; this adapter changes metadata.
                self.assertEqual(proof['originalPackagerSha256'], builder.sha(
                    builder.SOURCE_ROOT / 'tools/update676/package_hosted676.py'))

    def test_unreviewed_or_mismatched_release_is_rejected(self):
        with tempfile.TemporaryDirectory() as temporary:
            for code, version in ((730, '13.10.533'), (725, '13.10.538'), (731, '13.10.538'),
                                  (732, '13.10.539'), (731, '13.10.540'), (732, '13.10.541'),
                                  (999, '13.10.807')):
                with self.subTest(code=code, version=version):
                    with self.assertRaisesRegex(ValueError, 'Unreviewed'):
                        builder.prepare_packager(Path(temporary) / str(code), code, version)

    def test_production_gate_keeps_previous_releases_and_admits_exact_732(self):
        for code, version in ((725, '13.10.533'), (730, '13.10.538'),
                              (731, '13.10.539'), (732, '13.10.540')):
            with self.subTest(code=code, version=version):
                prepared, runner = self.release_sources(code, version)
                self.assertIn(f'report["versionCode"] == {code} and report["versionName"] == "{version}"', prepared)
                self.assertIn(f"versionCode='{code}' versionName='{version}'", prepared)
                self.assertIn(f'placeholder-{code}.apk.tmp', prepared)
                self.assertIn(f'SYNC{code}-PACKAGE-REPORT.json', prepared)
                for source in (prepared, runner):
                    self.assertIn(f'SchoolManagement-{code}-first-download-QA.apk', source)
                    compile(source, '<reviewed-production-gate>', 'exec')

    def test_production_gate_rejects_previous_display_version_for_732(self):
        for code, version in ((732, '13.10.539'), (731, '13.10.540'),
                              (732, '13.10.541'), (733, '13.10.541')):
            with self.subTest(code=code, version=version):
                with self.assertRaisesRegex(ValueError, 'Unreviewed production APK'):
                    self.release_sources(code, version)

    def test_generated_upgrade_contract_accepts731_only_from731_and732(self):
        # Execute the generated packager's actual version-extension block on
        # public contract metadata. No runtime, database or service is created.
        with tempfile.TemporaryDirectory() as temporary:
            area = Path(temporary)
            for code, version in ((725, '13.10.533'), (730, '13.10.538'),
                                  (731, '13.10.539'), (732, '13.10.540')):
                with self.subTest(code=code):
                    path, _ = builder.prepare_packager(area / f'tooling-{code}', code, version)
                    with patch.dict(os.environ, {'SCHOOL_PACKAGE_RELEASE': str(code),
                                                 'SCHOOL_RUNTIME_SOURCE_SHA': 'a' * 40}):
                        namespace = runpy.run_path(str(path), run_name='upgrade_metadata_test')
                    tree = ast.parse(path.read_text(encoding='utf-8'))
                    blocks = [node for node in ast.walk(tree) if isinstance(node, ast.If)
                              and ast.unparse(node.test) == "RELEASE != '676'"]
                    self.assertEqual(len(blocks), 1)
                    package = area / f'package-{code}'
                    deploy = package / 'deploy'
                    deploy.mkdir(parents=True)
                    (package / 'SchoolSync-Install.sh').write_text('School Management 676\n')
                    (deploy / 'install-ubuntu.sh').write_text('"$root"/app/Sql/00[1-7]_*.sql\n')
                    contract = deploy / 'hosted_contract494.py'
                    contract.write_text('PACKAGE_NAME = "SchoolManagement.SyncApi-676-linux-x64"\n'
                                        'VERSIONS = ("675", "676")\n'
                                        'PACKAGES = ("SchoolManagement.SyncApi-675-linux-x64", PACKAGE_NAME)\n')
                    namespace.update(root=package, dep=deploy)
                    exec(compile(ast.Module(body=blocks, type_ignores=[]), str(path), 'exec'), namespace)
                    accepted = runpy.run_path(str(contract), run_name='contract_metadata_test')
                    self.assertTrue({'675', '676', '680', '720', '723'} <= set(accepted['VERSIONS']))
                    for release in (725, 730, 731, 732, 733):
                        self.assertEqual(str(release) in accepted['VERSIONS'], release <= code)
                        self.assertEqual(f'SchoolManagement.SyncApi-{release}-linux-x64' in
                                         accepted['PACKAGES'], release <= code)


if __name__ == '__main__':
    unittest.main(verbosity=2)
