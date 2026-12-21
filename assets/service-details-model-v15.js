/* V13: finite, locally driven Blender/Three.js component inspection. */
(()=>{
 const origin=document.currentScript?.src||'';
 const reduced=matchMedia('(prefers-reduced-motion: reduce)');
 function init(root){
  if(!root?.classList.contains('kr-lab')||root.dataset.krReady)return;
  root.dataset.krReady='1';
  const all=s=>[...root.querySelectorAll(s)], q=s=>root.querySelector(s), clean=[];
  const family=root.dataset.labFamily||"metal";
  const alternate=root.hasAttribute("data-lab-alt-model");
  const buttons=all('[data-lab-model]'), poses=all('[data-lab-pose]'), caps=all('[data-lab-model-caption]'), tabs=all('[data-kfd-issue-tab]');
  const stage=q('[data-lab-stage3d]'),canvas=q('[data-lab-canvas]'),orbit=q('[data-lab-orbit]');
  if(!stage||!canvas||!orbit)return;
  let selected=0, turn=0, previousTab=0, frame=0, renderer, scene, camera, model, nodes=[], resizeObserver, dead=false, live=false;
  const on=(el,e,cb,opts)=>{if(el){el.addEventListener(e,cb,opts);clean.push(()=>el.removeEventListener(e,cb,opts))}};
  const cancel=()=>{if(frame)cancelAnimationFrame(frame);frame=0};
  function draw(){if(live&&!dead)renderer.render(scene,camera)}
  const baseAngle=Math.atan2(10.7,13.2),r=Math.hypot(10.7,13.2);
  let currentAngle=baseAngle;
  function setCamera(angle){
   currentAngle=angle;camera.position.set(Math.sin(angle)*r,9.2,Math.cos(angle)*r);camera.lookAt(0,alternate?1.7:1.35,-.05)
  }
  function animate(){
   if(!live)return;
   cancel();const initial=performance.now(),src=nodes.map(n=>n.obj.position.clone()),from=currentAngle,target=baseAngle+turn;
   const destinations=nodes.map(n=>{
    let p=n.base.clone(),name=n.obj.name;
    if(alternate&&family!=='metal'){
     const group=Number(buttons[selected]?.dataset.labGroup||0);
     if(group&&name.startsWith('LAB'+group+'_')){
      p.x+=(group===3?.65:group===1?-.40:.45);
      p.y+=group===3?.65:1.0;
      p.z+=group===1?.5:-.3;
     }
     return p
    }
    const group=Number(buttons[selected]?.dataset.labGroup??selected);
    if(group===1&&name.startsWith('FIX_'))p.y+=1.05;
    if(group===2&&(name==='PANEL_MOVABLE'||name.startsWith('FIX_2'))){p.x+=.46;p.y+=1.18}
    if(group===3&&name==='FLASHING'){p.x+=1.12;p.y+=.68}
    return p
   });
   function step(now){
    const t=reduced.matches?1:Math.min(1,(now-initial)/600),e=1-Math.pow(1-t,3);
    nodes.forEach((n,i)=>n.obj.position.copy(src[i]).lerp(destinations[i],e));
    setCamera(from+(target-from)*e);draw();if(t<1&&!dead)frame=requestAnimationFrame(step);else frame=0
   }
   step(initial)
  }
  function display(i){
   selected=i;buttons.forEach((btn,j)=>btn.setAttribute('aria-pressed',String(i===j)));
   poses.forEach((p,j)=>p.hidden=i!==j);caps.forEach((p,j)=>p.hidden=i!==j);
   if(live)animate()
  }
  buttons.forEach((btn,i)=>on(btn,'click',()=>{
   display(i);if(i>0){previousTab=i-1;if(tabs[i-1]?.getAttribute('aria-selected')!=='true')tabs[i-1]?.click()}
  }));
  tabs.forEach((tab,i)=>on(tab,'click',()=>{previousTab=i;if(selected!==i+1)display(i+1)}));
  const observer=new MutationObserver(()=>{
   const i=tabs.findIndex(t=>t.getAttribute('aria-selected')==='true');
   if(i>=0&&i!==previousTab){previousTab=i;display(i+1)}
  });
  tabs.forEach(t=>observer.observe(t,{attributes:true,attributeFilter:['aria-selected']}));clean.push(()=>observer.disconnect());
  all('[data-lab-diagram]').forEach(diagram=>{
   const modeButtons=[...diagram.querySelectorAll('[data-lab-mode]')],copies=[...diagram.querySelectorAll('[data-lab-copy]')];
   function selectMode(i){diagram.dataset.mode=String(i);modeButtons.forEach((btn,j)=>btn.setAttribute('aria-pressed',String(i===j)));copies.forEach((c,j)=>c.hidden=i!==j)}
   modeButtons.forEach((btn,i)=>on(btn,'click',()=>selectMode(i)));selectMode(0)
  });
  all('[data-lab-turn]').forEach(btn=>on(btn,'click',()=>{turn+=Number(btn.dataset.labTurn)*Math.PI/9;animate()}));
  on(q('[data-lab-reset]'),'click',()=>{turn=0;display(0)});
  // Drag only with a mouse/pen. Touch users retain normal scrolling and rotation buttons.
  let drag=null;
  on(canvas,'pointerdown',e=>{if(!live||e.pointerType==='touch')return;drag={x:e.clientX,start:turn};canvas.setPointerCapture?.(e.pointerId)});
  on(canvas,'pointermove',e=>{if(!drag||!live)return;cancel();turn=drag.start+(e.clientX-drag.x)*.009;setCamera(baseAngle+turn);draw()});
  on(canvas,'pointerup',()=>{if(drag){drag=null;animate()}});on(canvas,'pointercancel',()=>drag=null);
  function fallback(){cancel();live=false;stage?.classList.remove('is-live');if(orbit)orbit.hidden=true}
  on(canvas,'webglcontextlost',e=>{e.preventDefault();fallback()});
  on(canvas,'webglcontextrestored',()=>{if(!dead&&renderer&&model){live=true;stage.classList.add('is-live');orbit.hidden=false;resize();animate()}});
  function resize(){
   if(!live||!stage)return;const w=stage.clientWidth,h=stage.clientHeight;if(!w||!h)return;
   const aspect=w/h,width=Math.max(11.4,(alternate?7.2:6.8)*aspect),height=width/aspect;
   camera.left=-width/2;camera.right=width/2;camera.top=height/2;camera.bottom=-height/2;camera.updateProjectionMatrix();
   renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,1.6));renderer.setSize(w,h,false);draw()
  }
  async function setup(){
   try{
    const engineURL=new URL('kiwifix/engine.js',origin).href;
    if(!engineURL||!canvas)return;
    const mod=await import(engineURL);if(dead)return;const T=mod.default;
    if(!T?.WebGLRenderer)throw Error('Three.js engine unavailable');
    renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:true,powerPreference:'low-power'});renderer.setClearColor(0,0);renderer.outputColorSpace=T.SRGBColorSpace;renderer.toneMapping=T.NoToneMapping;
    scene=new T.Scene();camera=new T.OrthographicCamera(-6,6,4,-4,.1,100);
    scene.add(new T.HemisphereLight(0xf0f5ff,0x768087,2.5));
    const key=new T.DirectionalLight(0xf2f6ff,3.1);key.position.set(-5,9,4);scene.add(key);
    const rim=new T.DirectionalLight(0xd2e4f8,1.7);rim.position.set(5,5,-7);scene.add(rim);
    const modelPath=alternate&&family!=='metal'?'service-lab/'+family+'.glb':'roof-lab/metal-roof-live.glb';
    const response=await fetch(new URL(modelPath,origin));
    if(!response.ok)throw Error('Model not found');
    const buf=await response.arrayBuffer();
    const gltf=await new Promise((resolve,reject)=>new T.GLTFLoader().parse(buf,'',resolve,reject));
    if(dead){gltf.scene.traverse(o=>{if(o.isMesh){o.geometry?.dispose();const m=Array.isArray(o.material)?o.material:[o.material];m.forEach(x=>x?.dispose())}});return}
    model=gltf.scene; scene.add(model);model.traverse(obj=>{if((alternate&&family!=='metal'?/^LAB[123]_/:/^(PANEL_MOVABLE|FLASHING|FIX_)/).test(obj.name))nodes.push({obj,base:obj.position.clone()})});
    if(nodes.length<3)throw Error('Missing roof components');
    setCamera(baseAngle); live=true;resize();animate();stage.classList.add('is-live');orbit.hidden=false;
    if('ResizeObserver'in window){resizeObserver=new ResizeObserver(resize);resizeObserver.observe(stage)}else on(window,'resize',resize,{passive:true});
   }catch(err){fallback();console.warn('KiwiFix roof lab: rendered fallback used',err?.message)}
  }
  const prev=root.kfdDispose;root.kfdDispose=()=>{
   prev?.();dead=true;fallback();resizeObserver?.disconnect();clean.forEach(f=>f());
   model?.traverse(o=>{if(o.isMesh){o.geometry?.dispose();(Array.isArray(o.material)?o.material:[o.material]).forEach(x=>x?.dispose())}});
   renderer?.dispose();delete root.dataset.krReady
  };
  display(0);
  if(window.IntersectionObserver&&stage){
   const visibility=new IntersectionObserver(([entry])=>{
    if(!entry.isIntersecting)return;
    visibility.disconnect();setup();
   },{rootMargin:'180px'});
   visibility.observe(stage);clean.push(()=>visibility.disconnect());
  }else setup();
 }
 document.querySelectorAll('[data-kf-v15-page]').forEach(init)
})();
