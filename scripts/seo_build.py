#!/usr/bin/env python3
"""Build the static KiwiFix SEO metadata from the reviewed route policy.
The repository is a static site: checked-in index.html files are the actual
page source, not a framework dist directory. This build only changes head
metadata, sitemap, feed identifiers and route redirects. It never edits body
content, forms, assets, or service IDs.
"""
import argparse, collections, html, json, re, sys
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import urljoin, urlsplit, urldefrag
from xml.etree import ElementTree as ET
ROOT = Path(__file__).resolve().parents[1]
POLICY = json.loads((ROOT/'seo/index-policy.json').read_text(encoding='utf-8'))
BASE = POLICY['canonicalOrigin']
ROUTES = POLICY['routes']
APEX = 'https://kiwifixmaintenance.co.nz/'
SCHEMA = re.compile(r'<script\b[^>]*\btype=["\']application/ld\+json["\'][^>]*>(.*?)</script>', re.I|re.S)
TAG = re.compile(r'<(?:meta|link)\b[^>]*>',re.I)
def attrs(s):
    return {k.lower():html.unescape(v) for k,_,v in re.findall(r'([\w:-]+)\s*=\s*(["\'])(.*?)\2',s,re.S)}
def raw_text(s):
    return ' '.join(html.unescape(re.sub(r'<[^>]+>',' ',s)).split())
def route_path(p):
    parent=p.parent.relative_to(ROOT).as_posix()
    return '/' if parent=='.' else '/'+parent+'/'
def file_for(route):
    return ROOT/route.lstrip('/')/'index.html'
class Page(HTMLParser):
    def __init__(self,s):
        super().__init__()
        self.metas={};self.canonicals=[];self.links=[];self.title=[];self.h1=[];self.active=set()
        self.feed(s)
    def handle_starttag(self,tag,a):
        a=dict(a)
        if tag=='meta' and a.get('name'):self.metas.setdefault(a['name'].lower(),[]).append(a.get('content',''))
        if tag=='link' and 'canonical' in (a.get('rel') or '').lower().split():self.canonicals.append(a.get('href'))
        if tag=='a' and a.get('href'):self.links.append(a['href'])
        if tag in ('h1','title'):self.active.add(tag)
    def handle_endtag(self,t):self.active.discard(t)
    def handle_data(self,d):
        for t in self.active:getattr(self,t).append(d)
    @property
    def headline(self):return ' '.join(' '.join(self.h1).split())
def normalize(s):return s.replace(APEX,BASE+'/')
def extract_graph(s):
    scripts=SCHEMA.findall(s)
    if len(scripts)!=1: raise ValueError('expected one JSON-LD graph')
    return json.loads(scripts[0])['@graph']
def exact_meta(s,name):
    return [tag for tag in TAG.findall(s) if tag.startswith('<meta') and attrs(tag).get('name','').lower()==name]
def graph_for(route,source,policy,identity):
    page=Page(source);url=BASE+route
    title=' '.join(' '.join(page.title).split())
    desc=page.metas.get('description',[''])[0]
    name=page.headline
    if not all((name,title,desc)):raise ValueError('missing page source metadata: '+route)
    scope=policy['kind']
    parent, parent_name=('/commercial/','Commercial services') if scope=='commercial-service' else ('/services/','Residential services') if scope=='residential-service' else ('/service-areas/','Service areas')
    # Breadcrumb names align with the visible trail. The area record is a case,
    # not a claim that services are available elsewhere.
    crumb_name='Auckland' if scope=='area-case' else name
    web={'@type':'WebPage','@id':url+'#webpage','url':url,'name':title,'description':desc,'inLanguage':['en-NZ','zh-Hans'],'isPartOf':{'@id':BASE+'/#website'},'publisher':{'@id':BASE+'/#organization'},'breadcrumb':{'@id':url+'#breadcrumb'}}
    crumb={'@type':'BreadcrumbList','@id':url+'#breadcrumb','itemListElement':[{'@type':'ListItem','position':1,'name':'Home','item':BASE+'/'},{'@type':'ListItem','position':2,'name':parent_name,'item':BASE+parent},{'@type':'ListItem','position':3,'name':crumb_name,'item':url}]}
    graph=[*identity,web]
    if scope.endswith('-service'):
        web['mainEntity']={'@id':url+'#service'}
        graph.append({'@type':'Service','@id':url+'#service','url':url,'name':name,'description':desc,'provider':{'@id':BASE+'/#organization'},'mainEntityOfPage':{'@id':url+'#webpage'}})
    else:
        web['about']={'@id':BASE+'/#organization'}
    graph.append(crumb)
    return {'@context':'https://schema.org','@graph':graph}
def transform(route,s,p,identity):
    i=re.search(r'</head\s*>',s,re.I)
    if not i:raise ValueError('missing head '+route)
    head,tail=s[:i.start()],s[i.start():]
    # Always preserve canonical self-reference; no unnecessary whitespace churn.
    canon=[t for t in TAG.findall(head) if t.startswith('<link') and 'canonical' in attrs(t).get('rel','').lower().split()]
    if len(canon)>1:raise ValueError('multiple canonicals '+route)
    if not canon:head += f'\n<link rel="canonical" href="{BASE+route}">\n'
    elif attrs(canon[0]).get('href')!=BASE+route:
        head=head.replace(canon[0],f'<link rel="canonical" href="{BASE+route}">')
    robot=exact_meta(head,'robots')+exact_meta(head,'googlebot')
    if p['index']:
        for t in robot:
            if re.search(r'\bnoindex\b',attrs(t).get('content',''),re.I):
                head=head.replace(t,'',1)
    else:
        if not any('noindex' in attrs(t).get('content','').lower() for t in robot):
            head += '\n<meta name="robots" content="noindex,follow">\n'
    if p['kind']=='existing':
        head=SCHEMA.sub(lambda m:normalize(m.group(0)),head)
    elif p['index'] or (route.startswith('/commercial/') and SCHEMA.search(head) and (json.loads(SCHEMA.search(head).group(1)).get('@type')=='Service' or 'data-seo-policy="route-index-v1"' in SCHEMA.search(head).group(0))):
        data=graph_for(route,s,p,identity)
        graph='<script type="application/ld+json" data-seo-policy="route-index-v1">\n'+json.dumps(data,ensure_ascii=False,indent=2).replace('</','<\\/')+'\n</script>'
        scripts=SCHEMA.findall(head)
        if scripts:
            # Only replace our generated graph; don't overwrite editorial manual markup.
            previous=SCHEMA.search(head)
            if 'data-seo-policy="route-index-v1"' not in previous.group(0):
                old=json.loads(previous.group(1))
                if old.get('@type')!='Service' or old.get('url')!=BASE+route or set(old)-{'@context','@type','name','provider','url'}:
                    raise ValueError('new manual JSON-LD; verify before build '+route)
            head=SCHEMA.sub(lambda m:graph,head,count=1)
        else:head+=graph+'\n'
    else:
        # If a previously published route is demoted, remove only our derived graph.
        head=SCHEMA.sub(lambda m:'' if 'data-seo-policy="route-index-v1"' in m.group(0) else normalize(m.group(0)),head)
    return head+tail
def main():
    parser=argparse.ArgumentParser();parser.add_argument('--check',action='store_true');args=parser.parse_args()
    actual={route_path(p) for p in ROOT.rglob('index.html') if not any(x.startswith('.') or x in ('assets','node_modules') for x in p.relative_to(ROOT).parts)}
    if actual!=set(ROUTES):raise SystemExit('Unreviewed or missing routes: '+str(sorted(actual^set(ROUTES))))
    home=file_for('/').read_bytes().decode('utf-8')
    identity=[x for x in extract_graph(normalize(home)) if x.get('@type') in ('Organization','WebSite')]
    assert len(identity)==2
    output={}
    for route,p in sorted(ROUTES.items()):
        f=file_for(route)
        output[f]=transform(route,f.read_bytes().decode('utf-8'),p,identity)
    # Generate sitemap exclusively from existing reviewed canonical indexable paths.
    ET.register_namespace('','http://www.sitemaps.org/schemas/sitemap/0.9')
    ns='{http://www.sitemaps.org/schemas/sitemap/0.9}'
    urlset=ET.Element(ns+'urlset')
    for route,p in sorted(ROUTES.items()):
        if p['index']:ET.SubElement(ET.SubElement(urlset,ns+'url'),ns+'loc').text=BASE+route
    ET.indent(urlset,space='  ')
    output[ROOT/'sitemap.xml']=ET.tostring(urlset,encoding='utf-8',xml_declaration=True).decode()+'\n'
    # Keep publication times and content; only normalize URL-shaped identifiers.
    for name in ('feed.json','feed.zh.json','feed.xml','feed.zh.xml','llms.txt'):
        f=ROOT/name;output[f]=normalize(f.read_text(encoding='utf-8'))
    # Exact existing route allowlist; no generic redirect for a missing page.
    config_path=ROOT/'vercel.json';config=json.loads(config_path.read_text())
    redirects=[]
    for route in sorted(ROUTES):
        redirects.append({'source':route+'index.html','destination':route,'permanent':True})
        if route!='/':redirects.append({'source':route.rstrip('/'),'destination':route,'permanent':True})
    config['redirects']=redirects
    output[config_path]=json.dumps(config,ensure_ascii=False,indent=2)+'\n'
    # Validate the generated static site before committing or deploying.
    pages={route:Page(output[file_for(route)]) for route in ROUTES}
    incoming=collections.defaultdict(set)
    for route,page in pages.items():
        assert page.canonicals==[BASE+route],route
        noindex=any('noindex' in x.lower() for name in ('robots','googlebot') for x in page.metas.get(name,[]))
        assert noindex!=ROUTES[route]['index'],route
        for href in page.links:
            u=urlsplit(urljoin(BASE+route,href))
            if u.netloc in ('kiwifixmaintenance.co.nz','www.kiwifixmaintenance.co.nz'):
                assert u.netloc=='www.kiwifixmaintenance.co.nz' and u.scheme=='https',(route,href)
                if u.path in ROUTES:incoming[u.path].add(route)
                elif not (u.path.startswith(('/assets/','/api/')) or u.path.rsplit('/',1)[-1] in ('feed.json','feed.zh.json','feed.xml','feed.zh.xml','sitemap.xml','llms.txt','robots.txt')):
                    raise AssertionError(('unresolved internal link',route,href))
        if ROUTES[route]['index']:
            graph=extract_graph(output[file_for(route)])
            ids={x.get('@id') for x in graph}
            assert BASE+'/#organization' in ids and BASE+'/#website' in ids,(route,ids)
            assert APEX not in json.dumps(graph),(route,'noncanonical graph reference')
            assert BASE+route+'#webpage' in ids,(route,ids)
    for route,p in ROUTES.items():
        if p['index']:assert any(ROUTES[x]['index'] for x in incoming[route]-{route}),('no inbound indexable link',route)
    sources={r['source'] for r in redirects}
    assert len(sources)==len(redirects) and not (sources&set(ROUTES))
    assert all(r['destination'] in ROUTES and r['permanent'] for r in redirects)
    assert not any(h.get('key','').lower()=='x-robots-tag' and 'noindex' in h.get('value','').lower() for rule in config.get('headers',[]) for h in rule.get('headers',[]))
    assert 'Disallow:\n' in (ROOT/'robots.txt').read_text()
    for name in ('feed.json','feed.zh.json'):
        feed=json.loads(output[ROOT/name])
        assert all(urlsplit(x['url']).path in ROUTES and ROUTES[urlsplit(x['url']).path]['index'] and x['url'].startswith(BASE+'/') for x in feed['items'])
    for name in ('feed.xml','feed.zh.xml'):
        feed=ET.fromstring(output[ROOT/name])
        assert all(x.text.startswith(BASE+'/') and ROUTES[urlsplit(x.text).path]['index'] for x in feed.findall('.//item/link'))
    dirty=[f for f,s in output.items() if f.read_bytes().decode('utf-8')!=s]
    if args.check and dirty:
        print('Build required:',len(dirty),'files',file=sys.stderr);return 1
    for f in dirty:f.write_bytes(output[f].encode('utf-8'))
    print(f'Validated {len(ROUTES)} routes; indexable={sum(x["index"] for x in ROUTES.values())}; redirects={len(redirects)}; changed={len(dirty)}')
    return 0
if __name__=='__main__':raise SystemExit(main())
