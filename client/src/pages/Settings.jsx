import React, { useState, useEffect } from 'react';
import { 
  Save, 
  Building2, 
  Percent, 
  MapPin, 
  CheckCircle2,
  FileText,
  Landmark,
  Image as ImageIcon,
  Upload,
  Trash2,
  ShieldCheck,
  Clock,
  Receipt,
  FileSpreadsheet
} from 'lucide-react';
import { api } from '../api';

const getDisplayLogo = (url) => {
  if (!url) return null;
  if (url.startsWith('data:') || url.startsWith('http://') || url.startsWith('https://') || url.startsWith('/')) {
    return url;
  }
  return `/${url}`;
};

export default function Settings({ settings = {}, onSaveSettings }) {
  const [formData, setFormData] = useState({
    showroomName: '',
    tagline: '',
    dealerLicense: '',
    gstin: '',
    currency: '₹',
    defaultTaxRate: 18.0,
    email: '',
    phone: '',
    address: '',
    operatingHours: '',
    invoicePrefix: 'INV',
    invoiceTerms: '',
    invoiceFooter: '',
    quotationPrefix: 'QUOT',
    quotationValidityDays: 30,
    quotationTerms: '',
    estimatePrefix: 'EST',
    receiptPrefix: 'RCP',
    cgstRate: 9.0,
    sgstRate: 9.0,
    cessRate: 0,
    stateCode: '27',
    stateName: 'Maharashtra',
    panNumber: '',
    cinNumber: '',
    bankName: '',
    bankAccountNo: '',
    bankIfsc: '',
    bankBranch: '',
    authorizedSignatory: '',
    signatoryName: '',
    logoUrl: ''
  });

  const [savedSuccess, setSavedSuccess] = useState(false);
  const [logoPreview, setLogoPreview] = useState(() => getDisplayLogo(settings?.logoUrl || settings?.logo_url));
  const [isUploading, setIsUploading] = useState(false);

  useEffect(() => {
    if (settings) {
      const activeLogo = settings.logoUrl || settings.logo_url || settings.logo || '';
      setFormData({
        showroomName: settings.showroomName || settings.showroom_name || 'Maa Durga Auto',
        tagline: settings.tagline || 'Authorized Automobile Dealership, Service & Spare Parts — Raipur (C.G.)',
        dealerLicense: settings.dealerLicense || settings.dealer_license || '',
        gstin: settings.gstin || settings.GSTIN || '',
        currency: settings.currency || settings.currency_symbol || '₹',
        defaultTaxRate: settings.defaultTaxRate || settings.tax_rate || 18.0,

        email: settings.email || 'contact@maadurgaautoraipur.in',
        phone: settings.phone || '',
        address: settings.address || 'Bilaspur Road, Fafadih, Raipur, Chhattisgarh - 492009',
        operatingHours: settings.operatingHours || settings.business_hours || 'Mon - Sat: 9:30 AM - 7:30 PM',
        invoicePrefix: settings.invoicePrefix || settings.invoice_prefix || 'MDA-INV',
        invoiceTerms: settings.invoiceTerms || settings.invoice_terms || '',
        invoiceFooter: settings.invoiceFooter || settings.invoice_footer || '',
        quotationPrefix: settings.quotationPrefix || settings.quotation_prefix || 'MDA-QUOT',
        quotationValidityDays: settings.quotationValidityDays || settings.quotation_validity_days || 30,
        quotationTerms: settings.quotationTerms || settings.quotation_terms || '',
        estimatePrefix: settings.estimatePrefix || settings.estimate_prefix || 'MDA-EST',
        receiptPrefix: settings.receiptPrefix || settings.receipt_prefix || 'MDA-RCP',
        cgstRate: settings.cgstRate || settings.cgst_rate || 9.0,
        sgstRate: settings.sgstRate || settings.sgst_rate || 9.0,
        cessRate: settings.cessRate || settings.cess_rate || 0,
        stateCode: settings.stateCode || settings.state_code || '22',
        stateName: settings.stateName || settings.state_name || 'Chhattisgarh',
        panNumber: settings.panNumber || settings.pan_number || '',
        cinNumber: settings.cinNumber || settings.cin_number || '',
        bankName: settings.bankName || settings.bank_name || '',
        bankAccountNo: settings.bankAccountNo || settings.bank_account_no || '',
        bankIfsc: settings.bankIfsc || settings.bank_ifsc || '',
        bankBranch: settings.bankBranch || settings.bank_branch || '',
        authorizedSignatory: settings.authorizedSignatory || settings.authorized_signatory || '',
        signatoryName: settings.signatoryName || settings.signatory_name || '',
        logoUrl: activeLogo
      });
      if (activeLogo) {
        setLogoPreview(getDisplayLogo(activeLogo));
      }
    }
  }, [settings]);

  const handleSubmit = (e) => {
    e.preventDefault();
    onSaveSettings(formData);
    setSavedSuccess(true);
    setTimeout(() => setSavedSuccess(false), 3000);
  };

  const handleLogoUpload = (e) => {
    const file = e.target.files[0];
    if (!file) return;

    if (file.size > 5 * 1024 * 1024) {
      alert('Logo file size must be less than 5 MB.');
      return;
    }

    setIsUploading(true);
    const reader = new FileReader();
    reader.onload = async (event) => {
      const base64Data = event.target.result;
      setLogoPreview(base64Data);
      setFormData(prev => ({ ...prev, logoUrl: base64Data }));
      try {
        await api.uploadLogo(base64Data);
        if (onSaveSettings) onSaveSettings({ ...formData, logoUrl: base64Data });
      } catch (err) {
        console.warn('Logo save error:', err);
        if (onSaveSettings) onSaveSettings({ ...formData, logoUrl: base64Data });
      } finally {
        setIsUploading(false);
      }
    };
    reader.onerror = () => {
      alert('Failed to read image file.');
      setIsUploading(false);
    };
    reader.readAsDataURL(file);
  };

  const handleRemoveLogo = (e) => {
    e.preventDefault();
    setLogoPreview(null);
    setFormData(prev => ({ ...prev, logoUrl: '' }));
    if (onSaveSettings) onSaveSettings({ ...formData, logoUrl: '' });
  };

  return (
    <div className="flex flex-col gap-6 max-w-5xl mx-auto pb-12">
      {/* Page Header Banner */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white dark:bg-slate-900 p-5 md:p-6 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs">
        <div>
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-xl bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-900/50 flex items-center justify-center text-red-600 dark:text-red-400">
              <Building2 size={20} />
            </div>
            <div>
              <h2 className="text-xl font-black text-slate-900 dark:text-white tracking-tight">
                Showroom Settings &amp; Configuration
              </h2>
              <p className="text-xs font-semibold text-slate-500 dark:text-slate-400 mt-0.5">
                Official Dealership Profile, GSTIN, Bank Accounts &amp; Commercial Invoicing Engine
              </p>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800/60">
            <ShieldCheck size={14} />
            <span>MongoDB Atlas Synced</span>
          </span>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="flex flex-col gap-6">
        
        {/* SECTION 1: Showroom Identity & Official Logo */}
        <div className="bg-white dark:bg-slate-900 rounded-2xl p-6 md:p-8 border border-slate-200 dark:border-slate-800 shadow-xs">
          <div className="flex items-center gap-3 pb-4 mb-6 border-b border-slate-100 dark:border-slate-800">
            <div className="w-9 h-9 rounded-lg bg-blue-50 dark:bg-blue-950/50 border border-blue-200 dark:border-blue-900/50 flex items-center justify-center text-blue-600 dark:text-blue-400">
              <Building2 size={18} />
            </div>
            <div>
              <h3 className="text-lg font-bold text-slate-900 dark:text-white">
                Showroom Identity &amp; Official Logo
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Primary business branding displayed on invoices, estimates, and customer contracts
              </p>
            </div>
          </div>

          {/* Logo Upload Card */}
          <div className="flex flex-col sm:flex-row items-start sm:items-center gap-5 p-5 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700/80 mb-6">
            <div className="relative w-36 h-28 rounded-xl border-2 border-dashed border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 flex items-center justify-center overflow-hidden shrink-0 shadow-xs">
              {logoPreview ? (
                <img
                  src={logoPreview}
                  alt="Dealership Showroom Logo"
                  className="w-full h-full object-contain p-2"
                />
              ) : (
                <div className="flex flex-col items-center justify-center p-2 text-center">
                  <ImageIcon size={32} className="text-slate-400 dark:text-slate-500 mb-1" />
                  <span className="text-[0.65rem] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">No Logo Uploaded</span>
                </div>
              )}
              {isUploading && (
                <div className="absolute inset-0 bg-white/80 dark:bg-slate-900/80 flex items-center justify-center">
                  <div className="w-6 h-6 border-2 border-red-600 border-t-transparent rounded-full animate-spin"></div>
                </div>
              )}
            </div>

            <div className="flex-1">
              <h4 className="text-sm font-bold text-slate-900 dark:text-white">
                Official Dealership Showroom Logo
              </h4>
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400 mt-1 max-w-xl leading-relaxed">
                PNG, JPG, SVG or WEBP (Max 5MB). Recommended resolution 400 × 140 px with transparent background. This logo automatically appears on all Tax Invoices, Quotations, and Dealership Delivery Challans.
              </p>

              <div className="flex flex-wrap items-center gap-3 mt-4">
                <label className="inline-flex items-center gap-2 px-4 py-2 bg-red-600 hover:bg-red-700 text-white text-xs font-bold rounded-xl cursor-pointer transition-all shadow-xs hover:shadow-sm">
                  <Upload size={14} />
                  <span>{logoPreview ? 'Change Showroom Logo' : 'Upload Showroom Logo'}</span>
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={handleLogoUpload}
                  />
                </label>

                {logoPreview && (
                  <button
                    type="button"
                    onClick={handleRemoveLogo}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-white dark:bg-slate-800 hover:bg-rose-50 dark:hover:bg-rose-950/40 text-rose-600 dark:text-rose-400 border border-rose-200 dark:border-rose-900/60 text-xs font-bold rounded-xl transition-all shadow-xs"
                  >
                    <Trash2 size={13} />
                    <span>Remove Logo</span>
                  </button>
                )}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5 mb-5">
            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 uppercase tracking-wide mb-1.5">
                Showroom Commercial Name *
              </label>
              <input
                type="text"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800/80 text-slate-900 dark:text-white font-semibold text-sm focus:border-red-600 dark:focus:border-red-500 focus:ring-2 focus:ring-red-500/20 outline-none transition-all"
                value={formData.showroomName}
                onChange={(e) => setFormData({ ...formData, showroomName: e.target.value })}
                required
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 uppercase tracking-wide mb-1.5">
                Dealer Trade License / Registration No. *
              </label>
              <input
                type="text"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800/80 text-slate-900 dark:text-white font-semibold text-sm focus:border-red-600 dark:focus:border-red-500 focus:ring-2 focus:ring-red-500/20 outline-none transition-all"
                value={formData.dealerLicense}
                onChange={(e) => setFormData({ ...formData, dealerLicense: e.target.value })}
                placeholder="e.g. MDA-RAIPUR-2024-884"
                required
              />
            </div>
          </div>

          <div className="mb-5">
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 uppercase tracking-wide mb-1.5">
              Marketing Tagline (Printed Below Name on Invoices)
            </label>
            <input
              type="text"
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800/80 text-slate-900 dark:text-white font-semibold text-sm focus:border-red-600 dark:focus:border-red-500 focus:ring-2 focus:ring-red-500/20 outline-none transition-all"
              value={formData.tagline}
              onChange={(e) => setFormData({ ...formData, tagline: e.target.value })}
              placeholder="e.g. Authorized Multi-Brand Dealership, Workshop &amp; Pre-Owned Certified Vehicles"
            />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 uppercase tracking-wide mb-1.5">
                Operating / Business Hours
              </label>
              <input
                type="text"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800/80 text-slate-900 dark:text-white font-semibold text-sm focus:border-red-600 dark:focus:border-red-500 focus:ring-2 focus:ring-red-500/20 outline-none transition-all"
                value={formData.operatingHours}
                onChange={(e) => setFormData({ ...formData, operatingHours: e.target.value })}
                placeholder="e.g. Mon - Sat: 9:30 AM - 7:30 PM"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 uppercase tracking-wide mb-1.5">
                Authorized Signatory Title
              </label>
              <input
                type="text"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800/80 text-slate-900 dark:text-white font-semibold text-sm focus:border-red-600 dark:focus:border-red-500 focus:ring-2 focus:ring-red-500/20 outline-none transition-all"
                placeholder="e.g. Managing Partner / Director"
                value={formData.authorizedSignatory}
                onChange={(e) => setFormData({ ...formData, authorizedSignatory: e.target.value })}
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 uppercase tracking-wide mb-1.5">
                Signatory Person Name (Optional)
              </label>
              <input
                type="text"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800/80 text-slate-900 dark:text-white font-semibold text-sm focus:border-red-600 dark:focus:border-red-500 focus:ring-2 focus:ring-red-500/20 outline-none transition-all"
                value={formData.signatoryName}
                onChange={(e) => setFormData({ ...formData, signatoryName: e.target.value })}
                placeholder="e.g. Rajesh Kumar Verma"
              />
            </div>
          </div>
        </div>

        {/* SECTION 2: Contact Information & Showroom Location */}
        <div className="bg-white dark:bg-slate-900 rounded-2xl p-6 md:p-8 border border-slate-200 dark:border-slate-800 shadow-xs">
          <div className="flex items-center gap-3 pb-4 mb-6 border-b border-slate-100 dark:border-slate-800">
            <div className="w-9 h-9 rounded-lg bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-900/50 flex items-center justify-center text-emerald-600 dark:text-emerald-400">
              <MapPin size={18} />
            </div>
            <div>
              <h3 className="text-lg font-bold text-slate-900 dark:text-white">
                Contact Information &amp; Dealership Location
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Official communication channels and showroom physical address for customer billing
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5 mb-5">
            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 uppercase tracking-wide mb-1.5">
                Official Email Address *
              </label>
              <input
                type="email"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800/80 text-slate-900 dark:text-white font-semibold text-sm focus:border-red-600 dark:focus:border-red-500 focus:ring-2 focus:ring-red-500/20 outline-none transition-all"
                value={formData.email}
                onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                required
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 uppercase tracking-wide mb-1.5">
                Showroom Phone / Mobile *
              </label>
              <input
                type="text"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800/80 text-slate-900 dark:text-white font-semibold text-sm focus:border-red-600 dark:focus:border-red-500 focus:ring-2 focus:ring-red-500/20 outline-none transition-all"
                value={formData.phone}
                onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                placeholder="+91 98200 12345"
                required
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 uppercase tracking-wide mb-1.5">
              Physical Showroom Address *
            </label>
            <input
              type="text"
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800/80 text-slate-900 dark:text-white font-semibold text-sm focus:border-red-600 dark:focus:border-red-500 focus:ring-2 focus:ring-red-500/20 outline-none transition-all"
              value={formData.address}
              onChange={(e) => setFormData({ ...formData, address: e.target.value })}
              required
            />
          </div>
        </div>

        {/* SECTION 3: Tax & GST Compliance Engine */}
        <div className="bg-white dark:bg-slate-900 rounded-2xl p-6 md:p-8 border border-slate-200 dark:border-slate-800 shadow-xs">
          <div className="flex items-center gap-3 pb-4 mb-6 border-b border-slate-100 dark:border-slate-800">
            <div className="w-9 h-9 rounded-lg bg-amber-50 dark:bg-amber-950/50 border border-amber-200 dark:border-amber-900/50 flex items-center justify-center text-amber-600 dark:text-amber-400">
              <Percent size={18} />
            </div>
            <div>
              <h3 className="text-lg font-bold text-slate-900 dark:text-white">
                Tax, GSTIN &amp; Regulatory Compliance Engine
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Goods and Services Tax (GST) parameters and corporate regulatory identifiers
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-5 mb-5">
            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 uppercase tracking-wide mb-1.5">
                GSTIN (Goods &amp; Services Tax ID) *
              </label>
              <input
                type="text"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800/80 text-slate-900 dark:text-white font-bold text-sm tracking-wider focus:border-red-600 dark:focus:border-red-500 focus:ring-2 focus:ring-red-500/20 outline-none transition-all uppercase"
                placeholder="e.g. 22AAAAA0000A1Z5"
                value={formData.gstin}
                onChange={(e) => setFormData({ ...formData, gstin: e.target.value.toUpperCase() })}
                required
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 uppercase tracking-wide mb-1.5">
                Currency Symbol *
              </label>
              <input
                type="text"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800/80 text-slate-900 dark:text-white font-bold text-sm focus:border-red-600 dark:focus:border-red-500 focus:ring-2 focus:ring-red-500/20 outline-none transition-all"
                value={formData.currency}
                onChange={(e) => setFormData({ ...formData, currency: e.target.value })}
                required
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 uppercase tracking-wide mb-1.5">
                PAN Number
              </label>
              <input
                type="text"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800/80 text-slate-900 dark:text-white font-semibold text-sm uppercase focus:border-red-600 dark:focus:border-red-500 focus:ring-2 focus:ring-red-500/20 outline-none transition-all"
                value={formData.panNumber}
                onChange={(e) => setFormData({ ...formData, panNumber: e.target.value.toUpperCase() })}
                placeholder="e.g. ABCDE1234F"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 uppercase tracking-wide mb-1.5">
                CIN (Corporate Identity No.)
              </label>
              <input
                type="text"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800/80 text-slate-900 dark:text-white font-semibold text-sm uppercase focus:border-red-600 dark:focus:border-red-500 focus:ring-2 focus:ring-red-500/20 outline-none transition-all"
                value={formData.cinNumber}
                onChange={(e) => setFormData({ ...formData, cinNumber: e.target.value.toUpperCase() })}
                placeholder="e.g. U50100CT2024PTC012345"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-5 mb-5">
            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 uppercase tracking-wide mb-1.5">
                GST State Code
              </label>
              <input
                type="text"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800/80 text-slate-900 dark:text-white font-bold text-sm focus:border-red-600 dark:focus:border-red-500 focus:ring-2 focus:ring-red-500/20 outline-none transition-all"
                value={formData.stateCode}
                onChange={(e) => setFormData({ ...formData, stateCode: e.target.value })}
                placeholder="22"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 uppercase tracking-wide mb-1.5">
                Registered State Name
              </label>
              <input
                type="text"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800/80 text-slate-900 dark:text-white font-semibold text-sm focus:border-red-600 dark:focus:border-red-500 focus:ring-2 focus:ring-red-500/20 outline-none transition-all"
                value={formData.stateName}
                onChange={(e) => setFormData({ ...formData, stateName: e.target.value })}
                placeholder="Chhattisgarh"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 uppercase tracking-wide mb-1.5">
                Default Automobile Tax Rate (%) *
              </label>
              <input
                type="number"
                step="0.1"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800/80 text-slate-900 dark:text-white font-bold text-sm focus:border-red-600 dark:focus:border-red-500 focus:ring-2 focus:ring-red-500/20 outline-none transition-all"
                value={formData.defaultTaxRate}
                onChange={(e) => setFormData({ ...formData, defaultTaxRate: parseFloat(e.target.value) })}
                required
              />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-5 p-4 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700/80">
            <div>
              <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 uppercase tracking-wide mb-1.5">
                CGST Split Rate (%)
              </label>
              <input
                type="number"
                step="0.1"
                className="w-full px-3.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white font-bold text-sm focus:border-red-600 dark:focus:border-red-500 outline-none transition-all"
                value={formData.cgstRate}
                onChange={(e) => setFormData({ ...formData, cgstRate: parseFloat(e.target.value) })}
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 uppercase tracking-wide mb-1.5">
                SGST Split Rate (%)
              </label>
              <input
                type="number"
                step="0.1"
                className="w-full px-3.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white font-bold text-sm focus:border-red-600 dark:focus:border-red-500 outline-none transition-all"
                value={formData.sgstRate}
                onChange={(e) => setFormData({ ...formData, sgstRate: parseFloat(e.target.value) })}
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 uppercase tracking-wide mb-1.5">
                CESS Surcharge (%)
              </label>
              <input
                type="number"
                step="0.1"
                className="w-full px-3.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white font-bold text-sm focus:border-red-600 dark:focus:border-red-500 outline-none transition-all"
                value={formData.cessRate}
                onChange={(e) => setFormData({ ...formData, cessRate: parseFloat(e.target.value) })}
              />
            </div>
          </div>
        </div>

        {/* SECTION 4: Dealership Bank Account Details */}
        <div className="bg-white dark:bg-slate-900 rounded-2xl p-6 md:p-8 border border-slate-200 dark:border-slate-800 shadow-xs">
          <div className="flex items-center gap-3 pb-4 mb-6 border-b border-slate-100 dark:border-slate-800">
            <div className="w-9 h-9 rounded-lg bg-purple-50 dark:bg-purple-950/50 border border-purple-200 dark:border-purple-900/50 flex items-center justify-center text-purple-600 dark:text-purple-400">
              <Landmark size={18} />
            </div>
            <div>
              <h3 className="text-lg font-bold text-slate-900 dark:text-white">
                Dealership Bank Account (Printed on Official Invoices)
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Client wire transfer, RTGS/NEFT/IMPS settlement details printed automatically on tax bills
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5 mb-5">
            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 uppercase tracking-wide mb-1.5">
                Bank Name
              </label>
              <input
                type="text"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800/80 text-slate-900 dark:text-white font-semibold text-sm focus:border-red-600 dark:focus:border-red-500 focus:ring-2 focus:ring-red-500/20 outline-none transition-all"
                value={formData.bankName}
                onChange={(e) => setFormData({ ...formData, bankName: e.target.value })}
                placeholder="e.g. State Bank of India"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 uppercase tracking-wide mb-1.5">
                Account Number
              </label>
              <input
                type="text"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800/80 text-slate-900 dark:text-white font-mono font-bold text-sm tracking-wide focus:border-red-600 dark:focus:border-red-500 focus:ring-2 focus:ring-red-500/20 outline-none transition-all"
                value={formData.bankAccountNo}
                onChange={(e) => setFormData({ ...formData, bankAccountNo: e.target.value })}
                placeholder="e.g. 402819203819"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 uppercase tracking-wide mb-1.5">
                IFSC Code
              </label>
              <input
                type="text"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800/80 text-slate-900 dark:text-white font-mono font-bold text-sm uppercase tracking-wide focus:border-red-600 dark:focus:border-red-500 focus:ring-2 focus:ring-red-500/20 outline-none transition-all"
                value={formData.bankIfsc}
                onChange={(e) => setFormData({ ...formData, bankIfsc: e.target.value.toUpperCase() })}
                placeholder="e.g. SBIN0001234"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 uppercase tracking-wide mb-1.5">
                Branch Location
              </label>
              <input
                type="text"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800/80 text-slate-900 dark:text-white font-semibold text-sm focus:border-red-600 dark:focus:border-red-500 focus:ring-2 focus:ring-red-500/20 outline-none transition-all"
                value={formData.bankBranch}
                onChange={(e) => setFormData({ ...formData, bankBranch: e.target.value })}
                placeholder="e.g. Fafadih Branch, Raipur"
              />
            </div>
          </div>
        </div>

        {/* SECTION 5: Document Prefixes & Terms */}
        <div className="bg-white dark:bg-slate-900 rounded-2xl p-6 md:p-8 border border-slate-200 dark:border-slate-800 shadow-xs">
          <div className="flex items-center gap-3 pb-4 mb-6 border-b border-slate-100 dark:border-slate-800">
            <div className="w-9 h-9 rounded-lg bg-pink-50 dark:bg-pink-950/50 border border-pink-200 dark:border-pink-900/50 flex items-center justify-center text-pink-600 dark:text-pink-400">
              <FileText size={18} />
            </div>
            <div>
              <h3 className="text-lg font-bold text-slate-900 dark:text-white">
                Document Prefixes &amp; Commercial Terms
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Auto-generated sequence numbering prefixes and legal disclaimer terms
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-5 mb-5">
            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 uppercase tracking-wide mb-1.5">
                Invoice Prefix
              </label>
              <input
                type="text"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800/80 text-slate-900 dark:text-white font-mono font-bold text-sm uppercase focus:border-red-600 dark:focus:border-red-500 focus:ring-2 focus:ring-red-500/20 outline-none transition-all"
                value={formData.invoicePrefix}
                onChange={(e) => setFormData({ ...formData, invoicePrefix: e.target.value.toUpperCase() })}
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 uppercase tracking-wide mb-1.5">
                Quotation Prefix
              </label>
              <input
                type="text"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800/80 text-slate-900 dark:text-white font-mono font-bold text-sm uppercase focus:border-red-600 dark:focus:border-red-500 focus:ring-2 focus:ring-red-500/20 outline-none transition-all"
                value={formData.quotationPrefix}
                onChange={(e) => setFormData({ ...formData, quotationPrefix: e.target.value.toUpperCase() })}
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 uppercase tracking-wide mb-1.5">
                Estimate Prefix
              </label>
              <input
                type="text"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800/80 text-slate-900 dark:text-white font-mono font-bold text-sm uppercase focus:border-red-600 dark:focus:border-red-500 focus:ring-2 focus:ring-red-500/20 outline-none transition-all"
                value={formData.estimatePrefix}
                onChange={(e) => setFormData({ ...formData, estimatePrefix: e.target.value.toUpperCase() })}
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 uppercase tracking-wide mb-1.5">
                Receipt Prefix
              </label>
              <input
                type="text"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800/80 text-slate-900 dark:text-white font-mono font-bold text-sm uppercase focus:border-red-600 dark:focus:border-red-500 focus:ring-2 focus:ring-red-500/20 outline-none transition-all"
                value={formData.receiptPrefix}
                onChange={(e) => setFormData({ ...formData, receiptPrefix: e.target.value.toUpperCase() })}
              />
            </div>
          </div>

          <div className="mb-5">
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 uppercase tracking-wide mb-1.5">
              Invoice Terms &amp; Conditions (Printed in Invoice Footer)
            </label>
            <textarea
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800/80 text-slate-900 dark:text-white font-medium text-sm focus:border-red-600 dark:focus:border-red-500 focus:ring-2 focus:ring-red-500/20 outline-none transition-all"
              rows={2}
              value={formData.invoiceTerms}
              onChange={(e) => setFormData({ ...formData, invoiceTerms: e.target.value })}
              placeholder="e.g. All sales are final upon delivery. Subject to Raipur (C.G.) jurisdiction only."
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 uppercase tracking-wide mb-1.5">
              Quotation Terms &amp; Conditions
            </label>
            <textarea
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800/80 text-slate-900 dark:text-white font-medium text-sm focus:border-red-600 dark:focus:border-red-500 focus:ring-2 focus:ring-red-500/20 outline-none transition-all"
              rows={2}
              value={formData.quotationTerms}
              onChange={(e) => setFormData({ ...formData, quotationTerms: e.target.value })}
              placeholder="e.g. Prices valid for 7 days from quote issue date. Vehicle allocation subject to stock availability."
            />
          </div>
        </div>

        {/* Action Button & Confirmation */}
        <div className="flex flex-col sm:flex-row items-center justify-between gap-4 p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs">
          <div>
            {savedSuccess ? (
              <div className="flex items-center gap-2 text-emerald-600 dark:text-emerald-400 font-bold text-sm">
                <CheckCircle2 size={18} />
                <span>Showroom settings saved &amp; synchronized successfully!</span>
              </div>
            ) : (
              <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                Changes apply immediately across all Invoices, Quotes, and Delivery Challans.
              </span>
            )}
          </div>
          <button
            type="submit"
            className="flex items-center justify-center gap-2 px-7 py-3 rounded-xl bg-red-600 hover:bg-red-700 text-white font-bold text-sm shadow-md hover:shadow-lg transition-all w-full sm:w-auto"
          >
            <Save size={16} />
            <span>Save Showroom Settings</span>
          </button>
        </div>
      </form>
    </div>
  );
}
