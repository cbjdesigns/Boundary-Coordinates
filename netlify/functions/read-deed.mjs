// Boundary Point Finder: reads deed photos or a deed PDF with Claude.
// The key lives in Netlify as the environment variable ANTHROPIC_API_KEY.
// READER_CODE (optional): only people who type this code can read photos.
const READER_VERSION = 'Reader 5, Dec 22, 2026';
// The Claude model the reader uses. When Anthropic retires it, change this one line.
const MODEL = 'claude-sonnet-5-5';
// Closes a cut-off JSON answer so the part that was read is kept.
const mend = (t) => {
  let st = [], inS = false, esc = false, lastSafe = -1, safeStack = [];
  for (let i = 0; i < t.length; i++) {
    const ch = t[i];
    if (inS) { if (esc) esc = false; else if (ch === '\\') esc = true; else if (ch === '"') inS = false; continue; }
    if (ch === '"') inS = true;
    else if (ch === '{' || ch === '[') st.push(ch === '{' ? '}' : ']');
    else if (ch === '}' || ch === ']') { st.pop(); lastSafe = i; safeStack = st.slice(); }
  }
  if (inS && /^\{\s*"text"\s*:\s*"/.test(t)) return t + '"}';
  if (lastSafe < 0) return null;
  return t.slice(0, lastSafe + 1).replace(/,\s*$/, '') + safeStack.reverse().join('');
};
export default async (req) => {
  const key = process.env.ANTHROPIC_API_KEY;
  const origin = req.headers.get('origin') || '';
  const appOrigin = origin === 'capacitor://localhost' || origin === 'ionic://localhost';
  const cors = appOrigin ? {'access-control-allow-origin': origin, 'access-control-allow-methods': 'GET, POST, OPTIONS', 'access-control-allow-headers': 'content-type', 'vary': 'Origin'} : {};
  const json = (obj, status = 200) => new Response(JSON.stringify(obj), {status, headers: {'content-type': 'application/json', ...cors}});
  if (req.method === 'OPTIONS') return new Response(null, {status: 204, headers: cors});
  const code = process.env.READER_CODE || '';
  if (req.method === 'GET') {
    // Ask Anthropic (free) whether the model still exists, so the owner is warned when it is retired.
    let modelOk = null;
    if (key) {
      try {
        const r = await fetch('https://api.anthropic.com/v1/models/' + MODEL, {headers: {'x-api-key': key, 'anthropic-version': '2023-06-01'}, signal: AbortSignal.timeout(5000)});
        modelOk = r.status === 404 ? false : r.ok ? true : null;
      } catch (e) {}
    }
    return json({ready: !!key, needsCode: !!code, version: READER_VERSION, model: MODEL, model_ok: modelOk});
  }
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
    body: JSON.stringify({model: MODEL, max_tokens: 12000, messages: [{role: 'user', content}]})
  });
  if (r.status === 429) return json({error: 'rate_limited'}, 429);
  if (!r.ok) return json({error: 'api', status: r.status}, 502);
  const out = await r.json();
  const text = (out.content || []).filter(c => c.type === 'text').map(c => c.text).join('');
  const s = text.indexOf('{'), e = text.lastIndexOf('}');
  try { return json({result: JSON.parse(text.slice(s, e + 1))}); } catch {}
  try { const m = mend(text.slice(s)); const r = JSON.parse(m); if (r && typeof r === 'object') r._cut = true; return json({result: r}); }
  catch { return json({error: 'invalid_json'}, 502); }
};
