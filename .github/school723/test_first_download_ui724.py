#!/usr/bin/env python3
"""Focused tests of the exact CI harness functions, without importing its runner."""
from __future__ import annotations

import argparse
import ast
import copy
from datetime import datetime
import hashlib
import json
from pathlib import Path
import re
import sys
import unittest
import xml.etree.ElementTree as ET

HERE = Path(__file__).resolve().parent
HARNESS = HERE / "run-first-download724.py"
FIXTURE = HERE / "fixtures/observed-trial-activation724.xml"
BASELINE = json.loads((HERE / "fixtures/ui724-source-guards.json").read_text())
APP = "com.alhumairi.schoolmanagement"
NAME = "Synthetic school 724"
MANAGER = "Synthetic manager 724"
SCHOOL = "SCH-DOWNLOAD"
DIAGNOSTICS = None


def ast_hash(value):
    return hashlib.sha256(ast.dump(value, include_attributes=False).encode()).hexdigest()


def fixture_nodes():
    return list(ET.fromstring(FIXTURE.read_bytes()).iter("node"))


def text_of(nodes):
    return " ".join(node.get("text", "") + " " + node.get("content-desc", "") for node in nodes)


def extra_node(text, **changes):
    attributes = {"package": APP, "class": "android.widget.TextView", "text": text,
                  "content-desc": "", "clickable": "false", "enabled": "true", "bounds": "[220,400][900,460]"}
    attributes.update(changes)
    return ET.Element("node", attributes)


def dashboard_nodes(manager=MANAGER):
    nodes = [copy.deepcopy(node) for node in fixture_nodes()
             if node.get("text") in {NAME, SCHOOL, "الرئيسية", "فتح القائمة"}]
    nodes.append(extra_node("مرحبًا، " + manager))
    return nodes


def native_records():
    utc = "2026-01-01T00:00:00Z"
    startup = [{"phase": "prepare-begin", "generation": "new", "utc": utc},
               {"phase": "sqlite-ready", "generation": "new", "bytes": 20008423},
               {"phase": "readiness-ready", "generation": "new"}]
    saves = [{"phase": phase, "at": utc, "seq": 2, "generation": 9,
              "characters": 20343, "durableWritten": True, "sqliteMs": 18}
             for phase in ("reading-start", "reading-complete", "sqlite-committed", "ack-delivered")]
    return startup, saves


class Clock:
    def __init__(self):
        self.value = 0

    def monotonic(self):
        return self.value

    def sleep(self, seconds):
        self.value += seconds


def load_functions():
    tree = ast.parse(HARNESS.read_text())
    names = {"require", "bounds", "visible", "match_text", "timestamp", "completed_save",
             "observed_trial_home724", "wait_home", "open_menu"}
    selected = [node for node in tree.body if isinstance(node, ast.FunctionDef) and node.name in names]
    if len(selected) != len(names):
        raise AssertionError("Expected the exact production-harness function definitions.")
    namespace = {"APP": APP, "MANAGER_NAME": MANAGER, "CONFIG": {"schoolId": SCHOOL},
                 "time": Clock(), "datetime": datetime, "re": re}
    exec(compile(ast.Module(body=selected, type_ignores=[]), str(HARNESS), "exec"), namespace)
    return namespace


def run_wait(screens, records=None, *, timeout=16, **options):
    namespace = load_functions()
    index = 0
    taps, stages = [], []
    native = records if records is not None else [native_records()]

    def dump():
        nonlocal index
        nodes = screens[min(index, len(screens) - 1)]
        index += 1
        return nodes, text_of(nodes)

    namespace.update(dump=dump, safety=lambda: native[min(index, len(native) - 1)],
                     tap=lambda node: taps.append(dict(node.attrib)),
                     stage=lambda name, **kwargs: stages.append((name, kwargs)))
    return namespace, taps, stages, lambda: namespace["wait_home"](NAME, {"old"}, timeout=timeout, **options)


class TrialNavigation724Tests(unittest.TestCase):
    def test_observed_xml_has_exact_accessible_controls_without_manager(self):
        namespace = load_functions()
        nodes = fixture_nodes()
        self.assertNotIn(MANAGER, text_of(nodes))
        target = namespace["observed_trial_home724"](nodes, NAME, SCHOOL)
        self.assertEqual(target.get("bounds"), "[999,1758][1080,1839]")
        self.assertEqual(target.get("package"), APP)
        self.assertIsNotNone(namespace["match_text"](nodes, "فتح القائمة"))
        self.assertIsNone(namespace["match_text"](nodes, "☰"))

    def test_scope_labels_and_control_are_required(self):
        namespace = load_functions()
        for removed in (NAME, SCHOOL, "تفعيل المدرسة", "نسخة تجريبية"):
            with self.subTest(removed=removed):
                nodes = [node for node in fixture_nodes() if node.get("text") != removed]
                self.assertIsNone(namespace["observed_trial_home724"](nodes, NAME, SCHOOL))
        self.assertIsNone(namespace["observed_trial_home724"](fixture_nodes(), "Another school", SCHOOL))
        self.assertIsNone(namespace["observed_trial_home724"](fixture_nodes(), NAME, "ANOTHER-ID"))
        for changes in ({"package": "another.app"}, {"enabled": "false"}, {"clickable": "false"},
                        {"class": "android.widget.TextView"}, {"bounds": "[1100,1758][1180,1839]"},
                        {"bounds": "[999,1930][1080,1990]"}, {"bounds": "[0,0][0,0]"}):
            with self.subTest(changes=changes):
                nodes = fixture_nodes()
                home = next(node for node in nodes if node.get("text") == "الرئيسية")
                home.attrib.update(changes)
                self.assertIsNone(namespace["observed_trial_home724"](nodes, NAME, SCHOOL))

    def test_ambiguous_home_or_download_ui_is_not_tapped(self):
        namespace = load_functions()
        nodes = fixture_nodes()
        nodes.append(copy.deepcopy(next(node for node in nodes if node.get("text") == "الرئيسية")))
        self.assertIsNone(namespace["observed_trial_home724"](nodes, NAME, SCHOOL))
        nodes = fixture_nodes() + [extra_node("المزامنة الأولى")]
        self.assertIsNone(namespace["observed_trial_home724"](nodes, NAME, SCHOOL))

    def test_first_download_requires_real_dashboard_after_one_normal_tap(self):
        progress = [extra_node("المزامنة الأولى"), extra_node("تنزيل بيانات المدرسة: 16677 من 16772 سجل.")]
        namespace, taps, stages, call = run_wait([progress, fixture_nodes(), dashboard_nodes()], observe_download=True)
        result = call()
        self.assertEqual(len(taps), 1)
        self.assertEqual(taps[0]["text"], "الرئيسية")
        self.assertEqual(namespace["time"].value, 8)
        self.assertTrue(result["authenticatedManagerHome"])
        self.assertTrue(result["normalTrialHomeNavigation"])
        self.assertTrue(result["firstDownloadUiObserved"])
        self.assertEqual(result["largestObservedRowProgress"], 16677)
        self.assertTrue(result["save"]["committed"] and result["save"]["ackDelivered"])
        self.assertEqual([name for name, _ in stages], ["downloading-pages", "opening-normal-trial-home"])

    def test_readiness_sqlite_ack_and_document_generation_precede_any_navigation(self):
        for missing in ("readiness-ready", "sqlite-ready", "ack-delivered", "sqlite-committed", "new-generation"):
            with self.subTest(missing=missing):
                startup, saves = native_records()
                if missing == "new-generation":
                    for row in startup:
                        row["generation"] = "old"
                else:
                    startup = [row for row in startup if row["phase"] != missing]
                    saves = [row for row in saves if row["phase"] != missing]
                _, taps, _, call = run_wait([fixture_nodes()], [(startup, saves)], timeout=12)
                with self.assertRaisesRegex(RuntimeError, "did not reach authenticated"):
                    call()
                self.assertEqual(taps, [])

    def test_invalid_projection_is_rejected_before_tap(self):
        for size in (0, 32 * 1024**2):
            startup, saves = native_records()
            startup[1]["bytes"] = size
            _, taps, _, call = run_wait([fixture_nodes()], [(startup, saves)])
            with self.assertRaisesRegex(RuntimeError, "bounded native projection"):
                call()
            self.assertEqual(taps, [])

    def test_unchanged_activation_page_times_out_after_only_one_tap(self):
        namespace, taps, _, call = run_wait([fixture_nodes()], timeout=12)
        with self.assertRaisesRegex(RuntimeError, "did not reach authenticated"):
            call()
        self.assertEqual(len(taps), 1)
        self.assertEqual(namespace["time"].value, 12)

    def test_wrong_manager_or_lost_ack_after_navigation_cannot_pass(self):
        for screens, records in (([fixture_nodes(), dashboard_nodes("Another manager")], None),
                                 ([fixture_nodes(), dashboard_nodes()], [native_records(), (native_records()[0], [])])):
            with self.subTest(lost_ack=records is not None):
                _, taps, _, call = run_wait(screens, records, timeout=12)
                with self.assertRaisesRegex(RuntimeError, "did not reach authenticated"):
                    call()
                self.assertEqual(len(taps), 1)

    def test_existing_home_and_relogin_need_no_extra_tap(self):
        startup, saves = native_records()
        for row in startup:
            row["generation"] = "old"
        for current, records in ((False, None), (True, [(startup, saves)])):
            _, taps, _, call = run_wait([dashboard_nodes()], records, current_document=current)
            result = call()
            self.assertEqual(taps, [])
            self.assertFalse(result["normalTrialHomeNavigation"])
            self.assertEqual(result["reusedMountedDocument"], current)

    def test_first_download_progress_remains_required(self):
        _, taps, _, call = run_wait([fixture_nodes(), dashboard_nodes()], observe_download=True)
        with self.assertRaisesRegex(RuntimeError, "first download was not observed"):
            call()
        self.assertEqual(len(taps), 1)

    def test_menu_uses_observed_accessible_label_text_or_description(self):
        namespace = load_functions()
        clicked = []
        namespace["click"] = clicked.append
        namespace["open_menu"]()
        self.assertEqual(clicked, ["فتح القائمة"])
        menu = next(node for node in fixture_nodes() if node.get("text") == "فتح القائمة")
        menu.set("content-desc", menu.get("text"))
        menu.set("text", "")
        self.assertIs(namespace["match_text"]([menu], clicked[0]), menu)

    def test_all_other_harness_code_and_existing_home_guards_are_unchanged(self):
        tree = ast.parse(HARNESS.read_text())
        allowed = {"observed_trial_home724", "wait_home", "open_menu"}
        untouched = ast.Module(body=[node for node in tree.body
                                    if not (isinstance(node, ast.FunctionDef) and node.name in allowed)], type_ignores=[])
        self.assertEqual(ast_hash(untouched), BASELINE["untouchedAstSha256"])
        wait = next(node for node in tree.body if isinstance(node, ast.FunctionDef) and node.name == "wait_home")
        self.assertEqual(ast_hash(wait.args), BASELINE["waitArgumentsAstSha256"])
        home = next(node.value for node in ast.walk(wait) if isinstance(node, ast.Assign)
                    and any(isinstance(target, ast.Name) and target.id == "home" for target in node.targets))
        self.assertEqual(ast_hash(home), BASELINE["homePredicateAstSha256"])
        accepts = [node for node in ast.walk(wait) if isinstance(node, ast.If)
                   and ast_hash(node.test) == BASELINE["homeAcceptanceConditionAstSha256"]]
        self.assertEqual(len(accepts), 1)
        self.assertEqual([ast_hash(node) for node in accepts[0].body if not isinstance(node, ast.Return)],
                         BASELINE["homeAcceptanceAssertionsAstSha256"])

    def test_actual_first_download_native_trace_requires_only_normal_navigation(self):
        if DIAGNOSTICS is None:
            self.skipTest("Pass --diagnostics for the captured native trace regression.")
        startup = [json.loads(line) for line in (DIAGNOSTICS / "failure-startup.jsonl").read_text().splitlines()]
        saves = [json.loads(line) for line in (DIAGNOSTICS / "failure-save.jsonl").read_text().splitlines()]
        nodes = list(ET.fromstring((DIAGNOSTICS / "failure-ui.xml").read_bytes()).iter("node"))
        namespace = load_functions()
        nodes = [node for node in nodes if namespace["visible"](node)]
        progress = [extra_node("المزامنة الأولى"), extra_node("تنزيل بيانات المدرسة: 16677 من 16772 سجل.")]
        _, taps, _, call = run_wait([progress, nodes, dashboard_nodes()], [(startup, saves)], observe_download=True)
        result = call()
        self.assertEqual(result["startupProjectionBytes"], 20008423)
        self.assertEqual(len(taps), 1)
        self.assertTrue(result["save"]["ackDelivered"])


if __name__ == "__main__":
    parser = argparse.ArgumentParser(add_help=False)
    parser.add_argument("--diagnostics", type=Path)
    options, remainder = parser.parse_known_args()
    DIAGNOSTICS = options.diagnostics
    unittest.main(argv=[sys.argv[0], *remainder])
