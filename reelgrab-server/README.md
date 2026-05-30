# ReelGrab — Safe Proxy Server (No dependencies)

Instagram Reels downloader jisme aapki **RapidAPI key server par chhupi**
rehti hai (browser me kabhi expose nahi hoti), aur video download bhi server
ke through hota hai taaki **CORS** ki problem na aaye.

> ✅ **Koi `npm install` nahi chahiye.** Server sirf Node.js ke built-in
> modules use karta hai. Bas `node server.js` chalao.

```
reelgrab-server/
├── server.js          # Node.js proxy (zero dependencies)
├── package.json
├── .env.example       # ise copy karke .env banao + RapidAPI details daalo
├── .gitignore         # .env ko git se bahar rakhta hai
└── public/
    └── index.html     # front-end (downloader UI)
```

## Setup — 4 steps

### 1. Node.js check karo (18 ya naya hona chahiye)
```bash
node -v
```

### 2. .env file banao
```bash
cp .env.example .env
```
Phir `.env` me apni RapidAPI details bharo:
```
PORT=3000
API_ENDPOINT=https://<API-HOST>/<path>?url=
API_KEY=<aapki-X-RapidAPI-Key>
API_KEY_HEADER=x-rapidapi-key
API_HOST=<API-HOST>            # e.g. instagram-xyz.p.rapidapi.com
API_METHOD=GET
```
> `API_ENDPOINT` aur `API_HOST` aapko RapidAPI ke us API ke **"Endpoints"**
> ya **"Code Snippets"** tab se milenge (wahi URL aur `x-rapidapi-host`).

### 3. Server start karo
```bash
node server.js
```
Console: `✅ ReelGrab server running`

### 4. Browser me kholo
```
http://localhost:3000
```
Reel link paste → **Download** → **Save Video**. Bas! 🎉

## Security
- `.env` kabhi git me commit mat karo (`.gitignore` me already hai).
- Agar key kahin public ho gayi ho, to RapidAPI dashboard se use
  **regenerate** kar lo.

## Deploy (optional)
Render / Railway / Fly.io par chala sakte ho. Wahan Environment Variables me
`.env` waali values daal dena (API_ENDPOINT, API_KEY, API_HOST, etc.).
`.env` file upload mat karna.
