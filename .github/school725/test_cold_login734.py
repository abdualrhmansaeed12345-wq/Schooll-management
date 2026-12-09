"""Regressions from734: accessible login fields can precede native touch readiness.

Reuse the actual adapted blocks and original home/ACK acceptance helpers.
Only the Android transport is simulated; no production state is injected.
"""
import json
import unittest
import xml.etree.ElementTree as ET

import cold_login734
import test_first_download725 as original_tests


class NativeCoverRegression734(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        original_tests.ColdLogin732.setUpClass()

    def case(self, phase='cold', **options):
        return original_tests.ColdLogin732().case(phase, **options)

    def guard(self, case, phase='cold'):
        case.namespace['launch']()
        return cold_login734.guarded_cold_login734(
            case.namespace, phase, case.namespace['previous'], deadline=600)

    def assert_no_submit(self, case):
        self.assertFalse(any(event == ('tap', 'تسجيل الدخول') for event in case.events))

    def assert_private(self, case, error=''):
        serialized = json.dumps(case.state['proof'], ensure_ascii=False) + str(error)
        for value in case.namespace['CONFIG'].values():
            self.assertNotIn(value, serialized)
        self.assertNotIn('\u2022', serialized)
        self.assertFalse(case.state['proof']['credentialValuesRecorded'])

    def test_adapted_cold_login_never_types_through_native_cover(self):
        # Red before the fix: the real adapted sequence typed as soon as labels
        # appeared, while MainPage.InputTransparent still blocked native input.
        for phase in ('cold', 'reopened'):
            with self.subTest(phase=phase):
                case = self.case(phase)
                launch, shell = case.namespace['launch'], case.namespace['shell']
                inputs = []

                def visible_before_touch_ready():
                    launch()
                    case.state['form_at'] = 0

                def observed_shell(*command, **options):
                    if command[:2] == ('input', 'text'):
                        inputs.append((case.clock.now, case.state['native_ready_at']))
                    return shell(*command, **options)

                case.namespace.update(launch=visible_before_touch_ready, shell=observed_shell)
                case.run()
                self.assertEqual(len(inputs), 3)
                self.assertTrue(all(entered >= ready for entered, ready in inputs))
                self.assertTrue(case.state['proof']['nativeReadyBeforeInput'])
                self.assertEqual(case.state['proof']['focusVerified'],
                                 {'school': True, 'username': True, 'password': True})
                self.assertEqual(case.events.count(('tap', 'تسجيل الدخول')), 1)
                self.assertTrue(case.namespace[phase]['save']['ackDelivered'])
                self.assert_private(case)

    def test_recorded_empty_login_form_passes_old_shape_but_fails_retained_credentials(self):
        # Exact observed field/label bounds and empty state from failure-ui.xml.
        root = ET.fromstring('''<hierarchy>
          <node class="android.widget.TextView" text="اسم المستخدم" bounds="[819,786][910,807]"/>
          <node class="android.widget.EditText" text="" password="false" bounds="[169,813][910,858]"/>
          <node class="android.widget.TextView" text="كلمة المرور" bounds="[843,883][910,904]"/>
          <node class="android.widget.EditText" text="" password="true" bounds="[313,909][910,952]"/>
          <node class="android.widget.TextView" text="رمز المدرسة المختصر" bounds="[778,975][910,996]"/>
          <node class="android.widget.EditText" text="SCH-DOWNLOAD" password="false" bounds="[169,1003][910,1047]"/>
        </hierarchy>''')
        nodes = list(root)
        for node in nodes:
            node.set('package', 'com.alhumairi.schoolmanagement')
            node.set('enabled', 'true')
        fields = self.case().namespace['observed_login_fields'](nodes)
        self.assertIsNotNone(fields)
        result = cold_login734.retained_credentials734(
            fields, {'username': 'synthetic-manager', 'schoolId': 'SCH-DOWNLOAD'})
        self.assertEqual(result, {'usernameMatches': False, 'schoolMatches': True,
                                  'passwordProtectedNonempty': False})

    def test_old_readiness_missing_prepare_and_missing_projection_never_release_input(self):
        for missing in ('fresh_document', 'sqlite', 'prepare-begin'):
            with self.subTest(missing=missing):
                case = self.case(**({missing: False} if missing != 'prepare-begin' else {}))
                if missing == 'prepare-begin':
                    safety = case.namespace['safety']

                    def no_prepare():
                        startup, saves = safety()
                        return [row for row in startup if row['phase'] != 'prepare-begin'], saves

                    case.namespace['safety'] = no_prepare
                with self.assertRaises(cold_login734.ColdLogin734Error) as caught:
                    self.guard(case)
                self.assertEqual(caught.exception.code, 'original-deadline-expired')
                self.assertEqual(case.clock.now, 600)
                self.assertEqual(case.state['typed'], {})
                self.assert_no_submit(case)

    def test_missing_generation_terminal_failure_and_unbounded_projection_fail_before_input(self):
        for defect, code in (('generation', 'invalid-document-generation'),
                             ('terminal', 'native-startup-failed'),
                             ('projection', 'invalid-startup-projection')):
            with self.subTest(defect=defect):
                case = self.case()
                safety = case.namespace['safety']

                def broken():
                    startup, saves = safety()
                    if defect == 'generation':
                        startup[0]['generation'] = None
                    elif defect == 'terminal':
                        startup.append({'phase': 'prepare-failed', 'generation': case.state['generation']})
                    else:
                        next(row for row in startup if row['phase'] == 'sqlite-ready')['bytes'] = 32 * 1024**2
                    return startup, saves

                case.namespace['safety'] = broken
                with self.assertRaises(cold_login734.ColdLogin734Error) as caught:
                    self.guard(case)
                self.assertEqual(caught.exception.code, code)
                self.assertEqual(case.state['typed'], {})
                self.assert_no_submit(case)

    def test_recoverable_readiness_probe_timeout_can_precede_valid_native_ready(self):
        case = self.case()
        safety = case.namespace['safety']

        def recovered_probe():
            startup, saves = safety()
            startup.insert(1, {'phase': 'readiness-failed', 'exceptionType': 'System.TimeoutException',
                               'generation': case.state['generation']})
            return startup, saves

        case.namespace['safety'] = recovered_probe
        self.assertTrue(self.guard(case)['completed'])

    def test_generation_switch_during_input_stops_without_login_retry(self):
        case = self.case()
        shell = case.namespace['shell']

        def switch_after_school(*command, **options):
            result = shell(*command, **options)
            if command[:2] == ('input', 'text'):
                case.state['generation'] = 'd' * 32
            return result

        case.namespace['shell'] = switch_after_school
        with self.assertRaises(cold_login734.ColdLogin734Error) as caught:
            self.guard(case)
        self.assertEqual(caught.exception.code, 'document-changed-during-login')
        self.assertEqual(set(case.state['typed']), {'schoolId'})
        self.assert_no_submit(case)

    def test_focus_is_checked_without_requiring_ime_clipped_other_fields(self):
        case = self.case()
        dump = case.namespace['dump']

        def clipped():
            nodes, text = dump()
            if case.state.get('keyboard'):
                field = next(node for node in nodes if node.get('focused') == 'true')
                index = nodes.index(field)
                return nodes[index - 1:index + 1], text
            return nodes, text

        case.namespace['dump'] = clipped
        self.assertTrue(self.guard(case)['completed'])

    def test_unfocused_or_wrong_label_field_fails_before_any_text_input(self):
        for wrong_identity in (False, True):
            with self.subTest(wrong_identity=wrong_identity):
                case = self.case()
                shell = case.namespace['shell']

                def miss_focus(*command, **options):
                    result = shell(*command, **options)
                    if command[:2] == ('input', 'tap'):
                        for node in case.nodes:
                            node['focused'] = ('true' if wrong_identity and node.get('resource-id') == 'username'
                                               else 'false')
                    return result

                case.namespace['shell'] = miss_focus
                with self.assertRaises(cold_login734.ColdLogin734Error) as caught:
                    self.guard(case)
                self.assertEqual(caught.exception.code, 'school-focus-not-observed')
                self.assertEqual(case.state['typed'], {})
                self.assert_no_submit(case)
                self.assert_private(case, caught.exception)

    def test_lost_username_is_rejected_before_password_or_submit(self):
        case = self.case()
        shell = case.namespace['shell']

        def lose_value(*command, **options):
            result = shell(*command, **options)
            if command[:2] == ('input', 'text') and case.state['focused']['resource-id'] == 'username':
                case.state['focused']['text'] = ''
            return result

        case.namespace['shell'] = lose_value
        with self.assertRaises(cold_login734.ColdLogin734Error) as caught:
            self.guard(case)
        self.assertEqual(caught.exception.code, 'username-input-not-retained')
        self.assertNotIn('password', case.state['typed'])
        self.assert_no_submit(case)

    def test_pre_submit_reset_fails_fast_and_proof_never_records_credentials(self):
        case = self.case()
        dump = case.namespace['dump']
        settled_password_reads = []

        def reset_before_submit():
            nodes, text = dump()
            if len(case.state['typed']) == 3 and not case.state.get('keyboard'):
                settled_password_reads.append(True)
                if len(settled_password_reads) == 2:
                    for node in nodes:
                        if node.get('resource-id') in ('username', 'password'):
                            node['text'] = ''
            return nodes, text

        case.namespace['dump'] = reset_before_submit
        with self.assertRaises(cold_login734.ColdLogin734Error) as caught:
            self.guard(case)
        self.assertEqual(caught.exception.code, 'credentials-not-retained-before-submit')
        self.assert_no_submit(case)
        self.assert_private(case, caught.exception)

    def test_password_protection_and_nonempty_value_without_assuming_mask_glyphs(self):
        case = self.case()
        fields = case.namespace['observed_login_fields'](case.nodes)
        for node, value in zip(fields, ('synthetic-manager732', 'masked-last-character', 'SCH-COLD732')):
            node['text'] = value
        checked = cold_login734.retained_credentials734(fields, case.namespace['CONFIG'])
        self.assertTrue(checked['passwordProtectedNonempty'])
        self.assertNotIn('masked-last-character', json.dumps(checked))
        fields[1]['password'] = 'false'
        self.assertFalse(cold_login734.retained_credentials734(fields, case.namespace['CONFIG'])['passwordProtectedNonempty'])

    def test_normal_submit_hands_new_generation_to_unchanged_home_and_ack_verifier(self):
        case = self.case()
        shell = case.namespace['shell']

        def normal_login_mount(*command, **options):
            result = shell(*command, **options)
            if command[:2] == ('input', 'tap') and case.state['authenticated']:
                case.state['generation'] = 'd' * 32
            return result

        case.namespace['shell'] = normal_login_mount
        report = self.guard(case)
        self.assertTrue(report['completed'])
        home = case.namespace['wait_home'](case.namespace['INITIAL_NAME'], case.namespace['previous'],
                                          timeout=600 - case.clock.now)
        self.assertEqual(home['documentGeneration'], 'd' * 32)
        self.assertTrue(home['authenticatedManagerHome'])
        self.assertTrue(home['save']['ackDelivered'])
        self.assertEqual(case.events.count(('tap', 'تسجيل الدخول')), 1)


if __name__ == '__main__':
    unittest.main(verbosity=2)
