#!/usr/bin/env python3
"""Compare only Windows TEMP roots while running the exact committed244 checks."""
from __future__ import annotations

import ctypes
import hashlib
import json
import ntpath
import os
from pathlib import Path
import re
import subprocess
import sys
import time

from verify_inputs import ROOT, read_inputs

TEMP_KEYS = ('TEMP', 'TMP', 'TMPDIR')
COMMAND = ['dotnet', 'run', '--project', 'Tests/CanonicalRecords725/CanonicalRecords725.csproj', '-c', 'Release']
LIFETIME_CHECKS = {
    'a separate live process retains its exclusive cache lease across another Prepare',
    'Prepare with no canonical pages removes a verified orphan after a real process kill',
    'cross-process kill/reopen and ownership cleanup never modify the school workspace',
}


def temp_metadata(environment: dict[str, str]) -> tuple[dict, str]:
    """Read the Windows temp API; retain lengths, never the temporary pathname."""
    previous = {key: os.environ.get(key) for key in TEMP_KEYS}
    try:
        for key in TEMP_KEYS:
            if key in environment:
                os.environ[key] = environment[key]
            else:
                os.environ.pop(key, None)
        kernel = ctypes.WinDLL('kernel32', use_last_error=True)
        name = 'GetTempPath2W' if hasattr(kernel, 'GetTempPath2W') else 'GetTempPathW'
        function = getattr(kernel, name)
        function.argtypes = [ctypes.c_uint32, ctypes.POINTER(ctypes.c_wchar)]
        function.restype = ctypes.c_uint32
        buffer = ctypes.create_unicode_buffer(32768)
        length = function(len(buffer), buffer)
        if not 0 < length < len(buffer):
            raise OSError(ctypes.get_last_error(), 'The Windows temporary root could not be measured.')
        actual = buffer.value
        # These names and token lengths are from the unchanged committed tests.
        outer = ntpath.join(actual, 'school-canonical725-test-' + '0' * 32, 'private-temp')
        lifetime = ntpath.join(outer, 'canonical-lifetime725-test-' + '0' * 32, 'temp')
        cache = 'school-canonical725-' + '0' * 64
        return {
            'windowsTempApi': name, 'tempRootCharacters': len(actual),
            'tempRootExists': Path(actual).is_dir(),
            'computedParentDatabaseCharacters': len(ntpath.join(outer, cache, 'rows.db3')),
            'computedChildDatabaseCharacters': len(ntpath.join(lifetime, cache, 'rows.db3')),
            'pathNamesRetained': False,
        }, actual
    finally:
        for key, value in previous.items():
            if value is None:
                os.environ.pop(key, None)
            else:
                os.environ[key] = value


def run_case(name: str, environment: dict[str, str], app: Path, output: Path) -> tuple[dict, str]:
    metadata, temporary = temp_metadata(environment)
    log = output / (name + '.log')
    started = time.monotonic()
    timed_out = False
    with log.open('xb') as stream:
        try:
            process = subprocess.run(COMMAND, cwd=app, env=environment, stdout=stream,
                                     stderr=subprocess.STDOUT, timeout=600)
            exit_code = process.returncode
        except subprocess.TimeoutExpired:
            timed_out, exit_code = True, 124
    data = log.read_bytes()
    text = data.decode('utf-8-sig', errors='replace')
    results = []
    for line in text.splitlines():
        if not line.startswith('{'):
            continue
        try:
            value = json.loads(line)
        except json.JSONDecodeError:
            continue
        if isinstance(value, dict) and 'killedProcessOrphanBytesReclaimed' in value:
            results.append(value)
    result = results[0] if len(results) == 1 else {}
    return {
        'name': name, 'exitCode': exit_code, 'timedOut': timed_out,
        'elapsedSeconds': round(time.monotonic() - started, 3),
        'temporaryMetadata': metadata, 'log': log.name,
        'logBytes': len(data), 'logSha256': hashlib.sha256(data).hexdigest(),
        'sqliteError14': bool(re.search(r'SQLite Error 14\b', text)),
        'failedAtLifetimeChildCacheOpen': 'CanonicalLifetime725.Child(' in text and 'CanonicalCache725..ctor(' in text,
        'resultCount': len(results), 'passed': result.get('passed') is True,
        'version': result.get('version'), 'assertions': result.get('assertions'),
        'reportedCheckCount': len(result.get('checks', [])),
        'killedProcessOrphanBytesReclaimed': result.get('killedProcessOrphanBytesReclaimed', 0),
        'liveLeaseAndKillReopenChecksPresent': LIFETIME_CHECKS <= set(result.get('checks', [])),
    }, temporary


def main() -> None:
    if sys.platform != 'win32':
        raise RuntimeError('This diagnostic requires the actual Windows native SQLite runtime.')
    config, source = read_inputs()
    app = ROOT / config['applicationPath']
    short = Path(os.environ['RUNNER_TEMP']).resolve()
    if not short.is_dir():
        raise ValueError('The existing hosted RUNNER_TEMP directory is required.')
    output = short / 'school725-canonical-temp-probe'
    output.mkdir(exist_ok=False)
    original_environment = dict(os.environ)
    short_environment = {**original_environment, **{key: str(short) for key in TEMP_KEYS}}
    changed = sorted(key for key in set(original_environment) | set(short_environment)
                     if original_environment.get(key) != short_environment.get(key))
    if not changed or not set(changed) <= set(TEMP_KEYS):
        raise ValueError('The comparison must change only the three temporary-root variables.')
    original, original_root = run_case('original-temp', original_environment, app, output)
    shortened, short_root = run_case('runner-temp', short_environment, app, output)
    after, after_source = read_inputs()
    unchanged = after_source == source and after == config
    original_reproduced = (original['exitCode'] != 0 and not original['timedOut']
                           and original['sqliteError14'] and original['failedAtLifetimeChildCacheOpen']
                           and original['resultCount'] == 0)
    short_passed = (shortened['exitCode'] == 0 and not shortened['timedOut']
                    and shortened['resultCount'] == 1 and shortened['passed']
                    and shortened['version'] == 725 and shortened['assertions'] == 244
                    and shortened['reportedCheckCount'] == 244
                    and shortened['killedProcessOrphanBytesReclaimed'] > 0
                    and shortened['liveLeaseAndKillReopenChecksPresent'])
    short_selected = ntpath.normcase(ntpath.normpath(short_root)) == ntpath.normcase(str(short))
    different_roots = ntpath.normcase(ntpath.normpath(original_root)) != ntpath.normcase(ntpath.normpath(short_root))
    length_contrast = (original['temporaryMetadata']['computedChildDatabaseCharacters'] >= 260
                       and shortened['temporaryMetadata']['computedChildDatabaseCharacters'] < 260)
    passed = unchanged and original_reproduced and short_passed and short_selected and different_roots and length_contrast
    report = {
        'format': 1, 'sourceCommit': source, 'applicationTree': config['applicationTree'],
        'versionCode': config['versionCode'], 'buildRun': os.environ['GITHUB_RUN_ID'],
        'platform': sys.platform, 'windowsBuild': sys.getwindowsversion().build,
        'command': COMMAND, 'sameCommittedApplicationAndTests': unchanged,
        'changedEnvironmentKeys': changed, 'onlyTemporaryRootChanged': True,
        'originalExpectedSqlite14Reproduced': original_reproduced,
        'shortRootPassedAll244': short_passed, 'shortRootIsExistingRunnerTemp': short_selected,
        'differentWindowsTempRoots': different_roots, 'computedChildPathCrossesClassic260Limit': length_contrast,
        'cases': [original, shortened],
        'testsModifiedOrSkipped': False, 'testTimeoutsOrLimitsChanged': False,
        'fullRawOutputRetained': True, 'productionSchoolTouched': False,
        'applicationRuntimeChanged': False, 'passed': passed,
    }
    (output / 'CANONICAL_TEMP_PROBE725.json').write_text(json.dumps(report, indent=2) + '\n', encoding='utf-8')
    print(json.dumps(report, ensure_ascii=True), flush=True)
    if not passed:
        raise SystemExit(1)


if __name__ == '__main__':
    main()
