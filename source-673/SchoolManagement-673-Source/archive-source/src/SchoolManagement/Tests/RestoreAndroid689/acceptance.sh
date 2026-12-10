#!/usr/bin/env bash
set -euo pipefail
work="$RUNNER_TEMP/fixture689"
for size in 20 500; do
  "$work/venv/bin/python" Tests/Update676/make_fixture.py "$work/identity/synthetic-credentials578.json" "$work/school.smedb" "$size"
  python3 Tests/Update676/large_restore.py --pg-bin "$(pg_config --bindir)" --server "$work/api/SchoolManagement.SyncApi" --source ServerV2/SchoolManagement.SyncApi --backup "$work/school.smedb" --output "$work/test-$size" --mib "$size" --android-apk "$work/qa.apk" --cert-dir "$work"
done
