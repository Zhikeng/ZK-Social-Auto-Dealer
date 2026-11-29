# ZK Auto: car buying meets social feed

A full-stack app built on your ZK Auto Dealer database.

- **Cars**: search the lot, filter, buy a car, save favorites.
- **Parts**: search the parts counter, fill a cart, place an order (stock updates atomically).
- **Social feed**: share driving experiences, check-ins, photos and recommendations. Follow friends and watch their purchases arrive **in real time**.
- **Reviews**: rate and comment on cars and parts; comment on posts.
- **Profiles**: favorite cars, past purchases, experience posts, followers.
- **Local weather**: live conditions from the Open-Meteo API (no API key), with a driving tip.

**Stack:** React 18 + TypeScript + Vite (client) · Node + Express + TypeScript (API) · MongoDB Atlas via Mongoose · Server-Sent Events for real time.

---

## 1. Prerequisites

| Tool | Version | Check |
|---|---|---|
| Node.js | 20 or newer | `node -v` |
| npm | 10 or newer (ships with Node) | `npm -v` |
| Visual Studio Code | any recent | |
| MongoDB Atlas account | free tier is fine | |

Optional VS Code extensions: *ESLint*, *MongoDB for VS Code* (lets you browse your collections), *Thunder Client* (test the API).

## 2. Set up MongoDB Atlas

1. In Atlas, create a free **cluster** (M0) if you don't have one.
2. **Database Access** → *Add New Database User* → username + password (**avoid special characters like `@ : /` in the password**, or URL-encode them). Give it *Read and write to any database*.
3. **Network Access** → *Add IP Address* → *Add Current IP Address*. (For a quick test you can use `0.0.0.0/0`, but remove it afterwards.)
4. **Database** → *Connect* → *Drivers* → copy the connection string. It looks like  
   `mongodb+srv://myuser:mypassword@cluster0.abcde.mongodb.net/?retryWrites=true&w=majority`  
   Add the database name `zk_auto` before the `?`:  
   `mongodb+srv://myuser:mypassword@cluster0.abcde.mongodb.net/zk_auto?retryWrites=true&w=majority`

## 3. Open the project in VS Code

```bash
cd zk-auto-social
code .
```

Open the integrated terminal (**Terminal → New Terminal**).

## 4. Configure environment variables

```bash
cp server/.env.example server/.env       # Windows PowerShell: copy server\.env.example server\.env
```

Edit `server/.env`:

```
MONGODB_URI=<your connection string from step 2>
JWT_SECRET=<any long random string>      # e.g. run: node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
PORT=4000
CLIENT_ORIGINS=http://localhost:5173
```

The client needs no `.env` for local development (Vite proxies `/api` to port 4000).

## 5. Install dependencies

```bash
npm run install:all
```

This installs the root tooling, `server/` and `client/`.

## 6. Load your SQL data into MongoDB

```bash
npm run seed
```

You should see `Done: 20 customers, 12 reps, 44 cars, 15 parts, 16 sales, 5 services.`

The seed script wipes the app's collections first, so it's safe to re-run whenever you want a clean slate.

**Demo login for every seeded customer:** their email from your SQL data plus the password `Password123!`  
For example: `alan.s@gmail.com` / `Password123!`

## 7. Run the app

```bash
npm run dev
```

- Web app: <http://localhost:5173>
- API health check: <http://localhost:4000/api/health>

### Try the real-time feed (two browsers)

1. Window A: sign in as `alan.s@gmail.com`.
2. Window B (a private/incognito window): sign in as `bob.d@yahoo.com`.
3. Alan already follows Bob in the seed data. In window B (Bob), open **Cars**, pick an available car, click **Buy this car**, then **Confirm purchase**.
4. In window A, the purchase appears at the top of the feed without a refresh, and the yellow "Just sold" ticker updates.

### Weather

The header shows live weather. Allow location access in your browser for local conditions. If you decline, it falls back to Boston. Click the badge for details and a driving tip.

## 8. Project layout

```
zk-auto-social/
├─ client/                  React + TypeScript (Vite)
│  ├─ src/pages/            Feed, Cars, CarDetail, Parts, People, Profile, Login
│  ├─ src/components/       PostCard, Reviews, WeatherBadge, CarCard, Layout
│  └─ src/lib/              api helper, auth + live (SSE) providers, weather
├─ server/                  Express + Mongoose API
│  └─ src/
│     ├─ models/index.ts    All MongoDB collections (converted from your SQL)
│     ├─ routes/            auth, cars, parts, posts, reviews, users
│     ├─ events.ts          Server-Sent Events hub (real-time)
│     └─ seed/              seed.ts + JSON converted from your Insert scripts
├─ tools/sql_to_json.py     Re-generates the seed JSON from your SQL files
├─ docs/MONGODB_SCHEMA.md   SQL → MongoDB mapping and design decisions
└─ DEPLOY_CLOUDFLARE.md     Deployment guide
```

## 9. API summary

| Method & path | Auth | Purpose |
|---|---|---|
| `POST /api/auth/register`, `/login`; `GET /api/auth/me` | – / yes | Accounts |
| `GET /api/cars` (`q, make, condition, engine, status, maxPrice, sort`) | no | Search the lot |
| `GET /api/cars/:id` | no | Car + service history |
| `POST /api/cars/:id/purchase` | yes | Buy a car (atomic; creates `sales` doc and feed post) |
| `GET /api/parts`, `GET /api/parts/:id` | no | Search parts |
| `POST /api/parts/order` | yes | Buy parts (atomic stock decrement) |
| `GET/POST /api/reviews` | read: no | Car and part reviews |
| `GET/POST /api/posts`, `POST /api/posts/:id/like`, `GET/POST /api/posts/:id/comments` | yes | Social feed |
| `GET /api/users`, `GET /api/users/:id`, `POST/DELETE /api/users/:id/follow`, `POST /api/users/me/favorites` | yes | Profiles, follows, favorites |
| `GET /api/events?token=…` | yes | Real-time stream (SSE) |

## 10. Troubleshooting

| Symptom | Fix |
|---|---|
| `Missing environment variable MONGODB_URI` | `server/.env` is missing or misnamed. Copy it from `.env.example`. |
| `MongooseServerSelectionError` / timeout | Your IP isn't in Atlas **Network Access**, or the connection string is wrong. |
| `bad auth` | Wrong database username or password. Special characters in the password must be URL-encoded. |
| Login says "Email or password is incorrect" | Run `npm run seed` first, then use `Password123!`. |
| Port 4000 or 5173 already in use | Change `PORT` in `server/.env` and the proxy target in `client/vite.config.ts`, or stop the other process. |
| Feed doesn't update live | Make sure the API is running and you're signed in. The dot in the yellow ticker turns green when the stream is connected. |
| Weather says "unavailable" | Check your internet connection. The Open-Meteo and BigDataCloud requests are made from the browser. |
| TypeScript errors after upgrading packages | Run `npm run typecheck` inside `server/` and `client/` to see them in one list. |

## 11. Notes and next steps

- Photos are shared as **image links** (URLs). Uploading image files would need object storage such as Cloudflare R2; see the deployment guide.
- Passwords are hashed with bcrypt, and sessions use a 7-day JWT stored in `localStorage`. For production, consider HTTP-only cookies and rate limiting on `/api/auth`.
- Buying a car assigns an active sales rep at random so the original `sales.rep_id` relationship is preserved.
- The `Insert Sample Data` customers have no passwords in your SQL, so the seed gives them all the same demo password. Delete or change it before making the database public.

Ready to deploy? See [`DEPLOY_CLOUDFLARE.md`](./DEPLOY_CLOUDFLARE.md).
