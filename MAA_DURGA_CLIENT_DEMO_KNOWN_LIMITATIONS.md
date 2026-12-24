# MAA DURGA AUTOMOBILE ERP — CLIENT DEMO KNOWN LIMITATIONS

**Environment:** Vercel Serverless Demo (`https://maa-durga-automobile-7mod.vercel.app/`)

---

1. **Online Only (Not Offline):** Vercel link requires an active internet connection and connects to MongoDB Atlas (`maa_durga_demo`). True offline operation (zero internet) is provided only by the final Windows `.exe` + Local MongoDB installation on the client's PC.
2. **Ephemeral `/tmp/storage` on Vercel:** Server-side disk backup snapshots created in `/tmp/storage` do not persist reliably across serverless cold starts. Use **Instant JSON Download** to save a copy locally during demo testing.
3. **WhatsApp Share Buttons:** Opening `wa.me` links requires internet connectivity on the user's device.
4. **Physical Hardware Printing:** Browser print preview works on Vercel; actual A4/thermal printer calibration and USB backup transfer will be verified on the client's shop PC during final handover.
5. **Accounting & Statutory Rates:** GST treatment, EMI interest/penalty rules, and sample PUC values are pending final Owner/Accountant sign-off.
