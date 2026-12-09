"""Exercise transport identity and immutable pins without network or owner keys."""
import base64
import copy
import hashlib
import importlib.util
import json
import os
from pathlib import Path
import unittest
import zipfile
from cryptography.hazmat.primitives import hashes, serialization
from cryptography.hazmat.primitives.asymmetric import padding, rsa
from cryptography.hazmat.primitives.ciphers.aead import AESGCM

spec = importlib.util.spec_from_file_location('prerequisites732', Path(__file__).with_name('receive.py'))
receiver = importlib.util.module_from_spec(spec)
spec.loader.exec_module(receiver)


class Transfer732(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        # This is an ephemeral transport fixture, never an application signing key.
        cls.key = rsa.generate_private_key(public_exponent=65537, key_size=3072)
        public = cls.key.public_key().public_bytes(serialization.Encoding.PEM,
                                                   serialization.PublicFormat.SubjectPublicKeyInfo)
        cls.public = {'publicKeySha256': hashlib.sha256(public).hexdigest()}
        receiver.RUN, receiver.ATTEMPT, receiver.COMMIT = '900001', '1', 'a' * 40

    def setUp(self):
        self.identity = {'format': 1, 'repository': receiver.REPO, 'runId': receiver.RUN,
                         'runAttempt': receiver.ATTEMPT, 'sourceCommit': receiver.COMMIT,
                         'receiverKeySha256': self.public['publicKeySha256']}
        self.payload = {**self.identity, 'artifacts': [
            {key: row[key] for key in ('artifactId', 'archiveSha256', 'archiveBytes')}
            | {'url': 'https://sdmntpr-test.oaiusercontent.com/synthetic-only'}
            for row in receiver.PINS['artifacts']]}

    def encrypted(self):
        transport, nonce = os.urandom(32), os.urandom(12)
        aad = (receiver.REPO + ':' + receiver.RUN + ':' + receiver.ATTEMPT + ':'
               + self.public['publicKeySha256']).encode()
        encrypted = self.key.public_key().encrypt(transport, padding.OAEP(
            mgf=padding.MGF1(hashes.SHA256()), algorithm=hashes.SHA256(), label=None))
        cipher = AESGCM(transport).encrypt(nonce, json.dumps(self.payload).encode(), aad)
        return {**self.identity, **{key: base64.b64encode(value).decode() for key, value in
                 (('encryptedKey', encrypted), ('nonce', nonce), ('ciphertext', cipher))}}

    def test_existing_transport_roundtrip_keeps_all_five_exact_archive_pins(self):
        self.assertEqual(receiver.decrypt_request(self.encrypted(), self.public, self.key), self.payload)
        self.assertEqual(len(self.payload['artifacts']), 5)

    def test_other_run_attempt_commit_repository_and_receiver_are_rejected(self):
        envelope = self.encrypted()
        for field, value in (('repository', 'another/repository'), ('runId', '900002'),
                             ('runAttempt', '2'), ('sourceCommit', 'b' * 40),
                             ('receiverKeySha256', '0' * 64)):
            with self.subTest(field=field), self.assertRaises(ValueError):
                receiver.decrypt_request({**envelope, field: value}, self.public, self.key)

    def test_ciphertext_modification_is_rejected(self):
        envelope = self.encrypted()
        cipher = base64.b64decode(envelope['ciphertext'])
        envelope['ciphertext'] = base64.b64encode(cipher[:-1] + bytes([cipher[-1] ^ 1])).decode()
        with self.assertRaises(Exception):
            receiver.decrypt_request(envelope, self.public, self.key)

    def test_replaced_missing_or_duplicated_archives_and_plaintext_metadata_are_rejected(self):
        for field, value in (('artifactId', 1), ('archiveSha256', '0' * 64),
                             ('archiveBytes', 1), ('url', 'https://evil.example/file')):
            bad = copy.deepcopy(self.payload)
            bad['artifacts'][0][field] = value
            with self.subTest(field=field), self.assertRaises(ValueError):
                receiver.checked_payload(bad, self.public)
        for kind in ('missing', 'duplicate', 'extra-field'):
            bad = copy.deepcopy(self.payload)
            if kind == 'missing': bad['artifacts'].pop()
            if kind == 'duplicate': bad['artifacts'][1] = bad['artifacts'][0]
            if kind == 'extra-field': bad['artifacts'][0]['password'] = 'forbidden-test-field'
            with self.subTest(kind=kind), self.assertRaises(ValueError):
                receiver.checked_payload(bad, self.public)

    def test_transport_url_keeps_existing_approved_host_and_authority_boundary(self):
        for url in ('http://sdmntpr-test.oaiusercontent.com/x', 'https://127.0.0.1/x',
                    ' https://sdmntpr-test.oaiusercontent.com/x',
                    'https://user:secret@sdmntpr-test.oaiusercontent.com/x',
                    'https://sdmntpr-test.oaiusercontent.com:444/x',
                    'https://sdmntpr-test.oaiusercontent.com/x#fragment'):
            with self.subTest(url=url), self.assertRaises(ValueError):
                receiver.validated_url(url)

    def test_original722_manifest_and_order_cannot_change(self):
        pin = receiver.PINS['windows722']
        manifest = {'architecture': 'x64', 'sha256': pin['sha256'], 'sourceCommit': pin['sourceCommit'],
                    'originalRun': pin['sourceRun'], 'size': pin['bytes'], 'orderedParts': pin['orderedParts']}
        self.assertEqual(receiver.checked_windows_manifest(manifest, 'windows722'),
                         (pin['orderedParts'], pin['bytes']))
        for key, value in (('architecture', 'x86'), ('sha256', '0' * 64), ('sourceCommit', '0' * 40),
                           ('originalRun', 1), ('orderedParts', list(reversed(pin['orderedParts'])))):
            with self.subTest(key=key), self.assertRaises(ValueError):
                receiver.checked_windows_manifest({**manifest, key: value}, 'windows722')

    def test_receipt_cannot_be_issued_before_all_three_prerequisites_are_verified(self):
        with self.assertRaises(ValueError):
            receiver.write_receipts('b' * 40, [])

    def test_original731_parts_inventory_keeps_the_manifest_and_only_the_pinned_part(self):
        part = 'SchoolSetup-731-x64.exe.part00'
        for stored in (part, 'Parts/' + part):
            rows = [zipfile.ZipInfo(stored), zipfile.ZipInfo('WINDOWS725_DELIVERY.json')]
            self.assertEqual(receiver.checked_windows_entries(rows, part, 'windows731'),
                             (stored, 'WINDOWS725_DELIVERY.json'))
            with self.assertRaises(ValueError):
                receiver.checked_windows_entries(rows + [zipfile.ZipInfo('extra.exe')], part, 'windows731')


if __name__ == '__main__':
    unittest.main()
