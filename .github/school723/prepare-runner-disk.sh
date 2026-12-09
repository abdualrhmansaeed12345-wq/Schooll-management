#!/usr/bin/env bash
# Only unused preinstalled tools on an ephemeral GitHub-hosted Linux runner.
set -euo pipefail
mode=${1:?Expected capacity or android}
minimum_gib=${2:?Expected required GiB}
case "$mode" in capacity|android) ;; *) exit 2;; esac
case "$minimum_gib" in 18|22|24) ;; *) exit 2;; esac
test "${GITHUB_ACTIONS:-}" = true
test "${RUNNER_OS:-}" = Linux
test "${RUNNER_ENVIRONMENT:-}" = github-hosted
test -d "${RUNNER_TEMP:?}"
required_kib=$((minimum_gib * 1024 * 1024))
cleanup_target_kib=$required_kib
if [ "$mode" = android ] && [ "$minimum_gib" = 24 ]; then
    # Leave build/download headroom instead of stopping a few bytes above the
    # mandatory device-test floor. The real-size test still requires 24 GiB.
    cleanup_target_kib=$((required_kib + 4 * 1024 * 1024))
fi
available() { df -Pk "$RUNNER_TEMP" | awk 'NR==2 {print $4}'; }
df -h "$RUNNER_TEMP"
printf 'Available=%s KiB; required=%s KiB; cleanup target=%s KiB\n' "$(available)" "$required_kib" "$cleanup_target_kib"
paths=(
    /opt/hostedtoolcache/CodeQL /usr/local/.ghcup /usr/share/swift /opt/ghc
    /usr/share/miniconda /usr/local/share/powershell /opt/az
    # Confirmed in actions/runner-images ubuntu24/20261129.29 toolset and
    # install-rust.sh. These jobs do not invoke Go, Ruby, PyPy or Rust.
    /opt/hostedtoolcache/go /opt/hostedtoolcache/Ruby /opt/hostedtoolcache/PyPy
    /etc/skel/.rustup /etc/skel/.cargo /home/runner/.rustup /home/runner/.cargo
)
# install-julia.sh uses /usr/local/julia<version>. Match only that fixed
# preinstalled tool family, and keep all Android, Java, .NET and Python paths.
shopt -s nullglob
paths+=(/usr/local/julia[0-9]*)
shopt -u nullglob
if [ "$mode" = capacity ]; then
    # These jobs execute only .NET/Node tests. Android build/device jobs never
    # enter this branch and retain their SDK, Java and emulator installations.
    paths=(/usr/local/lib/android "${paths[@]}")
fi
for path in "${paths[@]}"; do
    if (( $(available) >= cleanup_target_kib )); then break; fi
    if [ -d "$path" ]; then
        du -sk "$path" || true
        sudo rm -rf -- "$path"
        printf 'Available=%s KiB after removing %s\n' "$(available)" "$path"
    fi
done
df -h "$RUNNER_TEMP"
printf 'Available=%s KiB; required=%s KiB; cleanup target=%s KiB\n' "$(available)" "$required_kib" "$cleanup_target_kib"
if (( $(available) < required_kib )); then
    printf 'The ephemeral runner still has less than %s GiB free; the real-size test remains blocked.\n' "$minimum_gib" >&2
    exit 1
fi
