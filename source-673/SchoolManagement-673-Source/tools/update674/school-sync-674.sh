#!/usr/bin/env bash
set -euo pipefail
set +x
case "${1:-}" in
  check) [[ $# == 2 ]] || exit 2 ;;
  update|install) [[ $# == 3 ]] || exit 2 ;;
  *) echo "Usage: $0 check ZIP | update ZIP SERVICE | install ZIP DOMAIN" >&2; exit 2 ;;
esac
archive=$(realpath -- "$2")
expected=076e29f6cb881bc882d53411b506a6e3a084a8a449487637605b7f3ca5780a1a
umask 077
work=$(mktemp -d)
trap 'rm -rf -- "$work"' EXIT
# Pin the private copy that will actually be extracted.
cp -- "$archive" "$work/package.zip"
(cd "$work" && printf '%s  package.zip\n' "$expected" | sha256sum -c -)
unzip -q "$work/package.zip" -d "$work"
cd "$work/SchoolManagement.SyncApi-674-linux-x64"
bash SchoolSync-Install.sh --check
case "$1" in
  update) bash SchoolSync-Install.sh --update "$3" ;;
  install)
    bash SchoolSync-Install.sh --install "$3"
    bash /opt/school-hosted-sync492/deploy/issue-invite-ubuntu.sh
    ;;
esac
