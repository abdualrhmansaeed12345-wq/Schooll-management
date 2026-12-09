import argparse
import hashlib
import importlib.util
import io
import json
from pathlib import Path
import struct
import tempfile
import unittest
import zipfile

spec = importlib.util.spec_from_file_location('windows510', Path(__file__).resolve().parents[1] / 'windows510.py')
w = importlib.util.module_from_spec(spec)
spec.loader.exec_module(w)


class WindowsPackageGates(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.root = Path(self.temp.name)

    def tearDown(self):
        self.temp.cleanup()

    def source(self):
        source = self.root / 'source'; source.mkdir()
        cloud = self.root / 'cloud'; cloud.mkdir(); (cloud / w.APP).write_bytes(b'SYNTHETIC_COMPILED_DLL')
        project = source / 'SchoolManagement.Mobile.csproj'
        project.write_text('<Project><PropertyGroup><ApplicationId>com.alhumairi.schoolmanagement</ApplicationId>'
                           '<ApplicationVersion>510</ApplicationVersion><ApplicationDisplayVersion>13.10.318</ApplicationDisplayVersion></PropertyGroup></Project>')
        rows = [{'path': project.name, 'bytes': project.stat().st_size, 'sha256': w.sha(project)}]
        aggregate = hashlib.sha256(json.dumps(rows, sort_keys=True, separators=(',', ':')).encode()).hexdigest()
        manifest = {'release': 510, 'version': '13.10.318', 'files': rows, 'input_count': 1, 'source_aggregate_sha256': aggregate}
        mp = self.root / 'source-manifest.json'; mp.write_text(json.dumps(manifest))
        report = {'final_release': 510, 'client_version': '13.10.318', 'source_commit': 'a' * 40,
                  'source_aggregate_sha256': aggregate, 'generic_client': True, 'signing_key_accessed': False,
                  'local_spreadsheets_uploaded': False, 'node_tests_passed': True, 'chromium_tests_passed': True,
                  'client_dll_sha256': w.sha(cloud / w.APP)}
        bp = self.root / 'build-report.json'; bp.write_text(json.dumps(report))
        return argparse.Namespace(source=source, source_manifest=mp, build_report=bp, cloud_client=cloud, source_commit='a' * 40)

    def archive(self, mutation=None):
        entries = {'Client/entry-' + str(i): b'synthetic' for i in range(101)}
        manifest = {n: hashlib.sha256(v).hexdigest() for n, v in entries.items()}
        if mutation: mutation(entries, manifest)
        buf = io.BytesIO()
        with zipfile.ZipFile(buf, 'w') as z:
            for n, value in entries.items(): z.writestr(n, value)
            z.writestr('payload-manifest.json', json.dumps(manifest))
        p = self.root / 'synthetic.exe'; payload = buf.getvalue()
        p.write_bytes(b'MZ-SYNTHETIC-NOT-EXECUTABLE' + payload + struct.pack('<q', len(payload)) + w.FOOTER)
        return p

    def test_exact_source_and_cloud_binding(self):
        self.assertEqual(w.source_gate(self.source())[0]['final_release'], 510)

    def test_changed_compiled_source_refused(self):
        args = self.source(); (args.source / 'SchoolManagement.Mobile.csproj').write_text('changed')
        with self.assertRaisesRegex(ValueError, 'Source changed'): w.source_gate(args)

    def test_wrong_commit_refused(self):
        args = self.source(); args.source_commit = 'b' * 40
        with self.assertRaisesRegex(ValueError, 'provenance'): w.source_gate(args)

    def test_false_browser_gate_refused(self):
        args = self.source(); r = w.json_read(args.build_report); r['chromium_tests_passed'] = False
        args.build_report.write_text(json.dumps(r))
        with self.assertRaisesRegex(ValueError, 'provenance'): w.source_gate(args)

    def test_modified_cloud_dll_refused(self):
        args = self.source(); (args.cloud_client / w.APP).write_bytes(b'modified')
        with self.assertRaisesRegex(ValueError, 'Cloud client DLL'): w.source_gate(args)

    def test_manifest_aggregate_not_trusted(self):
        args = self.source(); r = w.json_read(args.source_manifest); r['source_aggregate_sha256'] = '0' * 64
        args.source_manifest.write_text(json.dumps(r))
        with self.assertRaisesRegex(ValueError, 'aggregate'): w.source_gate(args)

    def test_linked_path_refused(self):
        p = self.root / 'target'; p.write_bytes(b'original'); link = self.root / 'link'; link.symlink_to(p)
        with self.assertRaisesRegex(ValueError, 'Linked'): w.sha(link)

    def test_runtime_case_collision_refused(self):
        (self.root / 'A.dll').write_bytes(b'a'); (self.root / 'a.dll').write_bytes(b'b')
        with self.assertRaisesRegex(ValueError, 'colliding'): w.files(self.root)

    def test_private_runtime_file_refused(self):
        (self.root / 'school.sqlite').write_bytes(b'synthetic')
        with self.assertRaisesRegex(ValueError, 'Private'): w.files(self.root)

    def test_existing_report_never_overwritten(self):
        p = self.root / 'report.json'; p.write_text('original')
        with self.assertRaises(FileExistsError): w.json_new(p, {'modified': True})
        self.assertEqual(p.read_text(), 'original')

    def test_complete_synthetic_installer_validates(self):
        z, manifest, layout = w.installer(self.archive()); z.close()
        self.assertEqual(len(manifest), 101); self.assertGreater(layout['headerBytes'], 0)

    def test_installer_entry_mismatch_refused(self):
        p = self.archive(lambda e, m: e.update({'Client/entry-0': b'changed'}))
        with self.assertRaisesRegex(ValueError, 'Damaged'): w.installer(p)

    def test_installer_unmanifested_entry_refused(self):
        p = self.archive(lambda e, m: e.update({'Client/unlisted': b'synthetic'}))
        with self.assertRaisesRegex(ValueError, 'Incomplete'): w.installer(p)

    def test_unsafe_archive_path_refused(self):
        p = self.archive(lambda e, m: e.update({'../escape': b'synthetic'}))
        with self.assertRaisesRegex(ValueError, 'Unsafe'): w.installer(p)

    def test_installer_footer_refused(self):
        p = self.archive(); p.write_bytes(p.read_bytes()[:-1] + b'?')
        with self.assertRaisesRegex(ValueError, 'footer'): w.installer(p)


if __name__ == '__main__':
    unittest.main()
