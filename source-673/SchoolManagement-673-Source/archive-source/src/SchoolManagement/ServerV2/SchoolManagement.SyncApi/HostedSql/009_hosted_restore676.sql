-- One pending archive per dedicated server. A new valid invitation can reclaim an expired slot.
CREATE TABLE IF NOT EXISTS hosted_restore676 (
    slot boolean PRIMARY KEY CHECK (slot),
    upload_key text NOT NULL,
    received bigint NOT NULL DEFAULT 0,
    touched timestamptz NOT NULL DEFAULT clock_timestamp()
);
CREATE TABLE IF NOT EXISTS hosted_restore_parts676 (
    slot boolean NOT NULL REFERENCES hosted_restore676(slot) ON DELETE CASCADE,
    byte_offset bigint NOT NULL,
    payload bytea NOT NULL CHECK (octet_length(payload) BETWEEN 1 AND 1048576),
    PRIMARY KEY(slot,byte_offset)
);
