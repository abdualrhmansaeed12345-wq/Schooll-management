#!/usr/bin/env python3
"""Reuse the original production first-download gate with pinned725/730/731/732 inputs.

Release metadata is adapted in memory. An additional ordinary-record fixture
exceeds400MiB without media; it accompanies the original >1GiB attachment gate.
The normal APK UI, real HTTP/PostgreSQL fixture, TLS checks, deadlines and
original acceptance assertions remain in force. The host verifier reads the
large historical array in bounded SQLite pages. No owner key is used, and a
fresh emulator test does not prove an owner-signed upgrade.
"""
from __future__ import annotations

import argparse
import ast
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
from retry_subject725 import load_subject, validate_files
from navigation730 import navigate730
from offline_navigation730 import go_offline730
from manager_identity732 import write_manager_identity732
from cold_login734 import guarded_cold_login734
from ime_visibility734 import observe_ime_visibility734
from school_save_geometry734 import click_school_save734
from pixel_launcher737 import close_pixel_launcher737

ORIGINAL = ROOT / '.github/school723'
APP_PATH = 'source-673/SchoolManagement-673-Source/archive-source/src/SchoolManagement'


def require725(condition, message):
    if not condition:
        raise ValueError(message)


def open_school_profile734(namespace, *, scroll=4, timeout=30):
    """Open the exact collapsed summary observed in the production WebView."""
    clock = namespace['time']
    deadline, remaining = clock.monotonic() + timeout, scroll
    while clock.monotonic() < deadline:
        namespace['safety']()
        nodes, _ = namespace['dump']()
        if clock.monotonic() >= deadline:
            break
        matches = [node for node in nodes
                   if node.get('package') == namespace['APP']
                   and node.get('class') == 'android.view.View'
                   and node.get('clickable') == 'true' and namespace['visible'](node)
                   and any(node.get(key, '').strip() == '＋ بيانات المدرسة'
                           for key in ('text', 'content-desc'))]
        require725(len(matches) <= 1, 'The production school profile summary is not uniquely identifiable.')
        if matches:
            namespace['tap'](matches[0])
            return
        if remaining:
            namespace['swipe']()
            remaining -= 1
        else:
            clock.sleep(1)
    raise RuntimeError('The expected collapsed production school profile summary was unavailable.')


def write_seed_failure725(result, stage, destination, proof, seed_script):
    """Publish fixed check locations and typed codes, never the private log."""
    require725(stage in ('smoke', 'download'), 'Unknown private seed stage.')
    text = result.stderr[-1024 * 1024:].decode('utf-8', errors='replace')
    source = seed_script.read_text(encoding='utf-8')
    diagnostic = {'format': 1, 'stage': stage, 'exitCode': result.returncode,
                  'seedScriptSha256': sha(seed_script), 'privateLogUploaded': False,
                  'credentialOrSqlContentIncluded': False}
    frames = re.findall(r'File "[^"\r\n]*/seed-server725\.py", line ([0-9]{1,6}), in ([A-Za-z_][A-Za-z0-9_]{0,79})', text)
    diagnostic['seedFrames'] = [{'line': int(line), 'function': function} for line, function in frames[-8:]]
    failures = re.findall(r'^([A-Za-z_][A-Za-z0-9_]{0,79}(?:Error|Exception)):\s*(.*)$', text, re.MULTILINE)
    if failures:
        kind, message = failures[-1]
        diagnostic['exceptionType'] = kind
        for node in ast.walk(ast.parse(source)):
            if (isinstance(node, ast.Call) and isinstance(node.func, ast.Name)
                    and node.func.id in ('require', 'require725') and len(node.args) >= 2
                    and isinstance(node.args[1], ast.Constant) and isinstance(node.args[1].value, str)
                    and node.args[1].value == message):
                diagnostic['assertion'] = {'line': node.lineno,
                    'id': 'seed725-' + hashlib.sha256(message.encode()).hexdigest()[:16]}
                break
        api = re.fullmatch(r'Production API rejected (health|register_school|account_login|admin_bootstrap_page|admin_bootstrap_check): ([1-5][0-9]{2}) / ([A-Z][A-Z0-9_]{0,79}|unknown)', message)
        if api:
            diagnostic.update(apiAction=api[1], httpStatus=int(api[2]), apiCode=api[3])
    postgres = destination / 'private-postgres-error.log'
    if postgres.is_file():
        # psql is adapted to VERBOSITY=sqlstate. COPY row/context and query text
        # are deliberately excluded even if PostgreSQL includes them privately.
        with postgres.open('rb') as stream:
            private_error = stream.read(65536).decode('utf-8', errors='replace')
        states = re.findall(r'^ERROR:\s+([0-9A-Z]{5})\s*$', private_error, re.MULTILINE)
        if states:
            diagnostic['sqlState'] = states[-1]
    proof.mkdir(parents=True, exist_ok=True)
    (proof / 'SEED_FAILURE725.json').write_text(json.dumps(diagnostic, indent=2) + '\n', encoding='utf-8')
    print(json.dumps(diagnostic), flush=True)


def history_row725(index):
    """Ordinary synthetic fields, each below the lazy-text/body threshold."""
    return {'id': 'M725-' + format((index * 2654435761) & 0xffffffff, '08x'),
            'studentId': 'S724-' + str(index % 64).zfill(3), 'yearId': 'Y724',
            'subjectId': 'SUB725-' + str(index % 13), 'month': index % 9 + 1,
            'score': index % 21, 'historicalDetails': chr(65 + index % 26) * 3200}


def seed_history725(sql, attachment_rows):
    """Called only inside the original fresh, loopback, private seed process."""
    count = 131072 if attachment_rows >= 1024 else 128
    collection = '["monthlyAssessments"]'
    require725(sql("SELECT record_count FROM school_collections WHERE school_id=" + literal(SCHOOL)
                   + " AND collection_path=" + literal(collection) + ";") == '0',
               'The synthetic history collection must be empty.')
    total = 0
    index_hash = hashlib.sha256()
    for start in range(0, count, 256):
        page = io.StringIO()
        # COPY CSV treats an unquoted empty field as SQL NULL. The empty
        # class_id is a real empty string in the unchanged NOT NULL schema.
        writer = csv.writer(page, lineterminator='\n', quoting=csv.QUOTE_ALL)
        added = 0
        end = min(start + 256, count)
        for index in range(start, end):
            row = history_row725(index)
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
            print(json.dumps({'history725': 'committed', 'records': end, 'ordinaryRecordBytes': total}), flush=True)
    actual = json.loads(sql("SELECT json_build_object('rows',count(*),'bytes',sum(export_budget_bytes),"
        "'first',min(position),'last',max(position))::text FROM school_records WHERE school_id="
        + literal(SCHOOL) + " AND collection_path=" + literal(collection) + ";"))
    require725(actual == {'rows': count, 'bytes': total, 'first': 0, 'last': count - 1},
               'The PostgreSQL historical record count, positions or byte budget changed.')
    require725(count == 128 or total > 400 * 1024**2,
               'The ordinary historical records do not exceed400MiB independently of attachments.')
    return {'version': 1, 'path': ['monthlyAssessments'], 'rows': count, 'ordinaryRecordBytes': total,
            'canonicalRowHashSequenceSha256': index_hash.hexdigest(), 'maxStringCharacters': 3200,
            'syntheticOnly': True, 'academicWorkflowTested': False}


def adapted_seed():
    path = ROOT / APP_PATH / 'Tests/FirstDownload724/seed-server724.py'
    source = path.read_text(encoding='utf-8')
    edits = [
        ('SOURCE = Path(__file__).resolve().parents[2]', 'SOURCE = Path(' + repr(str(ROOT / APP_PATH)) + ')'),
        ('psql = [args.psql, "-X", "-q", "-A", "-t", "-v", "ON_ERROR_STOP=1"]',
         'psql = [args.psql, "-X", "-q", "-A", "-t", "-v", "ON_ERROR_STOP=1", "-v", "VERBOSITY=sqlstate"]'),
        ('snapshot = small_school724(password, secrets.token_hex(16))',
         'snapshot = small_school724(password, secrets.token_hex(16))\n    snapshot["monthlyAssessments"] = []'),
        ('    probe = "synthetic-probe724-" + secrets.token_hex(8)',
         '    history725 = seed_history725(sql, args.rows)\n\n    probe = "synthetic-probe724-" + secrets.token_hex(8)'),
        ('attachmentIndex=str(index_path), firstAttachment=first_index)',
         'attachmentIndex=str(index_path), firstAttachment=first_index, history725=history725)'),
        ('revision=revision, firstPageRows=len(page["records"]), firstPageHashesVerified=True,',
         'history725=history725, revision=revision, firstPageRows=len(page["records"]), firstPageHashesVerified=True,'),
        ('    checked = api({**authorized, "action": "admin_bootstrap_check", "expectedRevision": revision})',
         '    history_manifest = next((item for item in manifest["pagedBootstrap"]["collections"] if item["path"] == ["monthlyAssessments"]), None)\n'
         '    require(history_manifest is not None and history_manifest["count"] == history725["rows"], "The real manifest lost historical records.")\n'
         '    history_page = api({**authorized, "action": "admin_bootstrap_page", "expectedRevision": revision, "path": ["monthlyAssessments"], "afterPosition": -1})\n'
         '    require(history_page.get("records") and history_page.get("revision") == revision, "The real historical record page is unavailable.")\n'
         '    for position, record in enumerate(history_page["records"]):\n'
         '        require(hashlib.sha256(record["json"].encode()).hexdigest() == record["sha256"] and json.loads(record["json"]) == history_row725(position), "The real server changed a historical record or its wire checksum.")\n'
         '    checked = api({**authorized, "action": "admin_bootstrap_check", "expectedRevision": revision})'),
    ]
    for before, after in edits:
        require725(source.count(before) == 1, 'The original seed contract changed; review the725 history extension.')
        source = source.replace(before, after)
    definitions = '\n\n'.join(inspect.getsource(value) for value in (require725, history_row725, seed_history725))
    marker = '\nif __name__ == "__main__":\n'
    require725(source.count(marker) == 1, 'The original seed entry point changed.')
    source = source.replace(marker, '\n' + definitions + marker)
    compile(source, str(path), 'exec')
    return source, {'source': path.relative_to(ROOT).as_posix(), 'originalSha256': sha(path),
                    'adaptedSha256': hashlib.sha256(source.encode()).hexdigest(),
                    'ordinaryHistoryRows': 131072, 'ordinaryHistoryMinimumBytes': 400 * 1024**2,
                    'serverAuthenticationAssertionsPreserved': True, 'applicationStateInjected': False}


def verify_history_storage725(database, data, seed):
    """Verify every original field from stopped SQLite using bounded page reads."""
    expected = seed['history725']
    count = expected['rows']
    require725(isinstance(count, int) and not isinstance(count, bool) and 1 <= count <= 131072,
               'The synthetic historical count is invalid.')

    def verify(array):
        require725(isinstance(array, dict) and isinstance(array.get('$schoolArray311'), list)
                   and array.get('$count311') == count, 'Historical records lost their bounded native array/count.')
        seen = bytearray(count)
        row_hashes = bytearray(count * 32)
        verified = total = 0
        for key in array['$schoolArray311']:
            require725(isinstance(key, str) and re.fullmatch(r'[a-f0-9]{64}', key), 'Invalid history page digest.')
            stored = database.execute('SELECT data_gzip,bytes FROM workspace_parts311 WHERE sha256=?', (key,)).fetchone()
            require725(stored and 0 < stored[1] <= 16 * 1024**2, 'The original historical page is missing or unbounded.')
            with gzip.GzipFile(fileobj=io.BytesIO(stored[0])) as stream:
                raw = stream.read(stored[1] + 1)
            require725(len(raw) == stored[1] and hashlib.sha256(raw).hexdigest() == key,
                       'A historical SQLite page failed its original digest/length.')
            rows = json.loads(raw)
            require725(isinstance(rows, list) and rows, 'The historical SQLite page is not an array.')
            for row in rows:
                require725(isinstance(row, dict) and isinstance(row.get('id'), str)
                           and re.fullmatch(r'M725-[a-f0-9]{8}', row['id']), 'A historical record identity changed.')
                index = (int(row['id'][5:], 16) * 244002641) & 0xffffffff
                require725(index < count and not seen[index], 'A historical record was duplicated or replaced.')
                require725(row == history_row725(index), 'A historical record field changed across download/save/reopen.')
                encoded = json.dumps(row, sort_keys=True, ensure_ascii=True, separators=(',', ':')).encode()
                row_hashes[index * 32:(index + 1) * 32] = hashlib.sha256(encoded).digest()
                total += len(encoded)
                seen[index] = 1
                verified += 1
        actual_hash = hashlib.sha256(row_hashes).hexdigest()
        require725(verified == count and all(seen) and total == expected['ordinaryRecordBytes']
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
            require725(verify(baseline) == actual, 'The historical remote baseline differs from the original record set.')
        baseline_kind = 'original-native-pages'
    else:
        patch = journal['basePatch428']['patch']
        require725(patch is None or isinstance(patch, list) and len(patch) == 3 and patch[0] == 'o'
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
    # Use the identity of the exact reviewed native package. A new release must
    # be explicitly added here before the real APK is admitted to this gate.
    config = json.loads((ROOT / '.github/school725/inputs.json').read_text(encoding='utf-8'))
    code, version = config['versionCode'], config['versionName']
    if (code, version) not in ((725, '13.10.533'), (730, '13.10.538'), (731, '13.10.539'), (732, '13.10.540'), (734, '13.10.542'), (735, '13.10.543'), (736, '13.10.544'), (737, '13.10.545')):
        raise ValueError('Unreviewed production APK gate release.')
    path = ORIGINAL / name
    text = path.read_text(encoding='utf-8')
    edits = [
        ('SchoolManagement-723-first-download-QA.apk', f'SchoolManagement-{code}-first-download-QA.apk', 1),
        ('"versionCode": 723', f'"versionCode": {code}', 1),
    ]
    if name == 'prepare-first-download724.py':
        edits += [
            ('ANDROID723_SIGNING_INPUT_REPORT.json', 'ANDROID_SIGNING_INPUT_REPORT.json', 1),
            ('report["versionCode"] == 723 and report["versionName"] == "13.10.531"',
             f'report["versionCode"] == {code} and report["versionName"] == "{version}"', 1),
            ('placeholder-723.apk.tmp', f'placeholder-{code}.apk.tmp', 3),
            ("versionCode='723' versionName='13.10.531'", f"versionCode='{code}' versionName='{version}'", 1),
            ('SYNC723-PACKAGE-REPORT.json', f'SYNC{code}-PACKAGE-REPORT.json', 1),
            ('"SchoolManagement.SyncApi-723-linux-x64-QA.zip"',
             f'"SchoolManagement.SyncApi-{code}-linux-x64-QA.zip"', 1),
            ('"SchoolManagement.SyncApi-723-linux-x64"', f'"SchoolManagement.SyncApi-{code}-linux-x64"', 1),
            ('    PRIVATE.mkdir(parents=True, mode=0o700)',
             '    PRIVATE.mkdir(parents=True, mode=0o700)\n'
             '    seed_source725, _ = adapted_seed()\n'
             '    (PRIVATE / "seed-server725.py").write_text(seed_source725, encoding="utf-8")\n'
             '    os.chmod(PRIVATE / "seed-server725.py", 0o600)', 1),
            ('str(APP / "Tests/FirstDownload724/seed-server724.py")',
             'str(PRIVATE / "seed-server725.py")', 1),
            ('        require(result.returncode == 0, "The real PostgreSQL/API fixture failed at " + name + "; see its private seed log.")',
             '        if result.returncode:\n'
             '            write_seed_failure725(result, name, destination, PROOF, PRIVATE / "seed-server725.py")\n'
             '        require(result.returncode == 0, "The real PostgreSQL/API fixture failed at " + name + "; see its private seed log.")', 1),
            ('repository = "abdu7341311-byte/School-management"',
             'repository = ' + repr(config['repository']), 1),
            ('"refs/heads/ci/724-first-download"', '"refs/heads/ci/725-first-download-retry"', 1),
            ('"fix/723-large-school-capacity"', '"build/725-android-7e21d2f"', 1),
            ('".github/workflows/school723-android.yml"', '".github/workflows/school725-android.yml"', 1),
            ('("Build APK and AAB from committed source", "Build and test compatible Sync API without deploying it")',
             '("regression / native (ubuntu-24.04)", "regression / native (windows-2025)", "regression / large-records", "android")', 1),
        ]
    elif name == 'run-first-download724.py':
        if code == 737:
            edits.append((
                'from adb_inspection724 import AdbInspection724, ArchiveIncomplete724',
                'from adb_inspection724 import ArchiveIncomplete724\n'
                'from stopped_db737 import StoppedDb737 as AdbInspection724', 1))
            edits.append((
                '        nodes, text = dump()\n'
                '        if (value in text if contains else match_text(nodes, value) is not None):',
                '        nodes, text = dump()\n'
                '        nodes, text = close_pixel_launcher737(globals(), nodes, text,\n'
                '            expected=value, deadline=deadline, release=737)\n'
                '        if (value in text if contains else match_text(nodes, value) is not None):', 1))
        edits += [
            # Package/display setup may invalidate the boot-time network.
            # Keep its single bounded preflight immediately before first use.
            ('    prepare_network724(ADB)\n', '', 1),
            ('    require(os.environ.get("GITHUB_ACTIONS") == "true" and os.environ.get("RUNNER_ENVIRONMENT") == "github-hosted"\n'
             '            and shell("getprop", "ro.kernel.qemu")',
             '    require(os.environ.get("GITHUB_ACTIONS") == "true" and os.environ.get("RUNNER_ENVIRONMENT") == "github-hosted"\n'
             '            and os.environ.get("RUNNER_OS") == "Linux"\n'
             '            and shell("getprop", "ro.kernel.qemu")', 1),
            ('    run("adb", "logcat", "-c")\n    launch()\n',
             '    run("adb", "logcat", "-c")\n    prepare_network724(ADB)\n    launch()\n', 1),
            ('    click("حفظ بيانات المدرسة", scroll=30, timeout=150)',
             '    click_school_save734(globals(), scroll=30, timeout=150)', 1),
            ('    click("بيانات المدرسة", scroll=4)',
             '    open_school_profile734(globals(), scroll=4)', 1),
            ('    keyboard = shell("dumpsys", "input_method").stdout.decode(errors="replace")\n'
             '    if "mInputShown=true" in keyboard or "isInputViewShown=true" in keyboard:',
             '    if observe_ime_visibility734(ADB):', 1),
        ]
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
            ('        manager = next((row for row in data["users"] if row.get("id") == "MANAGER724"), None)',
             '        write_manager_identity732(PROOF, data, CONFIG.get("username"),\n'
             '            phase=stage_name, stage=STAGE, payload_sha256=digest,\n'
             '            copied_sqlite=original_files.get(source, {}))\n'
             '        manager = next((row for row in data["users"] if row.get("id") == "MANAGER724"), None)', 1),
            ('                  "sqliteIntegrity": True, "publicationSealed": True}',
             '                  "sqliteIntegrity": True, "publicationSealed": True}\n'
             '        result["history725"] = verify_history_storage725(database, data, SEED)', 1),
            ('    stage("fresh-apk-login")',
             '    require(SEED.get("history725", {}).get("rows") == 131072\n'
             '            and SEED["history725"]["ordinaryRecordBytes"] > 400 * 1024**2\n'
             '            and SEED["history725"]["maxStringCharacters"] == 3200,\n'
             '            "The production APK must also download the ordinary historical record fixture.")\n'
             '    stage("fresh-apk-login")', 1),
            ('    first = wait_home(INITIAL_NAME, previous, observe_download=True)',
             '    navigation_deadline_warm730 = time.monotonic() + 1800\n'
             '    with ADB.within_deadline(navigation_deadline_warm730):\n'
             '        first = wait_home(INITIAL_NAME, previous, observe_download=True)', 1),
            ('    stop_test_server()\n    capture("downloaded-home", screenshot=True)',
             '        stop_test_server()\n'
             '        offline_network730 = go_offline730(ADB, PROOF, DIAGNOSTICS, deadline=navigation_deadline_warm730)\n'
             '        navigation_warm730 = navigate730(globals(), "warm", INITIAL_NAME,\n'
             '            deadline=navigation_deadline_warm730, expected_document=first["documentGeneration"])\n'
             '        capture("downloaded-home", screenshot=True)', 1),
            ('    launch()\n    cold = wait_home(INITIAL_NAME, previous, timeout=600)\n    edit = edit_school()',
             '    # A fresh process deliberately asks for credentials (MainPage.InitializeMainPage666).\n'
             '    # Launch, ordinary login, home readiness and navigation share the original budget.\n'
             '    navigation_deadline_cold730 = time.monotonic() + 600\n'
             '    with ADB.within_deadline(navigation_deadline_cold730):\n'
             '        launch()\n'
             '        require(time.monotonic() < navigation_deadline_cold730, "Cold launch exceeded the original 600 second navigation deadline.")\n'
             '        guarded_cold_login734(globals(), "cold", previous, deadline=navigation_deadline_cold730)\n'
             '        require(time.monotonic() < navigation_deadline_cold730, "Cold login exceeded the original 600 second navigation deadline.")\n'
             '        cold = wait_home(INITIAL_NAME, previous, timeout=navigation_deadline_cold730 - time.monotonic())\n'
             '        require(time.monotonic() < navigation_deadline_cold730, "Cold home readiness exceeded the original 600 second navigation deadline.")\n'
             '        navigation_cold730 = navigate730(globals(), "cold", INITIAL_NAME,\n'
             '            deadline=navigation_deadline_cold730, expected_document=cold["documentGeneration"])\n'
             '        require(time.monotonic() < navigation_deadline_cold730, "Cold navigation exceeded the original 600 second navigation deadline.")\n'
             '    edit = edit_school()', 1),
            ('    launch()\n    reopened = wait_home(EDITED_NAME, previous, timeout=600)',
             '    navigation_deadline_reopened730 = time.monotonic() + 600\n'
             '    with ADB.within_deadline(navigation_deadline_reopened730):\n'
             '        launch()\n'
             '        require(time.monotonic() < navigation_deadline_reopened730, "Edited cold launch exceeded the original 600 second navigation deadline.")\n'
             '        guarded_cold_login734(globals(), "reopened", previous, deadline=navigation_deadline_reopened730)\n'
             '        require(time.monotonic() < navigation_deadline_reopened730, "Edited cold login exceeded the original 600 second navigation deadline.")\n'
             '        reopened = wait_home(EDITED_NAME, previous, timeout=navigation_deadline_reopened730 - time.monotonic())\n'
             '        require(time.monotonic() < navigation_deadline_reopened730, "Edited cold home readiness exceeded the original 600 second navigation deadline.")\n'
             '        navigation_reopened730 = navigate730(globals(), "reopened", EDITED_NAME,\n'
             '            deadline=navigation_deadline_reopened730, expected_document=reopened["documentGeneration"])\n'
             '        require(time.monotonic() < navigation_deadline_reopened730, "Edited cold navigation exceeded the original 600 second navigation deadline.")', 1),
            ('              "first": first, "cold": cold, "edit": edit, "reopened": reopened, "relogin": relogin,',
             '              "first": first, "cold": cold, "edit": edit, "reopened": reopened, "relogin": relogin,\n'
             '              "offlineNetwork730": offline_network730,\n'
             '              "navigation730": {"warm": navigation_warm730, "cold": navigation_cold730, "reopened": navigation_reopened730},', 1),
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


def exact_inputs(config, commit, area, reuse_reviewed=False):
    if 'SCHOOL724_SOURCE_COMMIT' in os.environ or 'SCHOOL724_BUILD_RUN' in os.environ:
        raise ValueError('External legacy source/build overrides are not accepted.')
    subject = load_subject(config) if reuse_reviewed else {
        'sourceCommit': commit, 'buildRun': int(os.environ['GITHUB_RUN_ID']),
        'buildRef': os.environ['GITHUB_REF'], 'applicationTree': config['applicationTree']}
    inputs = area / 'inputs'
    if reuse_reviewed:
        validate_files(inputs, subject['artifacts']['inputs']['files'])
    report = json.loads((inputs / 'ANDROID_SIGNING_INPUT_REPORT.json').read_text(encoding='utf-8'))
    if (report.get('repository') != config['repository'] or report.get('applicationId') != config['applicationId']
            or report.get('buildCommit') != subject['sourceCommit'] or report.get('buildRun') != subject['buildRun']
            or report.get('buildRef') != subject['buildRef']
            or report.get('applicationTree') != config['applicationTree']
            or report.get('versionCode') != config['versionCode'] or report.get('versionName') != config['versionName']
            or report.get('ownerPrivateKeyUsed') is not False or report.get('deliverySigned') is not False
            or report.get('expectedOwnerCertificateSha256') != config['ownerCertificateSha256']
            or json.loads((inputs / 'BUILD_INPUTS.json').read_text(encoding='utf-8')) != config):
        raise ValueError('The APK inputs do not identify the exact reviewed725 build.')
    server_inputs = area / 'server-inputs'
    if not server_inputs.exists():
        require725(not reuse_reviewed, 'The retry requires the original downloaded server artifact.')
        shutil.copytree(Path(os.environ['RUNNER_TEMP']) / 'school725-sync/delivery', server_inputs)
    if reuse_reviewed:
        validate_files(server_inputs, subject['artifacts']['server-inputs']['files'])
    server = json.loads((server_inputs / 'SYNC725_BUILD.json').read_text(encoding='utf-8'))
    if (server.get('completed') is not True or server.get('exactTestedRuntimePreserved') is not True
            or server.get('realHttpPostgreSQLTested') is not True
            or server.get('repository') != config['repository'] or server.get('sourceCommit') != subject['sourceCommit']
            or str(server.get('buildRun')) != str(subject['buildRun'])
            or server.get('applicationTree') != config['applicationTree']
            or server.get('release') != config['versionCode'] or server.get('version') != config['versionName']):
        raise ValueError('The SyncApi package was not built and tested from this same reviewed commit.')
    require725(server.get('checks') and all(item.get('passed') is True and item.get('exitCode') == 0
                                          for item in server['checks']), 'The original server package checks did not all pass.')
    return subject


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('action', choices=('check', 'prepare', 'run', 'cleanup'))
    parser.add_argument('--reuse-reviewed-build', action='store_true',
                        help='Retest only the immutable build pinned by the committed725 retry manifest.')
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
        if ((config['versionCode'], config['versionName']) not in ((725, '13.10.533'), (730, '13.10.538'), (731, '13.10.539'), (732, '13.10.540'), (734, '13.10.542'), (735, '13.10.543'), (736, '13.10.544'), (737, '13.10.545'))
                or os.environ.get('GITHUB_ACTIONS') != 'true'
                or os.environ.get('RUNNER_ENVIRONMENT') != 'github-hosted'
                or os.environ.get('RUNNER_OS') != 'Linux'):
            raise ValueError('The production APK gate requires the reviewed release on an ephemeral Linux runner.')
        build_subject = exact_inputs(config, commit, area, args.reuse_reviewed_build)
        proof = area / 'proof'
        proof.mkdir(parents=True, exist_ok=True)
        (proof / 'FIRST_DOWNLOAD725_ADAPTER.json').write_text(json.dumps({
            'format': 1, 'sourceCommit': build_subject['sourceCommit'], 'applicationTree': config['applicationTree'],
            'buildRun': build_subject['buildRun'], 'harnessCommit': commit,
            'harnessRun': int(os.environ['GITHUB_RUN_ID']), 'reusedExactBuildArtifacts': args.reuse_reviewed_build,
            'versionCode': config['versionCode'], 'versionName': config['versionName'],
            'originalHarnessFilesUnmodified': True, 'changes': [prep_proof, run_proof],
            'originalAcceptanceAssertionsPreserved': True, 'additionalHistoryAssertions': True,
            'historyExtension': seed_proof, 'applicationSourceChangedByHarness': False,
            'ownerSigningTested': False, 'upgradeTested': False, 'syntheticOnly': True,
        }, indent=2) + '\n', encoding='utf-8')
        if args.action == 'run':
            subject = json.loads((proof / 'BUILD_INPUTS724.json').read_text(encoding='utf-8'))
            apk = area / f"SchoolManagement-{config['versionCode']}-first-download-QA.apk"
            if (subject['sourceCommit'] != build_subject['sourceCommit'] or subject['applicationTree'] != config['applicationTree']
                    or subject['versionCode'] != config['versionCode'] or subject['buildRun'] != build_subject['buildRun']
                    or subject['harnessCommit'] != commit or subject['harnessRun'] != int(os.environ['GITHUB_RUN_ID'])
                    or subject['resignedPayloadUnchanged'] is not True or sha(apk) != subject['apkSha256']
                    or sha(area / f"inputs/placeholder-{config['versionCode']}.apk.tmp") != subject['placeholderApkSha256']):
                raise ValueError('The prepared production APK changed before the emulator test.')
    source = ORIGINAL / ('run-first-download724.py' if args.action == 'run' else 'prepare-first-download724.py')
    sys.path.insert(0, str(ORIGINAL))
    previous_argv = sys.argv
    if args.reuse_reviewed_build and args.action == 'prepare':
        # These values are assigned only after validating the committed manifest,
        # workflow scope, current git application tree and every artifact file.
        os.environ['SCHOOL724_SOURCE_COMMIT'] = build_subject['sourceCommit']
        os.environ['SCHOOL724_BUILD_RUN'] = str(build_subject['buildRun'])
    sys.argv = [str(source)] + (['cleanup'] if args.action == 'cleanup' else [])
    try:
        exec(compile(runner if args.action == 'run' else prepare, str(source), 'exec'),
             {'__file__': str(source), '__name__': '__main__', 'adapted_seed': adapted_seed,
              'verify_history_storage725': verify_history_storage725,
              'write_seed_failure725': write_seed_failure725, 'navigate730': navigate730,
              'go_offline730': go_offline730, 'write_manager_identity732': write_manager_identity732,
              'guarded_cold_login734': guarded_cold_login734,
               'open_school_profile734': open_school_profile734,
              'observe_ime_visibility734': observe_ime_visibility734,
              'click_school_save734': click_school_save734,
              'close_pixel_launcher737': close_pixel_launcher737})
    finally:
        sys.argv = previous_argv
        if args.reuse_reviewed_build and args.action == 'prepare':
            os.environ.pop('SCHOOL724_SOURCE_COMMIT', None)
            os.environ.pop('SCHOOL724_BUILD_RUN', None)
    if args.action == 'run':
        result = json.loads((area / 'proof/FIRST_DOWNLOAD724.json').read_text(encoding='utf-8'))
        if result.get('ok') is not True or result.get('versionCode') != config['versionCode']:
            raise ValueError('The original first-download acceptance gate did not pass.')
        offline = result.get('offlineNetwork730', {})
        if (offline.get('operatingSystemOfflineVerified') is not True
                or offline.get('normalOsControlsOnly') is not True
                or offline.get('applicationStateInjected') is not False):
            raise ValueError('The disposable emulator did not prove its genuine operating-system offline state.')
        for stage in ('initialStorage', 'durable'):
            proof = result[stage]['history725']
            if (proof['rows'] != 131072 or proof['ordinaryRecordBytes'] <= 400 * 1024**2
                    or proof['everyOriginalFieldVerified'] is not True or proof['baselineRecordsPreserved'] is not True):
                raise ValueError('The full historical record data/baseline gate did not pass.')
        for phase in ('warm', 'cold', 'reopened'):
            navigation = result.get('navigation730', {}).get(phase, {})
            boundary = navigation.get('preNavigationBoundary730', {})
            if (navigation.get('returnedHome') is not True or navigation.get('noNativeSaveStarted') is not True
                    or navigation.get('nativeDocumentUnchanged') is not True
                    or boundary.get('operatingSystemOfflineObserved') is not True
                    or boundary.get('allCurrentDocumentSavesAcknowledged') is not True
                    or boundary.get('originalReadinessDeadlineRetained') is not True
                    or boundary.get('observedSyncLabel') != 'محفوظ محليًا · انتظار الاتصال'
                    or boundary.get('stableSeconds', 0) < 2.5
                    or boundary.get('documentGeneration') != navigation.get('documentGeneration')
                    or len(navigation.get('actions', [])) != (12 if phase == 'warm' else 5)
                    or any(action.get('rendered') is not True for action in navigation['actions'])):
                raise ValueError('The full production navigation gate did not pass: ' + phase)
        result.update(ownerSigningTested=False, upgradeTested=False,
                      originalHarnessFilesUnmodified=True, originalAcceptanceAssertionsPreserved=True,
                      ordinaryHistoryAbove400MiBVerified=True, additionalHistoryAssertions=True,
                      academicWorkflowTested=False, productionNavigation730Tested=True)
        (area / 'proof/FIRST_DOWNLOAD725.json').write_text(json.dumps(result, indent=2) + '\n', encoding='utf-8')


if __name__ == '__main__':
    main()
