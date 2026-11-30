# माँ दुर्गा ऑटोमोबाइल ईआरपी — स्क्रीन, बटन व फॉर्म टेस्ट रजिस्टर
## Maa Durga Automobile ERP — Screen, Button & Form Control Test Register
### Showroom: Bilaspur Road, Fafadih, Raipur, Chhattisgarh - 492009
**Status Standard:** All physical UI tests initialized strictly to `MANUAL TEST PREPARED (NOT PERFORMED)`

---

## 1. परीक्षण दिशानिर्देश व सुरक्षा नियम (Testing Guidelines)

> [!CAUTION]
> **सुरक्षा व सत्यनिष्ठा नियम:**
> 1. कभी भी वास्तविक उत्पादन डेटाबेस (`maa_durga_automobile`) पर टेस्ट न करें।
> 2. केवल टेस्ट/डमी रिकॉर्ड्स (जैसे `TEST-CHASSIS-9900`, `9999900000`) का उपयोग करें।
> 3. डिलीट या म्यूटेशन करने वाले बटनों के प्रभाव को पहले समझें।
> 4. जब तक वास्तविक स्क्रीन पर बटन दबाकर परिणाम न देखा जाए, स्थिति को `NOT PERFORMED` ही रखें।

---

## 2. स्क्रीन-वार कंट्रोल व एक्शन टेस्ट टेबल्स (Screen-by-Screen Controls)

### स्क्रीन 1: लॉगिन स्क्रीन (Login Screen)
- **नेविगेशन:** ऐप लॉन्च करने पर या टॉप-राइट प्रोफाइल मेनू से "Logout" करने पर।
- **उद्देश्य:** सुरक्षित यूजर प्रमाणीकरण व रोल असाइनमेंट।
- **अनुमत रोल्स:** सभी।

| कंट्रोल (Control) | प्रकार (Type) | टेस्ट एक्शन (Action) | अपेक्षित परिणाम (Expected Result) | सत्यापन (Validation) | जोखिम (Risk) | स्थिति (Status) |
| :--- | :--- | :--- | :--- | :--- | :--- | :---: |
| **Username Input** | Text Input | टाइप करें `admin` | टेक्स्ट सही दर्ज होता है | इनपुट वैल्यू `admin` | टाइपो | `NOT PERFORMED` |
| **Password Input** | Password | दर्ज करें अधिकृत पासवर्ड | डॉट्स के रूप में सुरक्षित रहता है | मास्क इनपुट | शोल्डर सर्फिंग | `NOT PERFORMED` |
| **Password Visibility Toggle** | Icon Button | आईकॉन पर क्लिक करें | पासवर्ड टेक्स्ट दिखाई देता है / छिपता है | टॉगल स्टेट | क्रेडेंशियल एक्सपोज़ | `NOT PERFORMED` |
| **Sign In Button** | Primary Button | क्लिक करें "Sign In" | डैशबोर्ड खुलता है, टोकन सेव होता है | JWT टोकन स्टोर | ऑथेंटिकेशन फेल | `NOT PERFORMED` |
| **गलत पासवर्ड टेस्ट** | Security Test | गलत पासवर्ड दर्ज करें | "Invalid Credentials" एरर टोस्ट आता है | रेड टोस्ट अलर्ट | लॉकआउट | `NOT PERFORMED` |

---

### स्क्रीन 2: मुख्य डैशबोर्ड (Executive Dashboard)
- **नेविगेशन:** साइडबार → "Executive Dashboard" (`#dashboard`)।
- **उद्देश्य:** शोरूम का 360-डिग्री वित्तीय व परिचालन विश्लेषण।
- **अनुमत रोल्स:** सभी 7 रोल्स।

| कंट्रोल (Control) | प्रकार (Type) | टेस्ट एक्शन (Action) | अपेक्षित परिणाम (Expected Result) | सत्यापन (Validation) | जोखिम (Risk) | स्थिति (Status) |
| :--- | :--- | :--- | :--- | :--- | :--- | :---: |
| **Fleet Stock KPI Card** | Stat Card | कार्ड पर क्लिक करें | इन्वेंटरी स्क्रीन पर रीडायरेक्ट होता है | URL `#inventory` | लिंक ब्रोकन | `NOT PERFORMED` |
| **Total Investment Card**| Stat Card | आंकड़े का निरीक्षण | खरीद + रिपेयर + आरटीओ का योग दिखता है | गणना मिलान | NaN एरर | `NOT PERFORMED` |
| **Bounced EMI Card** | Alert Card | कार्ड पर क्लिक करें | बाउंस खातों की सूची फ़िल्टर होती है | फ़िल्टर एक्टिव | गणना विसंगति | `NOT PERFORMED` |
| **Vehicle Seized Card** | Warning Card| कार्ड पर क्लिक करें | जब्त गाड़ियों का स्टेटस लोड होता है | सूची प्रदर्शन | गलत स्टेटस | `NOT PERFORMED` |
| **Refresh Stats Button**| Icon Button | क्लिक करें रिफ्रेश | आंकड़े 1 सेकंड में री-फैच होते हैं | लोडिंग स्पिनर | फ्रीज | `NOT PERFORMED` |

---

### स्क्रीन 3: वाहन खरीद (Vehicle Purchases)
- **नेविगेशन:** साइडबार → "Vehicle Purchases" (`#purchases`)।
- **उद्देश्य:** वाहन खरीद प्रविष्टि, चालान व सेलर विवरण दर्ज करना।
- **अनुमत रोल्स:** ADMIN, OWNER, MANAGER, ACCOUNTANT, SALES_EXECUTIVE, STAFF।

| कंट्रोल (Control) | प्रकार (Type) | टेस्ट एक्शन (Action) | अपेक्षित परिणाम (Expected Result) | सत्यापन (Validation) | जोखिम (Risk) | स्थिति (Status) |
| :--- | :--- | :--- | :--- | :--- | :--- | :---: |
| **"New Purchase" Button** | Action Button | क्लिक करें | खरीद फॉर्म खुलता है | फॉर्म विजिबल | मोडल एरर | `NOT PERFORMED` |
| **Seller Name & Phone** | Inputs | दर्ज करें `Test Seller`, `9893000000` | अनिवार्य फ़ील्ड मान्य होते हैं | इनपुट वैलिडेशन | डेटा लॉस | `NOT PERFORMED` |
| **Reg No & VIN** | Inputs | दर्ज करें `CG04-TEST-99`, चेसिस | अपरकेस में कन्वर्ट होकर सेव होता है | ऑटो-कैपिटलाइजेशन | डुप्लीकेट VIN | `NOT PERFORMED` |
| **Purchase Cost Input** | Number | दर्ज करें `50000` | खरीद मूल्य दर्ज होता है | संख्यात्मक मान | नेगेटिव नंबर | `NOT PERFORMED` |
| **Challan Amount Input** | Number | दर्ज करें `1000` | चालान राशि दर्ज होती है | संख्यात्मक मान | गलत इनपुट | `NOT PERFORMED` |
| **Challan Paid By Dropdown**| Select | चुनें `Dealership / Business` | यह ₹1000 टोटल कॉस्ट में जुड़ जाता है | लैंडेड कॉस्ट ₹51000 | गणना विसंगति | `NOT PERFORMED` |
| **Save Purchase Button** | Submit | फॉर्म भरकर सेव दबाएं | खरीद सेव होती है, स्टॉक 1 बढ़ता है | टोस्ट व लिस्टिंग | डेटाबेस एरर | `NOT PERFORMED` |
| **Cancel Purchase Button** | Destructive | परमानेंट डिलीट / कैंसिल | चेतावनी डायलॉग खुलता है | कन्फर्मेशन बॉक्स | अनपेक्षित डिलीट | `NOT PERFORMED` |

---

### स्क्रीन 4: वाहन स्टॉक व इन्वेंटरी (Vehicle Fleet Stock)
- **नेविगेशन:** साइडबार → "Vehicle Fleet Stock" (`#inventory`)।
- **उद्देश्य:** स्टॉक स्थिति, लैंडेड कॉस्ट, सेलिंग प्राइस और वाहन टाइमलाइन देखना।
- **अनुमत रोल्स:** सभी 7 रोल्स।

| कंट्रोल (Control) | प्रकार (Type) | टेस्ट एक्शन (Action) | अपेक्षित परिणाम (Expected Result) | सत्यापन (Validation) | जोखिम (Risk) | स्थिति (Status) |
| :--- | :--- | :--- | :--- | :--- | :--- | :---: |
| **Search Filter Input** | Search Bar | टाइप करें `Hero` या गाड़ी नंबर | तुरंत मैचिंग गाड़ियां फ़िल्टर होती हैं | रियल-टाइम फ़िल्टरिंग | क्रैश | `NOT PERFORMED` |
| **Status Dropdown** | Select | चुनें `Available` / `Under Repair` | केवल चयनित स्टेटस की गाड़ियां दिखती हैं | टेबल अपडेट | गलत काउंट | `NOT PERFORMED` |
| **Vehicle Detail Button**| Icon Button | किसी गाड़ी की रो पर क्लिक करें | वाहन मोडल (`VehicleModal`) खुलता है | पूर्ण विवरण प्रदर्शन | मिसिंग डेटा | `NOT PERFORMED` |
| **360 Timeline Button** | Action Link | "History" बटन दबाएं | `VehicleHistoryModal` खुलता है | खरीद, रिपेयर, आरटीओ टाइमलाइन | डेटा मिसमैच | `NOT PERFORMED` |
| **Selling Price Field** | Number | सेलिंग प्राइस अपडेट करें | अपेक्षित मुनाफा (`expected_profit`) बदलता है | डायनामिक मार्जिन | शून्य मूल्य | `NOT PERFORMED` |

---

### स्क्रीन 5: वर्कशॉप व जॉब कार्ड्स (Vehicle Repairs & Job Cards)
- **नेविगेशन:** साइडबार → "Vehicle Repairs & Job Cards" (`#repairs`)।
- **उद्देश्य:** रिपेयरिंग, स्पेयर पार्ट्स खपत और 1-माह वारंटी क्लेम ट्रैकिंग।
- **अनुमत रोल्स:** ADMIN, OWNER, MANAGER, WORKSHOP, STAFF।

| कंट्रोल (Control) | प्रकार (Type) | टेस्ट एक्शन (Action) | अपेक्षित परिणाम (Expected Result) | सत्यापन (Validation) | जोखिम (Risk) | स्थिति (Status) |
| :--- | :--- | :--- | :--- | :--- | :--- | :---: |
| **"New Job Card" Button** | Action Button | क्लिक करें | जॉब कार्ड फॉर्म खुलता है | फॉर्म विजिबल | लोड फेल | `NOT PERFORMED` |
| **Workflow Selector** | Radio / Tab | चुनें `WARRANTY_CLAIM` | वारंटी इनवॉइस लिंकिंग फ़ील्ड्स खुलते हैं | इनवॉइस खोज बॉक्स | गलत वर्कफ़्लो | `NOT PERFORMED` |
| **Add Spare Part Button** | Dynamic Form | पार्ट चुनें व मात्रा `1` डालें | पार्ट्स इन्वेंटरी से स्टॉक -1 घटता है | पार्ट्स डिडक्शन | नेगेटिव स्टॉक | `NOT PERFORMED` |
| **Labour Charges Input** | Number | दर्ज करें `500` | टोटल रिपेयर कॉस्ट में ₹500 जुड़ता है | कुल योग अपडेट | गलत योग | `NOT PERFORMED` |
| **Status Dropdown** | Select | `Open` → `In Progress` → `Completed`| वर्कशॉप स्टेटस अपडेट होता है | स्थिति बदलाव | लॉक एरर | `NOT PERFORMED` |
| **वारंटी मुनाफा समायोजन** | Business Logic| वारंटी रिपेयर पूरा करें | बिकी गाड़ी के शुद्ध लाभ से खर्च कटता है | `adjustedNetProfit` | लाभ विकृति | `NOT PERFORMED` |

---

### स्क्रीन 6: स्पेयर पार्ट्स इन्वेंटरी (Auto Parts & Stock)
- **नेविगेशन:** साइडबार → "Auto Parts & Stock" (`#parts`)।
- **उद्देश्य:** ऑटो पार्ट्स का स्टॉक, खरीद/बिक्री दर और री-ऑर्डर अलर्ट प्रबंधित करना।
- **अनुमत रोल्स:** ADMIN, OWNER, MANAGER, WORKSHOP, ACCOUNTANT।

| कंट्रोल (Control) | प्रकार (Type) | टेस्ट एक्शन (Action) | अपेक्षित परिणाम (Expected Result) | सत्यापन (Validation) | जोखिम (Risk) | स्थिति (Status) |
| :--- | :--- | :--- | :--- | :--- | :--- | :---: |
| **"Add New Part" Button** | Action Button | क्लिक करें | `PartModal` खुलता है | मोडल लोड | फॉर्म एरर | `NOT PERFORMED` |
| **Part Name & SKU** | Inputs | दर्ज करें `Engine Oil 4T`, `SKU-OIL-01`| पार्ट की मास्टर प्रविष्टि होती है | टेबल लिस्टिंग | डुप्लीकेट SKU | `NOT PERFORMED` |
| **Stock Inward Button** | Table Action | "+ Stock Inward" पर क्लिक करें | स्टॉक मात्रा बढ़ती है | मात्रा अपडेट | गलत गणना | `NOT PERFORMED` |
| **Low Stock Badge** | Visual Badge | स्टॉक न्यूनतम स्तर से कम करें | लाल 'Low Stock' चेतावनी बैज आता है | विजुअल अलर्ट | मिसिंग अलर्ट | `NOT PERFORMED` |

---

### स्क्रीन 7: ओनरशिप ट्रांसफर (Ownership Transfers)
- **नेविगेशन:** साइडबार → "Ownership Transfers" (`#transfers`)।
- **उद्देश्य:** क्रेता-विक्रेता आरटीओ फाइल व Vahan 4.0 ओटीपी ट्रैकिंग।
- **अनुमत रोल्स:** ADMIN, OWNER, MANAGER, SALES_EXECUTIVE, STAFF।

| कंट्रोल (Control) | प्रकार (Type) | टेस्ट एक्शन (Action) | अपेक्षित परिणाम (Expected Result) | सत्यापन (Validation) | जोखिम (Risk) | स्थिति (Status) |
| :--- | :--- | :--- | :--- | :--- | :--- | :---: |
| **"New Transfer" Button** | Action Button | क्लिक करें | ट्रांसफर फॉर्म खुलता है | फॉर्म विजिबल | लोड फेल | `NOT PERFORMED` |
| **Seller & Buyer OTP Status**| Dropdown | `Pending` से `Verified` करें | ओटीपी सत्यापन तारीख दर्ज होती है | Vahan सत्यापन | अनुचित स्टेटस | `NOT PERFORMED` |
| **RTO Agent Fee Input** | Number | दर्ज करें `1500` | एजेंट फीस ट्रांसफर रिकॉर्ड में जुड़ती है | कुल आरटीओ खर्च | फीस भूलना | `NOT PERFORMED` |
| **Status Progression** | Select | `In Process` → `Completed` | ट्रांसफर पूरा होता है, तारीख दर्ज होती है | ट्रांसफर पूर्णता | पेंडिंग फाइल | `NOT PERFORMED` |

---

### स्क्रीन 8: आरटीओ प्रबंधन (RTO Management)
- **नेविगेशन:** साइडबार → "RTO Management" (`#rto`)।
- **उद्देश्य:** 12 आरटीओ सेवाओं व एजेंट थोक पेआउट का रिकॉर्ड।
- **अनुमत रोल्स:** ADMIN, OWNER, MANAGER, SALES_EXECUTIVE, STAFF।

| कंट्रोल (Control) | प्रकार (Type) | टेस्ट एक्शन (Action) | अपेक्षित परिणाम (Expected Result) | सत्यापन (Validation) | जोखिम (Risk) | स्थिति (Status) |
| :--- | :--- | :--- | :--- | :--- | :--- | :---: |
| **Service Type Dropdown**| Select | चुनें `PUC` / `DRC` / `HP Termination` | चुनी गई विशिष्ट सेवा दर्ज होती है | 12 श्रेणियां | गलत श्रेणी | `NOT PERFORMED` |
| **"Record Agent Payout"**| Action Button | क्लिक करें थोक पेआउट बटन | एजेंट पेआउट फॉर्म खुलता है | पेआउट मोडल | फॉर्म एरर | `NOT PERFORMED` |
| **Total Files Input** | Number | दर्ज करें `20` (फाइलों की संख्या) | 20 फाइलों का बैच बनता है | बैच प्रविष्टि | गलत संख्या | `NOT PERFORMED` |
| **Vehicle Reg List** | Tags Input | 20 गाड़ियों के नंबर जोड़ें | गाड़ियां बैच में लिंक होती हैं | टैग लिस्ट | मिसिंग वाहन | `NOT PERFORMED` |
| **Amount Paid to Agent** | Number | दर्ज करें `10000` | एजेंट के नाम ₹10000 का खर्च दर्ज | कैशबुक आउटफ्लो | हिसाब गड़बड़ | `NOT PERFORMED` |

---

### स्क्रीन 9: वाहन बिक्री व इनवॉइस (Vehicle Sales)
- **नेविगेशन:** साइडबार → "Vehicle Sales & Deals" (`#sales`)।
- **उद्देश्य:** वाहन बेचना, डाउन पेमेंट लेना और इनवॉइस जनरेट करना।
- **अनुमत रोल्स:** ADMIN, OWNER, MANAGER, ACCOUNTANT, SALES_EXECUTIVE, STAFF।

| कंट्रोल (Control) | प्रकार (Type) | टेस्ट एक्शन (Action) | अपेक्षित परिणाम (Expected Result) | सत्यापन (Validation) | जोखिम (Risk) | स्थिति (Status) |
| :--- | :--- | :--- | :--- | :--- | :--- | :---: |
| **"New Sale" Button** | Action Button | क्लिक करें | `SaleModal` खुलता है | मोडल विजिबल | लोड फेल | `NOT PERFORMED` |
| **Vehicle Selector** | Dropdown | उपलब्ध गाड़ी चुनें | गाड़ी का खरीद मूल्य व रिपेयर खर्च दिखता है | ऑटो-पॉप्युलेशन | सोल्ड गाड़ी | `NOT PERFORMED` |
| **Sale Price & Down Payment**| Inputs | दर्ज करें सेलिंग प्राइस व डाउन पेमेंट | शेष राशि (`balanceDue`) स्वतः निकलती है | बैलेंस कैलकुलेशन | नेगेटिव बैलेंस | `NOT PERFORMED` |
| **"View Invoice" Button** | Table Action | बिक्री रो पर इनवॉइस दबाएं | `InvoiceModal` खुलता है | इनवॉइस प्रीव्यू | रेंडर क्रैश | `NOT PERFORMED` |
| **Print / PDF Button** | Modal Action | इनवॉइस में प्रिंट दबाएं | ब्राउज़र का सिस्टम प्रिंट डायलॉग खुलता है | A4 प्रिंट प्रीव्यू | लेआउट ब्रेक | `NOT PERFORMED` |

---

### स्क्रीन 10: फाइनेंस व लोन डेस्क (Finance & Refinance)
- **नेविगेशन:** साइडबार → "Finance & Ledger" (`#finance-accounts`) एवं "Refinance & Cash Loans" (`#paper-finance`)।
- **उद्देश्य:** इन-हाउस ईएमआई और कार गिरवी रखकर दिए गए लोन का प्रबंधन।
- **अनुमत रोल्स:** ADMIN, OWNER, MANAGER, ACCOUNTANT।

| कंट्रोल (Control) | प्रकार (Type) | टेस्ट एक्शन (Action) | अपेक्षित परिणाम (Expected Result) | सत्यापन (Validation) | जोखिम (Risk) | स्थिति (Status) |
| :--- | :--- | :--- | :--- | :--- | :--- | :---: |
| **Create Finance Account**| Form Submit | ग्राहक, वाहन, किस्तें दर्ज करें | ईएमआई शिड्यूल (`emiSchedule`) बनता है | 12 किस्तों की टेबल | ब्याज त्रुटि | `NOT PERFORMED` |
| **Record EMI Payment** | Table Action | किस्त पर "Pay" दबाएं | रसीद बनती है, बकाया घटता है | रसीद नंबर | गलत कटौती | `NOT PERFORMED` |
| **Mark EMI Bounced** | Status Action | किस्त को `Bounced` मार्क करें | बाउंस चार्ज जुड़ता है, डैशबोर्ड पर अलर्ट | बाउंस पेनाल्टी | गलत खाता | `NOT PERFORMED` |
| **Documents Held Field** | Loan Form | 'Original RC Smart Card, Cheques' | गिरवी रखे कागजात का रिकॉर्ड सेव होता है | कस्टडी लॉग | दस्तावेज खोना | `NOT PERFORMED` |
| **Seize Vehicle Button** | Status Action | `vehicleSeizedStatus: 'Seized'` | वाहन जब्ती का अलर्ट सक्रिय होता है | जब्ती रजिस्टर | अनधिकृत जब्ती| `NOT PERFORMED` |

---

## 3. फॉर्म वैलिडेशन टेस्ट मैट्रिक्स (Critical Form Validation Standards)

प्रत्येक फॉर्म (Purchase, Sale, Job Card, Customer, Part) पर निम्नलिखित 7 परीक्षण लागू होंगे:

```text
┌──────────────────────────────┬─────────────────────────────────────────────────┬──────────────────┐
│ फॉर्म टेस्ट प्रकार (Type)     │ टेस्ट इनपुट / प्रक्रिया (Test Procedure)        │ अपेक्षित परिणाम  │
├──────────────────────────────┼─────────────────────────────────────────────────┼──────────────────┤
│ 1. Valid Input Test          │ सभी आवश्यक फ़ील्ड्स सही प्रारूप में भरें         │ फॉर्म सेव सफल    │
│ 2. Missing Required Field    │ नाम या मोबाइल खाली छोड़कर सेव दबाएं             │ रेड फील्ड एरर    │
│ 3. Invalid Input Test        │ मोबाइल में अक्षर या कीमत में नेगेटिव संख्या डालें│ इनपुट रिजेक्शन   │
│ 4. Duplicate Record Test     │ पहले से मौजूद चेसिस या ईमेल दोबारा दर्ज करें     │ डुप्लीकेट चेतावनी│
│ 5. Cancel / Close Test       │ बिना सेव किए 'Cancel' या 'X' दबाएं              │ कोई डेटा सेव नहीं│
│ 6. Save & Reopen Test        │ सेव करने के बाद एडिट खोलकर सभी फ़ील्ड्स जांचें  │ डेटा हूबहू बरकरार│
│ 7. Role Permission Test      │ स्टाफ अकाउंट से लॉगिन करके डिलीट बटन जांचें     │ डिलीट बटन अदृश्य │
└──────────────────────────────┴─────────────────────────────────────────────────┴──────────────────┘
```
