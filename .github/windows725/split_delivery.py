"""Bind Windows725 evidence and split only the exact successfully tested EXE."""
from __future__ import annotations

import argparse
import hashlib
import json
import os
from pathlib import Path

CHUNK_BYTES = 300 * 1024 * 1024
MAX_PARTS = 3


def digest(path: Path) -> str:
    with path.open('rb') as stream:
        return hashlib.file_digest(stream, 'sha256').hexdigest()


def split_exact(source: Path, folder: Path, chunk_size: int = CHUNK_BYTES) -> list[dict]:
    if folder.exists():
        raise ValueError('Use a new parts directory; existing delivery bytes must not be replaced.')
    if not 0 < source.stat().st_size <= MAX_PARTS * chunk_size:
        raise ValueError('Unexpected installer size; add explicit delivery parts before distributing.')
    folder.mkdir()
    before = digest(source)
    parts = []
    reconstructed = hashlib.sha256()
    with source.open('rb') as stream:
        while data := stream.read(chunk_size):
            name = f'{source.name}.part{len(parts):02d}'
            target = folder / name
            target.write_bytes(data)
            actual = digest(target)
            if actual != hashlib.sha256(data).hexdigest():
                raise ValueError('Written delivery part differs from the tested executable.')
            parts.append({'filename': name, 'bytes': len(data), 'sha256': actual})
    for part in parts:
        with (folder / part['filename']).open('rb') as stream:
            while data := stream.read(1024 * 1024):
                reconstructed.update(data)
    if reconstructed.hexdigest() != before or digest(source) != before:
        raise ValueError('Exact EXE reconstruction failed or the source changed during splitting.')
    return parts


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument('--directory', type=Path, required=True)
    parser.add_argument('--architecture', choices=['x64', 'x86'], required=True)
    parser.add_argument('--source', required=True)
    parser.add_argument('--application-tree', required=True)
    parser.add_argument('--run', required=True)
    args = parser.parse_args()
    config = json.loads((Path(__file__).resolve().parents[1] / 'school725/inputs.json').read_text())
    release = int(config['versionCode'])
    version = config['versionName']
    if args.application_tree != config['applicationTree'] or release < 723:
        raise ValueError('Reviewed release inputs do not match this package proof.')
    reports = args.directory / 'Reports'
    build = json.loads((reports / 'WINDOWS725_BUILD.json').read_text(encoding='utf-8-sig'))
    ui = json.loads((reports / 'DESKTOP725_UI.json').read_text(encoding='utf-8-sig'))
    compiled = json.loads((reports / 'COMPILED_COMPONENTS725.json').read_text(encoding='utf-8-sig'))
    package = json.loads((reports / 'FULL_PACKAGE_BUILD462.json').read_text(encoding='utf-8-sig'))
    for proof in [build, ui]:
        if not proof.get('completed') or not proof.get('cleanupPassed'):
            raise ValueError('Actual Windows build/upgrade/initial/cold UI checks have not passed.')
        if proof.get('release') != release or proof.get('applicationId') != 'com.alhumairi.schoolmanagement':
            raise ValueError('Proof application identity/version mismatch.')
        for key, value in [('sourceCommit', args.source), ('applicationTree', args.application_tree),
                           ('buildRun', args.run), ('architecture', args.architecture)]:
            if str(proof.get(key)) != value:
                raise ValueError(f'Proof source/run mismatch: {key}')
    if not build['checks'] or any(check.get('passed') is not True for check in build['checks']):
        raise ValueError('An actual build or preservation check failed.')
    if not all(build.get(key) is True for key in ['allComponentsRebuilt', 'actualWindowsInstall',
                                                 'actualPendingSchoolPreparation', 'actualBaselineToCurrentUpgrade']):
        raise ValueError('Full rebuild/install/upgrade evidence is missing.')
    if build.get('exactUnmanagedFilesPreserved', 0) < 5 or build.get('exactPrerequisiteAndSqlFilesPreserved', 0) < 5:
        raise ValueError('Byte preservation evidence is missing.')
    if release >= 731:
        if release == 731:
            from previous_inputs731 import resolve
        elif release == 732:
            from previous_inputs732 import resolve
        elif release == 734:
            from previous_inputs734 import resolve
        else:
            raise ValueError('Add a reviewed predecessor contract before delivering another release.')
        # Validate pinned source/run/names/hashes independently of the submitted
        # proof; changing both a proof and its config cannot select another EXE.
        resolve(config, args.architecture)
        previous = build.get('previousReleaseUpgrade') or {}
        pinned = config['windowsPreviousRelease']
        if (any(previous.get(key) != pinned.get(key) for key in ('release', 'run', 'sourceCommit', 'applicationTree'))
                or previous.get('architecture') != args.architecture
                or previous.get('installerSha256') != pinned.get(args.architecture, {}).get('sha256')
                or any(previous.get(key) is not True for key in ('passed', 'allComponentsUpdated', 'idempotent', 'serviceRemainsUnapproved'))
                or previous.get('exactUnmanagedFilesPreserved', 0) < 5):
            raise ValueError(f"The exact previously delivered{pinned['release']} upgrade and preservation proof is missing.")
    if compiled != build['compiledMetadata'] or compiled['sourceCommit'] != args.source:
        raise ValueError('Compiled metadata differs from the bound build proof.')
    if compiled.get('actualCompiledMetadataVerified') is not True or compiled.get('release') != release or compiled.get('displayVersion') != version:
        raise ValueError('Actual compiled725 metadata evidence is absent.')
    if compiled['client']['SchoolClientBuild'] != str(release) or compiled['client']['SchoolClientVersion'] != version:
        raise ValueError('Compiled client identity/version is not725.')
    if ui.get('clientSha256') != compiled['client']['sha256']:
        raise ValueError('Opened UI did not use the current compiled client.')
    phases = ui.get('phases', [])
    if [row.get('phase') for row in phases] != ['initial', 'cold']:
        raise ValueError('Initial and cold actual UI phases are required.')
    if any(not all(row.get(key) is True for key in ['passed', 'originalAdmissionControlReached',
                                                   'realSapp481Request', 'exactProcessPathMatched',
                                                   'normalCloseCompleted']) for row in phases):
        raise ValueError('Actual desktop admission/cold-close proof is incomplete.')
    if package.get('releaseNumber') != release or package.get('clientVersion') != version or not all(
        package.get(key) is True for key in ['prerequisitesRetained', 'sqlUnchanged', 'genericClient', 'noInstalledSchoolRead']
    ):
        raise ValueError('The complete-package provenance is not valid for725.')
    exe = args.directory / f'SchoolSetup-{release}-{args.architecture}.exe'
    sha = digest(exe)
    if sha != package.get('sha256') or package.get('baseInstallerSha256') != build.get('baseInstallerSha256'):
        raise ValueError('Delivered EXE differs from the exact verified full package or722 input.')
    parts = split_exact(exe, args.directory / 'Parts')
    if digest(exe) != sha:
        raise ValueError('The installer changed between package verification and exact-byte splitting.')
    report = {
        'format': 1, 'release': release, 'displayVersion': version, 'architecture': args.architecture,
        'sourceCommit': args.source, 'applicationTree': args.application_tree, 'buildRun': args.run,
        'applicationId': 'com.alhumairi.schoolmanagement', 'filename': exe.name,
        'bytes': exe.stat().st_size, 'sha256': sha, 'allComponentsRebuilt': True,
        'baseRun': build['baseRun'], 'baseInstallerSha256': build['baseInstallerSha256'],
        'compiledComponents': compiled, 'authenticode': build['candidateAuthenticode'],
        'prerequisitesAndSqlUnchanged': True, 'actualFreshInstall': True, 'actualBaselineToCurrentUpgrade': True,
        'actualDesktopInitialAndColdAdmission': True, 'actualApprovedServiceStart': False,
        'previousReleaseUpgrade': build.get('previousReleaseUpgrade'),
        'actualAuthenticatedSchoolEdit': False, 'largeWindowsSchoolCapacityTest': False,
        'orderedParts': parts, 'reconstructionVerified': True, 'executableBytesChangedBySplitting': False,
        'proofFiles': [{'filename': path.name, 'sha256': digest(path)} for path in [
            reports / 'WINDOWS725_BUILD.json', reports / 'DESKTOP725_UI.json',
            reports / 'COMPILED_COMPONENTS725.json', reports / 'FULL_PACKAGE_BUILD462.json']],
        'limitations': build['limitations'],
    }
    (args.directory / 'WINDOWS725_DELIVERY.json').write_text(json.dumps(report, indent=2) + '\n', encoding='utf-8')
    (args.directory / 'SHA256SUMS.txt').write_text(sha + '  ' + exe.name + '\n', encoding='ascii')
    if os.environ.get('GITHUB_OUTPUT'):
        with open(os.environ['GITHUB_OUTPUT'], 'a', encoding='utf-8') as stream:
            stream.write(f'part01={str(len(parts) > 1).lower()}\npart02={str(len(parts) > 2).lower()}\n')
    print(json.dumps({'filename': exe.name, 'bytes': exe.stat().st_size, 'sha256': sha,
                      'parts': len(parts), 'allRequiredWindowsChecksPassed': True}))


if __name__ == '__main__':
    main()
