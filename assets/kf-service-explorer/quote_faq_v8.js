// Keep the FAQ space compact in browsers that don't yet support exclusive details groups.
document.querySelectorAll('.kfr-quote-questions').forEach(group=>{
  group.addEventListener('toggle',event=>{
    const active=event.target;
    if(!active.matches('.kfr-quote-faq')||!active.open)return;
    group.querySelectorAll('details[open]').forEach(item=>{if(item!==active)item.open=false});
  },true);
});
