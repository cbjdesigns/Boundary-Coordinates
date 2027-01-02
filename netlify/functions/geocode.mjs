// Boundary Point Finder: address search through Google Geocoding.
// The Google key lives only in Netlify (environment variable GOOGLE_MAPS_KEY); the app never sees it.
export default async (req) => {
  const origin = req.headers.get('origin') || '';
  const appOrigin = origin === 'capacitor://localhost' || origin === 'ionic://localhost';
  const cors = appOrigin ? {'access-control-allow-origin': origin, 'access-control-allow-methods': 'GET, OPTIONS', 'vary': 'Origin'} : {};
  const json = (obj, status = 200) => new Response(JSON.stringify(obj), {status, headers: {'content-type': 'application/json', 'cache-control': 'no-store', ...cors}});
  if (req.method === 'OPTIONS') return new Response(null, {status: 204, headers: cors});
  const key = (globalThis.Netlify && Netlify.env && Netlify.env.get('GOOGLE_MAPS_KEY')) || process.env.GOOGLE_MAPS_KEY;
  if (!key) return json({error: 'no_key'}, 503);
  const url = new URL(req.url);
  const q = String(url.searchParams.get('q') || '').trim().slice(0, 200);
  if (q.length < 3) return json({error: 'short'}, 400);
  const lat = +url.searchParams.get('lat'), lon = +url.searchParams.get('lon');
  let g = 'https://maps.googleapis.com/maps/api/geocode/json?address=' + encodeURIComponent(q) + '&key=' + encodeURIComponent(key);
  // Lean toward results near the user's last known spot (about 100 km box), without excluding others.
  if (isFinite(lat) && isFinite(lon) && Math.abs(lat) <= 90 && Math.abs(lon) <= 180) g += '&bounds=' + (lat - 1) + ',' + (lon - 1) + '|' + (lat + 1) + ',' + (lon + 1);
  try {
    const r = await fetch(g);
    const j = await r.json();
    if (j.status === 'ZERO_RESULTS') return json({results: []});
    if (j.status !== 'OK') return json({error: 'google_' + String(j.status || 'error').toLowerCase()}, 502);
    const results = (j.results || []).slice(0, 6).map(x => ({lat: x.geometry.location.lat, lon: x.geometry.location.lng, display_name: x.formatted_address}));
    return json({results});
  } catch (e) {
    return json({error: 'network'}, 502);
  }
};
