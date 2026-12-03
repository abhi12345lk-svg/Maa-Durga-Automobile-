import React, { useState, useEffect, useMemo } from 'react';
import { 
  Landmark, Search, Filter, Plus, Calendar, DollarSign, 
  CheckCircle2, Clock, AlertTriangle, ShieldAlert, ArrowRight, 
  Printer, X, ChevronRight, User, Car, FileText, Check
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

export default function FinanceManagement() {
  const [accounts, setAccounts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');

  // Drawer / Modals
  const [selectedAccount, setSelectedAccount] = useState(null);
  const [isScheduleOpen, setIsScheduleOpen] = useState(false);
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [isCollectModalOpen, setIsCollectModalOpen] = useState(false);
  const [isSeizeModalOpen, setIsSeizeModalOpen] = useState(false);
  const [isBounceModalOpen, setIsBounceModalOpen] = useState(false);
  const [selectedInst, setSelectedInst] = useState(null);
  const [bounceData, setBounceData] = useState({
    bounceCharge: 500,
    bounceReason: 'Cheque Return (Insufficient Balance)'
  });
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  // Collect Modal Form
  const [collectData, setCollectData] = useState({
    amount: '',
    paymentMode: 'Cash',
    referenceNumber: '',
    notes: 'Monthly EMI installment collection'
  });

  // Seizure Modal Form
  const [seizureData, setSeizureData] = useState({
    vehicleSeizedStatus: 'Notice Issued',
    seizureDate: new Date().toISOString().substring(0, 10),
    remarks: 'Default on 3 consecutive EMI payments'
  });

  // Create Finance Account Form
  const [newAccount, setNewAccount] = useState({
    customerName: '',
    customerMobile: '',
    customerAddress: '',
    vehicleName: '',
    registrationNumber: '',
    financeProvider: 'In-House Finance',
    financeDate: new Date().toISOString().substring(0, 10),
    financeAmount: 300000,
    interestRate: 12,
    totalTenureMonths: 18,
    firstDueDate: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString().substring(0, 10),
    graceDays: 30,
    latePenalty: 500,
    notes: ''
  });

  const fetchAccounts = async () => {
    try {
      setLoading(true);
      const res = await api.getFinanceAccounts();
      const list = res?.data || (Array.isArray(res) ? res : []);
      setAccounts(list);
    } catch (err) {
      console.error('Error fetching finance accounts:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAccounts();
    const handleSync = () => fetchAccounts();
    window.addEventListener('mda_data_sync', handleSync);
    return () => window.removeEventListener('mda_data_sync', handleSync);
  }, []);

  const filteredAccounts = useMemo(() => {
    return accounts.filter(acc => {
      const q = search.toLowerCase();
      const matchesSearch = !q ||
        (acc.accountNumber || '').toLowerCase().includes(q) ||
        (acc.customerName || '').toLowerCase().includes(q) ||
        (acc.registrationNumber || '').toLowerCase().includes(q) ||
        (acc.vehicleName || '').toLowerCase().includes(q) ||
        (acc.customerMobile || '').toLowerCase().includes(q);

      let matchesFilter = true;
      if (statusFilter === 'ACTIVE') matchesFilter = !acc.isAccountClosed && acc.vehicleSeizedStatus === 'Normal';
      else if (statusFilter === 'BOUNCED') matchesFilter = (acc.installments || acc.emiSchedule || []).some(i => i.status === 'Bounced');
      else if (statusFilter === 'OVERDUE') matchesFilter = (acc.overdueCharges > 0 || (acc.installments || acc.emiSchedule || []).some(i => i.status === 'Overdue' || i.status === 'Bounced'));
      else if (statusFilter === 'SEIZED') matchesFilter = acc.vehicleSeizedStatus === 'Seized' || acc.vehicleSeizedStatus === 'Notice Issued';
      else if (statusFilter === 'CLOSED') matchesFilter = acc.isAccountClosed;

      return matchesSearch && matchesFilter;
    });
  }, [accounts, search, statusFilter]);

  // Metric Computations
  const totalFinanced = useMemo(() => accounts.reduce((acc, curr) => acc + (curr.financeAmount || 0), 0), [accounts]);
  const totalOutstanding = useMemo(() => accounts.reduce((acc, curr) => acc + (curr.outstandingAmount || 0), 0), [accounts]);
  const activeCount = useMemo(() => accounts.filter(a => !a.isAccountClosed).length, [accounts]);
  const overdueCount = useMemo(() => accounts.filter(a => a.overdueCharges > 0 || a.vehicleSeizedStatus !== 'Normal' || (a.emiSchedule || a.installments || []).some(i => i.status === 'Overdue')).length, [accounts]);
  const bouncedCount = useMemo(() => accounts.filter(a => (a.installments || a.emiSchedule || []).some(i => i.status === 'Bounced')).length, [accounts]);

  // Handle Mark Installment as Bounced
  const handleOpenBounceModal = (inst) => {
    setSelectedInst(inst);
    setBounceData({
      bounceCharge: Number(selectedAccount?.latePenalty ?? 500),
      bounceReason: 'Cheque Return (Insufficient Balance)'
    });
    setIsBounceModalOpen(true);
  };

  const handleConfirmBounce = async (e) => {
    e.preventDefault();
    if (!selectedAccount || !selectedInst) return;
    try {
      setSubmitting(true);
      const res = await api.markFinanceBounced(selectedAccount._id, {
        installmentNo: selectedInst.installmentNo || selectedInst.emiNumber,
        bounceCharge: Number(bounceData.bounceCharge || 0),
        bounceReason: bounceData.bounceReason
      });
      setIsBounceModalOpen(false);
      setSelectedInst(null);
      await fetchAccounts();
      if (res?.data) {
        setSelectedAccount(res.data);
      }
    } catch (err) {
      alert(err.message || 'Failed to record bounced EMI');
    } finally {
      setSubmitting(false);
    }
  };

  // Open Schedule Drawer
  const handleViewSchedule = (account) => {
    setSelectedAccount(account);
    setIsScheduleOpen(true);
  };

  // Open Collect Modal
  const handleOpenCollect = (account) => {
    setSelectedAccount(account);
    // Suggest the next pending EMI amount
    const nextPending = (account.installments || []).find(i => i.status !== 'Paid');
    const defaultAmount = nextPending ? (nextPending.installmentAmount - (nextPending.paidAmount || 0)) : (account.monthlyEmi || 0);
    setCollectData({
      amount: defaultAmount,
      paymentMode: 'Cash',
      referenceNumber: `REC-${Date.now().toString().slice(-6)}`,
      notes: `Installment payment for ${account.registrationNumber}`
    });
    setErrorMsg('');
    setIsCollectModalOpen(true);
  };

  // Submit Collect EMI
  const handleCollectSubmit = async (e) => {
    e.preventDefault();
    if (!collectData.amount || Number(collectData.amount) <= 0) {
      setErrorMsg('Please enter a valid collection amount.');
      return;
    }
    try {
      setSubmitting(true);
      await api.collectFinanceEmi(selectedAccount._id, {
        amount: Number(collectData.amount),
        paymentMode: collectData.paymentMode,
        referenceNumber: collectData.referenceNumber,
        notes: collectData.notes
      });
      setIsCollectModalOpen(false);
      await fetchAccounts();
      // If drawer is open, refresh selectedAccount
      if (isScheduleOpen) {
        const updated = await api.getFinanceAccounts();
        const found = (updated?.data || []).find(a => a._id === selectedAccount._id);
        if (found) setSelectedAccount(found);
      }
    } catch (err) {
      setErrorMsg(err.message || 'Failed to record EMI payment.');
    } finally {
      setSubmitting(false);
    }
  };

  // Open Seizure Modal
  const handleOpenSeizure = (account) => {
    setSelectedAccount(account);
    setSeizureData({
      vehicleSeizedStatus: account.vehicleSeizedStatus === 'Normal' ? 'Notice Issued' : account.vehicleSeizedStatus,
      seizureDate: new Date().toISOString().substring(0, 10),
      remarks: account.seizureRemarks || 'Non-payment of outstanding balance'
    });
    setErrorMsg('');
    setIsSeizeModalOpen(true);
  };

  // Submit Seizure Status Change
  const handleSeizureSubmit = async (e) => {
    e.preventDefault();
    try {
      setSubmitting(true);
      await api.updateFinanceStatus(selectedAccount._id, seizureData);
      setIsSeizeModalOpen(false);
      await fetchAccounts();
    } catch (err) {
      setErrorMsg(err.message || 'Failed to update seizure status.');
    } finally {
      setSubmitting(false);
    }
  };

  // Submit New Finance Account
  const handleCreateSubmit = async (e) => {
    e.preventDefault();
    if (!newAccount.customerName || !newAccount.registrationNumber || !newAccount.financeAmount) {
      setErrorMsg('Please enter Customer Name, Vehicle Reg No, and Finance Amount.');
      return;
    }
    try {
      setSubmitting(true);
      await api.createFinanceAccount(newAccount);
      setIsCreateModalOpen(false);
      // Reset form
      setNewAccount({
        customerName: '',
        customerMobile: '',
        customerAddress: '',
        vehicleName: '',
        registrationNumber: '',
        financeProvider: 'In-House Finance',
        financeDate: new Date().toISOString().substring(0, 10),
        financeAmount: 300000,
        interestRate: 12,
        totalTenureMonths: 18,
        firstDueDate: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString().substring(0, 10),
        graceDays: 30,
        latePenalty: 500,
        notes: ''
      });
      await fetchAccounts();
    } catch (err) {
      setErrorMsg(err.message || 'Failed to create finance account.');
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
            <h1 className="text-2xl sm:text-3xl font-bold text-[#141413] tracking-tight">Institutional & Showroom Finance</h1>
            <span className="px-2 py-0.5 text-[0.75rem] font-bold bg-[#f0efe9] text-[#55534e] rounded border border-[#e0dfd8]">
              Module 2
            </span>
          </div>
          <p className="text-[0.875rem] font-medium text-[#4b5563] mt-1">
            Vehicle financing, EMI schedules &amp; overdue tracking.
          </p>
        </div>
        <button
          onClick={() => { setErrorMsg(''); setIsCreateModalOpen(true); }}
          className="inline-flex items-center justify-center gap-2 bg-[#141413] hover:bg-[#2b2a27] text-white px-4 py-2.5 rounded-lg text-xs font-semibold tracking-wide transition-colors"
        >
          <Plus size={15} />
          Create Finance Account
        </button>
      </div>

      {/* KPI Cards — Spacious & Balanced */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5 sm:gap-6">
        <div className="settings-card panel-card p-5 sm:p-6 rounded-2xl shadow-xs border">
          <span className="text-xs font-bold text-[#374151] dark:text-slate-300 uppercase tracking-wider block">Disbursed Portfolio</span>
          <span className="text-2xl sm:text-3xl font-black text-[#1d4ed8] dark:text-blue-400 mt-2 block">₹{totalFinanced.toLocaleString('en-IN')}</span>
          <span className="text-xs font-semibold text-[#4b5563] dark:text-slate-400 mt-1 block">{accounts.length} Total Accounts</span>
        </div>
        <div className="settings-card panel-card p-5 sm:p-6 rounded-2xl shadow-xs border">
          <span className="text-xs font-bold text-[#374151] dark:text-slate-300 uppercase tracking-wider block">Total Outstanding</span>
          <span className="text-2xl sm:text-3xl font-black text-[#c81e1e] dark:text-red-400 mt-2 block">₹{totalOutstanding.toLocaleString('en-IN')}</span>
          <span className="text-xs font-semibold text-[#4b5563] dark:text-slate-400 mt-1 block">Principal &amp; Accrued Interest</span>
        </div>
        <div className="settings-card panel-card p-5 sm:p-6 rounded-2xl shadow-xs border">
          <span className="text-xs font-bold text-[#374151] dark:text-slate-300 uppercase tracking-wider block">Active Accounts</span>
          <span className="text-2xl sm:text-3xl font-black text-[#15803d] dark:text-emerald-400 mt-2 block">{activeCount}</span>
          <span className="text-xs font-semibold text-[#4b5563] dark:text-slate-400 mt-1 block">Regular Repayment Cycle</span>
        </div>
        <div className="settings-card panel-card p-5 sm:p-6 rounded-2xl shadow-xs border">
          <span className="text-xs font-bold text-[#374151] dark:text-slate-300 uppercase tracking-wider block">Overdue / Seizure Alert</span>
          <span className="text-2xl sm:text-3xl font-black text-[#c2410c] dark:text-amber-400 mt-2 block">{overdueCount}</span>
          <span className="text-xs font-semibold text-[#4b5563] dark:text-slate-400 mt-1 block">Delinquent accounts</span>
        </div>
      </div>

      {/* Control Bar */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-4 settings-card panel-card p-4 sm:p-5 rounded-2xl shadow-xs border">
        <div className="relative flex-1">
          <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#8a8882]" />
          <input
            type="text"
            placeholder="Search by customer, phone, vehicle, reg no (e.g. CG-04-...).."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full bg-[#fbfbfa] border border-[#e6e5e1] rounded-lg pl-9 pr-3 py-1.5 text-xs text-[#141413] focus:outline-none focus:border-[#141413] transition-colors"
          />
        </div>
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 sm:pb-0">
          {[
            { id: 'ALL', label: 'All Accounts' },
            { id: 'ACTIVE', label: 'Active' },
            { id: 'BOUNCED', label: `⚠️ Bounced (${bouncedCount})` },
            { id: 'OVERDUE', label: 'Overdue / Alerts' },
            { id: 'SEIZED', label: 'Seized / Notice' },
            { id: 'CLOSED', label: 'Closed (Settled)' },
          ].map(t => (
            <button
              key={t.id}
              onClick={() => setStatusFilter(t.id)}
              className={`px-3 py-1.5 text-xs font-medium rounded-lg whitespace-nowrap transition-colors ${
                statusFilter === t.id 
                  ? 'bg-[#141413] text-white' 
                  : 'bg-[#fbfbfa] text-[#7a7872] hover:bg-[#f0efe9] border border-[#e6e5e1]'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {/* SECTION BANNER: Institutional Finance Portfolio */}
      <div className="flex items-center justify-between px-4 py-3 bg-purple-50/70 dark:bg-purple-950/40 border border-purple-200/70 dark:border-purple-900/40 rounded-xl shadow-2xs">
        <div className="flex items-center gap-2.5">
          <span className="w-2.5 h-2.5 rounded-full bg-[#7e22ce]"></span>
          <h2 className="text-[0.82rem] font-bold text-purple-950 dark:text-purple-200 uppercase tracking-wider">
            Finance Accounts &amp; Loan Ledger
          </h2>
          <span className="text-xs font-semibold px-2 py-0.5 rounded-md bg-purple-100/80 dark:bg-purple-900/60 text-purple-800 dark:text-purple-300">
            {filteredAccounts.length} Accounts
          </span>
        </div>
        <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
          Amortization &amp; EMI Repayment Records
        </div>
      </div>

      {/* Main Table */}
      <div className="bg-white rounded-xl border border-[#e6e5e1] shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-[#fbfbfa] border-b border-[#e6e5e1] text-[#7a7872] uppercase tracking-wider font-semibold text-[0.68rem]">
                <th className="py-3 px-4">Account Ref / Reg No</th>
                <th className="py-3 px-4">Customer & Contact</th>
                <th className="py-3 px-4">Vehicle Details</th>
                <th className="py-3 px-4">Finance Details</th>
                <th className="py-3 px-4">Monthly EMI</th>
                <th className="py-3 px-4">Outstanding Bal</th>
                <th className="py-3 px-4">Seizure / Status</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#f0efe9]">
              {loading ? (
                <tr>
                  <td colSpan={8} className="py-12 text-center text-[#8a8882]">Loading finance accounts from MongoDB Atlas...</td>
                </tr>
              ) : filteredAccounts.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-12 text-center text-[#8a8882]">
                    No finance accounts found matching the criteria. Click "Create Finance Account" to disburse an account.
                  </td>
                </tr>
              ) : (
                filteredAccounts.map((acc) => {
                  const isDelinquent = acc.vehicleSeizedStatus !== 'Normal';
                  return (
                    <tr key={acc._id} className="hover:bg-[#fbfbfa] transition-colors">
                      <td className="py-3.5 px-4 font-mono">
                        <div className="font-bold text-[#141413]">{acc.accountNumber}</div>
                        <div className="mt-1"><span className="vehicle-plate-badge">{acc.registrationNumber || 'N/A'}</span></div>
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="font-bold text-sm text-[#141413]">{acc.customerName}</div>
                        <div className="text-xs text-[#7a7872]">{acc.customerMobile}</div>
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="font-semibold text-[#141413]">{acc.vehicleName}</div>
                        <div className="text-xs text-[#8a8882]">{acc.financeProvider}</div>
                      </td>
                      <td className="py-3.5 px-4 num-tabular">
                        <div className="font-bold text-[#141413]">₹{(acc.financeAmount || 0).toLocaleString('en-IN')}</div>
                        <div className="text-xs text-[#7a7872]">
                          {acc.interestRate}% p.a. · {acc.totalTenureMonths} Mo
                        </div>
                      </td>
                      <td className="py-3.5 px-4 num-tabular">
                        <div className="font-bold text-[#141413]">₹{(acc.monthlyEmi || 0).toLocaleString('en-IN')}</div>
                        <div className="text-xs text-[#8a8882]">
                          Paid: {acc.paidTenureMonths || 0}/{acc.totalTenureMonths}
                        </div>
                      </td>
                      <td className="py-3.5 px-4 num-tabular">
                        <div className="font-black text-sm text-[#c81e1e] dark:text-red-400">
                          ₹{(acc.outstandingAmount || 0).toLocaleString('en-IN')}
                        </div>
                        {acc.overdueCharges > 0 && (
                          <div className="text-xs text-[#b45309] font-bold">
                            Penalty: ₹{acc.overdueCharges.toLocaleString('en-IN')}
                          </div>
                        )}
                        <div className="text-[0.65rem] text-[#8a8882]">
                          {(acc.emiSchedule || acc.installments || []).some(i => i.status === 'Overdue')
                            ? `${acc.graceDays || 30} din ho gaye · bounce mark karo`
                            : `Notice ${acc.graceDays || 30} din baad`}
                        </div>
                      </td>
                      <td className="py-3.5 px-4">
                        {acc.isAccountClosed ? (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[0.65rem] font-semibold bg-[#e6f4ea] text-[#137333]">
                            <CheckCircle2 size={11} /> Settled
                          </span>
                        ) : isDelinquent ? (
                          <button
                            onClick={() => handleOpenSeizure(acc)}
                            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[0.65rem] font-semibold bg-[#fef3c7] text-[#92400e] hover:underline"
                          >
                            <ShieldAlert size={11} /> {acc.vehicleSeizedStatus}
                          </button>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[0.65rem] font-medium bg-[#f0efe9] text-[#55534e]">
                            Active
                          </span>
                        )}
                      </td>
                      <td className="py-3.5 px-4 text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            onClick={() => handleViewSchedule(acc)}
                            className="px-2.5 py-1 text-[0.7rem] font-medium bg-[#f0efe9] hover:bg-[#e6e5e1] text-[#141413] rounded-md transition-colors"
                          >
                            Schedule
                          </button>
                          {!acc.isAccountClosed && (
                            <button
                              onClick={() => handleOpenCollect(acc)}
                              className="px-2.5 py-1 text-[0.7rem] font-semibold bg-[#141413] hover:bg-[#2b2a27] text-white rounded-md transition-colors"
                            >
                              Collect EMI
                            </button>
                          )}
                          {acc.customerMobile && (
                            <button
                              type="button"
                              onClick={() => shareEmiDueReminder({
                                customerName: acc.customerName,
                                customerMobile: acc.customerMobile,
                                accountNumber: acc.accountNumber,
                                vehicleName: acc.vehicleName,
                                registrationNumber: acc.registrationNumber,
                                monthlyEmi: acc.monthlyEmi,
                                dueDate: acc.nextDueDate,
                                outstandingAmount: acc.outstandingAmount,
                                isOverdue: isDelinquent
                              })}
                              className="p-1 text-[#25D366] hover:bg-[#25D366]/10 rounded transition-colors"
                              title="Send EMI Reminder / Notice via WhatsApp"
                            >
                              <WhatsAppIcon size={14} />
                            </button>
                          )}
                          <button
                            onClick={() => handleOpenSeizure(acc)}
                            className="p-1 text-[#7a7872] hover:text-[#c81e1e] transition-colors"
                            title="Seizure Tracking"
                          >
                            <ShieldAlert size={15} />
                          </button>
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

      {/* ================= DRAWER: EMI SCHEDULE VIEWER ================= */}
      {isScheduleOpen && selectedAccount && (
        <div className="fixed inset-0 z-50 flex justify-end bg-black/40 backdrop-blur-xs">
          <div className="w-full max-w-2xl bg-white h-full shadow-2xl flex flex-col animate-in slide-in-from-right duration-200">
            {/* Drawer Header */}
            <div className="p-4 border-b border-[#e6e5e1] flex items-center justify-between bg-[#fbfbfa]">
              <div>
                <h3 className="text-sm font-bold text-[#141413] flex items-center gap-2">
                  <Landmark size={16} className="text-[#c81e1e]" />
                  EMI Amortization Schedule · {selectedAccount.accountNumber}
                </h3>
                <p className="text-xs text-[#7a7872] mt-0.5">
                  {selectedAccount.customerName} · {selectedAccount.vehicleName} ({selectedAccount.registrationNumber})
                </p>
              </div>
              <button 
                onClick={() => setIsScheduleOpen(false)}
                className="p-1 rounded-md text-[#7a7872] hover:bg-[#e6e5e1] transition-colors"
              >
                <X size={18} />
              </button>
            </div>

            {/* Quick Summary Pill Bar */}
            <div className="px-4 py-2 border-b border-[#e6e5e1] flex flex-wrap items-center gap-2 text-xs">
              <span className="text-[#7a7872]">Grace</span>
              <select
                value={selectedAccount.graceDays || 30}
                onChange={async (e) => {
                  const saved = await api.updateFinanceStatus(selectedAccount._id || selectedAccount.financeId, {
                    graceDays: Number(e.target.value),
                    latePenalty: selectedAccount.latePenalty ?? 500
                  });
                  setSelectedAccount(saved);
                  await fetchAccounts();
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
                defaultValue={selectedAccount.latePenalty ?? 500}
                key={selectedAccount.latePenalty ?? 500}
                onBlur={async (e) => {
                  const saved = await api.updateFinanceStatus(selectedAccount._id || selectedAccount.financeId, {
                    graceDays: selectedAccount.graceDays || 30,
                    latePenalty: Number(e.target.value || 0)
                  });
                  setSelectedAccount(saved);
                  await fetchAccounts();
                }}
                className="w-24 bg-white border border-[#e6e5e1] rounded px-2 py-1"
              />
            </div>
            <div className="p-3 bg-[#f5f4ef] border-b border-[#e6e5e1] grid grid-cols-1 sm:grid-cols-3 gap-2 text-center text-xs">
              <div>
                <span className="text-[#8a8882] text-[0.65rem] uppercase block">Principal</span>
                <span className="font-semibold text-[#141413]">₹{selectedAccount.financeAmount.toLocaleString('en-IN')}</span>
              </div>
              <div>
                <span className="text-[#8a8882] text-[0.65rem] uppercase block">Total EMI / Mo</span>
                <span className="font-semibold text-[#141413]">₹{selectedAccount.monthlyEmi.toLocaleString('en-IN')}</span>
              </div>
              <div>
                <span className="text-[#8a8882] text-[0.65rem] uppercase block">Balance Due</span>
                <span className="font-bold text-[#c81e1e]">₹{selectedAccount.outstandingAmount.toLocaleString('en-IN')}</span>
              </div>
            </div>

            {/* Schedule List */}
            <div className="flex-1 overflow-y-auto p-4 space-y-2">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="bg-[#fbfbfa] border-b border-[#e6e5e1] text-[#7a7872] font-semibold text-[0.68rem] uppercase">
                    <th className="py-2 px-3">#</th>
                    <th className="py-2 px-3">Due Date</th>
                    <th className="py-2 px-3">Installment</th>
                    <th className="py-2 px-3">Paid Amount</th>
                    <th className="py-2 px-3">Status</th>
                    <th className="py-2 px-3 text-right">Paid Date / Receipt</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#f0efe9]">
                  {(selectedAccount.installments || selectedAccount.emiSchedule || []).map((inst) => {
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
                                title="Mark installment as Cheque / ECS Bounced"
                              >
                                Mark Bounced
                              </button>
                            )}
                            {isBounced && (
                              <button
                                type="button"
                                onClick={() => shareEmiBouncedNotice({
                                  customerName: selectedAccount.customerName,
                                  customerMobile: selectedAccount.customerMobile,
                                  accountNumber: selectedAccount.accountNumber || selectedAccount.financeId,
                                  vehicleName: selectedAccount.vehicleName,
                                  registrationNumber: selectedAccount.registrationNumber,
                                  installmentNo: inst.installmentNo || inst.emiNumber,
                                  amount: inst.installmentAmount || inst.amount,
                                  bounceCharge: inst.bounceCharge || 500,
                                  bounceReason: inst.bounceReason || 'Cheque / Mandate Return',
                                  totalOutstanding: selectedAccount.outstandingAmount
                                })}
                                className="p-1 rounded bg-rose-100 text-rose-700 hover:bg-rose-200 transition-all"
                                title="Send Cheque Bounced Notice via WhatsApp"
                              >
                                <WhatsAppIcon size={12} />
                              </button>
                            )}
                            {isPaid && (
                              <button
                                type="button"
                                onClick={() => shareEmiPaymentReceipt({
                                  customerName: selectedAccount.customerName,
                                  customerMobile: selectedAccount.customerMobile,
                                  accountNumber: selectedAccount.accountNumber || selectedAccount.financeId,
                                  vehicleName: selectedAccount.vehicleName,
                                  registrationNumber: selectedAccount.registrationNumber,
                                  amountPaid: inst.paidAmount || inst.installmentAmount || inst.amount,
                                  paymentMode: inst.paymentMode || 'Cash',
                                  remainingOutstanding: selectedAccount.outstandingAmount,
                                  paidDate: inst.paidDate || inst.paymentDate
                                })}
                                className="p-1 rounded bg-[#25D366]/10 text-[#25D366] hover:bg-[#25D366] hover:text-white transition-all"
                                title="Send Receipt via WhatsApp"
                              >
                                <WhatsAppIcon size={12} />
                              </button>
                            )}
                            {isOverdue && !isBounced && (
                              <button
                                type="button"
                                onClick={() => shareEmiDueReminder({
                                  customerName: selectedAccount.customerName,
                                  customerMobile: selectedAccount.customerMobile,
                                  accountNumber: selectedAccount.accountNumber || selectedAccount.financeId,
                                  vehicleName: selectedAccount.vehicleName,
                                  registrationNumber: selectedAccount.registrationNumber,
                                  monthlyEmi: inst.installmentAmount || inst.amount,
                                  dueDate: inst.dueDate,
                                  outstandingAmount: selectedAccount.outstandingAmount,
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
            </div>

            {/* Drawer Footer */}
            <div className="p-4 border-t border-[#e6e5e1] bg-[#fbfbfa] flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <button
                  onClick={() => {
                    window.print();
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#141413] border border-[#e6e5e1] rounded-lg hover:bg-white"
                >
                  <Printer size={13} /> Print
                </button>
                <button
                  type="button"
                  onClick={() => shareEmiDueReminder({
                    customerName: selectedAccount.customerName,
                    customerMobile: selectedAccount.customerMobile,
                    accountNumber: selectedAccount.accountNumber,
                    vehicleName: selectedAccount.vehicleName,
                    registrationNumber: selectedAccount.registrationNumber,
                    monthlyEmi: selectedAccount.monthlyEmi,
                    dueDate: selectedAccount.nextDueDate || (selectedAccount.installments?.find(i => i.status !== 'Paid')?.dueDate),
                    outstandingAmount: selectedAccount.outstandingAmount,
                    isOverdue: selectedAccount.vehicleSeizedStatus !== 'Normal' || selectedAccount.overdueCharges > 0
                  })}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold bg-[#25D366] hover:bg-[#1ebd59] text-white rounded-lg transition-colors shadow-xs"
                  title="Send EMI Reminder / Notice to customer's WhatsApp"
                >
                  <WhatsAppIcon size={13} /> Send WhatsApp Reminder
                </button>
              </div>
              {!selectedAccount.isAccountClosed && (
                <button
                  onClick={() => {
                    handleOpenCollect(selectedAccount);
                  }}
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
      {isCollectModalOpen && selectedAccount && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-md bg-white rounded-xl shadow-xl overflow-hidden border border-[#e6e5e1]">
            <div className="p-4 border-b border-[#e6e5e1] flex items-center justify-between bg-[#fbfbfa]">
              <div>
                <h3 className="text-sm font-bold text-[#141413]">Collect EMI / Installment Payment</h3>
                <p className="text-[0.7rem] text-[#7a7872] mt-0.5">
                  {selectedAccount.accountNumber} · {selectedAccount.customerName}
                </p>
              </div>
              <button 
                onClick={() => setIsCollectModalOpen(false)}
                className="p-1 rounded text-[#7a7872] hover:bg-[#e6e5e1]"
              >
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
                  <span>Total Outstanding:</span>
                  <span className="font-bold text-[#c81e1e]">₹{selectedAccount.outstandingAmount.toLocaleString('en-IN')}</span>
                </div>
                <div className="flex justify-between text-xs text-[#7a7872]">
                  <span>Standard Monthly EMI:</span>
                  <span className="font-semibold text-[#141413]">₹{selectedAccount.monthlyEmi.toLocaleString('en-IN')}</span>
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
                  max={selectedAccount.outstandingAmount}
                  value={collectData.amount}
                  onChange={(e) => setCollectData({ ...collectData, amount: e.target.value })}
                  className="w-full bg-[#fbfbfa] border border-[#e6e5e1] rounded-lg px-3 py-2 text-xs font-semibold text-[#141413] focus:outline-none focus:border-[#141413]"
                  placeholder="Enter collected amount"
                />
                <p className="text-[0.65rem] text-[#8a8882] mt-1">
                  Supports partial collections. Unpaid remainder stays marked as Partial.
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
                  <option value="Bank Transfer">Bank Transfer (NEFT / RTGS)</option>
                  <option value="UPI">UPI / Google Pay / PhonePe</option>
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
                  placeholder="e.g. UPI-929384920 or REC-0091"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#141413] mb-1">
                  Notes / Narration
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
                  {submitting ? 'Recording...' : 'Confirm Receipt & Post to Ledger'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ================= MODAL: SEIZURE & RECOVERY TRACKING ================= */}
      {isSeizeModalOpen && selectedAccount && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-md bg-white rounded-xl shadow-xl overflow-hidden border border-[#e6e5e1]">
            <div className="p-4 border-b border-[#e6e5e1] flex items-center justify-between bg-[#fbfbfa]">
              <div className="flex items-center gap-2">
                <ShieldAlert size={16} className="text-[#c81e1e]" />
                <h3 className="text-sm font-bold text-[#141413]">Delinquency & Vehicle Seizure</h3>
              </div>
              <button onClick={() => setIsSeizeModalOpen(false)} className="text-[#7a7872] hover:bg-[#e6e5e1] p-1 rounded">
                <X size={16} />
              </button>
            </div>

            <form onSubmit={handleSeizureSubmit} className="p-4 space-y-3.5">
              {errorMsg && (
                <div className="p-2.5 bg-red-50 text-red-700 text-xs rounded-md border border-red-200">
                  {errorMsg}
                </div>
              )}

              <div>
                <label className="block text-xs font-medium text-[#141413] mb-1">
                  Seizure / Delinquency Status *
                </label>
                <select
                  value={seizureData.vehicleSeizedStatus}
                  onChange={(e) => setSeizureData({ ...seizureData, vehicleSeizedStatus: e.target.value })}
                  className="w-full bg-[#fbfbfa] border border-[#e6e5e1] rounded-lg px-3 py-2 text-xs text-[#141413] focus:outline-none focus:border-[#141413]"
                >
                  <option value="Normal">Normal (No Legal Action)</option>
                  <option value="Notice Issued">Notice Issued (Final 7-Day Warning)</option>
                  <option value="Seized">Seized (Vehicle in Showroom Yard)</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#141413] mb-1">
                  Action Date
                </label>
                <input
                  type="date"
                  value={seizureData.seizureDate}
                  onChange={(e) => setSeizureData({ ...seizureData, seizureDate: e.target.value })}
                  className="w-full bg-[#fbfbfa] border border-[#e6e5e1] rounded-lg px-3 py-2 text-xs text-[#141413] focus:outline-none focus:border-[#141413]"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#141413] mb-1">
                  Remarks / Legal Yard Reference
                </label>
                <textarea
                  rows={3}
                  value={seizureData.remarks}
                  onChange={(e) => setSeizureData({ ...seizureData, remarks: e.target.value })}
                  className="w-full bg-[#fbfbfa] border border-[#e6e5e1] rounded-lg px-3 py-2 text-xs text-[#141413] focus:outline-none focus:border-[#141413]"
                  placeholder="Details of legal notice or vehicle storage bay location"
                />
              </div>

              <div className="pt-2 flex items-center justify-end gap-2 border-t border-[#e6e5e1]">
                <button
                  type="button"
                  onClick={() => setIsSeizeModalOpen(false)}
                  className="px-3 py-1.5 text-xs text-[#7a7872] hover:bg-[#f0efe9] rounded-lg"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-4 py-2 bg-[#c81e1e] hover:bg-[#a51818] text-white text-xs font-semibold rounded-lg disabled:opacity-50"
                >
                  {submitting ? 'Updating...' : 'Update Seizure Status'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ================= MODAL: CREATE FINANCE ACCOUNT ================= */}
      {isCreateModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 overflow-y-auto">
          <div className="w-full max-w-xl bg-white rounded-xl shadow-xl overflow-hidden border border-[#e6e5e1] my-8">
            <div className="p-4 border-b border-[#e6e5e1] flex items-center justify-between bg-[#fbfbfa]">
              <div className="flex items-center gap-2">
                <Landmark size={18} className="text-[#141413]" />
                <h3 className="text-sm font-bold text-[#141413]">Disburse New Finance Account</h3>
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

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-xs font-medium text-[#141413] mb-1">
                    Customer Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={newAccount.customerName}
                    onChange={(e) => setNewAccount({ ...newAccount, customerName: e.target.value })}
                    className="w-full bg-[#fbfbfa] border border-[#e6e5e1] rounded-lg px-3 py-2 text-xs text-[#141413] focus:outline-none focus:border-[#141413]"
                    placeholder="e.g. Ramesh Agrawal"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#141413] mb-1">
                    Mobile Number *
                  </label>
                  <input
                    type="text"
                    required
                    value={newAccount.customerMobile}
                    onChange={(e) => setNewAccount({ ...newAccount, customerMobile: e.target.value })}
                    className="w-full bg-[#fbfbfa] border border-[#e6e5e1] rounded-lg px-3 py-2 text-xs text-[#141413] focus:outline-none focus:border-[#141413]"
                    placeholder="e.g. 9827100000"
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
                    value={newAccount.vehicleName}
                    onChange={(e) => setNewAccount({ ...newAccount, vehicleName: e.target.value })}
                    className="w-full bg-[#fbfbfa] border border-[#e6e5e1] rounded-lg px-3 py-2 text-xs text-[#141413] focus:outline-none focus:border-[#141413]"
                    placeholder="e.g. Hyundai Creta SX"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#141413] mb-1">
                    Registration Number *
                  </label>
                  <input
                    type="text"
                    required
                    value={newAccount.registrationNumber}
                    onChange={(e) => setNewAccount({ ...newAccount, registrationNumber: e.target.value.toUpperCase() })}
                    className="w-full bg-[#fbfbfa] border border-[#e6e5e1] rounded-lg px-3 py-2 text-xs font-mono text-[#141413] focus:outline-none focus:border-[#141413]"
                    placeholder="e.g. CG-04-MB-1234"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                <div>
                  <label className="block text-xs font-medium text-[#141413] mb-1">
                    Finance Amount (₹) *
                  </label>
                  <input
                    type="number"
                    required
                    min="10000"
                    value={newAccount.financeAmount}
                    onChange={(e) => setNewAccount({ ...newAccount, financeAmount: Number(e.target.value) })}
                    className="w-full bg-[#fbfbfa] border border-[#e6e5e1] rounded-lg px-3 py-2 text-xs font-semibold text-[#141413] focus:outline-none focus:border-[#141413]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#141413] mb-1">
                    Interest Rate (% p.a.) *
                  </label>
                  <input
                    type="number"
                    required
                    step="0.5"
                    value={newAccount.interestRate}
                    onChange={(e) => setNewAccount({ ...newAccount, interestRate: Number(e.target.value) })}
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
                    max="84"
                    value={newAccount.totalTenureMonths}
                    onChange={(e) => setNewAccount({ ...newAccount, totalTenureMonths: Number(e.target.value) })}
                    className="w-full bg-[#fbfbfa] border border-[#e6e5e1] rounded-lg px-3 py-2 text-xs text-[#141413] focus:outline-none focus:border-[#141413]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-xs font-medium text-[#141413] mb-1">
                    Finance Provider
                  </label>
                  <select
                    value={newAccount.financeProvider}
                    onChange={(e) => setNewAccount({ ...newAccount, financeProvider: e.target.value })}
                    className="w-full bg-[#fbfbfa] border border-[#e6e5e1] rounded-lg px-3 py-2 text-xs text-[#141413] focus:outline-none focus:border-[#141413]"
                  >
                    <option value="In-House Finance">Maa Durga In-House Finance</option>
                    <option value="HDFC Bank">HDFC Bank Auto Loan</option>
                    <option value="ICICI Bank">ICICI Bank Vehicle Finance</option>
                    <option value="State Bank of India">SBI Car Loan</option>
                    <option value="Mahindra Finance">Mahindra & Mahindra Finance</option>
                    <option value="Cholamandalam">Cholamandalam Investment</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#141413] mb-1">
                    First EMI Due Date *
                  </label>
                  <input
                    type="date"
                    required
                    value={newAccount.firstDueDate}
                    onChange={(e) => setNewAccount({ ...newAccount, firstDueDate: e.target.value })}
                    className="w-full bg-[#fbfbfa] border border-[#e6e5e1] rounded-lg px-3 py-2 text-xs text-[#141413] focus:outline-none focus:border-[#141413]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-xs font-medium text-[#141413] mb-1">
                    Kitne din baad pata chale
                  </label>
                  <select
                    value={newAccount.graceDays || 30}
                    onChange={(e) => setNewAccount({ ...newAccount, graceDays: Number(e.target.value) })}
                    className="w-full bg-[#fbfbfa] border border-[#e6e5e1] rounded-lg px-3 py-2 text-xs text-[#141413] focus:outline-none focus:border-[#141413]"
                  >
                    <option value={30}>30 days</option>
                    <option value={50}>50 days</option>
                    <option value={90}>90 days</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#141413] mb-1">
                    Bounce charge (₹)
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={newAccount.latePenalty ?? 500}
                    onChange={(e) => setNewAccount({ ...newAccount, latePenalty: Number(e.target.value) })}
                    className="w-full bg-[#fbfbfa] border border-[#e6e5e1] rounded-lg px-3 py-2 text-xs text-[#141413] focus:outline-none focus:border-[#141413]"
                  />
                </div>
              </div>
              <p className="text-[0.65rem] text-[#7a7872] -mt-1">Due date par charge nahi banta. 30, 50 ya 90 din baad notice aata hai. Paisa tab katega jab bounce mark karoge.</p>

              <div>
                <label className="block text-xs font-medium text-[#141413] mb-1">
                  Customer Address (Raipur / CG)
                </label>
                <input
                  type="text"
                  value={newAccount.customerAddress}
                  onChange={(e) => setNewAccount({ ...newAccount, customerAddress: e.target.value })}
                  className="w-full bg-[#fbfbfa] border border-[#e6e5e1] rounded-lg px-3 py-2 text-xs text-[#141413] focus:outline-none focus:border-[#141413]"
                  placeholder="e.g. Shankar Nagar, Raipur, Chhattisgarh"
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
                  {submitting ? 'Generating Schedule...' : 'Disburse & Generate Amortization'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      {/* ================= MODAL: RECORD BOUNCED EMI ================= */}
      {isBounceModalOpen && selectedInst && selectedAccount && (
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
                <div className="text-[0.72rem] text-[#7a7872]">Customer: <strong className="text-[#141413]">{selectedAccount.customerName}</strong></div>
                <div className="text-[0.72rem] text-[#7a7872]">Vehicle: <strong className="text-[#141413]">{selectedAccount.registrationNumber} ({selectedAccount.vehicleName})</strong></div>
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
                <span className="text-[0.65rem] text-[#7a7872] mt-0.5 block">Standard bank cheque return penalty is ₹500 (automatically added to customer balance).</span>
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
                  <option value="Stop Payment Notice from Customer">Stop Payment Notice from Customer</option>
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
