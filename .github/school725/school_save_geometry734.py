"""One observed school-form Save tap, clear of the production bottom shortcuts.

Android exposes obscured form controls with nonempty accessibility bounds.
This helper changes only how the existing first-download gate locates its one
Save tap. The original durable ACK, field, restart and SQLite checks still run.
No application state, JavaScript, save outcome or ACK is injected here.
"""
from __future__ import annotations

import hashlib
import json
import math


SAVE734 = 'حفظ بيانات المدرسة'
FOOTER734 = ('الرئيسية', 'الطلاب', 'الإدارة المالية', 'الحسابات',
             'الموظفون والمعلمون', 'المواصلات', 'الكتب والمخزون',
             'الحضور والتواصل', 'المزيد')


class SchoolSaveGeometry734Error(RuntimeError):
    def __init__(self, code):
        self.code = code
        super().__init__('The observed school Save control was not safely tappable: ' + code)


def _need(condition, code):
    if not condition:
        raise SchoolSaveGeometry734Error(code)


def _labels(node):
    return {node.get(key, '').strip() for key in ('text', 'content-desc')}


def _inside(inner, outer):
    return (outer[0] <= inner[0] < inner[2] <= outer[2]
            and outer[1] <= inner[1] < inner[3] <= outer[3])


def _overlap(a, b):
    return max(a[0], b[0]) < min(a[2], b[2]) and max(a[1], b[1]) < min(a[3], b[3])


def _innermost(candidates):
    return [node for node in candidates if not any(
        other is not node and any(child is other for child in node.iter('node'))
        for other in candidates)]


def observe_school_save734(nodes, *, app, bounds, visible):
    """Return only geometry observed in this dump; never accept a stale node."""
    active = [node for node in nodes if visible(node)]
    buttons = [node for node in active if node.get('package') == app
               and node.get('class') == 'android.widget.Button'
               and node.get('clickable') == 'true']
    targets = [node for node in buttons if SAVE734 in _labels(node)]
    _need(len(targets) <= 1, 'ambiguous-save-button')
    target = targets[0] if targets else None

    # Require the actual common footer subtree, not coincident page labels.
    # All nine observed shortcuts identify it; choose its unique innermost view.
    candidates = []
    for node in active:
        if node.get('package') != app or node.get('class') != 'android.view.View':
            continue
        descendants = {id(child) for child in node.iter('node')}
        scoped = [button for button in buttons if id(button) in descendants]
        if all(sum(label in _labels(button) for button in scoped) == 1 for label in FOOTER734):
            candidates.append(node)
    candidates = _innermost(candidates)
    _need(len(candidates) == 1, 'missing-or-ambiguous-bottom-shortcuts')
    footer = candidates[0]
    footer_ids = {id(child) for child in footer.iter('node')}
    _need(target is None or id(target) not in footer_ids, 'save-button-in-shortcuts')

    views = [node for node in active if node.get('package') == app
             and node.get('class') == 'android.webkit.WebView'
             and any(child is footer for child in node.iter('node'))
             and (target is None or any(child is target for child in node.iter('node')))]
    views = _innermost(views)
    _need(len(views) == 1, 'missing-or-ambiguous-common-webview')
    viewport, overlay = tuple(bounds(views[0])), tuple(bounds(footer))
    _need(_inside(overlay, viewport)
          and overlay[0] == viewport[0] and overlay[2:] == viewport[2:]
          and (overlay[3] - overlay[1]) * 4 <= viewport[3] - viewport[1],
          'unrecognized-bottom-shortcut-geometry')
    shortcuts = [button for button in buttons if id(button) in footer_ids
                 and any(label in _labels(button) for label in FOOTER734)]
    _need(all(_inside(bounds(button), overlay) for button in shortcuts), 'shortcut-outside-footer')
    evidence = {'viewportBounds': list(viewport), 'footerBounds': list(overlay),
                'shortcuts': [{'label': next(label for label in FOOTER734 if label in _labels(button)),
                               'bounds': list(bounds(button))} for button in shortcuts],
                'targetBounds': None, 'targetCenter': None, 'targetResourceId': None,
                'state': 'save-not-visible'}
    if target is None:
        return None, evidence

    rectangle = tuple(bounds(target))
    center = ((rectangle[0] + rectangle[2]) // 2, (rectangle[1] + rectangle[3]) // 2)
    evidence.update(targetBounds=list(rectangle), targetCenter=list(center),
                    targetResourceId=target.get('resource-id', ''))
    _need(_inside(rectangle, viewport), 'save-outside-observed-webview')
    if _overlap(rectangle, overlay):
        evidence['state'] = 'save-overlaps-bottom-shortcuts'
        return target, evidence

    # A second interactive control covering the same point is ambiguous even
    # above the footer. Parent/child accessibility wrappers are not competitors.
    descendants = {id(child) for child in target.iter('node')}
    for node in active:
        if id(node) in descendants or node.get('clickable') != 'true':
            continue
        if any(child is target for child in node.iter('node')):
            continue
        left, top, right, bottom = bounds(node)
        _need(not (left <= center[0] < right and top <= center[1] < bottom),
              'another-interactive-control-covers-save')
    evidence['state'] = 'save-clear-of-observed-shortcuts'
    return target, evidence


def click_school_save734(namespace, *, scroll=30, timeout=150):
    """Observe/scroll within the original budget, then attempt one normal tap.

    Two consecutive observations must agree before dispatch. The helper never
    retries a tap, including an uncertain ADB result, and never reports a save
    as accepted. The caller keeps its unchanged 600-second durable ACK oracle.
    """
    _need(type(scroll) is int and 0 <= scroll <= 30, 'invalid-scroll-budget')
    _need(type(timeout) in (int, float) and math.isfinite(timeout) and 0 < timeout <= 150,
          'invalid-time-budget')
    _need(not namespace.get('_SCHOOL_SAVE_TAP_ATTEMPTED734'), 'save-tap-already-attempted')
    clock = namespace['time']
    started = clock.monotonic()
    deadline = started + timeout
    report = {'format': 1, 'control': SAVE734, 'scrollBudget': scroll,
              'timeoutSeconds': timeout, 'observations': [], 'scrolls': [],
              'tapDispatchAttempts': 0, 'mutationReplayed': False,
              'saveAcceptanceAssertedByHelper': False, 'status': 'observing'}
    path = namespace['PROOF'] / 'SCHOOL_SAVE_GEOMETRY734.json'

    def write():
        report['elapsedSeconds'] = round(clock.monotonic() - started, 3)
        path.write_text(json.dumps(report, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')

    def in_time():
        _need(clock.monotonic() < deadline, 'original-150-second-budget-exhausted')

    def observe():
        in_time()
        namespace['safety']()
        in_time()
        nodes, _ = namespace['dump']()
        in_time()
        target, evidence = observe_school_save734(nodes, app=namespace['APP'],
                                                  bounds=namespace['bounds'], visible=namespace['visible'])
        evidence['elapsedSeconds'] = round(clock.monotonic() - started, 3)
        raw = namespace.get('LAST_UI', b'')
        evidence['uiSha256'] = hashlib.sha256(raw).hexdigest() if isinstance(raw, bytes) else None
        report['observations'].append(evidence)
        write()
        return target, evidence

    def signature(evidence):
        return {key: evidence[key] for key in ('viewportBounds', 'footerBounds', 'shortcuts',
                                               'targetBounds', 'targetCenter', 'targetResourceId', 'state')}

    try:
        # Propagate this existing budget to every ADB observation/command;
        # transport recovery cannot add time or replay an input mutation.
        with namespace['ADB'].within_deadline(deadline):
            while True:
                target, evidence = observe()
                if evidence['state'] == 'save-clear-of-observed-shortcuts':
                    fresh_target, fresh = observe()
                    _need(signature(fresh) == signature(evidence), 'save-geometry-changed-before-tap')
                    _need(fresh_target is not None, 'save-disappeared-before-tap')
                    in_time()
                    namespace['_SCHOOL_SAVE_TAP_ATTEMPTED734'] = True
                    report['tapDispatchAttempts'] = 1
                    report['status'] = 'dispatching-one-ui-tap'
                    write()
                    in_time()
                    namespace['tap'](fresh_target)
                    in_time()
                    report['status'] = 'one-ui-tap-returned-await-original-ack'
                    return
                if len(report['scrolls']) >= scroll:
                    clock.sleep(min(1, max(0, deadline - clock.monotonic())))
                    continue
                left, top, right, _ = evidence['viewportBounds']
                bottom = evidence['footerBounds'][1]
                # Derive the gesture from this observed clear content region.
                # No old screen coordinates, target node or footer Y is reused.
                x = (left + right) // 2
                start_y, end_y = top + (bottom - top) * 4 // 5, top + (bottom - top) // 4
                _need(top < end_y < start_y < bottom, 'no-clear-scroll-region')
                report['scrolls'].append({'from': [x, start_y], 'to': [x, end_y], 'durationMs': 350})
                write()
                in_time()
                namespace['shell']('input', 'swipe', x, start_y, x, end_y, 350)
                in_time()
                clock.sleep(min(.35, max(0, deadline - clock.monotonic())))
    except Exception as error:
        report['status'] = 'failed-without-retrying-tap'
        report['failureCode'] = error.code if isinstance(error, SchoolSaveGeometry734Error) else 'observation-or-command-failed'
        raise
    finally:
        write()
