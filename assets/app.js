/* One persistent 3D scene, followed by the registered full-screen final photograph.
   The controller neither captures the canvas nor replaces the scene mid-journey. */
(() => {
  'use strict';
  const clamp=(n,a=0,b=1)=>Math.max(a,Math.min(b,n));
  const lerp=(a,b,t)=>a+(b-a)*t;
  const smooth=n=>{const t=clamp(n);return t*t*(3-2*t);};
  const smoother=n=>{const t=clamp(n);return t*t*t*(t*(t*6-15)+10);};
  const follow=(value,target,dt,rate=8)=>{const next=lerp(value,target,1-Math.exp(-Math.max(0,dt)*rate));return Math.abs(next-target)<.00002?target:next;};
  const imageFrame=window.KiwiLakeData?.settings?.imageFrame||{};
  const T=Object.freeze({sceneEnd:1,revealStart:1.08,revealEnd:1.26,end:1.34,aspect:imageFrame.aspect||1672/941,focusX:imageFrame.focusX??.32,focusY:imageFrame.focusY??.5,duration:22000});
  const loopFade=300,loopDuration=T.duration+loopFade;
  function sample(q){const total=clamp(q,0,T.end),p=Math.min(1,total);return{q:total,p,reveal:smooth((total-T.revealStart)/(T.revealEnd-T.revealStart))};}
  function viewport(width,height,aspect=width/height){return{x:0,y:0,width:Math.max(1,Math.round(width)),height:Math.max(1,Math.round(height)),aspect};}
  function photoCover(width,height){const aspect=width/height,sourceWidth=Math.min(1,aspect/T.aspect),sourceHeight=Math.min(1,T.aspect/aspect);return{sourceX:(1-sourceWidth)*T.focusX,sourceY:(1-sourceHeight)*T.focusY,sourceWidth,sourceHeight,focusX:T.focusX,focusY:T.focusY,sourceAspect:T.aspect,viewportAspect:aspect};}

  const $=id=>document.getElementById(id);
  const canvas=$('gl-canvas'),scene=$('scene'),pin=$('scene-pin');
  const header=$('site-header'),film=$('render-film'),image=$('finished-image');
  const fallback=$('fallback'),hero=$('hero-copy'),shade=$('copy-shade');
  const photoShade=$('photo-shade'),ownership=$('hero-ownership'),serviceTitle=$('service-title'),serviceLead=$('service-lead'),heroActions=$('hero-actions');
  const journeyIndex=$('journey-index'),journeyIndexText=$('journey-index-text');
  const cue=$('scroll-cue'),cueText=$('scroll-cue-text');
  const menu=$('menu-toggle'),langButton=$('language-toggle'),langEn=$('language-en'),langZh=$('language-zh');
  const motionQuery=window.matchMedia('(prefers-reduced-motion: reduce)');
  let reducedMotion=motionQuery.matches;
  const styles=new WeakMap(),attributes=new WeakMap(),classes=new WeakMap(),texts=new WeakMap();
  function cached(cache,node,key,value,apply){let entries=cache.get(node);if(!entries){entries=new Map();cache.set(node,entries);}if(entries.get(key)===value)return;entries.set(key,value);apply();}
  const style=(node,key,value)=>cached(styles,node,key,String(value),()=>node.style.setProperty(key,String(value)));
  const attr=(node,key,value)=>cached(attributes,node,key,String(value),()=>node.setAttribute(key,String(value)));
  const flag=(node,key,value)=>cached(classes,node,key,!!value,()=>node.classList.toggle(key,!!value));
  const text=(node,value)=>cached(texts,node,'text',String(value),()=>{node.textContent=String(value);});
  const scalar=value=>String(Math.round(value*10000)/10000);
  const softMask=!!(window.CSS?.supports?.('mask-image','linear-gradient(90deg,#000,transparent)')||window.CSS?.supports?.('-webkit-mask-image','linear-gradient(90deg,#000,transparent)'));
  flag(film,'has-soft-mask',softMask);

  const copy={
    en:{
      title:'Property Maintenance, Repairs & Renovations NZ | KiwiFix',description:'KiwiFix maintains, repairs and renovates homes and commercial properties in New Zealand. Explore our services or request a quote.',skip:'Skip to our services',homeLabel:'KiwiFix home',navigationLabel:'Main navigation',navHome:'Home',navServices:'Services',navAreas:'Service Areas',navInsights:'Insights',navFAQ:'FAQ',navAbout:'About Us',navContact:'Contact Us',navContactShort:'Contact',contactLabel:'Contact our team',menuOpen:'Open navigation',menuClose:'Close navigation',languageLabel:'Switch to Chinese',sceneLabel:'Our renovation journey',canvasLabel:'A continuous three-dimensional home renovation',imageAlt:'A lakeside home with a timber terrace and garden',
      heroEyebrow:'RESIDENTIAL + COMMERCIAL',heroPrefix:'New Zealand',heroOwnership:'New Zealand Property Maintenance & Repairs',heroServices:'Our services',heroContact:'Request a quote',
      finalEyebrow:'INSIDE. OUTSIDE. TOGETHER.',finalTitle:'We bring every detail together.',finalLead:'Our care reaches every part of your property.',cueBuild:'SCROLL TO EXPLORE',cueFinish:'SCROLL FOR THE FINISHED VIEW',cueServices:'CONTINUE TO OUR SERVICES',
      fallbackEyebrow:'KIWIFIX PROPERTY CARE',fallbackTitle:'Property maintenance, repairs & renovations',servicesEyebrow:'OUR SERVICES',servicesTitle:'We care for the spaces you rely on.',servicesLead:'We bring interior repairs, exterior maintenance and everyday property care into one coordinated service.',
      service1Title:'We restore interiors.',service1Text:'We take care of walls, ceilings, floors, doors, painting and assembly.',service2Title:'We refresh kitchens & bathrooms.',service2Text:'We bring cabinets, surfaces, tiling and finishing details together.',service3Title:'We maintain outdoor spaces.',service3Text:'We care for roofing, exterior walls, windows, decks, fences and gardens.',service4Title:'We support commercial properties.',service4Text:'We organise repairs and maintenance around the spaces businesses use every day.',
      areasEyebrow:'OUR SERVICE AREAS',areasTitle:'We plan our work around your property.',areasText:'We organise each visit around the location, access and work required.',areasLink:'Our team is ready',insightsEyebrow:'OUR INSIGHTS',insightsTitle:'We share the work behind the finish.',insightsText:'We explore property repairs, renovation details and the spaces we restore.',insightsLink:'Our areas of care',aboutEyebrow:'ABOUT KIWIFIX',aboutTitle:'We see the whole property.',aboutText:'We connect the details inside and outside, bringing practical care to homes and commercial spaces.',aboutLink:'Our renovation journey',contactEyebrow:'CONTACT OUR TEAM',contactTitle:'We’re ready for your next project.',contactText:'We begin with the property, the work required and the result you want to achieve.',contactLink:'Our maintenance services',footer:'We care for homes. We support businesses.',backTop:'Back to the top',
      faqEyebrow:'OUR APPROACH',faqTitle:'We keep property care clear.',faqLead:'We bring the scope, the spaces and the work together.',
      faq1Question:'What does our property maintenance cover?',faq1Answer:'We care for interior and exterior areas, including painting, floor repairs, kitchens, bathrooms, roofs, doors, windows, decks, fences and gardens.',
      faq2Question:'How do we coordinate several repairs?',faq2Answer:'We group the work by area and sequence. We bring tiling, furniture assembly, plumbing and electrical repairs into the same property plan.',
      faq3Question:'How do we support commercial properties?',faq3Answer:'We plan maintenance around the way a business uses its premises, bringing repairs and finishing work into a coordinated schedule.',
      faq4Question:'How do we begin a project?',faq4Answer:'We start with the property, its location and the work required. We shape the scope around the spaces involved and the intended result.',
      serviceStages:[
        {id:'property-care',start:0,title:'Property Maintenance & Repairs.',lead:'We maintain, repair and renovate homes and commercial properties, from kitchens and bathrooms to roofs and outdoor spaces.'},
        {id:'interiors',start:.16,title:'Interior Painting & Floor Repairs.',lead:'We refresh walls and ceilings, repair floors and finish the details throughout each room.'},
        {id:'kitchen-bathroom',start:.34,title:'Kitchen & Bathroom Renovations.',lead:'We bring cabinetry, wall and floor tiling, surfaces and finishing details together.'},
        {id:'plumbing-electrical',start:.48,title:'Plumbing & Electrical Repairs.',lead:'We coordinate water, lighting and electrical repairs within the property’s maintenance plan.'},
        {id:'doors-windows',start:.62,title:'Door & Window Repairs.',lead:'We repair doors and windows, adjust fittings and complete furniture assembly.'},
        {id:'roof-exterior',start:.76,title:'Roof Repairs & Exterior Maintenance.',lead:'We care for roof surfaces, gutters, exterior walls and outdoor paint finishes.'},
        {id:'outdoor-spaces',start:.86,title:'Deck, Fence & Garden Maintenance.',lead:'We restore timber decks, repair fences and maintain the spaces around the home.'},
        {id:'commercial',start:.94,title:'Commercial Property Maintenance.',lead:'We coordinate repairs, painting and fit-out care around the spaces businesses use.'},
        {id:'whole-property',start:1.08,title:'Interior & Exterior Property Care.',lead:'We bring residential and commercial repairs together, from the rooms inside to the spaces beyond.'}
      ]
    },
    zh:{
      title:'新西兰物业维护、维修与翻新 | KiwiFix',description:'KiwiFix 为新西兰住宅和商业物业提供维护、维修及翻新，涵盖厨卫、屋面外墙、木作与水电维修。了解我们的服务或申请报价。',skip:'前往我们的服务',homeLabel:'KiwiFix 首页',navigationLabel:'主要导航',navHome:'首页',navServices:'服务内容',navAreas:'服务地区',navInsights:'资讯',navFAQ:'FAQ',navAbout:'关于我们',navContact:'联系我们',navContactShort:'联系',contactLabel:'联系我们的团队',menuOpen:'展开导航',menuClose:'收起导航',languageLabel:'Switch to English',sceneLabel:'我们的空间焕新过程',canvasLabel:'持续展开的三维房屋焕新场景',imageAlt:'湖畔住宅、木露台与庭院全景',
      heroEyebrow:'住宅维护 · 商业维修',heroPrefix:'新西兰住宅与商业',heroOwnership:'新西兰住宅与商业物业维护与维修',heroServices:'我们的服务',heroContact:'申请维修报价',
      finalEyebrow:'室内 · 室外 · 一体焕新',finalTitle:'我们把每一处细节连成完整的家。',finalLead:'我们的维护，从房间延伸到整座物业。',cueBuild:'向下探索空间',cueFinish:'继续查看焕新全景',cueServices:'继续了解我们的服务',
      fallbackEyebrow:'KIWIFIX 物业维护',fallbackTitle:'物业维护、维修与翻新',servicesEyebrow:'我们的服务',servicesTitle:'我们维护生活与工作所依赖的空间。',servicesLead:'我们将室内维修、室外维护与日常物业保养衔接起来，统筹每一处实际工作。',
      service1Title:'我们修复室内空间。',service1Text:'我们处理墙面、天花、地板、门扇、粉刷及组装工作。',service2Title:'我们焕新厨房与浴室。',service2Text:'我们完成柜体、饰面、贴砖与细部收口，让空间重新协调。',service3Title:'我们维护室外区域。',service3Text:'我们照顾屋面、外墙、门窗、木露台、围栏与庭院。',service4Title:'我们支持商业物业。',service4Text:'我们围绕企业日常使用的空间，安排维修与维护工作。',
      areasEyebrow:'我们的服务地区',areasTitle:'我们围绕物业安排工作。',areasText:'我们结合物业位置、现场进出条件与工作内容，统筹每次服务。',areasLink:'联系我们的团队',insightsEyebrow:'我们的资讯',insightsTitle:'我们分享完工背后的细节。',insightsText:'我们记录物业维修、空间翻新以及实际处理的细节。',insightsLink:'我们的维护范围',aboutEyebrow:'关于 KIWIFIX',aboutTitle:'我们始终关注整座物业。',aboutText:'我们连接室内与室外的每一处细节，为住宅和商业空间提供切实的维护。',aboutLink:'我们的空间焕新过程',contactEyebrow:'联系我们的团队',contactTitle:'我们期待参与您的下一个项目。',contactText:'我们从物业现状、工作内容和期望效果出发，展开沟通。',contactLink:'我们的维护维修服务',footer:'我们用心维护住宅，支持商业空间。',backTop:'回到顶部',
      faqEyebrow:'我们的工作方式',faqTitle:'我们把物业维护安排清楚。',faqLead:'我们衔接服务范围、实际空间与每一项工作。',
      faq1Question:'我们的物业维护涵盖哪些区域？',faq1Answer:'我们照顾室内与室外区域，服务涵盖粉刷、地板维修、厨房、浴室、屋面、门窗、露台、围栏与庭院。',
      faq2Question:'我们如何统筹多项维修？',faq2Answer:'我们按空间与工作顺序安排服务，把贴砖、家具组装、水电维修纳入同一份物业维护计划。',
      faq3Question:'我们如何支持商业物业？',faq3Answer:'我们结合企业使用场所的方式，将维修、粉刷与细部收口安排在协调的工作计划中。',
      faq4Question:'我们如何开始一个项目？',faq4Answer:'我们从物业现状、所在位置与工作内容出发，围绕涉及的空间和期望结果明确服务范围。',
      serviceStages:[
        {id:'property-care',start:0,title:'物业维护与维修。',lead:'我们为住宅与商业物业提供维护、维修和翻新，涵盖厨卫、屋面外墙和户外空间。'},
        {id:'interiors',start:.16,title:'室内粉刷与地板维修。',lead:'我们焕新墙面与天花、修复地板，并完成每个房间的细部收口。'},
        {id:'kitchen-bathroom',start:.34,title:'厨房与浴室翻新。',lead:'我们衔接柜体、墙地面贴砖、饰面与收口，让厨房和浴室完整焕新。'},
        {id:'plumbing-electrical',start:.48,title:'水电维修。',lead:'我们将给排水、照明与电气维修，统筹到整座物业的维护计划中。'},
        {id:'doors-windows',start:.62,title:'门窗维修。',lead:'我们维修门窗、调整五金配件，并完成家具与室内用品组装。'},
        {id:'roof-exterior',start:.76,title:'屋面维修与外墙维护。',lead:'我们维护屋面、排水槽与外墙，并处理室外漆面和饰面细节。'},
        {id:'outdoor-spaces',start:.86,title:'露台、围栏与庭院维护。',lead:'我们修复木露台与围栏，照顾房屋周围的庭院和室外空间。'},
        {id:'commercial',start:.94,title:'商业物业维护。',lead:'我们围绕企业日常使用的空间，统筹维修、粉刷和室内设施维护。'},
        {id:'whole-property',start:1.08,title:'室内外物业维护。',lead:'我们把住宅与商业维修衔接起来，从室内房间一直照顾到室外空间。'}
      ]
    }
  };
  // Future pages can reuse this bilingual source without touching the scene.
  for(const words of Object.values(copy)){words.serviceStages.forEach(Object.freeze);Object.freeze(words.serviceStages);}
  const stageStarts=Object.freeze(copy.en.serviceStages.map(stage=>stage.start));
  window.KiwiFixContent=Object.freeze({serviceStages:Object.freeze({en:copy.en.serviceStages,zh:copy.zh.serviceStages}),stageStarts,ownership:Object.freeze({en:copy.en.heroOwnership,zh:copy.zh.heroOwnership}),prefix:Object.freeze({en:copy.en.heroPrefix,zh:copy.zh.heroPrefix})});
  let language='en';
  try{if(localStorage.getItem('kiwifix-language')==='zh')language='zh';}catch(_error){}
  let renderer=null,rendererError=null;
  try{renderer=window.KiwiLakeScene.create(canvas);}catch(error){rendererError=String(error?.message||error);}
  const initiallyWithoutGL=!renderer;
  let imageOnly=initiallyWithoutGL;
  if(imageOnly)fallback.hidden=false;
  const initialQ=imageOnly?T.end:reducedMotion?1:0;
  const state={q:initialQ,target:initialQ,manual:reducedMotion&&!imageOnly?1:null,
    autoplay:!imageOnly&&!reducedMotion,autoplayStart:performance.now()+850,paused:false,
    reveal:0,imageStatus:'idle',imageSource:null,imageError:null,visible:true,menuOpen:false,
    lastTime:0,raf:0,autoplayTimer:0,dirty:true,layoutDirty:true,pageDirty:true,
    glDraws:0,lastDraw:null,wasCovered:false,lockedTime:null,suspendAt:null};
  const metrics={top:0,width:1,height:1,buildRange:1,afterTop:1,headerHeight:0,mobile:false,film:null,photoCover:null,dpr:1};
  const headline={index:-1,targetIndex:0,id:null,title:'',lead:'',ownership:'',opacity:1,offset:0,transition:'idle',dock:0,progress:initialQ};
  let pendingAlignedScroll=null,objectURL=null;

  function requestFrame(){if(!state.raf&&!document.hidden)state.raf=requestAnimationFrame(frame);}
  function scrollProgress(){return clamp((window.scrollY-metrics.top)/Math.max(1,metrics.buildRange),0,T.end);}
  function physicalScroll(q){return metrics.top+clamp(q,0,T.end)*metrics.buildRange;}
  function measure(){
    const rect=pin.getBoundingClientRect();metrics.width=Math.max(1,rect.width);metrics.height=Math.max(1,rect.height);
    metrics.top=scene.getBoundingClientRect().top+window.scrollY;metrics.mobile=metrics.width<=860;
    metrics.headerHeight=header.getBoundingClientRect().height;
    metrics.buildRange=Math.max(metrics.height*(metrics.mobile?5.4:6.5),metrics.mobile?3300:4200);
    const sceneHeight=initiallyWithoutGL?metrics.height*1.6:metrics.height+metrics.buildRange*T.end;
    style(scene,'height',Math.round(sceneHeight)+'px');metrics.afterTop=metrics.top+Math.round(sceneHeight);
    metrics.film={x:0,y:0,width:metrics.width,height:metrics.height,aspect:metrics.width/metrics.height};metrics.photoCover=photoCover(metrics.width,metrics.height);
    for(const[key,value]of Object.entries({left:0,top:0,width:metrics.width,height:metrics.height}))style(film,key,value+'px');
    style(film,'--photo-focus-x',scalar(T.focusX*100)+'%');style(film,'--photo-focus-y',scalar(T.focusY*100)+'%');
    metrics.dpr=Math.min(window.devicePixelRatio||1,metrics.mobile?1.25:1.5);
    if(renderer)renderer.resize(metrics.width,metrics.height,metrics.dpr);
    state.layoutDirty=false;state.pageDirty=true;state.dirty=true;state.lastDraw=null;
  }
  function setLanguage(next,save=true){
    language=next==='zh'?'zh':'en';const words=copy[language];
    document.documentElement.lang=language==='zh'?'zh-CN':'en-NZ';document.title=words.title;
    attr(document.querySelector('meta[name="description"]'),'content',words.description);
    document.querySelectorAll('[data-i18n]').forEach(node=>{const value=words[node.dataset.i18n];if(value!==undefined)text(node,value);});
    document.querySelectorAll('[data-i18n-label]').forEach(node=>{const value=words[node.dataset.i18nLabel];if(value!==undefined)attr(node,'aria-label',value);});
    document.querySelectorAll('[data-i18n-alt]').forEach(node=>{const value=words[node.dataset.i18nAlt];if(value!==undefined)attr(node,'alt',value);});
    flag(langEn,'active',language==='en');flag(langZh,'active',language==='zh');attr(langButton,'aria-label',words.languageLabel);
    attr(menu,'aria-label',words[state.menuOpen?'menuClose':'menuOpen']);
    if(save)try{localStorage.setItem('kiwifix-language',language);}catch(_error){}
    if(headline.index>=0)setHeadlineContent(headline.index);
    document.dispatchEvent(new CustomEvent('kiwifix:language',{detail:{language}}));
    state.dirty=true;requestFrame();
  }
  const navigation=$('main-nav');
  function setMenu(open){
    if(state.menuOpen===!!open)return;
    state.menuOpen=!!open;flag(document.body,'menu-open',state.menuOpen);attr(menu,'aria-expanded',state.menuOpen);
    attr(menu,'aria-label',copy[language][state.menuOpen?'menuClose':'menuOpen']);refreshSuspension();
    if(state.menuOpen && navigation){
      navigation.scrollTop=0;
      navigation.querySelector('a[href]')?.focus({preventScroll:true});
    }
  }
  // Mirror the supporting pages without bypassing the scene suspension logic.
  function leaveMenu(event){
    if(state.menuOpen && !header.contains(event.target))setMenu(false);
  }
  document.addEventListener('focusin',leaveMenu);
  document.addEventListener('pointerdown',leaveMenu,{passive:true});
  header.addEventListener('click',event=>{if(event.target.closest('a'))setMenu(false);});
  window.addEventListener('pagehide',()=>setMenu(false));
  window.matchMedia('(min-width:1121px)').addEventListener?.('change',event=>{if(event.matches)setMenu(false);});
  menu.addEventListener('click',()=>setMenu(!state.menuOpen));
  langButton.addEventListener('click',()=>setLanguage(language==='en'?'zh':'en'));

  function setHeadlineContent(index){
    const words=copy[language],stage=words.serviceStages[index];
    headline.index=index;headline.id=stage.id;headline.title=stage.title;headline.lead=stage.lead;headline.ownership=index===0?words.heroPrefix:words.heroOwnership;
    text(ownership,headline.ownership);text(serviceTitle,stage.title);text(serviceLead,stage.lead);
    text(journeyIndexText,String(index+1).padStart(2,'0')+' / '+String(stageStarts.length).padStart(2,'0'));
    attr(hero,'data-service-stage',stage.id);
  }
  function updateHeadline(current,dt){
    let targetIndex=0;for(let i=1;i<stageStarts.length;i++)if(current.q>=stageStarts[i])targetIndex=i;
    headline.targetIndex=targetIndex;headline.progress=current.q;
    const canMove=!state.paused&&!state.menuOpen&&!document.hidden&&state.visible;
    if(headline.index<0||reducedMotion){setHeadlineContent(targetIndex);headline.opacity=1;headline.transition='idle';}
    else if(canMove){
      if(targetIndex!==headline.index){headline.transition='out';headline.opacity=Math.max(0,headline.opacity-dt/.12);if(headline.opacity===0){setHeadlineContent(targetIndex);headline.transition='in';}}
      else if(headline.opacity<1){headline.transition='in';headline.opacity=Math.min(1,headline.opacity+dt/.18);if(headline.opacity===1)headline.transition='idle';}
      else headline.transition='idle';
    }
    headline.offset=(1-headline.opacity)*(headline.transition==='out'?-8:8);
    headline.dock=smooth((current.p-.045)/.14);
    const short=metrics.height<600,startY=short?metrics.headerHeight+24:Math.max(metrics.headerHeight+42,metrics.height*(metrics.mobile?.225:.255)),dockY=metrics.headerHeight+(metrics.mobile?20:28);
    const targetScale=metrics.mobile?(metrics.width<=520?.72:.70):.62,scale=lerp(1,targetScale,headline.dock),y=lerp(startY,dockY,headline.dock);
    style(hero,'transform',`translate3d(0,${scalar(y)}px,0) scale(${scalar(scale)})`);style(hero,'opacity','1');attr(hero,'aria-hidden','false');
    style(hero,'--heading-dock',scalar(headline.dock));
    style(serviceTitle,'opacity',scalar(headline.opacity));style(serviceTitle,'transform',`translate3d(0,${scalar(headline.offset)}px,0)`);
    style(serviceLead,'opacity',scalar(headline.opacity));style(serviceLead,'transform',`translate3d(0,${scalar(headline.offset)}px,0)`);
    const actionsAlpha=1-smooth((headline.dock-.12)/.65);style(heroActions,'opacity',scalar(actionsAlpha));
    if(heroActions.inert!==(actionsAlpha<.02))heroActions.inert=actionsAlpha<.02;attr(heroActions,'aria-hidden',actionsAlpha<.02);style(heroActions,'pointer-events',actionsAlpha<.02?'none':'auto');
    style(shade,'opacity',scalar(lerp(1,.16,headline.dock)));
    return canMove&&headline.transition!=='idle';
  }
  function updateUI(current,covered,dt){
    const p=current.p,words=copy[language],headlineMoving=updateHeadline(current,dt);
    const finalAlpha=imageOnly?1:smooth((p-.94)/.055);
    style(photoShade,'opacity',scalar(Math.max(finalAlpha*.45,state.reveal)));
    style(journeyIndex,'opacity',scalar(1-smooth((p-.86)/.07)));
    const cueAlpha=p<.20?1-smooth((p-.06)/.14):smooth((p-.97)/.03);
    style(cue,'opacity',scalar(cueAlpha));text(cueText,words[current.q>=T.revealEnd?'cueServices':p>=.99?'cueFinish':'cueBuild']);
    flag(document.body,'has-finished-render',covered);flag(film,'is-complete',covered);
    attr(film,'aria-hidden',!covered);attr(canvas,'aria-hidden',covered||imageOnly);
    style(film,'opacity',scalar(softMask?smooth(state.reveal/.14):state.reveal));
    if(softMask)style(film,'--mask-position',scalar((1-state.reveal)*100)+'%');
    if(state.pageDirty){flag(document.body,'after-visible',window.scrollY>=metrics.afterTop);state.pageDirty=false;}
    return headlineMoving;
  }

  // A real scroll gesture takes over at the currently displayed frame. Native
  // scrolling is never prevented; the user can move forward and backward.
  function takeScrollControl(){
    if(imageOnly||state.menuOpen)return;
    if(state.autoplay||state.manual!==null){const q=state.q;state.autoplay=false;state.manual=null;state.target=q;pendingAlignedScroll=physicalScroll(q);window.scrollTo({top:pendingAlignedScroll,behavior:'instant'});state.pageDirty=true;}
    requestFrame();
  }
  function returnToScene(){
    state.autoplay=!imageOnly&&!reducedMotion;
    state.autoplayStart=performance.now()+250;
    state.manual=null;state.target=0;
    if(state.autoplay){state.q=0;state.reveal=0;state.lastDraw=null;}
    pendingAlignedScroll=metrics.top;window.scrollTo({top:pendingAlignedScroll,behavior:'instant'});
    state.pageDirty=true;state.dirty=true;requestFrame();
  }
  window.addEventListener('wheel',event=>{if(!event.ctrlKey&&Math.abs(event.deltaY||0)>0)takeScrollControl();},{passive:true});
  let touchStart=null;
  window.addEventListener('touchstart',event=>{const point=event.touches.length===1?event.touches[0]:null;touchStart=point?{x:point.clientX,y:point.clientY,taken:false}:null;},{passive:true});
  window.addEventListener('touchmove',event=>{if(event.touches.length!==1)return;const point=event.touches[0];if(!point||!touchStart||touchStart.taken)return;const dx=Math.abs(point.clientX-touchStart.x),dy=Math.abs(point.clientY-touchStart.y);if(dy>6&&dy>dx){touchStart.taken=true;takeScrollControl();}},{passive:true});
  window.addEventListener('touchend',()=>{touchStart=null;},{passive:true});
  window.addEventListener('keydown',event=>{
    if(event.key==='Escape'&&state.menuOpen){setMenu(false);menu.focus?.({preventScroll:true});return;}
    if(event.defaultPrevented||event.altKey||event.metaKey||event.ctrlKey)return;
    if(event.target.closest?.('input,textarea,select,button,a,[contenteditable="true"]'))return;
    if(['ArrowDown','ArrowUp','PageDown','PageUp','Home','End',' '].includes(event.key))takeScrollControl();
  });
  window.addEventListener('scroll',()=>{
    const actual=window.scrollY;state.pageDirty=true;
    if(pendingAlignedScroll!==null&&Math.abs(actual-pendingAlignedScroll)<2){pendingAlignedScroll=null;requestFrame();return;}
    pendingAlignedScroll=null;if(!imageOnly){state.autoplay=false;state.manual=null;state.target=scrollProgress();}requestFrame();
  },{passive:true});
  document.querySelectorAll('a[href^="#"]').forEach(link=>link.addEventListener('click',event=>{
    const href=link.getAttribute('href');setMenu(false);
    if(href==='#scene'){event.preventDefault();returnToScene();return;}
    state.autoplay=false;state.manual=null;requestFrame();
  }));
  function refreshSuspension(){
    const suspended=document.hidden||!state.visible||state.menuOpen||state.paused,now=performance.now();
    if(suspended&&state.suspendAt===null)state.suspendAt=now;
    if(!suspended&&state.suspendAt!==null){if(state.autoplay)state.autoplayStart+=now-state.suspendAt;state.suspendAt=null;state.lastTime=now;state.dirty=true;}
    if(suspended&&state.raf){cancelAnimationFrame(state.raf);state.raf=0;}
    state.pageDirty=true;if(!document.hidden)requestFrame();
  }
  document.addEventListener('visibilitychange',refreshSuspension);
  document.addEventListener('kiwifix:motion',event=>{
    const paused=Boolean(event.detail?.suspended||event.detail?.manual);
    if(state.paused!==paused){state.paused=paused;refreshSuspension();}
  });
  if('IntersectionObserver'in window)new IntersectionObserver(entries=>{state.visible=entries[0].isIntersecting;refreshSuspension();},{threshold:0}).observe(pin);
  function markResize(){state.layoutDirty=true;state.pageDirty=true;state.dirty=true;requestFrame();}
  window.addEventListener('resize',markResize,{passive:true});
  if('ResizeObserver'in window)new ResizeObserver(markResize).observe(pin);
  motionQuery.addEventListener?.('change',()=>{reducedMotion=motionQuery.matches;if(reducedMotion&&state.autoplay){state.autoplay=false;state.manual=state.q;}state.dirty=true;requestFrame();});
  canvas.addEventListener('webglcontextlost',event=>{
    event.preventDefault();renderer=null;imageOnly=true;rendererError='Graphics context lost';window.__lakeReady=false;
    state.autoplay=false;state.manual=null;state.q=state.target=T.end;fallback.hidden=state.imageStatus==='ready';state.dirty=true;requestFrame();
  });

  async function inlineImageURL(id){
    const element=$(id);if(!element)throw new Error('Embedded final image is missing');let encoded=element.textContent.trim();element.textContent='';
    const pieces=[],chunk=262144;
    for(let offset=0;offset<encoded.length;offset+=chunk){const raw=atob(encoded.slice(offset,offset+chunk)),bytes=new Uint8Array(raw.length);for(let i=0;i<raw.length;i++)bytes[i]=raw.charCodeAt(i);pieces.push(bytes);if(offset&&offset%(chunk*4)===0)await new Promise(resolve=>setTimeout(resolve,0));}
    encoded='';return URL.createObjectURL(new Blob(pieces,{type:'image/webp'}));
  }
  async function loadImage(){
    if(state.imageStatus!=='idle')return;state.imageStatus='loading';
    try{
      const embedded=image.dataset.embedded,src=embedded?(objectURL=await inlineImageURL(embedded)):image.dataset.source;
      if(!src)throw new Error('Final image source is missing');state.imageSource=embedded?'embedded full-screen final image':src;image.fetchPriority='low';image.loading='eager';
      await new Promise((resolve,reject)=>{
        let settled=false,decoding=false;
        const finish=error=>{if(settled)return;settled=true;clearTimeout(timer);image.onload=null;image.onerror=null;if(error){image.removeAttribute('src');reject(error);}else resolve();};
        const decoded=async()=>{if(decoding||settled)return;decoding=true;try{if(typeof image.decode==='function')await image.decode();if(!image.naturalWidth||!image.naturalHeight)throw new Error('Final image has no decoded dimensions');if(Math.abs(image.naturalWidth/image.naturalHeight-T.aspect)>.003)throw new Error('Final image aspect does not match its registered 3D projection');finish();}catch(error){finish(error);}};
        const timer=setTimeout(()=>finish(new Error('Final image loading timed out')),30000);image.onload=decoded;image.onerror=()=>finish(new Error('Final image could not load'));image.src=src;if(image.complete&&image.naturalWidth)queueMicrotask(decoded);
      });
      state.imageStatus='ready';state.imageError=null;if(imageOnly)fallback.hidden=true;
    }catch(error){state.imageStatus='failed';state.imageError=String(error?.message||error);if(objectURL){URL.revokeObjectURL(objectURL);objectURL=null;}}
    state.dirty=true;requestFrame();
  }
  function warmImageAfterFirstFrame(){requestAnimationFrame(()=>{if('requestIdleCallback'in window)requestIdleCallback(loadImage,{timeout:1200});else setTimeout(loadImage,80);});}

  function frame(time){
    state.raf=0;const dt=Math.min(.05,Math.max(.001,(time-(state.lastTime||time-16.7))/1000));state.lastTime=time;
    if(state.layoutDirty)measure();
    let loopShade=0;
    if(imageOnly){state.q=state.target=T.end;}
    else if(state.autoplay&&!state.paused&&state.visible&&!state.menuOpen){
      const elapsed=Math.max(0,time-state.autoplayStart);
      const cycle=elapsed%loopDuration;
      state.q=state.target=smoother(cycle/T.duration);
      if(cycle>T.duration)loopShade=smooth((cycle-T.duration)/loopFade);
      else if(elapsed>=loopDuration&&cycle<loopFade)loopShade=1-smooth(cycle/loopFade);
    }else if(state.manual!==null){state.q=state.target=state.manual;}
    else if(!state.paused&&!state.menuOpen){let next=reducedMotion||!state.visible?state.target:follow(state.q,state.target,dt,8);if(next<1&&state.reveal>0)next=1;state.q=next;}
    style(pin,'--scene-loop-shade',scalar(loopShade));
    const current=sample(state.q),desired=state.imageStatus==='ready'?(imageOnly?1:current.reveal):0;
    if(imageOnly||(!state.paused&&!state.menuOpen))state.reveal=reducedMotion||!state.visible?desired:follow(state.reveal,desired,dt,state.target<1?20:12);
    const covered=state.imageStatus==='ready'&&state.reveal===1,p=state.reveal>0?1:current.p;
    if(p===1&&state.lockedTime===null)state.lockedTime=time;if(p<1)state.lockedTime=null;
    const drawTime=p===1?state.lockedTime:time,drawKey=[p,canvas.width,canvas.height,metrics.width,metrics.height].join('|');
    const modelMoving=state.autoplay&&!state.paused&&!state.menuOpen&&time>=state.autoplayStart&&p<1;
    if(renderer&&state.visible&&!document.hidden&&!state.menuOpen&&!covered&&(state.dirty||drawKey!==state.lastDraw||modelMoving||state.wasCovered)){
      try{renderer.render(p,drawTime,{viewport:viewport(canvas.width,canvas.height,metrics.width/metrics.height),parallax:0});state.glDraws++;state.lastDraw=drawKey;}
      catch(error){rendererError=String(error?.message||error);renderer=null;imageOnly=true;state.autoplay=false;state.manual=null;state.q=state.target=T.end;fallback.hidden=state.imageStatus==='ready';window.__lakeReady=false;requestFrame();}
    }
    const headlineMoving=updateUI(current,covered,dt);state.wasCovered=covered;state.dirty=false;
    const canMove=state.visible&&!document.hidden&&!state.menuOpen,progressMoving=!state.paused&&Math.abs(state.q-state.target)>.00001,revealMoving=(imageOnly||!state.paused)&&Math.abs(state.reveal-desired)>.00001;
    const moving=canMove&&((state.autoplay&&!state.paused)||progressMoving||revealMoving||headlineMoving);
    if(moving){
      if(state.autoplay&&!state.paused&&time<state.autoplayStart){clearTimeout(state.autoplayTimer);state.autoplayTimer=setTimeout(()=>{state.autoplayTimer=0;requestFrame();},Math.max(1,state.autoplayStart-time));}
      else requestFrame();
    }
  }

  // Inspection hooks are not presented as customer controls.
  window.__setLakeProgress=value=>{state.autoplay=false;state.manual=clamp(Number(value)||0);state.q=state.target=state.manual;state.reveal=0;state.dirty=true;state.lastDraw=null;requestFrame();};
  window.__setLakeTimeline=value=>{state.autoplay=false;state.manual=clamp(Number(value)||0,0,T.end);state.q=state.target=state.manual;state.dirty=true;requestFrame();};
  window.__releaseLakeProgress=()=>{takeScrollControl();state.manual=null;state.target=scrollProgress();requestFrame();};
  window.__getLakeState=()=>({q:state.q,sceneProgress:Math.min(1,state.q),reveal:state.reveal,autoplay:state.autoplay,paused:state.paused,menuOpen:state.menuOpen,language,reducedMotion,imageOnly,rendererError,imageStatus:state.imageStatus,imageSource:state.imageSource,imageError:state.imageError,draws:state.glDraws,film:metrics.film,photoCover:metrics.photoCover,canvas:[canvas.width,canvas.height],dpr:metrics.dpr,settings:T,headline:{...headline,keyword:headline.title},rendererStats:renderer?.getStats?.()||null});
  window.__setProgress=window.__setLakeProgress;window.__setRevealProgress=window.__setLakeTimeline;window.__getRevealState=window.__getLakeState;
  window.__lakeReady=!!renderer;
  window.addEventListener('pageshow',()=>{state.dirty=true;state.pageDirty=true;refreshSuspension();requestFrame();});
  measure();
  if(!imageOnly&&window.scrollY>metrics.top+4){state.autoplay=false;state.manual=null;state.q=state.target=scrollProgress();}
  setLanguage(language,false);requestFrame();warmImageAfterFirstFrame();
})();
