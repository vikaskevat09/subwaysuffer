/* =========================================================================
   ReelGrab — Safe Proxy Server
   -------------------------------------------------------------------------
   Yeh server 3 kaam karta hai:
     1. Front-end (public/index.html) ko serve karta hai.
     2. /api/reel   -> aapki real Instagram API ko call karta hai aur
                       API KEY ko .env me chhupa kar rakhta hai (browser me
                       kabhi expose nahi hoti).
     3. /api/download -> video ko server ke through stream karke download
                       karwata hai, taaki Instagram CDN ki CORS problem na ho.

   Saari secret settings .env file me hain (.env.example dekhein).
   ========================================================================= */

'use strict';

const path = require('path');
const express = require('express');
require('dotenv').config();

const { Readable } = require('stream');

const app = express();
const PORT = process.env.PORT || 3000;

/* ---------- Config (server-side only, never sent to browser) ---------- */
const API_ENDPOINT   = process.env.API_ENDPOINT || '';      // e.g. https://host.p.rapidapi.com/get?url=
const API_KEY        = process.env.API_KEY || '';           // your secret key
const API_KEY_HEADER = process.env.API_KEY_HEADER || 'x-rapidapi-key';
const API_HOST       = process.env.API_HOST || '';          // RapidAPI host (optional)
const API_METHOD     = (process.env.API_METHOD || 'GET').toUpperCase();

/* Instagram URL validation */
const IG_RE = /^https?:\/\/(www\.)?(instagram\.com|instagr\.am)\/(reel|reels|p|tv)\/[\w-]+/i;

/* Make sure this Node version has fetch (Node 18+) */
if (typeof fetch !== 'function') {
  console.error('\n❌ Your Node.js is too old. Please use Node 18 or newer (run: node -v)\n');
  process.exit(1);
}

/* ---------- Serve the front-end ---------- */
app.use(express.static(path.join(__dirname, 'public')));

/* =========================================================================
   1) REEL INFO PROXY
   GET /api/reel?url=https://www.instagram.com/reel/XXXX/
   ========================================================================= */
app.get('/api/reel', async (req, res) => {
  const url = (req.query.url || '').toString().trim();

  if (!url) {
    return res.status(400).json({ success: false, message: 'Missing ?url parameter' });
  }
  if (!IG_RE.test(url)) {
    return res.status(400).json({ success: false, message: 'Invalid Instagram URL' });
  }
  if (!API_ENDPOINT || !API_KEY) {
    return res.status(500).json({
      success: false,
      message: 'Server not configured. Set API_ENDPOINT and API_KEY in the .env file.'
    });
  }

  try {
    const headers = { [API_KEY_HEADER]: API_KEY, 'Accept': 'application/json' };
    if (API_HOST) headers['x-rapidapi-host'] = API_HOST;

    let apiRes;

    if (API_METHOD === 'POST') {
      headers['Content-Type'] = 'application/json';
      apiRes = await fetch(API_ENDPOINT, {
        method: 'POST',
        headers,
        body: JSON.stringify({ url })
      });
    } else {
      // GET: support either a "{url}" placeholder or simple append
      const fullUrl = API_ENDPOINT.includes('{url}')
        ? API_ENDPOINT.replace('{url}', encodeURIComponent(url))
        : API_ENDPOINT + encodeURIComponent(url);
      apiRes = await fetch(fullUrl, { method: 'GET', headers });
    }

    const bodyText = await apiRes.text();

    // Pass the upstream response straight through to the browser.
    res.status(apiRes.status);
    res.type('application/json').send(bodyText);
  } catch (err) {
    console.error('[/api/reel] error:', err.message);
    res.status(502).json({ success: false, message: 'Upstream API error: ' + err.message });
  }
});

/* =========================================================================
   2) VIDEO DOWNLOAD PROXY
   GET /api/download?v=<videoUrl>&name=<shortcode>
   -> streams the mp4 back with an "attachment" header (forces a download)
   ========================================================================= */
app.get('/api/download', async (req, res) => {
  const videoUrl = (req.query.v || '').toString();
  const name = (req.query.name || 'reel').toString().replace(/[^\w-]/g, '');

  if (!videoUrl) {
    return res.status(400).send('Missing ?v parameter');
  }
  // Only allow Facebook/Instagram CDN hosts (basic safety against open proxying)
  let host = '';
  try { host = new URL(videoUrl).hostname; } catch (e) {
    return res.status(400).send('Invalid video URL');
  }
  if (!/(fbcdn\.net|cdninstagram\.com|instagram\.com)$/i.test(host)) {
    return res.status(400).send('Only Instagram/Facebook CDN URLs are allowed');
  }

  try {
    const upstream = await fetch(videoUrl);
    if (!upstream.ok || !upstream.body) {
      return res.status(502).send('Upstream returned ' + upstream.status);
    }

    res.setHeader('Content-Type', upstream.headers.get('content-type') || 'video/mp4');
    const len = upstream.headers.get('content-length');
    if (len) res.setHeader('Content-Length', len);
    res.setHeader('Content-Disposition', `attachment; filename="reelgrab_${name}.mp4"`);

    // Stream the web ReadableStream -> Node response
    Readable.fromWeb(upstream.body).pipe(res);
  } catch (err) {
    console.error('[/api/download] error:', err.message);
    res.status(502).send('Download proxy error: ' + err.message);
  }
});

/* ---------- Health check ---------- */
app.get('/api/health', (req, res) => {
  res.json({
    ok: true,
    configured: Boolean(API_ENDPOINT && API_KEY),
    method: API_METHOD
  });
});

/* ---------- Start ---------- */
app.listen(PORT, () => {
  console.log('\n  ✅ ReelGrab server running');
  console.log('  🌐 Open:  http://localhost:' + PORT);
  if (!API_ENDPOINT || !API_KEY) {
    console.log('  ⚠️  API not configured yet — set API_ENDPOINT & API_KEY in .env\n');
  } else {
    console.log('  🔑 API configured (' + API_METHOD + ')\n');
  }
});
