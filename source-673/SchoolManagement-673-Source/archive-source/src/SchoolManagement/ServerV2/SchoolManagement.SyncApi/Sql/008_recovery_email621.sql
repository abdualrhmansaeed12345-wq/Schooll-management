BEGIN;
-- Additive, separate from snapshots and the synced account payload.
CREATE TABLE IF NOT EXISTS recovery_email621 (
 school_id text NOT NULL,
 user_id text NOT NULL,
 email text NOT NULL CHECK (length(email) BETWEEN 3 AND 254),
 version text NOT NULL CHECK (length(version)=64),
 verified_at timestamptz NOT NULL DEFAULT clock_timestamp(),
 PRIMARY KEY(school_id,user_id),
 FOREIGN KEY(school_id,user_id) REFERENCES school_accounts(school_id,user_id) ON DELETE CASCADE
);
CREATE TABLE IF NOT EXISTS recovery_challenge621 (
 id text PRIMARY KEY CHECK (length(id)=64),
 school_id text NOT NULL,
 user_id text NOT NULL,
 purpose text NOT NULL CHECK (purpose IN ('verify-email','password-reset')),
 email text NOT NULL CHECK (length(email) BETWEEN 3 AND 254),
 email_version text NOT NULL CHECK (length(email_version)=64),
 credential_version text NOT NULL CHECK (length(credential_version)=64),
 digest bytea NOT NULL CHECK (octet_length(digest)=32),
 issued_at timestamptz NOT NULL,
 expires_at timestamptz NOT NULL CHECK (expires_at > issued_at),
 attempts integer NOT NULL DEFAULT 0 CHECK (attempts BETWEEN 0 AND 5),
 consumed_at timestamptz,
 FOREIGN KEY(school_id,user_id) REFERENCES school_accounts(school_id,user_id) ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS ix_recovery_challenge621_account ON recovery_challenge621(school_id,user_id,purpose,issued_at DESC);
CREATE INDEX IF NOT EXISTS ix_recovery_challenge621_expiry ON recovery_challenge621(expires_at);
COMMIT;
