"""Verify existing Sync735 QA bytes and honest scope; do not run or deploy them."""
from pathlib import Path, PurePosixPath
import hashlib
import json
import os
import re
import stat
import subprocess
import zipfile

PIN = {
    "format": 1,
    "route": "exact-sync735-qa-artifact-v1",
    "repository": "abdualrhmansaeed12345-wq/Schooll-management",
    "repositoryId": 1489506690,
    "run": 48281324421,
    "attempt": 1,
    "sourceCommit": "335cfa0223f91467fa4baa6294a8faa2b762776e",
    "branch": "build/725-android-735-logout-20261209",
    "workflow": ".github/workflows/school725-android.yml",
    "artifactId": 16272981342,
    "artifactName": "SchoolManagement-SyncApi-735-linux-x64-48281324421",
    "archiveBytes": 54508481,
    "archiveSha256": "40b859c0e7e39c9b65e4530a3f0757aaef11b5ef18b1339ecdc467f1eb1b95c9"
}
REPOSITORY = PIN['repository']
REPOSITORY_ID = PIN['repositoryId']
SOURCE = PIN['sourceCommit']
APP_TREE = 'cc326fafc0280081396fd222a6343f42c8aaeed7'
QA_BRANCH = 'qa/735-sync-artifact-20261209'
PACKAGE = 'SchoolManagement.SyncApi-735-linux-x64'
INNER_NAME = PACKAGE + '-QA.zip'
INNER_BYTES = 54453992
INNER_SHA256 = 'aaeee17d7debdaaaa526fab04b157b681e3b2e377cdc74c8169bd9cdd019baa3'
MANIFEST_COUNT = 452
MANIFEST_CREATED = '2026-12-09T10:35:55.426608+00:00'
OUTER_NAMES = {INNER_NAME, 'school-sync-735.sh', 'SYNC735-PACKAGE-REPORT.json', 'SYNC725_BUILD.json', 'SHA256SUMS.txt'}
BUILD_FALSE = ['productionReady', 'productionDeployed', 'actualSystemdInstallTested',
               'actualSystemdUpgradeTested', 'httpsProvisioningTested', 'liveSchoolTouched',
               'largeAndroidSchoolVerified']
PACKAGE_FALSE = ['productionReady', 'actualSystemdUpgradeTested', 'previousPackageUpgradeTested']
QA_FALSE = ['productionReady', 'systemdExecuted', 'productionDeployed']
REQUIRED_BUILD_CHECKS = {
    'generated-rules', 'admin720-regression', 'publish-linux-server', 'http-fixture',
    'http-business-fixture', 'real-http-postgresql', 'uniform734-http-fixtures',
    'uniform734-real-http-postgresql', 'archive-scope734-http-fixtures',
    'archive-scope734-real-http-postgresql', 'real-portable-hosted-restore731',
    'build-linux-bridge', 'assemble-guarded-package', 'checksum-launcher-check',
}


def need(condition, message):
    if not condition:
        raise ValueError(message)


def exact(value, expected, label):
    need(type(value) is type(expected) and value == expected, 'Unexpected ' + label)


def unique_json(data):
    def pairs(rows):
        result = {}
        for key, value in rows:
            need(key not in result, 'Duplicate JSON key')
            result[key] = value
        return result
    return json.loads(data, object_pairs_hook=pairs)


def digest(path):
    with Path(path).open('rb') as stream:
        return hashlib.file_digest(stream, 'sha256').hexdigest()


def checked_transfer_pin(pin):
    exact(pin, PIN, 'fixed observed Sync735 artifact pin')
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
             'User-Agent': 'school735-sync-artifact'}, deadline)
        need(response.status == 200, 'Sync artifact metadata is unavailable')
        data = bytearray()
        while True:
            deadline.limit(sock)
            block = response.read1(min(65536, 2 * 1024 * 1024 + 1 - len(data)))
            deadline.remaining()
            if not block:
                break
            data.extend(block)
            need(len(data) <= 2 * 1024 * 1024, 'Oversized Sync metadata')
        return unique_json(data)
    except Exception:
        raise ValueError('Could not obtain bounded Sync artifact metadata') from None
    finally:
        if response is not None:
            response.close()
        if connection is not None:
            connection.close()
        deadline.close()


def checked_metadata(run, artifacts, jobs):
    for key, value in [('id', PIN['run']), ('run_attempt', 1), ('head_sha', SOURCE),
                       ('head_branch', PIN['branch']), ('path', PIN['workflow']), ('event', 'push')]:
        exact(run.get(key), value, 'source workflow ' + key)
    exact(run.get('repository', {}).get('full_name'), REPOSITORY, 'source repository')
    for key in ['repository', 'head_repository']:
        exact(run.get(key, {}).get('id'), REPOSITORY_ID, 'source repository ID')
    rows = artifacts.get('artifacts', [])
    exact(artifacts.get('total_count'), len(rows), 'complete source artifact metadata')
    matches = [row for row in rows if row.get('id') == PIN['artifactId'] or row.get('name') == PIN['artifactName']]
    exact(len(matches), 1, 'unique exact Sync artifact')
    artifact = matches[0]
    for key, value in [('id', PIN['artifactId']), ('name', PIN['artifactName']), ('expired', False),
                       ('size_in_bytes', PIN['archiveBytes']), ('digest', 'sha256:' + PIN['archiveSha256'])]:
        exact(artifact.get(key), value, 'Sync artifact ' + key)
    for key, value in [('id', PIN['run']), ('head_sha', SOURCE), ('head_branch', PIN['branch']),
                       ('repository_id', REPOSITORY_ID), ('head_repository_id', REPOSITORY_ID)]:
        exact(artifact.get('workflow_run', {}).get(key), value, 'Sync artifact origin ' + key)
    job_rows = jobs.get('jobs', [])
    exact(jobs.get('total_count'), len(job_rows), 'complete source job metadata')
    producers = [row for row in job_rows if row.get('id') == 148227947452]
    exact(len(producers), 1, 'actual package producer job')
    producer = producers[0]
    for key, value in [('run_id', PIN['run']), ('head_sha', SOURCE), ('run_attempt', 1)]:
        exact(producer.get(key), value, 'producer job ' + key)
    for name in ['Build and test the real SyncApi package from this same commit',
                 'Retain the exact server package used by the production APK gate']:
        steps = [step for step in producer.get('steps', []) if step.get('name') == name]
        exact(len(steps), 1, 'actual Sync package build/upload step')
        exact(steps[0].get('status'), 'completed', 'Sync step completed')
        exact(steps[0].get('conclusion'), 'success', 'Sync step passed')
    # Package QA is independently useful even while another source gate fails.
    # This verifier never accepts the complete source workflow or a release.
    return {'status': run.get('status'), 'conclusion': run.get('conclusion'),
            'sourceWorkflowAccepted': False,
            'jobs': [{'id': row['id'], 'name': row['name'], 'status': row['status'],
                      'conclusion': row.get('conclusion')} for row in job_rows]}


def safe_relative(name):
    need(isinstance(name, str) and name and '\\' not in name and '\x00' not in name,
         'Unsafe archive or manifest path')
    path = PurePosixPath(name)
    need(not path.is_absolute() and str(path) == name and '..' not in path.parts
         and '.' not in path.parts and ':' not in name, 'Unsafe archive or manifest path')
    return name


def checked_members(package):
    members = package.infolist()
    need(len({member.filename for member in members}) == len(members), 'Duplicate archive member')
    for member in members:
        safe_relative(member.filename)
        need(not member.is_dir() and not member.flag_bits & 1
             and stat.S_IFMT(member.external_attr >> 16) != stat.S_IFLNK, 'Unsafe archive member type')
    return members


def hash_member(package, member):
    sha = hashlib.sha256()
    total = 0
    with package.open(member) as stream:
        while block := stream.read(1024 * 1024):
            total += len(block)
            need(total <= member.file_size, 'Archive member exceeded its declared size')
            sha.update(block)
    exact(total, member.file_size, 'complete archive member bytes')
    return sha.hexdigest()


def verify_inner(path):
    with zipfile.ZipFile(path) as package:
        members = checked_members(package)
        exact(len(members), MANIFEST_COUNT + 1, 'complete inner archive membership')
        need(sum(member.file_size for member in members) <= 1024 * 1024 * 1024, 'Oversized inner package')
        prefix = PACKAGE + '/'
        manifest_name = prefix + 'PACKAGE_MANIFEST.json'
        need(package.getinfo(manifest_name).file_size <= 2 * 1024 * 1024, 'Oversized package manifest')
        manifest_bytes = package.read(manifest_name)
        manifest = unique_json(manifest_bytes)
        exact(set(manifest), {'format', 'package', 'createdUtc', 'files'}, 'manifest fields')
        exact(manifest.get('format'), 1, 'manifest format')
        exact(manifest.get('package'), PACKAGE, 'manifest package')
        exact(manifest.get('createdUtc'), MANIFEST_CREATED, 'observed manifest creation timestamp')
        files = manifest.get('files')
        need(isinstance(files, dict), 'Missing file hash manifest')
        exact(len(files), MANIFEST_COUNT, 'complete manifest file count')
        for name, sha in files.items():
            safe_relative(name)
            need(isinstance(sha, str) and re.fullmatch('[a-f0-9]{64}', sha), 'Invalid manifest digest')
        exact({member.filename for member in members},
              {prefix + name for name in files} | {manifest_name}, 'no unlisted or missing inner file')
        actual = {}
        for name, expected in files.items():
            actual[name] = hash_member(package, package.getinfo(prefix + name))
            exact(actual[name], expected, 'actual manifest file hash ' + name)
        for name in ['BUILD_AND_QA.json', 'app/SchoolManagement.SyncApi.deps.json']:
            need(package.getinfo(prefix + name).file_size <= 2 * 1024 * 1024, 'Oversized package metadata')
        qa_bytes = package.read(prefix + 'BUILD_AND_QA.json')
        qa = unique_json(qa_bytes)
        deps = unique_json(package.read(prefix + 'app/SchoolManagement.SyncApi.deps.json'))
        return {'manifest': manifest, 'manifestBytes': manifest_bytes, 'qaBytes': qa_bytes,
                'qa': qa, 'deps': deps, 'actualHashes': actual,
                'unpackedBytes': sum(member.file_size for member in members)}


def validate_coverage(build, package, qa):
    for report, keys in [(build, BUILD_FALSE), (package, PACKAGE_FALSE), (qa, QA_FALSE)]:
        for key in keys:
            exact(report.get(key), False, 'honest untested scope ' + key)


def validate_reports(build, packaged, inner, outer_hashes, outer_sizes):
    qa, files = inner['qa'], inner['actualHashes']
    for key, value in [('format', 1), ('repository', REPOSITORY), ('sourceCommit', SOURCE),
                       ('applicationTree', APP_TREE), ('release', 735), ('version', '13.10.543'),
                       ('buildRun', str(PIN['run'])), ('runtimeIdentifier', 'linux-x64'),
                       ('selfContained', True), ('includeHostedProvisioning489', True),
                       ('completed', True), ('realHttpPostgreSQLTested', True),
                       ('exactTestedRuntimePreserved', True)]:
        exact(build.get(key), value, 'bound Sync build report ' + key)
    checks = build.get('checks')
    need(isinstance(checks, list) and checks and all(row.get('passed') is True and row.get('exitCode') == 0 for row in checks),
         'A recorded Sync build check failed')
    for name in REQUIRED_BUILD_CHECKS:
        matches = [row for row in checks if row.get('name') == name]
        exact(len(matches), 1, 'required successful Sync build check ' + name)
        exact(matches[0].get('exitCode'), 0, 'actual Sync check exit status')
    for key, value in [('package', INNER_NAME), ('sha256', INNER_SHA256), ('bytes', INNER_BYTES),
                       ('files', MANIFEST_COUNT), ('sourceCommit', SOURCE), ('ok', True),
                       ('actualPackageVerified', True), ('corruptionRejected', True),
                       ('unlistedRejected', True), ('shellSyntaxVerified', True)]:
        exact(packaged.get(key), value, 'bound package report ' + key)
    for key, value in [('format', 1), ('package', PACKAGE), ('release', 735), ('version', '13.10.543'),
                       ('sourceCommit', SOURCE), ('targetFramework', 'net10.0'), ('targetRuntime', 'linux-x64'),
                       ('selfContained', True), ('useAppHost', True), ('includeHostedProvisioning489', True)]:
        exact(qa.get(key), value, 'inner build identity ' + key)
    validate_coverage(build, packaged, qa)
    for report in [build, packaged, qa]:
        exact(report.get('backendSha256'), files['app/SchoolManagement.SyncApi.dll'], 'actual backend assembly')
    exact(qa.get('bridgeSha256'), files['app/school-bridge'], 'actual network bridge')
    runtime = build.get('runtimeFiles')
    need(isinstance(runtime, dict) and 0 < len(runtime) < MANIFEST_COUNT, 'Missing tested runtime inventory')
    for name, sha in runtime.items():
        safe_relative(name)
        exact(files.get('app/' + name), sha, 'exact tested runtime file ' + name)
    need('SchoolManagement.SyncApi/13.10.543' in inner['deps'].get('libraries', {}),
         'Packaged server dependency version differs')
    listed = build.get('files', [])
    exact(len(listed), 2, 'build delivery file count')
    exact({row.get('name') for row in listed}, {INNER_NAME, 'school-sync-735.sh'}, 'build delivery file names')
    for row in listed:
        exact(row.get('sha256'), outer_hashes[row['name']], 'actual delivery file hash')
        exact(row.get('bytes'), outer_sizes[row['name']], 'actual delivery file size')
    return len(runtime)


def main():
    import artifact_download735 as download
    for key, value in [('GITHUB_REPOSITORY', REPOSITORY), ('GITHUB_REPOSITORY_ID', str(REPOSITORY_ID)),
                       ('GITHUB_REF', 'refs/heads/' + QA_BRANCH), ('GITHUB_EVENT_NAME', 'push'),
                       ('RUNNER_ENVIRONMENT', 'github-hosted')]:
        exact(os.environ.get(key), value, 'isolated QA environment ' + key)
    commit = subprocess.check_output(['git', 'rev-parse', 'HEAD'], text=True, encoding='ascii', timeout=30).strip()
    exact(commit, os.environ['GITHUB_SHA'], 'verifier checkout')
    run = api_json('/actions/runs/' + str(PIN['run']))
    artifacts = api_json('/actions/runs/' + str(PIN['run']) + '/artifacts?per_page=100')
    jobs = api_json('/actions/runs/' + str(PIN['run']) + '/jobs?per_page=100')
    source_status = checked_metadata(run, artifacts, jobs)
    area = Path(os.environ['RUNNER_TEMP']) / 'sync735-artifact-verification'
    need(not area.exists(), 'Use a fresh verification directory')
    area.mkdir()
    archive = area / 'source-artifact.zip'
    download.download_transfer_archive(PIN, archive)
    exact(archive.stat().st_size, PIN['archiveBytes'], 'downloaded artifact size')
    exact(digest(archive), PIN['archiveSha256'], 'downloaded artifact hash')
    delivery = area / 'delivery'; delivery.mkdir()
    outer_hashes, outer_sizes = {}, {}
    with zipfile.ZipFile(archive) as outer:
        members = checked_members(outer)
        exact(len(members), 5, 'five outer files')
        exact({member.filename for member in members}, OUTER_NAMES, 'exact outer filenames')
        exact(outer.getinfo(INNER_NAME).file_size, INNER_BYTES, 'inner ZIP size')
        for member in members:
            need(member.filename == INNER_NAME or member.file_size <= 2 * 1024 * 1024, 'Oversized outer metadata')
            outer_hashes[member.filename] = hash_member(outer, member)
            outer_sizes[member.filename] = member.file_size
            with outer.open(member) as source, (delivery / member.filename).open('xb') as target:
                while block := source.read(1024 * 1024):
                    target.write(block)
        sums = (delivery / 'SHA256SUMS.txt').read_text(encoding='ascii').splitlines()
        checksums = {}
        for line in sums:
            match = re.fullmatch(r'([a-f0-9]{64})  ([^/\\]+)', line)
            need(match and match[2] not in checksums, 'Invalid or duplicate outer checksum')
            checksums[match[2]] = match[1]
        exact(set(checksums), OUTER_NAMES - {'SHA256SUMS.txt'}, 'all four outer checksum entries')
        for name, expected in checksums.items():
            exact(outer_hashes[name], expected, 'outer checksum ' + name)
            exact(digest(delivery / name), expected, 'extracted outer checksum ' + name)
    exact(outer_hashes[INNER_NAME], INNER_SHA256, 'actual pinned inner ZIP hash')
    inner = verify_inner(delivery / INNER_NAME)
    build = unique_json((delivery / 'SYNC725_BUILD.json').read_bytes())
    packaged = unique_json((delivery / 'SYNC735-PACKAGE-REPORT.json').read_bytes())
    runtime_count = validate_reports(build, packaged, inner, outer_hashes, outer_sizes)
    exact(digest(archive), PIN['archiveSha256'], 'source archive unchanged during verification')
    proof = {
        'format': 1, 'proofType': 'exact-sync735-qa-archive-verification-v1',
        'verifier': {'repository': REPOSITORY, 'sourceCommit': commit, 'branch': QA_BRANCH,
                     'run': int(os.environ['GITHUB_RUN_ID']), 'attempt': int(os.environ['GITHUB_RUN_ATTEMPT'])},
        'sourceArtifact': PIN, 'sourceWorkflow': source_status,
        'applicationTree': APP_TREE, 'release': 735, 'version': '13.10.543',
        'outerFiles': [{'filename': name, 'bytes': outer_sizes[name], 'sha256': outer_hashes[name]} for name in sorted(OUTER_NAMES)],
        'outerMembershipVerified': True, 'allFourChecksumsVerified': True,
        'innerZipBytes': INNER_BYTES, 'innerZipSha256': INNER_SHA256,
        'manifestSha256': hashlib.sha256(inner['manifestBytes']).hexdigest(),
        'manifestCreatedUtc': inner['manifest']['createdUtc'], 'manifestFilesVerified': len(inner['actualHashes']),
        'exactInnerMembershipVerified': True, 'innerUnpackedBytes': inner['unpackedBytes'],
        'everyManifestHashMatched': True, 'testedRuntimeFilesVerified': runtime_count,
        'backendSha256': inner['actualHashes']['app/SchoolManagement.SyncApi.dll'],
        'bridgeSha256': inner['actualHashes']['app/school-bridge'],
        'preservedBuildFalseFlags': {key: build[key] for key in BUILD_FALSE},
        'preservedPackageFalseFlags': {key: packaged[key] for key in PACKAGE_FALSE},
        'preservedInnerFalseFlags': {key: inner['qa'][key] for key in QA_FALSE},
        'newServerOrInstallerExecuted': False, 'productionReady': False, 'productionDeployed': False,
        'sourceWorkflowAccepted': False, 'release735Accepted': False,
        'allVerifiedFileHashes': inner['actualHashes'],
    }
    reports = Path(os.environ['RUNNER_TEMP']) / 'sync735-artifact-proof'; reports.mkdir(exist_ok=False)
    for name, value in [('SYNC735-ARCHIVE-VERIFICATION.json', proof), ('source-run.json', run),
                        ('source-artifacts.json', artifacts), ('source-jobs.json', jobs)]:
        with (reports / name).open('x', encoding='utf-8') as stream:
            stream.write(json.dumps(value, indent=2) + '\n')
    (reports / 'PACKAGE_MANIFEST.json').write_bytes(inner['manifestBytes'])
    (reports / 'BUILD_AND_QA.json').write_bytes(inner['qaBytes'])
    for name in ['SYNC725_BUILD.json', 'SYNC735-PACKAGE-REPORT.json', 'SHA256SUMS.txt']:
        (reports / name).write_bytes((delivery / name).read_bytes())
    summary = {key: value for key, value in proof.items() if key not in ['allVerifiedFileHashes', 'sourceWorkflow']}
    summary['sourceWorkflowStatus'] = source_status['status']
    summary['sourceWorkflowConclusion'] = source_status['conclusion']
    print('SYNC735_ARCHIVE_VERIFICATION=' + json.dumps(summary, separators=(',', ':')))


if __name__ == '__main__':
    main()
