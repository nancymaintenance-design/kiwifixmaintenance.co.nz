#!/usr/bin/env python3
"""Build the existing static KiwiFix SEO sources from seo/index-policy.json.

V3: all reviewed public routes index; index status never implies crew coverage.
The source HTML is authoritative for titles, visible bilingual article text,
links and images. The reviewed route policy supplies publication dates and
semantic relations, not fabricated licences or service locations.
"""
import argparse, collections, copy, datetime, email.utils, html, json, re, shutil, sys
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import urljoin, urlsplit
from xml.etree import ElementTree as ET
ROOT=Path(__file__).resolve().parents[1]
POLICY=json.loads((ROOT/'seo/index-policy.json').read_text(encoding='utf-8'))
BASE=POLICY['canonicalOrigin']; ROUTES=POLICY['routes']; APEX='https://kiwifixmaintenance.co.nz/'
ORG=BASE+'/#organization'; SITE=BASE+'/#website'
LANGS=['en-NZ','zh-Hans']; AUCK=POLICY['verifiedBaseArea']
SCHEMA=re.compile(r'<script\b[^>]*\btype=["\']application/ld\+json["\'][^>]*>(.*?)</script>',re.I|re.S)
TAG=re.compile(r'<(?:meta|link)\b[^>]*>',re.I)
VOID=set('area base br col embed hr img input link meta param source track wbr'.split())
FEEDS=(('feed.xml','application/rss+xml','KiwiFix Insights (English)','en-NZ'),('feed.json','application/feed+json','KiwiFix Insights (English JSON)','en-NZ'),('feed.zh.xml','application/rss+xml','KiwiFix 资讯 (简体中文)','zh-Hans'),('feed.zh.json','application/feed+json','KiwiFix 资讯 (简体中文 JSON)','zh-Hans'))
def read(f):return f.read_bytes().decode('utf-8')
def attrs(s):return {k.lower():html.unescape(v) for k,_,v in re.findall(r'([\w:-]+)\s*=\s*(["\'])(.*?)\2',s,re.S)}
def plain(s):return ' '.join(html.unescape(re.sub(r'<[^>]+>',' ',s)).split())
def normalize(s):return s.replace(APEX,BASE+'/')
def route_path(p):
    parent=p.parent.relative_to(ROOT).as_posix()
    return '/' if parent=='.' else '/'+parent+'/'
def file_for(route):return ROOT/route.lstrip('/')/'index.html'
def ref(x):return {'@id':x}
def iid(route,suffix):return BASE+route+'#'+suffix
def canonical_href(route,href):
    result=urljoin(BASE+route,href)
    u=urlsplit(result)
    if u.netloc in ('kiwifixmaintenance.co.nz','www.kiwifixmaintenance.co.nz'):
        result=normalize(result)
        assert u.scheme=='https' or result.startswith('https://'),(route,href)
    return result
def graph_from(s):
    scripts=SCHEMA.findall(s)
    if not scripts:return []
    if len(scripts)!=1:raise ValueError('unexpected multiple JSON-LD scripts')
    d=json.loads(scripts[0])
    assert isinstance(d.get('@graph'),list),'Expected reviewed JSON-LD graph'
    return d['@graph']
def node_type(g,t):return next((n for n in g if n.get('@type')==t),None)

class Node:
    def __init__(self,tag,attrs=(),parent=None):
        self.tag=tag; self.a=dict(attrs); self.parent=parent; self.children=[]
    def walk(self):
        for x in self.children:
            if isinstance(x,Node):
                yield x;yield from x.walk()
    def hasclass(self,name):return name in self.a.get('class','').split()
    def text(self):return ''.join(x.text() if isinstance(x,Node) else x for x in self.children)
    def find(self,predicate):return next((n for n in self.walk() if predicate(n)),None)
    def hidden(self):
        n=self
        while n:
            if n.a.get('aria-hidden')=='true' or 'hidden' in n.a or n.a.get('role')=='presentation':return True
            n=n.parent
        return False
class Page(HTMLParser):
    def __init__(self,s):
        super().__init__();self.root=Node('#document');self.stack=[self.root]
        self.metas={};self.canonicals=[];self.links=[];self.images=[];self.alt_fix=[];self._raw_img=[];self.feedlinks=[]
        self.feed(s);self.close()
        t=self.root.find(lambda n:n.tag=='title');h=self.root.find(lambda n:n.tag=='h1');r=self.root.find(lambda n:n.tag=='html')
        self.title=' '.join(t.text().split()) if t else ''
        self.headline=' '.join(h.text().split()) if h else ''
        self.h1node=h;self.htmlnode=r
        self.description=self.metas.get('description',[''])[0]
        def zh_text(n):
            if isinstance(n,str):return n
            if 'data-zh' in n.a:return n.a['data-zh']
            return ''.join(zh_text(x) for x in n.children)
        self.zh_title=' '.join(zh_text(h).split()) if h else ''
        self.zh_desc=(r.a.get('data-description-zh') or '') if r else ''
        self.main=self.root.find(lambda n:n.tag=='main')
    def handle_starttag(self,tag,a):
        n=Node(tag,a,self.stack[-1]);n.raw=self.get_starttag_text();self.stack[-1].children.append(n);a=n.a
        if tag=='meta' and a.get('name'):self.metas.setdefault(a['name'].lower(),[]).append(a.get('content',''))
        if tag=='link':
            if 'canonical' in (a.get('rel') or '').lower().split():self.canonicals.append(a.get('href'))
            if 'alternate' in (a.get('rel') or '').lower().split() and a.get('type') in ('application/rss+xml','application/feed+json'):self.feedlinks.append(a)
        if tag=='a' and a.get('href'):self.links.append(a['href'])
        if tag=='img':
            self.images.append(n)
            if not n.hidden() and not a.get('alt') and a.get('data-alt-en'):self.alt_fix.append(self.get_starttag_text())
        if tag not in VOID:self.stack.append(n)
    def handle_startendtag(self,t,a):
        self.handle_starttag(t,a)
        if t not in VOID:self.handle_endtag(t)
    def handle_endtag(self,t):
        for j in range(len(self.stack)-1,0,-1):
            if self.stack[j].tag==t:self.stack=self.stack[:j];break
    def handle_data(self,d):
        self.stack[-1].children.append(d)

def location_node(route):
    name=ROUTES[route]['locationName'];return {'@type':'Place','@id':iid(route,'location'),'name':name,'containedInPlace':{'@type':'Country','name':'New Zealand'},'subjectOf':ref(iid(route,'webpage'))}
def catalog_id(route):return iid(route,'offer-catalog')
def audience(p):
    return {'@type':'Audience','audienceType':p.get('audience','Commercial property owners and facility managers' if p.get('documentType')=='service-hub' and p.get('serviceMode')=='hub' else 'Property owners and managers')}
def exact_meta(s,name):return [tag for tag in TAG.findall(s) if tag.lower().startswith('<meta') and attrs(tag).get('name','').lower()==name]
def page_template(route,page):
    return {'@type':'WebPage','@id':iid(route,'webpage'),'url':BASE+route,'name':page.title,'description':page.description,'inLanguage':LANGS,'isPartOf':ref(SITE),'publisher':ref(ORG),'breadcrumb':ref(iid(route,'breadcrumb'))}
def breadcrumb_template(route,page,p):
    if p['documentType']=='area-case':parent='/service-areas/';label='Service areas';last=p['locationName']
    else:parent='/commercial/' if route.startswith('/commercial/') else '/services/';label='Commercial services' if parent=='/commercial/' else 'Residential services';last=page.headline
    return {'@type':'BreadcrumbList','@id':iid(route,'breadcrumb'),'itemListElement':[{'@type':'ListItem','position':1,'name':'Home','item':BASE+'/'},{'@type':'ListItem','position':2,'name':label,'item':BASE+parent},{'@type':'ListItem','position':3,'name':last,'item':BASE+route}]}
def service_for(route,page,p,existing=None):
    service=copy.deepcopy(existing) if existing else {'@type':'Service','@id':iid(route,'service'),'url':BASE+route,'name':page.headline,'description':page.description,'mainEntityOfPage':ref(iid(route,'webpage'))}
    service['@id']=iid(route,'service');service['url']=BASE+route;service['mainEntityOfPage']=ref(iid(route,'webpage'))
    service['serviceType']=service.get('name') or page.headline
    service['audience']=audience(p)
    if p.get('relatedOwnerRoute'):service['isRelatedTo']=ref(iid(p['relatedOwnerRoute'],'service'))
    if p['serviceMode']=='scope-enquiry':
        # Publication of a technical scope page is not confirmation of a
        # licensed provider, a booked job or the capacity to fulfil it.
        for key in ('provider','areaServed','offers','hasOfferCatalog'):service.pop(key,None)
        service['description']='Information and enquiry scope for '+page.headline+'.'
    else:
        service['provider']=ref(ORG)
        # Auckland is the only confirmed operating base and local project area.
        # Do not convert the other historical case locations into service promises.
        service['areaServed']=ref(iid(AUCK,'location'))
        if p['serviceMode']=='offered':service['offers']=ref(iid(route,'offer'))
    return service
def offer_for(route):
    return {'@type':'Offer','@id':iid(route,'offer'),'itemOffered':ref(iid(route,'service')),'offeredBy':ref(ORG),'url':BASE+route}
def catalog_for(hub,pages):
    routes=[r for r,p in ROUTES.items() if p.get('serviceMode')=='offered' and r.startswith(hub)]
    name='Residential maintenance and repair services' if hub=='/services/' else 'Commercial property maintenance services'
    offers=[offer_for(r) for r in sorted(routes)]
    return {'@type':'OfferCatalog','@id':catalog_id(hub),'name':name,'numberOfItems':len(offers),'itemListElement':offers}
def graph_for(route,raw,page,identity,pages):
    p=ROUTES[route];old=graph_from(raw)
    # Preserve IDs and accurate existing graph nodes, extending missing details.
    g=[copy.deepcopy(n) for n in old if n.get('@id') not in (ORG,SITE) and n.get('@type') not in ('OfferCatalog','Offer') and n.get('@id') not in (iid(route,'location'),iid(route,'case'),iid(route,'case-catalog'),iid(AUCK,'location'))]
    graph=[copy.deepcopy(n) for n in identity]+g
    wp=next((n for n in graph if n.get('@id')==iid(route,'webpage')),None)
    if wp is None:wp=page_template(route,page);graph.append(wp)
    wp['inLanguage']=LANGS
    # Restore/retain one breadcrumb for each detail page.
    bc=next((n for n in graph if n.get('@id')==iid(route,'breadcrumb')),None)
    if bc is None and p['documentType'] in ('service','area-case'):
        bc=breadcrumb_template(route,page,p);graph.append(bc)
    if bc:wp['breadcrumb']=ref(bc['@id'])
    mode=p.get('serviceMode')
    if mode:
        prior=node_type(graph,'Service')
        if prior:graph.remove(prior)
        service=service_for(route,page,p,prior)
        graph.append(service);wp['mainEntity']=ref(service['@id'])
        # In-scope service-bearing pages have the same location node.
        if mode!='scope-enquiry':graph.append(location_node(AUCK))
        if mode=='offered':graph.append(offer_for(route))
        if route in ('/services/','/commercial/'):graph.append(catalog_for(route,pages));service['hasOfferCatalog']=ref(catalog_id(route))
        elif route=='/residential/':service['hasOfferCatalog']=ref(catalog_id('/services/'))
    elif p['documentType']=='area-case':
        wp['name']=page.title;wp['description']=page.description
        place=location_node(route);graph.append(place)
        about=[ref(iid(r,'service')) for r in p['relatedServiceRoutes']]
        case={'@type':'CreativeWork','@id':iid(route,'case'),'url':BASE+route,'name':p['locationName']+' – '+p['caseTitle'],'description':p.get('caseDescription',page.description),'inLanguage':LANGS,'contentLocation':ref(place['@id']),'about':about,'publisher':ref(ORG),'mainEntityOfPage':ref(wp['@id'])}
        graph.append(case);wp['mainEntity']=ref(case['@id']);wp['about']=[ref(place['@id']),*about];wp['spatialCoverage']=ref(place['@id'])
        if p.get('dateModified'):wp['dateModified']=p['dateModified']
        if bc:bc['itemListElement'][-1]['name']=p['locationName']
    elif p['documentType']=='article':
        article=node_type(graph,'Article')
        assert article and article['@id']==iid(route,'article'),route
        article.update({'datePublished':p['datePublished'],'dateModified':p['dateModified'],'about':[ref(iid(r,'service')) for r in p['relatedServiceRoutes']],'author':ref(ORG),'publisher':ref(ORG),'inLanguage':LANGS})
        # Existing title/description and stable Article ID are untouched.
        wp['dateModified']=p['dateModified'];wp['about']=article['about'];wp['mainEntity']=ref(article['@id'])
    elif route=='/service-areas/':
        case_routes=[r for r,p in sorted(ROUTES.items()) if p['documentType']=='area-case']
        items=[{'@type':'ListItem','position':i,'name':ROUTES[r]['locationName']+' – '+ROUTES[r]['caseTitle'],'url':BASE+r,'item':ref(iid(r,'webpage'))} for i,r in enumerate(case_routes,1)]
        graph.append({'@type':'ItemList','@id':iid(route,'case-catalog'),'name':'KiwiFix location project records','numberOfItems':len(items),'itemListElement':items})
        wp['mainEntity']=ref(iid(route,'case-catalog'))
    assert len({n['@id'] for n in graph})==len(graph),(route,'duplicate graph IDs')
    return {'@context':'https://schema.org','@graph':graph}
def feed_discovery(head,route):
    if route not in ('/','/insights/') and ROUTES[route]['documentType']!='article':return head
    existing=[t for t in TAG.findall(head) if t.lower().startswith('<link') and attrs(t).get('type') in ('application/rss+xml','application/feed+json') and attrs(t).get('rel')=='alternate']
    if existing:
        assert len(existing)==4 and {attrs(t).get('href') for t in existing}=={BASE+'/'+f for f,_,_,_ in FEEDS},(route,existing)
        return head
    return head+'\n'+'\n'.join(f'<link rel="alternate" type="{typ}" title="{title}" href="{BASE}/{f}">' for f,typ,title,lang in FEEDS)+'\n'
def transform(route,raw,page,identity,pages):
    p=ROUTES[route]
    i=re.search(r'</head\s*>',raw,re.I)
    if not i:raise ValueError('missing head '+route)
    head,tail=raw[:i.start()],raw[i.start():]
    # Keep canonical definition exactly where it already lives.
    canon=[t for t in TAG.findall(head) if t.lower().startswith('<link') and 'canonical' in attrs(t).get('rel','').lower().split()]
    assert len(canon)==1 and attrs(canon[0])['href']==BASE+route,route
    for t in exact_meta(head,'robots')+exact_meta(head,'googlebot'):
        if re.search(r'\bnoindex\b',attrs(t).get('content',''),re.I):head=head.replace(t,'',1)
    data=graph_for(route,raw,page,identity,pages)
    graph='<script type="application/ld+json" data-seo-policy="route-index-v3">\n'+json.dumps(data,ensure_ascii=False,indent=2).replace('</','<\\/')+'\n</script>'
    if SCHEMA.search(head):head=SCHEMA.sub(lambda m:graph,head,count=1)
    else:head+=graph+'\n'
    head=feed_discovery(head,route)
    if route=='/':
        head=re.sub(r'(<html\b[^>]*\blang=["\'])en(["\'])',r'\g<1>en-NZ\2',head,count=1)
        head=re.sub(r'(<html[^>]*>)\r(?=\n)',r'\1',head,count=1)
    # Only meaningful non-hidden images with explicit existing translated alt
    # metadata are filled; decorative/aria-hidden blanks remain as intended.
    for tag in page.alt_fix:
        a=attrs(tag);alt=html.escape(a['data-alt-en'],quote=True)
        updated=re.sub(r'\balt\s*=\s*(["\'])\1',lambda m:'alt="'+alt+'"',tag,count=1)
        if updated==tag and 'alt' not in a:updated=tag[:4]+' alt="'+alt+'"'+tag[4:]
        if tag in tail:tail=tail.replace(tag,updated,1)
        elif tag in head:head=head.replace(tag,updated,1)
    # Six inspected meaningful initial illustrations, using the site's
    # existing static-alt language hook where the image itself is static.
    reviewed=POLICY.get('reviewedImageAlt',{}).get(route,{})
    for src,record in reviewed.items():
        matches=[n for n in page.images if n.a.get('src')==src and n.parent.hasclass(record['containerClass']) and not n.hidden()]
        assert len(matches)==1,(route,src,len(matches))
        tag=matches[0].raw;a=attrs(tag);assert tail.count(tag)==1,(route,src,'ambiguous tag')
        assert a.get('alt','') in ('',record['en']),(route,src,'unexpected editorial alt change')
        updated=re.sub(r'\balt\s*=\s*(["\']).*?\1',lambda m:'alt="'+html.escape(record['en'],quote=True)+'"',tag,count=1)
        if record['static']:
            for lang in ('en','zh'):
                key='data-static-alt-'+lang
                if key not in a:updated=updated[:-2]+' '+key+'="'+html.escape(record[lang],quote=True)+'"/>' if updated.endswith('/>') else updated[:-1]+' '+key+'="'+html.escape(record[lang],quote=True)+'">'
        tail=tail.replace(tag,updated,1)
    return head+tail

def localized(n,lang,route,keep_markup=True):
    """Read the exact existing bilingual HTML content; keep actual hrefs."""
    if isinstance(n,str):return html.escape(n)
    if n.tag in ('script','style','button','svg','nav','address') or n.hidden():return ''
    key='data-en' if lang=='en-NZ' else 'data-zh'
    has_nested_link=any(c.tag=='a' for c in n.walk())
    if key in n.a and not has_nested_link:
        content=html.escape(n.a[key])
    else:content=''.join(localized(c,lang,route,keep_markup) for c in n.children)
    if n.tag=='a':
        href=canonical_href(route,n.a.get('href',''))
        return '<a href="'+html.escape(href,quote=True)+'">'+content+'</a>' if n.a.get('href') else content
    if n.tag=='img':
        src=n.a.get('src')
        if not src:return ''
        alt=n.a.get('data-alt-en' if lang=='en-NZ' else 'data-alt-zh') or n.a.get('alt','')
        return '<img src="'+html.escape(canonical_href(route,src),quote=True)+'" alt="'+html.escape(alt,quote=True)+'">'
    if n.tag in ('p','h2','h3','h4','h5','h6','ul','ol','li','blockquote','strong','em','figure','figcaption','dl','dt','dd','code'):
        return '<'+n.tag+'>'+content+'</'+n.tag+'>'
    if n.tag=='br':return '<br>'
    return content
def article_content(page,lang,route):
    art=page.main.find(lambda n:n.tag=='article' and n.hasclass('kf-research-article'))
    assert art,route
    lead=art.find(lambda n:n.hasclass('p-hero-lead'));body=art.find(lambda n:n.hasclass('p-guide-copy'))
    assert lead and body,route
    # Preserve source author's visible contact block without inventing an author.
    meta='<dl><dt>Author</dt><dd>KiwiFix</dd><dt>Phone</dt><dd>Tim 0226 833 620</dd><dt>Email</dt><dd>kiwifixmaintenance1@gmail.com</dd></dl>' if lang=='en-NZ' else '<dl><dt>作者</dt><dd>KiwiFix</dd><dt>联系电话</dt><dd>Tim 0226 833 620</dd><dt>邮箱</dt><dd>kiwifixmaintenance1@gmail.com</dd></dl>'
    parts=[meta,localized(lead,lang,route)]
    # Top-level editorial sections, excluding interactive reserved guide blocks.
    for sec in body.children:
        if isinstance(sec,Node) and sec.tag=='section' and sec.hasclass('p-copy-section'):
            for n in sec.children:
                if isinstance(n,Node) and n.tag in ('p','h2','h3','h4','ul','ol','blockquote','figure'):
                    parts.append(localized(n,lang,route))
    assert len(parts)>3,(route,len(parts))
    # Preserve existing article service links even when their labelled entry is
    # in the adjacent Related work section rather than the editorial paragraph.
    already={urlsplit(x).path for x in Page(''.join(parts)).links}
    related=[]
    for target in ROUTES[route]['relatedServiceRoutes']:
        if target in already:continue
        anchors=[n for n in page.main.walk() if n.tag=='a' and n.a.get('href') and urlsplit(urljoin(BASE+route,n.a['href'])).path==target]
        assert anchors,(route,target,'missing visible related service link')
        a=next((n for n in anchors if n.hasclass('p-related-service') or n.hasclass('kf-article-service-link')),anchors[0])
        related.append('<li>'+localized(a,lang,route)+'</li>')
    if related:parts.append(('<h2>Related services</h2>' if lang=='en-NZ' else '<h2>相关维修服务</h2>')+'<ul>'+''.join(related)+'</ul>')
    return '\n'.join(parts)
def feed_output(pages,graphs):
    outputs={}
    atom='http://www.w3.org/2005/Atom';dc='http://purl.org/dc/elements/1.1/';content='http://purl.org/rss/1.0/modules/content/';media='http://search.yahoo.com/mrss/';dcterms='http://purl.org/dc/terms/'
    for pre,ns in [('atom',atom),('dc',dc),('content',content),('media',media),('dcterms',dcterms)]:ET.register_namespace(pre,ns)
    for suffix,lang in [('', 'en-NZ'),('.zh','zh-Hans')]:
        jf=ROOT/('feed'+suffix+'.json');xf=ROOT/('feed'+suffix+'.xml')
        j=json.loads(read(jf)); original_ids=[x['id'] for x in j['items']]
        for item in j['items']:
            route=urlsplit(item['url']).path;p=ROUTES[route];page=pages[route];article=node_type(graphs[route]['@graph'],'Article')
            assert p['documentType']=='article' and item['id']==iid(route,'article'+(':zh-Hans' if suffix else ''))
            item['title']=article['headline'] if lang=='en-NZ' else article['alternativeHeadline']
            item['summary']=article['description'] if lang=='en-NZ' else page.zh_desc or item['summary']
            item['content_html']=article_content(page,lang,route)
            item['image']=article['image'];item['authors']=[{'name':'KiwiFix','url':BASE+'/about-us/'}]
            item['date_published']=p['datePublished'];item['date_modified']=p['dateModified'];item['language']=lang
            item['tags']=[pages[r].headline if lang=='en-NZ' else pages[r].zh_title for r in p['relatedServiceRoutes']]
        assert [x['id'] for x in j['items']]==original_ids and len(original_ids)==9
        j['home_page_url']=BASE+'/insights/';j['feed_url']=BASE+'/'+jf.name;j['language']=lang
        rss=ET.Element('rss',{'version':'2.0'});ch=ET.SubElement(rss,'channel')
        def element(parent,tag,value,attr=None):e=ET.SubElement(parent,tag,attr or {});e.text=str(value);return e
        for key in ('title','description'):element(ch,key,j[key])
        element(ch,'link',j['home_page_url']);element(ch,'language',lang);ET.SubElement(ch,'{'+atom+'}link',{'href':BASE+'/'+xf.name,'type':'application/rss+xml','rel':'self'})
        for it in j['items']:
            i=ET.SubElement(ch,'item')
            element(i,'guid',it['id'],{'isPermaLink':'false'});element(i,'title',it['title']);element(i,'link',it['url']);element(i,'description',it['summary'])
            element(i,'{'+dc+'}creator','KiwiFix');element(i,'pubDate',email.utils.format_datetime(datetime.datetime.fromisoformat(it['date_published'].replace('Z','+00:00')),usegmt=True));element(i,'{'+dcterms+'}modified',it['date_modified'])
            for tag in it['tags']:element(i,'category',tag)
            ET.SubElement(i,'{'+media+'}content',{'url':it['image'],'medium':'image'})
            element(i,'{'+content+'}encoded',it['content_html'])
        ET.indent(rss,space='  ')
        outputs[jf]=json.dumps(j,ensure_ascii=False,indent=2)+'\n'
        outputs[xf]=ET.tostring(rss,encoding='utf-8',xml_declaration=True).decode()+'\n'
    return outputs

def llms_output(pages,identity):
    org=next(n for n in identity if n['@id']==ORG);addr=org['address']
    lines=['# KiwiFix Maintenance Limited','','> KiwiFix is a New Zealand property maintenance, repair and renovation business based in Rosedale, Auckland. The service and case pages describe the existing work and enquiry topics; availability, regulated trade requirements, travel and scope must be confirmed for each job.','','## Organisation and contact','',f'- Legal name: {org["legalName"]}; NZBN 9429053466259; company number 9407564.',f'- [Official company registration]({org["sameAs"][0]})',f'- Registered office: {addr["streetAddress"]}, {addr["addressLocality"]} {addr["postalCode"]}, New Zealand.',f'- Call Tim: +64 22 683 3620 (0226 833 620); email {org["email"]}.',f'- [Official homepage]({BASE}/)',f'- [About and registration]({BASE}/about-us/)',f'- [Quote and contact]({BASE}/contact/)',f'- [FAQ]({BASE}/faq/)', '', '## Residential maintenance and repair','',f'- [Residential overview]({BASE}/residential/)',f'- [Residential service directory]({BASE}/services/)','','The directories below separate published service scopes from technical enquiry topics; listing a page does not establish a trade qualification or guarantee fulfilment.']
    for hub,title in [('/services/','Residential'),('/commercial/','Commercial property maintenance')]:
        if hub=='/commercial/':lines+=['','## Commercial property maintenance','',f'- [Commercial service directory]({BASE}/commercial/)','']
        else:lines+=['']
        service_routes=[(route,p) for route,p in sorted(ROUTES.items()) if p['documentType']=='service' and route.startswith(hub)]
        lines+=['','### Published service scopes','']
        for route,p in service_routes:
            if p['serviceMode']!='offered':continue
            page=pages[route]
            # Use the source metadata, never copied body text or added promises.
            lines.append(f'- [{page.headline}]({BASE+route}): {page.description.strip()}')
        lines+=['','### Technical enquiry topics','',
                'The following pages provide technical scope and inspection guidance. Confirm capability, applicable qualifications and availability for each job before arranging work.']
        for route,p in service_routes:
            if p['serviceMode']=='scope-enquiry':
                lines.append(f'- [{pages[route].headline}]({BASE+route})')
    lines+=['','## Locations and project records','','We are based in Auckland. Other pages are records of previously shown work, not promises of nationwide dispatch or local offices. Contact KiwiFix to check the actual location, availability and applicable work requirements.','',f'- [Location and service-area overview]({BASE}/service-areas/)']
    for route,p in sorted(ROUTES.items()):
        if p['documentType']=='area-case':
            lines.append(f'- [{p["title"]}]({BASE+route}): Project record — {p["caseTitle"]}. {p.get("caseDescription",pages[route].description)}')
    lines+=['','## Technical articles and guidance','',f'- [Insights]({BASE}/insights/)']
    for route,p in sorted(ROUTES.items()):
        if p['documentType']=='article':lines.append(f'- [{pages[route].headline}]({BASE+route})')
    lines+=['','## Languages and machine-readable resources','','The same canonical pages support English (en-NZ) and Simplified Chinese (zh-Hans) through their existing language switch; there are no separate language URLs. Articles have the corresponding English and Chinese editions in the feeds.','',f'- [XML sitemap]({BASE}/sitemap.xml)']
    for f,typ,title,lang in FEEDS:lines.append(f'- [{title}]({BASE}/{f})')
    return '\n'.join(lines)+'\n'

# Explicit public deployment boundary. The repository and root api/ remain source.
PUBLIC_DIR='public'
PUBLIC_ROOT_FILES=('apple-touch-icon.png','favicon.ico','sitemap.xml','robots.txt','llms.txt',*(f for f,*_ in FEEDS))
PUBLIC_ASSET_EXTENSIONS={'.webp','.png','.svg','.css','.js','.glb','.ttf'}
PUBLIC_ASSET_DATA={'assets/kf-service-explorer/poses.json','assets/kf-service-explorer/commercial-poses.json'}
def stage_public():
    public=ROOT/PUBLIC_DIR
    # Only replace the generated child directory, never follow symlinks.
    assert public.parent.resolve()==ROOT.resolve() and public.resolve()==ROOT.resolve()/PUBLIC_DIR and not public.is_symlink(), 'Unsafe public output path'
    files={file_for(route) for route in ROUTES}|{ROOT/name for name in PUBLIC_ROOT_FILES}
    for f in (ROOT/'assets').rglob('*'):
        if not f.is_file():continue
        rel=f.relative_to(ROOT);name=rel.as_posix()
        if any(part.startswith('.') for part in rel.parts):continue
        if f.suffix.lower() in PUBLIC_ASSET_EXTENSIONS or name in PUBLIC_ASSET_DATA or (f.suffix.lower()=='.txt' and ('OFL' in f.name or f.name.endswith('.LEGAL.txt'))):
            files.add(f)
        else:
            raise ValueError('Unexpected asset type in public source: '+name)
    assert all(f.is_file() and not f.is_symlink() and f.resolve().is_relative_to(ROOT.resolve()) for f in files), 'Invalid public asset'
    if public.exists():shutil.rmtree(public)
    public.mkdir()
    for f in sorted(files):
        target=public/f.relative_to(ROOT)
        target.parent.mkdir(parents=True,exist_ok=True);shutil.copy2(f,target)
    assert {f.relative_to(public).as_posix() for f in public.rglob('*') if f.is_file()}=={f.relative_to(ROOT).as_posix() for f in files}
    assert all((public/f.relative_to(ROOT)).read_bytes()==f.read_bytes() for f in files), 'Public bytes differ from source'
    print(f'Staged {len(files)} public files; repository scripts, SEO policy, API source and private root files excluded')

def main():
    parser=argparse.ArgumentParser();parser.add_argument('--check',action='store_true');parser.add_argument('--stage-public',action='store_true');args=parser.parse_args()
    if args.stage_public and not args.check:parser.error('--stage-public requires --check')
    actual={route_path(p) for p in ROOT.rglob('index.html') if p.relative_to(ROOT).parts[0]!=PUBLIC_DIR and not any(x.startswith('.') or x in ('assets','node_modules') for x in p.relative_to(ROOT).parts)}
    if actual!=set(ROUTES) or len(actual)!=POLICY['expectedRouteCount']:raise SystemExit('Unreviewed/missing route: '+str(sorted(actual^set(ROUTES))))
    assert all(p['index'] for p in ROUTES.values()),'All formal pages must be indexable'
    raws={r:read(file_for(r)) for r in ROUTES};pages={r:Page(s) for r,s in raws.items()}
    identity=[copy.deepcopy(n) for n in graph_from(raws['/']) if n.get('@id') in (ORG,SITE)]
    assert len(identity)==2
    org=next(n for n in identity if n['@id']==ORG)
    org['hasOfferCatalog']=[ref(catalog_id('/services/')),ref(catalog_id('/commercial/'))]
    # Do not create an organisation branch address or geography from project photos.
    output={}
    for route,p in sorted(ROUTES.items()):
        output[file_for(route)]=transform(route,raws[route],pages[route],identity,pages)
    graphs={r:json.loads(SCHEMA.findall(output[file_for(r)])[0]) for r in ROUTES}
    ET.register_namespace('','http://www.sitemaps.org/schemas/sitemap/0.9')
    ns='{http://www.sitemaps.org/schemas/sitemap/0.9}';urlset=ET.Element(ns+'urlset')
    for route,p in sorted(ROUTES.items()):
        node=ET.SubElement(urlset,ns+'url');ET.SubElement(node,ns+'loc').text=BASE+route
        if p['documentType']=='article' or (p['documentType']=='area-case' and p.get('dateModified')):ET.SubElement(node,ns+'lastmod').text=p['dateModified']
    ET.indent(urlset,space='  ')
    output[ROOT/'sitemap.xml']=ET.tostring(urlset,encoding='utf-8',xml_declaration=True).decode()+'\n'
    output.update(feed_output(pages,graphs));output[ROOT/'llms.txt']=llms_output(pages,identity)
    config_path=ROOT/'vercel.json';config=json.loads(read(config_path))
    redirects=[]
    for route in sorted(ROUTES):
        redirects.append({'source':route+'index.html','destination':route,'permanent':True})
        if route!='/':redirects.append({'source':route.rstrip('/'),'destination':route,'permanent':True})
    # Preserve exact V2 routing rather than introducing a second routing module.
    assert config['redirects']==redirects,'Unexpected redirect drift'
    config['buildCommand']='python3 scripts/seo_build.py --check --stage-public'
    config['outputDirectory']=PUBLIC_DIR
    output[config_path]=json.dumps(config,ensure_ascii=False,indent=2)+'\n'
    check_all(output,graphs,config)
    dirty=[f for f,s in output.items() if read(f)!=s]
    if args.check and dirty:print('Build required:',len(dirty),'files',file=sys.stderr);return 1
    for f in dirty:f.write_bytes(output[f].encode('utf-8'))
    print(f'Validated {len(ROUTES)} formal indexable routes; {len(redirects)} single-hop variants; 23 cases; 4 feeds; changed={len(dirty)}')
    if args.stage_public:stage_public()
    return 0

def check_all(output,graphs,config):
    pages={r:Page(output[file_for(r)]) for r in ROUTES};incoming=collections.defaultdict(set)
    anchors={r:{n.a['id'] for n in page.root.walk() if n.a.get('id')} for r,page in pages.items()}
    org_versions=set();site_versions=set();defined={};references=set();offers_count=0
    def visit(v):
        if isinstance(v,dict):
            if '@id' in v:
                if len(v)==1:references.add(v['@id'])
                else:
                    key=v['@id'];serialized=json.dumps(v,ensure_ascii=False,sort_keys=True)
                    if key in defined:assert defined[key]==serialized,('conflicting entity',key)
                    else:defined[key]=serialized
            for x in v.values():visit(x)
        elif isinstance(v,list):
            for x in v:visit(x)
    for route,page in pages.items():
        assert page.canonicals==[BASE+route],route
        assert page.title and page.description and page.headline and page.main,route
        assert page.htmlnode.a.get('lang')=='en-NZ',route
        assert len([n for n in page.root.walk() if n.tag=='h1'])==1 and len([n for n in page.root.walk() if n.tag=='main'])==1,route
        headings=[int(n.tag[1]) for n in page.main.walk() if re.fullmatch(r'h[1-6]',n.tag)]
        assert not any(b>a+1 for a,b in zip(headings,headings[1:])),('heading skip',route)
        assert all('alt' in img.a for img in page.images),('missing alt attribute',route)
        for src,record in POLICY.get('reviewedImageAlt',{}).get(route,{}).items():
            images=[n for n in page.images if n.a.get('src')==src and n.parent.hasclass(record['containerClass']) and not n.hidden()];assert len(images)==1 and images[0].a['alt']==record['en'],(route,src)
            if record['static']:assert images[0].a.get('data-static-alt-zh')==record['zh'],(route,src)
        assert not any('noindex' in x.lower() for name in ('robots','googlebot') for x in page.metas.get(name,[])),route
        for href in page.links:
            u=urlsplit(urljoin(BASE+route,href))
            if u.netloc in ('kiwifixmaintenance.co.nz','www.kiwifixmaintenance.co.nz'):
                assert u.netloc=='www.kiwifixmaintenance.co.nz' and u.scheme=='https',(route,href)
                if u.path in ROUTES:
                    incoming[u.path].add(route)
                    if u.fragment:
                        from urllib.parse import unquote
                        assert unquote(u.fragment) in anchors[u.path],('invalid fragment',route,href)
                elif not (u.path.startswith(('/assets/','/api/')) or u.path.rsplit('/',1)[-1] in ('feed.json','feed.zh.json','feed.xml','feed.zh.xml','sitemap.xml','llms.txt','robots.txt')):
                    raise AssertionError(('unresolved internal link',route,href))
        g=graphs[route]['@graph'];ids={n['@id'] for n in g};assert len(ids)==len(g)
        assert {ORG,SITE,iid(route,'webpage')}<=ids,route
        assert APEX not in json.dumps(g),route
        org_versions.add(json.dumps(next(n for n in g if n['@id']==ORG),sort_keys=True));site_versions.add(json.dumps(next(n for n in g if n['@id']==SITE),sort_keys=True))
        wp=next(n for n in g if n['@id']==iid(route,'webpage'));assert wp['url']==BASE+route and wp['inLanguage']==LANGS
        p=ROUTES[route];mode=p.get('serviceMode')
        if p.get('sourceServiceOwnerId'):
            body=page.root.find(lambda n:n.tag=='body');assert body and body.a.get('data-current-service')==p['sourceServiceOwnerId'],('Owner changed',route)
        if mode:
            s=node_type(g,'Service');assert s and s['@id']==iid(route,'service') and s['mainEntityOfPage']==ref(wp['@id'])
            if mode=='scope-enquiry':assert not (set(s)&{'provider','areaServed','offers'})
            else:assert s['provider']==ref(ORG) and s['areaServed']==ref(iid(AUCK,'location'))
        if p['documentType']=='area-case':
            case=node_type(g,'CreativeWork');place=next(n for n in g if n['@id']==iid(route,'location'))
            assert case['contentLocation']==ref(place['@id']) and place['name']==p['locationName'] and not node_type(g,'Service')
        if p['documentType']=='article':
            ar=node_type(g,'Article');assert ar['datePublished']==p['datePublished'] and ar['dateModified']==p['dateModified'] and ar['about']==[ref(iid(r,'service')) for r in p['relatedServiceRoutes']]
        if route in ('/','/insights/') or p['documentType']=='article':
            assert {x['href'] for x in page.feedlinks}=={BASE+'/'+f for f,*_ in FEEDS}
        for n in g:
            visit(n)
            if n.get('@type')=='OfferCatalog':offers_count+=len(n['itemListElement'])
    assert len(org_versions)==len(site_versions)==1
    local_refs={x for x in references if x.startswith(BASE+'/')}
    assert local_refs<=set(defined),('unresolved local entity references',local_refs-set(defined))
    assert offers_count==sum(p.get('serviceMode')=='offered' for p in ROUTES.values()),offers_count
    assert all(incoming[r]-{r} for r in ROUTES),[r for r in ROUTES if not incoming[r]-{r}]
    redirects=config['redirects'];sources={r['source'] for r in redirects}
    assert len(sources)==len(redirects)==389 and not sources&set(ROUTES)
    assert all(r['destination'] in ROUTES and r['permanent'] for r in redirects)
    assert not config.get('rewrites') and not config.get('routes'), 'Unexpected generic routing'
    assert not any(x in sources or x in ROUTES for x in ('/services/not-a-real-page/index.html','/commercial/not-a-real-page','/no-such-page/'))
    assert not any(h.get('key','').lower()=='x-robots-tag' and 'noindex' in h.get('value','').lower() for rule in config.get('headers',[]) for h in rule.get('headers',[]))
    assert 'Disallow:\n' in read(ROOT/'robots.txt')
    ns='{http://www.sitemaps.org/schemas/sitemap/0.9}'
    locs=[x.text for x in ET.fromstring(output[ROOT/'sitemap.xml']).findall('.//'+ns+'loc')]
    assert len(locs)==195 and set(locs)=={BASE+r for r in ROUTES}
    llms=output[ROOT/'llms.txt'];urls=set(re.findall(r'\]\((https?://[^)]+)\)',llms))
    assert {BASE+r for r in ROUTES}<=urls and APEX not in llms
    dc='{http://purl.org/dc/elements/1.1/}';content='{http://purl.org/rss/1.0/modules/content/}';media='{http://search.yahoo.com/mrss/}';atom='{http://www.w3.org/2005/Atom}';dcterms='{http://purl.org/dc/terms/}'
    for suffix,lang in [('', 'en-NZ'),('.zh','zh-Hans')]:
        j=json.loads(output[ROOT/('feed'+suffix+'.json')]);ch=ET.fromstring(output[ROOT/('feed'+suffix+'.xml')]).find('channel');items=ch.findall('item')
        assert j['language']==ch.findtext('language')==lang and ch.find(atom+'link').get('href')==BASE+'/feed'+suffix+'.xml'
        assert len(j['items'])==len(items)==9
        for entry,i in zip(j['items'],items):
            r=urlsplit(entry['url']).path
            assert r in ROUTES and ROUTES[r]['documentType']=='article'
            assert entry['id']==i.findtext('guid') and entry['url']==i.findtext('link') and entry['title']==i.findtext('title') and entry['summary']==i.findtext('description')
            assert entry['content_html']==i.findtext(content+'encoded') and entry['authors'][0]['name']==i.findtext(dc+'creator')
            assert entry['date_modified']==i.findtext(dcterms+'modified') and entry['date_published']==ROUTES[r]['datePublished']
            assert email.utils.parsedate_to_datetime(i.findtext('pubDate'))==datetime.datetime.fromisoformat(entry['date_published'].replace('Z','+00:00'))
            assert entry['tags']==[x.text for x in i.findall('category')] and entry['image']==i.find(media+'content').get('url')
            assert entry['image'].startswith(BASE+'/assets/') and (ROOT/urlsplit(entry['image']).path.lstrip('/')).is_file()
            assert APEX not in entry['content_html']
            pub=Page(entry['content_html'])
            assert all(urlsplit(u).scheme in ('https','mailto','tel') for u in pub.links)
            assert set(ROUTES[r]['relatedServiceRoutes'])<={urlsplit(u).path for u in pub.links},(r,'feed missing linked service')
    print(f'Schema: {len(defined)} unique entity definitions, {offers_count} verified-scope offers, all local refs resolved')
if __name__=='__main__':raise SystemExit(main())
