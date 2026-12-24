# MAA DURGA AUTOMOBILE ERP — CROSS-MODULE DATA CONSISTENCY & PERFORMANCE REPORT

**Audit Date:** 2026-12-02  
**Isolated Test Database:** `maa_durga_automobile_test`

## 1. Cross-Module Synchronization Verification (Evidence-Based)

| Source Action | Target Modules Updated | Verified Result |
|---|---|---|
| `POST /purchases` (`CG 04 AUD 1001`) | `vehicles`, `customers` | **PASS** — Vehicle & Seller (`CLIENT_AUDIT_TEST_VENDOR_1`) auto-created immediately. |
| `POST /repairs` (`sparePartsUsed: qty 2`) | `parts` | **PASS** — Stock deducted `3 → 1` immediately. |
| `PUT /repairs/:id` (`repairStatus: 'Cancelled'`) | `parts` | **PASS** — Stock restored `0 → 1` immediately. |
| `POST /sales` (`CG 04 AUD 1001`) | `vehicles`, `vehiclesales`, `payments`, `ownershiptransfers`, `rtorecords` | **PASS** — Sale Profit `₹57,500`, Balance `₹3,60,000`, `soldVehicles: 1` synced. |
| `POST /sales/:id/warranty-claim` (`₹2,000`) | `vehiclesales`, `vehiclerepairs` | **PASS** — `warrantyClaimsCost: ₹2,000`, `adjustedNetProfit: ₹55,500`. |
| `POST /finance-accounts/:id/collect-emi` + `/loans/:id/collect-emi` | `dashboard` | **PASS** — `emiCollections` updated to `₹39,600`, `activeLoans: 2`. |

## 2. Measured Offline API Response Times

| Operation | Measured Time (ms) |
|---|---|
| Admin Login (`POST /api/auth/login`) | **133 ms** |
| Create Vehicle Purchase (`POST /api/purchases`) | **22 ms** |
| Update Vehicle Purchase (`PUT /api/purchases/:id`) | **24 ms** |
| Create Spare Part (`POST /api/parts`) | **6 ms** |
| Create Repair Job Card (`POST /api/repairs`) | **38 ms** |
| Create Vehicle Sale (`POST /api/sales`) | **48 ms** |
| Fetch Work Proof (`GET /api/sales/work-proof/...`) | **11 ms** |
| Record Warranty Claim (`POST /api/sales/:id/warranty-claim`) | **12 ms** |
| Create Type A Finance (`POST /api/finance-accounts`) | **37 ms** |
| Create Type B Loan (`POST /api/loans`) | **14 ms** |
| Create 20-File RTO Batch (`POST /api/rto/agent-payouts`) | **9 ms** |
| Executive Dashboard (`GET /api/dashboard`) | **34 ms** |
| Create Local Backup (`POST /api/backup/create`) | **21 ms** |
| Restore Isolated Backup (`POST /api/backup/restore/:filename`) | **114 ms** |
