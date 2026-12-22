(() => {
  'use strict';

  const images = Array.from(document.querySelectorAll(
    '.kf-topic-layout img[data-alt-en], .kf-roof-hero img[data-alt-en], .kf-roof-editorial img[data-alt-en]'
  ));
  const form = document.querySelector('.kf-topic-enquiry-form');
  const project = form?.querySelector('[data-enquiry-topic]');
  const service = form?.elements.namedItem('service');
  const pageService = document.body.dataset.currentService;
  let selectedHeading = null;

  function localiseImages() {
    const chinese = document.documentElement.lang.startsWith('zh');
    for (const image of images) {
      image.alt = chinese ? image.dataset.altZh : image.dataset.altEn;
    }
  }

  function showTopic() {
    if (!project) return;
    const chinese = document.documentElement.lang.startsWith('zh');
    const languageKey = chinese ? 'Zh' : 'En';
    const defaultTopic = service?.value === pageService ? form.dataset[`enquiryDefault${languageKey}`] : '';
    const name = selectedHeading ? selectedHeading.dataset[chinese ? 'zh' : 'en'] : defaultTopic;
    form.dataset.enquiryTopicId = selectedHeading?.closest('[id]')?.id || '';
    project.hidden = !name;
    if (!name) {
      project.textContent = '';
      delete project.dataset.enquiryTopic;
      return;
    }
    project.textContent = chinese ? `咨询项目：${name}` : `Repair: ${name}`;
    project.dataset.enquiryTopic = name;
  }

  function clearTopic() {
    selectedHeading = null;
    showTopic();
  }

  document.addEventListener('kiwifix:language', () => {
    localiseImages();
    showTopic();
  });

  document.addEventListener('click', event => {
    if (!form || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    const link = event.target.closest('a[data-quote-topic], a[data-quote-general]');
    if (!link) return;
    const id = link.dataset.quoteTopic;
    selectedHeading = id ? document.getElementById(id)?.querySelector('h3') : null;
    if (selectedHeading && service) service.value = pageService;
    showTopic();
  });

  service?.addEventListener('change', () => {
    if (service.value !== pageService) clearTopic();
    else showTopic();
  });
  form?.addEventListener('reset', () => queueMicrotask(clearTopic));
  if (form && 'IntersectionObserver' in window) {
    const formVisibility = new IntersectionObserver(([entry]) => {
      document.body.toggleAttribute('data-enquiry-visible', entry.isIntersecting);
    }, {rootMargin: '0px 0px 20px 0px'});
    formVisibility.observe(form);
  }
  localiseImages();
  showTopic();
})();
