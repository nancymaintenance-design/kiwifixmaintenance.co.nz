/* KiwiFix service explorer: finite, interruptible component translation. No continuous orbit/render loop. */
const data=JSON.parse(document.getElementById('kfc-explorer-data').textContent);
const root=document.querySelector('.kfo-commercial'), stage=root.querySelector('[data-model-stage]'), canvas=document.getElementById('kfc-canvas'), fallback=document.getElementById('kfc-fallback'), nextFallback=stage.querySelector('.kfs-fallback-next'), svg=stage.querySelector('.kfs-leaders');
const config=window.KFCStandaloneAssets||null;
const hero=root.querySelector('.kfs-hero'),portal=stage.querySelector('[data-portal]');
const directory=root.querySelector('#commercial-service-directory');
const panelByZone=Object.fromEntries(['fabric','roof','plant','highlevel','interior','systems','common'].map(key=>[key,'commercial-'+key]));
let directoryTimer=0;
function cancelDirectoryJump(){if(directoryTimer){clearTimeout(directoryTimer);directoryTimer=0;}}
function revealDirectory(key,keyboard=false){
 cancelDirectoryJump();const id=panelByZone[key],tab=directory.querySelector('[data-kfi-category="'+id+'"]');if(!tab)return;
 tab.click();
 const go=()=>{directoryTimer=0;if(root.hidden||selected!==key)return;const rail=tab.parentElement;
 if(rail.scrollWidth>rail.clientWidth){rail.scrollLeft=Math.max(0,tab.offsetLeft-rail.offsetLeft-12);}
 if(keyboard){try{tab.focus({preventScroll:true})}catch(_){}}
 const shell=directory.querySelector('.kfi-console'),header=document.getElementById('site-header');
 const offset=(header?header.getBoundingClientRect().height:87)+19;
 window.scrollTo({top:Math.max(0,window.scrollY+shell.getBoundingClientRect().top-offset),behavior:reduced.matches?'auto':'smooth'});
 };
 if(reduced.matches)go();else directoryTimer=setTimeout(go,920);
}
window.addEventListener('wheel',cancelDirectoryJump,{passive:true});
window.addEventListener('touchstart',cancelDirectoryJump,{passive:true});
document.addEventListener('kiwifix:preview-visibility',cancelDirectoryJump);
const pointer={x:0,y:0};let hoverKey=null,portalEpoch=0,raycaster=null,mouseLight=null,lastRay=0,pointerInside=false,flight=null,flightFrame=0;
const reduced=matchMedia('(prefers-reduced-motion: reduce)');
const zoneButtons=[...root.querySelectorAll('[data-zone]')], hotspots=[...stage.querySelectorAll('.kfs-hotspot')], tabs=[...root.querySelectorAll('.kfs-zone')];
const partLabel=stage.querySelector('.kfs-active-label'), partList=stage.querySelector('.kfs-part-list'), activeParts=stage.querySelector('.kfs-active-parts'), announcer=document.getElementById('kfc-announcer');
const lang=()=>document.documentElement.lang.startsWith('zh')?'zh':'en';
const keys=Object.keys(data.zones);let selected=null,caseKey='plant',selectEpoch=0,caseTimer=null,photoEpoch=0,fallbackEpoch=0,recovering=false,FALLBACK=true;
let T,poses,renderer,scene,camera,model,parts=[],partMap={},groupMap={},lastTime=0,frame=0,visible=true,dirty=false,animation=null,drag=null,stageSize={w:0,h:0};
const current={angle:.59,height:13.8,width:17.2,target:[0,2.45,.40]};
const labelsOffset={fabric:[-54,-15],roof:[18,-45],plant:[-42,-41],highlevel:[62,-12],interior:[-40,15],systems:[60,36],common:[-26,39]};
const labelShapes=new Map();let portalPath=null;
const rgbaAssets=(name)=>config?.fallback?.[name]||new URL(name==='overview'?'commercial-overview.webp':'commercial-state-'+name+'.webp',import.meta.url).href;
function translate(en,zh){return lang()==='zh'?zh:en;}
function setPartLabel(){
 if(!selected){activeParts.hidden=true;return}
 const d=data.zones[selected];activeParts.hidden=false;partLabel.textContent=lang()==='zh'?d.zh:d.en;
 const labels=(lang()==='zh'?d.partsZh:d.parts).map(s=>{const el=document.createElement('span');el.textContent=s;return el});if(partList.replaceChildren)partList.replaceChildren(...labels);else {partList.textContent='';partList.append(...labels)}
}
function updateControls(){
 for(const b of zoneButtons)b.setAttribute('aria-pressed',String(b.dataset.zone===selected));
 stage.classList.toggle('has-selection',!!selected);hero.classList.toggle('has-selection',!!selected);setPartLabel();
 portal.href=selected?'#'+panelByZone[selected]:'#commercial-service-directory';
}
async function showFallback(key){
 const id=++fallbackEpoch;const src=rgbaAssets(key||'overview');const old=fallback.getAttribute('src');if(old===src){nextFallback.classList.remove('is-visible');return;}
 const preload=new Image();preload.src=src;try{await preload.decode()}catch(_){await new Promise(resolve=>{if(preload.complete)resolve();else{preload.onload=resolve;preload.onerror=resolve}})}
 if(id!==fallbackEpoch||!preload.naturalWidth)return;
 if(reduced.matches||stage.classList.contains('is-live')){fallback.src=src;nextFallback.classList.remove('is-visible');return}
 nextFallback.src=src;nextFallback.classList.add('is-visible');setTimeout(()=>{if(id!==fallbackEpoch)return;fallback.src=src;nextFallback.classList.remove('is-visible')},390)
}
function selectZone(key){
 if(!data.zones[key])return;
 cancelDirectoryJump();selected=key;caseKey=key;++selectEpoch;updateControls();showFallback(key);if(FALLBACK)placeFallbackLabels();
 if(model&&!FALLBACK)startPose(key);
 announcer.textContent=translate(data.zones[key].en,data.zones[key].zh);
}
function reset(){
 cancelDirectoryJump();selected=null;++selectEpoch;if(caseTimer)clearTimeout(caseTimer);updateControls();showFallback('overview');if(FALLBACK)placeFallbackLabels();if(model&&!FALLBACK)startPose('overview');
}
zoneButtons.forEach(b=>{
 b.addEventListener('click',e=>{
  // Pointer taps on expanded markers are handled at pointerup. Keyboard
  // and assistive clicks still activate the native button.
  if(e.detail&&wideTargets.matches&&b.classList.contains('kfs-hotspot'))return;
  selectZone(b.dataset.zone);if(b.classList.contains('kfc-zone'))revealDirectory(b.dataset.zone,e.detail===0);});
 b.addEventListener('pointerenter',e=>{if(e.pointerType==='mouse')setHover(b.dataset.zone)});
 b.addEventListener('pointerleave',()=>setHover(null));
 b.addEventListener('focus',()=>setHover(b.dataset.zone));
 b.addEventListener('blur',()=>setHover(null));
});
function setHover(key){
 if(key===hoverKey)return;hoverKey=key;
 stage.classList.toggle('is-hovered',!!key);
 for(const b of zoneButtons)b.classList.toggle('is-hovered',b.dataset.zone===key);
 if(model&&!FALLBACK){setHighlight(selected);requestDraw()}
}
tabs.forEach((b,i)=>b.addEventListener('keydown',e=>{let j=null;if(['ArrowRight','ArrowDown'].includes(e.key))j=(i+1)%tabs.length;else if(['ArrowLeft','ArrowUp'].includes(e.key))j=(i+tabs.length-1)%tabs.length;else if(e.key==='Home')j=0;else if(e.key==='End')j=tabs.length-1;if(j!==null){e.preventDefault();tabs[j].focus();selectZone(tabs[j].dataset.zone)}}));
document.addEventListener('kiwifix:language',setPartLabel);
updateControls();
function bytes64(b64){const raw=atob(b64.trim()),b=new Uint8Array(raw.length);for(let i=0;i<raw.length;i++)b[i]=raw.charCodeAt(i);return b.buffer;}
function ease(t){return t<.5?4*t*t*t:1-((-2*t+2)**3)/2;}
function setHighlight(key){
 if(!model)return;
 for(const item of parts){
  const active=key&&item.zone==='ZONE_'+key.toUpperCase() || (key==='interior'&&item.zone==='BASE'&&item.name==='floor');
  const targeted=hoverKey&&item.zone==='ZONE_'+hoverKey.toUpperCase();
  for(const m of item.materials)if(m.userData.kfsEmissive){
   m.emissive.copy(m.userData.kfsEmissive);m.emissiveIntensity=m.userData.kfsEmission;
   if((active||targeted)&&m.userData.kfsEmissive.getHex()===0){m.emissive.setHex(targeted?0xbadf33:0x779b12);m.emissiveIntensity=targeted?.20:.09;}
  }
 }
}
function destination(pose,part){const d=pose.parts[part.zone]?.[part.name]||[0,0,0];return [part.base.x+d[0],part.base.y+d[1],part.base.z+d[2]]}
function fittedWidth(width,aspect){
 // The GLB parts translate without rotating. Project their cached bounds rather
 // than rescanning the meshes on every drag or animation frame.
 const view=camera.matrixWorldInverse.elements;
 let halfWidth=width/2,halfHeight=width/(2*aspect);
 for(const {node,base,centre,halfSize} of parts){
  const parent=node.parent.matrixWorld.elements;
  const dx=node.position.x-base.x,dy=node.position.y-base.y,dz=node.position.z-base.z;
  const x=centre.x+parent[0]*dx+parent[4]*dy+parent[8]*dz;
  const y=centre.y+parent[1]*dx+parent[5]*dy+parent[9]*dz;
  const z=centre.z+parent[2]*dx+parent[6]*dy+parent[10]*dz;
  const cx=view[0]*x+view[4]*y+view[8]*z+view[12];
  const cy=view[1]*x+view[5]*y+view[9]*z+view[13];
  const rx=Math.abs(view[0])*halfSize.x+Math.abs(view[4])*halfSize.y+Math.abs(view[8])*halfSize.z;
  const ry=Math.abs(view[1])*halfSize.x+Math.abs(view[5])*halfSize.y+Math.abs(view[9])*halfSize.z;
  halfWidth=Math.max(halfWidth,(Math.abs(cx)+rx)/.96);
  halfHeight=Math.max(halfHeight,(Math.abs(cy)+ry)/.96);
 }
 return 2*Math.max(halfWidth,halfHeight*aspect);
}
function applyCamera(){
 if(!camera||!renderer)return;
 const width=current.width;const aspect=stageSize.w/Math.max(1,stageSize.h);
 const parallax=(!reduced.matches&&!drag&&pointerInside)?pointer.x*.085:0;
 const elev=(!reduced.matches&&!drag&&pointerInside)?pointer.y*.38:0;
 camera.position.set(Math.sin(current.angle+parallax)*27,current.height+3.2-elev,Math.cos(current.angle+parallax)*27);
 camera.lookAt(...current.target);camera.updateMatrixWorld();
 const fitWidth=fittedWidth(width*(aspect<1.10?1.05:aspect>1.36?1.10:1),aspect);
 camera.left=-fitWidth/2;camera.right=fitWidth/2;
 camera.top=fitWidth/aspect/2;camera.bottom=-fitWidth/aspect/2;
 if(mouseLight)mouseLight.position.set(pointer.x*9+1,8-pointer.y*3,8);
 camera.updateProjectionMatrix();
}
function nearestAngle(to,from){return from+Math.atan2(Math.sin(to-from),Math.cos(to-from))}
function startPose(key){
 const target=poses[key]||poses.overview;
 animation={start:performance.now(),duration:reduced.matches?0:920,from:{angle:current.angle,height:current.height,width:current.width,target:[...current.target]},to:{angle:nearestAngle(target.angle,current.angle),height:target.height,width:target.width,target:[...target.target]},moves:parts.map((p,i)=>({p,from:[p.node.position.x,p.node.position.y,p.node.position.z],to:destination(target,p),delay:reduced.matches?0:(i%4)*34}))};
 setHighlight(key==='overview'?null:key);
 requestDraw();
}
function step(now){
 if(!animation)return false;
 const a=animation,d=Math.max(1,a.duration),elapsed=now-a.start,progress=reduced.matches?1:Math.min(1,elapsed/d),q=ease(progress),mix=(x,y,t)=>x+(y-x)*t;
 current.angle=mix(a.from.angle,a.to.angle,q);current.height=mix(a.from.height,a.to.height,q);current.width=mix(a.from.width,a.to.width,q);current.target=a.from.target.map((x,i)=>mix(x,a.to.target[i],q));
 for(const m of a.moves){const t=reduced.matches?1:ease(Math.max(0,Math.min(1,(elapsed-m.delay)/Math.max(1,d-m.delay))));m.p.node.position.set(...m.from.map((x,i)=>mix(x,m.to[i],t)))}
 if(progress>=1)animation=null;
 return true;
}
function measurePortal(){
 if(!selected||window.innerWidth<=1000)return null;
 const exhibit=tabs.find(b=>b.dataset.zone===selected),p=exhibit?.getBoundingClientRect();
 if(!p?.width)return null;
 const r=stage.getBoundingClientRect(),left=p.left<r.left;
 return {x:(left?p.right:p.left)-r.left,y:p.top-r.top+p.height*.76,dx:left?-1:1};
}
function connectPortal(labels,endpoint){
 const a=endpoint&&labels.find(l=>l.key===selected);
 if(!a){portalPath?.setAttribute('d','');return}
 if(!portalPath){portalPath=document.createElementNS('http://www.w3.org/2000/svg','path');portalPath.classList.add('kfs-portal-path');svg.prepend(portalPath)}
 const {x,y,dx}=endpoint;
 portalPath.setAttribute('d',`M ${a.px} ${a.py} C ${a.px+dx*60} ${a.py+24}, ${x-dx*45} ${y}, ${x} ${y}`);
}
function syncViewBox(w,h){
 const viewBox='0 0 '+w+' '+h;
 if(svg.getAttribute('viewBox')!==viewBox)svg.setAttribute('viewBox',viewBox);
}
function calculateHotspots(){
 if(!camera||!model)return;
 const W=stageSize.w,H=stageSize.h;if(!W||!H)return;
 const endpoint=measurePortal();
 const labels=[];
 for(const label of hotspots){
  const key=label.dataset.zone,d=data.zones[key],p=partMap[d.part],delta=p?[p.node.position.x-p.base.x,p.node.position.y-p.base.y,p.node.position.z-p.base.z]:[0,0,0];
  const v=new T.Vector3(...d.anchor).add(new T.Vector3(...delta));v.project(camera);
  const px=(v.x*.5+.5)*W,py=(-v.y*.5+.5)*H,b=label.getBoundingClientRect(),offset=labelsOffset[key],scale=W<540?.6:1;
  const x=Math.max(b.width/2+7,Math.min(W-b.width/2-7,px+offset[0]*scale)),y=Math.max(b.height/2+10,Math.min(H-(W<540?57:65),py+offset[1]*scale));
  labels.push({label,key,px,py,x,y,w:b.width,h:b.height});
 }
 // Collision relief without removing the actual hit targets.
 for(let pass=0;pass<3;pass++)for(let i=0;i<labels.length;i++)for(let j=i+1;j<labels.length;j++){
  const a=labels[i],b=labels[j];const overlapX=(a.w+b.w)/2+7-Math.abs(a.x-b.x),overlapY=(a.h+b.h)/2+6-Math.abs(a.y-b.y);
  if(overlapX>0&&overlapY>0){if(a.key===selected)b.y+=b.y>=a.y?overlapY:-overlapY;else a.y+=a.y>=b.y?overlapY:-overlapY;a.y=Math.max(a.h/2+7,Math.min(H-67,a.y));b.y=Math.max(b.h/2+7,Math.min(H-67,b.y))}
 }
 syncViewBox(W,H);
 for(const l of labels){
  l.label.style.left=l.x+'px';l.label.style.top=l.y+'px';
  let s=labelShapes.get(l.key);
  if(!s){let ln=document.createElementNS('http://www.w3.org/2000/svg','line'),dot=document.createElementNS('http://www.w3.org/2000/svg','circle');dot.setAttribute('r','4');svg.append(ln,dot);s={ln,dot};labelShapes.set(l.key,s)}
  s.ln.setAttribute('x1',l.px);s.ln.setAttribute('y1',l.py);s.ln.setAttribute('x2',l.x);s.ln.setAttribute('y2',l.y);s.dot.setAttribute('cx',l.px);s.dot.setAttribute('cy',l.py);s.ln.classList.toggle('is-active',selected===l.key);
 }connectPortal(labels,endpoint);
}
function placeFallbackLabels(){
 if(!poses||!FALLBACK)return;const p=poses[selected||'overview'],w=stage.clientWidth,h=stage.clientHeight;if(!w||!h)return;
 const ratio=960/730,iw=Math.min(w,h*ratio),ih=iw/ratio,ox=(w-iw)/2,oy=(h-ih)/2;
 const sub=(a,b)=>a.map((x,i)=>x-b[i]),dot=(a,b)=>a.reduce((n,x,i)=>n+x*b[i],0),cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],norm=a=>{const n=Math.hypot(...a)||1;return a.map(x=>x/n)};
 const eye=[Math.sin(p.angle)*27,p.height+3.2,Math.cos(p.angle)*27],forward=norm(sub(p.target,eye)),right=norm(cross(forward,[0,1,0])),up=norm(cross(right,forward)),width=p.width;
 const endpoint=measurePortal();
 const labels=[];
 for(const label of hotspots){const d=data.zones[label.dataset.zone],[zone,_,part]=d.part.split('__'),delta=p.parts[zone]?.[part]||[0,0,0],rel=sub(d.anchor.map((v,i)=>v+delta[i]),p.target),px=ox+iw*(.5+dot(rel,right)/width),py=oy+ih*(.5-dot(rel,up)/(width/ratio)),size=label.getBoundingClientRect(),offset=labelsOffset[label.dataset.zone],scale=w<540?.6:1;labels.push({label,key:label.dataset.zone,px,py,x:Math.max(size.width/2+5,Math.min(w-size.width/2-5,px+offset[0]*scale)),y:Math.max(size.height/2+5,Math.min(h-65,py+offset[1]*scale)),w:size.width,h:size.height})}
 for(let pass=0;pass<3;pass++)for(let i=0;i<labels.length;i++)for(let j=i+1;j<labels.length;j++){const a=labels[i],b=labels[j],dx=(a.w+b.w)/2+5-Math.abs(a.x-b.x),dy=(a.h+b.h)/2+5-Math.abs(a.y-b.y);if(dx>0&&dy>0){if(a.key===selected)b.y+=b.y>=a.y?dy:-dy;else a.y+=a.y>=b.y?dy:-dy;a.y=Math.max(a.h/2+5,Math.min(h-65,a.y));b.y=Math.max(b.h/2+5,Math.min(h-65,b.y))}}
 syncViewBox(w,h);
 for(const l of labels){l.label.style.left=l.x+'px';l.label.style.top=l.y+'px';let s=labelShapes.get(l.key);if(!s){const ln=document.createElementNS('http://www.w3.org/2000/svg','line'),d=document.createElementNS('http://www.w3.org/2000/svg','circle');d.setAttribute('r','4');svg.append(ln,d);s={ln,dot:d};labelShapes.set(l.key,s)}s.ln.setAttribute('x1',l.px);s.ln.setAttribute('y1',l.py);s.ln.setAttribute('x2',l.x);s.ln.setAttribute('y2',l.y);s.dot.setAttribute('cx',l.px);s.dot.setAttribute('cy',l.py);s.ln.classList.toggle('is-active',selected===l.key)}connectPortal(labels,endpoint);
}
function requestDraw(){dirty=true;if(model&&!FALLBACK&&visible&&!document.hidden&&!frame)frame=requestAnimationFrame(draw)}
function draw(now){frame=0;if(!renderer||!model||FALLBACK||!visible||document.hidden)return;const moved=step(now);if(dirty||moved){dirty=false;applyCamera();renderer.render(scene,camera);calculateHotspots()}if(animation&&visible)frame=requestAnimationFrame(draw)}
function resize(){stageSize.w=stage.clientWidth;stageSize.h=stage.clientHeight;if(renderer&&stageSize.w&&stageSize.h&&!FALLBACK){renderer.setSize(stageSize.w,stageSize.h,false);requestDraw()}else placeFallbackLabels()}
function setFallback(err){
 if(err)console.warn('KiwiFix service model: rendered fallback',err);
 FALLBACK=true;stage.classList.remove('is-live');if(svg.replaceChildren)svg.replaceChildren();else svg.textContent='';labelShapes.clear();portalPath=null;for(const h of hotspots){h.style.removeProperty('left');h.style.removeProperty('top')}
 canvas.removeAttribute('tabindex');showFallback(selected||'overview');placeFallbackLabels();if(frame)cancelAnimationFrame(frame);frame=0;
}
async function loadPoses(){
 poses=config?.poses||await fetch(new URL('commercial-poses.json',import.meta.url)).then(r=>{if(!r.ok)throw Error('Pose data');return r.json()});
 placeFallbackLabels();
}
async function loadModelBuffer(){
 if(config?.glbBase64)return bytes64(config.glbBase64);
 const response=await fetch(new URL('../static-v4/commercial_space.bc2983898043.glb',import.meta.url));
 if(!response.ok)throw Error('Model unavailable');
 return response.arrayBuffer();
}
async function init(){
 try{
  const renderOptions={alpha:true,antialias:true,powerPreference:'high-performance'};
  const context=canvas.getContext('webgl2',renderOptions);
  if(!context){await loadPoses();throw Error('WebGL2 unavailable');}
  const engineReady=import(config?.engineURL||new URL('../kiwifix/engine.js',import.meta.url).href);
  // Start the existing GLB request alongside the engine only for live WebGL.
  const modelReady=!config&&!navigator.connection?.saveData?loadModelBuffer():null;
  const [{default:engine},,preloadedBuffer]=await Promise.all([engineReady,loadPoses(),modelReady]);
  T=engine;
  renderer=new T.WebGLRenderer({canvas,context,...renderOptions});renderer.setClearColor(0,0);renderer.outputColorSpace=T.SRGBColorSpace;renderer.toneMapping=T.NoToneMapping;renderer.setPixelRatio(Math.min(devicePixelRatio||1,1.5));scene=new T.Scene();camera=new T.OrthographicCamera(-8,8,6,-6,.05,100);
  scene.add(new T.HemisphereLight(0xf1f5f8,0x44464a,1.21));
  function light(colour,power,x,y,z){const lamp=new T.DirectionalLight(colour,power);lamp.position.set(x,y,z);scene.add(lamp)}
  light(0xffefdf,2.34,-8,13,9);
  light(0xc5e4ff,2.42,8,9,-8);
  light(0xe4efff,.60,10,5,9);
  light(0xffe3c4,.68,-5,3,5);
  mouseLight=new T.DirectionalLight(0xf0f6fa,.32);mouseLight.position.set(1,8,8);scene.add(mouseLight);raycaster=(typeof T.Raycaster==="function"&&typeof T.Vector2==="function")?new T.Raycaster():null;
  const buffer=preloadedBuffer??await loadModelBuffer();
  const gltf=await new Promise((resolve,reject)=>new T.GLTFLoader().parse(buffer,'',resolve,reject));model=gltf.scene;scene.add(model);
  model.traverse(mesh=>{if(mesh.isMesh){mesh.updateMatrix();mesh.matrixAutoUpdate=false;}});
  model.traverse(node=>{
   if(node.isMesh||!node.name.includes('__PART__')||node.name.split('__').length!==3)return;
   const [zone,_,name]=node.name.split('__');
   const materials=new Map();
   function partMaterial(material){
    if(!materials.has(material)){
     const clone=material.clone();
     clone.userData.kfsEmissive=clone.emissive?.clone()||null;
     clone.userData.kfsEmission=clone.emissiveIntensity;
     materials.set(material,clone);
    }
    return materials.get(material);
   }
   node.traverse(mesh=>{
    if(mesh.isMesh)mesh.material=Array.isArray(mesh.material)?mesh.material.map(partMaterial):partMaterial(mesh.material);
   });
   const part={node,zone,name,base:node.position.clone(),materials:[...materials.values()]};
   parts.push(part);partMap[node.name]=part;
  });
  if(parts.length<10)throw Error('Missing component groups');
  for(const part of parts){
   const bounds=new T.Box3().setFromObject(part.node);
   part.centre=bounds.getCenter(new T.Vector3());
   part.halfSize=bounds.getSize(new T.Vector3()).multiplyScalar(.5);
  }
  canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();setFallback('context lost')});canvas.addEventListener('webglcontextrestored',()=>{if(!recovering){recovering=true;window.location.reload()}});
  FALLBACK=false;resize();const initPose=poses[selected||'overview'];current.angle=initPose.angle;current.height=initPose.height;current.width=initPose.width;current.target=[...initPose.target];for(const p of parts)p.node.position.set(...destination(initPose,p));setHighlight(selected);applyCamera();renderer.render(scene,camera);stage.classList.add('is-live');canvas.tabIndex=0;calculateHotspots();
 }catch(e){setFallback(e)}
}
canvas.addEventListener('keydown',event=>{
 if(FALLBACK||event.altKey||event.ctrlKey||event.metaKey||event.shiftKey)return;
 if(event.key==='Home'){event.preventDefault();reset();return;}
 if(event.key!=='ArrowLeft'&&event.key!=='ArrowRight')return;
 event.preventDefault();
 if(animation)step(performance.now());
 const pose=poses[selected||'overview'],turn=event.key==='ArrowLeft'?-.32:.32;
 animation={start:performance.now(),duration:reduced.matches?0:480,from:{...current,target:[...current.target]},to:{angle:current.angle+turn,height:current.height,width:pose.width,target:[...pose.target]},moves:parts.map(p=>({p,from:[p.node.position.x,p.node.position.y,p.node.position.z],to:destination(pose,p),delay:0}))};
 requestDraw();
});
function rayZone(e){
 if(!camera||!model||FALLBACK)return null;
 const r=canvas.getBoundingClientRect();if(!r.width||!r.height)return null;
 // V42 bundles a minimal Three.js build without Raycaster. Project the
 // actual component's moving anchor so selection remains available without
 // altering the approved shared engine or adding a dependency.
 if(!raycaster){
  let winner=null,best=Math.max(30,Math.min(r.width,r.height)*.105);
  for(const [key,d] of Object.entries(data.zones)){
   const p=partMap[d.part],v=new T.Vector3(...d.anchor);
   if(p)v.add(p.node.position.clone().sub(p.base));v.project(camera);
   const x=r.left+(v.x*.5+.5)*r.width,y=r.top+(-v.y*.5+.5)*r.height,dist=Math.hypot(e.clientX-x,e.clientY-y);
   if(v.z>=-1&&v.z<=1&&dist<best){winner=key;best=dist}
  }return winner;
 }
 raycaster.setFromCamera(new T.Vector2((e.clientX-r.left)/r.width*2-1,1-(e.clientY-r.top)/r.height*2),camera);
 for(const hit of raycaster.intersectObject(model,true)){
  for(let o=hit.object;o&&o!==model;o=o.parent){if(o.name.startsWith('ZONE_')&&o.name.includes('__PART__')){const k=o.name.split('__')[0].slice(5).toLowerCase();if(data.zones[k])return k}if(o.name.startsWith('BASE__PART__')&&o.name.endsWith('__floor'))return 'interior'}
 }
 return null;
}
hero.addEventListener('pointermove',e=>{
 if(e.pointerType!=='mouse'||reduced.matches)return;
 const r=hero.getBoundingClientRect();if(!r.width||!r.height)return;
 pointerInside=true;pointer.x=Math.max(-1,Math.min(1,(e.clientX-r.left)/r.width*2-1));pointer.y=Math.max(-1,Math.min(1,(e.clientY-r.top)/r.height*2-1));
 hero.style.setProperty('--mx',((pointer.x+1)*50)+'%');hero.style.setProperty('--my',((pointer.y+1)*50)+'%');hero.style.setProperty('--px',String(pointer.x));hero.style.setProperty('--py',String(pointer.y));
 requestDraw();
});
hero.addEventListener('pointerleave',()=>{pointerInside=false;pointer.x=0;pointer.y=0;hero.style.setProperty('--mx','56%');hero.style.setProperty('--my','45%');hero.style.setProperty('--px','0');hero.style.setProperty('--py','0');setHover(null);requestDraw()});
canvas.addEventListener('pointermove',e=>{if(e.pointerType==='mouse'&&!drag&&performance.now()-lastRay>38){lastRay=performance.now();setHover(rayZone(e))}});
canvas.addEventListener('pointerleave',()=>{if(!drag?.active)setHover(null)});
// The pressed marker sits above its neighbours. Resolve overlapping touch
// surfaces by distance on press, before the moving model changes their order.
const wideTargets=matchMedia('(any-pointer:coarse),(max-width:1000px)');
function nearestMarker(e,hit){
 let closest=hit,best=Infinity;
 for(const h of hotspots){
  const r=h.getBoundingClientRect();
  if(!r.width||!r.height)continue;
  const distance=Math.hypot(e.clientX-r.left-r.width/2,e.clientY-r.top-r.height/2);
  if(distance<best){closest=h;best=distance}
 }
 return closest.dataset.zone;
}
stage.addEventListener('pointerdown',e=>{
 if(e.button!==0||!e.isPrimary)return;
 const hit=e.target.closest('.kfs-hotspot');
 if(hit?!wideTargets.matches:e.target!==canvas||FALLBACK)return;
 drag={x:e.clientX,y:e.clientY,angle:current.angle,height:current.height,active:false,id:e.pointerId,key:hit?nearestMarker(e,hit):null};
 if(hit)try{stage.setPointerCapture(e.pointerId)}catch(_){}
});
stage.addEventListener('pointermove',e=>{
 if(!drag||drag.id!==e.pointerId||FALLBACK)return;
 const dx=e.clientX-drag.x,dy=e.clientY-drag.y;
 if(!drag.active&&Math.abs(dx)>7&&Math.abs(dx)>Math.abs(dy)){
  drag.active=true;
  try{canvas.setPointerCapture(e.pointerId)}catch(_){}
 }
 if(!drag.active)return;
 if(animation){step(performance.now());const pose=poses[selected||'overview'];for(const p of parts)p.node.position.set(...destination(pose,p));current.width=pose.width;current.target=[...pose.target]}
 animation=null;current.angle=drag.angle+dx*.006;current.height=Math.max(9,Math.min(19,drag.height-dy*.031));requestDraw();
});
function stop(e){
 if(drag?.id!==e.pointerId)return;
 const press=drag;drag=null;
 if(e.type!=='pointerup'||press.active||Math.hypot(e.clientX-press.x,e.clientY-press.y)>=8)return;
 const key=press.key||rayZone(e);
 if(key)selectZone(key);
}
stage.addEventListener('pointerup',stop);
stage.addEventListener('pointercancel',stop);
stage.addEventListener('pointerleave',e=>{if(drag?.id===e.pointerId&&!drag.active)drag=null});
new ResizeObserver(resize).observe(stage);new IntersectionObserver(entries=>{visible=entries[0].isIntersecting;if(visible)requestDraw();else if(frame){cancelAnimationFrame(frame);frame=0}},{rootMargin:'100px'}).observe(stage);
document.addEventListener('visibilitychange',()=>{if(!document.hidden)requestDraw();else if(frame){cancelAnimationFrame(frame);frame=0}});document.addEventListener('kiwifix:preview-visibility',e=>{visible=!!e.detail?.hidden;if(visible)requestDraw();else if(frame){cancelAnimationFrame(frame);frame=0}});
reduced.addEventListener?.('change',()=>{if(animation)requestDraw()});
let started=false;function startCommercial(){if(started||root.hidden)return;started=true;init()}
startCommercial();document.addEventListener('kiwifix:preview-visibility',startCommercial);
