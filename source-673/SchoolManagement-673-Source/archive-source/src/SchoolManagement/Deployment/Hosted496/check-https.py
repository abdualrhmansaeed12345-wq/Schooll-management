"""Credential-free public HTTPS health check. Does not publish, initialize or log in."""
import argparse
import json
import ssl
import sys
import urllib.request

sys.dont_write_bytecode = True
import hosted_contract494 as contract


class NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, request, file, code, message, headers, new_url):
        raise contract.ContractError("PUBLIC_HTTPS_REDIRECT_REJECTED")


def main(argv=None):
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("endpoint", help="Exact configured https://your-host/api/sync")
    args = parser.parse_args(argv)
    endpoint = contract.canonical_endpoint(args.endpoint)
    opener = urllib.request.build_opener(urllib.request.ProxyHandler({}), NoRedirect(),
                                         urllib.request.HTTPSHandler(context=ssl.create_default_context()))
    request = urllib.request.Request(endpoint, data=b'{"action":"health"}',
                                     headers={"Content-Type": "application/json", "Accept": "application/json"})
    with opener.open(request, timeout=15) as response:
        contract.require(response.status == 200 and response.url == endpoint, "PUBLIC_HTTPS_STATUS_INVALID")
        contract.require(response.headers.get_content_type() == "application/json", "PUBLIC_HTTPS_CONTENT_TYPE_INVALID")
        data = contract.parse_json(response.read(131073), 131072)
    verified = contract.validate_health(data, endpoint)
    print(json.dumps({"ok": True, "code": "HOSTED_HTTPS_READY", "tlsValidation": "system-trust-and-hostname",
                      "credentialsSent": False, "operation": "POST health", "health": verified,
                      "scope": "API capabilities and configured endpoint; not an account-login or synchronization test."}, sort_keys=True))
    return 0


if __name__ == "__main__":
    try:
        raise SystemExit(main())
    except contract.ContractError as error:
        print(json.dumps({"ok": False, "code": error.code}), file=sys.stderr)
        raise SystemExit(1)
    except Exception as error:
        print(json.dumps({"ok": False, "code": "HOSTED_HTTPS_UNCONFIRMED", "errorType": type(error).__name__}), file=sys.stderr)
        raise SystemExit(1)
