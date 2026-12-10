#!/usr/bin/env python3
"""Host-only stopped-workspace reader contracts. All ADB dispatches are mocked."""
from __future__ import annotations

import errno
import hashlib
import os
from pathlib import Path
import shlex
import sqlite3
import subprocess
import sys
import tempfile
import unittest
from unittest.mock import patch

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parent / 'school723'))
sys.path.insert(0, str(HERE))
from adb_inspection724 import AdbInspection724, AdbInspectionError724
from stopped_db737 import StoppedDb737


APP = 'com.alhumairi.schoolmanagement'
WORKSPACE = 'school-workspace-SCH-DOWNLOAD.db3'
SOURCE = '/data/user/0/' + APP + '/files/' + WORKSPACE
SERIAL = 'emulator-5554'
BOOT = '11111111-2222-3333-4444-555555555555'
ALTERNATE_BOOT = '99999999-2222-3333-4444-555555555555'


def response(code=0, output=b'', error=b''):
    return subprocess.CompletedProcess([], code, output, error)


class StoppedWorkspace737(unittest.TestCase):
    def setUp(self):
        area = tempfile.TemporaryDirectory()
        self.addCleanup(area.cleanup)
        self.root = Path(area.name)
        self.phone = self.root / 'phone724'
        self.private = self.phone / 'private'
        self.folder = self.private / 'snapshot-final'
        self.folder.mkdir(mode=0o700, parents=True)
        self.log = self.phone / 'diagnostics/adb-inspection724.jsonl'
        self.target = self.folder / WORKSPACE

        # Freeze real SQLite/WAL/SHM bytes before closing the last writer,
        # including a committed row that is only in the WAL at this point.
        fixture = self.root / 'synthetic.db3'
        database = sqlite3.connect(fixture)
        try:
            self.assertEqual(database.execute('PRAGMA journal_mode=WAL').fetchone()[0], 'wal')
            database.execute('PRAGMA wal_autocheckpoint=0')
            database.execute('CREATE TABLE synthetic(id INTEGER PRIMARY KEY, label TEXT)')
            database.execute('INSERT INTO synthetic VALUES(1, ?)', ('synthetic-737',))
            database.commit()
            self.remote = {SOURCE + suffix: Path(str(fixture) + suffix).read_bytes()
                           for suffix in ('', '-wal', '-shm')}
        finally:
            database.close()

        self.now = 100.
        self.boot = BOOT
        self.alive = False
        self.calls = []
        self.pid_reads = 0
        self.metadata = []
        self.streams = []
        self.effect = None
        self.meta_effect = None
        # Test only: the inherited hosted-emulator policy is exercised against
        # the stub below, never a real device, job, filesystem or credential.
        for item in (
            patch.dict(os.environ, {'GITHUB_ACTIONS': 'true', 'RUNNER_ENVIRONMENT': 'github-hosted',
                                    'RUNNER_TEMP': str(self.root)}),
            patch('adb_inspection724.subprocess.run', side_effect=self.dispatch),
            patch('adb_inspection724.time.monotonic', side_effect=lambda: self.now),
            patch('adb_inspection724.time.sleep', side_effect=self.advance),
        ):
            item.start()
            self.addCleanup(item.stop)
        self.client = StoppedDb737(self.log)

    def advance(self, seconds):
        self.now += seconds

    def dispatch(self, arguments, **options):
        args = [str(x) for x in arguments]
        self.calls.append(args)
        self.assertGreater(options['timeout'], 0)
        if args == ['adb', 'get-serialno']:
            return response(output=(SERIAL + '\n').encode())
        self.assertEqual(args[:3], ['adb', '-s', SERIAL])
        if args[3:] == ['shell', AdbInspection724.IDENTITY_COMMAND]:
            return response(output=('0\n1\n' + self.boot + '\n').encode())
        self.assertEqual(args[3], 'shell', 'No pull protocol, app action, or other ADB transport is allowed here.')
        words = shlex.split(args[4]) if len(args) == 5 else args[4:]
        if words == ['pidof', APP] or words == ['-T', 'pidof ' + APP]:
            self.pid_reads += 1
            return response(0, b'1737\n') if self.alive else response(1)
        self.assertEqual(args[4], '-T')
        self.assertEqual(len(args), 6)
        self.assertLessEqual(options['timeout'], 90)
        for source, data in self.remote.items():
            if args[5] == f'stat -c %s {source} && sha256sum {source}':
                self.metadata.append(source)
                value = f'{len(data)}\n{hashlib.sha256(data).hexdigest()}  {source}\n'.encode()
                return self.meta_effect(value) if self.meta_effect else response(output=value)
            if args[5] == 'cat ' + source:
                self.streams.append(source)
                stream = options['stdout']
                self.assertTrue(hasattr(stream, 'write'), 'Workspace binary data must stream into a private file.')
                if self.effect:
                    return self.effect(stream, data)
                stream.write(data)
                return response(output=None)
        self.fail('Unexpected guest command: ' + repr(args))

    def pull(self, suffix=''):
        return self.client.run('pull', SOURCE + suffix, str(self.target) + suffix)

    def rejected(self):
        with self.assertRaises((AdbInspectionError724, OSError, ValueError, RuntimeError)):
            self.pull()
        self.assertEqual(list(self.folder.iterdir()), [], 'Failed reads must discard their private temporary output.')

    def test_real_sqlite_wal_and_shm_are_streamed_and_verified_before_publish(self):
        for suffix in ('', '-wal', '-shm'):
            with self.subTest(suffix=suffix):
                result = self.pull(suffix)
                self.assertEqual(result.returncode, 0)
                self.assertEqual(Path(str(self.target) + suffix).read_bytes(), self.remote[SOURCE + suffix])
                self.assertEqual(self.metadata.count(SOURCE + suffix), 2)
                self.assertEqual(self.streams.count(SOURCE + suffix), 1)
        self.assertGreaterEqual(self.pid_reads, 6)
        db = sqlite3.connect(self.target.as_uri() + '?mode=ro', uri=True)
        try:
            self.assertEqual(db.execute('SELECT id,label FROM synthetic').fetchall(), [(1, 'synthetic-737')])
            self.assertEqual(db.execute('PRAGMA quick_check').fetchone(), ('ok',))
        finally:
            db.close()

    def test_all_original_private_snapshot_and_token_directories_are_accepted(self):
        for folder in ('snapshot-initial', 'snapshot-edited', 'download-archive-state-abcd1234'):
            with self.subTest(folder=folder):
                self.target = self.private / folder / WORKSPACE
                self.target.parent.mkdir(mode=0o700)
                self.pull()
                self.assertEqual(self.target.read_bytes(), self.remote[SOURCE])

    def test_success_exit_with_truncated_or_same_length_corrupt_bytes_is_terminal(self):
        for buffered in (self.remote[SOURCE][:-1], b'X' + self.remote[SOURCE][1:]):
            with self.subTest(length=len(buffered)):
                def stream_wrong(stream, data):
                    stream.write(buffered)
                    return response(output=None)
                self.effect = stream_wrong
                before = len(self.streams)
                self.rejected()
                self.assertEqual(len(self.streams), before + 1)

    def test_changed_source_after_read_cannot_publish_initial_bytes(self):
        def changed(stream, data):
            stream.write(data)
            self.remote[SOURCE] = b'X' + data[1:]
            return response(output=None)
        self.effect = changed
        self.rejected()
        self.assertEqual(self.streams, [SOURCE])
        self.assertEqual(self.metadata, [SOURCE, SOURCE])

    def test_ambiguous_metadata_or_other_filename_is_not_a_transfer(self):
        for transform in (lambda value: value.replace(SOURCE.encode(), (SOURCE + '-wal').encode()),
                          lambda value: value + b'garbage\n',
                          lambda value: value.splitlines()[0] + b'\n'):
            with self.subTest(transform=transform):
                self.meta_effect = lambda value: response(output=transform(value))
                self.rejected()
                self.assertEqual(self.streams, [])

    def test_host_disk_full_is_not_a_transport_recovery_or_a_partial_file(self):
        def no_space(stream, data):
            stream.write(data[:100])
            raise OSError(errno.ENOSPC, 'Synthetic disk full')
        self.effect = no_space
        self.rejected()
        self.assertEqual(self.streams, [SOURCE])

    def test_permission_or_unknown_exit_one_is_not_a_transport_retry(self):
        for error in (b'Permission denied', b'private synthetic diagnostic ' + b'X' * 62):
            with self.subTest(error=error[:10]):
                def denied(stream, data):
                    stream.write(data[:100])
                    return response(1, None, error)
                self.effect = denied
                before = len(self.streams)
                self.rejected()
                self.assertEqual(len(self.streams), before + 1)
                self.assertNotIn(error.decode(), self.log.read_text())

    def test_stale_target_is_never_reused_or_overwritten(self):
        self.target.write_bytes(b'stale-sentinel')
        with self.assertRaises((AdbInspectionError724, OSError, ValueError, RuntimeError)):
            self.pull()
        self.assertEqual(self.target.read_bytes(), b'stale-sentinel')
        self.assertEqual(list(self.folder.iterdir()), [self.target])

    def test_outside_or_mismatched_target_and_shell_injection_are_rejected(self):
        for source, target in ((SOURCE, self.root / WORKSPACE),
                               (SOURCE, self.folder / 'different.db3'),
                               (SOURCE, self.private / 'unexpected' / WORKSPACE),
                               (SOURCE + ';id', self.target),
                               (SOURCE.replace('/files/', '/files/../'), self.target),
                               (SOURCE.replace(APP, 'com.other.application'), self.target)):
            with self.subTest(source=source, target=target):
                with self.assertRaises((AdbInspectionError724, OSError, ValueError, RuntimeError)):
                    self.client.run('pull', source, str(target))
                self.assertFalse(target.exists())
                self.assertEqual(self.streams, [])
        self.assertEqual(list(self.folder.iterdir()), [])

    def test_restarted_application_before_or_during_observation_invalidates_bytes(self):
        self.alive = True
        self.rejected()
        self.assertEqual(self.streams, [])
        self.alive = False
        def restarted(stream, data):
            stream.write(data)
            self.alive = True
            return response(output=None)
        self.effect = restarted
        self.rejected()
        self.assertEqual(self.streams, [SOURCE])

    def test_post_stream_boot_change_discards_every_byte(self):
        def reboot(stream, data):
            stream.write(data)
            self.boot = ALTERNATE_BOOT
            return response(output=None)
        self.effect = reboot
        self.rejected()
        self.assertEqual(self.streams, [SOURCE])

    def test_proven_offline_may_only_restart_at_byte_zero_on_same_boot(self):
        def interrupted(stream, data):
            if len(self.streams) == 1:
                stream.write(b'partial first attempt')
                return response(1, None, b'error: device offline\n')
            stream.write(data)
            return response(output=None)
        self.effect = interrupted
        self.pull()
        self.assertEqual(self.streams, [SOURCE, SOURCE])
        self.assertEqual(self.target.read_bytes(), self.remote[SOURCE])
        self.assertEqual(list(self.folder.iterdir()), [self.target])
        self.assertIn('identity-qualified', self.log.read_text())

    def test_deadline_timeout_is_terminal_and_never_replays_the_read(self):
        def expired(stream, data):
            stream.write(data[:100])
            raise subprocess.TimeoutExpired('synthetic stream', 2)
        self.effect = expired
        with self.client.within_deadline(self.now + 2):
            self.rejected()
        self.assertEqual(self.streams, [SOURCE])


if __name__ == '__main__':
    unittest.main(verbosity=2)
