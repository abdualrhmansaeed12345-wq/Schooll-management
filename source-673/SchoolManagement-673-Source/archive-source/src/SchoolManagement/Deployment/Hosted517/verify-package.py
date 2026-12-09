"""Verify the complete extracted or installed512 payload without executing it."""
import argparse
import json
from pathlib import Path
import sys

sys.dont_write_bytecode = True
import hosted_contract494 as contract


def main(argv=None):
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--root", type=Path, default=Path(__file__).resolve().parent.parent)
    parser.add_argument("--runtime", choices=["linux-x64", "win-x64"])
    args = parser.parse_args(argv)
    legacy = contract.legacy_manifest(contract.read_file(args.root, "deploy/legacy492-manifest.json", contract.MANIFEST_LIMIT))
    result = contract.verify_package(args.root, legacy)
    if args.runtime:
        contract.require(result["manifest"]["package"] == "SchoolManagement.SyncApi-517-" + args.runtime, "PACKAGE_RUNTIME_MISMATCH")
    print(json.dumps({"ok": True, "package": result["manifest"]["package"],
                      "files": len(result["manifest"]["files"]), "completeRequiredPayload": True,
                      "manifestSha256": result["manifestSha256"],
                      "backendSha256": result["backendSha256"]}, sort_keys=True))
    return 0


if __name__ == "__main__":
    try:
        raise SystemExit(main())
    except contract.ContractError as error:
        print(json.dumps({"ok": False, "code": error.code}), file=sys.stderr)
        raise SystemExit(1)
    except (OSError, ValueError, KeyError) as error:
        print(json.dumps({"ok": False, "code": "PACKAGE_CHECK_FAILED", "errorType": type(error).__name__}), file=sys.stderr)
        raise SystemExit(1)
