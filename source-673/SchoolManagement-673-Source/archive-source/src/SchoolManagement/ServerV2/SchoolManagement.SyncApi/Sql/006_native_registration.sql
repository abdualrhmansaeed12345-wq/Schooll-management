BEGIN;
CREATE TABLE IF NOT EXISTS native_registrations (
 school_id text PRIMARY KEY REFERENCES schools(id),
 owner_id text NOT NULL, device_id text NOT NULL,
 initial_digest text NOT NULL, created_at timestamptz NOT NULL DEFAULT now()
);
COMMIT;
