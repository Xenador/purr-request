# Deploying DayOne

**Shape:** one always-on **Render** web service (Singapore) runs the API _and_ serves the built web app from the same origin, plus a free **MongoDB Atlas M0** cluster (Mumbai). One origin means a first-party cookie, no CORS, and SSE works without a proxy (architecture.md §1). Wallpapers and sounds ship inside the web build.

| Piece     | Service                                                    | Cost          |
| --------- | ---------------------------------------------------------- | ------------- |
| Database  | MongoDB Atlas **M0** (AWS Mumbai, `ap-south-1`)            | Free (512 MB) |
| API + web | Render web service, **Free** (sleeps when idle), Singapore | Free          |

> We run on Render's **Free** plan for now (D-033). It sleeps after 15 min idle, and the first login after that takes 30–60 s, which misses the 1 s login budget. To remove the wait, switch the service to **Starter** (always on, ~US$7/month) in the Render dashboard, or set `plan: starter` in `render.yaml`. No code changes are needed.

---

## 1. MongoDB Atlas (free M0)

1. Sign up at **cloud.mongodb.com** and create a project (e.g. `dayone`).
2. **Create a cluster → M0 (Free)** · Provider **AWS** · Region **Mumbai (ap-south-1)** · Name `purr`.
3. **Database Access → Add New Database User**
   - Authentication: Password · Username `purr-app` · **Autogenerate a strong password** (copy it).
   - Privileges: **Read and write to any database**.
4. **Network Access → Add IP Address**
   - Render's outbound IPs change, so add **`0.0.0.0/0`** (Allow access from anywhere). The strong password protects it.
   - Also add **your current IP**, so you can run the seed from your PC (step 4).
5. **Connect → Drivers → Node.js** and copy the connection string. Add the database name `purr` before the `?`:
   ```
   mongodb+srv://purr-app:<password>@purr.xxxxx.mongodb.net/purr?retryWrites=true&w=majority&appName=purr
   ```
   If the password contains `@ : / ? # [ ]` or `%`, URL-encode it (or regenerate one without them).

## 2. Push the code to GitHub

Render deploys from a Git repo. Commit the project and push it to a **private** GitHub repo (`.env`, `wallpapers-src/` and `apps/api/.data/` are git-ignored, so no secrets or local data are pushed).

## 3. Render

1. Sign up at **render.com** and connect your GitHub account.
2. **New → Blueprint** → pick the repo. Render reads [`render.yaml`](../render.yaml) and proposes the `purr-request` service.
3. When asked for **`MONGODB_URI`**, paste the Atlas string from step 1.5. Leave everything else as is: `JWT_SECRET` is generated for you, and `VITE_ENABLE_DEV_TOOLS` is `false`.
4. **Apply**. The first build takes ~5 minutes: install → build shared, API and web → start.
5. Open **`https://purr-request.onrender.com/api/health`**. It should show `{"ok":true,"db":true}`.

If you'd rather click through manually (**New → Web Service**), use the same values as `render.yaml`:

- **Region:** Singapore. **Instance type:** Free (or Starter to avoid the sleep).
- **Build command:** `corepack enable && NODE_ENV=development pnpm install --frozen-lockfile && pnpm build`
- **Start command:** `node apps/api/dist/server.js`
- **Health check path:** `/api/health`
- **Environment variables:** as listed in `render.yaml`.

## 4. Create the two accounts in the production database

Run the seed **from your PC** against Atlas. Real names, usernames, passwords and themes come from your local `.env`:

```powershell
# PowerShell, in the project folder
$env:MONGODB_URI = "mongodb+srv://purr-app:<password>@purr.xxxxx.mongodb.net/purr?retryWrites=true&w=majority&appName=purr"
pnpm seed:users
Remove-Item Env:MONGODB_URI
```

It should print `created bhuvii …` / `created ram …`. Re-run it any time you change names, passwords or themes in `.env`; it updates (or renames) the same two accounts.

## 5. Use it

Open **`https://purr-request.onrender.com`** on both phones and laptops, pick your cat, and log in. On a phone you can **Add to Home Screen** for an app-like icon.

---

## After deploying

- **Password hashing speed:** run `pnpm --filter @purr/api argon2:bench` in the Render **Shell** tab. The target is 50–100 ms. If it's slower, set `ARGON2_MEMORY_KIB` / `ARGON2_TIME_COST` env vars and record them in status.md. New values only apply to newly seeded passwords, so re-run `pnpm seed:users`.
- **Custom domain (later):** Render → Settings → Custom Domains. Nothing in the app needs changing.
- **Log everyone out:** change `JWT_SECRET` in Render and redeploy.
- **Updates:** every push to the default branch redeploys automatically (`autoDeploy: true`).
- **Backups:** M0 has no automated backups. Use Atlas **Data → Export**, or upgrade to M10+, if tasks matter long-term.
- **Limits:** M0 gives 512 MB storage and shared CPU, plenty for two people's tasks.

## Troubleshooting

| Symptom                                                                             | Fix                                                                                                   |
| ----------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------- |
| `/api/health` shows `"db":false` or the deploy log says `MongoServerSelectionError` | Atlas Network Access must include `0.0.0.0/0`. Check the user/password in `MONGODB_URI` (URL-encoded) |
| `Invalid environment: MONGODB_URI: required in production`                          | Set `MONGODB_URI` in Render → Environment                                                             |
| Login page shows no cats                                                            | The seed hasn't been run against Atlas (step 4)                                                       |
| `pnpm: command not found` during build                                              | Keep `corepack enable &&` at the start of the build command                                           |
| Build fails on `argon2`                                                             | Make sure `NODE_VERSION` is `22.22.2` (Node ≥ 22.12)                                                  |
| First login after a while takes ~1 min                                              | You're on Render's Free plan (it sleeps). Switch to Starter                                           |
