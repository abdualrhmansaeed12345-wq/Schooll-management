#!/usr/bin/env python3
"""Prepare a disposable, real SyncApi/PostgreSQL first-download fixture.

The school and manager are registered through the production API. Large media
is then seeded into the existing per-record PostgreSQL schema in bounded COPY
transactions. No huge snapshot, fabricated grant, or production API override is
used. All passwords and keys are generated at runtime and written only to the
private config. The public JSONL index contains exact data-URL hashes/lengths.

Requires an empty loopback database named school724_*, initialized schemas, a
running production SyncApi, and psql. --initialize-schema applies the checked-in
SQL first. PGHOST/PGPORT/PGUSER/PGDATABASE/PGPASSWORD are ordinary psql settings.
"""
from __future__ import annotations

import argparse
import base64
import csv
import hashlib
import io
import json
import os
from pathlib import Path
import re
import secrets
import ssl
import struct
import subprocess
import time
import urllib.error
import urllib.parse
import urllib.request
import zlib

SCHOOL = "SCH-DOWNLOAD"
USER = "qa724manager"
USER_ID = "MANAGER724"
STUDENT_COUNT = 64
STAMP = "2026-12-05T00:00:00.000Z"
COLLECTION = '["studentAttachments292"]'
SOURCE = Path(__file__).resolve().parents[2]


def require(condition, message):
    if not condition:
        raise RuntimeError(message)


def literal(value):
    return "'" + str(value).replace("'", "''") + "'"


def png724():
    """A valid, distinct 128x128 RGB PNG, about 48 KiB before base64."""
    width = 128
    rgb = secrets.token_bytes(width * width * 3)
    pixels = b"".join(b"\x00" + rgb[start:start + width * 3]
                      for start in range(0, len(rgb), width * 3))

    def chunk(kind, body):
        return struct.pack(">I", len(body)) + kind + body + struct.pack(">I", zlib.crc32(kind + body) & 0xffffffff)

    return (b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", struct.pack(">IIBBBBB", width, width, 8, 2, 0, 0, 0))
            + chunk(b"IDAT", zlib.compress(pixels, 1)) + chunk(b"IEND", b""))


def attachment724(index):
    student = "S724-" + str(index % STUDENT_COUNT).zfill(3)
    row_id = "ATT724-" + str(index).zfill(6)
    binary = png724()
    body = "data:image/png;base64," + base64.b64encode(binary).decode("ascii")
    filename = "synthetic-" + str(index).zfill(6) + ".png"
    row = dict(id=row_id, studentId=student, classId="C724", yearId="Y724",
               typeId="other", typeLabel="مستند آخر", ownerType="student", ownerId=student,
               logicalKey="|".join([student, "other", "student", student, "", "", row_id]),
               originalName=filename, fileName=filename, mime="image/png", size=len(binary),
               data=body, version=1, current=True, status="approved", uploadedAt=STAMP,
               uploadedBy=USER_ID, active=True, attachmentVersion=292)
    index_row = dict(rowId=row_id, studentId=student, sha256=hashlib.sha256(body.encode()).hexdigest(),
                     bytes=len(body), binaryBytes=len(binary))
    return row, index_row


def small_school724(password, salt):
    digest = "PBKDF2-SHA256$100000$" + hashlib.pbkdf2_hmac("sha256", password.encode(), salt.encode(), 100000).hex()
    user = dict(id=USER_ID, username=USER, name="Synthetic manager 724", role="admin", isFullAdmin=True,
                active=True, passwordSalt=salt, passwordHash=digest, passwordAlgorithm="pbkdf2-sha256",
                passwordChangedAt=STAMP, mustChangePassword=False, forcePasswordChange=False)
    pupils = [dict(id="S724-" + str(i).zfill(3), name="Synthetic Pupil 724 " + str(i).zfill(3),
                   fullName="Synthetic Pupil 724 " + str(i).zfill(3), studentNo="QA724-" + str(i).zfill(3),
                   classId="C724", yearId="Y724", gender="ذكر", active=True, status="active")
              for i in range(STUDENT_COUNT)]
    return dict(settings=dict(schoolCode=SCHOOL, schoolName="Synthetic school 724", schoolType="private",
                              academicYearId="Y724", financialYearId="FY724", baseCurrency="YER",
                              firstRunSetupRequired=False, firstRunSchoolSetupCompleted=True,
                              schoolProfile=dict(name="Synthetic school 724", schoolName="Synthetic school 724",
                                                 configured=True, configuredAt=STAMP)),
                users=[user], students=pupils,
                years=[dict(id="Y724", name="2026 / 2027", start="2026-08-01", end="2027-07-31",
                            financialYearId="FY724", active=True, status="active")],
                financialYears=[dict(id="FY724", name="2026 / 2027", start="2026-01-01", end="2027-12-31",
                                     active=True, status="active")],
                classes=[dict(id="C724", name="Synthetic class 724", yearId="Y724", active=True)],
                enrollments=[dict(id="E724-" + str(i).zfill(3), studentId=pupil["id"], classId="C724", yearId="Y724", active=True)
                             for i, pupil in enumerate(pupils)],
                studentAttachments292=[], v12=dict(operationLedger=[]))


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--endpoint", required=True, help="Loopback real SyncApi URL, e.g. http://127.0.0.1:7463/api/sync")
    parser.add_argument("--device-endpoint", required=True, help="Exact emulator HTTPS URL; school724.test supports the normal hosted-profile UI")
    parser.add_argument("--output", required=True, type=Path)
    parser.add_argument("--psql", default="psql")
    parser.add_argument("--rows", type=int, default=16640)
    parser.add_argument("--batch-rows", type=int, default=64)
    parser.add_argument("--minimum-body-bytes", type=int, default=1024 ** 3)
    parser.add_argument("--initialize-schema", action="store_true")
    parser.add_argument("--ca-file")
    args = parser.parse_args()
    api_uri, device_uri = urllib.parse.urlsplit(args.endpoint), urllib.parse.urlsplit(args.device_endpoint)
    require(api_uri.hostname in ("127.0.0.1", "localhost") and api_uri.scheme in ("http", "https")
            and api_uri.path == "/api/sync" and not (api_uri.username or api_uri.password or api_uri.query or api_uri.fragment),
            "The seed API must be an explicit loopback /api/sync endpoint.")
    require(device_uri.scheme == "https" and device_uri.hostname in ("school724.test", "10.0.2.2", "127.0.0.1", "localhost")
            and device_uri.path == "/api/sync" and not (device_uri.username or device_uri.password or device_uri.query or device_uri.fragment),
            "The device fixture must use its local HTTPS endpoint with normal certificate verification.")
    database = os.environ.get("PGDATABASE", "")
    require(os.environ.get("PGHOST") in ("127.0.0.1", "localhost") and re.fullmatch(r"school724_[a-z0-9_]+", database),
            "Set PGHOST to loopback and PGDATABASE to a disposable school724_* database.")
    require(1 <= args.rows <= 81920 and 1 <= args.batch_rows <= 128 and args.minimum_body_bytes >= 0,
            "Invalid bounded fixture size.")
    area = args.output.resolve()
    area.mkdir(parents=True, exist_ok=True, mode=0o700)
    os.chmod(area, 0o700)
    for filename in ("private-config.json", "attachments-sha256.jsonl", "seed-proof.json"):
        require(not (area / filename).exists(), "The fixture output already contains a prior run.")
    psql = [args.psql, "-X", "-q", "-A", "-t", "-v", "ON_ERROR_STOP=1"]

    def sql(statement):
        result = subprocess.run(psql, input=statement, text=True, capture_output=True, timeout=180)
        if result.returncode:
            path = area / "private-postgres-error.log"
            path.write_text(result.stderr, encoding="utf-8")
            os.chmod(path, 0o600)
            raise RuntimeError("The bounded PostgreSQL fixture command failed; see its private error log.")
        return result.stdout.strip()

    require(sql("SELECT current_database();") == database, "The selected PostgreSQL database changed.")
    if sql("SELECT to_regclass('public.schools') IS NOT NULL;") == "t":
        require(sql("SELECT count(*) FROM schools;") == "0", "The fixture refuses to modify a database containing schools.")
    if args.initialize_schema:
        server_source = SOURCE / "ServerV2/SchoolManagement.SyncApi"
        for folder in ("Sql", "HostedSql"):
            for script in sorted((server_source / folder).glob("*.sql")):
                sql(script.read_text(encoding="utf-8-sig"))
    require(sql("SELECT count(*) FROM schools;") == "0", "A fresh empty school database is required.")
    tls = ssl.create_default_context(cafile=args.ca_file)

    def api(body):
        request = urllib.request.Request(args.endpoint, json.dumps(body, separators=(",", ":")).encode(),
                                         {"Content-Type": "application/json"})
        try:
            with urllib.request.urlopen(request, context=tls, timeout=85) as response:
                answer, status = json.load(response), response.status
        except urllib.error.HTTPError as response:
            answer, status = json.load(response), response.code
        require(status == 200 and answer.get("ok") is True,
                "Production API rejected " + body["action"] + ": " + str(status) + " / " + str(answer.get("code", "unknown")))
        return answer

    api(dict(action="health"))
    password, security = "Qa724" + secrets.token_hex(20), "SK724-" + secrets.token_urlsafe(24)
    snapshot = small_school724(password, secrets.token_hex(16))
    registered = api(dict(action="register_school", schoolId=SCHOOL, schoolName="Synthetic school 724",
                          username=USER, password=password, token=security,
                          installationId="synthetic-registration724-" + secrets.token_hex(8), database=snapshot))
    require(registered.get("roundtripVerified") is True and registered.get("alreadyRegistered") is False,
            "The production registration did not prove a fresh data roundtrip.")
    require(sql("SELECT document_storage_version FROM schools WHERE id=" + literal(SCHOOL) + ";") == "1",
            "Production registration did not create per-record storage.")
    require(sql("SELECT record_count FROM school_collections WHERE school_id=" + literal(SCHOOL)
                + " AND collection_path=" + literal(COLLECTION) + ";") == "0", "Attachment seed collection is not empty.")

    index_path = area / "attachments-sha256.jsonl"
    body_bytes, binary_bytes, row_bytes = 0, 0, 0
    started = time.monotonic()
    with index_path.open("x", encoding="utf-8") as index_file:
        for start in range(0, args.rows, args.batch_rows):
            page = io.StringIO()
            writer = csv.writer(page, lineterminator="\n")
            indexes, added = [], 0
            end = min(args.rows, start + args.batch_rows)
            for i in range(start, end):
                row, record = attachment724(i)
                payload = json.dumps(row, ensure_ascii=True, separators=(",", ":"))
                length = len(payload.encode())
                writer.writerow([SCHOOL, COLLECTION, i, row["id"], "Y724", row["studentId"], "C724", payload, length])
                indexes.append(record)
                body_bytes += record["bytes"]
                binary_bytes += record["binaryBytes"]
                added += length
            command = ("BEGIN; SELECT id FROM schools WHERE id=" + literal(SCHOOL) + " FOR UPDATE;\n"
                       "COPY school_records(school_id,collection_path,position,entity_id,year_id,student_id,class_id,payload,export_budget_bytes) FROM STDIN WITH (FORMAT csv);\n"
                       + page.getvalue() + "\\.\nUPDATE school_collections SET next_position=" + str(end)
                       + ",record_count=" + str(end) + ",export_budget_bytes=export_budget_bytes+" + str(added)
                       + " WHERE school_id=" + literal(SCHOOL) + " AND collection_path=" + literal(COLLECTION)
                       + "; UPDATE schools SET current_revision=current_revision+1,updated_at=now() WHERE id="
                       + literal(SCHOOL) + "; COMMIT;\n")
            sql(command)
            row_bytes += added
            for record in indexes:
                index_file.write(json.dumps(record, separators=(",", ":")) + "\n")
            if end % 1024 == 0 or end == args.rows:
                print(json.dumps(dict(seed724="committed", rows=end, attachmentUtf8Bytes=body_bytes)), flush=True)
    require(body_bytes > args.minimum_body_bytes, "The real attachment strings do not exceed the requested size gate.")
    actual = json.loads(sql("SELECT json_build_object('rows',count(*),'bodyBytes',sum(octet_length(payload->>'data')),'rowBudget',sum(export_budget_bytes))::text FROM school_records WHERE school_id="
                            + literal(SCHOOL) + " AND collection_path=" + literal(COLLECTION) + ";"))
    require(actual == dict(rows=args.rows, bodyBytes=body_bytes, rowBudget=row_bytes), "PostgreSQL counts/byte lengths do not match the committed input.")

    probe = "synthetic-probe724-" + secrets.token_hex(8)
    login = dict(action="account_login", schoolId=SCHOOL, username=USER, password=password,
                 installationId=probe, deviceId=probe, passwordOnlyLogin461Version=1,
                 managerCredential375Version=1, managerFirstDeviceKey499Version=1, pagedBootstrap373Version=1)
    challenge = api(login)
    require(challenge.get("access") == "admin-account-only" and challenge.get("syncAuthorized") is False
            and not challenge.get("managerCredential375"), "The real first manager request skipped its required key challenge.")
    authorization = api({**login, "token": security, "verifySchoolKey425": True, "authorizationOnly": True})
    grant = authorization.get("managerCredential375", "")
    require(authorization.get("authorizationOnly") is True and authorization.get("adminKeyVerified") is True
            and re.fullmatch(r"MG375-[a-f0-9]{64}", grant), "The production key challenge did not issue its manager grant.")
    authorized = {**login, "managerCredential375": grant}
    manifest = api(authorized)
    require(manifest.get("scoped") is False and manifest.get("syncAuthorized") is True
            and "pagedBootstrap" in manifest and "database" not in manifest, "The large school did not use its real paged response.")
    collection = next((item for item in manifest["pagedBootstrap"]["collections"] if item["path"] == ["studentAttachments292"]), None)
    require(collection is not None and collection["count"] == args.rows, "The manifest lost attachment records.")
    revision = manifest["revision"]
    page = api({**authorized, "action": "admin_bootstrap_page", "expectedRevision": revision,
                "path": ["studentAttachments292"], "afterPosition": -1})
    require(page.get("records") and page.get("revision") == revision
            and page.get("hasMore") == (len(page["records"]) < args.rows),
            "The real attachment page is missing or not bounded.")
    for record in page["records"]:
        require(hashlib.sha256(record["json"].encode()).hexdigest() == record["sha256"], "The server's actual record hash differs from its wire body.")
    first_page_row = json.loads(page["records"][0]["json"])
    first_index = json.loads(index_path.open(encoding="utf-8").readline())
    require(first_page_row["id"] == first_index["rowId"] and hashlib.sha256(first_page_row["data"].encode()).hexdigest() == first_index["sha256"],
            "The first downloaded body differs from its independent input checksum.")
    checked = api({**authorized, "action": "admin_bootstrap_check", "expectedRevision": revision})
    require(checked.get("revision") == revision and checked.get("bootstrapComplete") is True, "The final server revision check failed.")
    # This probe verifies the real protocol and first page. The Android gate
    # must download EVERY page and independently compare the whole hash index.
    card = dict(v=1, e=args.device_endpoint, s=SCHOOL, n="Synthetic school 724", u=USER)
    if device_uri.hostname == "school724.test":
        card["hp"] = 1  # Existing native hosted connection verification, not a pin or a signed publisher route.
    config = dict(schoolId=SCHOOL, username=USER, password=password, securityCode=security, endpoint=args.device_endpoint,
                  connectionCode="SCH1." + base64.urlsafe_b64encode(json.dumps(card, separators=(",", ":")).encode()).decode().rstrip("="),
                  rows=args.rows, studentId=snapshot["students"][0]["id"], studentName=snapshot["students"][0]["name"],
                  attachmentIndex=str(index_path), firstAttachment=first_index)
    private_path = area / "private-config.json"
    with private_path.open("x", encoding="utf-8") as target:
        os.chmod(private_path, 0o600)
        json.dump(config, target, indent=2)
        target.write("\n")
    proof = dict(version=1, syntheticOnly=True, registrationRoundtrip=True, productionManagerChallenge=True,
                 productionManagerGrant=True, managerGrantFabricated=False, serverRows=args.rows,
                 attachmentUtf8Bytes=body_bytes, attachmentBinaryBytes=binary_bytes, rowExportBudget=row_bytes,
                 postgresSnapshotBytes=int(sql("SELECT octet_length(snapshot::text) FROM schools WHERE id=" + literal(SCHOOL) + ";")),
                 metadataBytes=int(sql("SELECT octet_length(metadata::text) FROM school_documents WHERE school_id=" + literal(SCHOOL) + ";")),
                 revision=revision, firstPageRows=len(page["records"]), firstPageHashesVerified=True,
                 fullDownloadVerified=False, studentId=config["studentId"], studentName=config["studentName"],
                 attachmentIndexSha256=hashlib.sha256(index_path.read_bytes()).hexdigest(), elapsedSeconds=round(time.monotonic()-started, 2))
    (area / "seed-proof.json").write_text(json.dumps(proof, indent=2) + "\n", encoding="utf-8")
    print(json.dumps(proof), flush=True)


if __name__ == "__main__":
    main()
