"""Exercise the exact checked-in catalog predicate in real SQLite; no .NET build."""
from pathlib import Path
import json
import re
import sqlite3
import unittest

ROOT = Path(__file__).resolve().parents[2]
SOURCE = (ROOT / "SchoolSqliteQuery326.cs").read_text(encoding="utf-8")
MATCH = re.search(r'const string uniformPolicyCatalog735 = @"(.*?)";', SOURCE, re.S)
if not MATCH:
    raise RuntimeError("The native policy catalog predicate is missing")
PREDICATE = MATCH.group(1).replace('""', '"')


class UniformCatalogSqlTests(unittest.TestCase):
    def setUp(self):
        self.db = sqlite3.connect(":memory:")
        self.addCleanup(self.db.close)
        self.db.executescript("""
            CREATE TABLE query_records326(school_id TEXT, collection TEXT,
                entity_id TEXT, position INTEGER, payload_json TEXT);
            CREATE TABLE query_inventory326(school_id TEXT, item_type TEXT,
                item_id TEXT, warehouse_id TEXT, physical REAL, reserved REAL,
                PRIMARY KEY(school_id,item_type,item_id,warehouse_id));
        """)
        self.add("POLICY", {"type": "uniform", "uniformGradeId571": "G1",
            "uniformSupplyMode671": "readyPurchase", "uniformComponents734": ["قميص", "بنطال"]})
        self.add("SKU22", {"type": "uniform", "uniformSupplyMode671": "readyPurchase",
            "uniformPolicyId734": "POLICY", "size": "22"})
        self.add("MANUFACTURED", {"type": "uniform", "uniformGradeId571": "G2",
            "uniformSupplyMode671": "manufactured", "uniformComponents734": ["قميص"]})
        self.add("LEGACY", {"type": "uniform", "uniformGradeId571": "G3",
            "uniformSupplyMode671": "readyPurchase"})

    def add(self, identity, value, school="A", collection="schoolSupplies"):
        self.db.execute("INSERT INTO query_records326 VALUES(?,?,?,?,?)",
            (school, collection, identity, self.db.total_changes, json.dumps(value)))

    def history(self, quantity=0, reserved=0, school="A", kind="supply"):
        self.db.execute("INSERT INTO query_inventory326 VALUES(?,?,?,?,?,?)",
            (school, kind, "POLICY", "W1", quantity, reserved))

    def ids(self, limit=100, offset=0):
        sql = "SELECT r.entity_id FROM query_records326 r WHERE r.school_id=$s" + PREDICATE
        return [r[0] for r in self.db.execute(sql + " ORDER BY position LIMIT $limit OFFSET $offset",
            {"s": "A", "limit": limit, "offset": offset})]

    def test_empty_policy_hidden_but_real_sku_manufacturing_and_legacy_remain(self):
        self.assertEqual(self.ids(), ["SKU22", "MANUFACTURED", "LEGACY"])

    def test_positive_historical_policy_balance_remains_visible(self):
        self.history(quantity=2)
        self.assertIn("POLICY", self.ids())

    def test_zero_after_return_still_keeps_policy_history(self):
        self.history(quantity=0)
        self.assertIn("POLICY", self.ids())

    def test_reservation_only_history_is_not_hidden(self):
        self.history(reserved=1)
        self.assertIn("POLICY", self.ids())

    def test_other_school_history_cannot_keep_a_policy_visible(self):
        self.history(quantity=5, school="B")
        self.assertNotIn("POLICY", self.ids())

    def test_book_with_same_id_cannot_keep_a_supply_policy_visible(self):
        self.history(quantity=5, kind="book")
        self.assertNotIn("POLICY", self.ids())

    def test_filter_is_applied_before_count_and_pagination(self):
        count = self.db.execute("SELECT count(*) FROM query_records326 r WHERE r.school_id=$s" + PREDICATE,
            {"s": "A"}).fetchone()[0]
        self.assertEqual(count, 3)
        self.assertEqual(self.ids(limit=1), ["SKU22"])
        self.assertEqual(self.ids(limit=1, offset=2), ["LEGACY"])
        self.assertIn("if(!books)predicate+=uniformPolicyCatalog735;", SOURCE)
        self.assertLess(SOURCE.index("if(!books)predicate+=uniformPolicyCatalog735;"),
            SOURCE.index("catalog AS(SELECT r.*"))

    def test_history_lookup_uses_the_existing_composite_index(self):
        plan = " ".join(str(row[-1]) for row in self.db.execute(
            "EXPLAIN QUERY PLAN SELECT r.entity_id FROM query_records326 r WHERE r.school_id=$s" + PREDICATE,
            {"s": "A"}))
        self.assertIn("SEARCH history735 USING COVERING INDEX", plan)
        self.assertNotIn("SCAN history735", plan)


if __name__ == "__main__":
    unittest.main()
