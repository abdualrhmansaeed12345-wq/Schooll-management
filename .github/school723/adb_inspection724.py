"""Bounded observation recovery for one already rooted hosted-CI emulator.

Only explicit read/inspection operations retry proven ADB transport errors.
Application commands execute once. Recovery never restarts adb or any app.
"""
from __future__ import annotations

from contextlib import contextmanager
import hashlib
import json
import math
import os
from pathlib import Path
import re
import shlex
import subprocess
import tarfile
import tempfile
import threading
import time


class AdbInspectionError724(RuntimeError):
    pass


class ArchiveIncomplete724(EOFError):
    """The tar member list ended early; not a gzip member integrity error."""


class _Transport724(Exception):
    def __init__(self, result):
        super().__init__("The ADB observation transport was interrupted.")
        self.result = result


class AdbInspection724:
    MAX_ATTEMPTS = 3
    RECOVERY_SECONDS = 60
    IDENTITY_COMMAND = "id -u; getprop ro.kernel.qemu; cat /proc/sys/kernel/random/boot_id"
    BOOT_PATTERN = r"[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}"

    def __init__(self, diagnostic_path):
        if os.environ.get("GITHUB_ACTIONS") != "true" or os.environ.get("RUNNER_ENVIRONMENT") != "github-hosted":
            raise AdbInspectionError724("ADB inspection requires the disposable hosted CI emulator.")
        self.path = Path(diagnostic_path)
        try:
            serial = subprocess.run(["adb", "get-serialno"], capture_output=True, timeout=10)
        except subprocess.TimeoutExpired:
            raise AdbInspectionError724("The initial emulator identity could not be observed within its deadline.") from None
        if serial.returncode or not re.fullmatch(rb"emulator-\d+", serial.stdout.strip()):
            raise AdbInspectionError724("One identified Android emulator is required before any application command.")
        self.serial = serial.stdout.decode("ascii").strip()
        self.boot = None
        self._caller_deadline = None
        try:
            self._probe(10)
        except _Transport724 as error:
            self._failure("emulator-identity", error.result, True, 1)
            raise AdbInspectionError724("The initial emulator boot identity is unavailable; no application command was dispatched.") from None
        except subprocess.TimeoutExpired:
            raise AdbInspectionError724("The initial emulator boot identity exceeded its deadline.") from None
        self._record("emulator-identity", "captured", read_only=True, sameBoot=True,
                     serial=self.serial, bootIdSha256=hashlib.sha256(self.boot.encode()).hexdigest(), emulator=True, rootUid=0)

    @staticmethod
    def _classify(arguments):
        """Constant diagnostic categories; unknown commands are never replayed."""
        a = list(arguments)
        if a == ["logcat", "-d"] or a == ["logcat", "-b", "crash", "-d"]:
            return "logcat-read", True
        if len(a) == 3 and a[:2] == ["exec-out", "cat"] and re.fullmatch(r"/[A-Za-z0-9_./-]+", a[2]):
            return "file-read", True
        if a == ["exec-out", "screencap", "-p"]:
            return "screenshot-read", True
        if len(a) == 3 and a[0] == "pull" and re.fullmatch(r"/[A-Za-z0-9_./-]+", a[1]):
            return "file-pull", True
        if a and a[0] == "shell":
            s = shlex.split(a[1]) if len(a) == 2 else a[1:]
            if s == ["id", "-u"] or (len(s) == 2 and s[0] == "getprop" and s[1] in {"ro.kernel.qemu", "ro.build.version.sdk"}):
                return "device-inspection", True
            if len(s) == 2 and s[0] == "pidof" and re.fullmatch(r"[A-Za-z0-9_.]+", s[1]):
                return "process-inspection", True
            if len(s) == 3 and s[:2] == ["test", "-f"] and re.fullmatch(r"/[A-Za-z0-9_./-]+", s[2]):
                return "file-exists", True
            if len(s) == 4 and s[:3] == ["stat", "-c", "%u"] and re.fullmatch(r"/[A-Za-z0-9_./-]+", s[3]):
                return "file-owner", True
            if len(s) == 5 and s[:4] == ["cmd", "package", "resolve-activity", "--brief"] and re.fullmatch(r"[A-Za-z0-9_.]+", s[4]):
                return "activity-inspection", True
            if s in (["dumpsys", "input_method"], ["dumpsys", "input_method", "--dump-priority", "CRITICAL"]) or (len(s) == 3 and s[:2] == ["dumpsys", "meminfo"] and re.fullmatch(r"[A-Za-z0-9_.]+", s[2])):
                return "system-inspection", True
            if s in (["uiautomator", "dump", "--compressed", "/sdcard/first-download724.xml"],
                      ["uiautomator", "dump", "/sdcard/large-app723.xml"]):
                # Idempotent inspection output only, confined to these two
                # test XML files. No interaction or application state change.
                return "ui-inspection", True
            if len(s) == 8 and s[0] == "find" and s[2:] == ["-maxdepth", "1", "-type", "f", "-name", "*.db3"] and re.fullmatch(r"/[A-Za-z0-9_./-]+", s[1]):
                return "workspace-list", True
            if len(s) >= 2 and s[0] == "input" and s[1] in {"tap", "swipe", "text", "keyevent", "keycombination"}:
                return "ui-" + s[1], False
            if len(s) >= 2 and s[0] in {"am", "pm", "wm"} and s[1] in {"start", "force-stop", "clear", "grant", "size", "density"}:
                return "application-" + s[1], False
            return "shell-command", False
        if a and a[0] == "install":
            return "package-install", False
        if a == ["logcat", "-c"]:
            return "logcat-clear", False
        return "adb-command", False

    @staticmethod
    def _transport_message(stderr):
        value = stderr.decode("utf-8", errors="replace") if isinstance(stderr, bytes) else str(stderr or "")
        # Fixed phrases only: stderr may echo a sensitive input argument.
        patterns = ((r"\bdevice (?:'[^'\n]+' )?offline\b", "device offline"),
                    (r"\bdevice '[^'\n]+' not found\b", "device not found"),
                    (r"no devices/emulators found", "no devices/emulators found"),
                    (r"(?:^|\n)(?:adb: )?error: closed\s*(?:$|\n)", "error: closed"),
                    (r"protocol fault[^\n]*(?:connection reset|couldn't read status|eof)", "protocol fault while reading transport status"),
                    (r"connection reset by peer", "connection reset by peer"),
                    (r"transport (?:is )?closing", "transport closing"))
        return next((message for pattern, message in patterns if re.search(pattern, value.lower())), None)

    def _record(self, operation, event, *, read_only, **values):
        self.path.parent.mkdir(parents=True, exist_ok=True)
        with self.path.open("a", encoding="utf-8") as output:
            output.write(json.dumps({"operationCategory": operation, "event": event, "readOnly": read_only, **values}) + "\n")

    def _failure(self, operation, result, read_only, attempt, **details):
        transport = self._transport_message(result.stderr)
        self._record(operation, "command-failed", read_only=read_only, attempt=attempt, exitCode=result.returncode,
                     transportError=bool(transport), stderr=transport or ("[redacted non-transport stderr]" if result.stderr else ""),
                     stdoutBytes=len(result.stdout or b""), stderrBytes=len(result.stderr or b""),
                     argvRecorded=False, mutationReplayed=False, **details)
        return bool(transport)

    def _bounded_timeout(self, limit):
        deadline = getattr(self, "_caller_deadline", None)
        remaining = limit if deadline is None else min(limit, deadline - time.monotonic())
        if remaining <= 0:
            raise AdbInspectionError724("ADB observation exhausted the original harness deadline.")
        return remaining

    @contextmanager
    def within_deadline(self, deadline):
        """Propagate the caller's existing absolute budget, including recovery.

        Nested scopes can only shorten it. Restoring on failure lets independent
        failure diagnostics run after the acceptance phase has already failed.
        """
        if type(deadline) not in (int, float) or not math.isfinite(deadline):
            raise AdbInspectionError724("ADB observation requires a finite original harness deadline.")
        previous = getattr(self, "_caller_deadline", None)
        self._caller_deadline = deadline if previous is None else min(previous, deadline)
        try:
            self._bounded_timeout(1)
            yield
            self._bounded_timeout(1)
        finally:
            self._caller_deadline = previous

    def _probe(self, timeout):
        result = subprocess.run(["adb", "-s", self.serial, "shell", self.IDENTITY_COMMAND], capture_output=True, timeout=timeout)
        if result.returncode:
            if self._transport_message(result.stderr):
                raise _Transport724(result)
            self._failure("emulator-identity", result, True, 1)
            raise AdbInspectionError724("The emulator identity inspection failed without a recoverable transport error.")
        lines = result.stdout.decode("ascii", errors="replace").strip().splitlines()
        if len(lines) != 3 or lines[:2] != ["0", "1"] or not re.fullmatch(self.BOOT_PATTERN, lines[2]):
            raise AdbInspectionError724("The selected emulator lost its verified root, qemu identity or boot identity.")
        if self.boot is None:
            self.boot = lines[2]
        elif lines[2] != self.boot:
            raise AdbInspectionError724("The selected emulator rebooted; the original test evidence is invalid.")
        return result

    def _observe(self, operation, execute, timeout, *, check=True, identity_only=False):
        started = time.monotonic()
        recovery_deadline = None
        attempts, probes, phase = 0, 0, "pre"

        def budget(limit):
            value = self._bounded_timeout(limit)
            if recovery_deadline is not None:
                value = min(value, recovery_deadline - time.monotonic())
            if value <= 0:
                raise AdbInspectionError724(f"ADB {operation} exhausted its bounded inspection recovery deadline.")
            return value

        def details():
            return {"phase": phase, "elapsedSeconds": round(time.monotonic() - started, 3),
                    "probeCount": probes}

        def probe(at_phase):
            nonlocal probes, phase
            phase = at_phase
            limit = budget(10)
            probes += 1
            result = self._probe(limit)
            budget(1)
            return result

        def transport_failed(error):
            nonlocal recovery_deadline
            self._failure(operation, error.result, True, attempts, **details())
            # Set once, after proven transport failure. A later outage cannot
            # restart this window, and the caller's deadline still wins.
            if recovery_deadline is None:
                recovery_deadline = time.monotonic() + self.RECOVERY_SECONDS

        def wait_for_identity():
            # These passive same-serial/root/qemu/boot probes do not consume a
            # logcat/file/UI observation attempt. Never reconnect or reboot.
            # One healthy glimpse occurred between rapid post-read outages.
            # Require two valid samples spanning the existing one-second poll
            # interval; the later post-read check must still be immediate.
            qualified, first_qualified_at = 0, None
            while True:
                time.sleep(budget(1))
                try:
                    probe("recovery")
                except _Transport724 as error:
                    qualified, first_qualified_at = 0, None
                    transport_failed(error)
                    continue
                now = time.monotonic()
                if first_qualified_at is None:
                    first_qualified_at = now
                qualified += 1
                span = now - first_qualified_at
                if qualified >= 2 and span >= 1:
                    self._record(operation, "identity-qualified", read_only=True, attempts=attempts,
                                 qualifiedProbeCount=qualified, qualifiedSpanSeconds=round(span, 3),
                                 sameBoot=True, emulator=True, rootUid=0,
                                 argvRecorded=False, mutationReplayed=False, **details())
                    return

        try:
            while attempts < self.MAX_ATTEMPTS:
                try:
                    if not identity_only:
                        probe("pre")
                    phase = "read"
                    limit = budget(timeout)
                    attempts += 1
                    result = probe("read") if identity_only else execute(limit)
                    if result.returncode and self._transport_message(result.stderr):
                        raise _Transport724(result)
                    if result.returncode:
                        self._failure(operation, result, True, attempts, **details())
                        if not identity_only and result.returncode == 255 and not result.stderr:
                            # ADB shell protocol defaults to 255 when its stream
                            # closes before an exit packet, but a real remote
                            # command may also exit 255. Do not infer transport
                            # failure from that status: exactly one immediate
                            # pinned identity probe must independently prove it.
                            # Only _Transport724 enters the existing bounded
                            # recovery path; all other outcomes remain terminal
                            # or preserve the caller's check=False return value.
                            probe("failed-read-probe")
                            self._record(operation, "identity-confirmed", read_only=True, attempt=attempts,
                                         sameBoot=True, emulator=True, rootUid=0, transportCorroborated=False,
                                         argvRecorded=False, mutationReplayed=False, **details())
                            phase = "read"
                        if check:
                            raise AdbInspectionError724(f"ADB {operation} failed (exit {result.returncode}); see redacted diagnostics.")
                    if not identity_only:
                        probe("post")
                    budget(1)
                    if recovery_deadline is not None:
                        self._record(operation, "recovered", read_only=True, attempts=attempts,
                                     sameBoot=True, emulator=True, rootUid=0, mutationReplayed=False,
                                     argvRecorded=False, **details())
                    return result
                except _Transport724 as error:
                    transport_failed(error)
                    if attempts >= self.MAX_ATTEMPTS:
                        break
                    wait_for_identity()
                    # A post-read failure discards that unverified output. Only
                    # a fresh complete observation with valid pre/post identity
                    # may be returned; there are at most three actual reads.
        except subprocess.TimeoutExpired:
            # A timeout alone, including a recovery probe timeout, is terminal.
            self._record(operation, "timeout", read_only=True, attempt=attempts, exitCode=None,
                         stderr="[no transport error established]", argvRecorded=False,
                         mutationReplayed=False, **details())
            raise AdbInspectionError724(f"ADB {operation} exceeded its deadline; it was not replayed.") from None
        except AdbInspectionError724:
            self._record(operation, "inspection-rejected", read_only=True, attempt=attempts,
                         argvRecorded=False, mutationReplayed=False, **details())
            raise
        raise AdbInspectionError724(f"ADB {operation} transport did not recover within the bounded inspection attempts.")

    def verify_identity(self):
        return self._observe("emulator-identity", self._probe, 10, identity_only=True)

    def run(self, *arguments, timeout=90, check=True, capture=True):
        arguments = [str(value) for value in arguments]
        if arguments and arguments[0] in {"root", "unroot", "reboot", "reconnect", "kill-server", "start-server"}:
            raise AdbInspectionError724("The observation helper cannot restart or reconfigure the ADB target.")
        operation, read_only = self._classify(arguments)
        command = ["adb", "-s", self.serial, *arguments]
        execute = lambda limit: subprocess.run(command, capture_output=True, timeout=limit)
        if read_only:
            return self._observe(operation, execute, timeout, check=check)
        # The pre-dispatch identity read may recover before any write is sent.
        # Once the command is sent, even device-offline is never replayed.
        self.verify_identity()
        try:
            result = execute(self._bounded_timeout(timeout))
        except subprocess.TimeoutExpired:
            self._record(operation, "timeout", read_only=False, exitCode=None,
                         stderr="[ambiguous command result]", argvRecorded=False, mutationReplayed=False)
            raise AdbInspectionError724(f"ADB {operation} exceeded its deadline; no mutation was replayed.") from None
        if result.returncode:
            transport = self._failure(operation, result, False, 1)
            if check or transport:
                raise AdbInspectionError724(f"ADB {operation} failed (exit {result.returncode}); no mutation was replayed.")
        self.verify_identity()
        return result

    def stream_arguments(self, *arguments):
        # Partial archives must fail, never restart or merge into an old read.
        if arguments[:2] != ("exec-out", "tar"):
            raise AdbInspectionError724("Only the explicitly verified attachment archive may use the streaming path.")
        self.verify_identity()
        return ["adb", "-s", self.serial, *map(str, arguments)]

    def read_document_archive724(self, directory, consume, state_token, *, timeout=300):
        """Verify a complete immutable archive; restart once only on proven transport loss.

        consume must create fresh counters/digests on each invocation. state_token
        reads the stopped application's SQLite/catalog/document generation and
        returns its SHA-256. Neither callback may launch, save or change the app.
        A failed attempt's result is never returned or merged into another read.
        """
        if not re.fullmatch(r"/data/user/0/com\.alhumairi\.schoolmanagement/files/[A-Za-z0-9_-]+\.db3\.documents", str(directory)):
            raise AdbInspectionError724("The archive must be the stopped test application's document directory.")
        if type(timeout) is not int or not 1 <= timeout <= 300:
            raise AdbInspectionError724("The archive inspection deadline must be bounded at five minutes.")
        self.verify_identity()
        reference = state_token()
        if not isinstance(reference, str) or not re.fullmatch(r"[a-f0-9]{64}", reference):
            raise AdbInspectionError724("A verified SQLite/catalog/document-generation fingerprint is required.")

        def unchanged():
            self.verify_identity()
            if state_token() != reference:
                raise AdbInspectionError724("The stopped application's database, catalog or document generation changed during archive inspection.")
            self.verify_identity()

        def incomplete(error):
            return isinstance(error, ArchiveIncomplete724) or (isinstance(error, tarfile.ReadError) and str(error) == "unexpected end of data")

        for attempt in (1, 2):
            unchanged()
            error = None
            result = None
            timed_out = threading.Event()
            forced_stop = False
            with tempfile.TemporaryFile() as diagnostics:
                process = subprocess.Popen(["adb", "-s", self.serial, "exec-out", "tar", "-C", str(directory), "-cf", "-", "."],
                                           stdout=subprocess.PIPE, stderr=diagnostics)

                def expire(target=process, expired=timed_out):
                    expired.set()
                    if target.poll() is None:
                        target.kill()

                timer = threading.Timer(timeout, expire)
                timer.daemon = True
                timer.start()
                try:
                    try:
                        # The caller owns only this attempt's temporary state.
                        result = consume(process.stdout)
                    except Exception as caught:
                        error = caught
                    if error is not None and not incomplete(error):
                        # A genuine SHA/length/gzip failure is terminal, even if
                        # a transport error happens incidentally afterwards.
                        forced_stop = True
                        if process.poll() is None:
                            process.kill()
                    try:
                        process.wait(timeout=30 if error is None else 3)
                    except subprocess.TimeoutExpired:
                        forced_stop = True
                        timed_out.set()
                        process.kill()
                        process.wait(timeout=5)
                finally:
                    timer.cancel()
                    timer.join(timeout=1)
                    if process.poll() is None:
                        forced_stop = True
                        process.kill()
                        process.wait(timeout=5)
                    if process.stdout:
                        process.stdout.close()
                diagnostics.seek(0, 2)
                diagnostics.seek(max(0, diagnostics.tell() - 16384))
                stderr = diagnostics.read(16384)
            code = process.returncode
            transport = self._transport_message(stderr) if code != 0 and not forced_stop and not timed_out.is_set() else None
            # exec-out can close its data stream without a useful stderr. An
            # immediate failed identity read may independently prove transport
            # loss; its stderr is classified before bounded identity recovery.
            try:
                self._probe(10)
            except _Transport724 as probe_error:
                self._failure("archive-post-identity", probe_error.result, True, attempt)
                if not forced_stop and not timed_out.is_set():
                    transport = transport or self._transport_message(probe_error.result.stderr)
            except subprocess.TimeoutExpired:
                raise AdbInspectionError724("The post-archive identity observation timed out; the archive was not replayed.") from None
            unchanged()
            success = error is None and code == 0 and not timed_out.is_set()
            self._record("attachment-archive-read", "complete" if success else "attempt-failed", read_only=True,
                         attempt=attempt, exitCode=code, transportError=bool(transport),
                         stderr=transport or ("[redacted non-transport stderr]" if stderr else ""),
                         errorType=type(error).__name__ if error else None, timedOut=timed_out.is_set(),
                         sameBoot=True, sameDatabaseCatalogGeneration=True, partialResultDiscarded=not success,
                         argvRecorded=False, mutationReplayed=False)
            if success:
                return {"result": result, "attempts": attempt, "transportRecovered": attempt == 2,
                        "sameDatabaseCatalogGeneration": True}
            if timed_out.is_set():
                raise AdbInspectionError724("The complete archive read exceeded its bounded deadline; it was not replayed.")
            if attempt == 1 and transport and not forced_stop and (error is None or incomplete(error)):
                # No launch, copy, force-stop or save is repeated. A new process
                # reads byte zero and consume gets no state from this attempt.
                continue
            if error is not None:
                raise error
            raise AdbInspectionError724("The complete archive read failed; no further transport retry is permitted.")
