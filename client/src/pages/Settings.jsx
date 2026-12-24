import React, { useState, useEffect } from 'react';
import {
  Save, Building2, Percent, CheckCircle2, FileText, Landmark,
  Image as ImageIcon, Upload, Trash2, ShieldCheck, FileSpreadsheet,
  Database, Download, RefreshCw, AlertTriangle, HardDrive, UploadCloud,
  FileCheck, Calendar, Layers, X, Sliders, Eye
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
  const [activeTab, setActiveTab] = useState('PROFILE'); // 'PROFILE' | 'GST' | 'BANK_DOCS' | 'FINANCE' | 'BACKUP'
  const [saving, setSaving] = useState(false);
  const [savedSuccess, setSavedSuccess] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const [formData, setFormData] = useState({
    showroomName: 'Maa Durga Auto',
    tagline: 'Authorized Automobile Dealership, Service & Finance Center',
    dealerLicense: '',
    gstin: '',
    currency: '₹',
    defaultTaxRate: 18.0,
    email: 'contact@maadurgaautoraipur.in',
    phone: '',
    address: 'Bilaspur Road, Fafadih, Raipur, Chhattisgarh - 492009',
    operatingHours: 'Mon - Sat: 9:30 AM - 7:30 PM',
    invoicePrefix: 'MDA-INV',
    invoiceTerms: '',
    quotationPrefix: 'MDA-QUOT',
    quotationValidityDays: 30,
    quotationTerms: '',
    estimatePrefix: 'MDA-EST',
    receiptPrefix: 'MDA-REC',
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
    upiId: '',
    authorizedSignatory: 'Authorized Signatory',
    signatoryName: '',
    logoUrl: '',
    // Finance & Loan Defaults
    financeProcessingFeePercent: 10,
    loanProcessingFeePercent: 0,
    defaultMonthlyInterestRate: 2,
    defaultFinanceTenure: 10,
    defaultLoanTenure: 6,
    defaultGraceDays: 7,
    defaultLateFeePerMonth: 200,
    defaultFinanceProvider: 'HDFC Bank Auto Finance',
    defaultLoanDeskName: 'Maa Durga Cash Finance Desk'
  });

  const [logoPreview, setLogoPreview] = useState(() => getDisplayLogo(settings?.logoUrl || settings?.logo_url));
  const [isUploading, setIsUploading] = useState(false);

  // Database Backup state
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

  useEffect(() => {
    if (!settings) return;
    const activeLogo = settings.logoUrl || settings.logo_url || settings.logo || '';
    const isLegacyMumbai = String(settings.address || '').includes('Mumbai');
    setFormData({
      showroomName: settings.showroomName || settings.dealershipName || settings.showroom_name || 'Maa Durga Auto',
      tagline: settings.tagline || 'Authorized Automobile Dealership, Service & Finance Center',
      dealerLicense: settings.dealerLicense || settings.dealer_license || '',
      gstin: settings.gstin || settings.gstNumber || settings.GSTIN || '',
      currency: settings.currency === 'INR' || !settings.currency ? '₹' : settings.currency,
      defaultTaxRate: Number(settings.defaultTaxRate ?? settings.defaultGstRate ?? settings.tax_rate ?? 18),
      email: settings.email || settings.contactEmail || 'contact@maadurgaautoraipur.in',
      phone: settings.phone || settings.contactPhone || '',
      address: (!settings.address || isLegacyMumbai) ? 'Bilaspur Road, Fafadih, Raipur, Chhattisgarh - 492009' : settings.address,
      operatingHours: settings.operatingHours || settings.business_hours || 'Mon - Sat: 9:30 AM - 7:30 PM',
      invoicePrefix: settings.invoicePrefix || settings.invoice_prefix || 'MDA-INV',
      invoiceTerms: settings.invoiceTerms || settings.termsAndConditions || '',
      quotationPrefix: settings.quotationPrefix || settings.quotation_prefix || 'MDA-QUOT',
      quotationValidityDays: Number(settings.quotationValidityDays || 30),
      quotationTerms: settings.quotationTerms || '',
      estimatePrefix: settings.estimatePrefix || settings.estimate_prefix || 'MDA-EST',
      receiptPrefix: settings.receiptPrefix || settings.receipt_prefix || 'MDA-REC',
      cgstRate: Number(settings.cgstRate ?? 9),
      sgstRate: Number(settings.sgstRate ?? 9),
      cessRate: Number(settings.cessRate ?? 0),
      stateCode: settings.stateCode || '22',
      stateName: settings.stateName || 'Chhattisgarh',
      panNumber: settings.panNumber || '',
      cinNumber: settings.cinNumber || '',
      bankName: settings.bankName || '',
      bankAccountNo: settings.bankAccountNo || '',
      bankIfsc: settings.bankIfsc || '',
      bankBranch: settings.bankBranch || '',
      upiId: settings.upiId || '',
      authorizedSignatory: settings.authorizedSignatory || 'Authorized Signatory',
      signatoryName: settings.signatoryName || '',
      logoUrl: activeLogo,
      financeProcessingFeePercent: Number(settings.financeProcessingFeePercent ?? 10),
      loanProcessingFeePercent: Number(settings.loanProcessingFeePercent ?? 0),
      defaultMonthlyInterestRate: Number(settings.defaultMonthlyInterestRate ?? 2),
      defaultFinanceTenure: Number(settings.defaultFinanceTenure ?? 10),
      defaultLoanTenure: Number(settings.defaultLoanTenure ?? 6),
      defaultGraceDays: Number(settings.defaultGraceDays ?? 7),
      defaultLateFeePerMonth: Number(settings.defaultLateFeePerMonth ?? 200),
      defaultFinanceProvider: settings.defaultFinanceProvider || 'HDFC Bank Auto Finance',
      defaultLoanDeskName: settings.defaultLoanDeskName || 'Maa Durga Cash Finance Desk'
    });
    if (activeLogo) setLogoPreview(getDisplayLogo(activeLogo));
  }, [settings]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!formData.showroomName.trim()) {
      setErrorMsg('Showroom Commercial Name is required.');
      setActiveTab('PROFILE');
      return;
    }
    setErrorMsg('');
    try {
      setSaving(true);
      await onSaveSettings(formData);
      setSavedSuccess(true);
      setTimeout(() => setSavedSuccess(false), 3500);
    } catch (err) {
      setErrorMsg(err.message || 'Failed to save showroom settings.');
    } finally {
      setSaving(false);
    }
  };

  const handleLogoUpload = (e) => {
    const file = e.target.files?.[0];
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
        if (onSaveSettings) await onSaveSettings({ ...formData, logoUrl: base64Data });
      } catch (err) {
        console.warn('Logo save error:', err);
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

  const handleRemoveLogo = async (e) => {
    e.preventDefault();
    setLogoPreview(null);
    setFormData(prev => ({ ...prev, logoUrl: '' }));
    if (onSaveSettings) await onSaveSettings({ ...formData, logoUrl: '' });
  };

  const handleDownloadBackup = async (filename) => {
    try {
      const token = localStorage.getItem('apex_token') || sessionStorage.getItem('drivesync_token');
      const response = await fetch(api.getBackupDownloadUrl(filename), {
        headers: token ? { Authorization: `Bearer ${token}` } : {}
      });
      if (!response.ok) throw new Error(`Download failed (${response.status})`);
      const blob = await response.blob();
      const blobUrl = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = blobUrl;
      a.download = filename;
      a.click();
      URL.revokeObjectURL(blobUrl);
    } catch (err) {
      setBackupMsg({ type: 'error', text: err.message || 'Failed to download backup file.' });
    }
  };

  const handleExportInstantJson = async () => {
    try {
      const blob = await api.downloadInstantBackupJson();
      const blobUrl = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = blobUrl;
      a.download = `MaaDurga_InstantBackup_${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      URL.revokeObjectURL(blobUrl);
      setBackupMsg({ type: 'success', text: 'Full JSON snapshot downloaded securely.' });
    } catch (err) {
      setBackupMsg({ type: 'error', text: err.message || 'Instant JSON export failed.' });
    }
  };

  const handleCreateManualBackup = async () => {
    try {
      setIsBackingUp(true);
      setBackupMsg(null);
      const res = await api.createBackup({
        performedBy: currentUser?.name || 'Maa Durga Auto Admin',
        userRole: currentUser?.role || 'ADMIN'
      });
      if (res?.success) {
        setBackupMsg({
          type: 'success',
          text: `Backup created! ${res.totalRecords} records across ${res.totalCollections} collections saved (${res.filename}, ${res.size}).`
        });
        await handleDownloadBackup(res.filename);
        await loadBackups();
      } else {
        setBackupMsg({ type: 'error', text: res?.error || 'Failed to generate database backup.' });
      }
    } catch (err) {
      setBackupMsg({ type: 'error', text: err.message || 'Backup error.' });
    } finally {
      setIsBackingUp(false);
    }
  };

  const handleDeleteBackup = async (filename) => {
    if (!window.confirm(`Delete backup "${filename}"?`)) return;
    try {
      await api.deleteBackup(filename);
      setBackups(prev => prev.filter(b => b.filename !== filename));
      setBackupMsg({ type: 'success', text: `Backup "${filename}" deleted.` });
    } catch {
      setBackupMsg({ type: 'error', text: 'Failed to delete backup.' });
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
        if (!window.confirm(`CRITICAL WARNING: Restore database from "${file.name}" (${recordCount} records across ${Object.keys(parsed.collections).length} collections)? This replaces current data.`)) {
          return;
        }
        setIsRestoring(true);
        const res = await api.restoreBackup({ backupData: parsed, performedBy: currentUser?.name || 'Admin' });
        if (res?.success) {
          alert(`Database restored! ${res.totalRestored} records reloaded.`);
          window.location.reload();
        } else {
          alert('Restore failed: ' + (res?.error || 'Unknown error'));
        }
      } catch (err) {
        alert('Could not parse backup file: ' + err.message);
      } finally {
        setIsRestoring(false);
      }
    };
    reader.readAsText(file);
  };

  const TABS = [
    { id: 'PROFILE', label: '1. Profile & Branding', icon: Building2 },
    { id: 'GST', label: '2. GST & Tax', icon: Percent },
    { id: 'BANK_DOCS', label: '3. Bank, UPI & Terms', icon: Landmark },
    { id: 'FINANCE', label: '4. Finance & EMI Policy', icon: Sliders },
    { id: 'BACKUP', label: '5. Backup & Security', icon: Database }
  ];

  return (
    <div className="flex flex-col gap-5 w-full pb-12">
      {/* Header Banner */}
      <div className="settings-card flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-5 rounded-2xl shadow-xs border">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-red-50 border border-red-200 flex items-center justify-center text-red-600">
            <Building2 size={20} />
          </div>
          <div>
            <h2 className="text-xl font-black tracking-tight">Showroom Settings &amp; Configuration</h2>
            <p className="settings-subtext font-semibold text-xs mt-0.5">
              Dealership identity, GST, bank/UPI, finance defaults &amp; database backups synced across all modules.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2.5 flex-wrap">
          <button
            type="button"
            onClick={handleCreateManualBackup}
            disabled={isBackingUp}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold text-blue-700 bg-blue-50 border border-blue-200 hover:bg-blue-100"
          >
            {isBackingUp ? <RefreshCw size={13} className="animate-spin" /> : <Download size={13} />}
            <span>{isBackingUp ? 'Backing Up...' : 'Quick Backup'}</span>
          </button>
          <span className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold text-emerald-700 bg-emerald-50 border border-emerald-200">
            <ShieldCheck size={14} /> MongoDB Synced
          </span>
        </div>
      </div>

      {/* Section Navigation Tabs */}
      <div className="bg-white border border-[#e6e5e1] rounded-2xl p-2 overflow-x-auto">
        <div className="flex items-center gap-1.5 min-w-max">
          {TABS.map(tab => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-all ${
                  active ? 'bg-[#141413] text-white shadow-xs' : 'text-[#55534e] hover:bg-[#f6f6f4]'
                }`}
              >
                <Icon size={14} />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {errorMsg && (
        <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs font-bold">
          {errorMsg}
        </div>
      )}

      <form onSubmit={handleSubmit} className="flex flex-col gap-5">
        {/* TAB 1: PROFILE & BRANDING + LIVE PREVIEW */}
        {activeTab === 'PROFILE' && (
          <div className="space-y-5">
            {/* Live Print Header Preview */}
            <div className="bg-slate-900 text-white rounded-2xl p-5 border border-slate-700 space-y-2">
              <div className="flex items-center gap-1.5 text-[0.68rem] font-bold uppercase tracking-wider text-emerald-300">
                <Eye size={13} /> Live Invoice, Voucher &amp; Passbook Print Header Preview
              </div>
              <div className="bg-white text-slate-900 rounded-xl p-4 flex flex-wrap items-center justify-between gap-4 border">
                <div className="flex items-center gap-3">
                  {logoPreview && <img src={logoPreview} alt="Logo" className="w-14 h-12 object-contain border rounded p-1" />}
                  <div>
                    <div className="text-base font-black uppercase tracking-wide">{formData.showroomName || 'MAA DURGA AUTO'}</div>
                    <div className="text-[0.7rem] text-slate-600">{formData.tagline}</div>
                    <div className="text-[0.7rem] text-slate-700 font-medium mt-0.5">{formData.address}</div>
                  </div>
                </div>
                <div className="text-right text-[0.7rem] space-y-0.5">
                  <div><strong>GSTIN:</strong> {formData.gstin || `CG State Code ${formData.stateCode || '22'}`}</div>
                  <div><strong>Mobile:</strong> {formData.phone || 'Not Set'} · <strong>Email:</strong> {formData.email}</div>
                  {(formData.bankName || formData.upiId) && (
                    <div className="text-slate-600">
                      {formData.bankName ? `${formData.bankName} A/C ${formData.bankAccountNo}` : ''} {formData.upiId ? `· UPI: ${formData.upiId}` : ''}
                    </div>
                  )}
                </div>
              </div>
            </div>

            <div className="settings-card rounded-2xl p-6 shadow-xs border space-y-5">
              {/* Logo Upload */}
              <div className="settings-inner-box flex flex-col sm:flex-row items-start sm:items-center gap-5 p-4 rounded-xl">
                <div className="w-32 h-24 rounded-xl border-2 border-dashed flex items-center justify-center overflow-hidden bg-white shrink-0 relative">
                  {logoPreview ? (
                    <img src={logoPreview} alt="Showroom Logo" className="w-full h-full object-contain p-1.5" />
                  ) : (
                    <div className="text-center p-2"><ImageIcon size={26} className="text-slate-400 mx-auto" /><span className="text-[0.65rem] text-slate-400 font-bold block mt-1">NO LOGO</span></div>
                  )}
                  {isUploading && <div className="absolute inset-0 bg-white/80 flex items-center justify-center"><RefreshCw size={18} className="animate-spin text-red-600" /></div>}
                </div>
                <div className="flex-1">
                  <h4 className="text-sm font-bold">Official Showroom Logo</h4>
                  <p className="text-xs text-slate-500 mt-0.5">PNG, JPG, SVG or WEBP (Max 5MB). Appears on Sales Invoices, Receipts &amp; Passbooks.</p>
                  <div className="flex gap-2.5 mt-3">
                    <label className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-red-600 hover:bg-red-700 text-white text-xs font-bold rounded-xl cursor-pointer">
                      <Upload size={13} /> <span>{logoPreview ? 'Change Logo' : 'Upload Logo'}</span>
                      <input type="file" accept="image/*" className="hidden" onChange={handleLogoUpload} />
                    </label>
                    {logoPreview && (
                      <button type="button" onClick={handleRemoveLogo} className="inline-flex items-center gap-1 px-3 py-2 border border-rose-200 text-rose-600 rounded-xl text-xs font-bold hover:bg-rose-50">
                        <Trash2 size={13} /> Remove
                      </button>
                    )}
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="settings-label">Showroom Commercial Name *</label>
                  <input type="text" className="settings-input w-full px-3.5 py-2.5 rounded-xl font-semibold text-sm" value={formData.showroomName} onChange={(e) => setFormData({ ...formData, showroomName: e.target.value })} />
                </div>
                <div>
                  <label className="settings-label">Dealer Trade License No.</label>
                  <input type="text" className="settings-input w-full px-3.5 py-2.5 rounded-xl font-semibold text-sm" value={formData.dealerLicense} onChange={(e) => setFormData({ ...formData, dealerLicense: e.target.value })} placeholder="e.g. MDA-RAIPUR-2026" />
                </div>
                <div className="md:col-span-2">
                  <label className="settings-label">Tagline (Printed Below Name)</label>
                  <input type="text" className="settings-input w-full px-3.5 py-2.5 rounded-xl font-semibold text-sm" value={formData.tagline} onChange={(e) => setFormData({ ...formData, tagline: e.target.value })} />
                </div>
                <div>
                  <label className="settings-label">Showroom Phone / Mobile *</label>
                  <input type="text" className="settings-input w-full px-3.5 py-2.5 rounded-xl font-semibold text-sm" value={formData.phone} onChange={(e) => setFormData({ ...formData, phone: e.target.value })} placeholder="e.g. +91 98271 00000" />
                </div>
                <div>
                  <label className="settings-label">Official Email Address</label>
                  <input type="email" className="settings-input w-full px-3.5 py-2.5 rounded-xl font-semibold text-sm" value={formData.email} onChange={(e) => setFormData({ ...formData, email: e.target.value })} />
                </div>
                <div className="md:col-span-2">
                  <label className="settings-label">Physical Showroom Address</label>
                  <input type="text" className="settings-input w-full px-3.5 py-2.5 rounded-xl font-semibold text-sm" value={formData.address} onChange={(e) => setFormData({ ...formData, address: e.target.value })} />
                </div>
                <div>
                  <label className="settings-label">Operating Hours</label>
                  <input type="text" className="settings-input w-full px-3.5 py-2.5 rounded-xl font-semibold text-sm" value={formData.operatingHours} onChange={(e) => setFormData({ ...formData, operatingHours: e.target.value })} />
                </div>
                <div>
                  <label className="settings-label">Authorized Signatory Title &amp; Name</label>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <input type="text" className="settings-input w-full px-3 py-2.5 rounded-xl font-semibold text-xs" value={formData.authorizedSignatory} onChange={(e) => setFormData({ ...formData, authorizedSignatory: e.target.value })} placeholder="Proprietor / Partner" />
                    <input type="text" className="settings-input w-full px-3 py-2.5 rounded-xl font-semibold text-xs" value={formData.signatoryName} onChange={(e) => setFormData({ ...formData, signatoryName: e.target.value })} placeholder="Signatory Name" />
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* TAB 2: GST & TAX CONFIGURATION */}
        {activeTab === 'GST' && (
          <div className="settings-card rounded-2xl p-6 shadow-xs border space-y-5">
            <h3 className="text-sm font-extrabold uppercase tracking-wider text-amber-900">Tax, GSTIN &amp; State Compliance</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4">
              <div>
                <label className="settings-label">GSTIN Number</label>
                <input type="text" className="settings-input w-full px-3.5 py-2.5 rounded-xl font-bold text-sm uppercase" value={formData.gstin} onChange={(e) => setFormData({ ...formData, gstin: e.target.value.toUpperCase() })} placeholder="22AAAAA0000A1Z5" />
              </div>
              <div>
                <label className="settings-label">GST State Code</label>
                <input type="text" className="settings-input w-full px-3.5 py-2.5 rounded-xl font-bold text-sm" value={formData.stateCode} onChange={(e) => setFormData({ ...formData, stateCode: e.target.value })} />
              </div>
              <div>
                <label className="settings-label">Registered State Name</label>
                <input type="text" className="settings-input w-full px-3.5 py-2.5 rounded-xl font-semibold text-sm" value={formData.stateName} onChange={(e) => setFormData({ ...formData, stateName: e.target.value })} />
              </div>
              <div>
                <label className="settings-label">Currency Symbol</label>
                <input type="text" className="settings-input w-full px-3.5 py-2.5 rounded-xl font-bold text-sm" value={formData.currency} onChange={(e) => setFormData({ ...formData, currency: e.target.value })} />
              </div>
              <div>
                <label className="settings-label">PAN Number</label>
                <input type="text" className="settings-input w-full px-3.5 py-2.5 rounded-xl font-semibold text-sm uppercase" value={formData.panNumber} onChange={(e) => setFormData({ ...formData, panNumber: e.target.value.toUpperCase() })} />
              </div>
              <div>
                <label className="settings-label">CIN Number</label>
                <input type="text" className="settings-input w-full px-3.5 py-2.5 rounded-xl font-semibold text-sm uppercase" value={formData.cinNumber} onChange={(e) => setFormData({ ...formData, cinNumber: e.target.value.toUpperCase() })} />
              </div>
              <div>
                <label className="settings-label">Default Total GST (%)</label>
                <input
                  type="number" step="0.5"
                  className="settings-input w-full px-3.5 py-2.5 rounded-xl font-bold text-sm"
                  value={formData.defaultTaxRate}
                  onChange={(e) => {
                    const rate = parseFloat(e.target.value) || 0;
                    const half = Number((rate / 2).toFixed(2));
                    setFormData({ ...formData, defaultTaxRate: rate, cgstRate: half, sgstRate: half });
                  }}
                />
              </div>
              <div>
                <label className="settings-label">CESS (%)</label>
                <input type="number" step="0.5" className="settings-input w-full px-3.5 py-2.5 rounded-xl font-bold text-sm" value={formData.cessRate} onChange={(e) => setFormData({ ...formData, cessRate: parseFloat(e.target.value) || 0 })} />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 p-4 rounded-xl bg-amber-50/50 border border-amber-200">
              <div>
                <label className="settings-label">CGST Split Rate (%)</label>
                <input type="number" step="0.1" className="settings-input w-full px-3.5 py-2 rounded-lg font-bold text-sm" value={formData.cgstRate} onChange={(e) => setFormData({ ...formData, cgstRate: parseFloat(e.target.value) || 0 })} />
              </div>
              <div>
                <label className="settings-label">SGST Split Rate (%)</label>
                <input type="number" step="0.1" className="settings-input w-full px-3.5 py-2 rounded-lg font-bold text-sm" value={formData.sgstRate} onChange={(e) => setFormData({ ...formData, sgstRate: parseFloat(e.target.value) || 0 })} />
              </div>
            </div>
          </div>
        )}

        {/* TAB 3: BANK, UPI & DOCUMENT TERMS */}
        {activeTab === 'BANK_DOCS' && (
          <div className="space-y-5">
            <div className="settings-card rounded-2xl p-6 shadow-xs border space-y-4">
              <h3 className="text-sm font-extrabold uppercase tracking-wider text-purple-900">Showroom Bank &amp; UPI Payment Details</h3>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div>
                  <label className="settings-label">Bank Name</label>
                  <input type="text" className="settings-input w-full px-3.5 py-2.5 rounded-xl font-semibold text-sm" value={formData.bankName} onChange={(e) => setFormData({ ...formData, bankName: e.target.value })} placeholder="e.g. State Bank of India" />
                </div>
                <div>
                  <label className="settings-label">Account Number</label>
                  <input type="text" className="settings-input w-full px-3.5 py-2.5 rounded-xl font-mono font-bold text-sm" value={formData.bankAccountNo} onChange={(e) => setFormData({ ...formData, bankAccountNo: e.target.value })} />
                </div>
                <div>
                  <label className="settings-label">IFSC Code</label>
                  <input type="text" className="settings-input w-full px-3.5 py-2.5 rounded-xl font-mono font-bold text-sm uppercase" value={formData.bankIfsc} onChange={(e) => setFormData({ ...formData, bankIfsc: e.target.value.toUpperCase() })} />
                </div>
                <div>
                  <label className="settings-label">Branch Location</label>
                  <input type="text" className="settings-input w-full px-3.5 py-2.5 rounded-xl font-semibold text-sm" value={formData.bankBranch} onChange={(e) => setFormData({ ...formData, bankBranch: e.target.value })} placeholder="Fafadih Branch, Raipur" />
                </div>
                <div className="md:col-span-2">
                  <label className="settings-label">Showroom UPI ID (GPay / PhonePe / Paytm)</label>
                  <input type="text" className="settings-input w-full px-3.5 py-2.5 rounded-xl font-mono font-bold text-sm" value={formData.upiId} onChange={(e) => setFormData({ ...formData, upiId: e.target.value.trim() })} placeholder="e.g. maadurgaauto@okaxis" />
                </div>
              </div>
            </div>

            <div className="settings-card rounded-2xl p-6 shadow-xs border space-y-4">
              <h3 className="text-sm font-extrabold uppercase tracking-wider text-slate-800">Document Prefixes &amp; Terms</h3>
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-4">
                <div><label className="settings-label">Invoice Prefix</label><input type="text" className="settings-input w-full px-3 py-2 rounded-xl font-mono font-bold text-sm uppercase" value={formData.invoicePrefix} onChange={(e) => setFormData({ ...formData, invoicePrefix: e.target.value.toUpperCase() })} /></div>
                <div><label className="settings-label">Receipt Prefix</label><input type="text" className="settings-input w-full px-3 py-2 rounded-xl font-mono font-bold text-sm uppercase" value={formData.receiptPrefix} onChange={(e) => setFormData({ ...formData, receiptPrefix: e.target.value.toUpperCase() })} /></div>
                <div><label className="settings-label">Quotation Prefix</label><input type="text" className="settings-input w-full px-3 py-2 rounded-xl font-mono font-bold text-sm uppercase" value={formData.quotationPrefix} onChange={(e) => setFormData({ ...formData, quotationPrefix: e.target.value.toUpperCase() })} /></div>
                <div><label className="settings-label">Estimate Prefix</label><input type="text" className="settings-input w-full px-3 py-2 rounded-xl font-mono font-bold text-sm uppercase" value={formData.estimatePrefix} onChange={(e) => setFormData({ ...formData, estimatePrefix: e.target.value.toUpperCase() })} /></div>
                <div><label className="settings-label">Quote Valid (Days)</label><input type="number" className="settings-input w-full px-3 py-2 rounded-xl font-bold text-sm" value={formData.quotationValidityDays} onChange={(e) => setFormData({ ...formData, quotationValidityDays: parseInt(e.target.value) || 30 })} /></div>
              </div>
              <div>
                <label className="settings-label">Invoice Terms &amp; Conditions</label>
                <textarea rows={2} className="settings-input w-full px-3.5 py-2.5 rounded-xl text-sm" value={formData.invoiceTerms} onChange={(e) => setFormData({ ...formData, invoiceTerms: e.target.value })} />
              </div>
              <div>
                <label className="settings-label">Quotation Terms &amp; Conditions</label>
                <textarea rows={2} className="settings-input w-full px-3.5 py-2.5 rounded-xl text-sm" value={formData.quotationTerms} onChange={(e) => setFormData({ ...formData, quotationTerms: e.target.value })} />
              </div>
            </div>
          </div>
        )}

        {/* TAB 4: FINANCE, CASH LOAN & LATE FEE POLICY DEFAULTS */}
        {activeTab === 'FINANCE' && (
          <div className="settings-card rounded-2xl p-6 shadow-xs border space-y-5">
            <div>
              <h3 className="text-sm font-extrabold uppercase tracking-wider text-indigo-900">Finance, Cash Loan &amp; Late Fee Default Rules (Modules 2 &amp; 3)</h3>
              <p className="text-xs text-slate-500 mt-0.5">These values pre-fill automatically whenever a new Vehicle Finance Plan or Cash Loan is created.</p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4">
              <div>
                <label className="settings-label">Vehicle Finance Proc. Fee (%)</label>
                <input type="number" step="0.5" min="0" className="settings-input w-full px-3.5 py-2.5 rounded-xl font-bold text-sm" value={formData.financeProcessingFeePercent} onChange={(e) => setFormData({ ...formData, financeProcessingFeePercent: Number(e.target.value || 0) })} />
              </div>
              <div>
                <label className="settings-label">Cash Loan Proc. Fee (%)</label>
                <input type="number" step="0.5" min="0" className="settings-input w-full px-3.5 py-2.5 rounded-xl font-bold text-sm" value={formData.loanProcessingFeePercent} onChange={(e) => setFormData({ ...formData, loanProcessingFeePercent: Number(e.target.value || 0) })} />
              </div>
              <div>
                <label className="settings-label">Monthly Interest Rate (% / Mo)</label>
                <input type="number" step="0.1" min="0" className="settings-input w-full px-3.5 py-2.5 rounded-xl font-bold text-sm" value={formData.defaultMonthlyInterestRate} onChange={(e) => setFormData({ ...formData, defaultMonthlyInterestRate: Number(e.target.value || 0) })} />
              </div>
              <div>
                <label className="settings-label">Default Late Fee (₹ / Mo)</label>
                <input type="number" min="0" className="settings-input w-full px-3.5 py-2.5 rounded-xl font-bold text-sm" value={formData.defaultLateFeePerMonth} onChange={(e) => setFormData({ ...formData, defaultLateFeePerMonth: Number(e.target.value || 0) })} />
              </div>
              <div>
                <label className="settings-label">Default Grace Period (Days)</label>
                <select className="settings-input w-full px-3.5 py-2.5 rounded-xl font-bold text-sm" value={formData.defaultGraceDays} onChange={(e) => setFormData({ ...formData, defaultGraceDays: Number(e.target.value) })}>
                  <option value={7}>7 Days (1 Week)</option>
                  <option value={15}>15 Days</option>
                  <option value={30}>30 Days</option>
                </select>
              </div>
              <div>
                <label className="settings-label">Default Vehicle Finance Tenure (Mo)</label>
                <input type="number" min="1" max="84" className="settings-input w-full px-3.5 py-2.5 rounded-xl font-bold text-sm" value={formData.defaultFinanceTenure} onChange={(e) => setFormData({ ...formData, defaultFinanceTenure: Number(e.target.value || 10) })} />
              </div>
              <div>
                <label className="settings-label">Default Cash Loan Tenure (Mo)</label>
                <input type="number" min="1" max="84" className="settings-input w-full px-3.5 py-2.5 rounded-xl font-bold text-sm" value={formData.defaultLoanTenure} onChange={(e) => setFormData({ ...formData, defaultLoanTenure: Number(e.target.value || 6) })} />
              </div>
              <div>
                <label className="settings-label">Default Finance Provider</label>
                <input type="text" className="settings-input w-full px-3.5 py-2.5 rounded-xl font-semibold text-sm" value={formData.defaultFinanceProvider} onChange={(e) => setFormData({ ...formData, defaultFinanceProvider: e.target.value })} />
              </div>
            </div>

            <div className="p-3.5 rounded-xl bg-indigo-50 border border-indigo-200 text-xs text-indigo-900 font-medium">
              Formula Preview: Base Loan + {formData.financeProcessingFeePercent}% Proc. Fee = Net Principal · + {formData.defaultMonthlyInterestRate}%/mo × {formData.defaultFinanceTenure} Months = Total Payable · Grace: {formData.defaultGraceDays} days · Late Fee: ₹{formData.defaultLateFeePerMonth}/month.
            </div>
          </div>
        )}

        {/* TAB 5: DATABASE BACKUP & SECURITY */}
        {activeTab === 'BACKUP' && (
          <div className="settings-card rounded-2xl p-6 shadow-xs border space-y-5">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="p-4 rounded-xl border bg-slate-50 flex items-center gap-3">
                <HardDrive size={20} className="text-emerald-600" />
                <div><span className="text-[0.68rem] uppercase text-slate-500 font-bold block">Database Engine</span><strong className="text-sm">{backupHealth?.databaseEngine || 'MongoDB Atlas / Local'}</strong></div>
              </div>
              <div className="p-4 rounded-xl border bg-slate-50 flex items-center gap-3">
                <Calendar size={20} className="text-blue-600" />
                <div><span className="text-[0.68rem] uppercase text-slate-500 font-bold block">Last Snapshot</span><strong className="text-sm">{backups[0]?.createdAt ? new Date(backups[0].createdAt).toLocaleDateString('en-IN') : 'None'}</strong></div>
              </div>
              <div className="p-4 rounded-xl border bg-slate-50 flex items-center gap-3">
                <Layers size={20} className="text-purple-600" />
                <div><span className="text-[0.68rem] uppercase text-slate-500 font-bold block">Saved Snapshots</span><strong className="text-sm">{backups.length} Backups</strong></div>
              </div>
            </div>

            {backupMsg && (
              <div className={`flex items-center justify-between p-3 rounded-xl border text-xs font-semibold ${backupMsg.type === 'success' ? 'bg-emerald-50 border-emerald-200 text-emerald-800' : 'bg-red-50 border-red-200 text-red-800'}`}>
                <span>{backupMsg.text}</span>
                <button type="button" onClick={() => setBackupMsg(null)}><X size={14} /></button>
              </div>
            )}

            <div className="flex flex-wrap items-center gap-3 p-4 rounded-xl bg-slate-50 border">
              <button type="button" onClick={handleCreateManualBackup} disabled={isBackingUp} className="flex items-center gap-2 px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs">
                {isBackingUp ? <RefreshCw size={14} className="animate-spin" /> : <Download size={14} />}
                <span>Create In-App Backup</span>
              </button>

              <button type="button" onClick={handleExportInstantJson} className="flex items-center gap-2 px-4 py-2 rounded-xl bg-white border border-slate-300 text-slate-800 font-bold text-xs hover:bg-slate-100">
                <FileSpreadsheet size={14} /> Export Instant JSON
              </button>

              {canManageBackups(currentUser?.role) && (
                <label className="flex items-center gap-2 px-4 py-2 rounded-xl bg-white border border-slate-300 text-slate-800 font-bold text-xs cursor-pointer hover:bg-slate-100 ml-auto">
                  {isRestoring ? <RefreshCw size={14} className="animate-spin" /> : <UploadCloud size={14} />}
                  <span>Restore Backup (.json)</span>
                  <input type="file" accept=".json" onChange={handleRestoreFile} disabled={isRestoring} className="hidden" />
                </label>
              )}
            </div>

            {backups.length > 0 && (
              <div className="overflow-x-auto rounded-xl border bg-white">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 border-b text-slate-500 font-semibold uppercase">
                    <tr><th className="py-2.5 px-3.5">Backup File</th><th className="py-2.5 px-3.5">Created At</th><th className="py-2.5 px-3.5">Size</th><th className="py-2.5 px-3.5 text-right">Actions</th></tr>
                  </thead>
                  <tbody className="divide-y">
                    {backups.map((b, idx) => (
                      <tr key={idx} className="hover:bg-slate-50">
                        <td className="py-2.5 px-3.5 font-mono font-bold"><FileCheck size={13} className="inline mr-1.5 text-blue-500" />{b.filename}</td>
                        <td className="py-2.5 px-3.5 text-slate-600">{new Date(b.createdAt).toLocaleString('en-IN')}</td>
                        <td className="py-2.5 px-3.5 font-semibold">{b.size}</td>
                        <td className="py-2.5 px-3.5 text-right">
                          <button type="button" onClick={() => handleDownloadBackup(b.filename)} className="px-2.5 py-1 rounded bg-blue-50 text-blue-700 font-bold mr-2">Download</button>
                          <button type="button" onClick={() => handleDeleteBackup(b.filename)} className="p-1 text-slate-400 hover:text-red-600"><Trash2 size={13} className="inline" /></button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {/* Save Bar */}
        <div className="settings-card flex flex-col sm:flex-row items-center justify-between gap-4 p-5 rounded-2xl shadow-xs border">
          <div>
            {savedSuccess ? (
              <div className="flex items-center gap-2 text-emerald-600 font-bold text-sm">
                <CheckCircle2 size={18} />
                <span>Showroom settings saved &amp; synced across all modules!</span>
              </div>
            ) : !canEditSettings(currentUser?.role) ? (
              <div className="flex items-center gap-2 text-amber-600 font-semibold text-xs">
                <AlertTriangle size={16} /> View-Only Mode for role <b>{currentUser?.role || 'STAFF'}</b>. Admin permissions required.
              </div>
            ) : (
              <span className="settings-subtext text-xs font-medium">Changes apply immediately across Invoices, Cashbook Vouchers, Passbooks, Reports &amp; Finance Defaults.</span>
            )}
          </div>
          {canEditSettings(currentUser?.role) && (
            <button type="submit" disabled={saving} className="flex items-center justify-center gap-2 px-7 py-3 rounded-xl bg-red-600 hover:bg-red-700 text-white font-bold text-sm shadow-md w-full sm:w-auto">
              <Save size={16} /> <span>{saving ? 'Saving...' : 'Save Showroom Settings'}</span>
            </button>
          )}
        </div>
      </form>
    </div>
  );
}
