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
  FileSpreadsheet,
  Database,
  Download,
  RefreshCw,
  AlertTriangle,
  HardDrive,
  UploadCloud,
  FileCheck,
  Calendar,
  Layers,
  X
} from 'lucide-react';
import { api } from '../api';
import { canEditSettings, canManageBackups } from '../utils/permissions';

const getDisplayLogo = (url) => {
  if (!url) return null;
  if (url.startsWith('data:') || url.startsWith('http://') || url.startsWith('https://') || url.startsWith('/')) {
    return url;
  }
  return `/${url}`;
};

export default function Settings({ settings = {}, onSaveSettings, currentUser }) {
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
    stateCode: '22',
    stateName: 'Chhattisgarh',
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

  // Database Backup Engine state
  const [backups, setBackups] = useState([]);
  const [backupHealth, setBackupHealth] = useState(null);
  const [isBackingUp, setIsBackingUp] = useState(false);
  const [backupMsg, setBackupMsg] = useState(null);
  const [isRestoring, setIsRestoring] = useState(false);

  const loadBackups = async () => {
    try {
      const res = await api.getBackupList();
      if (res?.backups) setBackups(res.backups);
      if (res?.health) setBackupHealth(res.health);
    } catch (err) {
      console.warn('Failed to load database backups:', err);
    }
  };

  useEffect(() => {
    loadBackups();
  }, []);

  const handleDownloadBackup = async (filename) => {
    try {
      const token = localStorage.getItem('apex_token') || sessionStorage.getItem('drivesync_token');
      const downloadUrl = api.getBackupDownloadUrl(filename);
      const response = await fetch(downloadUrl, {
        headers: token ? { Authorization: `Bearer ${token}` } : {}
      });
      if (!response.ok) {
        throw new Error(`Download failed (${response.status})`);
      }
      const blob = await response.blob();
      const blobUrl = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = blobUrl;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(blobUrl);
    } catch (err) {
      setBackupMsg({ type: 'error', text: err.message || 'Failed to download backup file.' });
    }
  };

  const handleCreateManualBackup = async (e) => {
    if (e && e.preventDefault) e.preventDefault();
    try {
      setIsBackingUp(true);
      setBackupMsg(null);
      const res = await api.createBackup({
        performedBy: 'Maa Durga Auto Admin',
        userRole: 'ADMIN'
      });
      if (res?.success) {
        setBackupMsg({
          type: 'success',
          text: `In-App Backup created successfully! ${res.totalRecords} records across ${res.totalCollections} collections saved to "${res.filename}" (${res.size}).`
        });
        await handleDownloadBackup(res.filename);
        await loadBackups();
      } else {
        setBackupMsg({ type: 'error', text: res?.error || 'Failed to generate database backup.' });
      }
    } catch (err) {
      setBackupMsg({ type: 'error', text: err.message || 'Backup generation encountered an error.' });
    } finally {
      setIsBackingUp(false);
    }
  };

  const handleDeleteBackup = async (filename) => {
    if (!window.confirm(`Are you sure you want to delete backup "${filename}"?`)) return;
    try {
      await api.deleteBackup(filename);
      setBackups(prev => prev.filter(b => b.filename !== filename));
      setBackupMsg({ type: 'success', text: `Backup file "${filename}" removed from storage.` });
    } catch (err) {
      setBackupMsg({ type: 'error', text: 'Failed to delete backup file.' });
    }
  };

  const handleRestoreFile = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async (evt) => {
      try {
        const parsed = JSON.parse(evt.target.result);
        if (!parsed.collections) {
          alert('Invalid backup file. Missing "collections" root block.');
          return;
        }
        const recordCount = parsed.metadata?.totalRecords || Object.values(parsed.collections).reduce((acc, c) => acc + (Array.isArray(c) ? c.length : 0), 0);
        if (!window.confirm(`CRITICAL WARNING: You are about to restore the database from "${file.name}". This will replace existing showroom data with ${recordCount} records across ${Object.keys(parsed.collections).length} collections. Proceed?`)) {
          return;
        }
        setIsRestoring(true);
        const res = await api.restoreBackup({ backupData: parsed, performedBy: 'Maa Durga Auto Admin' });
        if (res?.success) {
          alert(`Database restored successfully! ${res.totalRestored} records reloaded.`);
          window.location.reload();
        } else {
          alert('Database restore failed: ' + (res?.error || 'Unknown error'));
        }
      } catch (err) {
        alert('Could not parse backup file: ' + err.message);
      } finally {
        setIsRestoring(false);
      }
    };
    reader.readAsText(file);
  };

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
      <div className="settings-card flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-5 md:p-6 rounded-2xl shadow-xs">
        <div>
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-xl bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-900/50 flex items-center justify-center text-red-600 dark:text-red-400">
              <Building2 size={20} />
            </div>
            <div>
              <h2 className="text-xl font-black tracking-tight">
                Showroom Settings &amp; Configuration
              </h2>
              <p className="settings-subtext font-semibold mt-0.5">
                Dealership profile, GST, bank &amp; invoice config.
              </p>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-3 flex-wrap">
          <button
            type="button"
            onClick={handleCreateManualBackup}
            disabled={isBackingUp}
            className="flex items-center gap-2 px-3.5 py-1.5 rounded-lg text-xs font-bold text-blue-700 dark:text-blue-300 bg-blue-50 dark:bg-blue-950/60 border border-blue-200 dark:border-blue-800/60 hover:bg-blue-100 dark:hover:bg-blue-900/60 transition-colors cursor-pointer disabled:opacity-50"
            title="Create instant in-app database backup"
          >
            {isBackingUp ? (
              <>
                <RefreshCw size={13} className="animate-spin" />
                <span>Backing Up...</span>
              </>
            ) : (
              <>
                <Download size={13} />
                <span>Manual Backup</span>
              </>
            )}
          </button>
          <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800/60">
            <ShieldCheck size={14} />
            <span>MongoDB Atlas Synced</span>
          </span>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="flex flex-col gap-6">
        
        {/* SECTION 1: Showroom Identity & Official Logo */}
        <div className="settings-card rounded-2xl p-6 md:p-8 shadow-xs">
          <div className="flex items-center gap-3 p-3.5 px-4 mb-6 rounded-xl bg-blue-50/70 dark:bg-blue-950/40 border border-blue-200/70 dark:border-blue-900/40">
            <div className="w-9 h-9 rounded-lg bg-blue-100 dark:bg-blue-900/60 border border-blue-200 dark:border-blue-800 flex items-center justify-center text-blue-600 dark:text-blue-300">
              <Building2 size={18} />
            </div>
            <div>
              <h3 className="text-base font-bold text-blue-950 dark:text-blue-200 uppercase tracking-wider">
                1. Showroom Identity &amp; Official Logo
              </h3>
              <p className="text-xs text-blue-800/80 dark:text-blue-300/80 font-medium">
                Showroom branding on invoices and quotes.
              </p>
            </div>
          </div>

          {/* Logo Upload Card */}
          <div className="settings-inner-box flex flex-col sm:flex-row items-start sm:items-center gap-5 p-5 rounded-xl mb-6">
            <div className="settings-inner-box relative w-36 h-28 rounded-xl border-2 border-dashed flex items-center justify-center overflow-hidden shrink-0 shadow-xs">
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
              <h4 className="text-sm font-bold">
                Official Dealership Showroom Logo
              </h4>
              <p className="settings-subtext font-medium mt-1 max-w-xl leading-relaxed">
                PNG, JPG, SVG or WEBP (Max 5MB). Displayed on all invoices &amp; quotes.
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
              <label className="settings-label">
                Showroom Commercial Name *
              </label>
              <input
                type="text"
                className="settings-input w-full px-3.5 py-2.5 rounded-xl font-semibold text-sm outline-none"
                value={formData.showroomName}
                onChange={(e) => setFormData({ ...formData, showroomName: e.target.value })}
                required
              />
            </div>
            <div>
              <label className="settings-label">
                Dealer Trade License / Registration No. *
              </label>
              <input
                type="text"
                className="settings-input w-full px-3.5 py-2.5 rounded-xl font-semibold text-sm outline-none"
                value={formData.dealerLicense}
                onChange={(e) => setFormData({ ...formData, dealerLicense: e.target.value })}
                placeholder="e.g. MDA-RAIPUR-2024-884"
                required
              />
            </div>
          </div>

          <div className="mb-5">
            <label className="settings-label">
              Marketing Tagline (Printed Below Name on Invoices)
            </label>
            <input
              type="text"
              className="settings-input w-full px-3.5 py-2.5 rounded-xl font-semibold text-sm outline-none"
              value={formData.tagline}
              onChange={(e) => setFormData({ ...formData, tagline: e.target.value })}
              placeholder="e.g. Authorized Multi-Brand Dealership, Workshop &amp; Pre-Owned Certified Vehicles"
            />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            <div>
              <label className="settings-label">
                Operating / Business Hours
              </label>
              <input
                type="text"
                className="settings-input w-full px-3.5 py-2.5 rounded-xl font-semibold text-sm outline-none"
                value={formData.operatingHours}
                onChange={(e) => setFormData({ ...formData, operatingHours: e.target.value })}
                placeholder="e.g. Mon - Sat: 9:30 AM - 7:30 PM"
              />
            </div>
            <div>
              <label className="settings-label">
                Authorized Signatory Title
              </label>
              <input
                type="text"
                className="settings-input w-full px-3.5 py-2.5 rounded-xl font-semibold text-sm outline-none"
                placeholder="e.g. Managing Partner / Director"
                value={formData.authorizedSignatory}
                onChange={(e) => setFormData({ ...formData, authorizedSignatory: e.target.value })}
              />
            </div>
            <div>
              <label className="settings-label">
                Signatory Person Name (Optional)
              </label>
              <input
                type="text"
                className="settings-input w-full px-3.5 py-2.5 rounded-xl font-semibold text-sm outline-none"
                value={formData.signatoryName}
                onChange={(e) => setFormData({ ...formData, signatoryName: e.target.value })}
                placeholder="e.g. Rajesh Kumar Verma"
              />
            </div>
          </div>
        </div>

        {/* SECTION 2: Contact Information & Showroom Location */}
        <div className="settings-card rounded-2xl p-6 md:p-8 shadow-xs">
          <div className="flex items-center gap-3 p-3.5 px-4 mb-6 rounded-xl bg-emerald-50/70 dark:bg-emerald-950/40 border border-emerald-200/70 dark:border-emerald-900/40">
            <div className="w-9 h-9 rounded-lg bg-emerald-100 dark:bg-emerald-900/60 border border-emerald-200 dark:border-emerald-800 flex items-center justify-center text-emerald-600 dark:text-emerald-300">
              <MapPin size={18} />
            </div>
            <div>
              <h3 className="text-base font-bold text-emerald-950 dark:text-emerald-200 uppercase tracking-wider">
                2. Contact Information &amp; Showroom Location
              </h3>
              <p className="text-xs text-emerald-800/80 dark:text-emerald-300/80 font-medium">
                Showroom address and billing contacts.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5 mb-5">
            <div>
              <label className="settings-label">
                Official Email Address *
              </label>
              <input
                type="email"
                className="settings-input w-full px-3.5 py-2.5 rounded-xl font-semibold text-sm outline-none"
                value={formData.email}
                onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                required
              />
            </div>

            <div>
              <label className="settings-label">
                Showroom Phone / Mobile *
              </label>
              <input
                type="text"
                className="settings-input w-full px-3.5 py-2.5 rounded-xl font-semibold text-sm outline-none"
                value={formData.phone}
                onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                placeholder="+91 98200 12345"
                required
              />
            </div>
          </div>

          <div>
            <label className="settings-label">
              Physical Showroom Address *
            </label>
            <input
              type="text"
              className="settings-input w-full px-3.5 py-2.5 rounded-xl font-semibold text-sm outline-none"
              value={formData.address}
              onChange={(e) => setFormData({ ...formData, address: e.target.value })}
              required
            />
          </div>
        </div>

        {/* SECTION 3: Tax & GST Compliance Engine */}
        <div className="settings-card rounded-2xl p-6 md:p-8 shadow-xs">
          <div className="flex items-center gap-3 p-3.5 px-4 mb-6 rounded-xl bg-amber-50/70 dark:bg-amber-950/40 border border-amber-200/70 dark:border-amber-900/40">
            <div className="w-9 h-9 rounded-lg bg-amber-100 dark:bg-amber-900/60 border border-amber-200 dark:border-amber-800 flex items-center justify-center text-amber-600 dark:text-amber-300">
              <Percent size={18} />
            </div>
            <div>
              <h3 className="text-base font-bold text-amber-950 dark:text-amber-200 uppercase tracking-wider">
                3. Tax, GSTIN &amp; Regulatory Compliance Engine
              </h3>
              <p className="text-xs text-amber-800/80 dark:text-amber-300/80 font-medium">
                GSTIN, tax rates and regulatory codes.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-5 mb-5">
            <div>
              <label className="settings-label">
                GSTIN (Goods &amp; Services Tax ID) *
              </label>
              <input
                type="text"
                className="settings-input w-full px-3.5 py-2.5 rounded-xl font-bold text-sm tracking-wider uppercase outline-none"
                placeholder="e.g. 22AAAAA0000A1Z5"
                value={formData.gstin}
                onChange={(e) => setFormData({ ...formData, gstin: e.target.value.toUpperCase() })}
                required
              />
            </div>

            <div>
              <label className="settings-label">
                Currency Symbol *
              </label>
              <input
                type="text"
                className="settings-input w-full px-3.5 py-2.5 rounded-xl font-bold text-sm outline-none"
                value={formData.currency}
                onChange={(e) => setFormData({ ...formData, currency: e.target.value })}
                required
              />
            </div>

            <div>
              <label className="settings-label">
                PAN Number
              </label>
              <input
                type="text"
                className="settings-input w-full px-3.5 py-2.5 rounded-xl font-semibold text-sm uppercase outline-none"
                value={formData.panNumber}
                onChange={(e) => setFormData({ ...formData, panNumber: e.target.value.toUpperCase() })}
                placeholder="e.g. ABCDE1234F"
              />
            </div>

            <div>
              <label className="settings-label">
                CIN (Corporate Identity No.)
              </label>
              <input
                type="text"
                className="settings-input w-full px-3.5 py-2.5 rounded-xl font-semibold text-sm uppercase outline-none"
                value={formData.cinNumber}
                onChange={(e) => setFormData({ ...formData, cinNumber: e.target.value.toUpperCase() })}
                placeholder="e.g. U50100CT2024PTC012345"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-5 mb-5">
            <div>
              <label className="settings-label">
                GST State Code
              </label>
              <input
                type="text"
                className="settings-input w-full px-3.5 py-2.5 rounded-xl font-bold text-sm outline-none"
                value={formData.stateCode}
                onChange={(e) => setFormData({ ...formData, stateCode: e.target.value })}
                placeholder="22"
              />
            </div>
            <div>
              <label className="settings-label">
                Registered State Name
              </label>
              <input
                type="text"
                className="settings-input w-full px-3.5 py-2.5 rounded-xl font-semibold text-sm outline-none"
                value={formData.stateName}
                onChange={(e) => setFormData({ ...formData, stateName: e.target.value })}
                placeholder="Chhattisgarh"
              />
            </div>
            <div>
              <label className="settings-label">
                Default Automobile Tax Rate (%) *
              </label>
              <input
                type="number"
                step="0.1"
                className="settings-input w-full px-3.5 py-2.5 rounded-xl font-bold text-sm outline-none"
                value={formData.defaultTaxRate}
                onChange={(e) => setFormData({ ...formData, defaultTaxRate: parseFloat(e.target.value) || 0 })}
                required
              />
            </div>
          </div>

          <div className="settings-inner-box grid grid-cols-1 md:grid-cols-3 gap-5 p-4 rounded-xl">
            <div>
              <label className="settings-label text-slate-600 dark:text-slate-300">
                CGST Split Rate (%)
              </label>
              <input
                type="number"
                step="0.1"
                className="settings-input w-full px-3.5 py-2 rounded-lg font-bold text-sm outline-none"
                value={formData.cgstRate}
                onChange={(e) => setFormData({ ...formData, cgstRate: parseFloat(e.target.value) || 0 })}
              />
            </div>
            <div>
              <label className="settings-label text-slate-600 dark:text-slate-300">
                SGST Split Rate (%)
              </label>
              <input
                type="number"
                step="0.1"
                className="settings-input w-full px-3.5 py-2 rounded-lg font-bold text-sm outline-none"
                value={formData.sgstRate}
                onChange={(e) => setFormData({ ...formData, sgstRate: parseFloat(e.target.value) || 0 })}
              />
            </div>
            <div>
              <label className="settings-label text-slate-600 dark:text-slate-300">
                CESS Surcharge (%)
              </label>
              <input
                type="number"
                step="0.1"
                className="settings-input w-full px-3.5 py-2 rounded-lg font-bold text-sm outline-none"
                value={formData.cessRate}
                onChange={(e) => setFormData({ ...formData, cessRate: parseFloat(e.target.value) || 0 })}
              />
            </div>
          </div>
        </div>

        {/* SECTION 4: Dealership Bank Account Details */}
        <div className="settings-card rounded-2xl p-6 md:p-8 shadow-xs">
          <div className="flex items-center gap-3 p-3.5 px-4 mb-6 rounded-xl bg-purple-50/70 dark:bg-purple-950/40 border border-purple-200/70 dark:border-purple-900/40">
            <div className="w-9 h-9 rounded-lg bg-purple-100 dark:bg-purple-900/60 border border-purple-200 dark:border-purple-800 flex items-center justify-center text-purple-600 dark:text-purple-300">
              <Landmark size={18} />
            </div>
            <div>
              <h3 className="text-base font-bold text-purple-950 dark:text-purple-200 uppercase tracking-wider">
                4. Dealership Bank Account Details
              </h3>
              <p className="text-xs text-purple-800/80 dark:text-purple-300/80 font-medium">
                Bank details printed on customer invoices.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5 mb-5">
            <div>
              <label className="settings-label">
                Bank Name
              </label>
              <input
                type="text"
                className="settings-input w-full px-3.5 py-2.5 rounded-xl font-semibold text-sm outline-none"
                value={formData.bankName}
                onChange={(e) => setFormData({ ...formData, bankName: e.target.value })}
                placeholder="e.g. State Bank of India"
              />
            </div>
            <div>
              <label className="settings-label">
                Account Number
              </label>
              <input
                type="text"
                className="settings-input w-full px-3.5 py-2.5 rounded-xl font-mono font-bold text-sm tracking-wide outline-none"
                value={formData.bankAccountNo}
                onChange={(e) => setFormData({ ...formData, bankAccountNo: e.target.value })}
                placeholder="e.g. 402819203819"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <div>
              <label className="settings-label">
                IFSC Code
              </label>
              <input
                type="text"
                className="settings-input w-full px-3.5 py-2.5 rounded-xl font-mono font-bold text-sm uppercase tracking-wide outline-none"
                value={formData.bankIfsc}
                onChange={(e) => setFormData({ ...formData, bankIfsc: e.target.value.toUpperCase() })}
                placeholder="e.g. SBIN0001234"
              />
            </div>
            <div>
              <label className="settings-label">
                Branch Location
              </label>
              <input
                type="text"
                className="settings-input w-full px-3.5 py-2.5 rounded-xl font-semibold text-sm outline-none"
                value={formData.bankBranch}
                onChange={(e) => setFormData({ ...formData, bankBranch: e.target.value })}
                placeholder="e.g. Fafadih Branch, Raipur"
              />
            </div>
          </div>
        </div>

        {/* SECTION 5: Document Prefixes & Terms */}
        <div className="settings-card rounded-2xl p-6 md:p-8 shadow-xs">
          <div className="flex items-center gap-3 p-3.5 px-4 mb-6 rounded-xl bg-pink-50/70 dark:bg-pink-950/40 border border-pink-200/70 dark:border-pink-900/40">
            <div className="w-9 h-9 rounded-lg bg-pink-100 dark:bg-pink-900/60 border border-pink-200 dark:border-pink-800 flex items-center justify-center text-pink-600 dark:text-pink-300">
              <FileText size={18} />
            </div>
            <div>
              <h3 className="text-base font-bold text-pink-950 dark:text-pink-200 uppercase tracking-wider">
                5. Document Prefixes &amp; Commercial Terms
              </h3>
              <p className="text-xs text-pink-800/80 dark:text-pink-300/80 font-medium">
                Invoice prefixes and legal terms.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-5 mb-5">
            <div>
              <label className="settings-label">
                Invoice Prefix
              </label>
              <input
                type="text"
                className="settings-input w-full px-3.5 py-2.5 rounded-xl font-mono font-bold text-sm uppercase outline-none"
                value={formData.invoicePrefix}
                onChange={(e) => setFormData({ ...formData, invoicePrefix: e.target.value.toUpperCase() })}
              />
            </div>
            <div>
              <label className="settings-label">
                Quotation Prefix
              </label>
              <input
                type="text"
                className="settings-input w-full px-3.5 py-2.5 rounded-xl font-mono font-bold text-sm uppercase outline-none"
                value={formData.quotationPrefix}
                onChange={(e) => setFormData({ ...formData, quotationPrefix: e.target.value.toUpperCase() })}
              />
            </div>
            <div>
              <label className="settings-label">
                Estimate Prefix
              </label>
              <input
                type="text"
                className="settings-input w-full px-3.5 py-2.5 rounded-xl font-mono font-bold text-sm uppercase outline-none"
                value={formData.estimatePrefix}
                onChange={(e) => setFormData({ ...formData, estimatePrefix: e.target.value.toUpperCase() })}
              />
            </div>
            <div>
              <label className="settings-label">
                Receipt Prefix
              </label>
              <input
                type="text"
                className="settings-input w-full px-3.5 py-2.5 rounded-xl font-mono font-bold text-sm uppercase outline-none"
                value={formData.receiptPrefix}
                onChange={(e) => setFormData({ ...formData, receiptPrefix: e.target.value.toUpperCase() })}
              />
            </div>
          </div>

          <div className="mb-5">
            <label className="settings-label">
              Quotation Validity Period (Days)
            </label>
            <input
              type="number"
              className="settings-input w-full max-w-xs px-3.5 py-2.5 rounded-xl font-bold text-sm outline-none"
              value={formData.quotationValidityDays}
              onChange={(e) => setFormData({ ...formData, quotationValidityDays: parseInt(e.target.value) || 30 })}
              placeholder="30"
            />
          </div>

          <div className="mb-5">
            <label className="settings-label">
              Invoice Terms &amp; Conditions (Printed in Invoice Footer)
            </label>
            <textarea
              className="settings-input w-full px-3.5 py-2.5 rounded-xl font-medium text-sm outline-none"
              rows={2}
              value={formData.invoiceTerms}
              onChange={(e) => setFormData({ ...formData, invoiceTerms: e.target.value })}
              placeholder="e.g. All sales are final upon delivery. Subject to Raipur (C.G.) jurisdiction only."
            />
          </div>

          <div>
            <label className="settings-label">
              Quotation Terms &amp; Conditions
            </label>
            <textarea
              className="settings-input w-full px-3.5 py-2.5 rounded-xl font-medium text-sm outline-none"
              rows={2}
              value={formData.quotationTerms}
              onChange={(e) => setFormData({ ...formData, quotationTerms: e.target.value })}
              placeholder="e.g. Prices valid for 7 days from quote issue date. Vehicle allocation subject to stock availability."
            />
          </div>
        </div>

        {/* SECTION 6: System Data Backup & Security (Manual In-App Backup & Restore Engine) */}
        <div className="settings-card rounded-2xl p-6 md:p-8 shadow-xs">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-3.5 px-4 mb-6 rounded-xl bg-blue-50/70 dark:bg-blue-950/40 border border-blue-200/70 dark:border-blue-900/40">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-lg bg-blue-100 dark:bg-blue-900/60 border border-blue-200 dark:border-blue-800 flex items-center justify-center text-blue-600 dark:text-blue-300">
                <Database size={18} />
              </div>
              <div>
                <h3 className="text-base font-bold text-blue-950 dark:text-blue-200 uppercase tracking-wider">
                  6. System Data Backup &amp; Security
                </h3>
                <p className="text-xs text-blue-800/80 dark:text-blue-300/80 font-medium">
                  Manual In-App database backup, instant JSON snapshots, and restore engine.
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleCreateManualBackup}
                disabled={isBackingUp}
                className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs shadow-sm hover:shadow transition-all cursor-pointer disabled:opacity-50"
              >
                {isBackingUp ? (
                  <>
                    <RefreshCw size={14} className="animate-spin" />
                    <span>Creating Backup...</span>
                  </>
                ) : (
                  <>
                    <Download size={14} />
                    <span>Manual In-App Database Backup</span>
                  </>
                )}
              </button>
            </div>
          </div>

          {/* Backup KPI Summary */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-6">
            <div className="p-4 rounded-xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-900/40 flex items-center gap-3.5">
              <div className="w-10 h-10 rounded-lg bg-emerald-100 dark:bg-emerald-950/70 border border-emerald-200 dark:border-emerald-800/60 flex items-center justify-center text-emerald-600 dark:text-emerald-400">
                <HardDrive size={18} />
              </div>
              <div>
                <span className="text-[0.72rem] font-semibold text-slate-500 uppercase tracking-wider block">Database Engine</span>
                <span className="text-sm font-bold text-slate-900 dark:text-slate-100">{backupHealth?.databaseEngine || 'MongoDB Atlas / Local'}</span>
                <span className="text-[0.68rem] text-emerald-600 dark:text-emerald-400 font-semibold block">18 Active Collections</span>
              </div>
            </div>

            <div className="p-4 rounded-xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-900/40 flex items-center gap-3.5">
              <div className="w-10 h-10 rounded-lg bg-blue-100 dark:bg-blue-950/70 border border-blue-200 dark:border-blue-800/60 flex items-center justify-center text-blue-600 dark:text-blue-400">
                <Calendar size={18} />
              </div>
              <div>
                <span className="text-[0.72rem] font-semibold text-slate-500 uppercase tracking-wider block">Last In-App Backup</span>
                <span className="text-sm font-bold text-slate-900 dark:text-slate-100 truncate block max-w-[170px]">
                  {backups[0]?.createdAt ? new Date(backups[0].createdAt).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' }) : 'No backups yet'}
                </span>
                <span className="text-[0.68rem] text-slate-500 font-medium block">
                  {backups[0] ? `Size: ${backups[0].size}` : 'Ready for first snapshot'}
                </span>
              </div>
            </div>

            <div className="p-4 rounded-xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-900/40 flex items-center gap-3.5">
              <div className="w-10 h-10 rounded-lg bg-purple-100 dark:bg-purple-950/70 border border-purple-200 dark:border-purple-800/60 flex items-center justify-center text-purple-600 dark:text-purple-400">
                <Layers size={18} />
              </div>
              <div>
                <span className="text-[0.72rem] font-semibold text-slate-500 uppercase tracking-wider block">Saved Snapshots</span>
                <span className="text-sm font-bold text-slate-900 dark:text-slate-100">{backups.length} Stored</span>
                <span className="text-[0.68rem] text-purple-600 dark:text-purple-400 font-semibold block">Full Dealership Schema</span>
              </div>
            </div>
          </div>

          {/* Action & Feedback Banner */}
          {backupMsg && (
            <div className={`flex items-center justify-between p-3.5 px-4 mb-5 rounded-xl border text-xs font-semibold ${
              backupMsg.type === 'success' 
                ? 'bg-emerald-50 dark:bg-emerald-950/50 border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200' 
                : 'bg-red-50 dark:bg-red-950/50 border-red-200 dark:border-red-800 text-red-800 dark:text-red-200'
            }`}>
              <div className="flex items-center gap-2">
                {backupMsg.type === 'success' ? <CheckCircle2 size={16} /> : <AlertTriangle size={16} />}
                <span>{backupMsg.text}</span>
              </div>
              <button 
                type="button" 
                onClick={() => setBackupMsg(null)}
                className="text-slate-500 hover:text-slate-700 dark:hover:text-slate-300"
              >
                <X size={14} />
              </button>
            </div>
          )}

          {/* Action Controls */}
          <div className="flex flex-wrap items-center gap-3 p-4 mb-6 rounded-xl bg-slate-50 dark:bg-slate-900/50 border border-slate-200/80 dark:border-slate-800">
            <button
              type="button"
              onClick={handleCreateManualBackup}
              disabled={isBackingUp}
              className="flex items-center gap-2 px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs shadow-xs hover:shadow transition-all cursor-pointer disabled:opacity-50"
            >
              {isBackingUp ? <RefreshCw size={14} className="animate-spin" /> : <Download size={14} />}
              <span>Manual In-App Database Backup</span>
            </button>

            <a
              href={api.getBackupExportJsonUrl()}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-2 px-4 py-2 rounded-xl bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 border border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-200 font-bold text-xs transition-colors cursor-pointer"
            >
              <FileSpreadsheet size={14} />
              <span>Direct Export JSON</span>
            </a>

            {canManageBackups(currentUser?.role) && (
              <label className="flex items-center gap-2 px-4 py-2 rounded-xl bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 border border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-200 font-bold text-xs transition-colors cursor-pointer ml-auto">
                {isRestoring ? <RefreshCw size={14} className="animate-spin" /> : <UploadCloud size={14} />}
                <span>Restore Backup (.json)</span>
                <input
                  type="file"
                  accept=".json"
                  onChange={handleRestoreFile}
                  disabled={isRestoring}
                  className="hidden"
                />
              </label>
            )}
          </div>

          {/* Stored Backups Table */}
          <div>
            <div className="flex items-center justify-between mb-3">
              <h4 className="text-xs font-bold text-slate-600 dark:text-slate-300 uppercase tracking-wider">
                Recent In-App Database Snapshots
              </h4>
              <button
                type="button"
                onClick={loadBackups}
                className="text-xs font-semibold text-blue-600 dark:text-blue-400 hover:underline flex items-center gap-1 cursor-pointer"
              >
                <RefreshCw size={12} />
                <span>Refresh List</span>
              </button>
            </div>

            {backups.length === 0 ? (
              <div className="p-8 text-center rounded-xl border border-dashed border-slate-300 dark:border-slate-700 bg-white/50 dark:bg-slate-900/30">
                <Database size={28} className="mx-auto text-slate-400 mb-2" />
                <p className="text-sm font-bold text-slate-700 dark:text-slate-300">No database backups generated yet</p>
                <p className="text-xs text-slate-500 mt-1">Click the "Manual In-App Database Backup" button above to generate a complete encrypted JSON backup of all 18 modules.</p>
              </div>
            ) : (
              <div className="overflow-x-auto rounded-xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 dark:bg-slate-800/60 border-b border-slate-200 dark:border-slate-800 text-slate-500 font-semibold uppercase">
                    <tr>
                      <th className="py-2.5 px-3.5">Backup File Name</th>
                      <th className="py-2.5 px-3.5">Created Date &amp; Time</th>
                      <th className="py-2.5 px-3.5">Size</th>
                      <th className="py-2.5 px-3.5 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60">
                    {backups.map((b, idx) => (
                      <tr key={idx} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors">
                        <td className="py-3 px-3.5 font-mono font-bold text-slate-800 dark:text-slate-200">
                          <div className="flex items-center gap-2">
                            <FileCheck size={14} className="text-blue-500 shrink-0" />
                            <span>{b.filename}</span>
                          </div>
                        </td>
                        <td className="py-3 px-3.5 text-slate-600 dark:text-slate-400">
                          {new Date(b.createdAt).toLocaleString('en-IN', {
                            day: '2-digit',
                            month: 'short',
                            year: 'numeric',
                            hour: '2-digit',
                            minute: '2-digit'
                          })}
                        </td>
                        <td className="py-3 px-3.5 font-semibold text-slate-700 dark:text-slate-300">
                          {b.size}
                        </td>
                        <td className="py-3 px-3.5 text-right">
                          <div className="flex items-center justify-end gap-2">
                            <button
                              type="button"
                              onClick={() => handleDownloadBackup(b.filename)}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-blue-50 dark:bg-blue-950/60 hover:bg-blue-100 text-blue-700 dark:text-blue-300 font-bold text-[0.72rem] transition-colors cursor-pointer"
                              title="Download backup"
                            >
                              <Download size={12} />
                              <span>Download</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteBackup(b.filename)}
                              className="p-1 rounded-md hover:bg-red-50 dark:hover:bg-red-950/50 text-slate-400 hover:text-red-600 transition-colors cursor-pointer"
                              title="Delete backup snapshot"
                            >
                              <Trash2 size={13} />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>

        {/* Action Button & Confirmation */}
        <div className="settings-card flex flex-col sm:flex-row items-center justify-between gap-4 p-5 rounded-2xl shadow-xs">
          <div>
            {savedSuccess ? (
              <div className="flex items-center gap-2 text-emerald-600 dark:text-emerald-400 font-bold text-sm">
                <CheckCircle2 size={18} />
                <span>Showroom settings saved &amp; synchronized successfully!</span>
              </div>
            ) : !canEditSettings(currentUser?.role) ? (
              <div className="flex items-center gap-2 text-amber-600 dark:text-amber-400 font-semibold text-xs">
                <AlertTriangle size={16} className="shrink-0" />
                <span>Settings locked in View-Only mode for role: <b>{currentUser?.role || 'STAFF'}</b>. Admin permissions required to modify settings.</span>
              </div>
            ) : (
              <span className="settings-subtext font-medium">
                Changes apply immediately across all Invoices, Quotes, and Delivery Challans.
              </span>
            )}
          </div>
          {canEditSettings(currentUser?.role) && (
            <button
              type="submit"
              className="flex items-center justify-center gap-2 px-7 py-3 rounded-xl bg-red-600 hover:bg-red-700 text-white font-bold text-sm shadow-md hover:shadow-lg transition-all w-full sm:w-auto cursor-pointer"
            >
              <Save size={16} />
              <span>Save Showroom Settings</span>
            </button>
          )}
        </div>
      </form>
    </div>
  );
}
