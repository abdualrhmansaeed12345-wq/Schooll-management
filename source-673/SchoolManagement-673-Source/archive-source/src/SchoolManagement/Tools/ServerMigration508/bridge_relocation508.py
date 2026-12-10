#!/usr/bin/env python3
"""Relocate an existing LAN435 bridge without changing its public authority.

No operation runs on import. Private bundles are created only by an explicit
operator command. Database state receipts are verified by migration508.py.
"""
from __future__ import annotations

import argparse
import base64
import hashlib
import io
import ipaddress
import json
import os
from pathlib import Path
import re
import socket
import stat
import subprocess
import sys
import time
from urllib.parse import urlsplit
import zipfile

from cryptography import x509
from cryptography.hazmat.primitives import hashes, serialization


class BridgeError(RuntimeError):
    pass


def canonical(value: object) -> bytes:
    return json.dumps(value, sort_keys=True, separators=(",", ":"), ensure_ascii=True, allow_nan=False).encode("utf-8")


def digest(value: bytes) -> str:
    return hashlib.sha256(value).hexdigest()


def _pairs(items):
    result = {}
    for key, value in items:
        if key in result:
            raise BridgeError("DUPLICATE_JSON_FIELD508")
        result[key] = value
    return result


def _json(value: bytes):
    try:
        return json.loads(value.decode("utf-8-sig"), object_pairs_hook=_pairs)
    except (ValueError, UnicodeError) as error:
        raise BridgeError("INVALID_JSON508") from error


def _unlinked(path: Path) -> Path:
    path = path.absolute()
    for current in (path, *path.parents):
        try:
            info = current.lstat()
        except FileNotFoundError:
            continue
        if stat.S_ISLNK(info.st_mode) or getattr(info, "st_file_attributes", 0) & 0x400:
            raise BridgeError("LINKED_PATH_REFUSED508")
    return path


def _windows_security(path: Path) -> tuple[str, str]:
    import ctypes
    from ctypes import wintypes
    advapi = ctypes.WinDLL("advapi32", use_last_error=True)
    kernel = ctypes.WinDLL("kernel32", use_last_error=True)
    owner = ctypes.c_void_p(); descriptor = ctypes.c_void_p()
    get = advapi.GetNamedSecurityInfoW
    get.argtypes = [wintypes.LPWSTR, wintypes.DWORD, wintypes.DWORD, ctypes.POINTER(ctypes.c_void_p), ctypes.c_void_p, ctypes.c_void_p, ctypes.c_void_p, ctypes.POINTER(ctypes.c_void_p)]
    get.restype = wintypes.DWORD
    if get(str(path), 1, 5, ctypes.byref(owner), None, None, None, ctypes.byref(descriptor)):
        raise BridgeError("PRIVATE_ACL_UNAVAILABLE508")
    owner_text = wintypes.LPWSTR(); sddl = wintypes.LPWSTR()
    sid = advapi.ConvertSidToStringSidW; sid.argtypes = [ctypes.c_void_p, ctypes.POINTER(wintypes.LPWSTR)]; sid.restype = wintypes.BOOL
    convert = advapi.ConvertSecurityDescriptorToStringSecurityDescriptorW
    convert.argtypes = [ctypes.c_void_p, wintypes.DWORD, wintypes.DWORD, ctypes.POINTER(wintypes.LPWSTR), ctypes.c_void_p]; convert.restype = wintypes.BOOL
    kernel.LocalFree.argtypes = [ctypes.c_void_p]; kernel.LocalFree.restype = ctypes.c_void_p
    try:
        if not sid(owner, ctypes.byref(owner_text)) or not convert(descriptor, 1, 5, ctypes.byref(sddl), None):
            raise BridgeError("PRIVATE_ACL_UNAVAILABLE508")
        return owner_text.value, sddl.value
    finally:
        for pointer in (owner_text, sddl, descriptor):
            if pointer:
                kernel.LocalFree(ctypes.cast(pointer, ctypes.c_void_p))


def _windows_current_sid():
    import ctypes
    from ctypes import wintypes
    advapi = ctypes.WinDLL("advapi32", use_last_error=True); kernel = ctypes.WinDLL("kernel32", use_last_error=True)
    kernel.GetCurrentProcess.restype = wintypes.HANDLE
    kernel.CloseHandle.argtypes = [wintypes.HANDLE]; kernel.CloseHandle.restype = wintypes.BOOL
    advapi.OpenProcessToken.argtypes = [wintypes.HANDLE, wintypes.DWORD, ctypes.POINTER(wintypes.HANDLE)]; advapi.OpenProcessToken.restype = wintypes.BOOL
    advapi.GetTokenInformation.argtypes = [wintypes.HANDLE, wintypes.DWORD, ctypes.c_void_p, wintypes.DWORD, ctypes.POINTER(wintypes.DWORD)]; advapi.GetTokenInformation.restype = wintypes.BOOL
    advapi.ConvertSidToStringSidW.argtypes = [ctypes.c_void_p, ctypes.POINTER(wintypes.LPWSTR)]; advapi.ConvertSidToStringSidW.restype = wintypes.BOOL
    kernel.LocalFree.argtypes = [ctypes.c_void_p]; kernel.LocalFree.restype = ctypes.c_void_p
    token = wintypes.HANDLE(); text = wintypes.LPWSTR()
    if not advapi.OpenProcessToken(kernel.GetCurrentProcess(), 8, ctypes.byref(token)):
        raise BridgeError("OPERATOR_SECURITY_IDENTITY_UNAVAILABLE508")
    try:
        size = wintypes.DWORD(); advapi.GetTokenInformation(token, 1, None, 0, ctypes.byref(size))
        if not 0 < size.value <= 65536:
            raise BridgeError("OPERATOR_SECURITY_IDENTITY_UNAVAILABLE508")
        buffer = ctypes.create_string_buffer(size.value)
        if not advapi.GetTokenInformation(token, 1, buffer, size.value, ctypes.byref(size)) or not advapi.ConvertSidToStringSidW(ctypes.cast(buffer, ctypes.POINTER(ctypes.c_void_p)).contents, ctypes.byref(text)):
            raise BridgeError("OPERATOR_SECURITY_IDENTITY_UNAVAILABLE508")
        return text.value
    finally:
        if text:
            kernel.LocalFree(ctypes.cast(text, ctypes.c_void_p))
        kernel.CloseHandle(token)


def _assert_private(path: Path):
    info = path.stat()
    if os.name == "nt":
        owner, sddl = _windows_security(path)
        if "D:" not in sddl or "NO_ACCESS_CONTROL" in sddl:
            raise BridgeError("PRIVATE_ACL_REQUIRED508")
        allowed = {owner, _windows_current_sid(), "SY", "BA", "OW", "LS", "S-1-5-18", "S-1-5-19", "S-1-5-32-544"}
        for ace in re.findall(r"\(([^()]*)\)", sddl.split("D:", 1)[1]):
            fields = ace.split(";")
            if len(fields) < 6 or fields[0] not in {"A", "D"} or fields[0] == "A" and fields[5] not in allowed:
                raise BridgeError("PRIVATE_ACL_REQUIRED508")
    elif info.st_mode & 0o077:
        raise BridgeError("PRIVATE_PERMISSIONS_REQUIRED508")


def _protect(path: Path, directory=False):
    if os.name == "nt":
        owner, _ = _windows_security(path)
        rights = "(OI)(CI)(F)" if directory else "(F)"
        command = [str(Path(os.environ.get("SystemRoot", r"C:\Windows")) / "System32" / "icacls.exe"), str(path), "/inheritance:r", "/grant:r", "*" + owner + ":" + rights, "*S-1-5-18:" + rights, "*S-1-5-32-544:" + rights]
        result = subprocess.run(command, stdout=subprocess.PIPE, stderr=subprocess.PIPE, timeout=30, check=False)
        if result.returncode:
            raise BridgeError("PRIVATE_ACL_APPLY_FAILED508")
    else:
        os.chmod(path, 0o700 if directory else 0o600)
    _assert_private(path)


def _read(path, limit=65536, private=False) -> bytes:
    path = _unlinked(Path(path)); before = path.stat()
    if not stat.S_ISREG(before.st_mode) or before.st_nlink != 1 or before.st_size > limit:
        raise BridgeError("INVALID_SOURCE_FILE508")
    if private:
        _assert_private(path)
    with path.open("rb") as stream:
        value = stream.read(limit + 1)
    after = path.stat()
    if len(value) > limit or (before.st_ino, before.st_size, before.st_mtime_ns) != (after.st_ino, after.st_size, after.st_mtime_ns):
        raise BridgeError("SOURCE_CHANGED_DURING_READ508")
    return value


def _write_new(path, value: bytes):
    path = _unlinked(Path(path)); _assert_private(path.parent)
    flags = os.O_WRONLY | os.O_CREAT | os.O_EXCL | getattr(os, "O_NOFOLLOW", 0)
    descriptor = os.open(path, flags, 0o600)
    try:
        _protect(path)
        with os.fdopen(descriptor, "wb", closefd=False) as stream:
            stream.write(value); stream.flush(); os.fsync(stream.fileno())
    finally:
        os.close(descriptor)


def _write_same_or_new(path, value: bytes):
    path = Path(path)
    if path.exists():
        if _read(path, max(len(value), 2 * 1024 * 1024), True) != value:
            raise BridgeError("EXISTING_RECEIPT_CONFLICT508")
    else:
        _write_new(path, value)


def _new_directory(path) -> Path:
    path = _unlinked(Path(path)); path.mkdir(mode=0o700, parents=False, exist_ok=False); _protect(path, True); return path


_SCHOOL = re.compile(r"SCH-[A-Z2-9]{6,24}\Z")
_HEX = re.compile(r"[a-f0-9]{64}\Z")
_LAN = tuple(ipaddress.ip_network(value) for value in ("10.0.0.0/8", "172.16.0.0/12", "192.168.0.0/16"))


def _url(value: str, path: str):
    if not isinstance(value, str) or len(value) > 1024 or re.search(r"[\s\\\x00-\x1f\u200b-\u200f\u202a-\u202e\u2066-\u2069]", value):
        raise BridgeError("INVALID_PROFILE_ENDPOINT508")
    parsed = urlsplit(value)
    try:
        port = parsed.port
    except ValueError as error:
        raise BridgeError("INVALID_PROFILE_ENDPOINT508") from error
    if parsed.scheme != "https" or not parsed.hostname or parsed.username is not None or parsed.password is not None or parsed.query or parsed.fragment or parsed.path != path or port is not None and not 1 <= port <= 65535:
        raise BridgeError("INVALID_PROFILE_ENDPOINT508")
    return parsed


def validate_profile508(profile: dict) -> dict:
    required = {"version", "schoolId", "authorityId", "localEndpoint", "cloudEndpoint", "certificateSha256", "mode"}
    if not isinstance(profile, dict) or set(profile) - required - {"privateEndpoint"} or not required <= set(profile) or type(profile.get("version")) is not int or profile["version"] != 1 or profile["mode"] != "local-relay" or not _SCHOOL.fullmatch(str(profile["schoolId"])) or not re.fullmatch(r"LAN435-[a-f0-9]{32}", str(profile["authorityId"])) or not _HEX.fullmatch(str(profile["certificateSha256"])):
        raise BridgeError("INVALID_BRIDGE_PROFILE508")
    local = _url(profile["localEndpoint"], "/api/sync")
    try:
        address = ipaddress.ip_address(local.hostname)
    except ValueError as error:
        raise BridgeError("INVALID_LOCAL_PROFILE508") from error
    if address.version != 4 or not any(address in network for network in _LAN) or local.port in (None, 443):
        raise BridgeError("INVALID_LOCAL_PROFILE508")
    if not profile["cloudEndpoint"]:
        raise BridgeError("PUBLIC_ROUTE_REQUIRED_BEFORE_MIGRATION508")
    cloud = _url(profile["cloudEndpoint"], "/hybrid435/" + profile["schoolId"] + "/api/sync")
    try:
        ipaddress.ip_address(cloud.hostname)
    except ValueError:
        pass
    else:
        raise BridgeError("PUBLIC_DNS_ROUTE_REQUIRED508")
    if "." not in cloud.hostname or cloud.hostname.endswith((".local", ".localhost")):
        raise BridgeError("PUBLIC_DNS_ROUTE_REQUIRED508")
    remote_text = profile.get("privateEndpoint", "")
    if remote_text:
        remote = _url(remote_text, "/api/sync")
        try:
            remote_ip = ipaddress.ip_address(remote.hostname)
        except ValueError as error:
            raise BridgeError("INVALID_PRIVATE_PROFILE508") from error
        if remote_ip.version != 4 or not any(remote_ip in network for network in (*_LAN, ipaddress.ip_network("100.64.0.0/10"))) or remote.port is None or remote.port < 1024 or remote_text == profile["localEndpoint"]:
            raise BridgeError("INVALID_PRIVATE_PROFILE508")
    elif not isinstance(remote_text, str):
        raise BridgeError("INVALID_PRIVATE_PROFILE508")
    return profile


def _identity(profile, cert_bytes: bytes, key_bytes: bytes, peer_bytes: bytes) -> dict:
    validate_profile508(profile)
    try:
        certificate = x509.load_pem_x509_certificate(cert_bytes)
        private_key = serialization.load_pem_private_key(key_bytes, password=None)
        public = lambda key: key.public_bytes(serialization.Encoding.DER, serialization.PublicFormat.SubjectPublicKeyInfo)
        if public(certificate.public_key()) != public(private_key.public_key()):
            raise BridgeError("CERTIFICATE_KEY_MISMATCH508")
        if certificate.fingerprint(hashes.SHA256()).hex() != profile["certificateSha256"]:
            raise BridgeError("CERTIFICATE_PROFILE_MISMATCH508")
        if not _HEX.fullmatch(peer_bytes.decode("ascii").strip()):
            raise BridgeError("INVALID_PEER_SECRET508")
    except (ValueError, TypeError, UnicodeError) as error:
        raise BridgeError("INVALID_BRIDGE_KEY_MATERIAL508") from error
    binding = {"format": 508, "profile": profile, "certificateFileSha256": digest(cert_bytes), "privateKeyFileSha256": digest(key_bytes), "peerSecretFileSha256": digest(peer_bytes)}
    return {"format": 508, "schoolId": profile["schoolId"], "stableEndpoint": profile["localEndpoint"], "profile": profile, "profileSha256": digest(canonical(profile)), "bridgeIdentitySha256": digest(canonical(binding)), "files": {"server-cert.pem": digest(cert_bytes), "server-key.pem": digest(key_bytes), "peer-secret.private": digest(peer_bytes)}}


def _source(config_path):
    config_bytes = _read(config_path, 16384, private=True); config = _json(config_bytes)
    allowed = {"profile", "listen", "backend", "certFile", "keyFile", "peerSecretFile", "maxRequestBytes", "maxResponseBytes", "publicListen"}
    if not isinstance(config, dict) or set(config) - allowed or not {"profile", "listen", "backend", "certFile", "keyFile", "peerSecretFile"} <= set(config):
        raise BridgeError("INVALID_BRIDGE_CONFIG508")
    for name in ("certFile", "keyFile", "peerSecretFile"):
        if not isinstance(config[name], str) or not Path(config[name]).is_absolute():
            raise BridgeError("ABSOLUTE_PRIVATE_PATH_REQUIRED508")
    files = {"server-cert.pem": _read(config["certFile"], 65536), "server-key.pem": _read(config["keyFile"], 32768, True), "peer-secret.private": _read(config["peerSecretFile"], 256, True)}
    info = _identity(config["profile"], files["server-cert.pem"], files["server-key.pem"], files["peer-secret.private"])
    validate_physical508(config)
    return config, config_bytes, files, info


def inspect_bridge508(config_path) -> dict:
    """Validate only the selected bridge and return public, receipt-safe metadata."""
    return _source(config_path)[3]


def bootstrap_commitment508(value: bytes) -> str:
    # SHA256(trim(secret)) is the actual .NET attendance HMAC key. Never expose
    # that raw digest in an inspection, manifest or transferable receipt.
    if not isinstance(value, bytes) or not 1 <= len(value) <= 4096:
        raise BridgeError("BOOTSTRAP_SECRET_SIZE_INVALID508")
    try:
        # The original Windows file is UTF-8. SecretConfiguration reads it with
        # BOM detection and Trim(); preserve every source byte, including BOM/
        # whitespace, while checking that the effective string is nonempty.
        if not value.decode("utf-8-sig").strip():
            raise BridgeError("BOOTSTRAP_SECRET_EMPTY508")
    except UnicodeError as error:
        raise BridgeError("BOOTSTRAP_SECRET_UTF8_REQUIRED508") from error
    return digest(b"SchoolMigration508/bootstrap-file/v1\0" + value)


def _source_bootstrap508(config_path, info=None):
    info = info or inspect_bridge508(config_path)
    home, _, _ = _layout(config_path, info["schoolId"])
    value = _read_bootstrap508(home / "bootstrap.private")
    return value, bootstrap_commitment508(value)


def _read_bootstrap508(path):
    try:
        value = _read(path, 4096, True)
    except OSError as error:
        raise BridgeError("BOOTSTRAP_SECRET_UNAVAILABLE508") from error
    bootstrap_commitment508(value)
    return value


def inspect_source_bootstrap508(config_path) -> dict:
    """Return a domain-separated commitment only, never the HMAC key/hash."""
    value, commitment = _source_bootstrap508(config_path)
    return {"serverBootstrapCommitment508": commitment, "serverBootstrapBytes508": len(value)}


def _bundle_file508(name, value):
    if name == "bootstrap.private":
        return {"size": len(value), "commitment508": bootstrap_commitment508(value)}
    return {"size": len(value), "sha256": digest(value)}


def validate_physical508(config):
    """The Go local bridge contract, with bounded literal listener addresses."""
    backend = urlsplit(config.get("backend", ""))
    try:
        address = ipaddress.ip_address(backend.hostname or "")
        port = backend.port
    except ValueError as error:
        raise BridgeError("LOOPBACK_BACKEND_REQUIRED508") from error
    if backend.scheme != "http" or not address.is_loopback or backend.username is not None or backend.password is not None or backend.query or backend.fragment or backend.path != "/api/sync" or port is None or not 1024 <= port <= 65535:
        raise BridgeError("LOOPBACK_BACKEND_REQUIRED508")
    listener = config.get("listen")
    match = re.fullmatch(r"([0-9.]+):([1-9][0-9]{3,4})", listener or "")
    try:
        listen_address = ipaddress.ip_address(match[1]) if match else None
    except ValueError:
        listen_address = None
    if not match or listen_address is None or listen_address.version != 4 or not (str(listen_address) in {"0.0.0.0", "127.0.0.1"} or any(listen_address in network for network in _LAN)) or not 1024 <= int(match[2]) <= 65535 or int(match[2]) == port:
        raise BridgeError("INVALID_TLS_LISTENER508")
    private = config["profile"].get("privateEndpoint", "")
    if private and listener != "0.0.0.0:" + str(urlsplit(private).port):
        raise BridgeError("PRIVATE_ROUTE_LISTENER_MISMATCH508")
    public = config.get("publicListen", "")
    if not isinstance(public, str):
        raise BridgeError("INVALID_PUBLIC_LISTENER508")
    if public:
        public_match = re.fullmatch(r"127\.0\.0\.1:([1-9][0-9]{3,4})", public)
        if not public_match or not 1024 <= int(public_match[1]) <= 65535 or int(public_match[1]) in {port, int(match[2])}:
            raise BridgeError("LOOPBACK_PUBLIC_LISTENER_REQUIRED508")
    for name in ("maxRequestBytes", "maxResponseBytes"):
        value = config.get(name, 0)
        if type(value) is not int or value != 0 and not 1024 <= value <= 16 << 20:
            raise BridgeError("INVALID_MESSAGE_LIMIT508")
    return config


def _migration():
    # Import the adjacent, reviewed receipt implementation; never a bundle module.
    import migration508
    return migration508


def _envelope(value):
    return value if isinstance(value, dict) else _json(_read(value, 2 * 1024 * 1024))


def _binding(payload, info=None):
    migration = _migration()
    if not isinstance(payload, dict) or any(key not in payload for key in migration.BINDING_FIELDS) or not re.fullmatch(r"[a-f0-9]{32}", str(payload.get("transferId", ""))):
        raise BridgeError("TRANSFER_BINDING_INVALID508")
    for field in ("sourceNodeId", "destinationNodeId", "snapshotDigest", "archiveSha256", "bridgeIdentitySha256", "readinessReceiptSha256", "serverBootstrapCommitment508"):
        if not _HEX.fullmatch(str(payload.get(field, ""))):
            raise BridgeError("TRANSFER_BINDING_INVALID508")
    if info and any(payload.get(key) != info[key] for key in ("schoolId", "stableEndpoint", "bridgeIdentitySha256")):
        raise BridgeError("BRIDGE_TRANSFER_MISMATCH508")
    if payload["sourceNodeId"] == payload["destinationNodeId"]:
        raise BridgeError("SEPARATE_DESTINATION_IDENTITY_REQUIRED508")
    return {key: payload[key] for key in migration.BINDING_FIELDS}


def _same_binding(left, right):
    _binding(left); _binding(right)
    if any(left[key] != right[key] for key in _migration().BINDING_FIELDS):
        raise BridgeError("BRIDGE_TRANSFER_MISMATCH508")


def _sign(payload, identity, output=None):
    envelope = _migration().sign_receipt(payload, identity)
    if output is not None:
        _write_new(output, canonical(envelope) + b"\n")
    return envelope


def _layout(config_path, school):
    config_path = _unlinked(Path(config_path))
    if config_path.name != "local-host.json" or config_path.parent.name != "bridge":
        raise BridgeError("OWNED_WINDOWS_HOST_LAYOUT_REQUIRED508")
    home = config_path.parent.parent
    if home.name != school or home.parent.name != "LocalHost435" or home.parent.parent.name != "artifacts":
        raise BridgeError("OWNED_WINDOWS_HOST_LAYOUT_REQUIRED508")
    root = home.parent.parent.parent
    host_bytes = _read(home / "host.json", 65536, True); host = _json(host_bytes)
    if host.get("schoolId") != school or os.path.normcase(str(host.get("home"))) != os.path.normcase(str(home)):
        raise BridgeError("SOURCE_HOST_PROFILE_MISMATCH508")
    executable = _unlinked(root / "SchoolSetup.exe")
    if not executable.is_file():
        raise BridgeError("OWNED_WINDOWS_SERVICE_EXECUTABLE_MISSING508")
    return home, host_bytes, '"' + str(executable) + '" --service ' + school


class WindowsService508:
    """SCM access only to the caller-selected, identity-checked school service."""
    def __init__(self, name):
        if os.name != "nt":
            raise BridgeError("WINDOWS_SCHOOL_SERVICE_REQUIRED508")
        import ctypes
        from ctypes import wintypes
        self.c = ctypes; self.w = wintypes
        self.api = ctypes.WinDLL("advapi32", use_last_error=True)
        self.api.OpenSCManagerW.argtypes = [wintypes.LPCWSTR, wintypes.LPCWSTR, wintypes.DWORD]; self.api.OpenSCManagerW.restype = wintypes.HANDLE
        self.api.OpenServiceW.argtypes = [wintypes.HANDLE, wintypes.LPCWSTR, wintypes.DWORD]; self.api.OpenServiceW.restype = wintypes.HANDLE
        self.api.CloseServiceHandle.argtypes = [wintypes.HANDLE]; self.api.CloseServiceHandle.restype = wintypes.BOOL
        self.api.QueryServiceConfigW.argtypes = [wintypes.HANDLE, ctypes.c_void_p, wintypes.DWORD, ctypes.POINTER(wintypes.DWORD)]; self.api.QueryServiceConfigW.restype = wintypes.BOOL
        self.api.QueryServiceStatusEx.argtypes = [wintypes.HANDLE, wintypes.DWORD, ctypes.c_void_p, wintypes.DWORD, ctypes.POINTER(wintypes.DWORD)]; self.api.QueryServiceStatusEx.restype = wintypes.BOOL
        self.api.ChangeServiceConfigW.argtypes = [wintypes.HANDLE, wintypes.DWORD, wintypes.DWORD, wintypes.DWORD, wintypes.LPCWSTR, wintypes.LPCWSTR, ctypes.c_void_p, wintypes.LPCWSTR, wintypes.LPCWSTR, wintypes.LPCWSTR, wintypes.LPCWSTR]; self.api.ChangeServiceConfigW.restype = wintypes.BOOL
        self.api.ControlService.argtypes = [wintypes.HANDLE, wintypes.DWORD, ctypes.c_void_p]; self.api.ControlService.restype = wintypes.BOOL
        manager = self.api.OpenSCManagerW(None, None, 1)
        if not manager:
            raise BridgeError("SERVICE_MANAGER_ACCESS_DENIED508")
        try:
            self.handle = self.api.OpenServiceW(manager, name, 1 | 2 | 4 | 32)
        finally:
            self.api.CloseServiceHandle(manager)
        if not self.handle:
            raise BridgeError("OWNED_SCHOOL_SERVICE_UNAVAILABLE508")
        self.name = name

    def close(self):
        if self.handle:
            self.api.CloseServiceHandle(self.handle); self.handle = None

    def snapshot(self):
        c, w = self.c, self.w
        class Configuration(c.Structure):
            _fields_ = [("serviceType", w.DWORD), ("startType", w.DWORD), ("errorControl", w.DWORD), ("binaryPath", w.LPWSTR), ("loadGroup", w.LPWSTR), ("tag", w.DWORD), ("dependencies", w.LPWSTR), ("account", w.LPWSTR), ("displayName", w.LPWSTR)]
        class Status(c.Structure):
            _fields_ = [(name, w.DWORD) for name in ("serviceType", "state", "accepted", "exit", "serviceExit", "checkpoint", "waitHint", "processId", "flags")]
        needed = w.DWORD()
        self.api.QueryServiceConfigW(self.handle, None, 0, c.byref(needed))
        if not 0 < needed.value <= 65536:
            raise BridgeError("SERVICE_CONFIGURATION_UNAVAILABLE508")
        buffer = c.create_string_buffer(needed.value)
        if not self.api.QueryServiceConfigW(self.handle, buffer, needed.value, c.byref(needed)):
            raise BridgeError("SERVICE_CONFIGURATION_UNAVAILABLE508")
        config = c.cast(buffer, c.POINTER(Configuration)).contents
        status = Status()
        if not self.api.QueryServiceStatusEx(self.handle, 0, c.byref(status), c.sizeof(status), c.byref(needed)):
            raise BridgeError("SERVICE_STATUS_UNAVAILABLE508")
        return {"name": self.name, "binaryPath": config.binaryPath, "account": config.account, "state": "Stopped" if status.state == 1 else "Running" if status.state == 4 else "Pending", "startMode": "Disabled" if config.startType == 4 else "Enabled", "processId": status.processId}

    def disable_and_stop(self):
        if not self.api.ChangeServiceConfigW(self.handle, 0xffffffff, 4, 0xffffffff, None, None, None, None, None, None, None):
            raise BridgeError("SERVICE_DISABLE_FAILED508")
        if self.snapshot()["state"] != "Stopped":
            status = (self.w.DWORD * 7)()
            if not self.api.ControlService(self.handle, 1, self.c.byref(status)) and self.c.get_last_error() not in (1062,):
                raise BridgeError("SERVICE_STOP_FAILED508")
        deadline = time.monotonic() + 55
        while True:
            value = self.snapshot()
            if value["state"] == "Stopped" and value["startMode"] == "Disabled" and value["processId"] == 0:
                return value
            if time.monotonic() >= deadline:
                raise BridgeError("SERVICE_STOP_UNCONFIRMED508")
            time.sleep(0.2)

    def listening_ports(self):
        """Enumerate actual IPv4 and IPv6 listeners, independent of SCM state."""
        c, w = self.c, self.w
        api = c.WinDLL("iphlpapi", use_last_error=True)
        api.GetExtendedTcpTable.argtypes = [c.c_void_p, c.POINTER(w.DWORD), w.BOOL, w.DWORD, w.DWORD, w.DWORD]
        api.GetExtendedTcpTable.restype = w.DWORD
        class Row4(c.Structure):
            _fields_ = [(name, w.DWORD) for name in ("state", "localAddress", "localPort", "remoteAddress", "remotePort", "processId")]
        class Row6(c.Structure):
            _fields_ = [("localAddress", c.c_ubyte * 16), ("localScope", w.DWORD), ("localPort", w.DWORD), ("remoteAddress", c.c_ubyte * 16), ("remoteScope", w.DWORD), ("remotePort", w.DWORD), ("state", w.DWORD), ("processId", w.DWORD)]
        found = set()
        for family, row in ((2, Row4), (23, Row6)):
            size = w.DWORD()
            result = api.GetExtendedTcpTable(None, c.byref(size), False, family, 3, 0)
            if result not in (0, 122) or not 4 <= size.value <= 4 * 1024 * 1024:
                raise BridgeError("SOURCE_LISTENER_ENUMERATION_UNCONFIRMED508")
            # A connection can appear between queries. Retry only bounded buffer
            # growth; an ambiguous table never becomes an absence proof.
            for attempt in range(3):
                allocated = size.value; buffer = c.create_string_buffer(allocated)
                result = api.GetExtendedTcpTable(buffer, c.byref(size), False, family, 3, 0)
                if result == 0:
                    break
                if result != 122 or not allocated < size.value <= 4 * 1024 * 1024:
                    raise BridgeError("SOURCE_LISTENER_ENUMERATION_UNCONFIRMED508")
            if result != 0:
                raise BridgeError("SOURCE_LISTENER_ENUMERATION_UNCONFIRMED508")
            count = c.cast(buffer, c.POINTER(w.DWORD)).contents.value
            if 4 + count * c.sizeof(row) > allocated:
                raise BridgeError("SOURCE_LISTENER_ENUMERATION_UNCONFIRMED508")
            for index in range(count):
                entry = row.from_buffer_copy(buffer.raw, 4 + index * c.sizeof(row))
                if entry.state != 2:  # MIB_TCP_STATE_LISTEN
                    raise BridgeError("SOURCE_LISTENER_ENUMERATION_UNCONFIRMED508")
                found.add(socket.ntohs(entry.localPort & 0xffff))
        return found


def _owned_service(value, school, expected_command):
    if value.get("name") != "IntegratedSchool-" + school or str(value.get("binaryPath", "")).casefold() != expected_command.casefold() or str(value.get("account", "")).casefold() not in {"nt authority\\localservice", "nt authority\\local service"}:
        raise BridgeError("SOURCE_SERVICE_OWNERSHIP_MISMATCH508")


def _source_ports(config, host_bytes):
    host = _json(host_bytes)
    ports = [host.get(name) for name in ("databasePort", "apiPort", "tlsPort")]
    if any(type(port) is not int or not 1024 <= port <= 65535 for port in ports) or len(set(ports)) != 3:
        raise BridgeError("SOURCE_HOST_PORTS_INVALID508")
    if urlsplit(config["backend"]).port != host["apiPort"] or int(config["listen"].rsplit(":", 1)[1]) != host["tlsPort"]:
        raise BridgeError("SOURCE_HOST_PORTS_MISMATCH508")
    if config.get("publicListen"):
        public = int(config["publicListen"].rsplit(":", 1)[1])
        if public in ports:
            raise BridgeError("SOURCE_HOST_PORTS_MISMATCH508")
        ports.append(public)
    return sorted(ports)


def _confirm_ports_stopped(service, ports):
    # An SCM stop can leave failed-to-kill children behind. No listener, even an
    # unrelated new owner of one of these ports, is interpreted as stopped.
    occupied = service.listening_ports().intersection(ports)
    if occupied:
        raise BridgeError("SOURCE_CHILD_LISTENER_REMAINS508")
    return {"addressFamilies": ["IPv4", "IPv6"], "ports": ports, "allAbsent": True}


def export_bridge508(config_path, source_export, identity, output, *, controller=None):
    """Explicit private export. Original host/service configuration is audit-only."""
    migration = _migration(); identity = migration.read_identity508(identity)
    config, config_bytes, files, info = _source(config_path)
    export_envelope = _envelope(source_export)
    export = migration.verify_receipt(export_envelope, "source-export508", identity["publicKey"])
    binding = _binding(export, info)
    bootstrap, bootstrap_commitment = _source_bootstrap508(config_path, info)
    if bootstrap_commitment != binding["serverBootstrapCommitment508"]:
        raise BridgeError("SOURCE_BOOTSTRAP_CHANGED508")
    if export["sourceNodeId"] != identity["nodeId"] or export.get("sourceFrozen") is not True:
        raise BridgeError("SOURCE_OPERATOR_MISMATCH508")
    home, host_bytes, expected_command = _layout(config_path, info["schoolId"])
    service = controller or WindowsService508("IntegratedSchool-" + info["schoolId"])
    try:
        original_service = service.snapshot(); _owned_service(original_service, info["schoolId"], expected_command)
    finally:
        if controller is None:
            service.close()
    files.update({"bootstrap.private": bootstrap, "original-bridge-config.private.json": config_bytes, "original-host-config.private.json": host_bytes, "original-service-config.private.json": canonical(original_service) + b"\n", "school-connection.public.json": canonical(info["profile"]) + b"\n", "source-export.receipt.json": canonical(export_envelope) + b"\n"})
    payload = {"format": 508, "kind": "bridge-export508", **binding, "profileSha256": info["profileSha256"], "files": {name: _bundle_file508(name, value) for name, value in files.items()}, "scope": "LAN435 profile, TLS certificate/key, peer secret, original attendance/bootstrap secret, original host/bridge/service configuration; database and external backups are separate"}
    manifest = _sign(payload, identity)
    stream = io.BytesIO()
    with zipfile.ZipFile(stream, "w", compression=zipfile.ZIP_DEFLATED) as archive:
        for name, value in sorted(files.items()):
            archive.writestr(name, value)
        archive.writestr("bridge-export.receipt.json", canonical(manifest) + b"\n")
    _write_new(output, stream.getvalue())
    return {"format": 508, "schoolId": info["schoolId"], "bridgeIdentitySha256": info["bridgeIdentitySha256"], "bundleSha256": digest(stream.getvalue()), "files": len(files), "containsPrivateOperationalKeys": True}


def _bundle(path, source_public_key):
    raw = _read(path, 512 * 1024, True)
    expected = {"server-cert.pem", "server-key.pem", "peer-secret.private", "bootstrap.private", "original-bridge-config.private.json", "original-host-config.private.json", "original-service-config.private.json", "school-connection.public.json", "source-export.receipt.json", "bridge-export.receipt.json"}
    try:
        with zipfile.ZipFile(io.BytesIO(raw)) as archive:
            entries = archive.infolist()
            if len(entries) != len(expected) or {entry.filename for entry in entries} != expected or any(entry.file_size > 131072 or entry.flag_bits & 1 or stat.S_ISLNK(entry.external_attr >> 16) for entry in entries) or sum(entry.file_size for entry in entries) > 512 * 1024:
                raise BridgeError("BRIDGE_BUNDLE_CONTENTS_INVALID508")
            files = {entry.filename: archive.read(entry) for entry in entries}
    except BridgeError:
        raise
    except (zipfile.BadZipFile, RuntimeError) as error:
        raise BridgeError("BRIDGE_BUNDLE_INVALID508") from error
    migration = _migration()
    manifest_envelope = _json(files.pop("bridge-export.receipt.json"))
    manifest = migration.verify_receipt(manifest_envelope, "bridge-export508", source_public_key)
    if manifest.get("files") != {name: _bundle_file508(name, value) for name, value in files.items()}:
        raise BridgeError("BRIDGE_BUNDLE_HASH_MISMATCH508")
    if bootstrap_commitment508(files["bootstrap.private"]) != manifest.get("serverBootstrapCommitment508"):
        raise BridgeError("BUNDLE_BOOTSTRAP_COMMITMENT_MISMATCH508")
    profile = _json(files["school-connection.public.json"])
    info = _identity(profile, files["server-cert.pem"], files["server-key.pem"], files["peer-secret.private"])
    _binding(manifest, info)
    if manifest.get("profileSha256") != info["profileSha256"]:
        raise BridgeError("BRIDGE_BUNDLE_PROFILE_MISMATCH508")
    export = migration.verify_receipt(_json(files["source-export.receipt.json"]), "source-export508", source_public_key)
    _same_binding(manifest, export)
    if export["sourceNodeId"] != digest(base64.b64decode(source_public_key, validate=True)) or export.get("sourceFrozen") is not True:
        raise BridgeError("SOURCE_OPERATOR_MISMATCH508")
    original = _json(files["original-bridge-config.private.json"])
    if original.get("profile") != profile or _json(files["original-host-config.private.json"]).get("schoolId") != profile["schoolId"]:
        raise BridgeError("BRIDGE_BUNDLE_PROFILE_MISMATCH508")
    validate_physical508(original)
    return files, manifest_envelope, info, original


def stage_bridge508(bundle, source_public_key, destination_verified, identity, target, backend, listen, public_listen=""):
    """Write a new, inactive target only after the destination DB was verified."""
    migration = _migration(); identity = migration.read_identity508(identity)
    files, export_envelope, info, original = _bundle(bundle, source_public_key)
    verified_envelope = _envelope(destination_verified)
    verified = migration.verify_receipt(verified_envelope, "destination-verified508", identity["publicKey"])
    binding = _binding(verified, info); _same_binding(export_envelope["payload"], verified)
    if verified["destinationNodeId"] != identity["nodeId"]:
        raise BridgeError("DESTINATION_OPERATOR_MISMATCH508")
    if verified.get("databaseVerified") is not True or verified.get("destinationState") != "Verified":
        raise BridgeError("DESTINATION_DATABASE_NOT_VERIFIED508")
    target = _unlinked(Path(target))
    config = dict(original, backend=backend, listen=listen, publicListen=public_listen, certFile=str(target / "server-cert.pem"), keyFile=str(target / "server-key.pem"), peerSecretFile=str(target / "peer-secret.private"))
    validate_physical508(config)
    # Every validation precedes directory creation. Existing targets are never reused.
    _new_directory(target)
    for name in ("server-cert.pem", "server-key.pem", "peer-secret.private", "bootstrap.private", "school-connection.public.json"):
        _write_new(target / name, files[name])
    _write_new(target / "local-host.json", canonical(config) + b"\n")
    _write_new(target / "destination-verified.receipt.json", canonical(verified_envelope) + b"\n")
    payload = {"format": 508, "kind": "bridge-staged508", **binding, "profileSha256": info["profileSha256"], "sourcePublicKey": source_public_key, "destinationPublicKey": identity["publicKey"], "configurationSha256": digest(canonical(config) + b"\n"), "verifiedReceiptSha256": migration.receipt_hash(verified_envelope), "bridgeExportReceiptSha256": migration.receipt_hash(export_envelope), "activated": False}
    envelope = _sign(payload, identity, target / "bridge-staged.receipt.json")
    return {"format": 508, "schoolId": info["schoolId"], "bridgeIdentitySha256": info["bridgeIdentitySha256"], "stageReceiptSha256": migration.receipt_hash(envelope), "activated": False}


def stop_source_bridge508(config_path, committed_receipt, identity, output, *, controller=None):
    """Called only after DB Retired commits and the source PG connection closes."""
    migration = _migration(); identity = migration.read_identity508(identity)
    config, _, _, info = _source(config_path); committed_envelope = _envelope(committed_receipt)
    committed = migration.verify_receipt(committed_envelope, "retirement-committed508", identity["publicKey"])
    binding = _binding(committed, info)
    if inspect_source_bootstrap508(config_path)["serverBootstrapCommitment508"] != binding["serverBootstrapCommitment508"]:
        raise BridgeError("SOURCE_BOOTSTRAP_CHANGED508")
    if committed["sourceNodeId"] != identity["nodeId"] or committed.get("sourceDatabaseState") != "Retired":
        raise BridgeError("DATABASE_RETIREMENT_UNCONFIRMED508")
    if not _HEX.fullmatch(str(committed.get("verifiedReceiptSha256", ""))):
        raise BridgeError("DATABASE_VERIFICATION_RECEIPT_REQUIRED508")
    home, host_bytes, expected_command = _layout(config_path, info["schoolId"])
    source_ports = _source_ports(config, host_bytes)
    service = controller or WindowsService508("IntegratedSchool-" + info["schoolId"])
    marker = home / "bridge" / "migration-retired508.json"
    marker_bytes = canonical(committed_envelope) + b"\n"
    try:
        _owned_service(service.snapshot(), info["schoolId"], expected_command)
        if marker.exists():
            if _read(marker, 2 * 1024 * 1024, True) != marker_bytes:
                raise BridgeError("RETIREMENT_MARKER_CONFLICT508")
        else:
            _write_new(marker, marker_bytes)
        stopped = service.disable_and_stop()
        _owned_service(stopped, info["schoolId"], expected_command)
        if stopped.get("state") != "Stopped" or stopped.get("startMode") != "Disabled" or stopped.get("processId") != 0:
            raise BridgeError("SOURCE_BRIDGE_STOP_UNCONFIRMED508")
        listeners = _confirm_ports_stopped(service, source_ports)
        # A failed stop can be retried; its durable marker always remains.
        if _read(marker, 2 * 1024 * 1024, True) != marker_bytes or inspect_bridge508(config_path)["bridgeIdentitySha256"] != info["bridgeIdentitySha256"]:
            raise BridgeError("SOURCE_CHANGED_DURING_STOP508")
        payload = {"format": 508, "kind": "source-stop508", **binding, "retirementCommittedReceiptSha256": migration.receipt_hash(committed_envelope), "bridgeStopped": True, "restartDisabled": True, "stoppedService": stopped, "listeners": listeners, "markerSha256": digest(marker_bytes)}
        return _sign(payload, identity, output)
    finally:
        if controller is None:
            service.close()


def _stage(target):
    target = _unlinked(Path(target)); _assert_private(target)
    migration = _migration()
    stage_envelope = _json(_read(target / "bridge-staged.receipt.json", 2 * 1024 * 1024, True))
    # The protected local stage receipt is the installed trust anchor; network
    # input never selects its key or path, and no private migration key is needed.
    stage = migration.verify_receipt(stage_envelope, "bridge-staged508", stage_envelope.get("publicKey"))
    config_bytes = _read(target / "local-host.json", 16384, True)
    info = inspect_bridge508(target / "local-host.json"); _binding(stage, info)
    if bootstrap_commitment508(_read_bootstrap508(target / "bootstrap.private")) != stage.get("serverBootstrapCommitment508"):
        raise BridgeError("STAGED_BOOTSTRAP_CHANGED508")
    if digest(config_bytes) != stage.get("configurationSha256") or stage.get("destinationPublicKey") != stage_envelope["publicKey"] or stage["destinationNodeId"] != digest(base64.b64decode(stage_envelope["publicKey"], validate=True)):
        raise BridgeError("STAGED_BRIDGE_CHANGED508")
    verified_envelope = _json(_read(target / "destination-verified.receipt.json", 2 * 1024 * 1024, True))
    verified = migration.verify_receipt(verified_envelope, "destination-verified508", stage["destinationPublicKey"])
    _same_binding(stage, verified)
    if migration.receipt_hash(verified_envelope) != stage.get("verifiedReceiptSha256"):
        raise BridgeError("DESTINATION_VERIFICATION_MISMATCH508")
    return stage, stage_envelope, info


def verify_staged_server508(target):
    stage, _, info = _stage(target)
    return {**_binding(stage), "sourcePublicKey": stage["sourcePublicKey"],
            "destinationPublicKey": stage["destinationPublicKey"],
            "verifiedReceiptSha256": stage["verifiedReceiptSha256"],
            "profileSha256": info["profileSha256"]}


def api_environment508(target, environment=None):
    """Bind the API to the exact protected staged attendance secret at startup."""
    stage = verify_staged_server508(target)
    target = _unlinked(Path(target))
    secret = target / "bootstrap.private"
    result = dict(os.environ if environment is None else environment)
    if result.get("SCHOOL_BOOTSTRAP_KEY"):
        raise BridgeError("DIRECT_BOOTSTRAP_ENVIRONMENT_REFUSED508")
    configured = result.get("SCHOOL_BOOTSTRAP_KEY_FILE")
    if configured and _unlinked(Path(configured)) != secret:
        raise BridgeError("BOOTSTRAP_FILE_ENVIRONMENT_MISMATCH508")
    result.pop("SCHOOL_BOOTSTRAP_KEY", None)
    result["SCHOOL_BOOTSTRAP_KEY_FILE"] = str(secret)
    # Return paths/environment only to the launcher, never to the CLI output.
    return result


def _activation(target, retirement, active):
    migration = _migration(); stage, stage_envelope, info = _stage(target)
    retired_envelope = _envelope(retirement); active_envelope = _envelope(active)
    retired = migration.verify_receipt(retired_envelope, "source-retired508", stage["sourcePublicKey"])
    activated = migration.verify_receipt(active_envelope, "destination-active508", stage["destinationPublicKey"])
    _same_binding(stage, retired); _same_binding(stage, activated)
    if retired.get("sourceDatabaseState") != "Retired" or retired.get("bridgeStopped") is not True or retired.get("restartDisabled") is not True or not _HEX.fullmatch(str(retired.get("stopReceiptSha256", ""))) or retired.get("verifiedReceiptSha256") != stage["verifiedReceiptSha256"]:
        raise BridgeError("SOURCE_RETIREMENT_UNCONFIRMED508")
    if activated.get("destinationDatabaseState") != "Active" or activated.get("serverBootstrapVerified508") is not True or activated.get("retirementReceiptSha256") != migration.receipt_hash(retired_envelope):
        raise BridgeError("DESTINATION_ACTIVATION_UNCONFIRMED508")
    return stage, stage_envelope, info, retired_envelope, active_envelope


def activate_bridge508(target, retirement, active, identity):
    migration = _migration(); identity = migration.read_identity508(identity)
    stage, stage_envelope, info, retired, activated = _activation(target, retirement, active)
    if identity["nodeId"] != stage["destinationNodeId"] or identity["publicKey"] != stage["destinationPublicKey"]:
        raise BridgeError("DESTINATION_OPERATOR_MISMATCH508")
    target = Path(target)
    _write_same_or_new(target / "source-retired.receipt.json", canonical(retired) + b"\n")
    _write_same_or_new(target / "destination-active.receipt.json", canonical(activated) + b"\n")
    payload = {"format": 508, "kind": "bridge-active508", **_binding(stage), "stageReceiptSha256": migration.receipt_hash(stage_envelope), "retirementReceiptSha256": migration.receipt_hash(retired), "activeReceiptSha256": migration.receipt_hash(activated), "configurationSha256": stage["configurationSha256"], "activated": True}
    envelope = _sign(payload, identity)
    _write_same_or_new(target / "bridge-active.receipt.json", canonical(envelope) + b"\n")
    return {"format": 508, "schoolId": info["schoolId"], "bridgeIdentitySha256": info["bridgeIdentitySha256"], "activated": True, "processStarted": False}


def verify_activation508(target):
    target = Path(target); migration = _migration()
    stage, stage_envelope, info, retired, active = _activation(target, target / "source-retired.receipt.json", target / "destination-active.receipt.json")
    receipt = migration.verify_receipt(_json(_read(target / "bridge-active.receipt.json", 2 * 1024 * 1024, True)), "bridge-active508", stage["destinationPublicKey"])
    _same_binding(stage, receipt)
    if receipt.get("activated") is not True or receipt.get("stageReceiptSha256") != migration.receipt_hash(stage_envelope) or receipt.get("retirementReceiptSha256") != migration.receipt_hash(retired) or receipt.get("activeReceiptSha256") != migration.receipt_hash(active) or receipt.get("configurationSha256") != stage["configurationSha256"]:
        raise BridgeError("BRIDGE_ACTIVATION_MISMATCH508")
    return info


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    commands = parser.add_subparsers(dest="command", required=True)
    inspect = commands.add_parser("inspect"); inspect.add_argument("--config", required=True)
    export = commands.add_parser("export"); export.add_argument("--config", required=True); export.add_argument("--source-export", required=True); export.add_argument("--identity", required=True); export.add_argument("--output", required=True)
    stage = commands.add_parser("stage")
    for name in ("bundle", "source-public-key", "destination-verified", "identity", "target", "backend", "listen"):
        stage.add_argument("--" + name, required=True)
    stage.add_argument("--public-listen", default="")
    stop = commands.add_parser("stop-source")
    for name in ("config", "committed-receipt", "identity", "output"):
        stop.add_argument("--" + name, required=True)
    activate = commands.add_parser("activate")
    for name in ("target", "retirement", "active", "identity"):
        activate.add_argument("--" + name, required=True)
    verify = commands.add_parser("verify-active"); verify.add_argument("--target", required=True)
    run = commands.add_parser("run"); run.add_argument("--target", required=True); run.add_argument("--bridge", required=True)
    api = commands.add_parser("run-api"); api.add_argument("--target", required=True); api.add_argument("--api", required=True)
    args = parser.parse_args()
    try:
        if args.command == "inspect":
            result = {**inspect_bridge508(args.config), **inspect_source_bootstrap508(args.config)}
        elif args.command == "export":
            result = export_bridge508(args.config, args.source_export, args.identity, args.output)
        elif args.command == "stage":
            result = stage_bridge508(args.bundle, args.source_public_key, args.destination_verified, args.identity, args.target, args.backend, args.listen, args.public_listen)
        elif args.command == "stop-source":
            envelope = stop_source_bridge508(args.config, args.committed_receipt, args.identity, args.output)
            result = {"schoolId": envelope["payload"]["schoolId"], "bridgeStopped": True, "restartDisabled": True}
        elif args.command == "activate":
            result = activate_bridge508(args.target, args.retirement, args.active, args.identity)
        elif args.command == "run-api":
            environment = api_environment508(args.target)
            executable = _unlinked(Path(args.api))
            if not executable.is_file() or executable.name not in {"SchoolManagement.SyncApi", "SchoolManagement.SyncApi.exe"}:
                raise BridgeError("SCHOOL_API_EXECUTABLE_REQUIRED508")
            os.chdir(executable.parent)
            os.execve(str(executable), [str(executable)], environment)
        elif args.command in {"verify-active", "run"}:
            result = verify_activation508(args.target)
            if args.command == "run":
                executable = _unlinked(Path(args.bridge))
                if not executable.is_file() or not executable.is_absolute():
                    raise BridgeError("BRIDGE_EXECUTABLE_REQUIRED508")
                os.execv(str(executable), [str(executable), "local", "--config", str(Path(args.target).absolute() / "local-host.json")])
        print(json.dumps({"ok": True, **result}, ensure_ascii=True))
        return 0
    except Exception as error:
        # Avoid traceback, subprocess output, or exceptions containing config/key text.
        code = str(error) if isinstance(error, (BridgeError, _migration().MigrationError)) else type(error).__name__
        print(json.dumps({"ok": False, "error": code}, ensure_ascii=True), file=sys.stderr)
        return 1


if __name__ == "__main__":
    raise SystemExit(main())

