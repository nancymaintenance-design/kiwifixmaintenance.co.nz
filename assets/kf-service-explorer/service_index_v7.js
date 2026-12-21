(() => {
 const language=()=>document.documentElement.lang.startsWith('zh')?'zh':'en';
 function init(index) {
  const tabs=[...index.querySelectorAll('[data-kfi-category]')],panels=[...index.querySelectorAll('[data-kfi-panel]')];
  const image=index.querySelector('.kfi-preview-image'), title=index.querySelector('.kfi-preview-title'), body=index.querySelector('.kfi-preview-body'), link=index.querySelector('.kfi-preview-link'), note=index.querySelector('.kfi-model-note');
  let active=null,selected=null,epoch=0;
  function applyText(row){
   const en=row.dataset.titleEn,zh=row.dataset.titleZh,bEn=row.dataset.bodyEn,bZh=row.dataset.bodyZh;
   title.dataset.en=en;title.dataset.zh=zh;body.dataset.en=bEn;body.dataset.zh=bZh;title.textContent=language()==='zh'?zh:en;body.textContent=language()==='zh'?bZh:bEn;
   const picture=row.querySelector('img');
   image.alt=(language()==='zh'?picture.dataset.altZh:picture.dataset.altEn)||'';
   link.href=row.href;
   const quote=row.dataset.kfiQuote==='true',related=row.dataset.kfiRelated==='true',cta=link.querySelector('[data-en][data-zh]');
   if(cta){cta.dataset.en=quote?(row.dataset.kfiAc==='true'?'Request an air conditioning quote':'Discuss furniture assembly'):related?'View related service':'View service';cta.dataset.zh=quote?(row.dataset.kfiAc==='true'?'咨询空调报价':'咨询家具组装'):related?'查看相关服务':'查看服务';cta.textContent=language()==='zh'?cta.dataset.zh:cta.dataset.en;}
   note.hidden=row.dataset.kfiModel!=='true';
  }
  function preview(row,animate=true){
   if(!row)return;const id=++epoch;selected=row;image.classList.toggle('is-model',row.dataset.kfiModel==='true');
   for(const el of index.querySelectorAll('[data-kfi-row]'))el.classList.toggle('is-previewed',el===row);
   applyText(row);
   const src=row.querySelector('img').src;if(image.src===src)return;
   if(!animate){image.src=src;return;}
   const pre=new Image();pre.src=src;pre.onload=()=>{if(id!==epoch)return;image.classList.remove('is-arriving');image.src=src;void image.offsetWidth;image.classList.add('is-arriving')};if(pre.complete&&pre.naturalWidth)pre.onload();
  }
  function select(id,focus=false){
   const panel=panels.find(x=>x.id===id);if(!panel)return;active=id;
   for(const p of panels)p.hidden=p!==panel;
   for(const t of tabs){const on=t.dataset.kfiCategory===id;t.setAttribute('aria-selected',String(on));t.classList.toggle('is-current',on);t.tabIndex=on?0:-1;if(on&&focus)t.focus();}
   preview(panel.querySelector('[data-kfi-row]'),false);
  }
  for(const t of tabs){
   t.addEventListener('click',()=>select(t.dataset.kfiCategory));
   t.addEventListener('keydown',e=>{
    const i=tabs.indexOf(t);let j=-1;
    if(['ArrowRight','ArrowDown'].includes(e.key))j=(i+1)%tabs.length;else if(['ArrowLeft','ArrowUp'].includes(e.key))j=(i+tabs.length-1)%tabs.length;else if(e.key==='Home')j=0;else if(e.key==='End')j=tabs.length-1;
    if(j>=0){e.preventDefault();select(tabs[j].dataset.kfiCategory,true);}
   });
  }
  for(const row of index.querySelectorAll('[data-kfi-row]')){
   row.addEventListener('pointerenter',e=>{if(e.pointerType==='mouse')preview(row)});
   row.addEventListener('focus',()=>preview(row));
  }
  function reveal(target){
   if(!target||!index.contains(target))return false;
   const alias=target.dataset.kfiAlias, panel=target.closest('[data-kfi-panel]')||panels.find(p=>p.id===alias);
   if(panel){select(panel.id);const row=target.closest('[data-kfi-row]');if(row)preview(row,false);return true}return false;
  }
  // Set the appropriate panel BEFORE the fragment jump; hidden deep-link targets become navigable.
  document.addEventListener('click',e=>{const a=e.target.closest('a[href^="#"]');if(!a)return;let id=a.getAttribute('href').slice(1);let target=document.getElementById(id);if(reveal(target)&&target.dataset.kfiAlias){e.preventDefault();document.getElementById(target.dataset.kfiAlias).scrollIntoView({block:'start'});}});
  window.addEventListener('hashchange',()=>reveal(document.getElementById(location.hash.slice(1))));
  document.addEventListener('kiwifix:language',()=>{if(selected)applyText(selected)});
  index.classList.add('is-ready');select(tabs[0].dataset.kfiCategory);
  reveal(document.getElementById(location.hash.slice(1)));
 }
 for(const index of document.querySelectorAll('[data-kfi-index]'))init(index);
})();
