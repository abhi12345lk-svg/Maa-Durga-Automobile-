import React, { useState, useEffect, useMemo } from 'react';
import { 
  Building, Search, Filter, Plus, Calendar, DollarSign, 
  CheckCircle2, Clock, AlertTriangle, ShieldCheck, ArrowRight, 
  Printer, X, ChevronRight, User, Car, FileText, Check, Unlock, Lock
} from 'lucide-react';
import { api } from '../api';
import { shareEmiPaymentReceipt, shareEmiDueReminder, shareEmiBouncedNotice } from '../utils/whatsapp';

const WhatsAppIcon = ({ size = 14, className = "" }) => (
  <svg 
    width={size} 
    height={size} 
    viewBox="0 0 24 24" 
    fill="currentColor" 
    className={className}
  >
    <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413Z"/>
  </svg>
);

export default function LoanManagement() {
  const [loans, setLoans] = useState([]);
  const [stats, setStats] = useState({});
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState('ALL'); // 'ALL' | 'Refinance' | 'Cash Loan'
  const [statusFilter, setStatusFilter] = useState('ALL'); // 'ALL' | 'Active' | 'Closed'

  // Modals & Drawers
  const [selectedLoan, setSelectedLoan] = useState(null);
  const [isScheduleOpen, setIsScheduleOpen] = useState(false);
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [isCollectModalOpen, setIsCollectModalOpen] = useState(false);
  const [isReleaseModalOpen, setIsReleaseModalOpen] = useState(false);
  const [isBounceModalOpen, setIsBounceModalOpen] = useState(false);
  const [selectedInst, setSelectedInst] = useState(null);
  const [bounceData, setBounceData] = useState({
    bounceCharge: 500,
    bounceReason: 'Cheque Return (Insufficient Balance)'
  });
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  // Collect Form
  const [collectData, setCollectData] = useState({
    amount: '',
    paymentMode: 'Cash',
    referenceNumber: '',
    notes: 'EMI installment collection'
  });

  // Release Form
  const [releaseNotes, setReleaseNotes] = useState('Original RC Smart Card and Form 29/30 handed over in person after full settlement.');

  // Create Form
  const [newLoan, setNewLoan] = useState({
    loanType: 'Cash Loan',
    registrationNumber: '',
    vehicleName: '',
    customer: '',
    customerPhone: '',
    loanDate: new Date().toISOString().substring(0, 10),
    loanAmount: 150000,
    interestRate: 2, // 2% per month
        totalEMI: 6,
        emiDueDate: 10,
        graceDays: 30,
        latePenalty: 500,
        emiSource: 'Maa Durga Cash Finance Desk',
    documentsHeld: 'Original RC Smart Card, 2 Signed Blank Cheques, Form 29/30',
    remarks: ''
  });

  const fetchLoans = async () => {
    try {
      setLoading(true);
      const res = await api.getLoans();
      const list = res?.data || (Array.isArray(res) ? res : []);
      setLoans(list);
      if (res?.stats) setStats(res.stats);
    } catch (err) {
      console.error('Failed to load loans:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchLoans();
    const handleSync = () => fetchLoans();
    window.addEventListener('mda_data_sync', handleSync);
    return () => window.removeEventListener('mda_data_sync', handleSync);
  }, []);

  const filteredLoans = useMemo(() => {
    return loans.filter(l => {
      const q = search.toLowerCase();
      const matchesSearch = !q ||
        (l.loanId || '').toLowerCase().includes(q) ||
        (l.customer || l.customerName || '').toLowerCase().includes(q) ||
        (l.registrationNumber || '').toLowerCase().includes(q) ||
        (l.vehicleName || '').toLowerCase().includes(q) ||
        (l.customerPhone || '').toLowerCase().includes(q);

      const matchesType = typeFilter === 'ALL' || l.loanType === typeFilter;
      const matchesStatus = statusFilter === 'ALL' || 
        (statusFilter === 'Bounced' 
          ? (l.emiSchedule || []).some(i => i.status === 'Bounced') 
          : l.accountClosedStatus === statusFilter);

      return matchesSearch && matchesType && matchesStatus;
    });
  }, [loans, search, typeFilter, statusFilter]);

  // Aggregate Metrics
  const totalPrincipal = useMemo(() => loans.reduce((acc, l) => acc + Number(l.loanAmount || 0), 0), [loans]);
  const totalOutstanding = useMemo(() => loans.reduce((acc, l) => acc + Number(l.outstandingAmount || 0), 0), [loans]);
  const activeCount = useMemo(() => loans.filter(l => l.accountClosedStatus === 'Active').length, [loans]);
  const rcHeldCount = useMemo(() => loans.filter(l => l.accountClosedStatus === 'Active' && l.documentsHeld).length, [loans]);
  const bouncedCount = useMemo(() => loans.filter(l => (l.emiSchedule || []).some(i => i.status === 'Bounced')).length, [loans]);

  // Handle Mark Loan Installment as Bounced
  const handleOpenBounceModal = (inst) => {
    setSelectedInst(inst);
    setBounceData({
      bounceCharge: Number(selectedLoan?.latePenalty ?? 500),
      bounceReason: 'Cheque Return (Insufficient Balance)'
    });
    setIsBounceModalOpen(true);
  };

  const handleConfirmBounce = async (e) => {
    e.preventDefault();
    if (!selectedLoan || !selectedInst) return;
    try {
      setSubmitting(true);
      const res = await api.markLoanBounced(selectedLoan._id, {
        installmentNo: selectedInst.installmentNo || selectedInst.emiNumber,
        bounceCharge: Number(bounceData.bounceCharge || 0),
        bounceReason: bounceData.bounceReason
      });
      setIsBounceModalOpen(false);
      setSelectedInst(null);
      await fetchLoans();
      if (res?.data) {
        setSelectedLoan(res.data);
      }
    } catch (err) {
      alert(err.message || 'Failed to record bounced EMI');
    } finally {
      setSubmitting(false);
    }
  };

  // Handle Open Collect
  const handleOpenCollect = (loan) => {
    setSelectedLoan(loan);
    const nextPending = (loan.emiSchedule || []).find(i => i.status !== 'Paid');
    const defaultAmount = nextPending ? (nextPending.installmentAmount - (nextPending.paidAmount || 0)) : (loan.emiAmount || 0);
    setCollectData({
      amount: defaultAmount,
      paymentMode: 'Cash',
      referenceNumber: `REC-${Date.now().toString().slice(-6)}`,
      notes: `Installment for ${loan.registrationNumber} (${loan.loanType})`
    });
    setErrorMsg('');
    setIsCollectModalOpen(true);
  };

  // Submit Collect
  const handleCollectSubmit = async (e) => {
    e.preventDefault();
    if (!collectData.amount || Number(collectData.amount) <= 0) {
      setErrorMsg('Please enter a valid payment amount.');
      return;
    }
    try {
      setSubmitting(true);
      await api.collectLoanEmi(selectedLoan._id || selectedLoan.loanId, {
        amount: Number(collectData.amount),
        paymentMode: collectData.paymentMode,
        transactionRef: collectData.referenceNumber,
        note: collectData.notes
      });
      setIsCollectModalOpen(false);
      await fetchLoans();
      if (isScheduleOpen) {
        const updated = await api.getLoans();
        const found = (updated?.data || []).find(l => l._id === selectedLoan._id);
        if (found) setSelectedLoan(found);
      }
    } catch (err) {
      setErrorMsg(err.message || 'Failed to collect payment.');
    } finally {
      setSubmitting(false);
    }
  };

  // Handle Open Release
  const handleOpenRelease = (loan) => {
    setSelectedLoan(loan);
    setReleaseNotes('Original RC Smart Card and Form 29/30 handed over in person after full settlement.');
    setErrorMsg('');
    setIsReleaseModalOpen(true);
  };

  // Submit Release Documents
  const handleReleaseSubmit = async (e) => {
    e.preventDefault();
    try {
      setSubmitting(true);
      await api.releaseLoanDocuments(selectedLoan._id || selectedLoan.loanId, { releaseNotes });
      setIsReleaseModalOpen(false);
      await fetchLoans();
    } catch (err) {
      setErrorMsg(err.message || 'Failed to release documents.');
    } finally {
      setSubmitting(false);
    }
  };

  // Submit Create Loan
  const handleCreateSubmit = async (e) => {
    e.preventDefault();
    if (!newLoan.registrationNumber || !newLoan.customer || !newLoan.loanAmount) {
      setErrorMsg('Registration Number, Customer Name, and Loan Amount are required.');
      return;
    }
    try {
      setSubmitting(true);
      await api.createLoan(newLoan);
      setIsCreateModalOpen(false);
      setNewLoan({
        loanType: 'Cash Loan',
        registrationNumber: '',
        vehicleName: '',
        customer: '',
        customerPhone: '',
        loanDate: new Date().toISOString().substring(0, 10),
        loanAmount: 150000,
        interestRate: 2,
        totalEMI: 6,
        emiDueDate: 10,
        graceDays: 30,
        latePenalty: 500,
        emiSource: 'Maa Durga Cash Finance Desk',
        documentsHeld: 'Original RC Smart Card, 2 Signed Blank Cheques, Form 29/30',
        remarks: ''
      });
      await fetchLoans();
    } catch (err) {
      setErrorMsg(err.message || 'Failed to disburse loan.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-[#e6e5e1] pb-5">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-2xl sm:text-3xl font-bold text-[#141413] tracking-tight">Refinance & Cash Loan Management</h1>
            <span className="px-2 py-0.5 text-[0.75rem] font-bold bg-[#f0efe9] text-[#55534e] rounded border border-[#e0dfd8]">
              Module 3
            </span>
          </div>
          <p className="text-[0.875rem] font-medium text-[#4b5563] mt-1">
            Refinance &amp; cash loans with RC vault holding.
          </p>
        </div>
        <button
          onClick={() => { setErrorMsg(''); setIsCreateModalOpen(true); }}
          className="inline-flex items-center justify-center gap-2 bg-[#141413] hover:bg-[#2b2a27] text-white px-4 py-2.5 rounded-lg text-xs font-semibold tracking-wide transition-colors"
        >
          <Plus size={15} />
          New Loan / Refinance
        </button>
      </div>

      {/* KPI Stats — Spacious & Balanced */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5 sm:gap-6">
        <div className="settings-card panel-card p-5 sm:p-6 rounded-2xl shadow-xs border">
          <span className="text-xs font-bold text-[#374151] dark:text-slate-300 uppercase tracking-wider block">Disbursed Capital</span>
          <span className="text-2xl sm:text-3xl font-black text-[#1d4ed8] dark:text-blue-400 mt-2 block">₹{totalPrincipal.toLocaleString('en-IN')}</span>
          <span className="text-xs font-semibold text-[#4b5563] dark:text-slate-400 mt-1 block">{loans.length} Total Loans</span>
        </div>
        <div className="settings-card panel-card p-5 sm:p-6 rounded-2xl shadow-xs border">
          <span className="text-xs font-bold text-[#374151] dark:text-slate-300 uppercase tracking-wider block">Total Outstanding</span>
          <span className="text-2xl sm:text-3xl font-black text-[#c81e1e] dark:text-red-400 mt-2 block">₹{totalOutstanding.toLocaleString('en-IN')}</span>
          <span className="text-xs font-semibold text-[#4b5563] dark:text-slate-400 mt-1 block">Principal &amp; Interest Receivable</span>
        </div>
        <div className="settings-card panel-card p-5 sm:p-6 rounded-2xl shadow-xs border">
          <span className="text-xs font-bold text-[#374151] dark:text-slate-300 uppercase tracking-wider block">Active Accounts</span>
          <span className="text-2xl sm:text-3xl font-black text-[#2563eb] dark:text-blue-400 mt-2 block">{activeCount}</span>
          <span className="text-xs font-semibold text-[#4b5563] dark:text-slate-400 mt-1 block">Active repayment cycle</span>
        </div>
        <div className="settings-card panel-card p-5 sm:p-6 rounded-2xl shadow-xs border">
          <span className="text-xs font-bold text-[#374151] dark:text-slate-300 uppercase tracking-wider block">RCs in Vault</span>
          <span className="text-2xl sm:text-3xl font-black text-[#15803d] dark:text-emerald-400 mt-2 block">{rcHeldCount}</span>
          <span className="text-xs font-semibold text-[#4b5563] dark:text-slate-400 mt-1 block">Collateralized security</span>
        </div>
      </div>

      {/* Filters & Search */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-4 settings-card panel-card p-4 sm:p-5 rounded-2xl shadow-xs border">
        <div className="relative flex-1">
          <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#8a8882]" />
          <input
            type="text"
            placeholder="Search by loan ref, customer name, vehicle, phone or reg no.."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full bg-[#fbfbfa] border border-[#e6e5e1] rounded-lg pl-9 pr-3 py-1.5 text-xs text-[#141413] focus:outline-none focus:border-[#141413]"
          />
        </div>
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 sm:pb-0">
          {/* Loan Type Tabs */}
          <div className="flex items-center bg-[#f0efe9] p-0.5 rounded-lg border border-[#e0dfd8]">
            {['ALL', 'Refinance', 'Cash Loan'].map(t => (
              <button
                key={t}
                onClick={() => setTypeFilter(t)}
                className={`px-2.5 py-1 text-xs font-medium rounded-md transition-all ${
                  typeFilter === t ? 'bg-white text-[#141413] shadow-xs' : 'text-[#7a7872] hover:text-[#141413]'
                }`}
              >
                {t === 'ALL' ? 'All Types' : t}
              </button>
            ))}
          </div>

          {/* Status Tabs */}
          <div className="flex items-center bg-[#f0efe9] p-0.5 rounded-lg border border-[#e0dfd8]">
            {[
              { id: 'ALL', label: 'All Status' },
              { id: 'Active', label: 'Active' },
              { id: 'Bounced', label: `⚠️ Bounced (${bouncedCount})` },
              { id: 'Closed', label: 'Closed' }
            ].map(s => (
              <button
                key={s.id}
                onClick={() => setStatusFilter(s.id)}
                className={`px-2.5 py-1 text-xs font-medium rounded-md transition-all ${
                  statusFilter === s.id ? 'bg-white text-[#141413] shadow-xs' : 'text-[#7a7872] hover:text-[#141413]'
                }`}
              >
                {s.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* SECTION BANNER: Refinance & Emergency Cash Loan Register */}
      <div className="flex items-center justify-between px-4 py-3 bg-violet-50/70 dark:bg-violet-950/40 border border-violet-200/70 dark:border-violet-900/40 rounded-xl shadow-2xs">
        <div className="flex items-center gap-2.5">
          <span className="w-2.5 h-2.5 rounded-full bg-[#7c3aed]"></span>
          <h2 className="text-[0.82rem] font-bold text-violet-950 dark:text-violet-200 uppercase tracking-wider">
            Refinance &amp; Cash Loan Portfolio
          </h2>
          <span className="text-xs font-semibold px-2 py-0.5 rounded-md bg-violet-100/80 dark:bg-violet-900/60 text-violet-800 dark:text-violet-300">
            {filteredLoans.length} Loans Active
          </span>
        </div>
        <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
          RC Custody &amp; Repayment Schedules
        </div>
      </div>

      {/* Main Table */}
      <div className="bg-white rounded-xl border border-[#e6e5e1] shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-[#fbfbfa] border-b border-[#e6e5e1] text-[#7a7872] uppercase tracking-wider font-semibold text-[0.68rem]">
                <th className="py-3 px-4">Loan Ref / Type</th>
                <th className="py-3 px-4">Customer & Contact</th>
                <th className="py-3 px-4">Vehicle & Reg No</th>
                <th className="py-3 px-4">Disbursed (₹)</th>
                <th className="py-3 px-4">EMI / Tenure</th>
                <th className="py-3 px-4">Outstanding Bal</th>
                <th className="py-3 px-4">RC / Vault Status</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#f0efe9]">
              {loading ? (
                <tr>
                  <td colSpan={8} className="py-12 text-center text-[#8a8882]">Loading loan records...</td>
                </tr>
              ) : filteredLoans.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-12 text-center text-[#8a8882]">
                    No loan or refinance records found. Click "New Loan / Refinance" to create an entry.
                  </td>
                </tr>
              ) : (
                filteredLoans.map((l) => {
                  const isClosed = l.accountClosedStatus === 'Closed';
                  const isRefinance = l.loanType === 'Refinance';
                  return (
                    <tr key={l._id} className="hover:bg-[#fbfbfa] transition-colors">
                      <td className="py-3.5 px-4 font-mono">
                        <div className="font-bold text-[#141413]">{l.loanId}</div>
                        <span className={`inline-block mt-0.5 px-2 py-0.5 rounded text-[0.68rem] font-bold ${
                          isRefinance ? 'bg-indigo-50 text-indigo-700' : 'bg-emerald-50 text-emerald-800'
                        }`}>
                          {l.loanType}
                        </span>
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="font-bold text-sm text-[#141413]">{l.customer || l.customerName}</div>
                        <div className="text-xs text-[#7a7872]">{l.customerPhone || 'N/A'}</div>
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="font-semibold text-[#141413]">{l.vehicleName || 'Vehicle'}</div>
                        <div className="mt-1"><span className="vehicle-plate-badge">{l.registrationNumber}</span></div>
                      </td>
                      <td className="py-3.5 px-4 num-tabular">
                        <div className="font-bold text-[#141413]">₹{(l.loanAmount || 0).toLocaleString('en-IN')}</div>
                        <div className="text-xs text-[#7a7872]">{l.interestRate}% / mo</div>
                      </td>
                      <td className="py-3.5 px-4 num-tabular">
                        <div className="font-bold text-[#141413]">₹{(l.emiAmount || 0).toLocaleString('en-IN')}</div>
                        <div className="text-xs text-[#8a8882]">Due Day: {l.emiDueDate}th ({l.totalEMI} Mo)</div>
                        <div className="text-[0.65rem] text-[#8a8882]">
                          {(l.emiSchedule || []).some(i => i.status === 'Overdue')
                            ? `${l.graceDays || 30} din ho gaye · bounce mark karo`
                            : `Notice ${l.graceDays || 30} din baad`}
                          {l.overdueCharges > 0 ? ` · Bounce ₹${Number(l.overdueCharges).toLocaleString('en-IN')}` : ''}
                        </div>
                      </td>
                      <td className="py-3.5 px-4 num-tabular">
                        <div className="font-black text-sm text-[#c81e1e] dark:text-red-400">₹{(l.outstandingAmount || 0).toLocaleString('en-IN')}</div>
                        <div className="text-xs text-[#7a7872]">
                          Paid: ₹{(l.totalPaid || 0).toLocaleString('en-IN')}
                        </div>
                      </td>
                      <td className="py-3.5 px-4">
                        {isClosed ? (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[0.65rem] font-semibold bg-[#e6f4ea] text-[#137333]">
                            <Unlock size={11} /> RC Released
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[0.65rem] font-semibold bg-amber-50 text-amber-800 border border-amber-200">
                            <Lock size={11} /> RC Held in Vault
                          </span>
                        )}
                      </td>
                      <td className="py-3.5 px-4 text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            onClick={() => { setSelectedLoan(l); setIsScheduleOpen(true); }}
                            className="px-2.5 py-1 text-[0.7rem] font-medium bg-[#f0efe9] hover:bg-[#e6e5e1] text-[#141413] rounded-md transition-colors"
                          >
                            Schedule
                          </button>
                          {!isClosed && (
                            <button
                              onClick={() => handleOpenCollect(l)}
                              className="px-2.5 py-1 text-[0.7rem] font-semibold bg-[#141413] hover:bg-[#2b2a27] text-white rounded-md transition-colors"
                            >
                              Collect EMI
                            </button>
                          )}
                          {l.customerPhone && (
                            <button
                              type="button"
                              onClick={() => shareEmiDueReminder({
                                customerName: l.customer,
                                customerMobile: l.customerPhone,
                                accountNumber: l.loanId,
                                vehicleName: l.vehicleName,
                                registrationNumber: l.registrationNumber,
                                monthlyEmi: l.emiAmount,
                                dueDate: l.nextDueDate,
                                outstandingAmount: l.outstandingAmount,
                                isOverdue: isDelinquent
                              })}
                              className="p-1 text-[#25D366] hover:bg-[#25D366]/10 rounded transition-colors"
                              title="Send Loan EMI Notice via WhatsApp"
                            >
                              <WhatsAppIcon size={14} />
                            </button>
                          )}
                          {!isClosed && (
                            <button
                              onClick={() => handleOpenRelease(l)}
                              className="px-2 py-1 text-[0.7rem] font-medium text-[#7a7872] hover:text-[#137333] hover:bg-[#f0efe9] rounded-md transition-colors"
                              title="Release RC & Close Loan"
                            >
                              Release RC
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

      {/* ================= DRAWER: REPAYMENT SCHEDULE ================= */}
      {isScheduleOpen && selectedLoan && (
        <div className="fixed inset-0 z-50 flex justify-end bg-black/40 backdrop-blur-xs">
          <div className="w-full max-w-2xl bg-white h-full shadow-2xl flex flex-col animate-in slide-in-from-right duration-200">
            <div className="p-4 border-b border-[#e6e5e1] flex items-center justify-between bg-[#fbfbfa]">
              <div>
                <h3 className="text-sm font-bold text-[#141413] flex items-center gap-2">
                  <Building size={16} className="text-[#c81e1e]" />
                  Repayment Schedule · {selectedLoan.loanId} ({selectedLoan.loanType})
                </h3>
                <p className="text-xs text-[#7a7872] mt-0.5">
                  {selectedLoan.customer} · {selectedLoan.vehicleName} ({selectedLoan.registrationNumber})
                </p>
              </div>
              <button onClick={() => setIsScheduleOpen(false)} className="p-1 rounded text-[#7a7872] hover:bg-[#e6e5e1]">
                <X size={18} />
              </button>
            </div>

            {/* Quick Metrics */}
            <div className="px-4 py-2 border-b border-[#e6e5e1] flex flex-wrap items-center gap-2 text-xs">
              <span className="text-[#7a7872]">Grace</span>
              <select
                value={selectedLoan.graceDays || 30}
                onChange={async (e) => {
                  const saved = await api.updateLoan(selectedLoan._id || selectedLoan.loanId, {
                    graceDays: Number(e.target.value),
                    latePenalty: selectedLoan.latePenalty ?? 500
                  });
                  setSelectedLoan(saved);
                  await fetchLoans();
                }}
                className="bg-white border border-[#e6e5e1] rounded px-2 py-1"
              >
                <option value={30}>30 days</option>
                <option value={50}>50 days</option>
                <option value={90}>90 days</option>
              </select>
              <span className="text-[#7a7872]">bounce par ₹</span>
              <input
                type="number"
                min="0"
                defaultValue={selectedLoan.latePenalty ?? 500}
                key={`pen-${selectedLoan.latePenalty ?? 500}`}
                onBlur={async (e) => {
                  const saved = await api.updateLoan(selectedLoan._id || selectedLoan.loanId, {
                    graceDays: selectedLoan.graceDays || 30,
                    latePenalty: Number(e.target.value || 0)
                  });
                  setSelectedLoan(saved);
                  await fetchLoans();
                }}
                className="w-24 bg-white border border-[#e6e5e1] rounded px-2 py-1"
              />
            </div>
            <div className="p-3 bg-[#f5f4ef] border-b border-[#e6e5e1] grid grid-cols-2 sm:grid-cols-4 gap-2 text-center text-xs">
              <div>
                <span className="text-[#8a8882] text-[0.65rem] uppercase block">Principal</span>
                <span className="font-semibold text-[#141413]">₹{selectedLoan.loanAmount.toLocaleString('en-IN')}</span>
              </div>
              <div>
                <span className="text-[#8a8882] text-[0.65rem] uppercase block">Monthly EMI</span>
                <span className="font-semibold text-[#141413]">₹{selectedLoan.emiAmount.toLocaleString('en-IN')}</span>
              </div>
              <div>
                <span className="text-[#8a8882] text-[0.65rem] uppercase block">Total Paid</span>
                <span className="font-semibold text-[#2563eb]">₹{(selectedLoan.totalPaid || 0).toLocaleString('en-IN')}</span>
              </div>
              <div>
                <span className="text-[#8a8882] text-[0.65rem] uppercase block">Outstanding</span>
                <span className="font-bold text-[#c81e1e]">₹{selectedLoan.outstandingAmount.toLocaleString('en-IN')}</span>
              </div>
            </div>

            {/* Table of Installments */}
            <div className="flex-1 overflow-y-auto p-4 space-y-2">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="bg-[#fbfbfa] border-b border-[#e6e5e1] text-[#7a7872] font-semibold text-[0.68rem] uppercase">
                    <th className="py-2 px-3">#</th>
                    <th className="py-2 px-3">Due Date</th>
                    <th className="py-2 px-3">Installment</th>
                    <th className="py-2 px-3">Paid Amount</th>
                    <th className="py-2 px-3">Status</th>
                    <th className="py-2 px-3 text-right">Payment Date / Receipt</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#f0efe9]">
                  {(selectedLoan.emiSchedule || selectedLoan.installments || []).map((inst) => {
                    const isPaid = inst.status === 'Paid';
                    const isPartial = inst.status === 'Partial';
                    const isOverdue = inst.status === 'Overdue';
                    const isBounced = inst.status === 'Bounced';
                    return (
                      <tr key={inst.installmentNo || inst.emiNumber} className={isBounced ? 'bg-rose-50/70 border-l-2 border-l-rose-500' : isOverdue ? 'bg-amber-50/50' : ''}>
                        <td className="py-2.5 px-3 font-medium text-[#7a7872]">{inst.installmentNo || inst.emiNumber}</td>
                        <td className="py-2.5 px-3 font-mono text-[#141413]">
                          {new Date(inst.dueDate).toLocaleDateString('en-IN')}
                        </td>
                        <td className="py-2.5 px-3 font-semibold text-[#141413]">
                          ₹{(inst.installmentAmount || inst.amount || 0).toLocaleString('en-IN')}
                        </td>
                        <td className="py-2.5 px-3 font-semibold text-[#2563eb]">
                          ₹{(inst.paidAmount || 0).toLocaleString('en-IN')}
                        </td>
                        <td className="py-2.5 px-3">
                          {isBounced ? (
                            <span className="px-2 py-0.5 rounded-full text-[0.65rem] font-bold bg-rose-100 text-rose-800 border border-rose-300">
                              ⚠️ Bounced {inst.bounceCharge ? `(+₹${inst.bounceCharge})` : ''}
                            </span>
                          ) : isPaid ? (
                            <span className="px-2 py-0.5 rounded-full text-[0.65rem] font-semibold bg-[#e6f4ea] text-[#137333]">
                              Paid
                            </span>
                          ) : isPartial ? (
                            <span className="px-2 py-0.5 rounded-full text-[0.65rem] font-semibold bg-amber-100 text-amber-800">
                              Partial (Due ₹{((inst.installmentAmount || inst.amount || 0) - (inst.paidAmount || 0)).toLocaleString('en-IN')})
                            </span>
                          ) : isOverdue ? (
                            <span className="px-2 py-0.5 rounded-full text-[0.65rem] font-semibold bg-red-100 text-red-700">
                              Grace khatam
                            </span>
                          ) : (
                            <span className="px-2 py-0.5 rounded-full text-[0.65rem] font-medium bg-[#f0efe9] text-[#55534e]">
                              Pending
                            </span>
                          )}
                        </td>
                        <td className="py-2.5 px-3 text-right text-[0.7rem] text-[#7a7872]">
                          <div className="flex items-center justify-end gap-1.5">
                            <span>{inst.paidDate || inst.paymentDate ? new Date(inst.paidDate || inst.paymentDate).toLocaleDateString('en-IN') : '—'}</span>
                            {!isPaid && !isBounced && (
                              <button
                                type="button"
                                onClick={() => handleOpenBounceModal(inst)}
                                className="px-1.5 py-0.5 rounded text-[0.65rem] font-semibold bg-rose-50 text-rose-700 hover:bg-rose-100 border border-rose-200 transition-colors"
                                title="Mark loan installment as Cheque / Cash Default Bounced"
                              >
                                Mark Bounced
                              </button>
                            )}
                            {isBounced && (
                              <button
                                type="button"
                                onClick={() => shareEmiBouncedNotice({
                                  customerName: selectedLoan.customer || selectedLoan.customerName,
                                  customerMobile: selectedLoan.customerPhone,
                                  accountNumber: selectedLoan.loanId,
                                  vehicleName: selectedLoan.vehicleName,
                                  registrationNumber: selectedLoan.registrationNumber,
                                  installmentNo: inst.installmentNo || inst.emiNumber,
                                  amount: inst.installmentAmount || inst.amount,
                                  bounceCharge: inst.bounceCharge || 500,
                                  bounceReason: inst.bounceReason || 'Cheque / Refinance Default',
                                  totalOutstanding: selectedLoan.outstandingAmount
                                })}
                                className="p-1 rounded bg-rose-100 text-rose-700 hover:bg-rose-200 transition-all"
                                title="Send Bounced Notice via WhatsApp"
                              >
                                <WhatsAppIcon size={12} />
                              </button>
                            )}
                            {isPaid && (
                              <button
                                type="button"
                                onClick={() => shareEmiPaymentReceipt({
                                  customerName: selectedLoan.customer || selectedLoan.customerName,
                                  customerMobile: selectedLoan.customerPhone,
                                  accountNumber: selectedLoan.loanId,
                                  vehicleName: selectedLoan.vehicleName,
                                  registrationNumber: selectedLoan.registrationNumber,
                                  amountPaid: inst.paidAmount || inst.installmentAmount || inst.amount,
                                  paymentMode: inst.paymentMode || 'Cash',
                                  remainingOutstanding: selectedLoan.outstandingAmount,
                                  paidDate: inst.paidDate || inst.paymentDate
                                })}
                                className="p-1 rounded bg-[#25D366]/10 text-[#25D366] hover:bg-[#25D366] hover:text-white transition-all"
                                title="Send Loan Receipt via WhatsApp"
                              >
                                <WhatsAppIcon size={12} />
                              </button>
                            )}
                            {isOverdue && !isBounced && (
                              <button
                                type="button"
                                onClick={() => shareEmiDueReminder({
                                  customerName: selectedLoan.customer || selectedLoan.customerName,
                                  customerMobile: selectedLoan.customerPhone,
                                  accountNumber: selectedLoan.loanId,
                                  vehicleName: selectedLoan.vehicleName,
                                  registrationNumber: selectedLoan.registrationNumber,
                                  monthlyEmi: inst.installmentAmount || inst.amount,
                                  dueDate: inst.dueDate,
                                  outstandingAmount: selectedLoan.outstandingAmount,
                                  isOverdue: true
                                })}
                                className="p-1 rounded bg-red-100 text-red-700 hover:bg-red-200 transition-all"
                                title="Send Overdue Notice via WhatsApp"
                              >
                                <WhatsAppIcon size={12} />
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>

              {/* Documents Held Checklist */}
              <div className="mt-4 p-3 bg-[#fbfbfa] rounded-lg border border-[#e6e5e1]">
              <h4 className="text-xs font-semibold text-[#141413] flex items-center gap-1.5 mb-1">
                <ShieldCheck size={14} className="text-[#137333]" /> Collateral Security Held in Vault
              </h4>
              <p className="text-xs text-[#7a7872]">
                {selectedLoan.documentsHeld || 'Original RC Smart Card'}
              </p>
              {selectedLoan.releaseNotes && (
                <p className="text-[0.7rem] text-[#137333] mt-1 font-medium">
                  Released on: {new Date(selectedLoan.releaseDate).toLocaleDateString('en-IN')} — {selectedLoan.releaseNotes}
                </p>
              )}
            </div>
          </div>

          <div className="p-4 border-t border-[#e6e5e1] bg-[#fbfbfa] flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <button
                onClick={() => window.print()}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#141413] border border-[#e6e5e1] rounded-lg hover:bg-white"
              >
                <Printer size={13} /> Print
              </button>
              <button
                type="button"
                onClick={() => shareEmiDueReminder({
                  customerName: selectedLoan.customer,
                  customerMobile: selectedLoan.customerPhone,
                  accountNumber: selectedLoan.loanId,
                  vehicleName: selectedLoan.vehicleName,
                  registrationNumber: selectedLoan.registrationNumber,
                  monthlyEmi: selectedLoan.emiAmount,
                  dueDate: selectedLoan.nextDueDate || (selectedLoan.emiSchedule?.find(i => i.status !== 'Paid')?.dueDate),
                  outstandingAmount: selectedLoan.outstandingAmount,
                  isOverdue: selectedLoan.overdueCharges > 0
                })}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold bg-[#25D366] hover:bg-[#1ebd59] text-white rounded-lg transition-colors shadow-xs"
                title="Send Loan EMI Notice to customer on WhatsApp"
              >
                <WhatsAppIcon size={13} /> Send WhatsApp Notice
              </button>
            </div>
              {selectedLoan.accountClosedStatus !== 'Closed' && (
                <button
                  onClick={() => handleOpenCollect(selectedLoan)}
                  className="px-4 py-2 bg-[#141413] hover:bg-[#2b2a27] text-white text-xs font-semibold rounded-lg"
                >
                  Collect Payment Now
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ================= MODAL: COLLECT EMI PAYMENT ================= */}
      {isCollectModalOpen && selectedLoan && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-md bg-white rounded-xl shadow-xl overflow-hidden border border-[#e6e5e1]">
            <div className="p-4 border-b border-[#e6e5e1] flex items-center justify-between bg-[#fbfbfa]">
              <div>
                <h3 className="text-sm font-bold text-[#141413]">Collect Loan Installment</h3>
                <p className="text-[0.7rem] text-[#7a7872] mt-0.5">
                  {selectedLoan.loanId} · {selectedLoan.customer}
                </p>
              </div>
              <button onClick={() => setIsCollectModalOpen(false)} className="p-1 rounded text-[#7a7872] hover:bg-[#e6e5e1]">
                <X size={16} />
              </button>
            </div>

            <form onSubmit={handleCollectSubmit} className="p-4 space-y-3.5">
              {errorMsg && (
                <div className="p-2.5 bg-red-50 text-red-700 text-xs rounded-md border border-red-200">
                  {errorMsg}
                </div>
              )}

              <div className="p-3 bg-[#f5f4ef] rounded-lg border border-[#e6e5e1] space-y-1">
                <div className="flex justify-between text-xs text-[#7a7872]">
                  <span>Total Outstanding Balance:</span>
                  <span className="font-bold text-[#c81e1e]">₹{selectedLoan.outstandingAmount.toLocaleString('en-IN')}</span>
                </div>
                <div className="flex justify-between text-xs text-[#7a7872]">
                  <span>Monthly EMI:</span>
                  <span className="font-semibold text-[#141413]">₹{selectedLoan.emiAmount.toLocaleString('en-IN')}</span>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#141413] mb-1">
                  Collection Amount (INR) *
                </label>
                <input
                  type="number"
                  required
                  min="1"
                  max={selectedLoan.outstandingAmount}
                  value={collectData.amount}
                  onChange={(e) => setCollectData({ ...collectData, amount: e.target.value })}
                  className="w-full bg-[#fbfbfa] border border-[#e6e5e1] rounded-lg px-3 py-2 text-xs font-semibold text-[#141413] focus:outline-none focus:border-[#141413]"
                  placeholder="Enter collected amount"
                />
                <p className="text-[0.65rem] text-[#8a8882] mt-1">
                  Allocates to oldest pending installment. Partial payments remain tracked automatically.
                </p>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#141413] mb-1">
                  Payment Mode *
                </label>
                <select
                  value={collectData.paymentMode}
                  onChange={(e) => setCollectData({ ...collectData, paymentMode: e.target.value })}
                  className="w-full bg-[#fbfbfa] border border-[#e6e5e1] rounded-lg px-3 py-2 text-xs text-[#141413] focus:outline-none focus:border-[#141413]"
                >
                  <option value="Cash">Cash (Showroom Cashier)</option>
                  <option value="UPI">UPI / Google Pay / PhonePe</option>
                  <option value="Bank Transfer">Bank Transfer (NEFT / RTGS)</option>
                  <option value="Cheque">Bank Cheque</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#141413] mb-1">
                  Receipt / Transaction Ref #
                </label>
                <input
                  type="text"
                  value={collectData.referenceNumber}
                  onChange={(e) => setCollectData({ ...collectData, referenceNumber: e.target.value })}
                  className="w-full bg-[#fbfbfa] border border-[#e6e5e1] rounded-lg px-3 py-2 text-xs text-[#141413] focus:outline-none focus:border-[#141413]"
                  placeholder="e.g. REC-88392 or UPI Ref"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#141413] mb-1">
                  Notes
                </label>
                <input
                  type="text"
                  value={collectData.notes}
                  onChange={(e) => setCollectData({ ...collectData, notes: e.target.value })}
                  className="w-full bg-[#fbfbfa] border border-[#e6e5e1] rounded-lg px-3 py-2 text-xs text-[#141413] focus:outline-none focus:border-[#141413]"
                />
              </div>

              <div className="pt-2 flex items-center justify-end gap-2 border-t border-[#e6e5e1]">
                <button
                  type="button"
                  onClick={() => setIsCollectModalOpen(false)}
                  className="px-3 py-1.5 text-xs text-[#7a7872] hover:bg-[#f0efe9] rounded-lg"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-4 py-2 bg-[#141413] hover:bg-[#2b2a27] text-white text-xs font-semibold rounded-lg disabled:opacity-50"
                >
                  {submitting ? 'Recording...' : 'Collect & Record Payment'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ================= MODAL: RELEASE DOCUMENTS & CLOSE LOAN ================= */}
      {isReleaseModalOpen && selectedLoan && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-md bg-white rounded-xl shadow-xl overflow-hidden border border-[#e6e5e1]">
            <div className="p-4 border-b border-[#e6e5e1] flex items-center justify-between bg-[#fbfbfa]">
              <div className="flex items-center gap-2">
                <Unlock size={16} className="text-[#137333]" />
                <h3 className="text-sm font-bold text-[#141413]">Release Collateral & Close Loan</h3>
              </div>
              <button onClick={() => setIsReleaseModalOpen(false)} className="text-[#7a7872] hover:bg-[#e6e5e1] p-1 rounded">
                <X size={16} />
              </button>
            </div>

            <form onSubmit={handleReleaseSubmit} className="p-4 space-y-3.5">
              {errorMsg && (
                <div className="p-2.5 bg-red-50 text-red-700 text-xs rounded-md border border-red-200">
                  {errorMsg}
                </div>
              )}

              {selectedLoan.outstandingAmount > 0 ? (
                <div className="p-3 bg-red-50 text-red-700 text-xs rounded-lg border border-red-200 space-y-1">
                  <div className="font-bold flex items-center gap-1.5">
                    <AlertTriangle size={15} /> Outstanding Balance Pending
                  </div>
                  <p>
                    This loan has an uncleared balance of <strong>₹{selectedLoan.outstandingAmount.toLocaleString('en-IN')}</strong>. 
                    Documents cannot be released until the loan is fully collected.
                  </p>
                </div>
              ) : (
                <div className="p-3 bg-emerald-50 text-emerald-800 text-xs rounded-lg border border-emerald-200 space-y-1">
                  <div className="font-bold flex items-center gap-1.5">
                    <CheckCircle2 size={15} /> Zero Balance Verified
                  </div>
                  <p>
                    Full loan repayment has been received. You may now release the original RC Smart Card, cheques, and Form 29/30 to the owner.
                  </p>
                </div>
              )}

              <div>
                <label className="block text-xs font-medium text-[#141413] mb-1">
                  Handover & Release Remarks *
                </label>
                <textarea
                  rows={3}
                  required
                  value={releaseNotes}
                  onChange={(e) => setReleaseNotes(e.target.value)}
                  className="w-full bg-[#fbfbfa] border border-[#e6e5e1] rounded-lg px-3 py-2 text-xs text-[#141413] focus:outline-none focus:border-[#141413]"
                  placeholder="e.g. Handed over to owner in person with sign on register"
                />
              </div>

              <div className="pt-2 flex items-center justify-end gap-2 border-t border-[#e6e5e1]">
                <button
                  type="button"
                  onClick={() => setIsReleaseModalOpen(false)}
                  className="px-3 py-1.5 text-xs text-[#7a7872] hover:bg-[#f0efe9] rounded-lg"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting || selectedLoan.outstandingAmount > 0}
                  className="px-4 py-2 bg-[#137333] hover:bg-[#0f5c29] text-white text-xs font-semibold rounded-lg disabled:opacity-50"
                >
                  {submitting ? 'Releasing...' : 'Confirm Handover & Settle Loan'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ================= MODAL: CREATE NEW LOAN / REFINANCE ================= */}
      {isCreateModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 overflow-y-auto">
          <div className="w-full max-w-xl bg-white rounded-xl shadow-xl overflow-hidden border border-[#e6e5e1] my-8">
            <div className="p-4 border-b border-[#e6e5e1] flex items-center justify-between bg-[#fbfbfa]">
              <div className="flex items-center gap-2">
                <Building size={18} className="text-[#141413]" />
                <h3 className="text-sm font-bold text-[#141413]">Disburse Refinance or Cash Loan</h3>
              </div>
              <button onClick={() => setIsCreateModalOpen(false)} className="text-[#7a7872] hover:bg-[#e6e5e1] p-1 rounded">
                <X size={16} />
              </button>
            </div>

            <form onSubmit={handleCreateSubmit} className="p-5 space-y-4">
              {errorMsg && (
                <div className="p-2.5 bg-red-50 text-red-700 text-xs rounded-md border border-red-200">
                  {errorMsg}
                </div>
              )}

              {/* Loan Type Selection */}
              <div>
                <label className="block text-xs font-medium text-[#141413] mb-1.5">
                  Select Loan Classification *
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <label className={`p-3 rounded-lg border text-xs cursor-pointer flex items-center gap-2.5 ${
                    newLoan.loanType === 'Cash Loan' ? 'border-[#141413] bg-[#fbfbfa] font-semibold text-[#141413]' : 'border-[#e6e5e1] text-[#7a7872]'
                  }`}>
                    <input
                      type="radio"
                      name="loanType"
                      value="Cash Loan"
                      checked={newLoan.loanType === 'Cash Loan'}
                      onChange={() => setNewLoan({ ...newLoan, loanType: 'Cash Loan' })}
                      className="accent-[#141413]"
                    />
                    <div>
                      <div>Cash Loan (Pawn / RC Pledge)</div>
                      <div className="text-[0.65rem] text-[#8a8882] font-normal">Collateral backed by vehicle RC</div>
                    </div>
                  </label>
                  <label className={`p-3 rounded-lg border text-xs cursor-pointer flex items-center gap-2.5 ${
                    newLoan.loanType === 'Refinance' ? 'border-[#141413] bg-[#fbfbfa] font-semibold text-[#141413]' : 'border-[#e6e5e1] text-[#7a7872]'
                  }`}>
                    <input
                      type="radio"
                      name="loanType"
                      value="Refinance"
                      checked={newLoan.loanType === 'Refinance'}
                      onChange={() => setNewLoan({ ...newLoan, loanType: 'Refinance' })}
                      className="accent-[#141413]"
                    />
                    <div>
                      <div>Refinance</div>
                      <div className="text-[0.65rem] text-[#8a8882] font-normal">Used vehicle refinancing</div>
                    </div>
                  </label>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-xs font-medium text-[#141413] mb-1">
                    Customer Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={newLoan.customer}
                    onChange={(e) => setNewLoan({ ...newLoan, customer: e.target.value })}
                    className="w-full bg-[#fbfbfa] border border-[#e6e5e1] rounded-lg px-3 py-2 text-xs text-[#141413] focus:outline-none focus:border-[#141413]"
                    placeholder="e.g. Vikas Sharma"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#141413] mb-1">
                    Customer Mobile *
                  </label>
                  <input
                    type="text"
                    required
                    value={newLoan.customerPhone}
                    onChange={(e) => setNewLoan({ ...newLoan, customerPhone: e.target.value })}
                    className="w-full bg-[#fbfbfa] border border-[#e6e5e1] rounded-lg px-3 py-2 text-xs text-[#141413] focus:outline-none focus:border-[#141413]"
                    placeholder="e.g. 9425200000"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-xs font-medium text-[#141413] mb-1">
                    Vehicle Model / Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={newLoan.vehicleName}
                    onChange={(e) => setNewLoan({ ...newLoan, vehicleName: e.target.value })}
                    className="w-full bg-[#fbfbfa] border border-[#e6e5e1] rounded-lg px-3 py-2 text-xs text-[#141413] focus:outline-none focus:border-[#141413]"
                    placeholder="e.g. Maruti Swift Dzire"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#141413] mb-1">
                    Vehicle Registration Number *
                  </label>
                  <input
                    type="text"
                    required
                    value={newLoan.registrationNumber}
                    onChange={(e) => setNewLoan({ ...newLoan, registrationNumber: e.target.value.toUpperCase() })}
                    className="w-full bg-[#fbfbfa] border border-[#e6e5e1] rounded-lg px-3 py-2 text-xs font-mono text-[#141413] focus:outline-none focus:border-[#141413]"
                    placeholder="e.g. CG-04-KA-9900"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                <div>
                  <label className="block text-xs font-medium text-[#141413] mb-1">
                    Loan Amount (₹) *
                  </label>
                  <input
                    type="number"
                    required
                    min="10000"
                    value={newLoan.loanAmount}
                    onChange={(e) => setNewLoan({ ...newLoan, loanAmount: Number(e.target.value) })}
                    className="w-full bg-[#fbfbfa] border border-[#e6e5e1] rounded-lg px-3 py-2 text-xs font-semibold text-[#141413] focus:outline-none focus:border-[#141413]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#141413] mb-1">
                    Interest Rate (% / month) *
                  </label>
                  <input
                    type="number"
                    required
                    step="0.1"
                    value={newLoan.interestRate}
                    onChange={(e) => setNewLoan({ ...newLoan, interestRate: Number(e.target.value) })}
                    className="w-full bg-[#fbfbfa] border border-[#e6e5e1] rounded-lg px-3 py-2 text-xs text-[#141413] focus:outline-none focus:border-[#141413]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#141413] mb-1">
                    Tenure (Months) *
                  </label>
                  <input
                    type="number"
                    required
                    min="1"
                    max="60"
                    value={newLoan.totalEMI}
                    onChange={(e) => setNewLoan({ ...newLoan, totalEMI: Number(e.target.value) })}
                    className="w-full bg-[#fbfbfa] border border-[#e6e5e1] rounded-lg px-3 py-2 text-xs text-[#141413] focus:outline-none focus:border-[#141413]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-xs font-medium text-[#141413] mb-1">
                    EMI Due Day of Month
                  </label>
                  <input
                    type="number"
                    min="1"
                    max="28"
                    value={newLoan.emiDueDate}
                    onChange={(e) => setNewLoan({ ...newLoan, emiDueDate: Number(e.target.value) })}
                    className="w-full bg-[#fbfbfa] border border-[#e6e5e1] rounded-lg px-3 py-2 text-xs text-[#141413] focus:outline-none focus:border-[#141413]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#141413] mb-1">
                    Loan Disbursal Date
                  </label>
                  <input
                    type="date"
                    value={newLoan.loanDate}
                    onChange={(e) => setNewLoan({ ...newLoan, loanDate: e.target.value })}
                    className="w-full bg-[#fbfbfa] border border-[#e6e5e1] rounded-lg px-3 py-2 text-xs text-[#141413] focus:outline-none focus:border-[#141413]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-xs font-medium text-[#141413] mb-1">Kitne din baad pata chale</label>
                  <select
                    value={newLoan.graceDays || 30}
                    onChange={(e) => setNewLoan({ ...newLoan, graceDays: Number(e.target.value) })}
                    className="w-full bg-[#fbfbfa] border border-[#e6e5e1] rounded-lg px-3 py-2 text-xs text-[#141413] focus:outline-none focus:border-[#141413]"
                  >
                    <option value={30}>30 days</option>
                    <option value={50}>50 days</option>
                    <option value={90}>90 days</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#141413] mb-1">Bounce charge (₹)</label>
                  <input
                    type="number"
                    min="0"
                    value={newLoan.latePenalty ?? 500}
                    onChange={(e) => setNewLoan({ ...newLoan, latePenalty: Number(e.target.value) })}
                    className="w-full bg-[#fbfbfa] border border-[#e6e5e1] rounded-lg px-3 py-2 text-xs text-[#141413] focus:outline-none focus:border-[#141413]"
                  />
                </div>
              </div>
              <p className="text-[0.65rem] text-[#7a7872] -mt-1">Due date par charge nahi banta. 30, 50 ya 90 din baad notice aata hai. Paisa tab katega jab bounce mark karoge.</p>

              <div>
                <label className="block text-xs font-medium text-[#141413] mb-1">
                  Documents Held in Vault (Checklist)
                </label>
                <input
                  type="text"
                  value={newLoan.documentsHeld}
                  onChange={(e) => setNewLoan({ ...newLoan, documentsHeld: e.target.value })}
                  className="w-full bg-[#fbfbfa] border border-[#e6e5e1] rounded-lg px-3 py-2 text-xs text-[#141413] focus:outline-none focus:border-[#141413]"
                  placeholder="e.g. Original RC Smart Card, 2 Signed Blank Cheques, Form 29/30"
                />
              </div>

              <div className="pt-2 flex items-center justify-end gap-2 border-t border-[#e6e5e1]">
                <button
                  type="button"
                  onClick={() => setIsCreateModalOpen(false)}
                  className="px-3 py-1.5 text-xs text-[#7a7872] hover:bg-[#f0efe9] rounded-lg"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-4 py-2 bg-[#141413] hover:bg-[#2b2a27] text-white text-xs font-semibold rounded-lg disabled:opacity-50"
                >
                  {submitting ? 'Disbursing...' : 'Disburse Loan & Generate Schedule'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      {/* ================= MODAL: RECORD BOUNCED LOAN EMI ================= */}
      {isBounceModalOpen && selectedInst && selectedLoan && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center bg-black/50 backdrop-blur-xs p-4">
          <div className="bg-white rounded-xl shadow-2xl border border-[#e6e5e1] w-full max-w-md overflow-hidden animate-in fade-in zoom-in-95 duration-150">
            <div className="p-4 bg-rose-50 border-b border-rose-200 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <AlertTriangle size={18} className="text-rose-600" />
                <h3 className="text-sm font-bold text-rose-900">
                  Mark EMI #{selectedInst.installmentNo || selectedInst.emiNumber} as Bounced
                </h3>
              </div>
              <button onClick={() => setIsBounceModalOpen(false)} className="text-rose-500 hover:text-rose-700">
                <X size={16} />
              </button>
            </div>

            <form onSubmit={handleConfirmBounce} className="p-5 space-y-4 text-xs">
              <div className="p-3 bg-[#fbfbfa] rounded-lg border border-[#e6e5e1] space-y-1">
                <div className="text-[0.72rem] text-[#7a7872]">Customer: <strong className="text-[#141413]">{selectedLoan.customer || selectedLoan.customerName}</strong></div>
                <div className="text-[0.72rem] text-[#7a7872]">Loan Ref: <strong className="text-[#141413]">{selectedLoan.loanId} ({selectedLoan.loanType})</strong></div>
                <div className="text-[0.72rem] text-[#7a7872]">Vehicle: <strong className="text-[#141413]">{selectedLoan.registrationNumber}</strong></div>
                <div className="text-[0.72rem] text-[#7a7872]">Installment Amount: <strong className="text-rose-700">₹{(selectedInst.installmentAmount || selectedInst.amount || 0).toLocaleString('en-IN')}</strong></div>
              </div>

              <div>
                <label className="block text-[0.72rem] font-semibold text-[#141413] mb-1">Bounce / Return Penalty Charge (₹) *</label>
                <input
                  type="number"
                  min="0"
                  required
                  value={bounceData.bounceCharge}
                  onChange={(e) => setBounceData({ ...bounceData, bounceCharge: e.target.value })}
                  className="w-full px-3 py-2 bg-[#fbfbfa] border border-[#e6e5e1] rounded-lg text-xs font-semibold text-rose-700 focus:outline-none focus:border-rose-500"
                />
                <span className="text-[0.65rem] text-[#7a7872] mt-0.5 block">Standard cheque / payment return penalty is ₹500 (automatically added to borrower's outstanding balance).</span>
              </div>

              <div>
                <label className="block text-[0.72rem] font-semibold text-[#141413] mb-1">Reason for Bounce *</label>
                <select
                  value={bounceData.bounceReason}
                  onChange={(e) => setBounceData({ ...bounceData, bounceReason: e.target.value })}
                  className="w-full px-3 py-2 bg-[#fbfbfa] border border-[#e6e5e1] rounded-lg text-xs focus:outline-none"
                >
                  <option value="Cheque Return (Insufficient Balance)">Cheque Return (Insufficient Balance)</option>
                  <option value="NACH / Auto-Debit Mandate Failed">NACH / Auto-Debit Mandate Failed</option>
                  <option value="Drawer Signature Mismatch">Drawer Signature Mismatch</option>
                  <option value="Account Blocked / Frozen">Account Blocked / Frozen</option>
                  <option value="Cash Loan Installment Defaulted">Cash Loan Installment Defaulted</option>
                </select>
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-[#e6e5e1]">
                <button
                  type="button"
                  onClick={() => setIsBounceModalOpen(false)}
                  className="px-3 py-1.5 text-xs text-[#7a7872] hover:bg-[#f0efe9] rounded-lg border border-[#e6e5e1]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-4 py-1.5 text-xs font-semibold bg-rose-600 hover:bg-rose-700 text-white rounded-lg transition-colors"
                >
                  {submitting ? 'Updating...' : 'Confirm Mark as Bounced'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
