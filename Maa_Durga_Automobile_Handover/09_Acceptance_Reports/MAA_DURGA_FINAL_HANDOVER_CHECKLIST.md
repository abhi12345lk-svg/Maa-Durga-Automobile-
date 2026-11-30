# Maa Durga Automobile ERP — अंतिम हैंडओवर एवं स्वीकृति चेकलिस्ट
**दस्तावेज़ कोड:** MDA-DOC-HANDOVER-01  
**शोरूम:** माँ दुर्गा ऑटोमोबाइल (Maa Durga Auto), बिलासपुर रोड, फाफाडीह, रायपुर (छ.ग.) - 492009  
**सिस्टम:** एपेक्स ड्राइवसिंक (Apex DriveSync) — स्टैंडअलोन ऑफलाइन विंडोज डेस्कटॉप ERP  
**वर्शन:** 1.0.0 (Windows x64 Production Release)  
**हैंडओवर की तिथि:** 28 नवंबर 2026  

---

## 1. स्थिति संकेतक एवं परिभाषाएं (Status Legend)

इस चेकलिस्ट में प्रत्येक मद को उसकी वास्तविक स्थिति के अनुसार स्पष्ट रूप से वर्गीकृत किया गया है:

- **`COMPLETED` (संपन्न):** कार्य, बाइनरी निर्माण, परीक्षण या दस्तावेजीकरण पूर्ण रूप से तैयार एवं डिलीवर किया जा चुका है।
- **`PENDING` (लंबित):** कार्य प्रक्रियाधीन है या शोरूम मालिक / एकाउंटेंट के व्यक्तिगत निर्णय / हस्ताक्षर की प्रतीक्षा में है।
- **`NOT PERFORMED` (भौतिक रूप से अप्रदर्शित):** विकास/परीक्षण वातावरण में हार्डवेयर अनुपलब्ध होने के कारण भौतिक परीक्षण नहीं किया गया; ऑन-साइट कमीशनिंग हेतु निर्धारित।
- **`NOT APPLICABLE` (लागू नहीं):** इस संस्करण या शोरूम परिवेश के दायरे से बाहर।

---

## 2. सॉफ्टवेयर बाइनरी एवं निष्पादन योग्य फाइलों की इन्वेंटरी (Application Binaries Inventory)

| मद (Item) | सटीक फाइल नाम (Exact Filename) | फाइल आकार (Bytes / MB) | SHA-256 अखंडता चेकसम (Checksum) | कोड साइनिंग स्थिति | डिलीवरी स्थिति |
| :--- | :--- | :---: | :--- | :---: | :---: |
| **Windows NSIS Installer** | `dist-electron\MaaDurgaERP_Setup.exe` | 124,961,501 B<br>(119.17 MB) | `F6E544F9170C19B16535F0CEC9C515611E4EF4B4D596088AF1E9273CD6C14160` | Unsigned (Private Build) | **COMPLETED** |
| **Standalone Portable EXE** | `dist-electron\MaaDurgaERP_Portable.exe` | 112,483,163 B<br>(107.27 MB) | `845A85929327F0C2C159B0BC1433363D50581C61F2726CCD624CF6B724F22C8F` | Unsigned (Private Build) | **COMPLETED** |
| **1-Click Starter Script** | `Start_Maa_Durga_ERP.bat` | 874 Bytes | `F989A3CA93EBA1CB8CB6045CD0BC571E949AD5CC40C290B22C500EE8027A19B3` | Batch Script | **COMPLETED** |
| **1-Click USB Backup Script** | `Create_Backup_To_USB.bat` | 400 Bytes | `0918C495197C936EBB90888B0575ABBA34C4E7FB1C577F174C4F267419450FF8` | Batch Script | **COMPLETED** |
| **Safe Recovery Script** | `Restore_Database.bat` | 1,709 Bytes | `70DA44B8C3ACA55B3967FD3F09691B993BE070ACEEFD96F4AFD46A9D6B5E3D09` | Batch Script | **COMPLETED** |

---

## 3. मुख्य हैंडओवर घटक चेकलिस्ट (Deliverables Checklist)

| # | घटक (Component) | संबंधित दस्तावेज़ / संदर्भ | वास्तविक स्थिति | विवरण एवं टिप्पणी |
| :-: | :--- | :--- | :---: | :--- |
| **1** | **विंडोज इंस्टालेशन सत्यापन** | `dist-electron\win-unpacked` | **COMPLETED** | Windows 11 Build 26300 पर Node v24 रनटाइम के साथ निष्पादन सत्यापित। |
| **2** | **सिंगल इंस्टेंस लॉक** | `electron/main.js` | **COMPLETED** | `app.requestSingleInstanceLock()` द्वारा एक साथ दो सॉफ्टवेयर खुलने से सुरक्षा। |
| **3** | **अनइंस्टॉलर डेटा सुरक्षा** | `package.json` NSIS Config | **COMPLETED** | `deleteAppDataOnUninstall: false` द्वारा अनइंस्टॉल पर डेटाबेस सुरक्षित। |
| **4** | **एडमिन क्रेडेंशियल्स हैंडओवर** | [MAA_DURGA_ADMIN_ACCOUNT_HANDOVER_SOP.md](file:///C:/Users/Asus/.gemini/antigravity/brain/a777c81d-2a2f-4ac7-93c2-b33a26bf8753/MAA_DURGA_ADMIN_ACCOUNT_HANDOVER_SOP.md) | **PENDING** | सुरक्षा कारणों से पासवर्ड चैट में नहीं दिए गए; व्यक्तिगत इन-पर्सन हैंडओवर लंबित। |
| **5** | **शोरूम स्टाफ प्रशिक्षण** | [MAA_DURGA_STAFF_TRAINING_CHECKLIST_HINDI.md](file:///C:/Users/Asus/.gemini/antigravity/brain/a777c81d-2a2f-4ac7-93c2-b33a26bf8753/MAA_DURGA_STAFF_TRAINING_CHECKLIST_HINDI.md) | **PENDING** | 12 मॉड्यूल्स की चेकलिस्ट तैयार; शोरूम काउंटर पर स्टाफ प्रशिक्षण सत्र प्रतीक्षित। |
| **6** | **हिंदी यूज़र ऑपरेशन्स गाइड** | [MAA_DURGA_SHOWROOM_OPERATIONS_GUIDE_HINDI.md](file:///C:/Users/Asus/.gemini/antigravity/brain/a777c81d-2a2f-4ac7-93c2-b33a26bf8753/MAA_DURGA_SHOWROOM_OPERATIONS_GUIDE_HINDI.md) | **COMPLETED** | 18 अध्यायों वाली सरल बोलचाल की हिंदी गाइड पूर्ण रूप से तैयार एवं डिलीवर। |
| **7** | **दैनिक बैकअप एवं रिकवरी SOP**| [MAA_DURGA_BACKUP_RECOVERY_SOP_HINDI.md](file:///C:/Users/Asus/.gemini/antigravity/brain/a777c81d-2a2f-4ac7-93c2-b33a26bf8753/MAA_DURGA_BACKUP_RECOVERY_SOP_HINDI.md) | **COMPLETED** | पेनड्राइव रोटेशन और सुरक्षित रीस्टोर नियमावली तैयार। |
| **8** | **भौतिक USB पेनड्राइव टेस्ट** | [MAA_DURGA_USB_PRINTER_ACCEPTANCE_FORM.md](file:///C:/Users/Asus/.gemini/antigravity/brain/a777c81d-2a2f-4ac7-93c2-b33a26bf8753/MAA_DURGA_USB_PRINTER_ACCEPTANCE_FORM.md) | **NOT PERFORMED** | सॉफ्टवेयर बैकअप इंजन सत्यापित; भौतिक पेनड्राइव ऑन-साइट लगाकर टेस्ट होगी। |
| **9** | **भौतिक प्रिंटर आउटपुट टेस्ट** | [MAA_DURGA_USB_PRINTER_ACCEPTANCE_FORM.md](file:///C:/Users/Asus/.gemini/antigravity/brain/a777c81d-2a2f-4ac7-93c2-b33a26bf8753/MAA_DURGA_USB_PRINTER_ACCEPTANCE_FORM.md) | **NOT PERFORMED** | PDF/प्रिंट स्पूलर सत्यापित; भौतिक लेजर/थर्मल प्रिंटर से पन्ना ऑन-साइट निकलेगा। |
| **10**| **पुरानी गाड़ी GST नीति निर्णय** | [MAA_DURGA_FINAL_ACCOUNTING_POLICY_APPROVAL.md](file:///C:/Users/Asus/.gemini/antigravity/brain/a777c81d-2a2f-4ac7-93c2-b33a26bf8753/MAA_DURGA_FINAL_ACCOUNTING_POLICY_APPROVAL.md) | **PENDING** | पॉलिसी 3C10-01 शोरूम मालिक / टैक्स सीए के हस्ताक्षर हेतु प्रतीक्षित (यथास्थिति)। |
| **11**| **इन-हाउस फाइनेंस लेजर निर्णय** | [MAA_DURGA_FINAL_ACCOUNTING_POLICY_APPROVAL.md](file:///C:/Users/Asus/.gemini/antigravity/brain/a777c81d-2a2f-4ac7-93c2-b33a26bf8753/MAA_DURGA_FINAL_ACCOUNTING_POLICY_APPROVAL.md) | **PENDING** | पॉलिसी 3C10-02 शोरूम मालिक / मुनीम के हस्ताक्षर हेतु प्रतीक्षित (यथास्थिति)। |
| **12**| **प्रोडक्शन डेटाबेस अखंडता** | `mongodb://127.0.0.1:27017/maa_durga_automobile` | **COMPLETED** | आधारभूत 14 रिकॉर्ड्स (6 कलेक्शन्स) बिना किसी म्यूटेशन के 100% सुरक्षित। |

---

## 4. ज्ञात सीमाएं एवं सिस्टम व्यवहार (Known Limitations & Operational Boundaries)

1. **अहस्ताक्षरित निष्पादन योग्य फाइल (Unsigned Code):**
   - यह सॉफ्टवेयर माँ दुर्गा ऑटोमोबाइल का निजी इन-हाउस समाधान है, अतः इसमें कोई पेड कमर्शियल Authenticode डिजिटल सर्टिफिकेट शामिल नहीं है।
   - पहली बार विंडोज पर सेटअप चलाने पर Windows SmartScreen *"Windows protected your PC / Unknown Publisher"* दिखाएगा।
   - स्टाफ को केवल एक बार **"More info"** पर क्लिक करके **"Run anyway"** चुनना है।
2. **लोकल डेटाबेस आधारित ऑफलाइन डिज़ाइन:**
   - सॉफ्टवेयर 100% बिना इंटरनेट के चलता है और डेटा कंप्यूटर के लोकल डिस्क पर रहता है।
   - शोरूम में कंप्यूटर का हार्डवेयर खराब होने पर डेटा केवल पेनड्राइव बैकअप से ही बचाया जा सकता है।
3. **लेखांकन नीतियां (Accounting Rules):**
   - पुरानी गाड़ियों पर मार्जिन स्कीम जीएसटी और इन-हाउस लोन ब्याज पोस्टिंग मालिक के लिखित निर्देश तक वर्तमान यथास्थिति में रहेगी।

---

## 5. शोरूम मालिक / प्रोपराइटर की टिप्पणियां (Owner Remarks)

*(शोरूम मालिक श्री ललित साहू द्वारा भरी जाएगी)*

```text
[                                                                              ]
[                                                                              ]
[                                                                              ]
[                                                                              ]
```

---

## 6. औपचारिक अंतिम हैंडओवर हस्ताक्षर (Formal Sign-Off)

### तकनीकी डिप्लॉयमेंट प्रतिनिधि द्वारा घोषणा:
> *"मैंने माँ दुर्गा ऑटोमोबाइल ERP (वर्शन 1.0.0) के सभी निर्माण बाइनरीज, चेकसम, बैच फाइल्स, सुरक्षा एसओपी और ऑपरेशन्स गाइड्स को सत्यापित करके डिलीवर कर दिया है। प्रोडक्शन डेटाबेस की पूर्ण सुरक्षा बनाए रखी गई है और कोई अनधिकृत परिवर्तन नहीं किया गया है।"*

**तकनीकी प्रतिनिधि का नाम:** ______________________________________  
**पद / एजेंसी:** वरिष्ठ सिस्टम एवं डिप्लॉयमेंट इंजीनियर  
**हस्ताक्षर:** _______________________ **दिनांक:** _____ / _____ / 2026  

---

### शोरूम प्रोपराइटर / अधिकृत हस्ताक्षरकर्ता द्वारा स्वीकृति:
> *"माँ दुर्गा ऑटोमोबाइल की ओर से मैं प्रमाणित करता हूँ कि ERP सॉफ्टवेयर बाइनरीज, इंस्टॉलर एवं संबंधित संचालन दस्तावेज़ प्राप्त हो चुके हैं। खाता हैंडओवर, स्टाफ ट्रेनिंग और भौतिक हार्डवेयर परीक्षण की लंबित प्रक्रियाओं को ऑन-साइट पूरा किया जाएगा।"*

**मालिक का नाम:** श्री ललित साहू (Lalit Sahu)  
**पद:** प्रोपराइटर / अधिकृत हस्ताक्षरकर्ता  
**शोरूम:** माँ दुर्गा ऑटोमोबाइल, रायपुर (छ.ग.)  
**हस्ताक्षर एवं सील:** _______________________ **दिनांक:** _____ / _____ / 2026  

---
*माँ दुर्गा ऑटोमोबाइल ERP — पूर्ण एवं सुरक्षित हैंडओवर अभिलेख*
