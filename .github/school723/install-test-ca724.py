#!/usr/bin/env python3
"""Install one generated CA/hostname only in the disposable API35 emulator.

Conscrypt uses its APEX system-anchor directory on Android 14+. Bind mounts
preserve all original anchors and are visible in the zygote namespaces used by
new application processes. TLS checks in the APK remain unchanged.
"""
import hashlib
import json
import os
from pathlib import Path
import re
import shlex
import subprocess

AREA = Path(os.environ["RUNNER_TEMP"]) / "phone724"
RUNTIME = json.loads((AREA / "private/runtime.json").read_text())


def require(value, message):
    if not value:
        raise RuntimeError(message)


def run(*command):
    result = subprocess.run([str(x) for x in command], capture_output=True, timeout=90)
    require(result.returncode == 0, "The disposable emulator trust setup failed: " + str(command[0]))
    return result.stdout


def shell(command):
    return run("adb", "shell", command)


require(os.environ.get("GITHUB_ACTIONS") == "true" and os.environ.get("RUNNER_ENVIRONMENT") == "github-hosted",
        "Test CA installation is restricted to the ephemeral CI emulator.")
run("adb", "root")
run("adb", "wait-for-device")
require(shell("getprop ro.kernel.qemu").strip() == b"1" and shell("id -u").strip() == b"0",
        "Refusing to change trust on a non-emulator or unrooted device.")
require(shell("getprop ro.build.version.sdk").strip() == b"35", "This test trust setup expects the fixed API35 image.")
# Isolate only the emulator setup package observed in the failed UI dump.
# Application data, Play Services and the system ANR policy are unchanged.
sdk_setup_package = "com.google.android.googlesdksetup"
sdk_setup_line = ("package:" + sdk_setup_package).encode("ascii")
sdk_setup_present = sdk_setup_line in shell("pm list packages --user 0 " + sdk_setup_package).splitlines()
if sdk_setup_present:
    shell("pm disable-user --user 0 " + sdk_setup_package)
    shell("am force-stop --user 0 " + sdk_setup_package)
    require(sdk_setup_line in shell("pm list packages -d --user 0 " + sdk_setup_package).splitlines(),
            "The exact SDK setup package did not reach the disabled state.")
(AREA / "proof/EMULATOR_SDK_SETUP724.json").write_text(json.dumps({
    "syntheticOnly": True, "githubHostedRunner": True,
    "emulator": True, "rootUid": 0, "userId": 0,
    "package": sdk_setup_package, "present": sdk_setup_present,
    "disabled": sdk_setup_present, "forceStopped": sdk_setup_present,
    "applicationDataTouched": False, "systemAnrPolicyChanged": False
}, indent=2) + "\n", encoding="utf-8")
ca = Path(RUNTIME["caFile"])
name = run("openssl", "x509", "-in", ca, "-subject_hash_old", "-noout").decode().strip()
require(re.fullmatch(r"[0-9a-f]{8}", name), "Invalid test CA filename.")
target = "/data/local/tmp/school724-cacerts"
apex = "/apex/com.android.conscrypt/cacerts"
shell(f"test -d {apex} && test ! -e {target} && mkdir -m 0755 {target} && cp -a {apex}/. {target}/")
run("adb", "push", ca, target + "/" + name + ".0")
shell(f"chown -R 0:0 {target} && chmod 0755 {target} && chmod 0644 {target}/* && chcon -R u:object_r:system_file:s0 {target}")
hosts = "/data/local/tmp/school724-hosts"
original = shell("cat /system/etc/hosts")
require(b"school724.test" not in original, "The disposable hostname was already configured.")
local_hosts = AREA / "private/hosts"
local_hosts.write_bytes(original.rstrip() + b"\n10.0.2.2 school724.test\n")
run("adb", "push", local_hosts, hosts)
shell(f"chown 0:0 {hosts} && chmod 0644 {hosts} && chcon u:object_r:system_file:s0 {hosts}")
zygotes = shell("pidof zygote64 zygote").decode().split()
require(zygotes and all(pid.isdigit() for pid in zygotes), "No Android zygote mount namespace was found.")
resolver_pids = shell("pidof netd").decode().split()
require(resolver_pids and all(pid.isdigit() for pid in resolver_pids), "The emulator resolver process was not found.")
mounts = [(target, apex), (target, "/system/etc/security/cacerts"), (hosts, "/system/etc/hosts")]
for source, destination in mounts:
    command = "mount --bind " + shlex.quote(source) + " " + shlex.quote(destination)
    shell(command)
    for pid in zygotes:
        shell("nsenter -t " + pid + " -m -- " + command)
    if destination == "/system/etc/hosts":
        for pid in resolver_pids:
            shell("nsenter -t " + pid + " -m -- " + command)
for pid in zygotes:
    visible = shell("nsenter -t " + pid + " -m -- sha256sum " + apex + "/" + name + ".0").decode().split()[0]
    require(visible == hashlib.sha256(ca.read_bytes()).hexdigest(), "The test CA is not visible to new application processes.")
for pid in zygotes + resolver_pids:
    visible_hosts = shell("nsenter -t " + pid + " -m -- cat /system/etc/hosts")
    require(b"10.0.2.2 school724.test" in visible_hosts, "The disposable hostname is not visible to the application resolver.")
shell("am force-stop com.alhumairi.schoolmanagement")
(AREA / "proof/TEST_TLS724.json").write_text(json.dumps({"syntheticOnly": True,
    "androidApi": 35, "testCaSha256": hashlib.sha256(ca.read_bytes()).hexdigest(),
    "hostname": "school724.test", "hostMapping": "10.0.2.2", "systemAnchorsPreserved": True,
    "applicationCertificateValidationChanged": False, "trustInstalledInZygoteNamespaces": len(zygotes),
    "hostnameInstalledInResolverNamespaces": len(resolver_pids)}, indent=2) + "\n")
