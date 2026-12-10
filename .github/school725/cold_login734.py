"""Observe native readiness and real login input within the original cold budget.

Accessibility can expose the WebView while MainPage still blocks native touches.
This helper never creates a session, injects JavaScript, retries a login, or
changes the original home/durable-save acceptance predicate.
"""
from __future__ import annotations

import math
import re

from ime_visibility734 import observe_ime_visibility734


_LABELS = {'username': 'اسم المستخدم', 'password': 'كلمة المرور', 'school': 'رمز المدرسة'}
_INDEX = {'username': 0, 'password': 1, 'school': 2}


class ColdLogin734Error(RuntimeError):
    def __init__(self, code):
        self.code = code
        detail = ('exceeded the original 600 second navigation deadline'
                  if code == 'original-deadline-expired' else code)
        super().__init__('Cold login734 failed: ' + detail)


def focused_login_field734(api, nodes, role):
    """Identify just the focused field; the IME may clip the other two fields."""
    fields = [node for node in api['edits'](nodes) if node.get('focused') == 'true']
    if len(fields) != 1:
        return None
    field = fields[0]
    if (field.get('password') == 'true') != (role == 'password'):
        return None
    left, top, right, bottom = api['bounds'](field)
    if not (0 <= left < right <= 1080 and 0 <= top < bottom <= 1920):
        return None
    label = _LABELS[role]
    for node in nodes:
        values = (node.get('text', '').strip(), node.get('content-desc', '').strip())
        if (node.get('package') != api['APP'] or not api['visible'](node)
                or not any(label in value if role == 'school' else label == value for value in values)):
            continue
        x1, _, x2, y2 = api['bounds'](node)
        if 0 <= top - y2 <= 120 and x1 < right and x2 > left:
            return field
    return None


def retained_credentials734(fields, config):
    """Return only safe predicates; never return a credential or its mask."""
    password = fields[1].get('text', '')
    return {
        'usernameMatches': fields[0].get('text', '') == config['username'],
        'schoolMatches': fields[2].get('text', '') == config['schoolId'],
        # Android may expose a transient final character or use a different
        # mask glyph. Require its protected-password flag and a retained value,
        # but never inspect an assumed alphabet or publish the value/mask.
        'passwordProtectedNonempty': fields[1].get('password') == 'true' and bool(password),
    }


def guarded_cold_login734(api, phase, previous_generations, *, deadline):
    """Submit once, using ordinary Android input, after observed native readiness."""
    clock = api['time']
    started = clock.monotonic()
    report = {'format': 1, 'phase': phase, 'completed': False,
              'nativeReadyBeforeInput': False, 'newDocumentVerified': False,
              'originalDeadlineRetained': True, 'submittedOnce': False,
              'focusVerified': {}, 'retained': {}, 'credentialValuesRecorded': False}
    generation = None
    step = 'native-readiness'

    def fail(code):
        raise ColdLogin734Error(code)

    def remaining():
        value = deadline - clock.monotonic()
        if not math.isfinite(value) or value <= 0:
            fail('original-deadline-expired')
        return value

    def observe(*, require_ready=False):
        nonlocal generation
        remaining()
        startup, _ = api['safety']()  # Preserve the original terminal BAD_PHASES contract.
        remaining()
        latest = next((row for row in reversed(startup) if row.get('phase') == 'prepare-begin'), None)
        if latest is None:
            if generation is not None:
                fail('current-document-missing')
            return False
        candidate = latest.get('generation')
        if not isinstance(candidate, str) or not re.fullmatch(r'[a-f0-9]{32}', candidate):
            fail('invalid-document-generation')
        if generation is None:
            if candidate in previous_generations:
                return False  # Old warm readiness cannot release cold input.
            generation = candidate
            report['documentGeneration'] = generation
            report['newDocumentVerified'] = True
        if candidate != generation or candidate in previous_generations:
            fail('document-changed-during-login')
        current = [row for row in startup if row.get('generation') == generation]
        if any(row.get('phase') in api['BAD_PHASES'] for row in current):
            fail('native-startup-failed')
        ready = any(row.get('phase') == 'readiness-ready' for row in current)
        sqlite = next((row for row in current if row.get('phase') == 'sqlite-ready'), None)
        if sqlite is not None and (type(sqlite.get('bytes')) is not int or not 0 < sqlite['bytes'] < 32 * 1024**2):
            fail('invalid-startup-projection')
        # Earlier readiness-failed probe timeouts may recover, as in the real
        #734 trace. They are not terminal failures in the original safety().
        valid = ready and sqlite is not None
        if require_ready and not valid:
            fail('native-readiness-lost')
        return valid

    def same_document():
        observe(require_ready=True)

    def pause(seconds):
        clock.sleep(min(seconds, remaining()))
        remaining()

    def shell(*command):
        same_document()
        result = api['shell'](*command, timeout=min(90, remaining()))
        same_document()
        return result

    def tap(node, *, submit=False):
        left, top, right, bottom = api['bounds'](node)
        if right <= left or bottom <= top:
            fail('input-target-not-visible')
        if submit:
            same_document()
            report['submitAttempted'] = True
            api['shell']('input', 'tap', (left + right) // 2, (top + bottom) // 2,
                         timeout=min(90, remaining()))
            report['submittedOnce'] = True
            remaining()
        else:
            shell('input', 'tap', (left + right) // 2, (top + bottom) // 2)
        pause(.4)

    def read_form():
        same_document()
        # Reuse the original labelled-field observer and normal scroll gestures.
        fields = api['reveal_login_fields'](timeout=remaining())
        same_document()
        return fields

    try:
        if phase not in ('cold', 'reopened'):
            fail('unexpected-cold-phase')
        remaining()
        while not observe():
            pause(.25)
        report['nativeReadyBeforeInput'] = True
        completed_roles = []
        keys = {'school': 'schoolId', 'username': 'username', 'password': 'password'}
        predicates = {'school': 'schoolMatches', 'username': 'usernameMatches',
                      'password': 'passwordProtectedNonempty'}
        for role in ('school', 'username', 'password'):
            step = role + '-input'
            fields = read_form()
            tap(fields[_INDEX[role]])
            nodes, _ = api['dump']()
            same_document()
            if focused_login_field734(api, nodes, role) is None:
                fail(role + '-focus-not-observed')
            report['focusVerified'][role] = True
            value = api['CONFIG'][keys[role]]
            if not isinstance(value, str) or not value.isascii() or '\n' in value or len(value) > 2048:
                fail('unexpected-synthetic-input')
            shell('input', 'keycombination', 'KEYCODE_CTRL_LEFT', 'KEYCODE_A')
            shell('input', 'keyevent', 'KEYCODE_DEL')
            shell('input', 'text', value.replace(' ', '%s'))
            same_document()
            keyboard_shown = observe_ime_visibility734(api['ADB'], timeout=min(90, remaining()))
            same_document()
            if keyboard_shown:
                shell('input', 'keyevent', 'KEYCODE_BACK')
            pause(.4)
            fields = read_form()
            completed_roles.append(role)
            retained = retained_credentials734(fields, api['CONFIG'])
            report['retained'] = retained
            if not all(retained[predicates[entered]] for entered in completed_roles):
                fail(role + '-input-not-retained')

        step = 'before-submit'
        nodes, _ = api['dump']()
        same_document()
        fields = api['observed_login_fields'](nodes)
        if fields is None:
            fail('login-form-changed-before-submit')
        report['retained'] = retained_credentials734(fields, api['CONFIG'])
        if not all(report['retained'].values()):
            fail('credentials-not-retained-before-submit')
        button = api['match_text'](nodes, 'تسجيل الدخول')
        if (button is None or button.get('package') != api['APP']
                or button.get('class') != 'android.widget.Button' or button.get('clickable') != 'true'):
            fail('login-submit-control-not-observed')
        # Use the very same observed tree as the pre-submit value check. No
        # blind retry, second login attempt, or application state injection.
        step = 'submit'
        # Input generation stays pinned up to dispatch. A normal login may
        # mount a new native document; unchanged wait_home owns its generation,
        # authenticated identity, SQLite projection and durable ACK afterward.
        tap(button, submit=True)
        report['completed'] = True
        return report
    except Exception as error:
        report['failureCode'] = error.code if isinstance(error, ColdLogin734Error) else 'ui-operation-failed'
        report['failedStep'] = step
        raise
    finally:
        report['elapsedSeconds'] = round(clock.monotonic() - started, 3)
        # Fixed codes and predicates only: no CONFIG values, input text, masks,
        # shell arguments, or arbitrary exception strings enter this proof.
        if phase in ('cold', 'reopened'):
            api['write_json'](api['PROOF'] / ('COLD_LOGIN734-' + phase + '.json'), report)
