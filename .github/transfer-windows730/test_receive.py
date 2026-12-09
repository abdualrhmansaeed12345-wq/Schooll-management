import base64
import copy
import hashlib
import importlib.util
import json
import os
from pathlib import Path
import tempfile
import unittest
from unittest.mock import patch
import urllib.request
from cryptography.hazmat.primitives import hashes, serialization
from cryptography.hazmat.primitives.asymmetric import padding, rsa
from cryptography.hazmat.primitives.ciphers.aead import AESGCM


class ReceiverTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.env = dict(RUNNER_TEMP=self.temp.name, GITHUB_RUN_ID='123', GITHUB_RUN_ATTEMPT='1',
                        GITHUB_SHA='a' * 40, GITHUB_REPOSITORY='abdu2053lrahman-a11y/School-managment',
                        GITHUB_REF='refs/heads/transfer/730-windows-base', GITHUB_ACTIONS='true',
                        RUNNER_ENVIRONMENT='github-hosted', RUNNER_OS='Linux')
        self.environment = patch.dict(os.environ, self.env)
        self.environment.start()
        spec = importlib.util.spec_from_file_location('windows730_receiver_tested', Path(__file__).with_name('receive.py'))
        self.api = importlib.util.module_from_spec(spec)
        spec.loader.exec_module(self.api)
        self.key = rsa.generate_private_key(public_exponent=65537, key_size=3072)
        public = self.key.public_key().public_bytes(serialization.Encoding.PEM, serialization.PublicFormat.SubjectPublicKeyInfo)
        self.receiver = {'publicKeySha256': hashlib.sha256(public).hexdigest()}
        self.identity = dict(format=1, repository=self.api.REPO, runId='123', runAttempt='1', sourceCommit='a' * 40,
                             receiverKeySha256=self.receiver['publicKeySha256'])
        self.payload = dict(self.identity, artifacts=[dict(artifactId=int(i), archiveSha256=p[0], archiveBytes=p[1],
                             url='https://sdmntprpolandcentral.oaiusercontent.com/fixture') for i, p in self.api.ARCHIVES.items()])

    def tearDown(self):
        self.environment.stop()
        self.temp.cleanup()

    def envelope(self, payload):
        key, nonce = os.urandom(32), os.urandom(12)
        aad = (self.api.REPO + ':123:1:' + self.receiver['publicKeySha256']).encode()
        encrypted = self.key.public_key().encrypt(key, padding.OAEP(mgf=padding.MGF1(hashes.SHA256()), algorithm=hashes.SHA256(), label=None))
        return dict(self.identity, encryptedKey=base64.b64encode(encrypted).decode(), nonce=base64.b64encode(nonce).decode(),
                    ciphertext=base64.b64encode(AESGCM(key).encrypt(nonce, json.dumps(payload).encode(), aad)).decode())

    def test_real_envelope_crypto_accepts_only_current_identity_and_fixed_artifacts(self):
        self.assertEqual(self.api.decrypt_request(self.envelope(self.payload), self.receiver, self.key), self.payload)
        for field, value in [('repository', 'someone/else'), ('runId', '124'), ('runAttempt', '2'),
                             ('sourceCommit', 'b' * 40), ('receiverKeySha256', '0' * 64)]:
            with self.subTest(field=field):
                envelope = self.envelope(self.payload)
                envelope[field] = value
                with self.assertRaises(ValueError): self.api.decrypt_request(envelope, self.receiver, self.key)
                payload = copy.deepcopy(self.payload)
                payload[field] = value
                with self.assertRaises(ValueError): self.api.decrypt_request(self.envelope(payload), self.receiver, self.key)

    def test_payload_refuses_missing_duplicate_or_changed_parts(self):
        for kind in ('missing', 'duplicate', 'sha', 'bytes'):
            payload = copy.deepcopy(self.payload)
            if kind == 'missing': payload['artifacts'].pop()
            if kind == 'duplicate': payload['artifacts'][1] = payload['artifacts'][0]
            if kind == 'sha': payload['artifacts'][0]['archiveSha256'] = '0' * 64
            if kind == 'bytes': payload['artifacts'][0]['archiveBytes'] += 1
            with self.subTest(kind=kind), self.assertRaises(ValueError): self.api.checked_payload(payload, self.receiver)

    def test_hosts_auth_ports_and_redirects_are_restricted(self):
        for host in ('sdmntprpolandcentral.oaiusercontent.com', 'oaisdmntprtest.blob.core.windows.net',
                     'oaisdsorprtest.blob.core.windows.net', 'oaisdmntprtestaws.s3.us-east-1.amazonaws.com'):
            self.assertEqual(self.api.validated_url('https://' + host + '/x?grant=test'), 'https://' + host + '/x?grant=test')
        for url in ('http://sdmntprpolandcentral.oaiusercontent.com/x', 'https://127.0.0.1/x',
                    'https://sdmntprx.oaiusercontent.com.evil.example/x', 'https://user:secret@sdmntprx.oaiusercontent.com/x',
                    'https://sdmntprx.oaiusercontent.com:444/x', 'https://sdmntprx.oaiusercontent.com/x#fragment',
                    'https://sdmntprx.oaiusercontent.com/\\evil', 'https://other.blob.core.windows.net/x'):
            with self.subTest(url=url), self.assertRaises(ValueError): self.api.validated_url(url)
        with self.assertRaises(ValueError):
            self.api.ApprovedRedirect().redirect_request(urllib.request.Request(self.payload['artifacts'][0]['url']),
                                                        None, 302, 'Found', {}, 'https://evil.example/x')

    def test_manifest_requires_exact_two_part_names_sizes_and_hashes(self):
        for arch, (sha, size, _) in self.api.EXPECTED.items():
            manifest = dict(architecture=arch, sha256=sha, size=size, originalRun=47447804862,
                            sourceCommit='d950a88e7e284ca7fa5d955a75bd77a3516f2adc', orderedParts=copy.deepcopy(self.api.PARTS[arch]))
            self.api.checked_manifest(manifest, arch)
            for kind in ('path', 'count', 'order', 'sha', 'bytes'):
                changed = copy.deepcopy(manifest)
                if kind == 'path': changed['orderedParts'][0]['filename'] = '../../escape'
                if kind == 'count': changed['orderedParts'].pop()
                if kind == 'order': changed['orderedParts'].reverse()
                if kind == 'sha': changed['orderedParts'][0]['sha256'] = '0' * 64
                if kind == 'bytes': changed['orderedParts'][0]['size'] += 1
                with self.subTest(arch=arch, kind=kind), self.assertRaises(ValueError): self.api.checked_manifest(changed, arch)

    def test_runner_context_refuses_other_repository_branch_and_host(self):
        self.api.context()
        for name, value in [('GITHUB_REPOSITORY', 'other/repository'), ('GITHUB_REF', 'refs/heads/main'),
                            ('RUNNER_ENVIRONMENT', 'self-hosted'), ('RUNNER_OS', 'Windows')]:
            with self.subTest(name=name), patch.dict(os.environ, {name: value}), self.assertRaises(ValueError):
                self.api.context()


if __name__ == '__main__':
    unittest.main()
