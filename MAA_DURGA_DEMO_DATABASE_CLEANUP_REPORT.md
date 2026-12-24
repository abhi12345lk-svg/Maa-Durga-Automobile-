# MAA DURGA AUTOMOBILE ERP — DEMO DATABASE CLEANUP REPORT

**Date:** 2026-12-02  
**Target Demo Database:** `maa_durga_demo` (MongoDB Atlas)  
**Status:** **NOT EXECUTED — BLOCKED ON SAFETY CHECK (Atlas `maa_durga_demo` URI Unavailable Locally)**

---

## 1. Database Identity & Isolation Check
- **Local `server/.env`:** Confirmed pointing to `mongodb://127.0.0.1:27017/maa_durga_automobile` (local offline DB — **NOT touched**).
- **Local Isolated Test DB:** `mongodb://127.0.0.1:27017/maa_durga_automobile_test` (isolated test DB).
- **Cloud Demo DB (`maa_durga_demo`):** Connection string resides in Vercel Project Environment Variables (`Logged out` in Vercel CLI). Per Safety Rule 1 (*"If database identity cannot be confirmed, STOP"*), no cleanup was attempted against any unknown Atlas URI.

## 2. Before / After Collection Counts (`maa_durga_demo`)
- **Before:** `NOT INSPECTED` (Atlas URI unavailable locally).
- **After:** `NOT EXECUTED` (Awaiting Owner Atlas `maa_durga_demo` URI or `vercel env pull` after `vercel login`).

## 3. Safe Cleanup Procedure (Ready Once `maa_durga_demo` URI is Verified)
- Verify `mongoose.connection.name === 'maa_durga_demo'`.
- Delete all documents from transaction collections (`vehiclepurchases`, `vehicles`, `vehiclerepairs`, `parts`, `vehiclesales`, `payments`, `expenses`, `customers`, `ledgerentries`, `ownershiptransfers`, `rtorecords`, `rtoagentpayouts`, `financeaccounts`, `loanrecords`, `activitylogs`).
- Preserve `users` (demo accounts) and `appsettings` (showroom config & indexes).
