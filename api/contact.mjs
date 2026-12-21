import { createHmac } from 'node:crypto';

const recipient = 'kiwifixmaintenance1@gmail.com';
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
    return enquiry;
  } catch {
    return result(400);
  }
}

export default {
  async fetch(request) {
    if (request.method !== 'POST') return result(405, { Allow: 'POST' });
    if (request.headers.get('origin') !== new URL(request.url).origin) return result(403);
    if (request.headers.get('content-type')?.split(';')[0].trim().toLowerCase() !== 'application/json') {
      return result(415);
    }

    const enquiry = await readEnquiry(request);
    if (enquiry instanceof Response) return enquiry;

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
      const response = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        redirect: 'error',
        signal: AbortSignal.timeout(8000),
        headers: {
          Authorization: `Bearer ${apiKey}`,
          'Content-Type': 'application/json',
          'Idempotency-Key': `kiwifix-enquiry/${digest}`,
        },
        body: JSON.stringify({
          from,
          to: [recipient],
          reply_to: enquiry.email,
          subject: 'New KiwiFix website enquiry',
          text,
        }),
      });
      if (!response.ok) {
        console.warn('KiwiFix enquiry provider returned', response.status);
        return result(502);
      }
      const receipt = await response.json();
      if (typeof receipt?.id === 'string' && receipt.id) return result(200);
    } catch {
      console.warn('KiwiFix enquiry provider request failed');
    }
    return result(502);
  },
};
