-- Run only against a disposable PostgreSQL database.
\set ON_ERROR_STOP on
BEGIN;
INSERT INTO schools(id,name,token_hash,current_revision,snapshot) VALUES
 ('SCH-QA621A','School A','synthetic',7,'{"fixture":"unchanged"}'),
 ('SCH-QA621B','School B','synthetic',3,'{}');
INSERT INTO school_accounts(school_id,user_id,username,username_normalized,password_hash,password_salt)
 VALUES ('SCH-QA621A','user-a','test','test','old-hash','old-salt'),
 ('SCH-QA621B','user-a','test','test','other-hash','other-salt');
INSERT INTO recovery_email621(school_id,user_id,email,version)
 VALUES ('SCH-QA621A','user-a','example@example.invalid',repeat('a',64));
INSERT INTO recovery_challenge621(id,school_id,user_id,purpose,email,email_version,credential_version,digest,issued_at,expires_at)
 VALUES (repeat('b',64),'SCH-QA621A','user-a','verify-email','example@example.invalid',repeat('a',64),repeat('c',64),decode(repeat('ab',32),'hex'),now(),now()+interval '5 minutes');
DO $$
BEGIN
 IF EXISTS (SELECT 1 FROM recovery_email621 WHERE school_id='SCH-QA621B') THEN RAISE EXCEPTION 'Cross-school verification'; END IF;
 IF EXISTS (SELECT 1 FROM recovery_challenge621 WHERE school_id='SCH-QA621B') THEN RAISE EXCEPTION 'Cross-school challenge'; END IF;
 BEGIN
  UPDATE recovery_challenge621 SET attempts=6 WHERE id=repeat('b',64);
  RAISE EXCEPTION 'Attempt constraint absent';
 EXCEPTION WHEN check_violation THEN NULL;
 END;
 BEGIN
  UPDATE recovery_challenge621 SET digest=decode('ab','hex') WHERE id=repeat('b',64);
  RAISE EXCEPTION 'Digest length constraint absent';
 EXCEPTION WHEN check_violation THEN NULL;
 END;
 BEGIN
  INSERT INTO recovery_email621(school_id,user_id,email,version) VALUES ('SCH-QA621B','missing','other@example.invalid',repeat('d',64));
  RAISE EXCEPTION 'Account FK missing';
 EXCEPTION WHEN foreign_key_violation THEN NULL;
 END;
 IF NOT EXISTS (SELECT 1 FROM schools WHERE id='SCH-QA621A' AND current_revision=7 AND snapshot='{"fixture":"unchanged"}'::jsonb) THEN RAISE EXCEPTION 'School state changed'; END IF;
 IF NOT EXISTS (SELECT 1 FROM school_accounts WHERE school_id='SCH-QA621A' AND user_id='user-a' AND password_hash='old-hash') THEN RAISE EXCEPTION 'Account credential changed'; END IF;
END $$;
ROLLBACK;
SELECT 'PASS: recovery schema isolation, constraint enforcement and existing state preservation';
