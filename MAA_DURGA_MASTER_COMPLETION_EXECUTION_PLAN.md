# MAA DURGA AUTOMOBILE ERP — MASTER COMPLETION EXECUTION PLAN

**Date:** 2026-12-02  
**Current Status:** All 3 P2 defects (`DEFECT-AUD-01/02/03`) and `DEFECT-3C17-01` (IST Warranty Timezone) are fixed and verified in `maa_durga_automobile_test`. Production DB is untouched.

---

## Priority Execution Roadmap (Awaiting Owner Approval)

| Priority | Phase / Action | Owner | Details |
|---|---|---|---|
| **1** | **Owner/Accountant Policy Sign-Off** | Project Owner | Confirm GST calculation rules, EMI interest/penalty rates, and 30-day warranty terms (`POL-01`). |
| **2** | **Browser UI & Responsive Verification** | QA / Developer | Enable Chrome DevTools or manually test `RTOManagement.jsx` batch modal, EMI receipt print, and `320px–1920px` viewports (`GAP-TEST-01`). |
| **3** | **Prepare Secure Vercel Demo Env** | Developer | Create dedicated Demo MongoDB Atlas DB (`maa_durga_demo`), set strong `JWT_SECRET` + `MONGODB_URI` in Vercel Env Vars (`RISK-SEC-01`, `GAP-DEMO-01`), push latest code to GitHub, and verify Vercel deployment. |
| **4** | **Client Demo & Approval** | Client & Owner | Share Vercel Demo URL + `MAA_DURGA_CLIENT_DEMO_TEST_PLAN.md` with client; collect feedback/approval. |
| **5** | **Rebuild Final Offline `.exe` Installer** | Developer | After client approval, rebuild Electron Windows installer (`GAP-OFFLINE-01`) with all approved fixes. |
| **6** | **Shop PC Installation & Physical Tests** | Developer / Client | Install Local MongoDB + `.exe` on client's Windows PC, run physical printer, USB backup/restore, and offline cold-reboot tests (`PHYS-01`), then complete final handover sign-off. |
