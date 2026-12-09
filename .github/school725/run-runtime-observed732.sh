#!/usr/bin/env bash
# Keep the real QA command authoritative; the observer only writes diagnostics.
set -u
observer_dir="$RUNNER_TEMP/school725-runtime/android/observer-${GITHUB_RUN_ATTEMPT:-1}"
stop_file="$observer_dir/STOP"
observer_pid=""

finish_observer() {
  local gate_status=$? observer_status=0
  trap - EXIT INT TERM
  if [[ -n "$observer_pid" ]]; then
    touch "$stop_file" 2>/dev/null || true
    kill -TERM "$observer_pid" 2>/dev/null || true
    # Only the auxiliary process has this shutdown limit. Never wait forever
    # after the Python gate has already returned its real result.
    for ((attempt = 0; attempt < 15; attempt++)); do
      kill -0 "$observer_pid" 2>/dev/null || break
      sleep 1
    done
    if kill -0 "$observer_pid" 2>/dev/null; then
      printf '%s\n' '{"event":"observer-shutdown-timeout","gateDecision":null}' >> "$observer_dir/lifecycle.jsonl" || true
      kill -KILL "$observer_pid" 2>/dev/null || true
    fi
    wait "$observer_pid" || observer_status=$?
    printf '{"event":"observer-process-exit","exitCode":%s,"gateDecision":null}\n' "$observer_status" >> "$observer_dir/lifecycle.jsonl" || true
  fi
  exit "$gate_status"
}
trap finish_observer EXIT
trap 'exit 130' INT
trap 'exit 143' TERM

if mkdir -p "$observer_dir"; then
  node .github/school725/observe-runtime732.cjs \
    --output "$observer_dir" --stop-file "$stop_file" --interval 20 --duration 3900 \
    > "$observer_dir/observer-process.log" 2>&1 &
  observer_pid=$!
else
  printf '%s\n' 'Observer diagnostic directory unavailable; running the original QA gate.' >&2
fi

set +e
python3 .github/school725/run-runtime725.py --phase-timeout 1800
runtime_status=$?
exit "$runtime_status"
