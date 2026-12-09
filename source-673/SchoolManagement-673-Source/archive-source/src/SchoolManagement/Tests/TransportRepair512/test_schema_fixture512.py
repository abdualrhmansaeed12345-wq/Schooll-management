"""Boundary checks for optional hosted schema fixture provenance and immutability."""
import hashlib
import importlib.util
import json
from pathlib import Path
import tempfile
import unittest

spec = importlib.util.spec_from_file_location('transport_http512', Path(__file__).with_name('http512.py'))
http512 = importlib.util.module_from_spec(spec)
spec.loader.exec_module(http512)


class HostedSchemaFixture512(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory(prefix='schema-contract512-')
        self.addCleanup(self.temp.cleanup)
        self.root = Path(self.temp.name)
        self.source = self.root/'source/ServerV2/SchoolManagement.SyncApi'
        self.runtime = self.root/'published-runtime'
        self.runtime.mkdir()
        self.original = b'CREATE TABLE synthetic_fixture512 (id integer PRIMARY KEY);\n'
        self.source_file = self.source/http512.HOSTED_SCHEMA512
        self.source_file.parent.mkdir(parents=True)
        self.source_file.write_bytes(self.original)
        self.manifest = self.root/'source/ci/windows512-source-manifest.json'
        self.manifest.parent.mkdir()
        self.manifest.write_text(json.dumps({'release':512, 'files':[{
            'path':'ServerV2/SchoolManagement.SyncApi/'+http512.HOSTED_SCHEMA512,
            'bytes':len(self.original), 'sha256':hashlib.sha256(self.original).hexdigest(),
        }]}), encoding='utf-8')

    def install_runtime_copy(self, content):
        path = self.runtime/http512.HOSTED_SCHEMA512
        path.parent.mkdir()
        path.write_bytes(content)
        return path

    def test_absent_schema_needs_explicit_fixture_opt_in(self):
        with self.assertRaisesRegex(FileNotFoundError, 'explicit source-fixture opt-in'):
            http512.hosted_schema_input512(self.source, self.runtime)
        self.assertEqual(list(self.runtime.iterdir()), [])

    def test_explicit_absent_schema_records_frozen_provenance_without_runtime_write(self):
        content, proof = http512.hosted_schema_input512(self.source, self.runtime, True)
        self.assertEqual(content, self.original)
        self.assertEqual(proof['origin'], 'explicit-frozen-source-fixture')
        self.assertEqual(proof['path'], str(self.source_file.resolve()))
        self.assertEqual(proof['sha256'], hashlib.sha256(self.original).hexdigest())
        self.assertEqual(proof['sourceManifestSha256'], hashlib.sha256(self.manifest.read_bytes()).hexdigest())
        self.assertTrue(proof['explicitSourceFixtureOptIn'])
        self.assertFalse(proof['runtimeFilePresent'])
        self.assertFalse(proof['runtimeModified'])
        self.assertEqual(list(self.runtime.iterdir()), [])

    def test_present_mismatched_schema_is_never_replaced_by_the_source_fixture(self):
        original_runtime = b'-- mismatched optional runtime schema\n'
        path = self.install_runtime_copy(original_runtime)
        for opt_in in (False, True):
            with self.subTest(opt_in=opt_in):
                with self.assertRaisesRegex(ValueError, 'Published optional hosted schema differs'):
                    http512.hosted_schema_input512(self.source, self.runtime, opt_in)
                self.assertEqual(path.read_bytes(), original_runtime)

    def test_present_verified_runtime_is_selected_even_with_source_fixture_opt_in(self):
        path = self.install_runtime_copy(self.original)
        for opt_in in (False, True):
            with self.subTest(opt_in=opt_in):
                content, proof = http512.hosted_schema_input512(self.source, self.runtime, opt_in)
                self.assertEqual(content, self.original)
                self.assertEqual(proof['origin'], 'published-runtime')
                self.assertEqual(proof['path'], str(path.resolve()))
                self.assertTrue(proof['runtimeFilePresent'])
                self.assertEqual(path.read_bytes(), self.original)

    def test_modified_source_is_rejected_even_with_explicit_fixture_permission(self):
        self.source_file.write_bytes(self.original+b'-- modification after freeze\n')
        with self.assertRaisesRegex(ValueError, 'differs from the frozen source manifest'):
            http512.hosted_schema_input512(self.source, self.runtime, True)
        self.assertEqual(list(self.runtime.iterdir()), [])

    def test_fixture_permission_cannot_silently_include_another_hosted_migration(self):
        (self.source_file.parent/'009_unreviewed.sql').write_bytes(b'-- another migration\n')
        with self.assertRaisesRegex(ValueError, 'Only the reviewed optional hosted008'):
            http512.hosted_schema_input512(self.source, self.runtime, True)
        self.assertEqual(list(self.runtime.iterdir()), [])


if __name__ == '__main__':
    unittest.main()
