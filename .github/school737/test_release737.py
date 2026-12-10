"""The 737 source candidate keeps predecessor and exact-version build gates."""
from __future__ import annotations

import ast
import importlib.util
import json
import os
from pathlib import Path
import runpy
import sys
import tempfile
import unittest
from unittest import mock

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[1]
sys.path.insert(0, str(HERE.parent / 'school725'))


def load(name, path):
    spec = importlib.util.spec_from_file_location(name, path)
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


BUILDER = load('sync_candidate737', HERE.parent / 'school725/build-sync725.py')
GATE = load('android_candidate737', HERE.parent / 'school725/first-download725.py')


class Candidate737Contracts(unittest.TestCase):
    def test_server_packager_preserves_exact_version_and_recovery_helper(self):
        with tempfile.TemporaryDirectory() as temp:
            target, proof = BUILDER.prepare_packager(Path(temp) / 'tools', 737, '13.10.545')
            with mock.patch.dict(os.environ, {'SCHOOL_PACKAGE_RELEASE': '737',
                                             'SCHOOL_RUNTIME_SOURCE_SHA': 'a' * 40}):
                package = runpy.run_path(str(target), run_name='candidate737_contract')
            self.assertEqual(package['RELEASE'], '737')
            self.assertEqual(package['VERSION'], '13.10.545')
            self.assertEqual(package['NAME'], 'SchoolManagement.SyncApi-737-linux-x64')
            self.assertFalse(proof['applicationOrServerSourceModified'])
            self.assertEqual((target.parent / 'recovery_schema676.py').read_bytes(),
                             (BUILDER.SOURCE_ROOT / 'tools/update676/recovery_schema676.py').read_bytes())

    def test_737_retains_all_736_predecessors_and_adds_736_once(self):
        with tempfile.TemporaryDirectory() as temp:
            target, _ = BUILDER.prepare_packager(Path(temp) / 'tools', 737, '13.10.545')
            tree = ast.parse(target.read_text(encoding='utf-8'))
            blocks = []
            for node in ast.walk(tree):
                body = getattr(node, 'body', None)
                if not isinstance(body, list):
                    continue
                for index, statement in enumerate(body):
                    if (isinstance(statement, ast.Assign)
                            and any(isinstance(item, ast.Name) and item.id == 'prior'
                                    for item in statement.targets)):
                        following = []
                        for item in body[index + 1:]:
                            if not isinstance(item, ast.If):
                                break
                            following.append(item)
                        if following:
                            blocks.append([statement, *following])
            self.assertEqual(len(blocks), 1)
            block = ast.fix_missing_locations(ast.Module(body=blocks[0], type_ignores=[]))
            old, current = {'RELEASE': '736'}, {'RELEASE': '737'}
            exec(compile(block, str(target), 'exec'), old)
            exec(compile(block, str(target), 'exec'), current)
            self.assertTrue(set(old['prior']) <= set(current['prior']))
            self.assertEqual(current['prior'].count('736'), 1)
            self.assertEqual(len(current['prior']), len(set(current['prior'])))

    def test_mismatched_version_is_rejected_before_packaging(self):
        with tempfile.TemporaryDirectory() as temp:
            with self.assertRaisesRegex(ValueError, 'Unreviewed'):
                BUILDER.prepare_packager(Path(temp) / 'tools', 737, '13.10.544')

    def test_existing_production_gate_accepts_exact_737_pair_only(self):
        config = json.loads((HERE.parent / 'school725/inputs.json').read_text(encoding='utf-8'))
        config.update(versionCode=737, versionName='13.10.545')
        with tempfile.TemporaryDirectory() as temp:
            root = Path(temp)
            inputs = root / '.github/school725/inputs.json'
            inputs.parent.mkdir(parents=True)
            inputs.write_text(json.dumps(config), encoding='utf-8')
            original = root / '.github/school723'
            original.mkdir()
            for name in ('prepare-first-download724.py', 'run-first-download724.py'):
                (original / name).write_bytes((GATE.ORIGINAL / name).read_bytes())
            with mock.patch.object(GATE, 'ROOT', root), mock.patch.object(GATE, 'ORIGINAL', original):
                for name in ('prepare-first-download724.py', 'run-first-download724.py'):
                    text, proof = GATE.adapted(name)
                    compile(text, name, 'exec')
                    self.assertIn('737', text)
                config['versionName'] = '13.10.544'
                inputs.write_text(json.dumps(config), encoding='utf-8')
                with self.assertRaisesRegex(ValueError, 'Unreviewed'):
                    GATE.adapted('prepare-first-download724.py')


if __name__ == '__main__':
    unittest.main()
