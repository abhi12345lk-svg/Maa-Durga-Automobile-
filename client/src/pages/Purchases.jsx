import React, { useState, useEffect, useMemo } from 'react';
import { 
  ShoppingBag, Plus, Search, Filter, Eye, Edit, Trash2, 
  FileText, CheckCircle2, Clock, AlertTriangle, ArrowUpRight, 
  Car, Wrench, Shield, ChevronRight, X, Camera, Image as ImageIcon,
  AlertCircle, Upload, Check
} from 'lucide-react';
import { api } from '../api';
import { canDeleteRecord } from '../utils/permissions';

const PAPER_TEMPLATES = [
  { key: 'rc', label: 'Original RC / Smart Card', words: ['rc', 'smart card'] },
  { key: 'form29', label: 'Form 29', words: ['form 29', 'form29'] },
  { key: 'form30', label: 'Form 30', words: ['form 30', 'form30'] },
  { key: 'insurance', label: 'Insurance', words: ['insurance'] },
  { key: 'puc', label: 'PUC Certificate', words: ['puc'] },
  { key: 'aadhaar', label: 'Seller Aadhaar', words: ['aadhaar', 'aadhar'] },
  { key: 'address', label: 'Seller Address Proof', words: ['address proof', 'address'] },
  { key: 'form35', label: 'Form 35 / HP Bank NOC', words: ['form 35', 'form35', 'hp', 'noc'] }
];

const blankPaperFiles = () => PAPER_TEMPLATES.map((paper) => ({
  key: paper.key,
  label: paper.label,
  status: ['rc', 'form29', 'form30'].includes(paper.key) ? 'Received' : 'Pending',
  photo: '',
  note: ''
}));

const textMentions = (text, words) => {
  const hay = String(text || '').toLowerCase();
  return words.some((word) => hay.includes(word));
};

const papersFromRecord = (record) => {
  if (Array.isArray(record?.paperFiles) && record.paperFiles.length > 0) {
    return record.paperFiles.map((paper, index) => ({
      key: paper.key || `paper-${index + 1}`,
      label: paper.label || 'Document',
      status: paper.status === 'Received' ? 'Received' : 'Pending',
      photo: paper.photo || '',
      note: paper.note || ''
    }));
  }
  const receivedText = record?.documentsReceived || record?.documents_received || '';
  const pendingText = record?.documentsPending || '';
  const pendingIsNone = ['none', 'nil', 'no', 'n/a', 'na', '-', ''].includes(String(pendingText).trim().toLowerCase());
  return PAPER_TEMPLATES.map((paper) => {
    const pendingHit = !pendingIsNone && textMentions(pendingText, paper.words);
    const receivedHit = textMentions(receivedText, paper.words);
    const status = pendingHit ? 'Pending' : (receivedHit || (pendingIsNone && ['rc', 'form29', 'form30'].includes(paper.key)) ? 'Received' : 'Pending');
    return {
      key: paper.key,
      label: paper.label,
      status,
      photo: paper.key === 'rc' ? (record?.rcPhotoUrl || '') : '',
      note: ''
    };
  });
};

const readPaperPhoto = (file) => new Promise((resolve, reject) => {
  if (!file) return reject(new Error('No file'));
  if (!file.type.startsWith('image/')) return reject(new Error('Only a photo can be attached. PDF is not used.'));
  if (file.size > 8 * 1024 * 1024) return reject(new Error('Photo is larger than 8MB'));
  const reader = new FileReader();
  reader.onerror = () => reject(new Error('Could not read the photo'));
  reader.onload = () => {
    const img = new Image();
    img.onload = () => {
      const maxEdge = 1100;
      const scale = Math.min(1, maxEdge / Math.max(img.width, img.height));
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.round(img.width * scale));
      canvas.height = Math.max(1, Math.round(img.height * scale));
      const ctx = canvas.getContext('2d');
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      resolve(canvas.toDataURL('image/jpeg', 0.72));
    };
    img.onerror = () => reject(new Error('Could not open that image'));
    img.src = reader.result;
  };
  reader.readAsDataURL(file);
});

const initialFormState = {
  sellerName: '',
  sellerPhone: '',
  sellerAddress: 'Raipur',
  vehicleName: '',
  registrationNumber: '',
  make: 'Hero',
  model: '',
  variant: '',
  year: new Date().getFullYear(),
  fuel: 'Petrol',
  odometer_km: 0,
  vin: '',
  chassisNo: '',
  engineNo: '',
  purchaseDate: new Date().toISOString().substring(0, 10),
  purchasePrice: 0,
  amountPaid: 0,
  paymentMode: 'Cash',
  requiredRepairs: '',
  requiredSpareParts: '',
  estimatedRepairCost: 0,
  actualRepairCost: 0,
  documentsReceived: 'Original RC / Smart Card, Form 29, Form 30',
  documentsPending: 'Insurance, PUC Certificate, Seller Aadhaar, Seller Address Proof, Form 35 / HP Bank NOC',
  paperFiles: blankPaperFiles(),
  pendingChallanAmount: 0,
  challanStatus: 'None',
  challanPaidBy: 'Pending',
  challanNumber: '',
  challanReceiptUrl: '',
  rcPhotoUrl: '',
  vehicleImages: [],
  remarks: ''
};

export default function Purchases({ onSelectVehicleForSale, onOpenInvoice, currentUser, onRefreshData }) {
  const [purchases, setPurchases] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [selectedPurchase, setSelectedPurchase] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [previewPhoto, setPreviewPhoto] = useState(null);
  const [paperViewer, setPaperViewer] = useState(null);
  const [customPaperName, setCustomPaperName] = useState('');

  // Close preview on ESC key
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') setPreviewPhoto(null);
    };
    if (previewPhoto) {
      window.addEventListener('keydown', handleKeyDown);
    }
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [previewPhoto]);

  // Form State
  const [formData, setFormData] = useState(initialFormState);

  const fetchPurchases = async () => {
    try {
      setLoading(true);
      const res = await api.getPurchases();
      // Handle both { data: [...] } and direct array
      const list = res?.data || (Array.isArray(res) ? res : []);
      // Sort newest created first so newly added records always show at the top
      const sorted = [...list].sort((a, b) => {
        const timeA = new Date(a.createdAt || a.purchaseDate || 0).getTime();
        const timeB = new Date(b.createdAt || b.purchaseDate || 0).getTime();
        return timeB - timeA;
      });
      setPurchases(sorted);
    } catch (err) {
      console.error('Failed to load purchases:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchPurchases();
    const handleSync = () => fetchPurchases();
    window.addEventListener('mda_data_sync', handleSync);
    return () => window.removeEventListener('mda_data_sync', handleSync);
  }, []);

  const filteredPurchases = useMemo(() => {
    return purchases
      .filter(p => {
        const q = search.toLowerCase();
        const matchesSearch = !q || 
          (p.registrationNumber || p.registration_no || '').toLowerCase().includes(q) ||
          (p.sellerName || p.seller_name || '').toLowerCase().includes(q) ||
          (p.vehicleName || p.model || '').toLowerCase().includes(q) ||
          (p.purchaseId || '').toLowerCase().includes(q);

        const matchesStatus = statusFilter === 'ALL' || p.status === statusFilter;
        return matchesSearch && matchesStatus;
      })
      .sort((a, b) => {
        const timeA = new Date(a.createdAt || a.purchaseDate || 0).getTime();
        const timeB = new Date(b.createdAt || b.purchaseDate || 0).getTime();
        return timeB - timeA;
      });
  }, [purchases, search, statusFilter]);

  // Landed Cost Preview in Modal
  const isDealershipChallan = ['Dealership (Extra Out of Pocket)', 'Business', 'Dealership'].includes(formData.challanPaidBy);
  const challanCost = isDealershipChallan ? Number(formData.pendingChallanAmount || 0) : 0;
  const calculatedTotal = Number(formData.purchasePrice || 0) + 
    Number(formData.actualRepairCost || formData.estimatedRepairCost || 0) +
    challanCost;

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!formData.sellerName || !formData.registrationNumber || !formData.model) {
      setError('Please fill in Seller Name, Registration Number, and Vehicle Model.');
      return;
    }
    setError('');
    setSubmitting(true);
    try {
      const updateId = selectedPurchase?._id || selectedPurchase?.id || selectedPurchase?.purchaseId;
      const finalVehicleName = `${formData.make || ''} ${formData.model || ''}`.trim();
      const payload = {
        ...formData,
        vehicleName: finalVehicleName
      };
      if (selectedPurchase && updateId) {
        await api.updatePurchase(updateId, payload);
      } else {
        await api.createPurchase(payload);
      }
      setIsModalOpen(false);
      setSelectedPurchase(null);
      await fetchPurchases();
      if (onRefreshData) onRefreshData();
    } catch (err) {
      setError(err.message || 'Failed to save purchase record');
    } finally {
      setSubmitting(false);
    }
  };

  const handleVehiclePhotosUpload = (e) => {
    const files = Array.from(e.target.files || []);
    if (!files.length) return;
    files.forEach(file => {
      if (file.size > 4 * 1024 * 1024) {
        alert(`File ${file.name} is too large (max 4MB per photo)`);
        return;
      }
      const reader = new FileReader();
      reader.onloadend = () => {
        setFormData(prev => ({
          ...prev,
          vehicleImages: [...(prev.vehicleImages || []), reader.result]
        }));
      };
      reader.readAsDataURL(file);
    });
  };

  const handleRcPhotoUpload = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 4 * 1024 * 1024) {
      alert('RC photo file is too large (max 4MB)');
      return;
    }
    const reader = new FileReader();
    reader.onloadend = () => {
      setFormData(prev => ({ ...prev, rcPhotoUrl: reader.result }));
    };
    reader.readAsDataURL(file);
  };

  const handleChallanReceiptUpload = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 4 * 1024 * 1024) {
      alert('Challan receipt file is too large (max 4MB)');
      return;
    }
    const reader = new FileReader();
    reader.onloadend = () => {
      setFormData(prev => ({ ...prev, challanReceiptUrl: reader.result }));
    };
    reader.readAsDataURL(file);
  };

  const removeVehiclePhoto = (index) => {
    setFormData(prev => ({
      ...prev,
      vehicleImages: (prev.vehicleImages || []).filter((_, i) => i !== index)
    }));
  };

  const handleEdit = (p) => {
    setSelectedPurchase(p);
    setFormData({
      sellerName: p.sellerName || p.seller_name || '',
      sellerPhone: p.sellerPhone || p.seller_phone || '',
      sellerAddress: p.sellerAddress || 'Raipur',
      vehicleName: p.vehicleName || `${p.make || ''} ${p.model || ''}`,
      registrationNumber: p.registrationNumber || p.registration_no || '',
      make: p.make || 'Hero',
      model: p.model || '',
      variant: p.variant || '',
      year: p.year || new Date().getFullYear(),
      fuel: p.fuel || 'Petrol',
      odometer_km: p.odometer_km || 0,
      vin: p.vin || '',
      chassisNo: p.chassisNo || '',
      engineNo: p.engineNo || '',
      purchaseDate: p.purchaseDate ? new Date(p.purchaseDate).toISOString().substring(0, 10) : new Date().toISOString().substring(0, 10),
      purchasePrice: p.purchasePrice || p.purchase_cost || 0,
      amountPaid: p.amountPaid || p.amount_paid || 0,
      paymentMode: p.paymentMode || 'Cash',
      requiredRepairs: p.requiredRepairs || '',
      requiredSpareParts: p.requiredSpareParts || '',
      estimatedRepairCost: p.estimatedRepairCost || 0,
      actualRepairCost: p.actualRepairCost || 0,
      documentsReceived: p.documentsReceived || p.documents_received || '',
      documentsPending: p.documentsPending || '',
      paperFiles: papersFromRecord(p),
      pendingChallanAmount: p.pendingChallanAmount || 0,
      challanStatus: p.challanStatus || 'None',
      challanPaidBy: p.challanPaidBy || 'Pending',
      challanNumber: p.challanNumber || '',
      challanReceiptUrl: p.challanReceiptUrl || '',
      rcPhotoUrl: p.rcPhotoUrl || '',
      vehicleImages: Array.isArray(p.vehicleImages) ? p.vehicleImages : [],
      remarks: p.remarks || ''
    });
    setCustomPaperName('');
    setIsModalOpen(true);
  };

  const updatePaper = (key, patch) => {
    setFormData((prev) => ({
      ...prev,
      paperFiles: (prev.paperFiles || []).map((paper) => (
        paper.key === key ? { ...paper, ...patch } : paper
      ))
    }));
  };

  const attachPaperPhoto = async (key, file) => {
    try {
      const photo = await readPaperPhoto(file);
      updatePaper(key, { photo, status: 'Received' });
    } catch (err) {
      setError(err.message || 'Could not attach that photo');
    }
  };

  const addCustomPaper = () => {
    const label = customPaperName.trim();
    if (!label) return;
    setFormData((prev) => ({
      ...prev,
      paperFiles: [
        ...(prev.paperFiles || []),
        { key: `custom-${Date.now()}`, label, status: 'Pending', photo: '', note: '' }
      ]
    }));
    setCustomPaperName('');
  };

  const handleDelete = async (id) => {
    if (window.confirm('Are you sure you want to cancel this purchase agreement? The vehicle will be archived from active showroom stock and purchase marked as Cancelled, preserving all payment history.')) {
      try {
        await api.deletePurchase(id);
        await fetchPurchases();
        if (onRefreshData) onRefreshData();
      } catch (err) {
        alert(err.message || 'Failed to cancel purchase');
      }
    }
  };

  // Metrics
  const totalPurchases = purchases.length;
  const totalCapitalSpent = purchases.reduce((sum, p) => sum + Number(p.totalCost || p.purchasePrice || p.purchase_cost || 0), 0);
  const totalRepairsInvested = purchases.reduce((sum, p) => sum + Number(p.actualRepairCost || p.estimatedRepairCost || 0), 0);
  const totalChallansUnpaid = purchases.reduce((sum, p) => sum + (p.challanStatus === 'Unpaid' ? Number(p.pendingChallanAmount || 0) : 0), 0);

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-[#e6e5e1]">
        <div>
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#8a8882]">
            <span>Vehicle Operations</span>
            <ChevronRight size={12} />
            <span className="text-[#c81e1e]">Procurement Desk</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold text-[#141413] tracking-tight mt-1">
            Vehicle Purchase Management
          </h1>
          <p className="text-[0.875rem] font-medium text-[#4b5563] mt-1">
            Inward vehicle purchases, landed costs, challan checks &amp; vehicle photo archive.
          </p>
        </div>

        <button
          onClick={() => {
            setSelectedPurchase(null);
            setFormData({ ...initialFormState, paperFiles: blankPaperFiles() });
            setCustomPaperName('');
            setIsModalOpen(true);
          }}
          className="inline-flex items-center gap-2 px-4 py-2.5 bg-[#c81e1e] hover:bg-[#a61717] text-white text-xs font-bold rounded-lg shadow-sm transition-colors"
        >
          <Plus size={15} />
          <span>+ Inward Vehicle Purchase</span>
        </button>
      </div>

      {/* Metric Cards — Spacious 4-Column Layout */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
        <div className="settings-card panel-card rounded-2xl p-5 shadow-xs border">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-[#374151] dark:text-slate-300 uppercase tracking-wider">Total Purchases Inward</span>
            <span className="p-2 rounded-xl bg-blue-50 dark:bg-blue-950/60 text-[#1d4ed8] dark:text-blue-400 border border-blue-200 dark:border-blue-900/40"><Car size={18} /></span>
          </div>
          <div className="text-3xl font-black text-[#1d4ed8] dark:text-blue-400 mt-3 num-tabular">{totalPurchases}</div>
          <div className="text-xs font-semibold text-[#4b5563] dark:text-slate-400 mt-1">Acquired from direct sellers</div>
        </div>

        <div className="settings-card panel-card rounded-2xl p-5 shadow-xs border">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-[#374151] dark:text-slate-300 uppercase tracking-wider">Total Landed Capital</span>
            <span className="p-2 rounded-xl bg-red-50 dark:bg-red-950/60 text-[#c81e1e] dark:text-red-400 border border-red-200 dark:border-red-900/40"><ShoppingBag size={18} /></span>
          </div>
          <div className="text-3xl font-black text-[#c81e1e] dark:text-red-400 mt-3 num-tabular">
            ₹{totalCapitalSpent.toLocaleString('en-IN')}
          </div>
          <div className="text-xs font-semibold text-[#4b5563] dark:text-slate-400 mt-1">Purchase price + repair investment</div>
        </div>

        <div className="settings-card panel-card rounded-2xl p-5 shadow-xs border">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-[#374151] dark:text-slate-300 uppercase tracking-wider">Refurbishment & Spares</span>
            <span className="p-2 rounded-xl bg-amber-50 dark:bg-amber-950/60 text-[#c2410c] dark:text-amber-400 border border-amber-200 dark:border-amber-900/40"><Wrench size={18} /></span>
          </div>
          <div className="text-3xl font-black text-[#c2410c] dark:text-amber-400 mt-3 num-tabular">
            ₹{totalRepairsInvested.toLocaleString('en-IN')}
          </div>
          <div className="text-xs font-semibold text-[#4b5563] dark:text-slate-400 mt-1">Total invested in maintenance</div>
        </div>

        <div className="settings-card panel-card rounded-2xl p-5 shadow-xs border">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-[#374151] dark:text-slate-300 uppercase tracking-wider">Pending Challans</span>
            <span className="p-2 rounded-xl bg-red-50 dark:bg-red-950/60 text-red-600 dark:text-red-400 border border-red-200 dark:border-red-900/40"><AlertCircle size={18} /></span>
          </div>
          <div className="text-3xl font-black text-red-600 dark:text-red-400 mt-3 num-tabular">
            ₹{totalChallansUnpaid.toLocaleString('en-IN')}
          </div>
          <div className="text-xs font-semibold text-[#4b5563] dark:text-slate-400 mt-1">Unpaid traffic challan liability</div>
        </div>
      </div>

      {/* Filters Bar */}
      <div className="settings-card panel-card rounded-2xl p-4 sm:p-5 shadow-xs border flex flex-col sm:flex-row items-center justify-between gap-4">
        <div className="relative w-full sm:w-80">
          <Search size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            placeholder="Search by Reg No, Seller, Model, ID..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="settings-input w-full pl-9 pr-3.5 py-2 text-xs rounded-xl outline-none"
          />
        </div>

        <div className="flex items-center gap-2.5 w-full sm:w-auto">
          <span className="text-xs font-bold text-slate-600 dark:text-slate-300 uppercase tracking-wide whitespace-nowrap">Filter Status:</span>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="form-select text-xs font-semibold rounded-xl px-3 py-2 outline-none"
          >
            <option value="ALL">All Purchases</option>
            <option value="Completed">Completed</option>
            <option value="In Progress">In Progress</option>
            <option value="Pending">Pending Payment</option>
            <option value="Cancelled">Cancelled Agreements</option>
          </select>
        </div>
      </div>

      {/* SECTION BANNER: Inward Vehicle Purchases Register */}
      <div className="flex items-center justify-between px-4 py-3 bg-blue-50/70 dark:bg-blue-950/40 border border-blue-200/70 dark:border-blue-900/40 rounded-xl shadow-2xs">
        <div className="flex items-center gap-2.5">
          <span className="w-2.5 h-2.5 rounded-full bg-[#1d4ed8]"></span>
          <h2 className="text-[0.82rem] font-bold text-blue-950 dark:text-blue-200 uppercase tracking-wider">
            Inward Procurement &amp; Landed Cost Register
          </h2>
          <span className="text-xs font-semibold px-2 py-0.5 rounded-md bg-blue-100/80 dark:bg-blue-900/60 text-blue-800 dark:text-blue-300">
            {filteredPurchases.length} Records
          </span>
        </div>
        <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
          Seller Agreements &amp; Inspections
        </div>
      </div>

      {/* Purchases Data Table */}
      <div className="settings-card panel-card rounded-2xl shadow-xs border overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-50 dark:bg-slate-800/80 border-b border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 uppercase font-bold tracking-wider">
                <th className="py-3 px-3.5">Purchase Ref</th>
                <th className="py-3 px-3.5">Vehicle &amp; Photos</th>
                <th className="py-3 px-3.5">Seller Information</th>
                <th className="py-3 px-3.5">Acquisition Date</th>
                <th className="py-3 px-3.5 text-right">Purchase Price</th>
                <th className="py-3 px-3.5 text-right">Repair Cost</th>
                <th className="py-3 px-3.5 text-right font-bold text-[#141413]">Total Landed Cost</th>
                <th className="py-3 px-3.5 text-center">Challan Check</th>
                <th className="py-3 px-3.5 text-center">Docs Status</th>
                <th className="py-3 px-3.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#e5e4de]">
              {loading ? (
                <tr>
                  <td colSpan="10" className="text-center py-8 text-[#8a8882]">
                    Loading purchase records from MongoDB Atlas...
                  </td>
                </tr>
              ) : filteredPurchases.length === 0 ? (
                <tr>
                  <td colSpan="10" className="text-center py-8 text-[#8a8882]">
                    No purchase records found. Click "+ Inward Vehicle Purchase" to record your first vehicle.
                  </td>
                </tr>
              ) : (
                filteredPurchases.map(p => {
                  const regNo = p.registrationNumber || p.registration_no || 'Pending';
                  const basePrice = Number(p.purchasePrice || p.purchase_cost || 0);
                  const repCost = Number(p.actualRepairCost || p.estimatedRepairCost || 0);
                  const total = Number(p.totalCost || (basePrice + repCost));
                  const hasPhotos = Array.isArray(p.vehicleImages) && p.vehicleImages.length > 0;

                  return (
                    <tr key={p._id || p.purchaseId} className="hover:bg-[#faf9f6] transition-colors">
                      <td className="py-3 px-3.5 font-bold text-[#141413]">
                        <div>{p.purchaseId || 'PUR-REF'}</div>
                        <div className="text-xs text-[#8a8882]">{p.vehicleId || 'MDA-VEH'}</div>
                      </td>
                      <td className="py-3 px-3.5">
                        <div className="font-bold text-[#141413]">
                          {p.make && p.model ? `${p.make} ${p.model}` : (p.vehicleName || p.model || 'Vehicle')}
                        </div>
                        <div className="mt-1 flex items-center gap-1.5 flex-wrap">
                          <span className="vehicle-plate-badge">{regNo}</span>
                          {p.fleetStatus === 'SOLD' ? (
                            <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[0.65rem] font-black bg-slate-100 text-slate-700 border border-slate-300">
                              <CheckCircle2 size={10} className="text-emerald-600" />
                              <span>SOLD</span>
                            </span>
                          ) : p.fleetStatus === 'UNDER_REPAIR' ? (
                            <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[0.65rem] font-bold bg-amber-50 text-amber-700 border border-amber-200">
                              <Clock size={10} />
                              <span>UNDER REPAIR</span>
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[0.65rem] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                              <CheckCircle2 size={10} />
                              <span>READY FOR SALE</span>
                            </span>
                          )}
                          {hasPhotos && (
                            <button
                              onClick={() => setPreviewPhoto(p.vehicleImages[0])}
                              title="Click to view vehicle photos"
                              className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-blue-50 text-blue-700 text-[0.65rem] font-bold border border-blue-200 hover:bg-blue-100 transition-colors"
                            >
                              <Camera size={11} />
                              <span>{p.vehicleImages.length} Photos</span>
                            </button>
                          )}
                          {p.rcPhotoUrl && (
                            <button
                              onClick={() => setPreviewPhoto(p.rcPhotoUrl)}
                              title="Click to view RC photo"
                              className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-indigo-50 text-indigo-700 text-[0.65rem] font-bold border border-indigo-200 hover:bg-indigo-100 transition-colors"
                            >
                              <ImageIcon size={11} />
                              <span>RC Photo</span>
                            </button>
                          )}
                        </div>
                      </td>
                      <td className="py-3 px-3.5">
                        <div className="text-[#141413] font-semibold">{p.sellerName || p.seller_name || 'Individual Seller'}</div>
                        <div className="text-xs text-[#75736d]">{p.sellerPhone || p.seller_phone || 'N/A'}</div>
                      </td>
                      <td className="py-3 px-3.5 text-[#75736d] font-medium">
                        {p.purchaseDate ? new Date(p.purchaseDate).toLocaleDateString('en-IN') : 'N/A'}
                      </td>
                      <td className="py-3 px-3.5 text-right font-semibold text-[#141413] num-tabular">
                        ₹{basePrice.toLocaleString('en-IN')}
                      </td>
                      <td className="py-3 px-3.5 text-right text-amber-700 font-semibold num-tabular">
                        ₹{repCost.toLocaleString('en-IN')}
                      </td>
                      <td className="py-3 px-3.5 text-right font-black text-[#c81e1e] dark:text-red-400 text-sm num-tabular">
                        ₹{total.toLocaleString('en-IN')}
                      </td>
                      <td className="py-3 px-3.5 text-center">
                        {p.challanStatus === 'Unpaid' || Number(p.pendingChallanAmount || 0) > 0 ? (
                          <div className="inline-flex flex-col items-center">
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[0.68rem] font-bold bg-amber-50 text-amber-700 border border-amber-200">
                              <AlertTriangle size={10} />
                              <span>₹{Number(p.pendingChallanAmount || 0).toLocaleString('en-IN')}</span>
                            </span>
                            <span className="text-[0.62rem] text-slate-500 font-semibold mt-0.5">
                              By: {p.challanPaidBy || 'Pending'}
                            </span>
                            {p.challanNumber && (
                              <span className="text-[0.6rem] text-slate-400 font-mono">{p.challanNumber}</span>
                            )}
                          </div>
                        ) : p.challanStatus === 'Paid' ? (
                          <div className="inline-flex flex-col items-center">
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[0.68rem] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                              <CheckCircle2 size={10} />
                              <span>Cleared</span>
                            </span>
                            {p.challanPaidBy && p.challanPaidBy !== 'Pending' && (
                              <span className="text-[0.6rem] text-emerald-700 font-medium mt-0.5">By: {p.challanPaidBy}</span>
                            )}
                          </div>
                        ) : (
                          <span className="text-[0.68rem] text-slate-400 font-medium">None</span>
                        )}
                      </td>
                      <td className="py-3 px-3.5 text-center">
                        {(() => {
                          const papers = Array.isArray(p.paperFiles) && p.paperFiles.length
                            ? p.paperFiles
                            : papersFromRecord(p);
                          const inHand = papers.filter((paper) => paper.status === 'Received').length;
                          const waiting = papers.filter((paper) => paper.status === 'Pending').length;
                          const withPhoto = papers.filter((paper) => paper.photo).length;
                          return (
                            <button
                              type="button"
                              onClick={() => setPaperViewer({ reg: regNo, papers })}
                              title="Open each paper and its photo"
                              className={`inline-flex flex-col items-center px-2 py-1 rounded text-[0.68rem] font-semibold cursor-pointer ${
                                waiting === 0
                                  ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                  : 'bg-amber-50 text-amber-800 border border-amber-200'
                              }`}
                            >
                              <span>{inHand} in hand · {waiting} pending</span>
                              <span className="text-[0.6rem] font-medium opacity-80">{withPhoto} photo{withPhoto === 1 ? '' : 's'}</span>
                            </button>
                          );
                        })()}
                      </td>
                      <td className="py-3 px-3.5 text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            onClick={() => handleEdit(p)}
                            title="Edit Purchase & Cost"
                            className="p-1 rounded bg-[#f6f6f4] hover:bg-[#e5e4de] text-[#141413] transition-colors"
                          >
                            <Edit size={13} />
                          </button>
                          {p.status === 'Cancelled' ? (
                            <span className="text-[0.62rem] font-bold text-slate-500 bg-slate-100 dark:bg-slate-800 px-1.5 py-0.5 rounded border border-slate-300 dark:border-slate-700">
                              Cancelled
                            </span>
                          ) : (
                            canDeleteRecord(currentUser?.role) && (
                              <button
                                onClick={() => handleDelete(p._id || p.purchaseId)}
                                title="Cancel Purchase Agreement (Admin Only)"
                                className="p-1 rounded bg-red-50 hover:bg-red-100 text-red-700 transition-colors"
                              >
                                <Trash2 size={13} />
                              </button>
                            )
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modal for Creating / Editing Purchase */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4 overflow-y-auto">
          <div className="bg-white rounded-lg shadow-2xl border border-[#262523] w-full max-w-3xl my-8 overflow-hidden animate-in fade-in zoom-in-95 duration-150">
            <div className="flex items-center justify-between px-5 py-3.5 bg-[#141413] text-white">
              <div className="flex items-center gap-2">
                <ShoppingBag size={17} className="text-[#c81e1e]" />
                <h2 className="text-sm font-semibold tracking-wide">
                  {selectedPurchase ? 'Edit Vehicle Purchase Record' : 'Record New Vehicle Inward & Purchase'}
                </h2>
              </div>
              <button 
                onClick={() => setIsModalOpen(false)}
                className="text-[#8a8882] hover:text-white transition-colors"
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="p-5 space-y-4 max-h-[80vh] overflow-y-auto text-xs">
              {error && (
                <div className="p-3 bg-red-50 border border-red-200 text-red-700 rounded-md">
                  {error}
                </div>
              )}

              {/* Section 1: Seller Details */}
              <div className="bg-[#f6f6f4] p-3 rounded-md border border-[#e5e4de] space-y-3">
                <div className="font-semibold text-[#141413] text-[0.8rem] flex items-center gap-1.5">
                  <span>1. Seller Information</span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-[0.72rem] font-medium text-[#75736d] mb-1">Seller Full Name *</label>
                    <input
                      type="text"
                      required
                      placeholder="e.g. Rameshwar Sahu"
                      value={formData.sellerName}
                      onChange={(e) => setFormData({ ...formData, sellerName: e.target.value })}
                      className="w-full px-2.5 py-1.5 bg-white border border-[#e5e4de] rounded focus:outline-none focus:border-[#c81e1e]"
                    />
                  </div>
                  <div>
                    <label className="block text-[0.72rem] font-medium text-[#75736d] mb-1">Mobile Number</label>
                    <input
                      type="tel"
                      placeholder="e.g. 9827100000"
                      value={formData.sellerPhone}
                      onChange={(e) => setFormData({ ...formData, sellerPhone: e.target.value })}
                      className="w-full px-2.5 py-1.5 bg-white border border-[#e5e4de] rounded focus:outline-none focus:border-[#c81e1e]"
                    />
                  </div>
                  <div>
                    <label className="block text-[0.72rem] font-medium text-[#75736d] mb-1">Address / City</label>
                    <input
                      type="text"
                      placeholder="e.g. Raipur, CG"
                      value={formData.sellerAddress}
                      onChange={(e) => setFormData({ ...formData, sellerAddress: e.target.value })}
                      className="w-full px-2.5 py-1.5 bg-white border border-[#e5e4de] rounded focus:outline-none focus:border-[#c81e1e]"
                    />
                  </div>
                </div>
              </div>

              {/* Section 2: Vehicle Specs */}
              <div className="bg-[#f6f6f4] p-3 rounded-md border border-[#e5e4de] space-y-3">
                <div className="font-semibold text-[#141413] text-[0.8rem]">2. Vehicle Identity & Specifications</div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-[0.72rem] font-medium text-[#75736d] mb-1">Registration No. *</label>
                    <input
                      type="text"
                      required
                      placeholder="e.g. CG-04-MB-1234"
                      value={formData.registrationNumber}
                      onChange={(e) => setFormData({ ...formData, registrationNumber: e.target.value.toUpperCase() })}
                      className="w-full px-2.5 py-1.5 bg-white border border-[#e5e4de] rounded font-mono font-semibold text-[#c81e1e] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-[0.72rem] font-medium text-[#75736d] mb-1">Make / Brand *</label>
                    <input
                      type="text"
                      placeholder="e.g. Hero, Honda, Bajaj, Maruti"
                      value={formData.make}
                      onChange={(e) => setFormData({ ...formData, make: e.target.value })}
                      className="w-full px-2.5 py-1.5 bg-white border border-[#e5e4de] rounded focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-[0.72rem] font-medium text-[#75736d] mb-1">Model & Variant *</label>
                    <input
                      type="text"
                      required
                      placeholder="e.g. Splendor Plus i3S"
                      value={formData.model}
                      onChange={(e) => setFormData({ ...formData, model: e.target.value })}
                      className="w-full px-2.5 py-1.5 bg-white border border-[#e5e4de] rounded focus:outline-none"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-[0.72rem] font-medium text-[#75736d] mb-1">Manufacturing Year</label>
                    <input
                      type="number"
                      value={formData.year}
                      onChange={(e) => setFormData({ ...formData, year: Number(e.target.value) })}
                      className="w-full px-2.5 py-1.5 bg-white border border-[#e5e4de] rounded focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-[0.72rem] font-medium text-[#75736d] mb-1">Odometer Reading (KM)</label>
                    <input
                      type="number"
                      value={formData.odometer_km}
                      onChange={(e) => setFormData({ ...formData, odometer_km: Number(e.target.value) })}
                      className="w-full px-2.5 py-1.5 bg-white border border-[#e5e4de] rounded focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-[0.72rem] font-medium text-[#75736d] mb-1">Chassis / Engine No</label>
                    <input
                      type="text"
                      placeholder="Optional"
                      value={formData.chassisNo}
                      onChange={(e) => setFormData({ ...formData, chassisNo: e.target.value })}
                      className="w-full px-2.5 py-1.5 bg-white border border-[#e5e4de] rounded focus:outline-none"
                    />
                  </div>
                </div>
              </div>

              {/* Section 3: Costing & Repairs */}
              <div className="bg-[#f6f6f4] p-3 rounded-md border border-[#e5e4de] space-y-3">
                <div className="font-semibold text-[#141413] text-[0.8rem]">3. Costing & Landed Price Calculation</div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-[0.72rem] font-medium text-[#75736d] mb-1">Purchase Buying Price (₹) *</label>
                    <input
                      type="number"
                      required
                      value={formData.purchasePrice}
                      onChange={(e) => setFormData({ ...formData, purchasePrice: Number(e.target.value) })}
                      className="w-full px-2.5 py-1.5 bg-white border border-[#e5e4de] rounded font-semibold focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-[0.72rem] font-medium text-[#75736d] mb-1">Estimated Repairs (₹)</label>
                    <input
                      type="number"
                      value={formData.estimatedRepairCost}
                      onChange={(e) => setFormData({ ...formData, estimatedRepairCost: Number(e.target.value) })}
                      className="w-full px-2.5 py-1.5 bg-white border border-[#e5e4de] rounded focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-[0.72rem] font-medium text-[#75736d] mb-1">
                      Actual Incurred Repairs (₹) <span className="text-[0.65rem] text-[#8e8c85] font-normal">(Workshop Synced)</span>
                    </label>
                    <input
                      type="number"
                      readOnly
                      disabled
                      value={formData.actualRepairCost}
                      title="Actual repair expenses are automatically calculated from Workshop Job Cards"
                      className="w-full px-2.5 py-1.5 bg-[#f5f4ef] border border-[#e5e4de] rounded text-[#75736d] cursor-not-allowed focus:outline-none"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[0.72rem] font-medium text-[#75736d] mb-1">Required Repairs</label>
                    <input
                      type="text"
                      placeholder="e.g. Brake pad, Carburetor cleaning, Paint touch-up"
                      value={formData.requiredRepairs}
                      onChange={(e) => setFormData({ ...formData, requiredRepairs: e.target.value })}
                      className="w-full px-2.5 py-1.5 bg-white border border-[#e5e4de] rounded focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-[0.72rem] font-medium text-[#75736d] mb-1">Required Spare Parts</label>
                    <input
                      type="text"
                      placeholder="e.g. Brake Shoes, Engine Oil 10W-30"
                      value={formData.requiredSpareParts}
                      onChange={(e) => setFormData({ ...formData, requiredSpareParts: e.target.value })}
                      className="w-full px-2.5 py-1.5 bg-white border border-[#e5e4de] rounded focus:outline-none"
                    />
                  </div>
                </div>

                {/* Auto Calculated Landed Cost Badge */}
                <div className="p-3 bg-white rounded border border-[#e5e4de] flex items-center justify-between">
                  <span className="font-semibold text-[#141413]">Total Dealership Landed Cost:</span>
                  <span className="text-sm font-bold text-[#c81e1e]">₹{calculatedTotal.toLocaleString('en-IN')}</span>
                </div>
              </div>

              {/* Section 4: Traffic Challan Tracking */}
              <div className="bg-[#f6f6f4] p-3 rounded-md border border-[#e5e4de] space-y-3">
                <div className="font-semibold text-[#141413] text-[0.8rem] flex items-center justify-between">
                  <div className="flex items-center gap-1.5">
                    <AlertTriangle size={14} className="text-amber-600" />
                    <span>4. Traffic Challan Tracking (e-Challan Portal Verification)</span>
                  </div>
                  <span className="text-[0.68rem] text-slate-500 font-normal">Raipur / State Police Challans</span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                  <div>
                    <label className="block text-[0.72rem] font-medium text-[#75736d] mb-1">Challan Status</label>
                    <select
                      value={formData.challanStatus}
                      onChange={(e) => setFormData({ ...formData, challanStatus: e.target.value })}
                      className="w-full px-2.5 py-1.5 bg-white border border-[#e5e4de] rounded font-semibold text-xs focus:outline-none"
                    >
                      <option value="None">No Pending Challans (None)</option>
                      <option value="Paid">Paid / Cleared Before Purchase</option>
                      <option value="Unpaid">Unpaid (Holdback / Outstanding)</option>
                      <option value="Pending Verification">Pending Online Verification</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-[0.72rem] font-medium text-[#75736d] mb-1">Challan Paid By</label>
                    <select
                      value={formData.challanPaidBy || 'Pending'}
                      onChange={(e) => setFormData({ ...formData, challanPaidBy: e.target.value })}
                      className="w-full px-2.5 py-1.5 bg-white border border-[#e5e4de] rounded font-semibold text-xs focus:outline-none"
                    >
                      <option value="Pending">Pending / Holdback</option>
                      <option value="Seller">Seller (Deducted from Seller)</option>
                      <option value="Buyer">Buyer (Purchaser Liability)</option>
                      <option value="Dealership (Extra Out of Pocket)">Dealership (Extra Out of Pocket)</option>
                      <option value="Business">Dealership (Business Paid)</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-[0.72rem] font-medium text-[#75736d] mb-1">Challan Amount (₹)</label>
                    <input
                      type="number"
                      placeholder="0"
                      value={formData.pendingChallanAmount}
                      onChange={(e) => setFormData({ ...formData, pendingChallanAmount: Number(e.target.value) })}
                      className="w-full px-2.5 py-1.5 bg-white border border-[#e5e4de] rounded font-semibold focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-[0.72rem] font-medium text-[#75736d] mb-1">Challan / Notice No.</label>
                    <input
                      type="text"
                      placeholder="e.g. CG04230910001"
                      value={formData.challanNumber}
                      onChange={(e) => setFormData({ ...formData, challanNumber: e.target.value.toUpperCase() })}
                      className="w-full px-2.5 py-1.5 bg-white border border-[#e5e4de] rounded uppercase font-mono focus:outline-none"
                    />
                  </div>
                </div>

                {/* Challan Receipt Upload */}
                <div className="flex items-center gap-3 pt-1 border-t border-[#e5e4de]">
                  <label className="text-[0.72rem] font-medium text-[#75736d]">Challan Receipt Photo:</label>
                  <label className="cursor-pointer inline-flex items-center gap-1.5 px-3 py-1 bg-white border border-[#e5e4de] hover:bg-slate-50 text-[#141413] rounded text-xs transition-colors">
                    <Upload size={12} />
                    <span>Upload Receipt (JPG/PNG)</span>
                    <input type="file" accept="image/*" onChange={handleChallanReceiptUpload} className="hidden" />
                  </label>
                  {formData.challanReceiptUrl && (
                    <div className="flex items-center gap-2">
                      <span className="text-xs text-emerald-600 font-semibold flex items-center gap-1">
                        <Check size={12} /> Uploaded
                      </span>
                      <button
                        type="button"
                        onClick={() => setPreviewPhoto(formData.challanReceiptUrl)}
                        className="text-xs text-blue-600 underline font-medium"
                      >
                        Preview
                      </button>
                    </div>
                  )}
                </div>
              </div>

              {/* Section 5: Vehicle Photos & RC Smart Card Direct Upload */}
              <div className="bg-[#f6f6f4] p-3 rounded-md border border-[#e5e4de] space-y-3">
                <div className="font-semibold text-[#141413] text-[0.8rem] flex items-center justify-between">
                  <div className="flex items-center gap-1.5">
                    <Camera size={14} className="text-[#c81e1e]" />
                    <span>5. Vehicle Photos &amp; RC Smart Card (Direct Camera / Image Upload)</span>
                  </div>
                  <span className="text-[0.68rem] text-slate-500 font-normal">JPG / PNG Format</span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {/* Vehicle Photos Upload */}
                  <div className="bg-white p-3 rounded border border-[#e5e4de] space-y-2">
                    <div className="flex items-center justify-between">
                      <label className="text-[0.72rem] font-bold text-[#141413]">Vehicle Photos (Front, Sides, Odometer)</label>
                      <label className="cursor-pointer inline-flex items-center gap-1 px-2.5 py-1 bg-[#c81e1e] hover:bg-[#a61717] text-white rounded text-[0.7rem] font-semibold transition-colors">
                        <Upload size={11} />
                        <span>Add Photos</span>
                        <input type="file" accept="image/*" multiple onChange={handleVehiclePhotosUpload} className="hidden" />
                      </label>
                    </div>

                    {formData.vehicleImages?.length > 0 ? (
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-2">
                        {formData.vehicleImages.map((img, idx) => (
                          <div key={idx} className="relative group rounded border border-slate-200 overflow-hidden h-16 bg-slate-100">
                            <img 
                              src={img} 
                              alt={`Vehicle ${idx + 1}`} 
                              className="w-full h-full object-cover cursor-pointer"
                              onClick={() => setPreviewPhoto(img)} 
                            />
                            <button
                              type="button"
                              onClick={() => removeVehiclePhoto(idx)}
                              title="Delete Photo"
                              className="absolute top-1 right-1 p-0.5 rounded-full bg-red-600 text-white opacity-90 hover:opacity-100"
                            >
                              <X size={10} />
                            </button>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <div className="text-center py-4 text-slate-400 text-[0.72rem] border border-dashed border-slate-200 rounded">
                        No photos added yet. Click "Add Photos" to upload vehicle pictures.
                      </div>
                    )}
                  </div>

                  {/* RC Smart Card Photo Upload */}
                  <div className="bg-white p-3 rounded border border-[#e5e4de] space-y-2">
                    <div className="flex items-center justify-between">
                      <label className="text-[0.72rem] font-bold text-[#141413]">Original RC Smart Card Photo</label>
                      <label className="cursor-pointer inline-flex items-center gap-1 px-2.5 py-1 bg-[#141413] hover:bg-black text-white rounded text-[0.7rem] font-semibold transition-colors">
                        <Upload size={11} />
                        <span>Upload RC</span>
                        <input type="file" accept="image/*" onChange={handleRcPhotoUpload} className="hidden" />
                      </label>
                    </div>

                    {formData.rcPhotoUrl ? (
                      <div className="relative group rounded border border-slate-200 overflow-hidden h-16 bg-slate-100 flex items-center justify-between px-3">
                        <div className="flex items-center gap-2">
                          <img 
                            src={formData.rcPhotoUrl} 
                            alt="RC Card" 
                            className="w-12 h-12 object-cover rounded cursor-pointer border"
                            onClick={() => setPreviewPhoto(formData.rcPhotoUrl)} 
                          />
                          <div>
                            <span className="text-xs font-bold text-slate-800">RC Smart Card</span>
                            <div className="text-[0.65rem] text-emerald-600 font-semibold">Ready &amp; Verified</div>
                          </div>
                        </div>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => setPreviewPhoto(formData.rcPhotoUrl)}
                            className="text-xs text-blue-600 underline font-semibold"
                          >
                            View Full
                          </button>
                          <button
                            type="button"
                            onClick={() => setFormData(prev => ({ ...prev, rcPhotoUrl: '' }))}
                            className="p-1 rounded text-red-600 hover:bg-red-50"
                          >
                            <Trash2 size={13} />
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div className="text-center py-4 text-slate-400 text-[0.72rem] border border-dashed border-slate-200 rounded">
                        No RC photo attached. Upload picture of original registration certificate.
                      </div>
                    )}
                  </div>
                </div>
              </div>

              {/* Section 6: One row per paper */}
              <div className="bg-[#f6f6f4] p-3 rounded-md border border-[#e5e4de] space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="font-semibold text-[#141413] text-[0.8rem]">6. Papers in hand / still pending</div>
                    <p className="text-[0.68rem] text-[#75736d] mt-0.5">Each paper has its own photo. A photo marks that paper as in hand.</p>
                  </div>
                  <div className="text-right text-[0.68rem] font-semibold shrink-0">
                    <div className="text-emerald-700">{(formData.paperFiles || []).filter(p => p.status === 'Received').length} in hand</div>
                    <div className="text-amber-700">{(formData.paperFiles || []).filter(p => p.status === 'Pending').length} pending</div>
                  </div>
                </div>
                <div className="space-y-2">
                  {(formData.paperFiles || []).map((paper) => (
                    <div key={paper.key} className="bg-white border border-[#e5e4de] rounded-md p-2.5 flex flex-col sm:flex-row sm:items-center gap-2">
                      <div className="flex-1 min-w-0">
                        <div className="text-[0.78rem] font-semibold text-[#141413] truncate">{paper.label}</div>
                        {paper.note ? <div className="text-[0.65rem] text-[#75736d] truncate">{paper.note}</div> : null}
                      </div>
                      <div className="flex items-center gap-1">
                        {['Received', 'Pending'].map((status) => (
                          <button
                            key={status}
                            type="button"
                            onClick={() => updatePaper(paper.key, { status })}
                            className={`px-2 py-1 rounded text-[0.68rem] font-bold border ${
                              paper.status === status
                                ? (status === 'Received' ? 'bg-emerald-600 text-white border-emerald-700' : 'bg-amber-500 text-white border-amber-600')
                                : 'bg-white text-[#75736d] border-[#e5e4de]'
                            }`}
                          >
                            {status === 'Received' ? 'In hand' : 'Pending'}
                          </button>
                        ))}
                      </div>
                      <div className="flex items-center gap-2">
                        {paper.photo ? (
                          <button type="button" onClick={() => setPreviewPhoto(paper.photo)} className="shrink-0">
                            <img src={paper.photo} alt={paper.label} className="w-10 h-10 object-cover rounded border border-[#e5e4de]" />
                          </button>
                        ) : (
                          <span className="text-[0.65rem] text-[#8a8882] w-10 text-center">No photo</span>
                        )}
                        <label className="cursor-pointer inline-flex items-center gap-1 px-2 py-1 bg-[#141413] text-white rounded text-[0.68rem] font-semibold">
                          <Upload size={11} />
                          <span>Photo</span>
                          <input
                            type="file"
                            accept="image/*"
                            className="hidden"
                            onChange={(e) => {
                              const file = e.target.files?.[0];
                              e.target.value = '';
                              if (file) attachPaperPhoto(paper.key, file);
                            }}
                          />
                        </label>
                        {paper.photo && (
                          <button
                            type="button"
                            onClick={() => updatePaper(paper.key, { photo: '' })}
                            className="p-1 text-red-600"
                            title="Remove photo"
                          >
                            <Trash2 size={13} />
                          </button>
                        )}
                        {String(paper.key).startsWith('custom-') && (
                          <button
                            type="button"
                            onClick={() => setFormData((prev) => ({
                              ...prev,
                              paperFiles: (prev.paperFiles || []).filter((item) => item.key !== paper.key)
                            }))}
                            className="text-[0.65rem] text-[#75736d] underline"
                          >
                            Remove
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={customPaperName}
                    onChange={(e) => setCustomPaperName(e.target.value)}
                    placeholder="Add another paper, e.g. Insurance copy"
                    className="flex-1 px-2.5 py-1.5 bg-white border border-[#e5e4de] rounded text-[0.75rem] focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={addCustomPaper}
                    className="px-3 py-1.5 border border-[#141413] rounded text-[0.72rem] font-semibold text-[#141413]"
                  >
                    Add paper
                  </button>
                </div>
              </div>

              <div className="flex items-center justify-end gap-3 pt-3 border-t border-[#e5e4de]">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-4 py-2 border border-[#e5e4de] rounded text-[#75736d] hover:bg-[#f6f6f4] transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-5 py-2 bg-[#c81e1e] hover:bg-[#a61717] text-white rounded font-semibold transition-colors"
                >
                  {submitting ? 'Saving...' : (selectedPurchase ? 'Update Purchase' : 'Save & Inward Vehicle')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {paperViewer && (
        <div className="fixed inset-0 z-[90] flex items-center justify-center bg-black/50 p-4" onClick={() => setPaperViewer(null)}>
          <div className="bg-white rounded-lg w-full max-w-lg max-h-[85vh] overflow-y-auto p-4" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between mb-3">
              <div>
                <div className="text-sm font-bold text-[#141413]">Papers · {paperViewer.reg}</div>
                <div className="text-[0.7rem] text-[#75736d]">
                  {paperViewer.papers.filter(p => p.status === 'Received').length} in hand, {paperViewer.papers.filter(p => p.status === 'Pending').length} pending
                </div>
              </div>
              <button type="button" onClick={() => setPaperViewer(null)} className="p-1 text-[#141413]"><X size={16} /></button>
            </div>
            <div className="space-y-2">
              {paperViewer.papers.map((paper) => (
                <div key={paper.key} className="flex items-center gap-3 border border-[#e5e4de] rounded-md p-2">
                  {paper.photo ? (
                    <button type="button" onClick={() => setPreviewPhoto(paper.photo)}>
                      <img src={paper.photo} alt={paper.label} className="w-14 h-14 object-cover rounded" />
                    </button>
                  ) : (
                    <div className="w-14 h-14 rounded bg-[#f6f6f4] text-[0.6rem] text-[#8a8882] flex items-center justify-center text-center px-1">No photo</div>
                  )}
                  <div className="min-w-0">
                    <div className="text-[0.8rem] font-semibold text-[#141413]">{paper.label}</div>
                    <div className={`text-[0.68rem] font-bold ${paper.status === 'Received' ? 'text-emerald-700' : 'text-amber-700'}`}>
                      {paper.status === 'Received' ? 'In hand' : 'Pending'}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Lightbox Photo Preview Modal */}
      {previewPhoto && (
        <div 
          onClick={() => setPreviewPhoto(null)}
          className="fixed inset-0 z-[100] flex items-center justify-center bg-black/85 backdrop-blur-md p-4 animate-in fade-in duration-150"
        >
          <div 
            onClick={(e) => e.stopPropagation()}
            className="bg-[#141413] rounded-2xl max-w-4xl w-full p-4 border border-slate-700 shadow-2xl relative flex flex-col max-h-[90vh]"
          >
            <div className="flex items-center justify-between pb-3 border-b border-slate-800 text-white shrink-0">
              <span className="text-xs font-bold uppercase tracking-wider flex items-center gap-2">
                <Camera size={15} className="text-[#c81e1e]" />
                Photo / Document Viewer
              </span>
              <button
                type="button"
                onClick={() => setPreviewPhoto(null)}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-red-600 hover:bg-red-700 text-white font-bold text-xs transition-colors shadow-md cursor-pointer"
                title="Close preview (कट करें)"
              >
                <X size={16} />
                <span>Close (कट करें)</span>
              </button>
            </div>
            
            <div className="mt-3 flex-1 flex items-center justify-center min-h-[300px] max-h-[70vh] overflow-hidden rounded-xl bg-black/90 p-2">
              <img 
                src={previewPhoto} 
                alt="Full Preview" 
                className="max-h-[68vh] max-w-full object-contain rounded select-none shadow-lg" 
              />
            </div>

            <div className="mt-3 pt-2.5 border-t border-slate-800 flex items-center justify-between text-xs text-slate-400 shrink-0">
              <span className="text-[0.72rem]">Click anywhere outside or press <kbd className="px-1.5 py-0.5 rounded bg-slate-800 text-slate-300 font-mono text-[0.65rem] border border-slate-700">ESC</kbd> to exit</span>
              <button
                type="button"
                onClick={() => setPreviewPhoto(null)}
                className="px-4 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 font-semibold text-xs transition-colors"
              >
                Close Preview
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
