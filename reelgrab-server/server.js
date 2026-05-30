/* =========================================================================
   ReelGrab — Safe Proxy Server  (ZERO dependencies)
   -------------------------------------------------------------------------
   Yeh server SIRF Node.js ke built-in modules use karta hai.
   Koi "npm install" ki zaroorat NAHI hai. Bas:

        node server.js

   Kaam:
     1. public/index.html (front-end) serve karta hai
     2. /api/reel       -> aapki API ko key ke saath call karta hai (.env se)
     3. /api/download   -> video ko stream karke download karwata hai (no CORS)

   Node 18+ chahiye (built-in fetch ke liye). Check:  node -v
   ========================================================================= */

'use strict';

const http = require('http');
const fs = require('fs');
const path = require('path');
const { Readable } = require('stream');

/* ---------- chhota .env loader (bina dotenv ke) ---------- */
function loadEnv() {
  const file = path.join(__dirname, '.env');
  if (!fs.existsSync(file)) return;
  for (const raw of fs.readFileSync(file, 'utf8').split('\n')) {
    const line = raw.trim();
    if (!line || line.startsWith('#')) continue;
    const i = line.indexOf('=');
    if (i === -1) continue;
    const key = line.slice(0, i).trim();
    let val = line.slice(i + 1).trim().replace(/^["']|["']$/g, '');
    if (!(key in process.env)) process.env[key] = val;
  }
}
loadEnv();

const PORT           = process.env.PORT || 3000;
const API_ENDPOINT   = process.env.API_ENDPOINT || '';
const API_KEY        = process.env.API_KEY || '';
const API_KEY_HEADER = process.env.API_KEY_HEADER || 'x-rapidapi-key';
const API_HOST       = process.env.API_HOST || '';
const API_METHOD     = (process.env.API_METHOD || 'GET').toUpperCase();

const IG_RE = /^https?:\/\/(www\.)?(instagram\.com|instagr\.am)\/(reel|reels|p|tv)\/[\w-]+/i;

if (typeof fetch !== 'function') {
  console.error('\n  ❌ Aapka Node.js purana hai. Node 18 ya naya use karein (node -v).\n');
  process.exit(1);
}

/* ---------- static file helper ---------- */
const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript', '.css': 'text/css',
  '.svg': 'image/svg+xml', '.png': 'image/png',
  '.jpg': 'image/jpeg', '.ico': 'image/x-icon',
  '.json': 'application/json'
};

function sendJson(res, status, obj) {
  const body = JSON.stringify(obj);
  res.writeHead(status, { 'Content-Type': 'application/json' });
  res.end(body);
}

function serveStatic(req, res, pathname) {
  let rel = pathname === '/' ? '/index.html' : pathname;
  const filePath = path.join(__dirname, 'public', path.normalize(rel).replace(/^(\.\.[/\\])+/, ''));
  fs.readFile(filePath, (err, data) => {
    if (err) {
      res.writeHead(404, { 'Content-Type': 'text/plain' });
      res.end('404 Not Found');
      return;
    }
    res.writeHead(200, { 'Content-Type': MIME[path.extname(filePath)] || 'application/octet-stream' });
    res.end(data);
  });
}

/* ---------- 1) REEL INFO PROXY ---------- */
async function handleReel(res, url) {
  if (!url) return sendJson(res, 400, { success: false, message: 'Missing ?url parameter' });
  if (!IG_RE.test(url)) return sendJson(res, 400, { success: false, message: 'Invalid Instagram URL' });
  if (!API_ENDPOINT || !API_KEY)
    return sendJson(res, 500, { success: false, message: 'Server not configured. Set API_ENDPOINT and API_KEY in .env' });

  try {
    const headers = { [API_KEY_HEADER]: API_KEY, 'Accept': 'application/json' };
    if (API_HOST) headers['x-rapidapi-host'] = API_HOST;

    let apiRes;
    if (API_METHOD === 'POST') {
      headers['Content-Type'] = 'application/json';
      apiRes = await fetch(API_ENDPOINT, { method: 'POST', headers, body: JSON.stringify({ url }) });
    } else {
      const fullUrl = API_ENDPOINT.includes('{url}')
        ? API_ENDPOINT.replace('{url}', encodeURIComponent(url))
        : API_ENDPOINT + encodeURIComponent(url);
      apiRes = await fetch(fullUrl, { method: 'GET', headers });
    }

    const bodyText = await apiRes.text();
    res.writeHead(apiRes.status, { 'Content-Type': 'application/json' });
    res.end(bodyText);
  } catch (err) {
    console.error('[/api/reel]', err.message);
    sendJson(res, 502, { success: false, message: 'Upstream API error: ' + err.message });
  }
}

/* ---------- 2) VIDEO DOWNLOAD PROXY ---------- */
async function handleDownload(res, videoUrl, name) {
  if (!videoUrl) { res.writeHead(400); return res.end('Missing ?v parameter'); }

  let host = '';
  try { host = new URL(videoUrl).hostname; } catch (e) { res.writeHead(400); return res.end('Invalid video URL'); }
  if (!/(fbcdn\.net|cdninstagram\.com|instagram\.com)$/i.test(host)) {
    res.writeHead(400); return res.end('Only Instagram/Facebook CDN URLs are allowed');
  }

  const safeName = (name || 'reel').replace(/[^\w-]/g, '');
  try {
    const upstream = await fetch(videoUrl);
    if (!upstream.ok || !upstream.body) { res.writeHead(502); return res.end('Upstream returned ' + upstream.status); }

    const headers = {
      'Content-Type': upstream.headers.get('content-type') || 'video/mp4',
      'Content-Disposition': `attachment; filename="reelgrab_${safeName}.mp4"`
    };
    const len = upstream.headers.get('content-length');
    if (len) headers['Content-Length'] = len;

    res.writeHead(200, headers);
    Readable.fromWeb(upstream.body).pipe(res);
  } catch (err) {
    console.error('[/api/download]', err.message);
    res.writeHead(502); res.end('Download proxy error: ' + err.message);
  }
}

/* ---------- router ---------- */
const server = http.createServer((req, res) => {
  const u = new URL(req.url, 'http://localhost');
  const pathname = u.pathname;

  if (pathname === '/api/reel') {
    return handleReel(res, (u.searchParams.get('url') || '').trim());
  }
  if (pathname === '/api/download') {
    return handleDownload(res, u.searchParams.get('v') || '', u.searchParams.get('name') || 'reel');
  }
  if (pathname === '/api/health') {
    return sendJson(res, 200, { ok: true, configured: Boolean(API_ENDPOINT && API_KEY), method: API_METHOD });
  }
  // everything else -> static files
  serveStatic(req, res, pathname);
});

server.listen(PORT, () => {
  console.log('\n  ✅ ReelGrab server running  (no dependencies needed)');
  console.log('  🌐 Open:  http://localhost:' + PORT);
  console.log(API_ENDPOINT && API_KEY ? '  🔑 API configured (' + API_METHOD + ')\n' : '  ⚠️  Set API_ENDPOINT & API_KEY in .env\n');
});
