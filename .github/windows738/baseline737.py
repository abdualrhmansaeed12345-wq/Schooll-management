"""Verify the exact interim737 installer independently of the frozen734 carrier."""
import argparse
import hashlib
import json
import os
from pathlib import Path
import shutil
import stat
import sys
import tempfile
import urllib.parse
import zipfile

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parent / 'windows737'))
import carrier737 as C
import artifact_download735 as network

PIN = HERE / 'baseline737-f7.json'
PIN_DIGEST = '283efa2ca3d003d3397b4b4540ece35a6b80c94813ff2f6692da71198399feef'
RECEIPT = 'WINDOWS737_DELIVERY.json'
SUMS = 'SHA256SUMS.txt'
CLIENT = 'Client/SchoolManagement.Mobile.dll'


def read_pin():
    C.regular(PIN)
    data = PIN.read_bytes().replace(b'\r\n', b'\n')
    C.exact(hashlib.sha256(data).hexdigest(), PIN_DIGEST, 'reviewed f7 pin')
    return C.unique_json(data)


def checked_metadata(run, artifacts):
    pin = read_pin()
    for key, value in [('id', pin['run']), ('run_attempt', pin['attempt']),
                       ('head_sha', pin['sourceCommit']), ('head_branch', pin['branch']),
                       ('path', pin['workflow']), ('event', 'push'), ('status', 'completed'),
                       ('conclusion', 'success')]:
        C.exact(run.get(key), value, 'interim737 run ' + key)
    for key in ('repository', 'head_repository'):
        C.need(isinstance(run.get(key), dict), 'Missing interim737 repository')
        C.exact(run[key].get('id'), C.REPOSITORY_ID, 'interim737 repository ID')
        C.exact(run.get(key, {}).get('full_name'), C.REPOSITORY, 'interim737 repository')
    rows = artifacts.get('artifacts')
    C.need(isinstance(rows, list), 'Missing interim737 artifact metadata')
    C.exact(artifacts.get('total_count'), len(rows), 'complete artifact list')
    matches = [row for row in rows if row.get('id') == pin['artifactId'] or row.get('name') == pin['artifactName']]
    C.exact(len(matches), 1, 'unambiguous interim737 full artifact')
    for key, value in [('name', pin['artifactName']), ('id', pin['artifactId']),
                       ('size_in_bytes', pin['archiveBytes']), ('expired', False),
                       ('digest', 'sha256:' + pin['archiveSha256'])]:
        C.exact(matches[0].get(key), value, 'interim737 artifact ' + key)
    origin = matches[0].get('workflow_run', {})
    C.need(isinstance(origin, dict), 'Missing interim737 artifact origin')
    for key, value in [('id', pin['run']), ('head_sha', pin['sourceCommit']),
                       ('head_branch', pin['branch']), ('repository_id', C.REPOSITORY_ID),
                       ('head_repository_id', C.REPOSITORY_ID)]:
        C.exact(origin.get(key), value, 'interim737 artifact origin ' + key)


def download(path):
    """The old transfer validator is734-only. Reuse its bounded transport, not its pin."""
    pin = read_pin()
    token = os.environ.get('GH_TOKEN')
    C.need(token, 'Missing GitHub read token')
    url = f"https://api.github.com/repos/{C.REPOSITORY}/actions/artifacts/{pin['artifactId']}/zip"
    headers = {'Authorization': 'Bearer ' + token, 'User-Agent': 'school737-r738-baseline',
               'Accept': 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28'}
    deadline = network._TransferDeadline(network.TRANSFER_DOWNLOAD_SECONDS)
    try:
        for hop in range(network.TRANSFER_MAX_REDIRECTS + 2):
            connection, sock, response = network._transfer_https_request(url, headers, deadline)
            try:
                if not hop:
                    C.exact(response.status, 302, 'GitHub artifact redirect')
                    headers = {'User-Agent': 'school737-r738-baseline', 'Accept-Encoding': 'identity'}
                if response.status in (301, 302, 303, 307, 308):
                    target = response.getheader('Location', '')
                    C.need(target, 'Missing download redirect')
                    url = urllib.parse.urljoin(url, target)
                    network._transfer_https_url(url)
                    continue
                C.exact(response.status, 200, 'storage response')
                length = response.getheader('Content-Length')
                limit = pin['archiveBytes']
                C.need(length is None or length == str(limit), 'Wrong interim737 ZIP length')
                size = 0
                with path.open('xb') as output:
                    while True:
                        deadline.limit(sock)
                        data = response.read1(min(1024 * 1024, limit - size + 1))
                        deadline.remaining()
                        if not data:
                            break
                        size += len(data)
                        C.need(size <= limit, 'Oversize interim737 ZIP')
                        output.write(data)
                        if length is not None and size == limit:
                            break
                C.exact(size, limit, 'interim737 ZIP length')
                return
            finally:
                response.close()
                connection.close()
        raise ValueError('Too many redirects')
    except Exception:
        # Never include API headers, storage credentials or signed URLs.
        raise ValueError('Pinned interim737 artifact download failed') from None
    finally:
        deadline.close()


def checked_members(archive, pin):
    sizes = {pin['filename']: (pin['bytes'],), RECEIPT: (pin['receiptBytes'],),
             SUMS: tuple(map(len, checksums(pin)))}
    members = archive.infolist()
    C.exact(len(members), len(sizes), 'interim737 ZIP entry count')
    C.exact({item.filename for item in members}, set(sizes), 'interim737 ZIP membership')
    for item in members:
        C.need(not item.is_dir() and not item.flag_bits & 1
               and stat.S_IFMT(item.external_attr >> 16) in (0, stat.S_IFREG),
               'Unsafe interim737 ZIP member')
        C.need(item.file_size in sizes[item.filename], 'Unexpected interim737 member size')
    check_checksum(archive.read(SUMS), pin)
    return sizes


def checksums(pin):
    # The original Windows Path.write_text adds CRLF. The locally reconstructed
    # receipt uses LF. Require exactly one complete, unchanged ASCII digest line.
    line = (pin['sha256'] + '  ' + pin['filename']).encode('ascii')
    return (line + b'\n', line + b'\r\n')


def check_checksum(data, pin):
    C.need(data in checksums(pin), 'Unexpected interim737 checksum receipt')


def verify_local(directory):
    pin = read_pin()
    C.need(directory.is_dir() and not directory.is_symlink() and not directory.is_junction(),
           'Use an isolated regular directory for interim737')
    members = {pin['filename'], RECEIPT, SUMS}
    C.exact({p.name for p in directory.iterdir()}, members, 'interim737 baseline files')
    for name in members:
        C.regular(directory / name)
    exe = directory / pin['filename']
    C.exact(exe.stat().st_size, pin['bytes'], 'interim737 EXE size')
    C.exact(C.digest(exe), pin['sha256'], 'interim737 EXE digest')
    check_checksum((directory / SUMS).read_bytes(), pin)
    receipt = directory / RECEIPT
    C.exact(receipt.stat().st_size, pin['receiptBytes'], 'interim737 delivery receipt size')
    C.exact(C.digest(receipt), pin['receiptSha256'], 'interim737 delivery receipt digest')
    value = C.unique_json(receipt.read_bytes())
    for key in ['sourceCommit', 'applicationTree', 'architecture', 'release', 'displayVersion',
                'filename', 'sha256', 'bytes']:
        C.exact(value.get(key), pin[key], 'interim737 delivery ' + key)
    C.exact(value.get('proofType'), C.PROOF_TYPE, 'interim737 delivery proof type')
    C.exact(value.get('buildRun'), str(pin['run']), 'interim737 delivery run')
    C.exact(value.get('applicationId'), C.APPLICATION_ID, 'interim737 application ID')
    C.exact(value['compiledComponents']['client']['sha256'], pin['clientSha256'], 'interim737 client')
    C.exact(value['authenticode'], {'status': 'NotSigned', 'certificateThumbprint': None},
            'interim737 Authenticode status')
    with zipfile.ZipFile(exe) as payload:
        data = payload.read('payload-manifest.json')
        C.exact(hashlib.sha256(data).hexdigest(), pin['manifestSha256'], 'interim737 manifest')
        manifest = C.unique_json(data)
        C.exact(manifest[CLIENT], pin['clientSha256'], 'interim737 client manifest')
        with payload.open(CLIENT) as stream:
            C.exact(hashlib.file_digest(stream, 'sha256').hexdigest(), pin['clientSha256'], 'interim737 client bytes')
        C.exact(C.unique_json(payload.read('school-release.json')), {
            'Architecture': 'x64', 'Format': 1, 'Compatibility': 1, 'Components': {
                name: {'Number': 737, 'Version': '13.10.545' if name == 'Client' else 'release-737'}
                for name in ('Client', 'Setup', 'Sync')}}, 'interim737 installed release')
    return {**pin, 'exactInterimVerified': True}


def retrieve(directory):
    run = str(read_pin()['run'])
    checked_metadata(C.ORIGINAL.api_json('/actions/runs/' + run),
                     C.ORIGINAL.api_json('/actions/runs/' + run + '/artifacts?per_page=100'))
    C.need(not directory.exists(), 'The interim737 input directory already exists')
    pin = read_pin()
    with tempfile.TemporaryDirectory(dir=directory.parent) as temp:
        path = Path(temp) / 'interim737.zip'
        download(path)
        C.exact(path.stat().st_size, pin['archiveBytes'], 'interim737 archive size')
        C.exact(C.digest(path), pin['archiveSha256'], 'interim737 archive digest')
        with zipfile.ZipFile(path) as archive:
            members = checked_members(archive, pin)
            directory.mkdir()
            for name in members:
                with archive.open(name) as source, (directory / name).open('xb') as output:
                    shutil.copyfileobj(source, output, 1024 * 1024)
    return verify_local(directory)


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('command', choices=['retrieve', 'verify-local'])
    parser.add_argument('--directory', type=Path)
    parser.add_argument('--output', type=Path)
    args = parser.parse_args()
    C.checked_config(C.unique_json((C.ROOT / '.github/school725/inputs.json').read_bytes()))
    directory = args.directory or Path(os.environ['RUNNER_TEMP']) / 'windows738-interim737'
    proof = retrieve(directory) if args.command == 'retrieve' else verify_local(directory)
    if args.output:
        with args.output.open('x', encoding='utf-8') as output:
            json.dump(proof, output, indent=2)
    print(json.dumps(proof))


if __name__ == '__main__':
    main()
