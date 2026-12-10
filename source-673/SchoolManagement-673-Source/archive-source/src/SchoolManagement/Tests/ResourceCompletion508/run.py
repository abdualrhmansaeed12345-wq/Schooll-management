#!/usr/bin/env python3
"""Compile and execute a synthetic client with the actual Windows asset loader.

No installed school, production identity, signing key or original HTML is read.
"""
import argparse
import hashlib
import json
import os
from pathlib import Path
import shutil
import struct
import subprocess


def sha(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--dotnet', type=Path, required=True)
    parser.add_argument('--tool', type=Path, required=True)
    parser.add_argument('--output', type=Path, required=True)
    args = parser.parse_args()
    root = Path(__file__).resolve().parents[2]
    area = args.output.absolute()
    area.mkdir(parents=True, exist_ok=False)
    env = dict(os.environ, DOTNET_ROOT=str(args.dotnet.parent), DOTNET_CLI_HOME=str(args.dotnet.parent.parent/'dotnet-cli'))
    env.update(DOTNET_CLI_TELEMETRY_OPTOUT='1', DOTNET_SKIP_FIRST_TIME_EXPERIENCE='1')
    checks = []

    def run(arguments, expected=0):
        process = subprocess.run([str(args.dotnet), *map(str, arguments)], env=env, stdout=subprocess.PIPE, stderr=subprocess.PIPE, text=True, timeout=180)
        if process.returncode != expected:
            raise AssertionError(f'Unexpected exit {process.returncode}: {process.stdout[-2500:]} {process.stderr[-2500:]}')
        return process

    def check(name, condition):
        assert condition, name
        checks.append({'name': name, 'passed': True})

    run(['build', root/'Tests/ResourceCompletion508/Fixture508.csproj', '-c', 'Release', '-o', area/'before', '-p:UseSharedCompilation=false', '--disable-build-servers', '--nologo'])
    before = area/'before/SchoolManagement.Mobile.dll'
    before_hash = sha(before)
    first = json.loads(run([before]).stdout)
    check('actual unchanged Windows loader rejects omitted UI resource', first['index'] == 'missing' and first['layout'] == 'missing')
    original_text = '<html>synthetic fixture508 only</html>\n'
    layout_text = 'const syntheticLayout508 = true;\n'
    files = [('SchoolEmbedded/index.html', 'index.html', original_text), ('SchoolEmbedded/layouts\\primary.js', 'layout.js', layout_text)]
    rows = []
    for name, filename, text in files:
        file = area/filename
        file.write_text(text)
        rows.append({'name': name, 'source': str(file), 'sha256': sha(file), 'bytes': file.stat().st_size})
    manifest = {'format': 1, 'assemblyName': 'SchoolManagement.Mobile', 'resources': rows}
    manifest_path = area/'manifest.json'
    manifest_path.write_text(json.dumps(manifest))
    shutil.copytree(area/'before', area/'after')
    completed = area/'after/SchoolManagement.Mobile.dll'
    completed.unlink()
    run([args.tool, before, manifest_path, completed, area/'RESTORE.json'])
    after = json.loads(run([completed]).stdout)
    proof = json.loads((area/'RESTORE.json').read_text())
    check('actual Windows loader reads restored exact HTML', after['index'] == original_text)
    check('actual Windows loader reads original backslash resource names', after['layout'] == layout_text)
    check('existing embedded resource stays identical', after['unchanged'] == first['unchanged'])
    check('branches generics async iterator RVA data exception filter event unmanaged function pointer explicit layout and nested arrays still execute identically', after['calculation'] == first['calculation'] and after['label'] == first['label'])
    check('full compiled metadata and IL semantic fingerprint preserved', proof['compiledCodeAndMetadataPreserved'] and proof['moduleMvidPreserved'])
    check('parsed Win32 resource payloads and directory metadata stay identical across relocation', proof['nativeWin32ResourcePayloadsPreserved'] and proof['unsupportedNativeCorDirectoriesAbsent'])
    check('input compiled assembly was not mutated', sha(before) == before_hash)

    def denied(name, data, source=before):
        path = area/(name+'.json')
        path.write_text(json.dumps(data))
        output = area/(name+'.dll')
        report = area/(name+'-report.json')
        result = run([args.tool, source, path, output, report], expected=1)
        check(name, not output.exists() and not report.exists() and json.loads(result.stderr)['ok'] is False)

    bad = json.loads(json.dumps(manifest)); bad['resources'][0]['sha256'] = '0'*64
    denied('wrong source hash refuses any completed output', bad)
    bad = json.loads(json.dumps(manifest)); bad['resources'].append(dict(rows[0]))
    denied('duplicate resource refuses any completed output', bad)
    bad = json.loads(json.dumps(manifest)); bad['resources'][0]['name'] = 'SchoolPackaged/school-connection.public.json'
    denied('per-school descriptor cannot be inserted by this tool', bad)
    denied('existing resource cannot be silently replaced', manifest, completed)

    # Corrupt only header claims in the synthetic PE. Each must be rejected
    # before Cecil reads native data or creates a completed candidate.
    image = before.read_bytes()
    pe = struct.unpack_from('<I', image, 0x3c)[0]
    optional = pe + 24
    magic = struct.unpack_from('<H', image, optional)[0]
    assert magic in (0x10b, 0x20b)
    directories = optional + (112 if magic == 0x20b else 96)
    section_count = struct.unpack_from('<H', image, pe+6)[0]
    sections = optional + struct.unpack_from('<H', image, pe+20)[0]

    def file_offset(rva):
        for index in range(section_count):
            virtual_size, address, raw_size, position = struct.unpack_from('<IIII', image, sections + 40*index + 8)
            if address <= rva < address+max(virtual_size, raw_size):
                return position+rva-address
        raise AssertionError('synthetic RVA outside image')

    cor_rva = struct.unpack_from('<I', image, directories+14*8)[0]
    cor = file_offset(cor_rva)

    def denied_image(name, offset, values, format='<II'):
        candidate = bytearray(image)
        struct.pack_into(format, candidate, offset, *values)
        path = area/(name+'-input.dll')
        path.write_bytes(candidate)
        expected_hash = sha(path)
        denied(name, manifest, path)
        assert sha(path) == expected_hash

    denied_image('claimed ReadyToRun header refuses completion', cor+64, (cor_rva, 4))
    flags = struct.unpack_from('<I', image, cor+16)[0]
    denied_image('claimed strong-name signature refuses completion', cor+16, (flags|8,), '<I')
    denied_image('native entry point refuses completion', cor+16, (flags|16,), '<I')
    for label, relative in [('code-manager',40),('vtable-fixups',48),('export-address-jumps',56)]:
        denied_image('native '+label+' directory refuses completion', cor+relative, (cor_rva,4))
    denied_image('nonzero native COR address with zero size is not ignored', cor+48, (cor_rva,0))
    resource_rva, resource_size = struct.unpack_from('<II', image, directories+2*8)
    assert resource_rva and resource_size
    resource = file_offset(resource_rva)
    denied_image('cyclic Win32 resource tree refuses completion', resource+20, (0x80000000,), '<I')
    check('all rejection paths preserve source assembly and original resource bytes', sha(before) == before_hash and (area/'index.html').read_text() == original_text)
    report = {'format': 1, 'release': 508, 'syntheticOnly': True, 'productionTouched': False, 'physicalWindowsAppLaunched': False, 'actualWindowsAssetLoaderExecuted': True, 'passed': len(checks), 'failures': [], 'checks': checks, 'compiledToolSha256': sha(args.tool)}
    (area/'RESOURCE_COMPLETION508.json').write_text(json.dumps(report, indent=2)+'\n')
    print(json.dumps({k: v for k, v in report.items() if k != 'checks'}))


if __name__ == '__main__':
    main()
