#!/usr/bin/env python3
"""Finish the exact compiled510 APK/AAB locally and verify final signed packages.

Only the reviewed fifteen omitted local assets may be added. Original compiled
payload bytes are preserved; no signing key is read by this tool. Signing is an
explicit separate step with the user's existing upload key.
"""
import argparse
import hashlib
import json
from pathlib import Path
import re
import struct
import xml.etree.ElementTree as ET
import zipfile

from windows510 import (RELEASE, VERSION, OMITTED_EMBEDDED, OMITTED_LOOSE,
                        checked_source, json_new, json_read, need, raw_assets,
                        relative, run, safe, sha)

CERTIFICATE = '99e0116fbd587dff38008c65fa9a52c388319980169e3e107fecb2b8f47264dc'
ARCHITECTURES = {'arm64-v8a': 1, 'x86_64': 3}
OMITTED = OMITTED_EMBEDDED | OMITTED_LOOSE


def signature(name):
    upper = name.upper()
    return upper == 'META-INF/MANIFEST.MF' or re.fullmatch(r'META-INF/[^/]+\.(SF|RSA|DSA|EC)', upper) is not None


def archive_files(z):
    result, seen = {}, set()
    for info in z.infolist():
        name = info.filename
        relative(name.rstrip('/'))
        need(name.casefold() not in seen, 'Duplicate/colliding archive path')
        seen.add(name.casefold())
        need(not re.search(r'(?i)(^|/)(schooldata|\.git)(/|$)|\.(private|db3?|sqlite3?|jks|keystore|pfx|p12|key)$|(^|/)server-key\.pem$', name),
             'Private data/key path in Android package')
        need((info.external_attr >> 16) & 0o170000 != 0o120000, 'Linked archive payload refused')
        if info.is_dir() or signature(name): continue
        with z.open(info) as stream: digest = hashlib.file_digest(stream, 'sha256').hexdigest()
        result[name] = {'sha256': digest, 'bytes': info.file_size}
    return result


def provenance(args):
    need(re.fullmatch('[a-f0-9]{40}', args.source_commit), 'Exact compiled source commit required')
    checked_source(args.source, args.source_manifest)
    report = json_read(args.build_report)
    need(report.get('release') == RELEASE and report.get('version') == VERSION
         and report.get('sourceCommit') == args.source_commit and report.get('completeDelivery') is False
         and report.get('signingKeyAccessed') is False and report.get('localAssetCompletionRequired') is True,
         'Wrong or incomplete Android build provenance')
    rows = [row for row in report.get('packages', []) if row.get('name') == args.cloud_package.name]
    need(len(rows) == 1 and rows[0]['sha256'] == sha(args.cloud_package)
         and rows[0]['bytes'] == args.cloud_package.stat().st_size, 'Cloud Android package differs from compiled artifact')
    need(args.cloud_package.suffix in ('.apk', '.aab'), 'APK or AAB input required')
    return report


def completion_shape(args):
    provenance(args)
    prefix = 'assets/' if args.cloud_package.suffix == '.apk' else 'base/assets/'
    raw, _, _ = raw_assets(args.source)
    with zipfile.ZipFile(args.cloud_package) as cloud:
        before = archive_files(cloud)
    present = {n[len(prefix):]: value for n, value in before.items() if n.startswith(prefix)}
    need(set(present) <= set(raw), 'Unexpected compiled raw asset')
    missing = set(raw) - set(present)
    need(missing == OMITTED, 'Unexpected omitted local Android assets')
    for name, value in present.items(): need(value == raw[name], 'Compiled raw asset differs from source: ' + name)
    expected = dict(before)
    expected.update({prefix + name: raw[name] for name in missing})
    return prefix, raw, before, expected


def complete(args):
    prefix, raw, before, expected = completion_shape(args)
    need(not args.output.exists() and args.output.suffix == args.cloud_package.suffix, 'New same-format output required')
    args.output.parent.mkdir(parents=True, exist_ok=True)
    with zipfile.ZipFile(args.cloud_package) as cloud, zipfile.ZipFile(args.output, 'x') as out:
        for item in cloud.infolist():
            if signature(item.filename): continue
            out.writestr(item, cloud.read(item))
        for name in sorted(OMITTED):
            info = zipfile.ZipInfo(prefix + name, (2026, 1, 1, 0, 0, 0))
            info.compress_type = zipfile.ZIP_DEFLATED
            info.external_attr = 0o100644 << 16
            out.writestr(info, (args.source / 'Resources/Raw' / name).read_bytes())
    with zipfile.ZipFile(args.output) as final: need(archive_files(final) == expected, 'Completed archive bytes differ')
    provenance(args)
    json_new(args.report, {'format': RELEASE, 'ok': True, 'sourceCommit': args.source_commit,
                          'cloudSha256': sha(args.cloud_package), 'outputSha256': sha(args.output),
                          'originalCompiledPayloadEntries': len(before), 'originalPayloadUnchanged': True,
                          'restoredRawAssets': sorted(OMITTED), 'rawAssetCount': len(raw),
                          'signed': False, 'signingKeyAccessed': False, 'completeDelivery': False})
    print(json.dumps({'ok': True, 'output': str(args.output), 'rawAssets': len(raw), 'restoredAssets': len(OMITTED)}))


def elf(blob, abi=None):
    need(len(blob) >= 64 and blob[:6] == b'\x7fELF\x02\x01', 'Little-endian ELF64 required')
    if abi:
        need(struct.unpack_from('<H', blob, 18)[0] == {'arm64-v8a': 183, 'x86_64': 62}[abi], 'ELF machine differs from ABI directory')
    phoff = struct.unpack_from('<Q', blob, 32)[0]
    phsize, phcount = struct.unpack_from('<HH', blob, 54)
    need(phsize == 56 and 0 < phcount < 1000 and phoff + phsize * phcount <= len(blob), 'Invalid ELF program headers')
    loads = 0
    for i in range(phcount):
        values = struct.unpack_from('<IIQQQQQQ', blob, phoff + phsize * i)
        if values[0] != 1: continue
        _, _, off, virtual, _, size, memory, alignment = values
        need(alignment >= 16384 and alignment & (alignment - 1) == 0
             and off + size <= len(blob) and size <= memory and off % alignment == virtual % alignment,
             'Invalid or sub-16KiB ELF load segment')
        loads += 1
    need(loads > 0, 'ELF has no load segment')
    return loads


def store_payload(blob, abi=None):
    elf(blob, abi)
    off = struct.unpack_from('<Q', blob, 40)[0]
    size, count, string_index = struct.unpack_from('<HHH', blob, 58)
    need(size == 64 and 0 < count < 10000 and string_index < count and off + size * count <= len(blob), 'Invalid ELF section table')
    strings = struct.unpack_from('<IIQQQQIIQQ', blob, off + size * string_index)
    string_offset, string_size = strings[4], strings[5]
    need(string_offset + string_size <= len(blob), 'ELF section strings out of bounds')
    payloads = []
    for i in range(count):
        section = struct.unpack_from('<IIQQQQIIQQ', blob, off + size * i)
        name_offset = section[0]
        need(name_offset < string_size, 'ELF section name out of bounds')
        end = blob.find(b'\0', string_offset + name_offset, string_offset + string_size)
        need(end >= 0, 'Unterminated ELF section name')
        name = blob[string_offset + name_offset:end]
        if name != b'payload': continue
        data_offset, data_size = section[4], section[5]
        need(data_size >= 20 and data_offset + data_size <= len(blob), 'Assembly payload out of bounds')
        # MonoVM's payload section need not be SHF_ALLOC; its bytes are mapped by
        # the runtime. Load-segment alignment is verified independently above.
        payloads.append(blob[data_offset:data_offset + data_size])
    need(len(payloads) == 1, 'Exactly one assembly payload section required')
    return payloads[0]


def assembly_store(blob, abi):
    payload = store_payload(blob, abi)
    magic, version, count, index_count, index_size = struct.unpack_from('<IIIII', payload)
    need(magic == 0x41424158 and version == (0x80000003 | (ARCHITECTURES[abi] << 16)), 'Unexpected XABA store version/architecture')
    need(0 < count <= 10000 and count <= index_count <= count * 4 and index_size == index_count * 13,
         'Invalid XABA index/count')
    descriptor_start = 20 + index_size
    names_start = descriptor_start + count * 28
    need(names_start <= len(payload), 'Assembly descriptors outside payload')
    active, previous = set(), -1
    for i in range(index_count):
        hash_value, descriptor, ignore = struct.unpack_from('<QIB', payload, 20 + i * 13)
        need(hash_value >= previous and descriptor < count and ignore in (0, 1), 'Invalid XABA index entry')
        previous = hash_value
        if ignore == 0: active.add(descriptor)
    names, cursor, descriptors = [], names_start, []
    for i in range(count):
        need(cursor + 4 <= len(payload), 'Assembly name header out of bounds')
        length = struct.unpack_from('<I', payload, cursor)[0]; cursor += 4
        need(0 < length <= 4096 and cursor + length <= len(payload), 'Assembly name out of bounds')
        name = payload[cursor:cursor + length].decode('utf-8'); cursor += length
        need(name not in names and '\0' not in name, 'Duplicate or invalid assembly name')
        names.append(name)
        d = struct.unpack_from('<IIIIIII', payload, descriptor_start + i * 28)
        need(d[0] < count, 'Assembly mapping index outside descriptors')
        for offset, length in ((d[1], d[2]), (d[3], d[4]), (d[5], d[6])):
            need(offset + length <= len(payload) and (length == 0 or offset >= names_start), 'Assembly data range out of bounds')
        need(d[2] > 0, 'Empty assembly data')
        descriptors.append(d)
    need(all(d[1] >= cursor for d in descriptors), 'Assembly image overlaps name metadata')
    need(names.count('SchoolManagement.Mobile.dll') == 1, 'Main application assembly missing')
    main_index = names.index('SchoolManagement.Mobile.dll')
    need(main_index in active, 'Main application assembly is inactive')
    main = descriptors[main_index]
    data = payload[main[1]:main[1] + main[2]]
    need(data[:2] == b'MZ' or (len(data) >= 12 and data[:4] == b'XALZ'
         and 0 < struct.unpack_from('<I', data, 8)[0] <= 64 * 1024 * 1024), 'Invalid main assembly image encoding')
    return {'assemblyCount': count, 'indexEntries': index_count, 'storeVersion': hex(version),
            'mainAssemblyStoredSha256': hashlib.sha256(data).hexdigest(), 'mainAssemblyActive': True}


def native(z, prefix):
    libs = [n for n in z.namelist() if n.startswith(prefix) and n.endswith('.so')]
    abis = {n[len(prefix):].split('/')[0] for n in libs}
    need(abis == set(ARCHITECTURES), 'Unexpected Android ABI set')
    stores, style = {}, set()
    for name in libs: elf(z.read(name), name[len(prefix):].split('/')[0])
    for abi in ARCHITECTURES:
        choices = [prefix + abi + '/libassembly-store.so', prefix + abi + '/libassemblies.' + abi + '.blob.so']
        matches = [n for n in choices if n in libs]
        need(len(matches) == 1, 'Exactly one known assembly store per ABI required')
        style.add('store' if matches[0].endswith('/libassembly-store.so') else 'blob')
        stores[abi] = {'entry': matches[0], **assembly_store(z.read(matches[0]), abi)}
    need(len(style) == 1, 'Inconsistent assembly-store format between ABIs')
    return {'nativeLibraries': len(libs), 'elf16KiBVerified': True, 'assemblyStores': stores}


def verify(args):
    prefix, raw, before, expected = completion_shape(args)
    need(args.package.suffix == args.cloud_package.suffix, 'Package formats differ')
    package_sha = sha(args.package)
    with zipfile.ZipFile(args.package) as package:
        need(archive_files(package) == expected, 'Signed package changed compiled payload or raw assets')
        native_proof = native(package, 'lib/' if args.package.suffix == '.apk' else 'base/lib/')
        dex_prefix = '' if args.package.suffix == '.apk' else 'base/dex/'
        dex = [n for n in package.namelist() if n.startswith(dex_prefix) and re.fullmatch(r'classes(?:[2-9]|[1-9][0-9]+)?\.dex', n[len(dex_prefix):])]
        need(dex and set(dex) == {dex_prefix + ('classes.dex' if i == 1 else 'classes' + str(i) + '.dex') for i in range(1, len(dex) + 1)}, 'Missing or non-contiguous DEX sequence')
    if args.package.suffix == '.apk':
        need(args.aapt and args.apksigner and args.zipalign, 'APK verification tools required')
        signing = run([args.apksigner, 'verify', '--verbose', '--print-certs', args.package])
        certs = re.findall(r'^Signer #\d+ certificate SHA-256 digest:\s*([a-fA-F0-9:]+)\s*$', signing, re.M)
        need(len(certs) == 1 and certs[0].replace(':', '').lower() == CERTIFICATE, 'APK certificate differs from original')
        need(re.search(r'Verified using v2 scheme.*:\s*true', signing) and re.search(r'Verified using v3 scheme.*:\s*true', signing), 'APK v2/v3 signatures required')
        run([args.zipalign, '-c', '-P', '16', '4', args.package])
        badging = run([args.aapt, 'dump', 'badging', args.package])
        need("name='com.alhumairi.schoolmanagement'" in badging and "versionCode='510'" in badging
             and "versionName='13.10.318'" in badging and "sdkVersion:'24'" in badging and "targetSdkVersion:'36'" in badging,
             'Actual APK manifest identity/version/API mismatch')
        xml = run([args.aapt, 'dump', 'xmltree', args.package, 'AndroidManifest.xml'])
        for key in ('allowBackup', 'usesCleartextTraffic'):
            need(re.search(r'A: android:' + key + r'\([^)]*\)=\(type 0x12\)0x0\b', xml), 'Unsafe APK manifest flag: ' + key)
        debug = re.search(r'A: android:debuggable\([^)]*\)=\(type 0x12\)(0x[0-9a-f]+)', xml)
        need(not debug or debug.group(1) == '0x0', 'Debuggable APK refused')
        signature_proof = {'apkV2': True, 'apkV3': True, 'apkZip16KiBAlignment': True}
    else:
        need(args.java and args.bundletool, 'AAB verification tools required')
        run([args.java, '-jar', args.bundletool, 'validate', '--bundle=' + str(args.package)])
        xml = run([args.java, '-jar', args.bundletool, 'dump', 'manifest', '--bundle=' + str(args.package)])
        manifest = ET.fromstring(xml); android = '{http://schemas.android.com/apk/res/android}'
        need(manifest.get('package') == 'com.alhumairi.schoolmanagement' and manifest.get(android + 'versionCode') == '510'
             and manifest.get(android + 'versionName') == VERSION, 'Actual AAB identity/version mismatch')
        sdk = manifest.find('uses-sdk'); app = manifest.find('application')
        need(sdk is not None and sdk.get(android + 'minSdkVersion') == '24' and sdk.get(android + 'targetSdkVersion') == '36', 'Wrong AAB API range')
        need(app is not None and app.get(android + 'debuggable') != 'true' and app.get(android + 'allowBackup') == 'false'
             and app.get(android + 'usesCleartextTraffic') == 'false', 'Unsafe AAB manifest flags')
        signature_proof = json.loads(run([args.java, Path(__file__).with_name('VerifyJar510.java'), args.package, CERTIFICATE]))
        need(signature_proof.get('ok') is True, 'AAB signature verification failed')
    provenance(args)
    need(sha(args.package) == package_sha, 'Package changed during verification')
    proof = {'format': RELEASE, 'ok': True, 'applicationId': 'com.alhumairi.schoolmanagement', 'versionCode': RELEASE,
             'versionName': VERSION, 'sourceCommit': args.source_commit, 'package': str(args.package),
             'bytes': args.package.stat().st_size, 'sha256': package_sha, 'certificateSha256': CERTIFICATE,
             'rawAssetsVerified': len(raw), 'restoredAssets': sorted(OMITTED), 'compiledPayloadPreserved': True,
             'originalCompiledPayloadEntries': len(before), 'dexFiles': len(dex), **native_proof,
             'signatures': signature_proof, 'minSdk': 24, 'targetSdk': 36, 'debuggable': False,
             'allowBackup': False, 'usesCleartextTraffic': False, 'physicalPhoneTested': False,
             'googlePlayUploaded': False, 'signingKeyAccessedByVerifier': False}
    json_new(args.report, proof)
    print(json.dumps({k: v for k, v in proof.items() if k not in ('restoredAssets', 'assemblyStores')}))


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    sub = parser.add_subparsers(dest='command', required=True)
    for command in ('complete', 'verify'):
        p = sub.add_parser(command)
        for name in ('source', 'source-manifest', 'cloud-package', 'build-report', 'report'):
            p.add_argument('--' + name, type=Path, required=True)
        p.add_argument('--source-commit', required=True)
        p.add_argument('--output' if command == 'complete' else '--package', type=Path, required=True)
        if command == 'verify':
            for tool in ('aapt', 'apksigner', 'zipalign', 'java', 'bundletool'):
                p.add_argument('--' + tool, type=Path)
    args = parser.parse_args()
    for key, value in vars(args).items():
        if isinstance(value, Path): setattr(args, key, safe(value))
    {'complete': complete, 'verify': verify}[args.command](args)


if __name__ == '__main__':
    main()
