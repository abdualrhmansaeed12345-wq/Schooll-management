#!/usr/bin/env python3
"""Inspect two exact archived QA runs without rerunning or changing any gate."""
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
from runtime735_contract import PINS, REPOSITORY, REPOSITORY_ID, need
from artifact_download735 import download_transfer_archive, _TransferDeadline, _transfer_https_request

SAFE_JSON = {"ANDROID_RUNTIME725.json", "BUILD_RUNTIME725.json", "metadata725.json", "proof.json", "failure.json", "OBSERVER_SUMMARY.json"}
TEXT_NAMES = {"progress", "progress.jsonl", "result", "cold", "memory.txt", "memory-samples.txt", "webview.txt", "processes.txt", "logcat.txt", "samples.jsonl", "diagnostics.jsonl", "lifecycle.jsonl"}
ERROR_PATTERNS = {
    "crash_or_oom": r"OutOfMemoryError|lowmemorykiller|lmkd|am_kill|am_proc_died|ANR in|Application Not Responding|FATAL EXCEPTION|Fatal signal|SIGSEGV|Process .* has died",
    "gc_or_latency": r"GC freed|concurrent.*GC|WaitForGc|Clamp target|Skipped \d+ frames|Davey!|JNI critical lock",
    "native_or_webview": r"RecordWorkspace|schoolqa|SchoolRecords|SchoolNative|SchoolSync|chromium.*(?:ERROR|WARNING)|WebView.*(?:ERROR|WARNING)|MONO.*(?:error|Error)",
}
OUT = Path(os.environ["RUNNER_TEMP"]) / "runtime735-evidence-reader"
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
             "User-Agent": "school735-runtime-evidence", "X-GitHub-Api-Version": "2022-11-28", "Accept-Encoding": "identity"}, deadline)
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
        need(0 < len(entries) <= 100 and len({e.filename for e in entries}) == len(entries),
             "Unexpected evidence ZIP membership")
        need(sum(e.file_size for e in entries) <= 256*1024*1024, "Evidence ZIP exceeds total bound")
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
            if name in SAFE_JSON:
                text = bounded_text(archive, entry, 2*1024*1024)
                summary["jsonReports"][entry.filename] = json.loads(text)
            elif name in TEXT_NAMES:
                value = bounded_text(archive, entry, 64*1024*1024)
                if name == "logcat.txt":
                    selected = log_summary(value)
                elif name == "memory-samples.txt":
                    selected = memory_summary(value)
                elif name == "processes.txt":
                    selected = [line for line in value.splitlines()
                                if re.search("recordworkspace|webview|zygote|system_server", line, re.IGNORECASE)][:80]
                elif name in {"samples.jsonl", "diagnostics.jsonl", "lifecycle.jsonl"}:
                    need(len(value.encode("utf-8")) <= 262144, "Observer text exceeds its bound")
                    lines = value.splitlines()
                    need(len(lines) <= 512, "Observer event count exceeds its bound")
                    selected = {"lineCount": len(lines), "entries": [json.loads(line) for line in lines]}
                elif name == "progress.jsonl":
                    lines = value.splitlines()
                    selected = {"lineCount": len(lines), "lines": [scrub(line)[:1600] for line in lines[:150]+(lines[-100:] if len(lines)>150 else [])]}
                else:
                    selected = scrub(value)[:24000]
                summary["textEvidence"][entry.filename] = selected
    reports = [value for name, value in summary["jsonReports"].items() if PurePosixPath(name).name == "ANDROID_RUNTIME725.json"]
    need(len(reports) == 1 and reports[0].get("sourceCommit") == pin["sourceCommit"],
         "Runtime report does not bind to the exact source commit")
    need(reports[0].get("completed") is (pin["label"] == "passed734"),
         "Unexpected observed runtime report completion state")
    target = OUT / (pin["label"] + "-bounded-evidence.json")
    serialized = json.dumps(summary, ensure_ascii=False, indent=2) + "\n"
    need(len(serialized.encode()) <= 2*1024*1024, "Diagnostic summary exceeds its output bound")
    target.write_text(serialized, encoding="utf-8")
    destination.unlink()
    print("BEGIN_RUNTIME735_EVIDENCE " + pin["label"], flush=True)
    print(serialized, flush=True)
    print("END_RUNTIME735_EVIDENCE " + pin["label"], flush=True)
    summaries.append({"label": pin["label"], "reportSha256": hashlib.sha256(serialized.encode()).hexdigest(),
                      "archiveSha256": actual_hash, "sourceCommit": pin["sourceCommit"]})
(OUT / "READER-COMPLETED.json").write_text(json.dumps(
    {"format":1, "diagnosticOnly":True, "releaseAcceptanceClaimed":False,
     "readerCommit":os.environ["GITHUB_SHA"], "readerRunId":int(os.environ["GITHUB_RUN_ID"]),
     "inputs":summaries}, indent=2)+"\n", encoding="utf-8")
