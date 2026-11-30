# माँ दुर्गा ऑटोमोबाइल ईआरपी — संपूर्ण प्रोजेक्ट व मॉड्यूल इन्वेंटरी
## Maa Durga Automobile ERP — Complete Project & Architecture Inventory
### Showroom: Bilaspur Road, Fafadih, Raipur, Chhattisgarh - 492009
**Audit Date:** 2026-11-30 | **Status:** 100% VERIFIED IN SOURCE

---

## 1. सिस्टम आर्किटेक्चर सारांश (System Architecture Overview)

| आर्किटेक्चर स्तर (Tier) | तकनीक / स्टैक (Technology Stack) | विनिर्देश / मुख्य विवरण (Specifications) |
| :--- | :--- | :--- |
| **Frontend UI Client** | React 18.2, Vite 8.3, Tailwind CSS | Single Page Application (SPA), Lucide React Icons, Hash-based router (`#dashboard`, `#purchases`, etc.), 90% compact scaling. |
| **Desktop Shell** | Electron 28.2 | Standalone offline desktop app, Context Isolation (`true`), Sandbox (`true`), Node Integration (`false`), Localhost binding, Process-tree auto-shutdown (`taskkill`). |
| **Backend API Server** | Node.js (v18+ / v20+), Express 4.19 | REST API on `http://127.0.0.1:5000`, 17 Modular Sub-Routers mounted on `/api`, JSON limit 10MB, Static SPA hosting. |
| **Database Engine** | MongoDB Community Server (v7.x / v8.x) | Local offline service on `127.0.0.1:27017`, Database name `maa_durga_automobile`, Connection pool size 50, Timeout 6s, BufferCommands `false`. |
| **Auth & Security** | JWT (jsonwebtoken), bcryptjs | SHA-256 secret signing, Bearer token authentication, 24h session, Role-Based Access Control (RBAC) with 7 distinct roles. |
| **Data Preservation** | Zero Cloud Dependency | 100% Offline execution, Local filesystem storage for uploads (`server/data/documents`, `server/data/uploads`), USB backup utility with SHA-256 manifest. |

---

## 2. रोल-आधारित एक्सेस कंट्रोल (RBAC Matrix)

`client/src/utils/permissions.js` के अनुसार सिस्टम में 7 भूमिकाएं (Roles) परिभाषित हैं:

| रोल (Role) | विवरण (Description) | अनुमत स्क्रीन / मॉड्यूल (Allowed Modules) | बटन-स्तर प्रतिबंध (Restrictions) |
| :--- | :--- | :--- | :--- |
| **ADMIN** | शोरूम मालिक / मुख्य व्यवस्थापक | **सभी 17 मॉड्यूल (पूर्ण एक्सेस `*`)** | कोई प्रतिबंध नहीं। परमानेंट डिलीट, सेटिंग्स और यूजर मैनेजमेंट अधिकृत। |
| **OWNER** | श्री ललित साहू (डीलरशिप ओनर) | **सभी 17 मॉड्यूल (पूर्ण एक्सेस `*`)** | कोई प्रतिबंध नहीं। प्रशासनिक और वित्तीय निर्णय अधिकार। |
| **MANAGER** | शोरूम प्रबंधक | 15 मॉड्यूल (Dashboard, Purchases, Inventory, Repairs, Parts, Transfers, RTO, Sales, Customers, Finance, Loans, Ledger, Cashbook, Reports, Logs) | यूजर क्रिएशन, सिस्टम सेटिंग्स और परमानेंट डेटाबेस रीस्टोर प्रतिबंधित। |
| **ACCOUNTANT** | एकाउंटेंट / सीए प्रतिनिधि | 12 मॉड्यूल (Dashboard, Sales, Customers, Finance, Loans, Customer Ledger, Cashbook & Payments, Reports, Purchases, Inventory, Activity Logs) | केवल व्यू व वित्तीय प्रविष्टि; रिकॉर्ड डिलीट करना प्रतिबंधित। |
| **WORKSHOP** | वर्कशॉप सुपरवाइजर / मैकेनिक | 5 मॉड्यूल (Dashboard, Inventory [View], Repairs & Job Cards, Parts Inventory) | बिक्री, वित्तीय बहीखाता, लेजर, और सेटिंग्स पूर्णतः प्रतिबंधित। |
| **SALES_EXECUTIVE** | सेल्स स्टाफ / फ्रंट-डेस्क | 7 मॉड्यूल (Dashboard, Inventory, Sales, Customers, Ownership Transfers, RTO, Purchases [View]) | कैशबुक, लेजर, फाइनेंशियल लोन, सेटिंग्स व रिकॉर्ड डिलीट प्रतिबंधित। |
| **STAFF** | सामान्य काउंटर ऑपरेटर | 8 मॉड्यूल (Dashboard, Inventory, Sales, Customers, Transfers, RTO, Repairs, Purchases) | सेटिंग्स, बैकअप, यूजर मैनेजमेंट और डिलीट ऑपरेशन्स प्रतिबंधित। |

---

## 3. संपूर्ण स्क्रीन व पेज इन्वेंटरी (All 17 Discovered Pages)

### 1. लॉगिन स्क्रीन (Login)
- **स्क्रीन नाम:** System Authentication & Login Screen
- **फाइल पाथ:** `client/src/pages/Login.jsx`
- **बैकएंड API / कंट्रोलर:** `/api/auth/login` → `server/controllers/userController.js`
- **डेटाबेस मॉडल:** `User.js` (Collection: `users`)
- **अनुमत रोल्स:** सभी (अनाधिकृत उपयोगकर्ताओं के लिए प्रवेश द्वार)
- **व्यावसायिक कार्यप्रवाह:** सुरक्षित पासवर्ड सत्यापन, JWT टोकन जारी करना, यूजर रोल localStorage में सेट करना।
- **मौजूदा टेस्ट:** `server/test_all_13_modules.js` (Admin Auth Test).
- **ज्ञात सीमाएं:** 100% ऑफलाइन लोकल डेटाबेस ऑथेंटिकेशन; पासवर्ड रीसेट केवल एडमिन द्वारा संभव।

### 2. मुख्य डैशबोर्ड (Executive Dashboard)
- **स्क्रीन नाम:** Executive Dealership Dashboard
- **फाइल पाथ:** `client/src/pages/Dashboard.jsx` (Hash: `#dashboard`)
- **बैकएंड API / कंट्रोलर:** `/api/dashboard/stats`, `/api/dashboard-stats` → `server/controllers/dashboardController.js`
- **डेटाबेस मॉडल:** `Vehicle.js`, `VehiclePurchase.js`, `VehicleSale.js`, `VehicleRepair.js`, `FinanceAccount.js`, `LoanRecord.js`, `OwnershipTransfer.js`, `RtoRecord.js`
- **अनुमत रोल्स:** सभी 7 रोल्स (रोल अनुसार कार्ड्स फ़िल्टर होते हैं)
- **नियंत्रण व KPI कार्ड्स:** कुल वाहन स्टॉक, उपलब्ध वाहन, बेचे गए वाहन, कुल पूंजी निवेश (`fleetCapital`), कुल लाभ/हानि, सक्रिय वर्कशॉप रिपेयर, पेंडिंग RTO व ट्रांसफर, कुल EMI वसूली, बकाया EMI, बाउंस EMI खाते (`bouncedAccounts`), ओवरड्यू खाते।
- **व्यावसायिक कार्यप्रवाह:** शोरूम की समग्र वित्तीय व परिचालन स्थिति का 10-सेकंड में रियल-टाइम ओवरव्यू।
- **मौजूदा टेस्ट:** `test_all_13_modules.js` (Dashboard KPI assertion).

### 3. वाहन खरीद मॉड्यूल (Vehicle Purchases)
- **स्क्रीन नाम:** Vehicle Purchases & Inward Registry
- **फाइल पाथ:** `client/src/pages/Purchases.jsx` (Hash: `#purchases`, `#tradeins`, `#vehicle-purchase`)
- **बैकएंड API / कंट्रोलर:** `/api/purchases`, `/api/vehicle-purchases` → `server/controllers/purchaseController.js`
- **डेटाबेस मॉडल:** `VehiclePurchase.js`, `Vehicle.js`
- **अनुमत रोल्स:** ADMIN, OWNER, MANAGER, ACCOUNTANT, SALES_EXECUTIVE, STAFF
- **कंट्रोल्स व फॉर्म्स:** "New Vehicle Purchase" बटन, सेलर नाम, मोबाइल, पता, मेक, मॉडल, वेरिएंट, वर्ष, चेसिस/VIN, इंजन नंबर, खरीद मूल्य, भुगतान राशि, पेंडिंग ट्रैफिक चालान (`pendingChallanAmount`), चालान भुगतानकर्ता (`challanPaidBy`), दस्तावेज चेकलिस्ट, आरसी व गाड़ी फोटो अपलोड, रिपेयर आवश्यकता विवरण।
- **ऑटो-कैलकुलेशन:** $\text{Total Landed Cost} = \text{Purchase Price} + \text{Repair Cost} + \text{Dealership Challan}$।

### 4. वाहन स्टॉक / इन्वेंटरी (Vehicle Fleet Stock)
- **स्क्रीन नाम:** Vehicle Fleet Stock & Inventory Management
- **फाइल पाथ:** `client/src/pages/Inventory.jsx` (Hash: `#inventory`)
- **बैकएंड API / कंट्रोलर:** `/api/vehicles`, `/api/inventory` → `server/controllers/salesController.js` (Vehicle sub-endpoints)
- **डेटाबेस मॉडल:** `Vehicle.js`, `VehicleDocument.js`
- **अनुमत रोल्स:** सभी 7 रोल्स
- **कंट्रोल्स व टेबल्स:** वाहन सूची, खोज बार, स्टेटस फ़िल्टर (`Available`, `Under Repair`, `Reserved`, `Sold`), श्रेणी फ़िल्टर (`Two-Wheeler`, `Four-Wheeler`), वाहन विवरण मोडल, 360-डिग्री टाइमलाइन मोडल (`VehicleHistoryModal`), लैंडेड कॉस्ट ब्रेकडाउन, सेलिंग प्राइस सेट करना, फोटो गैलरी।

### 5. वर्कशॉप व जॉब कार्ड्स (Vehicle Repairs & Job Cards)
- **स्क्रीन नाम:** Workshop Operations & Job Cards
- **फाइल पाथ:** `client/src/pages/RepairManagement.jsx` (Hash: `#repairs`, `#service`)
- **बैकएंड API / कंट्रोलर:** `/api/repairs`, `/api/job-cards` → `server/controllers/repairController.js`
- **डेटाबेस मॉडल:** `VehicleRepair.js`, `JobCard.js`, `Part.js`, `VehicleSale.js`
- **अनुमत रोल्स:** ADMIN, OWNER, MANAGER, WORKSHOP, STAFF
- **कंट्रोल्स व वर्कफ़्लो:** नया जॉब कार्ड बनाना, ग्राहक व वाहन चयन, मैकेनिक असाइनमेंट, शिकायत विवरण, स्पेयर पार्ट्स आवंटन (ऑटो-स्टॉक डिडक्शन), लेबर चार्ज, 4 वर्कफ़्लो श्रेणियां (`PRE_DELIVERY_REFURBISHMENT`, `CUSTOMER_WORKSHOP`, `WARRANTY_CLAIM`, `AMBIGUOUS_REVIEW_REQUIRED`), 1-माह वारंटी क्लेम ट्रैकिंग।
- **विशेष फीचर:** वारंटी क्लेम रिपेयर की लागत संबंधित वाहन बिक्री के मुनाफे (`adjustedNetProfit`) में से स्वतः घटती है।

### 6. ऑटो स्पेयर पार्ट्स इन्वेंटरी (Auto Parts & Stock)
- **स्क्रीन नाम:** Auto Parts Inventory & Stock Register
- **फाइल पाथ:** `client/src/pages/Parts.jsx` (Hash: `#parts`)
- **बैकएंड API / कंट्रोलर:** `/api/parts` → `server/controllers/partsController.js`
- **डेटाबेस मॉडल:** `Part.js`
- **अनुमत रोल्स:** ADMIN, OWNER, MANAGER, WORKSHOP, ACCOUNTANT
- **कंट्रोल्स:** नया पार्ट जोड़ें (`PartModal`), SKU, पार्ट का नाम, श्रेणी, वर्तमान स्टॉक मात्रा, न्यूनतम री-ऑर्डर स्तर (`minStockLevel`), खरीद दर, रिटेल दर, स्टॉक इनवर्ड, वर्कशॉप खपत इतिहास।

### 7. ओनरशिप ट्रांसफर (Ownership Transfers)
- **स्क्रीन नाम:** Ownership Transfer Registry
- **फाइल पाथ:** `client/src/pages/OwnershipTransfer.jsx` (Hash: `#transfers`, `#ownership-transfers`)
- **बैकएंड API / कंट्रोलर:** `/api/transfers`, `/api/ownership-transfers` → `server/controllers/transferController.js`
- **डेटाबेस मॉडल:** `OwnershipTransfer.js`, `Vehicle.js`
- **अनुमत रोल्स:** ADMIN, OWNER, MANAGER, SALES_EXECUTIVE, STAFF
- **कंट्रोल्स:** ट्रांसफर एंट्री, पुराना मालिक (विक्रेता), नया मालिक (क्रेता), RTO ऑफिस, एप्लीकेशन नंबर, दस्तावेज चेकलिस्ट, परिवहन (Vahan 4.0) OTP सत्यापन स्थिति (`sellerOtpStatus`, `buyerOtpStatus`), आरटीओ एजेंट फीस, सरकारी फीस, स्टेटस (`Pending`, `In Process`, `Completed`, `Rejected`)।

### 8. आरटीओ प्रबंधन (RTO Management)
- **स्क्रीन नाम:** RTO Services & Agent Payout Registry
- **फाइल पाथ:** `client/src/pages/RTOManagement.jsx` (Hash: `#rto`, `#rto-management`)
- **बैकएंड API / कंट्रोलर:** `/api/rto`, `/api/rto-records` → `server/controllers/rtoController.js`
- **डेटाबेस मॉडल:** `RtoRecord.js`, `RtoAgentPayout.js`
- **अनुमत रोल्स:** ADMIN, OWNER, MANAGER, SALES_EXECUTIVE, STAFF
- **कंट्रोल्स व सेवाएं:** 12 प्रकार की आरटीओ सेवाएं (PUC, 1% Road Tax, HP Termination, Ownership Transfer, DRC [Duplicate RC], Name Correction, Address Correction, Challan आदि), RTO एजेंट को थोक भुगतान प्रविष्टि (`RtoAgentPayout`: एजेंट का नाम, तारीख, कुल रकम, फाइलों की संख्या [उदा. 20 फाइल्स], वाहन नंबरों की सूची, रसीद नंबर)।

### 9. वाहन बिक्री व सौदे (Vehicle Sales & Invoicing)
- **स्क्रीन नाम:** Vehicle Sales & Invoicing Registry
- **फाइल पाथ:** `client/src/pages/Sales.jsx` (Hash: `#sales`)
- **बैकएंड API / कंट्रोलर:** `/api/sales`, `/api/vehicle-sales` → `server/controllers/salesController.js`
- **डेटाबेस मॉडल:** `VehicleSale.js`, `Vehicle.js`, `Customer.js`, `Payment.js`
- **अनुमत रोल्स:** ADMIN, OWNER, MANAGER, ACCOUNTANT, SALES_EXECUTIVE, STAFF
- **कंट्रोल्स व मोडल:** "New Vehicle Sale" मोडल (`SaleModal`), ग्राहक चयन, उपलब्ध वाहन चयन, सेलिंग प्राइस, डाउन पेमेंट, बकाया राशि (`balanceDue`), भुगतान मोड, इनवॉइस जनरेशन (`InvoiceModal`), बिल ऑफ सेल / टैक्स इनवॉइस प्रीव्यू, A4 प्रिंट, वारंटी क्लेम सारांश।

### 10. ग्राहक व विक्रेता प्रबंधन (Customers & Sellers)
- **स्क्रीन नाम:** Customers & Procurement Sources Directory
- **फाइल पाथ:** `client/src/pages/Customers.jsx` (Hash: `#customers`)
- **बैकएंड API / कंट्रोलर:** `/api/customers` → `server/controllers/customerController.js`
- **डेटाबेस मॉडल:** `Customer.js`
- **अनुमत रोल्स:** ADMIN, OWNER, MANAGER, ACCOUNTANT, SALES_EXECUTIVE, STAFF
- **कंट्रोल्स:** ग्राहक जोड़ें (`CustomerModal`), ग्राहक खोज, फोन, आधार, पैन, पता, वाहन स्वामित्व इतिहास, 360-डिग्री ग्राहक इतिहास मोडल (`CustomerHistoryModal`), लेजर बैलेंस लिंक।

### 11. वाहन बिक्री फाइनेंस (Finance & Ledger)
- **स्क्रीन नाम:** In-House Vehicle Hire Purchase & EMI Management
- **फाइल पाथ:** `client/src/pages/FinanceManagement.jsx` (Hash: `#finance-accounts`, `#finance-management`)
- **बैकएंड API / कंट्रोलर:** `/api/finance-accounts` → `server/controllers/financeController.js`
- **डेटाबेस मॉडल:** `FinanceAccount.js`
- **अनुमत रोल्स:** ADMIN, OWNER, MANAGER, ACCOUNTANT
- **कंट्रोल्स:** फाइनेंस खाता खोलना, लोन मूलधन, वार्षिक ब्याज दर, कुल किस्तें (`totalEMI`), ईएमआई देय तिथि, किस्त शिड्यूल (`emiSchedule`), किस्त भुगतान रसीद जनरेशन, बाउंस चार्ज (`bounceCharge`), पेनल्टी व ओवरड्यू चार्ज, वाहन जब्ती स्थिति (`vehicleSeizedStatus: Normal / Notice Issued / Seized`)।

### 12. कार गिरवी व रिफाइनेंस लोन (Refinance & Cash Loans)
- **स्क्रीन नाम:** Vehicle Mortgage & Refinance Loan Desk
- **फाइल पाथ:** `client/src/pages/LoanManagement.jsx` (Hash: `#paper-finance`, `#loans`, `#loan-management`)
- **बैकएंड API / कंट्रोलर:** `/api/loans`, `/api/loan-records` → `server/controllers/loanController.js`
- **डेटाबेस मॉडल:** `LoanRecord.js`, `PaperFinance.js`
- **अनुमत रोल्स:** ADMIN, OWNER, MANAGER, ACCOUNTANT
- **कंट्रोल्स:** लोन प्रकार (`Refinance`, `Cash Loan`), ग्राहक अपनी गाड़ी चलाता रहता है, गिरवी रखे गए मूल कागजात (`documentsHeld`: मूल स्मार्ट आरसी, हस्ताक्षरित फॉर्म 29/30, ब्लैंक चेक), मासिक ब्याज दर (2-3%), ईएमआई शिड्यूल, रसीद जनरेशन, लोन चुकता होने पर कागजात वापसी (`releaseDate`, `releaseNotes`)।

### 13. ग्राहक खाता बही (Customer Ledger)
- **स्क्रीन नाम:** Customer Financial Statement & Ledger
- **फाइल पाथ:** `client/src/pages/CustomerLedger.jsx` (Hash: `#customer-ledger`, `#ledger`)
- **बैकएंड API / कंट्रोलर:** `/api/ledger` → `server/controllers/ledgerController.js`
- **डेटाबेस मॉडल:** `LedgerEntry.js`, `Customer.js`
- **अनुमत रोल्स:** ADMIN, OWNER, MANAGER, ACCOUNTANT
- **कंट्रोल्स:** ग्राहक चयन, दिनांक सीमा फ़िल्टर, डेबिट प्रविष्टि (वाहन बिक्री इनवॉइस), क्रेडिट प्रविष्टि (नकद/बैंक भुगतान), रनिंग बैलेंस, लेजर प्रिंट व CSV एक्सपोर्ट।

### 14. दैनिक रोकड़बही व भुगतान (Cashbook & Payments)
- **स्क्रीन नाम:** Daily Cashbook, Receipts & Expenses
- **फाइल पाथ:** `client/src/pages/Payments.jsx` (Hash: `#collections`, `#payments`)
- **बैकएंड API / कंट्रोलर:** `/api/payments`, `/api/expenses` → `server/controllers/paymentController.js`
- **डेटाबेस मॉडल:** `Payment.js`, `Expense.js`
- **अनुमत रोल्स:** ADMIN, OWNER, MANAGER, ACCOUNTANT
- **कंट्रोल्स:** कैश इन (बिक्री अग्रिम, ईएमआई वसूली, सर्विस बिलिंग), कैश आउट (वाहन खरीद भुगतान, आरटीओ फीस, स्पेयर पार्ट्स खरीद, शोरूम चाय/पानी/बिजली खर्च), दिनांक फ़िल्टर, दैनिक रोकड़ शेष (Closing Cash Balance), भुगतान रसीद प्रिंट (`ReceiptModal`)।

### 15. व्यावसायिक रिपोर्ट्स (12 Business Reports)
- **स्क्रीन नाम:** Comprehensive Business Analytics & Statutory Reports
- **फाइल पाथ:** `client/src/pages/BusinessReports.jsx` (Hash: `#reports`)
- **बैकएंड API / कंट्रोलर:** `/api/reports` → `server/controllers/reportController.js`
- **डेटाबेस मॉडल:** सभी 22 मॉडल्स का समेकन
- **अनुमत रोल्स:** ADMIN, OWNER, MANAGER, ACCOUNTANT
- **उपलब्ध 12 रिपोर्ट्स:**
  1. Sales Performance Report
  2. Vehicle Purchase Register
  3. Fleet Stock Valuation Register
  4. Workshop & Service Report
  5. Customer Outstanding Statement
  6. Daily Cashbook (दैनिक रोजनामचा)
  7. Profit & Loss Statement (ग्रॉस लाभ व वारंटी-समायोजित शुद्ध लाभ)
  8. Operational Expenses Summary
  9. Warranty Claim Expense Audit
  10. RTO Works & Agent Payout Audit
  11. Finance & EMI Collection Statement
  12. Staff Attendance & Payroll Summary

### 16. गतिविधि व ऑडिट लॉग्स (Activity Logs & Audit Trail)
- **स्क्रीन नाम:** System Security & Operational Audit Trail
- **फाइल पाथ:** `client/src/pages/ActivityLogs.jsx` (Hash: `#activity-logs`, `#audit-logs`)
- **बैकएंड API / कंट्रोलर:** `/api/activity-logs` → `server/controllers/activityLogController.js`
- **डेटाबेस मॉडल:** `ActivityLog.js`
- **अनुमत रोल्स:** ADMIN, OWNER, MANAGER, ACCOUNTANT
- **कंट्रोल्स:** टाइमस्टैम्प, यूजरनेम, आईपी एड्रेस (`127.0.0.1`), मॉड्यूल, एक्शन (`CREATE`, `UPDATE`, `DELETE`, `LOGIN`), विस्तृत विवरण, सुरक्षा ऑडिट।

### 17. शोरूम सेटिंग्स व बैकअप (Showroom Settings & Utilities)
- **स्क्रीन नाम:** Dealership Configuration & Backup Console
- **फाइल पाथ:** `client/src/pages/Settings.jsx` (Hash: `#settings`)
- **बैकएंड API / कंट्रोलर:** `/api/settings`, `/api/backup` → `server/controllers/userController.js`, `backupController.js`
- **डेटाबेस मॉडल:** `AppSetting.js`, `User.js`, `Staff.js`
- **अनुमत रोल्स:** ADMIN, OWNER
- **कंट्रोल्स:** डीलरशिप का नाम, बिलासपुर रोड रायपुर पता, मोबाइल, ईमेल, जीएसटी सेटिंग्स, यूजर मैनेजमेंट (स्टाफ यूजर बनाना, पासवर्ड बदलना), मैनुअल डेटाबेस बैकअप (`Create Backup`), यूएसबी बैकअप यूटिलिटी, सिस्टम हेल्थ मॉनिटर।

---

## 4. संपूर्ण मोडल विंडोज इन्वेंटरी (All 9 Modals)

| मोडल नाम (Modal Name) | फाइल पाथ (File Path) | ट्रिगर स्क्रीन (Triggered From) | उद्देश्य व फॉर्म फ़ील्ड्स (Purpose & Fields) |
| :--- | :--- | :--- | :--- |
| **1. InvoiceModal** | `client/src/components/InvoiceModal.jsx` | Sales, Dashboard | बिक्री इनवॉइस / बिल ऑफ सेल का कानूनी फॉर्मेट, वाहन व ग्राहक विवरण, भुगतान ब्रेकडाउन, A4 प्रिंट। |
| **2. ReceiptModal** | `client/src/components/ReceiptModal.jsx` | Payments, Finance | नकद / बैंक भुगतान की आधिकारिक रसीद जनरेशन, थर्मल व A4 प्रिंट प्रीव्यू। |
| **3. VehicleModal** | `client/src/components/modals/VehicleModal.jsx` | Inventory | वाहन स्टॉक में नया वाहन जोड़ना या विवरण संशोधित करना। |
| **4. VehicleHistoryModal** | `client/src/components/modals/VehicleHistoryModal.jsx` | Inventory | वाहन का संपूर्ण 360-डिग्री इतिहास (खरीद, रिपेयर, पार्ट्स, ट्रांसफर, बिक्री)। |
| **5. CustomerModal** | `client/src/components/modals/CustomerModal.jsx` | Customers, Sales | नया ग्राहक जोड़ना, फोन, आधार, पैन, पता दर्ज करना। |
| **6. CustomerHistoryModal** | `client/src/components/modals/CustomerHistoryModal.jsx` | Customers | ग्राहक के सभी पिछले सौदे, खरीदी गई गाड़ियां और बकाया राशि की समयरेखा। |
| **7. SaleModal** | `client/src/components/modals/SaleModal.jsx` | Sales, Inventory | वाहन बिक्री सौदा बनाना, ग्राहक व वाहन लिंक करना, डाउन पेमेंट दर्ज करना। |
| **8. StaffModal** | `client/src/components/modals/StaffModal.jsx` | Settings, Staff | नया शोरूम कर्मचारी जोड़ना, पद, वेतन, मोबाइल दर्ज करना। |
| **9. PartModal** | `client/src/components/modals/PartModal.jsx` | Parts | नया स्पेयर पार्ट जोड़ना, SKU, स्टॉक मात्रा, न्यूनतम री-ऑर्डर स्तर सेट करना। |

---

## 5. संपूर्ण डेटाबेस मॉडल मैपिंग (All 22 MongoDB Models)

| # | मॉडल फाइल (`server/models/`) | कलेक्शन नाम | प्राथमिक उद्देश्य (Primary Business Purpose) |
| :---: | :--- | :--- | :--- |
| 1 | `ActivityLog.js` | `activitylogs` | प्रत्येक ऑपरेटर की गतिविधि, लॉगिन, और बदलाव का टाइमस्टैम्प ऑडिट। |
| 2 | `AppSetting.js` | `appsettings` | शोरूम का नाम, बिलासपुर रोड रायपुर पता, इनवॉइस उपसर्ग, टैक्स सेटिंग्स। |
| 3 | `Customer.js` | `customers` | ग्राहकों और विक्रेताओं की निर्देशिका, संपर्क, और खाता शेष। |
| 4 | `Expense.js` | `expenses` | शोरूम के सामान्य परिचालन खर्च (चाय, नाश्ता, बिजली, किराया)। |
| 5 | `FinanceAccount.js` | `financeaccounts` | शोरूम इन-हाउस वाहन बिक्री फाइनेंस, ईएमआई शिड्यूल और बाउंस ट्रैकिंग। |
| 6 | `JobCard.js` | `jobcards` | वर्कशॉप रिपेयर कार्ड, मैकेनिक, लेबर और समय ट्रैकिंग। |
| 7 | `LedgerEntry.js` | `ledgerentries` | ग्राहक खातों में डेबिट और क्रेडिट की दोहरी प्रविष्टि (Double-entry postings)। |
| 8 | `LoanRecord.js` | `loanrecords` | कार गिरवी / रिफाइनेंस लोन, मूल कागजात बंधक, मासिक ब्याज। |
| 9 | `OwnershipTransfer.js` | `ownershiptransfers`| आरटीओ ट्रांसफर, Vahan 4.0 ओटीपी, क्रेता-विक्रेता दस्तावेज। |
| 10| `PaperFinance.js` | `paperfinances` | थर्ड-पार्टी / बैंक फाइनेंस की फाइलों का सत्यापन और ट्रैकिंग। |
| 11| `Part.js` | `parts` | स्पेयर पार्ट्स इन्वेंटरी, वर्तमान स्टॉक, खरीद दर, बिक्री दर। |
| 12| `Payment.js` | `payments` | दैनिक रोकड़बही की नकद आवक और जावक (Cash IN / OUT)। |
| 13| `RtoAgentPayout.js` | `rtoagentpayouts` | आरटीओ एजेंट को थोक में दिए गए पेमेंट (20 फाइलों का बैच आदि)। |
| 14| `RtoRecord.js` | `rtorecords` | विशिष्ट आरटीओ कार्य (PUC, 1% Road Tax, HP Termination, DRC, Challan)। |
| 15| `ServiceBill.js` | `servicebills` | ग्राहक वर्कशॉप सर्विसिंग के अंतिम बिल और इनवॉइस। |
| 16| `Staff.js` | `staffs` | शोरूम कर्मचारियों की सूची, पद, मोबाइल, वेतन विवरण। |
| 17| `User.js` | `users` | सिस्टम लॉगिन क्रेडेंशियल्स, पासवर्ड हैश, यूजरनेम, रोल (`ADMIN`, `STAFF` आदि)। |
| 18| `Vehicle.js` | `vehicles` | शोरूम के सभी वाहनों का मुख्य स्टॉक, चेसिस, लैंडेड कॉस्ट, सेलिंग प्राइस। |
| 19| `VehicleDocument.js` | `vehicledocuments` | वाहनों के आरसी, बीमा, प्रदूषण और एनओसी के डिजिटल दस्तावेज। |
| 20| `VehiclePurchase.js` | `vehiclepurchases` | वाहन खरीद अनुबंध, विक्रेता विवरण, चालान, प्रारंभिक रिपेयर लागत। |
| 21| `VehicleRepair.js` | `vehiclerepairs` | रिपेयर कार्य, स्पेयर पार्ट्स खपत, 1-माह वारंटी शिकायत लागत। |
| 22| `VehicleSale.js` | `vehiclesales` | वाहन बिक्री इनवॉइस, ग्राहक, डाउन पेमेंट, लाभ, वारंटी कटौती। |

---
**ऑडिट सत्यापन:** उपरोक्त सभी 17 स्क्रीन, 9 मोडल, 22 मॉडल और 17 सब-राउटर्स वर्तमान सक्रिय कोडबेस में मौजूद हैं और सत्यापित हैं।
