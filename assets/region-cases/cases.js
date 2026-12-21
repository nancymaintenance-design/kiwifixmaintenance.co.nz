(function(){
'use strict';
function init(root){
 if(!root||root.dataset.rcReady)return;root.dataset.rcReady='1';
 const range=root.querySelector('.rc-range'),view=root.querySelector('.rc-view');
 if(range&&view){
  const set=v=>{v=Math.max(0,Math.min(100,+v));range.value=v;view.style.setProperty('--split',v+'%');range.setAttribute('aria-valuenow',v);};
  let dragging=false;
  const pos=e=>{const r=view.getBoundingClientRect();set(Math.round((e.clientX-r.left)/r.width*100));};
  range.addEventListener('pointerdown',e=>{dragging=true;range.focus({preventScroll:true});range.setPointerCapture?.(e.pointerId);pos(e);e.preventDefault();});
  range.addEventListener('pointermove',e=>{if(dragging)pos(e);});range.addEventListener('pointerup',e=>{if(dragging)pos(e);dragging=false;});range.addEventListener('pointercancel',()=>dragging=false);
  range.addEventListener('input',()=>set(range.value));range.addEventListener('change',()=>set(range.value));set(range.value);
  root.querySelectorAll('[data-rc-split]').forEach(b=>b.addEventListener('click',()=>set(b.dataset.rcSplit)));
  root.querySelectorAll('[data-rc-pair]').forEach(b=>b.addEventListener('click',()=>{
   root.querySelectorAll('[data-rc-pair]').forEach(x=>x.setAttribute('aria-pressed',String(x===b)));
   view.querySelector('.rc-before').src=b.dataset.src;view.querySelector('.rc-after').src=b.dataset.afterSrc;set(50);
  }));
 }
 const split=root.querySelector('.rc-pair-split'),splitRange=root.querySelector('.rc-pair-slider');
 if(split&&splitRange){const adjust=()=>split.style.setProperty('--photo-width',splitRange.value+'%');splitRange.addEventListener('input',adjust);splitRange.addEventListener('change',adjust);adjust();}
 const media=root.querySelector('.rc-step-media'),image=media?.querySelector('img'),cap=media?.querySelector('.rc-photo-tag span');
 if(!image||!cap)return;
 const steps=[...root.querySelectorAll('[data-rc-step]')],thumbs=[...root.querySelectorAll('[data-rc-gallery]')];
 function select(b,animate){
  if(!b)return;
  steps.forEach(x=>x.setAttribute('aria-pressed',String(x.dataset.src===b.dataset.src)));
  thumbs.forEach(x=>x.setAttribute('aria-pressed',String(x.dataset.src===b.dataset.src)));
  if(image.getAttribute('src')!==b.dataset.src){
   image.src=b.dataset.src;
   if(animate){media.classList.remove('rc-enter');void media.offsetWidth;media.classList.add('rc-enter');}
  }
  cap.dataset.en=b.dataset.capEn;cap.dataset.zh=b.dataset.capZh;
  cap.textContent=document.documentElement.lang.startsWith('zh')?cap.dataset.zh:cap.dataset.en;image.alt=cap.textContent;
  if(animate){const thumb=thumbs.find(x=>x.dataset.src===b.dataset.src);if(thumb){const track=thumb.parentElement,min=thumb.offsetLeft-track.offsetLeft,max=min+thumb.offsetWidth-track.clientWidth;if(min<track.scrollLeft)track.scrollTo({left:min,behavior:'smooth'});else if(max>track.scrollLeft)track.scrollTo({left:max,behavior:'smooth'});}}
 }
 steps.concat(thumbs).forEach(b=>b.addEventListener('click',()=>select(b,true)));
 document.addEventListener('kiwifix:language',()=>{if(root.isConnected){cap.textContent=document.documentElement.lang.startsWith('zh')?cap.dataset.zh:cap.dataset.en;image.alt=cap.textContent;}});
}
window.KiwiFixRegionCases={init};
document.addEventListener('DOMContentLoaded',()=>document.querySelectorAll('.rc-main').forEach(init));
})();
