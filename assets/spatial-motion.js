/* KiwiFix V12 — a shared motion field for the whole property journey.
 * Vanilla, local, decorative. Actual headings and links remain ordinary HTML.
 * The supplied mascot and V8.1 scene runtime are not modified by this module. */
(() => {
  'use strict';
  if (window.KiwiSpatialMotion) return;

  function start() {
    const root = document.documentElement;
    const body = document.body;
    const reducedQuery = matchMedia('(prefers-reduced-motion: reduce)');
    const narrowQuery = matchMedia('(max-width: 740px)');
    const TAU = Math.PI * 2;
    const clamp = (n, a = 0, b = 1) => Math.max(a, Math.min(b, n));
    const lerp = (a, b, t) => a + (b - a) * t;
    const smooth = t => (t = clamp(t)) * t * (3 - 2 * t);
    const home = !!document.querySelector('.cinematic-scene');
    // There is no customer motion switch in V12. A previous version's stored
    // pause must never leave this version frozen without a way to resume it.
    // The internal API remains document-local for preview/QA coordination.
    let manuallyPaused = false;
    let reduced = reducedQuery.matches;
    let paused = manuallyPaused || reduced;
    let destroyed = false, previewHidden = false, suspended = document.hidden, frame = 0;
    let lastFrame = 0, lastDraw = 0, elapsed = 0, phase = 0;
    let width = 1, height = 1, pixelRatio = 1, scroll = window.scrollY;
    let previousScroll = scroll, scrollVelocity = 0, lastScrollTime = performance.now();
    let needsMeasure = true, maskDirty = true, lastDispatch = 0;
    let active = null, lastActive = null, sectionProgress = 0, progress = 0, overall = 0;
    let chapters = [], worlds = [], titles = [], reveals = [];
    let drawCount = 0, particleCount = 0, lastAutoRipple = -10;
    let heroBridgeBusy = false, heroObserver = null, arrivalTimer = 0;
    const ripples = [];
    const pointer = {x:-9999,y:-9999,active:false,protected:false,lastRipple:0};
    const seed = n => { const value = Math.sin(n * 12.9898 + 78.233) * 43758.5453; return value - Math.floor(value); };
    const language = () => root.lang.startsWith('zh') ? 'zh' : 'en';

    const canvas = document.createElement('canvas');
    canvas.id = 'fx-spatial-canvas';
    canvas.className = 'fx-spatial-canvas';
    canvas.setAttribute('aria-hidden', 'true');
    canvas.dataset.renderer = 'shared-canvas2d-v12';
    body.append(canvas);
    let context = null;
    try { context = canvas.getContext('2d', {alpha:true}); } catch (_) {}

    // Wet-floor reflections sit in front of the opaque model, below HTML copy.
    // All other decoration remains on the original background layer.
    const waterCanvas = document.createElement('canvas');
    waterCanvas.id = 'fx-water-canvas';
    waterCanvas.className = 'fx-water-canvas';
    waterCanvas.setAttribute('aria-hidden','true');
    waterCanvas.dataset.renderer = 'wet-floor-canvas2d-v12';
    body.append(waterCanvas);
    let waterContext = null;
    try { waterContext = waterCanvas.getContext('2d',{alpha:true}); } catch (_) {}

    function updateMotionState() {
      root.dataset.kiwiMotion = paused ? 'paused' : 'running';
      root.classList.toggle('fx-motion-paused', paused);
      root.classList.toggle('fx-reduced-motion', reduced);
    }

    // Use the original public button, not the protected H1's private state.
    function syncHeroPause() {
      const heroButton = document.getElementById('motion-toggle');
      if (!heroButton || heroBridgeBusy || reduced) return;
      if ((heroButton.getAttribute('aria-pressed') === 'true') === (paused || previewHidden)) return;
      heroBridgeBusy = true;
      heroButton.click();
      heroBridgeBusy = false;
    }

    function setPaused(value) {
      manuallyPaused = !!value;
      paused = manuallyPaused || reduced;
      updateMotionState();
      if (paused) {
        completeArrival();
        ripples.length = 0;
        reveals.forEach(node => {node.classList.remove('fx-reveal-pending');node.classList.add('fx-revealed');});
      }
      lastFrame = 0;
      syncHeroPause();
      broadcastMotion();
      request();
    }

    function completeArrival() {
      root.classList.add('fx-arrival-complete');
      if (arrivalTimer) {clearTimeout(arrivalTimer);arrivalTimer=0;}
    }

    function broadcastMotion() {
      document.dispatchEvent(new CustomEvent('kiwifix:motion',{detail:{paused:paused||previewHidden,reduced,manual:manuallyPaused,suspended:previewHidden}}));
    }

    function onPreviewVisibility(event) {
      previewHidden = !!event.detail?.hidden;
      suspended = document.hidden || previewHidden;
      root.classList.toggle('fx-preview-suspended',previewHidden);
      if (!previewHidden) {
        // Restore this document's current state; there is no stored or child
        // preference to import now that the customer switch has been removed.
        reduced = reducedQuery.matches;
        paused = manuallyPaused || reduced;
        updateMotionState();
        if (paused) {
          completeArrival();ripples.length = 0;
          reveals.forEach(node=>{node.classList.remove('fx-reveal-pending');node.classList.add('fx-revealed');});
        }
      }
      lastFrame = 0;
      if (suspended) {if(frame)cancelAnimationFrame(frame);frame=0;}
      syncHeroPause();
      broadcastMotion();
      if (!suspended) refresh();
    }

    function collect() {
      const chapterNodes = home
        ? [...document.querySelectorAll('.property-journey > section, .v19-journey > section, .care-continuum > section')]
        : [...document.querySelectorAll('main > .p-hero, .p-copy-section, main > section:not(.p-hero), main > .p-hub, main > .p-article')];
      chapters = chapterNodes.filter((node,index,all) => !all.some((other,i) => i !== index && other.contains(node))).map((node,index) => ({node,index,id:node.id || (index === 0 ? 'page-intro' : 'page-'+index),top:0,height:1}));
      if (!chapters.length) {
        const main = document.querySelector('main');
        if (main) chapters.push({node:main,index:0,id:'page',top:0,height:1});
      }
      worlds = [...document.querySelectorAll('[data-repair-world]')].map((node,index) => ({node,index,id:node.id || 'world-'+index,mode:node.dataset.repairWorld,top:0,left:0,width:1,height:1}));
      const titleNodes = home
        ? [...document.querySelectorAll('.space-section h2, .v19-journey h2, .location-strip h2, .care-continuum h2')]
        : [...document.querySelectorAll('.p-hero h1, .p-copy-section h2, .p-related-services h2, .p-project-cta h2')];
      titles = titleNodes.filter(node => !node.closest('.kiwi-guide-panel')).slice(0,15).map((node,index) => {
        node.dataset.fxParticles = '';
        return {node,index,points:[],width:0,height:0,top:0,left:0,color:'198,255,0',visible:false,entered:0,key:''};
      });
      reveals = [...document.querySelectorAll('.property-journey .section-stamp, .property-journey h2, .property-journey .space-lead, .property-journey .repair-links, .property-journey .model-caption, .method-line article, .notes-list > a, .p-hero .p-eyebrow, .p-hero h1, .p-hero-lead, .p-copy-section, .p-related-service, .p-project-cta > div:not(.p-guide-stop)')];
      reveals = reveals.filter(node => !node.closest('.v19-journey'));
      reveals.forEach((node,index) => {
        node.dataset.fxReveal = '';
        node.style.setProperty('--fx-reveal-delay', (index % 3) * 45 + 'ms');
      });
      if ('IntersectionObserver' in window) {
        const observer = new IntersectionObserver(entries => {
          for (const entry of entries) {
            const node = entry.target;
            if (paused || entry.isIntersecting) {
              node.classList.remove('fx-reveal-pending');
              node.classList.add('fx-revealed');
            } else if (entry.boundingClientRect.bottom < -180 || entry.boundingClientRect.top > height + 180) {
              node.classList.add('fx-reveal-pending');
              node.classList.remove('fx-revealed');
            }
          }
          request();
        },{rootMargin:'0px 0px -5% 0px',threshold:0.035});
        reveals.forEach(node => {
          observer.observe(node);
          if (!paused) node.classList.add('fx-reveal-pending');
        });
        observers.push(observer);
      }
    }

    const observers = [];
    function refresh() {needsMeasure = true;maskDirty = true;request();}
    function measure() {
      width = Math.max(1,root.clientWidth);
      height = Math.max(1,window.innerHeight);
      scroll = window.scrollY;
      pixelRatio = Math.min(window.devicePixelRatio || 1, narrowQuery.matches ? 1.35 : 1.6, Math.sqrt(2200000/(width*height)));
      canvas.width = Math.max(1,Math.floor(width*pixelRatio));
      canvas.height = Math.max(1,Math.floor(height*pixelRatio));
      if (context) context.setTransform(pixelRatio,0,0,pixelRatio,0,0);
      const hasWater = worlds.some(item=>item.mode==='wet');
      waterCanvas.width = hasWater ? canvas.width : 1;
      waterCanvas.height = hasWater ? canvas.height : 1;
      if (waterContext) waterContext.setTransform(pixelRatio,0,0,pixelRatio,0,0);
      for (const item of chapters) {
        const rect = item.node.getBoundingClientRect();
        item.top = rect.top + scroll;item.height = Math.max(1,rect.height);
      }
      for (const item of worlds) {
        const rect = item.node.getBoundingClientRect();
        item.top = rect.top + scroll;item.left = rect.left;item.width = rect.width;item.height = rect.height;
        item.mode = item.node.dataset.repairWorld;
      }
      for (const item of titles) {
        const rect = item.node.getBoundingClientRect();
        item.top = rect.top + scroll;item.left = rect.left;item.width = rect.width;item.height = rect.height;
        if (maskDirty) item.key = '';
      }
      needsMeasure = false;maskDirty = false;
    }

    function updateProgress(now) {
      scroll = window.scrollY;
      const probe = scroll + height * 0.52;
      active = chapters[0] || null;
      for (const item of chapters) if (item.top <= probe) active = item;
      if (home && chapters[0] && probe < chapters[0].top) active = null;
      sectionProgress = active ? clamp((probe-active.top)/active.height) : 0;
      const first = chapters[0], last = chapters[chapters.length-1];
      progress = first && last ? clamp((probe-first.top)/(last.top+last.height-first.top)) : 0;
      overall = clamp(scroll/Math.max(1,root.scrollHeight-height));
      if (lastActive !== active) {
        lastActive?.node.classList.remove('fx-chapter-active');
        active?.node.classList.add('fx-chapter-active');
        lastActive = active;
        body.dataset.fxChapter = active?.id || 'scene';
      }
      root.style.setProperty('--fx-page-progress',progress.toFixed(5));
      root.style.setProperty('--fx-chapter-progress',sectionProgress.toFixed(5));
      root.style.setProperty('--fx-breath',(paused ? 0.5 : (Math.sin(phase)+1)/2).toFixed(4));
      root.style.setProperty('--fx-phase',phase.toFixed(4));
      if (now-lastDispatch > 40 || paused) {
        document.dispatchEvent(new CustomEvent('kiwifix:spatial-progress',{detail:{chapter:active?.id || 'scene',id:active?.id || 'scene',index:active?.index ?? -1,progress,chapterProgress:sectionProgress,overall,velocity:scrollVelocity,phase,time:elapsed,paused,reduced}}));
        lastDispatch = now;
      }
    }

    function buildParticleMask(item) {
      const node = item.node;
      const rect = node.getBoundingClientRect();
      const textValue = node.textContent.trim();
      const style = getComputedStyle(node);
      const key = textValue+'|'+Math.round(rect.width)+'|'+style.fontSize+'|'+style.fontFamily+'|'+language();
      if (key === item.key || rect.width < 1 || rect.height < 1) return;
      item.key = key;
      item.width = rect.width;item.height = rect.height;
      const mask = document.createElement('canvas');
      const scale = Math.min(1,1100/rect.width,420/rect.height);
      mask.width = Math.max(1,Math.ceil(rect.width*scale));
      mask.height = Math.max(1,Math.ceil(rect.height*scale));
      const ctx = mask.getContext('2d',{willReadFrequently:true});
      if (!ctx) return;
      ctx.scale(scale,scale);
      ctx.fillStyle = '#fff';
      ctx.textBaseline = 'alphabetic';
      const walker = document.createTreeWalker(node,NodeFilter.SHOW_TEXT);
      const range = document.createRange();
      let leaf, chars = 0;
      while ((leaf = walker.nextNode()) && chars < 180) {
        const textStyle = getComputedStyle(leaf.parentElement);
        ctx.font = textStyle.fontStyle+' '+textStyle.fontWeight+' '+textStyle.fontSize+' '+textStyle.fontFamily;
        let offset = 0;
        for (const glyph of leaf.textContent) {
          const length = glyph.length;
          if (!/\s/.test(glyph) && chars++ < 180) {
            range.setStart(leaf,offset);range.setEnd(leaf,offset+length);
            const box = range.getBoundingClientRect();
            const metric = ctx.measureText(glyph);
            const ascent = metric.actualBoundingBoxAscent || parseFloat(textStyle.fontSize)*0.8;
            const descent = metric.actualBoundingBoxDescent || parseFloat(textStyle.fontSize)*0.15;
            const baseline = box.top-rect.top+(box.height-ascent-descent)*0.5+ascent;
            ctx.fillText(glyph,box.left-rect.left,baseline);
          }
          offset += length;
        }
      }
      const pixels = ctx.getImageData(0,0,mask.width,mask.height).data;
      const alphaAt = (x,y) => x < 0 || y < 0 || x >= mask.width || y >= mask.height ? 0 : pixels[(y*mask.width+x)*4+3];
      const candidates = [], stride = narrowQuery.matches ? 4 : 5;
      for (let y = 1;y < mask.height;y += stride) for (let x = 1;x < mask.width;x += stride) {
        if (alphaAt(x,y) < 100) continue;
        if (Math.min(alphaAt(x-3,y),alphaAt(x+3,y),alphaAt(x,y-3),alphaAt(x,y+3)) > 80 && seed(x+y*19) > 0.13) continue;
        candidates.push({x:x/scale,y:y/scale,seed:seed(x*7+y*31+item.index*71)});
      }
      const max = narrowQuery.matches ? 190 : 420;
      item.points = candidates.filter((_,i) => i % Math.max(1,Math.ceil(candidates.length/max)) === 0).slice(0,max);
      const values = style.color.match(/[\d.]+/g)?.map(Number) || [255,255,255];
      item.darkText = values[0]*.2126+values[1]*.7152+values[2]*.0722 < 140;
      item.color = item.darkText ? '17,27,11' : '198,255,0';
      mask.width = mask.height = 1;
    }

    function drawParticles() {
      particleCount = 0;
      if (!context || paused) return;
      let visibleCount = 0;
      for (const item of titles) {
        const visible = item.top-scroll < height*.97 && item.top+item.height-scroll > 90;
        if (!visible) {item.visible = false;continue;}
        if (visibleCount++ > 1) continue;
        if (!item.visible) {item.entered = elapsed;item.visible = true;}
        buildParticleMask(item);
        const rect = item.node.getBoundingClientRect();
        const entry = clamp((elapsed-item.entered)/1.8);
        const gather = Math.pow((Math.sin(phase+item.index*.55)+1)/2,4);
        const spread = (1-smooth(entry))*0.9+0.18+gather*.34;
        const breathe = Math.sin(phase+item.index*.55);
        for (const point of item.points) {
          const angle = point.seed*TAU;
          const drift = 7+point.seed*26;
          let x = rect.left+point.x+Math.cos(angle+phase*.18)*drift*spread;
          let y = rect.top+point.y-Math.sin(angle)*drift*spread-(1-entry)*48;
          x += Math.sin(phase+point.seed*9)*2.4;
          y += breathe*1.4;
          if (pointer.active && !pointer.protected) {
            const dx = x-pointer.x,dy = y-pointer.y,distance = Math.hypot(dx,dy);
            if (distance < 95 && distance > .1) {const force=(1-distance/95)*14;x+=dx/distance*force;y+=dy/distance*force;}
          }
          const alpha = (0.26+0.44*(1-entry))*(0.45+0.55*Math.abs(Math.sin(phase*.6+point.seed*14)));
          context.fillStyle = 'rgba('+(point.seed > .74 ? (item.darkText ? '67,75,65' : '234,239,242') : item.color)+','+alpha.toFixed(3)+')';
          const size = point.seed > .9 ? 2.1 : 1.3;
          context.fillRect(x,y,size,size);
          particleCount++;
        }
      }
    }

    function orbitAnchor() {
      if (!worlds.length || !active) return null;
      const probe = scroll+height*.54;
      let from = worlds[0],to = from;
      for (let i = 0;i < worlds.length-1;i++) {
        const a = worlds[i],b = worlds[i+1];
        if (probe >= a.top+a.height*.58) {from=a;to=b;}
      }
      const start = from.top+from.height*.58,end = to.top+to.height*.58;
      const t = from === to ? 0 : smooth((probe-start)/Math.max(1,end-start));
      const last = worlds[worlds.length-1];
      const farPastModels = probe > last.top+last.height+height*.32;
      if (farPastModels) return null;
      return {x:lerp(from.left+from.width*.5,to.left+to.width*.5,t),y:lerp(start,end,t)-scroll,r:clamp(lerp(from.width,to.width,t)*.40,120,width*.34),t,from:from.id,to:to.id};
    }

    function drawOrbit() {
      const center = orbitAnchor();
      if (!context || !center || center.y < -height*.4 || center.y > height*1.4) return;
      const opacity = clamp((height*1.25-center.y)/(height*.3))*clamp((center.y+height*.3)/(height*.3));
      const breath = paused ? .5 : (Math.sin(phase)+1)/2;
      context.save();
      context.globalAlpha = opacity;
      context.translate(center.x,center.y+center.r*.13);
      context.rotate(-.13+Math.sin(phase*.26)*.035);
      const radius = center.r*(1+breath*.014),vertical = radius*.34;
      const silver = context.createLinearGradient(-radius,-vertical,radius,vertical);
      silver.addColorStop(0,'#15181b');silver.addColorStop(.16,'#b8bfc7');silver.addColorStop(.32,'#ffffff');silver.addColorStop(.43,'#555d65');silver.addColorStop(.58,'#ebeff2');silver.addColorStop(.78,'#444b54');silver.addColorStop(1,'#d3d9df');
      context.lineWidth = narrowQuery.matches ? 8 : 12;
      context.strokeStyle = silver;
      context.beginPath();context.ellipse(0,0,radius,vertical,0,Math.PI*.10,Math.PI*1.08);context.stroke();
      context.lineWidth = 1.1;context.strokeStyle = 'rgba(222,229,236,.45)';
      context.beginPath();context.ellipse(0,-2,radius+7,vertical+3,0,Math.PI*.04,Math.PI*1.9);context.stroke();
      context.strokeStyle = '#c6ff00';context.lineWidth = 2.4;
      const leading = paused ? -.85 : phase*.28-.85;
      context.beginPath();context.ellipse(0,-2,radius+7,vertical+3,0,leading,leading+.62);context.stroke();
      const px = Math.cos(leading+.62)*(radius+7),py = Math.sin(leading+.62)*(vertical+3)-2;
      context.fillStyle = '#d9ff5d';context.beginPath();context.arc(px,py,3.5+breath,0,TAU);context.fill();
      context.strokeStyle = 'rgba(198,255,0,.20)';context.lineWidth = 1;
      context.beginPath();context.ellipse(0,5,radius*1.17,vertical*1.15,0,Math.PI*.8,Math.PI*1.8);context.stroke();
      context.restore();
      // One live line crosses section boundaries; it never restarts per card.
      context.save();
      context.globalAlpha = opacity*.45;
      context.strokeStyle = '#9cabb1';context.lineWidth = .8;
      context.setLineDash([2,9]);
      context.beginPath();
      context.moveTo(center.x-radius*1.05,center.y-height*.38);
      context.bezierCurveTo(center.x-radius*1.12,center.y-height*.12,center.x+radius*.95,center.y+height*.20,center.x+radius*.65,center.y+height*.50);
      context.stroke();context.restore();
    }

    function addRipple(world,x=.5,y=.72,power=1) {
      if (paused || !world || ripples.length >= 7) return;
      ripples.push({world,x:clamp(x,.10,.90),y:clamp(y,.60,.87),born:elapsed,power});
      request();
    }

    function drawWater() {
      if (!waterContext || paused) return;
      const ctx = waterContext;
      const wet = worlds.find(item => item.mode === 'wet' && item.top-scroll < height && item.top+item.height-scroll > 0);
      if (wet && elapsed-lastAutoRipple > 3.7) {lastAutoRipple=elapsed;addRipple(wet,.46+Math.sin(phase)*.14,.73,.7);}
      if (wet) {
        const top = wet.top-scroll;
        ctx.save();
        ctx.beginPath();ctx.rect(wet.left+wet.width*.04,top+wet.height*.52,wet.width*.92,wet.height*.43);ctx.clip();
        for (let line=0;line<5;line++) {
          ctx.beginPath();
          for (let i=0;i<=50;i++) {
            const x=wet.left+wet.width*(.08+i/50*.84);
            const y=top+wet.height*(.72+line*.035)+Math.sin(i*.24+phase*.9+line*.65)*5;
            if(i===0)ctx.moveTo(x,y);else ctx.lineTo(x,y);
          }
          ctx.strokeStyle='rgba(7,13,9,.13)';ctx.lineWidth=3.5;ctx.stroke();
          ctx.strokeStyle = line%2 ? 'rgba(235,245,249,.26)' : 'rgba(198,255,0,.29)';
          ctx.lineWidth = 1.2;ctx.stroke();
        }
        ctx.restore();
      }
      for (let i=ripples.length-1;i>=0;i--) {
        const ripple=ripples[i],age=(elapsed-ripple.born)/2.9;
        if(age>=1){ripples.splice(i,1);continue;}
        const world=ripple.world,top=world.top-scroll;
        if(top>height||top+world.height<0)continue;
        const x=world.left+world.width*ripple.x,y=top+world.height*ripple.y;
        const radius=lerp(8,world.width*.47,smooth(age));
        const opacity=(1-age)*ripple.power;
        ctx.save();ctx.beginPath();ctx.rect(world.left+world.width*.04,top+world.height*.52,world.width*.92,world.height*.43);ctx.clip();
        for(let ring=0;ring<3;ring++){
          ctx.beginPath();ctx.ellipse(x,y,Math.max(1,radius-ring*7),Math.max(1,(radius-ring*7)*.26),-.10,0,TAU);
          ctx.strokeStyle='rgba(7,13,9,'+(opacity*.24).toFixed(3)+')';ctx.lineWidth=3.8;ctx.stroke();
          ctx.strokeStyle='rgba('+(ring===1?'238,249,255':'198,255,0')+','+(opacity*(ring===1?.72:.48)).toFixed(3)+')';
          ctx.lineWidth=ring===1?1.7:1.2;ctx.stroke();
        }
        ctx.restore();
      }
    }

    function needsContinuousFrames() {
      if(paused || suspended || destroyed)return false;
      return !!(active&&active.top-scroll<height&&active.top+active.height-scroll>0) || worlds.some(item=>item.top-scroll<height&&item.top+item.height-scroll>0) || ripples.length>0;
    }
    function request(){if(!frame&&!suspended&&!destroyed)frame=requestAnimationFrame(tick);}
    function tick(now){
      frame=0;
      if(suspended||destroyed)return;
      const delta=lastFrame?Math.min(.065,(now-lastFrame)/1000):0;
      lastFrame=now;
      if(!paused)elapsed+=delta;
      phase=(elapsed/7.2*TAU)%TAU;
      const cadence=narrowQuery.matches?1000/24:1000/30;
      if(now-lastDraw>=cadence||needsMeasure||paused){
        lastDraw=now;
        if(needsMeasure)measure();
        scrollVelocity*=.89;
        updateProgress(now);
        if(context){context.clearRect(0,0,width,height);drawOrbit();drawParticles();drawCount++;}
        if(waterContext){waterContext.clearRect(0,0,width,height);drawWater();}
      }
      if(needsContinuousFrames())request();
    }

    function onScroll(){
      const now=performance.now(),next=window.scrollY,dt=Math.max(16,now-lastScrollTime)/1000;
      const instant=clamp((next-previousScroll)/dt,-6000,6000);
      scrollVelocity=lerp(scrollVelocity,instant,.28);previousScroll=next;lastScrollTime=now;
      request();
    }
    function onPointer(event){
      pointer.x=event.clientX;pointer.y=event.clientY;pointer.active=event.pointerType!=='touch';
      pointer.protected=!!event.target.closest?.('a,button,input,select,textarea,summary,[role="tab"],[contenteditable="true"]');
      if(paused||pointer.protected)return;
      const now=performance.now();
      if(now-pointer.lastRipple<520)return;
      const wet=worlds.find(item=>item.mode==='wet'&&pointer.x>=item.left&&pointer.x<=item.left+item.width&&pointer.y>=item.top-scroll&&pointer.y<=item.top-scroll+item.height);
      if(wet){pointer.lastRipple=now;addRipple(wet,(pointer.x-wet.left)/wet.width,(pointer.y-wet.top+scroll)/wet.height,.8);}
    }
    function onPress(event){
      if(paused)return;
      const target=event.target.closest?.('.button-primary,.p-button,.work-button,.contact-link,.property-switch button,.business-modes button');
      if(!target)return;
      const rect=target.getBoundingClientRect();
      target.style.setProperty('--fx-ink-x',(event.clientX-rect.left)+'px');
      target.style.setProperty('--fx-ink-y',(event.clientY-rect.top)+'px');
      target.style.setProperty('--fx-ink-size',Math.hypot(rect.width,rect.height)*2+'px');
      target.classList.remove('fx-ink-active');
      target.classList.add('fx-ink-target');
      requestAnimationFrame(()=>target.classList.add('fx-ink-active'));
      setTimeout(()=>target.classList.remove('fx-ink-active'),850);
    }
    function onFocus(event){
      const target=event.target;
      target.closest?.('[data-fx-reveal]')?.classList.remove('fx-reveal-pending');
      const input=!!target.closest?.('input,textarea,select,[contenteditable="true"]');
      root.classList.toggle('fx-input-active',input);
      pointer.protected=true;
    }
    function onBlur(){requestAnimationFrame(()=>root.classList.toggle('fx-input-active',!!document.activeElement?.closest?.('input,textarea,select,[contenteditable="true"]')));}
    function onVisibility(){suspended=document.hidden||previewHidden;lastFrame=0;if(suspended){if(frame)cancelAnimationFrame(frame);frame=0;}else{refresh();}}
    function onPageHide(){suspended=true;if(frame)cancelAnimationFrame(frame);frame=0;}
    function onPageShow(){suspended=document.hidden||previewHidden;lastFrame=0;refresh();}

    document.querySelector('.brand')?.addEventListener('animationend',event=>{if(event.animationName==='fx-brand-arrive')completeArrival();});
    window.addEventListener('scroll',onScroll,{passive:true});
    window.addEventListener('resize',refresh,{passive:true});
    document.addEventListener('pointermove',onPointer,{passive:true});
    document.addEventListener('pointerdown',onPress,{passive:true});
    document.addEventListener('pointerleave',()=>{pointer.active=false;},{passive:true});
    document.addEventListener('focusin',onFocus);
    document.addEventListener('focusout',onBlur);
    document.addEventListener('visibilitychange',onVisibility);
    document.addEventListener('kiwifix:preview-visibility',onPreviewVisibility);
    window.addEventListener('pagehide',onPageHide);
    window.addEventListener('pageshow',onPageShow);
    document.addEventListener('kiwifix:property-view',()=>{worlds.forEach(item=>item.mode=item.node.dataset.repairWorld);request();});
    document.addEventListener('click',event=>{
      if(event.target.closest?.('#replay') && manuallyPaused && !reduced)setPaused(false);
    });
    reducedQuery.addEventListener?.('change',()=>{reduced=reducedQuery.matches;setPaused(manuallyPaused);});
    narrowQuery.addEventListener?.('change',refresh);
    const languageObserver=new MutationObserver(refresh);
    languageObserver.observe(root,{attributes:true,attributeFilter:['lang']});
    observers.push(languageObserver);
    if('ResizeObserver'in window){const observer=new ResizeObserver(refresh);const main=document.querySelector('main');if(main)observer.observe(main);observers.push(observer);}
    const heroButton=document.getElementById('motion-toggle');
    if(heroButton){
      heroObserver=new MutationObserver(()=>{
        // Original anchors can resume their scene; enforce a chosen global pause.
        if(!heroBridgeBusy&&(paused||previewHidden)&&!reduced&&heroButton.getAttribute('aria-pressed')!=='true')syncHeroPause();
      });
      heroObserver.observe(heroButton,{attributes:true,attributeFilter:['aria-pressed']});
      observers.push(heroObserver);
    }

    window.KiwiSpatialMotion=Object.freeze({
      pause:()=>setPaused(true),resume:()=>setPaused(false),refresh,
      stats:()=>({version:12,paused:paused||previewHidden,reduced,manual:manuallyPaused,suspended:previewHidden,running:!!frame&&!suspended,canvas:!!context,waterCanvas:!!waterContext,waterBuffer:[waterCanvas.width,waterCanvas.height],waterLayer:4,renderer:canvas.dataset.renderer,draws:drawCount,chapter:active?.id||'scene',progress,chapterProgress:sectionProgress,phase,time:elapsed,velocity:scrollVelocity,particles:particleCount,masks:titles.filter(item=>item.points.length).length,maskPoints:titles.reduce((sum,item)=>sum+item.points.length,0),ripples:ripples.length,worlds:worlds.length,chapters:chapters.length,viewport:[width,height],buffer:[canvas.width,canvas.height],orbit:orbitAnchor(),motionControl:false,sessionKey:null}),
      dispose:()=>{destroyed=true;if(frame)cancelAnimationFrame(frame);frame=0;if(arrivalTimer)clearTimeout(arrivalTimer);observers.forEach(observer=>observer.disconnect());canvas.remove();waterCanvas.remove();reveals.forEach(node=>node.classList.remove('fx-reveal-pending'));root.classList.remove('fx-ready','fx-preview-suspended');window.removeEventListener('scroll',onScroll);window.removeEventListener('resize',refresh);document.removeEventListener('pointermove',onPointer);document.removeEventListener('pointerdown',onPress);document.removeEventListener('visibilitychange',onVisibility);document.removeEventListener('kiwifix:preview-visibility',onPreviewVisibility);}
    });
    try{
      collect();updateMotionState();root.classList.add('fx-ready');setPaused(manuallyPaused);refresh();
      if (!root.classList.contains('fx-arrival-complete')) arrivalTimer=setTimeout(completeArrival,1250);
      document.fonts?.ready.then(refresh).catch(()=>{});
    }catch(error){
      reveals.forEach(node=>node.classList.remove('fx-reveal-pending'));
      root.classList.remove('fx-ready');canvas.hidden=true;waterCanvas.hidden=true;
      canvas.dataset.error=error instanceof Error?error.message:'Effects unavailable';
    }
  }
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',start,{once:true});else start();
})();
