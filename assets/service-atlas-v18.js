(() => {
 const core=document.querySelector('.v18-inner-atlas');if(!core)return;
 const imgs=[...core.querySelectorAll('[data-core-photo]')];let request=0;
 const select=async key=>{const img=imgs.find(x=>x.dataset.corePhoto===key);if(!img)return;const revision=++request;img.loading='eager';try{await img.decode();}catch{}if(revision!==request||!img.naturalWidth)return;core.dataset.coreActive=key;imgs.forEach(x=>x.setAttribute('aria-hidden',String(x!==img)));core.querySelectorAll('[data-core-scene]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.coreScene===key)));};
 core.querySelectorAll('[data-core-scene]').forEach(b=>b.addEventListener('click',()=>select(b.dataset.coreScene)));
 const warm=new IntersectionObserver(entries=>{if(entries.some(x=>x.isIntersecting)){imgs.forEach(x=>{x.loading='eager';x.decode().catch(()=>{});});warm.disconnect();}},{rootMargin:'120% 0px'});warm.observe(core);
})();
