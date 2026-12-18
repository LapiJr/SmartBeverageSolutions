// Runs by itself every time someone sends the contact form or a job application.
// Netlify calls a function with this exact name ("submission-created") for every form
// message that passes its spam check. We keep our own copy, CV included, so the admin
// portal can show applications and messages without any extra Netlify settings.
import { connectLambda, getStore } from '@netlify/blobs';

const FORM_NAMES = ['contact-en', 'contact-nl', 'application-en', 'application-nl'];
const HIDDEN_FIELDS = new Set(['bot-field', 'form-name', 'ip', 'user_agent', 'referrer']);
const MAX_CV_BYTES = 10 * 1024 * 1024;

function cleanId(value) {
  const id = String(value || '').replace(/[^A-Za-z0-9-]/g, '').slice(0, 40);
  return id.length >= 8 ? id : globalThis.crypto.randomUUID();
}

export const handler = async (event) => {
  if (event.blobs) connectLambda(event);

  let payload;
  try { payload = JSON.parse(event.body || '{}').payload; } catch { return { statusCode: 400, body: 'Bad request' }; }
  if (!payload || !FORM_NAMES.includes(payload.form_name)) return { statusCode: 200, body: 'Not one of our forms' };

  const ref = String((payload.data && payload.data.ref) || '');
  const id = /^[a-f0-9]{24}$/.test(ref) ? ref : cleanId(payload.id);
  const forms = getStore({ name: 'vienna-forms' });
  if (await forms.get(id)) return { statusCode: 200, body: 'Already saved by the website' };
  const data = {};
  for (const [key, value] of Object.entries(payload.data || {})) {
    if (HIDDEN_FIELDS.has(key) || key === 'ref') continue;
    data[key] = typeof value === 'string' ? value.slice(0, 5000) : value;
  }

  // Keep a copy of the CV, because Netlify's own link to the file may stop working later.
  if (data.cv) {
    const file = typeof data.cv === 'object' ? data.cv : { url: String(data.cv) };
    const filename = String(file.filename || 'cv.pdf').replace(/[^\w .()-]/g, '').slice(0, 100) || 'cv.pdf';
    data.cv = { filename, url: file.url || null };
    if (file.url && /^https:\/\//.test(file.url)) {
      try {
        const res = await fetch(file.url);
        const buf = res.ok ? await res.arrayBuffer() : null;
        if (buf && buf.byteLength > 0 && buf.byteLength <= MAX_CV_BYTES) {
          await getStore({ name: 'vienna-files' })
            .set(id, buf, { metadata: { filename, type: res.headers.get('content-type') || 'application/pdf' } });
          data.cv = { filename, stored: true };
        }
      } catch (err) {
        console.error('Could not keep a copy of the CV', err);
      }
    }
  }

  await forms.setJSON(id, {
    id,
    form: payload.form_name,
    created_at: payload.created_at || new Date().toISOString(),
    data,
  });
  return { statusCode: 200, body: 'Saved' };
};
