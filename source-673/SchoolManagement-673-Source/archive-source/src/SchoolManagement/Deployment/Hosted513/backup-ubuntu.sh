#!/usr/bin/env bash
set -euo pipefail
set +x
exec python3 "$(cd "$(dirname "$0")" && pwd)/hosted-operator508.py" backup "$@"
