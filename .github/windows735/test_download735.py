"""Real transport deadlines and redirect isolation, with small synthetic bodies.

Production carrier/archive bounds are separately tested in test_carrier735.
Only the lower carrier byte bound is reduced here to exercise HTTP failures
without allocating a 600 MB payload. No real token or network is used.
"""
import io
from pathlib import Path
import socket
import sys
import tempfile
import threading
import time
import traceback
import unittest
from unittest import mock
import carrier735 as C
import artifact_download735 as D
from test_carrier735 import pin as transfer_pin


def http_fixture(status, headers=None, body=b"", read_step=None, before_response=None, before_read=None):
    connection = mock.Mock()
    connection.sock = mock.Mock()
    response = mock.Mock()
    response.status = status
    headers = headers or {}
    response.getheader.side_effect = lambda name, default=None: headers.get(name, default)
    contents = io.BytesIO(body)
    def getresponse():
        if before_response is not None: before_response()
        return response
    def read1(limit):
        if before_read is not None: before_read()
        return contents.read(min(limit, read_step) if read_step is not None else limit)
    connection.getresponse.side_effect = getresponse
    response.read1.side_effect = read1
    return connection, response


class CarrierDownloadChecks(unittest.TestCase):
    def setUp(self):
        lower_bound=mock.patch.object(C,"BYTES",1)
        lower_bound.start()
        self.addCleanup(lower_bound.stop)

    def test_every_https_storage_hop_is_separate_and_never_receives_the_api_token(self):
        pin = transfer_pin(); pin["archiveBytes"] = 3
        api, _ = http_fixture(302, {"Location": "https://one.invalid/archive.zip?test-token=redacted"})
        first, _ = http_fixture(307, {"Location": "https://two.invalid/archive.zip?test-token=redacted"})
        second, _ = http_fixture(200, {"Content-Length": "3"}, b"abc")
        with tempfile.TemporaryDirectory() as directory, \
                mock.patch.dict(D.os.environ, {"GH_TOKEN": "test-only-token"}), \
                mock.patch.object(D.http.client, "HTTPSConnection", side_effect=[api, first, second]) as connections:
            output = Path(directory) / "archive.zip"
            D.download_transfer_archive(pin, output)
            self.assertEqual(output.read_bytes(), b"abc")
            self.assertEqual(api.request.call_args.kwargs["headers"]["Authorization"], "Bearer test-only-token")
            for storage in (first, second):
                self.assertNotIn("Authorization", storage.request.call_args.kwargs["headers"])
                self.assertNotIn("test-only-token", str(storage.request.call_args))
                storage.close.assert_called_once()
            self.assertEqual([call.args[0] for call in connections.call_args_list], ["api.github.com", "one.invalid", "two.invalid"])
            self.assertEqual(api.request.call_args.args[:2], ("GET", f"/repos/{D.REPOSITORY}/actions/artifacts/98765/zip"))

    def test_downgrade_credentials_and_bad_storage_redirects_are_rejected_before_connecting(self):
        for target in ("http://bad.invalid/file", "ftp://bad.invalid/file", "https://user:secret@bad.invalid/file",
                       "https://bad.invalid:80/file", "https://bad.invalid/file#fragment"):
            for position in ("initial", "later"):
                with self.subTest(target=target, position=position), tempfile.TemporaryDirectory() as directory:
                    pin = transfer_pin(); pin["archiveBytes"] = 3
                    api, _ = http_fixture(302, {"Location": target if position == "initial" else "https://good.invalid/file"})
                    storage, _ = http_fixture(302, {"Location": target})
                    with mock.patch.dict(D.os.environ, {"GH_TOKEN": "test-only-token"}), \
                            mock.patch.object(D.http.client, "HTTPSConnection", side_effect=[api, storage]) as connections:
                        output = Path(directory) / "archive.zip"
                        with self.assertRaises(D._TransferDownloadError) as error:
                            D.download_transfer_archive(pin, output)
                        self.assertEqual(connections.call_count, 1 if position == "initial" else 2)
                        self.assertFalse(output.exists())
                        self.assertNotIn(target, str(error.exception))

    def test_https_redirect_loop_is_bounded(self):
        pin = transfer_pin(); pin["archiveBytes"] = 3
        connections = [http_fixture(302, {"Location": "https://loop.invalid/file"})[0] for _ in range(4)]
        with tempfile.TemporaryDirectory() as directory, \
                mock.patch.dict(D.os.environ, {"GH_TOKEN": "test-only-token"}), \
                mock.patch.object(D, "TRANSFER_MAX_REDIRECTS", 2), \
                mock.patch.object(D.http.client, "HTTPSConnection", side_effect=connections) as constructor:
            with self.assertRaisesRegex(D._TransferDownloadError, "Too many"):
                D.download_transfer_archive(pin, Path(directory) / "archive.zip")
            self.assertEqual(constructor.call_count, 4)
            self.assertTrue(all(connection.close.called for connection in connections))

    def test_each_blocking_read_receives_only_the_remaining_overall_budget(self):
        pin = transfer_pin(); pin["archiveBytes"] = 3
        clock = [0.0]
        api, _ = http_fixture(302, {"Location": "https://storage.invalid/file"},
            before_response=lambda: clock.__setitem__(0, 1.0))
        ticks = iter((3.0, 4.0, 4.5))
        storage, response = http_fixture(200, {"Content-Length": "3"}, b"abc", read_step=1,
            before_response=lambda: clock.__setitem__(0, 2.0), before_read=lambda: clock.__setitem__(0, next(ticks)))
        with tempfile.TemporaryDirectory() as directory, \
                mock.patch.dict(D.os.environ, {"GH_TOKEN": "test-only-token"}), \
                mock.patch.object(D, "TRANSFER_DOWNLOAD_SECONDS", 5), \
                mock.patch.object(D.time, "monotonic", side_effect=lambda: clock[0]), \
                mock.patch.object(D.threading, "Timer"), \
                mock.patch.object(D.http.client, "HTTPSConnection", side_effect=[api, storage]):
            output = Path(directory) / "archive.zip"
            D.download_transfer_archive(pin, output)
            self.assertEqual(output.read_bytes(), b"abc")
            timeouts = [call.args[0] for call in storage.sock.settimeout.call_args_list]
            self.assertEqual(timeouts[-3:], [3.0, 2.0, 1.0])
            self.assertEqual(response.read1.call_count, 3)

    def test_deadline_covers_headers_and_trickling_body_and_removes_partial_output(self):
        for phase in ("headers", "body"):
            with self.subTest(phase=phase), tempfile.TemporaryDirectory() as directory:
                pin = transfer_pin(); pin["archiveBytes"] = 3
                clock = [0.0]
                api, _ = http_fixture(302, {"Location": "https://storage.invalid/file?secret=test"})
                def headers():
                    if phase == "headers": clock[0] = 6.0
                def read(): clock[0] += 3.0
                storage, response = http_fixture(200, {"Content-Length": "3"}, b"abc", read_step=1,
                    before_response=headers, before_read=read)
                with mock.patch.dict(D.os.environ, {"GH_TOKEN": "test-only-token"}), \
                        mock.patch.object(D, "TRANSFER_DOWNLOAD_SECONDS", 5), \
                        mock.patch.object(D.time, "monotonic", side_effect=lambda: clock[0]), \
                        mock.patch.object(D.threading, "Timer"), \
                        mock.patch.object(D.http.client, "HTTPSConnection", side_effect=[api, storage]):
                    output = Path(directory) / "archive.zip"
                    with self.assertRaisesRegex(D._TransferDownloadError, "deadline"):
                        D.download_transfer_archive(pin, output)
                    self.assertFalse(output.exists())
                    self.assertTrue(storage.close.called)
                    self.assertEqual(response.read1.call_count, 0 if phase == "headers" else 2)

    def test_hard_deadline_interrupts_a_real_socket_even_when_bytes_keep_arriving(self):
        clock_resolution = time.get_clock_info("monotonic").resolution
        self.assertGreater(clock_resolution, 0)
        self.assertLess(clock_resolution, 0.08)
        reader, writer = socket.socketpair()
        stop = threading.Event()
        def trickle():
            try:
                for _ in range(60):
                    if stop.wait(0.01): break
                    writer.sendall(b"x")
            except OSError:
                pass
            finally:
                writer.close()
        worker = threading.Thread(target=trickle, daemon=True)
        interrupted = threading.Event()
        interrupt_times = []
        interrupt_threads = []
        class ObservedDeadline(D._TransferDeadline):
            def interrupt(self):
                interrupt_times.append(time.monotonic())
                interrupt_threads.append(threading.current_thread())
                super().interrupt()
                interrupted.set()
        deadline = ObservedDeadline(0.08)
        started = time.monotonic()
        body = bytearray()
        try:
            deadline.track(reader)
            worker.start()
            with reader.makefile("rb") as stream:
                try:
                    while len(body) < 1024:
                        block = stream.read1(1024 - len(body))
                        if not block:
                            break
                        body.extend(block)
                except ConnectionAbortedError as error:
                    # Winsock reports shutdown as10053 instead of Linux EOF.
                    # Both outcomes must follow the observed real watchdog below.
                    if sys.platform != "win32" or getattr(error, "winerror", None) != 10053:
                        raise
            read_finished = time.monotonic()
            self.assertTrue(interrupted.wait(max(0, started + 0.45 - time.monotonic())))
            self.assertEqual(len(interrupt_times), 1)
            self.assertEqual(interrupt_threads, [deadline.timer])
            self.assertEqual(deadline.timer.interval, 0.08)
            # A quantized monotonic clock can stamp the real Timer callback
            # one reported clock quantum before the computed expiration.
            self.assertGreaterEqual(interrupt_times[0] + clock_resolution, deadline.expires)
            self.assertLessEqual(interrupt_times[0], read_finished)
            self.assertGreaterEqual(read_finished + clock_resolution, deadline.expires)
            self.assertGreater(len(body), 0)
            self.assertEqual(body, b"x" * len(body))
            self.assertLess(len(body), 1024)
            self.assertLess(time.monotonic() - started, 0.45)
        finally:
            stop.set(); deadline.close(); reader.close()
            worker.join(timeout=1)

    def test_download_size_bounds_and_existing_destination_are_preserved(self):
        for body, headers in ((b"abcd", {}), (b"ab", {}), (b"ab", {"Content-Length": "3"}),
                              (b"abc", {"Content-Length": "4"})):
            with self.subTest(body=body, headers=headers), tempfile.TemporaryDirectory() as directory:
                pin = transfer_pin(); pin["archiveBytes"] = 3
                api, _ = http_fixture(302, {"Location": "https://storage.invalid/file"})
                storage, _ = http_fixture(200, headers, body)
                with mock.patch.dict(D.os.environ, {"GH_TOKEN": "test-only-token"}), \
                        mock.patch.object(D.http.client, "HTTPSConnection", side_effect=[api, storage]):
                    output = Path(directory) / "archive.zip"
                    with self.assertRaises(D._TransferDownloadError): D.download_transfer_archive(pin, output)
                    self.assertFalse(output.exists())
        pin = transfer_pin(); pin["archiveBytes"] = 3
        api, _ = http_fixture(302, {"Location": "https://storage.invalid/file?secret=not-for-errors"})
        storage, _ = http_fixture(200, {"Content-Length": "3"}, b"abc")
        with tempfile.TemporaryDirectory() as directory, \
                mock.patch.dict(D.os.environ, {"GH_TOKEN": "test-only-token"}), \
                mock.patch.object(D.http.client, "HTTPSConnection", side_effect=[api, storage]):
            output = Path(directory) / "archive.zip"; output.write_bytes(b"keep-existing")
            try:
                D.download_transfer_archive(pin, output)
            except D._TransferDownloadError as error:
                rendered = "".join(traceback.format_exception(error))
                self.assertNotIn("secret=", rendered)
                self.assertNotIn("test-only-token", rendered)
            else: self.fail("An existing destination must not be overwritten")
            self.assertEqual(output.read_bytes(), b"keep-existing")


if __name__ == "__main__": unittest.main()
