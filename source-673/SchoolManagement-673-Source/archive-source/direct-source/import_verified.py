#!/usr/bin/env python3
"""One-time, safe materialization of the owner's verified source 533 through release 539.

Run on a disposable checkout with an unpopulated src/SchoolManagement directory.
Original ZIP and all releaseXXX history remain untouched.
No Git operation is performed by this script.
"""
from __future__ import annotations
from pathlib import Path
import hashlib, json, os, re, shutil, subprocess, sys
import xml.etree.ElementTree as ET

REPO = Path(__file__).resolve().parents[1]
STAGING = REPO / "release535-work/source/SchoolManagement_Source535"
TARGET = REPO / "src/SchoolManagement"
MANIFEST = REPO / "direct-source/IMPORT_PROVENANCE_539.json"
SKIP_PARTS = {".git", ".vs", ".idea", ".gradle", ".cache", "__pycache__",
              "node_modules", "bin", "obj", "artifacts", "TestResults", "publish", "dist"}
SKIP_SUFFIXES = {".apk", ".aab", ".exe", ".dll", ".pdb", ".so", ".dylib",
                 ".a", ".o", ".class", ".jar", ".war", ".zip", ".7z", ".rar",
                 ".tar", ".gz", ".db", ".db3", ".sqlite", ".sqlite3", ".smedb",
                 ".bak", ".backup", ".dump", ".pfx", ".p12", ".p8", ".key",
                 ".pem", ".der", ".keystore", ".jks", ".cer", ".crt", ".log",
                 ".bin", ".tmp", ".cache", ".pyc", ".user", ".suo", ".publishsettings"}
SKIP_FILES = {"google-services.json", "google-services-dev.json", "secrets.json",
              "appsettings.production.json", "appsettings.local.json",
              "local.settings.json", "credentials.json", "service-account.json",
              "id_rsa", "id_ed25519", "known_hosts", "nuget.config"}
TEXT_SUFFIXES = {".cs", ".csproj", ".props", ".targets", ".sln", ".slnx", ".json",
                 ".jsonc", ".yaml", ".yml", ".md", ".txt", ".xml", ".config",
                 ".xaml", ".html", ".htm", ".css", ".js", ".cjs", ".mjs", ".ts",
                 ".tsx", ".jsx", ".py", ".ps1", ".sh", ".bash", ".sql", ".csv",
                 ".tsv", ".resx", ".svg", ".gitignore", ".editorconfig",
                 ".gitattributes", ".manifest", ".properties", ".gradle",
                 ".pro", ".razor", ".razor.cs", ".scss", ".lock", ".toml",
                 ".cmd", ".go", ".java", ".mod", ".cfg", ".service", ".example"}
ASSET_SUFFIXES = {".png", ".jpg", ".jpeg", ".gif", ".bmp", ".webp", ".ico",
                  ".ttf", ".otf", ".woff", ".woff2", ".eot", ".avif"}
ALLOWED_WORKBOOKS = {
    "Resources/Raw/Official_Result_Template_v13.xlsx",
    "Resources/Raw/Official_Result_Template_v13_BLANK.xlsx",
    "Resources/Raw/School_Students_Import_Template_v13.xlsx",
    "Resources/Raw/School_Teachers_Employees_Import_Template_v13.xlsx",
    "Resources/Raw/Yemen_Admin_Locations_v12.xlsx",
}
SECRET_RULES = [
    ("private-key-block", re.compile(rb"-----BEGIN [A-Z0-9 ]*PRIVATE KEY-----")),
    ("github-auth-token", re.compile(rb"(?:gh[pousr]_[A-Za-z0-9_]{30,}|github_pat_[A-Za-z0-9_]{40,})")),
    ("aws-key-id", re.compile(rb"\b(?:AKIA|ASIA)[A-Z0-9]{16}\b")),
    ("google-api-key", re.compile(rb"\bAIza[0-9A-Za-z_-]{35}\b")),
    ("slack-token", re.compile(rb"\bxox[baprs]-[A-Za-z0-9-]{20,}\b")),
    ("stripe-secret", re.compile(rb"\bsk_live_[A-Za-z0-9]{20,}\b")),
]
ESSENTIAL = [
    "SchoolManagement.Mobile.csproj",
    "ServerV2/SchoolManagement.SyncApi/SchoolManagement.SyncApi.csproj",
    "Resources/Raw/index.html", "Resources/Raw/exam-grid-core.js",
    "Resources/Raw/year-transition-review539.js",
    "Tools/LocalValidation512/generate.cjs",
    "Tools/SchoolSetup/Build-Setup.ps1",
]

def sha(path: Path) -> str:
    with path.open("rb") as f:
        return hashlib.file_digest(f, "sha256").hexdigest()

def safe_to_import(relative: Path) -> tuple[bool, str]:
    parts = relative.parts
    name = relative.name.lower()
    suffix = relative.suffix.lower()
    if any(part in SKIP_PARTS for part in parts):
        return False, "build-directory"
    if name.startswith(".env") or name in SKIP_FILES or name.endswith(".secrets.json"):
        return False, "secret-configuration"
    if suffix in SKIP_SUFFIXES:
        return False, "binary-or-sensitive-artifact"
    if len(parts) > 1 and parts[0].lower() in {"backups", "userdata", "schooldata", "live-data"}:
        return False, "private-school-data"
    if (suffix not in TEXT_SUFFIXES and suffix not in ASSET_SUFFIXES
            and relative.as_posix() not in ALLOWED_WORKBOOKS
            and name not in {"license", "dockerfile", "makefile", ".gitignore",
                             ".editorconfig", ".gitattributes", ".dockerignore",
                             ".railwayignore", "qr-license"}):
        return False, "unreviewed-file-type"
    return True, ""

def inspect_file(path: Path, rel: Path):
    if path.is_symlink():
        raise RuntimeError("Refusing symlink: " + rel.as_posix())
    if path.stat().st_size > 15 * 1024 * 1024:
        raise RuntimeError("Unexpectedly large source file: " + rel.as_posix())
    contents = path.read_bytes()
    if rel.as_posix() in ALLOWED_WORKBOOKS:
        # Workbooks are fixed, source-controlled import templates and public
        # geography reference; never allow macros, embedded private documents,
        # external links or hidden payloads to be committed from ZIP.
        import io, zipfile
        with zipfile.ZipFile(io.BytesIO(contents)) as workbook:
            members = workbook.namelist()
            if (not members or len(members) != len(set(members))
                or any("../" in n or n.startswith("/") or n.startswith("xl/externalLinks/")
                       or n.startswith("xl/embeddings/") or n.endswith("vbaProject.bin")
                       for n in members)):
                raise RuntimeError("Unsafe spreadsheet template: " + rel.as_posix())
            textparts = b"".join(workbook.read(n) for n in members if n.endswith(".xml"))
            if (re.search(rb"[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\\.[A-Za-z]{2,}", textparts)
                or re.search(rb"(?:\\+967|\\+966)[0-9]{8,10}", textparts)):
                raise RuntimeError("Workbook may contain private school contact data: " + rel.as_posix())
    if rel.suffix.lower() in TEXT_SUFFIXES or rel.name.lower() in {".gitignore", "dockerfile"}:
        if b"\x00" in contents[:4096]:
            raise RuntimeError("Binary-looking source file: " + rel.as_posix())
        for label, expression in SECRET_RULES:
            if expression.search(contents):
                # The server signer checks a PEM *format header* as source code.
                # This exact literal is not private key material. Any actual
                # multiline private key or a second marker is still rejected.
                if (label == "private-key-block"
                        and rel.as_posix() == "ServerV2/SchoolManagement.SyncApi/Services/SchoolDirectory449Signer.cs"
                        and contents.count(b"-----BEGIN PRIVATE KEY-----") == 1
                        and b'if (!pem.StartsWith("-----BEGIN PRIVATE KEY-----"' in contents):
                    continue
                # NEVER include matched credentials in logs or exceptions.
                raise RuntimeError("Potential " + label + " in " + rel.as_posix())
    return hashlib.sha256(contents).hexdigest(), len(contents)

def reconstruct_verified_539():
    if TARGET.exists() or MANIFEST.exists():
        raise RuntimeError("Existing direct-source checkout found; refusing to overwrite it")
    if STAGING.exists():
        raise RuntimeError("Existing release535 work directory found; refusing to overwrite it")
    steps = [
        ["python3", "-P", "release535/source535.py"],
        ["python3", "-P", "release536/apply536.py", str(STAGING)],
        ["python3", "-P", "release537/apply537.py", str(STAGING)],
        ["python3", "-P", "release537/geography537.py", str(STAGING)],
        ["python3", "-P", "release537/credential-tests537.py", str(STAGING)],
        ["python3", "-P", "release538/apply538.py", str(STAGING)],
        ["python3", "-P", "release539/apply539.py", str(STAGING)],
    ]
    for command in steps:
        subprocess.run(command, cwd=REPO, check=True)
    subprocess.run(["node", "Tools/LocalValidation512/generate.cjs", "--check"],
                   cwd=STAGING, check=True)
    tree = ET.parse(STAGING / "SchoolManagement.Mobile.csproj")
    defaults = [g for g in tree.getroot().findall("PropertyGroup") if not g.attrib.get("Condition")]
    values = {k: [e.text for group in defaults for e in group.findall(k)
                  if not e.attrib.get("Condition")]
              for k in ("ApplicationId", "ApplicationVersion", "ApplicationDisplayVersion")}
    expected = {"ApplicationId": ["com.alhumairi.schoolmanagement"],
                "ApplicationVersion": ["539"], "ApplicationDisplayVersion": ["13.10.347"]}
    if values != expected:
        raise RuntimeError("Release 539 identity/version mismatch")
    return values

def main():
    identity = reconstruct_verified_539()
    rows, excluded = [], {}
    # Source is immutable during inspection. Do not copy a single byte until the
    # entire input has passed a secure path/extension/content audit.
    for f in sorted(STAGING.rglob("*")):
        if not f.is_file():
            continue
        rel = f.relative_to(STAGING)
        ok, reason = safe_to_import(rel)
        if not ok:
            excluded[reason] = excluded.get(reason, 0) + 1
            continue
        digest, size = inspect_file(f, rel)
        rows.append({"path": rel.as_posix(), "bytes": size, "sha256": digest})
    if len(rows) < 2200:
        raise RuntimeError("Unexpectedly incomplete source tree")
    if any(not (STAGING / name).is_file() for name in ESSENTIAL):
        raise RuntimeError("Missing mandatory source components")
    if any(name not in {r["path"] for r in rows} for name in ESSENTIAL):
        raise RuntimeError("Mandatory source component excluded by safety policy")
    source_aggregate = hashlib.sha256(
        json.dumps(rows, sort_keys=True, separators=(",", ":")).encode()
    ).hexdigest()
    # Copy only safe and inventoried files. This is the only commit-ready tree.
    TARGET.mkdir(parents=True)
    for row in rows:
        original = STAGING / row["path"]
        destination = TARGET / row["path"]
        destination.parent.mkdir(parents=True, exist_ok=True)
        shutil.copyfile(original, destination)
        if sha(destination) != row["sha256"]:
            raise RuntimeError("Copied source SHA mismatch: " + row["path"])
    import_source = REPO / "release535-work/evidence/SOURCE535_INPUT.json"
    original_proof = json.loads(import_source.read_text())
    if not original_proof.get("ok") or original_proof["original533"]["release"] != 533:
        raise RuntimeError("Source533 archive proof missing")
    source_proof = {
        "release": 539,
        "version": "13.10.347",
        "applicationId": identity["ApplicationId"][0],
        "original533ArchiveSha256": original_proof["original533"]["archiveSha256"],
        "original533VerifiedFiles": original_proof["original533"]["files"],
        "release535InputSha256": original_proof["sourceAggregateSha256"],
        "importedFiles": len(rows),
        "importedTreeSha256": source_aggregate,
        "excludedFileCountsByReason": excluded,
        "originalArchiveRetained": True,
        "liveSchoolDataAccessed": False,
        "signingKeysAccessed": False,
        "safeSourceRoot": "src/SchoolManagement",
        "manifest": rows
    }
    MANIFEST.parent.mkdir(parents=True, exist_ok=True)
    MANIFEST.write_text(json.dumps(source_proof, ensure_ascii=False, indent=2) + "\n",
                        encoding="utf-8")
    print(json.dumps({
        "ok": True, "applicationId": source_proof["applicationId"],
        "version": source_proof["version"], "files": len(rows),
        "sourceSha256": source_aggregate, "excluded": excluded
    }, ensure_ascii=False))

if __name__ == "__main__":
    main()
