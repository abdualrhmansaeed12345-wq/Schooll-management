from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
from pathlib import Path
class Handler(SimpleHTTPRequestHandler):
    def do_POST(self):
        if self.path!='/result':
            self.send_error(404)
            return
        value=self.rfile.read(min(12000,int(self.headers.get('Content-Length','0')))).decode()
        tmp=Path('result.tmp')
        tmp.write_text(value,encoding='utf-8')
        tmp.replace('result.txt')
        self.send_response(200)
        self.end_headers()
ThreadingHTTPServer(('127.0.0.1',8688),Handler).serve_forever()
