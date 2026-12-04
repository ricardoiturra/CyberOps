import argparse
from http.server import BaseHTTPRequestHandler,ThreadingHTTPServer
import json
from pathlib import Path
import re
import sys
from threading import Lock

ROOT=Path(__file__).resolve().parents[1]
sys.path.insert(0,str(ROOT))
from orchestrator.pipeline import ART, read, review, state

HERE=Path(__file__).resolve().parent
DECISIONS=Lock()
SAFE=re.compile(r'[a-z0-9][a-z0-9_-]{0,60}')
def entry(candidate,revision):
    if not SAFE.fullmatch(candidate) or not re.fullmatch(r'r[0-3]',revision):
        raise ValueError('Identificador inválido.')
    return ART/'candidates'/candidate/revision

class Room(BaseHTTPRequestHandler):
    def send(self,status,body,mime='application/json'):
        data=body if isinstance(body,bytes) else json.dumps(body,ensure_ascii=False).encode()
        self.send_response(status)
        self.send_header('Content-Type',mime)
        self.send_header('Content-Length',str(len(data)))
        self.send_header('X-Content-Type-Options','nosniff')
        self.end_headers()
        self.wfile.write(data)

    def do_GET(self):
        try:
            if self.path=='/':
                self.send(200,(HERE/'index.html').read_bytes(),'text/html; charset=utf-8');return
            if self.path=='/viewer.js':
                self.send(200,(HERE/'viewer.js').read_bytes(),'text/javascript');return
            if self.path=='/candidates':
                self.send(200,[{'candidate':p.parent.parent.name,'revision':p.parent.name,'state':state(p.parent)}
                    for p in sorted((ART/'candidates').glob('*/*/manifest.json'))]);return
            parts=self.path.strip('/').split('/')
            if len(parts) not in (4,5) or parts[0]!='r': raise FileNotFoundError()
            _,candidate,revision,file,*extra=parts
            folder=entry(candidate,revision)
            if extra:
                allowed={finding['file'] for finding in read(folder/'metrics.json')['findings']}
                route=file+'/'+extra[0]
                if file=='evidence' and route in allowed and re.fullmatch(r'[A-Za-z0-9_-]+[.]png',extra[0]):
                    self.send(200,(folder/route).read_bytes(),'image/png');return
                raise FileNotFoundError()
            if file in ('manifest.json','metrics.json','audit.json','state.json','comparison.json'):
                source=folder/file
                if file in ('audit.json','comparison.json') and not source.exists() and (folder/'manifest.json').is_file():
                    self.send(200,b'null');return
                self.send(200,read(source));return
            if file in {a['sheet'] for a in read(folder/'manifest.json')['actions'].values()}:
                self.send(200,(folder/file).read_bytes(),'image/png');return
            raise FileNotFoundError()
        except (FileNotFoundError,ValueError):
            self.send(404,{'error':'Recurso no encontrado.'})

    def do_POST(self):
        if self.path!='/review' or self.headers.get('Origin')!=f'http://127.0.0.1:{self.server.server_port}':
            self.send(403,{'error':'Se requiere el origen local de la sala.'});return
        try:
            length=int(self.headers.get('Content-Length','0'))
            if not 0<length<=8192: raise ValueError('Solicitud de tamaño inválido.')
            data=json.loads(self.rfile.read(length))
            folder=entry(data['candidate'],data['revision'])
            with DECISIONS:
                review(folder,data['decision'],data['notes'],data.get('action'),data.get('direction'))
            self.send(200,{'state':state(folder)})
        except (ValueError,KeyError,TypeError,FileNotFoundError) as exc:
            self.send(400,{'error':str(exc)})

if __name__=='__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('--port',type=int,default=4180)
    args=parser.parse_args()
    server=ThreadingHTTPServer(('127.0.0.1',args.port),Room)
    print(f'Sala QA en http://127.0.0.1:{server.server_port}',flush=True)
    server.serve_forever()
