# Deploying ZK Auto with Cloudflare

## Read this first: what runs where

| Piece | Where | Why |
|---|---|---|
| **React app** (`client/`) | **Cloudflare Pages** | Static files on Cloudflare's global network. |
| **Express API** (`server/`) | **A Node host** (Render, Railway, Fly.io…) | The API uses Express, Mongoose and long-lived SSE connections. It is a normal Node server, and Cloudflare Workers cannot run it unchanged. |
| **Database** | **MongoDB Atlas** | Already yours. |
| **DNS / HTTPS / CDN** | **Cloudflare** | Optional: put both the site and the API behind your own domain. |

So the deployment is: **Cloudflare hosts the website, a Node host runs the API, and the website calls the API through `VITE_API_URL`.** The steps below use Render for the API because it has a free tier and a simple setup, but any Node host works.

> Product screens and names change over time. If a button below has moved, the Cloudflare docs at <https://developers.cloudflare.com/pages/> are the source of truth.

---

## Part A: Deploy the API (Render)

1. Push the whole project to a **GitHub** repository (the `.gitignore` already excludes `node_modules` and `.env`).
2. In Render: **New → Web Service** → connect the repo.
3. Settings:
   - **Root Directory:** `server`
   - **Build Command:** `npm install && npm run build`
   - **Start Command:** `npm start`
   - **Environment variables:**
     - `MONGODB_URI` = your Atlas connection string
     - `JWT_SECRET` = a new long random string (not the one from local development)
     - `CLIENT_ORIGINS` = your Pages URL(s), comma-separated, e.g. `https://zk-auto.pages.dev,https://www.yourdomain.com` (you'll fill this in after Part B)
     - `NODE_VERSION` = `20`
4. In **Atlas → Network Access**, allow your host to connect. Free hosts use changing IPs, so most people allow `0.0.0.0/0` and rely on a strong database password. If you want to restrict it, use a host plan with static outbound IPs.
5. Deploy, then open `https://<your-service>.onrender.com/api/health`. It should return `{"ok":true}`.
6. **Seed the database from your own computer** (Atlas is shared, so you only do this once). Make sure `server/.env` points to the Atlas database, then run:
   ```bash
   npm run seed
   ```

Free Render services sleep after a period of inactivity, so the first request can take about a minute. A paid instance avoids that.

## Part B: Deploy the React app (Cloudflare Pages)

### Option 1: Git integration (recommended)

1. In the Cloudflare dashboard: **Workers & Pages → Create → Pages → Connect to Git** and choose your repository.
2. Build settings:
   - **Framework preset:** `Vite` (or None)
   - **Root directory:** `client`
   - **Build command:** `npm run build`
   - **Build output directory:** `dist`
3. **Environment variables** (Production, and Preview if you use it):
   - `VITE_API_URL` = `https://<your-service>.onrender.com` (no trailing slash)
   - `NODE_VERSION` = `20`
4. **Save and Deploy.** You'll get a URL like `https://zk-auto.pages.dev`.
5. Go back to Render and set `CLIENT_ORIGINS` to that URL (plus any custom domain), then redeploy the API. Without this the browser will block API calls with a CORS error.

Deep links such as `/cars/123` work on refresh because `client/public/_redirects` sends every path to `index.html`.

### Option 2: Direct upload from your machine (no Git)

```bash
cd client
echo "VITE_API_URL=https://<your-service>.onrender.com" > .env.production
npm install
npm run build
npx wrangler login
npx wrangler pages deploy dist --project-name zk-auto
```

`VITE_API_URL` is baked in at **build time**, so rebuild whenever it changes.

### Option 3: Workers static assets (what Cloudflare's current React guide uses)

Cloudflare's current React + Vite guide deploys the built site as a Worker with static assets, and Pages projects still work. If the dashboard offers only the Workers flow, or you are starting fresh, use this option with the included `client/wrangler.jsonc`.

From your machine:

```bash
cd client
echo "VITE_API_URL=https://<your-service>.onrender.com" > .env.production
npm install
npm run build
npx wrangler login
npx wrangler deploy
```

With Git integration instead: **Workers & Pages → Create → Import a repository**, set the **root directory** to `client`, **build command** `npm run build`, **deploy command** `npx wrangler deploy`, and add `VITE_API_URL` as a **build variable**.

The `single-page-application` setting in `wrangler.jsonc` makes deep links such as `/cars/123` work on refresh (it replaces the `_redirects` file). Your site URL will look like `https://zk-auto-web.<your-subdomain>.workers.dev`; use that value in the API's `CLIENT_ORIGINS`.

## Part C: Custom domain (optional)

1. Add your domain to Cloudflare (**Add a site**) and switch your registrar's nameservers to the ones Cloudflare gives you.
2. **Pages project → Custom domains → Set up a domain** → e.g. `www.yourdomain.com`. Cloudflare creates the DNS record and certificate.
3. For the API, add a custom domain in Render (e.g. `api.yourdomain.com`), then in Cloudflare **DNS** add the `CNAME` Render tells you.
4. Update the settings that depend on the domains:
   - Pages env `VITE_API_URL` = `https://api.yourdomain.com` → redeploy
   - Render env `CLIENT_ORIGINS` = `https://www.yourdomain.com`

**Real-time feed through Cloudflare's proxy:** the live feed uses Server-Sent Events. The API sends a heartbeat every 25 seconds so idle streams aren't closed, and the browser reconnects automatically if one drops. If live updates seem delayed behind the orange-cloud proxy, set the `api` DNS record to **DNS only** (grey cloud) to test.

## Part D: Production checklist

- [ ] `JWT_SECRET` is new, long and random; `.env` files are not committed.
- [ ] `CLIENT_ORIGINS` lists only your real site URLs.
- [ ] The demo password `Password123!` is removed or changed (run the seed only on a private/demo database, or delete the seeded users).
- [ ] Atlas: use a database user limited to the `zk_auto` database; turn on Atlas backups for anything beyond a demo.
- [ ] Consider rate limiting on `/api/auth/*`.
- [ ] Browsers only share location on **HTTPS**. Pages gives you HTTPS automatically, so the weather badge will use the visitor's real location.

## Troubleshooting

| Symptom | Fix |
|---|---|
| Browser console: **CORS** error | `CLIENT_ORIGINS` on the API doesn't exactly match the site's origin (scheme + host, no trailing slash). Fix and redeploy the API. |
| Site loads but every API call fails or returns HTML | `VITE_API_URL` is missing or wrong at **build time**. Set it and redeploy the Pages project. |
| Refreshing `/cars/…` gives 404 | `client/public/_redirects` wasn't deployed (check the build output folder is `dist`), or use Option 3's SPA setting. |
| API returns 500 / won't start | Check the Render logs. Usually `MONGODB_URI` is wrong or Atlas Network Access blocks the host. |
| First load is very slow | Free API instances sleep when idle. |
| Live feed never connects | Confirm `https://<api>/api/health` works, and that you're signed in. The dot in the yellow ticker is green when connected. |

## Alternative: keep the API on your own machine

For demos you can expose a local API without any hosting using a Cloudflare Tunnel:

```bash
cloudflared tunnel --url http://localhost:4000
```

It prints a temporary `https://….trycloudflare.com` address. Use that as `VITE_API_URL` and in `CLIENT_ORIGINS`. The URL changes each run and the tunnel stops when your computer sleeps, so this is for testing only.
