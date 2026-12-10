"""737 target adapter around the unchanged, pinned recovered734 carrier verifier.

The source receipt and transport identity remain735-era evidence of734 bytes.
Neither historical Windows acceptance nor a735 upgrade is claimed by this adapter.
"""
from __future__ import annotations
import argparse
import json
import os
from pathlib import Path
import sys

HERE = Path(__file__).resolve().parent
sys.path.append(str(HERE.parent / 'windows735'))
import carrier735 as ORIGINAL
from carrier735 import (ROOT, REPOSITORY, REPOSITORY_ID, APPLICATION_ID, NAME, BYTES,
    SHA256, MANIFEST_BYTES, MANIFEST_SHA256, ENTRY_COUNT, PAYLOAD_BYTES, HISTORY_NAME,
    HISTORY_BYTES, HISTORY_SHA256, RECEIPT_NAME, ROUTE, TRANSFER_BRANCH,
    TRANSFER_WORKFLOW, PIN_PATH, ORIGIN, RELEASE, HONEST_FLAGS, need, exact, digest,
    unique_json, regular, checked_transfer_pin, checked_metadata, checked_receipt,
    checked_history, verify_exe_and_history, read_pin)

APPLICATION_TREE = 'f7b7d181ceb4e486ec6125ca359629f74ca8d8cf'
OWNER_CERTIFICATE = '99e0116fbd587dff38008c65fa9a52c388319980169e3e107fecb2b8f47264dc'
PROOF_TYPE = 'windows737-from-verified734-carrier-v1'


def checked_config(config, architecture='x64'):
    exact(config.get('repository'), REPOSITORY, 'build repository')
    exact(config.get('applicationId'), APPLICATION_ID, 'original application identity')
    exact(config.get('ownerCertificateSha256'), OWNER_CERTIFICATE, 'original owner certificate')
    exact(config.get('versionCode'), 737, 'target release')
    exact(config.get('versionName'), '13.10.545', 'target version')
    exact(config.get('applicationTree'), APPLICATION_TREE, 'frozen737 application tree')
    exact(architecture, 'x64', 'requested architecture')
    return config


def target_proof(value):
    exact(value.get('proofType'), 'windows735-from-verified734-carrier-v1', 'frozen carrier verifier type')
    exact(value.get('release735Accepted'), False, 'no inherited735 acceptance')
    return {**value, 'proofType': PROOF_TYPE, 'release737Accepted': False,
            'original735UpgradeRetested': False}


def verify_local(directory, pin):
    return target_proof(ORIGINAL.verify_local(directory, pin))


def retrieve(pin, directory):
    return target_proof(ORIGINAL.retrieve(pin, directory))


def main():
    parser=argparse.ArgumentParser()
    parser.add_argument('command', choices=['retrieve', 'verify-local'])
    parser.add_argument('--directory', type=Path)
    parser.add_argument('--output', type=Path)
    args=parser.parse_args()
    checked_config(unique_json((ROOT/'.github/school725/inputs.json').read_bytes()))
    pin=read_pin()
    directory=args.directory or Path(os.environ['RUNNER_TEMP'])/'windows737-carrier'
    proof=retrieve(pin,directory) if args.command=='retrieve' else verify_local(directory,pin)
    if args.output:
        need(not args.output.exists(), 'Existing carrier proof must not be replaced')
        args.output.write_text(json.dumps(proof,indent=2)+'\n',encoding='utf-8')
    print(json.dumps(proof))


if __name__=='__main__':main()
