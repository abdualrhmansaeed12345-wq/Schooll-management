#!/usr/bin/env python3
"""Build/test the exact Linux server and reuse the existing guarded updater.

Only disposable GitHub-hosted test processes are started. No deployment, service
installation, school credential or production database is used by this builder.
"""
from __future__ import annotations

import hashlib
import importlib.util
import json
import os
from pathlib import Path
import re
import shutil
import subprocess
import sys
import time
import zipfile

from verify_inputs import ROOT, read_inputs

SOURCE_ROOT = ROOT / 'source-673/SchoolManagement-673-Source'


def sha(path):
    with Path(path).open('rb') as stream:
        return hashlib.file_digest(stream, 'sha256').hexdigest()


def inventory(root):
    return {path.relative_to(root).as_posix(): sha(path)
            for path in sorted(root.rglob('*')) if path.is_file()}


def combine_http_fixtures730(admin_path, business_path, destination):
    """Retain the existing account suite and all original business operations."""
    admin = json.loads(Path(admin_path).read_text(encoding='utf-8'))
    business = json.loads(Path(business_path).read_text(encoding='utf-8'))
    for fixture in (admin, business):
        if (fixture.get('format') != 'synthetic-registration-native510'
                or fixture.get('syntheticOnly') is not True or not isinstance(fixture.get('cases'), list)):
            raise ValueError('Only the existing synthetic HTTP fixture format is accepted.')
    if not isinstance(admin.get('admin720'), dict) or not admin['admin720'].get('transactions'):
        raise ValueError('The original administrator HTTP suite is missing.')
    cases = admin['cases'] + business['cases']
    if (not cases or any(not isinstance(case, dict) or not isinstance(case.get('name'), str)
                         or not case['name'] or type(case.get('accepted')) is not bool
                         or not isinstance(case.get('input'), dict)
                         or not case['input'].get('changes') for case in cases)
            or len({case['name'] for case in cases}) != len(cases)
            or not any(case['accepted'] for case in cases) or not any(not case['accepted'] for case in cases)):
        raise ValueError('The HTTP gate requires distinct executable positive and negative business cases.')
    combined = {**business, **admin, 'cases': cases}
    Path(destination).write_text(json.dumps(combined, ensure_ascii=False) + '\n', encoding='utf-8')
    return {'adminFixtureSha256': sha(admin_path), 'businessFixtureSha256': sha(business_path),
            'combinedFixtureSha256': sha(destination), 'businessCases': len(cases),
            'acceptedCases': sum(case['accepted'] for case in cases),
            'rejectedCases': sum(not case['accepted'] for case in cases),
            'originalOperationsUnchanged': True}


def verify_business_http730(report, fixture_path):
    """An account-only report cannot stand in for the operation acceptance gate."""
    cases = json.loads(Path(fixture_path).read_text(encoding='utf-8'))['cases']
    if not cases or not any(case['accepted'] for case in cases) or not any(not case['accepted'] for case in cases):
        raise ValueError('The HTTP operation proof lacks positive or negative business cases.')
    passed = {row.get('name') for row in report.get('checks', []) if row.get('passed') is True}
    originals = {row.get('name') for row in report.get('operationProofs', [])
                 if row.get('retryNoDuplicate') is True and row.get('operationIds') and row.get('payloadHashes')}
    for case in cases:
        name = 'CURRENT ' + case['name']
        required = ((' real Applied ACK', ' hash-bound durable Applied receipts',
                     ' exact retry does not duplicate', ' second device obtains committed revision',
                     ' exact durable operation count') if case['accepted'] else
                    (' typed rejection has no ACK', ' rejection keeps revision unchanged',
                     ' exact Failed receipt', ' rejected original remains readable with zero revision'))
        if any(name + suffix not in passed for suffix in required) or case['accepted'] and name not in originals:
            raise ValueError('The published server did not complete the original HTTP operation checks: ' + case['name'])
    return {'businessCasesVerified': len(cases), 'sameOriginalRetryVerified': True,
            'hashBoundReceiptsVerified': True, 'rejectedOperationsUnacknowledged': True,
            'secondDeviceCommittedDataVerified': True}


def sanitized_http_exception730(line):
    """Keep exception text/stack frames, never fixture credentials or bodies."""
    line = re.sub(r'[\[{].*', '[structured value redacted]', line)
    for secret in ('Synthetic508Password9', 'AnotherSynthetic720Password', 'synthetic-salt-508-only',
                   'synthetic-school-token-508-only', 'synthetic-registration510-bootstrap-only'):
        line = line.replace(secret, '[redacted]')
    line = re.sub(r'(?i)\b(?:Bearer|Basic)\s+\S+', '[authorization redacted]', line)
    line = re.sub(r'(?i)\b(?:Host|Server|Data Source)\s*=.*', '[connection string redacted]', line)
    line = re.sub(r'(?i)\b(?:password|pwd|username|token|secret|authorization)\s*[:=]\s*[^;,\s)]+',
                  '[credential redacted]', line)
    line = re.sub(r'\beyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\b', '[jwt redacted]', line)
    line = re.sub(r'"(?:\\.|[^"\\])*"|\x27(?:\\.|[^\x27\\])*\x27', '[quoted value redacted]', line)
    return line[:600]


def retain_http_failure730(http_area, proof):
    """Retain bounded exception evidence from this owned synthetic API only."""
    http_area, proof = Path(http_area), Path(proof)
    evidence = {'format': 1, 'syntheticOnly': True, 'requestBodiesRetained': False, 'serverLogs': []}
    report_path = http_area / 'HTTP_REGISTRATION510.json'
    try:
        if not report_path.is_file() or report_path.is_symlink() or report_path.stat().st_size > 1024 * 1024:
            raise ValueError('Missing or oversized owned HTTP report')
        result = json.loads(report_path.read_text(encoding='utf-8'))
        if result.get('syntheticOnly') is not True:
            raise ValueError('Non-synthetic HTTP report')
        work = Path(result['workDirectory'])
        if work.is_symlink() or work.resolve().parent != http_area.resolve() or not work.name.startswith('synthetic-registration510-'):
            raise ValueError('Foreign HTTP work directory')
        evidence['processesStopped'] = result.get('processesStopped') is True
        evidence['checksPassed'] = result.get('passed')
        evidence['failedChecks'] = [sanitized_http_exception730(str(row.get('name', '')))[:200]
                                    for row in result.get('failures', [])[:20]]
        for name in ('registration510.log', 'registration510-baseline509.log'):
            path = work / name
            if not path.is_file() or path.is_symlink():
                continue
            length = path.stat().st_size
            with path.open('rb') as stream:
                stream.seek(max(0, length - 128 * 1024))
                tail = stream.read(128 * 1024).decode('utf-8', errors='replace')
            lines = []
            for line in tail.splitlines():
                text = line.strip()
                if (re.match(r'^(?:--->\s*)?(?:[\w]+\.)*[\w]*(?:Exception|Error)(?::|\s*\()', text)
                        or re.match(r'^at [\w.<]', text)):
                    lines.append(sanitized_http_exception730(text))
            evidence['serverLogs'].append({'file': name, 'totalBytes': length,
                                            'tailLimitBytes': 128 * 1024, 'exceptionLines': lines[-40:]})
    except (OSError, ValueError, KeyError, TypeError) as error:
        evidence['diagnosticErrorType'] = type(error).__name__
    target = proof / 'HTTP_FAILURE730.json'
    target.write_text(json.dumps(evidence, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')
    print(json.dumps({'httpFailureEvidence730': evidence}, ensure_ascii=True), flush=True)
    return {'file': target.name, 'sha256': sha(target),
            'exceptionEvidenceFound': any(row['exceptionLines'] for row in evidence['serverLogs'])}


def replace_exact(text, old, new, count=1):
    if text.count(old) != count:
        raise ValueError('The existing packaging contract changed; review this adapter before building.')
    return text.replace(old, new)


def prepare_packager(destination, code, version):
    """Extend only the known release metadata in an isolated tooling copy.

    The committed 676/723 packager remains unchanged. Its extraction checks,
    Hosted535 deployment/backup/migration code and corruption tests all run.
    Every textual edit has an exact match-count guard and is reported.
    """
    if (code, version) not in ((725, '13.10.533'), (730, '13.10.538'), (731, '13.10.539'), (732, '13.10.540'), (734, '13.10.542'), (735, '13.10.543'), (736, '13.10.544'), (737, '13.10.545'), (739, '13.10.547'), (740, '13.10.548'), (741, '13.10.549'), (748, '13.10.556'), (754, '13.10.562'), (755, '13.10.563'), (756, '13.10.564'), (757, '13.10.565'), (758, '13.10.566'), (759, '13.10.567'), (760, '13.10.568'), (761, '13.10.569'), (762, '13.10.570'), (763, '13.10.571'), (764, '13.10.572'), (765, '13.10.573'), (766, '13.10.574'), (767, '13.10.575'), (768, '13.10.576')):
        raise ValueError('Unreviewed server package release.')
    original = SOURCE_ROOT / 'tools/update676'
    source = original / 'package_hosted676.py'
    text = source.read_text(encoding='utf-8')
    text = replace_exact(text, "'720','723')", "'720','723','725','730','731','732','734','735','736','737','739','740','741','748','754','755','756','757','758','759','760','761','762','763','764','765','766','767','768')", 7)
    text = replace_exact(text, "'723':'13.10.531'", "'723':'13.10.531','725':'13.10.533','730':'13.10.538','731':'13.10.539','732':'13.10.540','734':'13.10.542','735':'13.10.543','736':'13.10.544','737':'13.10.545','739':'13.10.547','740':'13.10.548','741':'13.10.549','748':'13.10.556','754':'13.10.562','755':'13.10.563','756':'13.10.564','757':'13.10.565','758':'13.10.566','759':'13.10.567','760':'13.10.568','761':'13.10.569','762':'13.10.570','763':'13.10.571','764':'13.10.572','765':'13.10.573','766':'13.10.574','767':'13.10.575','768':'13.10.576'")
    text = replace_exact(text, "if RELEASE == '723': prior.append('720')",
                         "if RELEASE in ('723','725','730','731','732','734'): prior.append('720')\n"
                         "                    if RELEASE in ('725','730','731','732','734'): prior.append('723')\n"
                         "                    if RELEASE in ('730','731','732','734'): prior.append('725')\n"
                         "                    if RELEASE in ('731','732','734'): prior.append('730')\n"
                         "                    if RELEASE in ('732','734'): prior.append('731')\n"
                         "                    if RELEASE == '734': prior.append('732')\n"
                         "                    if RELEASE == '735': prior.extend(['720','723','725','730','731','732','734'])\n"
                         "                    if RELEASE == '736': prior.extend(['720','723','725','730','731','732','734','735'])\n"
                         "                    if RELEASE == '737': prior.extend(['720','723','725','730','731','732','734','735','736'])\n"
                         "                    if RELEASE == '739': prior.extend(['720','723','725','730','731','732','734','735','736','737'])\n"
                         "                    if RELEASE == '740': prior.extend(['720','723','725','730','731','732','734','735','736','737','739'])\n"
                         "                    if RELEASE == '741': prior.extend(['720','723','725','730','731','732','734','735','736','737','739','740'])\n"
                         "                    if RELEASE == '748': prior.extend(['720','723','725','730','731','732','734','735','736','737','739','740','741'])\n"
                         "                    if RELEASE == '754': prior.extend(['720','723','725','730','731','732','734','735','736','737','739','740','741','748'])\n"
                         "                    if RELEASE == '755': prior.extend(['720','723','725','730','731','732','734','735','736','737','739','740','741','748','754'])\n"
                         "                    if RELEASE == '756': prior.extend(['720','723','725','730','731','732','734','735','736','737','739','740','741','748','754','755'])\n"
                         "                    if RELEASE == '757': prior.extend(['720','723','725','730','731','732','734','735','736','737','739','740','741','748','754','755','756'])\n"
                         "                    if RELEASE == '758': prior.extend(['720','723','725','730','731','732','734','735','736','737','739','740','741','748','754','755','756','757'])\n"
                         "                    if RELEASE == '759': prior.extend(['720','723','725','730','731','732','734','735','736','737','739','740','741','748','754','755','756','757','758'])\n"
                         "                    if RELEASE == '760': prior.extend(['720','723','725','730','731','732','734','735','736','737','739','740','741','748','754','755','756','757','758','759'])\n"
                         "                    if RELEASE == '761': prior.extend(['720','723','725','730','731','732','734','735','736','737','739','740','741','748','754','755','756','757','758','759','760'])\n"
                         "                    if RELEASE == '762': prior.extend(['720','723','725','730','731','732','734','735','736','737','739','740','741','748','754','755','756','757','758','759','760','761'])\n"
                         "                    if RELEASE == '763': prior.extend(['720','723','725','730','731','732','734','735','736','737','739','740','741','748','754','755','756','757','758','759','760','761','762'])\n"
                         "                    if RELEASE == '764': prior.extend(['720','723','725','730','731','732','734','735','736','737','739','740','741','748','754','755','756','757','758','759','760','761','762','763'])\n"
                         "                    if RELEASE == '765': prior.extend(['720','723','725','730','731','732','734','735','736','737','739','740','741','748','754','755','756','757','758','759','760','761','762','763','764'])\n"
                         "                    if RELEASE == '766': prior.extend(['720','723','725','730','731','732','734','735','736','737','739','740','741','748','754','755','756','757','758','759','760','761','762','763','764','765'])\n"
                         "                    if RELEASE == '767': prior.extend(['720','723','725','730','731','732','734','735','736','737','739','740','741','748','754','755','756','757','758','759','760','761','762','763','764','765','766'])\n"
                         "                    if RELEASE == '768': prior.extend(['720','723','725','730','731','732','734','735','736','737','739','740','741','748','754','755','756','757','758','759','760','761','762','763','764','765','766','767'])")
    text = replace_exact(text,
        'هذا الفحص يثبت سلامة التجميع فقط؛ نتائج التثبيت والترقية وsystemd وHTTPS موثقة في ملفات HOSTED المرفقة بالإصدار. لم يُجرَ نشر على مدرسة فعلية. لا تتجاوز رفض التحقق.',
        'تقرير SYNC725_BUILD.json المرفق يحدد نتائج البناء وHTTP وPostgreSQL الفعلية. لم يُختبر تثبيت systemd أو HTTPS أو ترقية مثيل قائم بهذه البوابة، ولم يُنشر على مدرسة فعلية. لا تتجاوز رفض التحقق.')
    compile(text, str(source), 'exec')
    destination.mkdir()
    target = destination / source.name
    target.write_text(text, encoding='utf-8')
    helper = original / 'recovery_schema676.py'
    shutil.copyfile(helper, destination / helper.name)
    template = original / 'school-sync-723.sh.in'
    launcher = replace_exact(template.read_text(encoding='utf-8'), 'SchoolManagement.SyncApi-723-linux-x64',
                             f'SchoolManagement.SyncApi-{code}-linux-x64')
    (destination / f'school-sync-{code}.sh.in').write_text(launcher, encoding='utf-8')
    return target, {
        'originalPackagerSha256': sha(source), 'adaptedPackagerSha256': sha(target),
        'unchangedRecoveryHelperSha256': sha(helper),
        'originalLauncherTemplateSha256': sha(template),
        'adaptations': [f'add reviewed release{code} and version{version}',
                        f'retain all existing prior-release gates for{code}',
                        f'name the same checksum-pinned launcher for{code}',
                        'state the actual deployment-validation limits'],
        'applicationOrServerSourceModified': False,
    }


def main():
    config, commit = read_inputs()
    code, version = config['versionCode'], config['versionName']
    if (code, version) not in ((725, '13.10.533'), (730, '13.10.538'), (731, '13.10.539'), (732, '13.10.540'), (734, '13.10.542'), (735, '13.10.543'), (736, '13.10.544'), (737, '13.10.545'), (739, '13.10.547'), (740, '13.10.548'), (741, '13.10.549'), (748, '13.10.556'), (754, '13.10.562'), (755, '13.10.563'), (756, '13.10.564'), (757, '13.10.565'), (758, '13.10.566'), (759, '13.10.567'), (760, '13.10.568'), (761, '13.10.569'), (762, '13.10.570'), (763, '13.10.571'), (764, '13.10.572'), (765, '13.10.573'), (766, '13.10.574'), (767, '13.10.575'), (768, '13.10.576')):
        raise ValueError('Review the packaging adapter for this unapproved release.')
    if sys.platform != 'linux' or os.environ.get('GITHUB_ACTIONS') != 'true' or os.environ.get('RUNNER_ENVIRONMENT') != 'github-hosted':
        raise ValueError('This build gate runs only on a disposable GitHub-hosted Linux runner.')
    if os.geteuid() == 0:
        raise ValueError('The isolated PostgreSQL fixture must run as the normal runner user.')
    app = ROOT / config['applicationPath']
    # The application pin is checked above; packaging inputs are also committed.
    for relative in ('tools/update676/package_hosted676.py', 'tools/update676/recovery_schema676.py',
                     'tools/update676/school-sync-723.sh.in'):
        path = SOURCE_ROOT / relative
        committed = subprocess.check_output(['git', '-C', str(ROOT), 'show',
                                             'HEAD:' + path.relative_to(ROOT).as_posix()])
        if path.read_bytes() != committed:
            raise ValueError('Uncommitted packaging input: ' + relative)
    area = Path(os.environ['RUNNER_TEMP']) / 'school725-sync'
    area.mkdir(exist_ok=False)
    proof, delivery = area / 'proof', area / 'delivery'
    proof.mkdir()
    delivery.mkdir()
    checks = []
    report = {'format': 1, 'repository': config['repository'], 'sourceCommit': commit,
              'applicationTree': config['applicationTree'], 'release': code, 'version': version,
              'buildRun': os.environ['GITHUB_RUN_ID'], 'runtimeIdentifier': 'linux-x64',
              'selfContained': True, 'includeHostedProvisioning489': True, 'completed': False,
              'checks': checks, 'productionReady': False, 'productionDeployed': False,
              'actualSystemdInstallTested': False, 'actualSystemdUpgradeTested': False,
              'httpsProvisioningTested': False, 'liveSchoolTouched': False,
              'largeAndroidSchoolVerified': False}

    def run(name, command, cwd=app, env=None, timeout=1200):
        print('RUN ' + name, flush=True)
        started = time.monotonic()
        log = proof / (name + '.log')
        with log.open('wb') as output:
            result = subprocess.run(list(map(str, command)), cwd=cwd, env=env, stdout=output,
                                    stderr=subprocess.STDOUT, timeout=timeout)
        checks.append({'name': name, 'exitCode': result.returncode, 'passed': result.returncode == 0,
                       'elapsedSeconds': round(time.monotonic() - started, 3)})
        if result.returncode:
            print(log.read_text(errors='replace', encoding='utf-8')[-6000:], flush=True)
            raise RuntimeError(name + ' failed with exit code ' + str(result.returncode))

    try:
        run('generated-rules', ['node', 'Tools/LocalValidation512/generate.cjs', '--check'])
        if code == 737:
            run('source737-gate', [sys.executable, '-B', ROOT / '.github/school737/run-source-gate.py',
                '--reports', proof / 'source737'], cwd=ROOT)
        run('admin720-regression', ['node', '--test', 'Tests/Admin720/accounts.test.cjs'])
        runtime = area / 'runtime'
        run('publish-linux-server', ['dotnet', 'publish', 'ServerV2/SchoolManagement.SyncApi/SchoolManagement.SyncApi.csproj',
            '-c', 'Release', '-r', 'linux-x64', '--self-contained', 'true', '-p:UseAppHost=true',
            '-p:IncludeHostedProvisioning489=true', '-p:Version=' + config['versionName'],
            '-p:InformationalVersion=' + config['versionName'] + '+' + commit,
            '-p:IncludeSourceRevisionInInformationalVersion=false', '-o', runtime])
        runtime_before = inventory(runtime)
        deps = json.loads((runtime / 'SchoolManagement.SyncApi.deps.json').read_text(encoding='utf-8'))
        if 'SchoolManagement.SyncApi/' + config['versionName'] not in deps['libraries']:
            raise ValueError('Published dependency metadata has an unexpected server version.')
        admin_fixtures = area / 'admin725.json'
        business_fixtures = area / 'business730.json'
        fixtures = area / 'sync730.json'
        run('http-fixture', ['node', 'Tests/Admin720/http-fixture.cjs', admin_fixtures])
        run('http-business-fixture', ['node', 'Tests/RegistrationSync510/cases.cjs', business_fixtures])
        fixture_proof = combine_http_fixtures730(admin_fixtures, business_fixtures, fixtures)
        (proof / 'HTTP_FIXTURES730.json').write_text(json.dumps(fixture_proof, indent=2) + '\n', encoding='utf-8')
        report['httpFixtures730'] = fixture_proof
        pg_candidates = [path for path in Path('/usr/lib/postgresql').glob('*')
                         if path.name.isdigit() and all((path / 'bin' / name).is_file()
                             for name in ('initdb', 'postgres', 'psql'))]
        if not pg_candidates:
            raise ValueError('The runner needs PostgreSQL binaries for the isolated HTTP acceptance gate.')
        pg = max(pg_candidates, key=lambda path: int(path.name))
        http_area = area / 'http-private-fixture'
        try:
            run('real-http-postgresql', [sys.executable, 'Tests/RegistrationSync510/http510.py',
                '--pg-bin', pg / 'bin', '--pg-lib', pg / 'lib', '--server', runtime / 'SchoolManagement.SyncApi',
                '--source', app / 'ServerV2/SchoolManagement.SyncApi', '--cases', fixtures, '--output', http_area] + (['--verify-receipt764'] if code in (764, 765, 766, 767, 768) else []))
        except (RuntimeError, subprocess.TimeoutExpired):
            report['httpFailureEvidence730'] = retain_http_failure730(http_area, proof)
            raise
        if code in (764, 765, 766, 767, 768):
            result764=json.loads((http_area/'RECEIPT764.json').read_text(encoding='utf-8'))
            if result764['passed'] is not True or result764['finalBinary']['sha256'] != runtime_before['SchoolManagement.SyncApi.dll']:
                raise ValueError('Replay evidence does not match the packaged service.')
            shutil.copyfile(http_area/'RECEIPT764.json',proof/'RECEIPT764.json')
        http = json.loads((http_area / 'HTTP_REGISTRATION510.json').read_text(encoding='utf-8'))
        if (any(http.get(key) is not True for key in ('realPostgreSQL', 'realHttp', 'syntheticOnly', 'processesStopped'))
                or http.get('failures') or not http.get('checks') or not all(item['passed'] for item in http['checks'])
                or http['serverAssemblySha256'] != runtime_before['SchoolManagement.SyncApi.dll']
                or http['serverSha256'] != runtime_before['SchoolManagement.SyncApi']):
            raise ValueError('The exact published runtime did not pass its isolated HTTP/PostgreSQL gate.')
        report['httpBusiness730'] = verify_business_http730(http, fixtures)
        uniform_fixtures = area / 'uniform734.json'
        run('uniform734-http-fixtures', ['node', 'Tests/Uniform734/http.cjs', uniform_fixtures])
        uniform_area = area / 'http-uniform734-private-fixture'
        run('uniform734-real-http-postgresql', [sys.executable, 'Tests/RegistrationSync510/http510.py',
            '--pg-bin', pg / 'bin', '--pg-lib', pg / 'lib', '--server', runtime / 'SchoolManagement.SyncApi',
            '--source', app / 'ServerV2/SchoolManagement.SyncApi', '--cases', uniform_fixtures, '--output', uniform_area])
        uniform_http = json.loads((uniform_area / 'HTTP_REGISTRATION510.json').read_text(encoding='utf-8'))
        if (any(uniform_http.get(key) is not True for key in ('realPostgreSQL', 'realHttp', 'syntheticOnly', 'processesStopped'))
                or uniform_http.get('failures') or not uniform_http.get('checks')
                or not all(item['passed'] for item in uniform_http['checks'])
                or uniform_http['serverAssemblySha256'] != runtime_before['SchoolManagement.SyncApi.dll']
                or uniform_http['serverSha256'] != runtime_before['SchoolManagement.SyncApi']):
            raise ValueError('The exact published runtime failed uniform734 HTTP/PostgreSQL acceptance.')
        report['httpUniform734'] = verify_business_http730(uniform_http, uniform_fixtures)
        shutil.copyfile(uniform_area / 'HTTP_REGISTRATION510.json', proof / 'HTTP_UNIFORM734.json')
        archive_fixtures = area / 'archive-scope734.json'
        run('archive-scope734-http-fixtures', ['node', 'Tests/Update734/archive-scope-http.cjs', archive_fixtures])
        archive_area = area / 'http-archive734-private-fixture'
        run('archive-scope734-real-http-postgresql', [sys.executable, 'Tests/RegistrationSync510/http510.py',
            '--pg-bin', pg / 'bin', '--pg-lib', pg / 'lib', '--server', runtime / 'SchoolManagement.SyncApi',
            '--source', app / 'ServerV2/SchoolManagement.SyncApi', '--cases', archive_fixtures, '--output', archive_area])
        archive_http = json.loads((archive_area / 'HTTP_REGISTRATION510.json').read_text(encoding='utf-8'))
        if (any(archive_http.get(key) is not True for key in ('realPostgreSQL', 'realHttp', 'syntheticOnly', 'processesStopped'))
                or archive_http.get('failures') or not archive_http.get('checks')
                or not all(item['passed'] for item in archive_http['checks'])
                or archive_http['serverAssemblySha256'] != runtime_before['SchoolManagement.SyncApi.dll']
                or archive_http['serverSha256'] != runtime_before['SchoolManagement.SyncApi']):
            raise ValueError('The exact published runtime failed734 archive scope HTTP/PostgreSQL acceptance.')
        report['httpArchiveScope734'] = verify_business_http730(archive_http, archive_fixtures)
        shutil.copyfile(archive_area / 'HTTP_REGISTRATION510.json', proof / 'HTTP_ARCHIVE_SCOPE734.json')
        if code in (737, 739, 740, 741, 748, 754, 755, 756, 757, 758, 759, 760, 761, 762, 763, 764, 765, 766, 767, 768):
            accounting_fixtures = area / 'accounting737.json'
            run('accounting737-http-fixtures', ['node', ROOT / '.github/school737/http-fixtures737.cjs', accounting_fixtures])
            accounting_area = area / 'http-accounting737-private-fixture'
            try:
                run('accounting737-real-http-postgresql', [sys.executable, '-B', ROOT / '.github/school737/http-wire737.py',
                    '--pg-bin', pg / 'bin', '--pg-lib', pg / 'lib', '--server', runtime / 'SchoolManagement.SyncApi',
                    '--source', app / 'ServerV2/SchoolManagement.SyncApi', '--cases', accounting_fixtures, '--output', accounting_area])
            except (RuntimeError, subprocess.TimeoutExpired):
                report['httpAccounting737Failure'] = retain_http_failure730(accounting_area, proof)
                raise
            accounting_http = json.loads((accounting_area / 'HTTP_REGISTRATION510.json').read_text(encoding='utf-8'))
            if (any(accounting_http.get(key) is not True for key in ('realPostgreSQL', 'realHttp', 'syntheticOnly', 'processesStopped'))
                    or accounting_http.get('failures') or not accounting_http.get('checks')
                    or not all(item['passed'] for item in accounting_http['checks'])
                    or accounting_http['serverAssemblySha256'] != runtime_before['SchoolManagement.SyncApi.dll']
                    or accounting_http['serverSha256'] != runtime_before['SchoolManagement.SyncApi']):
                raise ValueError('The exact published runtime failed737 accounting HTTP/PostgreSQL acceptance.')
            wire = json.loads((accounting_area / 'HTTP_WIRE737.json').read_text(encoding='utf-8'))
            if (wire.get('exitCode') != 0 or wire.get('sourceCommit') != commit
                    or wire.get('applicationTree') != config['applicationTree']
                    or wire.get('originalRunnerSha256') != sha(app / 'Tests/RegistrationSync510/http510.py')
                    or wire.get('fixtureSha256') != sha(accounting_fixtures)
                    or wire.get('applicationOrServerSourceModified') is not False
                    or wire.get('storedActorAuthentication') is not True
                    or wire.get('outerAuthorizationDenied') is not True
                    or wire.get('internalBranchReplayReached') is not False):
                raise ValueError('The scoped737 HTTP fixture is not bound to the reviewed source and actual actor.')
            wire_spec = importlib.util.spec_from_file_location('school_http737_proof', ROOT / '.github/school737/http-wire737.py')
            wire_module = importlib.util.module_from_spec(wire_spec)
            wire_spec.loader.exec_module(wire_module)
            report['httpAccounting737'] = {**wire_module.verify_report737(accounting_http, accounting_fixtures,
                area / 'accounting737-business-proof.json', verify_business_http730),
                'sourceFixtureSha256': sha(accounting_fixtures)}
            shutil.copyfile(accounting_area / 'HTTP_REGISTRATION510.json', proof / 'HTTP_ACCOUNTING737.json')
            shutil.copyfile(accounting_area / 'HTTP_WIRE737.json', proof / 'HTTP_WIRE737.json')
        restore_area = area / 'restore731-private-fixture'
        restore_script = ROOT / '.github/school731/verify_restore.py'
        try:
            run('real-portable-hosted-restore731', [sys.executable, restore_script,
                '--app', app, '--server', runtime / 'SchoolManagement.SyncApi',
                '--pg-bin', pg / 'bin', '--pg-lib', pg / 'lib',
                '--source-commit', commit, '--application-tree', config['applicationTree'],
                '--expected-server-sha256', runtime_before['SchoolManagement.SyncApi'],
                '--expected-assembly-sha256', runtime_before['SchoolManagement.SyncApi.dll'],
                '--output', restore_area], timeout=600)
        finally:
            # The verifier emits a bounded, credential-free summary on both
            # outcomes. Never retain its cluster, archives, bodies or raw logs.
            restore_summary = restore_area / 'RESTORE731.json'
            if (restore_summary.is_file() and not restore_summary.is_symlink()
                    and restore_summary.stat().st_size <= 1024 * 1024):
                shutil.copyfile(restore_summary, proof / 'RESTORE731.json')
        restore = json.loads(restore_summary.read_text(encoding='utf-8'))
        restore_spec = importlib.util.spec_from_file_location('school_restore731', restore_script)
        restore_module = importlib.util.module_from_spec(restore_spec)
        restore_spec.loader.exec_module(restore_module)
        restore_module.validate_report(restore, runtime_before['SchoolManagement.SyncApi'],
            runtime_before['SchoolManagement.SyncApi.dll'], commit, config['applicationTree'])
        report['portableRecovery731'] = {
            'summarySha256': sha(restore_summary), 'checksPassed': len(restore['checks']),
            'realHttpPostgreSQLSqlite': True, 'originalPortableJournalUnchanged': True,
            'physicalVpnTested': False, 'clientAuthorityRebindingTested': False,
            'fullMachineMigrationTested': False}
        if inventory(runtime) != runtime_before:
            raise ValueError('The published runtime changed during acceptance testing.')
        http.pop('workDirectory', None)
        (proof / 'HTTP_REGISTRATION510.json').write_text(json.dumps(http, indent=2) + '\n', encoding='utf-8')
        report['httpChecksPassed'] = http['passed']
        report['realHttpPostgreSQLTested'] = True
        bridge = area / 'school-bridge'
        go_env = dict(os.environ, CGO_ENABLED='0', GOOS='linux', GOARCH='amd64')
        run('build-linux-bridge', ['go', 'build', '-trimpath', '-ldflags', '-s -w', '-o', bridge, '.'],
            cwd=app / 'Tools/Hybrid435/bridge', env=go_env)
        runtime_input = area / 'runtime-input'
        runtime_input.mkdir()
        runtime_zip = runtime_input / 'app.zip'
        with zipfile.ZipFile(runtime_zip, 'w', zipfile.ZIP_DEFLATED, compresslevel=6) as archive:
            for name in runtime_before:
                archive.write(runtime / name, name)
        (runtime_input / 'SOURCE_COMMIT.txt').write_text(commit + '\n', encoding='utf-8')
        (runtime_input / 'SHA256SUMS.txt').write_text(sha(runtime_zip) + '  app.zip\n', encoding='utf-8')
        packager, adapter = prepare_packager(area / 'packaging-tool', code, version)
        report['packagingAdapter'] = adapter
        package_env = dict(os.environ, SCHOOL_PACKAGE_RELEASE=str(code), SCHOOL_RUNTIME_SOURCE_SHA=commit,
                           PYTHONDONTWRITEBYTECODE='1')
        run('assemble-guarded-package', [sys.executable, packager, '--runtime', runtime_zip,
            '--bridge', bridge, '--output', delivery], cwd=SOURCE_ROOT, env=package_env)
        packaged = json.loads((delivery / f'SYNC{code}-PACKAGE-REPORT.json').read_text(encoding='utf-8'))
        if (any(packaged.get(key) is not True for key in ('ok', 'actualPackageVerified', 'corruptionRejected',
                                                          'unlistedRejected', 'shellSyntaxVerified'))
                or packaged['sourceCommit'] != commit
                or packaged['backendSha256'] != runtime_before['SchoolManagement.SyncApi.dll']):
            raise ValueError('Package verification does not identify the exact accepted server.')
        package = delivery / f'SchoolManagement.SyncApi-{code}-linux-x64-QA.zip'
        prefix = f'SchoolManagement.SyncApi-{code}-linux-x64/'
        with zipfile.ZipFile(package) as archive:
            if archive.testzip() is not None or len(archive.namelist()) != len(set(archive.namelist())):
                raise ValueError('The final package archive is corrupt or ambiguous.')
            for name, expected in {**runtime_before, 'school-bridge': sha(bridge)}.items():
                if hashlib.sha256(archive.read(prefix + 'app/' + name)).hexdigest() != expected:
                    raise ValueError('The final package differs from the exact tested runtime: ' + name)
            qa = json.loads(archive.read(prefix + 'BUILD_AND_QA.json'))
            if qa['release'] != code or qa['version'] != version or qa['sourceCommit'] != commit:
                raise ValueError('The final package identity differs from the reviewed source.')
        run('checksum-launcher-check', ['bash', delivery / f'school-sync-{code}.sh', 'check', package], cwd=delivery)
        report['exactTestedRuntimePreserved'] = True
        report['backendSha256'] = runtime_before['SchoolManagement.SyncApi.dll']
        report['runtimeFiles'] = runtime_before
        report['files'] = [{'name': path.name, 'bytes': path.stat().st_size, 'sha256': sha(path)}
                           for path in (package, delivery / f'school-sync-{code}.sh')]
        report['completed'] = True
    finally:
        (proof / 'SYNC725_BUILD.json').write_text(json.dumps(report, indent=2) + '\n', encoding='utf-8')
        if report['completed']:
            shutil.copyfile(proof / 'SYNC725_BUILD.json', delivery / 'SYNC725_BUILD.json')
            with (delivery / 'SHA256SUMS.txt').open('a', encoding='utf-8') as stream:
                for name in (f'school-sync-{code}.sh', f'SYNC{code}-PACKAGE-REPORT.json', 'SYNC725_BUILD.json'):
                    stream.write(sha(delivery / name) + '  ' + name + '\n')
            print('PASS: exact Linux runtime, isolated HTTP/PostgreSQL, ZIP and existing checksum-pinned updater. No deployment performed.', flush=True)


if __name__ == '__main__':
    main()
