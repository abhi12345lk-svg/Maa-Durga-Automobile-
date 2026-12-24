# MAA DURGA AUTOMOBILE ERP — VERCEL DEPLOYMENT READINESS REPORT

**Audit Date:** 2026-12-02  
**Mode:** Source Inspection Only (Nothing deployed).

---

## 1. Architecture Compatibility Assessment (Source-Verified)

| Component | Source Evidence | Vercel Compatible? | Notes & Requirements |
|---|---|---|---|
| **Frontend (`client/`)** | `vercel.json` (`vite`, `outputDirectory: "client/dist"`), `client/src/api/index.js` (`API_BASE = import.meta.env.VITE_API_URL || '/api'`) | **YES** | Builds cleanly (`npm --prefix client run build`, `2.17s`). |
| **Express API (`api/index.js` -> `server/server.js`)** | `vercel.json` routes `/api/(.*)` to `/api/index.js`; `server/server.js:11,148,165` checks `process.env.VERCEL`, skips `app.listen()`, and exports `app`. | **YES (Already Adapted)** | `maxDuration: 30`, `memory: 1024` configured in `vercel.json`. |
| **Persistent Processes / WebSockets / Cron** | Inspected `server/server.js` — no WebSockets (`socket.io`), no background cron workers required for core API. | **YES** | Stateless HTTP REST API works on serverless. |
| **MongoDB Configuration** | `server/config/db.js:15-16`: `isServerless = Boolean(process.env.VERCEL || process.env.AWS_LAMBDA_FUNCTION_NAME)`; requires `process.env.MONGODB_URI` when serverless. | **YES (Requires Env Var)** | Must point `MONGODB_URI` to a **dedicated Demo MongoDB Atlas cluster/DB** with Network Access `0.0.0.0/0` (or Vercel IPs). |
| **File Uploads & Local Filesystem** | `Purchases.jsx` stores vehicle/RC images as Base64 in MongoDB; `server.js:98` skips `uploads/` mkdir on Vercel; `restoreRecoveryService.js:7` uses `/tmp/storage`. | **PARTIAL** | Base64 vehicle/RC photos persist in MongoDB Atlas. Local disk backups in `/tmp/storage` are ephemeral on Vercel (use Instant JSON Download for demo export). |
| **Offline Electron Independence** | `electron/main.js` spawns `server/server.js` locally (`127.0.0.1:5000`) without `VERCEL` env, connecting to `127.0.0.1:27017/maa_durga_automobile`. | **100% INDEPENDENT** | Vercel deployment has zero impact on offline Electron desktop operation. |

---

## 2. Required Vercel Environment Variables (Server-Side Only — Never in `VITE_*`)
- `MONGODB_URI` = Dedicated Demo MongoDB Atlas URI (separate DB name, e.g., `maa_durga_demo`).
- `JWT_SECRET` = Strong random secret (replaces fallback dev secret in `server/middleware/auth.js:2`).
- `NODE_ENV` = `production`.
- *(Optional)* `VITE_API_URL` = Leave unset if frontend & `/api` share the same Vercel domain.

## 3. Demo Database Isolation & Safe Reset
- **Isolation:** Vercel `MONGODB_URI` must use a dedicated demo database (`maa_durga_demo`), completely separate from any production Atlas or local `maa_durga_automobile` database.
- **Safe Reset:** Demo resets should only target `maa_durga_demo` (keeping `users` & `appsettings` intact).
