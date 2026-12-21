/* First-party enquiry transport. A server must explicitly confirm acceptance.
   No client-side storage, no third-party form provider, no simulated success. */
(() => {
 'use strict';
 const forms=[...document.querySelectorAll('[data-kf-enquiry]')];
 if(!forms.length)return;
 const words={
 en:{send:'Send enquiry',sending:'Sending enquiry…',success:'Thank you. Your enquiry has been received. We will use the contact details you provided to discuss your request.',error:'We could not send your enquiry. Please try again later. Your details remain in the form.',invalid:'Please complete all required fields.',retry:'Please try again later.'},
 zh:{send:'提交咨询',sending:'正在提交咨询……',success:'感谢您的咨询，我们已收到您的需求，将通过您提供的联系方式沟通相关工作。',error:'暂时无法提交咨询，请稍后重试。您的填写内容仍保留在表单中。',invalid:'请完成所有必填项。',retry:'请稍后重试。'}
 };
 const lang=()=>document.documentElement.lang.startsWith('zh')?'zh':'en';
 for(const form of forms){
  const button=form.querySelector('button[type=submit]'),label=form.querySelector('[data-kf-submit-text]'),status=form.querySelector('.kf-enquiry-status');
  let phase='idle',message='',busy=false;
  function render(){label.textContent=words[lang()][busy?'sending':'send'];status.hidden=!message;status.textContent=message?words[lang()][message]:'';status.dataset.state=phase;button.disabled=busy;form.setAttribute('aria-busy',String(busy));}
  function outcome(state,key){phase=state;message=key;render();}
  const fields=['name','phone','email','address','service','description'];
  form.addEventListener('submit',async e=>{
   e.preventDefault();if(busy)return;
   for(const key of fields){const input=form.elements[key];if(input.value.trim()===''&&input.tagName!=='SELECT')input.value='';}
   if(!form.reportValidity()){outcome('error','invalid');return;}
   const payload=Object.fromEntries(fields.map(key=>[key,form.elements[key].value.trim()]));
   payload.language=lang();
   const topic=form.querySelector('[data-enquiry-topic]:not([hidden])')?.dataset.enquiryTopic;
   if(topic)payload.description=`${topic} — ${payload.description}`.slice(0,form.elements.description.maxLength);
   busy=true;outcome('sending','');
   try{
    // Offline single-file package is network-isolated; never send PII elsewhere.
    if(!['https:','http:'].includes(location.protocol)||window.KiwiFixOfflineAssets)throw new Error('Unavailable');
    const endpoint=new URL(form.getAttribute('action'),location.origin);
    if(endpoint.origin!==location.origin)throw new Error('Invalid destination');
    const ctrl=new AbortController(), timer=setTimeout(()=>ctrl.abort(),12000);
    let res;
    try{res=await fetch(endpoint.href,{method:'POST',credentials:'same-origin',redirect:'error',headers:{'Content-Type':'application/json','Accept':'application/json'},body:JSON.stringify(payload),signal:ctrl.signal});}
    finally{clearTimeout(timer);}
    if(!res.ok||!res.headers.get('content-type')?.includes('application/json'))throw new Error('Not accepted');
    const result=await res.json();
    if(result?.accepted!==true)throw new Error('Not accepted');
    form.reset();outcome('success','success');
   }catch(_){outcome('error','error');}
   finally{busy=false;render();}
  });
  document.addEventListener('kiwifix:language',render);
  render();
 }
})();
