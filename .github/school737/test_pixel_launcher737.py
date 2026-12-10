from __future__ import annotations

import ast
import contextlib
import copy
import importlib.util
import json
from pathlib import Path
import sys
import tempfile
import unittest
from unittest.mock import patch
import xml.etree.ElementTree as ET

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parent / 'school725'))
import pixel_launcher737 as guard

spec = importlib.util.spec_from_file_location('first_download_launcher737', HERE.parent / 'school725/first-download725.py')
gate = importlib.util.module_from_spec(spec)
spec.loader.exec_module(gate)

# Exact system-only accessibility evidence from failed job148873036939. No
# school fields, credentials, database content or application screen is retained.
OBSERVED = '''<?xml version='1.0' encoding='UTF-8' standalone='yes' ?><hierarchy rotation="0"><node index="0" text="" resource-id="" class="android.widget.FrameLayout" package="android" content-desc="" checkable="false" checked="false" clickable="false" enabled="true" focusable="false" focused="false" scrollable="false" long-clickable="false" password="false" selected="false" bounds="[27,857][1053,1051]"><node index="0" text="Pixel Launcher isn't responding" resource-id="android:id/alertTitle" class="android.widget.TextView" package="android" content-desc="" checkable="false" checked="false" clickable="false" enabled="true" focusable="false" focused="false" scrollable="false" long-clickable="false" password="false" selected="false" bounds="[67,891][1013,916]" /><node index="1" text="Close app" resource-id="android:id/aerr_close" class="android.widget.Button" package="android" content-desc="" checkable="false" checked="false" clickable="true" enabled="true" focusable="true" focused="false" scrollable="false" long-clickable="false" password="false" selected="false" bounds="[43,931][1037,979]" /><node index="2" text="Wait" resource-id="android:id/aerr_wait" class="android.widget.Button" package="android" content-desc="" checkable="false" checked="false" clickable="true" enabled="true" focusable="true" focused="false" scrollable="false" long-clickable="false" password="false" selected="false" bounds="[43,979][1037,1027]" /></node></hierarchy>'''
LOGIN = '<hierarchy rotation="0"><node text="اسم المستخدم" package="com.alhumairi.schoolmanagement" class="android.widget.EditText" enabled="true" bounds="[20,200][1000,280]" /></hierarchy>'
EMPTY = '<hierarchy rotation="0"><node text="Still loading" package="com.alhumairi.schoolmanagement" enabled="true" bounds="[20,200][1000,280]" /></hierarchy>'
HOOK = ('        nodes, text = close_pixel_launcher737(globals(), nodes, text,\n'
        '            expected=value, deadline=deadline, release=737)\n')


def view(raw):
    nodes = list(ET.fromstring(raw).iter('node'))
    return nodes, ' '.join(node.get('text', '') + ' ' + node.get('content-desc', '') for node in nodes)


def wait_function(text):
    tree = ast.parse(text)
    return next(node for node in tree.body if isinstance(node, ast.FunctionDef) and node.name == 'wait_text')


class Clock:
    def __init__(self): self.now = 100.0
    def monotonic(self): return self.now
    def sleep(self, seconds): self.now += seconds


def fixture(directory, frames=(LOGIN,)):
    clock = Clock()
    state = {'taps': [], 'reads': 0, 'deadlines': [], 'safety': 0}
    namespace = {'APP': guard.PACKAGE, 'STAGE': 'fresh-apk-login', 'LAST_UI': OBSERVED,
                 'PROOF': Path(directory), 'time': clock, 'close_pixel_launcher737': guard.close_pixel_launcher737}
    class Adb:
        @contextlib.contextmanager
        def within_deadline(self, deadline):
            state['deadlines'].append(deadline)
            yield
    def dump():
        raw = frames[min(state['reads'], len(frames) - 1)]
        state['reads'] += 1
        clock.sleep(.2)
        namespace['LAST_UI'] = raw
        return view(raw)
    def tap(node):
        state['taps'].append(dict(node.attrib))
        clock.sleep(.4)
    def safety():
        state['safety'] += 1
        clock.sleep(.1)
    namespace.update(ADB=Adb(), dump=dump, tap=tap, safety=safety,
                     match_text=lambda nodes, text: next((n for n in nodes if n.get('text') == text), None))
    return namespace, state


class PixelLauncher737Tests(unittest.TestCase):
    def test_exact_observed_system_modal_selects_its_live_close_button(self):
        nodes, _ = view(OBSERVED)
        self.assertIs(guard.pixel_launcher_close737(OBSERVED, nodes), nodes[2])
        self.assertEqual(guard._bounds(nodes[2]), (43, 931, 1037, 979))

    def test_school_unknown_ambiguous_disabled_and_out_of_bounds_dialogs_are_never_selected(self):
        changes = [(0, 'package', guard.PACKAGE), (1, 'text', "School Management isn't responding"),
                   (1, 'text', 'Pixel Launcher is not responding'), (1, 'resource-id', 'other:id/alertTitle'),
                   (2, 'resource-id', 'android:id/aerr_wait'), (2, 'package', guard.PACKAGE),
                   (2, 'text', 'OK'), (2, 'class', 'android.view.View'), (2, 'enabled', 'false'),
                   (2, 'clickable', 'false'), (2, 'bounds', '[43,931][1200,979]'),
                   (2, 'bounds', '[0,0][100,100]'), (2, 'bounds', '[-1,931][1037,979]'),
                   (2, 'bounds', '[43,931][43,979]'),
                   (2, 'bounds', '[43,931][1037,990]'),
                   (1, 'bounds', '[67,891][1013,945]'), (3, 'text', 'Other')]
        for index, attribute, value in changes:
            with self.subTest(index=index, attribute=attribute, value=value):
                root = ET.fromstring(OBSERVED)
                list(root.iter('node'))[index].set(attribute, value)
                raw = ET.tostring(root, encoding='unicode')
                self.assertIsNone(guard.pixel_launcher_close737(raw, view(raw)[0]))
        for extra in ('modal', 'child'):
            root = ET.fromstring(OBSERVED)
            (root if extra == 'modal' else root[0]).append(copy.deepcopy(root[0][0]))
            raw = ET.tostring(root, encoding='unicode')
            self.assertIsNone(guard.pixel_launcher_close737(raw, view(raw)[0]))
        self.assertIsNone(guard.pixel_launcher_close737(OBSERVED, view(LOGIN)[0]))

    def test_only_the_737_fresh_username_wait_may_dismiss_once_and_reads_actual_ui_again(self):
        with tempfile.TemporaryDirectory() as temp:
            ns, state = fixture(temp)
            nodes, text = view(OBSERVED)
            for release, stage, expected in [(735, 'fresh-apk-login', 'اسم المستخدم'),
                                             (737, 'offline-cold-open', 'اسم المستخدم'),
                                             (737, 'fresh-apk-login', 'تسجيل الدخول')]:
                ns['STAGE'] = stage
                self.assertEqual(guard.close_pixel_launcher737(ns, nodes, text, expected=expected, deadline=220., release=release), (nodes, text))
                self.assertEqual(state['taps'], [])
            ns['STAGE'] = 'fresh-apk-login'
            fresh, visible = guard.close_pixel_launcher737(ns, nodes, text, expected='اسم المستخدم', deadline=220., release=737)
            self.assertIn('اسم المستخدم', visible)
            self.assertEqual(fresh[0].get('package'), guard.PACKAGE)
            self.assertEqual(len(state['taps']), 1)
            self.assertEqual(state['reads'], 1)
            self.assertEqual(state['deadlines'], [220.])
            proof = json.loads((Path(temp) / 'PIXEL_LAUNCHER737.json').read_text())
            self.assertTrue(proof['freshUiReadCompleted'])
            self.assertTrue(proof['originalDeadlineRetained'])
            self.assertFalse(proof['acceptedRelease'])
            self.assertFalse(proof['applicationPayloadModified'])
            self.assertFalse(proof['schoolDataWrittenByHelper'])

    def test_a_failed_tap_consumes_the_only_attempt_and_cannot_be_retried(self):
        with tempfile.TemporaryDirectory() as temp:
            ns, state = fixture(temp)
            def failed_tap(node):
                state['taps'].append(node)
                raise RuntimeError('lost command response')
            ns['tap'] = failed_tap
            for message in ('lost command response', 'single permitted close'):
                with self.assertRaisesRegex(RuntimeError, message):
                    guard.close_pixel_launcher737(ns, *view(OBSERVED), expected='اسم المستخدم', deadline=220., release=737)
            self.assertEqual(len(state['taps']), 1)

    def test_a_modal_that_remains_after_the_tap_fails_without_a_second_tap(self):
        with tempfile.TemporaryDirectory() as temp:
            ns, state = fixture(temp, (OBSERVED,))
            with self.assertRaisesRegex(RuntimeError, 'remained'):
                guard.close_pixel_launcher737(ns, *view(OBSERVED), expected='اسم المستخدم', deadline=220., release=737)
            self.assertEqual(len(state['taps']), 1)
            self.assertEqual(state['reads'], 1)

    def test_deadline_expiry_before_tap_or_during_fresh_read_never_accepts_a_late_label(self):
        for deadline, taps in [(100., 0), (100.6, 1)]:
            with self.subTest(deadline=deadline), tempfile.TemporaryDirectory() as temp:
                ns, state = fixture(temp)
                with self.assertRaisesRegex(RuntimeError, 'original fresh-login deadline expired'):
                    guard.close_pixel_launcher737(ns, *view(OBSERVED), expected='اسم المستخدم', deadline=deadline, release=737)
                self.assertEqual(len(state['taps']), taps)

    def test_actual_737_wait_text_retains_all_original_code_except_the_scoped_hook(self):
        original = (gate.ORIGINAL / 'run-first-download724.py').read_text()
        adapted, _ = gate.adapted('run-first-download724.py')
        self.assertEqual(adapted.count(HOOK), 1)
        self.assertEqual(ast.dump(wait_function(adapted.replace(HOOK, ''))), ast.dump(wait_function(original)))
        config = json.loads((gate.ROOT / '.github/school725/inputs.json').read_text())
        with tempfile.TemporaryDirectory() as temp:
            root = Path(temp); inputs = root / '.github/school725/inputs.json'; inputs.parent.mkdir(parents=True)
            config.update(versionCode=735, versionName='13.10.543'); inputs.write_text(json.dumps(config))
            originals = root / '.github/school723'; originals.mkdir(parents=True)
            (originals / 'run-first-download724.py').write_text(original)
            with patch.object(gate, 'ROOT', root), patch.object(gate, 'ORIGINAL', originals):
                old, _ = gate.adapted('run-first-download724.py')
            self.assertNotIn(HOOK, old)
            self.assertEqual(ast.dump(wait_function(old)), ast.dump(wait_function(original)))

    def test_actual_wait_text_returns_only_after_real_post_tap_username_is_observed(self):
        adapted, _ = gate.adapted('run-first-download724.py')
        with tempfile.TemporaryDirectory() as temp:
            ns, state = fixture(temp, (OBSERVED, LOGIN))
            exec(compile(ast.fix_missing_locations(ast.Module(body=[wait_function(adapted)], type_ignores=[])), 'actual-wait-text737', 'exec'), ns)
            nodes, text = ns['wait_text']('اسم المستخدم', timeout=120)
            self.assertEqual(nodes[0].get('package'), guard.PACKAGE)
            self.assertIn('اسم المستخدم', text)
            self.assertEqual(len(state['taps']), 1)
            self.assertEqual(state['reads'], 2)
            self.assertEqual(state['deadlines'], [220.])

    def test_closing_launcher_does_not_pass_original_wait_without_the_real_login_label(self):
        adapted, _ = gate.adapted('run-first-download724.py')
        with tempfile.TemporaryDirectory() as temp:
            ns, state = fixture(temp, (OBSERVED, EMPTY))
            exec(compile(ast.fix_missing_locations(ast.Module(body=[wait_function(adapted)], type_ignores=[])), 'actual-wait-text737', 'exec'), ns)
            with self.assertRaisesRegex(RuntimeError, 'production UI did not reach'):
                ns['wait_text']('اسم المستخدم', timeout=120)
            self.assertEqual(len(state['taps']), 1)
            self.assertGreaterEqual(ns['time'].monotonic(), 220.)


if __name__ == '__main__': unittest.main()
