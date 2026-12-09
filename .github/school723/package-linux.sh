#!/usr/bin/env bash
# Build and verify a package only; never connect to or update a live school.
set -euo pipefail
export SCHOOL_PACKAGE_RELEASE=723 SCHOOL_RUNTIME_SOURCE_SHA="$GITHUB_SHA"
cd "$GITHUB_WORKSPACE/$APP"
node Tools/LocalValidation512/generate.cjs --check
dotnet publish ServerV2/SchoolManagement.SyncApi -c Release -r linux-x64 --self-contained true -p:IncludeHostedProvisioning489=true -p:Version=13.10.531 -o "$RUNNER_TEMP/api723"
node Tests/Admin720/http-fixture.cjs "$RUNNER_TEMP/admin723.json"
pg=$(find /usr/lib/postgresql -mindepth 1 -maxdepth 1 -type d | sort -V | tail -1)
test -x "$pg/bin/initdb"
python3 Tests/RegistrationSync510/http510.py --pg-bin "$pg/bin" --pg-lib "$pg/lib" --server "$RUNNER_TEMP/api723/SchoolManagement.SyncApi" --source ServerV2/SchoolManagement.SyncApi --cases "$RUNNER_TEMP/admin723.json" --output "$RUNNER_TEMP/http-723"
(cd Tools/Hybrid435/bridge && CGO_ENABLED=0 GOOS=linux GOARCH=amd64 go build -trimpath -ldflags '-s -w' -o "$RUNNER_TEMP/bridge723" .)
mkdir -p "$RUNNER_TEMP/runtime723"
(cd "$RUNNER_TEMP/api723" && zip -qr "$RUNNER_TEMP/runtime723/app.zip" .)
(cd "$RUNNER_TEMP/runtime723" && sha256sum app.zip > SHA256SUMS.txt)
printf '%s\n' "$GITHUB_SHA" > "$RUNNER_TEMP/runtime723/SOURCE_COMMIT.txt"
cd "$GITHUB_WORKSPACE/source-673/SchoolManagement-673-Source"
python3 tools/update676/package_hosted676.py --runtime "$RUNNER_TEMP/runtime723/app.zip" --bridge "$RUNNER_TEMP/bridge723" --output "$RUNNER_TEMP/delivery723"
cd "$RUNNER_TEMP/delivery723"
bash school-sync-723.sh check SchoolManagement.SyncApi-723-linux-x64-QA.zip
