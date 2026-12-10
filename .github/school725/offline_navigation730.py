"""Observe a real OS offline transition on the original disposable emulator.

Only normal Android Wi-Fi/mobile-data controls are changed. The application,
its files, permissions, auto-sync setting and JavaScript are never modified.
The production UI badge and native-save ACK boundary remain separate checks.
"""
from __future__ import annotations

from contextlib import contextmanager
import hashlib
import json
import math
import os
from pathlib import Path
import re
import shlex
import signal
import time


def require730(value, message):
    if not value:
        raise RuntimeError(message)


def remaining730(deadline, limit=15):
    remaining = deadline - time.monotonic()
    require730(remaining > 0, 'OS offline observation exhausted the original home-readiness deadline.')
    return min(limit, remaining)


@contextmanager
def original_deadline730(deadline):
    """Bound even ADB identity recovery; never postpone an earlier alarm."""
    started = time.monotonic()
    remaining = remaining730(deadline, math.inf)
    previous = signal.getitimer(signal.ITIMER_REAL)
    handler = signal.getsignal(signal.SIGALRM)
    installed = previous[0] <= 0 or remaining < previous[0]

    def expired(signum, frame):
        raise RuntimeError('OS offline observation exhausted the original home-readiness deadline.')

    if installed:
        signal.signal(signal.SIGALRM, expired)
        signal.setitimer(signal.ITIMER_REAL, remaining)
    try:
        yield
    finally:
        if installed:
            signal.setitimer(signal.ITIMER_REAL, 0)
            signal.signal(signal.SIGALRM, handler)
            if previous[0] > 0:
                signal.setitimer(signal.ITIMER_REAL,
                                max(.001, previous[0] - (time.monotonic() - started)), previous[1])


def observed_network730(wifi, connectivity, route):
    """Whitelist facts; missing/error output is unknown, never offline.

    AOSP ConnectivityService prints `none` when getDefaultNetwork() is null,
    then a distinct Current Networks section before Status for known UIDs.
    Historical network/request/event entries are not active-network evidence.
    The API35 online layout was also observed in run 47768331965.
    AOSP sources: packages/modules/Connectivity, ConnectivityService.dump;
    external/iproute2, lib/libnetlink.c, rtnl_talk_error.
    """
    def text(result, stream='stdout'):
        value = getattr(result, stream) or b''
        return value.decode('utf-8', errors='replace') if len(value) <= 524288 else ''

    wifi_text, network_text = text(wifi), text(connectivity)
    wifi_states = re.findall(r'^Wifi is (enabled|disabled)\s*$', wifi_text, re.MULTILINE)
    wifi_state = wifi_states[0] if wifi.returncode == 0 and len(wifi_states) == 1 else 'unknown'
    default_lines = [line.strip() for line in network_text.splitlines()
                     if line.strip().startswith('Active default network:')]
    default = re.fullmatch(r'Active default network: (none|[1-9][0-9]*)', default_lines[0]) if len(default_lines) == 1 else None
    default_observed = connectivity.returncode == 0 and default is not None
    sections = re.findall(r'^Current Networks:[ \t]*\r?\n(.*?)^Status for known UIDs:[ \t]*$',
                          network_text, re.MULTILINE | re.DOTALL)
    current_count = None
    if connectivity.returncode == 0 and len(sections) == 1:
        section = sections[0]
        agents = re.findall(r'^[ \t]+NetworkAgentInfo\{network\{[0-9]+\}', section, re.MULTILINE)
        if not section.strip():
            current_count = 0
        elif agents:
            current_count = len(agents)

    route_text, route_error = text(route).strip(), text(route, 'stderr').strip()
    route_state = 'unknown'
    if (route.returncode == 0 and not route_error
            and re.search(r'^10\.0\.2\.2\b.*\bdev\s+[A-Za-z0-9_.-]+\b', route_text)
            and not re.search(r'\b(?:unreachable|prohibit|blackhole)\b', route_text)):
        route_state = 'reachable'
    elif (route.returncode != 0 and not route_text
          and re.fullmatch(r'(?:ip: )?RTNETLINK answers: (?:Network is unreachable|No route to host|Network is down)', route_error)):
        route_state = 'unreachable'
    return {'wifiState': wifi_state,
            'wifiConnected': bool(re.search(r'^Wifi is connected to ', wifi_text, re.MULTILINE)),
            'activeDefaultNetworkObserved': default_observed,
            'activeDefaultNetworkPresent': default.group(1) != 'none' if default_observed else None,
            'currentNetworkCount': current_count,
            'routeToTestHost': route_state,
            'observationExitCodes': {'wifi': wifi.returncode, 'connectivity': connectivity.returncode,
                                     'route': route.returncode}}


def go_offline730(adb, proof_dir, diagnostics_dir, *, deadline):
    """Called once just after stop_test_server, using wait_home's deadline.

    The existing AdbInspection724 instance pins every command to the same
    serial, rooted QEMU identity and boot. Mutations execute exactly once.
    Only sanitized facts are saved, including on failure; raw system output
    can contain network identifiers and is deliberately excluded.
    """
    require730(os.environ.get('GITHUB_ACTIONS') == 'true'
               and os.environ.get('RUNNER_ENVIRONMENT') == 'github-hosted'
               and os.environ.get('RUNNER_OS') == 'Linux',
               'OS offline setup is restricted to the disposable hosted Linux emulator.')
    # Lazy import: the production adapter installs the original harness path
    # before invoking main(), not while importing its release adapter.
    from adb_inspection724 import AdbInspection724
    require730(isinstance(adb, AdbInspection724), 'The original pinned ADB inspection instance is required.')
    require730(type(deadline) in (int, float) and math.isfinite(deadline),
               'The original absolute home-readiness deadline is required.')
    remaining730(deadline)
    area = Path(os.environ['RUNNER_TEMP']) / 'phone724'
    proof_dir, diagnostics_dir = Path(proof_dir), Path(diagnostics_dir)
    require730(proof_dir.resolve() == (area / 'proof').resolve()
               and diagnostics_dir.resolve() == (area / 'diagnostics').resolve(),
               'OS offline evidence must remain in the original disposable fixture directories.')
    proof_dir.mkdir(parents=True, exist_ok=True)
    diagnostics_dir.mkdir(parents=True, exist_ok=True)
    started = time.monotonic()
    evidence = {'format': 1, 'ok': False, 'operatingSystemOfflineVerified': False,
                'syntheticOnly': True, 'normalOsControlsOnly': True,
                'applicationStateInjected': False, 'applicationSettingsChanged': False,
                'rawSystemOutputIncluded': False, 'actions': [], 'before': None, 'after': None,
                'observationsAfterControls': 0, 'inconclusiveObservations734': 0,
                'originalHomeDeadlineRetained': True}
    stage = 'identity'

    def shell(*args):
        result = adb.run('shell', ' '.join(shlex.quote(value) for value in args),
                         timeout=remaining730(deadline), check=False)
        remaining730(deadline)
        return result

    def observe():
        return observed_network730(shell('cmd', 'wifi', 'status'), shell('dumpsys', 'connectivity'),
                                   shell('ip', '-4', 'route', 'get', '10.0.2.2'))

    try:
        with original_deadline730(deadline):
            adb.verify_identity()
            remaining730(deadline)
            evidence['bootIdSha256'] = hashlib.sha256(adb.boot.encode()).hexdigest()
            evidence['pinnedEmulatorSerial'] = adb.serial
            stage = 'before-observation'
            evidence['before'] = before = observe()
            require730(before['wifiState'] == 'enabled' and before['wifiConnected']
                       and before['activeDefaultNetworkPresent'] is True
                       and before['currentNetworkCount'] is not None and before['currentNetworkCount'] > 0
                       and before['routeToTestHost'] == 'reachable',
                       'The original connected emulator network was not positively observed before offline controls.')
            # Disable cellular fallback first, then the observed Wi-Fi link.
            # No airplane-mode, app setting, permission or route is injected.
            for name, command in (('mobile-data-disable', ('svc', 'data', 'disable')),
                                  ('wifi-disable', ('cmd', 'wifi', 'set-wifi-enabled', 'disabled'))):
                stage = name
                action = {'operation': name, 'attempted': True, 'completed': False, 'replayed': False}
                evidence['actions'].append(action)
                result = shell(*command)
                action['exitCode'] = result.returncode
                require730(result.returncode == 0, 'A normal Android offline control failed; it was not replayed.')
                action['completed'] = True
            stage = 'after-observation'
            while time.monotonic() < deadline:
                evidence['after'] = after = observe()
                evidence['observationsAfterControls'] += 1
                observed = (after['wifiState'] != 'unknown' and after['activeDefaultNetworkObserved']
                            and after['currentNetworkCount'] is not None and after['routeToTestHost'] != 'unknown')
                if not observed:
                    # A real API35 run returned255 from dumpsys just after the
                    # Wi-Fi transition. Repeat only the read, within the original
                    # absolute deadline; unknown never establishes offline.
                    evidence['inconclusiveObservations734'] += 1
                    require730(evidence['inconclusiveObservations734'] < 3,
                               'An OS network diagnostic repeatedly failed; offline was not established.')
                    time.sleep(remaining730(deadline, .5))
                    continue
                if (after['wifiState'] == 'disabled' and not after['wifiConnected']
                        and after['activeDefaultNetworkObserved']
                        and after['activeDefaultNetworkPresent'] is False
                        and after['currentNetworkCount'] == 0 and after['routeToTestHost'] == 'unreachable'):
                    adb.verify_identity()
                    remaining730(deadline)
                    evidence.update(ok=True, operatingSystemOfflineVerified=True, sameBoot=True,
                                    elapsedSeconds=time.monotonic() - started)
                    (proof_dir / 'OFFLINE_NAVIGATION730.json').write_text(json.dumps(evidence, indent=2) + '\n', encoding='utf-8')
                    return evidence
                time.sleep(remaining730(deadline, .5))
            raise RuntimeError('The real emulator network did not become offline within the original home-readiness deadline.')
    except Exception as error:
        # Never persist command text/output or exception messages from ADB.
        evidence.update(ok=False, operatingSystemOfflineVerified=False,
                        failureStage=stage, errorType=type(error).__name__, elapsedSeconds=time.monotonic() - started)
        (diagnostics_dir / 'offline-navigation730-failure.json').write_text(json.dumps(evidence, indent=2) + '\n', encoding='utf-8')
        raise
