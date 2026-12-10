#!/usr/bin/env python3
"""Opt-in, dedicated-school PostgreSQL relocation with a durable database fence.

The CLI never changes a public endpoint, local outbox, APK identity, or school ID.
It runs at each host with a database-owner pgpass file and a distinct private
Ed25519 operator identity. No database is selected from a downloaded receipt.
"""
from __future__ import annotations
import argparse
import base64
from datetime import datetime, timezone
import hashlib
import json
import os
from pathlib import Path
import re
import shutil
import stat
import subprocess
import sys
import tempfile
import uuid
import zipfile
from urllib.parse import urlsplit

from cryptography.hazmat.primitives.asymmetric.ed25519 import Ed25519PrivateKey, Ed25519PublicKey
from cryptography.hazmat.primitives import serialization
from cryptography.exceptions import InvalidSignature

FORMAT = 508
LOCK = (508, 435)
REQUIRED_TABLES = frozenset({'schools','school_accounts','school_documents','school_collections','school_records','sync_operations','sync_changes','audit_log','year_close_batches','native_operations','native_transactions','native_parts','native_changes','native_devices','native_migrations','native_legacy_portal_receipts','native_legacy_state','native_student_index','native_registrations','native_online_proofs'})
RECOVERY_TABLES = frozenset({'recovery_email621', 'recovery_challenge621'})
UPLOAD_TABLES = frozenset({'hosted_restore676', 'hosted_restore_parts676'})
OPTIONAL_TABLES = frozenset({'native_hosted_invites489'}) | RECOVERY_TABLES | UPLOAD_TABLES
BINDING_FIELDS = ('transferId','schoolId','stableEndpoint','sourceNodeId','destinationNodeId','snapshotDigest','archiveSha256','bridgeIdentitySha256','readinessReceiptSha256','serverBootstrapCommitment508')


class MigrationError(ValueError):
    def __init__(self, code):
        self.code = code
        super().__init__(code)


def require(condition, code):
    if not condition:
        raise MigrationError(code)


def canonical_json508(value):
    return json.dumps(value, sort_keys=True, separators=(',',':'), ensure_ascii=True, allow_nan=False).encode()


def sha256(value):
    return hashlib.sha256(value).hexdigest()


def file_sha256(path):
    result = hashlib.sha256()
    with Path(path).open('rb') as stream:
        for block in iter(lambda: stream.read(1024*1024), b''):
            result.update(block)
    return result.hexdigest()


def unique(pairs):
    result = {}
    for key,value in pairs:
        require(key not in result,'DUPLICATE_JSON_KEY')
        result[key] = value
    return result


def read_json(path, limit=2*1024*1024):
    path = Path(path)
    reject_links(path)
    require(path.is_file() and 0 < path.stat().st_size <= limit,'JSON_FILE_SIZE_INVALID')
    try:
        return json.loads(path.read_text(encoding='utf-8'),object_pairs_hook=unique)
    except (UnicodeError,json.JSONDecodeError,RecursionError):
        raise MigrationError('JSON_FILE_INVALID') from None


def reject_links(path):
    for item in (Path(path),*Path(path).parents):
        require(not item.is_symlink(),'SYMLINK_REJECTED')
        if os.name == 'nt' and item.exists():
            require(not (item.stat().st_file_attributes & 0x400),'REPARSE_POINT_REJECTED')


def private_file508(path):
    path = Path(path)
    reject_links(path)
    require(path.is_file(),'PRIVATE_FILE_REQUIRED')
    if os.name != 'nt':
        info = path.stat()
        require(info.st_uid == os.geteuid() and info.st_mode & 0o077 == 0,'PRIVATE_FILE_PERMISSIONS_INVALID')
    else:
        # Windows operator tools create files under an ACL-protected directory.
        # Verify the DACL with native PowerShell SIDs, independent of UI locale.
        script = "$a=Get-Acl -LiteralPath $env:SCHOOL_MIGRATION_FILE;foreach($r in $a.Access){$s=$r.IdentityReference.Translate([System.Security.Principal.SecurityIdentifier]).Value;if($r.AccessControlType -eq 'Allow' -and $s -notin @('S-1-5-18','S-1-5-32-544',[System.Security.Principal.WindowsIdentity]::GetCurrent().User.Value)){exit 3}}"
        env = dict(os.environ,SCHOOL_MIGRATION_FILE=str(path))
        result = subprocess.run(['powershell.exe','-NoProfile','-NonInteractive','-Command',script],env=env,stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL,timeout=30)
        require(result.returncode == 0,'PRIVATE_FILE_PERMISSIONS_INVALID')


def protect_private508(path):
    path = Path(path)
    if os.name != 'nt':
        path.chmod(0o700 if path.is_dir() else 0o600)
    else:
        suffix = '(OI)(CI)F' if path.is_dir() else 'F'
        result = subprocess.run(['icacls.exe',str(path),'/inheritance:r','/grant:r','*S-1-5-18:'+suffix,'*S-1-5-32-544:'+suffix,'/Q'],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL,timeout=30)
        require(result.returncode == 0,'PRIVATE_ACL_FAILED')


def write_json_private508(path, value):
    path = Path(path)
    reject_links(path)
    require(not path.exists(),'OUTPUT_ALREADY_EXISTS')
    require(path.parent.is_dir(),'PRIVATE_OUTPUT_DIRECTORY_REQUIRED')
    descriptor = os.open(path,os.O_WRONLY|os.O_CREAT|os.O_EXCL,0o600)
    with os.fdopen(descriptor,'wb') as stream:
        stream.write(canonical_json508(value)+b'\n')
        stream.flush()
        os.fsync(stream.fileno())
    protect_private508(path)


def write_same_receipt508(path,value):
    path = Path(path)
    reject_links(path)
    if path.exists():
        require(canonical_json508(read_json(path)) == canonical_json508(value),'RECEIPT_OUTPUT_CONFLICT')
    else:
        write_json_private508(path,value)


def b64(value):
    return base64.b64encode(value).decode()


def unb64(value, length):
    require(isinstance(value,str),'SIGNATURE_ENCODING_INVALID')
    try:
        result = base64.b64decode(value,validate=True)
    except (ValueError,TypeError):
        raise MigrationError('SIGNATURE_ENCODING_INVALID') from None
    require(len(result) == length and b64(result) == value,'SIGNATURE_ENCODING_INVALID')
    return result


def read_identity508(identity):
    if not isinstance(identity,dict):
        private_file508(identity)
        identity = read_json(identity,16384)
    require(set(identity) == {'format','nodeId','publicKey','privateKey'} and identity['format'] == FORMAT,'OPERATOR_IDENTITY_INVALID')
    key = Ed25519PrivateKey.from_private_bytes(unb64(identity['privateKey'],32))
    public = key.public_key().public_bytes(serialization.Encoding.Raw,serialization.PublicFormat.Raw)
    require(identity['publicKey'] == b64(public) and identity['nodeId'] == sha256(public),'OPERATOR_IDENTITY_MISMATCH')
    return identity


def create_identity508(path):
    key = Ed25519PrivateKey.generate()
    public = key.public_key().public_bytes(serialization.Encoding.Raw,serialization.PublicFormat.Raw)
    value = {'format':FORMAT,'nodeId':sha256(public),'publicKey':b64(public),'privateKey':b64(key.private_bytes(serialization.Encoding.Raw,serialization.PrivateFormat.Raw,serialization.NoEncryption()))}
    write_json_private508(path,value)
    return {k:value[k] for k in ('format','nodeId','publicKey')}


def sign_receipt(payload, identity, output=None):
    identity = read_identity508(identity)
    require(isinstance(payload,dict) and payload.get('format') == FORMAT and isinstance(payload.get('kind'),str),'RECEIPT_PAYLOAD_INVALID')
    key = Ed25519PrivateKey.from_private_bytes(unb64(identity['privateKey'],32))
    envelope = {'format':'school-migration-signed508','payload':payload,'publicKey':identity['publicKey'],'signature':b64(key.sign(canonical_json508(payload)))}
    if output is not None:
        write_json_private508(output,envelope)
    return envelope


def verify_receipt(path, expected_kind, expected_public_key):
    require(bool(expected_public_key),'PINNED_PUBLIC_KEY_REQUIRED')
    envelope = path if isinstance(path,dict) else read_json(path)
    require(set(envelope) == {'format','payload','publicKey','signature'} and envelope['format'] == 'school-migration-signed508','RECEIPT_ENVELOPE_INVALID')
    require(envelope['publicKey'] == expected_public_key,'RECEIPT_SIGNER_MISMATCH')
    payload = envelope['payload']
    require(isinstance(payload,dict) and payload.get('format') == FORMAT and payload.get('kind') == expected_kind,'RECEIPT_KIND_MISMATCH')
    try:
        Ed25519PublicKey.from_public_bytes(unb64(expected_public_key,32)).verify(unb64(envelope['signature'],64),canonical_json508(payload))
    except InvalidSignature:
        raise MigrationError('RECEIPT_SIGNATURE_INVALID') from None
    return payload


def receipt_hash(path):
    return sha256(canonical_json508(path if isinstance(path,dict) else read_json(path)))


def stable_endpoint(value, school):
    require(isinstance(value,str) and len(value) <= 2048,'STABLE_ENDPOINT_INVALID')
    uri = urlsplit(value)
    require(uri.scheme == 'https' and uri.hostname and not uri.username and not uri.password and not uri.query and not uri.fragment and uri.path in ('/api/sync','/hybrid435/'+school+'/api/sync') and not any(c.isspace() for c in value),'STABLE_ENDPOINT_INVALID')
    require(value == 'https://'+uri.netloc.lower()+uri.path,'STABLE_ENDPOINT_NOT_CANONICAL')
    return value


def ident(value):
    require(isinstance(value,str) and re.fullmatch('[A-Za-z_][A-Za-z0-9_]{0,62}',value) is not None,'DATABASE_IDENTIFIER_INVALID')
    return '"'+value+'"'


def literal(value):
    require(isinstance(value,str) and '\x00' not in value,'SQL_LITERAL_INVALID')
    return "'"+value.replace("'","''")+"'"


class Database508:
    def __init__(self, configuration):
        self.configuration = read_json(configuration,32768) if not isinstance(configuration,dict) else configuration
        c = self.configuration
        require(set(c) == {'format','host','port','database','username','pgBin','pgPassFile','runtimeRole'} and c['format'] == FORMAT,'DATABASE_CONFIG_INVALID')
        require(c['host'] in ('127.0.0.1','::1') and type(c['port']) is int and 1 <= c['port'] <= 65535,'LOCAL_DATABASE_REQUIRED')
        for name in ('database','username','runtimeRole'):
            ident(c[name])
        require(c['username'] != c['runtimeRole'],'DATABASE_OWNER_MUST_DIFFER_FROM_RUNTIME_ROLE')
        self.pg = Path(c['pgBin']).absolute()
        self.pgpass = Path(c['pgPassFile']).absolute()
        private_file508(self.pgpass)
        self.environment = {k:v for k,v in os.environ.items() if not k.startswith('PG')}
        self.environment.update(PGPASSFILE=str(self.pgpass),PGSSLMODE='disable',PGCONNECT_TIMEOUT='10',PGOPTIONS='-c timezone=UTC -c DateStyle=ISO,YMD -c extra_float_digits=3 -c statement_timeout=120000 -c lock_timeout=30000')

    def program(self,name):
        path = self.pg/(name+('.exe' if os.name == 'nt' else ''))
        reject_links(path)
        require(path.is_file(),'POSTGRESQL_PROGRAM_MISSING')
        return str(path)

    def arguments(self,name):
        c = self.configuration
        return [self.program(name),'--no-password','--host',c['host'],'--port',str(c['port']),'--username',c['username'],'--dbname',c['database']]

    def query(self,statement,limit=4*1024*1024):
        proc = subprocess.run(self.arguments('psql')+['-X','-At','-v','ON_ERROR_STOP=1','-q'],input=statement.encode(),env=self.environment,stdout=subprocess.PIPE,stderr=subprocess.PIPE,timeout=150)
        if proc.returncode:
            # Never publish SQL or database records. Retain only known bounded codes.
            code = next((name for name in ('MIGRATION_SOURCE_NOT_ACTIVE','MIGRATION_TERMINAL_STATE','MIGRATION_STATE_MISMATCH','MIGRATION_TARGET_NOT_EMPTY','MIGRATION_FENCED508') if name.encode() in proc.stderr),'DATABASE_COMMAND_FAILED')
            raise MigrationError(code)
        require(len(proc.stdout) <= limit,'DATABASE_METADATA_LIMIT')
        return proc.stdout.decode().strip()

    def state(self):
        exists = self.query("SELECT to_regclass('school_migration508.control') IS NOT NULL")
        if exists != 't':
            return None
        return json.loads(self.query("SELECT to_jsonb(c)::text FROM school_migration508.control c WHERE singleton=true"))

    def target_identity(self):
        return json.loads(self.query("SELECT jsonb_build_object('database',current_database(),'databaseOid',(SELECT oid::bigint FROM pg_database WHERE datname=current_database()),'clusterSystemIdentifier',(SELECT system_identifier::text FROM pg_control_system()),'serverVersionNum',current_setting('server_version_num')::integer,'serverAddress',inet_server_addr()::text,'serverPort',inet_server_port())::text"))

    def client_version(self,name):
        proc = subprocess.run([self.program(name),'--version'],env=self.environment,stdout=subprocess.PIPE,stderr=subprocess.DEVNULL,timeout=30)
        match = re.search(rb'\(PostgreSQL\) ([0-9]+)\.',proc.stdout)
        require(proc.returncode == 0 and match is not None,'POSTGRESQL_CLIENT_VERSION_UNCONFIRMED')
        return int(match.group(1))

    def public_tables(self):
        return self.query("SELECT c.relname FROM pg_catalog.pg_class c JOIN pg_catalog.pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname='public' AND c.relkind IN ('r','p','m','f') ORDER BY c.relname COLLATE \"C\"").splitlines()

    def validate_source(self,school,require_hardened=True):
        tables = set(self.public_tables())
        require(REQUIRED_TABLES.issubset(tables) and tables.issubset(REQUIRED_TABLES|OPTIONAL_TABLES),'UNSUPPORTED_DATABASE_TABLE_SET')
        for pair in (RECOVERY_TABLES, UPLOAD_TABLES):
            require(not tables.intersection(pair) or pair.issubset(tables), 'INCOMPLETE_RECOVERY_SCHEMA')
        if UPLOAD_TABLES.issubset(tables):
            require(self.query('SELECT NOT EXISTS(SELECT 1 FROM public.hosted_restore676)') == 't',
                    'HOSTED_RESTORE_IN_PROGRESS')
        require(self.query('SELECT count(*) FROM schools') == '1' and self.query('SELECT id FROM schools') == school,'DEDICATED_SAME_SCHOOL_REQUIRED')
        require(self.query('SELECT count(*) FROM pg_largeobject_metadata') == '0','EXTERNAL_LARGE_OBJECTS_UNSUPPORTED')
        role = literal(self.configuration['runtimeRole'])
        require(self.query('SELECT NOT rolsuper AND NOT rolcreaterole AND NOT rolcreatedb FROM pg_roles WHERE rolname='+role) == 't','RUNTIME_ROLE_MUST_BE_UNPRIVILEGED')
        if require_hardened:
            require(self.query("SELECT count(*) FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname='public' AND c.relkind IN ('r','p') AND pg_has_role("+role+",c.relowner,'MEMBER')") == '0','RUNTIME_ROLE_MUST_NOT_OWN_DATA_TABLES')
            require(self.query("SELECT NOT pg_has_role("+role+",datdba,'MEMBER') FROM pg_database WHERE datname=current_database()") == 't','RUNTIME_ROLE_MUST_NOT_OWN_DATABASE')
            require(self.query("SELECT NOT has_schema_privilege("+role+",'public','CREATE') AND NOT has_database_privilege("+role+",current_database(),'CREATE')") == 't','RUNTIME_ROLE_MUST_NOT_HAVE_SCHEMA_DDL')
        return sorted(tables)

    def stream_rows(self,table):
        # PostgreSQL jsonb output preserves numeric precision and encodes embedded
        # newlines. C collation gives a stable order independent of host locale.
        statement = 'SELECT to_jsonb(t)::text FROM public.'+ident(table)+' t ORDER BY to_jsonb(t)::text COLLATE "C";'
        with tempfile.TemporaryFile() as output, tempfile.TemporaryFile() as errors:
            proc = subprocess.run(self.arguments('psql')+['-X','-At','-q','-v','ON_ERROR_STOP=1'],input=statement.encode(),env=self.environment,stdout=output,stderr=errors,timeout=1800)
            require(proc.returncode == 0,'TABLE_EXPORT_FAILED')
            output.seek(0)
            digest,count = hashlib.sha256(),0
            for block in iter(lambda:output.read(1024*1024),b''):
                digest.update(block)
                count += block.count(b'\n')
        return {'rows':count,'sha256':digest.hexdigest()}

    def snapshot(self,school):
        tables = self.validate_source(school)
        rows = {name:self.stream_rows(name) for name in tables}
        schema = self.query("""SELECT jsonb_build_object(
          'columns',(SELECT jsonb_agg(jsonb_build_array(table_name,column_name,ordinal_position,data_type,udt_name,is_nullable,column_default,character_maximum_length,numeric_precision,numeric_scale) ORDER BY table_name COLLATE "C",ordinal_position) FROM information_schema.columns WHERE table_schema='public'),
          'constraints',(SELECT jsonb_agg(jsonb_build_array(c.relname,x.conname,pg_get_constraintdef(x.oid)) ORDER BY c.relname COLLATE "C",x.conname COLLATE "C") FROM pg_constraint x JOIN pg_class c ON c.oid=x.conrelid JOIN pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname='public'),
          'indexes',(SELECT jsonb_agg(jsonb_build_array(tablename,indexname,indexdef) ORDER BY tablename COLLATE "C",indexname COLLATE "C") FROM pg_indexes WHERE schemaname='public'),
          'functions',(SELECT jsonb_agg(pg_get_functiondef(p.oid) ORDER BY p.proname COLLATE "C") FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname IN ('public','school_migration508') AND p.prokind='f'),
          'triggers',(SELECT jsonb_agg(jsonb_build_array(c.relname,t.tgname,t.tgenabled,pg_get_triggerdef(t.oid)) ORDER BY c.relname COLLATE "C",t.tgname COLLATE "C") FROM pg_trigger t JOIN pg_class c ON c.oid=t.tgrelid JOIN pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname='public' AND NOT t.tgisinternal)
        )::text""")
        sequences = {}
        for name in self.query("SELECT sequencename FROM pg_sequences WHERE schemaname='public' ORDER BY sequencename COLLATE \"C\"").splitlines():
            value = json.loads(self.query("SELECT jsonb_build_object('lastValue',last_value,'isCalled',is_called)::text FROM public."+ident(name)))
            value['definition'] = json.loads(self.query("SELECT (to_jsonb(s)-'last_value'-'sequenceowner')::text FROM pg_sequences s WHERE schemaname='public' AND sequencename="+literal(name)))
            sequences[name] = value
        return {'format':FORMAT,'schoolId':school,'revision':int(self.query('SELECT current_revision FROM schools')),'tables':rows,'schemaSha256':sha256(schema.encode()),'sequences':sequences}

    def dump(self,path):
        path = Path(path)
        require(not path.exists(),'OUTPUT_ALREADY_EXISTS')
        proc = subprocess.run(self.arguments('pg_dump')+['--format=custom','--no-owner','--no-privileges','--file',str(path)],env=self.environment,stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL,timeout=3600)
        require(proc.returncode == 0 and path.is_file() and path.stat().st_size > 0,'DATABASE_DUMP_FAILED')
        protect_private508(path)

    def restore(self,path):
        require(not self.public_tables() and self.state() is None,'MIGRATION_TARGET_NOT_EMPTY')
        require(self.query("SELECT count(*) FROM pg_namespace WHERE nspname NOT LIKE 'pg_%' AND nspname NOT IN ('public','information_schema')") == '0','TARGET_CUSTOM_SCHEMA_PRESENT')
        proc = subprocess.run(self.arguments('pg_restore')+['--exit-on-error','--no-owner','--no-privileges','--single-transaction',str(path)],env=self.environment,stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL,timeout=3600)
        require(proc.returncode == 0,'DATABASE_RESTORE_FAILED')


GUARD_FUNCTION508 = """
CREATE FUNCTION school_migration508.guard_writer() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $guard508$
DECLARE current_state text;
BEGIN
 PERFORM pg_catalog.pg_advisory_xact_lock_shared(508,435);
 -- A row lock forces a serialization failure for an obsolete REPEATABLE READ
 -- snapshot; it cannot use an old Active image after waiting behind a freeze.
 SELECT state INTO current_state FROM school_migration508.control WHERE singleton=true FOR SHARE;
 IF current_state IS DISTINCT FROM 'Active' THEN
  RAISE EXCEPTION 'MIGRATION_FENCED508' USING ERRCODE='P5080';
 END IF;
 RETURN NULL;
END; $guard508$;
CREATE FUNCTION school_migration508.terminal_state() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $terminal508$
BEGIN
 IF TG_OP<>'UPDATE' OR (OLD.state='Retired' AND NEW IS DISTINCT FROM OLD) THEN
  RAISE EXCEPTION 'MIGRATION_TERMINAL_STATE' USING ERRCODE='P5081';
 END IF;
 RETURN NEW;
END; $terminal508$;
CREATE TRIGGER prevent_retired_reset508 BEFORE UPDATE OR DELETE ON school_migration508.control
FOR EACH ROW EXECUTE FUNCTION school_migration508.terminal_state();
CREATE TRIGGER prevent_control_truncate508 BEFORE TRUNCATE ON school_migration508.control
FOR EACH STATEMENT EXECUTE FUNCTION school_migration508.terminal_state();
ALTER TABLE school_migration508.control ENABLE ALWAYS TRIGGER prevent_retired_reset508;
ALTER TABLE school_migration508.control ENABLE ALWAYS TRIGGER prevent_control_truncate508;
REVOKE ALL ON ALL TABLES IN SCHEMA school_migration508 FROM PUBLIC;
REVOKE ALL ON ALL FUNCTIONS IN SCHEMA school_migration508 FROM PUBLIC;
GRANT USAGE ON SCHEMA school_migration508 TO PUBLIC;
GRANT SELECT ON school_migration508.control TO PUBLIC;
"""


def harden_original435508(database,school,output=None):
    """Explicitly reduce the original Windows435 runtime role's ownership.

    Only the selected dedicated435 database, its exact supported public tables,
    their owned sequences and the one shipped trigger function are touched.
    No REASSIGN OWNED, role deletion, row update or other database is involved.
    """
    c = database.configuration
    require(c['database'] == 'school_local435' and c['runtimeRole'] == 'school_runtime435','ORIGINAL435_DATABASE_ROLE_REQUIRED')
    tables = database.validate_source(school,require_hardened=False)
    require(database.state() is None,'OWNERSHIP_HARDENING_MUST_PRECEDE_ENROLLMENT')
    require(database.query('SELECT rolsuper FROM pg_roles WHERE rolname=current_user') == 't','LOCAL_POSTGRES_OWNER_REQUIRED_FOR_ORIGINAL435')
    functions = database.query("SELECT p.proname || '(' || pg_get_function_identity_arguments(p.oid) || ')' FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname='public' ORDER BY p.proname").splitlines()
    require(functions == ['native_student_projection337()'],'ORIGINAL435_FUNCTION_SET_UNSUPPORTED')
    sequences = database.query("SELECT c.relname FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname='public' AND c.relkind='S' ORDER BY c.relname").splitlines()
    owned_sequences = database.query("SELECT s.relname FROM pg_class s JOIN pg_namespace n ON n.oid=s.relnamespace JOIN pg_depend d ON d.objid=s.oid AND d.deptype IN ('a','i') JOIN pg_class t ON t.oid=d.refobjid JOIN pg_namespace tn ON tn.oid=t.relnamespace WHERE n.nspname='public' AND s.relkind='S' AND tn.nspname='public' ORDER BY s.relname").splitlines()
    require(sequences == owned_sequences,'UNOWNED_SEQUENCE_REQUIRES_REVIEW')
    owner,role = ident(c['username']),ident(c['runtimeRole'])
    ordered = ['schools']+[name for name in tables if name != 'schools']
    sql = 'BEGIN; SELECT pg_advisory_xact_lock(508,435); LOCK TABLE '+','.join('public.'+ident(name) for name in ordered)+' IN SHARE ROW EXCLUSIVE MODE; '
    sql += 'ALTER DATABASE '+ident(c['database'])+' OWNER TO '+owner+'; ALTER SCHEMA public OWNER TO '+owner+'; REVOKE CREATE ON SCHEMA public FROM PUBLIC,'+role+'; REVOKE CREATE ON DATABASE '+ident(c['database'])+' FROM PUBLIC,'+role+'; '
    for name in tables:
        sql += 'ALTER TABLE public.'+ident(name)+' OWNER TO '+owner+'; REVOKE ALL ON TABLE public.'+ident(name)+' FROM '+role+'; GRANT SELECT,INSERT,UPDATE,DELETE ON TABLE public.'+ident(name)+' TO '+role+'; '
    for name in sequences:
        sql += 'ALTER SEQUENCE public.'+ident(name)+' OWNER TO '+owner+'; REVOKE ALL ON SEQUENCE public.'+ident(name)+' FROM '+role+'; GRANT USAGE,SELECT,UPDATE ON SEQUENCE public.'+ident(name)+' TO '+role+'; '
    sql += 'ALTER FUNCTION public.native_student_projection337() OWNER TO '+owner+'; GRANT EXECUTE ON FUNCTION public.native_student_projection337() TO '+role+'; GRANT CONNECT ON DATABASE '+ident(c['database'])+' TO '+role+'; GRANT USAGE ON SCHEMA public TO '+role+'; COMMIT;'
    database.query(sql)
    database.validate_source(school)
    receipt = {'format':FORMAT,'kind':'ownership-hardening435-508','schoolId':school,'database':database.target_identity(),'runtimeRole':c['runtimeRole'],'ownerRole':c['username'],'publicTables':tables,'ownedSequences':sequences,'businessDmlIssued':False,'otherDatabasesChanged':False,'roleRemoved':False}
    if output is not None:
        write_json_private508(output,receipt)
    return receipt


def assert_fence508(database):
    tables = database.public_tables()
    require(REQUIRED_TABLES.issubset(tables) and set(tables).issubset(REQUIRED_TABLES|OPTIONAL_TABLES),'UNSUPPORTED_DATABASE_TABLE_SET')
    guarded = database.query("SELECT c.relname FROM pg_trigger t JOIN pg_class c ON c.oid=t.tgrelid JOIN pg_namespace n ON n.oid=c.relnamespace JOIN pg_proc p ON p.oid=t.tgfoid JOIN pg_namespace pn ON pn.oid=p.pronamespace WHERE n.nspname='public' AND t.tgname='school_writer_fence508' AND t.tgenabled='A' AND t.tgtype=62 AND p.proname='guard_writer' AND pn.nspname='school_migration508' AND p.prosecdef=true ORDER BY c.relname COLLATE \"C\"").splitlines()
    # tgtype62 = BEFORE + INSERT + DELETE + UPDATE + TRUNCATE, STATEMENT.
    require(guarded == tables,'DATABASE_WRITER_FENCE_INCOMPLETE')
    actual = json.loads(database.query("SELECT jsonb_object_agg(p.proname,jsonb_build_object('body',p.prosrc,'securityDefiner',p.prosecdef,'configuration',p.proconfig,'owner',pg_get_userbyid(p.proowner)))::text FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname='school_migration508'"))
    expected = {
        'guard_writer':GUARD_FUNCTION508.split('$guard508$',2)[1],
        'terminal_state':GUARD_FUNCTION508.split('$terminal508$',2)[1],
    }
    require(set(actual) == set(expected),'DATABASE_FENCE_FUNCTION_SET_CHANGED')
    for name,body in expected.items():
        require(actual[name]['body'] == body and actual[name]['securityDefiner'] is True and actual[name]['configuration'] == ['search_path=""'] and actual[name]['owner'] == database.configuration['username'],'DATABASE_FENCE_FUNCTION_CHANGED')
    terminal = json.loads(database.query("SELECT jsonb_object_agg(t.tgname,jsonb_build_array(t.tgtype,t.tgenabled,p.proname))::text FROM pg_trigger t JOIN pg_proc p ON p.oid=t.tgfoid WHERE t.tgrelid='school_migration508.control'::regclass AND NOT t.tgisinternal"))
    require(terminal == {'prevent_retired_reset508':[27,'A','terminal_state'],'prevent_control_truncate508':[34,'A','terminal_state']},'DATABASE_TERMINAL_FENCE_CHANGED')
    role = literal(database.configuration['runtimeRole'])
    permissions = database.query("SELECT NOT pg_has_role("+role+",c.relowner,'MEMBER') AND pg_get_userbyid(c.relowner)=current_user AND NOT has_table_privilege("+role+",c.oid,'INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER') AND NOT has_schema_privilege("+role+",'school_migration508','CREATE') AND NOT has_function_privilege("+role+",'school_migration508.guard_writer()','EXECUTE') AND NOT has_function_privilege("+role+",'school_migration508.terminal_state()','EXECUTE') FROM pg_class c WHERE c.oid='school_migration508.control'::regclass")
    require(permissions == 't','DATABASE_FENCE_PRIVILEGES_UNSAFE')
    require(database.query('SELECT count(*) FROM school_migration508.control WHERE singleton=true') == '1','DATABASE_FENCE_CONTROL_ROW_INVALID')


def enroll_source508(database,identity,school):
    identity = read_identity508(identity)
    tables = database.validate_source(school)
    state = database.state()
    if state is not None:
        require(state['node_id'] == identity['nodeId'],'DATABASE_NODE_IDENTITY_MISMATCH')
        assert_fence508(database)
        return state
    ordered = ['schools']+[name for name in tables if name != 'schools']
    sql = 'BEGIN; SELECT pg_advisory_xact_lock(508,435); LOCK TABLE '+','.join('public.'+ident(name) for name in ordered)+' IN SHARE ROW EXCLUSIVE MODE;\n'
    sql += """CREATE SCHEMA school_migration508;
CREATE TABLE school_migration508.control(
 singleton boolean PRIMARY KEY CHECK(singleton=true),
 state text NOT NULL CHECK(state IN ('Active','Frozen','Verified','Retired')),
 node_id text NOT NULL CHECK(node_id ~ '^[a-f0-9]{64}$'),
 transfer_id text NOT NULL DEFAULT '', binding jsonb NOT NULL DEFAULT '{}'::jsonb,
 updated_at timestamptz NOT NULL DEFAULT clock_timestamp()
);
"""
    sql += 'INSERT INTO school_migration508.control(singleton,state,node_id) VALUES(true,\'Active\','+literal(identity['nodeId'])+');\n'+GUARD_FUNCTION508
    for name in tables:
        sql += 'CREATE TRIGGER school_writer_fence508 BEFORE INSERT OR UPDATE OR DELETE OR TRUNCATE ON public.'+ident(name)+' FOR EACH STATEMENT EXECUTE FUNCTION school_migration508.guard_writer();\n'
        sql += 'ALTER TABLE public.'+ident(name)+' ENABLE ALWAYS TRIGGER school_writer_fence508;\n'
    sql += 'COMMIT;'
    database.query(sql)
    assert_fence508(database)
    return database.state()


def bind_equal508(left,right):
    require(all(k in left and k in right and left[k] == right[k] for k in BINDING_FIELDS),'TRANSFER_BINDING_MISMATCH')


def change_state508(database,before,after,node_id,transfer_id,binding):
    # One owner transaction drains every in-flight writer before moving state.
    # No broad retry or rollback to Active occurs after source retirement.
    expected = literal(before)
    statement = 'BEGIN; SELECT pg_advisory_xact_lock(508,435); DO $state508$ BEGIN IF NOT EXISTS(SELECT 1 FROM school_migration508.control WHERE singleton=true AND state='+expected+' AND node_id='+literal(node_id)+' AND transfer_id='+literal(transfer_id)+") THEN RAISE EXCEPTION 'MIGRATION_STATE_MISMATCH'; END IF; END $state508$;"
    statement += 'UPDATE school_migration508.control SET state='+literal(after)+',binding='+literal(canonical_json508(binding).decode())+'::jsonb,updated_at=clock_timestamp() WHERE singleton=true; COMMIT;'
    database.query(statement)


def portable_relative508(value):
    require(isinstance(value,str) and value and len(value) <= 1000 and '\\' not in value,'ASSET_PATH_INVALID')
    parts = value.split('/')
    require(all(part not in ('','.','..') and not part.endswith((' ','.')) and not re.search(r'[<>:"|?*\x00-\x1f]',part) and not re.fullmatch(r'(?i)(CON|PRN|AUX|NUL|COM[1-9]|LPT[1-9])(?:\..*)?',part) for part in parts),'ASSET_PATH_NOT_PORTABLE')
    return value


def asset_inventory508(directories):
    result = {}
    roots = {}
    folded = set()
    for label,directory in directories.items():
        require(re.fullmatch('[A-Za-z0-9_-]{1,64}',label) is not None,'ASSET_LABEL_INVALID')
        root = Path(directory).absolute()
        reject_links(root)
        require(root.is_dir(),'ASSET_DIRECTORY_MISSING')
        roots[label] = root
        for path in sorted(root.rglob('*')):
            reject_links(path)
            if path.is_dir():
                continue
            require(stat.S_ISREG(path.stat().st_mode),'ASSET_FILE_TYPE_UNSUPPORTED')
            # Its ordinary SHA256 can be the attendance HMAC key itself. This
            # selected operational secret uses the private bridge bundle and a
            # domain-separated commitment, never the generic file-hash format.
            require(path.name.casefold() != 'bootstrap.private','BOOTSTRAP_SECRET_REQUIRES_PRIVATE_BRIDGE_BUNDLE')
            relative = portable_relative508(label+'/'+path.relative_to(root).as_posix())
            require(relative.casefold() not in folded,'ASSET_CASE_COLLISION')
            folded.add(relative.casefold())
            require(len(result) < 200000,'ASSET_FILE_COUNT_LIMIT')
            info = path.stat()
            result[relative] = {'bytes':info.st_size,'sha256':file_sha256(path)}
    return roots,result


def export_assets508(directories,archive):
    roots,entries = asset_inventory508(directories)
    archive = Path(archive)
    require(not archive.exists(),'OUTPUT_ALREADY_EXISTS')
    with zipfile.ZipFile(archive,'x',compression=zipfile.ZIP_DEFLATED,compresslevel=1,allowZip64=True) as output:
        for relative,entry in entries.items():
            label,tail = relative.split('/',1)
            source = roots[label]/tail
            before = source.stat()
            output.write(source,relative)
            after = source.stat()
            require((before.st_size,before.st_mtime_ns,before.st_ino) == (after.st_size,after.st_mtime_ns,after.st_ino) and file_sha256(source) == entry['sha256'],'ASSET_CHANGED_DURING_EXPORT')
    _,after = asset_inventory508(directories)
    require(after == entries,'ASSET_INVENTORY_CHANGED_DURING_EXPORT')
    protect_private508(archive)
    return {'format':FORMAT,'labels':sorted(directories),'files':entries,'fileCount':len(entries),'bytes':sum(v['bytes'] for v in entries.values()),'archiveSha256':file_sha256(archive),'scope':'Only explicitly selected directories; client databases and unselected backup folders are not implied.'}


def restore_assets508(archive,manifest,destination):
    archive,destination = Path(archive),Path(destination)
    reject_links(destination)
    require(not destination.exists(),'ASSET_TARGET_NOT_EMPTY')
    require(file_sha256(archive) == manifest['archiveSha256'],'ASSET_ARCHIVE_HASH_MISMATCH')
    destination.mkdir(parents=True)
    protect_private508(destination)
    for label in manifest['labels']:
        require(re.fullmatch('[A-Za-z0-9_-]{1,64}',label) is not None,'ASSET_LABEL_INVALID')
        (destination/label).mkdir()
    entries = manifest['files']
    with zipfile.ZipFile(archive) as source:
        require(len(source.infolist()) == len(entries),'ASSET_ARCHIVE_FILE_COUNT_MISMATCH')
        names = set()
        for item in source.infolist():
            name = portable_relative508(item.filename)
            require(name not in names and name in entries and not item.is_dir(),'ASSET_ARCHIVE_PATH_MISMATCH')
            names.add(name)
            require(item.file_size == entries[name]['bytes'] and not stat.S_ISLNK(item.external_attr>>16),'ASSET_ARCHIVE_SIZE_OR_TYPE_MISMATCH')
            target = destination/name
            target.parent.mkdir(parents=True,exist_ok=True)
            with source.open(item) as input_file, target.open('xb') as output:
                shutil.copyfileobj(input_file,output,1024*1024)
            protect_private508(target)
            require(file_sha256(target) == entries[name]['sha256'],'ASSET_RESTORED_HASH_MISMATCH')
    write_json_private508(destination/'ASSET_MANIFEST508.json',manifest)
    return {'fileCount':len(entries),'bytes':sum(v['bytes'] for v in entries.values()),'manifestSha256':sha256(canonical_json508(manifest))}


def verify_restored_assets508(destination,expected_manifest_hash):
    destination = Path(destination)
    require((destination/'ASSET_MANIFEST508.json').is_file(),'ASSET_RESTORE_INCOMPLETE_USE_EMPTY_DIRECTORY')
    assets = read_json(destination/'ASSET_MANIFEST508.json',64*1024*1024)
    require(sha256(canonical_json508(assets)) == expected_manifest_hash,'RESTORED_ASSET_MANIFEST_CHANGED')
    require({path.name for path in destination.iterdir()} == set(assets['labels'])|{'ASSET_MANIFEST508.json'},'RESTORED_ASSET_SCOPE_CHANGED')
    _,actual = asset_inventory508({name:destination/name for name in assets['labels']})
    require(actual == assets['files'],'RESTORED_ASSET_CONTENT_CHANGED')
    return {'fileCount':len(actual),'bytes':sum(v['bytes'] for v in actual.values()),'manifestSha256':expected_manifest_hash}


def device_inventory508(database):
    # Manager grants are stateless, so receipts supplement active bindings.
    # This is a known-device lower bound, never an assertion that no other
    # offline phone exists. The owner must explicitly confirm that inventory.
    devices = set()
    for row in database.query('SELECT binding_payload::text FROM native_devices').splitlines():
        binding = json.loads(row)
        candidates = [binding]+[v for v in binding.get('additionalDevices',[]) if isinstance(v,dict)]
        for item in candidates:
            value = item.get('deviceHash')
            if isinstance(value,str) and re.fullmatch('[a-f0-9]{64}',value):
                devices.add(value)
    for value in database.query("SELECT DISTINCT device_id FROM native_operations WHERE device_id<>'' UNION SELECT DISTINCT device_id FROM sync_operations WHERE device_id<>''").splitlines():
        devices.add(value[7:] if re.fullmatch(r'sha256:[a-f0-9]{64}',value) else sha256(value.encode()))
    return sorted(devices)


def readiness_template508(database,school,endpoint,output):
    database.validate_source(school)
    devices = device_inventory508(database)
    payload = {'format':FORMAT,'kind':'device-readiness508','schoolId':school,'stableEndpoint':stable_endpoint(endpoint,school),'revision':int(database.query('SELECT current_revision FROM schools')),'knownDeviceInventorySha256':sha256(canonical_json508(devices)),'completeOwnerInventory':False,'devicesPausedUntilCutover':False,'basis':'owner-supplied; no claim of automatic inspection of offline clients','devices':[{'deviceHash':value,'participating':True,'pending':None,'skipped':None,'failed':None,'inFlight':None,'unsentDeviceCommands':None,'evidenceKind':'','evidenceSha256':'','ownerReason':''} for value in devices]}
    write_json_private508(output,payload)
    return payload


def validate_readiness508(payload,school,endpoint,revision,known_devices=None):
    require(payload.get('format') == FORMAT and payload.get('kind') == 'device-readiness508' and payload.get('schoolId') == school and payload.get('stableEndpoint') == endpoint and payload.get('revision') == revision,'DEVICE_READINESS_SCOPE_MISMATCH')
    require(payload.get('completeOwnerInventory') is True and payload.get('devicesPausedUntilCutover') is True,'DEVICE_READINESS_INVENTORY_UNKNOWN')
    rows = payload.get('devices')
    require(isinstance(rows,list) and 1 <= len(rows) <= 100000,'DEVICE_READINESS_INVENTORY_REQUIRED')
    hashes = []
    for row in rows:
        require(isinstance(row,dict) and re.fullmatch('[a-f0-9]{64}',row.get('deviceHash','')) is not None,'DEVICE_READINESS_ID_INVALID')
        hashes.append(row['deviceHash'])
        require(type(row.get('participating')) is bool,'DEVICE_READINESS_PARTICIPATION_REQUIRED')
        if not row['participating']:
            require(row.get('evidenceKind') == 'owner-attestation' and len(row.get('ownerReason','').strip()) >= 12,'RETIRED_DEVICE_OWNER_REASON_REQUIRED')
            continue
        require(all(type(row.get(key)) is int and row[key] == 0 for key in ('pending','skipped','failed','inFlight','unsentDeviceCommands')),'DEVICE_HAS_OUTSTANDING_OPERATIONS')
        require(row.get('evidenceKind') in ('device-report','owner-attestation'),'DEVICE_READINESS_EVIDENCE_REQUIRED')
        if row['evidenceKind'] == 'device-report':
            require(re.fullmatch('[a-f0-9]{64}',row.get('evidenceSha256','')) is not None,'DEVICE_REPORT_HASH_REQUIRED')
        else:
            require(len(row.get('ownerReason','').strip()) >= 12,'DEVICE_OWNER_ATTESTATION_REQUIRED')
    require(len(set(hashes)) == len(hashes),'DEVICE_READINESS_DUPLICATE_DEVICE')
    if known_devices is not None:
        require(set(known_devices).issubset(hashes) and payload.get('knownDeviceInventorySha256') == sha256(canonical_json508(known_devices)),'KNOWN_DEVICE_EVIDENCE_MISSING')
    return {'knownOrDeclaredDevices':len(rows),'participatingDevices':sum(row['participating'] for row in rows),'machineInspectedOfflineClients':False,'ownerAttestationRequired':True}


def create_offer508(database,identity,source_public_key,school,endpoint,bridge_digest,bootstrap_commitment,output):
    identity = read_identity508(identity)
    require(re.fullmatch(r'SCH-[A-Z2-9]{6,24}',school) is not None,'SCHOOL_ID_INVALID')
    require(re.fullmatch('[a-f0-9]{64}',bridge_digest) is not None,'BRIDGE_IDENTITY_DIGEST_REQUIRED')
    require(isinstance(bootstrap_commitment,str) and re.fullmatch('[a-f0-9]{64}',bootstrap_commitment) is not None,'SERVER_BOOTSTRAP_COMMITMENT_REQUIRED')
    endpoint = stable_endpoint(endpoint,school)
    source_node = sha256(unb64(source_public_key,32))
    require(source_node != identity['nodeId'],'SOURCE_DESTINATION_MUST_DIFFER')
    require(not database.public_tables() and database.state() is None,'MIGRATION_TARGET_NOT_EMPTY')
    target = database.target_identity()
    restore_major = database.client_version('pg_restore')
    require(restore_major == target['serverVersionNum']//10000,'DESTINATION_POSTGRESQL_TOOLS_MAJOR_MISMATCH')
    payload = {'format':FORMAT,'kind':'destination-offer508','transferId':uuid.uuid4().hex,'schoolId':school,'stableEndpoint':endpoint,'sourceNodeId':source_node,'destinationNodeId':identity['nodeId'],'sourcePublicKey':source_public_key,'destinationPublicKey':identity['publicKey'],'bridgeIdentitySha256':bridge_digest,'serverBootstrapCommitment508':bootstrap_commitment,'destinationDatabase':target,'destinationRestoreMajor':restore_major,'destinationEmpty':True,'createdUtc':datetime.now(timezone.utc).isoformat()}
    return sign_receipt(payload,identity,output)


def freeze_export508(database,identity,offer_file,destination_public_key,bridge_config,output,readiness_receipt,extra_directories=None):
    identity = read_identity508(identity)
    offer = verify_receipt(offer_file,'destination-offer508',destination_public_key)
    require(offer['sourcePublicKey'] == identity['publicKey'] and offer['sourceNodeId'] == identity['nodeId'] and offer['destinationNodeId'] == sha256(unb64(destination_public_key,32)),'OFFER_IDENTITY_MISMATCH')
    source_database = database.target_identity()
    source_major = source_database['serverVersionNum']//10000
    require(offer.get('destinationEmpty') is True and offer['destinationDatabase']['serverVersionNum']//10000 >= source_major,'POSTGRESQL_DOWNGRADE_REFUSED_BEFORE_FREEZE')
    require(database.client_version('pg_dump') == source_major and offer['destinationRestoreMajor'] >= source_major,'POSTGRESQL_TRANSFER_TOOLS_INCOMPATIBLE')
    readiness = verify_receipt(readiness_receipt,'device-readiness508',identity['publicKey'])
    validate_readiness508(readiness,offer['schoolId'],offer['stableEndpoint'],int(database.query('SELECT current_revision FROM schools')),device_inventory508(database))
    output = Path(output)
    reject_links(output)
    require(not output.exists(),'EXPORT_OUTPUT_ALREADY_EXISTS')
    # The private bridge bundle is prepared independently and is never inferred
    # from a new URL. Its inspection validates certificate/key/profile identity.
    require(bridge_config is not None,'BRIDGE_CONFIGURATION_REQUIRED')
    from bridge_relocation508 import inspect_bridge508,inspect_source_bootstrap508
    bridge = inspect_bridge508(bridge_config)
    require(bridge['bridgeIdentitySha256'] == offer['bridgeIdentitySha256'] and bridge['schoolId'] == offer['schoolId'] and bridge['stableEndpoint'] == offer['stableEndpoint'],'BRIDGE_IDENTITY_MISMATCH')
    require(inspect_source_bootstrap508(bridge_config)['serverBootstrapCommitment508'] == offer.get('serverBootstrapCommitment508'),'SERVER_BOOTSTRAP_COMMITMENT_MISMATCH')
    state = enroll_source508(database,identity,offer['schoolId'])
    require(state['state'] == 'Active','MIGRATION_SOURCE_NOT_ACTIVE')
    if state['transfer_id']:
        prior = verify_receipt(state['binding'].get('activeReceipt'),'destination-active508',identity['publicKey'])
        require(prior['destinationNodeId'] == identity['nodeId'] and prior['transferId'] == state['transfer_id'],'PREVIOUS_TRANSFER_UNCONFIRMED')
    binding = {**offer,'offerReceiptSha256':receipt_hash(offer_file)}
    statement = "BEGIN; SELECT pg_advisory_xact_lock(508,435); DO $freeze508$ BEGIN IF NOT EXISTS(SELECT 1 FROM school_migration508.control WHERE singleton=true AND state='Active' AND transfer_id="+literal(state['transfer_id'])+' AND node_id='+literal(identity['nodeId'])+") THEN RAISE EXCEPTION 'MIGRATION_SOURCE_NOT_ACTIVE'; END IF; END $freeze508$;"
    statement += "UPDATE school_migration508.control SET state='Frozen',transfer_id="+literal(offer['transferId'])+',binding='+literal(canonical_json508(binding).decode())+'::jsonb,updated_at=clock_timestamp() WHERE singleton=true; COMMIT;'
    # The state-row update drains outstanding runtime writers. Before committing
    # the fence, reject a restore that began after the earlier readiness check.
    if 'hosted_restore676' in database.public_tables():
        statement = statement.removesuffix(' COMMIT;') + """ DO $pending508$ BEGIN
            IF EXISTS(SELECT 1 FROM public.hosted_restore676) THEN
                RAISE EXCEPTION 'HOSTED_RESTORE_IN_PROGRESS';
            END IF;
        END $pending508$; COMMIT;"""
    database.query(statement)
    output.mkdir(parents=True)
    protect_private508(output)
    # Failure after this point intentionally leaves the source Frozen.
    snapshot = database.snapshot(offer['schoolId'])
    readiness_scope = validate_readiness508(readiness,offer['schoolId'],offer['stableEndpoint'],snapshot['revision'],device_inventory508(database))
    write_json_private508(output/'database-manifest.json',snapshot)
    database.dump(output/'school.dump')
    assets = export_assets508(extra_directories or {},output/'assets.zip')
    write_json_private508(output/'assets-manifest.json',assets)
    require(database.snapshot(offer['schoolId']) == snapshot,'SOURCE_CHANGED_AFTER_FENCE')
    require(inspect_source_bootstrap508(bridge_config)['serverBootstrapCommitment508'] == offer['serverBootstrapCommitment508'],'SOURCE_BOOTSTRAP_CHANGED_AFTER_FENCE')
    payload = {**offer,'kind':'source-export508','sourceDatabase':source_database,'sourceDumpMajor':source_major,'snapshotDigest':sha256(canonical_json508(snapshot)),'archiveSha256':file_sha256(output/'school.dump'),'assetsManifestSha256':sha256(canonical_json508(assets)),'assetFileCount':assets['fileCount'],'assetLabels':assets['labels'],'readinessReceiptSha256':receipt_hash(readiness_receipt),'readinessScope':readiness_scope,'sourceFrozen':True,'revision':snapshot['revision'],'createdUtc':datetime.now(timezone.utc).isoformat()}
    change_state508(database,'Frozen','Frozen',identity['nodeId'],offer['transferId'],payload)
    envelope = sign_receipt(payload,identity,output/'source-export508.json')
    write_json_private508(output/'destination-offer508.json',read_json(offer_file))
    write_json_private508(output/'device-readiness508.json',read_json(readiness_receipt))
    return envelope


def verify_export508(folder,source_public_key,destination_identity):
    folder = Path(folder)
    identity = read_identity508(destination_identity)
    export = verify_receipt(folder/'source-export508.json','source-export508',source_public_key)
    require(re.fullmatch('[a-f0-9]{64}',str(export.get('serverBootstrapCommitment508',''))) is not None,'SERVER_BOOTSTRAP_COMMITMENT_REQUIRED')
    require(export['destinationPublicKey'] == identity['publicKey'] and export['destinationNodeId'] == identity['nodeId'] and export['sourceFrozen'] is True,'EXPORT_DESTINATION_IDENTITY_MISMATCH')
    require(export['sourceNodeId'] == sha256(unb64(source_public_key,32)),'EXPORT_SOURCE_IDENTITY_MISMATCH')
    offer = verify_receipt(folder/'destination-offer508.json','destination-offer508',identity['publicKey'])
    require(all(export.get(key) == value for key,value in offer.items() if key not in ('kind','createdUtc')),'EXPORT_OFFER_BINDING_MISMATCH')
    require(file_sha256(folder/'school.dump') == export['archiveSha256'],'DATABASE_ARCHIVE_HASH_MISMATCH')
    snapshot = read_json(folder/'database-manifest.json',32*1024*1024)
    assets = read_json(folder/'assets-manifest.json',64*1024*1024)
    require(sha256(canonical_json508(snapshot)) == export['snapshotDigest'] and snapshot['schoolId'] == export['schoolId'],'DATABASE_MANIFEST_HASH_MISMATCH')
    require(sha256(canonical_json508(assets)) == export['assetsManifestSha256'] and file_sha256(folder/'assets.zip') == assets['archiveSha256'],'ASSET_MANIFEST_HASH_MISMATCH')
    readiness = verify_receipt(folder/'device-readiness508.json','device-readiness508',source_public_key)
    require(receipt_hash(folder/'device-readiness508.json') == export['readinessReceiptSha256'],'DEVICE_READINESS_RECEIPT_MISMATCH')
    validate_readiness508(readiness,export['schoolId'],export['stableEndpoint'],snapshot['revision'])
    return export,snapshot,assets


def restore_verify508(database,identity,folder,source_public_key,assets_output,receipt_output):
    identity = read_identity508(identity)
    folder = Path(folder)
    export,snapshot,assets = verify_export508(folder,source_public_key,identity)
    require(database.target_identity() == export['destinationDatabase'],'DESTINATION_DATABASE_IDENTITY_CHANGED')
    require(database.client_version('pg_restore') == export['destinationRestoreMajor'],'DESTINATION_RESTORE_TOOL_CHANGED')
    state = database.state()
    if state is not None and state['state'] == 'Verified':
        require(state['node_id'] == identity['nodeId'] and state['transfer_id'] == export['transferId'],'DESTINATION_VERIFICATION_RECOVERY_MISMATCH')
        bind_equal508(state['binding'],export)
        assert_fence508(database)
        require(database.snapshot(export['schoolId']) == snapshot,'RESTORED_DATABASE_CONTENT_MISMATCH')
        verify_restored_assets508(state['binding']['assetsDestination'],export['assetsManifestSha256'])
        envelope = state['binding']['verifiedReceipt']
        verify_receipt(envelope,'destination-verified508',identity['publicKey'])
        write_same_receipt508(receipt_output,envelope)
        return envelope
    require(not Path(receipt_output).exists() and not Path(receipt_output).is_symlink(),'RECEIPT_OUTPUT_ALREADY_EXISTS')
    if Path(assets_output).exists():
        verify_restored_assets508(assets_output,export['assetsManifestSha256'])
    if state is None:
        require(not database.public_tables(),'MIGRATION_TARGET_NOT_EMPTY')
        database.restore(folder/'school.dump')
    else:
        require(state['state'] == 'Frozen' and state['node_id'] == export['sourceNodeId'] and state['transfer_id'] == export['transferId'],'MIGRATION_TARGET_NOT_EMPTY')
        offer = verify_receipt(folder/'destination-offer508.json','destination-offer508',identity['publicKey'])
        require(state['binding'] == {**offer,'offerReceiptSha256':receipt_hash(folder/'destination-offer508.json')},'RESTORE_RECOVERY_SOURCE_BINDING_MISMATCH')
    state = database.state()
    require(state is not None and state['state'] == 'Frozen' and state['node_id'] == export['sourceNodeId'] and state['transfer_id'] == export['transferId'],'RESTORED_DATABASE_NOT_FROZEN')
    # A destination restores with a new owner and the local runtime role. These
    # are database access identities, not school accounts/tokens/device grants.
    role = ident(database.configuration['runtimeRole'])
    database.query('REVOKE ALL ON ALL TABLES IN SCHEMA school_migration508 FROM PUBLIC,'+role+'; REVOKE ALL ON ALL FUNCTIONS IN SCHEMA school_migration508 FROM PUBLIC,'+role+'; GRANT USAGE ON SCHEMA public,school_migration508 TO '+role+'; GRANT SELECT,INSERT,UPDATE,DELETE ON ALL TABLES IN SCHEMA public TO '+role+'; GRANT USAGE,SELECT,UPDATE ON ALL SEQUENCES IN SCHEMA public TO '+role+'; GRANT SELECT ON school_migration508.control TO '+role+';')
    assert_fence508(database)
    require(database.snapshot(export['schoolId']) == snapshot,'RESTORED_DATABASE_CONTENT_MISMATCH')
    restored_assets = verify_restored_assets508(assets_output,export['assetsManifestSha256']) if Path(assets_output).exists() else restore_assets508(folder/'assets.zip',assets,assets_output)
    verified = {**export,'kind':'destination-verified508','sourceExportReceiptSha256':receipt_hash(folder/'source-export508.json'),'databaseVerified':True,'allPublicTablesVerified':len(snapshot['tables']),'assetsVerified':restored_assets,'destinationState':'Verified','createdUtc':datetime.now(timezone.utc).isoformat()}
    envelope = sign_receipt(verified,identity)
    stored = {**export,'verifiedReceipt':envelope,'verifiedReceiptSha256':receipt_hash(envelope),'assetsDestination':str(Path(assets_output).absolute()),'readinessReceipt':read_json(folder/'device-readiness508.json')}
    statement = 'BEGIN; SELECT pg_advisory_xact_lock(508,435); UPDATE school_migration508.control SET node_id='+literal(identity['nodeId'])+",state='Verified',binding="+literal(canonical_json508(stored).decode())+'::jsonb,updated_at=clock_timestamp() WHERE singleton=true AND state=\'Frozen\' AND node_id='+literal(export['sourceNodeId'])+' AND transfer_id='+literal(export['transferId'])+'; COMMIT;'
    database.query(statement)
    final = database.state()
    require(final['node_id'] == identity['nodeId'] and final['state'] == 'Verified' and final['binding']['verifiedReceiptSha256'] == receipt_hash(envelope),'DESTINATION_VERIFIED_STATE_UNCONFIRMED')
    write_json_private508(receipt_output,envelope)
    return envelope


def retire_database508(database,identity,verified_receipt,destination_public_key,output):
    identity = read_identity508(identity)
    verified = verify_receipt(verified_receipt,'destination-verified508',destination_public_key)
    require(verified['sourceNodeId'] == identity['nodeId'] and verified['sourcePublicKey'] == identity['publicKey'] and verified['destinationPublicKey'] == destination_public_key and verified['destinationState'] == 'Verified' and verified['databaseVerified'] is True,'RETIREMENT_VERIFICATION_INVALID')
    state = database.state()
    require(state is not None and state['node_id'] == identity['nodeId'] and state['transfer_id'] == verified['transferId'],'SOURCE_RETIREMENT_IDENTITY_MISMATCH')
    if state['state'] == 'Retired':
        committed = state['binding'].get('retirementCommitted')
        payload = verify_receipt(committed,'retirement-committed508',identity['publicKey'])
        require(payload['verifiedReceiptSha256'] == receipt_hash(verified_receipt),'RETIREMENT_RECEIPT_CONFLICT')
        write_same_receipt508(output,committed)
        return committed
    require(state['state'] == 'Frozen','SOURCE_NOT_FROZEN')
    require(not Path(output).exists() and not Path(output).is_symlink(),'RECEIPT_OUTPUT_ALREADY_EXISTS')
    bind_equal508(state['binding'],verified)
    assert_fence508(database)
    require(sha256(canonical_json508(database.snapshot(verified['schoolId']))) == verified['snapshotDigest'],'SOURCE_CHANGED_BEFORE_RETIREMENT')
    payload = {**{k:verified[k] for k in BINDING_FIELDS},'format':FORMAT,'kind':'retirement-committed508','sourcePublicKey':identity['publicKey'],'destinationPublicKey':destination_public_key,'verifiedReceiptSha256':receipt_hash(verified_receipt),'assetsManifestSha256':verified['assetsManifestSha256'],'sourceDatabaseState':'Retired','createdUtc':datetime.now(timezone.utc).isoformat()}
    committed = sign_receipt(payload,identity)
    stored = {**state['binding'],'retirementCommitted':committed}
    change_state508(database,'Frozen','Retired',identity['nodeId'],verified['transferId'],stored)
    require(database.state()['state'] == 'Retired','SOURCE_RETIREMENT_UNCONFIRMED')
    write_json_private508(output,committed)
    return committed


def finalize_retirement508(identity,committed_receipt,stop_receipt,output):
    identity = read_identity508(identity)
    committed = verify_receipt(committed_receipt,'retirement-committed508',identity['publicKey'])
    stop = verify_receipt(stop_receipt,'source-stop508',identity['publicKey'])
    bind_equal508(committed,stop)
    require(committed['sourceDatabaseState'] == 'Retired' and stop.get('bridgeStopped') is True and stop.get('restartDisabled') is True and stop.get('retirementCommittedReceiptSha256') == receipt_hash(committed_receipt),'SOURCE_STOP_NOT_CONFIRMED')
    listeners = stop.get('listeners',{})
    require(listeners.get('allAbsent') is True and listeners.get('addressFamilies') == ['IPv4','IPv6'] and isinstance(listeners.get('ports'),list) and 3 <= len(listeners['ports']) <= 4 and len(set(listeners['ports'])) == len(listeners['ports']) and all(type(value) is int and 1024 <= value <= 65535 for value in listeners['ports']),'SOURCE_LISTENER_ABSENCE_NOT_CONFIRMED')
    service = stop.get('stoppedService',{})
    require(service.get('state') == 'Stopped' and service.get('startMode') == 'Disabled' and service.get('processId') == 0 and service.get('name') == 'IntegratedSchool-'+committed['schoolId'],'SOURCE_SERVICE_STOP_NOT_CONFIRMED')
    payload = {**committed,'kind':'source-retired508','committedReceiptSha256':receipt_hash(committed_receipt),'stopReceiptSha256':receipt_hash(stop_receipt),'bridgeStopped':True,'restartDisabled':True,'createdUtc':datetime.now(timezone.utc).isoformat()}
    return sign_receipt(payload,identity,output)


def activate_destination508(database,identity,retirement_receipt,source_public_key,output,bridge_target):
    identity = read_identity508(identity)
    retired = verify_receipt(retirement_receipt,'source-retired508',source_public_key)
    require(retired['destinationNodeId'] == identity['nodeId'] and retired['destinationPublicKey'] == identity['publicKey'] and retired.get('sourceDatabaseState') == 'Retired' and retired.get('bridgeStopped') is True and retired.get('restartDisabled') is True,'SOURCE_RETIREMENT_REQUIRED')
    state = database.state()
    require(state is not None and state['node_id'] == identity['nodeId'] and state['transfer_id'] == retired['transferId'],'DESTINATION_ACTIVATION_IDENTITY_MISMATCH')
    bind_equal508(state['binding'],retired)
    require(state['binding']['verifiedReceiptSha256'] == retired['verifiedReceiptSha256'],'RETIREMENT_NOT_BOUND_TO_THIS_VERIFICATION')
    # Validate the protected original attendance secret before changing the DB
    # state, including idempotent output recovery. Stage cannot be substituted
    # with another transfer or a self-signed local key.
    require(bridge_target is not None,'VERIFIED_SERVER_STAGE_REQUIRED')
    from bridge_relocation508 import verify_staged_server508
    stage = verify_staged_server508(bridge_target)
    bind_equal508(stage,retired)
    require(stage['destinationPublicKey'] == identity['publicKey'] and stage['sourcePublicKey'] == source_public_key and stage['verifiedReceiptSha256'] == retired['verifiedReceiptSha256'],'SERVER_STAGE_IDENTITY_MISMATCH')
    if state['state'] == 'Active':
        envelope = state['binding'].get('activeReceipt')
        prior = verify_receipt(envelope,'destination-active508',identity['publicKey'])
        require(prior['retirementReceiptSha256'] == receipt_hash(retirement_receipt),'ACTIVATION_RECEIPT_CONFLICT')
        write_same_receipt508(output,envelope)
        return envelope
    require(state['state'] == 'Verified','DESTINATION_NOT_VERIFIED')
    require(not Path(output).exists() and not Path(output).is_symlink(),'RECEIPT_OUTPUT_ALREADY_EXISTS')
    assert_fence508(database)
    require(database.target_identity() == state['binding']['destinationDatabase'],'DESTINATION_DATABASE_IDENTITY_CHANGED')
    require(sha256(canonical_json508(database.snapshot(retired['schoolId']))) == retired['snapshotDigest'],'DESTINATION_CHANGED_AFTER_VERIFICATION')
    # Rehash explicit external files immediately before activation as well.
    verified = verify_receipt(state['binding']['verifiedReceipt'],'destination-verified508',identity['publicKey'])
    verify_restored_assets508(state['binding']['assetsDestination'],verified['assetsManifestSha256'])
    readiness = verify_receipt(state['binding']['readinessReceipt'],'device-readiness508',source_public_key)
    require(receipt_hash(state['binding']['readinessReceipt']) == retired['readinessReceiptSha256'],'DEVICE_READINESS_RECEIPT_MISMATCH')
    validate_readiness508(readiness,retired['schoolId'],retired['stableEndpoint'],verified['revision'])
    payload = {**{k:retired[k] for k in BINDING_FIELDS},'format':FORMAT,'kind':'destination-active508','sourcePublicKey':source_public_key,'destinationPublicKey':identity['publicKey'],'retirementReceiptSha256':receipt_hash(retirement_receipt),'verifiedReceiptSha256':retired['verifiedReceiptSha256'],'assetsManifestSha256':verified['assetsManifestSha256'],'destinationDatabaseState':'Active','sameLogicalEndpoint':True,'serverBootstrapVerified508':True,'createdUtc':datetime.now(timezone.utc).isoformat()}
    envelope = sign_receipt(payload,identity)
    change_state508(database,'Verified','Active',identity['nodeId'],retired['transferId'],{**state['binding'],'activeReceipt':envelope})
    require(database.state()['state'] == 'Active','DESTINATION_ACTIVATION_UNCONFIRMED')
    write_json_private508(output,envelope)
    return envelope


def abort_frozen_source508(database,identity,transfer_id):
    identity = read_identity508(identity)
    state = database.state()
    require(state is not None and state['state'] == 'Frozen' and state['node_id'] == identity['nodeId'] and state['transfer_id'] == transfer_id and state['binding']['sourceNodeId'] == identity['nodeId'],'ONLY_UNRETIRED_SOURCE_CAN_ABORT')
    statement = 'BEGIN; SELECT pg_advisory_xact_lock(508,435); UPDATE school_migration508.control SET state=\'Active\',transfer_id=\'\',binding=\'{}\'::jsonb,updated_at=clock_timestamp() WHERE singleton=true AND state=\'Frozen\' AND node_id='+literal(identity['nodeId'])+' AND transfer_id='+literal(transfer_id)+'; COMMIT;'
    database.query(statement)
    require(database.state()['state'] == 'Active','SOURCE_ABORT_UNCONFIRMED')
    return {'ok':True,'state':'Active','oldTransferInvalidated':True}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('action',choices=['init-key','status','harden-original435','readiness-template','sign-readiness','offer','freeze-export','verify-export','restore-verify','retire','activate','abort-frozen'])
    parser.add_argument('--database-config',type=Path)
    parser.add_argument('--identity',type=Path)
    parser.add_argument('--source-public-key')
    parser.add_argument('--destination-public-key')
    parser.add_argument('--school')
    parser.add_argument('--endpoint')
    parser.add_argument('--bridge-identity-sha256',default='0'*64)
    parser.add_argument('--server-bootstrap-commitment508')
    parser.add_argument('--bridge-config',type=Path)
    parser.add_argument('--bridge-target',type=Path)
    parser.add_argument('--offer',type=Path)
    parser.add_argument('--readiness',type=Path)
    parser.add_argument('--export',dest='export_folder',type=Path)
    parser.add_argument('--assets-output',type=Path)
    parser.add_argument('--verified-receipt',type=Path)
    parser.add_argument('--retirement-receipt',type=Path)
    parser.add_argument('--transfer-id')
    parser.add_argument('--extra-dir',action='append',default=[],metavar='LABEL=ABSOLUTE_DIRECTORY')
    parser.add_argument('--output',type=Path)
    args = parser.parse_args()
    if args.action == 'init-key':
        require(args.output is not None,'OUTPUT_REQUIRED')
        print(json.dumps(create_identity508(args.output),sort_keys=True))
        return 0
    require(args.identity is not None,'PRIVATE_OPERATOR_IDENTITY_REQUIRED')
    identity = read_identity508(args.identity)
    no_database = args.action in ('verify-export',) or (args.action == 'retire' and args.output is not None and (args.output/'retirement-committed508.json').is_file())
    if not no_database:
        require(args.database_config is not None,'LOCAL_DATABASE_CONFIGURATION_REQUIRED')
    database = None if no_database else Database508(args.database_config)
    output = args.output
    if args.action == 'status':
        state = database.state()
        print(json.dumps({'ok':True,'enrolled':state is not None,'state':state['state'] if state else None,'transferId':state['transfer_id'] if state else None,'nodeMatches':state['node_id'] == identity['nodeId'] if state else None,'publicTableCount':len(database.public_tables()),'database':database.target_identity()}))
        return 0
    require(output is not None,'OUTPUT_REQUIRED')
    if args.action == 'harden-original435':
        harden_original435508(database,args.school,output)
    elif args.action == 'readiness-template':
        readiness_template508(database,args.school,args.endpoint,output)
    elif args.action == 'sign-readiness':
        require(args.readiness is not None,'COMPLETED_OWNER_READINESS_REQUIRED')
        payload = read_json(args.readiness,32*1024*1024)
        validate_readiness508(payload,args.school,args.endpoint,int(database.query('SELECT current_revision FROM schools')),device_inventory508(database))
        payload['signedUtc'] = datetime.now(timezone.utc).isoformat()
        sign_receipt(payload,identity,output)
    elif args.action == 'offer':
        create_offer508(database,identity,args.source_public_key,args.school,args.endpoint,args.bridge_identity_sha256,args.server_bootstrap_commitment508,output)
    elif args.action == 'freeze-export':
        require(args.offer is not None and args.readiness is not None,'OFFER_AND_READINESS_REQUIRED')
        extras = {}
        for item in args.extra_dir:
            require('=' in item,'EXTRA_DIRECTORY_SYNTAX')
            label,path = item.split('=',1)
            require(label not in extras and Path(path).is_absolute(),'EXTRA_DIRECTORY_DUPLICATE_OR_NOT_ABSOLUTE')
            extras[label] = Path(path)
        freeze_export508(database,identity,args.offer,args.destination_public_key,args.bridge_config,output,args.readiness,extras)
    elif args.action == 'verify-export':
        require(args.export_folder is not None,'EXPORT_DIRECTORY_REQUIRED')
        export,snapshot,assets = verify_export508(args.export_folder,args.source_public_key,identity)
        write_json_private508(output,{'ok':True,'format':FORMAT,'kind':'export-integrity-check508','transferId':export['transferId'],'databaseTableCount':len(snapshot['tables']),'externalAssetFileCount':assets['fileCount'],'sourceDatabaseFrozenClaimSigned':True,'restoredOrActivated':False})
    elif args.action == 'restore-verify':
        require(args.export_folder is not None and args.assets_output is not None,'EXPORT_AND_EMPTY_ASSET_DESTINATION_REQUIRED')
        restore_verify508(database,identity,args.export_folder,args.source_public_key,args.assets_output,output)
    elif args.action == 'retire':
        require(args.verified_receipt is not None and args.bridge_config is not None,'VERIFIED_DESTINATION_AND_SOURCE_BRIDGE_REQUIRED')
        if not output.exists():
            output.mkdir(parents=True)
            protect_private508(output)
        reject_links(output)
        committed_path = output/'retirement-committed508.json'
        if committed_path.is_file():
            committed = verify_receipt(committed_path,'retirement-committed508',identity['publicKey'])
            require(committed['verifiedReceiptSha256'] == receipt_hash(args.verified_receipt),'RETIREMENT_RECEIPT_CONFLICT')
        else:
            retire_database508(database,identity,args.verified_receipt,args.destination_public_key,committed_path)
        # The Windows SchoolService owns PostgreSQL as well as the bridge.
        # All database work has ended before this exact service is stopped.
        from bridge_relocation508 import stop_source_bridge508
        stop_path = output/'source-stop508.json'
        if not stop_path.exists():
            stop_source_bridge508(args.bridge_config,committed_path,identity,stop_path)
        final_path = output/'source-retired508.json'
        if not final_path.exists():
            finalize_retirement508(identity,committed_path,stop_path,final_path)
        else:
            final = verify_receipt(final_path,'source-retired508',identity['publicKey'])
            commit_payload = verify_receipt(committed_path,'retirement-committed508',identity['publicKey'])
            bind_equal508(final,commit_payload)
            require(final['committedReceiptSha256'] == receipt_hash(committed_path) and final['stopReceiptSha256'] == receipt_hash(stop_path),'RETIREMENT_RECEIPT_CONFLICT')
        output = final_path
    elif args.action == 'activate':
        require(args.retirement_receipt is not None,'SOURCE_RETIREMENT_RECEIPT_REQUIRED')
        activate_destination508(database,identity,args.retirement_receipt,args.source_public_key,output,args.bridge_target)
    elif args.action == 'abort-frozen':
        require(args.transfer_id is not None,'TRANSFER_ID_REQUIRED')
        write_json_private508(output,abort_frozen_source508(database,identity,args.transfer_id))
    print(json.dumps({'ok':True,'action':args.action,'output':str(output),'automaticRouteChange':False},sort_keys=True))
    return 0


if __name__ == '__main__':
    try:
        raise SystemExit(main())
    except Exception as error:
        print(json.dumps({'ok':False,'code':error.code if isinstance(error,MigrationError) else 'MIGRATION_STEP_UNCONFIRMED','errorType':type(error).__name__,'automaticSourceRollback':False,'destinationActivationAssumed':False}),file=sys.stderr)
        raise SystemExit(1)



