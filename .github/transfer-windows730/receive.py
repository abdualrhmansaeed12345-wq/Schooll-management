"""Receive exact owner build prerequisites; temporary download grants stay encrypted."""
from pathlib import Path
import base64
import hashlib
import json
import os
import re
import stat
import sys
import time
import urllib.error
import urllib.parse
import urllib.request
import zipfile
from cryptography.hazmat.primitives import hashes, serialization
from cryptography.hazmat.primitives.asymmetric import padding, rsa
from cryptography.hazmat.primitives.ciphers.aead import AESGCM

REPO = 'abdu2053lrahman-a11y/School-managment'
BRANCH = 'transfer/730-windows-base'
EXPECTED = {
    'x64': ('4b12b089478f5e2ad5fc7041e0acd4031fb07434b4cfcf053b1b4ce369b4be98', 601869583, (15900927766, 15900698165)),
    'x86': ('e05e5fdc6615e9a0078077b1845dc082a363bbe4878937688a33fe9a18b1879a', 576224164, (15900897746, 15900663090)),
}
ARCHIVES = {
    "15900927766": [
        "b91b7f02fb1dd148c1d3119f14af94f65aefaf4207fa7650b17a99ad68c63d8a",
        314574065
    ],
    "15900698165": [
        "3d5b7bcdb4a4ebbc405e34938acd4143952e4e01f8e2e1438c1b18ab1833e384",
        287298048
    ],
    "15900897746": [
        "e3192190883e2243da6e34b87e66fbda30f3e2030d1a38baf1098cb5b1c605fb",
        314574065
    ],
    "15900663090": [
        "4f9a7bd03318333b8af4fd57700bee1da625989766996b0fd269aedb5c5d3cf4",
        261652629
    ]
}
PARTS = {
    "x64": [
        {
            "filename": "SchoolSetup.exe.part00",
            "size": 314572800,
            "sha256": "f0721c5fac08104bf4195f37de144335a828aad5c3a72b2ea6569d8359a1d6ea"
        },
        {
            "filename": "SchoolSetup.exe.part01",
            "size": 287296783,
            "sha256": "2c0ed3fb5539a28a2e32a00d6ea5ae76883944d243c514f820960962b40634c9"
        }
    ],
    "x86": [
        {
            "filename": "SchoolSetup.exe.part00",
            "size": 314572800,
            "sha256": "41e8a9492e3e0bd88c40b0368f7801039115bcbfe834fa7984523c6eea2af7e9"
        },
        {
            "filename": "SchoolSetup.exe.part01",
            "size": 261651364,
            "sha256": "96ef27057671010f8a4aced00385569b3a12117f79e92f967c74bb18e7364e59"
        }
    ]
}
ROOT = Path(os.environ['RUNNER_TEMP']) / 'windows725-transfer'
RUN = os.environ['GITHUB_RUN_ID']
ATTEMPT = os.environ['GITHUB_RUN_ATTEMPT']
COMMIT = os.environ['GITHUB_SHA']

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
        'runAttempt': ATTEMPT, 'sourceCommit': COMMIT, 'requestPath': '.github/transfer-windows730/request.json',
        'requestBranch': BRANCH, 'publicKeyPem': public.decode(), 'publicKeySha256': hashlib.sha256(public).hexdigest()}))
    print('Ephemeral transport receiver ready; private key remains only in this runner.')

def read_request(receiver):
    route = f'https://api.github.com/repos/{REPO}/contents/.github/transfer-windows730/request.json?ref={urllib.parse.quote(BRANCH, safe="")}'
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
                return envelope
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
    require(isinstance(artifacts, list) and len(artifacts) == 4 and all(isinstance(x, dict) for x in artifacts),
            'Four exact prerequisite artifacts are required.')
    require({str(x.get('artifactId')) for x in artifacts} == set(ARCHIVES), 'Prerequisite artifact identities differ.')
    for item in artifacts:
        sha, size = ARCHIVES[str(item['artifactId'])]
        require(type(item['artifactId']) is int and item.get('archiveSha256') == sha
                and item.get('archiveBytes') == size, 'Archive digest or size differs from its fixed pin.')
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

def checked_manifest(current, arch):
    expected, size, _ = EXPECTED[arch]
    require(isinstance(current, dict) and current.get('architecture') == arch
            and current.get('sha256') == expected and current.get('size') == size,
            'Original installer manifest identity differs.')
    require(current.get('originalRun') == 47447804862
            and current.get('sourceCommit') == 'd950a88e7e284ca7fa5d955a75bd77a3516f2adc',
            'Original installer source differs.')
    require(current.get('orderedParts') == PARTS[arch], 'Ordered part names, sizes or hashes differ from fixed pins.')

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
        raise ValueError('Temporary artifact download expired, failed, or differed from its pin; grants were not logged.') from None

def receive():
    context()
    receiver = json.loads((ROOT / 'public/receiver.json').read_text())
    require(receiver.get('repository') == REPO and receiver.get('runId') == RUN
            and receiver.get('runAttempt') == ATTEMPT and receiver.get('sourceCommit') == COMMIT,
            'Public receiver identity changed.')
    envelope = read_request(receiver)
    key = serialization.load_pem_private_key((ROOT / 'transport-private.pem').read_bytes(), password=None)
    payload = decrypt_request(envelope, receiver, key)
    del key, envelope
    receipts = []
    for arch, (expected, size, artifact_ids) in EXPECTED.items():
        area = ROOT / arch
        area.mkdir()
        manifest = None
        for index, artifact_id in enumerate(artifact_ids):
            item = next(x for x in payload['artifacts'] if x['artifactId'] == artifact_id)
            zipped = area / ('part' + str(index) + '.zip')
            download(item['url'], zipped, artifact_id)
            with zipfile.ZipFile(zipped) as archive:
                name = f'SchoolSetup.exe.part{index:02d}'
                require(len(archive.infolist()) == 3 and set(archive.namelist()) == {name, 'EXACT_INSTALLER_PARTS722.json', 'SchoolSetup.sha256'}, 'Unexpected archive entries.')
                require(all(not entry.is_dir() and not stat.S_ISLNK(entry.external_attr >> 16) for entry in archive.infolist()), 'Archive entries must be regular files.')
                current = json.loads(archive.read('EXACT_INSTALLER_PARTS722.json'))
                checked_manifest(current, arch)
                require(archive.getinfo(name).file_size == PARTS[arch][index]['size'], 'Expanded part size differs.')
                if manifest is not None:
                    require(manifest == current, 'Part manifests differ.')
                manifest = current
                with archive.open(name) as source, (area / name).open('wb') as output:
                    while block := source.read(1024 * 1024):
                        output.write(block)
            part = manifest['orderedParts'][index]
            require(part['filename'] == name and (area / name).stat().st_size == part['size'], 'Part size differs.')
            require(digest(area / name) == part['sha256'], 'Part bytes differ.')
            zipped.unlink()
        binary = area / 'SchoolSetup.exe'
        with binary.open('wb') as output:
            for part in manifest['orderedParts']:
                with (area / part['filename']).open('rb') as source:
                    while block := source.read(1024 * 1024):
                        output.write(block)
        require(binary.stat().st_size == size and digest(binary) == expected, 'Reconstructed installer differs.')
        for part in manifest['orderedParts']:
            (area / part['filename']).unlink()
        receipts.append({'architecture': arch, 'sha256': expected, 'bytes': size, 'sourceArtifacts': artifact_ids, 'bytesChanged': False})
        print('Verified exact prerequisite installer: ' + arch)
    (ROOT / 'transport-private.pem').unlink()
    (ROOT / 'TRANSFER-VERIFIED.json').write_text(json.dumps({'format': 1, 'repository': REPO, 'runId': RUN, 'runAttempt': ATTEMPT, 'sourceCommit': COMMIT, 'originalSourceRepository': 'abdu7341311-byte/School-management', 'files': receipts}, indent=2))

if __name__ == '__main__':
    try:
        require(len(sys.argv) == 2 and sys.argv[1] in ('init', 'receive'), 'Unknown mode.')
        initialize() if sys.argv[1] == 'init' else receive()
    except Exception as error:
        raise SystemExit('Prerequisite transfer stopped: ' + type(error).__name__ + '; private grants were not logged.') from None
    finally:
        if len(sys.argv) > 1 and sys.argv[1] == 'receive':
            (ROOT / 'transport-private.pem').unlink(missing_ok=True)

