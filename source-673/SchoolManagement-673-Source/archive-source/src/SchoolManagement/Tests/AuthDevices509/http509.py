"""509 extension of the owned PostgreSQL/HTTP fixture; synthetic schools only."""
import copy
import hashlib
import json
import re
import uuid


def run(context):
    api, check, sql = (context[name] for name in ('api', 'check', 'sql'))
    enabled, disabled, legacy = (context[name] for name in ('enabled', 'disabled', 'legacy'))
    password = context['password']
    sid, custom_sid = 'SCH-AUTHZA', 'SCH-AUTHZB'
    key = 'SK-ABCDEFGHJKLM-NPQRSTUVWXYZ'
    rotated = 'SK-ZYXWVUTSRQPN-MLKJHGFEDCBA'
    custom_key = '0000000000SyntheticCase509!'
    initial_checks = len(context['checks'])

    def verify(name, condition, detail=None):
        check('509 ' + name, condition, detail)

    def call(url, body, expected=200):
        status, result = api(url, body)
        verify(body['action'] + ' returns expected HTTP status', status == expected, result)
        return result

    def login(user, device, **extra):
        return dict(schoolId=sid, username=user+'508', password=password, action='account_login',
                    passwordOnlyLogin461Version=1, managerCredential375Version=1,
                    managerFirstDeviceKey499Version=1, installationId=device, deviceId=device,
                    deviceLabel509='Synthetic platform '+device[-12:], **extra)

    def register(school, secret):
        request = copy.deepcopy(context['registration'])
        request.update(schoolId=school, schoolName='Synthetic school '+school, token=secret,
                       installationId='synthetic-owner509-'+school)
        request['database']['settings'].update(schoolCode=school, schoolName=request['schoolName'])
        result = call(enabled, request)
        verify('fresh school registration confirms a data roundtrip '+school, result.get('roundtripVerified') is True, result)
        return request

    def mine(user, device, url=enabled):
        result = call(url, {**login(user, device), 'action': 'device_access_list509'})
        verify('list uses safe opaque references and server metadata', result.get('linkedDevices509Version') == 1
               and isinstance(result.get('bindingRevision509'), int)
               and all(re.fullmatch(r'D509-[a-f0-9]{32}', row.get('deviceRef509', '')) for row in result.get('devices509', []))
               and all(value not in json.dumps(result) for value in ['deviceHash', 'installationHash', 'passwordHash', 'passwordSalt', 'notificationToken']), result)
        return result

    def current_ref(result):
        return next(row['deviceRef509'] for row in result['devices509'] if row['current'])

    def subscribe(user, device, url=enabled):
        result = call(url, {**login(user, device), 'action': 'notifications_subscribe'})
        session = result['notificationSession']
        return dict(action='notifications_poll', schoolId=sid, userId=session['userId'],
                    installationId=session['installationId'], notificationToken=session['token'])

    try:
        register(sid, key)
        register(custom_sid, custom_key)
        stored = sql("SELECT token_hash FROM schools WHERE id='"+sid+"';")
        verify('registered key hash matches the exact generated key', stored == hashlib.sha256(key.encode()).hexdigest())
        manager_device = 'synthetic-manager509-phone'
        for url in [enabled, disabled, legacy]:
            for flags in [dict(credentialFirstLogin508Version=1), dict(managerFirstDeviceKey499Version=0)]:
                request = login('admin', manager_device)
                request.update(flags)
                result = call(url, request)
                verify('no host or client downgrade can bypass the new manager key', result.get('access') == 'admin-account-only'
                       and result.get('syncAuthorized') is False and not result.get('managerCredential375')
                       and not any(name in result for name in ['database', 'data', 'transfer']), result)
        bad = call(enabled, login('admin', manager_device, token='invalid-synthetic-key509'), 403)
        verify('wrong first key is explicitly rejected', bad.get('code') == 'SCHOOL_ADMIN_KEY_INVALID', bad)
        verified = call(enabled, login('admin', manager_device, token=key, verifySchoolKey425=True, authorizationOnly=True))
        verify('correct first key authorizes only the requested device', verified.get('adminKeyVerified') is True
               and verified.get('authorizationOnly') is True and re.fullmatch(r'MG375-[a-f0-9]{64}', verified.get('managerCredential375', '')) is not None, verified)
        grant = verified['managerCredential375']
        admin = {**login('admin', manager_device), 'managerCredential375': grant}
        result = call(enabled, admin)
        verify('key-approved manager can download and retain a grant without plaintext server key', result.get('syncAuthorized') is True and isinstance(result.get('database'), dict)
               and key not in json.dumps(result), result)
        result = call(legacy, admin)
        verify('same device grant survives a separate API instance and reload', result.get('syncAuthorized') is True, result)
        result = call(enabled, login('admin', 'synthetic-new-manager509-phone', managerCredential375=grant))
        verify('copied manager grant cannot approve a new installation', result.get('syncAuthorized') is False, result)
        formatted = '\ufeff\u00a0'+key.lower().replace('-', '\u2011')+'\u00a0'
        result = call(enabled, login('admin', 'synthetic-formatted-key509-phone', token=formatted, verifySchoolKey425=True))
        verify('generated key permits narrow case hyphen and boundary whitespace aliases', result.get('syncAuthorized') is True, result)
        custom = {**login('admin', 'synthetic-custom-key509-phone'), 'schoolId': custom_sid}
        result = call(enabled, {**custom, 'token': custom_key})
        verify('custom key preserves leading zeroes and case', result.get('syncAuthorized') is True, result)
        for changed in [custom_key.lower(), custom_key.lstrip('0'), '\u00a0'+custom_key, key]:
            result = call(enabled, {**custom, 'token': changed}, 403)
            verify('custom and cross-school keys never receive fuzzy matching', result.get('code') == 'SCHOOL_ADMIN_KEY_INVALID', result)

        # Rotation retains the account/school and invalidates previous manager grants.
        before_revision = int(sql("SELECT current_revision FROM schools WHERE id='"+sid+"';"))
        rotation = {**admin, 'action': 'change_school_token', 'newToken': rotated,
                    'commandId': 'IC424-'+uuid.uuid4().hex, 'expectedRevision': before_revision}
        changed = call(enabled, rotation)
        verify('key rotation returns the same school and one new revision', changed.get('schoolId') == sid and changed.get('revision') == before_revision+1, changed)
        retry = call(enabled, rotation)
        verify('key rotation exact replay does not create another revision', retry.get('revision') == changed.get('revision'), retry)
        result = call(enabled, admin)
        verify('previous manager grant is invalid after rotation', result.get('syncAuthorized') is False, result)
        result = call(enabled, login('admin', manager_device, token=key), 403)
        verify('previous key is invalid after rotation', result.get('code') == 'SCHOOL_ADMIN_KEY_INVALID', result)
        manager = call(enabled, login('admin', manager_device, token=rotated, verifySchoolKey425=True))
        admin = {**login('admin', manager_device), 'managerCredential375': manager['managerCredential375']}
        verify('new key authenticates after authoritative rotation', manager.get('syncAuthorized') is True, manager)

        first, second, third = ('synthetic-teacher509-'+suffix for suffix in ['primary', 'second', 'third'])
        call(enabled, login('teacher', first))
        for device in [second, third]:
            call(enabled, login('teacher', device, credentialFirstLogin508Version=1))
        primary_list, second_list, third_list = mine('teacher', first), mine('teacher', second), mine('teacher', third)
        first_ref, second_ref, third_ref = (current_ref(value) for value in [primary_list, second_list, third_list])
        verify('three linked devices have bounded labels and actual server last-seen times', len(primary_list['devices509']) == 3
               and all(row.get('lastSeenAt') and 0 < len(row['label']) <= 80 for row in primary_list['devices509']), primary_list)
        first_poll, second_poll, third_poll = (subscribe('teacher', device) for device in [first, second, third])
        unknown = 'synthetic-teacher509-unapproved'
        unbound = mine('teacher', unknown)
        verify('password-only unapproved phone sees safe own list without revoke authority', unbound.get('canRevoke509') is False
               and all(row.get('canRevoke') is False for row in unbound['devices509']), unbound)
        denied = call(enabled, {**login('teacher', unknown), 'action': 'device_access_revoke509',
                      'targetUserId': 'teacher', 'deviceRef509': first_ref, 'expectedBindingRevision509': primary_list['bindingRevision509'],
                      'commandId': 'DV509-'+uuid.uuid4().hex, 'reason': 'synthetic denied revocation'}, 403)
        verify('unapproved phone cannot remove a binding to bypass approval', denied.get('code') == 'DEVICE_APPROVAL_REQUIRED', denied)
        denied = call(enabled, {**login('teacher', first), 'action': 'device_access_list509', 'targetUserId': 'student'}, 403)
        verify('ordinary list cannot cross account boundary', denied.get('code') == 'DEVICE_TARGET_FORBIDDEN', denied)
        command = {**login('teacher', first), 'action': 'device_access_revoke509', 'targetUserId': 'teacher',
                   'deviceRef509': third_ref, 'expectedBindingRevision509': primary_list['bindingRevision509'],
                   'commandId': 'DV509-'+uuid.uuid4().hex, 'reason': 'synthetic old phone replacement'}
        receipt = call(enabled, command)
        verify('individual revocation returns an exact durable receipt and one binding version', receipt.get('revoked') is True
               and receipt.get('deviceRef509') == third_ref and receipt.get('commandId') == command['commandId']
               and receipt.get('bindingRevision509') == primary_list['bindingRevision509']+1, receipt)
        replay = call(enabled, command)
        verify('lost response replay returns the original revocation without mutation', replay.get('alreadyApplied') is True
               and replay.get('bindingRevision509') == receipt['bindingRevision509'], replay)
        denied = call(enabled, {**command, 'reason': 'different synthetic operation'}, 409)
        verify('changed command payload is rejected', denied.get('code') == 'DEVICE_COMMAND_ID_REUSED', denied)
        denied = call(enabled, {**command, 'deviceRef509': second_ref, 'commandId': 'DV509-'+uuid.uuid4().hex}, 409)
        verify('stale device list cannot cancel a different device', denied.get('code') == 'DEVICE_LIST_CHANGED', denied)
        for request in [login('teacher', third, credentialFirstLogin508Version=1),
                        {**login('teacher', third), 'action': 'portal_sync', 'operations': [], 'capabilityOnly326': True}]:
            denied = call(enabled, request, 403)
            verify('revoked additional device cannot re-enter through login or sync', denied.get('code') == 'ACCOUNT_DEVICE_REVOKED', denied)
        denied = call(enabled, third_poll, 401)
        verify('revoked device notification token is invalidated', denied.get('code') == 'NOTIFICATION_SESSION_REVOKED', denied)
        for request in [first_poll, second_poll]:
            result = call(enabled, request)
            verify('other notification sessions remain valid after per-device revoke', result.get('ok') is True, result)
        fourth_teacher='synthetic-teacher509-fourth'
        call(enabled, login('teacher', fourth_teacher, credentialFirstLogin508Version=1))
        fourth_teacher_poll=subscribe('teacher', fourth_teacher)
        state = mine('teacher', second)
        primary_revoke = {**admin, 'action': 'device_access_revoke509', 'targetUserId': 'teacher', 'deviceRef509': first_ref,
                          'commandId': 'DV509-'+uuid.uuid4().hex, 'expectedBindingRevision509': state['bindingRevision509'], 'reason': 'synthetic primary replacement'}
        call(enabled, primary_revoke)
        result = call(enabled, second_poll)
        verify('revoking primary preserves the additional notification session', result.get('ok') is True, result)
        result = call(enabled, fourth_teacher_poll)
        verify('revoking primary preserves both independently authorized additional devices', result.get('ok') is True, result)
        result = call(enabled, {**login('teacher', second), 'action': 'portal_sync', 'operations': [], 'capabilityOnly326': True})
        verify('revoking primary preserves the additional sync grant', result.get('ok') is True, result)
        denied = call(enabled, login('teacher', first, credentialFirstLogin508Version=1), 403)
        verify('primary tombstone cannot be bypassed by ordinary508 handshake', denied.get('code') == 'ACCOUNT_DEVICE_REVOKED', denied)
        recovery = call(enabled, {**login('teacher', first), 'action': 'device_access_recovery509', 'reason': 'synthetic accidental revoke recovery'})
        recovery_id = recovery['request']['id']
        repeated = call(enabled, {**login('teacher', first), 'action': 'device_access_recovery509', 'reason': 'synthetic retry'})
        verify('recovery request retry retains its pending request identity', repeated['request']['id'] == recovery_id, repeated)
        decision = {**admin, 'action': 'device_access_decide', 'requestId': recovery_id, 'decision': 'approved'}
        call(enabled, decision)
        result = call(enabled, login('teacher', first))
        verify('fresh admin approval restores only the requested revoked installation', result.get('syncAuthorized') is True, result)
        denied = call(enabled, first_poll, 401)
        verify('old notification token does not revive after explicit reapproval', denied.get('code') == 'NOTIFICATION_SESSION_REVOKED', denied)
        result = call(enabled, second_poll)
        verify('reapproval does not disturb another installation', result.get('ok') is True, result)
        repeated_revoke=call(enabled, primary_revoke)
        verify('old revoke command replay is a historical receipt after reapproval', repeated_revoke.get('alreadyApplied') is True, repeated_revoke)
        result=call(enabled, login('teacher', first))
        verify('old revoke command replay does not revoke the newly approved generation', result.get('syncAuthorized') is True, result)
        state = mine('teacher', second)
        call(enabled, {**primary_revoke, 'commandId': 'DV509-'+uuid.uuid4().hex, 'expectedBindingRevision509': state['bindingRevision509']})
        call(enabled, decision)
        denied = call(enabled, login('teacher', first, credentialFirstLogin508Version=1), 403)
        verify('replaying an old approval cannot clear a later revocation', denied.get('code') == 'ACCOUNT_DEVICE_REVOKED', denied)

        # With508 disabled, replacing a revoked device requires a new approval.
        phones = ['synthetic-student509-'+suffix for suffix in ['primary', 'second', 'third', 'fourth']]
        call(disabled, login('student', phones[0]))
        for device in phones[1:3]:
            denied = call(disabled, login('student', device, credentialFirstLogin508Version=1), 403)
            verify('disabled policy retains explicit approval for a new phone', denied.get('code') == 'ACCOUNT_DEVICE_ALREADY_BOUND', denied)
            request = call(disabled, {**login('student', phones[0]), 'action': 'device_access_request', 'reason': 'synthetic approved family phone'})
            call(disabled, {**admin, 'action': 'device_access_decide', 'requestId': request['requestId'], 'decision': 'approved'})
            call(disabled, login('student', device))
        denied=call(disabled, {**login('student', phones[0]), 'action': 'device_access_request', 'reason': 'synthetic fourth phone over capacity'}, 409)
        verify('three active approved devices cannot request a fourth slot', denied.get('code') == 'DEVICE_LIMIT_REACHED', denied)
        original = mine('student', phones[0], disabled)
        second_ref_student = current_ref(mine('student', phones[1], disabled))
        revoke_student = {**login('student', phones[0]), 'action': 'device_access_revoke509', 'targetUserId': 'student',
                          'deviceRef509': second_ref_student, 'expectedBindingRevision509': original['bindingRevision509'],
                          'commandId': 'DV509-'+uuid.uuid4().hex, 'reason': 'synthetic family phone replacement'}
        call(disabled, revoke_student)
        denied = call(disabled, login('student', phones[3]), 403)
        verify('revoked permission is not recycled to another phone', denied.get('code') == 'ACCOUNT_DEVICE_ALREADY_BOUND', denied)
        request = call(disabled, {**login('student', phones[0]), 'action': 'device_access_request', 'reason': 'synthetic fresh replacement approval'})
        call(disabled, {**admin, 'action': 'device_access_decide', 'requestId': request['requestId'], 'decision': 'approved'})
        result = call(disabled, login('student', phones[3]))
        verify('fresh approval permits a replacement without a full account reset', result.get('syncAuthorized') is True, result)
        denied = call(disabled, login('student', phones[1], credentialFirstLogin508Version=1), 403)
        verify('replacement approval never revives the revoked installation', denied.get('code') == 'ACCOUNT_DEVICE_REVOKED', denied)
        state = mine('student', phones[0], disabled)
        denied = call(disabled, {**revoke_student, 'deviceRef509': current_ref(state), 'expectedBindingRevision509': state['bindingRevision509'], 'commandId': 'DV509-'+uuid.uuid4().hex}, 409)
        verify('ordinary user cannot revoke the currently authorizing installation', denied.get('code') == 'DEVICE_CURRENT_PROTECTED', denied)
        verify('device operations preserve school revision and financial operation history',
               sql("SELECT current_revision FROM schools WHERE id='"+sid+"';") == str(before_revision+1)
               and sql("SELECT count(*) FROM native_operations WHERE school_id='"+sid+"';") == '0')
        # A successfully saved account password retains only its returned device grant.
        changed_password = 'Synthetic509NewPassword7'
        result = call(enabled, {**admin, 'action': 'change_password', 'newPassword': changed_password})
        verify('saved manager password returns a new installation-bound grant', result.get('ok') is True
               and result.get('managerCredential375') != admin['managerCredential375'], result)
        denied = call(enabled, admin, 403)
        verify('previous account password is rejected after save', denied.get('code') == 'LOGIN_FAILED', denied)
        result = call(enabled, {**admin, 'password': changed_password, 'managerCredential375': result['managerCredential375']})
        verify('new account password and returned grant can log in immediately', result.get('syncAuthorized') is True, result)
    finally:
        checks = context['checks'][initial_checks:]
        (context['output']/'HTTP509.json').write_text(json.dumps(dict(version=509, realPostgreSQL=True, realHttp=True,
            syntheticOnly=True, passed=sum(row['passed'] for row in checks), checks=checks,
            failures=[row for row in checks if not row['passed']]), ensure_ascii=False, indent=2))
