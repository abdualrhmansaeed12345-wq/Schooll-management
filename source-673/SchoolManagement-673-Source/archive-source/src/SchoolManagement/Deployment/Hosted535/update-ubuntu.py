"""Update one explicitly selected, already initialized hosted API instance.

OPERATIONAL RUNNER: do not import or execute this module in tests. Pure tests
import hosted_contract494 only. --check is optional and read-only; --apply runs
the official systemd lifecycle for the selected service after internal rechecks.
No schema initialization, migration, account call, network-provider change or
automatic database restore is implemented here.
"""
from __future__ import annotations

import argparse
from datetime import datetime, timezone
import hashlib
import json
import os
from pathlib import Path
import selectors
import shutil
import stat
import subprocess
import sys
import time
import urllib.request
import uuid

sys.dont_write_bytecode = True
import hosted_contract494 as contract
import bootstrap_secret508 as bootstrap


PROPERTY_NAMES = ("Id", "FragmentPath", "DropInPaths", "NeedDaemonReload", "LoadState",
                  "ActiveState", "SubState", "MainPID", "User", "Group", "WorkingDirectory", "Transient")
EXECUTABLES = frozenset({"/usr/bin/systemctl", "/usr/bin/pg_dump", "/usr/bin/pg_restore"})


def now():
    return datetime.now(timezone.utc).isoformat()


def protected(path: Path, *, private=False, directory=False):
    contract.reject_links(path)
    try:
        info = path.stat()
    except FileNotFoundError:
        raise contract.ContractError("PROTECTED_PATH_MISSING") from None
    contract.require((stat.S_ISDIR(info.st_mode) if directory else stat.S_ISREG(info.st_mode)), "PROTECTED_PATH_TYPE_INVALID")
    contract.require(info.st_uid == 0 and info.st_mode & (0o077 if private else 0o022) == 0, "PROTECTED_PATH_PERMISSIONS_INVALID")
    for parent in path.parents:
        meta = parent.stat()
        contract.require(meta.st_uid == 0 and meta.st_mode & 0o022 == 0, "PROTECTED_PARENT_PERMISSIONS_INVALID")
    return info


def read_protected(path: Path, limit: int, *, private=False):
    info = protected(path, private=private)
    contract.require(0 < info.st_size <= limit, "PROTECTED_FILE_SIZE_INVALID")
    with path.open("rb") as stream:
        data = stream.read(limit + 1)
    contract.require(len(data) == info.st_size and len(data) <= limit, "PROTECTED_FILE_CHANGED_DURING_READ")
    return data


def decode(data: bytes):
    try:
        return data.decode("utf-8")
    except UnicodeError:
        raise contract.ContractError("CONFIGURATION_ENCODING_INVALID") from None


def executable(path: str):
    contract.require(path in EXECUTABLES, "EXECUTABLE_NOT_ALLOWLISTED")
    full = Path(path)
    resolved = full.resolve(strict=True)
    contract.require(str(resolved).startswith("/usr/"), "SYSTEM_EXECUTABLE_REDIRECTED")
    # Ubuntu may use root-owned links for PostgreSQL client wrappers.
    for item in (resolved, *resolved.parents):
        metadata = item.stat()
        contract.require(metadata.st_uid == 0 and metadata.st_mode & 0o022 == 0, "SYSTEM_EXECUTABLE_PERMISSIONS_INVALID")
    contract.require(resolved.is_file() and os.access(full, os.X_OK), "SYSTEM_EXECUTABLE_UNAVAILABLE")


def run(argv: list[str], code: str, *, capture=False, env=None, timeout=45, output_limit=65536):
    executable(argv[0])
    safe_env = {"PATH": "/usr/sbin:/usr/bin:/sbin:/bin", "LANG": "C.UTF-8", "SYSTEMD_PAGER": "", "SYSTEMD_COLORS": "0"}
    if env is not None:
        contract.require(set(env).issubset({"PGPASSFILE", "PGSSLMODE", "PGCONNECT_TIMEOUT"}), "CHILD_ENVIRONMENT_UNSUPPORTED")
        safe_env.update(env)
    try:
        if capture:
            output = bytearray()
            deadline = time.monotonic() + timeout
            with subprocess.Popen(argv, cwd="/", env=safe_env, stdin=subprocess.DEVNULL,
                                  stdout=subprocess.PIPE, stderr=subprocess.DEVNULL, close_fds=True) as child:
                try:
                    with selectors.DefaultSelector() as selector:
                        selector.register(child.stdout, selectors.EVENT_READ)
                        while True:
                            remaining = deadline - time.monotonic()
                            if remaining <= 0:
                                raise contract.ContractError(code + "_UNCONFIRMED")
                            if not selector.select(min(1, remaining)):
                                continue
                            block = os.read(child.stdout.fileno(), min(65536, output_limit + 1 - len(output)))
                            if not block:
                                break
                            output.extend(block)
                            contract.require(len(output) <= output_limit, "SYSTEM_METADATA_SIZE_LIMIT")
                    returncode = child.wait(timeout=max(1, deadline - time.monotonic()))
                    contract.require(type(returncode) is int and returncode == 0, code)
                    return decode(bytes(output))
                except BaseException:
                    if child.poll() is None:
                        child.kill()  # Only this directly created, allowlisted child.
                    child.wait(timeout=5)
                    raise
        completed = subprocess.run(argv, cwd="/", env=safe_env, stdin=subprocess.DEVNULL,
                                   stdout=subprocess.DEVNULL,
                                   stderr=subprocess.DEVNULL, timeout=timeout, check=False, close_fds=True)
    except (OSError, subprocess.TimeoutExpired):
        raise contract.ContractError(code + "_UNCONFIRMED") from None
    contract.require(type(completed.returncode) is int and completed.returncode == 0, code)
    return 0


def service_properties(service):
    contract.unit_name(service)
    args = ["/usr/bin/systemctl", "show", "--no-pager"] + ["--property=" + key for key in PROPERTY_NAMES] + [service]
    values = {}
    for line in run(args, "SERVICE_METADATA_FAILED", capture=True, timeout=15).splitlines():
        contract.require("=" in line, "SERVICE_METADATA_INVALID")
        key, value = line.split("=", 1)
        contract.require(key in PROPERTY_NAMES and key not in values, "SERVICE_METADATA_INVALID")
        values[key] = value
    contract.require(set(values) == set(PROPERTY_NAMES) and values["Id"] == service and values["Transient"] == "no", "SERVICE_IDENTITY_UNSUPPORTED")
    return values


def commandline(pid: str):
    contract.require(pid.isdigit() and int(pid) > 0, "SERVICE_PID_INVALID")
    path = Path("/proc") / pid / "cmdline"
    contract.reject_links(path)
    with path.open("rb") as stream:
        data = stream.read(16385)
    contract.require(0 < len(data) <= 16384 and data.endswith(b"\0"), "SERVICE_COMMANDLINE_INVALID")
    return [decode(value) for value in data[:-1].split(b"\0")]


class NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, request, file, code, message, headers, new_url):
        raise contract.ContractError("LOCAL_HEALTH_REDIRECT_REJECTED")


def health(instance, timeout=5):
    # Instance parser permits only literal127.0.0.1 and the unit's existing port.
    opener = urllib.request.build_opener(urllib.request.ProxyHandler({}), NoRedirect())
    request = urllib.request.Request(instance["loopbackEndpoint"], data=b'{"action":"health"}',
                                     headers={"Content-Type": "application/json", "Accept": "application/json"})
    try:
        with opener.open(request, timeout=timeout) as response:
            contract.require(response.status == 200 and response.url == instance["loopbackEndpoint"], "LOCAL_HEALTH_STATUS_INVALID")
            contract.require(response.headers.get_content_type() == "application/json", "LOCAL_HEALTH_CONTENT_TYPE_INVALID")
            data = contract.parse_json(response.read(131073), 131072)
        return contract.validate_health(data, instance["endpoint"])
    except contract.ContractError:
        raise
    except Exception:
        raise contract.ContractError("LOCAL_HEALTH_UNCONFIRMED") from None


def public_file_from_unit(unit):
    # This is a bounded read locator only. Full literal-unit validation follows.
    lines = [line[len("EnvironmentFile="):] for line in unit.splitlines() if line.startswith("EnvironmentFile=")]
    contract.require(len(lines) == 1, "PUBLIC_ENV_PATH_UNSUPPORTED")
    value = contract.absolute_path(lines[0], "/etc")
    contract.require(value.endswith("/public.env"), "PUBLIC_ENV_PATH_UNSUPPORTED")
    return Path(value)


def capture(args):
    contract.require(sys.platform.startswith("linux") and os.geteuid() == 0, "LINUX_ROOT_REQUIRED")
    bundle = args.package.absolute()
    contract.reject_links(bundle)
    legacy = contract.legacy_manifest(contract.read_file(Path(__file__).parent, "legacy492-manifest.json", contract.MANIFEST_LIMIT))
    candidate = contract.verify_package(bundle, legacy)
    contract.require(candidate["manifest"]["package"] == contract.PACKAGE_NAME, "LINUX_PACKAGE_REQUIRED")
    properties = service_properties(args.service)
    fragment = Path(contract.absolute_path(properties["FragmentPath"], "/etc/systemd/system"))
    unit_bytes = read_protected(fragment, 32768)
    unit = decode(unit_bytes)
    public_path = public_file_from_unit(unit)
    public_bytes = read_protected(public_path, 16384)
    instance = contract.parse_instance(args.service, unit, decode(public_bytes), properties, commandline(properties["MainPID"]))
    root = Path(instance["root"])
    protected(root, directory=True)
    contract.require(bundle != root or (root / "PACKAGE_MANIFEST.json").is_file(), "CANDIDATE_ROOT_INVALID")
    previous = contract.verify_previous(root, candidate, legacy)
    for name in previous["inventory"]:
        protected(root / name)
    credential = read_protected(Path(instance["credentialPath"]), 16384, private=True)
    pgpass = read_protected(Path(instance["pgpassPath"]), 16384, private=True)
    database = contract.database_target(decode(credential))
    contract.validate_pgpass(decode(pgpass), database)
    bindings = {"unit": contract.sha256(unit_bytes), "public": contract.sha256(public_bytes),
                "credential": contract.sha256(credential), "pgpass": contract.sha256(pgpass)}
    if instance.get("bootstrapCredentialPath"):
        bindings["bootstrapCommitment508"] = bootstrap.commitment508(
            read_protected(Path(instance["bootstrapCredentialPath"]), 4096, private=True))
    ready = health(instance)
    plan = contract.update_plan(instance, candidate, previous, bindings)
    return {"bundle": bundle, "root": root, "legacy": legacy, "candidate": candidate,
            "previous": previous, "instance": instance, "database": database,
            "bindings": bindings, "properties": properties, "plan": plan, "health": ready}


def unchanged_configuration(context):
    instance = context["instance"]
    checks = (("unit", instance["fragmentPath"], False, 32768),
              ("public", instance["publicEnvironmentPath"], False, 16384),
              ("credential", instance["credentialPath"], True, 16384),
              ("pgpass", instance["pgpassPath"], True, 16384))
    for key, name, private, limit in checks:
        contract.require(contract.sha256(read_protected(Path(name), limit, private=private)) == context["bindings"][key], "ORIGINAL_CONFIGURATION_CHANGED")
    if instance.get("bootstrapCredentialPath"):
        contract.require(bootstrap.commitment508(read_protected(Path(instance["bootstrapCredentialPath"]), 4096, private=True)) == context["bindings"]["bootstrapCommitment508"],
                         "ORIGINAL_CONFIGURATION_CHANGED")
    properties = service_properties(instance["service"])
    for key in PROPERTY_NAMES:
        if key not in ("ActiveState", "SubState", "MainPID"):
            contract.require(properties[key] == context["properties"][key], "SELECTED_SERVICE_CONFIGURATION_CHANGED")
    return properties


def wait_ready(context, seconds=60):
    started = time.monotonic()
    deadline = started + seconds
    last = "SERVICE_START_UNCONFIRMED"
    while time.monotonic() < deadline:
        try:
            properties = unchanged_configuration(context)
            contract.require(properties["ActiveState"] == "active" and properties["SubState"] == "running", "SELECTED_SERVICE_NOT_RUNNING")
            expected = context["instance"]["command"]
            contract.require(commandline(properties["MainPID"]) == expected, "SERVICE_COMMAND_CHANGED")
            return health(context["instance"], timeout=min(5, max(1, deadline - time.monotonic())))
        except contract.ContractError as error:
            last = error.code
            # Type=simple can report running before the child has executed ExecStart.
            # Never query health until argv matches, and fail a persistent mismatch.
            if "CONFIGURATION_CHANGED" in last or (last == "SERVICE_COMMAND_CHANGED" and time.monotonic() - started >= 3):
                raise
        time.sleep(1)
    raise contract.ContractError(last)


def write_new(path: Path, data: bytes, mode=0o644):
    contract.reject_links(path)
    missing = []
    parent = path.parent
    while not parent.exists():
        missing.append(parent)
        parent = parent.parent
    for directory in reversed(missing):
        directory.mkdir(mode=0o755)
        directory.chmod(0o755)
    fd = os.open(path, os.O_WRONLY | os.O_CREAT | os.O_EXCL | os.O_NOFOLLOW, mode)
    try:
        with os.fdopen(fd, "wb") as stream:
            os.fchmod(stream.fileno(), mode)
            stream.write(data)
            stream.flush()
            os.fsync(stream.fileno())
    except BaseException:
        # Only the new path whose exclusive creation succeeded in this call.
        try:
            path.unlink()
        except OSError:
            pass
        raise


def replace_file(path: Path, data: bytes, mode=0o644):
    contract.reject_links(path)
    temporary = path.with_name(path.name + ".update494-" + uuid.uuid4().hex)
    write_new(temporary, data, mode)
    try:
        os.replace(temporary, path)
    except BaseException:
        try:
            temporary.unlink()
        except OSError:
            pass
        raise


def file_hash(path: Path):
    digest = hashlib.sha256()
    with path.open("rb") as stream:
        for block in iter(lambda: stream.read(1024 * 1024), b""):
            digest.update(block)
    return digest.hexdigest()


def apply(args):
    import fcntl
    # The selected-unit lock prevents two instances of this updater from racing.
    contract.unit_name(args.service)
    protected(Path("/run"), directory=True)
    lock_root = Path("/run/school-hosted-updater494")
    if not lock_root.exists():
        lock_root.mkdir(mode=0o700)
    protected(lock_root, private=True, directory=True)
    lock_path = lock_root / (args.service + ".lock")
    lock_fd = os.open(lock_path, os.O_RDWR | os.O_CREAT | os.O_NOFOLLOW, 0o600)
    try:
        metadata = os.fstat(lock_fd)
        contract.require(stat.S_ISREG(metadata.st_mode) and metadata.st_uid == 0 and metadata.st_mode & 0o077 == 0, "UPDATE_LOCK_UNSAFE")
        try:
            fcntl.flock(lock_fd, fcntl.LOCK_EX | fcntl.LOCK_NB)
        except BlockingIOError:
            raise contract.ContractError("SELECTED_INSTANCE_UPDATE_ALREADY_RUNNING") from None
        return apply_locked(args)
    finally:
        os.close(lock_fd)


def apply_locked(args):
    context = capture(args)
    if context["previous"]["inventory"] == context["candidate"]["inventory"]:
        return {"ok": True, "status": "already-current", "plan": context["plan"], "health": context["health"], "serviceStopped": False}
    root, candidate = context["root"], context["candidate"]
    archive_root = root.with_name(root.name + "-updates494")
    contract.reject_links(archive_root)
    if archive_root.exists():
        protected(archive_root, private=True, directory=True)
    else:
        archive_root.mkdir(mode=0o700)
    run_root = archive_root / (datetime.now(timezone.utc).strftime("%Y%m%dT%H%M%SZ") + "-" + uuid.uuid4().hex)
    run_root.mkdir(mode=0o700)
    contract.require(root.stat().st_dev == run_root.stat().st_dev, "UPDATE_REQUIRES_SAME_FILESYSTEM")
    staged = run_root / "staged-package"
    staged.mkdir(mode=0o700)
    backup_app = run_root / "previous-app"
    backup_support = run_root / "previous-support"
    backup_support.mkdir(mode=0o700)
    dump = run_root / "database.dump"
    commands = contract.command_plan(context["instance"], context["database"], str(dump))
    receipt_path = run_root / "RECEIPT494.json"
    receipt = {"format": 1, "startedUtc": now(), "ok": False, "status": "preparing", "plan": context["plan"],
               "steps": [], "databaseInitialized": False, "databaseMigrated": False,
               "automaticDatabaseRestore": False, "credentialsPrinted": False,
               "receiptPath": str(receipt_path), "serviceStopped": False, "rollbackAttempted": False}
    state = {"stopAttempted": False, "appArchived": False, "newAppActivated": False, "supportChanged": []}
    old_modes = {}

    def save():
        # Diagnostics must never prevent restoration of the selected service.
        receipt["receiptPersisted"] = True
        try:
            replace_file(receipt_path, (json.dumps(receipt, indent=2, sort_keys=True) + "\n").encode(), 0o600)
            return True
        except Exception as error:
            receipt["receiptPersisted"] = False
            failures = receipt.setdefault("diagnosticWriteFailures", [])
            if len(failures) < 20:
                failures.append({"stage": receipt.get("stage", "preparing"), "errorType": type(error).__name__})
            return False

    def step(name, *, emergency=False):
        receipt["stage"] = name
        receipt["steps"].append({"name": name, "startedUtc": now(), "ok": False})
        saved = save()
        print("HOSTED_UPDATE_STAGE " + name, file=sys.stderr, flush=True)
        if not saved and not state["stopAttempted"] and not emergency:
            raise contract.ContractError("UPDATE_RECEIPT_UNWRITABLE_BEFORE_STOP")

    def done(*, emergency=False):
        receipt["steps"][-1].update(ok=True, completedUtc=now())
        saved = save()
        if not saved and not state["stopAttempted"] and not emergency:
            raise contract.ContractError("UPDATE_RECEIPT_UNWRITABLE_BEFORE_STOP")

    try:
        step("stage-verified-package")
        payload_bytes = sum((context["bundle"] / name).stat().st_size for name in candidate["inventory"])
        contract.require(shutil.disk_usage(run_root).free > payload_bytes * 2 + 16 * 1024 * 1024, "STAGING_DISK_SPACE_INSUFFICIENT")
        for name, expected in candidate["inventory"].items():
            data = contract.read_file(context["bundle"], name)
            contract.require(contract.sha256(data) == expected, "CANDIDATE_CHANGED_DURING_STAGING")
            write_new(staged / name, data, 0o755 if name.endswith(".sh") or name in ("app/SchoolManagement.SyncApi", "app/school-bridge", "app/createdump") else 0o644)
        contract.verify_package(staged, context["legacy"])
        for row in context["plan"]["supportFiles"]:
            if row["beforeSha256"] is not None:
                name = row["path"]
                data = contract.read_file(root, name)
                contract.require(contract.sha256(data) == row["beforeSha256"], "PREVIOUS_SUPPORT_CHANGED")
                old_modes[name] = stat.S_IMODE((root / name).stat().st_mode)
                write_new(backup_support / name, data, old_modes[name])
        done()

        step("backup-database-and-verify-toc")
        fd = os.open(dump, os.O_WRONLY | os.O_CREAT | os.O_EXCL | os.O_NOFOLLOW, 0o600)
        os.close(fd)
        database_env = {"PGPASSFILE": context["instance"]["pgpassPath"], "PGSSLMODE": context["database"]["sslMode"], "PGCONNECT_TIMEOUT": "10"}
        run(commands["backup"], "DATABASE_BACKUP_FAILED", env=database_env, timeout=1800)
        contract.require(dump.stat().st_size > 0, "DATABASE_BACKUP_EMPTY")
        toc = run(commands["verifyBackup"], "DATABASE_BACKUP_TOC_INVALID", capture=True, timeout=120, output_limit=4 * 1024 * 1024)
        schema = contract.validate_backup_toc(toc.encode("utf-8"))
        receipt["databaseBackup"] = {"path": str(dump), "bytes": dump.stat().st_size, "sha256": file_hash(dump), "tocVerified": True, "schemaObjects": schema, "restoreTested": False}
        done()

        step("recheck-original-state")
        fresh = capture(args)
        contract.require(fresh["plan"]["planSha256"] == context["plan"]["planSha256"], "INSTANCE_OR_PACKAGE_CHANGED_BEFORE_STOP")
        done()

        step("stop-selected-service")
        state["stopAttempted"] = True
        run(commands["stop"], "SELECTED_SERVICE_STOP_FAILED")
        properties = unchanged_configuration(context)
        contract.require(properties["ActiveState"] == "inactive" and properties["MainPID"] == "0", "SELECTED_SERVICE_STOP_UNCONFIRMED")
        receipt["serviceStopped"] = True
        contract.require(contract.verify_previous(root, candidate, context["legacy"])["inventory"] == context["previous"]["inventory"], "PREVIOUS_PAYLOAD_CHANGED_BEFORE_SWAP")
        done()

        step("activate-staged-app")
        os.rename(root / "app", backup_app)
        state["appArchived"] = True
        os.rename(staged / "app", root / "app")
        state["newAppActivated"] = True
        done()

        step("install-complete-support-payload")
        for row in context["plan"]["supportFiles"]:
            name = row["path"]
            contract.require(row["afterSha256"] is not None, "CANDIDATE_REMOVES_EXISTING_SUPPORT")
            data = contract.read_file(staged, name)
            contract.require(contract.sha256(data) == row["afterSha256"], "STAGED_SUPPORT_CHANGED")
            target = root / name
            if row["beforeSha256"] is None:
                contract.require(not target.exists() and not target.is_symlink(), "INTRODUCED_SUPPORT_PATH_OCCUPIED")
            else:
                contract.require(contract.sha256(contract.read_file(root, name)) == row["beforeSha256"], "PREVIOUS_SUPPORT_CHANGED_BEFORE_COPY")
            replace_file(target, data, 0o755 if name.endswith(".sh") or name in ("app/SchoolManagement.SyncApi", "app/school-bridge", "app/createdump") else 0o644)
            state["supportChanged"].append(row)
        contract.verify_package(root, context["legacy"])
        unchanged_configuration(context)
        done()

        step("start-selected-service-and-verify-hosted-api")
        run(commands["start"], "SELECTED_SERVICE_START_FAILED")
        receipt["healthAfter"] = wait_ready(context)
        contract.verify_package(root, context["legacy"])
        done()
        receipt.update(ok=True, status="updated-and-local-api-verified", configurationPreserved=True,
                       backupRetained=True, publicHttpsCheckRequired=True,
                       scope="Application update and local API capabilities. No real account or phone synchronization was exercised.")
    except Exception as error:
        receipt["failureCode"] = error.code if isinstance(error, contract.ContractError) else "UPDATE_STAGE_FAILED"
        receipt["failureType"] = type(error).__name__
        receipt["status"] = "failed-before-service-change" if not state["stopAttempted"] else "update-failed"
        if state["stopAttempted"]:
            receipt["rollbackAttempted"] = True
            try:
                step("restore-original-payload-and-service", emergency=True)
                unchanged_configuration(context)
                run(commands["stop"], "ROLLBACK_SERVICE_STOP_FAILED")
                properties = unchanged_configuration(context)
                contract.require(properties["ActiveState"] == "inactive" and properties["MainPID"] == "0", "ROLLBACK_SERVICE_STOP_UNCONFIRMED")
                if state["appArchived"]:
                    previous_app_files = {name[4:]: value for name, value in context["previous"]["inventory"].items() if name.startswith("app/")}
                    contract.require(contract.inventory(backup_app) == previous_app_files, "ROLLBACK_PREVIOUS_APP_CHANGED")
                    if (root / "app").exists():
                        new_app_files = {name[4:]: value for name, value in candidate["inventory"].items() if name.startswith("app/")}
                        contract.require(contract.inventory(root / "app") == new_app_files, "ROLLBACK_NEW_APP_CHANGED")
                        os.rename(root / "app", run_root / "failed-new-app")
                    os.rename(backup_app, root / "app")
                for row in reversed(state["supportChanged"]):
                    name, target = row["path"], root / row["path"]
                    contract.require(contract.sha256(contract.read_file(root, name)) == row["afterSha256"], "ROLLBACK_SUPPORT_CHANGED")
                    if row["beforeSha256"] is None:
                        target.unlink()
                    else:
                        data = contract.read_file(backup_support, name)
                        contract.require(contract.sha256(data) == row["beforeSha256"], "ROLLBACK_SUPPORT_BACKUP_CHANGED")
                        replace_file(target, data, old_modes[name])
                contract.require(contract.verify_previous(root, candidate, context["legacy"])["inventory"] == context["previous"]["inventory"], "ROLLBACK_ORIGINAL_PAYLOAD_MISMATCH")
                run(commands["start"], "ROLLBACK_SERVICE_START_FAILED")
                receipt["healthRestored"] = wait_ready(context)
                receipt.update(status="failed-original-application-restored", rollbackVerified=True, configurationPreserved=True)
                done(emergency=True)
            except Exception as rollback:
                receipt["status"] = "needs-operator-review"
                receipt["rollbackVerified"] = False
                receipt["rollbackFailureCode"] = rollback.code if isinstance(rollback, contract.ContractError) else "ROLLBACK_UNCONFIRMED"
                receipt["rollbackFailureType"] = type(rollback).__name__
    finally:
        receipt["completedUtc"] = now()
        if not save() and receipt.get("ok"):
            receipt.update(ok=False, applicationUpdated=True, status="updated-local-api-verified-receipt-unpersisted")
    return receipt


def main(argv=None):
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--service", required=True, help="Exact existing systemd unit, including .service")
    parser.add_argument("--package", type=Path, default=Path(__file__).resolve().parent.parent)
    mode = parser.add_mutually_exclusive_group()
    mode.add_argument("--check", action="store_true", help="Read-only selected-instance plan (the default)")
    mode.add_argument("--apply", action="store_true", help="Back up and update only the explicitly selected existing instance")
    args = parser.parse_args(argv)
    if args.apply:
        contract.require(sys.platform.startswith("linux") and os.geteuid() == 0, "LINUX_ROOT_REQUIRED")
        result = apply(args)
    else:
        context = capture(args)
        result = {"ok": True, "status": "read-only-plan", "plan": context["plan"], "health": context["health"],
                  "filesWritten": False, "serviceChanged": False, "databaseChanged": False}
    print(json.dumps(result, indent=2, sort_keys=True))
    return 0 if result["ok"] else 1


if __name__ == "__main__":
    try:
        raise SystemExit(main())
    except contract.ContractError as error:
        print(json.dumps({"ok": False, "code": error.code}), file=sys.stderr)
        raise SystemExit(1)
    except Exception as error:
        print(json.dumps({"ok": False, "code": "UPDATE_PREFLIGHT_UNCONFIRMED", "errorType": type(error).__name__}), file=sys.stderr)
        raise SystemExit(1)
