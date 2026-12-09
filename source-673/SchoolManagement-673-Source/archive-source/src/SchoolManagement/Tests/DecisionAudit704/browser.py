"""Exercise report controls in Chrome and preserve the school images used for HTTP replay."""
import http.server
import json
import os
from pathlib import Path
import subprocess
import sys
import threading

site = Path(sys.argv[1]).resolve()
mode = sys.argv[2]
completed = threading.Event()
result = []
class Page(http.server.SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=str(site), **kwargs)
    def do_POST(self):
        if self.path not in ('/result', '/capture'):
            self.send_error(404)
            return
        length = int(self.headers['Content-Length'])
        if not 0 < length <= 5_000_000:
            self.send_error(413)
            return
        payload = self.rfile.read(length)
        if self.path == '/capture':
            capture = json.loads(payload)
            assert set(capture) == {'before','approved','end'}
            (site/'capture.json').write_bytes(payload)
        else:
            result.append(payload.decode())
        self.send_response(200)
        self.end_headers()
        if self.path == '/result':
            completed.set()

with http.server.ThreadingHTTPServer(('127.0.0.1',0), Page) as server:
    threading.Thread(target=server.serve_forever,daemon=True).start()
    if mode == 'baseline':
        p=site/'index.html'
        p.write_text(p.read_text().replace('<main id="modal">','<script>window.expectedRejection=true</script><main id="modal">'))
    args=[os.environ.get('CHROME_BIN','google-chrome'),'--headless','--no-sandbox','--disable-gpu','--disable-dev-shm-usage',
          '--user-data-dir='+str(site/'browser-profile'),f'http://127.0.0.1:{server.server_port}/?capture']
    browser=subprocess.Popen(args,stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
    try:
        if not completed.wait(50):
            raise RuntimeError('Timed out waiting for form on '+mode)
        print(result[0],flush=True)
        if not result[0].startswith('PASS'):
            raise RuntimeError('Form scenario failed')
    finally:
        browser.terminate()
        server.shutdown()
