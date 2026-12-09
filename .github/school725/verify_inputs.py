#!/usr/bin/env python3
"""Require one reviewed committed application tree for every new-repo build."""
from __future__ import annotations
import argparse
import json
import os
from pathlib import Path
import re
import subprocess
import xml.etree.ElementTree as ET

ROOT = Path(__file__).resolve().parents[2]
CONFIG = ROOT / '.github/school725/inputs.json'


def git(*args):
    return subprocess.check_output(['git', '-C', str(ROOT), *args], text=True).strip()


def read_inputs():
    value = json.loads(CONFIG.read_text())
    if value.get('format') != 1:
        raise ValueError('Unknown build input format.')
    app = value['applicationPath']
    if app != 'source-673/SchoolManagement-673-Source/archive-source/src/SchoolManagement':
        raise ValueError('Unexpected canonical application path.')
    if value['applicationId'] != 'com.alhumairi.schoolmanagement':
        raise ValueError('The original application ID must be preserved.')
    if value['ownerCertificateSha256'] != '99e0116fbd587dff38008c65fa9a52c388319980169e3e107fecb2b8f47264dc':
        raise ValueError('The original owner certificate must be preserved.')
    code, display = value['versionCode'], value['versionName']
    if not isinstance(code, int) or code < 723 or not re.fullmatch(r'[0-9]+\.[0-9]+\.[0-9]+', display):
        raise ValueError('Invalid application version.')
    if not re.fullmatch(r'[a-f0-9]{40}', value['applicationTree']):
        raise ValueError('Pin the reviewed application tree before building.')
    head = git('rev-parse', 'HEAD')
    if os.environ.get('GITHUB_SHA') not in (None, head):
        raise ValueError('Checkout differs from the workflow commit.')
    if os.environ.get('GITHUB_REPOSITORY') not in (None, value['repository']):
        raise ValueError('This build input is for another repository.')
    actual_tree = git('rev-parse', 'HEAD:' + app)
    if actual_tree != value['applicationTree']:
        raise ValueError('The committed application differs from the reviewed input tree.')
    subprocess.run(['git', '-C', str(ROOT), 'diff', '--quiet', 'HEAD', '--', app], check=True)
    if git('ls-files', '--others', '--exclude-standard', '--', app):
        raise ValueError('Untracked application input would enter the build.')
    project = ET.parse(ROOT / app / 'SchoolManagement.Mobile.csproj').getroot()
    for tag, expected in [('ApplicationVersion', str(code)), ('ApplicationDisplayVersion', display),
                          ('ApplicationId', value['applicationId'])]:
        actual = [node.text for group in project.findall('PropertyGroup')
                  if not group.get('Condition') for node in group.findall(tag)]
        if actual != [expected]:
            raise ValueError('Project identity/version differs from reviewed input: ' + tag)
    return value, head


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--github-env', action='store_true')
    parser.add_argument('--report', type=Path)
    args = parser.parse_args()
    value, head = read_inputs()
    report = {'format': 1, 'sourceCommit': head, 'applicationTree': value['applicationTree'],
              'applicationId': value['applicationId'], 'versionCode': value['versionCode'],
              'versionName': value['versionName'], 'repository': value['repository'],
              'ownerCertificateSha256': value['ownerCertificateSha256'],
              'sourceBytesCommitted': True, 'applicationFixVerified': False}
    if args.report:
        args.report.parent.mkdir(parents=True, exist_ok=True)
        args.report.write_text(json.dumps(report, indent=2) + '\n')
    if args.github_env:
        path = Path(os.environ['GITHUB_ENV'])
        with path.open('a') as stream:
            for key, item in {'APP': value['applicationPath'], 'SCHOOL_APP': value['applicationPath'],
                              'SCHOOL_EXPECTED_APP_TREE': value['applicationTree'],
                              'SCHOOL_RELEASE_CODE': value['versionCode'],
                              'SCHOOL_RELEASE_VERSION': value['versionName'],
                              'SCHOOL_ANDROID_VERSION_CODE': value['versionCode'],
                              'SCHOOL_ANDROID_DISPLAY_VERSION': value['versionName']}.items():
                stream.write(f'{key}={item}\n')
    print(json.dumps(report))


if __name__ == '__main__':
    main()
