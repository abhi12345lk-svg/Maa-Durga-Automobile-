# MAA DURGA AUTOMOBILE ERP — CLIENT DEMO TEST PLAN (VERCEL RELEASE)

**Purpose:** Step-by-step client acceptance checklist for testing the Vercel Demo URL across Mobile & Desktop before final offline `.exe` handover.  
**Note to Client:** Vercel link is an **online cloud demo** for verifying features, calculations, and UI. Final shop software will run **100% offline** on your Windows PC.

---

## Demo Test Checklist (9 Client Requirements)

1. **Req 1 — Vehicle Purchase:** Add a vehicle with party name, mobile, price, challan (unpaid → paid), docs (pending → `none`), and **image photos**; verify it appears in **Vehicle Fleet Stock** & **Customers & Sellers**.
2. **Req 2 — After-Sale Work Proof:** Create a pre-delivery Job Card with parts + labour, complete it, sell the car, and click **Work Proof** in **Vehicle Sales & Deals** (verify cancelled jobs do not appear).
3. **Req 3 — 1-Month Warranty:** Log a claim via **`+ Claim`** within 30 days; verify **Adjusted Net Profit** decreases and **1-Mo. Warranty Watchlist** updates on Dashboard.
4. **Req 4 — Auto Parts Stock:** Add a spare part, issue it in a Job Card (verify stock decreases), cancel a test Job Card (verify stock restores).
5. **Req 5 — Two Finance Types:** Test **Finance & Ledger** (own car sale EMI) and **Refinance & Cash Loans** (mortgage cash loan with RC held) separately.
6. **Req 6 — EMI Receipts & Alerts:** Collect an EMI, check receipt preview/print, test overdue/seized status on **Executive Dashboard**.
7. **Req 7 — Admin & Staff Access:** Create a `STAFF` user in **Staff**, login as staff to verify restricted tabs/actions are blocked.
8. **Req 8 — RTO 20-Vehicle Batch:** Open **RTO Management → Agent Batch Payout Diary**, create a batch with multiple vehicles, click **+ Sync Per-Vehicle Breakdown** to enter PUC/Tax/Other fees, save, and edit 1 vehicle to verify total recalculation.
9. **Req 9 — Backup Export & Responsive UI:** Open **Showroom Settings → Download Backup JSON**, and verify layout on both **Mobile Phone** and **Desktop/Laptop**.
