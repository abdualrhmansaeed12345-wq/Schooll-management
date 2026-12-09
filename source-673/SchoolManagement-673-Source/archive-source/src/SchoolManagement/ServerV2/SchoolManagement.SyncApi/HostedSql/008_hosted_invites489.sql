-- Optional, additive hosted-primary onboarding. Existing school records,
-- activation signatures and synchronization ACKs are not changed.
CREATE TABLE IF NOT EXISTS native_hosted_invites489 (
    invite_hash text PRIMARY KEY CHECK (invite_hash ~ '^[a-f0-9]{64}$'),
    created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
    expires_at timestamptz NOT NULL,
    consumed_at timestamptz,
    consumed_school_id text,
    consumed_device_id text,
    request_digest text,
    CHECK (expires_at > created_at),
    CHECK (
        (consumed_at IS NULL AND consumed_school_id IS NULL AND consumed_device_id IS NULL AND request_digest IS NULL)
        OR
        (consumed_at IS NOT NULL AND consumed_school_id IS NOT NULL AND consumed_device_id IS NOT NULL AND request_digest IS NOT NULL
            AND length(consumed_school_id) > 0 AND length(consumed_device_id) > 0 AND request_digest ~ '^[a-f0-9]{64}$')
    )
);
-- No foreign key: a consumed invitation must remain spent if a school is
-- subsequently renamed or removed by an existing authorized workflow.
CREATE INDEX IF NOT EXISTS ix_native_hosted_invites489_unspent_expiry
    ON native_hosted_invites489(expires_at) WHERE consumed_at IS NULL;
