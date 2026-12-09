BEGIN;
-- Attachments are private transactional data, never part of a school download.
CREATE TABLE IF NOT EXISTS native_online_proofs (
 school_id text NOT NULL REFERENCES schools(id),
 proof_id text NOT NULL CHECK (proof_id ~ '^PROOF-[a-f0-9]{64}$'),
 mime text NOT NULL CHECK (mime IN ('image/jpeg','image/png','application/pdf')),
 data bytea NOT NULL CHECK (octet_length(data) BETWEEN 16 AND 1500000),
 created_by text NOT NULL,
 created_at timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY (school_id,proof_id)
);
COMMIT;
