#!/usr/bin/env python3
"""Assemble owner signatures locally and verify exact compiled APK/AAB contents.

This produces signed candidates, not evidence that an Android school was tested.
No private key is read here or sent to a build runner.
"""
from __future__ import annotations
import argparse
import hashlib
import json
import os
from pathlib import Path
import re
import runpy
import shutil
import subprocess
import sys
import xml.etree.ElementTree as ET
from zipfile import ZipFile
from cryptography.hazmat.primitives import hashes
from cryptography.hazmat.primitives.serialization import pkcs7

CERT = '99e0116fbd587dff38008c65fa9a52c388319980169e3e107fecb2b8f47264dc'


def digest(path):
    with Path(path).open('rb') as stream:
        return hashlib.file_digest(stream, 'sha256').hexdigest()


def command(args, output):
    result = subprocess.run([str(x) for x in args], capture_output=True, timeout=180)
    output.write_bytes(result.stdout + b'\n' + result.stderr)
    if result.returncode:
        raise RuntimeError('Package verification failed: ' + str(args[0]))
    return result.stdout.decode(errors='replace')


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--inputs', required=True, type=Path)
    parser.add_argument('--signed-request', required=True, type=Path)
    parser.add_argument('--detached-script', required=True, type=Path)
    parser.add_argument('--output', required=True, type=Path)
    args = parser.parse_args()
    inputs = args.inputs.resolve(strict=True)
    core = args.detached_script.resolve(strict=True)
    output = args.output.resolve()
    if output.exists():
        raise ValueError('Use a new output directory; existing candidates must not be overwritten.')
    request = json.loads(args.signed_request.read_text())
    report_path = inputs / 'ANDROID_SIGNING_INPUT_REPORT.json'
    report = json.loads(report_path.read_text())
    for key, expected in [('sourceCommit', report['buildCommit']), ('applicationTree', report['applicationTree']),
                          ('versionCode', report['versionCode']), ('versionName', report['versionName']),
                          ('repository', report['repository']), ('buildRun', report['buildRun']),
                          ('buildRef', report['buildRef'])]:
        if request[key] != expected:
            raise ValueError('Public signing request identifies different build input: ' + key)
    if request['ownerCertificateSha256'] != CERT or report['expectedOwnerCertificateSha256'] != CERT:
        raise ValueError('Original owner certificate mismatch.')
    if request['signingReportSha256'] != digest(report_path) or request['files'] != report['files']:
        raise ValueError('Public request does not bind the current build report.')
    code, version = report['versionCode'], report['versionName']
    if not isinstance(code, int) or code < 723 or not re.fullmatch(r'[0-9]+\.[0-9]+\.[0-9]+', version):
        raise ValueError('Invalid release identity.')
    for name, expected in report['files'].items():
        if Path(name).name != name or not re.fullmatch(r'[a-f0-9]{64}', expected) or digest(inputs / name) != expected:
            raise ValueError('A compiled signing input differs from its source-bound report.')
    if request['requestSha256'] != digest(inputs / f'request{code}.json'):
        raise ValueError('Detached signing digest request changed.')
    apk_name = f'SchoolManagement-{version}-{code}-SIGNED.apk'
    aab_name = f'SchoolManagement-{version}-{code}-PLAY-SIGNED.aab'
    if any((inputs / name).exists() for name in (apk_name, aab_name, 'owner-signatures.json')):
        raise ValueError('These signing inputs already contain output; use a fresh copy.')
    output.mkdir()
    signatures = inputs / 'owner-signatures.json'
    signatures.write_text(json.dumps(request['signatures'], sort_keys=True) + '\n')
    os.environ['SCHOOL_ANDROID_VERSION_CODE'] = str(code)
    os.environ['SCHOOL_ANDROID_DISPLAY_VERSION'] = version
    before, argv = Path.cwd(), sys.argv
    try:
        os.chdir(inputs)
        sys.argv = [str(core), 'finish', str(signatures)]
        runpy.run_path(str(core), run_name='__main__')
    finally:
        os.chdir(before)
        sys.argv = argv
    for name, placeholder, allowed_changes in [
        (apk_name, f'placeholder-{code}.apk.tmp', set()),
        (aab_name, f'placeholder-{code}.aab.tmp', {'META-INF/SCHOOL.RSA'}),
    ]:
        with ZipFile(inputs / name) as candidate, ZipFile(inputs / placeholder) as original:
            if candidate.testzip() or candidate.namelist() != original.namelist():
                raise ValueError('Final package structure differs from the compiled package.')
            for entry in candidate.namelist():
                if entry not in allowed_changes and candidate.read(entry) != original.read(entry):
                    raise ValueError('Owner signing changed an application payload entry.')
    apk, aab = inputs / apk_name, inputs / aab_name
    apk_proof = command(['java', '-jar', inputs / 'apksigner.jar', 'verify', '--verbose', '--print-certs', apk], output / 'APK_SIGNATURE.txt')
    for expected in ['certificate SHA-256 digest: ' + CERT,
                     'Verified using v2 scheme (APK Signature Scheme v2): true',
                     'Verified using v3 scheme (APK Signature Scheme v3): true']:
        if expected not in apk_proof:
            raise ValueError('Final APK signature proof is incomplete.')
    jar_verifier = ['jarsigner'] if shutil.which('jarsigner') else [
        'java', '-m', 'jdk.jartool/sun.security.tools.jarsigner.Main']
    aab_proof = command([*jar_verifier, '-verify', aab], output / 'AAB_SIGNATURE.txt')
    if 'jar verified.' not in aab_proof:
        raise ValueError('AAB signature is not verified.')
    command(['java', '-jar', inputs / 'bundletool.jar', 'validate', '--bundle=' + str(aab)], output / 'AAB_VALIDATE.txt')
    manifest = command(['java', '-jar', inputs / 'bundletool.jar', 'dump', 'manifest', '--bundle=' + str(aab), '--module=base'], output / 'AAB_MANIFEST.txt')
    android = '{http://schemas.android.com/apk/res/android}'
    root = ET.fromstring(manifest)
    if root.attrib['package'] != 'com.alhumairi.schoolmanagement' or root.attrib[android + 'versionCode'] != str(code) or root.attrib[android + 'versionName'] != version:
        raise ValueError('AAB application identity/version differs.')
    with ZipFile(aab) as archive:
        certificates = pkcs7.load_der_pkcs7_certificates(archive.read('META-INF/SCHOOL.RSA'))
    if len(certificates) != 1 or certificates[0].fingerprint(hashes.SHA256()).hex() != CERT:
        raise ValueError('AAB owner identity differs.')
    files = []
    for path in (apk, aab):
        target = output / path.name
        shutil.copyfile(path, target)
        if digest(target) != digest(path):
            raise ValueError('Candidate copy changed package bytes.')
        files.append({'name': target.name, 'bytes': target.stat().st_size, 'sha256': digest(target)})
    final = {'format': 1, 'sourceCommit': report['buildCommit'], 'applicationTree': report['applicationTree'],
             'buildRun': report['buildRun'], 'versionCode': code, 'versionName': version,
             'applicationId': 'com.alhumairi.schoolmanagement', 'ownerCertificateSha256': CERT,
             'exactCompiledPayloadPreserved': True, 'ownerSignaturesVerified': True,
             'androidDeviceTested': False, 'largeRecordSchoolVerified': False, 'candidateOnly': True,
             'files': files}
    (output / 'SIGNED_CANDIDATES.json').write_text(json.dumps(final, indent=2) + '\n')
    (output / 'SHA256SUMS.txt').write_text(''.join(row['sha256'] + '  ' + row['name'] + '\n' for row in files))
    print(json.dumps(final, indent=2))


if __name__ == '__main__':
    main()
