#!/usr/bin/env python3
"""Host-only OS-offline contracts; real pinned-ADB guard, mocked transport.

No emulator, school data, credentials or network is used by these tests.
"""
import json
import os
from pathlib import Path
import shlex
import signal
import subprocess
import sys
import tempfile
import unittest
from unittest.mock import patch

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'school723'))
from adb_inspection724 import AdbInspection724, AdbInspectionError724
import offline_navigation730 as offline


BOOT = '11111111-2222-3333-4444-555555555555'
OTHER_BOOT = '99999999-2222-3333-4444-555555555555'
PRIVATE = 'PRIVATE_NETWORK_VALUE_NOT_FOR_EVIDENCE'
WIFI = ('cmd', 'wifi', 'status')
CONNECTIVITY = ('dumpsys', 'connectivity')
ROUTE = ('ip', '-4', 'route', 'get', '10.0.2.2')
DATA_OFF = ('svc', 'data', 'disable')
WIFI_OFF = ('cmd', 'wifi', 'set-wifi-enabled', 'disabled')


def result(code=0, stdout='', stderr=''):
    return subprocess.CompletedProcess([], code, stdout.encode(), stderr.encode())


def connection(default='101', networks=True):
    # Online header/section layout captured on API35, run47768331965.
    # `none` and empty current list follow AOSP ConnectivityService.dump.
    current = ('  NetworkAgentInfo{network{101} handle{123} ni{WIFI CONNECTED extra: } '
               + PRIVATE + '}\n') if networks else ''
    return ('NetworkProviders for:\n  1: WifiNetworkFactory\n\n'
            'Active default network: ' + default + '\n\n'
            'Current network preferences: \n\nCurrent Networks:\n' + current + '\n'
            'Status for known UIDs:\n\nNetwork Requests:\n'
            '  historical request ' + PRIVATE + '\n\nEvents (most recent first):\n'
            '  OLD NetworkAgentInfo{network{99} ni{WIFI CONNECTED}}\n')


def observations(online):
    return {
        WIFI: result(stdout='Wifi is enabled\nWifi is connected to "' + PRIVATE + '"\n'
                     if online else 'Wifi is disabled\nWifi scanning is always available\n'),
        CONNECTIVITY: result(stdout=connection() if online else connection('none', False)),
        ROUTE: result(stdout='10.0.2.2 dev wlan0 table wlan0 src 10.0.2.16 uid 0\n    cache\n')
        if online else result(2, stderr='RTNETLINK answers: Network is unreachable\n')}


class Clock:
    def __init__(self):
        self.now = 100.0

    def monotonic(self):
        return self.now

    def sleep(self, seconds):
        self.now += seconds


class Device:
    def __init__(self, clock):
        self.clock = clock
        self.calls = []
        self.commands = []
        self.boot = BOOT
        self.root = '0'
        self.qemu = '1'
        self.serial = 'emulator-5554'
        self.wifi = self.data = True
        self.after_overrides = {}
        self.before_overrides = {}
        self.failure = None
        self.failure_result = result(1, stderr=PRIVATE)
        self.reboot_after_wifi = False
        self.late_after_observation = False
        self.deadline = 160.0

    def run(self, arguments, **options):
        self.calls.append((arguments, options))
        self.clock.now += .1
        if arguments == ['adb', 'get-serialno']:
            return result(stdout=self.serial + '\n')
        if arguments == ['adb', '-s', self.serial, 'shell', AdbInspection724.IDENTITY_COMMAND]:
            if self.late_after_observation and not self.wifi and self.commands[-1] == ROUTE:
                self.clock.now = self.deadline + 1
            return result(stdout=self.root + '\n' + self.qemu + '\n' + self.boot + '\n')
        if arguments[:4] != ['adb', '-s', self.serial, 'shell']:
            raise AssertionError('Unexpected unpinned or non-shell command.')
        command = tuple(shlex.split(arguments[4]))
        self.commands.append(command)
        if command == self.failure:
            if isinstance(self.failure_result, Exception):
                raise self.failure_result
            return self.failure_result
        if command == DATA_OFF:
            self.data = False
            return result()
        if command == WIFI_OFF:
            self.wifi = False
            if self.reboot_after_wifi:
                self.boot = OTHER_BOOT
            return result()
        online = self.wifi or self.data
        overrides = self.before_overrides if online else self.after_overrides
        if command not in (WIFI, CONNECTIVITY, ROUTE):
            raise AssertionError('Unexpected OS or application mutation.')
        return overrides.get(command, observations(online)[command])


class OfflineContracts(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.area = Path(self.temp.name) / 'phone724'
        self.proof, self.diagnostics = self.area / 'proof', self.area / 'diagnostics'
        self.clock = Clock()
        self.device = Device(self.clock)
        self.patches = [
            patch.dict(os.environ, {'GITHUB_ACTIONS': 'true', 'RUNNER_ENVIRONMENT': 'github-hosted',
                                    'RUNNER_OS': 'Linux', 'RUNNER_TEMP': self.temp.name}),
            patch('adb_inspection724.subprocess.run', side_effect=self.device.run),
            patch.object(offline.time, 'monotonic', side_effect=self.clock.monotonic),
            patch.object(offline.time, 'sleep', side_effect=self.clock.sleep),
            patch.object(offline.signal, 'getitimer', return_value=(0, 0)),
            patch.object(offline.signal, 'getsignal', return_value=signal.SIG_DFL),
            patch.object(offline.signal, 'signal'),
            patch.object(offline.signal, 'setitimer')]
        self.mocks = [item.start() for item in self.patches]
        self.client = AdbInspection724(self.diagnostics / 'adb-inspection724.jsonl')

    def tearDown(self):
        for item in reversed(self.patches):
            item.stop()
        self.temp.cleanup()

    def run_offline(self, **kwargs):
        return offline.go_offline730(self.client, self.proof, self.diagnostics,
                                    deadline=kwargs.get('deadline', self.device.deadline))

    def failure(self):
        self.assertFalse((self.proof / 'OFFLINE_NAVIGATION730.json').exists())
        return json.loads((self.diagnostics / 'offline-navigation730-failure.json').read_text())

    def test_real_online_to_offline_observations_are_required_and_sanitized(self):
        proof = self.run_offline()
        self.assertTrue(proof['ok'] and proof['operatingSystemOfflineVerified'])
        self.assertTrue(proof['normalOsControlsOnly'] and proof['originalHomeDeadlineRetained'])
        self.assertFalse(proof['applicationStateInjected'])
        self.assertEqual(proof['before']['routeToTestHost'], 'reachable')
        self.assertEqual(proof['after']['wifiState'], 'disabled')
        self.assertIs(proof['after']['activeDefaultNetworkPresent'], False)
        self.assertEqual(proof['after']['currentNetworkCount'], 0)
        self.assertEqual(proof['after']['routeToTestHost'], 'unreachable')
        self.assertEqual(self.device.commands, [WIFI, CONNECTIVITY, ROUTE, DATA_OFF, WIFI_OFF,
                                                WIFI, CONNECTIVITY, ROUTE])
        for args, _ in self.device.calls[1:]:
            self.assertEqual(args[:3], ['adb', '-s', 'emulator-5554'])
        encoded = (self.proof / 'OFFLINE_NAVIGATION730.json').read_text()
        self.assertNotIn(PRIVATE, encoded)
        self.assertNotIn(BOOT, encoded)
        self.assertNotIn('NetworkAgentInfo', encoded)
        self.assertEqual(json.loads(encoded), proof)

    def test_command_success_without_actual_network_change_cannot_pass(self):
        self.device.after_overrides = observations(True)
        with self.assertRaisesRegex(RuntimeError, 'original home-readiness deadline'):
            self.run_offline()
        proof = self.failure()
        self.assertFalse(proof['operatingSystemOfflineVerified'])
        self.assertGreater(proof['observationsAfterControls'], 1)
        self.assertEqual(self.device.commands.count(DATA_OFF), 1)
        self.assertEqual(self.device.commands.count(WIFI_OFF), 1)

    def test_each_positive_offline_observation_is_independently_required(self):
        cases = {
            'wifi still enabled': {WIFI: observations(True)[WIFI]},
            'default network still present': {CONNECTIVITY: result(stdout=connection('101', False))},
            'another current network remains': {CONNECTIVITY: result(stdout=connection('none', True))},
            'route still usable': {ROUTE: observations(True)[ROUTE]},
            'wifi diagnostic missing': {WIFI: result(stdout='')},
            'connectivity permission error': {CONNECTIVITY: result(1, stdout=connection('none', False), stderr=PRIVATE)},
            'connectivity empty success': {CONNECTIVITY: result(stdout='')},
            'unrecognized no-default marker': {CONNECTIVITY: result(stdout=connection('-1', False))},
            'route permission error': {ROUTE: result(2, stderr='RTNETLINK answers: Operation not permitted')},
            'missing route utility': {ROUTE: result(127, stderr='ip: not found')},
            'route empty success': {ROUTE: result()},
        }
        for label, overrides in cases.items():
            with self.subTest(label=label):
                self.device.wifi = self.device.data = True
                self.clock.now = 100
                self.device.after_overrides = overrides
                with self.assertRaises(RuntimeError):
                    self.run_offline()
                self.assertFalse(self.failure()['operatingSystemOfflineVerified'])

    def test_network_history_is_not_a_current_connection(self):
        states = observations(False)
        parsed = offline.observed_network730(states[WIFI], states[CONNECTIVITY], states[ROUTE])
        self.assertEqual(parsed['currentNetworkCount'], 0)
        self.assertFalse(parsed['activeDefaultNetworkPresent'])

    def test_truncated_or_ambiguous_connectivity_cannot_count_as_empty(self):
        states = observations(False)
        for text in (connection('none', False).split('Status for known UIDs:')[0],
                     connection('none', False) + '\nActive default network: 123\n',
                     connection('none', False).replace('Current Networks:\n', 'Current Networks:\n  unknown state\n')):
            with self.subTest(text=text[:25]):
                parsed = offline.observed_network730(states[WIFI], result(stdout=text), states[ROUTE])
                self.assertFalse(parsed['activeDefaultNetworkPresent'] is False
                                 and parsed['currentNetworkCount'] == 0)

    def test_initial_online_state_must_be_observed_before_any_mutation(self):
        self.device.before_overrides = observations(False)
        with self.assertRaisesRegex(RuntimeError, 'before offline controls'):
            self.run_offline()
        self.assertNotIn(DATA_OFF, self.device.commands)
        self.assertNotIn(WIFI_OFF, self.device.commands)
        self.assertEqual(self.failure()['failureStage'], 'before-observation')

    def test_control_failure_is_not_replayed_or_disclosed(self):
        for command in (DATA_OFF, WIFI_OFF):
            with self.subTest(command=command):
                self.device.wifi = self.device.data = True
                self.device.commands.clear()
                self.device.failure = command
                with self.assertRaisesRegex(RuntimeError, 'not replayed'):
                    self.run_offline()
                self.assertEqual(self.device.commands.count(command), 1)
                self.failure()
                self.assertNotIn(PRIVATE, (self.diagnostics / 'offline-navigation730-failure.json').read_text())

    def test_control_transport_failure_is_not_replayed(self):
        self.device.failure = WIFI_OFF
        self.device.failure_result = result(255, stderr='error: device offline\n' + PRIVATE)
        with self.assertRaisesRegex(AdbInspectionError724, 'no mutation was replayed'):
            self.run_offline()
        self.assertEqual(self.device.commands.count(WIFI_OFF), 1)
        self.assertFalse(self.failure()['operatingSystemOfflineVerified'])

    def test_control_timeout_is_not_replayed(self):
        self.device.failure = DATA_OFF
        self.device.failure_result = subprocess.TimeoutExpired(['not-recorded'], 15)
        with self.assertRaisesRegex(AdbInspectionError724, 'no mutation was replayed'):
            self.run_offline()
        self.assertEqual(self.device.commands.count(DATA_OFF), 1)
        self.failure()

    def test_non_hosted_or_non_linux_environment_is_rejected_before_commands(self):
        for name, value in (('GITHUB_ACTIONS', 'false'), ('RUNNER_ENVIRONMENT', 'self-hosted'), ('RUNNER_OS', 'Windows')):
            with self.subTest(name=name), patch.dict(os.environ, {name: value}):
                with self.assertRaisesRegex(RuntimeError, 'disposable hosted Linux'):
                    self.run_offline()
        self.assertEqual(self.device.commands, [])

    def test_unpinned_client_is_rejected(self):
        with self.assertRaisesRegex(RuntimeError, 'original pinned ADB'):
            offline.go_offline730(object(), self.proof, self.diagnostics, deadline=160)
        self.assertEqual(self.device.commands, [])

    def test_physical_device_identity_cannot_construct_original_guard(self):
        self.device.serial = 'physical-device'
        with self.assertRaises(AdbInspectionError724):
            AdbInspection724(self.diagnostics / 'physical.jsonl')
        self.assertEqual(self.device.commands, [])

    def test_root_or_qemu_loss_rejects_before_network_commands(self):
        for attribute, value in (('root', '2000'), ('qemu', '0')):
            with self.subTest(attribute=attribute):
                old = getattr(self.device, attribute)
                setattr(self.device, attribute, value)
                with self.assertRaisesRegex(AdbInspectionError724, 'root, qemu identity or boot'):
                    self.run_offline()
                setattr(self.device, attribute, old)
        self.assertEqual(self.device.commands, [])

    def test_reboot_during_control_invalidates_the_proof(self):
        self.device.reboot_after_wifi = True
        with self.assertRaisesRegex(AdbInspectionError724, 'rebooted'):
            self.run_offline()
        self.assertFalse(self.failure()['operatingSystemOfflineVerified'])
        self.assertEqual(self.device.commands[-1], WIFI_OFF)

    def test_unowned_evidence_paths_are_rejected_before_commands(self):
        with self.assertRaisesRegex(RuntimeError, 'original disposable fixture directories'):
            offline.go_offline730(self.client, self.area / 'other', self.diagnostics, deadline=160)
        self.assertEqual(self.device.commands, [])

    def test_invalid_or_expired_deadline_rejects_without_commands(self):
        for deadline in (True, None, float('nan'), float('inf'), self.clock.now):
            with self.subTest(deadline=deadline), self.assertRaises(RuntimeError):
                self.run_offline(deadline=deadline)
        self.assertEqual(self.device.commands, [])

    def test_late_completed_observation_cannot_publish_success(self):
        self.device.late_after_observation = True
        with self.assertRaisesRegex(RuntimeError, 'original home-readiness deadline'):
            self.run_offline()
        self.assertFalse(self.failure()['operatingSystemOfflineVerified'])

    def test_new_alarm_uses_only_original_remaining_budget(self):
        start = self.clock.now
        self.run_offline()
        timers = self.mocks[-1].call_args_list
        self.assertEqual(timers[0].args, (signal.ITIMER_REAL, self.device.deadline - start))
        self.assertEqual(timers[-1].args, (signal.ITIMER_REAL, 0))
        for args, options in self.device.calls:
            if len(args) == 5 and args[-1] != AdbInspection724.IDENTITY_COMMAND:
                self.assertLessEqual(options['timeout'], 15)
                self.assertGreater(options['timeout'], 0)

    def test_earlier_existing_alarm_is_never_changed(self):
        self.mocks[4].return_value = (3, 0)
        self.run_offline()
        self.mocks[-1].assert_not_called()
        self.mocks[-2].assert_not_called()

    def test_later_existing_alarm_is_restored_with_elapsed_time_subtracted(self):
        self.mocks[4].return_value = (120, 7)
        start = self.clock.now
        self.run_offline()
        restored = self.mocks[-1].call_args_list[-1].args
        self.assertEqual(restored[0], signal.ITIMER_REAL)
        self.assertAlmostEqual(restored[1], 120 - (self.clock.now - start))
        self.assertEqual(restored[2], 7)


if __name__ == '__main__':
    unittest.main()
