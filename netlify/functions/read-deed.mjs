// Boundary Point Finder: reads deed photos or a deed PDF with Claude.
// The key lives in Netlify as the environment variable ANTHROPIC_API_KEY.
// READER_CODE (optional): only people who type this code can read photos.
const READER_VERSION = 'Reader 2, Dec 18, 2026';
export default async (req) => {
  const key = process.env.ANTHROPIC_API_KEY;
  const json = (obj, status = 200) => new Response(JSON.stringify(obj), {status, headers: {'content-type': 'application/json'}});
  const code = process.env.READER_CODE || '';
  if (req.method === 'GET') return json({ready: !!key, needsCode: !!code, version: READER_VERSION});
  if (req.method !== 'POST') return json({error: 'method'}, 405);
  if (!key) return json({error: 'not_set_up'}, 503);
  let body;
  try { body = await req.json(); } catch { return json({error: 'bad_request'}, 400); }
  if (code && String(body.code || '').replace(/\s+/g, '').toLowerCase() !== code.replace(/\s+/g, '').toLowerCase()) return json({error: 'bad_code'}, 403);
  const imgs = Array.isArray(body.images) ? body.images.slice(0, 5) : [];
  const prompt = String(body.prompt || '').slice(0, 8000);
  const pdf = typeof body.pdf === 'string' ? body.pdf : '';
  const txt = typeof body.text === 'string' ? body.text.slice(0, 60000) : '';
  if ((!imgs.length && !pdf && !txt) || !prompt) return json({error: 'bad_request'}, 400);
  if (pdf && (pdf.length > 5600000 || !/^[A-Za-z0-9+/=]+$/.test(pdf.slice(0, 200)))) return json({error: 'pdf_rejected'}, 400);
  const content = txt && !imgs.length && !pdf ? [{type: 'text', text: 'COPIED TEXT FROM THE PICTURES:\n' + txt}] : pdf ? [{type: 'document', source: {type: 'base64', media_type: 'application/pdf', data: pdf}}] : imgs.map(d => {
    const m = /^data:(image\/(?:jpeg|png|webp));base64,(.+)$/.exec(String(d));
    return m ? {type: 'image', source: {type: 'base64', media_type: m[1], data: m[2]}} : null;
  }).filter(Boolean);
  if (!content.length) return json({error: pdf ? 'pdf_rejected' : 'image_rejected'}, 400);
  content.push({type: 'text', text: prompt});
  const r = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: {'x-api-key': key, 'anthropic-version': '2023-06-01', 'content-type': 'application/json'},
    body: JSON.stringify({model: 'claude-sonnet-5-5', max_tokens: 4000, messages: [{role: 'user', content}]})
  });
  if (r.status === 429) return json({error: 'rate_limited'}, 429);
  if (!r.ok) return json({error: 'api', status: r.status}, 502);
  const out = await r.json();
  const text = (out.content || []).filter(c => c.type === 'text').map(c => c.text).join('');
  const s = text.indexOf('{'), e = text.lastIndexOf('}');
  try { return json({result: JSON.parse(text.slice(s, e + 1))}); }
  catch { return json({error: 'invalid_json'}, 502); }
};
