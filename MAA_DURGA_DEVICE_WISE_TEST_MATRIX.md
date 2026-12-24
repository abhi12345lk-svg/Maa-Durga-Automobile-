# MAA DURGA AUTOMOBILE ERP — DEVICE-WISE TEST MATRIX

**Test Date:** 2026-12-02  
**Build Status:** `npm --prefix client run build` — **PASS** (`0` errors).  
**Automated Browser Emulation Status:** **BLOCKED** (Chrome DevTools remote debugging `DevToolsActivePort` was not enabled on the host machine).  
**Physical Device Testing Status:** **NOT PERFORMED** (Requires manual verification on physical phones/tablets).

---

## Viewport Test Matrix

| Viewport Width | Device Category | Test Type | Status | Notes |
|---|---|---|---|---|
| **320px** | Small Mobile (SE) | Simulated / Manual | **NOT PERFORMED** | Responsive `grid-cols-1` & `96vw` modal rules applied in code. |
| **360px** | Small Android | Simulated / Manual | **NOT PERFORMED** | Responsive `grid-cols-1` & touch scroll applied in code. |
| **375px** | Standard Mobile | Browser Emulation | **BLOCKED** | Blocked on Chrome DevTools remote debugging (`DevToolsActivePort` ENOENT). |
| **390px** | Modern iPhone | Simulated / Manual | **NOT PERFORMED** | Ready for manual check via `Ctrl + Shift + M`. |
| **414px** | Large Phone | Simulated / Manual | **NOT PERFORMED** | Ready for manual check via `Ctrl + Shift + M`. |
| **480px** | Phablet | Simulated / Manual | **NOT PERFORMED** | Ready for manual check via `Ctrl + Shift + M`. |
| **768px** | Tablet (Portrait) | Browser Emulation | **BLOCKED** | Blocked on Chrome DevTools remote debugging. |
| **820px** | iPad Air | Simulated / Manual | **NOT PERFORMED** | Ready for manual check via `Ctrl + Shift + M`. |
| **1024px** | Tablet (Landscape) | Simulated / Manual | **NOT PERFORMED** | Sidebar & 2–4 column grids active. |
| **1280px** | Small Laptop | Simulated / Manual | **NOT PERFORMED** | Ready for manual check. |
| **1366px** | Standard Laptop | Browser Emulation | **BLOCKED** | Blocked on Chrome DevTools remote debugging; right-edge 10% gap fixed in `index.css`. |
| **1440px** | Desktop Monitor | Simulated / Manual | **NOT PERFORMED** | Ready for manual check. |
| **1920px** | Full HD Monitor | Browser Emulation | **BLOCKED** | Blocked on Chrome DevTools remote debugging. |
| **2560px** | QHD / Large Display | Simulated / Manual | **NOT PERFORMED** | Ready for manual check. |

---

## How to Run Remaining Manual Viewport Checks:
1. Open `http://localhost:3000` in Chrome.
2. Press `F12` → `Ctrl + Shift + M` (Toggle Device Toolbar).
3. Test `375px`, `768px`, `1366px`, and `1920px` across **Dashboard**, **Purchases**, **Inventory**, **Repairs**, **Sales**, **Cashbook**, and **Settings**.
