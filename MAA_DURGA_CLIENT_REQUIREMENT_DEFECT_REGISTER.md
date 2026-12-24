# MAA DURGA AUTOMOBILE ERP — CLIENT REQUIREMENT DEFECT REGISTER

**Audit Date:** 2026-12-02  
**Note:** Per audit rules, **no fixes were implemented during this audit**. All defects below are backed by direct E2E test output and source code inspection.

---

## Defect Summary

| Defect ID | Severity | Req # | Module / Screen | Summary |
|---|---|---|---|---|
| **DEFECT-AUD-01** | **P2** | Req 2 | `Sales & Deals` → `Work Proof` | Cancelled Job Cards are included in Work Proof job list. |
| **DEFECT-AUD-02** | **P2** | Req 3 | `Sales & Deals` → `+ Claim` | Server does not enforce 30-day warranty expiry boundary on `recordWarrantyClaim`. |
| **DEFECT-AUD-03** | **P2** | Req 8 | `RTO Management` → `Agent Batch Payout Diary` | 20-vehicle batch payout stores aggregate `amountPaid` + reg list without per-vehicle PUC/Tax breakdown inside the batch. |

---

## Detailed Defect Records

### DEFECT-AUD-01 (P2) — Cancelled Job Card Appears in Work Proof
- **Requirement:** Req 2 (After-Sale Work Proof)
- **Module / API:** `server/controllers/salesController.js` → `getVehicleWorkProof` (line 892)
- **Reproduction Steps:**
  1. Create Job Card 1 (`Completed`) and Job Card 2 (`In Progress`) for vehicle `CG 04 AUD 1001`.
  2. Cancel Job Card 2 (`repairStatus: 'Cancelled'`).
  3. Call `GET /api/sales/work-proof/CG%2004%20AUD%201001`.
- **Expected Result:** Only non-cancelled pre-delivery Job Card 1 (`workProofJobsCount: 1`) appears.
- **Actual Result:** `workProofJobsCount: 2` — Cancelled Job Card 2 was included because line 892 only filters `!r.isWarrantyClaim`.
- **Suggested Targeted Correction:** Exclude cancelled repairs in `getVehicleWorkProof`: `r.repairStatus !== 'Cancelled' && r.status !== 'Cancelled'`.

### DEFECT-AUD-02 (P2) — 1-Month Warranty Expiry Not Enforced Server-Side
- **Requirement:** Req 3 (1-Month Warranty & Complaints)
- **Module / API:** `server/controllers/salesController.js` → `recordWarrantyClaim` (lines 710–723)
- **Reproduction Steps:**
  1. Create a sale with `saleDate` > 30 days ago.
  2. Post a warranty claim to `POST /api/sales/:id/warranty-claim`.
- **Expected Result:** System should reject or flag out-of-warranty claims according to the 30-day warranty rule.
- **Actual Result:** Claim is accepted and deducted from `adjustedNetProfit` without checking `(now - saleDate) <= warrantyPeriodDays`.
- **Suggested Targeted Correction:** Compute `elapsedDays` against `sale.warrantyPeriodDays || 30` and either reject out-of-window claims (unless explicitly marked Goodwill) or require `isGoodwill: true` override.

### DEFECT-AUD-03 (P2) — RTO 20-Vehicle Batch Lacks Per-Vehicle PUC/Tax Breakdown
- **Requirement:** Req 8 (RTO Agent Batch Payouts, PUC & Tax)
- **Module / API:** `server/controllers/rtoController.js` → `createAgentPayout` (lines 263–305)
- **Reproduction Steps:**
  1. Submit a 20-vehicle batch to `POST /api/rto/agent-payouts` with `totalFiles: 20`, `vehicleRegNos: [...]`, `amountPaid: 15000`.
- **Expected Result:** Batch should show total payout plus per-vehicle PUC, Tax, and individual allocation.
- **Actual Result:** `RtoAgentPayout` stores only a single `amountPaid` and string array `vehicleRegNos`; per-vehicle expenses require separate `RtoRecord` entries.
- **Suggested Targeted Correction:** Add optional `vehicleBreakdowns: [{ registrationNumber, pucFee, taxFee, otherFee, total }]` array to `RtoAgentPayout` and auto-sum `amountPaid` from the breakdown.
