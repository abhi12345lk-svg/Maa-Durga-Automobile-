# माँ दुर्गा ऑटोमोबाइल ईआरपी — मास्टर टेस्ट निष्पादन ट्रैकर
## Maa Durga Automobile ERP — Master Test Execution & Quality Assurance Tracker
### Showroom: Bilaspur Road, Fafadih, Raipur, Chhattisgarh - 492009
**Governance Policy:** Strictly Truthful Status Accounting | **Physical Tests:** NOT PERFORMED (Pending On-Site Execution)

---

## 1. परीक्षण सारांश डैशबोर्ड (Master QA Summary Dashboard)

| श्रेणी (Category) | कुल नियोजित टेस्ट (Planned) | संपन्न (Completed) | सफल (Passed) | असफल (Failed) | असंपन्न (Not Performed) |
| :--- | :---: | :---: | :---: | :---: | :---: |
| **A. ऑथेंटिकेशन व यूजर मैनेजमेंट** | 8 | 0 | 0 | 0 | 8 |
| **B. मुख्य डैशबोर्ड व केपीआई** | 6 | 0 | 0 | 0 | 6 |
| **C. वाहन खरीद व लैंडेड कॉस्ट** | 8 | 0 | 0 | 0 | 8 |
| **D. फ्लीट स्टॉक व इन्वेंटरी** | 7 | 0 | 0 | 0 | 7 |
| **E. वर्कशॉप व 1-माह वारंटी क्लेम** | 8 | 0 | 0 | 0 | 8 |
| **F. स्पेयर पार्ट्स व ऑटो-डिडक्शन**| 5 | 0 | 0 | 0 | 5 |
| **G. ओनरशिप ट्रांसफर व Vahan OTP**| 6 | 0 | 0 | 0 | 6 |
| **H. RTO कार्य व एजेंट पेआउट** | 7 | 0 | 0 | 0 | 7 |
| **I. वाहन बिक्री व इनवॉइस** | 8 | 0 | 0 | 0 | 8 |
| **J. ग्राहक व विक्रेता डायरेक्टरी**| 5 | 0 | 0 | 0 | 5 |
| **K. इन-हाउस बिक्री फाइनेंस** | 6 | 0 | 0 | 0 | 6 |
| **L. कार रिफाइनेंस व गिरवी लोन** | 6 | 0 | 0 | 0 | 6 |
| **M. ग्राहक लेजर व दोहरी प्रविष्टि**| 5 | 0 | 0 | 0 | 5 |
| **N. दैनिक रोकड़बही व खर्च** | 6 | 0 | 0 | 0 | 6 |
| **O. व्यावसायिक व वैधानिक रिपोर्ट्स**| 6 | 0 | 0 | 0 | 6 |
| **P. सुरक्षा, बैकअप व रीस्टोर** | 8 | 0 | 0 | 0 | 8 |
| **Q. एंड-टू-एंड कनेक्टेड वर्कफ़्लो**| 10 | 0 | 0 | 0 | 10 |
| **कुल समग्र टेस्ट (Grand Total)** | **110** | **0** | **0** | **0** | **110** |

---

## 2. विस्तृत टेस्ट निष्पादन रजिस्टर (Detailed Master Execution Table)

```text
========================================================================================================================
ID      मॉड्यूल (Module)         परीक्षण नाम (Test Case Description)               प्रकार (Type)     स्थिति (Status)
========================================================================================================================
TC-01   Auth & Security          मास्टर एडमिन लॉगिन सत्यापन (Sealed Envelope)     Manual UI         NOT PERFORMED
TC-02   Auth & Security          गलत पासवर्ड रिजेक्शन व एरर अलर्ट                 Security UI       NOT PERFORMED
TC-03   Auth & Security          स्टाफ यूजर क्रिएशन (Staff Role Assignment)        RBAC Action       NOT PERFORMED
TC-04   Auth & Security          स्टाफ लॉगिन व सेटिंग्स/डिलीट प्रतिबंध जांच        RBAC Verify       NOT PERFORMED
TC-05   Dashboard                कुल फ्लीट स्टॉक संख्या व स्टेटस मिलान             Data Accuracy     NOT PERFORMED
TC-06   Dashboard                कुल पूंजी निवेश (Fleet Capital) गणना मिलान       Financial Verify  NOT PERFORMED
TC-07   Dashboard                बाउंस ईएमआई कार्ड व जब्ती अलर्ट डिस्प्ले         Alert Verify      NOT PERFORMED
TC-08   Purchase                 नई खरीद प्रविष्टि (Hero Splendor, ₹30,000)       Form Submit       NOT PERFORMED
TC-09   Purchase                 ट्रैफिक चालान दर्ज करना (₹1,000, Paid by Dealership) Cost Calc      NOT PERFORMED
TC-10   Purchase                 कुल लैंडेड कॉस्ट गणना (₹30,000 + ₹1,000 = ₹31,000) Landed Cost     NOT PERFORMED
TC-11   Inventory                इन्वेंटरी में खरीदे गए वाहन का स्वतः दिखना       Auto-Sync         NOT PERFORMED
TC-12   Inventory                360-डिग्री व्हीकल हिस्ट्री मोडल खोलना           Timeline Modal    NOT PERFORMED
TC-13   Workshop                 नया जॉब कार्ड बनाना (CG04-TEST-01)               Workflow Action   NOT PERFORMED
TC-14   Workshop                 स्पेयर पार्ट जोड़ना (Engine Oil 1L)               Parts Deduct      NOT PERFORMED
TC-15   Parts                    स्पेयर पार्ट्स स्टॉक में स्वतः -1 कटौती जांच     Inventory Sync    NOT PERFORMED
TC-16   Workshop                 जॉब कार्ड कम्पलीशन व लेबर चार्ज जोड़ना           Cost Aggregate    NOT PERFORMED
TC-17   RTO & Transfers          ओनरशिप ट्रांसफर प्रविष्टि व Vahan OTP स्टेटस    RTO Workflow      NOT PERFORMED
TC-18   RTO & Transfers          RTO एजेंट पेआउट प्रविष्टि (20 फाइलों का बैच)    Agent Batch       NOT PERFORMED
TC-19   Vehicle Sales            वाहन बिक्री प्रविष्टि (विक्रय मूल्य: ₹40,000)     Sales Action      NOT PERFORMED
TC-20   Vehicle Sales            डाउन पेमेंट (₹15,000) व बकाया राशि (₹25,000)      Balance Verify    NOT PERFORMED
TC-21   Vehicle Sales            इनवॉइस जनरेशन व A4 प्रिंट प्रीव्यू जांच          Print Rendering   NOT PERFORMED
TC-22   Customer Ledger          ग्राहक लेजर में डेबिट (₹40,000) व क्रेडिट (₹15,000) Double Entry   NOT PERFORMED
TC-23   Customer Ledger          रनिंग आउटस्टैंडिंग बैलेंस (₹25,000) का मिलान       Balance Verify    NOT PERFORMED
TC-24   Cashbook                 दैनिक रोकड़बही में नकद आवक (₹15,000) की प्रविष्टि Cashbook Inflow   NOT PERFORMED
TC-25   Warranty Claim           बिक्री के बाद 1-माह वारंटी शिकायत दर्ज करना      Warranty Claim    NOT PERFORMED
TC-26   Warranty Claim           वारंटी खर्च (₹800) का बिक्री शुद्ध लाभ से कटना   Adjusted Profit   NOT PERFORMED
TC-27   Finance Desk             इन-हाउस ईएमआई शिड्यूल जनरेशन (12 माह)             EMI Schedule      NOT PERFORMED
TC-28   Finance Desk             ईएमआई भुगतान प्रविष्टि व रसीद जनरेशन             Receipt Print     NOT PERFORMED
TC-29   Refinance Loan           कार गिरवी लोन प्रविष्टि व मूल कागजात कस्टडी लॉग Mortgage Custody  NOT PERFORMED
TC-30   Business Reports         डेबुक, स्टॉक रजिस्टर व लाभ-हानि रिपोर्ट जांच    Report Audit      NOT PERFORMED
TC-31   Backup & Recovery        यूएसबी बैकअप चलाना (Create_Backup_To_USB.bat)    Physical USB      NOT PERFORMED
TC-32   Backup & Recovery        बैकअप आर्काइव व SHA-256 हैश फाइल सत्यापन        Cryptographic     NOT PERFORMED
TC-33   Offline Operation        वाई-फाई डिस्कनेक्ट करके 100% ऑफ़लाइन कार्य जांच Offline Launch    NOT PERFORMED
========================================================================================================================
```

---

## 3. पर्यवेक्षक व परीक्षक घोषणा (Sign-Off Standard)

"उपरोक्त 110 परीक्षण जब तक भौतिक शोरूम कंप्यूटर और प्रिंटर पर संपन्न नहीं हो जाते, तब तक इस रजिस्टर की प्रत्येक प्रविष्टि सत्यनिष्ठा के साथ **असंपन्न (NOT PERFORMED)** ही रहेगी।"

**लीड तकनीकी परीक्षक (Lead QA Auditor):**  
नाम: _____________________________________ दिनांक: __________________

**शोरूम एकाउंटेंट / प्रबंधक (Accountant / Manager):**  
नाम: _____________________________________ दिनांक: __________________

**शोरूम मालिक (Showroom Owner — Mr. Lalit Sahu):**  
नाम: _____________________________________ दिनांक: __________________
