#!/usr/bin/env python3
"""Offline HTTP acceptance fixture for the reviewed static source routes."""
import concurrent.futures, json, threading, urllib.request
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import urlsplit
from pathlib import Path
from seo_build import ROOT, ROUTES, BASE, Page, file_for

config=json.loads((ROOT/'vercel.json').read_text())
redirects={x['source']:x['destination'] for x in config['redirects']}
class Handler(BaseHTTPRequestHandler):
    def log_message(self,*args):pass
    def do_GET(self):
        route=urlsplit(self.path).path
        if route in redirects:
            self.send_response(308);self.send_header('Location',redirects[route]);self.end_headers();return
        if route in ROUTES:
            data=file_for(route).read_bytes()
            self.send_response(200);self.send_header('Content-Type','text/html; charset=utf-8');self.send_header('Content-Length',str(len(data)));self.end_headers();self.wfile.write(data);return
        self.send_error(404)
class Track(urllib.request.HTTPRedirectHandler):
    def __init__(self):self.history=[]
    def redirect_request(self,req,fp,code,msg,headers,newurl):
        self.history.append((code,headers['Location']))
        return super().redirect_request(req,fp,code,msg,headers,newurl)

def main():
    with ThreadingHTTPServer(('127.0.0.1',0),Handler) as server:
        thread=threading.Thread(target=server.serve_forever,daemon=True);thread.start()
        origin='http://127.0.0.1:'+str(server.server_port)
        def check(path):
            tracker=Track(); op=urllib.request.build_opener(tracker)
            expected=redirects.get(path,path)
            with op.open(origin+path,timeout=15) as response:
                assert response.status==200
                assert tracker.history==([(308,expected)] if path in redirects else []),(path,tracker.history)
                assert urlsplit(response.url).path==expected
                doc=Page(response.read().decode('utf-8'))
                assert doc.canonicals==[BASE+expected],path
                assert (any('noindex' in x.lower() for name in ('robots','googlebot') for x in doc.metas.get(name,[]))) is (not ROUTES[expected]['index']),path
        with concurrent.futures.ThreadPoolExecutor(max_workers=8) as ex:list(ex.map(check,[*ROUTES,*redirects]))
        for path in ('/services/not-a-real-page/index.html','/commercial/not-a-real-page','/no-such-page/'):
            try:urllib.request.urlopen(origin+path,timeout=10)
            except urllib.error.HTTPError as e:assert e.code==404,path
            else:raise AssertionError(path)
        server.shutdown();thread.join()
        print(f'Offline HTTP fixture: {len(ROUTES)} canonical pages, {len(redirects)} single-hop variants, 3 missing paths passed.')
if __name__=='__main__':main()
