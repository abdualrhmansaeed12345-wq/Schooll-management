#!/usr/bin/env python3
"""Import the byte-pinned 732 source; never execute application or build code.

All archive files, including root workflows, are verified outside the checkout.
Root workflows are reserved for the owner's connector. Only an ordinary push to
the exact import branch is permitted. --verify-only never changes the checkout.
"""
from __future__ import annotations

import argparse
import hashlib
import json
import os
from pathlib import Path, PurePosixPath
import re
import shutil
import stat
import subprocess
import tarfile
import tempfile
import zipfile


ROOT = Path(__file__).resolve().parents[2]
REPOSITORY = "abdualr/Schoolmanagement"
BRANCH = "refs/heads/import/732-reviewed-source"
ORIGINAL_SOURCE = "74a320a18125aeea4717fdd09dc56510b058db08"
APP = "source-673/SchoolManagement-673-Source/archive-source/src/SchoolManagement"
APP_TREE = "49fe93b4e0d8bb44f2840ea1e6b8ac656cbe83e4"
ARCHIVE_NAME = "SchoolManagement-732-Latest-Source.zip"
ARCHIVE_BYTES = 17_833_334
ARCHIVE_SHA256 = "a5eb6032c2e093062818161a28ba4a927a078544ff9e4897c1d23ace5c26858a"
INNER_NAME = "SchoolManagement-732-Complete-Source.tar.xz"
INNER_BYTES = 17_831_860
INNER_SHA256 = "d16228850d18bcbd63a0721c0255d9b6235ce931d4aeb9d5196c9ac7785b976a"
MANIFEST_BLOB = "189fa02e8660fde4ec02982c1c5a85af4af580ca"
SOURCE_FILES = 3568
MANIFEST_RECORDS = 3567
APP_FILES = 3109
WORKFLOW_FILES = 42
UNPACKED_BYTES = 67_607_183
PARTS = (
    (ARCHIVE_NAME + ".part00", 9_000_000, "ac6cb4635b09a748af472b3b478de54960ef71ed"),
    (ARCHIVE_NAME + ".part01", 8_833_334, "35ff2cc72478c4271b019179d79b7f1109dc225d"),
)


def require(condition, message):
    if not condition:
        raise ValueError(message)


def safe_name(name):
    require(isinstance(name, str) and bool(name), "Empty archive path.")
    path = PurePosixPath(name)
    require(bool(path.parts) and not path.is_absolute() and path.as_posix() == name
            and "\\" not in name and "\x00" not in name
            and all(part not in ("", ".", "..") and part.lower() != ".git"
                    for part in path.parts), "Unsafe archive path: " + repr(name))
    return name


def blob_id(content):
    return hashlib.sha1(b"blob " + str(len(content)).encode("ascii") + b"\0" + content).hexdigest()


def git(root, *args):
    result = subprocess.run(
        ["git", "-c", "core.autocrlf=false", "-c", "core.fileMode=true",
         "--literal-pathspecs", "-C", str(root), *args],
        stdout=subprocess.PIPE, stderr=subprocess.PIPE, text=True, check=False)
    if result.returncode:
        raise RuntimeError("Git " + args[0] + " failed: " + result.stderr.strip()[:4000])
    return result.stdout.rstrip("\n")


def regular_file(path):
    require(stat.S_ISREG(path.lstat().st_mode), "Expected a regular input file: " + path.name)


def assemble(parts_dir, temporary, report):
    archive_path = temporary / ARCHIVE_NAME
    digest = hashlib.sha256()
    part_proof = []
    with archive_path.open("xb") as output:
        for name, size, expected_blob in PARTS:
            source = parts_dir / name
            regular_file(source)
            require(source.stat().st_size == size, "Source part size differs: " + name)
            part_hash = hashlib.sha1(b"blob " + str(size).encode("ascii") + b"\0")
            actual_size = 0
            with source.open("rb") as stream:
                while block := stream.read(1024 * 1024):
                    actual_size += len(block)
                    part_hash.update(block)
                    digest.update(block)
                    output.write(block)
            require(actual_size == size and part_hash.hexdigest() == expected_blob,
                    "Source part Git blob differs: " + name)
            part_proof.append({"name": name, "bytes": size, "gitBlob": expected_blob})
    require(archive_path.stat().st_size == ARCHIVE_BYTES and digest.hexdigest() == ARCHIVE_SHA256,
            "The assembled ZIP differs from the verified source delivery.")
    report.update(parts=part_proof, archiveBytes=ARCHIVE_BYTES, archiveSha256=ARCHIVE_SHA256)
    inner_path = temporary / INNER_NAME
    with zipfile.ZipFile(archive_path) as archive:
        entries = archive.infolist()
        require(len(entries) == 2 and {entry.filename for entry in entries}
                == {INNER_NAME, "README-EXTRACT-AR.txt"}, "Unexpected outer ZIP inventory.")
        for entry in entries:
            safe_name(entry.filename)
            mode = entry.external_attr >> 16
            require(not entry.is_dir() and not entry.flag_bits & 1
                    and entry.compress_type == zipfile.ZIP_STORED
                    and stat.S_ISREG(mode) and stat.S_IMODE(mode) == 0o644,
                    "Unexpected outer ZIP member type, mode or compression.")
            expected_size = INNER_BYTES if entry.filename == INNER_NAME else 1152
            require(entry.file_size == expected_size, "Unexpected outer ZIP member size.")
            content = archive.read(entry)  # Also checks each member's CRC.
            require(len(content) == expected_size, "Truncated ZIP member.")
            if entry.filename == INNER_NAME:
                require(hashlib.sha256(content).hexdigest() == INNER_SHA256,
                        "The inner tar.xz differs from the verified source.")
                inner_path.write_bytes(content)
    report.update(innerBytes=INNER_BYTES, innerSha256=INNER_SHA256)
    return inner_path


def verify_and_extract(inner_path, source_dir, report):
    source_dir.mkdir()
    expected = {}
    with tarfile.open(inner_path, mode="r:xz") as archive:
        members = archive.getmembers()
        names = [safe_name(member.name) for member in members]
        require(len(members) == len(set(names)) == SOURCE_FILES,
                "Unexpected or duplicate tar source inventory.")
        require(all(member.isfile() and member.mode in (0o644, 0o755)
                    and not member.linkname and 0 <= member.size <= 3_000_000
                    for member in members), "Unsupported tar source type, mode or size.")
        require(sum(member.size for member in members) == UNPACKED_BYTES,
                "Unpacked source byte count differs.")
        manifest_bytes = archive.extractfile("SOURCE-MANIFEST.json").read()
        require(blob_id(manifest_bytes) == MANIFEST_BLOB, "Source manifest differs from the reviewed original.")
        manifest = json.loads(manifest_bytes)
        require(manifest.get("applicationTree") == APP_TREE
                and manifest.get("candidateRevision") == 732
                and manifest.get("applicationVersion") == 732
                and manifest.get("applicationDisplayVersion") == "13.10.540"
                and manifest.get("sourceFiles") == APP_FILES
                and manifest.get("listedFiles") == MANIFEST_RECORDS
                and manifest.get("totalFilesIncludingThisManifest") == SOURCE_FILES,
                "Source manifest identity or counts differ.")
        rows = manifest["records"]
        require(isinstance(rows, list) and len(rows) == MANIFEST_RECORDS,
                "Unexpected source manifest record count.")
        for row in rows:
            name = safe_name(row["path"])
            require(name not in expected and name != "SOURCE-MANIFEST.json",
                    "Duplicate or self-referential manifest entry.")
            require(type(row["bytes"]) is int and 0 <= row["bytes"] <= 3_000_000
                    and row["mode"] in ("644", "755")
                    and re.fullmatch(r"[a-f0-9]{64}", row["sha256"])
                    and re.fullmatch(r"[a-f0-9]{40}", row["gitBlob"]),
                    "Malformed source manifest record: " + name)
            expected[name] = row
        require(set(names) == set(expected) | {"SOURCE-MANIFEST.json"},
                "Source archive and manifest paths differ.")
        expected["SOURCE-MANIFEST.json"] = {
            "path": "SOURCE-MANIFEST.json", "bytes": len(manifest_bytes),
            "sha256": hashlib.sha256(manifest_bytes).hexdigest(),
            "gitBlob": MANIFEST_BLOB, "mode": "644"}
        require(sum(name.startswith(APP + "/") for name in names) == APP_FILES,
                "Canonical application inventory is incomplete.")
        workflows = sorted(name for name in names if name.startswith(".github/workflows/"))
        require(len(workflows) == WORKFLOW_FILES, "Root workflow inventory differs.")
        # Never use extractall: only verified regular-file bytes enter this new
        # temporary directory, with no links or special entries to follow.
        for member in members:
            content = archive.extractfile(member).read()
            row = expected[member.name]
            require(len(content) == row["bytes"]
                    and hashlib.sha256(content).hexdigest() == row["sha256"]
                    and blob_id(content) == row["gitBlob"]
                    and format(member.mode, "o") == row["mode"],
                    "Source bytes or mode differ from the manifest: " + member.name)
            destination = source_dir / member.name
            destination.parent.mkdir(parents=True, exist_ok=True)
            with destination.open("xb") as output:
                output.write(content)
            destination.chmod(member.mode)
    # Independent staging proves the exact application Git tree before writing
    # any source file into the destination repository.
    git(source_dir, "init", "--quiet")
    git(source_dir, "add", "--force", "--", APP)
    tree = git(source_dir, "write-tree")
    require(git(source_dir, "rev-parse", tree + ":" + APP) == APP_TREE,
            "Verified temporary source has a different application Git tree.")
    report.update(verifiedFiles=SOURCE_FILES, manifestRecords=MANIFEST_RECORDS,
                  applicationFiles=APP_FILES, unpackedBytes=UNPACKED_BYTES,
                  manifestGitBlob=MANIFEST_BLOB,
                  manifestSha256=expected["SOURCE-MANIFEST.json"]["sha256"],
                  reservedWorkflowFiles=workflows, applicationTree=APP_TREE)
    return expected


def safe_destination(root, name):
    destination = root / name
    current = root
    parts = PurePosixPath(name).parts
    for index, part in enumerate(parts):
        current = current / part
        if current.exists() or current.is_symlink():
            mode = current.lstat().st_mode
            require(stat.S_ISREG(mode) if index == len(parts) - 1 else stat.S_ISDIR(mode),
                    "Existing destination is a link or unsupported type: " + name)
    require(destination.resolve().is_relative_to(root.resolve()), "Source destination escaped checkout.")
    return destination


def stage_import(root, source_dir, expected, temporary, report):
    names = sorted(name for name in expected if not name.startswith(".github/workflows/"))
    # Check all destinations before any checkout write.
    for name in names:
        safe_destination(root, name)
    for name in names:
        destination = safe_destination(root, name)
        destination.parent.mkdir(parents=True, exist_ok=True)
        shutil.copyfile(source_dir / name, destination)
        destination.chmod(int(expected[name]["mode"], 8))
    paths_file = temporary / "import-paths.nul"
    paths_file.write_bytes(b"\0".join(name.encode("utf-8") for name in names) + b"\0")
    git(root, "add", "--force", "--pathspec-from-file=" + str(paths_file), "--pathspec-file-nul")
    changed = set(filter(None, git(root, "diff", "--cached", "--name-only", "-z").split("\0")))
    require(changed <= set(names), "Unrelated files entered the import index.")
    indexed = {}
    for item in git(root, "ls-files", "--stage", "-z").split("\0"):
        if not item:
            continue
        header, name = item.split("\t", 1)
        mode, digest, stage = header.split()
        require(stage == "0", "Unmerged source index entry.")
        indexed[name] = (mode, digest)
    for name in names:
        row = expected[name]
        require(indexed.get(name) == ("100" + row["mode"], row["gitBlob"]),
                "Staged source bytes or mode differ: " + name)
    tree = git(root, "write-tree")
    require(git(root, "rev-parse", tree + ":" + APP) == APP_TREE,
            "Staged application Git tree differs from the reviewed source.")
    report.update(importedNonWorkflowFiles=len(names), stagedChangedFiles=len(changed),
                  stagedApplicationTree=APP_TREE, stagedRepositoryTree=tree)
    return bool(changed)


def verify_context(root):
    require(os.environ.get("GITHUB_ACTIONS") == "true"
            and os.environ.get("GITHUB_REPOSITORY") == REPOSITORY
            and os.environ.get("GITHUB_REF") == BRANCH,
            "Import and push are restricted to the requested repository and exact import branch.")
    require(Path(git(root, "rev-parse", "--show-toplevel")).resolve() == root.resolve(),
            "Importer is outside its repository root.")
    head = git(root, "rev-parse", "HEAD")
    require(re.fullmatch(r"[a-f0-9]{40}", head)
            and os.environ.get("GITHUB_SHA") == head, "Checkout differs from the triggering commit.")
    require(git(root, "status", "--porcelain") == "", "Import checkout must initially be clean.")
    remote = git(root, "remote", "get-url", "origin")
    require(remote in ("https://github.com/" + REPOSITORY,
                       "https://github.com/" + REPOSITORY + ".git"),
            "The import origin is not the authorized repository.")
    remote_head = git(root, "ls-remote", "--exit-code", "origin", BRANCH).split()
    require(remote_head == [head, BRANCH], "Import branch moved after this workflow was triggered.")
    return head


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--verify-only", action="store_true",
                        help="Verify archives and the temporary application index; never change the checkout or push.")
    parser.add_argument("--parts-directory", type=Path, default=ROOT / ".github/source732-parts")
    parser.add_argument("--report", type=Path, required=True)
    args = parser.parse_args()
    report_path = args.report.resolve()
    require(not report_path.is_relative_to(ROOT), "Verification report must remain outside the checkout.")
    report_path.parent.mkdir(parents=True, exist_ok=True)
    report = {"format": 1, "repository": REPOSITORY, "branch": BRANCH,
              "originalSourceCommit": ORIGINAL_SOURCE, "archive": ARCHIVE_NAME,
              "verificationOnly": args.verify_only, "completed": False,
              "applicationBuildPerformed": False, "applicationTestsPerformed": False,
              "applicationDataRead": False, "privateSigningKeyRead": False,
              "commitCreated": False, "pushPerformed": False, "phase": "context"}
    try:
        if not args.verify_only:
            report["bootstrapCommit"] = verify_context(ROOT)
            require(args.parts_directory.resolve() == ROOT / ".github/source732-parts",
                    "Live import must use the committed source parts.")
        with tempfile.TemporaryDirectory(prefix="school732-source-") as name:
            temporary = Path(name).resolve()
            require(not temporary.is_relative_to(ROOT), "Source verification must occur outside the checkout.")
            report["phase"] = "archive-verification"
            inner = assemble(args.parts_directory, temporary, report)
            report["phase"] = "source-verification"
            source_dir = temporary / "verified-source"
            expected = verify_and_extract(inner, source_dir, report)
            if not args.verify_only:
                report["phase"] = "checkout-and-index"
                changed = stage_import(ROOT, source_dir, expected, temporary, report)
                if changed:
                    report["phase"] = "commit"
                    git(ROOT, "-c", "user.name=github-actions[bot]", "-c",
                        "user.email=41898282+github-actions[bot]@users.noreply.github.com",
                        "commit", "-m", "Import verified SchoolManagement 732 source (74a320a1)")
                    report["commitCreated"] = True
                    report["importCommit"] = git(ROOT, "rev-parse", "HEAD")
                    require(git(ROOT, "rev-parse", "HEAD^") == report["bootstrapCommit"],
                            "The import commit is not a direct child of the triggering commit.")
                    report["phase"] = "push"
                    # No force push: concurrent changes reject this update.
                    git(ROOT, "push", "origin", "HEAD:" + BRANCH)
                    report["pushPerformed"] = True
                    require(git(ROOT, "ls-remote", "--exit-code", "origin", BRANCH).split()
                            == [report["importCommit"], BRANCH], "Remote import head was not confirmed.")
                else:
                    report["importCommit"] = report["bootstrapCommit"]
        report.update(completed=True, phase="complete")
    except Exception as exc:
        report["error"] = str(exc)
        raise
    finally:
        report_path.write_text(json.dumps(report, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
        print(json.dumps({key: value for key, value in report.items()
                          if key != "reservedWorkflowFiles"}, ensure_ascii=False, indent=2))


if __name__ == "__main__":
    main()
