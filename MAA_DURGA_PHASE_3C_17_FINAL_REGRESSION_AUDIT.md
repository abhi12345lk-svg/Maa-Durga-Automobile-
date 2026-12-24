# MAA DURGA AUTOMOBILE ERP — PHASE 3C.17 FINAL REGRESSION AUDIT

**Audit Date:** 2026-12-02  
**Database:** Isolated Local Test DB (`mongodb://127.0.0.1:27017/maa_durga_automobile_test`)  
**Production DB (`maa_durga_automobile`):** Untouched (Zero reads/writes/mutations).  
**Code Changes / Installer Rebuild:** None (Read-only regression audit).

---

## 1. Warranty Edge-Case Regression Results

| Test Case | Expected | Actual Result | Status |
|---|---|---|---|
| Complaint date before `saleDate` (Day -1) | `400` Rejected | `400 Bad Request` | **PASS** |
| Day 30 boundary (`+05:30` IST offset) | `200` Accepted | `200 OK` | **PASS** |
| Day 30 boundary (`Z` UTC offset) | `200` Accepted | `200 OK` | **PASS** |
| Day 31 boundary (`00:05:00Z` UTC) | `400` Rejected | `400 Bad Request` | **PASS** |
| **Day 31 boundary (`00:05:00+05:30` IST)** | `400` Rejected | **`200 OK` (Accepted as Day 30 UTC!)** | **FAIL (New Defect)** |
| Invalid `complaintDate` (`invalid-date-xyz`) | `400` Rejected | `400 Bad Request` | **PASS** |
| Missing/invalid `saleDate` | `400` Rejected | `400 Bad Request` | **PASS** |
| Rejected (`400`) claims do not alter `adjustedNetProfit` or create partial records | No DB mutation | Confirmed: Only the 3 `200 OK` claims created repair records (`repairsDelta: 3`), 0 partial records from the 4 `400` rejections. | **PASS** |

### New Finding Logged (Do Not Fix in 3C.17):
- **`DEFECT-3C17-01 (P2)` — Timezone-Offset Day Boundary Mismatch on Warranty Check:** `salesController.js` normalizes `complaintDate` using `getUTCFullYear()/getUTCMonth()/getUTCDate()`. An early-morning IST timestamp on Day 31 (`T00:05:00+05:30`) converts to Day 30 `T18:35:00Z` in UTC and passes as Day 30 instead of being rejected as Day 31 in local IST showroom time.

---

## 2. RTO Batch Per-Vehicle Breakdown Regression Results

| Test Case | Expected | Actual Result | Status |
|---|---|---|---|
| Duplicate vehicle registration (`CG 04 DUP 1001` & `cg 04 dup 1001`) | Deduplicated | `dedupedCount: 2` (`['CG 04 DUP 1001', 'CG 04 ZER 1001']`) | **PASS** |
| Zero & missing fee values (`CG 04 ZER 1001`) | Defaults to `0` | `zeroVehicleTotal: 0` | **PASS** |
| Breakdown sum reconciles with `amountPaid` | `breakdownTotal === amountPaid` | `true` | **PASS** |
| Edit 1 vehicle (`taxFee: 250`) preserves other vehicles | 1st vehicle unchanged, total reconciled | `firstVehicleUnchanged: true`, `editedTotalReconciled: true` (`₹935`) | **PASS** |
| Old batch record without `vehicleBreakdowns` readable & editable | `200 OK` | `oldBatchReadableAndEditable: true` | **PASS** |
| Browser UI verification of `RTOManagement.jsx` create/view/edit | Interactive Chrome test | **BLOCKED** (Chrome DevTools remote debugging `DevToolsActivePort` not active on host) | **BLOCKED** |

---

## 3. Work Proof Status Variants Regression Results

| Test Case | Expected | Actual Result | Status |
|---|---|---|---|
| Cancelled via `repairStatus: 'Cancelled'` | Excluded | Excluded (`jobsCount: 1`) | **PASS** |
| Cancelled via legacy `status: 'Cancelled'` | Excluded | `excludesLegacyCancelled: true` | **PASS** |
| Completed pre-delivery Job Card (`CLIENT_AUDIT_TEST_PRE_DELIVERY_SERVICE`) | Preserved | `preservesValidHistory: true` | **PASS** |

---

## 4. Full 9-Requirement Offline Regression Summary (`maa_durga_automobile_test`)
- **Req 1 (Purchase + Sync):** PASS
- **Req 2 (Work Proof):** PASS (cancelled variants excluded, valid history preserved)
- **Req 3 (1-Month Warranty):** PARTIAL (`DEFECT-3C17-01`: IST midnight timezone offset edge case on Day 31 `00:05+05:30`)
- **Req 4 (Auto Parts & Cancel Restore):** PASS
- **Req 5 (Two Finance Types):** PASS (Policy Pending Owner Sign-off)
- **Req 6 (Dashboard, EMI, Overdue/Seized):** PASS (Receipt print manual UI pending)
- **Req 7 (Admin & Staff RBAC):** PASS
- **Req 8 (RTO Batch Per-Vehicle Breakdown):** PASS (API/DB verified; Browser UI `BLOCKED`)
- **Req 9 (Offline Local DB + Backup + Restore):** PASS (Physical USB/printer/cold reboot `NOT PERFORMED`)
