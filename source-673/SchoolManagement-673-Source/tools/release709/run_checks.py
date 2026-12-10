#!/usr/bin/env python3
"""Run the existing affected suites and all 709 regression tests on one source tree."""
import argparse
import json
import os
import re
from pathlib import Path
import subprocess
import sys

TREE = Path(__file__).resolve().parents[2]
PROJECT = TREE / 'archive-source/src/SchoolManagement'


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--output', type=Path, required=True)
    args = parser.parse_args()
    output = args.output.resolve()
    output.mkdir(parents=True, exist_ok=True)
    folders = ['StageIdentity707', 'DecisionAudit704', 'Update688', 'Update619',
               'Update555', 'Update562', 'Update568', 'Update571', 'Update589',
               'Update590', 'Update669', 'Update671', 'Update694', 'Update697',
               'AccountWorkspace495', 'RolePermissions453', 'FinanceReview504',
               'Inventory495', 'LocalValidation512', 'Reports489', 'Office495', 'Design554', 'Update534', 'TransportRepair512']
    files = sorted({p for name in folders for p in (PROJECT / 'Tests' / name).glob('*.test.cjs')
                    if 'browser' not in p.name})
    current = sorted(PROJECT.glob('Tests/*709/*.test.cjs'))
    if not current:
        raise SystemExit('No 709 regression tests are present in the pinned source')
    # The full Transport509 suite, including its preexisting safe-fixture mismatch,
    # remains in the unchanged historical comparator; its standalone core gate is strict.
    files = sorted(set(files + current + list(PROJECT.glob('Tests/*708/*.test.cjs')) +
                       [PROJECT / 'Tests/Transport509/transport.test.cjs']))
    env = dict(os.environ, SCHOOL_SOURCE515=str(PROJECT), SCHOOL_SOURCE453=str(PROJECT))
    command = ['node', '--test', '--test-reporter=tap', *map(str, files)]
    result = subprocess.run(command, cwd=PROJECT, env=env, text=True, capture_output=True)
    (output / 'affected709.tap').write_text(result.stdout + result.stderr)
    report = {'ok': result.returncode == 0, 'exitCode': result.returncode,
              'sourceCommit': subprocess.check_output(['git', 'rev-parse', 'HEAD'], cwd=TREE, text=True).strip(),
              'files': [str(p.relative_to(PROJECT)) for p in files],
              'productionTouched': False,
              'counts': {key: int(re.search(r'^# '+key+r' ([0-9]+)$', result.stdout, re.M)[1])
                         for key in ['tests','pass','fail','cancelled','skipped','todo']
                         if re.search(r'^# '+key+r' ([0-9]+)$', result.stdout, re.M)}}
    (output / 'affected709.json').write_text(json.dumps(report, ensure_ascii=False, indent=2) + '\n')
    print(json.dumps(report, ensure_ascii=False))
    if result.returncode:
        print(result.stdout[-16000:] + result.stderr[-4000:], file=sys.stderr)
    return result.returncode


if __name__ == '__main__':
    raise SystemExit(main())
