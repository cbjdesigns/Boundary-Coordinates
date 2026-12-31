// Boundary Point Finder: shared dots between people who type the same share word.
// Each person has one shared dot. Dots are kept in Netlify Blobs (store "shared-dots")
// and are removed after 24 hours. Nothing else is stored.
import { getStore } from '@netlify/blobs';
const DAY = 24 * 3600 * 1000;
export default async (req) => {
  const origin = req.headers.get('origin') || '';
  const appOrigin = origin === 'capacitor://localhost' || origin === 'ionic://localhost';
  const cors = appOrigin ? {'access-control-allow-origin': origin, 'access-control-allow-methods': 'GET, POST, OPTIONS', 'access-control-allow-headers': 'content-type', 'vary': 'Origin'} : {};
  const json = (obj, status = 200) => new Response(JSON.stringify(obj), {status, headers: {'content-type': 'application/json', 'cache-control': 'no-store', ...cors}});
  if (req.method === 'OPTIONS') return new Response(null, {status: 204, headers: cors});
  const clean = (v, n) => String(v || '').replace(/\s+/g, '').toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, n);
  const store = getStore('shared-dots');
  const url = new URL(req.url);
  if (req.method === 'GET') {
    const g = clean(url.searchParams.get('g'), 40);
    if (g.length < 4) return json({error: 'short_word'}, 400);
    const {blobs} = await store.list({prefix: g + '/'});
    const now = Date.now(), dots = [];
    for (const b of blobs.slice(0, 30)) {
      const d = await store.get(b.key, {type: 'json'});
      if (!d || now - d.t > DAY) { try { await store.delete(b.key); } catch (e) {} continue; }
      dots.push(d);
    }
    return json({dots, now});
  }
  if (req.method !== 'POST') return json({error: 'method'}, 405);
  let b;
  try { b = await req.json(); } catch { return json({error: 'bad_request'}, 400); }
  const g = clean(b.g, 40), id = clean(b.id, 24);
  if (g.length < 4 || id.length < 6) return json({error: 'bad_request'}, 400);
  const key = g + '/' + id;
  const name = String(b.name || 'Partner').replace(/[<>&"]/g, '').trim().slice(0, 24) || 'Partner';
  if (b.del || b.stop) {
    await store.delete(key);
    // Stop ends sharing for everyone using this share word.
    if (b.stop) await store.setJSON(g + '/zzstop', {id: 'zzstop', stop: true, by: name, t: Date.now()});
    return json({ok: true});
  }
  if (b.here) {
    // Joined but no dot yet: lets the other phone show this person's name.
    const old = await store.get(key, {type: 'json'});
    if (!old || old.lat == null) await store.setJSON(key, {id, name, here: true, t: Date.now()});
    return json({ok: true});
  }
  const lat = +b.lat, lon = +b.lon;
  if (!isFinite(lat) || !isFinite(lon) || Math.abs(lat) > 90 || Math.abs(lon) > 180) return json({error: 'bad_spot'}, 400);
  await store.setJSON(key, {id, name, lat: +lat.toFixed(7), lon: +lon.toFixed(7), t: Date.now()});
  return json({ok: true});
};
