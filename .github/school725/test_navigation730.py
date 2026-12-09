#!/usr/bin/env python3
"""Regressions from production Android accessibility captures.

The synthetic XML retains the nesting, labels and coordinates observed in the
failed production gate, without school records, names or credentials.
"""
import ast
from datetime import datetime
from pathlib import Path
import re
import unittest
from unittest.mock import patch
import xml.etree.ElementTree as ET

import navigation730
from navigation730 import ROUTES730, destination_rendered730, drawer_controls730


def bounds(node):
    match = re.fullmatch(r'\[(\d+),(\d+)\]\[(\d+),(\d+)\]', node.get('bounds', ''))
    return tuple(map(int, match.groups())) if match else (0, 0, 0, 0)


def visible_nodes(root):
    return [node for node in root.iter('node')
            if node.get('enabled', 'true') == 'true'
            and bounds(node)[2] > bounds(node)[0]
            and bounds(node)[3] > bounds(node)[1]]


def match_text(nodes, label, contains=False):
    # Same smallest-area accessibility selection used by the original gate.
    found = [node for node in nodes
             if any(label in value if contains else label == value
                    for value in (node.get('text', '').strip(), node.get('content-desc', '').strip()))]
    return min(found, key=lambda node: (bounds(node)[2] - bounds(node)[0])
               * (bounds(node)[3] - bounds(node)[1])) if found else None


def fixture():
    return ET.fromstring('''<hierarchy>
      <node class="android.view.View" bounds="[0,36][1080,1848]">
        <node class="android.view.View" bounds="[702,36][1080,1848]">
          <node class="android.view.View" bounds="[702,259][1080,1258]">
            <node class="android.view.View" bounds="[711,268][1071,1222]" id="drawer">
              <node class="android.view.View" text="خيارات الدخول" bounds="[717,274][1065,361]">
                <node class="android.widget.Button" text="تسجيل الخروج" bounds="[894,283][1059,352]"/>
                <node class="android.widget.Button" text="إعادة الدخول" bounds="[723,283][888,352]"/>
              </node>
              <node class="android.widget.Button" text="الرئيسية" bounds="[717,369][1065,436]" id="drawer-home"/>
              <node class="android.view.View" bounds="[717,841][1065,897]">
                <node class="android.view.View" text="+ الكتب والمكتبة والمخزون 8" bounds="[717,841][1065,895]"/>
              </node>
              <node class="android.view.View" bounds="[717,898][1065,954]" id="finance-group">
                <node class="android.view.View" text="+ الإدارة المالية 10" bounds="[717,898][1065,952]" id="finance-summary"/>
              </node>
              <node class="android.view.View" text="+ إدارة المواصلات 4" bounds="[717,955][1065,1011]"/>
            </node>
          </node>
        </node>
        <node class="android.view.View" bounds="[0,1746][1080,1848]" id="footer">
          <node class="android.widget.Button" text="الرئيسية" bounds="[999,1758][1080,1839]" id="footer-home"/>
          <node class="android.widget.Button" text="الإدارة المالية" bounds="[738,1758][864,1839]" id="footer-finance"/>
        </node>
        <node class="android.view.View" bounds="[0,36][1080,1848]" id="page">
          <node class="android.widget.Button" text="مركز الإدارة المالية" bounds="[750,500][850,550]" id="page-finance"/>
        </node>
      </node>
    </hierarchy>''')


def settings_fixture():
    # Captured failure-ui.xml from run 47752135395, artifact 16031748600.
    # Keep its settings subtree and breadcrumb geometry; omit unrelated shell
    # content and redundant accessibility attributes. IDs only locate mutations.
    return ET.fromstring('''<hierarchy>
      <node class="android.view.View" bounds="[0,36][1080,1848]" id="shell">
        <node class="android.view.View" text="مسار الشاشة" bounds="[0,183][1080,234]">
          <node class="android.widget.TextView" text="التقارير" bounds="[1008,195][1059,219]"/>
          <node class="android.widget.Button" text="مركز التقارير والتحليلات" clickable="true" bounds="[801,189][984,226]"/>
          <node class="android.widget.TextView" text="إعدادات النظام والمدرسة" bounds="[606,195][775,219]" id="breadcrumb"/>
        </node>
        <node class="android.view.View" bounds="[0,231][1080,1848]">
          <node class="android.view.View" bounds="[12,246][1065,898]" id="settings-page">
            <node class="android.view.View" bounds="[12,246][1065,384]">
              <node class="android.widget.TextView" text="إعدادات النظام والمدرسة" bounds="[672,289][981,336]" id="heading"/>
            </node>
            <node class="android.view.View" bounds="[12,403][1065,519]">
              <node class="android.widget.TextView" text="بحث في الإعدادات" bounds="[957,405][1065,424]" id="search-label"/>
              <node class="android.widget.EditText" clickable="true" enabled="true" password="false" bounds="[12,433][1065,492]" id="search-input"/>
              <node class="android.view.View" text="23 من 23 قسم" bounds="[12,499][1065,519]" id="count"/>
            </node>
            <node class="android.view.View" bounds="[12,538][1065,609]">
              <node class="android.view.View" text="＋ الإدارة المالية 3 قسم" clickable="true" bounds="[13,540][1063,607]" id="finance"/>
            </node>
            <node class="android.view.View" bounds="[12,610][1065,681]">
              <node class="android.view.View" text="＋ إدارة الطلاب 4 قسم" clickable="true" bounds="[13,612][1063,679]" id="students"/>
            </node>
            <node class="android.view.View" bounds="[12,684][1065,753]">
              <node class="android.view.View" text="＋ الإدارة الأكاديمية 7 قسم" clickable="true" bounds="[13,684][1063,753]" id="academic"/>
            </node>
            <node class="android.view.View" bounds="[12,756][1065,825]">
              <node class="android.view.View" text="＋ المستخدمون والصلاحيات والأجهزة والمزامنة 4 قسم" clickable="true" bounds="[13,756][1063,825]" id="accounts"/>
            </node>
            <node class="android.view.View" bounds="[12,828][1065,898]">
              <node class="android.view.View" text="＋ إعدادات المدرسة العامة 5 قسم" clickable="true" bounds="[13,829][1063,897]" id="general"/>
            </node>
          </node>
        </node>
      </node>
    </hierarchy>''')


def settings_rendered(root):
    nodes = visible_nodes(root)
    text = ' '.join(node.get('text', '') + ' ' + node.get('content-desc', '') for node in nodes)
    return destination_rendered730(nodes, text, ROUTES730['settings'][2], 'settings', bounds)


class DrawerNavigationTests(unittest.TestCase):
    def test_real_failure_geometry_selects_accordion_instead_of_smaller_footer(self):
        root = fixture()
        root.find(".//*[@id='page-finance']").set('text', 'مركز إدارة الكتب والمخزون')
        nodes = visible_nodes(root)
        legacy = [node for node in nodes if bounds(node)[0] >= 540]
        self.assertEqual(match_text(legacy, 'الإدارة المالية', True).get('id'), 'footer-finance')
        actual = drawer_controls730(nodes, bounds)
        self.assertEqual(match_text(actual, 'الإدارة المالية', True).get('id'), 'finance-summary')
        self.assertNotIn('footer-finance', [node.get('id') for node in actual])

    def test_open_group_destination_excludes_same_label_in_underlying_page(self):
        root = fixture()
        group = root.find(".//*[@id='finance-group']")
        ET.SubElement(group, 'node', {'class': 'android.widget.Button', 'text': 'مركز الإدارة المالية',
                      'bounds': '[720,955][1062,1024]', 'id': 'drawer-finance'})
        nodes = visible_nodes(root)
        actual = drawer_controls730(nodes, bounds)
        self.assertEqual(match_text(nodes, 'مركز الإدارة المالية').get('id'), 'page-finance')
        self.assertEqual(match_text(actual, 'مركز الإدارة المالية').get('id'), 'drawer-finance')

    def test_home_is_also_scoped_to_drawer_not_bottom_bar(self):
        nodes = visible_nodes(fixture())
        self.assertEqual(match_text(nodes, 'الرئيسية').get('id'), 'footer-home')
        self.assertEqual(match_text(drawer_controls730(nodes, bounds), 'الرئيسية').get('id'), 'drawer-home')

    def test_missing_drawer_destination_does_not_fall_back_to_page(self):
        nodes = visible_nodes(fixture())
        self.assertIsNotNone(match_text(nodes, 'مركز الإدارة المالية'))
        self.assertIsNone(match_text(drawer_controls730(nodes, bounds), 'مركز الإدارة المالية'))

    def test_scrolled_drawer_keeps_hierarchy_without_visible_login_controls(self):
        root = fixture()
        for node in root.iter('node'):
            if node.get('text') in ('خيارات الدخول', 'تسجيل الخروج', 'إعادة الدخول', 'الرئيسية'):
                node.set('bounds', '[0,0][0,0]')
        nodes = visible_nodes(root)
        self.assertIsNone(match_text(nodes, 'تسجيل الخروج'))
        self.assertEqual(match_text(drawer_controls730(nodes, bounds), 'الإدارة المالية', True).get('id'),
                         'finance-summary')

    def test_disabled_and_hidden_destinations_cannot_be_selected(self):
        root = fixture()
        root.find(".//*[@id='finance-summary']").set('enabled', 'false')
        self.assertIsNone(match_text(drawer_controls730(visible_nodes(root), bounds), 'الإدارة المالية', True))
        root.find(".//*[@id='drawer-home']").set('bounds', '[0,0][0,0]')
        self.assertIsNone(match_text(drawer_controls730(visible_nodes(root), bounds), 'الرئيسية'))

    def test_closed_drawer_does_not_accept_right_side_content(self):
        root = fixture()
        drawer = root.find(".//*[@id='drawer']")
        for node in drawer.iter('node'):
            node.set('bounds', '[0,0][0,0]')
        # Closed drawer containers also leave the visible accessibility tree.
        for node in root.iter('node'):
            if node.get('bounds') in ('[702,36][1080,1848]', '[702,259][1080,1258]'):
                node.set('bounds', '[0,0][0,0]')
        nodes = visible_nodes(root)
        self.assertIsNotNone(match_text(nodes, 'الإدارة المالية'))
        self.assertEqual(drawer_controls730(nodes, bounds), [])


class SettingsDestinationTests(unittest.TestCase):
    def test_captured_settings_page_renders_without_replaced_intro(self):
        root = settings_fixture()
        text = ' '.join(node.get('text', '') for node in visible_nodes(root))
        self.assertNotIn('إعدادات عامة دون تكرار تبويبات الإدارات.', text)
        self.assertTrue(settings_rendered(root))

    def test_breadcrumb_cannot_substitute_for_missing_page_heading(self):
        root = settings_fixture()
        root.find(".//*[@id='heading']").set('bounds', '[0,0][0,0]')
        self.assertIsNotNone(match_text(visible_nodes(root), 'إعدادات النظام والمدرسة'))
        self.assertFalse(settings_rendered(root))

    def test_title_and_old_intro_without_settings_controls_are_insufficient(self):
        root = settings_fixture()
        page = root.find(".//*[@id='settings-page']")
        for child in list(page)[1:]:
            page.remove(child)
        ET.SubElement(page, 'node', {'class': 'android.widget.TextView',
                      'text': 'إعدادات عامة دون تكرار تبويبات الإدارات.',
                      'bounds': '[12,403][1065,424]'})
        self.assertFalse(settings_rendered(root))

    def test_each_search_count_and_department_control_is_required(self):
        for control in ('search-label', 'search-input', 'count', 'finance', 'students',
                        'academic', 'accounts', 'general'):
            with self.subTest(control=control):
                root = settings_fixture()
                root.find(".//*[@id='" + control + "']").set('bounds', '[0,0][0,0]')
                self.assertFalse(settings_rendered(root))

    def test_disabled_or_noninteractive_controls_do_not_prove_rendering(self):
        for control in ('search-input', 'finance', 'students', 'academic', 'accounts', 'general'):
            for attribute in ('enabled', 'clickable'):
                with self.subTest(control=control, attribute=attribute):
                    root = settings_fixture()
                    root.find(".//*[@id='" + control + "']").set(attribute, 'false')
                    self.assertFalse(settings_rendered(root))

    def test_unrelated_input_outside_settings_page_cannot_replace_search(self):
        root = settings_fixture()
        field = root.find(".//*[@id='search-input']")
        parent = next(node for node in root.iter('node') if field in list(node))
        parent.remove(field)
        root.find(".//*[@id='shell']").append(field)
        self.assertFalse(settings_rendered(root))

    def test_open_drawer_blocks_underlying_settings_page(self):
        root = settings_fixture()
        root.find(".//*[@id='shell']").append(fixture().find('node'))
        self.assertIsNotNone(match_text(visible_nodes(root), 'تسجيل الخروج'))
        self.assertFalse(settings_rendered(root))

    def test_scrolled_open_drawer_still_blocks_underlying_settings_page(self):
        root = settings_fixture()
        drawer = fixture().find('node')
        for node in drawer.iter('node'):
            if node.get('text') in ('خيارات الدخول', 'تسجيل الخروج', 'إعادة الدخول', 'الرئيسية'):
                node.set('bounds', '[0,0][0,0]')
        root.find(".//*[@id='shell']").append(drawer)
        self.assertIsNone(match_text(visible_nodes(root), 'تسجيل الخروج'))
        self.assertTrue(drawer_controls730(visible_nodes(root), bounds))
        self.assertFalse(settings_rendered(root))


def original_save_helpers():
    # Execute the inherited gate's actual timestamp/ACK oracle, without its
    # command-line runner or any Android process. Do not duplicate or relax it.
    runner = Path(__file__).resolve().parents[1] / 'school723' / 'run-first-download724.py'
    source = ast.parse(runner.read_text(encoding='utf-8'))
    wanted = {'timestamp', 'completed_save'}
    selected = [node for node in source.body
                if isinstance(node, ast.FunctionDef) and node.name in wanted]
    if {node.name for node in selected} != wanted:
        raise AssertionError('The original production native ACK helpers are required.')

    def require(condition, message):
        if not condition:
            raise RuntimeError(message)

    namespace = {'datetime': datetime, 'require': require}
    exec(compile(ast.Module(body=selected, type_ignores=[]), str(runner), 'exec'), namespace)
    return namespace


def settled_save(seq='1', generation='7', *, second=10):
    # Same public diagnostic shape as the actual seq1/gen7 and seq2/gen8
    # captures. The timestamp is after the synthetic current document began.
    phases = ('reading-start', 'reading-complete', 'sqlite-committed', 'ack-delivered')
    return [{'seq': str(seq), 'generation': str(generation), 'phase': phase,
             'characters': 0 if index == 0 else 21171, 'chunkCharacters': 192000,
             'chunks': 0 if index == 0 else 1, 'readMs': 0 if index == 0 else 12,
             'sqliteMs': 893 if index >= 2 else 0, 'durableWritten': index >= 2,
             'at': f'2026-12-07T07:39:{second:02d}.{index:03d}+00:00'}
            for index, phase in enumerate(phases)]


def settled_startup(document='SYNTHETIC-DOCUMENT732'):
    return [{'generation': document, 'phase': phase,
             'utc': f'2026-12-07T07:39:0{index}.000+00:00',
             'elapsedMs': index * 1000, 'bytes': 195300 if index == 1 else None}
            for index, phase in enumerate(('prepare-begin', 'sqlite-ready', 'readiness-ready'))]


def settled_ui(*, indicator='متزامن', home=True,
               enabled=True, visible=True, indicator_class='android.widget.Button'):
    root = ET.Element('hierarchy')
    shell = ET.SubElement(root, 'node', {'class': 'android.view.View',
                          'package': 'com.alhumairi.schoolmanagement',
                          'enabled': 'true', 'bounds': '[0,36][1080,1848]'})
    if home:
        for index, label in enumerate(('Synthetic settled school732', 'Synthetic manager732', 'الرئيسية')):
            ET.SubElement(shell, 'node', {'class': 'android.widget.TextView', 'text': label,
                          'package': 'com.alhumairi.schoolmanagement',
                          'enabled': 'true', 'bounds': f'[12,{250 + index * 60}][1065,{300 + index * 60}]'})
    if indicator is not None:
        # The failed academic/attendance capture exposed this exact button
        # geometry and the aria-label suffix, even before native reading-start.
        ET.SubElement(shell, 'node', {'class': indicator_class,
                      'text': indicator + '؛ فتح تفاصيل المزامنة',
                      'package': 'com.alhumairi.schoolmanagement',
                      'enabled': str(enabled).lower(), 'clickable': 'true',
                      'bounds': '[579,108][879,174]' if visible else '[0,0][0,0]'})
    nodes = visible_nodes(root)
    return nodes, ' '.join(node.get('text', '') + ' ' + node.get('content-desc', '') for node in nodes)


class SettlingRuntime:
    """Feed observed UI/trace frames; only time and external observations are fake."""
    document = 'SYNTHETIC-DOCUMENT732'
    school = 'Synthetic settled school732'

    def __init__(self, observed=None):
        self.now = 0.0
        self.observed = observed or (lambda _now: {})
        self.observations = []
        self.stages = []
        helpers = original_save_helpers()
        self.runtime = {'require': helpers['require'], 'timestamp': helpers['timestamp'],
                        'completed_save': helpers['completed_save'], 'safety': self.safety,
                        'dump': self.dump, 'bounds': bounds, 'stage': self.stage,
                        'APP': 'com.alhumairi.schoolmanagement', 'MANAGER_NAME': 'Synthetic manager732'}

    def frame(self):
        return self.observed(self.now)

    def safety(self):
        frame = self.frame()
        return frame.get('startup', settled_startup()), frame.get('saves', settled_save())

    def dump(self):
        frame = self.frame()
        self.observations.append(self.now)
        return settled_ui(**frame.get('ui', {}))

    def stage(self, name, **fields):
        self.stages.append((name, fields))

    def sleep(self, seconds):
        self.now += float(seconds)

    def settle(self, deadline=8.0, expected_document=None, *, offline=False):
        with patch.object(navigation730.time, 'monotonic', side_effect=lambda: self.now), \
                patch.object(navigation730.time, 'sleep', side_effect=self.sleep):
            return navigation730.settle_before_navigation730(
                self.runtime, 'warm', self.school, deadline=deadline,
                expected_document=self.document if expected_document is None else expected_document,
                offline=offline)


class NavigationRuntime(SettlingRuntime):
    """Drive the real route loop with synthetic observed drawer/content nodes."""

    def __init__(self, *, unexpected_save=False):
        super().__init__()
        self.drawer = False
        self.route = 'dashboard'
        self.trace = settled_save()
        self.unexpected_save = unexpected_save
        self.captures = []
        self.proofs = []
        self.runtime.update(safety=self.safety, dump=self.dump, open_menu=self.open_menu,
                            match_text=match_text, tap=self.tap, shell=lambda *args: None,
                            capture=self.capture, PROOF=Path('/synthetic-navigation732'),
                            write_json=lambda path, value: self.proofs.append((path, value)))

    def safety(self):
        return settled_startup(), self.trace

    def open_menu(self):
        self.drawer = True

    def dump(self):
        self.observations.append(self.now)
        if not self.drawer:
            nodes, text = settled_ui(indicator='محفوظ محليًا · انتظار الاتصال',
                                     home=self.route == 'dashboard')
            if self.route != 'dashboard':
                label = ROUTES730[self.route][2][0]
                nodes.append(ET.Element('node', {'class': 'android.widget.TextView',
                             'text': label, 'enabled': 'true', 'bounds': '[12,250][1065,320]'}))
                text += ' ' + label
            return nodes, text
        root = ET.Element('hierarchy')
        drawer = ET.SubElement(root, 'node', {'class': 'android.view.View',
                               'bounds': '[702,36][1080,1848]', 'enabled': 'true'})
        groups = {}
        for route, (group, label, _expected) in ROUTES730.items():
            if group not in groups:
                groups[group] = ET.SubElement(drawer, 'node', {'class': 'android.view.View',
                                             'bounds': '[711,250][1071,1800]', 'enabled': 'true'})
                ET.SubElement(groups[group], 'node', {'class': 'android.view.View',
                              'text': '+ ' + group + ' 3', 'bounds': '[717,259][1065,295]',
                              'enabled': 'true', 'test-action': 'group'})
            ET.SubElement(groups[group], 'node', {'class': 'android.widget.Button',
                          'text': label, 'bounds': '[717,310][1065,370]', 'enabled': 'true',
                          'test-action': 'route', 'test-route': route})
        ET.SubElement(drawer, 'node', {'class': 'android.widget.Button', 'text': 'الرئيسية',
                      'bounds': '[717,185][1065,245]', 'enabled': 'true',
                      'test-action': 'route', 'test-route': 'dashboard'})
        nodes = visible_nodes(root)
        return nodes, ' '.join(node.get('text', '') for node in nodes)

    def tap(self, node):
        if node.get('test-action') == 'route':
            self.route = node.get('test-route')
            self.drawer = False

    def capture(self, name, **_options):
        self.captures.append(name)
        if self.unexpected_save and name.endswith('-students'):
            self.trace = self.trace + settled_save('2', '8', second=20)

    def navigate(self):
        with patch.object(navigation730.time, 'monotonic', side_effect=lambda: self.now), \
                patch.object(navigation730.time, 'sleep', side_effect=self.sleep):
            return navigation730.navigate730(self.runtime, 'cold', self.school,
                                             deadline=30.0, expected_document=self.document)


class PreNavigationSettlingTests(unittest.TestCase):
    def test_observed_idle_and_complete_current_document_save_need_full_stable_interval(self):
        h = SettlingRuntime()
        startup, saves, proof = h.settle()
        self.assertGreaterEqual(h.now, 2.5)
        self.assertEqual(startup, settled_startup())
        self.assertEqual(saves, settled_save())
        self.assertIsInstance(proof, dict)
        self.assertGreaterEqual(len(h.observations), 2)

    def test_online_boundary_rejects_offline_retry_pending_and_problem_labels(self):
        labels = ['محفوظ محليًا · انتظار الاتصال', 'محفوظ محليًا · إعادة المحاولة تلقائيًا',
                  'عمليات محفوظة للإرسال: 1', 'بانتظار التحقق من المزامنة',
                  'توجد مشكلة تحتاج معالجة']
        for label in labels:
            with self.subTest(label=label):
                with self.assertRaises(RuntimeError):
                    SettlingRuntime(lambda _now, label=label: {'ui': {'indicator': label}}).settle(deadline=3.0)

    def test_offline_boundary_requires_exact_observed_offline_indicator(self):
        h = SettlingRuntime(lambda _now: {'ui': {'indicator': 'محفوظ محليًا · انتظار الاتصال'}})
        _, saves, _ = h.settle(offline=True)
        self.assertEqual(saves, settled_save())
        self.assertGreaterEqual(h.now, 2.5)
        for label in ('متزامن', 'محفوظ محليًا · إعادة المحاولة تلقائيًا',
                      'بانتظار التحقق من المزامنة', 'توجد مشكلة تحتاج معالجة'):
            with self.subTest(label=label):
                with self.assertRaises(RuntimeError):
                    SettlingRuntime(lambda _now, label=label: {'ui': {'indicator': label}}).settle(
                        deadline=3.0, offline=True)

    def test_preexisting_preparation_blocks_even_without_new_native_reading_start(self):
        h = SettlingRuntime(lambda now: {'ui': {'indicator': 'جارٍ تجهيز المزامنة في الخلفية'}}
                            if now < 1.0 else {})
        _, saves, _ = h.settle()
        self.assertEqual(saves, settled_save())
        self.assertGreaterEqual(h.now, 3.5,
                                'Quiet time must begin after Worker preparation becomes visibly settled.')

    def test_busy_poll_between_quiet_observations_restarts_stability_window(self):
        h = SettlingRuntime(lambda now: {'ui': {'indicator': 'جارٍ التحقق من تغييرات الخادم'}}
                            if 1.5 <= now < 2.5 else {})
        h.settle()
        self.assertGreaterEqual(h.now, 5.0,
                                'An initial quiet frame cannot cover a later two-second polling cycle.')

    def test_later_pending_native_write_cannot_reuse_earlier_completed_ack(self):
        complete = settled_save() + settled_save('2', '8', second=20)
        pending = complete[:-1]
        h = SettlingRuntime(lambda now: {'saves': pending if now < 1.0 else complete})
        _, saves, _ = h.settle()
        self.assertEqual(saves, complete)
        self.assertGreaterEqual(h.now, 3.5)

    def test_completed_additional_save_resets_full_trace_stability(self):
        before = settled_save()
        after = before + settled_save('2', '8', second=20)
        h = SettlingRuntime(lambda now: {'saves': before if now < 2.0 else after})
        _, saves, _ = h.settle()
        self.assertEqual(saves, after)
        self.assertGreaterEqual(h.now, 4.5,
                                'A new completed checkpoint still changes the measured baseline.')

    def test_missing_unknown_hidden_disabled_or_nonbutton_indicator_never_proves_idle(self):
        cases = [{'indicator': None}, {'indicator': 'حالة غير معروفة'}, {'visible': False},
                 {'enabled': False}, {'indicator_class': 'android.widget.TextView'}]
        for ui in cases:
            with self.subTest(ui=ui):
                with self.assertRaises(RuntimeError):
                    SettlingRuntime(lambda _now, ui=ui: {'ui': ui}).settle(deadline=3.0)

    def test_busy_indicators_including_review_suffix_never_prove_idle(self):
        labels = ['جارٍ تجهيز المزامنة في الخلفية', 'جارٍ الحفظ على الجهاز',
                  'جارٍ إرسال التغييرات', 'جارٍ استقبال تغييرات الخادم',
                  'جارٍ حفظ التغييرات على الجهاز', 'جارٍ تجهيز مراجعة المزامنة',
                  'جارٍ تجهيز المزامنة في الخلفية · توجد عمليات تحتاج مراجعة']
        for label in labels:
            with self.subTest(label=label):
                with self.assertRaises(RuntimeError):
                    SettlingRuntime(lambda _now, label=label: {'ui': {'indicator': label}}).settle(deadline=3.0)

    def test_missing_authenticated_home_never_proves_settled_boundary(self):
        with self.assertRaises(RuntimeError):
            SettlingRuntime(lambda _now: {'ui': {'home': False}}).settle(deadline=3.0)

    def test_missing_wrong_or_replaced_document_is_rejected(self):
        cases = [lambda _now: {'startup': []},
                 lambda _now: {'startup': settled_startup('OTHER-DOCUMENT732')},
                 lambda now: {'startup': settled_startup('OTHER-DOCUMENT732')} if now >= 1.0 else {}]
        for observed in cases:
            with self.subTest(observed=observed):
                with self.assertRaises(RuntimeError):
                    SettlingRuntime(observed).settle(deadline=4.0)

    def test_each_current_document_reading_start_requires_all_ordered_durable_phases(self):
        original = settled_save()
        cases = [('no save', [])]
        for phase in ('reading-complete', 'sqlite-committed', 'ack-delivered'):
            cases.append(('missing ' + phase, [dict(row) for row in original if row['phase'] != phase]))
        swapped = [dict(row) for row in original]
        swapped[2], swapped[3] = swapped[3], swapped[2]
        cases.append(('out of order', swapped))
        for phase in ('sqlite-committed', 'ack-delivered'):
            rows = [dict(row) for row in original]
            next(row for row in rows if row['phase'] == phase)['durableWritten'] = False
            cases.append(('not durable ' + phase, rows))
        for key in ('seq', 'generation'):
            rows = [dict(row) for row in original]
            rows[-1][key] = '99'
            cases.append(('mismatched ACK ' + key, rows))
        for label, rows in cases:
            with self.subTest(label=label):
                with self.assertRaises(RuntimeError):
                    SettlingRuntime(lambda _now, rows=rows: {'saves': rows}).settle(deadline=3.0)

    def test_unbounded_or_empty_committed_packet_is_not_an_accepted_ack(self):
        for characters in (0, 32 * 1024**2):
            rows = [dict(row) for row in settled_save()]
            for row in rows:
                if row['phase'] in ('sqlite-committed', 'ack-delivered'):
                    row['characters'] = characters
            with self.subTest(characters=characters):
                with self.assertRaises(RuntimeError):
                    SettlingRuntime(lambda _now, rows=rows: {'saves': rows}).settle(deadline=3.0)

    def test_previous_document_ack_cannot_complete_reused_sequence_and_generation(self):
        previous = settled_save()
        for row in previous:
            row['at'] = row['at'].replace('07:39:', '07:38:')
        pending = settled_save()[:-1]
        with self.assertRaises(RuntimeError):
            SettlingRuntime(lambda _now: {'saves': previous + pending}).settle(deadline=3.0)

    def test_previous_occurrence_ack_cannot_complete_restarted_same_sequence_and_generation(self):
        rows = settled_save() + settled_save(second=20)[:-1]
        with self.assertRaises(RuntimeError):
            SettlingRuntime(lambda _now: {'saves': rows}).settle(deadline=3.0)

    def test_remaining_original_deadline_cannot_be_extended_to_obtain_quiet_interval(self):
        h = SettlingRuntime()
        with self.assertRaises(RuntimeError):
            h.settle(deadline=2.0)
        self.assertLessEqual(h.now, 2.5,
                             'Settling may not allocate a fresh navigation or first-download budget.')

    def test_actual_navigation_keeps_zero_new_native_save_assertion_after_settling(self):
        h = NavigationRuntime(unexpected_save=True)
        with self.assertRaisesRegex(RuntimeError, 'unexpected native save'):
            h.navigate()
        self.assertIn('navigation730-cold-students', h.captures)
        self.assertEqual(h.route, 'dashboard')
        self.assertEqual(h.proofs, [], 'A failed read-only assertion must not emit successful navigation proof.')

    def test_actual_navigation_emits_proof_only_with_no_new_save_after_settling(self):
        h = NavigationRuntime()
        result = h.navigate()
        self.assertTrue(result['noNativeSaveStarted'])
        self.assertTrue(result['nativeDocumentUnchanged'])
        self.assertEqual([item['route'] for item in result['actions']],
                         ['students', 'academic', 'accounts', 'reports', 'sync'])
        self.assertEqual(len(h.proofs), 1)


if __name__ == '__main__':
    unittest.main(verbosity=2)
