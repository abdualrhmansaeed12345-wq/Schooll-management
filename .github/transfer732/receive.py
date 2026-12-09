"""Receive byte-pinned x64 prerequisites and the original-owner726 APK.

Retains the existing RSA3072/OAEP-SHA256 + AES256-GCM transport protocol.
Only public receiver metadata and a run-bound encrypted request enter Git;
private transport keys and temporary download grants never leave the runner.
"""
from pathlib import Path, PurePosixPath
import base64
import hashlib
import json
import os
import re
import stat
import subprocess
import sys
import time
import urllib.error
import urllib.parse
import urllib.request
import zipfile
from cryptography.hazmat.primitives import hashes, serialization
from cryptography.hazmat.primitives.asymmetric import padding, rsa
from cryptography.hazmat.primitives.ciphers.aead import AESGCM

REPO = 'abdualr/Schoolmanagement'
BRANCH = 'transfer/732-prerequisites'
PINS = json.loads(Path(__file__).with_name('pins.json').read_text(encoding='utf-8'))
ARCHIVES = {str(row['artifactId']): (row['archiveSha256'], row['archiveBytes'])
            for row in PINS['artifacts']}
ROOT = Path(os.environ.get('RUNNER_TEMP', '/tmp')) / 'prerequisites732-transfer'
RUN = os.environ.get('GITHUB_RUN_ID', '')
ATTEMPT = os.environ.get('GITHUB_RUN_ATTEMPT', '')
COMMIT = os.environ.get('GITHUB_SHA', '')

def require(condition, message):
    if not condition:
        raise ValueError(message)

def context():
    require(os.environ.get('GITHUB_ACTIONS') == 'true' and os.environ.get('RUNNER_ENVIRONMENT') == 'github-hosted'
            and os.environ.get('RUNNER_OS') == 'Linux', 'A disposable GitHub-hosted Linux job is required.')
    require(os.environ.get('GITHUB_REPOSITORY') == REPO and os.environ.get('GITHUB_REF') == 'refs/heads/' + BRANCH,
            'Receiver repository or branch mismatch.')
    require(re.fullmatch(r'[1-9][0-9]*', RUN) and re.fullmatch(r'[1-9][0-9]*', ATTEMPT)
            and re.fullmatch(r'[a-f0-9]{40}', COMMIT), 'Missing exact receiver identity.')

def digest(path):
    with path.open('rb') as stream:
        return hashlib.file_digest(stream, 'sha256').hexdigest()

def initialize():
    context()
    ROOT.mkdir(mode=0o700)
    key = rsa.generate_private_key(public_exponent=65537, key_size=3072)
    private = ROOT / 'transport-private.pem'
    private.write_bytes(key.private_bytes(serialization.Encoding.PEM, serialization.PrivateFormat.PKCS8, serialization.NoEncryption()))
    private.chmod(0o600)
    public = key.public_key().public_bytes(serialization.Encoding.PEM, serialization.PublicFormat.SubjectPublicKeyInfo)
    area = ROOT / 'public'
    area.mkdir()
    (area / 'receiver.json').write_text(json.dumps({'format': 1, 'repository': REPO, 'runId': RUN,
        'runAttempt': ATTEMPT, 'sourceCommit': COMMIT, 'requestPath': '.github/transfer732/request.json',
        'requestBranch': BRANCH, 'publicKeyPem': public.decode(), 'publicKeySha256': hashlib.sha256(public).hexdigest()}))
    print('Ephemeral transport receiver ready; private key remains only in this runner.')

def read_request(receiver):
    route = f'https://api.github.com/repos/{REPO}/contents/.github/transfer732/request.json?ref={urllib.parse.quote(BRANCH, safe="")}'
    for attempt in range(90):
        request = urllib.request.Request(route, headers={'Authorization': 'Bearer ' + os.environ['GH_TOKEN'],
            'Accept': 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28'})
        try:
            with urllib.request.urlopen(request, timeout=30) as response:
                raw = response.read(256 * 1024 + 1)
                require(len(raw) <= 256 * 1024, 'Encrypted request is oversized.')
                item = json.loads(raw)
            envelope = json.loads(base64.b64decode(item['content']))
            if (envelope.get('runId') == RUN and envelope.get('runAttempt') == ATTEMPT
                    and envelope.get('receiverKeySha256') == receiver['publicKeySha256']):
                require(re.fullmatch(r'[a-f0-9]{40}', str(item.get('sha', ''))), 'Missing encrypted request Git identity.')
                return envelope, item['sha']
        except urllib.error.HTTPError as exc:
            if exc.code != 404:
                raise SystemExit('Cannot read authorized transfer request: HTTP ' + str(exc.code))
        time.sleep(10)
    raise SystemExit('Transfer request did not arrive before the bounded deadline.')

def validated_url(url):
    require(isinstance(url, str) and len(url) <= 16384 and url == url.strip()
            and not any(ord(c) < 32 for c in url) and chr(92) not in url, 'Invalid artifact grant.')
    parsed = urllib.parse.urlsplit(url)
    host = parsed.hostname or ''
    allowed = (re.fullmatch(r'sdmntpr[a-z0-9-]*\.oaiusercontent\.com', host)
        or re.fullmatch(r'oaisd(?:mnt|sor)pr[a-z0-9-]*\.blob\.core\.windows\.net', host)
        or re.fullmatch(r'oaisdmntpr[a-z0-9-]*aws\.s3\.[a-z0-9-]+\.amazonaws\.com', host))
    require(parsed.scheme == 'https' and allowed and parsed.username is None and parsed.password is None
            and parsed.port in (None, 443) and not parsed.fragment, 'Artifact grant host or authority is not allowed.')
    return url

class ApprovedRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, request, response, code, message, headers, url):
        validated_url(url)
        return super().redirect_request(request, response, code, message, headers, url)

def checked_identity(value, receiver):
    require(isinstance(value, dict) and value.get('format') == 1, 'Unknown encrypted transfer format.')
    for name, expected in {'repository': REPO, 'runId': RUN, 'runAttempt': ATTEMPT,
            'sourceCommit': COMMIT, 'receiverKeySha256': receiver['publicKeySha256']}.items():
        require(value.get(name) == expected, 'Encrypted request belongs to another receiver.')

def checked_payload(payload, receiver):
    checked_identity(payload, receiver)
    artifacts = payload.get('artifacts')
    require(isinstance(artifacts, list) and len(artifacts) == 5 and all(isinstance(x, dict) for x in artifacts),
            'Five exact prerequisite artifacts are required.')
    require({str(x.get('artifactId')) for x in artifacts} == set(ARCHIVES), 'Prerequisite artifact identities differ.')
    for item in artifacts:
        sha, size = ARCHIVES[str(item['artifactId'])]
        require(type(item['artifactId']) is int and item.get('archiveSha256') == sha
                and item.get('archiveBytes') == size, 'Archive digest or size differs from its fixed pin.')
        require(set(item) == {'artifactId', 'archiveSha256', 'archiveBytes', 'url'}, 'Unexpected private grant fields.')
        validated_url(item.get('url'))
    return payload

def decrypt_request(envelope, receiver, key):
    checked_identity(envelope, receiver)
    public = key.public_key().public_bytes(serialization.Encoding.PEM, serialization.PublicFormat.SubjectPublicKeyInfo)
    require(hashlib.sha256(public).hexdigest() == receiver['publicKeySha256'], 'Transport key changed.')
    encrypted, nonce, ciphertext = (base64.b64decode(envelope[k], validate=True) for k in ('encryptedKey', 'nonce', 'ciphertext'))
    require(len(encrypted) == 384 and len(nonce) == 12 and 16 <= len(ciphertext) <= 65536, 'Invalid envelope lengths.')
    transport = key.decrypt(encrypted, padding.OAEP(mgf=padding.MGF1(hashes.SHA256()), algorithm=hashes.SHA256(), label=None))
    require(len(transport) == 32, 'Invalid transport key size.')
    associated = (REPO + ':' + RUN + ':' + ATTEMPT + ':' + receiver['publicKeySha256']).encode()
    return checked_payload(json.loads(AESGCM(transport).decrypt(nonce, ciphertext, associated)), receiver)


def safe_entries(archive):
    rows = archive.infolist()
    require(1 <= len(rows) <= 32 and len({row.filename for row in rows}) == len(rows),
            'Artifact inventory is missing, oversized or ambiguous.')
    for row in rows:
        path = PurePosixPath(row.filename)
        require(not path.is_absolute() and '..' not in path.parts and '\\' not in row.filename
                and not row.flag_bits & 1 and not stat.S_ISLNK(row.external_attr >> 16),
                'Unsafe artifact entry.')
    return rows


def download(url, target, artifact_id):
    validated_url(url)
    expected_sha, expected_size = ARCHIVES[str(artifact_id)]
    try:
        opener = urllib.request.build_opener(ApprovedRedirect())
        with opener.open(url, timeout=180) as source, target.open('xb') as output:
            validated_url(source.geturl())
            total = 0
            while block := source.read(1024 * 1024):
                total += len(block)
                require(total <= expected_size, 'Artifact exceeds its pinned size.')
                output.write(block)
        require(total == expected_size and digest(target) == expected_sha, 'Artifact bytes differ from their pin.')
    except Exception:
        target.unlink(missing_ok=True)
        raise ValueError('Temporary artifact download expired, failed, or differed from its pin; grants were not logged.') from None


def checked_windows_manifest(manifest, kind):
    pin = PINS[kind]
    require(isinstance(manifest, dict) and manifest.get('architecture') == 'x64'
            and manifest.get('sha256') == pin['sha256'] and manifest.get('sourceCommit') == pin['sourceCommit'],
            'The original x64 installer manifest identity differs.')
    parts = manifest.get('orderedParts')
    require(isinstance(parts, list) and len(parts) == 2, 'Exactly two pinned installer parts are required.')
    if kind == 'windows722':
        require(manifest.get('originalRun') == pin['sourceRun'] and manifest.get('size') == pin['bytes']
                and parts == pin['orderedParts'], 'The original722 source, size or part manifest differs.')
        return parts, pin['bytes']
    require(kind == 'windows731' and manifest.get('release') == 731
            and manifest.get('displayVersion') == '13.10.539'
            and manifest.get('applicationId') == 'com.alhumairi.schoolmanagement'
            and manifest.get('applicationTree') == pin['applicationTree']
            and str(manifest.get('buildRun')) == str(pin['sourceRun'])
            and manifest.get('filename') == pin['filename'], 'The delivered731 source or version differs.')
    require(all(manifest.get(name) is True for name in (
        'allComponentsRebuilt', 'prerequisitesAndSqlUnchanged', 'actualFreshInstall',
        'actualBaselineToCurrentUpgrade', 'actualDesktopInitialAndColdAdmission', 'reconstructionVerified'))
        and manifest.get('executableBytesChangedBySplitting') is False,
        'The original731 delivery verification is incomplete.')
    for index, part in enumerate(parts):
        require(isinstance(part, dict) and set(part) == {'filename', 'bytes', 'sha256'}
                and part['filename'] == pin['filename'] + '.part' + str(index).zfill(2)
                and type(part['bytes']) is int and 0 < part['bytes'] <= 300 * 1024 * 1024
                and re.fullmatch('[a-f0-9]{64}', str(part['sha256'])),
                'The original731 ordered part metadata differs.')
    size = manifest.get('bytes')
    require(type(size) is int and size == sum(part['bytes'] for part in parts),
            'The original731 reconstructed size differs.')
    return parts, size


def checked_windows_entries(rows, name, kind):
    manifest_name = 'EXACT_INSTALLER_PARTS722.json' if kind == 'windows722' else 'WINDOWS725_DELIVERY.json'
    names = {row.filename for row in rows}
    require(all(not row.is_dir() for row in rows), 'Installer artifacts must contain regular files.')
    if kind == 'windows722':
        require(names == {name, manifest_name, 'SchoolSetup.sha256'}, 'Unexpected original722 archive entries.')
        return name, manifest_name
    # upload-artifact's common ancestor preserves Parts/ when the manifest is
    # supplied from its parent. A flat archive is also harmless only when the
    # complete archive still matches the fixed original GitHub digest above.
    candidates = [candidate for candidate in (name, 'Parts/' + name)
                  if names == {candidate, manifest_name}]
    require(kind == 'windows731' and len(candidates) == 1, 'Unexpected original731 archive entries.')
    return candidates[0], manifest_name


def receive_windows(kind, grants):
    pin = PINS[kind]
    area = ROOT / kind
    area.mkdir()
    manifest, parts, size = None, None, None
    for index, artifact_id in enumerate(pin['artifacts']):
        grant = next(item for item in grants if item['artifactId'] == artifact_id)
        zipped = ROOT / (str(artifact_id) + '.zip')
        download(grant['url'], zipped, artifact_id)
        with zipfile.ZipFile(zipped) as archive:
            rows = safe_entries(archive)
            name = pin['filename'] + '.part' + str(index).zfill(2)
            stored_name, manifest_name = checked_windows_entries(rows, name, kind)
            require(archive.getinfo(manifest_name).file_size <= 1024 * 1024, 'Installer manifest is oversized.')
            current = json.loads(archive.read(manifest_name))
            current_parts, current_size = checked_windows_manifest(current, kind)
            require(manifest is None or current == manifest, 'Original installer part manifests differ.')
            manifest, parts, size = current, current_parts, current_size
            length = parts[index]['size' if kind == 'windows722' else 'bytes']
            require(archive.getinfo(stored_name).file_size == length, 'Expanded installer part size differs.')
            with archive.open(stored_name) as source, (area / name).open('xb') as output:
                while block := source.read(1024 * 1024):
                    output.write(block)
            require((area / name).stat().st_size == length and digest(area / name) == parts[index]['sha256'],
                    'Original installer part bytes differ.')
        zipped.unlink()
    target = area / pin['filename']
    with target.open('xb') as output:
        for part in parts:
            with (area / part['filename']).open('rb') as source:
                while block := source.read(1024 * 1024):
                    output.write(block)
    require(target.stat().st_size == size and digest(target) == pin['sha256'], 'Reconstructed installer differs.')
    for part in parts:
        (area / part['filename']).unlink()
    return {'kind': kind, 'filename': target.name, 'bytes': size, 'sha256': pin['sha256'],
            'sourceRepository': pin['sourceRepository'], 'sourceRun': pin['sourceRun'],
            'sourceCommit': pin['sourceCommit'], 'sourceArtifacts': pin['artifacts'], 'bytesChanged': False}


def receive_android(grants):
    pin = PINS['android726']
    artifact_id = pin['artifacts'][0]
    grant = next(item for item in grants if item['artifactId'] == artifact_id)
    zipped = ROOT / (str(artifact_id) + '.zip')
    download(grant['url'], zipped, artifact_id)
    area = ROOT / 'android726'
    area.mkdir()
    target = area / pin['filename']
    with zipfile.ZipFile(zipped) as archive:
        rows = safe_entries(archive)
        matching = [row for row in rows if row.filename == pin['filename']]
        require(len(matching) == 1 and not matching[0].is_dir() and matching[0].file_size == pin['bytes'],
                'The exact original-owner726 APK is absent or has another size.')
        with archive.open(matching[0]) as source, target.open('xb') as output:
            while block := source.read(1024 * 1024):
                output.write(block)
    require(target.stat().st_size == pin['bytes'] and digest(target) == pin['sha256'],
            'The original-owner726 APK differs from its fixed byte identity.')
    tools = Path(os.environ['ANDROID_HOME']) / 'build-tools/36.0.0'
    signature = subprocess.run(['java', '-jar', str(tools / 'lib/apksigner.jar'),
        'verify', '--verbose', '--print-certs', str(target)], capture_output=True, text=True, timeout=180)
    require(signature.returncode == 0 and all(text in signature.stdout for text in (
        'certificate SHA-256 digest: ' + pin['ownerCertificateSha256'],
        'Verified using v2 scheme (APK Signature Scheme v2): true',
        'Verified using v3 scheme (APK Signature Scheme v3): true')),
        'The original-owner726 certificate or signature differs.')
    manifest = subprocess.run([str(tools / 'aapt'), 'dump', 'badging', str(target)],
                              capture_output=True, text=True, timeout=180)
    require(manifest.returncode == 0 and ("package: name='" + pin['applicationId']
            + "' versionCode='726' versionName='13.10.534'") in manifest.stdout,
            'The original-owner726 package ID or version differs.')
    zipped.unlink()
    return {'kind': 'android726', 'filename': target.name, 'bytes': pin['bytes'], 'sha256': pin['sha256'],
            'sourceRepository': pin['sourceRepository'], 'sourceRun': pin['sourceRun'],
            'sourceArtifacts': pin['artifacts'], 'ownerSignatureVerified': True,
            'bytesChanged': False, 'originalSigningKeyTransferred': False}


def write_receipts(envelope_blob, files):
    require(isinstance(files, list) and len(files) == 3
            and {row.get('kind') for row in files} == {'windows722', 'windows731', 'android726'},
            'All three verified prerequisite files are required before issuing receipts.')
    for row in files:
        pin = PINS[row['kind']]
        require(row.get('filename') == pin['filename'] and row.get('sha256') == pin['sha256']
                and type(row.get('bytes')) is int and row['bytes'] > 0
                and row.get('bytesChanged') is False,
                'A prerequisite receipt lacks its unchanged original byte identity.')
    require(next(row for row in files if row['kind'] == 'android726').get('ownerSignatureVerified') is True,
            'The original-owner APK signature must pass before issuing receipts.')
    common = {'format': 1, 'repository': REPO, 'transferRun': int(RUN), 'transferAttempt': int(ATTEMPT),
              'transferCommit': COMMIT, 'encryptedRequestGitBlob': envelope_blob}
    pin = PINS['windows731']
    windows = {**common, 'branch': BRANCH, 'workflowPath': '.github/workflows/prerequisites732-transfer.yml',
               'sourceRepository': pin['sourceRepository'], 'sourceRun': pin['sourceRun'],
               'sourceCommit': pin['sourceCommit'], 'applicationTree': pin['applicationTree'],
               'artifactName': pin['artifactName'], 'filename': pin['filename'], 'sha256': pin['sha256'],
               'completed': True, 'bytesChanged': False}
    (ROOT / 'windows731/WINDOWS_TRANSFER732.json').write_text(json.dumps(windows, indent=2) + '\n')
    pin = PINS['android726']
    artifact_id = pin['artifacts'][0]
    archive_sha, archive_size = ARCHIVES[str(artifact_id)]
    baseline = {**common, 'sourceRepository': pin['sourceRepository'], 'sourceRun': pin['sourceRun'],
        'sourceArtifact': artifact_id, 'sourceArchiveSha256': archive_sha, 'sourceArchiveBytes': archive_size,
        'apkName': pin['filename'], 'apkSha256': pin['sha256'], 'apkBytes': pin['bytes'],
        'applicationId': pin['applicationId'], 'versionCode': pin['versionCode'], 'versionName': pin['versionName'],
        'ownerCertificateSha256': pin['ownerCertificateSha256'], 'ownerSignatureVerified': True,
        'bytesChanged': False, 'originalSigningKeyTransferred': False}
    (ROOT / 'android726/BASELINE_TRANSFER730.json').write_text(json.dumps(baseline, indent=2) + '\n')
    report = {**common, 'branch': BRANCH, 'workflowPath': '.github/workflows/prerequisites732-transfer.yml',
              'completed': True, 'files': files, 'sourceArchivePins': PINS['artifacts'],
              'temporaryUrlsRetained': False, 'originalSigningKeyTransferred': False}
    (ROOT / 'TRANSFER_VERIFIED732.json').write_text(json.dumps(report, indent=2) + '\n')
    print(json.dumps({'completed': True, 'files': [row['filename'] for row in files],
                      'allOriginalBytesVerified': True, 'originalSigningKeyTransferred': False}), flush=True)


def cleanup():
    (ROOT / 'transport-private.pem').unlink(missing_ok=True)
    for artifact_id in ARCHIVES:
        (ROOT / (artifact_id + '.zip')).unlink(missing_ok=True)


def receive():
    context()
    receiver = json.loads((ROOT / 'public/receiver.json').read_text())
    require(receiver.get('repository') == REPO and receiver.get('runId') == RUN
            and receiver.get('runAttempt') == ATTEMPT and receiver.get('sourceCommit') == COMMIT,
            'The public receiver identity changed.')
    try:
        envelope, envelope_blob = read_request(receiver)
        key = serialization.load_pem_private_key((ROOT / 'transport-private.pem').read_bytes(), password=None)
        payload = decrypt_request(envelope, receiver, key)
        del key, envelope
        files = [receive_windows(kind, payload['artifacts']) for kind in ('windows722', 'windows731')]
        files.append(receive_android(payload['artifacts']))
        del payload
        write_receipts(envelope_blob, files)
    finally:
        cleanup()


if __name__ == '__main__':
    try:
        require(len(sys.argv) == 2 and sys.argv[1] in ('init', 'receive', 'cleanup'), 'Unknown mode.')
        if sys.argv[1] == 'init':
            initialize()
        elif sys.argv[1] == 'receive':
            receive()
        else:
            context()
            cleanup()
    except Exception as error:
        raise SystemExit('Prerequisite transfer stopped: ' + type(error).__name__
                         + '; private transport details were not logged.') from None

