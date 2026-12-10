#!/usr/bin/env python3
"""Extend only the synthetic HTTP actor fixture; preserve every original gate."""
from __future__ import annotations
import hashlib
import json
from pathlib import Path
import sys

sys.dont_write_bytecode = True
HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parent / 'school725'))
from verify_inputs import ROOT, read_inputs


def replace_once(text, old, new):
    if text.count(old) != 1:
        raise ValueError('The original HTTP510 fixture contract changed; review the 737 actor adapter.')
    return text.replace(old, new)


def adapted_source(app):
    original = Path(app) / 'Tests/RegistrationSync510/http510.py'
    text = original.read_text(encoding='utf-8')
    before_sha = hashlib.sha256(text.encode()).hexdigest()
    marker = "            if case.get('guardianDecisions'):\n"
    text = replace_once(text, marker,
        "            scoped_user737 = None\n"
        "            if case.get('actorId737'):\n"
        "                scoped_user737 = next(u for u in snapshot['users'] if u.get('id') == case['actorId737'])\n"
        "                check(name+' actual stored restricted actor fixture', scoped_user737 is not user and scoped_user737.get('role') == 'accountant' and scoped_user737.get('isFullAdmin') is False and scoped_user737.get('roleTemplateScope',{}).get('branchIds') == ['BR1'])\n"
        "                scoped_user737.update(passwordSalt=salt,passwordHash=password_hash,passwordAlgorithm='pbkdf2-sha256',mustChangePassword=False,passwordChangedAt='2026-11-01T00:00:00Z')\n"
        + marker)
    marker = "            request = {**auth,'action':'sync_push','operations':operations}\n"
    text = replace_once(text, marker,
        "            submit_auth737 = auth\n"
        "            if scoped_user737 is not None:\n"
        "                admitted_status737, admitted737 = api(enabled,{**auth,'action':'pull'})\n"
        "                check(name+' administrator prepares only the owned synthetic device', admitted_status737 == 200 and admitted737.get('ok') is True)\n"
        "                submit_auth737 = {**auth,'username':scoped_user737['username']}\n"
        "                check(name+' submission authenticates as stored restricted actor', submit_auth737['username'] != auth['username'] and case['input']['actor']['id'] == scoped_user737['id'])\n"
        "            request = {**submit_auth737,'action':'sync_push','operations':operations}\n")
    compile(text, str(original), 'exec')
    return original, text, {'originalRunnerSha256': before_sha,
        'adaptedRunnerSha256': hashlib.sha256(text.encode()).hexdigest(),
        'existingHttpPostgresAckRetryProjectionAndRollbackChecksPreserved': True,
        'storedActorAuthentication': True, 'applicationOrServerSourceModified': False}


def argument(name):
    at = sys.argv.index(name)
    return Path(sys.argv[at + 1]).resolve()


def main():
    config, commit = read_inputs()
    if (config['versionCode'], config['versionName']) != (737, '13.10.545'):
        raise ValueError('The HTTP737 adapter only accepts the reviewed 737 source.')
    app = ROOT / config['applicationPath']
    if argument('--source') != app / 'ServerV2/SchoolManagement.SyncApi':
        raise ValueError('HTTP737 must exercise the exact committed server source.')
    cases_path = argument('--cases')
    fixture = json.loads(cases_path.read_text(encoding='utf-8'))
    if (fixture.get('format') != 'synthetic-registration-native510'
            or fixture.get('syntheticOnly') is not True or fixture.get('release737') is not True
            or not fixture.get('cases') or not any(case.get('actorId737') for case in fixture['cases'])):
        raise ValueError('The complete synthetic737 fixture, including the scoped actor, is required.')
    original, text, proof = adapted_source(app)
    proof.update(sourceCommit=commit, applicationTree=config['applicationTree'],
                 fixtureSha256=hashlib.sha256(cases_path.read_bytes()).hexdigest())
    namespace = {'__name__': 'school_http737_fixture', '__file__': str(original)}
    exec(compile(text, str(original), 'exec'), namespace)
    result = namespace['main']()
    proof['exitCode'] = result
    (argument('--output') / 'HTTP_WIRE737.json').write_text(json.dumps(proof, indent=2) + '\n', encoding='utf-8')
    return result


if __name__ == '__main__':
    raise SystemExit(main())
