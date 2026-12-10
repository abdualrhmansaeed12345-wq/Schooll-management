BEGIN;
CREATE TABLE IF NOT EXISTS schools(
    id text PRIMARY KEY,
    name text NOT NULL,
    token_hash text NOT NULL,
    current_revision bigint NOT NULL DEFAULT 0 CHECK(current_revision >= 0),
    snapshot jsonb NOT NULL DEFAULT '{}'::jsonb,
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS sync_operations(
    operation_id uuid PRIMARY KEY,
    school_id text NOT NULL REFERENCES schools(id) ON DELETE CASCADE,
    device_id text NOT NULL,
    user_id text NOT NULL,
    base_revision bigint NOT NULL,
    result_revision bigint NOT NULL,
    entity_type text NOT NULL,
    entity_id text NOT NULL,
    operation_type text NOT NULL,
    payload_hash text NOT NULL,
    payload jsonb NOT NULL,
    status text NOT NULL,
    created_at timestamptz NOT NULL DEFAULT now(),
    UNIQUE(school_id,result_revision)
);
CREATE INDEX IF NOT EXISTS ix_sync_operations_school_created ON sync_operations(school_id,created_at DESC);
CREATE INDEX IF NOT EXISTS ix_sync_operations_school_entity ON sync_operations(school_id,entity_type,entity_id);
CREATE TABLE IF NOT EXISTS sync_changes(
    school_id text NOT NULL REFERENCES schools(id) ON DELETE CASCADE,
    revision bigint NOT NULL,
    operation_id uuid NOT NULL REFERENCES sync_operations(operation_id) ON DELETE CASCADE,
    change jsonb NOT NULL,
    created_at timestamptz NOT NULL DEFAULT now(),
    PRIMARY KEY(school_id,revision)
);
CREATE INDEX IF NOT EXISTS ix_sync_changes_school_revision ON sync_changes(school_id,revision);
CREATE TABLE IF NOT EXISTS audit_log(
    audit_id bigserial PRIMARY KEY,
    school_id text NOT NULL REFERENCES schools(id) ON DELETE CASCADE,
    revision bigint NOT NULL,
    operation_id uuid NOT NULL,
    user_id text NOT NULL,
    device_id text NOT NULL,
    entity_type text NOT NULL,
    entity_id text NOT NULL,
    action text NOT NULL,
    payload jsonb,
    created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS ix_audit_school_created ON audit_log(school_id,created_at DESC);
CREATE INDEX IF NOT EXISTS ix_audit_school_operation ON audit_log(school_id,operation_id);
CREATE TABLE IF NOT EXISTS year_close_batches(
    school_id text NOT NULL REFERENCES schools(id) ON DELETE CASCADE,
    closing_batch_id text NOT NULL,
    operation_id uuid NOT NULL,
    old_year_id text NOT NULL,
    new_year_id text NOT NULL,
    user_id text NOT NULL,
    device_id text NOT NULL,
    result_revision bigint NOT NULL,
    status text NOT NULL,
    created_at timestamptz NOT NULL DEFAULT now(),
    PRIMARY KEY(school_id,closing_batch_id)
);
COMMIT;
