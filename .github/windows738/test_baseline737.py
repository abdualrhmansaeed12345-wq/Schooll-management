"""Exercise the pinned interim737 boundary offline, without using real credentials."""
from pathlib import Path
import stat
import tempfile
import unittest
from unittest.mock import Mock, patch
import zipfile

import baseline737 as B

PIN = B.read_pin()


def metadata():
    repo = {'id': B.C.REPOSITORY_ID, 'full_name': B.C.REPOSITORY}
    run = dict(id=PIN['run'], run_attempt=1, head_branch=PIN['branch'], head_sha=PIN['sourceCommit'],
               path=PIN['workflow'], event='push', status='completed', conclusion='success',
               repository=repo.copy(), head_repository=repo.copy())
    origin = dict(id=run['id'], head_branch=run['head_branch'], head_sha=run['head_sha'],
                  repository_id=repo['id'], head_repository_id=repo['id'])
    item = dict(id=PIN['artifactId'], name=PIN['artifactName'], size_in_bytes=PIN['archiveBytes'],
                digest='sha256:' + PIN['archiveSha256'], expired=False, workflow_run=origin)
    return run, dict(total_count=1, artifacts=[item])


def members():
    rows = []
    for name, length in [(PIN['filename'], PIN['bytes']), (B.RECEIPT, PIN['receiptBytes']),
                         (B.SUMS, 90)]:
        row = zipfile.ZipInfo(name)
        row.file_size = length
        rows.append(row)
    return rows


def response(status, **headers):
    reply = Mock(status=status)
    reply.getheader.side_effect = headers.get
    return Mock(), Mock(), reply


class Baseline(unittest.TestCase):
    def test_only_exact_successful_run_and_full_artifact_are_admitted(self):
        B.checked_metadata(*metadata())
        self.assertEqual(PIN['run'], 48463562351)
        self.assertEqual(PIN['artifactId'], 16363826835)
        self.assertEqual(PIN['bytes'], 601838111)
        self.assertEqual(PIN['sha256'], '715d818da84e9997de12f5ce7c66b0717ee315a37d43edf7b054489e93e7ac3a')
        for location in ['run', 'repository', 'head_repository', 'item', 'origin']:
            run, rows = metadata()
            item = rows['artifacts'][0]
            target = {'run': run, 'repository': run['repository'], 'head_repository': run['head_repository'],
                      'item': item, 'origin': item['workflow_run']}[location]
            for key in list(target):
                with self.subTest(location=location, key=key):
                    original, target[key] = target[key], None
                    with self.assertRaises(ValueError):
                        B.checked_metadata(run, rows)
                    target[key] = original

    def test_other_737_and_ambiguous_or_incomplete_listing_are_rejected(self):
        for mode in ['fork', 'other737', 'duplicate', 'expired', 'incomplete', 'wrong-digest']:
            run, rows = metadata()
            item = rows['artifacts'][0]
            if mode == 'fork':
                run['head_repository']['id'] = 1
            elif mode == 'other737':
                run['head_sha'] = item['workflow_run']['head_sha'] = 'b6f4827dfba92984293bb65a0f35878df3ffb819'
            elif mode == 'duplicate':
                rows['artifacts'].append(dict(item, id=123))
                rows['total_count'] = 2
            elif mode == 'expired':
                item['expired'] = True
            elif mode == 'incomplete':
                rows['total_count'] = 3
            else:
                item['digest'] = 'sha256:' + '0' * 64
            with self.subTest(mode=mode), self.assertRaises(ValueError):
                B.checked_metadata(run, rows)

    def test_exact_safe_archive_members_are_required(self):
        z = Mock()
        z.infolist.return_value = members()
        z.read.return_value = B.checksums(PIN)[0]
        B.checked_members(z, PIN)
        for mode in ['duplicate', 'traversal', 'extra', 'link', 'encrypted', 'oversize']:
            rows = members()
            if mode == 'duplicate':
                rows[2] = rows[1]
            elif mode == 'traversal':
                rows[0].filename = '../' + PIN['filename']
            elif mode == 'extra':
                rows.append(zipfile.ZipInfo('untrusted.txt'))
            elif mode == 'link':
                rows[0].external_attr = stat.S_IFLNK << 16
            elif mode == 'encrypted':
                rows[0].flag_bits |= 1
            else:
                rows[0].file_size += 1
            z.infolist.return_value = rows
            with self.subTest(mode=mode), self.assertRaises(ValueError):
                B.checked_members(z, PIN)

    def test_one_exact_ascii_checksum_line_with_lf_or_windows_crlf_only(self):
        line = b'715d818da84e9997de12f5ce7c66b0717ee315a37d43edf7b054489e93e7ac3a  SchoolSetup-737-x64.exe'
        archive = Mock()
        for raw in (line + b'\n', line + b'\r\n'):
            archive.infolist.return_value = members()
            archive.infolist.return_value[-1].file_size = len(raw)
            archive.read.return_value = raw
            B.checked_members(archive, PIN)
            B.check_checksum(raw, PIN)
        for raw in (line, line + b'\r', line + b'\n\n', line + b'\r\r\n',
                    line + b' \n', b'\xef\xbb\xbf' + line + b'\n',
                    b'0' + line[1:] + b'\r\n', line.replace(b'737', b'738') + b'\n'):
            with self.subTest(raw=raw):
                archive.infolist.return_value[-1].file_size = len(raw)
                archive.read.return_value = raw
                with self.assertRaises(ValueError):
                    B.checked_members(archive, PIN)
                with self.assertRaises(ValueError):
                    B.check_checksum(raw, PIN)

    def test_failure_occurs_before_reading_zip_or_running_any_installer(self):
        run, rows = metadata()
        with tempfile.TemporaryDirectory() as td, patch.object(B.C.ORIGINAL, 'api_json', side_effect=[run, rows]), \
             patch.object(B, 'download', side_effect=lambda path: path.write_bytes(b'not the exact archive')), \
             patch.object(B.zipfile, 'ZipFile') as open_zip:
            target = Path(td) / 'fresh'
            with self.assertRaises(ValueError):
                B.retrieve(target)
            open_zip.assert_not_called()
            self.assertFalse(target.exists())

    def test_github_token_only_on_first_hop_and_bounded_exact_size(self):
        api = response(302, Location='https://storage.example.org/first')
        redirect = response(307, Location='/second')
        storage = response(200, **{'Content-Length': '4'})
        storage[-1].read1.return_value = b'test'
        with tempfile.TemporaryDirectory() as td, patch.dict(B.os.environ, GH_TOKEN='test-token'), \
             patch.object(B, 'read_pin', return_value=dict(PIN, archiveBytes=4)), \
             patch.object(B.network, '_transfer_https_request', side_effect=[api, redirect, storage]) as request:
            target = Path(td) / 'zip'
            B.download(target)
            self.assertEqual(target.read_bytes(), b'test')
            calls = request.call_args_list
            self.assertEqual(len(calls), 3)
            self.assertEqual(calls[0].args[1]['Authorization'], 'Bearer test-token')
            self.assertTrue(calls[0].args[0].endswith('/actions/artifacts/16363826835/zip'))
            for call in calls[1:]:
                self.assertNotIn('Authorization', call.args[1])

    def test_refuse_unsafe_redirect_short_long_or_overwrite_without_disclosing_secrets(self):
        for mode in ['unsafe', 'short', 'long', 'overwrite', 'failure']:
            api = response(302, Location='http://example.org' if mode == 'unsafe' else 'https://example.org/x')
            storage = response(200)
            storage[-1].read1.side_effect = [b'abc' if mode == 'short' else b'abcde', b'']
            steps = [api, ValueError('secret') if mode == 'failure' else storage]
            with self.subTest(mode=mode), tempfile.TemporaryDirectory() as td, \
                 patch.dict(B.os.environ, GH_TOKEN='secret'), \
                 patch.object(B, 'read_pin', return_value=dict(PIN, archiveBytes=4)), \
                 patch.object(B.network, '_transfer_https_request', side_effect=steps):
                target = Path(td) / 'zip'
                if mode == 'overwrite':
                    target.write_bytes(b'existing')
                with self.assertRaises(ValueError) as caught:
                    B.download(target)
                self.assertNotIn('secret', str(caught.exception))
                if mode == 'overwrite':
                    self.assertEqual(target.read_bytes(), b'existing')


if __name__ == '__main__':
    unittest.main()
