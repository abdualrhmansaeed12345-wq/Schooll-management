BEGIN;

CREATE TABLE IF NOT EXISTS school_accounts(
    school_id text NOT NULL REFERENCES schools(id) ON DELETE CASCADE,
    user_id text NOT NULL,
    username text NOT NULL,
    username_normalized text NOT NULL,
    display_name text NOT NULL DEFAULT '',
    role text NOT NULL DEFAULT '',
    branch_id text NOT NULL DEFAULT '',
    is_full_admin boolean NOT NULL DEFAULT false,
    active boolean NOT NULL DEFAULT true,
    password_hash text NOT NULL DEFAULT '',
    password_salt text NOT NULL DEFAULT '',
    payload jsonb NOT NULL DEFAULT '{}'::jsonb,
    updated_at timestamptz NOT NULL DEFAULT now(),
    PRIMARY KEY(school_id,user_id),
    UNIQUE(school_id,username_normalized)
);
CREATE INDEX IF NOT EXISTS ix_school_accounts_login ON school_accounts(school_id,username_normalized) WHERE active=true;
CREATE INDEX IF NOT EXISTS ix_school_accounts_branch ON school_accounts(school_id,branch_id) WHERE active=true;

-- Backfill existing V2 schools without exposing credentials in the payload returned to clients.
WITH candidates AS (
    SELECT DISTINCT ON (s.id, lower(btrim(u->>'username')))
        s.id AS school_id,
        COALESCE(NULLIF(btrim(u->>'id'),''), btrim(u->>'username')) AS user_id,
        btrim(u->>'username') AS username,
        lower(btrim(u->>'username')) AS username_normalized,
        COALESCE(NULLIF(btrim(u->>'name'),''), NULLIF(btrim(u->>'displayName'),''), btrim(u->>'username')) AS display_name,
        COALESCE(btrim(u->>'role'),'') AS role,
        COALESCE(btrim(u->>'branchId'),'') AS branch_id,
        CASE WHEN lower(COALESCE(u->>'isFullAdmin','false'))='true' THEN true ELSE false END AS is_full_admin,
        CASE WHEN lower(COALESCE(u->>'active','true'))='false' OR COALESCE(btrim(u->>'deletedAt'),'')<>'' THEN false ELSE true END AS active,
        COALESCE(u->>'passwordHash','') AS password_hash,
        COALESCE(u->>'passwordSalt','') AS password_salt,
        u - 'password' - 'passwordHash' - 'passwordSalt' - 'pin' - 'otpSecret' - 'resetToken' - 'activationToken' AS payload
    FROM schools s
    CROSS JOIN LATERAL jsonb_array_elements(
        CASE WHEN jsonb_typeof(s.snapshot->'users')='array' THEN s.snapshot->'users' ELSE '[]'::jsonb END
    ) AS u
    WHERE COALESCE(btrim(u->>'username'),'')<>''
      -- A migrated school's snapshot is its immutable migration reference,
      -- not its current account source. Rerunning SQL must not restore old hashes.
      AND COALESCE((to_jsonb(s)->>'document_storage_version')::integer,0)=0
    ORDER BY s.id, lower(btrim(u->>'username')), COALESCE(u->>'updatedAt','') DESC, COALESCE(u->>'id','')
)
INSERT INTO school_accounts(
    school_id,user_id,username,username_normalized,display_name,role,branch_id,is_full_admin,active,password_hash,password_salt,payload,updated_at
)
SELECT school_id,user_id,username,username_normalized,display_name,role,branch_id,is_full_admin,active,password_hash,password_salt,payload,now()
FROM candidates
ON CONFLICT (school_id,user_id) DO UPDATE SET
    username=EXCLUDED.username,
    username_normalized=EXCLUDED.username_normalized,
    display_name=EXCLUDED.display_name,
    role=EXCLUDED.role,
    branch_id=EXCLUDED.branch_id,
    is_full_admin=EXCLUDED.is_full_admin,
    active=EXCLUDED.active,
    password_hash=EXCLUDED.password_hash,
    password_salt=EXCLUDED.password_salt,
    payload=EXCLUDED.payload,
    updated_at=now();

COMMIT;
