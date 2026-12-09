"""Release735 admission preserves the original source and update contracts."""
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
sys.path.insert(0, str(HERE))


def load(name, path):
    spec = importlib.util.spec_from_file_location(name, path)
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


BUILDER = load('server735', HERE.parent / 'school725/build-sync725.py')
GATE = load('production735', HERE.parent / 'school725/first-download725.py')
PREVIOUS = load('owner734_preserved', HERE.parent / 'school734/owner734.py')
from test_owner735 import OWNER, fixture


class Release735Contracts(unittest.TestCase):
    def config(self):
        config = json.loads((HERE.parent / 'school725/inputs.json').read_text(encoding='utf-8'))
        config.update(versionCode=735, versionName='13.10.543')
        return config

    def test_current_server_package_has_exact_identity_and_preserves_recovery_helper(self):
        with tempfile.TemporaryDirectory() as temp:
            path, proof = BUILDER.prepare_packager(Path(temp) / 'tools', 735, '13.10.543')
            with mock.patch.dict(os.environ, {'SCHOOL_PACKAGE_RELEASE': '735',
                                             'SCHOOL_RUNTIME_SOURCE_SHA': 'a' * 40}):
                package = runpy.run_path(str(path), run_name='release735_contract')
            self.assertEqual(package['RELEASE'], '735')
            self.assertEqual(package['VERSION'], '13.10.543')
            self.assertEqual(package['NAME'], 'SchoolManagement.SyncApi-735-linux-x64')
            self.assertFalse(proof['applicationOrServerSourceModified'])
            self.assertEqual((path.parent / 'recovery_schema676.py').read_bytes(),
                             (BUILDER.SOURCE_ROOT / 'tools/update676/recovery_schema676.py').read_bytes())

    def test_current_server_retains_all_recent_predecessors_in_the_actual_packager(self):
        with tempfile.TemporaryDirectory() as temp:
            path, _ = BUILDER.prepare_packager(Path(temp) / 'tools', 735, '13.10.543')
            tree = ast.parse(path.read_text(encoding='utf-8'))
            blocks = []
            for node in ast.walk(tree):
                body = getattr(node, 'body', None)
                if not isinstance(body, list):
                    continue
                for index, statement in enumerate(body):
                    if (isinstance(statement, ast.Assign)
                            and any(isinstance(target, ast.Name) and target.id == 'prior'
                                    for target in statement.targets)):
                        following = []
                        for item in body[index + 1:]:
                            if not isinstance(item, ast.If):
                                break
                            following.append(item)
                        if following:
                            blocks.append([statement, *following])
            self.assertEqual(len(blocks), 1, 'Review changes to the real predecessor contract')
            block = ast.fix_missing_locations(ast.Module(body=blocks[0], type_ignores=[]))
            current = {'RELEASE': '735'}
            previous = {'RELEASE': '734'}
            exec(compile(block, str(path), 'exec'), current)
            exec(compile(block, str(path), 'exec'), previous)
            self.assertTrue(set(previous['prior']) <= set(current['prior']))
            self.assertTrue({'720', '723', '725', '730', '731', '732', '734'} <= set(current['prior']))
            self.assertEqual(len(current['prior']), len(set(current['prior'])))

    def test_real_production_adapter_accepts_only_the_reviewed_735_pair(self):
        with tempfile.TemporaryDirectory() as temp:
            root = Path(temp)
            target = root / '.github/school725/inputs.json'
            target.parent.mkdir(parents=True)
            target.write_text(json.dumps(self.config()), encoding='utf-8')
            original = root / '.github/school723'
            original.mkdir()
            for name in ('prepare-first-download724.py', 'run-first-download724.py'):
                (original / name).write_bytes((GATE.ORIGINAL / name).read_bytes())
            with mock.patch.object(GATE, 'ROOT', root), mock.patch.object(GATE, 'ORIGINAL', original):
                for name in ('prepare-first-download724.py', 'run-first-download724.py'):
                    text, proof = GATE.adapted(name)
                    compile(text, name, 'exec')
                    self.assertIn('735', text)
                bad = self.config()
                bad['versionName'] = '13.10.542'
                target.write_text(json.dumps(bad), encoding='utf-8')
                with self.assertRaisesRegex(ValueError, 'Unreviewed'):
                    GATE.adapted('prepare-first-download724.py')
        with tempfile.TemporaryDirectory() as temp:
            with self.assertRaisesRegex(ValueError, 'Unreviewed'):
                BUILDER.prepare_packager(Path(temp) / 'tools', 735, '13.10.542')

    def test_owner_735_rejects_old_release_or_old_compiled_inputs(self):
        config, request = fixture()
        self.assertIs(OWNER.checked_request(config, request), request)
        config.update(versionCode=734, versionName='13.10.542')
        request.update(versionCode=734, versionName='13.10.542')
        with self.assertRaisesRegex(ValueError, 'reviewed native 735'):
            OWNER.checked_request(config, request)
        config, request = fixture()
        request['files'].pop('request735.json')
        request['files']['request734.json'] = 'b' * 64
        with self.assertRaisesRegex(ValueError, 'Incomplete compiled'):
            OWNER.checked_request(config, request)

    def test_source_run_attempt_and_all_seven_required_gates_are_unchanged(self):
        self.assertEqual(OWNER.SOURCE_JOBS, PREVIOUS.SOURCE_JOBS)
        self.assertEqual(len(OWNER.SOURCE_JOBS), 7)
        functions = []
        for path in (HERE.parent / 'school734/owner734.py', HERE / 'owner735.py'):
            tree = ast.parse(path.read_text(encoding='utf-8'))
            node = next(item for item in tree.body if isinstance(item, ast.FunctionDef)
                        and item.name == 'checked_source_run')
            functions.append(ast.dump(node, include_attributes=False))
        self.assertEqual(*functions)

    def test_original_owner_and_exact_732_baseline_transfer_stay_identical(self):
        for name in dir(PREVIOUS):
            if name.startswith('BASELINE_') or name in ('PACKAGE', 'CERT', 'REPOSITORY',
                    'REPOSITORY_ID', 'TRANSFER_BRANCH', 'TRANSFER_WORKFLOW', 'TRANSFER_RECEIPT'):
                with self.subTest(constant=name):
                    self.assertEqual(getattr(OWNER, name), getattr(PREVIOUS, name))
        self.assertEqual(OWNER.read_baseline_transfer_pin(), PREVIOUS.read_baseline_transfer_pin())


if __name__ == '__main__':
    unittest.main()
