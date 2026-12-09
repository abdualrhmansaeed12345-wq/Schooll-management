"""Bounded, redacted observation before the unchanged manager identity guard.

This reads only already-expanded JSON and already-recorded digests. It never
opens a database, changes application data, or decides whether identity passes.
Diagnostic failures must not replace the original harness assertion.
"""
from __future__ import annotations

import hashlib
import json
from pathlib import Path
import re


MAX_USERS = 4096
MAX_MATCHES = 8
MAX_FIELD_CHARACTERS = 4096
MAX_FIELD_BYTES = 16384
MAX_OUTPUT_BYTES = 16384
EXPECTED_ID = 'MANAGER724'
EXPECTED_ROLE = 'admin'
PHASES = ('initial', 'edited', 'final')
STAGES = ('first-download-ui-and-save-ack-complete', 'editing-school-through-production-ui',
          'verifying-all-downloaded-document-bytes')
MISSING = object()


def value_type732(value):
    if value is MISSING:
        return 'missing'
    return {type(None): 'null', bool: 'boolean', str: 'string', int: 'integer', float: 'number',
            list: 'array', dict: 'object'}.get(type(value), 'other')


def field_fingerprint732(value):
    """Never coerce a complex value or stringify an exception/identity."""
    result = {'type': value_type732(value), 'sha256': None, 'omission': None}
    if type(value) is not str:
        result['omission'] = 'not-an-exact-string'
    elif len(value) > MAX_FIELD_CHARACTERS:
        result['omission'] = 'string-character-limit'
    else:
        try:
            encoded = value.encode('utf-8')
        except UnicodeEncodeError:
            result['omission'] = 'invalid-unicode'
        else:
            if len(encoded) > MAX_FIELD_BYTES:
                result['omission'] = 'string-byte-limit'
            else:
                result['sha256'] = hashlib.sha256(encoded).hexdigest()
    return result


def digest732(value):
    return value if type(value) is str and re.fullmatch(r'[a-f0-9]{64}', value) else None


def copied_digest732(copied, suffix):
    row = copied.get(suffix) if type(copied) is dict else None
    digest = digest732(row.get('sha256')) if type(row) is dict else None
    size = row.get('bytes') if type(row) is dict else None
    if type(size) is not int or not 0 <= size <= 2**63 - 1:
        size = None
    return {'available': digest is not None, 'sha256': digest, 'bytes': size}


def manager_identity732(data, expected_username, *, phase, stage, payload_sha256, copied_sqlite):
    """Return only this explicit whitelist; input objects remain untouched."""
    phase = phase if type(phase) is str and phase in PHASES else 'unknown'
    stage = stage if type(stage) is str and stage in STAGES else 'unknown'
    users = data.get('users', MISSING) if type(data) is dict else MISSING
    array = type(users) is list
    count = len(users) if array else None
    inspected = min(count, MAX_USERS) if array else 0
    expected = field_fingerprint732(expected_username)
    username_known = expected['sha256'] is not None
    result = {'format': 1, 'diagnosticOnly': True, 'available': True,
              'phase': phase, 'stage': stage,
              'snapshotPayloadSha256': digest732(payload_sha256),
              'copiedSqlite': {'base': copied_digest732(copied_sqlite, ''),
                               'wal': copied_digest732(copied_sqlite, '-wal')},
              'usersContainerType': value_type732(users), 'usersCount': count,
              'usersInspected': inspected, 'countsCoverAllUsers': array and inspected == count,
              'scanTruncated': array and inspected < count,
              'nonObjectRowsInspected': 0,
              'expectedIdSha256': hashlib.sha256(EXPECTED_ID.encode()).hexdigest(),
              'expectedUsername': expected,
              'expectedRoleSha256': hashlib.sha256(EXPECTED_ROLE.encode()).hexdigest(),
              'expectedIdMatchCount': 0 if array else None,
              'expectedUsernameMatchCount': 0 if array and username_known else None,
              'selectedMatchCount': 0, 'selectedMatchesTruncated': False, 'matches': [],
              'applicationStateModified': False, 'rawIdentityValuesIncluded': False}
    for index in range(inspected):
        row = users[index]
        if type(row) is not dict:
            result['nonObjectRowsInspected'] += 1
            continue
        identity, username, role = (row.get(key, MISSING) for key in ('id', 'username', 'role'))
        id_matches = type(identity) is str and identity == EXPECTED_ID
        username_matches = username_known and type(username) is str and username == expected_username
        if id_matches:
            result['expectedIdMatchCount'] += 1
        if username_matches:
            result['expectedUsernameMatchCount'] += 1
        if not (id_matches or username_matches):
            continue
        result['selectedMatchCount'] += 1
        if len(result['matches']) == MAX_MATCHES:
            result['selectedMatchesTruncated'] = True
            continue
        admin = row.get('isFullAdmin', MISSING)
        result['matches'].append({
            'index': index,
            'fields': {key: field_fingerprint732(value)
                       for key, value in (('id', identity), ('username', username), ('role', role))},
            'idMatches': id_matches, 'usernameMatches': username_matches,
            'roleMatches': type(role) is str and role == EXPECTED_ROLE,
            'isFullAdminType': value_type732(admin), 'isFullAdmin': admin if type(admin) is bool else None})
    return result


def write_manager_identity732(proof_dir, data, expected_username, *, phase, stage,
                              payload_sha256, copied_sqlite):
    """Best-effort evidence only; the original guard always retains control."""
    phase = phase if type(phase) is str and phase in PHASES else 'unknown'
    stage = stage if type(stage) is str and stage in STAGES else 'unknown'
    try:
        result = manager_identity732(data, expected_username, phase=phase, stage=stage,
                                     payload_sha256=payload_sha256, copied_sqlite=copied_sqlite)
        encoded = json.dumps(result, sort_keys=True, ensure_ascii=True).encode('ascii') + b'\n'
        if len(encoded) > MAX_OUTPUT_BYTES:
            raise ValueError('Diagnostic output exceeded its fixed limit.')
        path = Path(proof_dir) / ('MANAGER_IDENTITY732-' + phase + '.json')
        path.write_bytes(encoded)
        return result
    except Exception as error:
        # Fixed class names only: neither error text nor arbitrary subclass
        # names (which can themselves contain data) enter public evidence.
        error_class = next((name for kind, name in ((OSError, 'OSError'), (MemoryError, 'MemoryError'),
                            (ValueError, 'ValueError'), (TypeError, 'TypeError')) if isinstance(error, kind)), 'Exception')
        result = {'format': 1, 'diagnosticOnly': True, 'available': False, 'phase': phase, 'stage': stage,
                  'diagnosticErrorClass': error_class, 'rawIdentityValuesIncluded': False}
        try:
            encoded = json.dumps(result, sort_keys=True, ensure_ascii=True).encode('ascii') + b'\n'
            (Path(proof_dir) / ('MANAGER_IDENTITY732-' + phase + '.json')).write_bytes(encoded)
        except Exception:
            # Even an unwritable proof directory cannot replace the original
            # identity assertion. This fallback contains fixed labels only.
            try:
                print(json.dumps(result, sort_keys=True, ensure_ascii=True), flush=True)
            except Exception:
                pass
        return result
