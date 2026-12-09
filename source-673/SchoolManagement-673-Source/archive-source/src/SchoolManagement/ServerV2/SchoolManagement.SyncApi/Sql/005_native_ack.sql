BEGIN;
-- Historical ACK317 identifiers are strings. Never replace or regenerate them.
CREATE TABLE IF NOT EXISTS native_operations (
 school_id text NOT NULL REFERENCES schools(id) ON DELETE CASCADE,
 operation_id text NOT NULL, device_id text NOT NULL, user_id text NOT NULL,
 payload_hash text NOT NULL, status text NOT NULL CHECK(status IN ('Prepared','Applied','Failed')),
 result_revision bigint NOT NULL, transaction_id text NOT NULL DEFAULT '',
 error_code text, error_message text, retryable boolean NOT NULL DEFAULT false,
 created_at timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY(school_id,operation_id)
);
CREATE INDEX IF NOT EXISTS ix_native_operations_revision ON native_operations(school_id,result_revision);
CREATE TABLE IF NOT EXISTS native_transactions (
 school_id text NOT NULL REFERENCES schools(id) ON DELETE CASCADE,
 transaction_id text NOT NULL, user_id text NOT NULL, device_id text NOT NULL,
 part_count integer NOT NULL CHECK(part_count BETWEEN 1 AND 10000),
 status text NOT NULL CHECK(status IN ('Prepared','Applied')),
 PRIMARY KEY(school_id,transaction_id)
);
CREATE TABLE IF NOT EXISTS native_parts (
 school_id text NOT NULL, transaction_id text NOT NULL, part_index integer NOT NULL,
 operation_id text NOT NULL, payload jsonb NOT NULL, base_revision bigint NOT NULL,
 PRIMARY KEY(school_id,transaction_id,part_index), UNIQUE(school_id,operation_id),
 FOREIGN KEY(school_id,transaction_id) REFERENCES native_transactions(school_id,transaction_id) ON DELETE CASCADE
);
CREATE TABLE IF NOT EXISTS native_changes (
 school_id text NOT NULL REFERENCES schools(id) ON DELETE CASCADE,
 revision bigint NOT NULL, changes jsonb NOT NULL,
 PRIMARY KEY(school_id,revision)
);
CREATE TABLE IF NOT EXISTS native_devices (
 school_id text NOT NULL REFERENCES schools(id) ON DELETE CASCADE,
 user_id text NOT NULL, installation_id text NOT NULL,
 binding_payload jsonb NOT NULL DEFAULT '{}'::jsonb,
 PRIMARY KEY(school_id,user_id)
);
-- This row is a cutover barrier; PHP revision ranges cannot silently be omitted.
CREATE TABLE IF NOT EXISTS native_migrations (
 school_id text PRIMARY KEY REFERENCES schools(id) ON DELETE CASCADE,
 source_revision bigint NOT NULL, source_digest text NOT NULL,
 verified boolean NOT NULL DEFAULT false, imported_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS native_legacy_portal_receipts (
 school_id text NOT NULL REFERENCES schools(id), user_id text NOT NULL, operation_id text NOT NULL,
 PRIMARY KEY(school_id,user_id,operation_id)
);
CREATE TABLE IF NOT EXISTS native_legacy_state (
 school_id text PRIMARY KEY REFERENCES schools(id), metadata jsonb NOT NULL,
 device_commands jsonb NOT NULL DEFAULT '[]'::jsonb
);
-- Avoid decompressing every student's TOASTed photo to verify ID references.
CREATE TABLE IF NOT EXISTS native_student_index (
 school_id text NOT NULL REFERENCES schools(id) ON DELETE CASCADE,
 student_id text NOT NULL, guardian_id text NOT NULL DEFAULT '',
 class_id text NOT NULL DEFAULT '', projection jsonb NOT NULL,
 PRIMARY KEY(school_id,student_id)
);
CREATE INDEX IF NOT EXISTS ix_native_students_guardian ON native_student_index(school_id,guardian_id,student_id);
CREATE OR REPLACE FUNCTION native_student_projection337() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
 IF TG_OP='DELETE' THEN
  IF OLD.collection_path='["students"]' THEN DELETE FROM native_student_index WHERE school_id=OLD.school_id AND student_id=OLD.entity_id; END IF;
  RETURN OLD;
 END IF;
 IF NEW.collection_path='["students"]' THEN
  INSERT INTO native_student_index(school_id,student_id,guardian_id,class_id,projection)
  VALUES(NEW.school_id,NEW.entity_id,COALESCE(NEW.payload->>'guardianId',''),NEW.class_id,
   jsonb_strip_nulls(jsonb_build_object('id',NEW.payload->'id','name',NEW.payload->'name','classId',NEW.payload->'classId','guardianId',NEW.payload->'guardianId','branchId',NEW.payload->'branchId','status',NEW.payload->'status','active',NEW.payload->'active','deletedAt',NEW.payload->'deletedAt')))
  ON CONFLICT(school_id,student_id) DO UPDATE SET guardian_id=EXCLUDED.guardian_id,class_id=EXCLUDED.class_id,projection=EXCLUDED.projection;
 END IF;
 RETURN NEW;
END; $$;
DROP TRIGGER IF EXISTS trg_native_student_projection337 ON school_records;
CREATE TRIGGER trg_native_student_projection337 AFTER INSERT OR UPDATE OR DELETE ON school_records FOR EACH ROW EXECUTE FUNCTION native_student_projection337();
INSERT INTO native_student_index(school_id,student_id,guardian_id,class_id,projection)
SELECT school_id,entity_id,COALESCE(payload->>'guardianId',''),class_id,
 jsonb_strip_nulls(jsonb_build_object('id',payload->'id','name',payload->'name','classId',payload->'classId','guardianId',payload->'guardianId','branchId',payload->'branchId','status',payload->'status','active',payload->'active','deletedAt',payload->'deletedAt'))
FROM school_records WHERE collection_path='["students"]'
ON CONFLICT(school_id,student_id) DO NOTHING;
COMMIT;
