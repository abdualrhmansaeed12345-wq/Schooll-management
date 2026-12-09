import ast
import json
from pathlib import Path
import tempfile
import unittest

from fixtures494 import SOURCE, LEGACY, TABLES, contract, make_package, make_previous, service_fixture, instance, health, toc


class UpdatePlan494Tests(unittest.TestCase):
    def rejects(self, code, call):
        with self.assertRaises(contract.ContractError) as caught:
            call()
        self.assertEqual(caught.exception.code, code)

    def test_selected_instance_supports_another_domain_root_and_port(self):
        value = instance(name="another-school-service", port=6173, endpoint="https://other.fixture.invalid/api/sync")
        self.assertEqual(value["root"], "/opt/another-school-service")
        self.assertEqual(value["loopbackEndpoint"], "http://127.0.0.1:6173/api/sync")
        self.assertEqual(value["endpoint"], "https://other.fixture.invalid/api/sync")

    def test_dropins_are_rejected(self):
        fixture = list(service_fixture())
        fixture[3]["DropInPaths"] = "/etc/systemd/system/school-fixture.service.d/override.conf"
        self.rejects("SERVICE_OVERRIDES_OR_STALE_UNIT", lambda: contract.parse_instance(*fixture))

    def test_unloaded_unit_edit_is_rejected(self):
        fixture = list(service_fixture())
        fixture[3]["NeedDaemonReload"] = "yes"
        self.rejects("SERVICE_OVERRIDES_OR_STALE_UNIT", lambda: contract.parse_instance(*fixture))

    def test_stopped_service_is_not_silently_adopted(self):
        fixture = list(service_fixture())
        fixture[3]["ActiveState"] = "inactive"
        self.rejects("SELECTED_SERVICE_NOT_RUNNING", lambda: contract.parse_instance(*fixture))

    def test_real_process_command_must_match_literal_unit(self):
        fixture = list(service_fixture())
        fixture[4].append("--HostedInvitation489:Issue")
        self.rejects("SERVICE_COMMAND_UNSUPPORTED_OR_CHANGED", lambda: contract.parse_instance(*fixture))

    def test_service_hooks_and_env_overrides_are_not_allowed(self):
        for suffix in ("ExecStartPost=/usr/bin/true", "Environment=PGPASSWORD=unwanted", "EnvironmentFile=/etc/another/public.env"):
            fixture = list(service_fixture())
            fixture[1] = fixture[1].replace("[Install]", suffix + "\n[Install]")
            with self.subTest(suffix=suffix), self.assertRaises(contract.ContractError):
                contract.parse_instance(*fixture)

    def test_public_config_is_data_not_shell(self):
        for payload in ("$(touch /tmp/no)", "`command`", "'https://school.fixture.invalid/api/sync'", "https://a.invalid/api/sync $HOME"):
            fixture = list(service_fixture())
            fixture[2] = fixture[2].replace("https://school.fixture.invalid/api/sync", payload)
            with self.subTest(payload=payload), self.assertRaises(contract.ContractError):
                contract.parse_instance(*fixture)

    def test_second_environment_file_or_unknown_credential_field_is_rejected(self):
        fixture = list(service_fixture())
        fixture[2] += "SCHOOL_DB_CONNECTION=must-not-be-loaded\n"
        self.rejects("PUBLIC_ENV_LITERAL_ONLY", lambda: contract.parse_instance(*fixture))

    def test_unrelated_service_fragment_is_rejected(self):
        fixture = list(service_fixture())
        fixture[3]["FragmentPath"] = "/etc/systemd/system/other.service"
        self.rejects("SERVICE_FRAGMENT_UNSUPPORTED", lambda: contract.parse_instance(*fixture))

    def test_wildcard_or_external_listener_is_rejected(self):
        for host in ("0.0.0.0", "localhost", "192.0.2.3"):
            fixture = list(service_fixture())
            fixture[1] = fixture[1].replace("127.0.0.1:5088", host + ":5088")
            with self.subTest(host=host):
                self.rejects("SERVICE_LOOPBACK_BINDING_UNSUPPORTED", lambda: contract.parse_instance(*fixture))

    def test_database_password_is_parsed_but_never_returned_or_planned(self):
        value = contract.database_target('Host=127.0.0.1;Port=5432;Database=fixture_db;Username=fixture_user;Password="PRIVATE;quoted""value";SSL Mode=Disable;Maximum Pool Size=8')
        self.assertEqual(value["database"], "fixture_db")
        serialized = json.dumps(value)
        self.assertNotIn("PRIVATE", serialized)
        self.assertNotIn("password", serialized.lower())
        commands = contract.command_plan(instance(), value, "/opt/school-fixture-updates494/run/database.dump")
        self.assertNotIn("PRIVATE", json.dumps(commands))
        self.assertNotIn("password=", json.dumps(commands).lower())
        self.assertEqual(set(commands), {"backup", "verifyBackup", "stop", "start"})

    def test_duplicate_or_unsupported_database_connection_target_fails_closed(self):
        base = "Host=127.0.0.1;Port=5432;Database=fixture;Username=fixture;Password=PRIVATE;SSL Mode=Disable"
        for text in (base + ";Host=127.0.0.1", base.replace("127.0.0.1", "remote.invalid"), base.replace("SSL Mode=Disable", "SSL Mode=Require"), base + ";Options=arbitrary"):
            with self.subTest(text=text.replace("PRIVATE", "[fixture]")), self.assertRaises(contract.ContractError) as caught:
                contract.database_target(text)
            self.assertNotIn("PRIVATE", str(caught.exception))

    def test_pgpass_must_match_exact_service_database_not_wildcards(self):
        target = {"host": "127.0.0.1", "port": 5432, "database": "fixture", "username": "fixture"}
        contract.validate_pgpass("127.0.0.1:5432:fixture:fixture:synthetic\n", target)
        for text in ("*:5432:fixture:fixture:synthetic", "127.0.0.1:5432:another:fixture:synthetic", "127.0.0.1:5432:fixture:fixture:synthetic\nextra"):
            with self.subTest(text=text), self.assertRaises(contract.ContractError):
                contract.validate_pgpass(text, target)

    def test_required_health_uses_exact_types_and_endpoint(self):
        self.assertTrue(contract.validate_health(health(), instance()["endpoint"])["storageWritable"])
        changed = health()
        changed["hostedPrimary489Version"] = True
        self.rejects("HOSTED_HEALTH_CAPABILITY_MISSING", lambda: contract.validate_health(changed, instance()["endpoint"]))
        self.rejects("HOSTED_HEALTH_ENDPOINT_MISMATCH", lambda: contract.validate_health(health("https://other.invalid/api/sync"), instance()["endpoint"]))

    def test_backup_metadata_checks_hosted008_objects_and_core_tables(self):
        result = contract.validate_backup_toc(toc())
        self.assertEqual(result["requiredTableCount"], 21)
        self.assertTrue(result["hosted008TablePresent"] and result["hosted008UnspentIndexPresent"])
        self.assertFalse(result["tableColumnsOrDataRestored"])
        self.assertNotIn("TABLE public", json.dumps(result))

    def test_health_success_does_not_replace_missing008_table_check(self):
        contract.validate_health(health(), instance()["endpoint"])
        self.rejects("BACKUP_REQUIRED_SCHEMA_TABLE_MISSING", lambda: contract.validate_backup_toc(toc([x for x in TABLES if x != "native_hosted_invites489"])))

    def test_hosted_table_data_without_table_definition_is_rejected(self):
        data = toc().replace(b"TABLE public native_hosted_invites489", b"TABLE DATA public native_hosted_invites489")
        self.rejects("BACKUP_REQUIRED_SCHEMA_TABLE_MISSING", lambda: contract.validate_backup_toc(data))

    def test_missing008_index_is_rejected_before_stop(self):
        self.rejects("BACKUP_HOSTED008_INDEX_MISSING", lambda: contract.validate_backup_toc(toc(include_index=False)))

    def test_backup_toc_is_bounded_and_utf8(self):
        self.rejects("BACKUP_TOC_SIZE_INVALID", lambda: contract.validate_backup_toc(b"x" * (4 * 1024 * 1024 + 1)))
        self.rejects("BACKUP_TOC_ENCODING_INVALID", lambda: contract.validate_backup_toc(b"\xff"))

    def test_rollback_plan_preserves_old_scripts_and_marks_introduced_checks_for_removal(self):
        with tempfile.TemporaryDirectory(prefix="hosted494-plan-") as area:
            root = Path(area)
            candidate = make_package(root / "new")
            legacy = make_previous(root / "old")
            previous = contract.verify_previous(root / "old", candidate, legacy)
            plan = contract.update_plan(instance(), candidate, previous, {"public": "a", "credential": "b", "pgpass": "c", "unit": "d"})
            rows = {x["path"]: x for x in plan["supportFiles"]}
            self.assertIsNone(rows["deploy/check-https.py"]["beforeSha256"])
            self.assertIsNone(rows["deploy/verify-package.py"]["beforeSha256"])
            self.assertIsNotNone(rows["deploy/issue-invite-ubuntu.sh"]["beforeSha256"])
            self.assertIn("restore-old-support-and-remove-introduced-files", plan["rollback"])
            self.assertFalse(plan["databaseInitialization"] or plan["databaseMigration"] or plan["automaticDatabaseRestore"])
            changed = contract.update_plan(instance(), candidate, previous, {"public": "a", "credential": "CHANGED", "pgpass": "c", "unit": "d"})
            self.assertNotEqual(plan["planSha256"], changed["planSha256"])
            self.assertNotIn("CHANGED", json.dumps(changed))

    def test_receipt_failure_handler_has_no_raise_and_rollback_marks_emergency(self):
        # Structural acceptance only: no operational runner import or execution.
        tree = ast.parse((SOURCE / "update-ubuntu.py").read_text())
        save = next(x for x in ast.walk(tree) if isinstance(x, ast.FunctionDef) and x.name == "save")
        self.assertFalse(any(isinstance(x, ast.Raise) for x in ast.walk(save)))
        self.assertTrue(any(isinstance(x, ast.Return) and isinstance(x.value, ast.Constant) and x.value.value is False for x in ast.walk(save)))
        emergency_calls = [x for x in ast.walk(tree) if isinstance(x, ast.Call) and isinstance(x.func, ast.Name) and x.func.id == "step" and any(k.arg == "emergency" and isinstance(k.value, ast.Constant) and k.value.value is True for k in x.keywords)]
        self.assertEqual(len(emergency_calls), 1)
        self.assertEqual(emergency_calls[0].args[0].value, "restore-original-payload-and-service")


if __name__ == "__main__":
    unittest.main()
