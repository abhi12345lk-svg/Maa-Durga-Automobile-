import React, { useState, useEffect, useMemo } from 'react';
import { 
  FileText, Plus, Search, Filter, Edit, Trash2, 
  CheckCircle2, Clock, AlertCircle, ChevronRight, X, 
  Building2, UserCheck, ShieldAlert
} from 'lucide-react';
import { api } from '../api';
import { canDeleteRecord } from '../utils/permissions';

export default function OwnershipTransfer({ currentUser }) {
  const [transfers, setTransfers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [selectedTransfer, setSelectedTransfer] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const [formData, setFormData] = useState({
    registrationNumber: '',
    vehicleName: '',
    currentOwner: '',
    newOwner: '',
    buyerPhone: '',
    sellerPhone: '',
    rtoOffice: 'Raipur RTO (CG-04)',
    applicationNo: '',
    documentsSentToRTO: 'Original RC, Form 29, Form 30, Buyer Aadhaar, Seller NOC',
    documentsPending: 'None',
    sellerOtp: '',
    buyerOtp: '',
    sellerOtpStatus: 'Pending',
    buyerOtpStatus: 'Pending',
    rtoSubmissionDate: new Date().toISOString().substring(0, 10),
    expectedCompletionDate: '',
    transferStatus: 'Pending',
    agentName: 'Raipur RTO Associate',
    agentFee: 0,
    rtoGovtFee: 0,
    remarks: ''
  });

  const fetchTransfers = async () => {
    try {
      setLoading(true);
      const res = await api.getTransfers();
      const list = res?.data || (Array.isArray(res) ? res : []);
      setTransfers(list);
    } catch (err) {
      console.error('Failed to load ownership transfers:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchTransfers();
    const handleSync = () => fetchTransfers();
    window.addEventListener('mda_data_sync', handleSync);
    return () => window.removeEventListener('mda_data_sync', handleSync);
  }, []);

  const filteredTransfers = useMemo(() => {
    return transfers.filter(t => {
      const q = search.toLowerCase();
      const matchesSearch = !q ||
        (t.registrationNumber || '').toLowerCase().includes(q) ||
        (t.currentOwner || '').toLowerCase().includes(q) ||
        (t.newOwner || '').toLowerCase().includes(q) ||
        (t.applicationNo || '').toLowerCase().includes(q) ||
        (t.transferId || '').toLowerCase().includes(q);

      const matchesStatus = statusFilter === 'ALL' || t.transferStatus === statusFilter || t.status === statusFilter;
      return matchesSearch && matchesStatus;
    });
  }, [transfers, search, statusFilter]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!formData.registrationNumber || !formData.currentOwner || !formData.newOwner) {
      setError('Please fill in Registration Number, Current Owner, and New Owner.');
      return;
    }
    const sellerReady = formData.sellerOtpStatus === 'Exempted' || /^\d{4,8}$/.test(formData.sellerOtp || '');
    const buyerReady = formData.buyerOtpStatus === 'Exempted' || /^\d{4,8}$/.test(formData.buyerOtp || '');
    if (['In Process', 'Completed'].includes(formData.transferStatus) && (!sellerReady || !buyerReady)) {
      setError('Enter the seller OTP and the buyer OTP before this file can go to RTO or be marked complete.');
      return;
    }
    setError('');
    setSubmitting(true);
    try {
      if (selectedTransfer && selectedTransfer._id) {
        await api.updateTransfer(selectedTransfer._id, formData);
      } else {
        await api.createTransfer(formData);
      }
      setIsModalOpen(false);
      setSelectedTransfer(null);
      await fetchTransfers();
    } catch (err) {
      setError(err.message || 'Failed to save transfer record');
    } finally {
      setSubmitting(false);
    }
  };

  const handleEdit = (t) => {
    setSelectedTransfer(t);
    setFormData({
      registrationNumber: t.registrationNumber || '',
      vehicleName: t.vehicleName || '',
      currentOwner: t.currentOwner || '',
      newOwner: t.newOwner || '',
      buyerPhone: t.buyerPhone || '',
      sellerPhone: t.sellerPhone || '',
      rtoOffice: t.rtoOffice || 'Raipur RTO (CG-04)',
      applicationNo: t.applicationNo || '',
      documentsSentToRTO: t.documentsSentToRTO || 'Original RC, Form 29, Form 30, Buyer Aadhaar, Seller NOC',
      documentsPending: t.documentsPending || 'None',
      sellerOtp: t.sellerOtp || '',
      buyerOtp: t.buyerOtp || '',
      sellerOtpStatus: t.sellerOtpStatus || 'Pending',
      buyerOtpStatus: t.buyerOtpStatus || 'Pending',
      rtoSubmissionDate: t.rtoSubmissionDate ? new Date(t.rtoSubmissionDate).toISOString().substring(0, 10) : new Date().toISOString().substring(0, 10),
      expectedCompletionDate: t.expectedCompletionDate ? new Date(t.expectedCompletionDate).toISOString().substring(0, 10) : '',
      transferStatus: t.transferStatus || t.status || 'Pending',
      agentName: t.agentName || 'Raipur RTO Associate',
      agentFee: t.agentFee || 0,
      rtoGovtFee: t.rtoGovtFee || 0,
      remarks: t.remarks || ''
    });
    setIsModalOpen(true);
  };

  const handleDelete = async (id) => {
    if (window.confirm('Delete this ownership transfer record?')) {
      try {
        await api.deleteTransfer(id);
        await fetchTransfers();
      } catch (err) {
        alert(err.message || 'Failed to delete');
      }
    }
  };

  const pendingAlertCount = transfers.filter(t => (t.transferStatus || t.status) !== 'Completed').length;
  const inProcessCount = transfers.filter(t => (t.transferStatus || t.status) === 'In Process').length;
  const completedCount = transfers.filter(t => (t.transferStatus || t.status) === 'Completed').length;
  const pendingOtpCount = transfers.filter(t => (t.sellerOtpStatus !== 'Verified' && t.sellerOtpStatus !== 'Exempted' || t.buyerOtpStatus !== 'Verified' && t.buyerOtpStatus !== 'Exempted') && (t.transferStatus || t.status) !== 'Completed').length;
  const sellerReady = formData.sellerOtpStatus === 'Exempted' || /^\d{4,8}$/.test(formData.sellerOtp || '');
  const buyerReady = formData.buyerOtpStatus === 'Exempted' || /^\d{4,8}$/.test(formData.buyerOtp || '');

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-[#262523]">
        <div>
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#8a8882]">
            <span>Regulatory & RTO</span>
            <ChevronRight size={12} />
            <span className="text-[#c81e1e]">Ownership Transfer</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold text-[#141413] tracking-tight mt-1">
            Ownership Transfer Management
          </h1>
          <p className="text-[0.875rem] font-medium text-[#4b5563] mt-1">
            Form 29/30 RTO transfers &amp; smart card dispatch.
          </p>
        </div>

        <button
          onClick={() => {
            setSelectedTransfer(null);
            setFormData({
              registrationNumber: '',
              vehicleName: '',
              currentOwner: '',
              newOwner: '',
              buyerPhone: '',
              sellerPhone: '',
              rtoOffice: 'Raipur RTO (CG-04)',
              applicationNo: '',
              documentsSentToRTO: 'Original RC, Form 29, Form 30, Buyer Aadhaar, Seller NOC',
              documentsPending: 'None',
              sellerOtp: '',
              buyerOtp: '',
              sellerOtpStatus: 'Pending',
              buyerOtpStatus: 'Pending',
              rtoSubmissionDate: new Date().toISOString().substring(0, 10),
              expectedCompletionDate: '',
              transferStatus: 'Pending',
              agentName: 'Raipur RTO Associate',
              agentFee: 0,
              rtoGovtFee: 0,
              remarks: ''
            });
            setIsModalOpen(true);
          }}
          className="inline-flex items-center gap-2 px-4 py-2 bg-[#c81e1e] hover:bg-[#a61717] text-white text-xs font-semibold rounded-md shadow-sm transition-colors"
        >
          <Plus size={15} />
          <span>+ New Ownership Transfer</span>
        </button>
      </div>

      {/* Metrics — Spacious & Balanced */}
      <div className="grid grid-cols-1 sm:grid-cols-4 gap-5">
        <div className="settings-card panel-card rounded-2xl p-5 shadow-xs border">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-[#374151] dark:text-slate-300 uppercase tracking-wider">Pending RTO Clearances</span>
            <span className="p-2 rounded-xl bg-amber-50 dark:bg-amber-950/60 text-[#c2410c] dark:text-amber-400 border border-amber-200 dark:border-amber-900/40"><Clock size={18} /></span>
          </div>
          <div className="text-3xl font-black text-[#c2410c] dark:text-amber-400 mt-3 num-tabular">{pendingAlertCount}</div>
          <div className="text-xs font-semibold text-[#4b5563] dark:text-slate-400 mt-1">Transfers requiring RTO processing</div>
        </div>

        <div className="settings-card panel-card rounded-2xl p-5 shadow-xs border">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-[#374151] dark:text-slate-300 uppercase tracking-wider">In Process at RTO</span>
            <span className="p-2 rounded-xl bg-blue-50 dark:bg-blue-950/60 text-[#1d4ed8] dark:text-blue-400 border border-blue-200 dark:border-blue-900/40"><Building2 size={18} /></span>
          </div>
          <div className="text-3xl font-black text-[#1d4ed8] dark:text-blue-400 mt-3 num-tabular">{inProcessCount}</div>
          <div className="text-xs font-semibold text-[#4b5563] dark:text-slate-400 mt-1">Application filed with CG-04</div>
        </div>

        <div className="settings-card panel-card rounded-2xl p-5 shadow-xs border">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-[#374151] dark:text-slate-300 uppercase tracking-wider">Parivahan OTP Pending</span>
            <span className="p-2 rounded-xl bg-rose-50 dark:bg-rose-950/60 text-rose-700 dark:text-rose-400 border border-rose-200 dark:border-rose-900/40"><UserCheck size={18} /></span>
          </div>
          <div className="text-3xl font-black text-rose-700 dark:text-rose-400 mt-3 num-tabular">{pendingOtpCount}</div>
          <div className="text-xs font-semibold text-[#4b5563] dark:text-slate-400 mt-1">Seller / Buyer Aadhaar OTP awaited</div>
        </div>

        <div className="settings-card panel-card rounded-2xl p-5 shadow-xs border">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-[#374151] dark:text-slate-300 uppercase tracking-wider">Completed &amp; Handed Over</span>
            <span className="p-2 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 text-[#15803d] dark:text-emerald-400 border border-emerald-200 dark:border-emerald-900/40"><CheckCircle2 size={18} /></span>
          </div>
          <div className="text-3xl font-black text-[#15803d] dark:text-emerald-400 mt-3 num-tabular">{completedCount}</div>
          <div className="text-xs font-semibold text-[#4b5563] dark:text-slate-400 mt-1">RC Smart Cards delivered to buyers</div>
        </div>
      </div>

      {/* Filter & Search */}
      <div className="settings-card panel-card rounded-2xl p-4 sm:p-5 shadow-xs border flex flex-col sm:flex-row items-center justify-between gap-4">
        <div className="relative w-full sm:w-80">
          <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#8a8882]" />
          <input
            type="text"
            placeholder="Search by Reg No, Seller, Buyer, App No..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-8 pr-3 py-1.5 text-xs bg-[#f6f6f4] border border-[#e5e4de] rounded-md focus:outline-none focus:border-[#c81e1e]"
          />
        </div>

        <div className="flex items-center gap-2 w-full sm:w-auto">
          <span className="text-xs text-[#75736d] whitespace-nowrap">Filter Status:</span>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="text-xs bg-[#f6f6f4] border border-[#e5e4de] rounded-md px-2.5 py-1.5 focus:outline-none"
          >
            <option value="ALL">All Statuses</option>
            <option value="Pending">Pending Submission</option>
            <option value="In Process">In Process</option>
            <option value="Completed">Completed</option>
            <option value="Rejected">Rejected</option>
          </select>
        </div>
      </div>

      {/* SECTION BANNER: Form 29/30 Ownership Transfer Register */}
      <div className="flex items-center justify-between px-4 py-3 bg-amber-50/70 dark:bg-amber-950/40 border border-amber-200/70 dark:border-amber-900/40 rounded-xl shadow-2xs">
        <div className="flex items-center gap-2.5">
          <span className="w-2.5 h-2.5 rounded-full bg-[#d97706]"></span>
          <h2 className="text-[0.82rem] font-bold text-amber-950 dark:text-amber-200 uppercase tracking-wider">
            Form 29/30 Ownership Transfer Dossier
          </h2>
          <span className="text-xs font-semibold px-2 py-0.5 rounded-md bg-amber-100/80 dark:bg-amber-900/60 text-amber-800 dark:text-amber-300">
            {filteredTransfers.length} Applications
          </span>
        </div>
        <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
          Raipur RTO (CG-04) RC Smart Card Dispatch
        </div>
      </div>

      {/* Table */}
      <div className="bg-white border border-[#e5e4de] rounded-lg shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-[#f6f6f4] border-b border-[#e5e4de] text-[#75736d] uppercase font-semibold">
                <th className="py-3 px-3.5">Transfer Ref</th>
                <th className="py-3 px-3.5">Registration No.</th>
                <th className="py-3 px-3.5">From (Seller / Current)</th>
                <th className="py-3 px-3.5">To (Buyer / New Owner)</th>
                <th className="py-3 px-3.5">RTO Office & App No</th>
                <th className="py-3 px-3.5">Submission Date</th>
                <th className="py-3 px-3.5 text-center">Parivahan OTP</th>
                <th className="py-3 px-3.5 text-center">Status</th>
                <th className="py-3 px-3.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#e5e4de]">
              {loading ? (
                <tr>
                  <td colSpan="9" className="text-center py-8 text-[#8a8882]">
                    Loading transfer records from MongoDB Atlas...
                  </td>
                </tr>
              ) : filteredTransfers.length === 0 ? (
                <tr>
                  <td colSpan="9" className="text-center py-8 text-[#8a8882]">
                    No ownership transfer records found. Click "+ New Ownership Transfer" to start tracking.
                  </td>
                </tr>
              ) : (
                filteredTransfers.map(t => {
                  const status = t.transferStatus || t.status || 'Pending';
                  let statusBadge = 'bg-amber-50 text-amber-700 border-amber-200';
                  if (status === 'Completed') statusBadge = 'bg-emerald-50 text-emerald-700 border-emerald-200';
                  if (status === 'In Process') statusBadge = 'bg-blue-50 text-blue-700 border-blue-200';
                  if (status === 'Rejected') statusBadge = 'bg-red-50 text-red-700 border-red-200';

                  return (
                    <tr key={t._id || t.transferId} className="hover:bg-[#faf9f6] transition-colors">
                      <td className="py-3 px-3.5 font-bold text-[#141413]">
                        {t.transferId || 'TRF-REF'}
                      </td>
                      <td className="py-3 px-3.5">
                        <span className="vehicle-plate-badge">{t.registrationNumber}</span>
                        <div className="text-xs font-semibold text-slate-500 dark:text-slate-400 mt-1">{t.vehicleName}</div>
                      </td>
                      <td className="py-3 px-3.5">
                        <div className="text-[#141413] font-semibold">{t.currentOwner}</div>
                        <div className="text-xs text-[#75736d]">{t.sellerPhone || ''}</div>
                      </td>
                      <td className="py-3 px-3.5">
                        <div className="text-[#141413] font-semibold">{t.newOwner}</div>
                        <div className="text-xs text-[#75736d]">{t.buyerPhone || ''}</div>
                      </td>
                      <td className="py-3 px-3.5 text-[#75736d]">
                        <div className="font-medium">{t.rtoOffice || 'Raipur (CG-04)'}</div>
                        <div className="text-xs font-mono text-[#141413] font-semibold">{t.applicationNo || 'App No Pending'}</div>
                      </td>
                      <td className="py-3 px-3.5 text-[#75736d]">
                        {t.rtoSubmissionDate ? new Date(t.rtoSubmissionDate).toLocaleDateString('en-IN') : 'N/A'}
                      </td>
                      <td className="py-3 px-3.5">
                        <div className="flex flex-col gap-1 items-start min-w-[140px]">
                          {[
                            ['Seller', t.sellerOtpStatus, t.sellerOtp],
                            ['Buyer', t.buyerOtpStatus, t.buyerOtp]
                          ].map(([label, otpStatus, code]) => {
                            const done = otpStatus === 'Verified' || otpStatus === 'Exempted';
                            const text = otpStatus === 'Exempted' ? 'NOC' : (code || 'Pending');
                            return (
                              <div key={label} className="flex items-center gap-1.5 w-full justify-between">
                                <span className="text-[0.66rem] text-[#75736d] font-semibold">{label}:</span>
                                <span className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[0.65rem] font-bold border ${
                                  done
                                    ? 'bg-emerald-50 text-emerald-800 border-emerald-300'
                                    : 'bg-amber-50 text-amber-800 border-amber-300'
                                }`}>
                                  {done ? <CheckCircle2 size={10} className="text-emerald-600" /> : <Clock size={10} className="text-amber-600" />}
                                  <span className="font-mono">{text}</span>
                                </span>
                              </div>
                            );
                          })}
                        </div>
                      </td>
                      <td className="py-3 px-3.5 text-center">
                        <span className={`inline-flex items-center px-2 py-0.5 rounded text-[0.68rem] font-semibold border ${statusBadge}`}>
                          {status}
                        </span>
                      </td>
                      <td className="py-3 px-3.5 text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            onClick={() => handleEdit(t)}
                            title="Edit Transfer"
                            className="p-1 rounded bg-[#f6f6f4] hover:bg-[#e5e4de] text-[#141413] transition-colors"
                          >
                            <Edit size={13} />
                          </button>
                          {canDeleteRecord(currentUser?.role) && (
                            <button
                              onClick={() => handleDelete(t._id || t.transferId)}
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

      {/* Modal for Ownership Transfer */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4 overflow-y-auto">
          <div className="bg-white rounded-lg shadow-2xl border border-[#262523] w-full max-w-xl my-8 overflow-hidden animate-in fade-in zoom-in-95 duration-150">
            <div className="flex items-center justify-between px-5 py-3.5 bg-[#141413] text-white">
              <div className="flex items-center gap-2">
                <FileText size={17} className="text-[#c81e1e]" />
                <h2 className="text-sm font-semibold tracking-wide">
                  {selectedTransfer ? 'Edit Ownership Transfer Status' : 'New Ownership Transfer (Form 29 / 30)'}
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

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[0.72rem] font-medium text-[#75736d] mb-1">Vehicle Registration No. *</label>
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
                  <label className="block text-[0.72rem] font-medium text-[#75736d] mb-1">Vehicle Model Name</label>
                  <input
                    type="text"
                    placeholder="e.g. Hero Splendor Plus"
                    value={formData.vehicleName}
                    onChange={(e) => setFormData({ ...formData, vehicleName: e.target.value })}
                    className="w-full px-2.5 py-1.5 bg-[#f6f6f4] border border-[#e5e4de] rounded focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[0.72rem] font-medium text-[#75736d] mb-1">Current Owner (Seller) *</label>
                  <input
                    type="text"
                    required
                    placeholder="Name as on RC"
                    value={formData.currentOwner}
                    onChange={(e) => setFormData({ ...formData, currentOwner: e.target.value })}
                    className="w-full px-2.5 py-1.5 bg-[#f6f6f4] border border-[#e5e4de] rounded focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[0.72rem] font-medium text-[#75736d] mb-1">New Owner (Buyer) *</label>
                  <input
                    type="text"
                    required
                    placeholder="Purchaser Name"
                    value={formData.newOwner}
                    onChange={(e) => setFormData({ ...formData, newOwner: e.target.value })}
                    className="w-full px-2.5 py-1.5 bg-[#f6f6f4] border border-[#e5e4de] rounded focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[0.72rem] font-medium text-[#75736d] mb-1">RTO Office</label>
                  <input
                    type="text"
                    value={formData.rtoOffice}
                    onChange={(e) => setFormData({ ...formData, rtoOffice: e.target.value })}
                    className="w-full px-2.5 py-1.5 bg-[#f6f6f4] border border-[#e5e4de] rounded focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[0.72rem] font-medium text-[#75736d] mb-1">RTO Application Number</label>
                  <input
                    type="text"
                    placeholder="e.g. CG04-TRF-2026-XXXX"
                    value={formData.applicationNo}
                    onChange={(e) => setFormData({ ...formData, applicationNo: e.target.value })}
                    className="w-full px-2.5 py-1.5 bg-[#f6f6f4] border border-[#e5e4de] rounded focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[0.72rem] font-medium text-[#75736d] mb-1">RTO Submission Date</label>
                  <input
                    type="date"
                    value={formData.rtoSubmissionDate}
                    onChange={(e) => setFormData({ ...formData, rtoSubmissionDate: e.target.value })}
                    className="w-full px-2.5 py-1.5 bg-[#f6f6f4] border border-[#e5e4de] rounded focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[0.72rem] font-medium text-[#75736d] mb-1">Transfer Status *</label>
                  <select
                    value={formData.transferStatus}
                    onChange={(e) => setFormData({ ...formData, transferStatus: e.target.value })}
                    className="w-full px-2.5 py-1.5 bg-[#f6f6f4] border border-[#e5e4de] rounded font-semibold focus:outline-none"
                  >
                    <option value="Pending">Pending Submission</option>
                    <option value="In Process" disabled={!(sellerReady && buyerReady)}>In Process at RTO</option>
                    <option value="Completed" disabled={!(sellerReady && buyerReady)}>Completed (RC Handed Over)</option>
                    <option value="Rejected">Rejected / Objections</option>
                  </select>
                  {!(sellerReady && buyerReady) && (
                    <p className="mt-1 text-[0.65rem] text-amber-800">RTO and completion stay locked until both OTP codes are saved.</p>
                  )}
                  <p className="mt-1 text-[0.65rem] text-amber-800">A PUC certificate less than 6 months old is also required before this file can go to RTO.</p>
                </div>
              </div>

              <div>
                <label className="block text-[0.72rem] font-medium text-[#75736d] mb-1">Documents Sent to RTO</label>
                <input
                  type="text"
                  value={formData.documentsSentToRTO}
                  onChange={(e) => setFormData({ ...formData, documentsSentToRTO: e.target.value })}
                  className="w-full px-2.5 py-1.5 bg-[#f6f6f4] border border-[#e5e4de] rounded focus:outline-none"
                />
              </div>

              {/* Parivahan Vahan 4.0 OTP Verification Box */}
              <div className="p-3 bg-amber-50/70 rounded-lg border border-amber-200 space-y-2">
                <div className="flex items-center justify-between">
                  <label className="text-[0.72rem] font-bold text-amber-900 uppercase tracking-wide flex items-center gap-1.5">
                    <UserCheck size={14} className="text-[#c81e1e]" />
                    Parivahan Aadhaar OTP Verification (Seller &amp; Buyer)
                  </label>
                  <span className="text-[0.65rem] text-[#75736d]">Both OTPs required for transfer</span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                  {[
                    ['seller', 'Seller', 'sellerOtp', 'sellerOtpStatus'],
                    ['buyer', 'Buyer', 'buyerOtp', 'buyerOtpStatus']
                  ].map(([party, label, codeKey, statusKey]) => (
                    <div key={party}>
                      <label className="block text-[0.7rem] font-semibold text-[#141413] mb-1">{label} Parivahan OTP</label>
                      <input
                        type="text"
                        inputMode="numeric"
                        maxLength={8}
                        placeholder="4 to 8 digit code"
                        value={formData[codeKey] || ''}
                        disabled={formData[statusKey] === 'Exempted'}
                        onChange={(e) => {
                          const code = e.target.value.replace(/\D/g, '').slice(0, 8);
                          setFormData({
                            ...formData,
                            [codeKey]: code,
                            [statusKey]: code.length >= 4 ? 'Verified' : 'Pending'
                          });
                        }}
                        className="w-full px-2.5 py-1.5 rounded font-mono text-xs border border-amber-300 bg-white focus:outline-none disabled:bg-slate-100"
                      />
                      <select
                        value={formData[statusKey] === 'Exempted' ? 'Exempted' : (String(formData[codeKey] || '').length >= 4 ? 'Verified' : 'Pending')}
                        onChange={(e) => {
                          const next = e.target.value;
                          setFormData({
                            ...formData,
                            [statusKey]: next,
                            [codeKey]: next === 'Exempted' ? '' : formData[codeKey]
                          });
                        }}
                        className={`mt-1 w-full px-2.5 py-1.5 rounded font-semibold text-xs border focus:outline-none ${
                          formData[statusKey] === 'Pending' ? 'bg-white text-amber-800 border-amber-300' : 'bg-emerald-50 text-emerald-800 border-emerald-300'
                        }`}
                      >
                        <option value="Pending">Pending</option>
                        <option value="Verified" disabled={String(formData[codeKey] || '').length < 4}>Verified from this code</option>
                        <option value="Exempted">Exempted / physical NOC</option>
                      </select>
                    </div>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-[0.72rem] font-medium text-[#75736d] mb-1">Remarks / Office Notes</label>
                <textarea
                  rows="2"
                  placeholder="e.g. Awaiting Smart card courier from RTO"
                  value={formData.remarks}
                  onChange={(e) => setFormData({ ...formData, remarks: e.target.value })}
                  className="w-full px-2.5 py-1.5 bg-[#f6f6f4] border border-[#e5e4de] rounded focus:outline-none"
                />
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
                  {submitting ? 'Saving...' : 'Save Transfer Record'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
