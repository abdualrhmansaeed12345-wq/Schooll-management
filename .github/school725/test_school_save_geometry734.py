#!/usr/bin/env python3
"""Regress the observed footer interception without emulating a save outcome.

Footer nesting/coordinates come from the Android failure capture. Synthetic
Save rectangles use the separate actual-page unsafe/safe geometry reproduction;
the original failed tap's accessibility snapshot was not retained.
"""
from contextlib import contextmanager
import ast
import copy
import hashlib
import json
import os
from pathlib import Path
import re
import tempfile
import unittest
import xml.etree.ElementTree as ET

from school_save_geometry734 import (FOOTER734, SAVE734, SchoolSaveGeometry734Error,
                                    click_school_save734, observe_school_save734)

APP = 'com.alhumairi.schoolmanagement'


def bounds(node):
    match = re.fullmatch(r'\[(\d+),(\d+)\]\[(\d+),(\d+)\]', node.get('bounds', ''))
    return tuple(map(int, match.groups())) if match else (0, 0, 0, 0)


def visible(node):
    left, top, right, bottom = bounds(node)
    return right > left and bottom > top and node.get('enabled') == 'true'


def node(parent, kind, box, *, text='', identity='', **attrs):
    return ET.SubElement(parent, 'node', {'class': kind, 'package': APP,
        'enabled': 'true', 'clickable': 'false', 'text': text, 'content-desc': '',
        'bounds': box, 'id': identity, **attrs})


def fixture(state='safe'):
    root = ET.Element('hierarchy')
    outer = node(root, 'android.webkit.WebView', '[0,36][1080,1872]')
    webview = node(outer, 'android.webkit.WebView', '[0,36][1080,1872]', identity='webview')
    page = node(webview, 'android.view.View', '[0,36][1080,1872]', identity='page')
    boxes = {'safe': '[778,1459][1031,1532]', 'occluded': '[778,1789][1031,1862]',
             'missing': '[0,0][0,0]'}
    node(page, 'android.widget.Button', boxes[state], text=SAVE734,
         identity='save', clickable='true', **{'resource-id': 'school-profile-submit'})
    footer = node(webview, 'android.view.View', '[0,1770][1080,1872]', identity='footer')
    for label, left, right in zip(FOOTER734, (999,870,738,609,477,348,216,87,0),
                                  (1080,993,864,732,603,471,342,210,81)):
        node(footer, 'android.widget.Button', f'[{left},1782][{right},1863]',
             text=label, clickable='true')
    return root


def observe(root):
    return observe_school_save734([n for n in root.iter('node') if visible(n)],
                                  app=APP, bounds=bounds, visible=visible)


class Clock:
    def __init__(self):
        self.value = 0.0

    def monotonic(self):
        return self.value

    def sleep(self, seconds):
        self.value += seconds


class Runtime:
    def __init__(self, directory, frames, *, dump_cost=.1, safety_cost=.1, tap_error=False, tap_cost=.1):
        self.clock, self.frames = Clock(), list(frames)
        self.dump_cost, self.safety_cost = dump_cost, safety_cost
        self.tap_error, self.tap_cost = tap_error, tap_cost
        self.dumps, self.taps, self.commands, self.scopes = 0, [], [], []
        self.latest = []
        self.deadline = None
        self.namespace = {'time': self.clock, 'PROOF': Path(directory), 'APP': APP,
            'ADB': self, 'safety': self.safety, 'dump': self.dump, 'bounds': bounds,
            'visible': visible, 'tap': self.tap, 'shell': self.shell, 'LAST_UI': b''}

    @contextmanager
    def within_deadline(self, deadline):
        self.scopes.append(deadline)
        self.deadline = deadline
        try:
            yield
            if self.clock.monotonic() >= deadline:
                raise RuntimeError('Observed command deadline expired.')
        finally:
            self.deadline = None

    def safety(self):
        self.clock.sleep(self.safety_cost)

    def dump(self):
        self.dumps += 1
        root = copy.deepcopy(self.frames.pop(0) if len(self.frames) > 1 else self.frames[0])
        self.clock.sleep(self.dump_cost)
        self.latest = [n for n in root.iter('node') if visible(n)]
        self.namespace['LAST_UI'] = ET.tostring(root)
        return self.latest, ''

    def tap(self, target):
        assert self.deadline is not None and self.clock.monotonic() < self.deadline
        assert any(target is n for n in self.latest), 'A stale XML node reached the tap.'
        self.taps.append(bounds(target))
        self.clock.sleep(self.tap_cost)
        if self.tap_error:
            raise RuntimeError('Uncertain input transport result.')

    def shell(self, *command):
        assert self.deadline is not None and self.clock.monotonic() < self.deadline
        self.commands.append(command)
        self.clock.sleep(.1)

    def report(self):
        return json.loads((self.namespace['PROOF'] / 'SCHOOL_SAVE_GEOMETRY734.json').read_text())


class GeometryTests(unittest.TestCase):
    def test_nonempty_underlying_button_is_rejected_by_observed_footer(self):
        target, evidence = observe(fixture('occluded'))
        self.assertTrue(visible(target))  # The old click() would accept it.
        self.assertEqual(evidence['state'], 'save-overlaps-bottom-shortcuts')
        self.assertEqual(evidence['footerBounds'], [0,1770,1080,1872])
        x, y = evidence['targetCenter']
        students = next(row for row in evidence['shortcuts'] if row['label'] == 'الطلاب')['bounds']
        self.assertTrue(students[0] <= x < students[2] and students[1] <= y < students[3])

    def test_whole_footer_is_excluded_including_gap_between_buttons(self):
        root = fixture()
        root.find(".//*[@id='save']").set('bounds', '[990,1771][999,1781]')
        self.assertEqual(observe(root)[1]['state'], 'save-overlaps-bottom-shortcuts')

    def test_safe_button_is_in_common_webview_and_clear_of_footer(self):
        target, evidence = observe(fixture())
        self.assertEqual(target.get('id'), 'save')
        self.assertEqual(evidence['state'], 'save-clear-of-observed-shortcuts')
        self.assertEqual(evidence['targetBounds'], [778,1459,1031,1532])

    def test_duplicate_save_button_is_not_chosen_by_smallest_area(self):
        root = fixture()
        node(root.find(".//*[@id='page']"), 'android.widget.Button', '[800,500][900,530]',
             text=SAVE734, clickable='true')
        with self.assertRaisesRegex(SchoolSaveGeometry734Error, 'ambiguous-save-button'):
            observe(root)

    def test_missing_or_duplicate_footer_cannot_fall_back_to_coordinates(self):
        for mode in ('missing', 'duplicate'):
            with self.subTest(mode=mode):
                root = fixture()
                footer = root.find(".//*[@id='footer']")
                if mode == 'missing':
                    footer.remove(list(footer)[0])
                else:
                    root.find(".//*[@id='webview']").append(copy.deepcopy(footer))
                with self.assertRaisesRegex(SchoolSaveGeometry734Error, 'missing-or-ambiguous-bottom-shortcuts'):
                    observe(root)

    def test_page_sized_group_of_same_labels_is_not_a_footer(self):
        root = fixture()
        root.find(".//*[@id='footer']").set('bounds', '[0,36][1080,1872]')
        with self.assertRaisesRegex(SchoolSaveGeometry734Error, 'unrecognized-bottom-shortcut-geometry'):
            observe(root)

    def test_other_interactive_overlay_blocks_center_even_above_footer(self):
        root = fixture()
        node(root, 'android.widget.Button', '[800,1400][1000,1600]',
             text='Synthetic overlay', clickable='true', package='android')
        with self.assertRaisesRegex(SchoolSaveGeometry734Error, 'another-interactive-control-covers-save'):
            observe(root)

    def test_disabled_hidden_foreign_or_nonbutton_label_is_not_tappable(self):
        for attribute, value in (('enabled','false'), ('bounds','[0,0][0,0]'),
                                 ('package','another.application'), ('class','android.view.View'),
                                 ('clickable','false')):
            with self.subTest(attribute=attribute):
                root = fixture()
                root.find(".//*[@id='save']").set(attribute, value)
                self.assertIsNone(observe(root)[0])


class DispatchTests(unittest.TestCase):
    def setUp(self):
        self.directory = tempfile.TemporaryDirectory()
        self.addCleanup(self.directory.cleanup)

    def runtime(self, frames, **kwargs):
        return Runtime(self.directory.name, frames, **kwargs)

    def test_occluded_button_scrolls_then_uses_two_fresh_observations_and_one_tap(self):
        runtime = self.runtime([fixture('occluded'), fixture(), fixture()])
        click_school_save734(runtime.namespace)
        self.assertEqual(runtime.taps, [(778,1459,1031,1532)])
        self.assertEqual(runtime.dumps, 3)
        self.assertEqual(runtime.commands, [('input','swipe',540,1423,540,469,350)])
        report = runtime.report()
        self.assertEqual(report['tapDispatchAttempts'], 1)
        self.assertEqual(report['status'], 'one-ui-tap-returned-await-original-ack')
        self.assertFalse(report['saveAcceptanceAssertedByHelper'])
        self.assertFalse(report['mutationReplayed'])
        self.assertEqual(report['observations'][0]['state'], 'save-overlaps-bottom-shortcuts')
        self.assertTrue(all(len(row['uiSha256']) == 64 for row in report['observations']))
        self.assertEqual(runtime.scopes, [150])

    def test_scrolling_coordinates_follow_observed_viewport_not_fixture_constants(self):
        translated = fixture('occluded')
        for element in translated.iter('node'):
            left, top, right, bottom = bounds(element)
            element.set('bounds', f'[{left+40},{top+20}][{right+40},{bottom+20}]')
        runtime = self.runtime([translated], dump_cost=2)
        with self.assertRaises(SchoolSaveGeometry734Error):
            click_school_save734(runtime.namespace, scroll=1, timeout=5)
        self.assertEqual(runtime.commands, [('input','swipe',580,1443,580,489,350)])
        self.assertEqual(runtime.taps, [])

    def test_changed_target_footer_or_disappearing_button_never_uses_old_node(self):
        for mode in ('target', 'footer', 'missing'):
            with self.subTest(mode=mode):
                changed = fixture('missing' if mode == 'missing' else 'safe')
                if mode == 'target':
                    changed.find(".//*[@id='save']").set('bounds', '[778,1458][1031,1531]')
                elif mode == 'footer':
                    changed.find(".//*[@id='footer']").set('bounds', '[0,1769][1080,1872]')
                runtime = self.runtime([fixture(), changed])
                with self.assertRaisesRegex(SchoolSaveGeometry734Error, 'save-geometry-changed-before-tap'):
                    click_school_save734(runtime.namespace)
                self.assertEqual(runtime.taps, [])

    def test_late_observation_or_safety_check_cannot_dispatch_input(self):
        for costs in ({'dump_cost': 151}, {'safety_cost': 151}):
            with self.subTest(costs=costs):
                runtime = self.runtime([fixture()], **costs)
                with self.assertRaisesRegex(SchoolSaveGeometry734Error, 'budget-exhausted'):
                    click_school_save734(runtime.namespace)
                self.assertEqual(runtime.taps, [])
                self.assertEqual(runtime.commands, [])

    def test_thirty_scroll_cap_and_original_time_budget_are_not_extended(self):
        runtime = self.runtime([fixture('missing')])
        with self.assertRaisesRegex(SchoolSaveGeometry734Error, 'budget-exhausted'):
            click_school_save734(runtime.namespace)
        self.assertEqual(len(runtime.commands), 30)
        self.assertEqual(runtime.taps, [])
        self.assertLessEqual(runtime.clock.value, 150.2)
        self.assertEqual(runtime.scopes, [150])

    def test_uncertain_tap_result_is_never_retried_even_on_second_invocation(self):
        runtime = self.runtime([fixture()], tap_error=True)
        with self.assertRaisesRegex(RuntimeError, 'Uncertain input transport'):
            click_school_save734(runtime.namespace)
        with self.assertRaisesRegex(SchoolSaveGeometry734Error, 'save-tap-already-attempted'):
            click_school_save734(runtime.namespace)
        self.assertEqual(len(runtime.taps), 1)
        self.assertEqual(runtime.report()['tapDispatchAttempts'], 1)

    def test_late_return_from_one_tap_fails_without_repeating_mutation(self):
        runtime = self.runtime([fixture()], tap_cost=151)
        with self.assertRaisesRegex(SchoolSaveGeometry734Error, 'budget-exhausted'):
            click_school_save734(runtime.namespace)
        self.assertEqual(len(runtime.taps), 1)
        self.assertFalse(runtime.report()['mutationReplayed'])


class AdapterContractTests(unittest.TestCase):
    def test_only_school_save_call_changes_and_original_ack_oracle_is_exact(self):
        # The optional path is for this isolated draft's local tests only.
        # CI resolves the original harness from this same committed repository.
        root = Path(os.environ.get('SCHOOL_SAVE_TEST_ROOT', Path(__file__).resolve().parents[2]))
        adapter = Path(__file__).with_name('first-download725.py').read_text()
        tree = ast.parse(adapter)
        function = next(n for n in tree.body if isinstance(n, ast.FunctionDef) and n.name == 'adapted')
        namespace = {'ROOT': root, 'ORIGINAL': root / '.github/school723', 'json': json,
                     'hashlib': hashlib, 'sha': lambda p: hashlib.sha256(p.read_bytes()).hexdigest()}
        exec(compile(ast.Module(body=[function], type_ignores=[]), '<reviewed-adapter>', 'exec'), namespace)
        actual, proof = namespace['adapted']('run-first-download724.py')
        original = (root / '.github/school723/run-first-download724.py').read_text()
        expected = original.replace('    click("بيانات المدرسة", scroll=4)',
                                    '    open_school_profile734(globals(), scroll=4)')
        expected = expected.replace('    click("حفظ بيانات المدرسة", scroll=30, timeout=150)',
                                    '    click_school_save734(globals(), scroll=30, timeout=150)')

        def function_ast(source, name):
            return ast.dump(next(n for n in ast.parse(source).body
                                 if isinstance(n, ast.FunctionDef) and n.name == name))

        self.assertEqual(function_ast(actual, 'edit_school'), function_ast(expected, 'edit_school'))
        for name in ('click', 'tap', 'completed_save', 'timestamp'):
            self.assertEqual(function_ast(actual, name), function_ast(original, name))
        self.assertEqual(actual.count('click_school_save734(globals(), scroll=30, timeout=150)'), 1)
        self.assertIn("'click_school_save734': click_school_save734", adapter)
        self.assertIn('from school_save_geometry734 import click_school_save734', adapter)
        substitutions = [r for r in proof['exactSubstitutions'] if 'click_school_save734' in r['after']]
        self.assertEqual(len(substitutions), 1)
        self.assertEqual(substitutions[0]['count'], 1)

    def test_android_build_runs_this_regression_before_compilation(self):
        workflow = Path(__file__).resolve().parents[1] / 'workflows/school725-android.yml'
        source = workflow.read_text()
        command = 'python3 -B .github/school725/test_school_save_geometry734.py'
        self.assertEqual(source.count(command), 1)
        self.assertLess(source.index(command), source.index('build-android.sh'))


if __name__ == '__main__':
    unittest.main(verbosity=2)
