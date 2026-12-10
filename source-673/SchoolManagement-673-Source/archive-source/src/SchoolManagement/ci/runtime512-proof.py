#!/usr/bin/env python3
"""Capture a published backend before HTTP gates and prove identical bytes after.

Only a new JSON report is written. No product, service, database or source file
is modified. The caller runs capture before the suites and verify after them.
"""
import argparse
from datetime import datetime, timezone
import hashlib
import json
import os
from pathlib import Path
import re
import stat
import sys
import unicodedata


class Rejected(ValueError):
    pass


def need(condition, message):
    if not condition:
        raise Rejected(message)


def no_links(path):
    for item in (Path(path).absolute(), *Path(path).absolute().parents):
        if item.exists() or item.is_symlink():
            metadata = item.lstat()
            need(not stat.S_ISLNK(metadata.st_mode)
                 and not getattr(metadata, 'st_file_attributes', 0) & 0x400,
                 'Linked/reparse path refused: ' + str(item))


def canonical(name):
    need(isinstance(name, str) and name and unicodedata.normalize('NFC', name) == name,
         'Noncanonical runtime path')
    need(not re.search(r'[\\\x00-\x1f\x7f:*?"<>|]', name), 'Unsafe runtime path: ' + name)
    parts = name.split('/')
    need(all(part not in ('', '.', '..') and part.rstrip(' .') == part for part in parts),
         'Unsafe runtime path segment: ' + name)
    return name.casefold()


def sha(path):
    no_links(path)
    before = Path(path).stat()
    need(stat.S_ISREG(before.st_mode), 'Regular file required: ' + str(path))
    with Path(path).open('rb') as stream:
        value = hashlib.file_digest(stream, 'sha256').hexdigest()
    after = Path(path).stat()
    need((before.st_size, before.st_mtime_ns, before.st_ino) ==
         (after.st_size, after.st_mtime_ns, after.st_ino), 'File changed while hashing: ' + str(path))
    return value


def inventory(folder):
    no_links(folder)
    root = Path(folder).resolve(strict=True)
    need(root.is_dir(), 'Published backend directory required')
    files, seen = {}, set()
    for directory, dirs, names in os.walk(root, followlinks=False):
        for name in sorted(dirs + names):
            entry = Path(directory) / name
            no_links(entry)
            key = entry.relative_to(root).as_posix()
            folded = canonical(key)
            need(folded not in seen, 'Colliding runtime path: ' + key)
            seen.add(folded)
            if name in names:
                files[key] = {'bytes': entry.stat().st_size, 'sha256': sha(entry)}
    need(files and 'SchoolManagement.SyncApi.dll' in files, 'Published backend assembly is missing')
    hosts = [name for name in ('SchoolManagement.SyncApi.exe', 'SchoolManagement.SyncApi') if name in files]
    need(len(hosts) == 1, 'Exactly one Windows/Linux backend apphost is required')
    return dict(sorted(files.items())), hosts[0]


def aggregate(files):
    return hashlib.sha256(json.dumps(files, sort_keys=True, separators=(',', ':'), ensure_ascii=True).encode()).hexdigest()


def unique_object(pairs):
    value = {}
    for key, item in pairs:
        need(key not in value, 'Duplicate JSON property: ' + key)
        value[key] = item
    return value


def read_json(path):
    no_links(path)
    need(Path(path).stat().st_size <= 16 * 1024 * 1024, 'Oversized proof report')
    return json.loads(Path(path).read_text(encoding='utf-8-sig'), object_pairs_hook=unique_object)


def expected_counts(path):
    config = read_json(path)
    need(config.get('release') == 512, 'Acceptance configuration release mismatch')
    counts = config.get('http')
    need(isinstance(counts, dict) and set(counts) == {'auth', 'staff', 'transport', 'academic', 'registration', 'audit', 'profiles', 'transport_repair'},
         'All eight named HTTP suites must be pinned explicitly')
    need(all(type(value) is int and 1 <= value <= 10000 for value in counts.values()),
         'HTTP suite counts are not finalized positive integers')
    need(all(counts[name] == value for name, value in {'auth': 221, 'staff': 80, 'transport': 97}.items()),
         'Established HTTP acceptance counts changed')
    discount = config.get('discountHttp')
    need(type(discount) is int and 1 <= discount <= 10000,
         'Discount HTTP acceptance count is not finalized')
    return {**counts, 'discount': discount}


def report_gate(path, label, count, files, host):
    before = sha(path)
    report = read_json(path)
    need(report.get('passed') == count and report.get('failures') == []
         and report.get('processesStopped') is True and report.get('realPostgreSQL') is True
         and report.get('realHttp') is True and report.get('syntheticOnly') is True,
         label + ' acceptance report failed/incomplete')
    checks = report.get('checks')
    need(isinstance(checks, list) and len(checks) == count
         and all(isinstance(row, dict) and row.get('passed') is True for row in checks),
         label + ' individual checks differ from the declared count')
    if label in ('academic', 'registration', 'audit'):
        need(report.get('version') == 510, label + ' HTTP suite version mismatch')
    if label in ('profiles', 'transport_repair'):
        need(report.get('version') == 512, label + ' HTTP suite version mismatch')
    assembly_hash = files['SchoolManagement.SyncApi.dll']['sha256']
    baseline = None
    if label in ('academic', 'registration'):
        baseline = report.get('baselineServerAssemblySha256')
        need(isinstance(baseline, str) and re.fullmatch('[a-f0-9]{64}', baseline) is not None
             and baseline != assembly_hash, label + ' original509 upgrade proof is missing')
    if label == 'discount':
        need(report.get('version') == 511, 'discount HTTP suite version mismatch')
        baseline = report.get('baselineServerAssemblySha256')
        need(isinstance(baseline, str) and re.fullmatch('[a-f0-9]{64}', baseline) is not None
             and baseline != assembly_hash
             and report.get('baselineSourceCommit') == '58f06fca7ee7884c34a320182d96733cb7b0050a',
             'discount original510 upgrade proof is missing')
        need(all(report.get(name) is True for name in (
            'baseline510DiscountRejected', 'originalOperationBytesPreserved',
            'sameOperationAcceptedAfterUpgrade', 'duplicateRetryHasSingleEffect',
            'secondDevicePullVerified')), 'discount original operation retry proof is incomplete')
    if label == 'relocation':
        # The established relocation report records the DLL, not the apphost.
        need(report.get('backendSha256') == assembly_hash, label + ' backend assembly mismatch')
    else:
        need(report.get('serverSha256') == files[host]['sha256'], label + ' backend apphost mismatch')
        need(report.get('serverAssemblySha256') == assembly_hash, label + ' backend assembly mismatch')
    need(sha(path) == before, 'Acceptance report changed during verification')
    return {'passed': count, 'reportSha256': before, 'backendAssemblySha256': assembly_hash,
            'backendApphostSha256': files[host]['sha256'] if label != 'relocation' else None,
            'individualChecksVerified': True,
            **({'baselineServerAssemblySha256': baseline} if baseline else {}),
            **({'baselineSourceCommit': report['baselineSourceCommit'],
                'originalOperationRetryVerified': True} if label == 'discount' else {})}


def run(args):
    need(re.fullmatch('[a-f0-9]{40}', args.source_commit or ''), 'Exact lowercase 40-character source commit required')
    files, host = inventory(args.backend)
    common = {'format': 1, 'release': 512, 'ok': True, 'sourceCommit': args.source_commit,
              'backendApphost': host, 'backendAssembly': 'SchoolManagement.SyncApi.dll',
              'runtimeFileCount': len(files), 'runtimeInventorySha256': aggregate(files),
              'generatedUtc': datetime.now(timezone.utc).isoformat(),
              'productFilesModified': False, 'productionAccessed': False}
    if args.command == 'capture':
        need(inventory(args.backend) == (files, host), 'Runtime changed during initial capture')
        return {**common, 'kind': 'runtime-before-http512', 'files': files}
    captured_hash = sha(args.capture)
    capture = read_json(args.capture)
    need(capture.get('format') == 1 and capture.get('release') == 512 and capture.get('ok') is True
         and capture.get('kind') == 'runtime-before-http512' and capture.get('sourceCommit') == args.source_commit
         and capture.get('backendApphost') == host and capture.get('backendAssembly') == 'SchoolManagement.SyncApi.dll',
         'Capture identity/source commit mismatch')
    need(capture.get('files') == files and capture.get('runtimeFileCount') == len(files)
         and capture.get('runtimeInventorySha256') == aggregate(files),
         'Published backend file set/bytes changed after initial capture')
    counts_hash = sha(args.counts)
    counts = expected_counts(args.counts)
    reports = {label: report_gate(getattr(args, label), label, count, files, host)
               for label, count in counts.items()}
    need(reports['academic']['baselineServerAssemblySha256'] == reports['registration']['baselineServerAssemblySha256'],
         'Academic and registration upgrade tests used different baseline assemblies')
    if args.relocation:
        reports['relocation'] = report_gate(args.relocation, 'relocation', 71, files, host)
    need(inventory(args.backend) == (files, host), 'Runtime changed while binding acceptance reports')
    need(sha(args.capture) == captured_hash, 'Capture report changed during verification')
    need(sha(args.counts) == counts_hash, 'Acceptance configuration changed during verification')
    return {**common, 'kind': 'runtime-after-http512', 'captureSha256': captured_hash,
            'acceptanceConfigurationSha256': counts_hash, 'expectedHttpCounts': counts,
            'allPublishedFilesUnchanged': True, 'acceptanceReports': reports,
            'httpChecksVerified': sum(row['passed'] for row in reports.values()),
            'files': files}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    commands = parser.add_subparsers(dest='command', required=True)
    for command in ('capture', 'verify'):
        sub = commands.add_parser(command)
        for name in ('backend', 'source-commit', 'output'):
            sub.add_argument('--' + name, required=True)
        if command == 'verify':
            for name in ('capture', 'counts', 'auth', 'staff', 'transport', 'academic', 'registration', 'audit', 'discount', 'profiles', 'transport_repair'):
                sub.add_argument('--' + name, required=True)
            sub.add_argument('--relocation')
    args = parser.parse_args()
    try:
        output = Path(args.output)
        no_links(output)
        need(not output.exists(), 'Output already exists; a new proof path is required')
        need(not output.resolve().is_relative_to(Path(args.backend).resolve()), 'Proof output must stay outside the published backend')
        result = run(args)
        output.parent.mkdir(parents=True, exist_ok=True)
        with output.open('x', encoding='utf-8') as stream:
            json.dump(result, stream, indent=2)
            stream.write('\n')
        print(json.dumps({key: result[key] for key in ('ok', 'kind', 'sourceCommit', 'runtimeFileCount', 'runtimeInventorySha256')}))
        return 0
    except (OSError, ValueError, KeyError, TypeError) as error:
        print(json.dumps({'ok': False, 'release': 512, 'error': str(error)}), file=sys.stderr)
        return 1


if __name__ == '__main__':
    raise SystemExit(main())
