#!/usr/bin/env python3
"""Publisher-only assembly of the optional compatible Windows update kit.

Only explicitly supplied source/publish folders are read. An original installer
is never an input to this publisher; the operator supplies it locally later.
The stage command seals the critical inventory into the launcher. The zip
command is a separate final step after review and validation of that exact stage.
"""
import argparse
import hashlib
import json
import os
from pathlib import Path, PurePosixPath
import shutil
import struct
import subprocess
import zipfile

FORMAT = 510
VERSION = "13.10.318"
MANIFEST = "kit-manifest510.json"
SELF = "Launcher/CreateCompatibleUpdate510.dll"
BUILDER_SOURCE = (
    "Tools/SchoolSetup/BundleRefresh/BundleRefresh.csproj",
    "Tools/SchoolSetup/BundleRefresh/Program.cs",
    "Tools/SchoolSetup/BundleRefresh/FullPackageBuilder462.cs",
    "Tools/SchoolSetup/BackendRuntimeRequirements464.cs",
    "Tools/SchoolSetup/SetupRuntimeToolRequirements493.cs",
)
HELPERS = (
    "Tools/SourceDelivery435/ProjectPaths435.ps1",
    "Tools/SourceDelivery435/LocalHostRuntime435.ps1",
    "Tools/SourceDelivery435/Allow-LocalSchoolPhones435.ps1",
    "Tools/SourceDelivery435/SchoolBootstrap459.ps1",
    "Tools/SourceDelivery435/Configure-SchoolVpn459.ps1",
    "Tools/SourceDelivery435/Configure-SchoolFunnel469.ps1",
    "Tools/SourceDelivery435/TailscaleClient460.ps1",
    "Tools/SourceDelivery435/verify-local-connection435.cjs",
    "Tools/SchoolSetup/Runtime.ps1",
    "Tools/SchoolSetup/phone-test.cjs",
    "Tools/SchoolSetup/vpn-route450.cjs",
    "Tools/SchoolSetup/public-route469.cjs",
    "Tools/SchoolSetup/public-dns469.cjs",
    "Tools/SchoolSetup/funnel469.cjs",
    "Tools/SchoolSetup/README_AR.txt",
    "Deployment/Hybrid435/Initialize-LocalSchool435.ps1",
)


def reject_links(path):
    path = Path(os.path.abspath(path))
    for item in (path, *path.parents):
        if item.is_symlink():
            raise ValueError("Linked input/output refused: " + str(item))
        if item.exists() and getattr(item.stat(), "st_file_attributes", 0) & 0x400:
            raise ValueError("Reparse point refused: " + str(item))
    return path


def digest(path):
    path = reject_links(path)
    with open(path, "rb") as stream:
        return hashlib.file_digest(stream, "sha256").hexdigest()


def write_new(path, content):
    path = reject_links(path)
    path.parent.mkdir(parents=True, exist_ok=True)
    with open(path, "xb") as output:
        output.write(content)


def json_new(path, value):
    write_new(path, (json.dumps(value, ensure_ascii=True, sort_keys=True, indent=2) + "\n").encode())


def copy_new(source, destination):
    source = reject_links(source)
    destination = reject_links(destination)
    before = digest(source)
    destination.parent.mkdir(parents=True, exist_ok=True)
    with open(source, "rb") as source_file, open(destination, "xb") as output:
        shutil.copyfileobj(source_file, output, 1024 * 1024)
    if digest(destination) != before or digest(source) != before:
        raise ValueError("Source or copied file changed: " + str(source))


def tree_files(root):
    root = reject_links(root)
    for path in sorted(root.rglob("*")):
        reject_links(path)
        if path.is_file():
            yield path


def copy_tree(source, destination, exclude_symbols=False):
    source = reject_links(source)
    if not source.is_dir():
        raise ValueError("Publish directory missing: " + str(source))
    for path in tree_files(source):
        if exclude_symbols and path.suffix.lower() in (".pdb", ".tmp"):
            continue
        relative = path.relative_to(source)
        if any(part.lower() in ("obj", ".git", "schooldata", "localhost435") for part in relative.parts):
            raise ValueError("Non-delivery directory in publish input.")
        if path.suffix.lower() in (".private", ".pem", ".pfx", ".key", ".db", ".db3", ".sqlite", ".sqlite3", ".log"):
            raise ValueError("Private/runtime input refused.")
        copy_new(path, destination / relative)


def run(dotnet, arguments, log):
    result = subprocess.run([str(dotnet), *map(str, arguments)], capture_output=True, text=True, check=False)
    write_new(log, (result.stdout + "\n" + result.stderr).encode("utf-8"))
    if result.returncode:
        raise ValueError("dotnet failed; inspect " + str(log))


def publish(dotnet, project, output, log, extra=()):
    if output.exists():
        raise ValueError("Publish output already exists.")
    run(dotnet, ["publish", project, "-c", "Release", "-r", "win-x64", "--self-contained", "true",
                 "-p:UseSharedCompilation=false", "-p:NuGetAudit=false", "-p:DebugType=None",
                 "-p:DebugSymbols=false", "-p:PublishReadyToRun=false", "-p:PublishTrimmed=false",
                 "-nr:false", "-o", output, *extra], log)


def check_amd64(path):
    with open(path, "rb") as stream:
        if stream.read(2) != b"MZ":
            raise ValueError("Windows apphost missing.")
        stream.seek(0x3C)
        offset = struct.unpack("<I", stream.read(4))[0]
        stream.seek(offset)
        if stream.read(6) != b"PE\0\0\x64\x86":
            raise ValueError("Expected Windows AMD64 apphost.")


def tools(args):
    source = reject_links(args.source)
    output = reject_links(args.output)
    output.mkdir(parents=True, exist_ok=False)
    source_hashes = {p: digest(source / p) for p in BUILDER_SOURCE}
    for name in BUILDER_SOURCE:
        copy_new(source / name, output / "BuilderSource" / name)
    project = output / "BuilderSource/Tools/SchoolSetup/BundleRefresh/BundleRefresh.csproj"
    publish(args.dotnet, project, output / "Builder", output / "builder-publish.txt")
    publish(args.dotnet, source / "Tools/CompatibleUpdate510/CompatibleUpdate510.csproj",
            output / "LauncherUnsealed", output / "launcher-publish.txt")
    check_amd64(output / "Builder/BundleRefresh.exe")
    check_amd64(output / "LauncherUnsealed/CreateCompatibleUpdate510.exe")
    for name, expected in source_hashes.items():
        if digest(source / name) != expected:
            raise ValueError("Original builder source changed during publication.")
    proof = {"format": FORMAT, "builderSourceUnchanged": True, "selfContainedWinX64": True,
             "builderSourceSha256": source_hashes,
             "builderFiles": {str(p.relative_to(output / "Builder")).replace("\\", "/"): digest(p)
                              for p in tree_files(output / "Builder")},
             "launcherIsUnsealedDevelopmentBuild": True}
    json_new(output / "BuilderSource510.json", proof)
    print(json.dumps({"tools": str(output), "builderSourceUnchanged": True}))


def stage(args):
    source, cache = reject_links(args.source), reject_links(args.tools)
    output = reject_links(args.output)
    output.mkdir(parents=True, exist_ok=False)
    proof = json.loads((cache / "BuilderSource510.json").read_text())
    if proof.get("builderSourceUnchanged") is not True or proof.get("selfContainedWinX64") is not True:
        raise ValueError("Unverified builder publication.")
    for name in BUILDER_SOURCE:
        if digest(source / name) != proof["builderSourceSha256"].get(name):
            raise ValueError("Original builder no longer matches the verified publication.")
    present = {str(p.relative_to(cache / "Builder")).replace("\\", "/"): digest(p)
               for p in tree_files(cache / "Builder")}
    if present != proof["builderFiles"]:
        raise ValueError("Published builder/runtime hashes differ.")
    copy_tree(cache / "Builder", output / "Builder")
    copy_tree(cache / "LauncherUnsealed", output / "Launcher")
    copy_tree(args.client, output / "Payload/Final/Client", True)
    copy_tree(args.backend, output / "Payload/Final/Backend", True)
    copy_new(args.wizard, output / "Payload/Final/Wizard/SchoolSetup.exe")
    copy_new(args.bridge, output / "Payload/Final/school-bridge-windows-x64.exe")
    for name in ("SchoolManagement.Mobile.csproj", *HELPERS):
        copy_new(source / name, output / "Payload" / name)
    copy_new(source / "Tools/CompatibleUpdate510/README_AR.txt", output / "README_AR.txt")
    json_new(output / "BuilderSource510.json", {
        key: proof[key] for key in ("format", "builderSourceUnchanged", "selfContainedWinX64", "builderSourceSha256", "builderFiles")
    })
    files = [{"path": str(p.relative_to(output)).replace("\\", "/"), "bytes": p.stat().st_size, "sha256": digest(p)}
             for p in tree_files(output) if str(p.relative_to(output)).replace("\\", "/") != SELF]
    manifest = {"format": FORMAT, "kind": "school-compatible-update-kit510", "releaseNumber": FORMAT,
                "clientVersion": VERSION, "files": files}
    json_new(output / MANIFEST, manifest)
    sealed = output.parent / (output.name + "-sealed-launcher")
    publish(args.dotnet, source / "Tools/CompatibleUpdate510/CompatibleUpdate510.csproj", sealed,
            output.parent / (output.name + "-seal-publish.txt"), [f"-p:CompatibleKitManifest510={output / MANIFEST}"])
    sealed_names = {str(p.relative_to(sealed)).replace("\\", "/") for p in tree_files(sealed)}
    initial_names = {str(p.relative_to(output / "Launcher")).replace("\\", "/") for p in tree_files(output / "Launcher")}
    if sealed_names != initial_names:
        raise ValueError("Sealing unexpectedly changed launcher runtime inventory.")
    for path in tree_files(sealed):
        relative = str(path.relative_to(sealed)).replace("\\", "/")
        if relative != "CreateCompatibleUpdate510.dll" and digest(path) != digest(output / "Launcher" / relative):
            raise ValueError("Sealing changed an already pinned launcher runtime file: " + relative)
    # Only the just-created development DLL is replaced. The kit/output directory
    # itself must be new; no original installer or pre-existing artifact is touched.
    development = output / SELF
    original_development_hash = digest(development)
    if development.stat().st_nlink != 1:
        raise ValueError("Hard-linked development launcher refused.")
    development.unlink()
    copy_new(sealed / "CreateCompatibleUpdate510.dll", development)
    validate(args.dotnet, source, output, output.parent / (output.name + "-verification.json"))
    result = {"format": FORMAT, "stage": str(output), "sealed": True, "files": len(files) + 2,
              "manifestSha256": digest(output / MANIFEST), "launcherSha256": digest(development),
              "replacedDevelopmentLauncherSha256": original_development_hash,
              "zipCreated": False}
    json_new(output.parent / (output.name + "-stage510.json"), result)
    print(json.dumps(result))


def validate(dotnet, source, stage_root, report):
    validator = report.parent / (report.stem + "-validator")
    run(dotnet, ["build", source / "Tools/CompatibleUpdate510/Tests/CompatibleUpdate510.Tests.csproj", "-c", "Release",
                 "-p:UseSharedCompilation=false", "-p:DebugType=None", "-p:DebugSymbols=false", "-nr:false",
                 "-o", validator], report.with_suffix(".build.txt"))
    run(dotnet, [validator / "CompatibleUpdate510.Tests.dll", "--verify-kit", stage_root, report],
        report.with_suffix(".run.txt"))


def package(args):
    stage_root, output = reject_links(args.stage), reject_links(args.output)
    if output.name != "CompatibleWindowsUpdate510.zip":
        raise ValueError("Final basename must be CompatibleWindowsUpdate510.zip.")
    validate(args.dotnet, reject_links(args.source), stage_root, output.parent / "COMPATIBLE_KIT_FINAL510.json")
    manifest = json.loads((stage_root / MANIFEST).read_text())
    names = [f["path"] for f in manifest["files"]] + [MANIFEST, SELF]
    expected = {f["path"]: f["sha256"] for f in manifest["files"]}
    expected.update({name: digest(stage_root / name) for name in (MANIFEST, SELF)})
    output.parent.mkdir(parents=True, exist_ok=True)
    with zipfile.ZipFile(output, "x", zipfile.ZIP_DEFLATED, compresslevel=6) as archive:
        for name in sorted(names):
            if ".." in PurePosixPath(name).parts or name.startswith("/") or "\\" in name:
                raise ValueError("Unsafe sealed path.")
            if digest(stage_root / name) != expected[name]:
                raise ValueError("Stage changed during packaging.")
            archive.write(stage_root / name, name)
    with zipfile.ZipFile(output) as archive:
        if set(archive.namelist()) != set(names) or len(archive.namelist()) != len(names):
            raise ValueError("ZIP inventory mismatch.")
        for name in names:
            with archive.open(name) as stream:
                if hashlib.file_digest(stream, "sha256").hexdigest() != expected[name]:
                    raise ValueError("ZIP entry hash mismatch.")
    result = {"format": FORMAT, "zip": str(output), "sha256": digest(output),
              "bytes": output.stat().st_size, "entries": len(names),
              "originalInstallerIncluded": False, "workFilesIncluded": False,
              "installedSchoolRead": False}
    json_new(output.with_suffix(".proof510.json"), result)
    print(json.dumps(result))


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    commands = parser.add_subparsers(dest="command", required=True)
    for name in ("tools", "stage", "zip"):
        command = commands.add_parser(name)
        command.add_argument("--dotnet", type=Path, required=True)
        command.add_argument("--source", type=Path, required=True)
        command.add_argument("--output", type=Path, required=True)
        if name == "stage":
            for item in ("tools", "client", "backend", "wizard", "bridge"):
                command.add_argument("--" + item, type=Path, required=True)
        if name == "zip":
            command.add_argument("--stage", type=Path, required=True)
    args = parser.parse_args()
    {"tools": tools, "stage": stage, "zip": package}[args.command](args)


if __name__ == "__main__":
    main()
