"""Read one complete API35 server-side IME snapshot without remote IME dumps.

Android15's CRITICAL text dump returns after ImeTrackerService history, before
InputMethodManagerService calls TransferPipe on remote clients/the IME. Native
dumpsys can exit zero after a service timeout, so exit status alone is not proof.
This observer adds no retries or budgets: the pinned ADB helper owns both.
"""
from __future__ import annotations

import hashlib
import re
import time


IME_COMMAND734 = ('shell', 'dumpsys', 'input_method', '--dump-priority', 'CRITICAL')
_HEADER = 'Current Input Method Manager state:'
_HISTORY = '  mImeTrackerService#History:'
_ERROR = re.compile(
    r"(?im)^\s*(?:\*{3} SERVICE[^\n]*DUMP TIMEOUT|Can't find service:|"
    r"Failed (?:to create pipe|to read|to write|to dump)|Error (?:with service|in poll)|"
    r"Security exception:|Exception occurred while dumping:|Permission Denial:)")
_ENTRY = (
    re.compile(r'      #-?[0-9]+ \S+ - \S+ - .+ \(-?[0-9]+ms\):'),
    re.compile(r'        startTime=[0-9]{4}-[0-9]{2}-[0-9]{2} [0-9]{2}:[0-9]{2}:[0-9]{2}\.[0-9]{3} \S+'),
    re.compile(r'        reason=\S+ \S+'),
    re.compile(r'        requestWindowName=.*'),
)


class ImeVisibility734Error(RuntimeError):
    def __init__(self, code):
        self.code = code
        super().__init__('IME visibility734 rejected: ' + code)


def parse_ime_visibility734(stdout, stderr=b'', returncode=0):
    """Require the unique live flag and the complete source-defined EOF frame.

    The last history contains two declared counts and four lines per entry.
    Finished history has capacity100; live history has no such cap. We never
    publish names, tags, windows, input metadata, or any other dump content.
    """
    def reject(code):
        raise ImeVisibility734Error(code)

    if returncode != 0:
        reject('command-exit-failed')
    if stderr:
        reject('command-stderr-present')
    if not isinstance(stdout, bytes):
        reject('invalid-output-type')
    try:
        text = stdout.decode('utf-8', errors='strict').replace('\r\n', '\n')
    except UnicodeDecodeError:
        reject('invalid-output-encoding')
    if not text.endswith('\n') or any(ord(char) < 32 and char not in '\n\t' for char in text):
        reject('incomplete-output-framing')
    if _ERROR.search(text):
        reject('service-dump-failed')
    lines = text.split('\n')[:-1]
    if not lines or lines[0] != _HEADER or lines.count(_HEADER) != 1 or lines.count(_HISTORY) != 1:
        reject('critical-dump-schema-missing')
    tail = lines.index(_HISTORY)
    flags = [(index, line) for index, line in enumerate(lines)
             if re.match(r'\s*mInputShown\b', line)]
    if len(flags) != 1 or flags[0][0] >= tail or not re.fullmatch(r'  mInputShown=(true|false)', flags[0][1]):
        reject('live-visibility-ambiguous')
    cursor = tail + 1
    for name in ('mLiveEntries', 'mEntries'):
        match = re.fullmatch(r'    ' + name + r': ([0-9]+) elements', lines[cursor]) if cursor < len(lines) else None
        if match is None or len(match[1]) > 9:
            reject('history-count-missing')
        count = int(match[1])
        cursor += 1
        if count > (len(lines) - cursor) // 4 or name == 'mEntries' and count > 100:
            reject('history-incomplete')
        for _ in range(count):
            if any(pattern.fullmatch(line) is None for pattern, line in zip(_ENTRY, lines[cursor:cursor + 4])):
                reject('history-entry-malformed')
            cursor += 4
    if cursor != len(lines):
        reject('unexpected-output-after-history')
    return flags[0][1] == '  mInputShown=true'


def observe_ime_visibility734(adb, *, timeout=90):
    """Use the unchanged read-only recovery and caller's original deadline."""
    started = time.monotonic()
    result = None
    code = 'adb-observation-failed'
    try:
        result = adb.run(*IME_COMMAND734, check=True, timeout=timeout)
        shown = parse_ime_visibility734(result.stdout, result.stderr, result.returncode)
        code = None
        return shown
    except ImeVisibility734Error as error:
        code = error.code
        raise
    finally:
        adb._record('system-inspection', 'ime-visibility-verified' if code is None else 'ime-visibility-rejected',
                    read_only=True, schema='android35-critical-text', failureCode=code,
                    stdoutBytes=len(result.stdout or b'') if result is not None else None,
                    stderrBytes=len(result.stderr or b'') if result is not None else None,
                    stdoutSha256=hashlib.sha256(result.stdout).hexdigest() if result is not None else None,
                    elapsedSeconds=round(time.monotonic() - started, 3),
                    contentRecorded=False, argvRecorded=False, mutationReplayed=False)
