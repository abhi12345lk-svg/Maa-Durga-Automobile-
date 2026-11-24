import React, { useState, useEffect, useMemo } from 'react';
import { 
  Wrench, Plus, Search, Filter, Edit, Trash2, 
  CheckCircle2, Clock, AlertTriangle, Layers, ChevronRight, 
  X, Car, User, DollarSign, Package
} from 'lucide-react';
import { api } from '../api';
import { canDeleteRecord } from '../utils/permissions';

export default function RepairManagement({ currentUser }) {
  const [repairs, setRepairs] = useState([]);
  const [partsList, setPartsList] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [typeFilter, setTypeFilter] = useState('ALL');
  
  // Modal State
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [selectedRepair, setSelectedRepair] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  // Form State
  const [formData, setFormData] = useState({
    registrationNumber: '',
    vehicleName: '',
    customerName: '',
    customerPhone: '',
    repairDate: new Date().toISOString().substring(0, 10),
    repairDescription: '',
    complaint: '',
    technicianName: 'Head Workshop Mechanic',
    bayNumber: 'Bay 1',
    labourCharges: 0,
    otherRepairExpenses: 0,
    repairStatus: 'In Progress',
    repairType: 'Pre-Delivery Refurbishment',
    isWarrantyClaim: false,
    warrantyClaimDetails: {
      saleId: '',
      invoiceNo: '',
      costBorneBy: 'Dealership (Full)'
    },
    remarks: '',
    sparePartsUsed: [] // [{ partId, sku, partName, quantity, unitCost, totalCost }]
  });

  const fetchRepairs = async () => {
    try {
      setLoading(true);
      const res = await api.getRepairs();
      const list = res?.data || (Array.isArray(res) ? res : []);
      setRepairs(list);

      // Load parts for the spare parts picker
      const pRes = await api.get('/parts');
      const parts = pRes?.data || (Array.isArray(pRes) ? pRes : []);
      setPartsList(parts);
    } catch (err) {
      console.error('Failed to load repairs:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchRepairs();
  }, []);

  const filteredRepairs = useMemo(() => {
    return repairs.filter(r => {
      const q = search.toLowerCase();
      const matchesSearch = !q ||
        (r.registrationNumber || '').toLowerCase().includes(q) ||
        (r.repairDescription || '').toLowerCase().includes(q) ||
        (r.customerName || '').toLowerCase().includes(q) ||
        (r.repairId || '').toLowerCase().includes(q) ||
        (r.technicianName || '').toLowerCase().includes(q);

      const matchesStatus = statusFilter === 'ALL' || (r.repairStatus || r.status) === statusFilter;
      
      const isWarranty = r.isWarrantyClaim || r.repairType === 'Warranty Claim (After-Sale Complaint)';
      let matchesType = true;
      if (typeFilter === 'WARRANTY') matchesType = isWarranty;
      else if (typeFilter === 'PRE_DELIVERY') matchesType = r.repairType === 'Pre-Delivery Refurbishment' && !isWarranty;
      else if (typeFilter === 'GENERAL') matchesType = r.repairType === 'General Service';

      return matchesSearch && matchesStatus && matchesType;
    });
  }, [repairs, search, statusFilter, typeFilter]);

  // Dynamic Cost Calculation
  const computedPartsCost = (formData.sparePartsUsed || []).reduce((sum, p) => sum + Number(p.totalCost || 0), 0);
  const computedTotalCost = computedPartsCost + Number(formData.labourCharges || 0) + Number(formData.otherRepairExpenses || 0);

  const handleAddPartLine = (partId) => {
    if (!partId) return;
    const part = partsList.find(p => p.partId === partId || p._id === partId);
    if (!part) return;

    const existingIndex = formData.sparePartsUsed.findIndex(p => p.partId === part.partId);
    if (existingIndex > -1) {
      const updated = [...formData.sparePartsUsed];
      updated[existingIndex].quantity += 1;
      updated[existingIndex].totalCost = updated[existingIndex].quantity * updated[existingIndex].unitCost;
      setFormData({ ...formData, sparePartsUsed: updated });
    } else {
      const unitCost = Number(part.purchasePrice || part.unitCost || 0);
      const newLine = {
        partId: part.partId,
        sku: part.sku || '',
        partName: part.partName || part.name,
        quantity: 1,
        unitCost,
        sellingPrice: Number(part.sellingPrice || 0),
        totalCost: unitCost
      };
      setFormData({ ...formData, sparePartsUsed: [...formData.sparePartsUsed, newLine] });
    }
  };

  const handleRemovePartLine = (index) => {
    const updated = formData.sparePartsUsed.filter((_, idx) => idx !== index);
    setFormData({ ...formData, sparePartsUsed: updated });
  };

  const handlePartQtyChange = (index, qty) => {
    const updated = [...formData.sparePartsUsed];
    const q = Math.max(1, Number(qty));
    updated[index].quantity = q;
    updated[index].totalCost = q * updated[index].unitCost;
    setFormData({ ...formData, sparePartsUsed: updated });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!formData.registrationNumber || !formData.repairDescription) {
      setError('Please provide Vehicle Registration Number and Repair Description.');
      return;
    }
    setError('');
    setSubmitting(true);
    try {
      if (selectedRepair && selectedRepair._id) {
        await api.updateRepair(selectedRepair._id, formData);
      } else {
        await api.createRepair(formData);
      }
      setIsModalOpen(false);
      setSelectedRepair(null);
      await fetchRepairs();
    } catch (err) {
      setError(err.message || 'Failed to save repair record');
    } finally {
      setSubmitting(false);
    }
  };

  const handleEdit = (r) => {
    setSelectedRepair(r);
    const isW = Boolean(r.isWarrantyClaim) || r.repairType === 'Warranty Claim (After-Sale Complaint)';
    setFormData({
      registrationNumber: r.registrationNumber || '',
      vehicleName: r.vehicleName || '',
      customerName: r.customerName || '',
      customerPhone: r.customerPhone || '',
      repairDate: r.repairDate ? new Date(r.repairDate).toISOString().substring(0, 10) : new Date().toISOString().substring(0, 10),
      repairDescription: r.repairDescription || '',
      complaint: r.complaint || '',
      technicianName: r.technicianName || 'Head Workshop Mechanic',
      bayNumber: r.bayNumber || 'Bay 1',
      labourCharges: r.labourCharges || 0,
      otherRepairExpenses: r.otherRepairExpenses || 0,
      repairStatus: r.repairStatus || r.status || 'In Progress',
      repairType: r.repairType || (isW ? 'Warranty Claim (After-Sale Complaint)' : 'Pre-Delivery Refurbishment'),
      isWarrantyClaim: isW,
      warrantyClaimDetails: {
        saleId: r.warrantyClaimDetails?.saleId || '',
        invoiceNo: r.warrantyClaimDetails?.invoiceNo || '',
        costBorneBy: r.warrantyClaimDetails?.costBorneBy || 'Dealership (Full)'
      },
      remarks: r.remarks || '',
      sparePartsUsed: r.sparePartsUsed || []
    });
    setIsModalOpen(true);
  };

  const handleDelete = async (id) => {
    if (window.confirm('Delete this vehicle repair record?')) {
      try {
        await api.deleteRepair(id);
        await fetchRepairs();
      } catch (err) {
        alert(err.message || 'Failed to delete');
      }
    }
  };

  const totalRepairs = repairs.length;
  const inProgressRepairs = repairs.filter(r => (r.repairStatus || r.status) === 'In Progress').length;
  const warrantyClaims = repairs.filter(r => r.isWarrantyClaim || r.repairType === 'Warranty Claim (After-Sale Complaint)');
  const totalWarrantyClaimsCost = warrantyClaims.reduce((sum, r) => sum + Number(r.totalRepairCost || 0), 0);
  const totalRepairsBilled = repairs.reduce((sum, r) => sum + Number(r.totalRepairCost || 0), 0);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-[#262523]">
        <div>
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#8a8882]">
            <span>Workshop & Service Bay</span>
            <ChevronRight size={12} />
            <span className="text-[#c81e1e]">Vehicle Repairs</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold text-[#141413] tracking-tight mt-1">
            Vehicle Repair Management
          </h1>
          <p className="text-[0.875rem] font-medium text-[#4b5563] mt-1">
            Workshop job cards, spare parts &amp; service billing.
          </p>
        </div>

        <button
          onClick={() => {
            setSelectedRepair(null);
            setFormData({
              registrationNumber: '',
              vehicleName: '',
              customerName: '',
              customerPhone: '',
              repairDate: new Date().toISOString().substring(0, 10),
              repairDescription: '',
              complaint: '',
              technicianName: 'Head Workshop Mechanic',
              bayNumber: 'Bay 1',
              labourCharges: 0,
              otherRepairExpenses: 0,
              repairStatus: 'In Progress',
              repairType: 'Pre-Delivery Refurbishment',
              isWarrantyClaim: false,
              warrantyClaimDetails: {
                saleId: '',
                invoiceNo: '',
                costBorneBy: 'Dealership (Full)'
              },
              remarks: '',
              sparePartsUsed: []
            });
            setIsModalOpen(true);
          }}
          className="inline-flex items-center gap-2 px-4 py-2 bg-[#c81e1e] hover:bg-[#a61717] text-white text-xs font-semibold rounded-md shadow-sm transition-colors"
        >
          <Plus size={15} />
          <span>+ Create Vehicle Repair Job</span>
        </button>
      </div>

      {/* Metric Cards — 4 Comprehensive Workshop KPI Panels */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5 sm:gap-6">
        <div className="settings-card panel-card rounded-2xl p-5 sm:p-6 shadow-xs border">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-[#374151] dark:text-slate-300 uppercase tracking-wider">Total Repair Jobs</span>
            <span className="p-2 rounded-xl bg-blue-50 dark:bg-blue-950/60 text-[#1d4ed8] dark:text-blue-400 border border-blue-200 dark:border-blue-900/40"><Wrench size={18} /></span>
          </div>
          <div className="text-3xl font-black text-[#1d4ed8] dark:text-blue-400 mt-3 num-tabular">{totalRepairs}</div>
          <div className="text-xs font-semibold text-[#4b5563] dark:text-slate-400 mt-1">All service &amp; maintenance orders</div>
        </div>

        <div className="settings-card panel-card rounded-2xl p-5 sm:p-6 shadow-xs border">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-[#374151] dark:text-slate-300 uppercase tracking-wider">Bays In Progress</span>
            <span className="p-2 rounded-xl bg-amber-50 dark:bg-amber-950/60 text-[#c2410c] dark:text-amber-400 border border-amber-200 dark:border-amber-900/40"><Clock size={18} /></span>
          </div>
          <div className="text-3xl font-black text-[#c2410c] dark:text-amber-400 mt-3 num-tabular">{inProgressRepairs}</div>
          <div className="text-xs font-semibold text-[#4b5563] dark:text-slate-400 mt-1">Vehicles currently being serviced</div>
        </div>

        <div className="settings-card panel-card rounded-2xl p-5 sm:p-6 shadow-xs border">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-[#374151] dark:text-slate-300 uppercase tracking-wider">30-Day Warranty Claims</span>
            <span className="p-2 rounded-xl bg-purple-50 dark:bg-purple-950/60 text-[#7e22ce] dark:text-purple-400 border border-purple-200 dark:border-purple-900/40"><AlertTriangle size={18} /></span>
          </div>
          <div className="text-3xl font-black text-[#7e22ce] dark:text-purple-400 mt-3 num-tabular">{warrantyClaims.length}</div>
          <div className="text-xs font-semibold text-[#4b5563] dark:text-slate-400 mt-1">₹{totalWarrantyClaimsCost.toLocaleString('en-IN')} deducted from Net Profit</div>
        </div>

        <div className="settings-card panel-card rounded-2xl p-5 sm:p-6 shadow-xs border">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-[#374151] dark:text-slate-300 uppercase tracking-wider">Total Repair Value</span>
            <span className="p-2 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 text-[#15803d] dark:text-emerald-400 border border-emerald-200 dark:border-emerald-900/40"><DollarSign size={18} /></span>
          </div>
          <div className="text-3xl font-black text-[#15803d] dark:text-emerald-400 mt-3 num-tabular">
            ₹{totalRepairsBilled.toLocaleString('en-IN')}
          </div>
          <div className="text-xs font-semibold text-[#4b5563] dark:text-slate-400 mt-1">Parts + Labour + Spares billed</div>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="settings-card panel-card rounded-2xl p-4 sm:p-5 shadow-xs border flex flex-col sm:flex-row items-center justify-between gap-4">
        <div className="relative w-full sm:w-80">
          <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#8a8882]" />
          <input
            type="text"
            placeholder="Search by Reg No, Description, Repair ID..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-8 pr-3 py-1.5 text-xs bg-[#f6f6f4] border border-[#e5e4de] rounded-md focus:outline-none focus:border-[#c81e1e]"
          />
        </div>

        <div className="flex items-center gap-2 w-full sm:w-auto">
          <select
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value)}
            className="text-xs bg-[#f6f6f4] border border-[#e5e4de] rounded-md px-2.5 py-1.5 focus:outline-none font-semibold"
          >
            <option value="ALL">All Categories</option>
            <option value="PRE_DELIVERY">Pre-Delivery Refurbishment</option>
            <option value="WARRANTY">🛡️ 30-Day Warranty Claims</option>
            <option value="GENERAL">General Workshop Service</option>
          </select>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="text-xs bg-[#f6f6f4] border border-[#e5e4de] rounded-md px-2.5 py-1.5 focus:outline-none"
          >
            <option value="ALL">All Repair Statuses</option>
            <option value="Open">Open</option>
            <option value="In Progress">In Progress</option>
            <option value="Completed">Completed</option>
            <option value="Delivered">Delivered</option>
          </select>
        </div>
      </div>

      {/* SECTION BANNER: Workshop Job Cards & Refurbishment Register */}
      <div className="flex items-center justify-between px-4 py-3 bg-amber-50/70 dark:bg-amber-950/40 border border-amber-200/70 dark:border-amber-900/40 rounded-xl shadow-2xs">
        <div className="flex items-center gap-2.5">
          <span className="w-2.5 h-2.5 rounded-full bg-[#c2410c]"></span>
          <h2 className="text-[0.82rem] font-bold text-amber-950 dark:text-amber-200 uppercase tracking-wider">
            Workshop Job Cards &amp; Service Bay Register
          </h2>
          <span className="text-xs font-semibold px-2 py-0.5 rounded-md bg-amber-100/80 dark:bg-amber-900/60 text-amber-800 dark:text-amber-300">
            {filteredRepairs.length} Job Cards
          </span>
        </div>
        <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
          Parts, Labour &amp; Maintenance Tracking
        </div>
      </div>

      {/* Repairs Table */}
      <div className="bg-white border border-[#e5e4de] rounded-lg shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-[#f6f6f4] border-b border-[#e5e4de] text-[#75736d] uppercase font-semibold">
                <th className="py-3 px-3.5">Job / Ref</th>
                <th className="py-3 px-3.5">Vehicle Reg No.</th>
                <th className="py-3 px-3.5">Repair Description</th>
                <th className="py-3 px-3.5">Spares Fitted</th>
                <th className="py-3 px-3.5 text-right">Parts (₹)</th>
                <th className="py-3 px-3.5 text-right">Labour (₹)</th>
                <th className="py-3 px-3.5 text-right font-bold text-[#141413]">Total (₹)</th>
                <th className="py-3 px-3.5 text-center">Status</th>
                <th className="py-3 px-3.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#e5e4de]">
              {loading ? (
                <tr>
                  <td colSpan="9" className="text-center py-8 text-[#8a8882]">
                    Loading repair records from MongoDB Atlas...
                  </td>
                </tr>
              ) : filteredRepairs.length === 0 ? (
                <tr>
                  <td colSpan="9" className="text-center py-8 text-[#8a8882]">
                    No repair jobs found. Click "+ Create Vehicle Repair Job" to record maintenance.
                  </td>
                </tr>
              ) : (
                filteredRepairs.map(r => {
                  const status = r.repairStatus || r.status || 'In Progress';
                  let statusBadge = 'bg-amber-50 text-amber-700 border-amber-200';
                  if (status === 'Completed' || status === 'Delivered') statusBadge = 'bg-emerald-50 text-emerald-700 border-emerald-200';
                  if (status === 'Open') statusBadge = 'bg-blue-50 text-blue-700 border-blue-200';

                  const sparesCount = (r.sparePartsUsed || []).reduce((sum, p) => sum + Number(p.quantity || 1), 0);

                  return (
                    <tr key={r._id || r.repairId} className="hover:bg-[#faf9f6] transition-colors">
                      <td className="py-3 px-3.5 font-bold text-[#141413]">
                        <div>{r.repairId || 'REP-REF'}</div>
                        <div className="mt-1">
                          {(r.isWarrantyClaim || r.repairType === 'Warranty Claim (After-Sale Complaint)') ? (
                            <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[0.62rem] font-bold bg-purple-50 text-purple-700 border border-purple-200">
                              🛡️ Warranty Claim
                            </span>
                          ) : r.repairType === 'General Service' ? (
                            <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[0.62rem] font-medium bg-slate-100 text-slate-700 border border-slate-200">
                              General Service
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[0.62rem] font-medium bg-blue-50 text-blue-700 border border-blue-200">
                              Pre-Delivery
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="py-3 px-3.5">
                        <span className="vehicle-plate-badge">{r.registrationNumber}</span>
                        <div className="text-xs font-semibold text-slate-500 dark:text-slate-400 mt-1">{r.vehicleName || 'Vehicle'}</div>
                      </td>
                      <td className="py-3 px-3.5 max-w-xs">
                        <div className="font-semibold text-[#141413] truncate">{r.repairDescription}</div>
                        <div className="text-xs text-[#8a8882] mt-0.5">{r.technicianName} · {r.bayNumber || 'Bay 1'}</div>
                      </td>
                      <td className="py-3 px-3.5">
                        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#141413]">
                          <Package size={13} className="text-[#8a8882]" />
                          <span>{sparesCount} parts</span>
                        </span>
                      </td>
                      <td className="py-3 px-3.5 text-right font-medium text-[#75736d] num-tabular">
                        ₹{Number(r.partsCost || 0).toLocaleString('en-IN')}
                      </td>
                      <td className="py-3 px-3.5 text-right font-medium text-[#75736d] num-tabular">
                        ₹{Number(r.labourCharges || 0).toLocaleString('en-IN')}
                      </td>
                      <td className="py-3 px-3.5 text-right font-black text-red-600 dark:text-red-400 num-tabular text-sm">
                        ₹{Number(r.totalRepairCost || 0).toLocaleString('en-IN')}
                      </td>
                      <td className="py-3 px-3.5 text-center">
                        <span className={`inline-flex items-center px-2 py-0.5 rounded text-[0.68rem] font-semibold border ${statusBadge}`}>
                          {status}
                        </span>
                      </td>
                      <td className="py-3 px-3.5 text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            onClick={() => handleEdit(r)}
                            title="Edit Repair Job"
                            className="p-1 rounded bg-[#f6f6f4] hover:bg-[#e5e4de] text-[#141413] transition-colors"
                          >
                            <Edit size={13} />
                          </button>
                          {canDeleteRecord(currentUser?.role) && (
                            <button
                              onClick={() => handleDelete(r._id || r.repairId)}
                              title="Delete Record (Admin Only)"
                              className="p-1 rounded bg-red-50 hover:bg-red-100 text-red-700 transition-colors"
                            >
                              <Trash2 size={13} />
                            </button>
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

      {/* Modal for Creating / Editing Repair */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4 overflow-y-auto">
          <div className="bg-white rounded-lg shadow-2xl border border-[#262523] w-full max-w-2xl my-8 overflow-hidden animate-in fade-in zoom-in-95 duration-150">
            <div className="flex items-center justify-between px-5 py-3.5 bg-[#141413] text-white">
              <div className="flex items-center gap-2">
                <Wrench size={17} className="text-[#c81e1e]" />
                <h2 className="text-sm font-semibold tracking-wide">
                  {selectedRepair ? 'Edit Vehicle Repair Order' : 'Create New Vehicle Repair & Spare Parts Order'}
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

              {/* 1. Category & Warranty Classification */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[0.72rem] font-medium text-[#75736d] mb-1">Repair Category / Purpose *</label>
                  <select
                    value={formData.repairType}
                    onChange={(e) => {
                      const val = e.target.value;
                      const isW = val === 'Warranty Claim (After-Sale Complaint)';
                      setFormData({
                        ...formData,
                        repairType: val,
                        isWarrantyClaim: isW
                      });
                    }}
                    className="w-full px-2.5 py-1.5 bg-[#f6f6f4] border border-[#e5e4de] rounded font-semibold focus:outline-none"
                  >
                    <option value="Pre-Delivery Refurbishment">Pre-Delivery Refurbishment (Stock Vehicle Prep)</option>
                    <option value="Warranty Claim (After-Sale Complaint)">🛡️ Warranty Claim (30-Day After-Sale Complaint)</option>
                    <option value="General Service">General Workshop Service</option>
                    <option value="Accidental Repair">Accidental Repair</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[0.72rem] font-medium text-[#75736d] mb-1">Customer / Owner Name</label>
                  <input
                    type="text"
                    placeholder="e.g. Showroom Stock or Customer Name"
                    value={formData.customerName}
                    onChange={(e) => setFormData({ ...formData, customerName: e.target.value })}
                    className="w-full px-2.5 py-1.5 bg-[#f6f6f4] border border-[#e5e4de] rounded focus:outline-none"
                  />
                </div>
              </div>

              {/* Dynamic 30-Day Showroom Warranty Callout */}
              {(formData.isWarrantyClaim || formData.repairType === 'Warranty Claim (After-Sale Complaint)') && (
                <div className="p-3 bg-purple-50/80 border border-purple-200 rounded-md text-purple-900 space-y-2">
                  <div className="font-bold flex items-center justify-between text-xs">
                    <div className="flex items-center gap-1.5 text-purple-950">
                      <AlertTriangle size={14} className="text-purple-700" />
                      <span>30-Day Showroom Warranty Claim</span>
                    </div>
                    <span className="text-[0.68rem] bg-purple-200 text-purple-900 px-1.5 py-0.5 rounded font-bold">
                      Billed to Dealership
                    </span>
                  </div>
                  <p className="text-[0.7rem] text-purple-800 leading-relaxed">
                    This job card expenses (parts + labour) will automatically be charged under the 30-day warranty guarantee, added to the vehicle landed cost, and deducted from the Net Profit of this vehicle's sale invoice!
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
                    <div>
                      <label className="block text-[0.68rem] font-semibold text-purple-900 mb-0.5">Cost Borne By</label>
                      <select
                        value={formData.warrantyClaimDetails?.costBorneBy || 'Dealership (Full)'}
                        onChange={(e) => setFormData({
                          ...formData,
                          warrantyClaimDetails: { ...(formData.warrantyClaimDetails || {}), costBorneBy: e.target.value }
                        })}
                        className="w-full px-2 py-1 bg-white border border-purple-300 rounded text-xs font-semibold focus:outline-none"
                      >
                        <option value="Dealership (Full)">Dealership (Full Warranty)</option>
                        <option value="Customer">Customer (Out of Warranty / Paid)</option>
                        <option value="Shared">Shared (50% Dealership / 50% Customer)</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-[0.68rem] font-semibold text-purple-900 mb-0.5">Sale Invoice / Ref (Optional)</label>
                      <input
                        type="text"
                        placeholder="e.g. MDA-INV-001"
                        value={formData.warrantyClaimDetails?.invoiceNo || ''}
                        onChange={(e) => setFormData({
                          ...formData,
                          warrantyClaimDetails: { ...(formData.warrantyClaimDetails || {}), invoiceNo: e.target.value }
                        })}
                        className="w-full px-2 py-1 bg-white border border-purple-300 rounded text-xs focus:outline-none"
                      />
                    </div>
                  </div>
                </div>
              )}

              {/* 2. Vehicle & Repair Details */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-[0.72rem] font-medium text-[#75736d] mb-1">Registration No. *</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. CG-04-MB-1234"
                    value={formData.registrationNumber}
                    onChange={(e) => setFormData({ ...formData, registrationNumber: e.target.value.toUpperCase() })}
                    className="w-full px-2.5 py-1.5 bg-[#f6f6f4] border border-[#e5e4de] rounded font-mono font-semibold text-[#c81e1e] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[0.72rem] font-medium text-[#75736d] mb-1">Vehicle Name / Model</label>
                  <input
                    type="text"
                    placeholder="e.g. Hero Splendor Plus"
                    value={formData.vehicleName}
                    onChange={(e) => setFormData({ ...formData, vehicleName: e.target.value })}
                    className="w-full px-2.5 py-1.5 bg-[#f6f6f4] border border-[#e5e4de] rounded focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[0.72rem] font-medium text-[#75736d] mb-1">Repair Date</label>
                  <input
                    type="date"
                    value={formData.repairDate}
                    onChange={(e) => setFormData({ ...formData, repairDate: e.target.value })}
                    className="w-full px-2.5 py-1.5 bg-[#f6f6f4] border border-[#e5e4de] rounded focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[0.72rem] font-medium text-[#75736d] mb-1">Repair Description / Work Order *</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Carburetor tuning, clutch cable replacement, brake overhaul"
                  value={formData.repairDescription}
                  onChange={(e) => setFormData({ ...formData, repairDescription: e.target.value })}
                  className="w-full px-2.5 py-1.5 bg-[#f6f6f4] border border-[#e5e4de] rounded focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-[0.72rem] font-medium text-[#75736d] mb-1">Technician / Mechanic</label>
                  <input
                    type="text"
                    value={formData.technicianName}
                    onChange={(e) => setFormData({ ...formData, technicianName: e.target.value })}
                    className="w-full px-2.5 py-1.5 bg-[#f6f6f4] border border-[#e5e4de] rounded focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[0.72rem] font-medium text-[#75736d] mb-1">Workshop Bay</label>
                  <input
                    type="text"
                    value={formData.bayNumber}
                    onChange={(e) => setFormData({ ...formData, bayNumber: e.target.value })}
                    className="w-full px-2.5 py-1.5 bg-[#f6f6f4] border border-[#e5e4de] rounded focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[0.72rem] font-medium text-[#75736d] mb-1">Repair Status</label>
                  <select
                    value={formData.repairStatus}
                    onChange={(e) => setFormData({ ...formData, repairStatus: e.target.value })}
                    className="w-full px-2.5 py-1.5 bg-[#f6f6f4] border border-[#e5e4de] rounded font-semibold focus:outline-none"
                  >
                    <option value="Open">Open</option>
                    <option value="In Progress">In Progress</option>
                    <option value="Completed">Completed</option>
                    <option value="Delivered">Delivered</option>
                  </select>
                </div>
              </div>

              {/* 2. Spare Parts Picker with Real Inventory Integration */}
              <div className="bg-[#f6f6f4] p-3 rounded-md border border-[#e5e4de] space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-[#141413] text-[0.8rem]">Spare Parts Used from Inventory</span>
                  <span className="text-[0.7rem] text-[#8a8882]">Auto-deducts physical stock</span>
                </div>

                {/* Dropdown to add spare parts */}
                <div className="flex items-center gap-2">
                  <select
                    onChange={(e) => {
                      handleAddPartLine(e.target.value);
                      e.target.value = '';
                    }}
                    className="w-full px-2.5 py-1.5 bg-white border border-[#e5e4de] rounded text-xs focus:outline-none"
                  >
                    <option value="">-- Select Spare Part from Warehouse --</option>
                    {partsList.map(p => (
                      <option key={p.partId || p._id} value={p.partId}>
                        {p.partName || p.name} (Stock: {p.quantity !== undefined ? p.quantity : p.stock} | ₹{p.purchasePrice || p.unitCost})
                      </option>
                    ))}
                  </select>
                </div>

                {/* Selected parts table */}
                {formData.sparePartsUsed.length > 0 ? (
                  <div className="space-y-1.5 pt-2">
                    {formData.sparePartsUsed.map((p, idx) => (
                      <div key={idx} className="flex items-center justify-between p-2 bg-white rounded border border-[#e5e4de]">
                        <div className="font-semibold text-[#141413] flex-1">
                          {p.partName} <span className="text-[0.68rem] text-[#8a8882]">(@ ₹{p.unitCost})</span>
                        </div>
                        <div className="flex items-center gap-2">
                          <input
                            type="number"
                            min="1"
                            value={p.quantity}
                            onChange={(e) => handlePartQtyChange(idx, e.target.value)}
                            className="w-16 px-1.5 py-0.5 border border-[#e5e4de] rounded text-center font-bold"
                          />
                          <span className="font-bold text-[#141413] w-20 text-right">₹{p.totalCost}</span>
                          <button
                            type="button"
                            onClick={() => handleRemovePartLine(idx)}
                            className="p-1 text-red-600 hover:bg-red-50 rounded"
                          >
                            <X size={13} />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="text-[0.72rem] text-[#8a8882] italic py-1">
                    No spare parts added. Select from dropdown above if parts are replaced.
                  </div>
                )}
              </div>

              {/* 3. Cost Breakdown */}
              <div className="bg-[#f6f6f4] p-3 rounded-md border border-[#e5e4de] space-y-3">
                <div className="font-semibold text-[#141413] text-[0.8rem]">Repair Cost & Labour Calculation</div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-[0.72rem] font-medium text-[#75736d] mb-1">Parts Cost (₹)</label>
                    <input
                      type="number"
                      readOnly
                      value={computedPartsCost}
                      className="w-full px-2.5 py-1.5 bg-[#e5e4de] border border-[#d9d7d0] rounded font-bold text-[#141413] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-[0.72rem] font-medium text-[#75736d] mb-1">Labour Charges (₹)</label>
                    <input
                      type="number"
                      value={formData.labourCharges}
                      onChange={(e) => setFormData({ ...formData, labourCharges: Number(e.target.value) })}
                      className="w-full px-2.5 py-1.5 bg-white border border-[#e5e4de] rounded font-semibold focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-[0.72rem] font-medium text-[#75736d] mb-1">Other Expenses (₹)</label>
                    <input
                      type="number"
                      value={formData.otherRepairExpenses}
                      onChange={(e) => setFormData({ ...formData, otherRepairExpenses: Number(e.target.value) })}
                      className="w-full px-2.5 py-1.5 bg-white border border-[#e5e4de] rounded focus:outline-none"
                    />
                  </div>
                </div>

                <div className="p-3 bg-white rounded border border-[#e5e4de] flex items-center justify-between">
                  <span className="font-semibold text-[#141413]">Total Repair Billable Cost:</span>
                  <span className="text-base font-bold text-[#c81e1e]">₹{computedTotalCost.toLocaleString('en-IN')}</span>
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
                  {submitting ? 'Saving...' : 'Confirm Repair & Deduct Stock'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
