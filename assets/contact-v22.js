/* First-party enquiry transport. A server must explicitly confirm acceptance.
   No client-side storage, no third-party form provider, no simulated success. */
(() => {
  'use strict';
  const forms = document.querySelectorAll('[data-kf-enquiry]');
  if (!forms.length) return;

  const fields = ['name', 'phone', 'email', 'address', 'service', 'description'];
  const words = {
    en: {
      send: 'Send enquiry',
      sending: 'Sending enquiry…',
      revised: 'We received your original enquiry. Your latest changes are still in the form and have not been sent.',
      success: 'Thank you. Your enquiry has been received. We will use the contact details you provided to discuss your request.',
      error: 'We could not send your enquiry. Please try again later. Your details remain in the form.',
      invalid: 'We couldn’t accept these details. Your entries are still here.',
      name: 'Please enter your name.',
      phone: 'Please enter a phone number we can call, including the area code for a landline.',
      email: 'Please enter a full email address, such as name@example.com.',
      address: 'Please enter the property address.',
      service: 'Please select a service.',
      description: 'Please describe the work in up to 3,500 characters.'
    },
    zh: {
      send: '提交咨询',
      sending: '正在提交咨询……',
      revised: '我们已收到您提交时的内容。之后的修改仍保留在表单里，尚未发送。',
      success: '感谢您的咨询，我们已收到您的需求，将通过您提供的联系方式沟通相关工作。',
      error: '暂时无法提交咨询，请稍后重试。您的填写内容仍保留在表单中。',
      invalid: '提交的信息格式有误，已保留您填写的内容。',
      name: '请填写姓名。',
      phone: '请填写有效的联系电话，座机号码请带区号。',
      email: '请填写完整的电子邮箱，例如 name@example.com。',
      address: '请填写物业地址。',
      service: '请选择维修类型。',
      description: '请填写维修需求，最多 3,500 个字符。'
    }
  };
  const lang = () => document.documentElement.lang.startsWith('zh') ? 'zh' : 'en';

  // The API also validates these formats independently of browser support.
  function validEmail(value) {
    const [local, domain, extra] = value.split('@');
    if (!domain || extra !== undefined || !local || local.length > 64) return false;
    if (!local.split('.').every(part => /^[a-z0-9!#$%&'*+/=?^_`{|}~-]+$/i.test(part))) return false;
    const labels = domain.split('.');
    return labels.length > 1 && /^(?:[a-z]{2,63}|xn--[a-z0-9-]+)$/i.test(labels.at(-1)) &&
      labels.every(label => /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/i.test(label));
  }

  function validPhone(value) {
    // Count the main number separately so an extension can't make a short number valid.
    const main = value.normalize('NFKC').replace(/\s*(?:ext(?:ension)?\.?|x|#|转|分机)\s*\d{1,6}$/i, '')
      .replace(/\((\d{1,6})\)/g, '$1');
    const digits = main.replace(/\D/g, '');
    return /^\+?\s*\d[\d .\u2010-\u2015-]*\d$/.test(main) &&
      digits.length >= 7 && digits.length <= 15 && /[1-9]/.test(digits);
  }
  for (const form of forms) {
    const button = form.querySelector('button[type=submit]');
    const label = form.querySelector('[data-kf-submit-text]');
    const status = form.querySelector('.kf-enquiry-status');
    status.id ||= form.id + '-status';
    let phase = 'idle', message = '', busy = false;

    function render() {
      const text = words[lang()];
      label.textContent = busy ? text.sending : text.send;
      status.hidden = !message;
      const notice = message ? text[message] : '';
      if (status.textContent !== notice) status.textContent = notice;
      status.dataset.state = phase;
      button.disabled = busy;
      form.setAttribute('aria-busy', String(busy));
    }
    function outcome(state, key) {
      if (fields.includes(message) && message !== key) {
        const previous = form.elements[message];
        const otherIds = (previous.getAttribute('aria-describedby') || '').split(/\s+/)
          .filter(id => id && id !== status.id);
        if (otherIds.length) previous.setAttribute('aria-describedby', otherIds.join(' '));
        else previous.removeAttribute('aria-describedby');
      }
      phase = state;
      message = key;
      render();
    }
    function showFieldError(key) {
      const input = form.elements[key];
      input.setCustomValidity(words[lang()][key]);
      input.setAttribute('aria-invalid', 'true');
      outcome('error', key);
      const ids = new Set((input.getAttribute('aria-describedby') || '').split(/\s+/).filter(Boolean));
      ids.add(status.id);
      input.setAttribute('aria-describedby', [...ids].join(' '));
      input.focus();
      input.reportValidity();
    }
    function validate(key) {
      const input = form.elements[key];
      const value = input.value.trim();
      const badFormat = !value || value.includes('\0') ||
        (key === 'phone' && !validPhone(value)) ||
        (key === 'email' && !validEmail(value)) ||
        (input.maxLength > 0 && input.value.length > input.maxLength);
      input.setCustomValidity(badFormat ? words[lang()][key] : '');
      return input.validity.valid;
    }

    // Localise the first error before asking the browser to focus and announce it.
    form.noValidate = true;
    for (const key of fields) {
      const input = form.elements[key];
      function edit() {
        if (phase === 'success' || message === 'invalid') outcome('idle', '');
        const valid = validate(key);
        if (valid) {
          input.removeAttribute('aria-invalid');
          if (message === key) outcome('idle', '');
        }
      }
      input.addEventListener('input', edit);
      input.addEventListener('change', edit);
    }
    form.addEventListener('reset', () => {
      for (const key of fields) {
        form.elements[key].setCustomValidity('');
        form.elements[key].removeAttribute('aria-invalid');
      }
      outcome('idle', '');
    });

    form.addEventListener('submit', async event => {
      event.preventDefault();
      if (busy) return;
      const payload = {};
      for (const key of fields) {
        if (!validate(key)) return showFieldError(key);
        const input = form.elements[key];
        input.removeAttribute('aria-invalid');
        payload[key] = key === 'description' ? input.value : input.value.trim();
      }
      payload.language = lang();
      const topicNode = form.querySelector('[data-enquiry-topic]');
      const topic = topicNode && !topicNode.hidden && topicNode.dataset.enquiryTopic;
      if (topic) payload.topic = topic;

      // Compare raw input and topic ID, so a language change alone is not an edit.
      const submitted = fields.map(key => form.elements[key].value);
      const topicId = form.dataset.enquiryTopicId;
      const draftChanged = () => topicId !== form.dataset.enquiryTopicId ||
        fields.some((key, i) => form.elements[key].value !== submitted[i]);

      busy = true;
      outcome('sending', '');
      try {
        // Never send offline enquiries or pass personal details to another origin.
        if (!['https:', 'http:'].includes(location.protocol) || window.KiwiFixOfflineAssets) throw new Error('Unavailable');
        const endpoint = new URL(form.getAttribute('action'), location.origin);
        if (endpoint.origin !== location.origin) throw new Error('Invalid destination');
        const ctrl = new AbortController();
        const timer = setTimeout(() => ctrl.abort(), 12000);
        try {
          const response = await fetch(endpoint.href, {
            method: 'POST', credentials: 'same-origin', redirect: 'error',
            headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
            body: JSON.stringify(payload), signal: ctrl.signal
          });
          if (response.status === 400 || response.status === 413) {
            const field = response.headers.get('X-KiwiFix-Field');
            if (fields.includes(field) && !draftChanged()) return showFieldError(field);
            return outcome('error', 'invalid');
          }
          if (!response.ok || !response.headers.get('content-type')?.includes('application/json') ||
              (await response.json())?.accepted !== true) throw new Error('Not accepted');
        } finally {
          clearTimeout(timer);
        }
        if (draftChanged()) return outcome('success', 'revised');
        form.reset();
        outcome('success', 'success');
      } catch (_) {
        outcome('error', 'error');
      } finally {
        busy = false;
        render();
      }
    });
    document.addEventListener('kiwifix:language', () => {
      if (fields.includes(message)) form.elements[message].setCustomValidity(words[lang()][message]);
      render();
    });
    render();
  }
})();
