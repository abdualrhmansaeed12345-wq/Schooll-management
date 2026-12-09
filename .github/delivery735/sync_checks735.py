"""Verify existing Sync735 QA bytes and honest scope; do not run or deploy them."""
from pathlib import Path, PurePosixPath
import hashlib
import json
import os
import re
import stat
import zipfile
from datetime import datetime, timezone

PIN = {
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
REPOSITORY = PIN['repository']
REPOSITORY_ID = PIN['repositoryId']
SOURCE = PIN['sourceCommit']
APP_TREE = 'cc326fafc0280081396fd222a6343f42c8aaeed7'
PACKAGE = 'SchoolManagement.SyncApi-735-linux-x64'
INNER_NAME = PACKAGE + '-QA.zip'
MANIFEST_COUNT = 452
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
        created = datetime.fromisoformat(manifest.get('createdUtc', ''))
        need(created.tzinfo is not None and created.utcoffset() == timezone.utc.utcoffset(created),
             'Manifest creation time must be explicit UTC')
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
    # The complete outer archive is pinned before these observed inner values are used.
    inner_bytes, inner_sha = outer_sizes[INNER_NAME], outer_hashes[INNER_NAME]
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
    for key, value in [('package', INNER_NAME), ('sha256', inner_sha), ('bytes', inner_bytes),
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


