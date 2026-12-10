"""Synthetic, small filesystem and metadata fixtures; no processes or network."""
import hashlib
import importlib.util
import json
from pathlib import Path
import sys

sys.dont_write_bytecode = True
SOURCE = Path(__file__).resolve().parents[2] / "Deployment" / "Hosted497"
spec = importlib.util.spec_from_file_location("hosted_contract494", SOURCE / "hosted_contract494.py")
contract = importlib.util.module_from_spec(spec)
sys.modules[spec.name] = contract
spec.loader.exec_module(contract)
LEGACY_BYTES = (SOURCE / "legacy492-manifest.json").read_bytes()
LEGACY = contract.legacy_manifest(LEGACY_BYTES)
TABLES = ("schools school_accounts school_documents school_collections school_records "
          "sync_operations sync_changes audit_log year_close_batches native_operations "
          "native_transactions native_parts native_changes native_devices native_migrations "
          "native_legacy_portal_receipts native_legacy_state native_student_index "
          "native_registrations native_online_proofs native_hosted_invites489").split()


def write(path, data):
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_bytes(data)


def seal(root, package=contract.PACKAGE_NAME):
    files = {p.relative_to(root).as_posix(): hashlib.sha256(p.read_bytes()).hexdigest()
             for p in sorted(root.rglob("*")) if p.is_file() and p.name != "PACKAGE_MANIFEST.json"}
    value = {"format": 1, "package": package, "createdUtc": "2026-11-04T00:00:00Z", "files": files}
    write(root / "PACKAGE_MANIFEST.json", (json.dumps(value, indent=2) + "\n").encode())
    return value


def make_package(root):
    names = contract.SUPPORT_FILES | {name for name in LEGACY["files"] if name.startswith("app/")}
    for name in names:
        write(root / name, ("SYNTHETIC-PUBLIC-PAYLOAD494:" + name).encode())
    write(root / "deploy/legacy492-manifest.json", LEGACY_BYTES)
    qa = {"package": contract.PACKAGE_NAME, "targetFramework": "net10.0", "targetRuntime": "linux-x64",
          "selfContained": False, "useAppHost": False, "includeHostedProvisioning489": True,
          "backendSha256": hashlib.sha256((root / "app/SchoolManagement.SyncApi.dll").read_bytes()).hexdigest()}
    write(root / "BUILD_AND_QA.json", json.dumps(qa).encode())
    seal(root)
    return contract.verify_package(root, LEGACY)


def make_previous(root):
    # Synthetic bytes exercise the same pure inventory algorithm. Production
    # obtains its legacy map only through the separate fixed-SHA loader above.
    legacy = json.loads(LEGACY_BYTES)
    names = {name for name in LEGACY["files"] if name.startswith("app/")} | {
        "deploy/backup-ubuntu.sh", "deploy/issue-invite-ubuntu.sh"}
    for name in names:
        data = ("SYNTHETIC-PREVIOUS492:" + name).encode()
        write(root / name, data)
        legacy["files"][name] = hashlib.sha256(data).hexdigest()
    return legacy


def service_fixture(name="school-fixture", port=5088, endpoint="https://school.fixture.invalid/api/sync"):
    service = name + ".service"
    root, config = "/opt/" + name, "/etc/" + name
    unit = f"""[Unit]
Description=Synthetic public fixture only
After=network.target postgresql.service
[Service]
User=schoolfixture
Group=schoolfixture
WorkingDirectory={root}/app
ExecStart=/usr/bin/dotnet {root}/app/SchoolManagement.SyncApi.dll
EnvironmentFile={config}/public.env
Environment=ASPNETCORE_URLS=http://127.0.0.1:{port}
Environment=SCHOOL_DB_CONNECTION_FILE=%d/school-db
LoadCredential=school-db:{config}/database.connection
Restart=on-failure
RestartSec=5
NoNewPrivileges=true
ProtectHome=true
ProtectSystem=strict
PrivateTmp=true
[Install]
WantedBy=multi-user.target
"""
    public = f"""NativeApi__Enabled=true
NativeApi__AllowSchoolRegistration=false
NativeApi__HostedRegistration489Enabled=true
NativeApi__HostedPublicEndpoint489={endpoint}
NativeApi__PublicSyncPath=/api/sync
NativeApi__MaxRegisteredSchools=1
SchoolDirectory__Enabled=false
DOTNET_ENVIRONMENT=Production
"""
    properties = {"Id": service, "FragmentPath": "/etc/systemd/system/" + service,
                  "DropInPaths": "", "NeedDaemonReload": "no", "LoadState": "loaded",
                  "ActiveState": "active", "SubState": "running", "MainPID": "321",
                  "User": "schoolfixture", "Group": "schoolfixture",
                  "WorkingDirectory": root + "/app", "Transient": "no"}
    command = ["/usr/bin/dotnet", root + "/app/SchoolManagement.SyncApi.dll"]
    return service, unit, public, properties, command


def instance(**kwargs):
    return contract.parse_instance(*service_fixture(**kwargs))


def health(endpoint="https://school.fixture.invalid/api/sync"):
    return {**contract.HEALTH_REQUIRED, "hostedEndpoint489": endpoint}


def toc(tables=None, include_index=True):
    lines = ["; Synthetic TOC only; contains no school rows"]
    for index, name in enumerate(TABLES if tables is None else tables, 100):
        lines.append(f"{index}; 1259 {index + 16000} TABLE public {name} postgres")
    if include_index:
        lines.append("700; 1259 17000 INDEX public ix_native_hosted_invites489_unspent_expiry postgres")
    return ("\n".join(lines) + "\n").encode()
