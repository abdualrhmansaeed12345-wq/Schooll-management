"""Observe production navigation using only the existing Android UI helpers.

This extends the authenticated first-download fixture. It does not create a
session, evaluate JavaScript, modify application files, or acknowledge a save.
Elapsed times include ADB/accessibility overhead and are not frame timings.
"""
from __future__ import annotations

import re
import time
import math


ROUTES730 = {
    'students': ('إدارة الطلاب', 'إدارة الطلاب', ('إدارة الطلاب والبحث',)),
    'accounts': ('الحسابات والأمان', 'المستخدمون وكلمات المرور', ('حسابات المدرسة',)),
    'staff': ('المعلمون والموظفون', 'مركز الموظفين والمعلمين', ('الموظفون والمعلمون',)),
    'academic': ('الإدارة الأكاديمية', 'مركز الإدارة الأكاديمية',
                 ('المناهج والتكليفات والجداول والتقييم والنتائج من مصادر النظام الأصلية.',)),
    'attendance': ('الحضور', 'مركز إدارة الحضور', ('إدارة الحضور والتواصل',)),
    'books': ('الكتب والمكتبة والمخزون', 'مركز الكتب والمخزون',
              ('مركز إدارة الكتب والمخزون', 'إدارة الكتب والمخزون المدرسي')),
    'finance': ('الإدارة المالية', 'مركز الإدارة المالية',
                ('الفواتير والتحصيل والمصروفات والموردون والخزينة والمحاسبة من شاشة واحدة.',)),
    'transport': ('إدارة المواصلات', 'مركز إدارة المواصلات',
                  ('المركبات والمسارات والسعة والطلاب والرحلات اليومية والصيانة والمالية والمزامنة.',)),
    'years': ('السنوات الدراسية', 'السنوات الدراسية والأرشيف',
              ('تبويب واحد يستخدم نفس بيانات السنوات ونفس العمليات دون إنشاء سجل مكرر.',)),
    'reports': ('التقارير', 'مركز التقارير والتحليلات', ('كل تقارير المدرسة من البيانات الفعلية',)),
    'settings': ('إعدادات النظام', 'مركز إعدادات النظام والمدرسة', ('إعدادات النظام والمدرسة',)),
    'sync': ('الحسابات والأمان', 'المزامنة', ('المزامنة والاتصال',)),
}


SETTINGS_GROUPS730 = (
    'الإدارة المالية', 'إدارة الطلاب', 'الإدارة الأكاديمية',
    'المستخدمون والصلاحيات والأجهزة والمزامنة', 'إعدادات المدرسة العامة',
)


def drawer_controls730(nodes, bounds):
    """Keep the observed drawer subtree, excluding content and bottom shortcuts.

    Android exposes obscured page/footer controls while the drawer is open.
    Their right-hand coordinates do not prove they belong to the drawer. The
    actual accordion summaries identify its common, narrow accessibility
    ancestor; descendant identity then scopes every click to that ancestor.
    """
    groups = {route[0] for route in ROUTES730.values()}
    patterns = [re.compile(r'[+\-−]\s*' + re.escape(group) + r'\s+\d+')
                for group in groups]
    visible = {id(node) for node in nodes}
    candidates = []
    for node in nodes:
        left, top, right, bottom = bounds(node)
        if (node.get('class') != 'android.view.View' or left < 540
                or right <= left or bottom <= top):
            continue
        descendants = list(node.iter('node'))
        observed_groups = set()
        for child in descendants:
            for value in (child.get('text', '').strip(), child.get('content-desc', '').strip()):
                for index, pattern in enumerate(patterns):
                    if pattern.fullmatch(value):
                        observed_groups.add(index)
        # A single group also has a narrow wrapper. Require the shared
        # accordion container rather than that one group's nested children.
        if len(observed_groups) >= 2:
            candidates.append(descendants)
    if not candidates:
        return []
    descendants = min(candidates, key=len)
    return [node for node in descendants if id(node) in visible]


def destination_rendered730(nodes, text, expected, route, bounds):
    """Observe actual destination content, never only a drawer/breadcrumb label."""
    def labels(node):
        return (node.get('text', '').strip(), node.get('content-desc', '').strip())

    if any('تسجيل الخروج' in labels(node) for node in nodes):
        return False
    if route != 'settings':
        return any(label in text for label in expected)
    if drawer_controls730(nodes, bounds):
        return False

    # school-design.js replaces the settings hero and removes its introductory
    # paragraph. Observe the rendered page's controls instead. Anchor the scope
    # on the search label and all five department summaries before checking the
    # heading, so a shell breadcrumb cannot substitute for the page heading.
    visible = {id(node) for node in nodes}
    patterns = [re.compile(r'[+＋\-−]\s*' + re.escape(group) + r'\s+[1-9]\d*\s+قسم')
                for group in SETTINGS_GROUPS730]
    candidates = []
    for node in nodes:
        if node.get('class') != 'android.view.View':
            continue
        descendants = [child for child in node.iter('node') if id(child) in visible]
        if not any('بحث في الإعدادات' in labels(child) for child in descendants):
            continue
        summaries = [value for child in descendants if child.get('clickable') == 'true'
                     for value in labels(child)]
        if all(any(pattern.fullmatch(value) for value in summaries) for pattern in patterns):
            candidates.append(descendants)
    if not candidates:
        return False
    page = min(candidates, key=len)
    return (any(label in labels(node) for node in page for label in expected)
            and any(node.get('class') == 'android.widget.EditText'
                    and node.get('clickable') == 'true' and node.get('password') != 'true'
                    for node in page)
            and any(re.fullmatch(r'[1-9]\d*\s+من\s+[1-9]\d*\s+قسم', value)
                    for node in page for value in labels(node)))


def settle_before_navigation730(runtime, phase, school_name, *, deadline, expected_document, offline=False):
    """Observe prior work finishing within the original home-readiness budget.

    A native reading-start can follow minutes of already-running Worker work.
    An earlier ACK alone cannot establish the beginning of a read-only interval.
    Online admission requires the application's verified synced state; offline
    navigation requires its real network-offline state, not a retry/backoff gap.
    No application state, operation, native receipt or timer is changed here.
    """
    require = runtime['require']
    require(phase in ('warm', 'cold', 'reopened'), 'Unknown production navigation phase.')
    require(type(deadline) in (int, float) and math.isfinite(deadline),
            'Navigation requires the original home-readiness deadline.')
    require(bool(expected_document), 'Navigation requires its admitted production document.')
    begun = time.monotonic()
    quiet_since = None
    previous = None
    expected_label = 'محفوظ محليًا · انتظار الاتصال' if offline else 'متزامن'
    suffix = '؛ فتح تفاصيل المزامنة'
    runtime['stage']('navigation730-' + phase + ('-settling-offline' if offline else '-settling-online'))
    while time.monotonic() < deadline:
        runtime['safety']()
        nodes, text = runtime['dump']()
        startup, saves = runtime['safety']()
        latest = next((row for row in reversed(startup) if row.get('phase') == 'prepare-begin'), None)
        require(latest is not None and latest.get('generation') == expected_document,
                'The admitted production document changed before read-only navigation.')
        started = runtime['timestamp'](latest['utc'])
        document_rows = [row for row in startup if row.get('generation') == expected_document]
        ready = all(any(row.get('phase') == phase_name for row in document_rows)
                    for phase_name in ('readiness-ready', 'sqlite-ready'))
        current_saves = [row for row in saves if row.get('at') and runtime['timestamp'](row['at']) >= started]
        # Each occurrence owns its own ACK, even if counters are reused. Never
        # borrow a prior document's or an earlier occurrence's completion.
        occurrences, active = [], {}
        orphaned = False
        for row in current_saves:
            key = (str(row.get('seq', '')), str(row.get('generation', '')))
            if row.get('phase') == 'reading-start':
                active[key] = [row]
                occurrences.append(active[key])
            elif key in active:
                active[key].append(row)
            elif row.get('phase') in ('reading-complete', 'sqlite-committed', 'ack-delivered'):
                orphaned = True
        acknowledgements = [runtime['completed_save'](rows, started) for rows in occurrences]
        durable = bool(occurrences) and not orphaned and all(acknowledgements)
        labels = []
        for node in nodes:
            left, top, right, bottom = runtime['bounds'](node)
            if (node.get('package') != runtime['APP'] or node.get('class') != 'android.widget.Button'
                    or node.get('enabled') != 'true' or node.get('clickable') != 'true'
                    or not (0 <= left < right <= 1080 and 0 <= top < bottom <= 1920)):
                continue
            values = {node.get('text', '').strip(), node.get('content-desc', '').strip()}
            indicator = {value[:-len(suffix)] for value in values if value.endswith(suffix)}
            if indicator:
                labels.append(indicator)
        observed = len(labels) == 1 and labels[0] == {expected_label}
        home = (school_name in text and runtime['MANAGER_NAME'] in text and 'الرئيسية' in text
                and 'المزامنة الأولى' not in text)
        require(not any(message in text for message in
                        ('لم تُحفظ العملية', 'استغرق التحقق من العملية وقتًا طويلًا',
                         'ليست لديك صلاحية فتح', 'ليست لديك صلاحية عرض')),
                'Prior work exposed a save/validation/access rejection before navigation.')
        trace = tuple(tuple(row.get(key) for key in ('seq', 'generation', 'phase', 'at',
                                                    'durableWritten', 'characters')) for row in current_saves)
        fingerprint = (expected_document, expected_label, trace)
        now = time.monotonic()
        if ready and durable and observed and home:
            if fingerprint != previous:
                quiet_since = now
            if quiet_since is not None and now - quiet_since >= 2.5 and now < deadline:
                proof = {'documentGeneration': expected_document, 'observedSyncLabel': expected_label,
                         'allCurrentDocumentSavesAcknowledged': True,
                         'completedSaveOccurrences': len(acknowledgements),
                         'stableSeconds': round(now - quiet_since, 3),
                         'elapsedSeconds': round(now - begun, 3), 'originalReadinessDeadlineRetained': True,
                         'normalUiObservationOnly': True, 'applicationStateInjected': False,
                         'operatingSystemOfflineObserved': offline}
                return startup, saves, proof
            previous = fingerprint
        else:
            quiet_since = None
            previous = None
        time.sleep(min(.5, max(0, deadline - time.monotonic())))
    raise RuntimeError('Prior background work did not reach the required observed state within the original home-readiness deadline.')


def navigate730(runtime, phase, school_name, *, deadline, expected_document):
    """Tap actual drawer controls, verify rendered destinations, then return home."""
    require = runtime['require']
    require(phase in ('warm', 'cold', 'reopened'), 'Unknown production navigation phase.')
    routes = tuple(ROUTES730) if phase == 'warm' else ('students', 'academic', 'accounts', 'reports', 'sync')
    startup, saves, settled = settle_before_navigation730(
        runtime, phase, school_name, deadline=deadline, expected_document=expected_document, offline=True)
    before_generation = next((row.get('generation') for row in reversed(startup)
                              if row.get('phase') == 'prepare-begin'), None)
    require(before_generation is not None, 'Navigation lacks a real production document generation.')
    before_writes = {(str(row.get('seq')), str(row.get('generation')))
                     for row in saves if row.get('phase') == 'reading-start'}
    result = {'phase': phase, 'documentGeneration': before_generation, 'actions': [],
              'normalAndroidTouchOnly': True, 'applicationStateInjected': False,
              'elapsedIncludesAdbAndAccessibility': True, 'preNavigationBoundary730': settled}
    denied = ('لم تُحفظ العملية', 'استغرق التحقق من العملية وقتًا طويلًا',
              'ليست لديك صلاحية فتح', 'ليست لديك صلاحية عرض')

    def drawer_swipe(up):
        # The original gate fixes the emulator to 1080x1920. Its content swipe
        # at x540 falls outside the narrow right-side production drawer.
        runtime['shell']('input', 'swipe', 900, 1580 if up else 430,
                         900, 430 if up else 1580, 350)
        time.sleep(.35)

    def drawer_click(label, contains=False):
        begun = time.monotonic()
        for attempt in range(17):
            runtime['safety']()
            nodes, _ = runtime['dump']()
            controls = drawer_controls730(nodes, runtime['bounds'])
            found = runtime['match_text'](controls, label, contains)
            if found is not None:
                runtime['tap'](found)
                return
            if time.monotonic() - begun >= 90 or attempt == 16:
                break
            drawer_swipe(True)
        raise RuntimeError('An expected production drawer control was unavailable: ' + label)

    def observed_destination(expected, route):
        begun = time.monotonic()
        while time.monotonic() - begun < 60:
            runtime['safety']()
            nodes, text = runtime['dump']()
            require(not any(message in text for message in denied),
                    'Read-only navigation showed a save/validation/access rejection: ' + route)
            if destination_rendered730(nodes, text, expected, route, runtime['bounds']):
                elapsed = time.monotonic() - begun
                require(elapsed < 60, 'Production navigation exceeded its rendering deadline: ' + route)
                return elapsed
            time.sleep(.4)
        raise RuntimeError('Production navigation did not render its destination within 60 seconds: ' + route)

    for route in routes:
        group, label, expected = ROUTES730[route]
        runtime['stage']('navigation730-' + phase + '-' + route)
        runtime['open_menu']()
        # The production drawer resets its accordion whenever it opens. Reset
        # only the scroll position with ordinary swipes before locating a group.
        for _ in range(3):
            drawer_swipe(False)
        drawer_click(group, contains=True)
        begun = time.monotonic()
        drawer_click(label)
        observed_destination(expected, route)
        elapsed = time.monotonic() - begun
        runtime['capture']('navigation730-' + phase + '-' + route, screenshot=True)
        result['actions'].append({'route': route, 'rendered': True,
                                  'observedResponseSeconds': round(elapsed, 3),
                                  'screenshot': 'navigation730-' + phase + '-' + route + '.png'})

    runtime['open_menu']()
    for _ in range(3):
        drawer_swipe(False)
    drawer_click('الرئيسية')
    observed_destination((school_name,), 'dashboard')
    startup, saves = runtime['safety']()
    after_generation = next((row.get('generation') for row in reversed(startup)
                             if row.get('phase') == 'prepare-begin'), None)
    after_writes = {(str(row.get('seq')), str(row.get('generation')))
                    for row in saves if row.get('phase') == 'reading-start'}
    require(after_generation == before_generation, 'Read-only navigation replaced the production document.')
    require(not after_writes.difference(before_writes), 'Read-only navigation initiated an unexpected native save.')
    result.update(returnedHome=True, nativeDocumentUnchanged=True, noNativeSaveStarted=True)
    runtime['write_json'](runtime['PROOF'] / ('NAVIGATION730-' + phase + '.json'), result)
    return result
