# MAA DURGA AUTOMOBILE ERP — PHASE 3C.18 WARRANTY TIMEZONE FIX REPORT

**Date:** 2026-12-02  
**Defect Fixed:** `DEFECT-3C17-01` (P2) — Warranty eligibility UTC vs `Asia/Kolkata` timezone boundary mismatch.  
**Database Isolation:** Tested exclusively against `mongodb://127.0.0.1:27017/maa_durga_automobile_test`. Production DB `maa_durga_automobile` was **never read or modified**.

---

## 1. Root Cause
`recordWarrantyClaim` and `getVehicleWorkProof` in `server/controllers/salesController.js` previously normalized dates using `getUTCFullYear()/getUTCMonth()/getUTCDate()`. Because India Standard Time (`Asia/Kolkata`, `+05:30`) is 5 hours 30 minutes ahead of UTC, an early-morning Day 31 complaint (`T00:05:00+05:30`) converted to `T18:35:00Z` on Day 30 in UTC and was mistakenly accepted as eligible.

---

## 2. Exact Changed File
- `server/controllers/salesController.js` (`toShowroomCalendarDayMs` helper, `recordWarrantyClaim`, and `getVehicleWorkProof`)

---

## 3. Exact Timezone / Date Calculation Approach
1. Added `toShowroomCalendarDayMs(input)` using `SHOWROOM_TIMEZONE = 'Asia/Kolkata'`.
2. Date-only strings (`YYYY-MM-DD`, such as `saleDate`) are validated as exact calendar dates and mapped directly to `Date.UTC(y, m - 1, d)` without UTC shift.
3. Timestamps with time/offset (or `new Date()` when `complaintDate` is omitted) are formatted into `'YYYY-MM-DD'` in `Asia/Kolkata` via `Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit', day: '2-digit' })` before converting to `Date.UTC(y, m - 1, d)`.
4. Elapsed days are computed as `Math.floor((claimDayStart - saleDayStart) / 86400000)` and checked against `0 <= elapsedDays <= Number(sale.warrantyPeriodDays || 30)`.
5. Explicit empty/null `complaintDate` (`req.body.complaintDate === ''` or `null`) is rejected with `400 Bad Request`.

---

## 4. Before / After Evidence & Isolated Test Results (`maa_durga_automobile_test`)

| Test Case | Before (Phase 3C.17) | After (Phase 3C.18) | Status |
|---|---|---|---|
| Day 0 (`saleDate`) | `200 OK` | `200 OK` | **PASS** |
| Day 30 (`+05:30` IST `23:55`) | `200 OK` | `200 OK` | **PASS** |
| Day 30 (UTC same instant `18:25Z`) | `200 OK` | `200 OK` | **PASS** |
| Day 30 (`-05:00` offset `10:00-05:00` -> `20:30 IST`) | Not tested | `200 OK` | **PASS** |
| **Day 31 (`00:05:00+05:30` IST)** | **`200 OK` (Bug)** | **`400 Bad Request`** (`31 days elapsed`) | **PASS (Fixed)** |
| **Day 31 (UTC same instant `18:35:00Z`)** | `400` only if UTC day 31 | **`400 Bad Request`** (`31 days elapsed`) | **PASS (Fixed)** |
| Complaint date before `saleDate` (Day -1) | `400 Bad Request` | `400 Bad Request` | **PASS** |
| Invalid `complaintDate` (`bad-date`) | `400 Bad Request` | `400 Bad Request` | **PASS** |
| Empty `complaintDate` (`""`) | Defaulted to now | `400 Bad Request` | **PASS** |
| Missing/invalid `saleDate` | `400 Bad Request` | `400 Bad Request` | **PASS** |
| Custom `warrantyPeriodDays: 15` (Day 15 vs Day 16) | Not tested | Day 15: `200 OK`, Day 16: `400 Bad Request` | **PASS** |
| Rejected claims mutation check | Clean | `profitUnchanged: true`, `repairsCountUnchanged: true` | **PASS** |

---

## 5. Remaining Limitations
- No frontend UI changes or installer rebuilds were performed in this phase (per strict scope).
- Browser UI testing remains dependent on Chrome DevTools remote debugging setup if automated UI checks are desired later.
