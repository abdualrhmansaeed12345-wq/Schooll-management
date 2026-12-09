#!/usr/bin/env python3
"""Compare the unmodified historical suite with the exact 707 baseline on the same Node."""
import argparse
from collections import Counter
import hashlib
import json
import os
from pathlib import Path
import re
import subprocess
import tempfile

BASELINE_707 = '39717ce439a2b827529b357ba45cde0cb0443a52'
PROJECT_PATH = Path('source-673/SchoolManagement-673-Source/archive-source/src/SchoolManagement')
FIELDS = {'failureType', 'error', 'code', 'name', 'expected', 'actual', 'operator', 'generatedMessage', 'cause'}


def normalized(text, project):
    return text.replace(str(project), '<SOURCE>')


def tap_results(text, project):
    lines = text.splitlines()
    results, failures = Counter(), {}
    for index, line in enumerate(lines):
        match = re.match(r'^( *)(not ok|ok) [0-9]+ - (.*)$', line)
        if not match:
            continue
        name = normalized(match[3], project)
        results[name] += 1
        if match[2] == 'ok':
            continue
        assert name not in failures, 'Ambiguous duplicate failing test: ' + name
        fields, current = {}, None
        indent = len(match[1]) + 2
        for diagnostic in lines[index + 1:]:
            if diagnostic == ' ' * indent + '...':
                break
            key = re.match(r'^' + ' ' * indent + r'([A-Za-z_][A-Za-z0-9_]*):(.*)$', diagnostic)
            if key:
                current = key[1] if key[1] in FIELDS else None
                if current:
                    fields[current] = [key[2]]
            elif current:
                fields[current].append(diagnostic)
        assert fields, 'Missing TAP failure diagnostics: ' + name
        failures[name] = {k: normalized('\n'.join(v), project) for k, v in fields.items()}
    counts = {key: int(re.search(r'^# ' + key + r' ([0-9]+)$', text, re.M)[1])
              for key in ['tests', 'pass', 'fail', 'cancelled', 'skipped', 'todo']}
    return results, failures, counts


def compare(candidate_text, baseline_text, candidate_project, baseline_project):
    cnames, cfail, cc = tap_results(candidate_text, candidate_project)
    bnames, bfail, bc = tap_results(baseline_text, baseline_project)
    errors = []
    if cnames != bnames or cc['tests'] != bc['tests']:
        errors.append('Historical test identities/count changed')
    for key in ['cancelled', 'skipped', 'todo']:
        if cc[key] != bc[key] or cc[key] != 0:
            errors.append('Unexpected historical ' + key)
    new = sorted(set(cfail) - set(bfail))
    changed = sorted(name for name in set(cfail) & set(bfail) if cfail[name] != bfail[name])
    if new:
        errors.append('New historical failures')
    if changed:
        errors.append('Changed historical failure diagnostics')
    return {'ok': not errors, 'errors': errors, 'candidate': cc, 'baseline': bc,
            'knownUnchangedFailureNames': sorted(set(cfail) & set(bfail) - set(changed)),
            'fixedBaselineFailures': sorted(set(bfail) - set(cfail)),
            'newFailureNames': new, 'changedFailureNames': changed,
            'failureDiagnostics': {'candidate': cfail, 'baseline': bfail},
            'normalization': 'Only absolute checkout prefixes; TAP timing/location/stack fields excluded. Assertion messages, expected/actual and operators retained.'}


def sha(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()


def run_suite(project, output):
    result = subprocess.run(['python3', 'Tools/Release535/run_checks.py', '--output', str(output)],
                            cwd=project, text=True, capture_output=True)
    (output / 'runner.stdout.txt').write_text(result.stdout + result.stderr)
    report = json.loads((output / 'UNIT535.json').read_text())
    assert result.returncode in (0, 1) and report['exitCode'] == result.returncode
    return report


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--output', type=Path, required=True)
    args = parser.parse_args()
    output = args.output.resolve()
    output.mkdir(parents=True, exist_ok=True)
    repo = Path(subprocess.check_output(['git', 'rev-parse', '--show-toplevel'], text=True).strip())
    candidate = repo / PROJECT_PATH
    source = subprocess.check_output(['git', 'rev-parse', 'HEAD'], cwd=repo, text=True).strip()
    node = subprocess.check_output(['node', '--version'], text=True).strip()
    with tempfile.TemporaryDirectory(prefix='school708-baseline-') as temporary:
        baseline_root = Path(temporary) / 'tree'
        subprocess.run(['git', 'worktree', 'add', '--detach', str(baseline_root), BASELINE_707], cwd=repo, check=True)
        try:
            baseline = baseline_root / PROJECT_PATH
            assert sha(candidate / 'Tools/Release535/run_checks.py') == sha(baseline / 'Tools/Release535/run_checks.py')
            before = run_suite(baseline, output / 'baseline707')
            after = run_suite(candidate, output / 'candidate708')
            assert before['files'] == after['files'], 'Historical suite files were removed or replaced'
            missing = []
            for name in before['files']:
                assert (candidate / name).is_file() == (baseline / name).is_file(), 'Historical test availability changed: ' + name
                if not (baseline / name).is_file():
                    # The historical runner explicitly names a few files absent
                    # from 707 itself. Both suites still execute those references;
                    # their TAP failures remain part of the comparison below.
                    missing.append(name)
                    continue
                assert sha(candidate / name) == sha(baseline / name), 'Historical test modified: ' + name
            report = compare((output / 'candidate708/unit535.tap').read_text(),
                             (output / 'baseline707/unit535.tap').read_text(), candidate, baseline)
            report.update(sourceCommit=source, baselineCommit=BASELINE_707, nodeVersion=node,
                          historicalTestsUnmodified=True, preexistingMissingHistoricalFiles=missing,
                          productionTouched=False)
            (output / 'HISTORICAL708-COMPARISON.json').write_text(json.dumps(report, ensure_ascii=False, indent=2) + '\n')
            summary = {k: v for k, v in report.items() if k != 'failureDiagnostics'}
            print(json.dumps(summary, ensure_ascii=False))
            if not report['ok']:
                raise SystemExit(1)
        finally:
            subprocess.run(['git', 'worktree', 'remove', '--force', str(baseline_root)], cwd=repo, check=True)


if __name__ == '__main__':
    main()
