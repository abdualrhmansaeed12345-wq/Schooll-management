"""Focused host checks for the FD archive's stopped SQLite state token."""
import ast
from contextlib import closing
import hashlib
import json
from pathlib import Path
import re
import shutil
import sqlite3
import subprocess
import tempfile
import unittest


class DownloadState724(unittest.TestCase):
    def setUp(self):
        self.area = tempfile.TemporaryDirectory()
        self.addCleanup(self.area.cleanup)
        self.root = Path(self.area.name)
        self.remote_db = self.root / "remote.db3"
        self.catalog = {"b" * 64: 65572}
        self.snapshot = "a" * 64
        self.generation = "document-724"
        self.app = "com.alhumairi.schoolmanagement"
        self.files = "/data/user/0/" + self.app + "/files"
        self.source = self.files + "/school-workspace-SCH-DOWNLOAD.db3"
        with closing(sqlite3.connect(self.remote_db)) as db:
            db.executescript("CREATE TABLE workspace_snapshot(slot,school_id,is_demo,sha256); CREATE TABLE workspace_blobs303(sha256,bytes,data_gzip);")
            db.execute("INSERT INTO workspace_snapshot VALUES(1,'SCH-DOWNLOAD',0,?)", (self.snapshot,))
            db.execute("INSERT INTO workspace_blobs303 VALUES(?,?,?)", ("b" * 64, 65572, b""))
            db.commit()
        self.raw_startup = self.trace(self.generation)
        self.raw_save = b'{"phase":"ack-delivered","generation":"7"}\n'
        self.alive = False
        self.commands = []

        def require(value, message):
            if not value:
                raise RuntimeError(message)

        def sha(path):
            return hashlib.sha256(Path(path).read_bytes()).hexdigest()

        def source_path(value):
            self.assertTrue(value.startswith(self.source))
            suffix = value[len(self.source):]
            self.assertIn(suffix, ("", "-wal", "-shm"))
            return Path(str(self.remote_db) + suffix)

        def shell(*args, **kwargs):
            self.commands.append(args)
            if args == ("pidof", self.app):
                return subprocess.CompletedProcess(args, 0 if self.alive else 1)
            self.assertEqual(args[:2], ("test", "-f"))
            return subprocess.CompletedProcess(args, 0 if source_path(args[2]).is_file() else 1)

        def run(*args):
            self.commands.append(args)
            self.assertEqual(args[:2], ("adb", "pull"))
            shutil.copyfile(source_path(args[2]), args[3])

        def remote(path, **kwargs):
            self.commands.append(("read", path))
            self.assertIn(path, (self.files + "/startup", self.files + "/save"))
            return self.raw_startup if path.endswith("/startup") else self.raw_save

        namespace = {"require": require, "shell": shell, "run": run, "remote": remote, "sha": sha,
                     "APP": self.app, "FILES": self.files, "PRIVATE": self.root, "CONFIG": {"schoolId": "SCH-DOWNLOAD"},
                     "STARTUP": "startup", "SAVE": "save", "tempfile": tempfile, "Path": Path,
                     "sqlite3": sqlite3, "closing": closing, "hashlib": hashlib, "json": json, "re": re}
        tree = ast.parse((Path(__file__).with_name("run-first-download724.py")).read_text())
        function = next(n for n in tree.body if isinstance(n, ast.FunctionDef) and n.name == "stopped_snapshot_token724")
        exec(compile(ast.Module(body=[function], type_ignores=[]), "actual-stopped-token724", "exec"), namespace)
        self.token = namespace["stopped_snapshot_token724"]
        self.reference = self.file_state()

    def trace(self, generation):
        return (json.dumps({"phase": "prepare-begin", "generation": generation}) + "\n" +
                json.dumps({"phase": "readiness-ready", "generation": generation}) + "\n").encode()

    def file_state(self):
        return {suffix: {"bytes": p.stat().st_size, "sha256": hashlib.sha256(p.read_bytes()).hexdigest()}
                for suffix in ("", "-wal", "-shm") if (p := Path(str(self.remote_db) + suffix)).is_file()}

    def call(self, files=None):
        return self.token(self.source, self.catalog, self.snapshot, self.generation, self.reference if files is None else files)

    def test_same_actual_sqlite_and_traces_are_stable_and_only_read_operations_run(self):
        self.assertEqual(self.call(), self.call())
        self.assertTrue(self.commands)
        self.assertFalse(any(c[0] in ("am", "input", "cp", "rm") for c in self.commands))

    def test_new_wal_or_changed_database_is_rejected(self):
        Path(str(self.remote_db) + "-wal").write_bytes(b"a new WAL cannot be ignored")
        with self.assertRaisesRegex(RuntimeError, "SQLite/WAL/SHM changed"):
            self.call()

    def test_actual_school_and_catalog_are_checked_as_well_as_file_bytes(self):
        with closing(sqlite3.connect(self.remote_db)) as db:
            db.execute("UPDATE workspace_blobs303 SET bytes=1")
            db.commit()
        with self.assertRaisesRegex(RuntimeError, "catalog changed"):
            self.call(self.file_state())

    def test_changed_document_generation_is_rejected(self):
        self.raw_startup = self.trace("different-document")
        with self.assertRaisesRegex(RuntimeError, "document generation"):
            self.call()

    def test_changed_save_trace_changes_token_for_outer_fail_closed_comparison(self):
        first = self.call()
        self.raw_save += b'{"phase":"reading-start","generation":"8"}\n'
        self.assertNotEqual(first, self.call())

    def test_restarted_application_fails_before_any_pull(self):
        self.alive = True
        with self.assertRaisesRegex(RuntimeError, "application restarted"):
            self.call()
        self.assertEqual(self.commands, [("pidof", self.app)])


if __name__ == "__main__":
    unittest.main(verbosity=2)
