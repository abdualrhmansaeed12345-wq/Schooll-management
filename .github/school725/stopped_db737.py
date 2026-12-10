"""737-only, read-only evidence transfer for a stopped disposable emulator.

Use the guarded shell protocol with explicit exit status for the SQLite family,
not a second ADB sync session after a large tar stream. Keep the original
identity checks, transport classification, retry cap and caller deadline.
"""
import hashlib
import os
from pathlib import Path
import re
import subprocess
import tempfile
import time

from adb_inspection724 import AdbInspection724, AdbInspectionError724

APP = 'com.alhumairi.schoolmanagement'
DB = re.compile(r'/data/user/0/' + re.escape(APP) + r'/files/([A-Za-z0-9_-]+\.db3(?:-wal|-shm)?)')
FOLDER = re.compile(r'(?:snapshot-(?:initial|edited|final)|download-archive-state-[A-Za-z0-9_-]+)')


class StoppedDb737(AdbInspection724):
    def _stopped(self):
        result = super().run('shell', 'pidof ' + APP, check=False)
        if result.returncode != 1 or result.stdout or result.stderr:
            raise AdbInspectionError724('A stopped APK was not established for SQLite inspection.')

    def _metadata(self, source):
        def read(limit):
            return subprocess.run(['adb', '-s', self.serial, 'shell', '-T',
                                   'stat -c %s ' + source + ' && sha256sum ' + source],
                                  capture_output=True, timeout=limit)
        result = self._observe('sqlite-metadata', read, 90)
        value = re.fullmatch(rb'([0-9]{1,12})\r?\n([0-9a-f]{64})[ \t]+'
                             + re.escape(source.encode('ascii')) + rb'\r?\n', result.stdout)
        if result.stderr or not value:
            raise AdbInspectionError724('Missing or ambiguous stopped SQLite metadata.')
        return int(value[1]), value[2].decode('ascii')

    def run(self, *arguments, timeout=90, check=True, capture=True):
        if not arguments or str(arguments[0]) != 'pull':
            return super().run(*arguments, timeout=timeout, check=check, capture=capture)
        if len(arguments) != 3 or not check or not capture:
            raise AdbInspectionError724('Only checked SQLite evidence transfers are allowed.')
        source, target = str(arguments[1]), Path(arguments[2])
        match = DB.fullmatch(source)
        private = Path(os.environ['RUNNER_TEMP']) / 'phone724' / 'private'
        if (not match or target.name != match[1] or not FOLDER.fullmatch(target.parent.name)
                or target.parent.parent != private or target.parent.resolve(strict=True) != private.resolve() / target.parent.name
                or private.is_symlink() or os.path.lexists(target)):
            raise AdbInspectionError724('Unexpected SQLite source or non-fresh private destination.')
        with self.within_deadline(time.monotonic() + min(timeout, 90)):
            self._stopped()
            before = self._metadata(source)
            with tempfile.TemporaryDirectory(dir=target.parent) as tmp:
                copy = Path(tmp) / 'snapshot'

                def read(limit):
                    # A fresh truncated destination on each allowed observation.
                    # stdout never enters the public logs or Python heap.
                    with copy.open('wb') as stream:
                        result = subprocess.run(['adb', '-s', self.serial, 'shell', '-T', 'cat ' + source],
                                                stdout=stream, stderr=subprocess.PIPE, timeout=limit)
                        stream.flush()
                        os.fsync(stream.fileno())
                    return result

                result = self._observe('sqlite-stream', read, 90)
                if result.stderr or self._metadata(source) != before:
                    raise AdbInspectionError724('Stopped SQLite metadata changed or transfer emitted diagnostics.')
                with copy.open('rb') as stream:
                    actual = (os.fstat(stream.fileno()).st_size, hashlib.file_digest(stream, 'sha256').hexdigest())
                if actual != before:
                    raise AdbInspectionError724('Stopped SQLite size or SHA-256 mismatch.')
                self._stopped()
                self._bounded_timeout(1)
                os.link(copy, target)
            self._record('sqlite-stream', 'verified', read_only=True, byteCount=actual[0],
                         sourceAndCopyMatched=True, argvRecorded=False, mutationReplayed=False)
            return result
