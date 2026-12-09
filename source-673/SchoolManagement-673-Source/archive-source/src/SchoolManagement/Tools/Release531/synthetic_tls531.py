"""Loopback-only HTTPS front for an owned synthetic test API; never a deployment proxy."""
import http.client,http.server,os,ssl,sys
if os.environ.get('SCHOOL531_OWNED_LOOPBACK_TEST')!='true':raise SystemExit('Owned synthetic fixture only')
backend,port=int(sys.argv[1]),int(sys.argv[2])
if not all(1024<=n<=65535 for n in (backend,port)):raise SystemExit('Invalid fixture port')
class Handler(http.server.BaseHTTPRequestHandler):
 def log_message(self,*args):pass
 def do_POST(self):
  length=int(self.headers.get('Content-Length','0'))
  if length<0 or length>64*1024*1024:self.send_error(413);return
  con=http.client.HTTPConnection('127.0.0.1',backend,timeout=120)
  try:
   headers={k:v for k,v in self.headers.items() if k.lower() not in {'host','connection','content-length','transfer-encoding','proxy-authorization','proxy-authenticate','keep-alive','te','trailer','upgrade'}}
   con.request('POST',self.path,body=self.rfile.read(length),headers=headers);response=con.getresponse();body=response.read();self.send_response(response.status);self.send_header('Content-Type',response.getheader('Content-Type','application/json'));self.send_header('Content-Length',str(len(body)));self.end_headers();self.wfile.write(body)
  finally:con.close()
server=http.server.ThreadingHTTPServer(('127.0.0.1',port),Handler);context=ssl.SSLContext(ssl.PROTOCOL_TLS_SERVER);context.load_cert_chain(sys.argv[3],sys.argv[4]);server.socket=context.wrap_socket(server.socket,server_side=True);server.serve_forever()
