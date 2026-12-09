"""Loopback-only QA relay. Discard the response after the real backend completes."""
from http.server import BaseHTTPRequestHandler, HTTPServer
import http.client

class DropReply(BaseHTTPRequestHandler):
    def do_POST(self):
        if self.path != '/api/sync':
            self.send_error(404)
            return
        size = int(self.headers['Content-Length'])
        data = self.rfile.read(size)
        upstream = http.client.HTTPConnection('127.0.0.1', 18690, timeout=30)
        try:
            upstream.request('POST', '/api/sync', data, {'Content-Type':'application/json'})
            result = upstream.getresponse()
            result.read()
            if result.status != 200:
                self.send_error(502)
        finally:
            upstream.close()
            self.close_connection = True

HTTPServer(('127.0.0.1', 18691), DropReply).serve_forever()
