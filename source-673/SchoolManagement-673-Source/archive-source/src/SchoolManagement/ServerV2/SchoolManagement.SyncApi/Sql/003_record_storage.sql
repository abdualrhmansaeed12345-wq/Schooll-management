BEGIN;
-- Additive migration. The original snapshot remains a migration reference;
-- old server binaries must not write schools migrated to storage version 1.
ALTER TABLE schools ADD COLUMN IF NOT EXISTS document_storage_version integer NOT NULL DEFAULT 0;
ALTER TABLE year_close_batches ADD COLUMN IF NOT EXISTS request_hash text;
CREATE TABLE IF NOT EXISTS school_documents(
    school_id text PRIMARY KEY REFERENCES schools(id),
    metadata jsonb NOT NULL,
    migrated_revision bigint NOT NULL,
    migrated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS school_collections(
    school_id text NOT NULL REFERENCES schools(id),
    collection_path text NOT NULL,
    next_position bigint NOT NULL DEFAULT 0 CHECK(next_position >= 0),
    record_count bigint NOT NULL DEFAULT 0 CHECK(record_count >= 0),
    PRIMARY KEY(school_id,collection_path)
);
CREATE TABLE IF NOT EXISTS school_records(
    school_id text NOT NULL,
    collection_path text NOT NULL,
    position bigint NOT NULL CHECK(position >= 0),
    entity_id text NOT NULL,
    year_id text NOT NULL DEFAULT '',
    branch_id text NOT NULL DEFAULT '',
    student_id text NOT NULL DEFAULT '',
    class_id text NOT NULL DEFAULT '',
    document_date text NOT NULL DEFAULT '',
    payload jsonb NOT NULL,
    PRIMARY KEY(school_id,collection_path,position),
    UNIQUE(school_id,collection_path,entity_id),
    FOREIGN KEY(school_id,collection_path) REFERENCES school_collections(school_id,collection_path)
);
CREATE INDEX IF NOT EXISTS ix_school_records_year_page ON school_records(school_id,collection_path,year_id,position);
CREATE INDEX IF NOT EXISTS ix_school_records_student_page ON school_records(school_id,collection_path,student_id,year_id,position);
CREATE INDEX IF NOT EXISTS ix_school_records_branch_page ON school_records(school_id,collection_path,branch_id,year_id,position);
CREATE INDEX IF NOT EXISTS ix_school_records_class_date ON school_records(school_id,collection_path,class_id,year_id,document_date,position);
COMMIT;
