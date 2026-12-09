#!/usr/bin/env python3
"""Prepare, but do not build, the optional component harness in a temporary copy.

This never modifies the checked-out APP or opens an application APK. Invoke only
after the normal artifact/source validation has selected the original fdaf build.
"""
from __future__ import annotations

import argparse
import hashlib
import json
from pathlib import Path
import subprocess
import tarfile
import tempfile

APP = "source-673/SchoolManagement-673-Source/archive-source/src/SchoolManagement"
APP_TREE = "d9da2691122fcefb5a8e9dafde837ab5e7097308"
SOURCE = "fdaf6e01b7d7bd7e4ce510f18c2fa95863582d78"
BUILD_RUN = 47484651908
HARNESS = "Tests/LazyWorkspace723/Android"
BASE_HASHES = {
    "LazyWorkspaceActivity.cs": "cf1a5363d50f23fd4f379cf877e34c11890745eb1288e6cbfa6cd4e6ad652afb",
    "fixture.js": "60bf5018e24194e1a45770b402b4382511652ffd3935420462e89b4cef264924",
}


def digest(path: Path) -> str:
    with path.open("rb") as stream:
        return hashlib.file_digest(stream, "sha256").hexdigest()


def inventory(root: Path) -> dict[str, str]:
    return {p.relative_to(root).as_posix(): digest(p) for p in sorted(root.rglob("*")) if p.is_file()}


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--repository", required=True, type=Path)
    parser.add_argument("--destination", required=True, type=Path)
    args = parser.parse_args()
    repository = args.repository.resolve(strict=True)
    destination = args.destination.resolve()
    proposal = Path(__file__).resolve().parent
    manifest = json.loads((proposal / "PROPOSAL724.json").read_text())
    if destination.exists() or destination.is_relative_to(repository):
        raise SystemExit("The harness destination must be a new path outside the repository.")

    def git(*arguments: str) -> str:
        return subprocess.check_output(["git", "-C", str(repository), *arguments], text=True).strip()

    if Path(git("rev-parse", "--show-toplevel")).resolve() != repository:
        raise SystemExit("Pass the exact repository root.")
    if git("rev-parse", "HEAD:" + APP) != APP_TREE:
        raise SystemExit("The checked-out harness does not reference the original production APP tree.")
    subprocess.run(["git", "-C", str(repository), "diff", "--exit-code", "HEAD", "--", APP], check=True,
                   stdout=subprocess.DEVNULL)
    harness_commit = git("rev-parse", "HEAD")
    for name in BASE_HASHES:
        if digest(proposal / "harness" / name) != manifest["proposedHarnessFiles"][name]:
            raise SystemExit("A proposed harness file differs from its reviewed manifest: " + name)

    destination.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory(prefix="school724-harness-copy-", dir=destination.parent) as staging:
        staging = Path(staging)
        archive_path = staging / "app.tar"
        subprocess.run(["git", "-C", str(repository), "archive", "--format=tar",
                        "--output=" + str(archive_path), "HEAD:" + APP], check=True)
        source = staging / "app"
        source.mkdir()
        with tarfile.open(archive_path) as archive:
            archive.extractall(source, filter="data")
        for name in ("Directory.Build.props", "Directory.Build.targets", "global.json"):
            if not (source / name).is_file():
                raise SystemExit("The committed build context is incomplete: " + name)
        before = inventory(source)
        for name, expected in BASE_HASHES.items():
            path = source / HARNESS / name
            if digest(path) != expected:
                raise SystemExit("The original component harness differs from fdaf: " + name)
            path.write_bytes((proposal / "harness" / name).read_bytes())
        after = inventory(source)
        changed = sorted(name for name in set(before) | set(after) if before.get(name) != after.get(name))
        if changed != sorted(HARNESS + "/" + name for name in BASE_HASHES):
            raise SystemExit("The temporary copy changed more than the two approved harness files.")
        if git("rev-parse", "HEAD:" + APP) != APP_TREE or git("rev-parse", "HEAD") != harness_commit:
            raise SystemExit("The checked-out source changed while the harness copy was prepared.")
        source.rename(destination)

    report = {
        "proposalOnly": True, "componentBuilt": False, "devicePassed": False,
        "sourceCommit": SOURCE, "buildRun": BUILD_RUN, "applicationTree": APP_TREE,
        "harnessCommit": harness_commit, "temporaryHarnessCopy": str(destination),
        "changedHarnessFiles": changed,
        "originalHarnessFiles": BASE_HASHES,
        "proposedHarnessFiles": {name: digest(destination / HARNESS / name) for name in BASE_HASHES},
        "productionFilesChanged": [], "applicationApkTouched": False,
        "originalProjectAndBuildContextPreserved": True,
    }
    (destination / "ASYNC_HARNESS724_PREPARATION.json").write_text(json.dumps(report, indent=2) + "\n")
    print(destination / HARNESS / "LazyWorkspace723.csproj")


if __name__ == "__main__":
    main()
