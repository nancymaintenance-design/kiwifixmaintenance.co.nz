import { createHmac } from 'node:crypto';

const recipient = 'kiwifixmaintenance1@gmail.com';
const confirmation = {
  en: {
    subject: 'We’ve received your enquiry | KiwiFix New Zealand',
    text: [
      'Thanks for getting in touch with KiwiFix. We’ve received your maintenance enquiry.',
      'Our team may be on site and unable to check emails straight away. We’ll review your enquiry and get in touch to discuss the work. We’ll confirm any visit with you directly.',
      'If you need urgent help, call Tim directly on 0226 833 620.',
      'KiwiFix New Zealand',
    ].join('\n\n'),
  },
  zh: {
    subject: '我们已收到您的维修咨询 | KiwiFix New Zealand',
    text: [
      '感谢您联系 KiwiFix。我们已收到您的维修咨询。',
      '我们的师傅在现场作业时，可能无法马上回复邮件。我们会查看您提交的信息，再与您联系沟通维修安排。上门时间会另行与您确认。',
      '如急需协助，请直接致电 Tim（0226 833 620）。',
      'KiwiFix 新西兰团队',
    ].join('\n\n'),
  },
};
const bodyLimit = 24 * 1024;
const fieldLimits = {
  name: 120,
  phone: 40,
  email: 254,
  address: 300,
  service: 100,
  description: 3500,
};
const emailPattern = /^[^@\s,;<>()[\]:\\"]+@[a-z0-9](?:[a-z0-9.-]*[a-z0-9])?\.[a-z0-9]{2,63}$/i;

function result(status, headers = {}) {
  return Response.json({ accepted: status === 200 }, {
    status,
    headers: { 'Cache-Control': 'no-store', ...headers },
  });
}

async function readEnquiry(request) {
  if (!request.body) return result(400);
  if (Number(request.headers.get('content-length')) > bodyLimit) return result(413);

  const chunks = [];
  let bytes = 0;
  try {
    for await (const chunk of request.body) {
      bytes += chunk.byteLength;
      if (bytes > bodyLimit) return result(413);
      chunks.push(chunk);
    }
    const payload = JSON.parse(Buffer.concat(chunks, bytes).toString('utf8'));
    if (!payload || typeof payload !== 'object' || Array.isArray(payload)) return result(400);

    const enquiry = {};
    for (const [key, limit] of Object.entries(fieldLimits)) {
      if (typeof payload[key] !== 'string') return result(400);
      const value = payload[key].trim();
      if (!value || value.length > limit || value.includes('\0')) return result(400);
      if (key !== 'description' && /[\r\n]/.test(value)) return result(400);
      enquiry[key] = value;
    }
    if (!emailPattern.test(enquiry.email) || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(enquiry.service)) {
      return result(400);
    }
    return { enquiry, language: payload.language === 'zh' ? 'zh' : 'en' };
  } catch {
    return result(400);
  }
}

async function sendMail(apiKey, key, message, timeout) {
  const response = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    redirect: 'error',
    signal: AbortSignal.timeout(timeout),
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
      'Idempotency-Key': key,
    },
    body: JSON.stringify(message),
  });
  if (!response.ok) throw new Error(`Resend HTTP ${response.status}`);
  const receipt = await response.json();
  if (typeof receipt?.id !== 'string' || !receipt.id) {
    throw new Error('Resend returned no email ID');
  }
}

export default {
  async fetch(request) {
    if (request.method !== 'POST') return result(405, { Allow: 'POST' });
    if (request.headers.get('origin') !== new URL(request.url).origin) return result(403);
    if (request.headers.get('content-type')?.split(';')[0].trim().toLowerCase() !== 'application/json') {
      return result(415);
    }

    const submission = await readEnquiry(request);
    if (submission instanceof Response) return submission;
    const { enquiry, language } = submission;

    const apiKey = process.env.RESEND_API_KEY?.trim();
    const from = process.env.RESEND_FROM_EMAIL?.trim();
    if (!apiKey || !from) return result(503);

    const text = [
      `Name: ${enquiry.name}`,
      `Phone: ${enquiry.phone}`,
      `Email: ${enquiry.email}`,
      `Property address: ${enquiry.address}`,
      `Service: ${enquiry.service}`,
      '',
      'Work requested:',
      enquiry.description,
    ].join('\n');

    // Resend can acknowledge a retry of the same enquiry without delivering a second email.
    const digest = createHmac('sha256', apiKey).update(JSON.stringify({ from, enquiry })).digest('hex');
    try {
      await sendMail(apiKey, `kiwifix-enquiry/${digest}`, {
        from,
        to: [recipient],
        reply_to: enquiry.email,
        subject: 'New KiwiFix website enquiry',
        text,
      }, 8000);
    } catch {
      console.warn('KiwiFix enquiry could not be sent to the team');
      return result(502);
    }

    try {
      await sendMail(apiKey, `kiwifix-confirmation/${digest}`, {
        from,
        to: [enquiry.email],
        reply_to: recipient,
        ...confirmation[language],
        headers: { 'Auto-Submitted': 'auto-replied' },
      }, 2500);
    } catch {
      // The team already received the enquiry from the form's perspective.
      console.warn('KiwiFix customer confirmation could not be sent');
    }
    return result(200);
  },
};
