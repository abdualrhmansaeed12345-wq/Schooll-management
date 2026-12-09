"""Isolated CI mailbox; only synthetic messages to example.invalid are permitted."""
import asyncio, ssl, sys, json, pathlib, signal
from email import policy
from email.parser import BytesParser
from aiosmtpd.controller import Controller
from aiosmtpd.smtp import AuthResult
class Mail:
    async def handle_DATA(self, server, session, envelope):
        if envelope.rcpt_tos != ['owner@example.invalid']:
            return '550 Unknown recipient'
        msg=BytesParser(policy=policy.default).parsebytes(envelope.content)
        with pathlib.Path(sys.argv[3]).open('a') as f:
            f.write(json.dumps(msg.get_body().get_content())+'\n')
        return '250 OK'
tls=ssl.create_default_context(ssl.Purpose.CLIENT_AUTH)
tls.load_cert_chain(sys.argv[1],sys.argv[2])
srv=Controller(Mail(),hostname='127.0.0.1',port=587,tls_context=tls,require_starttls=True,
               authenticator=lambda *args:AuthResult(success=True))
srv.start()
signal.pause()
