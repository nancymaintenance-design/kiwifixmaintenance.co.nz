/* V40 — only the new page controls. No network requests, no changes to navigation or enquiries. */
(() => {
  'use strict';
  if ('IntersectionObserver' in window && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
    const targets=document.querySelectorAll('.v40-photo,.v40-map-plot,.v40-insights .p-insight-row,.v40-about-us #company-registration,.v40-contact .p-brief-form-wrap');
    const observer=new IntersectionObserver(entries=>{
      entries.forEach(entry=>{if(entry.isIntersecting){entry.target.classList.add('v40-seen');observer.unobserve(entry.target);}});
    },{threshold:.10});
    targets.forEach(el=>observer.observe(el));
  }
  const cityButtons=[...document.querySelectorAll('[data-v40-city]')];
  const locationInput=document.getElementById('property-location');
  if(cityButtons.length && locationInput){
    const update=()=>{
      const current=locationInput.value.trim().toLowerCase();
      cityButtons.forEach(b=>b.setAttribute('aria-pressed',String(current===b.dataset.v40City.toLowerCase())));
    };
    cityButtons.forEach(button=>button.addEventListener('click',()=>{
      locationInput.value=button.dataset.v40City;
      locationInput.dispatchEvent(new Event('input',{bubbles:true}));
      locationInput.dispatchEvent(new Event('change',{bubbles:true}));
      update();
      locationInput.focus({preventScroll:true});
      locationInput.scrollIntoView({block:'nearest',behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'});
    }));
    locationInput.addEventListener('input',update);update();
  }
  const search=document.getElementById('v40-faq-search');
  const panel=document.querySelector('[data-v40-faq-tools]');
  if(search && panel){
    const questions=[...document.querySelectorAll('.p-faq-item')];
    const status=panel.querySelector('[data-v40-faq-status]');
    const clear=panel.querySelector('[data-v40-faq-clear]');
    // Search the existing customer-visible Q&A in both languages, preserving IDs/schema and native details.
    const normalized=v=>String(v||'').toLocaleLowerCase().trim();
    const records=questions.map(el=>({el, text:normalized([el.textContent,...[...el.querySelectorAll('[data-en][data-zh]')].flatMap(n=>[n.dataset.en,n.dataset.zh])].join(' '))}));
    function apply(){
      const words=normalized(search.value).split(/\s+/).filter(Boolean);
      let visible=0;
      records.forEach(({el,text})=>{el.hidden=!words.every(w=>text.includes(w));if(!el.hidden)visible++;});
      const zh=document.documentElement.lang.startsWith('zh');
      status.textContent=zh ? (visible ? '显示 '+visible+' 个问题' : '暂无匹配问题，请尝试其他关键词。') : (visible ? visible+' question'+(visible===1?'':'s')+' shown' : 'No matching questions. Try a different search.');
    }
    panel.hidden=false;search.addEventListener('input',apply);
    clear.addEventListener('click',()=>{search.value='';apply();search.focus();});
    document.addEventListener('kiwifix:language',apply);apply();
  }
})();
