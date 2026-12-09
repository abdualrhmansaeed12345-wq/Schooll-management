#!/usr/bin/env python3
"""Inspect exact archived production diagnostics without rerunning or changing any gate."""
from __future__ import annotations
import hashlib
import io
import json
import os
from pathlib import Path, PurePosixPath
import re
import stat
import sys
import zipfile
from production735_contract import PINS, REPOSITORY, REPOSITORY_ID, need
from artifact_download735 import download_transfer_archive, _TransferDeadline, _transfer_https_request

SAFE_JSON = {"FIRST_DOWNLOAD725_ADAPTER.json", "BUILD_INPUTS724.json", "failure724.json", "failure-capture.json", "network724-capture-error.json", "PRODUCTION_HOST_CAPTURE734.json", "navigation730-reopened-students-capture.json"}
TEXT_NAMES = {"progress724.jsonl", "adb-inspection724.jsonl", "failure-startup.jsonl", "failure-save.jsonl", "failure-logcat.txt", "failure-memory.txt", "navigation730-reopened-students-memory.txt", "edited-settings-memory.txt", "edited-settings-logcat.txt"}
ERROR_PATTERNS = {
    "crash_or_oom": r"OutOfMemoryError|lowmemorykiller|lmkd|am_kill|am_proc_died|ANR in|Application Not Responding|FATAL EXCEPTION|Fatal signal|SIGSEGV|Process .* has died",
    "gc_or_latency": r"GC freed|concurrent.*GC|WaitForGc|Clamp target|Skipped \d+ frames|Davey!|JNI critical lock",
    "native_or_webview": r"RecordWorkspace|schoolqa|SchoolManagement|alhumairi|SchoolRecords|SchoolNative|SchoolSync|chromium.*(?:ERROR|WARNING)|WebView.*(?:ERROR|WARNING)|MONO.*(?:error|Error)",
}
OUT = Path(os.environ["RUNNER_TEMP"]) / "production735-evidence-reader"
OUT.mkdir(exist_ok=False)

def scrub(value):
    return re.sub(r"https?://[^\s\"<>]+", "[URL]", value)

def metadata(pin):
    deadline = _TransferDeadline(40)
    connection = response = None
    try:
        connection, sock, response = _transfer_https_request(
            f"https://api.github.com/repos/{REPOSITORY}/actions/artifacts/{pin['artifactId']}",
            {"Authorization": "Bearer " + os.environ["GH_TOKEN"], "Accept": "application/vnd.github+json",
             "User-Agent": "school735-production-evidence", "X-GitHub-Api-Version": "2022-11-28", "Accept-Encoding": "identity"}, deadline)
        need(response.status == 200, "Cannot read exact evidence artifact metadata")
        length = response.getheader("Content-Length")
        need(length is None or (length.isdigit() and 0 < int(length) <= 65536), "Invalid metadata length")
        data = bytearray()
        while True:
            deadline.limit(sock)
            block = response.read1(min(65537-len(data), 8192))
            deadline.remaining()
            if not block:
                break
            data.extend(block)
            need(len(data) <= 65536, "Artifact metadata exceeds its bound")
            if length is not None and len(data) == int(length):
                break
        need(length is None or len(data) == int(length), "Metadata body is truncated")
        value = json.loads(data)
        workflow = value.get("workflow_run", {})
        need(value.get("id") == pin["artifactId"] and value.get("name") == pin["name"]
             and value.get("size_in_bytes") == pin["archiveBytes"] and value.get("expired") is False
             and value.get("digest") == "sha256:" + pin["archiveSha256"]
             and workflow.get("id") == pin["runId"]
             and workflow.get("repository_id") == REPOSITORY_ID
             and workflow.get("head_repository_id") == REPOSITORY_ID
             and workflow.get("head_sha") == pin["sourceCommit"]
             and workflow.get("head_branch") == pin["branch"], "Evidence artifact identity mismatch")
        return {key: value[key] for key in ("id", "name", "size_in_bytes", "digest", "created_at", "workflow_run")}
    except Exception:
        raise ValueError("Exact artifact metadata verification failed") from None
    finally:
        if response is not None:
            response.close()
        if connection is not None:
            connection.close()
        deadline.close()

def bounded_text(archive, entry, limit):
    need(entry.file_size <= limit, "Selected diagnostic text exceeds its read bound")
    return archive.read(entry).decode("utf-8", errors="replace")

def memory_summary(value):
    samples = []
    parts = re.split(r"\nElapsed (\d+)s\n", value)
    for index in range(1, len(parts), 2):
        block = parts[index+1]
        selected = [line.strip() for line in block.splitlines()
                    if re.search(r"TOTAL PSS:|TOTAL RSS:|TOTAL SWAP|^\s*TOTAL\s|Java Heap:|Native Heap:|SwapPss:|TOTAL:", line)]
        samples.append({"elapsedSeconds": int(parts[index]), "memoryLines": selected})
    return samples

def guest_service_summary735(value):
    """Numeric/event-only projection of one exact archived log; no raw guest text."""
    patterns = {
        "guest_adbd": r"\badbd\b",
        "guest_logd": r"\blogd\b",
        "service_exit_or_restart": r"(?:service.*(?:adbd|logd).*(?:exit|restart|kill)|(?:adbd|logd).*(?:exit|restart))",
        "low_memory_kill": r"\blmkd\b|\blowmemorykiller\b|low memory.*kill|kill.*low memory",
        "out_of_memory": r"OutOfMemoryError|out of memory|oom-kill|\boom_kill\b",
        "fatal_signal": r"Fatal signal|SIGSEGV|SIGABRT|FATAL EXCEPTION",
        "transport_failure": r"(?:adbd|logd|adb).*(?:offline|disconnect|connection reset|broken pipe|read failed|write failed)",
    }
    tokens = {
        "connection_reset": r"connection reset",
        "broken_pipe": r"broken pipe",
        "end_of_stream": r"\bEOF\b|end of (?:file|stream)",
        "offline": r"\boffline\b",
        "disconnect": r"disconnect",
        "service_exit": r"exited|service.*exit",
        "restart": r"restart",
        "failure": r"failed|failure|error",
        "start": r"\bstart(?:ed|ing)?\b",
        "read": r"\bread\b",
        "write": r"\bwrite\b",
    }
    counts = {key: 0 for key in patterns}
    selected = []
    lines = value.splitlines()
    parsed_lines = 0
    for number, line in enumerate(lines, 1):
        classes = [key for key, pattern in patterns.items()
                   if re.search(pattern, line, re.IGNORECASE)]
        if not classes:
            continue
        for key in classes:
            counts[key] += 1
        match = re.match(r"^\s*(\d{2}-\d{2})\s+(\d{2}:\d{2}:\d{2}\.\d+)\s+"
                         r"(\d+)\s+(\d+)\s+([VDIWEFA])\s+([^:]+):\s?(.*)$", line)
        row = {"line": number, "classes": classes,
               "rawLineSha256": hashlib.sha256(line.encode("utf-8")).hexdigest(),
               "rawTextExported": False}
        if match:
            parsed_lines += 1
            day, clock_time, pid, tid, level, tag, message = match.groups()
            # Never emit an arbitrary log tag; these labels are fixed code.
            known_tag = tag.strip().lower()
            row.update(date=day, time=clock_time, pid=int(pid), tid=int(tid), level=level,
                       tag=known_tag if known_tag in
                       {"adbd", "logd", "init", "lmkd", "lowmemorykiller", "androidruntime", "libc"}
                       else "[other-tag]")
            row["eventTokens"] = [key for key, pattern in tokens.items()
                                  if re.search(pattern, message, re.IGNORECASE)]
            for key, pattern in {
                "errno": r"\berrno\s*[=:]?\s*(\d+)\b",
                "exitStatus": r"\bexited with status\s+(\d+)\b",
                "signal": r"\b(?:fatal )?signal\s+(\d+)\b",
            }.items():
                number_match = re.search(pattern, message, re.IGNORECASE)
                if number_match:
                    row[key] = int(number_match.group(1))
        selected.append(row)
    total = len(selected)
    chosen = selected if total <= 160 else selected[:40] + selected[-120:]
    return {"diagnosticOnly": True, "rawTextExported": False,
            "lineCount": len(lines), "matchingLineCount": total,
            "parsedMatchingLineCount": parsed_lines, "classCounts": counts,
            "selectedLineCount": len(chosen), "omittedMatchingLines": total-len(chosen),
            "selection": "all up to 160; otherwise first 40 and last 120",
            "events": chosen}

def log_summary(value):
    result = {}
    for label, pattern in ERROR_PATTERNS.items():
        matches = [(index+1, scrub(line)[:1200]) for index, line in enumerate(value.splitlines())
                   if re.search(pattern, line, re.IGNORECASE)]
        chosen = matches if len(matches) <= 100 else matches[:40]+matches[-60:]
        result[label] = {"matchingLines": len(matches), "samples": chosen}
    result["tail"] = [scrub(line)[:1200] for line in value.splitlines()[-30:]]
    return result

summaries = []
for pin in PINS:
    identity = metadata(pin)
    destination = OUT / (pin["label"] + ".zip")
    download_transfer_archive(pin, destination)
    with destination.open("rb") as stream:
        actual_hash = hashlib.file_digest(stream, "sha256").hexdigest()
    need(destination.stat().st_size == pin["archiveBytes"] and actual_hash == pin["archiveSha256"],
         "Archived diagnostic bytes differ from exact pin")
    summary = {"format": 1, "diagnosticOnly": True, "acceptanceReplaced": False,
               "pin": pin, "artifactMetadata": identity, "archiveSha256Verified": actual_hash,
               "inventory": [], "jsonReports": {}, "textEvidence": {}}
    with zipfile.ZipFile(destination) as archive:
        entries = archive.infolist()
        need(0 < len(entries) <= 1000 and len({e.filename for e in entries}) == len(entries),
             "Unexpected evidence ZIP membership")
        need(sum(e.file_size for e in entries) <= 512*1024*1024, "Evidence ZIP exceeds total bound")
        for entry in entries:
            path = PurePosixPath(entry.filename)
            mode = (entry.external_attr >> 16) & 0o170000
            need(not path.is_absolute() and ".." not in path.parts and "\\" not in entry.filename
                 and not entry.flag_bits & 1 and mode in (0, stat.S_IFREG, stat.S_IFDIR)
                 and entry.file_size <= 128*1024*1024, "Unsafe evidence ZIP member")
            if entry.is_dir():
                continue
            with archive.open(entry) as stream:
                digest = hashlib.file_digest(stream, "sha256").hexdigest()
            summary["inventory"].append({"path": entry.filename, "bytes": entry.file_size, "sha256": digest})
            name = path.name
            if name in SAFE_JSON or (pin["label"] == "failed735-host" and name.endswith(".json")):
                text = bounded_text(archive, entry, 2*1024*1024)
                summary["jsonReports"][entry.filename] = json.loads(text)
            elif name in TEXT_NAMES or (pin["label"] == "failed735-host" and name.endswith(".jsonl")):
                value = bounded_text(archive, entry, 64*1024*1024)
                if name == "edited-settings-logcat.txt":
                    selected = guest_service_summary735(value)
                elif name.endswith("logcat.txt"):
                    selected = log_summary(value)
                elif name == "memory-samples.txt":
                    selected = memory_summary(value)
                elif name == "processes.txt":
                    selected = [line for line in value.splitlines()
                                if re.search("recordworkspace|webview|zygote|system_server", line, re.IGNORECASE)][:80]
                elif name.endswith(".jsonl"):
                    lines = value.splitlines()
                    chosen = lines if len(lines) <= 250 else lines[:30]+lines[-220:]
                    selected = {"lineCount": len(lines), "selectedLineCount": len(chosen),
                                "lines": [scrub(line)[:8192] for line in chosen]}
                else:
                    selected = scrub(value)[:24000]
                summary["textEvidence"][entry.filename] = selected
    required_name = "PRODUCTION_HOST_CAPTURE734.json" if pin["label"] == "failed735-host" else "FIRST_DOWNLOAD725_ADAPTER.json"
    reports = [value for name, value in summary["jsonReports"].items() if PurePosixPath(name).name == required_name]
    need(len(reports) == 1, "Expected exact source-bound diagnostic report")
    key = "harnessCommit" if pin["label"] == "failed735-host" else "sourceCommit"
    need(reports[0].get(key) == pin["sourceCommit"]
         and reports[0].get("applicationTree") == "cc326fafc0280081396fd222a6343f42c8aaeed7",
         "Production evidence report is not bound to the exact source/application")
    if pin["label"] == "failed735-main":
        failures = [value for name, value in summary["jsonReports"].items() if PurePosixPath(name).name == "failure724.json"]
        need(len(failures) == 1 and failures[0].get("ok") is False
             and failures[0].get("stage") == "navigation730-reopened-students",
             "Unexpected observed production failure")
    target = OUT / (pin["label"] + "-bounded-evidence.json")
    serialized = json.dumps(summary, ensure_ascii=False, indent=2) + "\n"
    need(len(serialized.encode()) <= 6*1024*1024, "Diagnostic summary exceeds its output bound")
    target.write_text(serialized, encoding="utf-8")
    destination.unlink()
    print("BEGIN_PRODUCTION735_EVIDENCE " + pin["label"], flush=True)
    print(serialized, flush=True)
    print("END_PRODUCTION735_EVIDENCE " + pin["label"], flush=True)
    summaries.append({"label": pin["label"], "reportSha256": hashlib.sha256(serialized.encode()).hexdigest(),
                      "archiveSha256": actual_hash, "sourceCommit": pin["sourceCommit"]})
(OUT / "READER-COMPLETED.json").write_text(json.dumps(
    {"format":1, "diagnosticOnly":True, "releaseAcceptanceClaimed":False,
     "readerCommit":os.environ["GITHUB_SHA"], "readerRunId":int(os.environ["GITHUB_RUN_ID"]),
     "inputs":summaries}, indent=2)+"\n", encoding="utf-8")
