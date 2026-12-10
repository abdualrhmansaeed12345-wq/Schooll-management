#!/usr/bin/env python3
"""Fetch one reviewed build for a CI-only retest; never rebuild or alter it."""
from __future__ import annotations

import hashlib
import json
import os
from pathlib import Path
import re
import shutil
import stat
import subprocess
import zipfile

from verify_inputs import ROOT, read_inputs

MANIFEST = ROOT / '.github/school725/first-download-retry-inputs.json'
RETRY_REF = 'refs/heads/ci/725-first-download-retry'
RETRY_WORKFLOW = '.github/workflows/school725-first-download-retry.yml'


def require(value, message):
    if not value:
        raise ValueError(message)


def sha(path):
    with Path(path).open('rb') as stream:
        return hashlib.file_digest(stream, 'sha256').hexdigest()


def validate_subject(subject, config):
    require(subject.get('format') == 1, 'Unknown reviewed retry subject format.')
    for key in ('repository', 'applicationPath', 'applicationTree', 'applicationId',
                'versionCode', 'versionName', 'ownerCertificateSha256'):
        require(subject.get(key) == config[key], 'Retry subject differs from reviewed application: ' + key)
    require(subject['versionCode'] == 725 and subject['versionName'] == '13.10.533'
            and subject['repository'] == 'abdu2052lrahman-stack/School-managament'
            and subject['applicationTree'] == '075de15e24e26ec762ad0925338c94a0568bee62'
            and subject.get('sourceCommit') == '7e21d2f06029dc2d9376f962337278459902bbff'
            and subject.get('buildRun') == 47573251007
            and subject.get('buildRef') == 'refs/heads/build/725-android-7e21d2f'
            and subject.get('sourceWorkflow') == '.github/workflows/school725-android.yml',
            'Only the reviewed original725 build can be reused.')
    require(set(subject.get('artifacts', {})) == {'inputs', 'server-inputs'}, 'Both original artifacts are required.')
    for name, artifact in subject['artifacts'].items():
        require(isinstance(artifact['id'], int) and artifact['id'] > 0
                and isinstance(artifact['bytes'], int) and 0 < artifact['bytes'] < 512 * 1024**2
                and re.fullmatch(r'[a-f0-9]{64}', artifact['sha256'])
                and isinstance(artifact['files'], dict) and artifact['files'], 'Invalid pinned artifact metadata.')
        for filename, expected in artifact['files'].items():
            require(Path(filename).name == filename and filename not in ('.', '..')
                    and re.fullmatch(r'[a-f0-9]{64}', expected), 'Invalid pinned artifact file.')
    return subject


def load_subject(config):
    require('SCHOOL724_SOURCE_COMMIT' not in os.environ and 'SCHOOL724_BUILD_RUN' not in os.environ,
            'External legacy source/build overrides are not accepted.')
    require(os.environ.get('GITHUB_REPOSITORY') == config['repository']
            and os.environ.get('GITHUB_REF') == RETRY_REF
            and os.environ.get('GITHUB_WORKFLOW_REF') == config['repository'] + '/' + RETRY_WORKFLOW + '@' + RETRY_REF
            and os.environ.get('GITHUB_EVENT_NAME') in ('push', 'workflow_dispatch')
            and os.environ.get('GITHUB_ACTIONS') == 'true'
            and os.environ.get('RUNNER_ENVIRONMENT') == 'github-hosted'
            and os.environ.get('RUNNER_OS') == 'Linux',
            'Artifact reuse is restricted to the reviewed ephemeral725 retry workflow and branch.')
    committed = subprocess.check_output(['git', '-C', str(ROOT), 'show',
                                          'HEAD:' + MANIFEST.relative_to(ROOT).as_posix()])
    require(MANIFEST.read_bytes() == committed, 'The retry manifest must be committed without local edits.')
    subject = validate_subject(json.loads(committed), config)
    actual_tree = subprocess.check_output(['git', '-C', str(ROOT), 'rev-parse',
                                           'HEAD:' + config['applicationPath']], text=True).strip()
    require(actual_tree == subject['applicationTree'], 'Harness checkout has a different application tree.')
    return subject


def validate_files(directory, expected):
    paths = list(directory.iterdir())
    require({path.name for path in paths} == set(expected), 'Artifact contents differ from the reviewed file set.')
    for path in paths:
        require(path.is_file() and not path.is_symlink() and sha(path) == expected[path.name],
                'An original build artifact file changed: ' + path.name)


def validate_source_metadata(subject, run, jobs, artifacts):
    require(run.get('id') == subject['buildRun'] and run.get('head_sha') == subject['sourceCommit']
            and 'refs/heads/' + run.get('head_branch', '') == subject['buildRef']
            and run.get('path', '').split('@')[0] == subject['sourceWorkflow']
            and run.get('event') in ('push', 'workflow_dispatch')
            and run.get('status') == 'completed', 'The source workflow metadata changed.')
    require(jobs.get('total_count') == len(jobs.get('jobs', [])), 'The source job list is incomplete.')
    for name in ('regression / native (ubuntu-24.04)', 'regression / native (windows-2025)',
                 'regression / large-records', 'android'):
        matches = [job for job in jobs['jobs'] if job.get('name') == name]
        require(len(matches) == 1 and matches[0].get('status') == 'completed'
                and matches[0].get('conclusion') == 'success', 'An original application build gate did not succeed: ' + name)
    matches = [job for job in jobs['jobs'] if job.get('id') == subject['serverBuildJob']]
    require(len(matches) == 1 and matches[0].get('run_id') == subject['buildRun'], 'The source server job differs.')
    for name in ('Build and test the real SyncApi package from this same commit',
                 'Retain the exact server package used by the production APK gate'):
        steps = [step for step in matches[0].get('steps', []) if step.get('name') == name]
        require(len(steps) == 1 and steps[0].get('status') == 'completed'
                and steps[0].get('conclusion') == 'success', 'The original server build/upload did not succeed.')
    # The later fixture test failed; it does not invalidate successful package
    # steps. Their reports, every artifact byte and application tree stay pinned.
    for name, expected in subject['artifacts'].items():
        item = artifacts[name]
        require(item.get('id') == expected['id'] and item.get('name') == expected['name']
                and item.get('size_in_bytes') == expected['bytes'] and item.get('expired') is False
                and item.get('digest') == 'sha256:' + expected['sha256']
                and item.get('workflow_run', {}).get('id') == subject['buildRun']
                and item['workflow_run'].get('head_sha') == subject['sourceCommit']
                and 'refs/heads/' + item['workflow_run'].get('head_branch', '') == subject['buildRef'],
                'The original artifact metadata/digest changed: ' + name)


def extract_archive(archive, destination, expected):
    require(not destination.exists(), 'Use a new retry input directory.')
    require(archive.stat().st_size == expected['bytes'] and sha(archive) == expected['sha256'],
            'Downloaded artifact bytes differ from the reviewed original build.')
    with zipfile.ZipFile(archive) as source:
        names = source.namelist()
        require(len(names) == len(set(names)) and set(names) == set(expected['files'])
                and source.testzip() is None, 'The original artifact ZIP is ambiguous or changed.')
        for member in source.infolist():
            require(Path(member.filename).name == member.filename and not member.is_dir()
                    and not stat.S_ISLNK(member.external_attr >> 16), 'Unsafe artifact member.')
        destination.mkdir(parents=True)
        for member in source.infolist():
            with source.open(member) as src, (destination / member.filename).open('xb') as dst:
                shutil.copyfileobj(src, dst)
    validate_files(destination, expected['files'])


def main():
    config, harness_commit = read_inputs()
    subject = load_subject(config)
    area = Path(os.environ['RUNNER_TEMP']) / 'phone724'
    downloads = area / 'original-build-downloads'
    downloads.mkdir(parents=True, exist_ok=False)
    repository = subject['repository']

    def api(path, output=None):
        command = ['gh', 'api', 'repos/' + repository + '/' + path]
        if output:
            with output.open('xb') as stream:
                result = subprocess.run(command, stdout=stream, stderr=subprocess.PIPE, timeout=240)
        else:
            result = subprocess.run(command, capture_output=True, timeout=60)
        require(result.returncode == 0, 'The authenticated GitHub artifact read failed; no response content published.')
        if not output:
            return json.loads(result.stdout)

    run = api('actions/runs/' + str(subject['buildRun']))
    jobs = api('actions/runs/' + str(subject['buildRun']) + '/jobs?per_page=100&filter=latest')
    metadata = {name: api('actions/artifacts/' + str(item['id'])) for name, item in subject['artifacts'].items()}
    validate_source_metadata(subject, run, jobs, metadata)
    for name, item in subject['artifacts'].items():
        archive = downloads / (name + '.zip')
        api('actions/artifacts/' + str(item['id']) + '/zip', archive)
        extract_archive(archive, area / name, item)
    proof = area / 'proof'
    proof.mkdir(exist_ok=True)
    result = {'format': 1, 'sourceCommit': subject['sourceCommit'], 'buildRun': subject['buildRun'],
              'applicationTree': subject['applicationTree'], 'harnessCommit': harness_commit,
              'harnessRun': int(os.environ['GITHUB_RUN_ID']), 'reviewedSubjectSha256': sha(MANIFEST),
              'artifacts': {name: {key: row[key] for key in ('id', 'name', 'bytes', 'sha256')}
                            for name, row in subject['artifacts'].items()},
              'originalPackageStepsSucceeded': True, 'archiveAndEveryFileHashesVerified': True,
              'applicationRecompiled': False, 'applicationSourceChangedByHarness': False}
    (proof / 'REUSED_BUILD725.json').write_text(json.dumps(result, indent=2) + '\n')
    print(json.dumps(result))


if __name__ == '__main__':
    main()
