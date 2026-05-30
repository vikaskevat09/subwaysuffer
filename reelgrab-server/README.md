# ReelGrab — Safe Proxy Server

Instagram Reels downloader jisme aapki **API key server par chhupi** rehti hai
(browser me kabhi expose nahi hoti), aur video download bhi server ke through
hota hai taaki **CORS** ki problem na aaye.

```
reelgrab-server/
├── server.js          # Node.js proxy (API key yahan use hoti hai, .env se)
├── package.json       # dependencies (express, dotenv)
├── .env.example       # config template -> ise copy karke .env banayein
├── .gitignore         # .env aur node_modules ko git se bahar rakhta hai
└── public/
    └── index.html     # front-end (downloader UI)
```

## Setup — 5 steps

### 1. Node.js install karein (agar nahi hai)
Node **18 ya usse naya** chahiye. Check:
```bash
node -v
```

### 2. Dependencies install karein
`reelgrab-server` folder ke andar:
```bash
npm install
```

### 3. Apni API key daalein
`.env.example` ko copy karke `.env` banayein:
```bash
cp .env.example .env
```
Phir `.env` me apni details bharein (jo photo me thi). Example (RapidAPI):
```
API_ENDPOINT=https://your-host.p.rapidapi.com/get?url=
API_KEY=YAHAN_APNI_SECRET_KEY
API_KEY_HEADER=x-rapidapi-key
API_HOST=your-host.p.rapidapi.com
API_METHOD=GET
```

> Agar aapki API RapidAPI nahi hai aur sirf ek simple key leti hai, to
> `API_KEY_HEADER=x-api-key` kar dein aur `API_HOST` khaali chhod dein.

### 4. Server start karein
```bash
npm start
```
Console me dikhega: `✅ ReelGrab server running` aur URL.

### 5. Browser me kholein
```
http://localhost:3000
```
Reel link paste karein → **Download** → **Save Video**. Bas! 🎉

## Kaise kaam karta hai
- Browser `/api/reel?url=...` call karta hai → server aapki real API ko
  key ke saath call karta hai → JSON wapas browser ko deta hai.
- Download ke liye browser `/api/download?v=...` call karta hai → server
  video ko stream karke `attachment` header ke saath bhejta hai → direct download.

## Deploy (optional)
Render, Railway, Fly.io ya kisi bhi Node host par chala sakte ho.
Bas wahan Environment Variables me `.env` wali values daal dena
(API_ENDPOINT, API_KEY, etc.) — `.env` file upload mat karna.
