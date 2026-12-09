"""Install only the resumable-restore staging tables after the selected DB backup."""
import re


def add_restore_schema(context, staged, run, contract, database_env):
    db = context["database"]
    db_name, role, port = db["database"], db["username"], str(db["port"])
    contract.require(re.fullmatch(r"[A-Za-z_][A-Za-z0-9_-]{0,62}", role) is not None, "RESTORE_DATABASE_ROLE_INVALID")
    client = ["/usr/bin/psql", "-X", "-w", "-qAt", "-v", "ON_ERROR_STOP=1", "-p", port, "-d", db_name]
    query = "SELECT oid::text||':'||floor(extract(epoch FROM pg_postmaster_start_time())*1000000)::bigint::text FROM pg_database WHERE datname=current_database()"
    fingerprint = run(client + ["-h", db["host"], "-U", role, "-c", query], "RESTORE_DATABASE_ID_FAILED", env=database_env, capture=True).strip()
    contract.require(re.fullmatch(r"[0-9]+:[0-9]+", fingerprint) is not None, "RESTORE_DATABASE_ID_INVALID")
    ddl = (staged / "app/HostedSql/009_hosted_restore676.sql").read_text()
    sql = ("BEGIN; SET LOCAL search_path=public,pg_catalog; DO $$ BEGIN IF (" + query + ") <> '" + fingerprint +
           "' THEN RAISE EXCEPTION 'wrong target'; END IF; END $$; " + ddl +
           ' GRANT SELECT,INSERT,UPDATE,DELETE ON public.hosted_restore676,public.hosted_restore_parts676 TO "' + role + '"; COMMIT;')
    # Connect as the local DBA on the same PostgreSQL cluster. The service role keeps only DML rights.
    run(["/usr/bin/sudo", "-n", "-u", "postgres", "--"] + client + ["-h", "/var/run/postgresql", "-c", sql],
        "RESTORE_SCHEMA_INSTALL_FAILED", timeout=60)
