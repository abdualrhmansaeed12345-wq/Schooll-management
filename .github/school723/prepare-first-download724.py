#!/usr/bin/env python3
"""Prepare the exact APK and a private real SyncApi/PostgreSQL fixture.

All generated credentials, TLS private keys and database files remain in the
ephemeral runner's private directory. Only hashes and measurements are proof.
The APK's production code and the tested server package are left unchanged.
"""
from __future__ import annotations

import hashlib
import json
import os
from pathlib import Path
import re
import secrets
import shutil
import signal
import socket
import stat
import subprocess
import sys
import time
import urllib.error
import urllib.request
import zipfile

AREA = Path(os.environ["RUNNER_TEMP"]) / "phone724"
PRIVATE = AREA / "private"
PROOF = AREA / "proof"
REPOSITORY = Path(os.environ["GITHUB_WORKSPACE"])
APP = REPOSITORY / os.environ["APP"]
DEVICE_ENDPOINT = "https://school724.test:7464/api/sync"
DATABASE = "school724_device"
OWNER = "school724_owner"
DB_APP = "school724_app"


def require(value, message):
    if not value:
        raise RuntimeError(message)


def run(command, *, env=None, cwd=None, input=None, timeout=180):
    result = subprocess.run([str(value) for value in command], env=env, cwd=cwd,
                            input=input, capture_output=True, timeout=timeout)
    if result.returncode:
        # Commands can carry generated test credentials. Never print argv or
        # subprocess exceptions into the public workflow log.
        PRIVATE.mkdir(parents=True, exist_ok=True, mode=0o700)
        log = PRIVATE / "prepare-error.log"
        log.write_bytes(result.stdout + b"\n" + result.stderr)
        os.chmod(log, 0o600)
        raise RuntimeError("Fixture preparation command failed: " + Path(str(command[0])).name)
    return result.stdout


def digest(path):
    with Path(path).open("rb") as stream:
        return hashlib.file_digest(stream, "sha256").hexdigest()


def apk_payload(path):
    # APK v2/v3 signing blocks are outside ZIP entries. With v1 explicitly
    # disabled, resigning must leave every package entry byte-for-byte equal.
    entries = {}
    with zipfile.ZipFile(path) as archive:
        for item in archive.infolist():
            require(item.filename not in entries, "The APK contains duplicate ZIP entries.")
            with archive.open(item) as stream:
                entries[item.filename] = {"sha256": hashlib.file_digest(stream, "sha256").hexdigest(),
                                          "bytes": item.file_size}
    return entries


def write_json(path, value, private=False):
    path.write_text(json.dumps(value, ensure_ascii=False, indent=2) + "\n")
    if private:
        os.chmod(path, 0o600)


def checked_sums(directory):
    for line in (directory / "SHA256SUMS.txt").read_text().splitlines():
        sha, filename = line.split(maxsplit=1)
        filename = filename.lstrip("*")
        require(re.fullmatch(r"[a-f0-9]{64}", sha) and Path(filename).name == filename,
                "Invalid artifact checksum entry.")
        require(digest(directory / filename) == sha, "Artifact checksum mismatch.")



def source_subject724(inputs, app_tree):
    """Keep the built application subject separate from its test harness revision."""
    source = os.environ.get("SCHOOL724_SOURCE_COMMIT")
    build = os.environ.get("SCHOOL724_BUILD_RUN")
    require((source is None) == (build is None), "Both reusable build references are required.")
    reuse = source is not None
    source = source if reuse else os.environ["GITHUB_SHA"]
    build = build if reuse else os.environ["GITHUB_RUN_ID"]
    require(re.fullmatch(r"[a-f0-9]{40}", source or "") and re.fullmatch(r"[1-9][0-9]*", build or ""),
            "Invalid immutable application build subject.")
    build = int(build)
    require((inputs / "SOURCE_COMMIT.txt").read_text().strip() == source,
            "The APK inputs belong to another source commit.")
    report = json.loads((inputs / "ANDROID723_SIGNING_INPUT_REPORT.json").read_text())
    require(report["buildCommit"] == source and report["buildRun"] == build
            and report["applicationTree"] == app_tree
            and report["versionCode"] == 723 and report["versionName"] == "13.10.531"
            and report["ownerPrivateKeyUsed"] is False and report["deliverySigned"] is False,
            "The signed-input report does not identify the exact application under test.")
    for name, expected in report["files"].items():
        require(Path(name).name == name and re.fullmatch(r"[a-f0-9]{64}", expected)
                and digest(inputs / name) == expected, "A reported signing input differs.")
    if reuse:
        repository = "abdu7341311-byte/School-management"
        require(os.environ.get("GITHUB_REPOSITORY") == repository
                and os.environ.get("GITHUB_REF") == "refs/heads/ci/724-first-download",
                "Artifact reuse is confined to the isolated first-download retest branch.")
        run_meta = json.loads(run(["gh", "api", f"repos/{repository}/actions/runs/{build}"]))
        require(run_meta["head_sha"] == source and run_meta["head_branch"] == "fix/723-large-school-capacity"
                and run_meta["path"].split("@")[0] == ".github/workflows/school723-android.yml"
                and run_meta["event"] in ("push", "workflow_dispatch"),
                "The reused artifacts are not from the intended Android source workflow.")
        jobs = json.loads(run(["gh", "api", f"repos/{repository}/actions/runs/{build}/jobs?per_page=100&filter=latest"]))
        require(jobs["total_count"] == len(jobs["jobs"]), "The source job list is incomplete.")
        for name in ("Build APK and AAB from committed source", "Build and test compatible Sync API without deploying it"):
            matches = [job for job in jobs["jobs"] if job["name"] == name]
            require(len(matches) == 1 and matches[0]["status"] == "completed" and matches[0]["conclusion"] == "success",
                    "A source package job has not succeeded for these exact artifacts.")
    subject = {"sourceCommit": source, "buildRun": build, "applicationTree": app_tree,
               "harnessCommit": os.environ["GITHUB_SHA"], "harnessRun": int(os.environ["GITHUB_RUN_ID"]),
               "reusedExactBuildArtifacts": reuse}
    write_json(PROOF / "SOURCE_SUBJECT724.json", subject)
    return subject


def cleanup():
    path = PRIVATE / "processes.json"
    if not path.exists():
        return
    for item in reversed(json.loads(path.read_text())):
        pid = int(item["pid"])
        try:
            command = Path(f"/proc/{pid}/cmdline").read_bytes().replace(b"\0", b" ").decode()
            require(str(PRIVATE) in item["ownedPath"] and item["ownedPath"] in command,
                    "Refusing to stop an unowned fixture process.")
            os.kill(pid, signal.SIGTERM)
        except ProcessLookupError:
            pass
        except FileNotFoundError:
            pass


def prepare():
    require(os.environ.get("GITHUB_ACTIONS") == "true" and os.environ.get("RUNNER_OS") == "Linux"
            and os.environ.get("RUNNER_ENVIRONMENT") == "github-hosted",
            "This fixture is restricted to an ephemeral GitHub-hosted Linux runner.")
    require(re.fullmatch(r"[a-f0-9]{40}", os.environ["GITHUB_SHA"]), "Missing committed source identity.")
    require(not PRIVATE.exists(), "The first-download private directory must be new.")
    PRIVATE.mkdir(parents=True, mode=0o700)
    PROOF.mkdir(parents=True, exist_ok=True)
    inputs = AREA / "inputs"
    checked_sums(inputs)
    app_tree = run(["git", "rev-parse", "HEAD:" + os.environ["APP"]], cwd=REPOSITORY).decode().strip()
    require((inputs / "app-tree.txt").read_text().strip() == app_tree, "The APK source tree changed.")
    subject = source_subject724(inputs, app_tree)

    tools = Path(os.environ["ANDROID_HOME"]) / "build-tools/36.0.0"
    require((tools / "apksigner").is_file(), "Android build-tools 36 are required.")
    qa_env = os.environ.copy()
    qa_env["SCHOOL724_QA_PASS"] = secrets.token_hex(32)
    key = PRIVATE / "emulator-only.p12"
    run(["keytool", "-genkeypair", "-storetype", "PKCS12", "-keystore", key, "-alias", "emulator",
         "-keyalg", "RSA", "-keysize", "4096", "-dname", "CN=Temporary First Download QA 724",
         "-validity", "2", "-storepass:env", "SCHOOL724_QA_PASS"], env=qa_env)
    apk = AREA / "SchoolManagement-723-first-download-QA.apk"
    run([tools / "apksigner", "sign", "--ks", key, "--ks-pass", "env:SCHOOL724_QA_PASS",
         "--v1-signing-enabled", "false", "--v2-signing-enabled", "true", "--v3-signing-enabled", "true",
         "--v4-signing-enabled", "false",
         "--out", apk, inputs / "placeholder-723.apk.tmp"], env=qa_env)
    key.unlink()
    del qa_env["SCHOOL724_QA_PASS"]
    (PROOF / "apk-verification.txt").write_bytes(run([tools / "apksigner", "verify", "--verbose", apk]))
    run([tools / "zipalign", "-P", "16", "-c", "4", apk])
    payload = apk_payload(inputs / "placeholder-723.apk.tmp")
    require(apk_payload(apk) == payload, "Resigning changed an application payload entry.")
    payload_sha = hashlib.sha256(json.dumps(payload, sort_keys=True, separators=(",", ":")).encode()).hexdigest()
    manifest = run([tools / "aapt", "dump", "badging", apk]).decode()
    require("package: name='com.alhumairi.schoolmanagement' versionCode='723' versionName='13.10.531'" in manifest,
            "The tested APK identity/version is unexpected.")
    (PROOF / "apk-manifest.txt").write_text(manifest)

    server_inputs = AREA / "server-inputs"
    checked_sums(server_inputs)
    report = json.loads((server_inputs / "SYNC723-PACKAGE-REPORT.json").read_text())
    require(report["ok"] is True and report["actualPackageVerified"] is True
            and report["sourceCommit"] == subject["sourceCommit"], "The real server package is not from this source.")
    archive = server_inputs / report["package"]
    require(archive.name == "SchoolManagement.SyncApi-723-linux-x64-QA.zip"
            and digest(archive) == report["sha256"], "The server package digest changed.")
    package_name = "SchoolManagement.SyncApi-723-linux-x64"
    with zipfile.ZipFile(archive) as source:
        require(source.testzip() is None, "The server package ZIP is corrupt.")
        for member in source.infolist():
            path = Path(member.filename)
            require(not path.is_absolute() and ".." not in path.parts and path.parts[0] == package_name
                    and "\\" not in member.filename and not stat.S_ISLNK(member.external_attr >> 16),
                    "Unsafe server package member.")
        source.extractall(PRIVATE)
    package = PRIVATE / package_name
    package_manifest = json.loads((package / "PACKAGE_MANIFEST.json").read_text())
    for relative, sha in package_manifest["files"].items():
        require(not Path(relative).is_absolute() and ".." not in Path(relative).parts
                and digest(package / relative) == sha, "The real server package contents changed.")
    server = package / "app/SchoolManagement.SyncApi"
    os.chmod(server, 0o755)
    require(digest(server.parent / "SchoolManagement.SyncApi.dll") == report["backendSha256"], "The server runtime is not the packaged runtime.")

    tls = PRIVATE / "tls"
    tls.mkdir(mode=0o700)
    run(["openssl", "req", "-x509", "-newkey", "rsa:2048", "-nodes", "-days", "2",
         "-keyout", tls / "ca-key.pem", "-out", tls / "ca.pem", "-subj", "/CN=School724 disposable emulator test CA",
         "-addext", "basicConstraints=critical,CA:TRUE", "-addext", "keyUsage=critical,keyCertSign,cRLSign"])
    run(["openssl", "req", "-new", "-newkey", "rsa:2048", "-nodes", "-keyout", tls / "server-key.pem",
         "-out", tls / "server.csr", "-subj", "/CN=school724.test"])
    (tls / "server.ext").write_text("basicConstraints=critical,CA:FALSE\nkeyUsage=critical,digitalSignature,keyEncipherment\nextendedKeyUsage=serverAuth\nsubjectAltName=DNS:school724.test,IP:127.0.0.1,IP:10.0.2.2\n")
    run(["openssl", "x509", "-req", "-in", tls / "server.csr", "-CA", tls / "ca.pem",
         "-CAkey", tls / "ca-key.pem", "-CAcreateserial", "-days", "2", "-sha256",
         "-extfile", tls / "server.ext", "-out", tls / "server.pem"])
    api_env = os.environ.copy()
    api_env["SCHOOL724_CERT_PASS"] = secrets.token_hex(32)
    run(["openssl", "pkcs12", "-export", "-out", tls / "server.pfx", "-inkey", tls / "server-key.pem",
         "-in", tls / "server.pem", "-certfile", tls / "ca.pem", "-passout", "env:SCHOOL724_CERT_PASS"], env=api_env)
    for file in tls.iterdir():
        os.chmod(file, 0o600)

    candidates = sorted(Path("/usr/lib/postgresql").glob("*/bin/initdb"), key=lambda p: int(p.parents[1].name))
    require(candidates, "PostgreSQL binaries are unavailable.")
    pg = candidates[-1].parent
    with socket.socket() as port:
        port.bind(("127.0.0.1", 0))
        pg_port = port.getsockname()[1]
    cluster = PRIVATE / "pgdata"
    run([pg / "initdb", "-D", cluster, "-U", OWNER, "-A", "trust", "--no-locale", "--encoding=UTF8"])
    processes = []

    def launch(command, environment, logfile, owned):
        with logfile.open("wb") as output:
            process = subprocess.Popen([str(x) for x in command], env=environment,
                                       cwd=server.parent if owned == str(server) else PRIVATE,
                                       stdin=subprocess.DEVNULL, stdout=output, stderr=subprocess.STDOUT)
        os.chmod(logfile, 0o600)
        processes.append({"pid": process.pid, "ownedPath": owned})
        write_json(PRIVATE / "processes.json", processes, private=True)
        return process

    pg_process = launch([pg / "postgres", "-D", cluster, "-h", "127.0.0.1", "-k", "", "-p", str(pg_port),
                         "-c", "max_connections=25", "-c", "shared_buffers=64MB"], os.environ.copy(),
                        PRIVATE / "postgres.log", str(cluster))
    pg_env = os.environ.copy()
    pg_env.update(PGHOST="127.0.0.1", PGPORT=str(pg_port), PGUSER=OWNER, PGDATABASE=DATABASE)
    psql = [pg / "psql", "-X", "-q", "-A", "-t", "-v", "ON_ERROR_STOP=1"]
    ready = False
    for _ in range(150):
        probe = subprocess.run([str(x) for x in psql] + ["-d", "postgres", "-c", "SELECT 1"],
                               env=pg_env, capture_output=True)
        if probe.returncode == 0:
            ready = True
            break
        require(pg_process.poll() is None, "The private PostgreSQL process exited.")
        time.sleep(.2)
    require(ready, "The private PostgreSQL cluster did not become ready.")
    run(psql + ["-d", "postgres"], env=pg_env,
        input=(f"CREATE ROLE {DB_APP} LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE;\n").encode())

    def create_database(name):
        require(name in ("school724_smoke", DATABASE), "Unexpected private test database name.")
        environment = {**pg_env, "PGDATABASE": name}
        run(psql + ["-d", "postgres"], env=pg_env, input=(f"CREATE DATABASE {name};\n").encode())
        for folder in ("Sql", "HostedSql"):
            for schema in sorted((APP / "ServerV2/SchoolManagement.SyncApi" / folder).glob("*.sql")):
                run(psql, env=environment, input=schema.read_bytes())
        run(psql, env=environment, input=(f"GRANT CONNECT ON DATABASE {name} TO {DB_APP}; GRANT USAGE ON SCHEMA public TO {DB_APP}; "
            f"GRANT SELECT,INSERT,UPDATE,DELETE ON ALL TABLES IN SCHEMA public TO {DB_APP}; "
            f"GRANT USAGE,SELECT,UPDATE ON ALL SEQUENCES IN SCHEMA public TO {DB_APP};").encode())
        return environment

    api_env.update(NativeApi__Enabled="true", NativeApi__AllowSchoolRegistration="true",
                   NativeApi__HostedRegistration489Enabled="true", NativeApi__HostedPublicEndpoint489=DEVICE_ENDPOINT,
                   ASPNETCORE_URLS="http://127.0.0.1:7463;https://127.0.0.1:7464",
                   ASPNETCORE_Kestrel__Certificates__Default__Path=str(tls / "server.pfx"),
                   ASPNETCORE_Kestrel__Certificates__Default__Password=api_env["SCHOOL724_CERT_PASS"])

    def start_api(name):
        environment = {**api_env, "SCHOOL_DB_CONNECTION":
            f"Host=127.0.0.1;Port={pg_port};Database={name};Username={DB_APP};Pooling=false;Timeout=10;Command Timeout=120"}
        process = launch([server], environment, PRIVATE / (name + "-server.log"), str(server))
        healthy = False
        for _ in range(150):
            require(process.poll() is None, "The packaged SyncApi exited; see the private server log.")
            try:
                request = urllib.request.Request("http://127.0.0.1:7463/api/sync", b'{"action":"health"}', {"Content-Type": "application/json"})
                with urllib.request.urlopen(request, timeout=3) as response:
                    healthy = json.load(response).get("ok") is True
                if healthy:
                    break
            except (OSError, urllib.error.URLError):
                pass
            time.sleep(.2)
        require(healthy, "The real SyncApi did not become healthy.")
        return process

    def seed_database(environment, name, rows, minimum):
        destination = PRIVATE / name
        result = subprocess.run([sys.executable, str(APP / "Tests/FirstDownload724/seed-server724.py"),
                             "--endpoint", "http://127.0.0.1:7463/api/sync", "--device-endpoint", DEVICE_ENDPOINT,
                             "--psql", str(pg / "psql"), "--output", str(destination), "--rows", str(rows),
                             "--minimum-body-bytes", str(minimum)], env=environment,
                            capture_output=True, timeout=1800)
        logfile = PRIVATE / (name + "-seed.log")
        logfile.write_bytes(result.stdout + b"\n" + result.stderr)
        os.chmod(logfile, 0o600)
        require(result.returncode == 0, "The real PostgreSQL/API fixture failed at " + name + "; see its private seed log.")
        return destination

    # Catch real SQL/schema/authentication incompatibilities on 128 rows before
    # spending time and disk on the independently created >1 GiB database.
    smoke_environment = create_database("school724_smoke")
    smoke_process = start_api("school724_smoke")
    smoke_dir = seed_database(smoke_environment, "smoke", 128, 0)
    smoke = json.loads((smoke_dir / "seed-proof.json").read_text())
    require(smoke["serverRows"] == 128 and smoke["productionManagerGrant"] is True,
            "The real 128-row seed/auth smoke failed.")
    shutil.copyfile(smoke_dir / "seed-proof.json", PROOF / "seed-smoke724.json")
    smoke_process.terminate()
    try:
        smoke_process.wait(timeout=30)
    except subprocess.TimeoutExpired:
        smoke_process.kill()
        smoke_process.wait(timeout=10)
    processes[:] = [row for row in processes if row["pid"] != smoke_process.pid]
    write_json(PRIVATE / "processes.json", processes, private=True)
    print(json.dumps({"firstDownload724": "real-seed-auth-smoke-passed", "rows": 128}), flush=True)

    environment = create_database(DATABASE)
    start_api(DATABASE)
    seed_dir = seed_database(environment, "download", 16640, 1024**3)
    seed = json.loads((seed_dir / "seed-proof.json").read_text())
    require(seed["attachmentUtf8Bytes"] > 1024**3 and seed["productionManagerGrant"] is True
            and seed["managerGrantFabricated"] is False, "The seeded API fixture lacks its size/authentication proof.")
    shutil.copyfile(seed_dir / "seed-proof.json", PROOF / "seed-proof.json")
    shutil.copyfile(seed_dir / "attachments-sha256.jsonl", PROOF / "attachments-sha256.jsonl")
    write_json(PRIVATE / "runtime.json", {"pgBin": str(pg), "pgPort": pg_port, "pgOwner": OWNER,
        "pgDatabase": DATABASE, "privateConfig": str(seed_dir / "private-config.json"), "caFile": str(tls / "ca.pem")}, private=True)
    write_json(PROOF / "BUILD_INPUTS724.json", {**subject,
        "applicationId": "com.alhumairi.schoolmanagement", "versionCode": 723,
        "apkSha256": digest(apk), "placeholderApkSha256": digest(inputs / "placeholder-723.apk.tmp"),
        "payloadEntrySha256": payload_sha, "payloadEntries": len(payload), "resignedPayloadUnchanged": True,
        "serverPackageSha256": report["sha256"], "backendSha256": report["backendSha256"],
        "signatureMode": "qa", "serverSourceCommit": report["sourceCommit"],
        "syntheticOnly": True, "normalTlsValidation": True})
    run(["sudo", "chmod", "a+rw", "/dev/kvm"])
    require(shutil.disk_usage(AREA).free >= 12 * 1024**3,
            "Insufficient disk remains for the emulator and downloaded school.")
    print(json.dumps({"firstDownload724": "prepared", "rows": seed["serverRows"],
                      "attachmentUtf8Bytes": seed["attachmentUtf8Bytes"], "realServerPackage": True}))


if __name__ == "__main__":
    if len(sys.argv) > 1 and sys.argv[1] == "cleanup":
        cleanup()
    else:
        try:
            prepare()
        except BaseException:
            cleanup()
            raise
