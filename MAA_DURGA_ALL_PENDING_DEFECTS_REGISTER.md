# MAA DURGA AUTOMOBILE ERP — ALL PENDING DEFECTS & RISKS REGISTER

**Audit Date:** 2026-12-02  
**Status of Phase 3C.16 & 3C.18 Fixes:**
- `DEFECT-AUD-01` (Work Proof cancelled jobs): **RESOLVED & VERIFIED** (Phase 3C.16 & 3C.17).
- `DEFECT-AUD-02` (30-day warranty backend enforcement): **RESOLVED & VERIFIED** (Phase 3C.16).
- `DEFECT-AUD-03` (RTO batch per-vehicle breakdown): **RESOLVED & VERIFIED** in API/DB; **UI BLOCKED** for browser test.
- `DEFECT-3C17-01` (Warranty `Asia/Kolkata` timezone boundary): **RESOLVED & VERIFIED** (Phase 3C.18).

---

## Open Defects, Gaps & Risks

| ID | Severity | Category | File / Endpoint | Description & Recommended Action |
|---|---|---|---|---|
| **RISK-SEC-01** | **P1 (Cloud Demo)** | Security / Auth | `server/middleware/auth.js:2` | Fallback hardcoded JWT secret (`'super_secret_jwt_key_change_me_in_production'`) is used if `process.env.JWT_SECRET` is missing. **Action:** Must set strong `JWT_SECRET` in Vercel Environment Variables before cloud demo deployment. |
| **GAP-TEST-01** | **P2** | Browser UI Verification | `RTOManagement.jsx`, `FinanceManagement.jsx`, `Sales.jsx`, Mobile `320px–1920px` | Automated Chrome DevTools testing is **BLOCKED** (`DevToolsActivePort` not enabled on host). UI flows for RTO batch modal, EMI receipt print preview, bounce modal, and responsive viewports need manual or Chrome-enabled verification. |
| **GAP-OFFLINE-01** | **P2** | Offline / Desktop Packaging | `electron/main.js`, `server/storage/backups` | Latest fixes (Phase 3C.16, 3C.18, Responsive UI) are **not yet packaged** into the Windows `.exe` installer (installer rebuild prohibited during audit). |
| **GAP-VERCEL-01** | **P2** | Cloud Demo Persistence | `server/services/restoreRecoveryService.js:7`, `server/server.js:98` | On Vercel serverless (`process.env.VERCEL`), `/tmp/storage` is ephemeral—in-app disk backups created on Vercel do not persist across cold starts (instant JSON download still works). Local uploaded files on disk are not persisted in Vercel serverless. *(Vehicle/RC images stored as Base64 data URLs in MongoDB DO persist).* |
| **GAP-DEMO-01** | **P2** | Demo Isolation | `server/.env` / Vercel Env | Must ensure Vercel `MONGODB_URI` points strictly to a dedicated **Demo MongoDB Atlas database** (never production), and demo credentials/banner are clearly separated. |
| **PHYS-01** | **P3** | Physical Hardware | Printer / USB / Shop PC | Physical A4/thermal invoice & receipt printing, physical USB backup transfer, and Windows PC cold reboot persistence are **NOT PERFORMED**. |
| **POL-01** | **Policy Pending** | Accounting / Finance | GST, EMI Interest, Penalty, ₹80–90 PUC sample | Requires explicit **Owner / Accountant Sign-Off** before final production handover. |
