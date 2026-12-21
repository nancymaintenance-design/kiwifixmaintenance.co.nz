/* V12 · the supplied transparent brand image, formed by particles at the real
 * 3D → photograph reveal. The protected hero controller is never replaced.
 * No remote assets, extra model, scroll locking or customer controls. */
(() => {
  'use strict';
  const film = document.getElementById('render-film');
  const scene = document.getElementById('scene');
  const finished = document.getElementById('finished-image');
  const brand = document.querySelector('#site-header .brand img');
  if (!film || !scene || !finished || !brand || window.KiwiLogoIntro) return;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const clamp = (x,a=0,b=1) => Math.max(a,Math.min(b,x));
  const mix = (a,b,t) => a+(b-a)*t;
  const smooth = x => { const t=clamp(x); return t*t*(3-2*t); };
  const ease = x => { const t=clamp(x); return t*t*t*(t*(t*6-15)+10); };
  const cubic = (a,b,c,d,t) => { const q=1-t; return q*q*q*a+3*q*q*t*b+3*q*t*t*c+t*t*t*d; };
  const random = n => { const v=Math.sin(n*127.1+311.7)*43758.5453; return v-Math.floor(v); };
  const timing = Object.freeze({gather:2.6,hold:.6,dock:1.35,total:4.55});
  const dockStart=timing.gather+timing.hold, dockDuration=timing.dock*1000;
  const root = document.createElement('div');
  root.className='kiwi-logo-intro'; root.id='kiwi-logo-intro'; root.setAttribute('aria-hidden','true'); root.inert=true;
  const halo=document.createElement('div'); halo.className='kiwi-logo-intro__halo'; root.append(halo);
  const canvas=document.createElement('canvas'); canvas.className='kiwi-logo-intro__field'; root.append(canvas);
  const image=document.createElement('img'); image.className='kiwi-logo-intro__image'; image.alt=''; image.draggable=false; root.append(image);
  document.body.append(root);
  const context=canvas.getContext('2d',{alpha:true});
  let particles=[], ready=false, failed=false, active=false, consumed=false, armed=true;
  let frame=0, checkFrame=0, previous=0, elapsed=0, draws=0, phase='waiting', hiddenPreview=false, sharedPaused=false;
  let width=0,height=0,dpr=1,center={x:0,y:0,w:0,h:0},destination=null,lastRect=null,completed=0;
  let lastDraw=0, dirty=true, generation=0, seenReveal=false, examined=false, fastExit=false;
  let menuOpen=document.body.classList.contains('menu-open');
  let dock=null;

  function containedRect(element) {
    const r=element.getBoundingClientRect(), aspect=image.naturalWidth/image.naturalHeight || 1403/1121;
    const w=Math.min(r.width,r.height*aspect),h=w/aspect;
    return {x:r.left+r.width/2,y:r.top+r.height/2,w,h};
  }
  function measure() {
    width=document.documentElement.clientWidth; height=innerHeight;
    dpr=Math.min(devicePixelRatio||1,1.5);
    const w=Math.min(width*.62,width<640?300:440,height*.64*1403/1121);
    center={x:width/2,y:height*.5,w,h:w*1121/1403};
    destination=containedRect(brand);
    canvas.width=Math.max(1,Math.round(width*dpr)); canvas.height=Math.max(1,Math.round(height*dpr));
    context?.setTransform(dpr,0,0,dpr,0,0);
    dirty=false;
  }
  function sampleImage() {
    if (!context || !image.naturalWidth) throw new Error('Logo canvas unavailable');
    const sample=document.createElement('canvas');
    const grid=width<640?112:176;
    sample.width=grid; sample.height=Math.round(grid*image.naturalHeight/image.naturalWidth);
    const s=sample.getContext('2d',{willReadFrequently:true});
    if (!s) throw new Error('Logo sampling unavailable');
    s.drawImage(image,0,0,sample.width,sample.height);
    const rgba=s.getImageData(0,0,sample.width,sample.height).data;
    const list=[];
    for(let y=1;y<sample.height;y+=2) for(let x=1;x<sample.width;x+=2) {
      const i=(y*sample.width+x)*4, a=rgba[i+3]/255;
      if(a<.35) continue;
      const seed=y*sample.width+x, edge=Math.floor(random(seed+4)*4), r=random(seed+1), b=random(seed+6);
      list.push({u:(x+.5)/sample.width-.5,v:(y+.5)/sample.height-.5,edge,r,b,seed,
        delay:random(seed+2)*.38,bend:(random(seed+3)-.5)*1.5,
        color:`rgb(${rgba[i]},${rgba[i+1]},${rgba[i+2]})`,
        flight:`rgb(${Math.min(255,rgba[i]+88)},${Math.min(255,rgba[i+1]+100)},${Math.min(255,rgba[i+2]+105)})`,
        alpha:a,radius:width<640?1.35:1.6});
    }
    particles=list; sample.width=sample.height=1;
  }
  function clear() { context?.clearRect(0,0,width,height); }
  function stopDock() {
    const previousDock=dock;
    dock=null;
    previousDock?.flight?.cancel();
    previousDock?.glow?.cancel();
  }
  function finish(reason='complete') {
    stopDock();
    active=false; phase=reason; consumed=true; armed=false; previous=0;
    if(frame)cancelAnimationFrame(frame); frame=0;
    root.classList.remove('is-active'); root.dataset.phase=phase; image.style.opacity='0'; halo.style.opacity='0'; clear();
    if(reason==='complete')completed++;
  }
  function reset() {
    stopDock();
    generation++; active=false; consumed=false; armed=true; seenReveal=false; fastExit=false; elapsed=0; previous=0; phase='waiting';
    if(frame)cancelAnimationFrame(frame); frame=0;
    root.classList.remove('is-active'); root.dataset.phase=phase; image.style.opacity='0'; halo.style.opacity='0'; clear();
  }
  function suspended() { return document.hidden || hiddenPreview || sharedPaused || menuOpen; }
  function schedule() { if(active&&!suspended()&&!dock?.flight&&!frame)frame=requestAnimationFrame(tick); }
  function begin() {
    if(!ready||failed||active||consumed||!armed||reduced.matches||suspended())return;
    measure(); elapsed=0; previous=0; lastDraw=0; active=true; phase='gather'; armed=false;
    root.classList.add('is-active'); root.dataset.phase=phase; generation++;
    document.dispatchEvent(new CustomEvent('kiwifix:logo-intro',{detail:{active:true,phase}})); schedule();
  }
  function examine() {
    checkFrame=0;
    const opacity=parseFloat(film.style.opacity||'0'),r=scene.getBoundingClientRect();
    const visible=r.bottom>0&&r.top<innerHeight;
    if(!examined){examined=true;if(r.bottom<=0){finish('skipped-at-content');return;}}
    if(active&&r.bottom<=0)fastExit=true;
    if(opacity>.002)seenReveal=true;
    // Returning to an earlier 3D phase rearms the next real photo transition.
    const heroState=window.__getLakeState?.();
    if(visible&&opacity<=.002&&seenReveal&&heroState&&heroState.q<.90&&!(active&&(fastExit||dock))) {
      reset(); return;
    }
    if(opacity>.002&&visible&&finished.complete&&finished.naturalWidth>0)begin();
  }
  function check() { if(!checkFrame)checkFrame=requestAnimationFrame(examine); }
  function paintParticle(p,gather) {
    const t=ease((gather-p.delay)/(1-p.delay));
    const tx=center.x+p.u*center.w,ty=center.y+p.v*center.h;
    const outside=45;
    let sx,sy;
    if(p.edge===0){sx=-outside;sy=p.r*height;}
    else if(p.edge===1){sx=width+outside;sy=p.r*height;}
    else if(p.edge===2){sx=p.r*width;sy=-outside;}
    else{sx=p.r*width;sy=height+outside;}
    const dx=tx-sx,dy=ty-sy,length=Math.hypot(dx,dy)||1;
    const bend=p.bend*Math.min(width,height)*.36;
    const cx1=sx+dx*.32-dy/length*bend,cy1=sy+dy*.32+dx/length*bend;
    const cx2=tx-dx*.16+dy/length*bend*.5,cy2=ty-dy*.16-dx/length*bend*.5;
    const jitter=Math.sin(t*Math.PI*3+p.b*6.28)*Math.sin(t*Math.PI)*18*(1-t);
    const x=cubic(sx,cx1,cx2,tx,t)+dy/length*jitter,y=cubic(sy,cy1,cy2,ty,t)-dx/length*jitter;
    const a=p.alpha*smooth(gather/.08)*(1-smooth((gather-.86)/.14));
    context.globalAlpha=a;
    context.fillStyle=t>.87?p.color:p.flight;
    if(t>.02&&t<.92) {
      const tail=Math.max(0,t-.012*(1-t));
      const px=cubic(sx,cx1,cx2,tx,tail),py=cubic(sy,cy1,cy2,ty,tail);
      context.strokeStyle=p.flight;context.lineWidth=.7;context.globalAlpha=a*.4;
      context.beginPath();context.moveTo(px,py);context.lineTo(x,y);context.stroke();context.globalAlpha=a;
    }
    context.beginPath();context.arc(x,y,p.radius*(1.3-.45*t),0,Math.PI*2);context.fill();
  }
  function placement(rect) {
    return `translate3d(${rect.x-center.w/2}px,${rect.y-center.h/2}px,0) scale(${rect.w/center.w}) rotate(${rect.angle}deg)`;
  }
  function drawFormation() {
    if(dirty)measure();
    clear();
    const gather=clamp(elapsed/timing.gather);
    phase=gather<1?'gather':'formed';
    root.dataset.phase=phase;
    lastRect={...center};
    if(gather<1)for(const p of particles)paintParticle(p,gather);
    context.globalAlpha=1;
    image.style.width=center.w+'px'; image.style.height=center.h+'px';
    image.style.transform=placement({...center,angle:0});
    image.style.opacity=String(smooth((gather-.66)/.32));
    image.style.filter='drop-shadow(0 4px 18px rgba(232,255,219,.20))';
    halo.style.opacity=String(smooth(gather/.3));
    draws++;
  }
  function dockPose(route, progress) {
    const {from,to,bend}=route, t=ease(progress), rise=from.y-to.y;
    return {
      x:cubic(from.x,from.x+bend,to.x+bend*.72,to.x,t),
      y:cubic(from.y,from.y-rise*.12,to.y+rise*.24,to.y,t),
      w:mix(from.w,to.w,t),h:mix(from.h,to.h,t),
      angle:mix(from.angle,0,t)-4*Math.sin(Math.PI*t),
      opacity:from.opacity*(1-smooth((progress-.76)/.24))
    };
  }
  function dockProgress(route) {
    return clamp((route.flight?Number(route.flight.currentTime??0):route.time)/route.duration);
  }
  function land(route) {
    if(!active||dock!==route)return;
    destination=containedRect(brand);
    lastRect=containedRect(image);
    elapsed=timing.total;
    finish();
    document.dispatchEvent(new CustomEvent('kiwifix:logo-intro',{detail:{active:false,phase:'complete'}}));
    check();
  }
  function startDock(from,to,duration,haloOpacity) {
    stopDock();
    const bend=Math.min(document.documentElement.clientWidth*.18,innerHeight*.28,220)*duration/dockDuration;
    const route=dock={from,to,bend,duration,time:0,haloOpacity,flight:null,glow:null};
    destination=to;
    phase='docking';
    root.dataset.phase=phase;
    if(typeof image.animate!=='function'){schedule();return;}

    // Transform and opacity run on the compositor's clock after the particles settle.
    // Scrolling can shorten the lead-in but cannot advance or restart this flight.
    const keyframes=Array.from({length:49},(_,i)=>{
      const offset=i/48, pose=dockPose(route,offset);
      return {offset,transform:placement(pose),opacity:pose.opacity};
    });
    route.flight=image.animate(keyframes,{duration,fill:'both'});
    route.glow=halo.animate([{opacity:haloOpacity},{opacity:0,easing:'ease-out'}],{duration,fill:'both'});
    route.flight.onfinish=()=>land(route);
    if(suspended()){route.flight.pause();route.glow.pause();}
  }
  function tick(now) {
    frame=0;
    if(!active||suspended()) { previous=0; return; }
    if(reduced.matches){finish('reduced');return;}
    const delta=previous?Math.max(0,now-previous):0;
    previous=now;
    if(dock){
      dock.time+=delta;
      const progress=dockProgress(dock),pose=dockPose(dock,progress);
      image.style.transform=placement(pose);
      image.style.opacity=String(pose.opacity);
      halo.style.opacity=String(dock.haloOpacity*(1-progress));
      lastRect=pose;
      if(progress>=1){land(dock);return;}
    }else{
      elapsed=Math.min(dockStart,elapsed+delta/1000*(fastExit?3:1));
      if(now-lastDraw>=1000/(width<640?30:45)||elapsed>=dockStart){drawFormation();lastDraw=now;}
      if(elapsed>=dockStart){
        startDock({...center,angle:0,opacity:1},containedRect(brand),dockDuration,1);
        return;
      }
    }
    schedule();
  }
  function resize() {
    dirty=true;
    if(!dock){schedule();return;}
    const to=containedRect(brand),old=dock.to;
    if(Math.max(Math.abs(to.x-old.x),Math.abs(to.y-old.y),Math.abs(to.w-old.w))<.5)return;
    const progress=dockProgress(dock);
    if(progress<1){
      const from=dockPose(dock,progress);
      const haloOpacity=Number(getComputedStyle(halo).opacity);
      startDock(from,to,Math.max(100,dock.duration*(1-progress)),haloOpacity);
    }
  }
  function refreshSuspension() {
    previous=0;
    root.classList.toggle('is-suspended',menuOpen||hiddenPreview);
    if(suspended()){
      if(frame)cancelAnimationFrame(frame);frame=0;
      dock?.flight?.pause();dock?.glow?.pause();
    }else{
      if(dock?.flight?.playState==='paused'){dock.flight.play();dock.glow.play();}
      schedule();check();
    }
  }
  new MutationObserver(check).observe(film,{attributes:true,attributeFilter:['style']});
  new MutationObserver(()=>{const next=document.body.classList.contains('menu-open');if(next!==menuOpen){menuOpen=next;refreshSuspension();}}).observe(document.body,{attributes:true,attributeFilter:['class']});
  document.getElementById('replay')?.addEventListener('click',reset);
  addEventListener('resize',resize,{passive:true});
  addEventListener('scroll',check,{passive:true});
  document.addEventListener('visibilitychange',refreshSuspension);
  document.addEventListener('kiwifix:preview-visibility',e=>{hiddenPreview=!!e.detail?.hidden;refreshSuspension();});
  document.addEventListener('kiwifix:motion',e=>{sharedPaused=!!e.detail?.paused;refreshSuspension();});
  reduced.addEventListener?.('change',()=>{if(reduced.matches&&active)finish('reduced');else check();});
  image.addEventListener('load',()=>{try{measure();sampleImage();ready=true;check();}catch(_){failed=true;finish('unavailable');}},{once:true});
  image.addEventListener('error',()=>{failed=true;finish('unavailable');},{once:true});
  image.src=brand.currentSrc||brand.src;
  root.dataset.phase=phase;
  window.KiwiLogoIntro=Object.freeze({stats:()=>{
    const progress=dock?dockProgress(dock):null;
    const rendered=dock?dockPose(dock,progress):lastRect;
    return {ready,failed,active,phase,elapsed:dock?timing.total-dock.duration*(1-progress)/1000:elapsed,
      particles:particles.length,draws,completed,generation,
      suspended:suspended(),reduced:reduced.matches,fastExit,source:image.currentSrc===brand.currentSrc?'navigation-logo':'navigation-logo-url',
      target:destination?{...destination}:null,rendered:rendered?{...rendered}:null,
      targetError:lastRect&&destination&&phase==='complete'?Math.hypot(lastRect.x-destination.x,lastRect.y-destination.y):null};
  }});
  check();
})();
