#!/usr/bin/env python3
"""Exercise the real first-download fixture before the expensive Android job.

Runs only in an ephemeral hosted CI runner. The actual SyncApi authenticates a
128-row synthetic school against a fresh private PostgreSQL cluster. This is a
fixture/API smoke check, never a large-school or Android capacity claim.
"""
from __future__ import annotations

import argparse
import json
import os
from pathlib import Path
import re
import socket
import subprocess
import sys
import time
import urllib.error
import urllib.request


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--server", type=Path, required=True)
    args = parser.parse_args()
    if not (os.environ.get("GITHUB_ACTIONS") == "true" and os.environ.get("RUNNER_ENVIRONMENT") == "github-hosted"
            and os.environ.get("RUNNER_OS") == "Linux"):
        raise RuntimeError("This fixture requires a disposable hosted Linux runner.")
    root = Path(os.environ["GITHUB_WORKSPACE"])
    app = root / os.environ["APP"]
    server = args.server.resolve(strict=True)
    area = Path(os.environ["RUNNER_TEMP"]) / "bootstrap724-smoke"
    private, public = area / "private", area / "proof"
    private.mkdir(parents=True, mode=0o700)
    public.mkdir()
    processes = []
    phase = "initializing"

    def run(command, *, env=None, data=None, timeout=180):
        result = subprocess.run([str(item) for item in command], env=env, input=data,
                                capture_output=True, timeout=timeout)
        if result.returncode:
            (private / "command-error.log").write_bytes(result.stdout + b"\n" + result.stderr)
            raise RuntimeError("Fixture command failed during " + phase)
        return result.stdout

    def launch(command, env, name):
        with (private / name).open("wb") as log:
            process = subprocess.Popen([str(item) for item in command], env=env, cwd=server.parent,
                                       stdin=subprocess.DEVNULL, stdout=log, stderr=subprocess.STDOUT)
        processes.append(process)
        return process

    def free_port():
        with socket.socket() as sock:
            sock.bind(("127.0.0.1", 0))
            return sock.getsockname()[1]

    try:
        pg = sorted(Path("/usr/lib/postgresql").glob("*/bin/initdb"), key=lambda path: int(path.parents[1].name))[-1].parent
        pg_port, api_port = free_port(), free_port()
        while api_port == pg_port:
            api_port = free_port()
        cluster = private / "pgdata"
        run([pg / "initdb", "-D", cluster, "-U", "school724_owner", "-A", "trust", "--no-locale", "--encoding=UTF8"])
        postgres = launch([pg / "postgres", "-D", cluster, "-h", "127.0.0.1", "-k", "", "-p", str(pg_port),
                           "-c", "max_connections=20", "-c", "shared_buffers=32MB"], os.environ.copy(), "postgres.log")
        environment = os.environ.copy()
        environment.update(PGHOST="127.0.0.1", PGPORT=str(pg_port), PGUSER="school724_owner", PGDATABASE="school724_smoke")
        psql = [pg / "psql", "-X", "-q", "-A", "-t", "-v", "ON_ERROR_STOP=1"]
        phase = "starting-private-postgres"
        deadline = time.monotonic() + 30
        while time.monotonic() < deadline:
            probe = subprocess.run([str(item) for item in psql] + ["-d", "postgres", "-c", "SELECT 1"],
                                   env=environment, capture_output=True)
            if probe.returncode == 0:
                break
            if postgres.poll() is not None:
                raise RuntimeError("Private PostgreSQL exited.")
            time.sleep(.2)
        else:
            raise RuntimeError("Private PostgreSQL did not become ready.")
        run(psql + ["-d", "postgres"], env=environment,
            data=b"CREATE ROLE school724_app LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE; CREATE DATABASE school724_smoke;")
        for folder in ("Sql", "HostedSql"):
            for script in sorted((app / "ServerV2/SchoolManagement.SyncApi" / folder).glob("*.sql")):
                phase = "schema-" + folder + "/" + script.name
                run(psql, env=environment, data=script.read_bytes())
        phase = "granting-local-fixture-permissions"
        run(psql, env=environment, data=b"GRANT CONNECT ON DATABASE school724_smoke TO school724_app; GRANT USAGE ON SCHEMA public TO school724_app; GRANT SELECT,INSERT,UPDATE,DELETE ON ALL TABLES IN SCHEMA public TO school724_app; GRANT USAGE,SELECT,UPDATE ON ALL SEQUENCES IN SCHEMA public TO school724_app;")
        api_env = os.environ.copy()
        api_env.update(SCHOOL_DB_CONNECTION=f"Host=127.0.0.1;Port={pg_port};Database=school724_smoke;Username=school724_app;Pooling=false;Timeout=10;Command Timeout=85",
                       NativeApi__Enabled="true", NativeApi__AllowSchoolRegistration="true",
                       NativeApi__HostedRegistration489Enabled="true", NativeApi__HostedPublicEndpoint489="https://school724.test:7464/api/sync",
                       ASPNETCORE_URLS=f"http://127.0.0.1:{api_port}", DOTNET_ENVIRONMENT="Production", Logging__LogLevel__Default="Warning")
        api = launch([server], api_env, "server.log")
        endpoint = f"http://127.0.0.1:{api_port}/api/sync"
        phase = "starting-real-sync-api"
        deadline = time.monotonic() + 45
        while time.monotonic() < deadline:
            if api.poll() is not None:
                raise RuntimeError("Real SyncApi exited.")
            try:
                request = urllib.request.Request(endpoint, b'{"action":"health"}', {"Content-Type": "application/json"})
                with urllib.request.urlopen(request, timeout=2) as response:
                    if json.load(response).get("ok") is True:
                        break
            except (OSError, urllib.error.URLError):
                pass
            time.sleep(.2)
        else:
            raise RuntimeError("Real SyncApi did not become healthy.")
        phase = "registration-authentication-and-128-rows"
        output = private / "seed"
        run([sys.executable, app / "Tests/FirstDownload724/seed-server724.py", "--endpoint", endpoint,
             "--device-endpoint", "https://school724.test:7464/api/sync", "--psql", pg / "psql", "--output", output,
             "--rows", "128", "--minimum-body-bytes", "0"], env=environment, timeout=180)
        proof = json.loads((output / "seed-proof.json").read_text())
        if not (proof.get("serverRows") == 128 and proof.get("productionManagerChallenge") is True
                and proof.get("productionManagerGrant") is True and proof.get("managerGrantFabricated") is False
                and proof.get("firstPageHashesVerified") is True and proof.get("fullDownloadVerified") is False):
            raise RuntimeError("The actual small seed/authentication proof is incomplete.")
        proof.update(sourceCommit=os.environ["GITHUB_SHA"], androidCapacityTest=False)
        (public / "SEED_SMOKE724.json").write_text(json.dumps(proof, indent=2) + "\n")
        print(json.dumps({"seedSmoke724": "passed", "rows": 128, "realManagerGrant": True, "androidCapacityTest": False}))
    except Exception as error:
        # Keep credentials and response bodies private. Only generic failure
        # phases and redacted SQL/seed error headings are retained for CI.
        headings = []
        for path in (private / "command-error.log", private / "seed/private-postgres-error.log"):
            if path.exists():
                for line in path.read_text(errors="replace").splitlines():
                    if line.startswith(("ERROR:", "RuntimeError:")):
                        line = re.sub(r"MG375-[a-f0-9]{64}", "[grant]", line)
                        line = re.sub(r"(['\"])[^'\"]*\1", "[value]", line)
                        headings.append(line[:400])
        failure = {"ok": False, "phase": phase, "type": type(error).__name__, "headings": headings[:6]}
        (public / "FAILURE724.json").write_text(json.dumps(failure, indent=2) + "\n")
        print(json.dumps(failure))
        raise SystemExit(1) from None
    finally:
        for process in reversed(processes):
            if process.poll() is None:
                process.terminate()
                try:
                    process.wait(timeout=10)
                except subprocess.TimeoutExpired:
                    process.kill()
                    process.wait(timeout=10)


if __name__ == "__main__":
    main()
