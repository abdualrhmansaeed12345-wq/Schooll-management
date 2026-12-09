"""Read exact completed Windows735 reports and verify that run's Sync QA package.

This verifier executes no installer or packaged server. It downloads only the
two immutable pinned report/Sync archives, never the full Windows EXE archive.
"""
from pathlib import Path
from datetime import datetime
import hashlib
import json
import os
import re
import subprocess
import sys
import zipfile
import sync_checks735 as S

REPOSITORY = "abdualrhmansaeed12345-wq/Schooll-management"
REPOSITORY_ID = 1489506690
SOURCE = "472ce1521be2abd94cf0e8800d1ea8ff962d3188"
APP_TREE = "cc326fafc0280081396fd222a6343f42c8aaeed7"
SOURCE_RUN = 48287796580
QA_BRANCH = "qa/735-windows-reports-sync-20261209"
ROOT = Path(__file__).resolve().parents[2]
PINS = {
    "reports": {
        "format": 1,
        "route": "successful-windows735-report-artifact-v1",
        "repository": "abdualrhmansaeed12345-wq/Schooll-management",
        "repositoryId": 1489506690,
        "run": 48287796580,
        "attempt": 1,
        "sourceCommit": "472ce1521be2abd94cf0e8800d1ea8ff962d3188",
        "branch": "build/735-windows-20261209",
        "workflow": ".github/workflows/school735-windows.yml",
        "artifactId": 16276497389,
        "artifactName": "SchoolSetup-735-x64-verification-48287796580",
        "archiveBytes": 162086,
        "archiveSha256": "460bfcf956b45e1170f1dba0f303833e03c3f5ee9c5a5e94a214b6e220335d81"
    },
    "sync": {
        "format": 1,
        "route": "successful-windows735-sync-qa-artifact-v1",
        "repository": "abdualrhmansaeed12345-wq/Schooll-management",
        "repositoryId": 1489506690,
        "run": 48287796580,
        "attempt": 1,
        "sourceCommit": "472ce1521be2abd94cf0e8800d1ea8ff962d3188",
        "branch": "build/735-windows-20261209",
        "workflow": ".github/workflows/school735-windows.yml",
        "artifactId": 16274284809,
        "artifactName": "SchoolManagement-SyncApi-735-linux-x64-48287796580",
        "archiveBytes": 54508489,
        "archiveSha256": "9fbe91ba4fb94bbdab66d8598da8e44d475d38fab587606593fccf4cc560c02f"
    }
}
REQUIRED_JOBS = {
    148247009566: "contract",
    148247010015: "browser / browser",
    148247010230: "regression / native (windows-2025)",
    148247010237: "regression / native (ubuntu-24.04)",
    148247010693: "sync / sync",
    148252598362: "regression / large-records",
    148253166966: "Full735 installer, exact734 upgrade and desktop cold entry",
}
WINDOWS_REPORTS = [
    "WINDOWS735_BUILD.json", "DESKTOP735_UI.json", "COMPILED_COMPONENTS735.json",
    "FULL_PACKAGE_BUILD462.json", "CARRIER734_INPUTS735.json",
]
WINDOWS_EXE_SHA256 = "19800bed28e225419953480e34a15a0b49390db3899933f3396832de340ccbb6"
need, exact, unique_json, digest = S.need, S.exact, S.unique_json, S.digest


def checked_transfer_pin(pin):
    need(type(pin) is dict and any(pin == fixed for fixed in PINS.values()),
         "Only the two fixed Windows735 report/Sync archives may be downloaded")
    return pin


def api_json(path):
    import artifact_download735 as network
    token = os.environ.get('GH_TOKEN')
    need(bool(token), 'GitHub Actions read token is unavailable')
    deadline = network._TransferDeadline(60)
    connection = response = None
    try:
        connection, sock, response = network._transfer_https_request(
            'https://api.github.com/repos/' + REPOSITORY + path,
            {'Authorization': 'Bearer ' + token, 'Accept': 'application/vnd.github+json',
             'User-Agent': 'school735-delivery-reader'}, deadline)
        need(response.status == 200, 'Windows delivery metadata is unavailable')
        data = bytearray()
        while True:
            deadline.limit(sock)
            block = response.read1(min(65536, 2 * 1024 * 1024 + 1 - len(data)))
            deadline.remaining()
            if not block:
                break
            data.extend(block)
            need(len(data) <= 2 * 1024 * 1024, 'Oversized Windows delivery metadata')
        return unique_json(data)
    except Exception:
        raise ValueError('Could not obtain bounded Windows delivery metadata') from None
    finally:
        if response is not None:
            response.close()
        if connection is not None:
            connection.close()
        deadline.close()


def checked_metadata(run, artifacts, jobs):
    for key, value in [('id', SOURCE_RUN), ('run_attempt', 1), ('head_sha', SOURCE),
                       ('head_branch', PINS['sync']['branch']), ('path', PINS['sync']['workflow']),
                       ('event', 'push'), ('status', 'completed'), ('conclusion', 'success')]:
        exact(run.get(key), value, 'successful Windows source workflow ' + key)
    exact(run.get('repository', {}).get('full_name'), REPOSITORY, 'source repository')
    for key in ['repository', 'head_repository']:
        exact(run.get(key, {}).get('id'), REPOSITORY_ID, 'source repository ID')
    rows = artifacts.get('artifacts', [])
    exact(artifacts.get('total_count'), len(rows), 'complete source artifact metadata')
    for pin in PINS.values():
        matches = [row for row in rows if row.get('id') == pin['artifactId'] or row.get('name') == pin['artifactName']]
        exact(len(matches), 1, 'unique exact artifact')
        artifact = matches[0]
        for key, value in [('id', pin['artifactId']), ('name', pin['artifactName']), ('expired', False),
                           ('size_in_bytes', pin['archiveBytes']), ('digest', 'sha256:' + pin['archiveSha256'])]:
            exact(artifact.get(key), value, 'pinned artifact ' + key)
        for key, value in [('id', SOURCE_RUN), ('head_sha', SOURCE), ('head_branch', pin['branch']),
                           ('repository_id', REPOSITORY_ID), ('head_repository_id', REPOSITORY_ID)]:
            exact(artifact.get('workflow_run', {}).get(key), value, 'artifact origin ' + key)
    job_rows = jobs.get('jobs', [])
    exact(jobs.get('total_count'), len(REQUIRED_JOBS), 'seven required Windows source jobs')
    exact(len(job_rows), len(REQUIRED_JOBS), 'complete source job metadata')
    exact({row.get('id') for row in job_rows}, set(REQUIRED_JOBS), 'exact actual successful job identities')
    by_id = {row['id']: row for row in job_rows}
    for identity, name in REQUIRED_JOBS.items():
        job = by_id[identity]
        for key, value in [('id', identity), ('name', name), ('run_id', SOURCE_RUN), ('head_sha', SOURCE),
                           ('run_attempt', 1), ('status', 'completed'), ('conclusion', 'success')]:
            exact(job.get(key), value, 'successful Windows source job ' + key)
    steps_required = {
        148247010693: ['Compile and test the exact server, original operations and package',
                      'Preserve the exact accepted server package'],
        148253166966: ['Compile every current component and test fresh install, rollback and actual734 upgrade',
                      'Start and cold reopen the exact installed735 desktop application',
                      'Bind all735 proofs and split only the tested executable',
                      'Retain actual checks and failure diagnostics'],
    }
    for identity, names in steps_required.items():
        for name in names:
            steps = [step for step in by_id[identity].get('steps', []) if step.get('name') == name]
            exact(len(steps), 1, 'actual required producer step')
            exact(steps[0].get('status'), 'completed', 'producer step completed')
            exact(steps[0].get('conclusion'), 'success', 'producer step passed')
    return by_id


def download_archive(pin, destination):
    import artifact_download735 as D
    D.download_transfer_archive(pin, destination)
    exact(destination.stat().st_size, pin['archiveBytes'], 'whole downloaded ZIP size')
    exact(digest(destination), pin['archiveSha256'], 'whole downloaded ZIP hash')


def verify_windows_reports(archive, proof_folder):
    sys.path.insert(0, str(ROOT / '.github/windows735'))
    import carrier735 as C
    import split_delivery as W
    reports = {}
    identities = {}
    with zipfile.ZipFile(archive) as package:
        members = S.checked_members(package)
        need(0 < len(members) <= 128, 'Unexpected Windows report member count')
        need(sum(member.file_size for member in members) <= 16 * 1024 * 1024,
             'Oversized Windows report archive')
        need(set(WINDOWS_REPORTS) <= {member.filename for member in members},
             'A required Windows report is missing')
        for member in members:
            need(member.file_size <= 8 * 1024 * 1024, 'Oversized Windows report entry')
            identities[member.filename] = {'bytes': member.file_size, 'sha256': S.hash_member(package, member)}
        for name in WINDOWS_REPORTS:
            body = package.read(name)
            reports[name] = unique_json(body)
            (proof_folder / name).write_bytes(body)
    config = unique_json((ROOT / '.github/school725/inputs.json').read_bytes())
    pin = C.read_pin()
    build, ui, compiled, package, carrier = [reports[name] for name in WINDOWS_REPORTS]
    subject = {'sourceCommit': SOURCE, 'applicationTree': APP_TREE, 'buildRun': str(SOURCE_RUN), 'architecture': 'x64'}
    # Exactly the reviewed production finalization's pure report validator.
    # Its main(), splitter and installer/desktop entry points are never invoked.
    W.verify_evidence(config, subject, pin, build, ui, compiled, package, carrier)
    exact(package.get('sha256'), WINDOWS_EXE_SHA256, 'final tested executable report hash')
    for key in ['actualAuthenticatedSchoolEdit', 'largeSchoolCapacityTest']:
        exact(ui.get(key), False, 'honest actual desktop scope ' + key)
    summary = {
        'proofType': build['proofType'], **subject,
        'release': build['release'], 'displayVersion': build['displayVersion'],
        'applicationId': build['applicationId'],
        'authenticode': build['candidateAuthenticode'], 'baseAuthenticode': build['baseAuthenticode'],
        'completed': build['completed'], 'allComponentsRebuilt': build['allComponentsRebuilt'],
        'actualFreshInstall': build['actualWindowsInstall'],
        'actualPendingSchoolPreparation': build['actualPendingSchoolPreparation'],
        'actualCarrier734To735Upgrade': build['actualCarrier734To735Upgrade'],
        'previousReleaseUpgrade': build['previousReleaseUpgrade'],
        'checksPassed': len(build['checks']),
        'exactUnmanagedFilesPreserved': build['exactUnmanagedFilesPreserved'],
        'exactPrerequisiteAndSqlFilesPreserved': build['exactPrerequisiteAndSqlFilesPreserved'],
        'buildCleanupPassed': build['cleanupPassed'], 'desktopCleanupPassed': ui['cleanupPassed'],
        'desktopScope': ui['scope'], 'desktopPhases': ui['phases'],
        'compiledComponents': compiled,
        'finalExecutableReportSha256': package['sha256'],
        'finalExecutableBytesRehashedByThisReader': False,
        'original722UpgradeRetested': build['original722UpgradeRetested'],
        'original732UpgradeRetested': build['original732UpgradeRetested'],
        'actualSchoolApproved': build['actualSchoolApproved'],
        'actualSchoolServiceStarted': build['actualSchoolServiceStarted'],
        'actualAuthenticatedSchoolEdit': build['actualAuthenticatedSchoolEdit'],
        'largeWindowsSchoolCapacityTest': build['largeWindowsSchoolCapacityTest'],
        'productionSchoolTouched': build['productionSchoolTouched'],
        'windowsPublisherSigningKeyCreated': build['windowsPublisherSigningKeyCreated'],
        'carrier734': {
            'filename': carrier['filename'], 'bytes': carrier['bytes'], 'sha256': carrier['sha256'],
            'recordedHistoricalRun': carrier['run'], 'transferRun': carrier['artifactTransfer']['run'],
            'historicalAcceptanceRecordedOnly': carrier['historicalAcceptanceRecordedOnly'],
            'historicalAcceptanceLiveReverified': carrier['payloadVerification']['historicalAcceptanceLiveReverified'],
            'payloadEntriesVerifiedByBuild': carrier['payloadVerification']['payloadEntriesVerified'],
        },
        'limitations': build['limitations'], 'reportFiles': identities,
        'allRequiredReportContractsVerified': True,
    }
    exact(digest(archive), PINS['reports']['archiveSha256'], 'Windows report archive unchanged')
    return summary


def verify_sync(archive, area, proof_folder):
    delivery = area / 'sync-delivery'
    delivery.mkdir()
    hashes, sizes = {}, {}
    with zipfile.ZipFile(archive) as package:
        members = S.checked_members(package)
        exact(len(members), 5, 'five outer Sync package files')
        exact({member.filename for member in members}, S.OUTER_NAMES, 'exact Sync outer filenames')
        need(0 < package.getinfo(S.INNER_NAME).file_size < PINS['sync']['archiveBytes'],
             'Inner Sync ZIP must fit inside its pinned outer archive')
        for member in members:
            need(member.filename == S.INNER_NAME or member.file_size <= 2 * 1024 * 1024,
                 'Oversized Sync package metadata')
            hashes[member.filename] = S.hash_member(package, member)
            sizes[member.filename] = member.file_size
            with package.open(member) as source, (delivery / member.filename).open('xb') as target:
                while block := source.read(1024 * 1024):
                    target.write(block)
    checksums = {}
    for line in (delivery / 'SHA256SUMS.txt').read_text(encoding='ascii').splitlines():
        match = re.fullmatch(r'([a-f0-9]{64})  ([^/\\]+)', line)
        need(match and match[2] not in checksums, 'Invalid or duplicate Sync checksum')
        checksums[match[2]] = match[1]
    exact(set(checksums), S.OUTER_NAMES - {'SHA256SUMS.txt'}, 'four complete Sync checksums')
    for name, sha in checksums.items():
        exact(hashes[name], sha, 'outer Sync checksum')
        exact(digest(delivery / name), sha, 'extracted Sync checksum')
    inner = S.verify_inner(delivery / S.INNER_NAME)
    build = unique_json((delivery / 'SYNC725_BUILD.json').read_bytes())
    packaged = unique_json((delivery / 'SYNC735-PACKAGE-REPORT.json').read_bytes())
    runtime_count = S.validate_reports(build, packaged, inner, hashes, sizes)
    exact(digest(archive), PINS['sync']['archiveSha256'], 'Sync archive unchanged')
    for name in ['SYNC725_BUILD.json', 'SYNC735-PACKAGE-REPORT.json', 'SHA256SUMS.txt']:
        (proof_folder / name).write_bytes((delivery / name).read_bytes())
    (proof_folder / 'PACKAGE_MANIFEST.json').write_bytes(inner['manifestBytes'])
    (proof_folder / 'BUILD_AND_QA.json').write_bytes(inner['qaBytes'])
    return {
        'sourceArtifact': PINS['sync'], 'applicationTree': APP_TREE, 'release': 735, 'version': '13.10.543',
        'outerFiles': [{'filename': name, 'bytes': sizes[name], 'sha256': hashes[name]} for name in sorted(S.OUTER_NAMES)],
        'outerMembershipVerified': True, 'allFourChecksumsVerified': True,
        'innerZipBytes': sizes[S.INNER_NAME], 'innerZipSha256': hashes[S.INNER_NAME],
        'manifestSha256': hashlib.sha256(inner['manifestBytes']).hexdigest(),
        'manifestCreatedUtc': inner['manifest']['createdUtc'],
        'manifestFilesVerified': len(inner['actualHashes']), 'exactInnerMembershipVerified': True,
        'innerUnpackedBytes': inner['unpackedBytes'], 'everyManifestHashMatched': True,
        'testedRuntimeFilesVerified': runtime_count,
        'backendSha256': inner['actualHashes']['app/SchoolManagement.SyncApi.dll'],
        'bridgeSha256': inner['actualHashes']['app/school-bridge'],
        'preservedBuildFalseFlags': {key: build[key] for key in S.BUILD_FALSE},
        'preservedPackageFalseFlags': {key: packaged[key] for key in S.PACKAGE_FALSE},
        'preservedInnerFalseFlags': {key: inner['qa'][key] for key in S.QA_FALSE},
        'successfulWindowsSourceWorkflow': True,
        'androidSourceWorkflowAccepted': False, 'release735Accepted': False,
        'newServerOrInstallerExecuted': False,
        'allVerifiedFileHashes': inner['actualHashes'],
    }


def main():
    exact(S.PIN, PINS['sync'], 'pure Sync validator source binding')
    for key, value in [('GITHUB_REPOSITORY', REPOSITORY), ('GITHUB_REPOSITORY_ID', str(REPOSITORY_ID)),
                       ('GITHUB_REF', 'refs/heads/' + QA_BRANCH), ('GITHUB_EVENT_NAME', 'push'),
                       ('RUNNER_ENVIRONMENT', 'github-hosted')]:
        exact(os.environ.get(key), value, 'isolated QA environment ' + key)
    commit = subprocess.check_output(['git', 'rev-parse', 'HEAD'], text=True, encoding='ascii', timeout=30).strip()
    exact(commit, os.environ['GITHUB_SHA'], 'verifier checkout')
    run = api_json('/actions/runs/' + str(SOURCE_RUN))
    artifacts = api_json('/actions/runs/' + str(SOURCE_RUN) + '/artifacts?per_page=100')
    jobs = api_json('/actions/runs/' + str(SOURCE_RUN) + '/jobs?per_page=100')
    checked_metadata(run, artifacts, jobs)
    area = Path(os.environ['RUNNER_TEMP']) / 'windows735-delivery-reader'
    need(not area.exists(), 'Use a fresh verification directory')
    area.mkdir()
    proof_folder = Path(os.environ['RUNNER_TEMP']) / 'windows735-delivery-readback'
    proof_folder.mkdir(exist_ok=False)
    archives = {}
    for key, pin in PINS.items():
        archives[key] = area / (key + '.zip')
        download_archive(pin, archives[key])
    windows = verify_windows_reports(archives['reports'], proof_folder)
    sync = verify_sync(archives['sync'], area, proof_folder)
    manifest_created = datetime.fromisoformat(sync['manifestCreatedUtc'])
    started = datetime.fromisoformat(run['run_started_at'].replace('Z', '+00:00'))
    finished = datetime.fromisoformat(run['updated_at'].replace('Z', '+00:00'))
    need(started <= manifest_created <= finished, 'Sync manifest is outside its source workflow time')
    proof = {
        'format': 1, 'proofType': 'successful-windows735-report-and-sync-readback-v1',
        'verifier': {'repository': REPOSITORY, 'sourceCommit': commit, 'branch': QA_BRANCH,
                     'run': int(os.environ['GITHUB_RUN_ID']), 'attempt': int(os.environ['GITHUB_RUN_ATTEMPT'])},
        'sourceCommit': SOURCE, 'sourceRun': SOURCE_RUN, 'sourceAttempt': 1,
        'applicationTree': APP_TREE, 'successfulWindowsJobs': list(REQUIRED_JOBS.values()),
        'sourceArtifacts': PINS, 'windows': windows, 'sync': sync,
        'onlyReportAndSyncArchivesDownloaded': True, 'fullWindowsExeArchiveDownloaded': False,
        'newServerOrInstallerExecuted': False, 'productionSchoolTouched': False,
        'androidSourceWorkflowAccepted': False, 'release735Accepted': False,
    }
    for name, value in [('WINDOWS735-SYNC-READBACK.json', proof), ('source-run.json', run),
                        ('source-artifacts.json', artifacts), ('source-jobs.json', jobs)]:
        with (proof_folder / name).open('x', encoding='utf-8') as stream:
            stream.write(json.dumps(value, indent=2) + '\n')
    summary = dict(proof)
    summary['sync'] = {key: value for key, value in sync.items() if key != 'allVerifiedFileHashes'}
    print('WINDOWS735_DELIVERY_READBACK=' + json.dumps(summary, separators=(',', ':')))


if __name__ == '__main__':
    main()
