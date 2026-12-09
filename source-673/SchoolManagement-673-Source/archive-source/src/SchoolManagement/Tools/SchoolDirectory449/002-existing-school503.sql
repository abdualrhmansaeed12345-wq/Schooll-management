-- Publisher database only. Preserves every existing school, owner and receipt.
-- Local/offline SchoolSetup codes may contain 6..24 characters after SCH-.
-- The HTTP service accepts a caller's existing code only with the fixed issuer's
-- host grant AND that same owner's RSA signature. Ordinary reserve is unchanged.
BEGIN;
LOCK TABLE school_directory449.schools IN ACCESS EXCLUSIVE MODE;
DO $migration$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_constraint
        WHERE conrelid='school_directory449.schools'::regclass
        AND conname='schools_school_id503_check') THEN
        IF NOT EXISTS (SELECT 1 FROM pg_constraint
            WHERE conrelid='school_directory449.schools'::regclass
            AND conname='schools_school_id_check' AND contype='c') THEN
            RAISE EXCEPTION 'Expected original school ID constraint; inspect publisher schema before migration';
        END IF;
        ALTER TABLE school_directory449.schools
            ADD CONSTRAINT schools_school_id503_check CHECK (school_id ~ '^SCH-[A-Z2-9]{6,24}$');
        ALTER TABLE school_directory449.schools DROP CONSTRAINT schools_school_id_check;
    END IF;
END
$migration$;
COMMIT;
