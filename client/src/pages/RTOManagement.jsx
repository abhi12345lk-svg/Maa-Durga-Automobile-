import React, { useState, useEffect, useMemo } from 'react';
import { 
  Shield, Plus, Search, Filter, Edit, Trash2, 
  CheckCircle2, Clock, AlertTriangle, ChevronRight, X, 
  FileCheck, IndianRupee, HelpCircle, BookOpen, UserCheck, Calendar,
  CreditCard, Send, Check
} from 'lucide-react';
import { api } from '../api';
import { canDeleteRecord } from '../utils/permissions';

const SERVICE_TYPES = [
  'PUC', 
  'Tax / Road Tax', 
  'HP Termination', 
  'Ownership Transfer',
  'Aadhaar / Name Correction', 
  'Address Correction', 
  'Challan', 
  'DRC (Duplicate RC)', 
  'Seller to Transfer',
  'Fitness Renewal',
  'NOC Issuance',
  'Other'
];

export default function RTOManagement({ currentUser }) {
  const [activeSubTab, setActiveSubTab] = useState('services'); // 'services' | 'agent-payouts'

  // Standard RTO Service Records State
  const [records, setRecords] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [serviceFilter, setServiceFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [selectedRecord, setSelectedRecord] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  // Agent Batch Payout Diary State
  const [payouts, setPayouts] = useState([]);
  const [payoutsSummary, setPayoutsSummary] = useState(null);
  const [payoutsLoading, setPayoutsLoading] = useState(false);
  const [payoutSearch, setPayoutSearch] = useState('');
  const [payoutAgentFilter, setPayoutAgentFilter] = useState('ALL');
  const [isPayoutModalOpen, setIsPayoutModalOpen] = useState(false);
  const [selectedPayout, setSelectedPayout] = useState(null);
  const [payoutSubmitting, setPayoutSubmitting] = useState(false);
  const [payoutError, setPayoutError] = useState('');

  const [formData, setFormData] = useState({
    registrationNumber: '',
    vehicleName: '',
    serviceType: 'PUC',
    applicationDate: new Date().toISOString().substring(0, 10),
    documentSubmissionDetails: 'Submitted to RTO Raipur (CG-04)',
    agentName: 'Raipur RTO Associate',
    amountPaidToAgent: 0,
    govtFee: 0,
    serviceStatus: 'Pending',
    challanPaidBy: 'Business',
    challanNumber: '',
    applicationNumber: '',
    remarks: ''
  });

  const [payoutFormData, setPayoutFormData] = useState({
    agentName: '',
    agentPhone: '',
    payoutDate: new Date().toISOString().substring(0, 10),
    amountPaid: 0,
    paymentMode: 'Cash',
    totalFiles: 1,
    vehicleRegNos: '',
    serviceType: 'Ownership Transfer Batch',
    receiptNo: '',
    notes: '',
    vehicleBreakdowns: []
  });

  const fetchRecords = async () => {
    try {
      setLoading(true);
      const res = await api.getRtoRecords();
      const list = res?.data || (Array.isArray(res) ? res : []);
      setRecords(list);
    } catch (err) {
      console.error('Failed to load RTO records:', err);
    } finally {
      setLoading(false);
    }
  };

  const fetchPayouts = async () => {
    try {
      setPayoutsLoading(true);
      const res = await api.getRtoAgentPayouts();
      const list = res?.data || (Array.isArray(res) ? res : []);
      setPayouts(list);
      if (res?.summary) setPayoutsSummary(res.summary);
    } catch (err) {
      console.error('Failed to load RTO agent payouts:', err);
    } finally {
      setPayoutsLoading(false);
    }
  };

  useEffect(() => {
    fetchRecords();
    fetchPayouts();
    const handleSync = () => {
      fetchRecords();
      fetchPayouts();
    };
    window.addEventListener('mda_data_sync', handleSync);
    return () => window.removeEventListener('mda_data_sync', handleSync);
  }, []);

  const filteredRecords = useMemo(() => {
    return records.filter(r => {
      const q = search.toLowerCase();
      const matchesSearch = !q ||
        (r.registrationNumber || '').toLowerCase().includes(q) ||
        (r.challanNumber || '').toLowerCase().includes(q) ||
        (r.applicationNumber || '').toLowerCase().includes(q) ||
        (r.agentName || '').toLowerCase().includes(q) ||
        (r.rtoRecordId || '').toLowerCase().includes(q);

      const matchesService = serviceFilter === 'ALL' || r.serviceType === serviceFilter;
      const matchesStatus = statusFilter === 'ALL' || (r.serviceStatus || r.status) === statusFilter;

      return matchesSearch && matchesService && matchesStatus;
    });
  }, [records, search, serviceFilter, statusFilter]);

  const filteredPayouts = useMemo(() => {
    return payouts.filter(p => {
      const q = payoutSearch.toLowerCase();
      const matchesSearch = !q ||
        (p.payoutId || '').toLowerCase().includes(q) ||
        (p.agentName || '').toLowerCase().includes(q) ||
        (p.receiptNo || '').toLowerCase().includes(q) ||
        (p.vehicleRegNos || []).some(v => v.toLowerCase().includes(q)) ||
        (p.notes || '').toLowerCase().includes(q);

      const matchesAgent = payoutAgentFilter === 'ALL' || p.agentName === payoutAgentFilter;
      return matchesSearch && matchesAgent;
    });
  }, [payouts, payoutSearch, payoutAgentFilter]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!formData.registrationNumber || !formData.serviceType) {
      setError('Please provide Vehicle Registration Number and Service Type.');
      return;
    }
    if (['In Process', 'Completed'].includes(formData.serviceStatus)) {
      if (formData.serviceType === 'PUC' && (!String(formData.pucCertificateNo || '').trim() || !formData.pucIssueDate)) {
        setError('Enter the PUC certificate number and issue date before this file can move ahead.');
        return;
      }
      const known = records.find((row) => row.registrationNumber === formData.registrationNumber)?.puc;
      if (formData.serviceType !== 'PUC' && known?.state !== 'valid') {
        setError(known?.state === 'expired'
          ? 'This PUC certificate is older than 6 months. Renew it before the file can move ahead.'
          : 'Save a PUC certificate before this file can move ahead. A certificate lasts 6 months.');
        return;
      }
    }
    setError('');
    setSubmitting(true);
    try {
      const saved = selectedRecord && selectedRecord._id
        ? await api.updateRtoRecord(selectedRecord._id, formData)
        : await api.createRtoRecord(formData);
      const closed = Number(saved?.hpCleared ?? saved?.data?.hpCleared ?? 0);
      setNotice(closed > 0
        ? `DRC completed. ${closed} open HP termination ${closed === 1 ? 'file was' : 'files were'} closed on this plate.`
        : '');
      setIsModalOpen(false);
      setSelectedRecord(null);
      await fetchRecords();
    } catch (err) {
      setError(err.message || 'Failed to save RTO record');
    } finally {
      setSubmitting(false);
    }
  };

  const handlePayoutSubmit = async (e) => {
    e.preventDefault();
    const cleanBreakdowns = (payoutFormData.vehicleBreakdowns || [])
      .filter(b => b.registrationNumber && b.registrationNumber.trim())
      .map(b => {
        const pucFee = Math.max(0, Number(b.pucFee || 0));
        const taxFee = Math.max(0, Number(b.taxFee || 0));
        const otherFee = Math.max(0, Number(b.otherFee || 0));
        return {
          registrationNumber: b.registrationNumber.trim().toUpperCase(),
          pucFee,
          taxFee,
          otherFee,
          total: pucFee + taxFee + otherFee
        };
      });
    const breakdownSum = cleanBreakdowns.reduce((sum, b) => sum + b.total, 0);
    const finalAmount = Number(payoutFormData.amountPaid) > 0 ? Number(payoutFormData.amountPaid) : breakdownSum;

    if (!payoutFormData.agentName || finalAmount <= 0) {
      setPayoutError('Please provide Agent Name and Amount Paid (or per-vehicle breakdown).');
      return;
    }
    setPayoutError('');
    setPayoutSubmitting(true);
    try {
      const regList = payoutFormData.vehicleRegNos
        ? payoutFormData.vehicleRegNos.split(',').map(s => s.trim().toUpperCase()).filter(Boolean)
        : [];

      const payload = {
        ...payoutFormData,
        amountPaid: finalAmount,
        totalFiles: Number(payoutFormData.totalFiles || regList.length || cleanBreakdowns.length || 1),
        vehicleRegNos: regList,
        vehicleBreakdowns: cleanBreakdowns
      };

      if (selectedPayout && (selectedPayout._id || selectedPayout.payoutId)) {
        await api.updateRtoAgentPayout(selectedPayout._id || selectedPayout.payoutId, payload);
      } else {
        await api.createRtoAgentPayout(payload);
      }

      setIsPayoutModalOpen(false);
      setSelectedPayout(null);
      setPayoutFormData({
        agentName: '',
        agentPhone: '',
        payoutDate: new Date().toISOString().substring(0, 10),
        amountPaid: 0,
        paymentMode: 'Cash',
        totalFiles: 1,
        vehicleRegNos: '',
        serviceType: 'Ownership Transfer Batch',
        receiptNo: '',
        notes: '',
        vehicleBreakdowns: []
      });
      await fetchPayouts();
    } catch (err) {
      setPayoutError(err.message || 'Failed to record agent payout');
    } finally {
      setPayoutSubmitting(false);
    }
  };

  const handleEdit = (r) => {
    setSelectedRecord(r);
    setFormData({
      registrationNumber: r.registrationNumber || '',
      vehicleName: r.vehicleName || '',
      serviceType: r.serviceType || 'PUC',
      applicationDate: r.applicationDate ? new Date(r.applicationDate).toISOString().substring(0, 10) : new Date().toISOString().substring(0, 10),
      documentSubmissionDetails: r.documentSubmissionDetails || 'Submitted to RTO Raipur (CG-04)',
      agentName: r.agentName || 'Raipur RTO Associate',
      amountPaidToAgent: r.amountPaidToAgent || 0,
      govtFee: r.govtFee || 0,
      serviceStatus: r.serviceStatus || r.status || 'Pending',
      challanPaidBy: r.challanPaidBy || 'Business',
      challanNumber: r.challanNumber || '',
      applicationNumber: r.applicationNumber || '',
      pucCertificateNo: r.pucCertificateNo || '',
      pucIssueDate: r.pucIssueDate ? (() => {
        const issued = new Date(r.pucIssueDate);
        return `${issued.getFullYear()}-${String(issued.getMonth() + 1).padStart(2, '0')}-${String(issued.getDate()).padStart(2, '0')}`;
      })() : '',
      remarks: r.remarks || ''
    });
    setIsModalOpen(true);
  };

  const handleDelete = async (id) => {
    if (window.confirm('Delete this RTO service record?')) {
      try {
        await api.deleteRtoRecord(id);
        await fetchRecords();
      } catch (err) {
        alert(err.message || 'Failed to delete');
      }
    }
  };

  const handleDeletePayout = async (id) => {
    if (window.confirm('Delete this RTO agent payout entry from the diary?')) {
      try {
        await api.deleteRtoAgentPayout(id);
        await fetchPayouts();
      } catch (err) {
        alert(err.message || 'Failed to delete agent payout');
      }
    }
  };

  // Metrics
  const totalRtoRecords = records.length;
  const pendingRecords = records.filter(r => (r.serviceStatus || r.status) !== 'Completed').length;
  const totalAgentFeesPaid = records.reduce((sum, r) => sum + Number(r.amountPaidToAgent || 0) + Number(r.govtFee || 0), 0);
  const pendingChallansCount = records.filter(r => r.serviceType === 'Challan' && (r.serviceStatus || r.status) === 'Pending').length;

  const totalPayoutsAmount = payouts.reduce((sum, p) => sum + Number(p.amountPaid || 0), 0);
  const totalFilesDispatched = payouts.reduce((sum, p) => sum + Number(p.totalFiles || 1), 0);
  const uniqueAgents = Array.from(new Set(payouts.map(p => p.agentName).filter(Boolean)));
  const pucExpiry = (iso) => {
    if (!iso) return null;
    const [year, month, day] = String(iso).split('-').map(Number);
    if (!year || !month || !day) return null;
    return new Date(year, month - 1 + 6, day);
  };
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const ownExpiry = pucExpiry(formData.pucIssueDate);
  const ownCertificateValid = Boolean(String(formData.pucCertificateNo || '').trim() && ownExpiry && ownExpiry >= today);
  const knownPuc = records.find((row) => row.registrationNumber === String(formData.registrationNumber || '').toUpperCase())?.puc;
  const pucCanMove = formData.serviceType === 'PUC' ? ownCertificateValid : knownPuc?.state === 'valid';

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-[#e6e5e1]">
        <div>
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#8a8882]">
            <span>Legal &amp; Compliance</span>
            <ChevronRight size={12} />
            <span className="text-[#c81e1e]">RTO Operations</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold text-[#141413] tracking-tight mt-1">
            RTO Management &amp; Agent Payout Diary
          </h1>
          <p className="text-[0.875rem] font-medium text-[#4b5563] mt-1">
            PUC, road tax, HP removal, challans &amp; batch RTO agent payout diary.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          {activeSubTab === 'services' ? (
            <button
              onClick={() => {
                setSelectedRecord(null);
                setFormData({
                  registrationNumber: '',
                  vehicleName: '',
                  serviceType: 'PUC',
                  applicationDate: new Date().toISOString().substring(0, 10),
                  documentSubmissionDetails: 'Submitted to RTO Raipur (CG-04)',
                  agentName: 'Raipur RTO Associate',
                  amountPaidToAgent: 0,
                  govtFee: 0,
                  serviceStatus: 'Pending',
                  challanPaidBy: 'Business',
                  challanNumber: '',
                  applicationNumber: '',
                  pucCertificateNo: '',
                  pucIssueDate: '',
                  remarks: ''
                });
                setIsModalOpen(true);
              }}
              className="inline-flex items-center gap-2 px-4 py-2.5 bg-[#c81e1e] hover:bg-[#a61717] text-white text-xs font-bold rounded-lg shadow-sm transition-colors"
            >
              <Plus size={15} />
              <span>+ New RTO Service Request</span>
            </button>
          ) : (
            <button
              onClick={() => {
                setSelectedPayout(null);
                setPayoutFormData({
                  agentName: '',
                  agentPhone: '',
                  payoutDate: new Date().toISOString().substring(0, 10),
                  amountPaid: 0,
                  paymentMode: 'Cash',
                  totalFiles: 1,
                  vehicleRegNos: '',
                  serviceType: 'Ownership Transfer Batch',
                  receiptNo: '',
                  notes: '',
                  vehicleBreakdowns: []
                });
                setIsPayoutModalOpen(true);
              }}
              className="inline-flex items-center gap-2 px-4 py-2.5 bg-[#141413] hover:bg-[#2b2a27] text-white text-xs font-bold rounded-lg shadow-sm transition-colors"
            >
              <Plus size={15} />
              <span>+ Record Agent Batch Payout</span>
            </button>
          )}
        </div>
      </div>

      {/* Sub-Tabs Switcher */}
      <div className="flex items-center gap-2 border-b border-[#e6e5e1] pb-1">
        <button
          onClick={() => setActiveSubTab('services')}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-lg text-xs font-bold transition-colors ${
            activeSubTab === 'services'
              ? 'bg-[#141413] text-white shadow-xs'
              : 'text-[#75736d] hover:bg-[#f0efe9]'
          }`}
        >
          <FileCheck size={14} />
          <span>RTO Clearances &amp; Service Filings ({records.length})</span>
        </button>

        <button
          onClick={() => setActiveSubTab('agent-payouts')}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-lg text-xs font-bold transition-colors ${
            activeSubTab === 'agent-payouts'
              ? 'bg-[#141413] text-white shadow-xs'
              : 'text-[#75736d] hover:bg-[#f0efe9]'
          }`}
        >
          <BookOpen size={14} className="text-amber-500" />
          <span>Agent Batch Payout Diary ({payouts.length} Batches)</span>
        </button>
      </div>

      {/* VIEW 1: Standard RTO Service Clearances */}
      {activeSubTab === 'services' && (
        <div className="space-y-6">
          {/* Metric Cards — Spacious & Balanced */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5 sm:gap-6">
            <div className="settings-card panel-card rounded-2xl p-5 sm:p-6 shadow-xs border">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-[#374151] dark:text-slate-300 uppercase tracking-wider">Total Applications</span>
                <span className="p-2 rounded-xl bg-blue-50 dark:bg-blue-950/60 text-[#1d4ed8] dark:text-blue-400 border border-blue-200 dark:border-blue-900/40"><FileCheck size={18} /></span>
              </div>
              <div className="text-3xl font-black text-[#1d4ed8] dark:text-blue-400 mt-3 num-tabular">{totalRtoRecords}</div>
              <div className="text-xs font-semibold text-[#4b5563] dark:text-slate-400 mt-1">All RTO desk services</div>
            </div>

            <div className="settings-card panel-card rounded-2xl p-5 sm:p-6 shadow-xs border">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-[#374151] dark:text-slate-300 uppercase tracking-wider">Pending Clearances</span>
                <span className="p-2 rounded-xl bg-amber-50 dark:bg-amber-950/60 text-[#c2410c] dark:text-amber-400 border border-amber-200 dark:border-amber-900/40"><Clock size={18} /></span>
              </div>
              <div className="text-3xl font-black text-[#c2410c] dark:text-amber-400 mt-3 num-tabular">{pendingRecords}</div>
              <div className="text-xs font-semibold text-[#4b5563] dark:text-slate-400 mt-1">Awaiting RTO approval</div>
            </div>

            <div className="settings-card panel-card rounded-2xl p-5 sm:p-6 shadow-xs border">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-[#374151] dark:text-slate-300 uppercase tracking-wider">Traffic e-Challans Due</span>
                <span className="p-2 rounded-xl bg-red-50 dark:bg-red-950/60 text-[#c81e1e] dark:text-red-400 border border-red-200 dark:border-red-900/40"><AlertTriangle size={18} /></span>
              </div>
              <div className="text-3xl font-black text-[#c81e1e] dark:text-red-400 mt-3 num-tabular">{pendingChallansCount}</div>
              <div className="text-xs font-semibold text-[#4b5563] dark:text-slate-400 mt-1">Pending settlement before sale</div>
            </div>

            <div className="settings-card panel-card rounded-2xl p-5 sm:p-6 shadow-xs border">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-[#374151] dark:text-slate-300 uppercase tracking-wider">Total RTO &amp; Agent Fees</span>
                <span className="p-2 rounded-xl bg-purple-50 dark:bg-purple-950/60 text-[#7e22ce] dark:text-purple-400 border border-purple-200 dark:border-purple-900/40"><IndianRupee size={18} /></span>
              </div>
              <div className="text-3xl font-black text-[#7e22ce] dark:text-purple-400 mt-3 num-tabular">
                ₹{totalAgentFeesPaid.toLocaleString('en-IN')}
              </div>
              <div className="text-xs font-semibold text-[#4b5563] dark:text-slate-400 mt-1">Govt + Agent disbursements</div>
            </div>
          </div>

          {notice && (
            <div className="rounded-md border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-800">{notice}</div>
          )}

          {/* Filter and Search Bar */}
          <div className="settings-card panel-card rounded-2xl p-4 sm:p-5 shadow-xs border flex flex-col sm:flex-row items-center justify-between gap-4">
            <div className="relative w-full sm:w-80">
              <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#8a8882]" />
              <input
                type="text"
                placeholder="Search by Reg No, Challan No, App No, Agent..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="w-full pl-8 pr-3 py-1.5 text-xs bg-[#f6f6f4] border border-[#e5e4de] rounded-md focus:outline-none focus:border-[#c81e1e]"
              />
            </div>

            <div className="flex items-center gap-2 w-full sm:w-auto">
              <select
                value={serviceFilter}
                onChange={(e) => setServiceFilter(e.target.value)}
                className="text-xs bg-[#f6f6f4] border border-[#e5e4de] rounded-md px-2.5 py-1.5 focus:outline-none"
              >
                <option value="ALL">All Services</option>
                {SERVICE_TYPES.map(st => (
                  <option key={st} value={st}>{st}</option>
                ))}
              </select>

              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="text-xs bg-[#f6f6f4] border border-[#e5e4de] rounded-md px-2.5 py-1.5 focus:outline-none"
              >
                <option value="ALL">All Statuses</option>
                <option value="Pending">Pending</option>
                <option value="In Process">In Process</option>
                <option value="Completed">Completed</option>
                <option value="Rejected">Rejected</option>
              </select>
            </div>
          </div>

          {/* SECTION BANNER: Legal & Compliance Services Register */}
          <div className="flex items-center justify-between px-4 py-3 bg-indigo-50/70 dark:bg-indigo-950/40 border border-indigo-200/70 dark:border-indigo-900/40 rounded-xl shadow-2xs">
            <div className="flex items-center gap-2.5">
              <span className="w-2.5 h-2.5 rounded-full bg-[#4f46e5]"></span>
              <h2 className="text-[0.82rem] font-bold text-indigo-950 dark:text-indigo-200 uppercase tracking-wider">
                RTO Legal Filings &amp; Statutory Compliance Register
              </h2>
              <span className="text-xs font-semibold px-2 py-0.5 rounded-md bg-indigo-100/80 dark:bg-indigo-900/60 text-indigo-800 dark:text-indigo-300">
                {filteredRecords.length} Filings
              </span>
            </div>
            <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Challans, Taxes &amp; Hypothecations
            </div>
          </div>

          {/* Data Table */}
          <div className="bg-white border border-[#e5e4de] rounded-lg shadow-sm overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-[#f6f6f4] border-b border-[#e5e4de] text-[#75736d] uppercase font-semibold">
                    <th className="py-3 px-3.5">RTO Ref</th>
                    <th className="py-3 px-3.5">Registration No.</th>
                    <th className="py-3 px-3.5">Service Type</th>
                    <th className="py-3 px-3.5">Application Date</th>
                    <th className="py-3 px-3.5">Agent &amp; Govt Fee</th>
                    <th className="py-3 px-3.5">Ref / Challan No.</th>
                    <th className="py-3 px-3.5 text-center">Status</th>
                    <th className="py-3 px-3.5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#e5e4de]">
                  {loading ? (
                    <tr>
                      <td colSpan="8" className="text-center py-8 text-[#8a8882]">
                        Loading RTO compliance records from MongoDB Atlas...
                      </td>
                    </tr>
                  ) : filteredRecords.length === 0 ? (
                    <tr>
                      <td colSpan="8" className="text-center py-8 text-[#8a8882]">
                        No RTO records found. Click "+ New RTO Service Request" to record PUC, Challan, or RC transfer.
                      </td>
                    </tr>
                  ) : (
                    filteredRecords.map(r => {
                      const status = r.serviceStatus || r.status || 'Pending';
                      let statusBadge = 'bg-amber-50 text-amber-700 border-amber-200';
                      if (status === 'Completed') statusBadge = 'bg-emerald-50 text-emerald-700 border-emerald-200';
                      if (status === 'In Process') statusBadge = 'bg-blue-50 text-blue-700 border-blue-200';
                      if (status === 'Rejected') statusBadge = 'bg-red-50 text-red-700 border-red-200';

                      const feeTotal = Number(r.amountPaidToAgent || 0) + Number(r.govtFee || 0);

                      return (
                        <tr key={r._id || r.rtoRecordId} className="hover:bg-[#faf9f6] transition-colors">
                          <td className="py-3 px-3.5 font-bold text-[#141413]">
                            {r.rtoRecordId || 'RTO-REF'}
                          </td>
                          <td className="py-3 px-3.5">
                            <span className="vehicle-plate-badge">{r.registrationNumber}</span>
                            <div className="text-xs font-semibold text-slate-500 dark:text-slate-400 mt-1">{r.vehicleName || 'Vehicle'}</div>
                            <div className={`text-[0.68rem] font-bold mt-1 ${r.puc?.state === 'valid' ? 'text-emerald-700' : 'text-[#c81e1e]'}`}>
                              {r.puc?.state === 'valid'
                                ? `PUC till ${new Date(r.puc.expiry).toLocaleDateString('en-IN')}`
                                : r.puc?.state === 'expired' ? 'PUC expired' : 'No PUC certificate'}
                            </div>
                            <div className="text-[0.68rem] font-bold text-[#7e22ce] mt-1 num-tabular">This car so far ₹{Number(r.carRtoCost || 0).toLocaleString('en-IN')}</div>
                          </td>
                          <td className="py-3 px-3.5 font-semibold text-[#141413]">
                            <div>{r.serviceType}</div>
                            {r.serviceType === 'Challan' && r.challanPaidBy && (
                              <span className="inline-block mt-0.5 text-[0.62rem] font-medium text-slate-500">
                                Paid By: {r.challanPaidBy}
                              </span>
                            )}
                            {r.serviceType === 'HP Termination' && r.clearedByDrc && (
                              <span className="inline-block mt-0.5 text-[0.62rem] font-semibold text-emerald-700">
                                Closed when DRC {r.clearedByDrc} completed
                              </span>
                            )}
                          </td>
                          <td className="py-3 px-3.5 text-[#75736d] font-medium">
                            {r.applicationDate ? new Date(r.applicationDate).toLocaleDateString('en-IN') : 'N/A'}
                          </td>
                          <td className="py-3 px-3.5 font-semibold text-[#141413] num-tabular">
                            <div>₹{feeTotal.toLocaleString('en-IN')}</div>
                            <div className="text-xs text-[#8a8882]">{r.agentName || 'RTO Desk'}</div>
                          </td>
                          <td className="py-3 px-3.5 font-mono text-[#75736d] font-semibold text-xs">
                            {r.challanNumber || r.applicationNumber || 'None'}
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
                                title="Edit Record"
                                className="p-1 rounded bg-[#f6f6f4] hover:bg-[#e5e4de] text-[#141413] transition-colors"
                              >
                                <Edit size={13} />
                              </button>
                              {canDeleteRecord(currentUser?.role) && (
                                <button
                                  onClick={() => handleDelete(r._id || r.rtoRecordId)}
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
        </div>
      )}

      {/* VIEW 2: Agent Batch Payout Diary */}
      {activeSubTab === 'agent-payouts' && (
        <div className="space-y-6">
          {/* Agent Payout KPI Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5 sm:gap-6">
            <div className="settings-card panel-card rounded-2xl p-5 sm:p-6 shadow-xs border">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-[#374151] dark:text-slate-300 uppercase tracking-wider">Total Agent Disbursements</span>
                <span className="p-2 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 text-[#15803d] dark:text-emerald-400 border border-emerald-200 dark:border-emerald-900/40"><IndianRupee size={18} /></span>
              </div>
              <div className="text-3xl font-black text-[#15803d] dark:text-emerald-400 mt-3 num-tabular">
                ₹{totalPayoutsAmount.toLocaleString('en-IN')}
              </div>
              <div className="text-xs font-semibold text-[#4b5563] dark:text-slate-400 mt-1">Paid to RTO Agents</div>
            </div>

            <div className="settings-card panel-card rounded-2xl p-5 sm:p-6 shadow-xs border">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-[#374151] dark:text-slate-300 uppercase tracking-wider">Total Vehicle Files</span>
                <span className="p-2 rounded-xl bg-blue-50 dark:bg-blue-950/60 text-[#1d4ed8] dark:text-blue-400 border border-blue-200 dark:border-blue-900/40"><FileCheck size={18} /></span>
              </div>
              <div className="text-3xl font-black text-[#1d4ed8] dark:text-blue-400 mt-3 num-tabular">
                {totalFilesDispatched} Files
              </div>
              <div className="text-xs font-semibold text-[#4b5563] dark:text-slate-400 mt-1">Dispatched to RTO Raipur</div>
            </div>

            <div className="settings-card panel-card rounded-2xl p-5 sm:p-6 shadow-xs border">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-[#374151] dark:text-slate-300 uppercase tracking-wider">Payout Batches</span>
                <span className="p-2 rounded-xl bg-purple-50 dark:bg-purple-950/60 text-[#7e22ce] dark:text-purple-400 border border-purple-200 dark:border-purple-900/40"><BookOpen size={18} /></span>
              </div>
              <div className="text-3xl font-black text-[#7e22ce] dark:text-purple-400 mt-3 num-tabular">
                {payouts.length} Batches
              </div>
              <div className="text-xs font-semibold text-[#4b5563] dark:text-slate-400 mt-1">Diary entries recorded</div>
            </div>

            <div className="settings-card panel-card rounded-2xl p-5 sm:p-6 shadow-xs border">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-[#374151] dark:text-slate-300 uppercase tracking-wider">Active Agents</span>
                <span className="p-2 rounded-xl bg-amber-50 dark:bg-amber-950/60 text-[#c2410c] dark:text-amber-400 border border-amber-200 dark:border-amber-900/40"><UserCheck size={18} /></span>
              </div>
              <div className="text-3xl font-black text-[#c2410c] dark:text-amber-400 mt-3 num-tabular">
                {uniqueAgents.length} Agents
              </div>
              <div className="text-xs font-semibold text-[#4b5563] dark:text-slate-400 mt-1">Working on vehicle transfers</div>
            </div>
          </div>

          {/* Agent breakdown chips */}
          {payoutsSummary?.agentBreakdown?.length > 0 && (
            <div className="p-4 bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 rounded-xl space-y-2">
              <span className="text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wide">
                Agent-Wise Disbursements Summary:
              </span>
              <div className="flex items-center gap-2 flex-wrap">
                {payoutsSummary.agentBreakdown.map((ab, i) => (
                  <div key={i} className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-xs">
                    <span className="font-bold text-slate-800 dark:text-slate-200">{ab.agentName}:</span>
                    <span className="font-bold text-emerald-700 dark:text-emerald-400">₹{Number(ab.totalPaid || 0).toLocaleString('en-IN')}</span>
                    <span className="text-slate-400">({ab.filesCount} files / {ab.payoutsCount} payouts)</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Filter Bar */}
          <div className="settings-card panel-card rounded-2xl p-4 sm:p-5 shadow-xs border flex flex-col sm:flex-row items-center justify-between gap-4">
            <div className="relative w-full sm:w-80">
              <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#8a8882]" />
              <input
                type="text"
                placeholder="Search by Agent, Payout ID, Reg No, Receipt..."
                value={payoutSearch}
                onChange={(e) => setPayoutSearch(e.target.value)}
                className="w-full pl-8 pr-3 py-1.5 text-xs bg-[#f6f6f4] border border-[#e5e4de] rounded-md focus:outline-none focus:border-[#c81e1e]"
              />
            </div>

            <div className="flex items-center gap-2 w-full sm:w-auto">
              <select
                value={payoutAgentFilter}
                onChange={(e) => setPayoutAgentFilter(e.target.value)}
                className="text-xs bg-[#f6f6f4] border border-[#e5e4de] rounded-md px-2.5 py-1.5 focus:outline-none"
              >
                <option value="ALL">All Agents</option>
                {uniqueAgents.map(a => (
                  <option key={a} value={a}>{a}</option>
                ))}
              </select>
            </div>
          </div>

          {/* SECTION BANNER: Agent Payout Diary */}
          <div className="flex items-center justify-between px-4 py-3 bg-amber-50/70 dark:bg-amber-950/40 border border-amber-200/70 dark:border-amber-900/40 rounded-xl shadow-2xs">
            <div className="flex items-center gap-2.5">
              <span className="w-2.5 h-2.5 rounded-full bg-amber-600"></span>
              <h2 className="text-[0.82rem] font-bold text-amber-950 dark:text-amber-200 uppercase tracking-wider">
                RTO Agent Batch Payout Diary &amp; File Movement Ledger
              </h2>
              <span className="text-xs font-semibold px-2 py-0.5 rounded-md bg-amber-100/80 dark:bg-amber-900/60 text-amber-800 dark:text-amber-300">
                {filteredPayouts.length} Batches Recorded
              </span>
            </div>
            <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Disbursements &amp; File Handover Ledger
            </div>
          </div>

          {/* Payouts Table */}
          <div className="bg-white border border-[#e5e4de] rounded-lg shadow-sm overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-[#f6f6f4] border-b border-[#e5e4de] text-[#75736d] uppercase font-semibold">
                    <th className="py-3 px-3.5">Payout ID &amp; Date</th>
                    <th className="py-3 px-3.5">Agent Details</th>
                    <th className="py-3 px-3.5 text-right">Amount Paid</th>
                    <th className="py-3 px-3.5">Payment Mode</th>
                    <th className="py-3 px-3.5">Files &amp; Vehicle Numbers</th>
                    <th className="py-3 px-3.5">Service Type</th>
                    <th className="py-3 px-3.5">Receipt / Notes</th>
                    <th className="py-3 px-3.5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#e5e4de]">
                  {payoutsLoading ? (
                    <tr>
                      <td colSpan="8" className="text-center py-8 text-[#8a8882]">
                        Loading agent payout diary from MongoDB Atlas...
                      </td>
                    </tr>
                  ) : filteredPayouts.length === 0 ? (
                    <tr>
                      <td colSpan="8" className="text-center py-8 text-[#8a8882]">
                        No agent payouts recorded yet. Click "+ Record Agent Batch Payout" to log payments made to RTO agents.
                      </td>
                    </tr>
                  ) : (
                    filteredPayouts.map(p => (
                      <tr key={p._id || p.payoutId} className="hover:bg-[#faf9f6] transition-colors">
                        <td className="py-3 px-3.5 font-bold text-[#141413]">
                          <div>{p.payoutId}</div>
                          <div className="text-xs text-[#8a8882] font-normal">
                            {p.payoutDate ? new Date(p.payoutDate).toLocaleDateString('en-IN') : 'N/A'}
                          </div>
                        </td>
                        <td className="py-3 px-3.5">
                          <div className="font-bold text-[#141413]">{p.agentName}</div>
                          {p.agentPhone && <div className="text-xs text-slate-500">{p.agentPhone}</div>}
                        </td>
                        <td className="py-3 px-3.5 text-right font-black text-emerald-700 text-sm num-tabular">
                          ₹{Number(p.amountPaid || 0).toLocaleString('en-IN')}
                        </td>
                        <td className="py-3 px-3.5 font-semibold text-slate-800">
                          {p.paymentMode || 'Cash'}
                        </td>
                        <td className="py-3 px-3.5">
                          <div className="font-bold text-slate-900 mb-1">{p.totalFiles} Vehicle Files</div>
                          <div className="flex items-center gap-1 flex-wrap max-w-xs">
                            {(p.vehicleRegNos || []).map((v, idx) => (
                              <span key={idx} className="vehicle-plate-badge text-[0.6rem] px-1 py-0.5">
                                {v}
                              </span>
                            ))}
                          </div>
                          {Array.isArray(p.vehicleBreakdowns) && p.vehicleBreakdowns.length > 0 && (
                            <div className="mt-1.5 text-[0.65rem] text-slate-600 space-y-0.5">
                              {p.vehicleBreakdowns.slice(0, 3).map((b, bIdx) => (
                                <div key={bIdx} className="font-mono">
                                  {b.registrationNumber}: PUC ₹{b.pucFee || 0} · Tax ₹{b.taxFee || 0} · Other ₹{b.otherFee || 0} = <strong>₹{b.total || 0}</strong>
                                  <span className="text-[#7e22ce]"> · this car so far ₹{Number(b.carRtoCost || 0).toLocaleString('en-IN')}</span>
                                </div>
                              ))}
                              {p.vehicleBreakdowns.length > 3 && (
                                <div className="text-slate-400">+{p.vehicleBreakdowns.length - 3} more vehicles (Breakdown Total: ₹{Number(p.breakdownTotal || 0).toLocaleString('en-IN')})</div>
                              )}
                            </div>
                          )}
                        </td>
                        <td className="py-3 px-3.5 font-medium text-slate-800">
                          {p.serviceType || 'Ownership Transfer Batch'}
                        </td>
                        <td className="py-3 px-3.5 text-slate-600">
                          {p.receiptNo && <div className="font-mono text-xs font-semibold">Ref: {p.receiptNo}</div>}
                          <div className="text-[0.68rem] text-slate-500">{p.notes || '—'}</div>
                        </td>
                        <td className="py-3 px-3.5 text-right">
                          <div className="flex items-center justify-end gap-1.5">
                            <button
                              onClick={() => {
                                setSelectedPayout(p);
                                setPayoutFormData({
                                  agentName: p.agentName || '',
                                  agentPhone: p.agentPhone || '',
                                  payoutDate: p.payoutDate ? new Date(p.payoutDate).toISOString().substring(0, 10) : new Date().toISOString().substring(0, 10),
                                  amountPaid: p.amountPaid || 0,
                                  paymentMode: p.paymentMode || 'Cash',
                                  totalFiles: p.totalFiles || 1,
                                  vehicleRegNos: (p.vehicleRegNos || []).join(', '),
                                  serviceType: p.serviceType || 'Ownership Transfer Batch',
                                  receiptNo: p.receiptNo || '',
                                  notes: p.notes || '',
                                  vehicleBreakdowns: Array.isArray(p.vehicleBreakdowns) ? p.vehicleBreakdowns : []
                                });
                                setIsPayoutModalOpen(true);
                              }}
                              title="Edit Batch / Per-Vehicle Breakdown"
                              className="p-1 rounded bg-slate-100 hover:bg-slate-200 text-slate-700 transition-colors"
                            >
                              <Edit size={13} />
                            </button>
                            {canDeleteRecord(currentUser?.role) && (
                              <button
                                onClick={() => handleDeletePayout(p._id || p.payoutId)}
                                title="Delete Payout (Admin Only)"
                                className="p-1 rounded bg-red-50 hover:bg-red-100 text-red-700 transition-colors"
                              >
                                <Trash2 size={13} />
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4 overflow-y-auto">
          <div className="bg-white rounded-lg shadow-2xl border border-[#262523] w-full max-w-lg my-8 overflow-hidden animate-in fade-in zoom-in-95 duration-150">
            <div className="flex items-center justify-between px-5 py-3.5 bg-[#141413] text-white">
              <div className="flex items-center gap-2">
                <Shield size={17} className="text-[#c81e1e]" />
                <h2 className="text-sm font-semibold tracking-wide">
                  {selectedRecord ? 'Edit RTO Service Record' : 'Record New RTO Service / Challan'}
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
                  <label className="block text-[0.72rem] font-medium text-[#75736d] mb-1">Service Type *</label>
                  <select
                    value={formData.serviceType}
                    onChange={(e) => setFormData({ ...formData, serviceType: e.target.value })}
                    className="w-full px-2.5 py-1.5 bg-[#f6f6f4] border border-[#e5e4de] rounded font-semibold focus:outline-none"
                  >
                    {SERVICE_TYPES.map(st => (
                      <option key={st} value={st}>{st}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[0.72rem] font-medium text-[#75736d] mb-1">Application Date</label>
                  <input
                    type="date"
                    value={formData.applicationDate}
                    onChange={(e) => setFormData({ ...formData, applicationDate: e.target.value })}
                    className="w-full px-2.5 py-1.5 bg-[#f6f6f4] border border-[#e5e4de] rounded focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[0.72rem] font-medium text-[#75736d] mb-1">Service Status *</label>
                  <select
                    value={formData.serviceStatus}
                    onChange={(e) => setFormData({ ...formData, serviceStatus: e.target.value })}
                    className="w-full px-2.5 py-1.5 bg-[#f6f6f4] border border-[#e5e4de] rounded font-semibold focus:outline-none"
                  >
                    <option value="Pending">Pending</option>
                    <option value="In Process" disabled={!pucCanMove}>In Process</option>
                    <option value="Completed" disabled={!pucCanMove}>Completed</option>
                    <option value="Rejected">Rejected</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[0.72rem] font-medium text-[#75736d] mb-1">Agent / Facilitator Name</label>
                  <input
                    type="text"
                    value={formData.agentName}
                    onChange={(e) => setFormData({ ...formData, agentName: e.target.value })}
                    className="w-full px-2.5 py-1.5 bg-[#f6f6f4] border border-[#e5e4de] rounded focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[0.72rem] font-medium text-[#75736d] mb-1">Amount Paid to Agent (₹)</label>
                  <input
                    type="number"
                    value={formData.amountPaidToAgent}
                    onChange={(e) => setFormData({ ...formData, amountPaidToAgent: Number(e.target.value) })}
                    className="w-full px-2.5 py-1.5 bg-[#f6f6f4] border border-[#e5e4de] rounded focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[0.72rem] font-medium text-[#75736d] mb-1">Govt Receipt Fee (₹)</label>
                  <input
                    type="number"
                    value={formData.govtFee}
                    onChange={(e) => setFormData({ ...formData, govtFee: Number(e.target.value) })}
                    className="w-full px-2.5 py-1.5 bg-[#f6f6f4] border border-[#e5e4de] rounded focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[0.72rem] font-medium text-[#75736d] mb-1">Challan / Application Ref No</label>
                  <input
                    type="text"
                    placeholder="e.g. CG-9988112"
                    value={formData.challanNumber || formData.applicationNumber}
                    onChange={(e) => setFormData({ ...formData, challanNumber: e.target.value, applicationNumber: e.target.value })}
                    className="w-full px-2.5 py-1.5 bg-[#f6f6f4] border border-[#e5e4de] rounded focus:outline-none"
                  />
                </div>
              </div>

              {formData.serviceType === 'PUC' && (
                <div className="p-2.5 bg-emerald-50 border border-emerald-200 rounded-md grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[0.72rem] font-semibold text-emerald-950 mb-1">PUC certificate number</label>
                    <input
                      type="text"
                      value={formData.pucCertificateNo || ''}
                      onChange={(e) => setFormData({ ...formData, pucCertificateNo: e.target.value.trimStart() })}
                      placeholder="Certificate number"
                      className="w-full px-2.5 py-1.5 bg-white border border-emerald-300 rounded font-mono focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-[0.72rem] font-semibold text-emerald-950 mb-1">Issue date</label>
                    <input
                      type="date"
                      value={formData.pucIssueDate || ''}
                      onChange={(e) => setFormData({ ...formData, pucIssueDate: e.target.value })}
                      className="w-full px-2.5 py-1.5 bg-white border border-emerald-300 rounded focus:outline-none"
                    />
                  </div>
                  <p className="sm:col-span-2 text-[0.68rem] text-emerald-900">The certificate expires 6 months after the issue date. In Process and Completed stay locked until it is saved and still valid.</p>
                </div>
              )}
              {formData.serviceType !== 'PUC' && !pucCanMove && (
                <p className="text-[0.68rem] text-amber-800">This file stays on Pending until the car has a PUC certificate that is less than 6 months old.</p>
              )}

              {['DRC', 'DRC (Duplicate RC)'].includes(formData.serviceType) && (
                <p className="text-[0.68rem] font-semibold text-emerald-800">
                  {formData.serviceStatus === 'Completed'
                    ? `Saving this DRC as Completed closes every open HP termination on ${formData.registrationNumber?.trim() || 'this plate'}. Pending and In Process HP files become Completed on their own.`
                    : 'When this DRC is marked Completed, every open HP termination on the same plate closes on its own. A rejected HP file stays rejected.'}
                </p>
              )}

              {formData.serviceType === 'Challan' && (
                <div className="p-2.5 bg-amber-50 border border-amber-200 rounded-md">
                  <label className="block text-[0.72rem] font-semibold text-amber-900 mb-1">Traffic Challan Paid By / Liability</label>
                  <select
                    value={formData.challanPaidBy || 'Business'}
                    onChange={(e) => setFormData({ ...formData, challanPaidBy: e.target.value })}
                    className="w-full px-2.5 py-1.5 bg-white border border-amber-300 rounded font-semibold text-xs focus:outline-none"
                  >
                    <option value="Business">Dealership (Business Paid)</option>
                    <option value="Seller">Seller (Deducted from Seller Settlement)</option>
                    <option value="Buyer">Buyer (Purchaser Liability)</option>
                    <option value="Pending">Pending Decision / Holdback</option>
                  </select>
                </div>
              )}

              <div>
                <label className="block text-[0.72rem] font-medium text-[#75736d] mb-1">Remarks & Details</label>
                <textarea
                  rows="2"
                  placeholder="e.g. Cleared online via Parivahan portal"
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
                  {submitting ? 'Saving...' : 'Save RTO Record'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal 2: Record Batch Agent Payout */}
      {isPayoutModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-lg my-8 overflow-hidden animate-in fade-in duration-150">
            <div className="flex items-center justify-between px-5 py-4 bg-[#141413] text-white">
              <div className="flex items-center gap-2.5">
                <BookOpen size={18} className="text-amber-400" />
                <div>
                  <h2 className="text-sm font-bold tracking-wide">Record RTO Agent Batch Payout</h2>
                  <p className="text-[0.7rem] text-slate-400">
                    Log lump sum disbursements and file transfers to RTO agents
                  </p>
                </div>
              </div>
              <button 
                onClick={() => setIsPayoutModalOpen(false)}
                className="text-slate-400 hover:text-white transition-colors"
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handlePayoutSubmit} className="p-5 space-y-4 max-h-[80vh] overflow-y-auto text-xs">
              {payoutError && (
                <div className="p-3 bg-red-50 border border-red-200 text-red-700 rounded-xl">
                  {payoutError}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[0.72rem] font-bold text-slate-700 mb-1">Agent Name *</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Ramesh Sharma RTO"
                    value={payoutFormData.agentName}
                    onChange={(e) => setPayoutFormData({ ...payoutFormData, agentName: e.target.value })}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl font-semibold text-slate-800 focus:bg-white focus:outline-none focus:border-amber-500"
                  />
                </div>
                <div>
                  <label className="block text-[0.72rem] font-bold text-slate-700 mb-1">Agent Phone</label>
                  <input
                    type="tel"
                    placeholder="e.g. 9827011223"
                    value={payoutFormData.agentPhone}
                    onChange={(e) => setPayoutFormData({ ...payoutFormData, agentPhone: e.target.value })}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[0.72rem] font-bold text-slate-700 mb-1">Amount Paid (₹) *</label>
                  <input
                    type="number"
                    required
                    min={1}
                    placeholder="e.g. 15000"
                    value={payoutFormData.amountPaid}
                    onChange={(e) => setPayoutFormData({ ...payoutFormData, amountPaid: Number(e.target.value) })}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl font-black text-emerald-700 focus:bg-white focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[0.72rem] font-bold text-slate-700 mb-1">Payment Mode</label>
                  <select
                    value={payoutFormData.paymentMode}
                    onChange={(e) => setPayoutFormData({ ...payoutFormData, paymentMode: e.target.value })}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl font-semibold focus:bg-white focus:outline-none"
                  >
                    <option value="Cash">Cash Handover</option>
                    <option value="UPI / Online">UPI / PhonePe / GPay</option>
                    <option value="Bank Transfer">Bank Transfer (NEFT/IMPS)</option>
                    <option value="Cheque">Cheque</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[0.72rem] font-bold text-slate-700 mb-1">Payout Date</label>
                  <input
                    type="date"
                    value={payoutFormData.payoutDate}
                    onChange={(e) => setPayoutFormData({ ...payoutFormData, payoutDate: e.target.value })}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[0.72rem] font-bold text-slate-700 mb-1">Total Files Dispatched</label>
                  <input
                    type="number"
                    min={1}
                    value={payoutFormData.totalFiles}
                    onChange={(e) => setPayoutFormData({ ...payoutFormData, totalFiles: Number(e.target.value) })}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl font-bold focus:bg-white focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="block text-[0.72rem] font-bold text-slate-700">
                    Vehicle Registration Numbers in this Batch
                  </label>
                  <button
                    type="button"
                    onClick={() => {
                      const regs = (payoutFormData.vehicleRegNos || '').split(',').map(s => s.trim().toUpperCase()).filter(Boolean);
                      const existingMap = new Map((payoutFormData.vehicleBreakdowns || []).map(b => [b.registrationNumber, b]));
                      const synced = regs.map(r => existingMap.get(r) || { registrationNumber: r, pucFee: 0, taxFee: 0, otherFee: 0, total: 0 });
                      setPayoutFormData({ ...payoutFormData, vehicleBreakdowns: synced, totalFiles: synced.length || payoutFormData.totalFiles });
                    }}
                    className="text-[0.68rem] font-bold text-blue-700 hover:underline"
                  >
                    + Sync Per-Vehicle Breakdown
                  </button>
                </div>
                <input
                  type="text"
                  placeholder="e.g. CG-04-HA-1234, CG-04-MC-8899, CG-04-JA-0011"
                  value={payoutFormData.vehicleRegNos}
                  onChange={(e) => setPayoutFormData({ ...payoutFormData, vehicleRegNos: e.target.value.toUpperCase() })}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl uppercase font-mono font-semibold text-slate-800 focus:bg-white focus:outline-none"
                />
                <span className="text-[0.65rem] text-slate-400 mt-0.5 block">Separate multiple vehicle plate numbers with commas</span>
              </div>

              {(payoutFormData.vehicleBreakdowns || []).length > 0 && (
                <div className="bg-slate-50 border border-slate-200 rounded-xl p-3 space-y-2 max-h-48 overflow-y-auto">
                  <div className="flex items-center justify-between text-[0.7rem] font-bold text-slate-700">
                    <span>Per-Vehicle PUC / Tax / Other Breakdown ({payoutFormData.vehicleBreakdowns.length} Vehicles)</span>
                    <button
                      type="button"
                      onClick={() => {
                        const sum = payoutFormData.vehicleBreakdowns.reduce((s, b) => s + Number(b.pucFee || 0) + Number(b.taxFee || 0) + Number(b.otherFee || 0), 0);
                        setPayoutFormData({ ...payoutFormData, amountPaid: sum });
                      }}
                      className="text-emerald-700 hover:underline"
                    >
                      Set Total (₹{payoutFormData.vehicleBreakdowns.reduce((s, b) => s + Number(b.pucFee || 0) + Number(b.taxFee || 0) + Number(b.otherFee || 0), 0).toLocaleString('en-IN')})
                    </button>
                  </div>
                  {payoutFormData.vehicleBreakdowns.map((b, idx) => (
                    <div key={idx} className="grid grid-cols-5 gap-1.5 items-center text-[0.68rem]">
                      <span className="font-mono font-bold text-slate-800 truncate">{b.registrationNumber}</span>
                      <input
                        type="number"
                        min={0}
                        placeholder="PUC ₹"
                        value={b.pucFee}
                        onChange={(e) => {
                          const next = [...payoutFormData.vehicleBreakdowns];
                          next[idx] = { ...next[idx], pucFee: Number(e.target.value), total: Number(e.target.value) + Number(next[idx].taxFee || 0) + Number(next[idx].otherFee || 0) };
                          setPayoutFormData({ ...payoutFormData, vehicleBreakdowns: next });
                        }}
                        className="px-2 py-1 bg-white border border-slate-200 rounded"
                      />
                      <input
                        type="number"
                        min={0}
                        placeholder="Tax ₹"
                        value={b.taxFee}
                        onChange={(e) => {
                          const next = [...payoutFormData.vehicleBreakdowns];
                          next[idx] = { ...next[idx], taxFee: Number(e.target.value), total: Number(next[idx].pucFee || 0) + Number(e.target.value) + Number(next[idx].otherFee || 0) };
                          setPayoutFormData({ ...payoutFormData, vehicleBreakdowns: next });
                        }}
                        className="px-2 py-1 bg-white border border-slate-200 rounded"
                      />
                      <input
                        type="number"
                        min={0}
                        placeholder="Other ₹"
                        value={b.otherFee}
                        onChange={(e) => {
                          const next = [...payoutFormData.vehicleBreakdowns];
                          next[idx] = { ...next[idx], otherFee: Number(e.target.value), total: Number(next[idx].pucFee || 0) + Number(next[idx].taxFee || 0) + Number(e.target.value) };
                          setPayoutFormData({ ...payoutFormData, vehicleBreakdowns: next });
                        }}
                        className="px-2 py-1 bg-white border border-slate-200 rounded"
                      />
                      <span className="text-right font-bold text-emerald-700">₹{(Number(b.pucFee || 0) + Number(b.taxFee || 0) + Number(b.otherFee || 0)).toLocaleString('en-IN')}</span>
                    </div>
                  ))}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[0.72rem] font-bold text-slate-700 mb-1">Service Batch Category</label>
                  <input
                    type="text"
                    value={payoutFormData.serviceType}
                    onChange={(e) => setPayoutFormData({ ...payoutFormData, serviceType: e.target.value })}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[0.72rem] font-bold text-slate-700 mb-1">Voucher / Receipt Ref #</label>
                  <input
                    type="text"
                    placeholder="e.g. VCH-9921"
                    value={payoutFormData.receiptNo}
                    onChange={(e) => setPayoutFormData({ ...payoutFormData, receiptNo: e.target.value })}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl font-mono focus:bg-white focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[0.72rem] font-bold text-slate-700 mb-1">Diary Notes / Settlement Remarks</label>
                <textarea
                  rows={2}
                  placeholder="e.g. Paid advance for 15 files ownership transfer at RTO Raipur"
                  value={payoutFormData.notes}
                  onChange={(e) => setPayoutFormData({ ...payoutFormData, notes: e.target.value })}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none"
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setIsPayoutModalOpen(false)}
                  className="px-4 py-2 border border-slate-200 rounded-xl text-slate-600 hover:bg-slate-50 transition-colors font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={payoutSubmitting}
                  className="px-5 py-2 bg-[#141413] hover:bg-black text-white rounded-xl font-bold transition-colors shadow-xs"
                >
                  {payoutSubmitting ? 'Recording...' : 'Record Batch Payout'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
