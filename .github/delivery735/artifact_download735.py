"""Bounded HTTPS retrieval of the exact pinned Windows report or Sync package artifact.

The socket/deadline implementation preserves the reviewed Android transfer
hardening. Only this module's fixed identity and artifact size bounds differ.
"""
import http.client
import os
import socket
import threading
import time
import urllib.parse
from delivery_reader735 import checked_transfer_pin, REPOSITORY, need as require

TRANSFER_DOWNLOAD_SECONDS = 900
TRANSFER_MAX_REDIRECTS = 5

class _TransferDownloadError(ValueError):
    """Only fixed, nonsecret diagnostics may be raised with this type."""


def _transfer_require(condition, message):
    if not condition:
        raise _TransferDownloadError(message)


class _TransferDeadline:
    def __init__(self, seconds):
        self.expires = time.monotonic() + seconds
        self.sockets = set()
        self.lock = threading.Lock()
        # A hard stop also interrupts a trickling HTTP header or chunk-header
        # read, where a socket inactivity timeout alone can keep restarting.
        self.timer = threading.Timer(seconds, self.interrupt)
        self.timer.daemon = True
        self.timer.start()

    def remaining(self):
        remaining = self.expires - time.monotonic()
        _transfer_require(remaining > 0, "Pinned Windows report or Sync package download exceeded its deadline")
        return remaining

    def track(self, sock):
        with self.lock:
            self.sockets.add(sock)
        self.limit(sock)

    def limit(self, sock):
        sock.settimeout(self.remaining())

    def interrupt(self):
        with self.lock:
            sockets = tuple(self.sockets)
        for sock in sockets:
            try:
                sock.shutdown(socket.SHUT_RDWR)
            except OSError:
                pass  # An earlier redirect's connection may already be closed.

    def close(self):
        self.timer.cancel()


def _transfer_https_url(url):
    _transfer_require(isinstance(url, str) and 0 < len(url) <= 16384
        and all(32 < ord(character) < 127 for character in url) and "\\" not in url,
        "Invalid transfer archive redirect")
    parsed = urllib.parse.urlsplit(url)
    _transfer_require(parsed.scheme == "https" and parsed.hostname
        and parsed.username is None and parsed.password is None
        and parsed.port in (None, 443) and not parsed.fragment,
        "Transfer archive redirects must stay on HTTPS without credentials")
    return parsed


def _transfer_https_request(url, headers, deadline):
    # http.client never follows redirects automatically. Each storage hop is
    # checked here before a connection is opened, with its own fresh headers.
    parsed = _transfer_https_url(url)
    connection = http.client.HTTPSConnection(parsed.hostname, port=443, timeout=deadline.remaining())
    response = None
    try:
        connection.connect()
        sock = connection.sock
        deadline.track(sock)
        target = urllib.parse.urlunsplit(("", "", parsed.path or "/", parsed.query, ""))
        deadline.limit(sock)
        connection.request("GET", target, headers=headers)
        deadline.limit(sock)
        response = connection.getresponse()
        deadline.remaining()
        return connection, sock, response
    except Exception:
        if response is not None:
            response.close()
        connection.close()
        raise


def download_transfer_archive(pin, destination):
    """Bound the entire transfer; authenticate only GitHub's initial API hop."""
    checked_transfer_pin(pin)
    token = os.environ.get("GH_TOKEN")
    require(token, "GitHub Actions read token is unavailable")
    deadline = _TransferDeadline(TRANSFER_DOWNLOAD_SECONDS)
    created = succeeded = False
    try:
        connection, _, response = _transfer_https_request(
            f"https://api.github.com/repos/{REPOSITORY}/actions/artifacts/{pin['artifactId']}/zip",
            {"Authorization": "Bearer " + token, "Accept": "application/vnd.github+json",
             "User-Agent": "school735-delivery-reader", "X-GitHub-Api-Version": "2022-11-28"}, deadline)
        try:
            _transfer_require(response.status == 302, "GitHub did not provide the pinned transfer archive")
            location = response.getheader("Location", "")
            _transfer_https_url(location)
        finally:
            response.close()
            connection.close()
        del token
        for redirect in range(TRANSFER_MAX_REDIRECTS + 1):
            connection, sock, response = _transfer_https_request(location,
                {"User-Agent": "school735-delivery-reader", "Accept-Encoding": "identity"}, deadline)
            try:
                if response.status in (301, 302, 303, 307, 308):
                    _transfer_require(redirect < TRANSFER_MAX_REDIRECTS, "Too many transfer archive redirects")
                    target = response.getheader("Location", "")
                    _transfer_require(target, "Transfer archive redirect has no location")
                    location = urllib.parse.urljoin(location, target)
                    _transfer_https_url(location)
                    continue
                _transfer_require(response.status == 200, "Transfer archive storage response failed")
                length = response.getheader("Content-Length")
                _transfer_require(length is None or length == str(pin["archiveBytes"]),
                    "Transfer archive content length differs from its pin")
                size = 0
                with destination.open("xb") as output:
                    created = True
                    while True:
                        deadline.limit(sock)
                        # read1 performs at most one underlying data read. The
                        # deadline timer also covers chunk/header parsing.
                        block = response.read1(min(1024 * 1024, pin["archiveBytes"] - size + 1))
                        deadline.remaining()
                        if not block:
                            break
                        size += len(block)
                        _transfer_require(size <= pin["archiveBytes"], "Transfer archive exceeds its pinned size")
                        output.write(block)
                        if length is not None and size == pin["archiveBytes"]:
                            break  # A complete Content-Length body may close its socket here.
                    _transfer_require(size == pin["archiveBytes"], "Transfer archive is truncated")
                succeeded = True
                return
            finally:
                response.close()
                connection.close()
    except _TransferDownloadError:
        raise
    except Exception:
        # Do not expose API authorization or signed storage URLs in failures.
        if time.monotonic() >= deadline.expires:
            raise _TransferDownloadError("Pinned Windows report or Sync package download exceeded its deadline") from None
        raise _TransferDownloadError("Pinned Windows report or Sync package archive download failed") from None
    finally:
        deadline.close()
        if created and not succeeded:
            destination.unlink(missing_ok=True)


