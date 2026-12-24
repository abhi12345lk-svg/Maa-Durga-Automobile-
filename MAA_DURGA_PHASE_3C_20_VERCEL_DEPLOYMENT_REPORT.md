# MAA DURGA AUTOMOBILE ERP — PHASE 3C.20 VERCEL DEPLOYMENT REPORT

**Date:** 2026-12-02  
**Target Vercel URL:** `https://maa-durga-automobile-7mod.vercel.app/`  
**Overall Status:** **PAUSED AT SAFETY GATE (Owner Vercel Login & `maa_durga_demo` Atlas URI Required)**

---

## 1. Pre-Deployment Inspection Results
- **`vercel.json` / `api/index.js`:** Verified (`vite` build -> `client/dist`, `/api/(.*)` -> `/api/index.js`, `maxDuration: 30`, `memory: 1024`).
- **Live Health Check (`GET https://maa-durga-automobile-7mod.vercel.app/api/health`):** Returned `200 OK` (`{"status":"online","database":"connected"}`).
- **JWT Production Hardening (Completed in Source):**
  - Updated `server/middleware/auth.js`, `server/controllers/userController.js`, and `server/routes/api_mongo.js` to use `getJwtSecret()`.
  - Verified: When `NODE_ENV === 'production'` or `VERCEL` is set, missing/weak/default `JWT_SECRET` fails safely (`failedSafely: true`).
- **Frontend Production Build:** `npm --prefix client run build` — **PASS** (`2.20s`, 0 errors).

---

## 2. Why Deployment & Push Stopped (Safety Checks)
1. **Vercel CLI Authentication:** `npx vercel whoami` returned `Logged out.` — cannot verify/set Vercel Environment Variables (`MONGODB_URI`, `JWT_SECRET`, `NODE_ENV=production`) from this machine.
2. **Atlas `maa_durga_demo` URI Unavailable:** `server/.env` contains only local `mongodb://127.0.0.1:27017/maa_durga_automobile`. The cloud Atlas URI for `maa_durga_demo` is not present locally.

---

## 3. Exact Owner Actions Required to Complete Deployment
1. Log in to **Vercel Dashboard** → Project `maa-durga-automobile-7mod` → **Settings → Environment Variables**:
   - Set `MONGODB_URI` to your dedicated **`maa_durga_demo`** MongoDB Atlas connection string (never production).
   - Set `JWT_SECRET` to a strong random 32+ character string.
   - Set `NODE_ENV` = `production`.
2. Clean `maa_durga_demo` (or provide `npx vercel login` + `maa_durga_demo` URI so the cleanup script can run safely).
3. Approve `git push` to `origin/main` and `ayushi/main`, which will trigger Vercel's live deployment.
4. Run the post-deploy live smoke test on `https://maa-durga-automobile-7mod.vercel.app/`.
