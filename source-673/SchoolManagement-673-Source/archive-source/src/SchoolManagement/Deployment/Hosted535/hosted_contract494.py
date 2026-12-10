"""Pure package, configuration and update-plan contracts.

This module never starts a process, opens a network connection, changes a service,
evaluates configuration, or writes a file. Tests import this module only.
"""
from __future__ import annotations

import hashlib
import json
import re
import stat
from pathlib import Path, PurePosixPath
from urllib.parse import urlsplit


LEGACY492_MANIFEST_SHA256 = "775e6e9524fdb9f47c7d50d09fd08601810cdf85154370184de210c75675f101"
PACKAGE_NAME = "SchoolManagement.SyncApi-535-linux-x64"
PREVIOUS510_NAME = "SchoolManagement.SyncApi-510-linux-x64"
PREVIOUS511_NAME = "SchoolManagement.SyncApi-511-linux-x64"
PREVIOUS509_NAME = "SchoolManagement.SyncApi-509-linux-x64"
PREVIOUS508_NAME = "SchoolManagement.SyncApi-508-linux-x64"
NATIVE_PACKAGES = frozenset("SchoolManagement.SyncApi-" + release + "-" + runtime
                            for release in ("508", "509", "510", "511", "512", "513", "514", "515", "516", "517", "518", "520", "521", "522", "523", "524", "525", "526", "527", "528", "529", "530", "531", "532", "533", "534", "535")
                            for runtime in ("linux-x64", "win-x64"))
PREVIOUS503_NAME = "SchoolManagement.SyncApi-503-linux-x64"
PREVIOUS502_NAME = "SchoolManagement.SyncApi-502-linux-x64"
PREVIOUS499_NAME = "SchoolManagement.SyncApi-499-linux-x64"
PREVIOUS497_NAME = "SchoolManagement.SyncApi-497-linux-x64"
PREVIOUS496_NAME = "SchoolManagement.SyncApi-496-linux-x64"
PREVIOUS495_NAME = "SchoolManagement.SyncApi-495-linux-x64"
PREVIOUS494_NAME = "SchoolManagement.SyncApi-494-linux-x64"
MAX_FILES = 512
MAX_FILE_BYTES = 128 * 1024 * 1024
MANIFEST_LIMIT = 256 * 1024
SUPPORT_FILES = frozenset({
    "BUILD_AND_QA.json", "QUICKSTART_AR.txt", ".dockerignore", ".railwayignore", "Dockerfile", "deploy/container.py",
    "deploy/install-ubuntu.sh", "deploy/backup-ubuntu.sh", "deploy/issue-invite-ubuntu.sh",
    "deploy/verify-package.py", "deploy/check-https.py", "deploy/hosted-operator508.py",
    "deploy/configure-login-ubuntu.py", "deploy/hosted_contract494.py", "deploy/update-ubuntu.py", "deploy/bootstrap_secret508.py",
    "deploy/legacy492-manifest.json", "deploy/README_AR.md", "deploy/Hosted-Windows508.ps1", "deploy/hosted-windows508.py",
    "deploy/migration508.py", "deploy/bridge_relocation508.py", "deploy/MIGRATION_AR.md", "deploy/BRIDGE_RELOCATION_AR.md", "deploy/requirements508.txt",
})
OPTIONAL_PUBLIC_KEYS508 = frozenset({"NativeApi__CredentialFirstLogin508Enabled", "NativeApi__CredentialFirstLogin508DisabledSchools"})

PUBLIC_KEYS = frozenset({
    "NativeApi__Enabled", "NativeApi__AllowSchoolRegistration",
    "NativeApi__HostedRegistration489Enabled", "NativeApi__HostedPublicEndpoint489",
    "NativeApi__PublicSyncPath", "NativeApi__MaxRegisteredSchools",
    "SchoolDirectory__Enabled", "DOTNET_ENVIRONMENT",
})
HEALTH_REQUIRED = {
    "ok": True, "storageWritable": True, "hostedPrimary489Version": 1,
    "hostedRegistration489Enabled": True, "syncAckVersion": 317,
    "operationDeltaVersion": 1, "atomicAttendanceCohort492Version": 1,
    "managerCredential375Version": 1, "passwordOnlyLogin461Version": 1,
}


class ContractError(ValueError):
    """A bounded code, never configuration values or subprocess output."""

    def __init__(self, code: str):
        self.code = code
        super().__init__(code)


def require(condition: bool, code: str) -> None:
    if not condition:
        raise ContractError(code)


def sha256(data: bytes) -> str:
    return hashlib.sha256(data).hexdigest()


def digest_json(value) -> str:
    return sha256(json.dumps(value, sort_keys=True, separators=(",", ":"), ensure_ascii=True).encode())


def _unique_object(pairs):
    result = {}
    for key, value in pairs:
        require(key not in result, "JSON_DUPLICATE_KEY")
        result[key] = value
    return result


def parse_json(data: bytes, limit: int = MANIFEST_LIMIT):
    require(isinstance(data, bytes) and 1 <= len(data) <= limit, "JSON_SIZE_INVALID")
    try:
        return json.loads(data.decode("utf-8"), object_pairs_hook=_unique_object)
    except (UnicodeError, json.JSONDecodeError, RecursionError):
        raise ContractError("JSON_INVALID") from None


def relative_path(value: str) -> str:
    require(isinstance(value, str) and 1 <= len(value) <= 240, "PACKAGE_PATH_INVALID")
    require(re.fullmatch(r"[A-Za-z0-9._/-]+", value) is not None, "PACKAGE_PATH_INVALID")
    parts = value.split("/")
    require(all(p not in ("", ".", "..") for p in parts) and not value.startswith("/"), "PACKAGE_PATH_INVALID")
    require(not any(p.lower() in (".env", "__pycache__", ".git", "node_modules") for p in parts), "PACKAGE_PRIVATE_OR_GENERATED_PATH")
    require(not value.lower().endswith((".pem", ".pfx", ".p12", ".key", ".pk8", ".dump", ".pgpass", ".connection", ".private")), "PACKAGE_PRIVATE_OR_GENERATED_PATH")
    return value


def absolute_path(value: str, prefix: str | None = None) -> str:
    require(isinstance(value, str) and 2 <= len(value) <= 500, "INSTANCE_PATH_INVALID")
    require(value.startswith("/") and re.fullmatch(r"/[A-Za-z0-9._/-]+", value) is not None, "INSTANCE_PATH_INVALID")
    require(all(p not in ("", ".", "..") for p in value.split("/")[1:]), "INSTANCE_PATH_INVALID")
    require(str(PurePosixPath(value)) == value, "INSTANCE_PATH_INVALID")
    if prefix is not None:
        require(value.startswith(prefix.rstrip("/") + "/"), "INSTANCE_PATH_OUTSIDE_SUPPORTED_ROOT")
    return value


def reject_links(path: Path) -> None:
    for item in (path, *path.parents):
        require(not item.is_symlink(), "FILESYSTEM_LINK_REJECTED")
        if item.exists():
            require(not getattr(item.lstat(), "st_file_attributes", 0) & 0x400,
                    "FILESYSTEM_LINK_REJECTED")


def read_file(root: Path, relative: str, limit: int = MAX_FILE_BYTES) -> bytes:
    relative_path(relative)
    path = root / relative
    reject_links(root)
    reject_links(path)
    try:
        info = path.stat()
        require(stat.S_ISREG(info.st_mode) and 0 < info.st_size <= limit, "PACKAGE_FILE_SIZE_OR_TYPE_INVALID")
        with path.open("rb") as stream:
            data = stream.read(limit + 1)
        require(len(data) == info.st_size and len(data) <= limit, "PACKAGE_FILE_CHANGED_DURING_READ")
        return data
    except FileNotFoundError:
        raise ContractError("PACKAGE_FILE_MISSING") from None


def inventory(root: Path) -> dict[str, str]:
    reject_links(root)
    require(root.is_dir(), "PACKAGE_ROOT_MISSING")
    result = {}
    for path in sorted(root.rglob("*")):
        reject_links(path)
        if path.is_dir():
            continue
        relative = path.relative_to(root).as_posix()
        relative_path(relative)
        require(len(result) < MAX_FILES, "PACKAGE_FILE_COUNT_LIMIT")
        result[relative] = sha256(read_file(root, relative))
    return result


def manifest(data: bytes) -> dict:
    value = parse_json(data)
    require(isinstance(value, dict) and set(value) == {"format", "package", "createdUtc", "files"}, "PACKAGE_MANIFEST_SCHEMA_INVALID")
    require(type(value["format"]) is int and value["format"] == 1, "PACKAGE_MANIFEST_FORMAT_INVALID")
    require(isinstance(value["package"], str) and re.fullmatch(r"SchoolManagement\.SyncApi-[0-9]{3,5}-(?:linux|win)-x64", value["package"]) is not None, "PACKAGE_NAME_INVALID")
    require(isinstance(value["createdUtc"], str) and 10 <= len(value["createdUtc"]) <= 40, "PACKAGE_TIME_INVALID")
    files = value["files"]
    require(isinstance(files, dict) and 1 <= len(files) <= MAX_FILES, "PACKAGE_MANIFEST_FILES_INVALID")
    for name, expected in files.items():
        relative_path(name)
        require(name != "PACKAGE_MANIFEST.json" and isinstance(expected, str) and re.fullmatch(r"[a-f0-9]{64}", expected) is not None, "PACKAGE_HASH_INVALID")
    require("app/SchoolManagement.SyncApi.dll" in files, "PACKAGE_BACKEND_MISSING")
    return value


def legacy_manifest(data: bytes) -> dict:
    require(sha256(data) == LEGACY492_MANIFEST_SHA256, "LEGACY492_MANIFEST_CHANGED")
    value = manifest(data)
    require(value["package"] == "SchoolManagement.SyncApi-492-linux-x64", "LEGACY492_PACKAGE_INVALID")
    require(sum(name.startswith("app/") for name in value["files"]) == 79, "LEGACY492_APP_CONTRACT_INVALID")
    return value


def verify_package(root: Path, legacy: dict, *, current: bool = True) -> dict:
    raw = read_file(root, "PACKAGE_MANIFEST.json", MANIFEST_LIMIT)
    value = manifest(raw)
    if current:
        require(value["package"] in (PACKAGE_NAME, "SchoolManagement.SyncApi-535-win-x64"), "CANDIDATE_RELEASE_UNSUPPORTED")
    # A 508/509/510/511 installation is accepted only as its complete original package:
    # every declared hash, support file, native runtime and build identity is
    # verified. Its configuration is external and is never part of a candidate.
    native = value["package"] in NATIVE_PACKAGES
    if native:
        required = SUPPORT_FILES | {name for name in legacy["files"] if name.startswith("app/")}
        if value["package"] in ("SchoolManagement.SyncApi-531-linux-x64", "SchoolManagement.SyncApi-532-linux-x64", "SchoolManagement.SyncApi-533-linux-x64", "SchoolManagement.SyncApi-534-linux-x64", "SchoolManagement.SyncApi-535-linux-x64"):
            required = required | {"SchoolSync-Install.sh"}
        require(required.issubset(value["files"]), "PACKAGE_REQUIRED_FILE_MISSING")
        require(all(name in required or name.startswith("app/") for name in value["files"]), "PACKAGE_FILE_OUTSIDE508_CONTRACT")
    actual = inventory(root)
    require(set(actual) == set(value["files"]) | {"PACKAGE_MANIFEST.json"}, "PACKAGE_UNLISTED_OR_MISSING_FILE")
    require(all(actual[name] == expected for name, expected in value["files"].items()), "PACKAGE_HASH_MISMATCH")
    if native:
        legacy_manifest(read_file(root, "deploy/legacy492-manifest.json", MANIFEST_LIMIT))
        qa = parse_json(read_file(root, "BUILD_AND_QA.json", 2 * 1024 * 1024), 2 * 1024 * 1024)
        require(isinstance(qa, dict) and qa.get("package") == value["package"], "BUILD_METADATA_PACKAGE_MISMATCH")
        require(qa.get("backendSha256") == value["files"]["app/SchoolManagement.SyncApi.dll"], "BUILD_METADATA_BACKEND_MISMATCH")
        require(qa.get("targetFramework") == "net10.0" and qa.get("targetRuntime") in ("linux-x64", "win-x64") and value["package"].endswith("-" + qa["targetRuntime"]) and qa.get("selfContained") is True and qa.get("useAppHost") is True and qa.get("includeHostedProvisioning489") is True, "BUILD_METADATA_TARGET_UNSUPPORTED")
        apphost = "app/SchoolManagement.SyncApi" + (".exe" if qa["targetRuntime"] == "win-x64" else "")
        bridge = "app/school-bridge" + (".exe" if qa["targetRuntime"] == "win-x64" else "")
        require(apphost in value["files"] and bridge in value["files"], "PACKAGE_NATIVE_EXECUTABLE_MISSING")
    return {"manifest": value, "manifestSha256": sha256(raw), "inventory": actual,
            "backendSha256": value["files"]["app/SchoolManagement.SyncApi.dll"]}


def verify_previous(root: Path, candidate: dict, legacy: dict) -> dict:
    # Legacy492 deliberately installed only app/ and two management scripts.
    # A later complete deployment is verified against its root-owned manifest.
    if (root / "PACKAGE_MANIFEST.json").exists():
        result = verify_package(root, legacy, current=False)
        require(result["manifest"]["package"] in (legacy["package"], PREVIOUS494_NAME, PREVIOUS495_NAME, PREVIOUS496_NAME, PREVIOUS497_NAME, PREVIOUS499_NAME, PREVIOUS502_NAME, PREVIOUS503_NAME, PREVIOUS508_NAME, PREVIOUS509_NAME, PREVIOUS510_NAME, PREVIOUS511_NAME, "SchoolManagement.SyncApi-512-linux-x64", "SchoolManagement.SyncApi-513-linux-x64", "SchoolManagement.SyncApi-514-linux-x64", "SchoolManagement.SyncApi-515-linux-x64", "SchoolManagement.SyncApi-516-linux-x64", "SchoolManagement.SyncApi-517-linux-x64", "SchoolManagement.SyncApi-518-linux-x64", "SchoolManagement.SyncApi-520-linux-x64", "SchoolManagement.SyncApi-521-linux-x64", "SchoolManagement.SyncApi-522-linux-x64", "SchoolManagement.SyncApi-523-linux-x64", "SchoolManagement.SyncApi-524-linux-x64", "SchoolManagement.SyncApi-525-linux-x64", "SchoolManagement.SyncApi-526-linux-x64", "SchoolManagement.SyncApi-527-linux-x64", "SchoolManagement.SyncApi-528-linux-x64", "SchoolManagement.SyncApi-529-linux-x64", "SchoolManagement.SyncApi-530-linux-x64", "SchoolManagement.SyncApi-531-linux-x64", "SchoolManagement.SyncApi-532-linux-x64", "SchoolManagement.SyncApi-533-linux-x64", "SchoolManagement.SyncApi-534-linux-x64", PACKAGE_NAME), "PREVIOUS_RELEASE_UNSUPPORTED")
        required_app = {name for name in legacy["files"] if name.startswith("app/")}
        require(required_app.issubset(result["manifest"]["files"]), "PREVIOUS_APP_INCOMPLETE")
        result["kind"] = "installed-manifest"
        return result
    actual = inventory(root)
    required = {name for name in legacy["files"] if name.startswith("app/")} | {
        "deploy/backup-ubuntu.sh", "deploy/issue-invite-ubuntu.sh"}
    require(required.issubset(actual), "LEGACY492_INSTALLATION_INCOMPLETE")
    require(all(name in legacy["files"] and expected == legacy["files"][name] for name, expected in actual.items()), "LEGACY492_INSTALLATION_CHANGED")
    return {"manifest": legacy, "manifestSha256": LEGACY492_MANIFEST_SHA256,
            "inventory": actual, "backendSha256": actual["app/SchoolManagement.SyncApi.dll"],
            "kind": "verified-legacy492-layout"}


def canonical_endpoint(value: str) -> str:
    require(isinstance(value, str) and 12 <= len(value) <= 2048 and not any(c.isspace() for c in value), "PUBLIC_ENDPOINT_INVALID")
    try:
        url = urlsplit(value)
        port = url.port
    except ValueError:
        raise ContractError("PUBLIC_ENDPOINT_INVALID") from None
    require(url.scheme == "https" and url.hostname is not None and url.username is None and url.password is None and not url.query and not url.fragment and url.path == "/api/sync", "PUBLIC_ENDPOINT_INVALID")
    require(re.fullmatch(r"[a-z0-9](?:[a-z0-9.-]*[a-z0-9])?", url.hostname) is not None and "." in url.hostname and ".." not in url.hostname and "\\" not in value, "PUBLIC_ENDPOINT_INVALID")
    require(port is None or 1 <= port <= 65535, "PUBLIC_ENDPOINT_INVALID")
    canonical = "https://" + url.hostname + ((":" + str(port)) if port is not None else "") + "/api/sync"
    require(canonical == value, "PUBLIC_ENDPOINT_NOT_CANONICAL")
    return canonical


def public_environment(text: str) -> dict[str, str]:
    require(isinstance(text, str) and len(text.encode("utf-8")) <= 16384 and "\x00" not in text, "PUBLIC_ENV_INVALID")
    values = {}
    for line in text.splitlines():
        if not line or line.startswith("#"):
            continue
        require("=" in line, "PUBLIC_ENV_LITERAL_ONLY")
        key, value = line.split("=", 1)
        require(key in (PUBLIC_KEYS | OPTIONAL_PUBLIC_KEYS508) and key not in values and value and value == value.strip() and not any(c in value for c in "\"'`$\\"), "PUBLIC_ENV_LITERAL_ONLY")
        values[key] = value
    require(PUBLIC_KEYS.issubset(values) and set(values).issubset(PUBLIC_KEYS | OPTIONAL_PUBLIC_KEYS508), "PUBLIC_ENV_FIELDS_UNSUPPORTED")
    if "NativeApi__CredentialFirstLogin508Enabled" in values:
        require(values["NativeApi__CredentialFirstLogin508Enabled"] in ("true", "false"), "CREDENTIAL_POLICY_INVALID")
    if "NativeApi__CredentialFirstLogin508DisabledSchools" in values:
        require(re.fullmatch(r"SCH-[A-Z0-9-]{6,48}(?:,SCH-[A-Z0-9-]{6,48})*", values["NativeApi__CredentialFirstLogin508DisabledSchools"]) is not None, "CREDENTIAL_POLICY_SCHOOL_INVALID")
    expected = {"NativeApi__Enabled": "true", "NativeApi__AllowSchoolRegistration": "false",
                "NativeApi__HostedRegistration489Enabled": "true", "NativeApi__PublicSyncPath": "/api/sync",
                "SchoolDirectory__Enabled": "false", "DOTNET_ENVIRONMENT": "Production"}
    require(all(values[key] == value for key, value in expected.items()), "HOSTED_INSTANCE_CONFIGURATION_UNSUPPORTED")
    require(re.fullmatch(r"[1-9][0-9]{0,4}", values["NativeApi__MaxRegisteredSchools"]) is not None and int(values["NativeApi__MaxRegisteredSchools"]) <= 10000, "HOSTED_CAPACITY_INVALID")
    canonical_endpoint(values["NativeApi__HostedPublicEndpoint489"])
    return values


def unit_name(value: str) -> str:
    require(isinstance(value, str) and re.fullmatch(r"[a-zA-Z0-9][a-zA-Z0-9_.-]{0,100}\.service", value) is not None, "SERVICE_NAME_INVALID")
    return value


def parse_instance(service: str, unit_text: str, public_text: str, properties: dict, commandline: list[str]) -> dict:
    unit_name(service)
    require(properties.get("LoadState") == "loaded" and properties.get("ActiveState") == "active" and properties.get("SubState") == "running", "SELECTED_SERVICE_NOT_RUNNING")
    require(properties.get("DropInPaths", "") == "" and properties.get("NeedDaemonReload") == "no", "SERVICE_OVERRIDES_OR_STALE_UNIT")
    require(re.fullmatch(r"[1-9][0-9]*", properties.get("MainPID", "")) is not None, "SERVICE_PID_INVALID")
    fragment = absolute_path(properties.get("FragmentPath", ""), "/etc/systemd/system")
    require(fragment == "/etc/systemd/system/" + service, "SERVICE_FRAGMENT_UNSUPPORTED")
    require(isinstance(unit_text, str) and len(unit_text.encode("utf-8")) <= 32768 and "\x00" not in unit_text, "SERVICE_UNIT_INVALID")
    section = ""
    rows = {}
    allowed = {
        "Unit": {"Description", "After", "Wants"},
        "Service": {"Type", "User", "Group", "WorkingDirectory", "ExecStart", "EnvironmentFile", "Environment", "LoadCredential", "Restart", "RestartSec", "NoNewPrivileges", "ProtectHome", "ProtectSystem", "PrivateTmp"},
        "Install": {"WantedBy"},
    }
    for line in unit_text.splitlines():
        if not line or line.startswith(("#", ";")):
            continue
        require(line == line.strip() and not line.endswith("\\"), "SERVICE_LITERAL_ONLY")
        if line.startswith("[") and line.endswith("]"):
            section = line[1:-1]
            require(section in allowed, "SERVICE_SECTION_UNSUPPORTED")
            continue
        require("=" in line and section in allowed, "SERVICE_UNIT_INVALID")
        key, value = line.split("=", 1)
        require(key in allowed[section] and value, "SERVICE_DIRECTIVE_UNSUPPORTED")
        slot = section + "." + key
        require(slot not in rows or slot in ("Service.Environment", "Service.LoadCredential"), "SERVICE_DUPLICATE_DIRECTIVE")
        rows.setdefault(slot, []).append(value)
    def one(key, default=""):
        return rows.get("Service." + key, [default])[0]
    require(one("Type", "simple") == "simple", "SERVICE_TYPE_UNSUPPORTED")
    user, group = one("User"), one("Group")
    require(user == group and user != "root" and re.fullmatch(r"[a-z_][a-z0-9_-]{0,31}", user) is not None, "SERVICE_ACCOUNT_UNSUPPORTED")
    require(properties.get("User") == user and properties.get("Group") == group, "SERVICE_ACCOUNT_CHANGED")
    work = absolute_path(one("WorkingDirectory"), "/opt")
    require(work.endswith("/app") and properties.get("WorkingDirectory") == work, "SERVICE_WORKING_DIRECTORY_UNSUPPORTED")
    root = work[:-4]
    require(PurePosixPath(root).parent == PurePosixPath("/opt"), "INSTANCE_ROOT_UNSUPPORTED")
    expected_command = ([work + "/SchoolManagement.SyncApi"] if one("ExecStart") == work + "/SchoolManagement.SyncApi" else ["/usr/bin/dotnet", work + "/SchoolManagement.SyncApi.dll"])
    require(one("ExecStart") == " ".join(expected_command) and commandline == expected_command, "SERVICE_COMMAND_UNSUPPORTED_OR_CHANGED")
    require(one("NoNewPrivileges") == "true" and one("ProtectHome") == "true" and one("ProtectSystem") == "strict" and one("PrivateTmp") == "true", "SERVICE_SANDBOX_UNSUPPORTED")
    require(one("Restart") in ("on-failure", "always") and re.fullmatch(r"[0-9]{1,3}s?", one("RestartSec")) is not None, "SERVICE_RESTART_UNSUPPORTED")
    public_file = absolute_path(one("EnvironmentFile"), "/etc")
    require(public_file.endswith("/public.env"), "PUBLIC_ENV_PATH_UNSUPPORTED")
    config_root = str(PurePosixPath(public_file).parent)
    require(PurePosixPath(config_root).parent == PurePosixPath("/etc"), "CONFIG_ROOT_UNSUPPORTED")
    credential_file = config_root + "/database.connection"
    bootstrap_file = config_root + "/bootstrap.private"
    credentials = rows.get("Service.LoadCredential", [])
    expected_credentials = {"school-db:" + credential_file}
    has_bootstrap = "school-bootstrap:" + bootstrap_file in credentials
    if has_bootstrap:
        expected_credentials.add("school-bootstrap:" + bootstrap_file)
    require(len(credentials) == len(expected_credentials) and set(credentials) == expected_credentials,
            "SERVICE_CREDENTIAL_BINDING_UNSUPPORTED")
    environment = {}
    for value in rows.get("Service.Environment", []):
        require("=" in value, "SERVICE_ENV_UNSUPPORTED")
        key, content = value.split("=", 1)
        require(key in ("ASPNETCORE_URLS", "SCHOOL_DB_CONNECTION_FILE", "SCHOOL_BOOTSTRAP_KEY_FILE") and key not in environment, "SERVICE_ENV_UNSUPPORTED")
        environment[key] = content
    require(environment.get("SCHOOL_DB_CONNECTION_FILE") == "%d/school-db", "SERVICE_CREDENTIAL_BINDING_UNSUPPORTED")
    require(environment.get("SCHOOL_BOOTSTRAP_KEY_FILE") == ("%d/school-bootstrap" if has_bootstrap else None),
            "SERVICE_BOOTSTRAP_BINDING_UNSUPPORTED")
    match = re.fullmatch(r"http://127\.0\.0\.1:([0-9]{4,5})", environment.get("ASPNETCORE_URLS", ""))
    require(match is not None and 1024 <= int(match[1]) <= 65535, "SERVICE_LOOPBACK_BINDING_UNSUPPORTED")
    public = public_environment(public_text)
    return {"service": service, "root": root, "workingDirectory": work, "user": user, "command": expected_command,
            "fragmentPath": fragment, "publicEnvironmentPath": public_file,
            "credentialPath": credential_file, "pgpassPath": config_root + "/pgpass",
            "bootstrapCredentialPath": bootstrap_file if has_bootstrap else None,
            "endpoint": public["NativeApi__HostedPublicEndpoint489"], "port": int(match[1]),
            "loopbackEndpoint": environment["ASPNETCORE_URLS"] + "/api/sync",
            "mainPid": int(properties["MainPID"])}


def database_target(connection: str) -> dict:
    """Parse the supported Npgsql literal without evaluating or returning its password."""
    require(isinstance(connection, str) and 1 <= len(connection) <= 16384 and "\x00" not in connection, "DATABASE_CONFIGURATION_INVALID")
    text = connection.strip()
    require("\n" not in text and "\r" not in text, "DATABASE_CONFIGURATION_MULTILINE")
    values, offset = {}, 0
    allowed = {"host", "port", "database", "username", "password", "ssl mode", "maximum pool size", "minimum pool size", "timeout", "command timeout", "include error detail", "pooling"}
    while offset < len(text):
        if text[offset] == ";":
            offset += 1
            continue
        end = text.find("=", offset)
        require(end != -1, "DATABASE_CONFIGURATION_INVALID")
        key = " ".join(text[offset:end].strip().lower().split())
        require(key in allowed and key not in values, "DATABASE_CONFIGURATION_FIELD_UNSUPPORTED")
        offset = end + 1
        while offset < len(text) and text[offset] == " ":
            offset += 1
        value = ""
        if offset < len(text) and text[offset] in ("'", '"'):
            quote = text[offset]
            offset += 1
            closed = False
            while offset < len(text):
                char = text[offset]
                offset += 1
                if char == quote:
                    if offset < len(text) and text[offset] == quote:
                        value += quote
                        offset += 1
                    else:
                        closed = True
                        break
                else:
                    value += char
            require(closed, "DATABASE_CONFIGURATION_QUOTE_INVALID")
            while offset < len(text) and text[offset] == " ":
                offset += 1
            require(offset == len(text) or text[offset] == ";", "DATABASE_CONFIGURATION_QUOTE_INVALID")
        else:
            end = text.find(";", offset)
            if end == -1:
                end = len(text)
            value, offset = text[offset:end].strip(), end
        values[key] = value
    require(all(values.get(key) for key in ("host", "port", "database", "username", "password")), "DATABASE_CONFIGURATION_REQUIRED_FIELDS")
    require(values["host"] in ("127.0.0.1", "::1"), "DATABASE_MUST_BE_EXISTING_LOOPBACK")
    require(values["port"].isdigit() and 1 <= int(values["port"]) <= 65535, "DATABASE_PORT_INVALID")
    require(all(re.fullmatch(r"[A-Za-z_][A-Za-z0-9_-]{0,62}", values[key]) is not None for key in ("database", "username")), "DATABASE_IDENTIFIER_UNSUPPORTED")
    require(values.get("ssl mode", "").lower() == "disable", "DATABASE_TLS_CONFIGURATION_UNSUPPORTED")
    # No URI or password is ever included in a command or public report.
    return {"host": values["host"], "port": int(values["port"]), "database": values["database"], "username": values["username"], "sslMode": "disable"}


def validate_pgpass(text: str, database: dict) -> None:
    require(isinstance(text, str) and 1 <= len(text) <= 16384 and "\x00" not in text, "PGPASS_CONFIGURATION_INVALID")
    rows = [line for line in text.splitlines() if line and not line.startswith("#")]
    require(len(rows) == 1, "PGPASS_EXACT_TARGET_REQUIRED")
    parts, value, escaped = [], "", False
    for char in rows[0]:
        if escaped:
            require(char in (":", "\\"), "PGPASS_ESCAPE_UNSUPPORTED")
            value += char
            escaped = False
        elif char == "\\":
            escaped = True
        elif char == ":":
            parts.append(value)
            value = ""
        else:
            value += char
    parts.append(value)
    require(not escaped and len(parts) == 5 and parts[4] != "", "PGPASS_CONFIGURATION_INVALID")
    require(parts[:4] == [database["host"], str(database["port"]), database["database"], database["username"]], "PGPASS_TARGET_DIFFERS_FROM_SERVICE")


def validate_health(value: dict, endpoint: str) -> dict:
    require(isinstance(value, dict), "HOSTED_HEALTH_INVALID")
    for key, expected in HEALTH_REQUIRED.items():
        require(type(value.get(key)) is type(expected) and value[key] == expected, "HOSTED_HEALTH_CAPABILITY_MISSING")
    require(value.get("hostedEndpoint489") == canonical_endpoint(endpoint), "HOSTED_HEALTH_ENDPOINT_MISMATCH")
    return {**{key: value[key] for key in HEALTH_REQUIRED}, "hostedEndpoint489": endpoint}


def validate_backup_toc(data: bytes) -> dict:
    """Inspect bounded dump metadata only; never return records or raw SQL."""
    require(isinstance(data, bytes) and 0 < len(data) <= 4 * 1024 * 1024, "BACKUP_TOC_SIZE_INVALID")
    try:
        text = data.decode("utf-8")
    except UnicodeError:
        raise ContractError("BACKUP_TOC_ENCODING_INVALID") from None
    required = {"schools", "school_accounts", "school_documents", "school_collections", "school_records",
                "sync_operations", "sync_changes", "audit_log", "year_close_batches", "native_operations",
                "native_transactions", "native_parts", "native_changes", "native_devices", "native_migrations",
                "native_legacy_portal_receipts", "native_legacy_state", "native_student_index",
                "native_registrations", "native_online_proofs", "native_hosted_invites489"}
    tables, indexes = set(), set()
    for line in text.splitlines():
        require(len(line) <= 8192, "BACKUP_TOC_LINE_LIMIT")
        match = re.fullmatch(r"[0-9]+;\s+[0-9]+\s+[0-9]+\s+(TABLE|INDEX)\s+public\s+([A-Za-z_][A-Za-z0-9_]*)\s+\S+\s*", line)
        if match:
            (tables if match[1] == "TABLE" else indexes).add(match[2])
    require(required.issubset(tables), "BACKUP_REQUIRED_SCHEMA_TABLE_MISSING")
    require("ix_native_hosted_invites489_unspent_expiry" in indexes, "BACKUP_HOSTED008_INDEX_MISSING")
    return {"tocSha256": sha256(data), "requiredTableCount": len(required), "requiredTablesPresent": True,
            "hosted008TablePresent": True, "hosted008UnspentIndexPresent": True,
            "tableColumnsOrDataRestored": False}


def support_changes(previous_files: dict, candidate_files: dict) -> list[dict]:
    names = sorted((set(previous_files) | set(candidate_files)) - {name for name in set(previous_files) | set(candidate_files) if name.startswith("app/")})
    return [{"path": name, "beforeSha256": previous_files.get(name), "afterSha256": candidate_files.get(name)} for name in names]


def command_plan(instance: dict, database: dict, backup_file: str) -> dict:
    service = unit_name(instance["service"])
    absolute_path(backup_file, "/opt")
    return {
        "backup": ["/usr/bin/pg_dump", "--no-password", "--format=custom", "--host", database["host"], "--port", str(database["port"]), "--username", database["username"], "--dbname", database["database"], "--file", backup_file],
        "verifyBackup": ["/usr/bin/pg_restore", "--list", backup_file],
        "stop": ["/usr/bin/systemctl", "stop", service],
        "start": ["/usr/bin/systemctl", "start", service],
    }


def update_plan(instance: dict, candidate: dict, previous: dict, configuration_hashes: dict) -> dict:
    changes = support_changes(previous["inventory"], candidate["inventory"])
    require(all(row["afterSha256"] is not None for row in changes), "CANDIDATE_REMOVES_EXISTING_SUPPORT")
    plan = {
        "format": 1, "operation": "existing-hosted-application-update", "service": instance["service"],
        "root": instance["root"], "endpoint": instance["endpoint"], "loopbackEndpoint": instance["loopbackEndpoint"],
        "mainPid": instance["mainPid"], "candidatePackage": candidate["manifest"]["package"],
        "candidateManifestSha256": candidate["manifestSha256"], "candidateBackendSha256": candidate["backendSha256"],
        "previousManifestSha256": previous["manifestSha256"], "previousBackendSha256": previous["backendSha256"],
        "previousKind": previous["kind"], "previousInventorySha256": digest_json(previous["inventory"]),
        "configurationBindingSha256": digest_json(configuration_hashes),
        "supportFiles": changes,
        "steps": ["verify-package-and-selected-instance", "stage-verified-package", "backup-database-and-verify-toc", "recheck-original-state", "stop-selected-service", "archive-verified-old-app", "activate-staged-app", "install-complete-support-payload", "start-selected-service", "verify-local-hosted-api", "commit-receipt"],
        "rollback": ["stop-selected-service-if-needed", "restore-verified-old-app", "restore-old-support-and-remove-introduced-files", "start-selected-service", "verify-original-hosted-api"],
        "databaseInitialization": False, "databaseMigration": False, "automaticDatabaseRestore": False,
        "serviceConfigurationChange": False, "nginxChange": False, "publicEndpointChange": False,
        "accountCredentialRequests": False,
    }
    plan["planSha256"] = digest_json(plan)
    return plan
