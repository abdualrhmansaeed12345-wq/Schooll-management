-- Publisher-only, additive migration. Never include in customer SQL1-7 setup.
-- Apply explicitly after review as the publisher database administrator.
-- Grant the publisher service role USAGE on this schema and SELECT,INSERT,UPDATE
-- on these three tables separately; no privileges are granted to PUBLIC.
BEGIN;
CREATE SCHEMA IF NOT EXISTS school_directory449;
REVOKE ALL ON SCHEMA school_directory449 FROM PUBLIC;
CREATE TABLE IF NOT EXISTS school_directory449.schema_version (
    singleton smallint PRIMARY KEY CHECK (singleton=1),
    version integer NOT NULL CHECK (version=1)
);
INSERT INTO school_directory449.schema_version(singleton,version) VALUES(1,1)
ON CONFLICT(singleton) DO NOTHING;
CREATE TABLE IF NOT EXISTS school_directory449.schools (
    school_id text PRIMARY KEY CHECK (school_id ~ '^SCH-[A-Z2-9]{12}$'),
    owner_fingerprint text NOT NULL UNIQUE CHECK (owner_fingerprint ~ '^[a-f0-9]{64}$'),
    owner_spki bytea NOT NULL CHECK (octet_length(owner_spki) BETWEEN 384 AND 768),
    state text NOT NULL DEFAULT 'Reserved' CHECK (state IN ('Reserved','Active','Suspended')),
    revision bigint NOT NULL DEFAULT 0 CHECK (revision BETWEEN 0 AND 9007199254740991),
    profile_json text CHECK (octet_length(profile_json) <= 6000),
    profile_hash text CHECK (profile_hash ~ '^[a-f0-9]{64}$'),
    created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
    updated_at timestamptz NOT NULL DEFAULT clock_timestamp(),
    CHECK ((state='Reserved' AND revision=0 AND profile_json IS NULL AND profile_hash IS NULL)
        OR (state IN ('Active','Suspended') AND revision>0 AND profile_json IS NOT NULL AND profile_hash IS NOT NULL))
);
CREATE TABLE IF NOT EXISTS school_directory449.receipts (
    owner_fingerprint text NOT NULL REFERENCES school_directory449.schools(owner_fingerprint),
    request_id uuid NOT NULL,
    purpose text NOT NULL CHECK (purpose IN ('reserve','publish')),
    request_hash text NOT NULL CHECK (request_hash ~ '^[a-f0-9]{64}$'),
    response_json text NOT NULL CHECK (octet_length(response_json) <= 16384),
    created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
    PRIMARY KEY(owner_fingerprint,request_id)
);
REVOKE ALL ON ALL TABLES IN SCHEMA school_directory449 FROM PUBLIC;
COMMIT;
