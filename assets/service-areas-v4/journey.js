(function(){
'use strict';
var DATA=JSON.parse(document.getElementById('kj-data').textContent),cities=DATA.cities,regions=DATA.regions;
var $=function(sel){return document.querySelector(sel);}, $$=function(sel){return Array.prototype.slice.call(document.querySelectorAll(sel));};
var stage=$('#kj-stage-visual'),sceneBox=$('#kj-photo-stage'),still=$('#kj-photo-still'),canvas=$('#kj-photo-transition'),ctx=canvas.getContext('2d'),birdIcon=$('.kj-map-bird'),trail=$('#kj-map-trail'),mascot=$('#kj-scene-bird'),glow=$('#kj-tool-glow');
var reduce=window.matchMedia('(prefers-reduced-motion: reduce)').matches;
var state={city:0,region:'auckland',town:'Auckland',playing:!reduce,tourAt:performance.now(),motionAt:performance.now(),tourToken:0,visible:!document.hidden,mode:'stationary-photo-transitions',filter:'all'};
var quoteBase=DATA.contactUrl;var locationInput=$('#property-location');locationInput.value='';
var active=null,frameId=0,sceneToken=0,transitionCounter=0,lastEffect='none',transitioning=false,shownCity=-1;
// Geometry is unchanged by the mascot's transforms. Refresh actual layout sizes
// when the stage or sprite is resized, instead of forcing three layout reads per frame.
var motionGeometry=null,motionObserver=null;
function measureMotionGeometry(){motionGeometry={bw:mascot.offsetWidth||100,w:stage.clientWidth,h:stage.clientHeight};}
if('ResizeObserver' in window){
 motionObserver=new ResizeObserver(measureMotionGeometry);
 motionObserver.observe(stage);motionObserver.observe(mascot);
}
window.addEventListener('resize',measureMotionGeometry,{passive:true});

var TOUR_MS=9000,warmIndex=-1,loaded={},effects=['four-way','center-unroll','staggered-panels','diagonal-reveal'];
var tr=function(en,zh){return document.documentElement.lang.indexOf('zh')===0?zh:en;};
var now=function(){return performance.now();};
var ease=function(x){x=Math.max(0,Math.min(1,x));return x*x*(3-2*x);};
var clip=function(x,a,b){return Math.max(a,Math.min(b,x));};
function findRegion(k){return regions.filter(function(r){return r.key===k;})[0]||regions[0];}
function cityForRegion(k){var matches=cities.filter(function(c){return c.region===k;});return matches.filter(function(c){return c.en===state.town;})[0]||matches[0];}
function cityIndex(c){return cities.indexOf(c);}
function u8(b64){return b64;}
function label(c){return tr(c.en,c.zh);}
function updateCaseLink(id,item){
 var link=document.getElementById(id);
 if(!link||!item.caseHref)return;
 link.setAttribute('href',item.caseHref);
 var job=tr(item.caseEn,item.caseZh);
 link.querySelector('span').textContent=job;
 link.setAttribute('aria-label',label(item)+' · '+job);
}
function updateCityView(){
 var c=cities[state.city];
 $('#kj-city-title').textContent=label(c);
 $('#kj-landmark-title').textContent=tr(c.landmark,c.landmarkZh);
 updateCaseLink('kj-city-case',c);
 $$('.kj-cityrail [data-city],.kj-pin[data-city]').forEach(function(b){b.setAttribute('aria-pressed',String(+b.dataset.city===state.city));});
}
function updateLanguage(){
 updateCityView();renderRegion();
 if(shownCity>=0){var c=cities[shownCity];still.alt=tr(c.en+' · '+c.landmark,c.zh+' · '+c.landmarkZh);}
}
function iconPosition(x,y){birdIcon.style.left=x+'%';birdIcon.style.top=y+'%';}
function mapBank(angle,turn){
 // Original logo-side (left-facing) artwork is the resting pose.
 birdIcon.style.transform='translate(-49%,-76%) rotate('+angle+'deg) perspective(550px) rotateY('+turn+'deg)';
}
function travel(from,to,token){
 var prev=cities[from],next=cities[to],start=now(),len=reduce?0:1050;
 var x0=prev.x,y0=prev.y,x1=next.x,y1=next.y;
 if(to===from){iconPosition(x1,y1);mapBank(0,0);trail.setAttribute('d','');return;}
 var h=Math.min(19,Math.abs(x1-x0)*.24+6);
 trail.setAttribute('d','M'+(x0*10)+' '+(y0*5.35)+' Q'+((x0+x1)*5)+' '+((y0+y1)*2.675-h*5.35)+' '+(x1*10)+' '+(y1*5.35));
 function frame(t){
  if(token!==state.tourToken)return;
  var v=len?clip((t-start)/len,0,1):1,u=ease(v);
  iconPosition(x0+(x1-x0)*u,y0+(y1-y0)*u-h*Math.sin(Math.PI*u));
  // Smoothly bank into the curve, then return to the leftward logo pose at the pin.
  var bank=reduce?0:Math.sin(v*Math.PI*2)*17;
  var turn=reduce?0:(x1>x0?180*ease(v/.26)*(1-ease((v-.73)/.27)):0);
  mapBank(bank,turn);
  if(v<1)requestAnimationFrame(frame);else mapBank(0,0);
 }requestAnimationFrame(frame);
}
// Matte-style transitions; the final frame is always the original stationary photo.
// Every region reuses the same authenticated Wikimedia photograph from the previous preview.
function loadScene(index,warm){
 var img=loaded[index];
 if(!img)img=loaded[index]=new Image();
 if(!img.complete||!img.src)img.fetchPriority=warm?'low':'high';
 if(!img.src)img.src=cities[index].scene;
 return img;
}
function drawCover(img,w,h,dx,dy){
 var ratio=Math.max(w/img.naturalWidth,h/img.naturalHeight),iw=img.naturalWidth*ratio,ih=img.naturalHeight*ratio;
 ctx.drawImage(img,(w-iw)/2+(dx||0),(h-ih)/2+(dy||0),iw,ih);
}
function aperture(img,w,h,x,y,rw,rh,dx,dy){
 if(rw<=0||rh<=0)return;
 ctx.save();ctx.beginPath();ctx.rect(x,y,rw,rh);ctx.clip();drawCover(img,w,h,dx,dy);ctx.restore();
}
function edge(x,y,w,h,vertical,alpha){
 if(alpha<=0||w<=0||h<=0)return;
 var g=vertical?ctx.createLinearGradient(x,0,x+w,0):ctx.createLinearGradient(0,y,0,y+h);
 g.addColorStop(0,'rgba(3,9,11,0)');g.addColorStop(.43,'rgba(3,9,11,'+(alpha*.65)+')');
 g.addColorStop(.56,'rgba(224,238,228,'+(alpha*.34)+')');g.addColorStop(1,'rgba(3,9,11,0)');
 ctx.fillStyle=g;ctx.fillRect(x,y,w,h);
}
function paint(img,effect,t,w,h,replay){
 var v=ease(t);ctx.clearRect(0,0,w,h);
 if(replay){ctx.fillStyle='#101917';ctx.fillRect(0,0,w,h);}
 if(t>=1){drawCover(img,w,h);return;}
 // Four sections enter from left, top, right and bottom; no camera movement or zoom.
 if(effect==='four-way'){
  var mx=w/2,my=h/2,cols=[
   [0,0,mx,my,'left',0],[mx,0,w-mx,my,'top',.065],
   [mx,my,w-mx,h-my,'right',.13],[0,my,mx,h-my,'bottom',.195]
  ];
  cols.forEach(function(q){
   var x=q[0],y=q[1],qw=q[2],qh=q[3],dir=q[4],u=ease(clip((t-q[5])/(1-q[5]),0,1));
   var rw=qw*u,rh=qh*u;
   if(dir==='left')aperture(img,w,h,x,y,rw,qh,0,0);
   if(dir==='top')aperture(img,w,h,x,y,qw,rh,0,0);
   if(dir==='right')aperture(img,w,h,x+qw-rw,y,rw,qh,0,0);
   if(dir==='bottom')aperture(img,w,h,x,y+qh-rh,qw,rh,0,0);
   var a=.33*Math.sin(Math.PI*u);
   if(dir==='left')edge(x+rw-3,y,6,qh,true,a);
   if(dir==='right')edge(x+qw-rw-3,y,6,qh,true,a);
   if(dir==='top')edge(x,y+rh-3,qw,6,false,a);
   if(dir==='bottom')edge(x,y+qh-rh-3,qw,6,false,a);
  });
 }else if(effect==='center-unroll'){
  // A narrow central opening grows into a full picture. Thin shaded lips emulate the edge of a roll.
  var half=(w/2)*v,l=w/2-half,r=w/2+half;
  aperture(img,w,h,l,0,half*2,h,0,0);
  var lip=Math.min(19,Math.max(5,w*.014))*Math.sin(Math.PI*v);
  if(lip>0.3){edge(l-lip/2,0,lip,h,true,.62);edge(r-lip/2,0,lip,h,true,.62);}
 }else if(effect==='staggered-panels'){
  // Three broad horizontal masks, each timed a little differently, meet as one still image.
  for(var n=0;n<3;n++){
   var top=h*n/3,bottom=h*(n+1)/3,delay=n*.09,u=ease(clip((t-delay)/(1-delay),0,1)),width=w*u,x=n%2?w-width:0;
   aperture(img,w,h,x,top,width,bottom-top+.4,0,0);
   edge(n%2?x-3:width-3,top,6,bottom-top,true,.22*Math.sin(Math.PI*u));
  }
 }else{
  // Quiet diagonal paper cut across a stationary image.
  var k=(w+h*.42)*v;
  ctx.save();ctx.beginPath();ctx.moveTo(0,0);ctx.lineTo(k,0);ctx.lineTo(k-h*.42,h);ctx.lineTo(0,h);ctx.closePath();ctx.clip();drawCover(img,w,h);ctx.restore();
  if(v>.02&&v<.98){ctx.save();ctx.strokeStyle='rgba(224,238,228,'+(.30*Math.sin(Math.PI*v))+')';ctx.lineWidth=1.5;ctx.beginPath();ctx.moveTo(k,0);ctx.lineTo(k-h*.42,h);ctx.stroke();ctx.restore();}
 }
}
function canvasSize(){
 var w=Math.max(1,stage.clientWidth),h=Math.max(1,stage.clientHeight),ratio=Math.min(1.6,window.devicePixelRatio||1);
 if(canvas.width!==Math.round(w*ratio)||canvas.height!==Math.round(h*ratio)){canvas.width=Math.round(w*ratio);canvas.height=Math.round(h*ratio);}
 ctx.setTransform(canvas.width/w,0,0,canvas.height/h,0,0);return [w,h];
}
function showScene(index,initial,replay){
 var c=cities[index],img=loadScene(index),token=++sceneToken,chosen=effects[transitionCounter%effects.length];
 if(!initial&&!reduce)transitionCounter++;
 if(frameId)cancelAnimationFrame(frameId);
 warmIndex=-1;transitioning=false;canvas.hidden=true;
 function commit(){
  if(token!==sceneToken)return;
  if(still.src!==img.src)still.src=img.src;
  still.alt=tr(c.en+' · '+c.landmark,c.zh+' · '+c.landmarkZh);
  active=img;shownCity=index;transitioning=false;canvas.hidden=true;frameId=0;
  if(state.playing)warmIndex=(index+1)%cities.length;
 }
 function ready(){
  if(token!==sceneToken)return;
  if(initial||reduce||!ctx||(!replay&&shownCity===index)){lastEffect='none';commit();return;}
  lastEffect=chosen;transitioning=true;canvas.hidden=false;
  var start=now(),duration=chosen==='four-way'?980:chosen==='center-unroll'?920:870;
  function frame(t){
   if(token!==sceneToken)return;
   var u=clip((t-start)/duration,0,1),size=canvasSize();
   paint(img,chosen,u,size[0],size[1],!!replay);
   if(u<1)frameId=requestAnimationFrame(frame);else commit();
  }
  // Initial frame is a transparent matte over the already rendered outgoing photo.
  var size=canvasSize();paint(img,chosen,0,size[0],size[1],!!replay);
  frameId=requestAnimationFrame(frame);
 }
 if(img.complete&&img.naturalWidth)ready();else img.onload=ready;
}
function selectCity(index,user){
 index=(index+cities.length)%cities.length;var previous=state.city;state.city=index;var token=++state.tourToken;
 state.tourAt=now();state.motionAt=now();
 if(user){var c=cities[index];state.region=c.region;state.town=c.en;locationInput.value=c.en;renderRegion();}
 updateCityView();travel(previous,index,token);showScene(index,previous===index,false);
}
function renderRegion(){
 var r=findRegion(state.region),c=cityForRegion(r.key);
 $('#kj-region-name').textContent=tr(r.en,r.zh);
 updateCaseLink('kj-region-case',r);
 $('#kj-feature-label').textContent=c?tr(c.en+' · '+c.landmark,c.zh+' · '+c.landmarkZh):tr(r.photoLabel,r.photoLabelZh);
 var fi=$('#kj-feature-img');var desired=c?c.photo:r.photo;if(fi.getAttribute('src')!==desired)fi.src=desired;fi.alt=c?tr(c.en+' landmark photograph',c.zh+'地标照片'):tr(r.photoLabel+' photograph',r.photoLabelZh+'实景照片');
 var towns=$('#kj-towns');towns.textContent='';
 r.towns.forEach(function(t){
  var b=document.createElement('button');b.className='kj-town';b.type='button';b.textContent=t;b.setAttribute('aria-pressed',String(state.town===t));
  b.addEventListener('click',function(){state.town=t;locationInput.value=t;renderRegion();var matching=cities.filter(function(c){return c.en===t;})[0];if(matching&&cityIndex(matching)!==state.city){selectCity(cityIndex(matching),false);}});towns.appendChild(b);
 });
 $$('.kj-region').forEach(function(b){b.setAttribute('aria-pressed',String(b.dataset.region===r.key));});
 var loc=state.town||r.en;$('#kj-region-quote').href=quoteBase+'?location='+encodeURIComponent(loc)+'#project-brief';
 var town=cities.find(function(city){return city.en===loc;});
 var quotePlace=town?town.zh:(loc===r.en?r.zh:loc);
 $('#kj-quote-label').textContent=tr('Request a quote in '+loc,'申请维修报价（'+quotePlace+'）');
}
// Keep the original buttons, coordinates and click handlers. Only the transparent
// touch layer is clipped, so adjacent pins share the space halfway between them.
function enableTouchPins(){
 var atlas=$('.kj-atlas'),pins=$$('.kj-pin[data-city]');
 if(!atlas||!pins.length||!window.ResizeObserver||!CSS.supports('clip-path','polygon(0 0,100% 0,0 100%)'))return;
 pins.forEach(function(pin){
  var dot=document.createElement('span');
  dot.className='kj-pin-dot';
  dot.appendChild(pin.querySelector('.kj-pin-label'));
  pin.appendChild(dot);
  pin.classList.add('kj-touch');
 });
 function fit(){
  var w=atlas.clientWidth,h=atlas.clientHeight,r=pins[0].offsetWidth/2;
  if(!w||!h)return;
  pins.forEach(function(pin){
   var city=cities[+pin.dataset.city],points=[[-r,-r],[r,-r],[r,r],[-r,r]];
   cities.forEach(function(other){
    var dx=(other.x-city.x)*w/100,dy=(other.y-city.y)*h/100,d2=dx*dx+dy*dy;
    if(!d2||d2>=4*r*r)return;
    // Points on our side of the perpendicular bisector have a non-positive score.
    function score(p){return p[0]*dx+p[1]*dy-d2/2;}
    var kept=[];
    points.forEach(function(p,i){
     var q=points[(i+1)%points.length],a=score(p),b=score(q);
     if(a<=0)kept.push(p);
     if((a<=0)!==(b<=0)){
      var t=a/(a-b);
      kept.push([p[0]+t*(q[0]-p[0]),p[1]+t*(q[1]-p[1])]);
     }
    });
    points=kept;
   });
   var polygon=points.map(function(p){return (p[0]+r).toFixed(2)+'px '+(p[1]+r).toFixed(2)+'px';});
   pin.style.setProperty('--kj-hit','polygon('+polygon.join(',')+')');
  });
 }
 new ResizeObserver(fit).observe(atlas);
 fit();
}
if(window.matchMedia('(any-pointer: coarse)').matches)enableTouchPins();
$$('[data-city]').forEach(function(b){b.addEventListener('click',function(){selectCity(+b.dataset.city,true);});});
$$('[data-region]').forEach(function(b){b.addEventListener('click',function(){
 var r=findRegion(b.dataset.region);state.region=r.key;state.town=r.en;locationInput.value=r.en;renderRegion();
 var c=cityForRegion(r.key);if(c){selectCity(cityIndex(c),false);}
});});
$$('[data-island]').forEach(function(b){b.addEventListener('click',function(){
 state.filter=b.dataset.island;$$('[data-island]').forEach(function(el){el.setAttribute('aria-pressed',String(el===b));});
 $$('[data-island-panel]').forEach(function(el){el.hidden=state.filter!=='all'&&el.dataset.islandPanel!==state.filter;});
 $('.kj-dir-list').style.gridTemplateColumns=state.filter==='all'?'':'minmax(0,1fr)';
});});
document.addEventListener('visibilitychange',function(){state.visible=!document.hidden;if(state.visible&&state.playing){state.tourAt=now();state.motionAt=now();}});
document.addEventListener('kiwifix:language',updateLanguage);
$$('.kj-questions details').forEach(function(q){q.addEventListener('toggle',function(){if(q.open)$$('.kj-questions details').forEach(function(other){if(other!==q)other.open=false;});});});
function loop(t){
 if(state.visible){
  var elapsed=(t-state.motionAt)/1000;
  if(state.playing&&t-state.tourAt>TOUR_MS){selectCity(state.city+1,false);elapsed=0;}
  // Let the visible photograph load first. Warm only the next stop, six seconds before arrival.
  if(warmIndex>=0&&t-state.tourAt>=TOUR_MS/3){
   loadScene(warmIndex,true);warmIndex=-1;
  }
  // The original transparent left-facing asset matches the bird on the company logo.
  // An arcing entrance, one tucked roll, a small settling motion, and a leftward exit.
  // Only the mascot moves; the architectural photograph stays fixed.
  birdIcon.style.opacity=reduce?0:String(1-ease((elapsed-.51)/.55));
  mascot.style.opacity=reduce?1:String(ease((elapsed-.67)/.62)*(1-ease((elapsed-7.20)/.75)));
  var approach=reduce?1:ease((elapsed-.60)/2.75);
  var exit=reduce?0:ease((elapsed-5.95)/1.72);
  var target=cities[state.city].target||[.64,.67];
  if(!motionObserver||!motionGeometry)measureMotionGeometry();
  var bw=motionGeometry.bw,w=motionGeometry.w,h=motionGeometry.h;
  var x=(1.13+(target[0]-1.13)*approach+(-.15-target[0])*exit)*w;
  var arrivalArc=reduce?0:.22*Math.sin(Math.PI*approach);
  var departureArc=reduce?0:.13*Math.sin(Math.PI*exit);
  var settle=reduce?0:.012*Math.sin((elapsed-3.3)*7)*ease((elapsed-3.3)/.3)*(1-ease((elapsed-4.2)/.4));
  var y=(.84+(target[1]-.84)*approach+(.76-target[1])*exit-arrivalArc-departureArc+settle)*h;
  // A single smooth aerial roll while approaching, not an endless spinning sprite.
  // Tilt and foreshortening follow the arc, returning to the exact logo-side silhouette.
  var roll=reduce?0:360*ease((elapsed-1.48)/1.05);
  var bank=reduce?0:(-14*Math.sin(Math.PI*approach)+8*Math.sin(Math.PI*exit));
  var tuck=reduce?0:Math.sin(Math.PI*ease((elapsed-1.48)/1.05));
  var toolNod=reduce?0:3.5*Math.sin((elapsed-3.55)*8)*ease((elapsed-3.55)/.36)*(1-ease((elapsed-4.65)/.42));
  var size=reduce?0.85:(.74+.20*approach-.16*exit-.10*tuck);
  if(reduce){x=target[0]*w;y=target[1]*h;}
  mascot.style.transform='translate3d('+(x-bw*.5)+'px,'+(y-bw*.7)+'px,0) perspective(650px) rotate('+(roll+bank+toolNod)+'deg) rotateY('+(-30*tuck)+'deg) scale('+size+')';
  // Wrench is on the left of the sprite, matching the logo pose.
  glow.style.left=(x-bw*.36)+'px';glow.style.top=(y-bw*.24)+'px';glow.style.opacity=reduce?0:(.34*ease((elapsed-3.3)/.45)*(1-ease((elapsed-5.18)/.44)));

 }
 requestAnimationFrame(loop);
}
showScene(0,true,false);iconPosition(cities[0].x,cities[0].y);mapBank(0,0);updateLanguage();requestAnimationFrame(loop);
window.KiwiFixJourneyPreview={getState:function(){return {city:cities[state.city].en,region:state.region,town:state.town,playing:state.playing,mode:state.mode,transition:lastEffect,transitioning:transitioning,shownCity:shownCity>=0?cities[shownCity].en:null,photoReady:!!still.naturalWidth,photoTransform:getComputedStyle(still).transform,mascotFacing:'west-primary',mascotTransform:mascot.style.transform,playbackControls:document.querySelectorAll('#kj-prev,#kj-next,#kj-play,#kj-repair').length,featurePhoto:!!$('#kj-feature-img').naturalWidth};}};
})();
