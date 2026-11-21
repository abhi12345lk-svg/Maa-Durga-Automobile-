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
  Trash2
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
    <div style={{ display: 'flex', flexDirection: 'column', gap: '20px', maxWidth: '900px' }}>
      <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
        
        {/* Dealership Info */}
        <div className="bg-white dark:bg-slate-900 p-4 md:p-6 rounded-xl md:rounded-2xl shadow-sm border border-slate-200 dark:border-slate-800 w-full overflow-hidden" style={{ padding: '24px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '16px' }}>
            <Building2 size={18} className="text-blue-600 dark:text-blue-400" />
            <h3 className="text-lg font-bold text-slate-900 dark:text-white">
              Showroom Identity & Details
            </h3>
          </div>

          {/* Showroom Logo Upload Banner */}
          <div className="flex flex-col sm:flex-row items-start sm:items-center gap-5 p-4 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/80 mb-5">
            <div className="relative w-28 h-28 rounded-lg border-2 border-dashed border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 flex items-center justify-center overflow-hidden shrink-0 shadow-xs">
              {logoPreview ? (
                <img
                  src={logoPreview}
                  alt="Dealership Showroom Logo"
                  className="w-full h-full object-contain p-1.5"
                />
              ) : (
                <div className="flex flex-col items-center justify-center p-2 text-center">
                  <ImageIcon size={32} className="text-slate-400 dark:text-slate-500 mb-1" />
                  <span className="text-[0.65rem] font-bold text-slate-500 dark:text-slate-400 uppercase">No Logo</span>
                </div>
              )}
              {isUploading && (
                <div className="absolute inset-0 bg-white/80 dark:bg-slate-900/80 flex items-center justify-center">
                  <div className="w-5 h-5 border-2 border-red-600 border-t-transparent rounded-full animate-spin"></div>
                </div>
              )}
            </div>

            <div className="flex-1">
              <h4 className="text-sm font-bold text-slate-900 dark:text-white">
                Official Dealership Showroom Logo
              </h4>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                PNG, JPG, SVG or WEBP (Max 5MB). This logo appears on your Invoices, Quotations, and Dealership Delivery Challans.
              </p>

              <div className="flex flex-wrap items-center gap-2 mt-3">
                <label className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-red-600 hover:bg-red-700 text-white text-xs font-bold rounded-md cursor-pointer transition-colors shadow-xs">
                  <Upload size={14} />
                  <span>{logoPreview ? 'Change Logo' : 'Upload Showroom Logo'}</span>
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
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-white dark:bg-slate-800 hover:bg-rose-50 dark:hover:bg-rose-950/40 text-rose-600 dark:text-rose-400 border border-rose-200 dark:border-rose-900/40 text-xs font-bold rounded-md transition-colors shadow-xs"
                  >
                    <Trash2 size={13} />
                    <span>Remove Logo</span>
                  </button>
                )}
              </div>
            </div>
          </div>

          <div style={{ display: 'flex', gap: '24px', flexWrap: 'wrap', marginBottom: '20px' }}>
            <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: '16px' }}>
              <div className="responsive-grid-equal">
                <div className="form-group">
                  <label className="form-label">Showroom Name</label>
                  <input
                    type="text"
                    className="form-input"
                    value={formData.showroomName}
                    onChange={(e) => setFormData({ ...formData, showroomName: e.target.value })}
                    required
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">Dealer License / Registration</label>
                  <input
                    type="text"
                    className="form-input"
                    value={formData.dealerLicense}
                    onChange={(e) => setFormData({ ...formData, dealerLicense: e.target.value })}
                    required
                  />
                </div>
              </div>
              <div className="form-group">
                <label className="form-label">Tagline (Used in Invoices/Quotes)</label>
                <input
                  type="text"
                  className="form-input"
                  value={formData.tagline}
                  onChange={(e) => setFormData({ ...formData, tagline: e.target.value })}
                />
              </div>
            </div>
          </div>

          <div className="responsive-grid-equal">
            <div className="form-group">
              <label className="form-label">Operating Hours</label>
              <input
                type="text"
                className="form-input"
                value={formData.operatingHours}
                onChange={(e) => setFormData({ ...formData, operatingHours: e.target.value })}
              />
            </div>
            <div className="form-group">
              <label className="form-label">Authorized Signatory Title</label>
              <input
                type="text"
                className="form-input"
                placeholder="e.g. Managing Director"
                value={formData.authorizedSignatory}
                onChange={(e) => setFormData({ ...formData, authorizedSignatory: e.target.value })}
              />
            </div>
            <div className="form-group">
              <label className="form-label">Signatory Name (Optional)</label>
              <input
                type="text"
                className="form-input"
                value={formData.signatoryName}
                onChange={(e) => setFormData({ ...formData, signatoryName: e.target.value })}
              />
            </div>
          </div>
        </div>

        {/* Contact & Location */}
        <div className="bg-white dark:bg-slate-900 p-4 md:p-6 rounded-xl md:rounded-2xl shadow-sm border border-slate-200 dark:border-slate-800 w-full overflow-hidden" style={{ padding: '24px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '16px' }}>
            <MapPin size={18} className="text-emerald-600 dark:text-emerald-400" />
            <h3 className="text-lg font-bold text-slate-900 dark:text-white">
              Contact & Address
            </h3>
          </div>

          <div className="responsive-grid-equal">
            <div className="form-group">
              <label className="form-label">Email Address</label>
              <input
                type="email"
                className="form-input"
                value={formData.email}
                onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                required
              />
            </div>

            <div className="form-group">
              <label className="form-label">Phone Number</label>
              <input
                type="text"
                className="form-input"
                value={formData.phone}
                onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                required
              />
            </div>
          </div>

          <div className="form-group" style={{ marginTop: '14px' }}>
            <label className="form-label">Physical Address</label>
            <input
              type="text"
              className="form-input"
              value={formData.address}
              onChange={(e) => setFormData({ ...formData, address: e.target.value })}
              required
            />
          </div>
        </div>

        {/* Financial & Tax Details */}
        <div className="bg-white dark:bg-slate-900 p-4 md:p-6 rounded-xl md:rounded-2xl shadow-sm border border-slate-200 dark:border-slate-800 w-full overflow-hidden" style={{ padding: '24px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '16px' }}>
            <Percent size={18} className="text-amber-600 dark:text-amber-400" />
            <h3 className="text-lg font-bold text-slate-900 dark:text-white">
              Tax & Registration Information
            </h3>
          </div>

          <div className="responsive-grid-equal">
            <div className="form-group">
              <label className="form-label">GSTIN (Goods & Services Tax ID)</label>
              <input
                type="text"
                className="form-input"
                placeholder="e.g. 27AAACA9928P1Z8"
                value={formData.gstin}
                onChange={(e) => setFormData({ ...formData, gstin: e.target.value })}
                required
              />
            </div>

            <div className="form-group">
              <label className="form-label">Currency Symbol</label>
              <input
                type="text"
                className="form-input"
                value={formData.currency}
                onChange={(e) => setFormData({ ...formData, currency: e.target.value })}
                required
              />
            </div>

            <div className="form-group">
              <label className="form-label">PAN Number</label>
              <input
                type="text"
                className="form-input"
                value={formData.panNumber}
                onChange={(e) => setFormData({ ...formData, panNumber: e.target.value })}
              />
            </div>

            <div className="form-group">
              <label className="form-label">CIN Number (Corporate)</label>
              <input
                type="text"
                className="form-input"
                value={formData.cinNumber}
                onChange={(e) => setFormData({ ...formData, cinNumber: e.target.value })}
              />
            </div>
          </div>

          <div className="responsive-grid-equal" style={{ marginTop: '14px' }}>
            <div className="form-group">
              <label className="form-label">State Code</label>
              <input
                type="text"
                className="form-input"
                value={formData.stateCode}
                onChange={(e) => setFormData({ ...formData, stateCode: e.target.value })}
              />
            </div>
            <div className="form-group">
              <label className="form-label">State Name</label>
              <input
                type="text"
                className="form-input"
                value={formData.stateName}
                onChange={(e) => setFormData({ ...formData, stateName: e.target.value })}
              />
            </div>
            <div className="form-group">
              <label className="form-label">Total Default Tax Rate (%)</label>
              <input
                type="number"
                step="0.1"
                className="form-input"
                value={formData.defaultTaxRate}
                onChange={(e) => setFormData({ ...formData, defaultTaxRate: parseFloat(e.target.value) })}
                required
              />
            </div>
          </div>

          <div className="responsive-grid-equal" style={{ marginTop: '14px' }}>
            <div className="form-group">
              <label className="form-label">CGST Rate (%)</label>
              <input
                type="number"
                step="0.1"
                className="form-input"
                value={formData.cgstRate}
                onChange={(e) => setFormData({ ...formData, cgstRate: parseFloat(e.target.value) })}
              />
            </div>
            <div className="form-group">
              <label className="form-label">SGST Rate (%)</label>
              <input
                type="number"
                step="0.1"
                className="form-input"
                value={formData.sgstRate}
                onChange={(e) => setFormData({ ...formData, sgstRate: parseFloat(e.target.value) })}
              />
            </div>
            <div className="form-group">
              <label className="form-label">CESS Rate (%)</label>
              <input
                type="number"
                step="0.1"
                className="form-input"
                value={formData.cessRate}
                onChange={(e) => setFormData({ ...formData, cessRate: parseFloat(e.target.value) })}
              />
            </div>
          </div>
        </div>

        {/* Bank Details */}
        <div className="bg-white dark:bg-slate-900 p-4 md:p-6 rounded-xl md:rounded-2xl shadow-sm border border-slate-200 dark:border-slate-800 w-full overflow-hidden" style={{ padding: '24px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '16px' }}>
            <Landmark size={18} className="text-purple-600 dark:text-purple-400" />
            <h3 className="text-lg font-bold text-slate-900 dark:text-white">
              Bank Account Details (Printed on Invoices)
            </h3>
          </div>

          <div className="responsive-grid-equal">
            <div className="form-group">
              <label className="form-label">Bank Name</label>
              <input
                type="text"
                className="form-input"
                value={formData.bankName}
                onChange={(e) => setFormData({ ...formData, bankName: e.target.value })}
              />
            </div>
            <div className="form-group">
              <label className="form-label">Account Number</label>
              <input
                type="text"
                className="form-input"
                value={formData.bankAccountNo}
                onChange={(e) => setFormData({ ...formData, bankAccountNo: e.target.value })}
              />
            </div>
          </div>
          <div className="responsive-grid-equal" style={{ marginTop: '14px' }}>
            <div className="form-group">
              <label className="form-label">IFSC Code</label>
              <input
                type="text"
                className="form-input"
                value={formData.bankIfsc}
                onChange={(e) => setFormData({ ...formData, bankIfsc: e.target.value })}
              />
            </div>
            <div className="form-group">
              <label className="form-label">Branch</label>
              <input
                type="text"
                className="form-input"
                value={formData.bankBranch}
                onChange={(e) => setFormData({ ...formData, bankBranch: e.target.value })}
              />
            </div>
          </div>
        </div>

        {/* Invoice & Document Settings */}
        <div className="bg-white dark:bg-slate-900 p-4 md:p-6 rounded-xl md:rounded-2xl shadow-sm border border-slate-200 dark:border-slate-800 w-full overflow-hidden" style={{ padding: '24px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '16px' }}>
            <FileText size={18} className="text-pink-600 dark:text-pink-400" />
            <h3 className="text-lg font-bold text-slate-900 dark:text-white">
              Document Prefixes & Terms
            </h3>
          </div>

          <div className="responsive-grid-equal">
            <div className="form-group">
              <label className="form-label">Invoice Prefix</label>
              <input
                type="text"
                className="form-input"
                value={formData.invoicePrefix}
                onChange={(e) => setFormData({ ...formData, invoicePrefix: e.target.value })}
              />
            </div>
            <div className="form-group">
              <label className="form-label">Quotation Prefix</label>
              <input
                type="text"
                className="form-input"
                value={formData.quotationPrefix}
                onChange={(e) => setFormData({ ...formData, quotationPrefix: e.target.value })}
              />
            </div>
            <div className="form-group">
              <label className="form-label">Estimate Prefix</label>
              <input
                type="text"
                className="form-input"
                value={formData.estimatePrefix}
                onChange={(e) => setFormData({ ...formData, estimatePrefix: e.target.value })}
              />
            </div>
            <div className="form-group">
              <label className="form-label">Receipt Prefix</label>
              <input
                type="text"
                className="form-input"
                value={formData.receiptPrefix}
                onChange={(e) => setFormData({ ...formData, receiptPrefix: e.target.value })}
              />
            </div>
          </div>

          <div className="form-group" style={{ marginTop: '14px' }}>
            <label className="form-label">Invoice Terms & Conditions</label>
            <textarea
              className="form-input"
              rows="2"
              value={formData.invoiceTerms}
              onChange={(e) => setFormData({ ...formData, invoiceTerms: e.target.value })}
            ></textarea>
          </div>

          <div className="form-group" style={{ marginTop: '14px' }}>
            <label className="form-label">Quotation Terms & Conditions</label>
            <textarea
              className="form-input"
              rows="2"
              value={formData.quotationTerms}
              onChange={(e) => setFormData({ ...formData, quotationTerms: e.target.value })}
            ></textarea>
          </div>
        </div>

        {/* Action Button */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-end', gap: '12px' }}>
          {savedSuccess && (
            <div style={{ display: 'flex', alignItems: 'center', gap: '5px', color: '#16a34a', fontSize: '0.85rem', fontWeight: 500 }}>
              <CheckCircle2 size={16} />
              <span>Settings saved!</span>
            </div>
          )}
          <button type="submit" className="flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-blue-600 text-white font-bold text-sm shadow-md hover:bg-blue-700 w-full sm:w-auto transition-all" style={{ padding: '10px 24px' }}>
            <Save size={15} />
            <span>Save Settings</span>
          </button>
        </div>
      </form>
    </div>
  );
}
