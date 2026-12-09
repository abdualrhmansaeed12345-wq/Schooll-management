#!/usr/bin/env python3
"""Verify the delivered full source snapshot without Git or school credentials."""
import argparse
import hashlib
import json
from pathlib import Path, PurePosixPath


def need(value, message):
    if not value:
        raise SystemExit(message)


def digest(data):
    return hashlib.sha256(data).hexdigest()


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--root', type=Path, default=Path(__file__).resolve().parent)
    parser.add_argument('--allow-build-output', action='store_true',
                        help='Allow only generated bin/obj/artifacts/cache files after a local build.')
    args = parser.parse_args()
    root = args.root.resolve()
    manifest = json.loads((root / 'SOURCE_CONTENTS512.json').read_text(encoding='utf-8'))
    need(manifest.get('release') == 512 and manifest.get('version') == '13.10.320',
         'Wrong source release.')
    files = manifest['files']
    aggregate = digest(json.dumps(files, sort_keys=True, separators=(',', ':')).encode())
    need(aggregate == manifest['contentsSha256'], 'Source contents manifest aggregate differs.')
    expected = {'SOURCE_CONTENTS512.json'}
    for item in files:
        relative = PurePosixPath(item['path'])
        need(not relative.is_absolute() and '..' not in relative.parts
             and '\\' not in item['path'] and item['path'] not in expected,
             'Unsafe or duplicate source path: ' + item['path'])
        expected.add(item['path'])
        path = root / str(relative)
        need(path.is_file() and not path.is_symlink(), 'Missing or linked source: ' + item['path'])
        data = path.read_bytes()
        need(len(data) == item['bytes'] and digest(data) == item['sha256'],
             'Source bytes changed: ' + item['path'])
    generated = {'bin', 'obj', 'artifacts', 'node_modules', '__pycache__', '.vs'}
    unexpected = []
    for path in root.rglob('*'):
        need(not path.is_symlink(), 'Linked entry is not part of the delivered source: ' + str(path))
        if not path.is_file():
            continue
        relative = path.relative_to(root).as_posix()
        if relative in expected:
            continue
        if args.allow_build_output and any(p.casefold() in generated for p in path.relative_to(root).parts):
            continue
        unexpected.append(relative)
    need(not unexpected, 'Unlisted files: ' + ', '.join(unexpected[:12]))
    print(json.dumps({'ok': True, 'release': 512, 'version': '13.10.320',
                      'sourceCommit': manifest['sourceCommit'], 'verifiedFiles': len(files),
                      'contentsSha256': aggregate, 'gitRequired': False}, indent=2))


if __name__ == '__main__':
    main()
