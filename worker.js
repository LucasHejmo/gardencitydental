// Garden Square Family Dentistry website worker.
// Serves the static site from ./public and handles appointment requests at POST /api/appointment.
// Each request is emailed to the clinic through Cloudflare Email Routing (send_email binding).
// The recipient is locked in wrangler.jsonc (destination_address) and must be a verified
// Email Routing destination address in the Cloudflare account. The sender domain
// (gardensquarefamilydentistry.ca) must have Email Routing enabled.

const FROM = { email: 'website@gardensquarefamilydentistry.ca', name: 'Garden Square Website' };
const TO = 'info@gardensquarefamilydentistry.com';

// Light per-instance burst guard against bots hammering the form.
const WINDOW_MS = 10 * 60 * 1000;
const MAX_PER_WINDOW = 6;
const hits = new Map();
function limited(ip) {
  const now = Date.now();
  const list = (hits.get(ip) || []).filter((t) => now - t < WINDOW_MS);
  list.push(now);
  hits.set(ip, list);
  if (hits.size > 5000) hits.clear();
  return list.length > MAX_PER_WINDOW;
}

const json = (data, status = 200) => new Response(JSON.stringify(data), {
  status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' }
});
const clean = (v, max = 300) => String(v == null ? '' : v).replace(/\r/g, '').trim().slice(0, max);
const esc = (s) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// Field labels in the order they appear in the email.
const FIELDS = [
  ['name', 'Name'],
  ['phone', 'Phone'],
  ['email', 'Email'],
  ['new_patient', 'New patient'],
  ['reason', 'Reason for visit'],
  ['time', 'Preferred time'],
  ['msg', 'Message'],
];

async function handleAppointment(request, env) {
  if (request.method !== 'POST') return json({ ok: false, error: 'Use POST.' }, 405);
  const url = new URL(request.url);
  const origin = request.headers.get('origin');
  if (origin && new URL(origin).host !== url.host) return json({ ok: false, error: 'Not allowed.' }, 403);
  if (limited(request.headers.get('cf-connecting-ip') || 'unknown')) return json({ ok: false, error: 'Too many requests.' }, 429);

  let form;
  try { form = await request.formData(); } catch { return json({ ok: false, error: 'Bad request.' }, 400); }
  if (clean(form.get('website')) || form.get('botcheck')) return json({ ok: true }); // spam trap: pretend it worked

  const data = {
    name: [clean(form.get('fname'), 100), clean(form.get('lname'), 100)].filter(Boolean).join(' '),
    phone: clean(form.get('phone'), 40),
    email: clean(form.get('email'), 200),
    new_patient: form.get('new_patient') ? 'Yes' : 'No',
    reason: clean(form.get('reason'), 100),
    time: clean(form.get('time'), 100),
    msg: clean(form.get('msg'), 4000),
  };
  if (!data.name || !data.phone) return json({ ok: false, error: 'Please add your name and phone number.' }, 400);
  if (data.email && !EMAIL_RE.test(data.email)) return json({ ok: false, error: 'Please check your email address.' }, 400);

  const subject = `New appointment request: ${data.name}${data.reason ? ' (' + data.reason + ')' : ''}`;
  const rows = FIELDS.filter(([k]) => data[k]);
  const text = [
    'New appointment request from gardensquarefamilydentistry.ca', '',
    ...rows.map(([k, label]) => `${label}: ${data[k]}`), '',
    'Reply to this email to answer the patient directly.'
  ].join('\n');
  const html = `<div style="font-family:Arial,sans-serif;font-size:15px;color:#111">
<h2 style="color:#1F4A2A;margin:0 0 12px">New appointment request</h2>
<table cellpadding="6" style="border-collapse:collapse">${rows.map(([k, label]) =>
    `<tr><td style="color:#555;vertical-align:top;white-space:nowrap"><b>${label}</b></td><td style="white-space:pre-wrap">${esc(data[k])}</td></tr>`).join('')}</table>
<p style="color:#777;font-size:13px;margin-top:16px">Sent from the gardensquarefamilydentistry.ca website. Reply to this email to answer the patient directly.</p></div>`;

  const msg = { from: FROM, to: TO, subject: subject.slice(0, 200), text, html };
  if (data.email) msg.replyTo = data.email;
  try {
    await env.EMAIL.send(msg);
    return json({ ok: true });
  } catch (e) {
    console.error('appointment email failed', e && e.code, e && e.message);
    return json({ ok: false, error: 'Could not send.' }, 502);
  }
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname === '/api/appointment') return handleAppointment(request, env);
    return env.ASSETS.fetch(request);
  }
};
