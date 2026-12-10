#!/usr/bin/env python3
"""Re-run the frozen 737 source acceptance; this is not native/runtime proof."""
from __future__ import annotations

import argparse
import hashlib
import json
import os
from pathlib import Path
import re
import subprocess
import sys
import tempfile
import time

sys.dont_write_bytecode = True
HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parent / 'school725'))
from verify_inputs import ROOT, read_inputs


def digest(path):
    with Path(path).open('rb') as stream:
        return hashlib.file_digest(stream, 'sha256').hexdigest()


def focused_selection(config):
    path = ROOT / 'VALIDATION737.json'
    value = json.loads(path.read_text(encoding='utf-8'))
    command = value.get('focused', {}).get('command', [])
    if (value.get('release') != 737 or value.get('version') != '13.10.545'
            or value.get('applicationTree') != config['applicationTree']
            or command[:3] != ['node', '--test', '--test-reporter=tap']
            or value.get('focused', {}).get('tests') != 516):
        raise ValueError('The committed 737 test selection does not match the frozen application.')
    tests = command[3:]
    app = ROOT / config['applicationPath']
    if (not tests or len(tests) != len(set(tests))
            or any(not isinstance(name, str) or not name.startswith('Tests/')
                   or not name.endswith('.test.cjs') or '..' in Path(name).parts
                   or not (app / name).is_file() for name in tests)):
        raise ValueError('The source gate requires existing, distinct reviewed test files.')
    accounting = {path.relative_to(app).as_posix()
                  for path in (app / 'Tests/Accounting737').glob('*.test.cjs')}
    if not accounting or not accounting.issubset(tests):
        raise ValueError('A 737 accounting/credit test is missing from the source gate.')
    return tests, digest(path)


def tap_totals(text):
    result = {key: int(count) for key, count in re.findall(
        r'^#\s+(tests|pass|fail|cancelled|skipped|todo)\s+(\d+)\s*$', text, re.M)}
    if (result.get('tests') != 516 or result.get('pass') != 516
            or any(result.get(key) != 0 for key in ('fail', 'cancelled', 'skipped', 'todo'))):
        raise ValueError('The focused gate requires all 516 actual tests, with no failure or skip: '
                         + json.dumps(result, sort_keys=True))
    return result


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--reports', type=Path, help='Fresh directory for logs and the JSON result')
    parser.add_argument('--output', type=Path, help='Optional explicit JSON result path')
    args = parser.parse_args()
    reports = (args.reports or (args.output.parent if args.output else
               Path(os.environ.get('RUNNER_TEMP', tempfile.gettempdir())) / 'school737-source-proof')).resolve()
    output = (args.output or reports / 'SOURCE737_GATE.json').resolve()
    app = ROOT / 'source-673/SchoolManagement-673-Source/archive-source/src/SchoolManagement'
    if reports.is_relative_to(app) or output.is_relative_to(app):
        raise ValueError('Source-gate evidence must not be written into the frozen application.')
    if reports.exists() and any(reports.iterdir()):
        raise ValueError('Use a fresh source-gate reports directory; earlier evidence is retained.')
    reports.mkdir(parents=True, exist_ok=True)
    output.parent.mkdir(parents=True, exist_ok=True)
    report = {'format': 1, 'release': 737, 'scope': 'source-regression', 'allPassed': False,
              'checks': [], 'nativeCompiled': False, 'realHttpPostgreSQLTested': False,
              'androidApplicationTested': False, 'productionSchoolTouched': False}
    env = dict(os.environ, PYTHONDONTWRITEBYTECODE='1')
    # The optional old-source reproduction selector must never replace the
    # committed production module in release acceptance.
    env.pop('SCHOOL_SESSION737_ENTRY', None)

    def run(name, command, cwd=app):
        started = time.monotonic()
        log = reports / (name + '.log')
        print('RUN ' + name, flush=True)
        with log.open('wb') as stream:
            process = subprocess.run(command, cwd=cwd, env=env, stdout=stream,
                                     stderr=subprocess.STDOUT, timeout=600)
        check = {'name': name, 'exitCode': process.returncode, 'passed': process.returncode == 0,
                 'elapsedSeconds': round(time.monotonic() - started, 3),
                 'log': log.name, 'sha256': digest(log)}
        report['checks'].append(check)
        if process.returncode:
            print(log.read_text(encoding='utf-8', errors='replace')[-8000:], flush=True)
            raise RuntimeError(name + ' failed')
        return log

    try:
        config, commit = read_inputs()
        if (config['versionCode'], config['versionName']) != (737, '13.10.545'):
            raise ValueError('This gate is only for the reviewed 737 release.')
        report.update(sourceCommit=commit, applicationTree=config['applicationTree'],
                      version=config['versionName'], originalApplicationId=config['applicationId'])
        tests, manifest_sha = focused_selection(config)
        report.update(validationManifestSha256=manifest_sha, testFiles=tests)
        node_version = subprocess.check_output(['node', '--version'], text=True).strip()
        if not re.fullmatch(r'v(?:22|24)\.\d+\.\d+', node_version):
            raise ValueError('The 737 source gate requires Node 22 (CI) or Node 24 (local source validation).')
        report.update(nodeVersion=node_version, pythonVersion=sys.version.split()[0])
        run('generated-rules', ['node', 'Tools/LocalValidation512/generate.cjs', '--check'])
        log = run('focused737', ['node', '--test', '--test-reporter=tap', '--test-concurrency=2', *tests])
        report['focused'] = tap_totals(log.read_text(encoding='utf-8', errors='replace'))
        startup = json.loads((ROOT / 'VALIDATION737.json').read_text(encoding='utf-8')).get('androidDocumentCorrection737', {})
        startup_command = ['node', '--test', '--test-reporter=tap', 'Tests/Startup737/packaged-scripts.test.cjs']
        expected_startup = startup.get('sourceTests', {})
        if (startup.get('applicationTree') != config['applicationTree']
                or expected_startup.get('command') != startup_command
                or not isinstance(expected_startup.get('tests'), int)
                or expected_startup['tests'] < 1):
            raise ValueError('The Android document-delivery regression is not bound to this source.')
        startup_log = run('android-packaged-scripts737', startup_command)
        startup_totals = {key: int(count) for key, count in re.findall(
            r'^#\s+(tests|pass|fail|cancelled|skipped|todo)\s+(\d+)\s*$',
            startup_log.read_text(encoding='utf-8', errors='replace'), re.M)}
        if (startup_totals.get('tests') != expected_startup['tests']
                or startup_totals.get('pass') != expected_startup['tests']
                or any(startup_totals.get(key) != 0 for key in ('fail', 'cancelled', 'skipped', 'todo'))):
            raise ValueError('The Android packaged-script source regression did not fully pass.')
        report['androidStartupSource'] = startup_totals
        logout = json.loads((ROOT / 'VALIDATION737.json').read_text(encoding='utf-8')).get('logoutAcknowledgement737', {})
        logout_command = ['node', '--test', '--test-reporter=tap', 'Tests/Session737/logout-ack.test.cjs']
        if (logout.get('applicationTree') != config['applicationTree']
                or logout.get('sourceTests', {}).get('command') != logout_command
                or logout.get('sourceTests', {}).get('tests') != 8):
            raise ValueError('The logout acknowledgement regression is not bound to this source.')
        logout_log = run('logout-acknowledgement737', logout_command)
        logout_totals = {key: int(count) for key, count in re.findall(
            r'^#\s+(tests|pass|fail|cancelled|skipped|todo)\s+(\d+)\s*$',
            logout_log.read_text(encoding='utf-8', errors='replace'), re.M)}
        if (logout_totals.get('tests') != 8 or logout_totals.get('pass') != 8
                or any(logout_totals.get(key) != 0 for key in ('fail', 'cancelled', 'skipped', 'todo'))):
            raise ValueError('The logout acknowledgement source regression did not fully pass.')
        report['logoutAcknowledgementSource'] = logout_totals
        run('android-system-modal737-contracts', [sys.executable, '-B', str(HERE / 'test_pixel_launcher737.py')], ROOT)
        run('android-runtime-budget737-contracts', [sys.executable, '-B', str(HERE / 'test_runtime_budget737.py')], ROOT)
        run('release737-adapter', [sys.executable, '-B', str(HERE / 'test_release737.py')], ROOT)
        run('http737-orchestration-contracts', [sys.executable, '-B', str(HERE / 'test_http737.py')], ROOT)
        after, after_commit = read_inputs()
        if after_commit != commit or after['applicationTree'] != config['applicationTree']:
            raise ValueError('The reviewed source changed during the gate.')
        report['sourceUnchanged'] = True
        report['allPassed'] = True
    except (OSError, ValueError, RuntimeError, subprocess.SubprocessError) as error:
        report['error'] = str(error)
        print('FAIL: ' + str(error), file=sys.stderr, flush=True)
    finally:
        output.write_text(json.dumps(report, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')
        print(json.dumps({'sourceGate737': str(output), 'allPassed': report['allPassed']}), flush=True)
    return 0 if report['allPassed'] else 1


if __name__ == '__main__':
    raise SystemExit(main())
