"""Prepare and observe only the disposable emulator's real test network.

No APK, app data, TLS verifier, server or authentication state is changed.
Wi-Fi setup is limited to the observed AndroidWifi emulator access point.
"""
from __future__ import annotations

import hashlib
import http.client
import json
import os
from pathlib import Path
import re
import shlex
import signal
import socket
import ssl
import subprocess
import time


HOST = "school724.test"
PORT = 7464
ENDPOINT = "https://school724.test:7464/api/sync"
REMOTE_DEX = "/data/local/tmp/school724-network-probe.dex"
JAVA_SOURCE = r'''
import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import javax.net.ssl.HttpsURLConnection;

public final class SchoolNetworkProbe724 {
    public static void main(String[] args) {
        HttpsURLConnection c = null;
        try {
            if (args.length != 1 || !args[0].matches("[a-f0-9]{64}")) throw new Exception("pin");
            c = (HttpsURLConnection)new URL("https://school724.test:7464/api/sync").openConnection();
            // Default Android trust manager and hostname verification remain
            // active. No custom socket factory or verifier is installed.
            c.setConnectTimeout(5000);
            c.setReadTimeout(5000);
            c.setInstanceFollowRedirects(false);
            c.setRequestMethod("POST");
            c.setRequestProperty("Content-Type", "application/json");
            c.setDoOutput(true);
            byte[] request = "{\"action\":\"health\"}".getBytes(StandardCharsets.UTF_8);
            c.setFixedLengthStreamingMode(request.length);
            try (java.io.OutputStream out = c.getOutputStream()) { out.write(request); }
            int code = c.getResponseCode();
            if (code != 200) throw new Exception("http-status");
            byte[] digest = MessageDigest.getInstance("SHA-256").digest(c.getServerCertificates()[0].getEncoded());
            StringBuilder pin = new StringBuilder();
            for (byte b : digest) pin.append(String.format("%02x", b & 255));
            if (!pin.toString().equals(args[0])) throw new Exception("leaf-identity");
            ByteArrayOutputStream body = new ByteArrayOutputStream();
            try (InputStream in = c.getInputStream()) {
                byte[] buffer = new byte[4096];
                for (int n; (n = in.read(buffer)) != -1;) {
                    if (body.size() + n > 65536) throw new Exception("unbounded-health");
                    body.write(buffer, 0, n);
                }
            }
            String value = new String(body.toByteArray(), StandardCharsets.UTF_8);
            if (!java.util.regex.Pattern.compile("\\\"ok\\\"\\s*:\\s*true(?:\\s*[,}])").matcher(value).find())
                throw new Exception("health-response");
            System.out.println("{\"ok\":true,\"httpStatus\":200,\"defaultAndroidTlsValidation\":true,\"leafSha256\":\"" + pin + "\"}");
        } catch (Exception e) {
            System.err.println("NETWORK724 " + e.getClass().getSimpleName());
            System.exit(2);
        } finally {
            if (c != null) c.disconnect();
        }
    }
}
'''


def require(value, message):
    if not value:
        raise RuntimeError(message)


def observed_android_wifi(scan):
    # AOSP ScanResultUtil prints BSSID, frequency, RSSI, age, SSID and flags.
    # Require the entire SSID field, not a substring of a different network.
    return bool(re.search(r"(?m)^\s*(?:[0-9a-fA-F]{2}:){5}[0-9a-fA-F]{2}\s+\d+\s+\S+\s+\S+\s+AndroidWifi\s+\[[^\r\n]*\]\s*$", scan))


class _Preflight724:
    def __init__(self, adb):
        require(os.environ.get("GITHUB_ACTIONS") == "true" and os.environ.get("RUNNER_ENVIRONMENT") == "github-hosted"
                and os.environ.get("RUNNER_OS") == "Linux", "Network setup is restricted to the disposable hosted Linux emulator.")
        require(adb is not None, "The original pinned emulator identity is required.")
        self.adb = adb
        self.area = Path(os.environ["RUNNER_TEMP"]) / "phone724"
        self.private = self.area / "private"
        self.proof = self.area / "proof"
        self.diagnostics = self.area / "diagnostics"
        self.proof.mkdir(exist_ok=True, parents=True)
        self.diagnostics.mkdir(exist_ok=True, parents=True)
        runtime = json.loads((self.private / "runtime.json").read_text())
        self.ca = Path(runtime["caFile"])
        require(self.ca.resolve() == (self.private / "tls/ca.pem").resolve(), "Unexpected test CA location.")
        installed = json.loads((self.proof / "TEST_TLS724.json").read_text())
        self.ca_sha = hashlib.sha256(self.ca.read_bytes()).hexdigest()
        require(installed["testCaSha256"] == self.ca_sha and installed["hostname"] == HOST,
                "The installed test CA does not match this fixture.")
        der = ssl.PEM_cert_to_DER_cert((self.private / "tls/server.pem").read_text())
        self.leaf_sha = hashlib.sha256(der).hexdigest()
        self.last = {}
        self.actions = []

    def shell(self, *args, timeout=15, check=False):
        return self.adb.run("shell", " ".join(shlex.quote(str(x)) for x in args), timeout=timeout, check=check)

    def host(self):
        record = {"target": "127.0.0.1:7464", "tlsHostname": HOST, "caSha256": self.ca_sha,
                  "serverProcessAlive": False, "serverOwnedPathVerified": False, "httpsHealth": False,
                  "certificateValidationDisabled": False}
        try:
            rows = json.loads((self.private / "processes.json").read_text())
            owned = [row for row in rows if str(row["ownedPath"]).endswith("/app/SchoolManagement.SyncApi")]
            require(len(owned) == 1, "There must be one private fixture API process.")
            row = owned[0]
            path = Path(row["ownedPath"])
            require(path.is_relative_to(self.private), "The API process is not owned by this fixture.")
            command = Path(f"/proc/{int(row['pid'])}/cmdline").read_bytes().split(b"\0")
            record["serverOwnedPathVerified"] = str(path).encode() in command
            os.kill(int(row["pid"]), 0)
            record["serverProcessAlive"] = record["serverOwnedPathVerified"]
            context = ssl.create_default_context(cafile=str(self.ca))
            require(context.check_hostname and context.verify_mode == ssl.CERT_REQUIRED, "Strict fixture TLS is required.")
            with socket.create_connection(("127.0.0.1", PORT), timeout=5) as raw:
                with context.wrap_socket(raw, server_hostname=HOST) as tls:
                    record["tlsVersion"] = tls.version()
                    record["leafSha256"] = hashlib.sha256(tls.getpeercert(binary_form=True)).hexdigest()
                    require(record["leafSha256"] == self.leaf_sha, "The fixture TLS listener changed its identity.")
                    connection = http.client.HTTPConnection(HOST, PORT, timeout=5)
                    connection.sock = tls
                    connection.request("POST", "/api/sync", body=b'{"action":"health"}',
                                       headers={"Host": f"{HOST}:{PORT}", "Content-Type": "application/json", "Connection": "close"})
                    response = connection.getresponse()
                    body = response.read(65537)
                    record["httpStatus"] = response.status
                    record["httpsHealth"] = response.status == 200 and len(body) <= 65536 and json.loads(body).get("ok") is True
                    connection.close()
        except Exception as error:
            record["errorType"] = type(error).__name__
            record["errorNumber"] = getattr(error, "errno", None)
        # Do not upload raw server logs: only lifecycle indicators, never a
        # request body, account, key, connection string or command line.
        log = self.private / "school724_device-server.log"
        if log.is_file():
            with log.open("rb") as source:
                source.seek(max(0, log.stat().st_size - 262144))
                tail = source.read().decode("utf-8", errors="replace")
            record["serverLogBytes"] = log.stat().st_size
            record["serverLogSignals"] = [label for label in ("Now listening on", "Application is shutting down", "Unhandled exception", "OutOfMemoryException", "Failed to bind") if label.lower() in tail.lower()]
        return record

    def observe(self, label):
        self.adb.verify_identity()
        outputs = {}
        for name, args in (("wifi", ("cmd", "wifi", "status")),
                           ("scan", ("cmd", "wifi", "list-scan-results")),
                           ("connectivity", ("dumpsys", "connectivity")),
                           ("route", ("ip", "-4", "route", "get", "10.0.2.2"))):
            result = self.shell(*args)
            text = result.stdout.decode("utf-8", errors="replace")
            # These contain only disposable emulator network state. No app
            # private files or server logs are collected by these commands.
            (self.diagnostics / f"network724-{label}-{name}.txt").write_text(text[:131072], encoding="utf-8")
            outputs[name] = (result.returncode, text)
        wifi = outputs["wifi"][1]
        default = re.search(r"Active default network:\s*(\d+)", outputs["connectivity"][1])
        route = outputs["route"]
        record = {"wifiEnabled": "Wifi is enabled" in wifi, "wifiDisabled": "Wifi is disabled" in wifi,
                  "wifiConnected": "Wifi is connected to " in wifi,
                  "expectedSsidObserved": observed_android_wifi(outputs["scan"][1]),
                  "defaultNetwork": int(default.group(1)) if default else None,
                  "routeToTestHost": route[0] == 0 and bool(re.search(r"\bdev\s+(?:wlan\d+|eth\d+)\b", route[1]))
                      and not re.search(r"unreachable|prohibit|blackhole", route[1], re.I),
                  "host": self.host(), "sameBoot": True,
                  "bootIdSha256": hashlib.sha256(self.adb.boot.encode()).hexdigest(), "serial": self.adb.serial}
        self.last = record
        return record

    def compile_probe(self):
        work = self.private / "network-probe724"
        work.mkdir(exist_ok=True, mode=0o700)
        source = work / "SchoolNetworkProbe724.java"
        source.write_text(JAVA_SOURCE, encoding="utf-8")
        d8 = Path(os.environ["ANDROID_HOME"]) / "build-tools/36.0.0/d8"
        android = Path(os.environ["ANDROID_HOME"]) / "platforms/android-35/android.jar"
        require(d8.is_file() and android.is_file(), "The fixed Android D8/API35 tools are required for the network inspection.")
        for command in ([str(Path(os.environ["JAVA_HOME"]) / "bin/javac"), "--release", "8", "-d", str(work), str(source)],
                        [str(d8), "--min-api", "35", "--lib", str(android), "--output", str(work), str(work / "SchoolNetworkProbe724.class")]):
            result = subprocess.run(command, capture_output=True, timeout=30)
            require(result.returncode == 0, "The small Android network inspection program failed to compile.")
        self.adb.run("push", work / "classes.dex", REMOTE_DEX, timeout=20)

    def android_tls(self):
        command = "CLASSPATH=" + REMOTE_DEX + " app_process /system/bin SchoolNetworkProbe724 " + self.leaf_sha
        result = self.adb.run("shell", command, timeout=20, check=False)
        lines = result.stdout.decode("utf-8", errors="replace").splitlines()
        rows = [json.loads(line) for line in lines if line.startswith('{"ok":')]
        if result.returncode == 0 and len(rows) == 1 and rows[0].get("ok") is True and rows[0].get("leafSha256") == self.leaf_sha:
            return rows[0]
        classes = re.findall(rb"NETWORK724 ([A-Za-z0-9_$]+)", result.stderr or b"")
        return {"ok": False, "exitCode": result.returncode,
                "errorType": classes[-1].decode() if classes else "UnverifiedAndroidHealthResponse"}


def prepare_network724(adb):
    """Use this exact ADB identity before the harness starts any school UI."""
    started = time.monotonic()
    context = _Preflight724(adb)
    old_handler = signal.getsignal(signal.SIGALRM)

    def expired(signum, frame):
        raise RuntimeError("The real emulator network did not become ready within the fixed five-minute preflight deadline.")

    signal.signal(signal.SIGALRM, expired)
    previous_timer = signal.setitimer(signal.ITIMER_REAL, 300)
    try:
        host = context.host()
        require(host["serverProcessAlive"] and host["httpsHealth"], "The exact fixture API is not alive with valid loopback HTTPS; no network mutation was attempted.")
        # Android's ShellCommand help path may return -1 (adb exit 255) after
        # printing normal help. Accept only that documented help status and
        # require the exact advertised command syntax before any mutation.
        help_result = context.shell("cmd", "wifi", "help", check=False)
        help_text = help_result.stdout.decode("utf-8", errors="replace")
        require(help_result.returncode in (0, 255)
                and "set-wifi-enabled enabled|disabled" in help_text and "connect-network <ssid> open" in help_text
                and "list-scan-results" in help_text and "start-scan" in help_text,
                "The emulator did not advertise the known Wi-Fi command syntax.")
        context.compile_probe()
        enabled = connected = scanned = False
        while time.monotonic() - started < 300:
            state = context.observe("preflight")
            require(state["host"]["serverProcessAlive"] and state["host"]["httpsHealth"], "The real test API stopped during network preflight.")
            if state["wifiDisabled"] and not enabled:
                context.shell("cmd", "wifi", "set-wifi-enabled", "enabled", check=True)
                context.actions.append("enabled-observed-disabled-wifi")
                enabled = True
            elif state["wifiEnabled"] and not state["wifiConnected"]:
                if state["expectedSsidObserved"] and not connected:
                    context.shell("cmd", "wifi", "connect-network", "AndroidWifi", "open", check=True)
                    context.actions.append("connected-observed-AndroidWifi-once")
                    connected = True
                elif not state["expectedSsidObserved"] and not scanned:
                    context.shell("cmd", "wifi", "start-scan", check=True)
                    context.actions.append("requested-observation-scan-once")
                    scanned = True
            if state["wifiConnected"] and state["defaultNetwork"] is not None and state["routeToTestHost"]:
                tls = context.android_tls()
                context.last["androidTlsHealth"] = tls
                if tls["ok"]:
                    adb.verify_identity()
                    result = {"ok": True, "syntheticOnly": True, "endpoint": ENDPOINT,
                              "realDefaultNetwork": True, "realHostRoute": True, "normalAndroidTlsHealth": True,
                              "state": context.last, "actions": context.actions, "elapsedSeconds": time.monotonic() - started,
                              "apkChanged": False, "applicationDataTouched": False, "adbReverseUsed": False,
                              "tlsValidationBypassed": False, "serverRestarted": False}
                    (context.proof / "EMULATOR_NETWORK724.json").write_text(json.dumps(result, indent=2) + "\n")
                    return result
            time.sleep(2)
        expired(None, None)
    finally:
        signal.setitimer(signal.ITIMER_REAL, 0)
        signal.signal(signal.SIGALRM, old_handler)
        if previous_timer[0] > 0:
            signal.setitimer(signal.ITIMER_REAL, max(.001, previous_timer[0] - (time.monotonic() - started)), previous_timer[1])


def capture_network724(adb):
    """Nonmutating diagnostics; safe even after the deliberately stopped API."""
    context = _Preflight724(adb)
    record = {"host": context.host(), "mutationsAttempted": False}
    try:
        record["emulator"] = context.observe("failure")
    except Exception as error:
        record["emulatorErrorType"] = type(error).__name__
    (context.diagnostics / "network724-failure.json").write_text(json.dumps(record, indent=2) + "\n")
    return record
