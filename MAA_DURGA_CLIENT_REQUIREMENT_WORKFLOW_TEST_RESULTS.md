# MAA DURGA AUTOMOBILE ERP — WORKFLOW TEST RESULTS (FLOWS A–H)

**Test Date:** 2026-12-02  
**Target Environment:** `http://127.0.0.1:5000/api` + `mongodb://127.0.0.1:27017/maa_durga_automobile_test`

| Flow | Scenario | Status | Measured Evidence & Timings |
|---|---|---|---|
| **FLOW A** | Purchase → Repair → Inventory → Sale → Work Proof | **PARTIAL** | Purchase `201` (`22ms`), Landed Cost `₹4,05,000`, Inventory & Seller synced (`true`), Sale `201` (`48ms`), Net Profit `₹57,500`, Work Proof `200` (`11ms`, parts `"CLIENT_AUDIT_TEST_OIL (x2)"`). Cancelled job card leaked into Work Proof (`workProofJobsCount: 2`). |
| **FLOW B** | Sale → 1-Month Warranty → Claim → Adjusted Net Profit | **PASS (In-Window)** | Warranty Claim `201` (`12ms`), `warrantyClaimsCost: ₹2,000`, `adjustedNetProfit: ₹55,500` (`₹57,500 - ₹2,000`). Server-side >30d boundary validation absent (`PARTIAL` on boundary enforcement). |
| **FLOW C** | Parts Inward → Job Card → Parts Issue → Cancellation → Insufficient Stock | **PASS** | Part created (`6ms`), Job 1 deducted `3 → 1` (`38ms`), Job 2 deducted `1 → 0`, Cancelled Job 2 restored `0 → 1`, Qty `99` rejected (`>= 400`). |
| **FLOW D** | Sale EMI → EMI Collection → Seized Status → Dashboard | **PASS** | `/finance-accounts` created `201` (`37ms`), EMI collected `200`, Seized status `200`, Dashboard updated (`emiCollections: ₹39,600`, `overdueAccounts: 1`). |
| **FLOW E** | Mortgage/Refinance Loan → EMI → Doc Release Guard | **PASS** | `/loans` (`loanType: 'Refinance'`) created `201` (`14ms`), EMI collected `200`, Doc release guarded (`400`) while loan still Active. |
| **FLOW F** | RTO 20-Vehicle Batch → Payout → Individual Costs | **PARTIAL** | `/rto/agent-payouts` accepted 20 vehicles (`201`, `9ms`, `₹15,000`). Per-vehicle PUC/Tax breakdown is not stored inside the batch record itself. |
| **FLOW G** | Admin → Staff → Role Restrictions → Deactivate | **PASS** | Staff created (`201`), logged in, blocked from `/backup/list` (`403`), deactivated & login blocked (`>= 400`). |
| **FLOW H** | Offline CRUD → Backup → SHA-256 → Isolated Restore | **PASS** | Local Backup `MDA_DB_BACKUP_2026-12-02T07-08-24.json` (`21ms`, `26` records, valid JSON `metadata`+`collections`, SHA-256 `0996cc70ebf891a5`), Isolated Restore `200` (`114ms`). |
