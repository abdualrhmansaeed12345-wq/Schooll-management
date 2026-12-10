BEGIN;
-- NULL means an older row has no proven export size. Never assume zero and
-- reconstruct an unbounded document just to serve an old bootstrap client.
ALTER TABLE school_collections ADD COLUMN IF NOT EXISTS export_budget_bytes bigint CHECK(export_budget_bytes >= 0);
ALTER TABLE school_records ADD COLUMN IF NOT EXISTS export_budget_bytes bigint CHECK(export_budget_bytes >= 0);
COMMIT;
