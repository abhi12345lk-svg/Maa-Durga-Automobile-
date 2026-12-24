# MAA DURGA AUTOMOBILE ERP — PHASE 3C.16 P2 DEFECT FIX REPORT

**Date:** 2026-12-02  
**Scope:** Strictly targeted fixes for `DEFECT-AUD-01`, `DEFECT-AUD-02`, and `DEFECT-AUD-03` only.  
**Database Isolation:** Tested exclusively against `mongodb://127.0.0.1:27017/maa_durga_automobile_test`. Production database `maa_durga_automobile` was **never modified**.

---

## 1. Exact Files Changed

1. `server/controllers/salesController.js` (`DEFECT-AUD-01`, `DEFECT-AUD-02`)
2. `server/models/RtoAgentPayout.js` (`DEFECT-AUD-03`)
3. `server/controllers/rtoController.js` (`DEFECT-AUD-03`)
4. `server/routes/rtoRoutes.js` (`DEFECT-AUD-03`)
5. `client/src/api/index.js` (`DEFECT-AUD-03`)
6. `client/src/pages/RTOManagement.jsx` (`DEFECT-AUD-03`)

---

## 2. Defect-by-Defect Root Cause & Before/After Behavior

### DEFECT-AUD-01 — Work Proof Excluded Cancelled Job Cards
- **Root Cause:** `getVehicleWorkProof` in `server/controllers/salesController.js` filtered repairs only by `!r.isWarrantyClaim`, without checking `repairStatus` or `status`.
- **Before:** Cancelled Job Cards appeared in the customer-facing Work Proof list (`jobsCount: 2` when 1 completed + 1 cancelled).
- **After:** Active repairs are filtered with `r.repairStatus !== 'Cancelled' && r.status !== 'Cancelled'`. Cancelled Job Cards are excluded while completed refurbishment and legitimate history are preserved (`jobsCount: 1`).

### DEFECT-AUD-02 — One-Month (30-Day) Warranty Eligibility Enforcement
- **Root Cause:** `recordWarrantyClaim` in `server/controllers/salesController.js` did not validate `complaintDate` against `saleDate` and `warrantyPeriodDays` (default `30`).
- **Before:** Claims submitted beyond 30 days or with invalid dates were accepted and deducted from `adjustedNetProfit`.
- **After:** Backend enforces `0 <= elapsedDays <= (sale.warrantyPeriodDays || 30)` using UTC day boundaries and validates both `saleDate` and `complaintDate`, returning `400 Bad Request` for invalid dates, pre-sale dates, or expired warranty periods.

### DEFECT-AUD-03 — RTO Batch Per-Vehicle PUC/Tax/Other Breakdown
- **Root Cause:** `RtoAgentPayout` only stored `vehicleRegNos: [String]` and a single `amountPaid: Number`, with no per-vehicle expense breakdown or edit endpoint.
- **Before:** 20-vehicle batch payouts could not store or edit individual vehicle PUC, Tax, and Other RTO charges inside the batch.
- **After:**
  - `RtoAgentPayout` schema includes optional `vehicleBreakdowns: [{ registrationNumber, pucFee, taxFee, otherFee, total }]` and `breakdownTotal`.
  - `createAgentPayout` and `updateAgentPayout` (`PUT /api/rto/agent-payouts/:id`) normalize, deduplicate, and reconcile per-vehicle totals against `amountPaid` (without hardcoding PUC statutory rates; defaults to `0`).
  - `RTOManagement.jsx` (`Agent Batch Payout Diary`) supports populating, viewing, and editing per-vehicle breakdowns while remaining 100% backward compatible with older batch records.

---

## 3. Targeted Test Cases & Actual Results (`maa_durga_automobile_test`)

| Test Case | Expected | Actual Result | Status |
|---|---|---|---|
| `GET /api/sales/work-proof/CG%2004%20AUD%201001` | Exclude cancelled Job Card | `200 OK`, `jobsCount: 1` (`CLIENT_AUDIT_TEST_PRE_DELIVERY_SERVICE`) | **PASS** |
| `POST /api/sales/:id/warranty-claim` (Day 0) | Accepted | `200 OK` | **PASS** |
| `POST /api/sales/:id/warranty-claim` (Day 30) | Accepted | `200 OK` | **PASS** |
| `POST /api/sales/:id/warranty-claim` (Day 31) | Rejected (`400`) | `400 Bad Request` (`Warranty period expired: 30-day showroom warranty ended (31 days elapsed since sale).`) | **PASS** |
| `POST /api/sales/:id/warranty-claim` (Invalid date) | Rejected (`400`) | `400 Bad Request` | **PASS** |
| `POST /api/rto/agent-payouts` (20 vehicles breakdown) | Reconciled total `14000` | `201 Created`, `createdBreakdownCount: 20`, `breakdownTotal: 14000`, `amountPaid: 14000` | **PASS** |
| `PUT /api/rto/agent-payouts/:id` (Edit 1 vehicle tax +100) | Reconciled total `14100` | `200 OK`, `breakdownTotal: 14100`, `amountPaid: 14100` | **PASS** |
| `GET /api/rto/agent-payouts` (Old + New batch records) | Both readable | `200 OK`, `totalBatchesReadable: 2` | **PASS** |

---

## 4. Build, Offline & Isolation Verification
- **Frontend Production Build:** `npm --prefix client run build` — **PASS** (`2.17s`, 0 errors).
- **Offline Operation:** All tests executed locally on `http://127.0.0.1:5000` + `mongodb://127.0.0.1:27017/maa_durga_automobile_test`.
- **Remaining Limitations:** Physical browser UI interaction on `RTOManagement.jsx` modal and Electron installer rebuild were not performed in this phase (per strict prohibitions).
