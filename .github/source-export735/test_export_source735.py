"""Real tiny Git/ZIP fixtures for the lossless exporter; no production source is changed."""
import copy
import io
import os
from pathlib import Path
import subprocess
import tempfile
import unittest
from unittest import mock
import export_source735 as E

EPOCH = 1700000000
PROJECT = (
    '<Project><PropertyGroup><ApplicationId>com.alhumairi.schoolmanagement</ApplicationId>'
    '<ApplicationVersion>735</ApplicationVersion><ApplicationDisplayVersion>13.10.543</ApplicationDisplayVersion>'
    '</PropertyGroup>'
    '<PropertyGroup Condition="\'$(SchoolDesktopQA)\' == \'true\'">'
    '<ApplicationId Condition="\'$(SchoolDesktop)\' == \'true\'">com.alhumairi.schoolmanagement.qa326</ApplicationId>'
    '<ApplicationId Condition="\'$(SchoolDesktop)\' != \'true\'">com.alhumairi.schoolmanagement.qa326native</ApplicationId>'
    '</PropertyGroup></Project>'
).encode("utf-8")


class SourceExport735Tests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.root = Path(self.temp.name)
        self.repo = self.root / "repo"
        self.repo.mkdir()
        self.run_git("init", "-q")
        self.run_git("config", "user.name", "Source Export Fixture")
        self.run_git("config", "user.email", "source-fixture@example.invalid")

    def tearDown(self):
        self.temp.cleanup()

    def run_git(self, *args):
        return subprocess.check_output(["git", "-C", str(self.repo), *args],
            env={**os.environ, "GIT_AUTHOR_DATE": "2023-11-14T22:13:20Z",
                 "GIT_COMMITTER_DATE": "2023-11-14T22:13:20Z"}, timeout=30).decode("ascii").strip()

    def commit(self, files=None):
        current = {E.APP + "/SchoolManagement.Mobile.csproj": PROJECT,
                   "prefix.txt": b"prefix", "prefix/child.txt": b"nested",
                   "scripts/run.sh": b"#!/bin/sh\nexit 0\n",
                   "source/ملف.txt": "محتوى محفوظ\n".encode("utf-8")}
        current.update(files or {})
        for name, data in current.items():
            path = self.repo / name
            path.parent.mkdir(parents=True, exist_ok=True)
            path.write_bytes(data)
        (self.repo / "scripts/run.sh").chmod(0o755)
        self.run_git("add", "--all")
        self.run_git("commit", "-qm", "source fixture")
        commit = self.run_git("rev-parse", "HEAD")
        return commit, self.run_git("rev-parse", "HEAD^{tree}"), self.run_git("rev-parse", "HEAD:" + E.APP)

    def archive(self, records):
        packed = {name: E.compress_new(item) for name, item in records.items()}
        stream = io.BytesIO()
        size = E.write_zip(packed, EPOCH, stream)
        self.assertEqual(size, len(stream.getvalue()))
        return stream.getvalue(), packed

    def baseline(self):
        source = {
            "source/one.txt": E.record("source/one.txt", "100644", b"original one\n"),
            "tools/run.sh": E.record("tools/run.sh", "100755", b"#!/bin/sh\nexit 0\n"),
        }
        manifest = E.json_bytes({name: E.public_record(item) for name, item in source.items()})
        metadata = {
            "README-EXPORT-734-AR.txt": E.record("README-EXPORT-734-AR.txt", "100644", b"original metadata\n"),
            "SOURCE-EXPORT-FILE-MANIFEST.json": E.record("SOURCE-EXPORT-FILE-MANIFEST.json", "100644", manifest),
            "SOURCE-EXPORT-PROVENANCE.json": E.record("SOURCE-EXPORT-PROVENANCE.json", "100644", b"{}\n"),
        }
        raw, _ = self.archive({**source, **metadata})
        duplicate = E.record(E.ORIGINAL_NAME, "100644", raw)
        pins = {"ORIGINAL_BYTES": len(raw), "ORIGINAL_SHA256": E.digest(raw),
                "ORIGINAL_BLOB": E.git_hash("blob", raw), "ORIGINAL_MANIFEST_SHA256": E.digest(manifest),
                "ORIGINAL_SOURCE_FILES": len(source)}
        return source, duplicate, pins

    def test_real_git_snapshot_hashes_every_file_mode_and_reconstructs_the_tree(self):
        commit, tree, app = self.commit()
        records, epoch = E.source_snapshot(self.repo, commit, tree, app)
        self.assertEqual(E.tree_hash(records), tree)
        self.assertEqual(records["scripts/run.sh"]["mode"], "100755")
        self.assertEqual(records["source/ملف.txt"]["data"], "محتوى محفوظ\n".encode("utf-8"))
        self.assertEqual(epoch, EPOCH)
        for item in records.values():
            self.assertEqual(E.git_hash("blob", item["data"]), item["gitBlobSha1"])
            self.assertEqual(E.digest(item["data"]), item["sha256"])

    def test_working_tree_edits_and_untracked_files_cannot_replace_committed_bytes(self):
        commit, tree, app = self.commit({"SOURCE-MANIFEST.json": b"historical manifest\n",
                                         "SOURCE-PROVENANCE.json": b"historical provenance\n"})
        (self.repo / "prefix.txt").write_bytes(b"uncommitted replacement")
        (self.repo / "temporary-file.txt").write_bytes(b"not source")
        records, _ = E.source_snapshot(self.repo, commit, tree, app)
        self.assertEqual(records["prefix.txt"]["data"], b"prefix")
        self.assertNotIn("temporary-file.txt", records)
        self.assertEqual(records["SOURCE-MANIFEST.json"]["data"], b"historical manifest\n")
        self.assertEqual(records["SOURCE-PROVENANCE.json"]["data"], b"historical provenance\n")

    def test_wrong_tree_app_tree_and_abbreviated_commit_are_rejected(self):
        commit, tree, app = self.commit()
        for values in [(commit, "0" * 40, app), (commit, tree, "0" * 40), (commit[:8], tree, app)]:
            with self.subTest(values=values), self.assertRaises(ValueError):
                E.source_snapshot(self.repo, *values)

    def test_actual_project_version_must_be735_with_the_original_identity(self):
        changed = PROJECT.replace(b"<ApplicationVersion>735", b"<ApplicationVersion>734")
        commit, tree, app = self.commit({E.APP + "/SchoolManagement.Mobile.csproj": changed})
        with self.assertRaisesRegex(ValueError, "active application"):
            E.source_snapshot(self.repo, commit, tree, app)

    def test_an_unrecognized_conditional_identity_is_not_silently_ignored(self):
        changed = PROJECT.replace(b"com.alhumairi.schoolmanagement.qa326native", b"unreviewed.application")
        commit, tree, app = self.commit({E.APP + "/SchoolManagement.Mobile.csproj": changed})
        with self.assertRaisesRegex(ValueError, "conditional application"):
            E.source_snapshot(self.repo, commit, tree, app)

    def test_tracked_symlink_is_rejected_instead_of_silently_omitted(self):
        self.commit()
        (self.repo / "unexpected-link").symlink_to("prefix.txt")
        self.run_git("add", "unexpected-link")
        self.run_git("commit", "-qm", "symlink fixture")
        values = [self.run_git("rev-parse", key) for key in ("HEAD", "HEAD^{tree}", "HEAD:" + E.APP)]
        with self.assertRaisesRegex(ValueError, "Unsupported Git entry"):
            E.source_snapshot(self.repo, *values)

    def test_traversal_drive_backslash_control_and_git_paths_are_rejected(self):
        for path in ["/absolute", "../escape", "a/../b", "a//b", "C:file", "a\\b",
                     "a/./b", "a\nb", "a/.git/config", "a/.GIT/config", ""]:
            with self.subTest(path=path), self.assertRaises(ValueError):
                E.safe_path(path)
        self.assertEqual(E.safe_path(".github/workflows/build.yml"), ".github/workflows/build.yml")

    def test_original_full_manifest_and_all_original_modes_are_verified(self):
        source, duplicate, pins = self.baseline()
        with mock.patch.multiple(E, **pins):
            cache, manifest = E.original_baseline({**source, E.ORIGINAL_NAME: duplicate})
        self.assertEqual(set(manifest), set(source))
        self.assertEqual(cache["tools/run.sh"]["mode"], "100755")
        self.assertEqual(cache["source/one.txt"]["gitBlobSha1"], source["source/one.txt"]["gitBlobSha1"])

    def test_missing_original_path_and_changed_executable_mode_fail(self):
        source, duplicate, pins = self.baseline()
        for change in ["missing", "mode"]:
            current = {**source, E.ORIGINAL_NAME: duplicate}
            if change == "missing":
                del current["source/one.txt"]
            else:
                current["tools/run.sh"] = E.record("tools/run.sh", "100644", source["tools/run.sh"]["data"])
            with self.subTest(change=change), mock.patch.multiple(E, **pins), self.assertRaises(ValueError):
                E.original_baseline(current)

    def test_only_the_identical_pinned_duplicate_archive_can_be_omitted(self):
        source, duplicate, pins = self.baseline()
        changed = E.record(E.ORIGINAL_NAME, "100644", duplicate["data"] + b"x")
        with mock.patch.multiple(E, **pins), self.assertRaisesRegex(ValueError, "fixed identity"):
            E.original_baseline({**source, E.ORIGINAL_NAME: changed})

    def test_unchanged_compression_is_reused_but_reviewed_changes_and_new_files_are_included(self):
        source, duplicate, pins = self.baseline()
        current = dict(source)
        current["source/one.txt"] = E.record("source/one.txt", "100644", b"reviewed735 change\n")
        current["new/test.py"] = E.record("new/test.py", "100644", b"assert True\n")
        with mock.patch.multiple(E, **pins):
            cache, _ = E.original_baseline({**current, E.ORIGINAL_NAME: duplicate})
        packed = E.pack_sources(current, cache)
        self.assertTrue(packed["tools/run.sh"]["reused"])
        self.assertEqual(packed["tools/run.sh"]["payload"], cache["tools/run.sh"]["payload"])
        self.assertFalse(packed["source/one.txt"]["reused"])
        self.assertFalse(packed["new/test.py"]["reused"])
        stream = io.BytesIO()
        E.write_zip(packed, EPOCH, stream)
        proof = E.independent_verify(stream.getvalue(), current)
        self.assertEqual(proof["verifiedFiles"], 3)

    def test_writer_is_deterministic_and_independent_reader_checks_unicode_and_execute_mode(self):
        records = {"ملف.txt": E.record("ملف.txt", "100644", "محتوى\n".encode("utf-8")),
                   "run.sh": E.record("run.sh", "100755", b"#!/bin/sh\n" + b"echo x\n" * 100)}
        first, packed = self.archive(records)
        second = io.BytesIO()
        E.write_zip(packed, EPOCH, second)
        self.assertEqual(first, second.getvalue())
        result = E.independent_verify(first, records)
        self.assertEqual(result["verifiedFiles"], 2)
        self.assertTrue(result["allPathsModesSizesSha256GitBlobsVerified"])

    def test_crc_consistent_repacked_tampering_is_rejected_by_full_hashes(self):
        original = {"a.txt": E.record("a.txt", "100644", b"expected")}
        altered = {"a.txt": E.record("a.txt", "100644", b"modified")}
        raw, _ = self.archive(altered)
        with self.assertRaisesRegex(ValueError, "content hash differs"):
            E.independent_verify(raw, original)

    def test_duplicate_extra_missing_and_wrong_mode_entries_are_rejected(self):
        records = {"a.txt": E.record("a.txt", "100644", b"a"), "b.txt": E.record("b.txt", "100644", b"b")}
        raw, packed = self.archive(records)
        duplicate = raw.replace(b"b.txt", b"a.txt")
        with self.assertRaisesRegex(ValueError, "Duplicate"):
            E.independent_verify(duplicate, records)
        for expected in [{"a.txt": records["a.txt"]},
                         {**records, "c.txt": E.record("c.txt", "100644", b"c")}]:
            with self.subTest(paths=set(expected)), self.assertRaisesRegex(ValueError, "membership"):
                E.independent_verify(raw, expected)
        wrong = copy.deepcopy(records)
        wrong["a.txt"]["mode"] = "100755"
        with self.assertRaisesRegex(ValueError, "mode/size"):
            E.independent_verify(raw, wrong)

    def test_zip_limit_is_decimal_strict_and_checked_before_writing(self):
        E.require_zip_size(25_999_999)
        for size in [26_000_000, 26_000_001, 0, True]:
            with self.subTest(size=size), self.assertRaises(ValueError):
                E.require_zip_size(size)
        item = E.record("tiny.txt", "100644", b"tiny")
        packed = {"tiny.txt": E.compress_new(item)}
        output = io.BytesIO()
        with mock.patch.object(E, "MAX_ZIP_BYTES", E.archive_size(packed)), self.assertRaises(ValueError):
            E.write_zip(packed, EPOCH, output)
        self.assertEqual(output.getvalue(), b"")

    def test_export_requires_exact_final_commit_and_existing_public_metadata(self):
        commit = "a" * 40
        records = {"docs/release.json": E.record("docs/release.json", "100644", b"{}\n")}
        E.validate_final_request("inventory", commit, None, [], records)
        for final, paths in [(None, ["docs/release.json"]), ("b" * 40, ["docs/release.json"]),
                             (commit, []), (commit, ["missing.json"])]:
            with self.subTest(final=final, paths=paths), self.assertRaises(ValueError):
                E.validate_final_request("export", commit, final, paths, records)
        E.validate_final_request("export", commit, commit, ["docs/release.json"], records)

    def test_duplicate_manifest_keys_and_file_directory_collisions_are_rejected(self):
        with self.assertRaisesRegex(ValueError, "Duplicate JSON"):
            E.unique_json(b'{"path":1,"path":2}')
        records = {"path": E.record("path", "100644", b"x"),
                   "path/child": E.record("path/child", "100644", b"y")}
        with self.assertRaisesRegex(ValueError, "collision"):
            E.tree_hash(records)


if __name__ == "__main__":
    unittest.main()
