import hashlib
import importlib.util
import json
import os
from pathlib import Path
import subprocess
import tempfile
import unittest
from unittest.mock import patch
import xml.etree.ElementTree as ET
from zipfile import ZipFile, ZIP_DEFLATED, ZIP_STORED

HERE = Path(__file__).resolve().parent
spec = importlib.util.spec_from_file_location('startup_probe737', HERE / 'startup-probe737.py')
probe = importlib.util.module_from_spec(spec)
spec.loader.exec_module(probe)

class StartupDiagnostic737(unittest.TestCase):
    def test_instrumentation_min_sdk_supports_the_retained_v2_v3_only_signature(self):
        manifest = ET.fromstring(probe.instrumentation_manifest())
        android = '{http://schemas.android.com/apk/res/android}'
        sdk = manifest.find('uses-sdk')
        self.assertEqual(int(sdk.get(android + 'minSdkVersion')), 24)
        self.assertEqual(int(sdk.get(android + 'targetSdkVersion')), 35)
        self.assertEqual(manifest.find('instrumentation').get(android + 'targetPackage'), probe.PACKAGE)
        self.assertEqual(manifest.find('application').get(android + 'testOnly'), 'true')

    def test_failing_tool_detail_is_bounded_and_redacts_environment_secrets(self):
        secret = 'disposable-secret-that-must-not-leak'
        detail = ('x' * 2500 + '\nDOES NOT VERIFY\n' + secret + '\n' + str(probe.PRIVATE) +
                  '/instrumentation737.apk\nhttps://example.invalid/private?signature=secret\n').encode()
        result = subprocess.CompletedProcess(['apksigner', 'verify'], 1, b'', detail)
        with patch.object(probe.subprocess, 'run', return_value=result):
            with self.assertRaisesRegex(RuntimeError, 'command-failed-apksigner-verify') as caught:
                probe.host('/sdk/build-tools/apksigner', 'verify', env={'SCHOOL737_QA_PASS': secret})
        command = caught.exception.command737
        self.assertEqual((command['tool'], command['operation'], command['exitCode']), ('apksigner', 'verify', 1))
        self.assertLessEqual(len(command['stderrTail']), 2400)
        self.assertIn('DOES NOT VERIFY', command['stderrTail'])
        self.assertIn('[redacted]', command['stderrTail'])
        self.assertNotIn(secret, command['stderrTail'])
        self.assertNotIn(str(probe.PRIVATE), command['stderrTail'])
        self.assertNotIn('https://', command['stderrTail'])

    def inputs(self, directory):
        config = {'applicationTree': probe.APP_TREE, 'versionCode': 737}
        request = {'synthetic': 'public-digest-only'}
        for name in probe.INPUT_FILES - {'ANDROID_SIGNING_INPUT_REPORT.json', 'SHA256SUMS.txt'}:
            (directory / name).write_bytes(name.encode())
        (directory / 'SOURCE_COMMIT.txt').write_text(probe.SOURCE + '\n')
        (directory / 'app-tree.txt').write_text(probe.APP_TREE + '\n')
        (directory / 'BUILD_INPUTS.json').write_text(json.dumps(config))
        (directory / 'request737.json').write_text(json.dumps(request))
        (directory / 'manifest.txt').write_text("package: name='com.alhumairi.schoolmanagement' versionCode='737' versionName='13.10.545' platformBuildVersionName='16'\n")
        files = {name: probe.sha(directory / name) for name in probe.INPUT_FILES - {'ANDROID_SIGNING_INPUT_REPORT.json', 'SHA256SUMS.txt'}}
        (directory / 'SHA256SUMS.txt').write_text(''.join(value + '  ' + name + '\n' for name, value in sorted(files.items())))
        files['SHA256SUMS.txt'] = probe.sha(directory / 'SHA256SUMS.txt')
        report = {'format': 1, 'applicationId': probe.PACKAGE, 'repository': probe.REPO,
                  'buildCommit': probe.SOURCE, 'buildRun': probe.RUN, 'buildRef': 'refs/heads/build/test737',
                  'applicationTree': probe.APP_TREE, 'versionCode': 737, 'versionName': '13.10.545',
                  'expectedOwnerCertificateSha256': probe.OWNER_CERT, 'ownerPrivateKeyUsed': False,
                  'deliverySigned': False, 'request': request, 'files': files}
        return config, report

    def test_exact_compiled_subject_is_independent_of_new_harness_commit(self):
        self.assertEqual(probe.RUN, 48452493941)
        self.assertEqual(probe.ARTIFACT, 16358516260)
        self.assertEqual(probe.SOURCE, '10811ca78693be203098e1eec46e62beb5a3281f')
        self.assertEqual(probe.ARCHIVE_SHA, 'fc9edb39cab63047e32e72205b2258fff71a938c1acc1e110658254e949e8005')
        with tempfile.TemporaryDirectory() as temporary:
            path = Path(temporary); config, report = self.inputs(path)
            probe.check_report(report, path, config, 'build/test737')
            for key, value in [('buildCommit', 'a' * 40), ('buildRun', probe.RUN + 1),
                               ('applicationTree', 'b' * 40), ('deliverySigned', True)]:
                with self.subTest(key=key), self.assertRaises(RuntimeError):
                    probe.check_report({**report, key: value}, path, config, 'build/test737')

    def test_changed_payload_or_missing_hash_is_rejected_before_qa_signing(self):
        with tempfile.TemporaryDirectory() as temporary:
            path = Path(temporary); config, report = self.inputs(path)
            changed = {**report, 'files': dict(report['files'])}
            changed['files'].pop('placeholder-737.apk.tmp')
            with self.assertRaisesRegex(RuntimeError, 'input-file-manifest-mismatch'):
                probe.check_report(changed, path, config)
            (path / 'placeholder-737.apk.tmp').write_bytes(b'changed compiled bytes')
            with self.assertRaisesRegex(RuntimeError, 'input-hash-mismatch'):
                probe.check_report(report, path, config)

    def test_checksum_and_request_must_agree_with_the_input_report(self):
        with tempfile.TemporaryDirectory() as temporary:
            path = Path(temporary); config, report = self.inputs(path)
            (path / 'SHA256SUMS.txt').write_text('')
            report['files']['SHA256SUMS.txt'] = probe.sha(path / 'SHA256SUMS.txt')
            with self.assertRaisesRegex(RuntimeError, 'checksum-manifest-mismatch'):
                probe.check_report(report, path, config)

    def test_payload_comparison_covers_every_zip_entry_not_the_signature_container(self):
        with tempfile.TemporaryDirectory() as temporary:
            files = [Path(temporary) / name for name in ['before.apk', 'after.apk', 'changed.apk']]
            for index, file in enumerate(files):
                with ZipFile(file, 'w', compression=ZIP_STORED if index == 0 else ZIP_DEFLATED) as archive:
                    archive.writestr('AndroidManifest.xml', b'manifest')
                    archive.writestr('assets/real.bin', b'changed' if index == 2 else b'original')
            self.assertEqual(probe.payload(files[0]), probe.payload(files[1]))
            self.assertNotEqual(probe.payload(files[0]), probe.payload(files[2]))

    def test_cleanup_refuses_foreign_ownership_then_removes_only_owned_temporary_files(self):
        with tempfile.TemporaryDirectory() as temporary:
            private = Path(temporary) / 'private'; private.mkdir()
            with patch.object(probe, 'PRIVATE', private), patch.dict(probe.os.environ, {'GITHUB_RUN_ID': '77', 'GITHUB_RUN_ATTEMPT': '1'}):
                (private / 'ownership.json').write_text(json.dumps({'run': 'other', 'attempt': '1', 'source': probe.SOURCE}))
                with self.assertRaisesRegex(RuntimeError, 'unowned-private-cleanup'): probe.cleanup()
                self.assertTrue(private.exists())
                (private / 'ownership.json').write_text(json.dumps({'run': '77', 'attempt': '1', 'source': probe.SOURCE}))
                probe.cleanup(); self.assertFalse(private.exists())

    def test_observation_is_bounded_read_only_and_never_release_acceptance(self):
        java = (HERE / 'StartupProbe737.java').read_text()
        runner = (HERE / 'startup-probe737.py').read_text()
        workflow = (HERE.parent / 'workflows/school737-startup-probe.yml').read_text()
        self.assertIn('LIMIT_MS = 150000L', java)
        for field in ['generationEqual', 'expectedGenerationAvailable', 'readyState', 'headLength', 'bodyLength',
                      'nativeUrl', 'loginPanelPresent', 'entryState', 'javaScriptEnabled', 'scriptCount']:
            self.assertIn(field, java)
        for forbidden in ['.loadUrl(', '.loadData', '.reload(', 'SetWebContentsDebuggingEnabled',
                          'SchoolEntryPresentation731.ready(', 'localStorage.', 'document.write(', 'SchoolLogin.login(']:
            self.assertNotIn(forbidden, java)
        self.assertIn('report.put("acceptedRelease", false)', java)
        self.assertLess(java.index('save(report);', java.index('report.put("stage", "launching-activity")')), java.index('Activity activity = startActivitySync(intent);'))
        self.assertIn("'observationBudgetMs': 150000", runner)
        self.assertIn("'outerInstrumentationTimeoutMs': 180000", runner)
        self.assertNotIn("'acceptedRelease': True", runner)
        self.assertIn('one-disposable-emulator-required', runner)
        self.assertIn('fresh-emulator-package-required', runner)
        self.assertIn('application-payload-changed', runner)
        self.assertIn('instrumentation-signature-mismatch', runner)
        self.assertIn('ci/737-startup-probe-*', workflow)
        self.assertIn('startup-probe737/proof/', workflow)
        self.assertNotIn('startup-probe737/private/', workflow)
        self.assertNotIn('signing737-private', runner + workflow)
        self.assertNotIn('first-download725.py', runner + workflow)

    def test_sdk_setup_works_when_sdkmanager_is_not_on_path(self):
        workflow = (HERE.parent / 'workflows/school737-startup-probe.yml').read_text()
        preparation = workflow.split('      - name: Prepare the pinned compiled APK and separate instrumentation\n', 1)[1].split('      - name:', 1)[0]
        commands = '\n'.join(line[10:] for line in preparation.splitlines() if line.startswith('          '))
        with tempfile.TemporaryDirectory() as temporary:
            area = Path(temporary)
            manager = area / 'sdk/cmdline-tools/latest/bin/sdkmanager'
            manager.parent.mkdir(parents=True)
            manager.write_text('#!/bin/sh\nprintf "%s\\n" "$@" > "$SDK_ARGS737"\n')
            manager.chmod(0o700)
            binary = area / 'bin'; binary.mkdir()
            python = binary / 'python3'
            python.write_text('#!/bin/sh\nprintf "%s\\n" "$@" > "$PREPARE_ARGS737"\n')
            python.chmod(0o700)
            sdk_args = area / 'sdk-args'; prepare_args = area / 'prepare-args'
            env = dict(os.environ, ANDROID_HOME=str(area / 'sdk'), PATH=str(binary),
                       SDK_ARGS737=str(sdk_args), PREPARE_ARGS737=str(prepare_args))
            subprocess.run(['/bin/bash', '-e', '-c', commands], env=env, check=True)
            self.assertEqual(sdk_args.read_text().splitlines(), ['--install', 'platforms;android-35', 'build-tools;36.0.0'])
            self.assertEqual(prepare_args.read_text().splitlines(), ['-B', '.github/school737/startup-probe737.py', 'prepare'])
            manager.chmod(0o600); prepare_args.unlink()
            denied = subprocess.run(['/bin/bash', '-e', '-c', commands], env=env)
            self.assertNotEqual(denied.returncode, 0)
            self.assertFalse(prepare_args.exists())

if __name__ == '__main__': unittest.main()
