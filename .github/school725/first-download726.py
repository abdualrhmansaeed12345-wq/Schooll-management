#!/usr/bin/env python3
"""Reuse the original production first-download gate with release726 inputs.

Release metadata is adapted in memory. An additional ordinary-record fixture
exceeds400MiB without media; it accompanies the original >1GiB attachment gate.
The normal APK UI, real HTTP/PostgreSQL fixture, TLS checks, deadlines and
original acceptance assertions remain in force. The host verifier reads the
large historical array in bounded SQLite pages. No owner key is used, and a
fresh emulator test does not prove an owner-signed upgrade.
"""
from __future__ import annotations

import argparse
import csv
import gzip
import hashlib
import inspect
import io
import json
import os
from pathlib import Path
import re
import shutil
import sys

from verify_inputs import ROOT, read_inputs

ORIGINAL = ROOT / '.github/school723'
APP_PATH = 'source-673/SchoolManagement-673-Source/archive-source/src/SchoolManagement'


def require726(condition, message):
    if not condition:
        raise ValueError(message)


def history_row726(index):
    """Ordinary synthetic fields, each below the lazy-text/body threshold."""
    return {'id': 'M726-' + format((index * 2654435761) & 0xffffffff, '08x'),
            'studentId': 'S724-' + str(index % 64).zfill(3), 'yearId': 'Y724',
            'subjectId': 'SUB726-' + str(index % 13), 'month': index % 9 + 1,
            'score': index % 21, 'historicalDetails': chr(65 + index % 26) * 3200}


def seed_history726(sql, attachment_rows):
    """Called only inside the original fresh, loopback, private seed process."""
    count = 131072 if attachment_rows >= 1024 else 128
    collection = '["monthlyAssessments"]'
    require726(sql("SELECT record_count FROM school_collections WHERE school_id=" + literal(SCHOOL)
                   + " AND collection_path=" + literal(collection) + ";") == '0',
               'The synthetic history collection must be empty.')
    total = 0
    index_hash = hashlib.sha256()
    for start in range(0, count, 256):
        page = io.StringIO()
        writer = csv.writer(page, quoting=csv.QUOTE_ALL, lineterminator='\n')
        added = 0
        end = min(start + 256, count)
        for index in range(start, end):
            row = history_row726(index)
            payload = json.dumps(row, sort_keys=True, ensure_ascii=True, separators=(',', ':'))
            encoded = payload.encode('utf-8')
            index_hash.update(hashlib.sha256(encoded).digest())
            added += len(encoded)
            writer.writerow([SCHOOL, collection, index, row['id'], row['yearId'], row['studentId'], '',
                             payload, len(encoded)])
        sql("BEGIN; SELECT id FROM schools WHERE id=" + literal(SCHOOL) + " FOR UPDATE;\n"
            "COPY school_records(school_id,collection_path,position,entity_id,year_id,student_id,class_id,payload,export_budget_bytes) FROM STDIN WITH (FORMAT csv);\n"
            + page.getvalue() + "\\.\nUPDATE school_collections SET next_position=" + str(end)
            + ",record_count=" + str(end) + ",export_budget_bytes=export_budget_bytes+" + str(added)
            + " WHERE school_id=" + literal(SCHOOL) + " AND collection_path=" + literal(collection)
            + "; UPDATE schools SET current_revision=current_revision+1,updated_at=now() WHERE id="
            + literal(SCHOOL) + "; COMMIT;\n")
        total += added
        if end % 16384 == 0 or end == count:
            print(json.dumps({'history726': 'committed', 'records': end, 'ordinaryRecordBytes': total}), flush=True)
    actual = json.loads(sql("SELECT json_build_object('rows',count(*),'bytes',sum(export_budget_bytes),"
        "'first',min(position),'last',max(position))::text FROM school_records WHERE school_id="
        + literal(SCHOOL) + " AND collection_path=" + literal(collection) + ";"))
    require726(actual == {'rows': count, 'bytes': total, 'first': 0, 'last': count - 1},
               'The PostgreSQL historical record count, positions or byte budget changed.')
    require726(count == 128 or total > 400 * 1024**2,
               'The ordinary historical records do not exceed400MiB independently of attachments.')
    return {'version': 1, 'path': ['monthlyAssessments'], 'rows': count, 'ordinaryRecordBytes': total,
            'canonicalRowHashSequenceSha256': index_hash.hexdigest(), 'maxStringCharacters': 3200,
            'syntheticOnly': True, 'academicWorkflowTested': False}


def adapted_seed():
    path = ROOT / APP_PATH / 'Tests/FirstDownload724/seed-server724.py'
    source = path.read_text()
    edits = [
        ('SOURCE = Path(__file__).resolve().parents[2]', 'SOURCE = Path(' + repr(str(ROOT / APP_PATH)) + ')'),
        ('snapshot = small_school724(password, secrets.token_hex(16))',
         'snapshot = small_school724(password, secrets.token_hex(16))\n    snapshot["monthlyAssessments"] = []'),
        ('    probe = "synthetic-probe724-" + secrets.token_hex(8)',
         '    history726 = seed_history726(sql, args.rows)\n\n    probe = "synthetic-probe724-" + secrets.token_hex(8)'),
        ('attachmentIndex=str(index_path), firstAttachment=first_index)',
         'attachmentIndex=str(index_path), firstAttachment=first_index, history726=history726)'),
        ('revision=revision, firstPageRows=len(page["records"]), firstPageHashesVerified=True,',
         'history726=history726, revision=revision, firstPageRows=len(page["records"]), firstPageHashesVerified=True,'),
        ('    checked = api({**authorized, "action": "admin_bootstrap_check", "expectedRevision": revision})',
         '    history_manifest = next((item for item in manifest["pagedBootstrap"]["collections"] if item["path"] == ["monthlyAssessments"]), None)\n'
         '    require(history_manifest is not None and history_manifest["count"] == history726["rows"], "The real manifest lost historical records.")\n'
         '    history_page = api({**authorized, "action": "admin_bootstrap_page", "expectedRevision": revision, "path": ["monthlyAssessments"], "afterPosition": -1})\n'
         '    require(history_page.get("records") and history_page.get("revision") == revision, "The real historical record page is unavailable.")\n'
         '    for position, record in enumerate(history_page["records"]):\n'
         '        require(hashlib.sha256(record["json"].encode()).hexdigest() == record["sha256"] and json.loads(record["json"]) == history_row726(position), "The real server changed a historical record or its wire checksum.")\n'
         '    checked = api({**authorized, "action": "admin_bootstrap_check", "expectedRevision": revision})'),
    ]
    for before, after in edits:
        require726(source.count(before) == 1, 'The original seed contract changed; review the726 history extension.')
        source = source.replace(before, after)
    definitions = '\n\n'.join(inspect.getsource(value) for value in (require726, history_row726, seed_history726))
    marker = '\nif __name__ == "__main__":\n'
    require726(source.count(marker) == 1, 'The original seed entry point changed.')
    source = source.replace(marker, '\n' + definitions + marker)
    compile(source, str(path), 'exec')
    return source, {'source': path.relative_to(ROOT).as_posix(), 'originalSha256': sha(path),
                    'adaptedSha256': hashlib.sha256(source.encode()).hexdigest(),
                    'ordinaryHistoryRows': 131072, 'ordinaryHistoryMinimumBytes': 400 * 1024**2,
                    'serverAuthenticationAssertionsPreserved': True, 'applicationStateInjected': False}


def verify_history_storage726(database, data, seed):
    """Verify every original field from stopped SQLite using bounded page reads."""
    expected = seed['history726']
    count = expected['rows']
    require726(isinstance(count, int) and not isinstance(count, bool) and 1 <= count <= 131072,
               'The synthetic historical count is invalid.')

    def verify(array):
        require726(isinstance(array, dict) and isinstance(array.get('$schoolArray311'), list)
                   and array.get('$count311') == count, 'Historical records lost their bounded native array/count.')
        seen = bytearray(count)
        row_hashes = bytearray(count * 32)
        verified = total = 0
        for key in array['$schoolArray311']:
            require726(isinstance(key, str) and re.fullmatch(r'[a-f0-9]{64}', key), 'Invalid history page digest.')
            stored = database.execute('SELECT data_gzip,bytes FROM workspace_parts311 WHERE sha256=?', (key,)).fetchone()
            require726(stored and 0 < stored[1] <= 16 * 1024**2, 'The original historical page is missing or unbounded.')
            with gzip.GzipFile(fileobj=io.BytesIO(stored[0])) as stream:
                raw = stream.read(stored[1] + 1)
            require726(len(raw) == stored[1] and hashlib.sha256(raw).hexdigest() == key,
                       'A historical SQLite page failed its original digest/length.')
            rows = json.loads(raw)
            require726(isinstance(rows, list) and rows, 'The historical SQLite page is not an array.')
            for row in rows:
                require726(isinstance(row, dict) and isinstance(row.get('id'), str)
                           and re.fullmatch(r'M726-[a-f0-9]{8}', row['id']), 'A historical record identity changed.')
                index = (int(row['id'][5:], 16) * 244002641) & 0xffffffff
                require726(index < count and not seen[index], 'A historical record was duplicated or replaced.')
                require726(row == history_row726(index), 'A historical record field changed across download/save/reopen.')
                encoded = json.dumps(row, sort_keys=True, ensure_ascii=True, separators=(',', ':')).encode()
                row_hashes[index * 32:(index + 1) * 32] = hashlib.sha256(encoded).digest()
                total += len(encoded)
                seen[index] = 1
                verified += 1
        actual_hash = hashlib.sha256(row_hashes).hexdigest()
        require726(verified == count and all(seen) and total == expected['ordinaryRecordBytes']
                   and actual_hash == expected['canonicalRowHashSequenceSha256'],
                   'The complete original historical record set was not preserved.')
        return {'rows': verified, 'ordinaryRecordBytes': total, 'canonicalRowHashSequenceSha256': actual_hash,
                'everyOriginalFieldVerified': True, 'boundedHostPageReads': True}

    current = data['monthlyAssessments']
    actual = verify(current)
    journal = data['_localSync302']
    if 'baseDatabase' in journal:
        baseline = journal['baseDatabase'].get('monthlyAssessments')
        if baseline != current:
            require726(verify(baseline) == actual, 'The historical remote baseline differs from the original record set.')
        baseline_kind = 'original-native-pages'
    else:
        patch = journal['basePatch428']['patch']
        require726(patch is None or isinstance(patch, list) and len(patch) == 3 and patch[0] == 'o'
                   and isinstance(patch[1], list) and isinstance(patch[2], list)
                   and 'monthlyAssessments' not in patch[2]
                   and all(isinstance(item, list) and len(item) == 2 and item[0] != 'monthlyAssessments' for item in patch[1]),
                   'The compact remote baseline changes the original historical record array.')
        baseline_kind = 'unchanged-array-in-production-verified-compact-baseline'
    return {**actual, 'baselineRecordsPreserved': True, 'baselineKind': baseline_kind}


def sha(path):
    with Path(path).open('rb') as stream:
        return hashlib.file_digest(stream, 'sha256').hexdigest()


def adapted(name):
    path = ORIGINAL / name
    text = path.read_text()
    edits = [
        ('SchoolManagement-723-first-download-QA.apk', 'SchoolManagement-726-first-download-QA.apk', 1),
        ('"versionCode": 723', '"versionCode": 726', 1),
    ]
    if name == 'prepare-first-download724.py':
        edits += [
            ('"download", 16640, 1024**3', '"download", 81920, 5*1024**3', 1),
            ('seed["attachmentUtf8Bytes"] > 1024**3', 'seed["attachmentUtf8Bytes"] > 5*1024**3', 1),
            ('ANDROID723_SIGNING_INPUT_REPORT.json', 'ANDROID_SIGNING_INPUT_REPORT.json', 1),
            ('report["versionCode"] == 723 and report["versionName"] == "13.10.531"',
             'report["versionCode"] == 726 and report["versionName"] == "13.10.534"', 1),
            ('placeholder-723.apk.tmp', 'placeholder-726.apk.tmp', 3),
            ("versionCode='723' versionName='13.10.531'", "versionCode='726' versionName='13.10.534'", 1),
            ('SYNC723-PACKAGE-REPORT.json', 'SYNC726-PACKAGE-REPORT.json', 1),
            ('"SchoolManagement.SyncApi-723-linux-x64-QA.zip"',
             '"SchoolManagement.SyncApi-726-linux-x64-QA.zip"', 1),
            ('"SchoolManagement.SyncApi-723-linux-x64"', '"SchoolManagement.SyncApi-726-linux-x64"', 1),
            ('    PRIVATE.mkdir(parents=True, mode=0o700)',
             '    PRIVATE.mkdir(parents=True, mode=0o700)\n'
             '    seed_source726, _ = adapted_seed()\n'
             '    (PRIVATE / "seed-server726.py").write_text(seed_source726)\n'
             '    os.chmod(PRIVATE / "seed-server726.py", 0o600)', 1),
            ('str(APP / "Tests/FirstDownload724/seed-server724.py")',
             'str(PRIVATE / "seed-server726.py")', 1),
        ]
    elif name == 'run-first-download724.py':
        edits += [('wait_home(INITIAL_NAME, previous, observe_download=True)', 'wait_home(INITIAL_NAME, previous, timeout=7200, observe_download=True)',1), ('CONFIG["rows"] == 16640','CONFIG["rows"] == 81920',1),
                  ('SEED["attachmentUtf8Bytes"] > 1024**3','SEED["attachmentUtf8Bytes"] > 5*1024**3',1),
                  ('total > 1024**3','total > 5*1024**3',1)]
        old_expand = '''        def expand(value):
            if isinstance(value, list):
                return [expand(row) for row in value]
            if not isinstance(value, dict):
                return value
            if "$schoolPart311" in value:
                return expand(part(value["$schoolPart311"]))
            if "$schoolArray311" in value:
                result = [expand(row) for key in value["$schoolArray311"] for row in part(key)]
                require(len(result) == value["$count311"], "A native array page count changed.")
                return result
            return {key: expand(row) for key, row in value.items()}
'''
        new_expand = '''        def expand(value, route=()):
            if isinstance(value, list):
                return [expand(row, route + (str(index),)) for index, row in enumerate(value)]
            if not isinstance(value, dict):
                return value
            if "$schoolPart311" in value:
                return expand(part(value["$schoolPart311"]), route)
            if "$schoolArray311" in value:
                if route in (("monthlyAssessments",), ("_localSync302", "baseDatabase", "monthlyAssessments")):
                    # Independently verified below, page by page, including every original field.
                    return dict(value)
                result = [expand(row, route) for key in value["$schoolArray311"] for row in part(key)]
                require(len(result) == value["$count311"], "A native array page count changed.")
                return result
            return {key: expand(row, route + (key,)) for key, row in value.items()}
'''
        edits += [
            (old_expand, new_expand, 1),
            ('                  "sqliteIntegrity": True, "publicationSealed": True}',
             '                  "sqliteIntegrity": True, "publicationSealed": True}\n'
             '        result["history726"] = verify_history_storage726(database, data, SEED)', 1),
            ('    stage("fresh-apk-login")',
             '    require(SEED.get("history726", {}).get("rows") == 131072\n'
             '            and SEED["history726"]["ordinaryRecordBytes"] > 400 * 1024**2\n'
             '            and SEED["history726"]["maxStringCharacters"] == 3200,\n'
             '            "The production APK must also download the ordinary historical record fixture.")\n'
             '    stage("fresh-apk-login")', 1),
        ]
    else:
        raise ValueError('Unexpected original first-download harness.')
    for before, after, count in edits:
        if text.count(before) != count:
            raise ValueError('The original first-download contract changed: ' + name)
        text = text.replace(before, after)
    compile(text, str(path), 'exec')
    return text, {'source': path.relative_to(ROOT).as_posix(), 'originalSha256': sha(path),
                  'adaptedSha256': hashlib.sha256(text.encode()).hexdigest(),
                  'exactSubstitutions': [{'before': before, 'after': after, 'count': count}
                                         for before, after, count in edits]}


def exact_inputs(config, commit, area):
    if os.environ.get('SCHOOL724_SOURCE_COMMIT') or os.environ.get('SCHOOL724_BUILD_RUN'):
        raise ValueError('This gate accepts only APK and server packages from this same workflow run.')
    inputs = area / 'inputs'
    report = json.loads((inputs / 'ANDROID_SIGNING_INPUT_REPORT.json').read_text())
    if (report.get('repository') != config['repository'] or report.get('applicationId') != config['applicationId']
            or report.get('buildCommit') != commit or report.get('buildRun') != int(os.environ['GITHUB_RUN_ID'])
            or report.get('buildRef') != os.environ['GITHUB_REF']
            or report.get('applicationTree') != config['applicationTree']
            or report.get('versionCode') != config['versionCode'] or report.get('versionName') != config['versionName']
            or report.get('ownerPrivateKeyUsed') is not False or report.get('deliverySigned') is not False
            or report.get('expectedOwnerCertificateSha256') != config['ownerCertificateSha256']
            or json.loads((inputs / 'BUILD_INPUTS.json').read_text()) != config):
        raise ValueError('The APK inputs do not identify the exact reviewed726 build.')
    server_inputs = area / 'server-inputs'
    if not server_inputs.exists():
        shutil.copytree(Path(os.environ['RUNNER_TEMP']) / 'school726-sync/delivery', server_inputs)
    server = json.loads((server_inputs / 'SYNC726_BUILD.json').read_text())
    if (server.get('completed') is not True or server.get('exactTestedRuntimePreserved') is not True
            or server.get('realHttpPostgreSQLTested') is not True
            or server.get('repository') != config['repository'] or server.get('sourceCommit') != commit
            or str(server.get('buildRun')) != os.environ['GITHUB_RUN_ID']
            or server.get('applicationTree') != config['applicationTree']
            or server.get('release') != config['versionCode'] or server.get('version') != config['versionName']):
        raise ValueError('The SyncApi package was not built and tested from this same reviewed commit.')


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('action', choices=('check', 'prepare', 'run', 'cleanup'))
    args = parser.parse_args()
    prepare, prep_proof = adapted('prepare-first-download724.py')
    runner, run_proof = adapted('run-first-download724.py')
    _, seed_proof = adapted_seed()
    if args.action == 'check':
        print(json.dumps({'ok': True, 'originalHarnessFilesUnmodified': True,
                          'originalAcceptanceAssertionsPreserved': True,
                          'changes': [prep_proof, run_proof], 'historyExtension': seed_proof}))
        return
    area = Path(os.environ['RUNNER_TEMP']) / 'phone724'
    if args.action != 'cleanup':
        config, commit = read_inputs()
        if (config['versionCode'] != 726 or config['versionName'] != '13.10.534'
                or os.environ.get('GITHUB_ACTIONS') != 'true'
                or os.environ.get('RUNNER_ENVIRONMENT') != 'github-hosted'
                or os.environ.get('RUNNER_OS') != 'Linux'):
            raise ValueError('The production APK gate requires the reviewed726 build on an ephemeral Linux runner.')
        exact_inputs(config, commit, area)
        proof = area / 'proof'
        proof.mkdir(parents=True, exist_ok=True)
        (proof / 'FIRST_DOWNLOAD726_ADAPTER.json').write_text(json.dumps({
            'format': 1, 'sourceCommit': commit, 'applicationTree': config['applicationTree'],
            'versionCode': config['versionCode'], 'versionName': config['versionName'],
            'originalHarnessFilesUnmodified': True, 'changes': [prep_proof, run_proof],
            'originalAcceptanceAssertionsPreserved': True, 'additionalHistoryAssertions': True,
            'historyExtension': seed_proof, 'applicationSourceChangedByHarness': False,
            'ownerSigningTested': False, 'upgradeTested': False, 'syntheticOnly': True,
        }, indent=2) + '\n')
        if args.action == 'run':
            subject = json.loads((proof / 'BUILD_INPUTS724.json').read_text())
            apk = area / 'SchoolManagement-726-first-download-QA.apk'
            if (subject['sourceCommit'] != commit or subject['applicationTree'] != config['applicationTree']
                    or subject['versionCode'] != 726 or subject['buildRun'] != int(os.environ['GITHUB_RUN_ID'])
                    or subject['resignedPayloadUnchanged'] is not True or sha(apk) != subject['apkSha256']
                    or sha(area / 'inputs/placeholder-726.apk.tmp') != subject['placeholderApkSha256']):
                raise ValueError('The prepared production APK changed before the emulator test.')
    source = ORIGINAL / ('run-first-download724.py' if args.action == 'run' else 'prepare-first-download724.py')
    sys.path.insert(0, str(ORIGINAL))
    previous_argv = sys.argv
    sys.argv = [str(source)] + (['cleanup'] if args.action == 'cleanup' else [])
    try:
        exec(compile(runner if args.action == 'run' else prepare, str(source), 'exec'),
             {'__file__': str(source), '__name__': '__main__', 'adapted_seed': adapted_seed,
              'verify_history_storage726': verify_history_storage726})
    finally:
        sys.argv = previous_argv
    if args.action == 'run':
        result = json.loads((area / 'proof/FIRST_DOWNLOAD724.json').read_text())
        if result.get('ok') is not True or result.get('versionCode') != 726:
            raise ValueError('The original first-download acceptance gate did not pass.')
        for stage in ('initialStorage', 'durable'):
            proof = result[stage]['history726']
            if (proof['rows'] != 131072 or proof['ordinaryRecordBytes'] <= 400 * 1024**2
                    or proof['everyOriginalFieldVerified'] is not True or proof['baselineRecordsPreserved'] is not True):
                raise ValueError('The full historical record data/baseline gate did not pass.')
        result.update(ownerSigningTested=False, upgradeTested=False,
                      originalHarnessFilesUnmodified=True, originalAcceptanceAssertionsPreserved=True,
                      ordinaryHistoryAbove400MiBVerified=True, additionalHistoryAssertions=True,
                      academicWorkflowTested=False)
        (area / 'proof/FIRST_DOWNLOAD726.json').write_text(json.dumps(result, indent=2) + '\n')


if __name__ == '__main__':
    main()
