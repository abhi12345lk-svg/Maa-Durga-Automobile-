# MAA DURGA AUTOMOBILE ERP — CLIENT A-TO-Z TESTING GUIDE (HINGLISH)

**Demo Link:** `https://maa-durga-automobile-7mod.vercel.app/`  
*(Note: Yeh online testing link hai taaki aap apne phone ya laptop se saare features check kar sakein. Approval ke baad aapke shop computer par bina internet chalne wala offline `.exe` software install kiya jayega.)*

---

## A-to-Z Testing Steps (Bilkul Zero / Fresh Data Se):

1. **Vehicle Purchase:** `Vehicle Purchases` → `+ Inward Vehicle Purchase` → Seller name, mobile, price, challan (Unpaid → Paid), docs pending, aur **car/RC image photos** upload karke save karein. Check karein ki gaadi `Vehicle Fleet Stock` aur seller `Customers & Sellers` me aa gaya.
2. **Auto Parts & Workshop Job Card:** `Auto Parts & Stock` me 1 spare part add karein → `Vehicle Repairs & Job Cards` me gaadi select karke part lagayein (check karein stock auto-minus hua) → `Completed` karein (ya ek test job cancel karke stock wapas badhta hua dekhein).
3. **Vehicle Sale & Work Proof:** `Vehicle Fleet Stock` se `$ Sell Vehicle` dabayein (Down payment ke saath) → `Vehicle Sales & Deals` me **`Work Proof`** button dabakar dekhein (sirf completed kaam aur parts dikhenge, cancelled nahi).
4. **1-Month Warranty & Profit:** `Vehicle Sales & Deals` me **`+ Claim`** dabakar warranty kharcha record karein → `Adjusted Net Profit` kam hota hua aur Dashboard par `1-Month Warranty Watchlist` dekhein.
5. **Two Finance Types & EMI:** `Finance & Ledger` (apni car sale EMI) aur `Refinance & Cash Loans` (mortgage cash loan) alag-alag test karein → EMI collect karein, receipt preview dekhein, aur overdue/seized status check karein.
6. **RTO 20-Vehicle Batch:** `RTO Management → Agent Batch Payout Diary` → `+ Record Agent Batch Payout` → comma se gaadiyon ke number daalkar **`+ Sync Per-Vehicle Breakdown`** dabayein → har gaadi ka PUC, Tax, Other fee bhar kar save/edit karein.
7. **Admin & Staff Control:** `Staff` me naya `STAFF` user banakar login check karein ki restricted screens/buttons blocked hain.
8. **Reports & Backup Download:** `12 Business Reports` aur `Showroom Settings → Download Backup JSON` check karein, aur mobile + laptop dono par layout dekhein.
