import React, { useState, useEffect, useMemo } from 'react';
import {
  Landmark, Search, Filter, Plus, Calendar, DollarSign,
  CheckCircle2, Clock, AlertTriangle, ShieldAlert, ArrowRight,
  Printer, X, ChevronRight, User, Car, FileText, Check, Eye
} from 'lucide-react';
import { api } from '../api';
import { shareEmiPaymentReceipt, shareEmiDueReminder } from '../utils/whatsapp';

const WhatsAppIcon = ({ size = 14, className = "" }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="currentColor"
    className={className}
  >
    <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413Z" />
  </svg>
);

const getFinanceBreakdown = (acc) => {
  if (!acc) {
    return {
      schedule: [], totalTenure: 0, paidCount: 0, emiAmt: 0,
      totalPayable: 0, totalPaid: 0, baseRemaining: 0,
      autoOverdue: 0, manualOverdue: 0, manualOverdueLog: [], lateFeePerMonth: 200, outstanding: 0,
      nextDueDate: null, overdueCount: 0, overdueLog: []
    };
  }
  const schedule = acc.emiSchedule || acc.installments || [];
  const totalTenure = Number(acc.totalTenureMonths || acc.totalEMI || schedule.length || 0);
  const paidCount = Number(acc.paidTenureMonths || schedule.filter(i => i.status === 'Paid').length);
  const emiAmt = Number(acc.monthlyEmi || acc.emiAmount || schedule[0]?.installmentAmount || schedule[0]?.amount || 0);
  const totalPayable = Number(acc.totalPayable || (emiAmt * (totalTenure || 1)) || 0);
  const schedulePaid = schedule.reduce((s, i) => s + Number(i.paidAmount || 0), 0);
  const totalPaid = Number(acc.totalPaid ?? schedulePaid);
  const baseRemaining = Math.max(0, totalPayable - Math.min(schedulePaid, totalPayable));
  const overdueLog = Array.isArray(acc.overdueInterestLog) ? acc.overdueInterestLog : [];
  const manualOverdueLog = Array.isArray(acc.manualOverdueLog) ? acc.manualOverdueLog : [];
  const lateFeePerMonth = Number(acc.lateFeePerMonth ?? 200);
  const autoOverdue = Number(acc.autoOverdueInterest ?? overdueLog.reduce((s, l) => s + Number(l.interestAmount || 0), 0));
  const manualOverdue = Number(acc.manualOverdueInterest ?? manualOverdueLog.reduce((s, m) => s + Number(m.amount || 0), 0));
  const totalOverdueCharged = autoOverdue + manualOverdue;
  const overduePaid = Math.min(totalOverdueCharged, Math.max(0, totalPaid - schedulePaid));
  const unpaidOverdue = Math.max(0, totalOverdueCharged - overduePaid);
  const explicitPenaltyPaidSum = schedule.reduce((s, i) => s + Number(i.penaltyPaid || 0), 0);
  let remUnattributedCredit = Math.max(0, overduePaid - explicitPenaltyPaidSum);
  const overdueLogWithStatus = overdueLog.map((log) => {
    const amt = Number(log.interestAmount || 0);
    const instMatch = schedule.find(i => Number(i.emiNumber || i.installmentNo) === Number(log.emiNumber));
    const explicitPaid = Math.min(amt, Math.max(0, Number(instMatch?.penaltyPaid || 0)));
    const extraFifo = Math.min(Math.max(0, amt - explicitPaid), Math.max(0, remUnattributedCredit));
    remUnattributedCredit -= extraFifo;
    const feePaid = explicitPaid + extraFifo;
    const feeUnpaid = Math.max(0, amt - feePaid);
    return { ...log, feePaid, feeUnpaid, isSettled: amt > 0 && feeUnpaid === 0 };
  });
  const outstanding = Number(acc.outstandingAmount ?? Math.max(0, baseRemaining + unpaidOverdue));
  const lastInstDue = schedule.length > 0 ? schedule[schedule.length - 1]?.dueDate : null;
  const isPostTenureOverdue = Boolean(
    lastInstDue &&
    new Date(lastInstDue).getTime() < Date.now() &&
    baseRemaining > 0 &&
    !(acc.isAccountClosed || acc.accountClosedStatus === 'Closed' || acc.accountClosedStatus === 'Settled')
  );
  const nextPending = schedule.find(i => i.status !== 'Paid');
  const overdueCount = schedule.filter(i => i.status === 'Overdue').length;
  const monthlyInterestRate = Number(acc.monthlyInterestRate ?? (acc.interestRate ? Number(acc.interestRate) / 12 : 2));
  const netFinanced = Number(acc.financeAmount || 0);
  const monthlyInterestAmount = Number(acc.monthlyInterestAmount || Math.round(netFinanced * (monthlyInterestRate / 100)));
  const totalInterestAmount = Number(acc.totalInterestAmount || (monthlyInterestAmount * totalTenure));
  const processingFee = Number(acc.processingFee || 0);
  const processingFeePercent = Number(acc.processingFeePercent ?? 0);
  const baseLoanAmount = Number(acc.baseLoanAmount || (Number(acc.vehiclePrice || 0) > 0 ? Math.max(0, Number(acc.vehiclePrice) - Number(acc.downPayment || 0)) : Math.max(0, netFinanced - processingFee)));
  const remainingMonths = Math.max(0, totalTenure - paidCount);
  const suggestedForecloseRebate = remainingMonths * monthlyInterestAmount;
  return {
    schedule, totalTenure, paidCount, emiAmt, totalPayable, totalPaid, schedulePaid,
    baseRemaining, autoOverdue, manualOverdue, totalOverdueCharged, overduePaid, unpaidOverdue,
    overdueLogWithStatus, isPostTenureOverdue, manualOverdueLog, lateFeePerMonth, outstanding,
    nextDueDate: nextPending?.dueDate || acc.nextDueDate || null,
    overdueCount, overdueLog,
    monthlyInterestRate, monthlyInterestAmount, totalInterestAmount,
    processingFee, processingFeePercent, baseLoanAmount,
    remainingMonths, suggestedForecloseRebate
  };
};

const computeCollectPreview = (account, paymentDateStr) => {
  const cb = getFinanceBreakdown(account);
  const sched = cb.schedule || [];
  const nextPending = sched.find(i => i.status !== 'Paid');
  const fullEmiDue = nextPending
    ? Math.max(0, Number(nextPending.installmentAmount || nextPending.amount || 0) - Number(nextPending.paidAmount || 0))
    : 0;
  const graceDays = Number(account?.graceDays || account?.gracePeriodDays || 7);
  const ratePerMo = cb.lateFeePerMonth;
  let lateMonths = 0;
  let thisEmiLateCharge = 0;
  if (nextPending && nextPending.dueDate && paymentDateStr) {
    const dueDt = new Date(nextPending.dueDate);
    dueDt.setHours(0, 0, 0, 0);
    const duePlusGraceMs = dueDt.getTime() + graceDays * 86400000;
    const payDt = new Date(`${paymentDateStr}T12:00:00`);
    payDt.setHours(0, 0, 0, 0);
    if (payDt.getTime() > duePlusGraceMs) {
      const lateDays = Math.floor((payDt.getTime() - duePlusGraceMs) / 86400000);
      lateMonths = Math.max(1, Math.ceil(lateDays / 30));
      thisEmiLateCharge = lateMonths * ratePerMo;
    }
  }
  const existingForNextUnpaid = nextPending
    ? Number(cb.overdueLogWithStatus.find(l => Number(l.emiNumber) === Number(nextPending.emiNumber || nextPending.installmentNo))?.feeUnpaid || 0)
    : 0;
  const prevUnpaidOverdue = Math.max(0, cb.unpaidOverdue - existingForNextUnpaid);
  return {
    cb,
    nextPending,
    fullEmiDue,
    graceDays,
    lateMonths,
    thisEmiLateCharge,
    prevUnpaidOverdue
  };
};

export default function FinanceManagement({ settings = {} }) {
  const defaultNewFinanceAccount = () => {
    const procPct = Number(settings?.financeProcessingFeePercent ?? 10);
    const mRate = Number(settings?.defaultMonthlyInterestRate ?? 2);
    const base = 30000;
    const fee = Math.round(base * (procPct / 100));
    return {
      customerName: '',
      customerMobile: '',
      customerAddress: '',
      vehicleName: '',
      registrationNumber: '',
      financeProvider: settings?.defaultFinanceProvider || 'HDFC Bank Auto Finance',
      financeDate: new Date().toISOString().substring(0, 10),
      vehiclePrice: 60000,
      downPayment: 30000,
      processingFeePercent: procPct,
      processingFee: fee,
      financeAmount: base + fee,
      monthlyInterestRate: mRate,
      interestRate: Number((mRate * 12).toFixed(2)),
      totalTenureMonths: Number(settings?.defaultFinanceTenure ?? 10),
      firstDueDate: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString().substring(0, 10),
      graceDays: Number(settings?.defaultGraceDays ?? 7),
      lateFeePerMonth: Number(settings?.defaultLateFeePerMonth ?? 200),
      notes: ''
    };
  };
  const [accounts, setAccounts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');

  // Drawer / Modals
  const [selectedAccount, setSelectedAccount] = useState(null);
  const [isScheduleOpen, setIsScheduleOpen] = useState(false);
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [isCollectModalOpen, setIsCollectModalOpen] = useState(false);
  const [isEarlyCloseModalOpen, setIsEarlyCloseModalOpen] = useState(false);
  const [isScheduleFullScreen, setIsScheduleFullScreen] = useState(false);
  const [isViewModalOpen, setIsViewModalOpen] = useState(false);
  const [isViewFullScreen, setIsViewFullScreen] = useState(false);
  const [editTermsData, setEditTermsData] = useState(null);
  const [manualOverdueForm, setManualOverdueForm] = useState(null);
  const [dueFeePayData, setDueFeePayData] = useState(null);
  const [editingDateIdx, setEditingDateIdx] = useState(null);
  const [emiReceiptData, setEmiReceiptData] = useState(null);
  const [earlyCloseData, setEarlyCloseData] = useState({
    interestRebate: 0,
    paymentMode: 'Cash',
    remarks: 'Early Closure / Foreclosure Settlement'
  });
  const [isSeizeModalOpen, setIsSeizeModalOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  // Collect Modal Form
  const [collectData, setCollectData] = useState({
    amount: '',
    includeOverdue: true,
    paymentDate: new Date().toISOString().slice(0, 10),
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
  const [newAccount, setNewAccount] = useState(defaultNewFinanceAccount);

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
        (acc.accountNumber || acc.financeId || '').toLowerCase().includes(q) ||
        (acc.customerName || acc.customer || '').toLowerCase().includes(q) ||
        (acc.registrationNumber || '').toLowerCase().includes(q) ||
        (acc.vehicleName || '').toLowerCase().includes(q) ||
        (acc.customerMobile || acc.customerPhone || '').toLowerCase().includes(q);

      const isClosed = acc.isAccountClosed || acc.accountClosedStatus === 'Closed' || acc.accountClosedStatus === 'Settled';
      let matchesFilter = true;
      if (statusFilter === 'ACTIVE') matchesFilter = !isClosed && acc.vehicleSeizedStatus === 'Normal';
      else if (statusFilter === 'OVERDUE') matchesFilter = (acc.overdueCharges > 0 || (acc.installments || acc.emiSchedule || []).some(i => i.status === 'Overdue'));
      else if (statusFilter === 'SEIZED') matchesFilter = acc.vehicleSeizedStatus === 'Seized' || acc.vehicleSeizedStatus === 'Notice Issued';
      else if (statusFilter === 'CLOSED') matchesFilter = isClosed;

      return matchesSearch && matchesFilter;
    });
  }, [accounts, search, statusFilter]);

  // Metric Computations
  const totalFinanced = useMemo(() => accounts.reduce((acc, curr) => acc + (curr.financeAmount || 0), 0), [accounts]);
  const totalOutstanding = useMemo(() => accounts.reduce((acc, curr) => acc + (curr.outstandingAmount || 0), 0), [accounts]);
  const activeCount = useMemo(() => accounts.filter(a => !(a.isAccountClosed || a.accountClosedStatus === 'Closed' || a.accountClosedStatus === 'Settled')).length, [accounts]);
  const overdueCount = useMemo(() => accounts.filter(a => a.overdueCharges > 0 || a.vehicleSeizedStatus !== 'Normal' || (a.emiSchedule || a.installments || []).some(i => i.status === 'Overdue')).length, [accounts]);

  // Open Schedule Drawer
  const handleViewSchedule = (account) => {
    setSelectedAccount(account);
    setIsScheduleOpen(true);
  };

  // Open Collect Modal
  const handleOpenCollect = (account) => {
    setSelectedAccount(account);
    const todayStr = new Date().toISOString().slice(0, 10);
    const preview = computeCollectPreview(account, todayStr);
    const emiAmt = preview.fullEmiDue > 0
      ? preview.fullEmiDue
      : Number(account.outstandingAmount || 0);
    const lateAmt = preview.thisEmiLateCharge;
    setCollectData({
      emiAmount: emiAmt,
      lateCharge: lateAmt,
      includePrevOverdue: false,
      amount: emiAmt + lateAmt,
      paymentDate: todayStr,
      paymentMode: 'Cash',
      referenceNumber: `REC-${Date.now().toString().slice(-6)}`,
      notes: `Installment payment for ${account.registrationNumber}`
    });
    setErrorMsg('');
    setIsCollectModalOpen(true);
  };

  // Open Due Fee Settlement Modal for a specific late EMI
  const openDueFeeModal = (emiNumber, feeDueAmt, dueDateLabel = '') => {
    if (!selectedAccount) return;
    setDueFeePayData({
      emiNumber,
      dueAmount: Number(feeDueAmt || 0),
      amount: Number(feeDueAmt || 0),
      dueDateLabel,
      paymentDate: new Date().toISOString().slice(0, 10),
      paymentMode: 'Cash',
      referenceNumber: `FEE-${Date.now().toString().slice(-6)}`,
      notes: `Late fee settlement for EMI #${emiNumber} (${selectedAccount.registrationNumber})`
    });
  };

  // Submit Collect EMI
  const handleCollectSubmit = async (e) => {
    e.preventDefault();
    if (!collectData.amount || Number(collectData.amount) <= 0) {
      setErrorMsg('Please enter a valid collection amount.');
      return;
    }
    const preview = computeCollectPreview(selectedAccount, collectData.paymentDate);
    const totalPaidNum = Number(collectData.amount);
    const lateNum = Math.max(0, Number(collectData.lateCharge || 0));
    const overduePaidAmount = preview.fullEmiDue === 0 ? totalPaidNum : Math.min(totalPaidNum, lateNum);
    try {
      setSubmitting(true);
      await api.collectFinanceEmi(selectedAccount._id, {
        amount: totalPaidNum,
        paymentDate: collectData.paymentDate,
        paymentMode: collectData.paymentMode,
        referenceNumber: collectData.referenceNumber,
        notes: collectData.notes,
        overduePaidAmount
      });
      const paidAmt = Number(collectData.amount || 0);
      setIsCollectModalOpen(false);
      const updatedList = await api.getFinanceAccounts();
      const allAccs = Array.isArray(updatedList) ? updatedList : (updatedList?.data || []);
      const freshAcc = allAccs.find(a => a._id === selectedAccount._id) || selectedAccount;
      const b = getFinanceBreakdown(freshAcc);
      setAccounts(allAccs);
      if ((isScheduleOpen || isViewModalOpen) && freshAcc) setSelectedAccount(freshAcc);
      setEmiReceiptData({
        receiptNo: collectData.referenceNumber || `REC-${Date.now().toString().slice(-6)}`,
        date: collectData.paymentDate ? new Date(collectData.paymentDate).toLocaleDateString('en-IN') : new Date().toLocaleDateString('en-IN'),
        accountNumber: freshAcc.accountNumber || freshAcc.financeId,
        customerName: freshAcc.customerName || freshAcc.customer,
        customerMobile: freshAcc.customerMobile || freshAcc.customerPhone,
        vehicleName: freshAcc.vehicleName,
        registrationNumber: freshAcc.registrationNumber,
        paidAmount: paidAmt,
        paymentMode: collectData.paymentMode,
        baseRemaining: b.baseRemaining,
        autoOverdue: b.autoOverdue,
        manualOverdue: b.manualOverdue,
        balanceDue: freshAcc === selectedAccount ? Math.max(0, Number(selectedAccount.outstandingAmount || 0) - paidAmt) : b.outstanding,
        notes: collectData.notes
      });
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
    const baseLoan = Math.max(0, Number(newAccount.vehiclePrice || 0) - Number(newAccount.downPayment || 0));
    const netPrincipal = (Number(newAccount.vehiclePrice || 0) > 0)
      ? baseLoan + Math.max(0, Number(newAccount.processingFee || 0))
      : Number(newAccount.financeAmount || 0);
    if (!newAccount.customerName || !newAccount.registrationNumber || !netPrincipal) {
      setErrorMsg('Please enter Customer Name, Vehicle Reg No, and Finance Amount.');
      return;
    }
    try {
      setSubmitting(true);
      await api.createFinanceAccount({
        ...newAccount,
        baseLoanAmount: baseLoan,
        financeAmount: netPrincipal
      });
      setIsCreateModalOpen(false);
      // Reset form
      setNewAccount(defaultNewFinanceAccount());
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
          onClick={() => { setErrorMsg(''); setNewAccount(defaultNewFinanceAccount()); setIsCreateModalOpen(true); }}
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
            { id: 'OVERDUE', label: 'Overdue / Alerts' },
            { id: 'SEIZED', label: 'Seized / Notice' },
            { id: 'CLOSED', label: 'Closed (Settled)' },
          ].map(t => (
            <button
              key={t.id}
              onClick={() => setStatusFilter(t.id)}
              className={`px-3 py-1.5 text-xs font-medium rounded-lg whitespace-nowrap transition-colors ${statusFilter === t.id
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
                  const b = getFinanceBreakdown(acc);
                  return (
                    <tr key={acc._id} className="hover:bg-[#fbfbfa] transition-colors">
                      <td className="py-3.5 px-4 font-mono">
                        <div className="font-bold text-[#141413] text-xs">{acc.accountNumber || acc.financeId}</div>
                        <div className="mt-1"><span className="vehicle-plate-badge">{acc.registrationNumber || 'N/A'}</span></div>
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="font-bold text-sm text-[#141413]">{acc.customerName || acc.customer}</div>
                        <div className="text-xs text-[#7a7872]">{acc.customerMobile || acc.customerPhone || '—'}</div>
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="font-semibold text-[#141413]">{acc.vehicleName}</div>
                      </td>
                      <td className="py-3.5 px-4 num-tabular">
                        <div className="font-bold text-[#141413]">₹{(acc.financeAmount || 0).toLocaleString('en-IN')}</div>
                        <div className="text-xs text-[#7a7872]">
                          {acc.monthlyInterestRate !== undefined ? `${b.monthlyInterestRate}%/mo` : `${acc.interestRate}% p.a.`} · {b.totalTenure} Mo
                        </div>
                      </td>
                      <td className="py-3.5 px-4 num-tabular">
                        <div className="font-bold text-[#141413]">₹{b.emiAmt.toLocaleString('en-IN')}</div>
                        <div className="text-xs text-[#8a8882]">
                          Paid: {b.paidCount}/{b.totalTenure}
                        </div>
                      </td>
                      <td className="py-3.5 px-4 num-tabular">
                        <div className="font-black text-sm text-[#c81e1e] dark:text-red-400">
                          ₹{b.outstanding.toLocaleString('en-IN')}
                        </div>
                        {b.unpaidOverdue > 0 ? (
                          <div className="text-xs text-[#b45309] font-semibold mt-0.5">
                            Overdue: +₹{b.unpaidOverdue.toLocaleString('en-IN')}
                          </div>
                        ) : b.totalOverdueCharged > 0 ? (
                          <div className="text-xs text-[#137333] font-semibold mt-0.5">
                            Overdue Paid (₹{b.totalOverdueCharged.toLocaleString('en-IN')})
                          </div>
                        ) : null}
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
                            onClick={() => {
                              setSelectedAccount(acc);
                              setIsViewModalOpen(true);
                            }}
                            className="inline-flex items-center gap-1 px-2.5 py-1 text-[0.7rem] font-semibold bg-blue-50 hover:bg-blue-100 text-blue-700 border border-blue-200 rounded-md transition-colors"
                            title="View Full Vehicle & Finance Details"
                          >
                            <Eye size={12} /> View
                          </button>
                          <button
                            onClick={() => handleViewSchedule(acc)}
                            className="px-2.5 py-1 text-[0.7rem] font-medium bg-[#f0efe9] hover:bg-[#e6e5e1] text-[#141413] rounded-md transition-colors"
                          >
                            Schedule
                          </button>
                          {!acc.isAccountClosed && (
                            <>
                              <button
                                onClick={() => handleOpenCollect(acc)}
                                className="px-2.5 py-1 text-[0.7rem] font-semibold bg-[#141413] hover:bg-[#2b2a27] text-white rounded-md transition-colors"
                              >
                                Collect EMI
                              </button>
                              <button
                                onClick={() => {
                                  setSelectedAccount(acc);
                                  setEarlyCloseData({
                                    interestRebate: b.suggestedForecloseRebate || 0,
                                    paymentMode: 'Cash',
                                    remarks: 'Early Closure / Foreclosure Settlement'
                                  });
                                  setIsEarlyCloseModalOpen(true);
                                }}
                                className="px-2.5 py-1 text-[0.7rem] font-semibold bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 rounded-md transition-colors"
                                title="Early Closure / Manual Interest Adjustment"
                              >
                                Early Close
                              </button>
                            </>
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
        <div className={`fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs ${isScheduleFullScreen ? 'p-2' : 'p-4'}`}>
          <div className={`bg-white shadow-2xl flex flex-col overflow-hidden rounded-2xl border border-[#e6e5e1] ${isScheduleFullScreen ? 'w-full max-w-[96vw] h-[95vh]' : 'w-full max-w-4xl max-h-[88vh]'}`}>
            {/* Drawer Header */}
            <div className="p-4 border-b border-[#e6e5e1] flex items-center justify-between bg-[#fbfbfa]">
              <div>
                <h3 className="text-sm font-bold text-[#141413] flex items-center gap-2">
                  <Landmark size={16} className="text-[#c81e1e]" />
                  EMI Amortization Schedule · {selectedAccount.accountNumber}
                </h3>
                <p className="text-xs text-[#7a7872] mt-0.5">
                  {selectedAccount.customerName} · {selectedAccount.vehicleName} ({selectedAccount.registrationNumber}) · Purchased: {new Date(selectedAccount.loanStartDate || selectedAccount.createdAt || Date.now()).toLocaleDateString('en-IN')}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setIsScheduleFullScreen(!isScheduleFullScreen)}
                  className="px-2.5 py-1 rounded-md border border-[#e6e5e1] bg-white hover:bg-[#f0efe9] text-[0.7rem] font-semibold text-[#141413] transition-colors"
                >
                  {isScheduleFullScreen ? 'Exit Full Screen' : 'Full Screen'}
                </button>
                <button
                  onClick={() => setIsScheduleOpen(false)}
                  className="p-1 rounded-md text-[#7a7872] hover:bg-[#e6e5e1] transition-colors"
                >
                  <X size={16} />
                </button>
              </div>
            </div>

            {/* Quick Summary Pill Bar */}
            <div className="px-4 py-2 border-b border-[#e6e5e1] flex flex-wrap items-center gap-2 text-xs">
              <span className="text-[#7a7872]">Grace Period:</span>
              <select
                value={selectedAccount.graceDays || 7}
                onChange={async (e) => {
                  const saved = await api.updateFinanceStatus(selectedAccount._id || selectedAccount.financeId, {
                    graceDays: Number(e.target.value)
                  });
                  setSelectedAccount(saved);
                  await fetchAccounts();
                }}
                className="bg-white border border-[#e6e5e1] rounded px-2 py-1"
              >
                <option value={7}>7 days (1 Week)</option>
                <option value={15}>15 days</option>
                <option value={30}>30 days</option>
              </select>
              <span className="text-[#7a7872] ml-2">Late EMI Fee / mo (₹):</span>
              <input
                id="late-fee-per-month-input"
                type="number"
                min="0"
                defaultValue={selectedAccount.lateFeePerMonth ?? 200}
                key={selectedAccount.lateFeePerMonth ?? 200}
                className="w-20 bg-white border border-[#e6e5e1] rounded px-2 py-1 font-semibold"
              />
              <button
                type="button"
                onClick={async () => {
                  const val = Number(document.getElementById('late-fee-per-month-input')?.value ?? 200);
                  const saved = await api.updateFinanceStatus(selectedAccount._id || selectedAccount.financeId, {
                    graceDays: selectedAccount.graceDays || 7,
                    lateFeePerMonth: val
                  });
                  setSelectedAccount(saved);
                  await fetchAccounts();
                }}
                className="px-2.5 py-1 bg-[#141413] text-white text-xs font-medium rounded hover:bg-[#2a2a28]"
              >
                OK
              </button>
            </div>
            {(() => {
              const sb = getFinanceBreakdown(selectedAccount);
              return (
                <div className="p-3 bg-[#f5f4ef] border-b border-[#e6e5e1] grid grid-cols-2 sm:grid-cols-5 gap-2 text-center text-xs">
                  <div>
                    <span className="text-[#8a8882] text-[0.62rem] uppercase block">Total Payable</span>
                    <span className="font-semibold text-[#141413]">₹{sb.totalPayable.toLocaleString('en-IN')}</span>
                    <span className="block text-[0.6rem] text-[#7a7872]">Principal ₹{Number(selectedAccount.financeAmount || 0).toLocaleString('en-IN')}</span>
                  </div>
                  <div>
                    <span className="text-[#8a8882] text-[0.62rem] uppercase block">Total Paid</span>
                    <span className="font-semibold text-[#137333]">₹{sb.totalPaid.toLocaleString('en-IN')}</span>
                    <span className="block text-[0.6rem] text-[#7a7872]">EMI ₹{sb.emiAmt.toLocaleString('en-IN')}/mo</span>
                  </div>
                  <div>
                    <span className="text-[#8a8882] text-[0.62rem] uppercase block">Base Remaining</span>
                    <span className="font-semibold text-[#141413]">₹{sb.baseRemaining.toLocaleString('en-IN')}</span>
                    <span className="block text-[0.6rem] text-[#7a7872]">{sb.paidCount}/{sb.totalTenure} EMIs paid</span>
                  </div>
                  <div>
                    <span className="text-[#8a8882] text-[0.62rem] uppercase block">Unpaid Late + Overdue</span>
                    <span className="font-semibold text-[#b45309]">+₹{sb.unpaidOverdue.toLocaleString('en-IN')}</span>
                    <span className="block text-[0.6rem] text-[#7a7872]">
                      Charged: ₹{sb.totalOverdueCharged.toLocaleString('en-IN')} · Paid: ₹{sb.overduePaid.toLocaleString('en-IN')}
                    </span>
                  </div>
                  <div>
                    <span className="text-[#8a8882] text-[0.62rem] uppercase block">Final Net Due</span>
                    <span className="font-black text-sm text-[#c81e1e]">₹{sb.outstanding.toLocaleString('en-IN')}</span>
                    <span className="block text-[0.6rem] text-[#7a7872]">Base + Unpaid Overdue</span>
                  </div>
                </div>
              );
            })()}

            {/* Schedule List */}
            <div id="schedule-statement-print" className="flex-1 overflow-y-auto p-4 space-y-4">
              {(() => {
                const sbSched = getFinanceBreakdown(selectedAccount);
                return (
              <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="bg-[#fbfbfa] border-b border-[#e6e5e1] text-[#7a7872] font-semibold text-[0.68rem] uppercase">
                    <th className="py-2 px-3">#</th>
                    <th className="py-2 px-3">Due Date</th>
                    <th className="py-2 px-3">Installment</th>
                    <th className="py-2 px-3">Paid Amount</th>
                    <th className="py-2 px-3">Status</th>
                    <th className="py-2 px-3">Late Fee</th>
                    <th className="py-2 px-3 text-right">Paid Date / Receipt</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#f0efe9]">
                  {(selectedAccount.installments || selectedAccount.emiSchedule || []).map((inst, idx) => {
                    const instNo = inst.installmentNo || inst.emiNumber;
                    const isPaid = inst.status === 'Paid';
                    const isPartial = inst.status === 'Partial';
                    const isOverdue = inst.status === 'Overdue';
                    const duePlusGrace = new Date(inst.dueDate);
                    duePlusGrace.setHours(0, 0, 0, 0);
                    duePlusGrace.setDate(duePlusGrace.getDate() + Number(selectedAccount.graceDays || selectedAccount.gracePeriodDays || 7));
                    const rawPaidDate = inst.paidDate || inst.paymentDate;
                    const paidDt = rawPaidDate ? new Date(rawPaidDate) : null;
                    if (paidDt) paidDt.setHours(0, 0, 0, 0);
                    const isLatePaid = isPaid && paidDt && paidDt.getTime() > duePlusGrace.getTime();
                    const isLatePartial = isPartial && ((paidDt && paidDt.getTime() > duePlusGrace.getTime()) || Number(inst.penaltyApplied || 0) > 0);
                    const feeEntry = sbSched.overdueLogWithStatus.find(l => Number(l.emiNumber) === Number(instNo));
                    return (
                      <tr key={instNo} className={isOverdue ? 'bg-amber-50/50' : ''}>
                        <td className="py-2.5 px-3 font-medium text-[#7a7872]">{instNo}</td>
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
                          {isLatePaid ? (
                            <span className="inline-block px-3 py-1 rounded-full text-xs font-bold bg-amber-100 text-amber-800 border border-amber-300" title={`Paid after due date + ${selectedAccount.graceDays || 7}d grace (₹${selectedAccount.lateFeePerMonth ?? 200}/mo late fee)`}>
                              Paid (Late)
                            </span>
                          ) : isPaid ? (
                            <span className="inline-block px-3 py-1 rounded-full text-xs font-bold bg-[#e6f4ea] text-[#137333]">
                              Paid
                            </span>
                          ) : isPartial ? (
                            <span className={`inline-block px-3 py-1 rounded-full text-xs font-bold bg-amber-100 text-amber-800 ${isLatePartial ? 'border border-amber-300' : ''}`}>
                              Partial{isLatePartial ? ' (Late)' : ''} · Due ₹{((inst.installmentAmount || inst.amount || 0) - (inst.paidAmount || 0)).toLocaleString('en-IN')}
                            </span>
                          ) : isOverdue ? (
                            <span className="inline-block px-3 py-1 rounded-full text-xs font-bold bg-red-100 text-red-700">
                              Grace Expired
                            </span>
                          ) : (
                            <span className="inline-block px-3 py-1 rounded-full text-xs font-semibold bg-[#f0efe9] text-[#55534e]">
                              Pending
                            </span>
                          )}
                        </td>
                        <td className="py-2.5 px-3">
                          {feeEntry ? (
                            feeEntry.isSettled ? (
                              <span className="inline-block px-3 py-1 rounded-full text-xs font-bold bg-[#e6f4ea] text-[#137333]">
                                ₹{Number(feeEntry.interestAmount || 0).toLocaleString('en-IN')} Paid
                              </span>
                            ) : (
                              <button
                                type="button"
                                onClick={() => openDueFeeModal(instNo, feeEntry.feeUnpaid)}
                                className="inline-block px-3 py-1 rounded-full text-xs font-bold bg-red-50 hover:bg-red-100 text-[#c81e1e] border border-red-200 transition-colors cursor-pointer"
                                title="Click to pay due late fee"
                              >
                                ₹{Number(feeEntry.feeUnpaid).toLocaleString('en-IN')} Due
                              </button>
                            )
                          ) : inst.penaltyApplied > 0 ? (
                            <button
                              type="button"
                              onClick={() => openDueFeeModal(instNo, inst.penaltyApplied)}
                              className="inline-block px-3 py-1 rounded-full text-xs font-bold bg-amber-50 hover:bg-amber-100 text-[#b45309] border border-amber-200 cursor-pointer"
                              title="Click to pay due late fee"
                            >
                              ₹{Number(inst.penaltyApplied).toLocaleString('en-IN')} Due
                            </button>
                          ) : (
                            <span className="text-xs font-medium text-[#a09e97]">₹0</span>
                          )}
                        </td>
                        <td className="py-2.5 px-3 text-right text-[0.7rem] text-[#7a7872]">
                          <div className="flex items-center justify-end gap-1.5">
                            {(isPaid || isPartial) ? (
                              editingDateIdx === idx ? (
                                <input
                                  type="date"
                                  autoFocus
                                  value={(() => {
                                    const raw = inst.paidDate || inst.paymentDate;
                                    if (!raw) return '';
                                    const d = new Date(raw);
                                    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
                                  })()}
                                  onBlur={() => setEditingDateIdx(null)}
                                  onChange={async (e) => {
                                    const nextDate = e.target.value;
                                    if (!nextDate) return;
                                    try {
                                      const saved = await api.updateFinanceStatus(selectedAccount._id || selectedAccount.financeId, {
                                        installmentDateUpdate: { index: idx, paymentDate: `${nextDate}T12:00:00` }
                                      });
                                      setSelectedAccount(saved);
                                      setEditingDateIdx(null);
                                      if (typeof fetchAccounts === 'function') await fetchAccounts();
                                    } catch (err) {
                                      alert(err.message || 'Failed to update paid date');
                                    }
                                  }}
                                  className="px-1.5 py-0.5 rounded border border-[#141413] bg-white text-[0.68rem] font-semibold text-[#141413]"
                                />
                              ) : (
                                <span className="inline-flex items-center gap-1">
                                  <span>{inst.paidDate || inst.paymentDate ? new Date(inst.paidDate || inst.paymentDate).toLocaleDateString('en-IN') : '—'}</span>
                                  <button
                                    type="button"
                                    onClick={() => setEditingDateIdx(idx)}
                                    title="Edit Paid Date"
                                    className="p-0.5 rounded hover:bg-[#efeee9] text-[#52514d]"
                                  >
                                    ✏️
                                  </button>
                                </span>
                              )
                            ) : (
                              <span>{inst.paidDate || inst.paymentDate ? new Date(inst.paidDate || inst.paymentDate).toLocaleDateString('en-IN') : '—'}</span>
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
                            {isOverdue && (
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
                );
              })()}

              {/* Auto Late Fee Log + Manual Post-Tenure Overdue Interest */}
              {(() => {
                const sb = getFinanceBreakdown(selectedAccount);
                return (
                  <div className="space-y-3">
                    {sb.isPostTenureOverdue && (
                      <div className="p-2.5 rounded-lg border border-blue-300 bg-blue-50 flex flex-wrap items-center justify-between gap-2 text-xs">
                        <span className="font-semibold text-blue-900">
                          Tenure period ({sb.totalTenure} Mo) completed with ₹{sb.baseRemaining.toLocaleString('en-IN')} remaining — Add post-tenure overdue interest (₹{sb.monthlyInterestAmount.toLocaleString('en-IN')}/mo)?
                        </span>
                        <button
                          type="button"
                          onClick={() => setManualOverdueForm({
                            months: 1,
                            amount: sb.monthlyInterestAmount || 0,
                            reason: `${sb.totalTenure + 1}th Month Overdue Interest (Post-Tenure)`
                          })}
                          className="px-2.5 py-1 rounded bg-blue-700 text-white text-[0.68rem] font-semibold hover:bg-blue-800"
                        >
                          + Add {sb.totalTenure + 1}th Month Interest
                        </button>
                      </div>
                    )}
                    <div className="border border-amber-200 rounded-lg bg-amber-50/40 p-3 space-y-2">
                      <div className="flex items-center justify-between flex-wrap gap-2">
                        <h4 className="text-xs font-bold text-[#141413]">
                          Auto Late EMI Fee Log <span className="text-[0.65rem] font-normal text-[#7a7872]">({selectedAccount.graceDays || 7}d Grace · ₹{sb.lateFeePerMonth}/mo per late EMI)</span>
                        </h4>
                        <span className="text-xs font-bold text-[#b45309]">
                          Charged: ₹{sb.autoOverdue.toLocaleString('en-IN')} · Paid: ₹{sb.overduePaid.toLocaleString('en-IN')} · Unpaid: ₹{sb.unpaidOverdue.toLocaleString('en-IN')}
                        </span>
                      </div>
                      {sb.overdueLogWithStatus.length === 0 ? (
                        <div className="text-[0.7rem] text-[#137333] bg-[#e6f4ea] rounded px-2.5 py-1.5">
                          No late EMIs — all installments are within the due date + {selectedAccount.graceDays || 7} days grace period (₹0).
                        </div>
                      ) : (
                        <div className="overflow-x-auto">
                        <table className="w-full text-left text-[0.7rem] border-collapse bg-white rounded overflow-hidden border border-amber-200">
                          <thead>
                            <tr className="bg-amber-50 border-b border-amber-200 text-[#7a7872] uppercase text-[0.62rem]">
                              <th className="py-1.5 px-2.5">EMI # &amp; Date</th>
                              <th className="py-1.5 px-2.5">Late Months</th>
                              <th className="py-1.5 px-2.5">Rate / Mo</th>
                              <th className="py-1.5 px-2.5">Late Fee</th>
                              <th className="py-1.5 px-2.5">Status</th>
                              <th className="py-1.5 px-2.5">Reason</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-amber-100">
                            {sb.overdueLogWithStatus.map((log, lIdx) => (
                              <tr key={lIdx}>
                                <td className="py-1.5 px-2.5 font-semibold text-[#141413]">
                                  {log.emiNumber ? `EMI #${log.emiNumber} · ` : ''}{log.monthLabel} ({log.cycleDate ? new Date(log.cycleDate).toLocaleDateString('en-IN') : '—'})
                                </td>
                                <td className="py-1.5 px-2.5">{log.lateMonths || 1} mo</td>
                                <td className="py-1.5 px-2.5 text-[#7a7872]">₹{Number(log.ratePercent || sb.lateFeePerMonth).toLocaleString('en-IN')}/mo</td>
                                <td className="py-1.5 px-2.5 font-bold text-[#b45309] num-tabular">+₹{Number(log.interestAmount || 0).toLocaleString('en-IN')}</td>
                                <td className="py-1.5 px-2.5">
                                  {log.isSettled ? (
                                    <span className="inline-block px-2.5 py-1 rounded-full text-xs font-bold bg-[#e6f4ea] text-[#137333]">
                                      Paid
                                    </span>
                                  ) : (
                                    <button
                                      type="button"
                                      onClick={() => openDueFeeModal(log.emiNumber, log.feeUnpaid)}
                                      className="inline-block px-2.5 py-1 rounded-full text-xs font-bold bg-red-50 hover:bg-red-100 text-[#c81e1e] border border-red-200 cursor-pointer"
                                      title="Click to pay due fee"
                                    >
                                      Due ₹{log.feeUnpaid.toLocaleString('en-IN')} · Pay
                                    </button>
                                  )}
                                </td>
                                <td className="py-1.5 px-2.5 text-[#55534e]">{log.reason}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                        </div>
                      )}
                    </div>

                    <div className="border border-blue-200 rounded-lg bg-blue-50/30 p-3 space-y-2">
                      <div className="flex items-center justify-between flex-wrap gap-2">
                        <div>
                          <h4 className="text-xs font-bold text-[#141413]">
                            Manual Extra-Month Overdue Interest <span className="text-[0.65rem] font-normal text-[#7a7872]">(Post-Tenure e.g. 11th+ Month — Manual)</span>
                          </h4>
                        </div>
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-bold text-blue-800">Total Manual: ₹{sb.manualOverdue.toLocaleString('en-IN')}</span>
                          {!selectedAccount.isAccountClosed && (
                            <button
                              type="button"
                              onClick={() => setManualOverdueForm({
                                months: 1,
                                amount: sb.monthlyInterestAmount || 0,
                                reason: `${sb.totalTenure + 1}th Month Overdue Interest (Post-Tenure)`
                              })}
                              className="px-2 py-0.5 rounded bg-[#141413] text-white text-[0.65rem] font-semibold hover:bg-black"
                            >
                              + Add Overdue Interest
                            </button>
                          )}
                        </div>
                      </div>
                      {manualOverdueForm && (
                        <div className="p-2.5 bg-white border border-blue-200 rounded-md grid grid-cols-1 sm:grid-cols-4 gap-2 items-end">
                          <div>
                            <label className="block text-[0.62rem] text-[#55534e] mb-0.5">Extra Months</label>
                            <input
                              type="number"
                              min="1"
                              value={manualOverdueForm.months}
                              onChange={(e) => {
                                const m = Math.max(1, Number(e.target.value));
                                setManualOverdueForm({
                                  ...manualOverdueForm,
                                  months: m,
                                  amount: m * (sb.monthlyInterestAmount || 0)
                                });
                              }}
                              className="w-full px-2 py-1 border border-[#e6e5e1] rounded text-xs font-semibold"
                            />
                          </div>
                          <div>
                            <label className="block text-[0.62rem] text-[#55534e] mb-0.5">Interest Amount (₹)</label>
                            <input
                              type="number"
                              min="1"
                              value={manualOverdueForm.amount}
                              onChange={(e) => setManualOverdueForm({ ...manualOverdueForm, amount: Math.max(0, Number(e.target.value)) })}
                              className="w-full px-2 py-1 border border-[#e6e5e1] rounded text-xs font-semibold"
                            />
                          </div>
                          <div>
                            <label className="block text-[0.62rem] text-[#55534e] mb-0.5">Reason / Month Note</label>
                            <input
                              type="text"
                              value={manualOverdueForm.reason}
                              onChange={(e) => setManualOverdueForm({ ...manualOverdueForm, reason: e.target.value })}
                              className="w-full px-2 py-1 border border-[#e6e5e1] rounded text-xs"
                            />
                          </div>
                          <div className="flex gap-1.5">
                            <button
                              type="button"
                              onClick={async () => {
                                if (!manualOverdueForm.amount || manualOverdueForm.amount <= 0) return alert('Please enter a valid interest amount');
                                const saved = await api.updateFinanceStatus(selectedAccount._id || selectedAccount.financeId, {
                                  addManualOverdue: manualOverdueForm
                                });
                                setSelectedAccount(saved);
                                setManualOverdueForm(null);
                                await fetchAccounts();
                              }}
                              className="px-2.5 py-1 bg-[#137333] text-white rounded text-xs font-semibold"
                            >
                              Save
                            </button>
                            <button
                              type="button"
                              onClick={() => setManualOverdueForm(null)}
                              className="px-2 py-1 border border-[#e6e5e1] rounded text-xs"
                            >
                              Cancel
                            </button>
                          </div>
                        </div>
                      )}
                      {sb.manualOverdueLog.length === 0 ? (
                        <div className="text-[0.7rem] text-[#7a7872]">No manual extra-month overdue interest has been added.</div>
                      ) : (
                        <div className="overflow-x-auto">
                        <table className="w-full text-left text-[0.7rem] border-collapse bg-white rounded border border-blue-200">
                          <thead>
                            <tr className="bg-blue-50 border-b border-blue-200 text-[#7a7872] uppercase text-[0.62rem]">
                              <th className="py-1.5 px-2.5">Date</th>
                              <th className="py-1.5 px-2.5">Extra Months</th>
                              <th className="py-1.5 px-2.5">Amount Added</th>
                              <th className="py-1.5 px-2.5">Reason</th>
                              <th className="py-1.5 px-2.5 text-right">Action</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-blue-100">
                            {sb.manualOverdueLog.map((m, mIdx) => (
                              <tr key={mIdx}>
                                <td className="py-1.5 px-2.5">{m.addedDate ? new Date(m.addedDate).toLocaleDateString('en-IN') : '—'}</td>
                                <td className="py-1.5 px-2.5">{m.months || 1} mo</td>
                                <td className="py-1.5 px-2.5 font-bold text-blue-800 num-tabular">+₹{Number(m.amount || 0).toLocaleString('en-IN')}</td>
                                <td className="py-1.5 px-2.5 text-[#55534e]">{m.reason}</td>
                                <td className="py-1.5 px-2.5 text-right">
                                  <button
                                    type="button"
                                    onClick={async () => {
                                      const saved = await api.updateFinanceStatus(selectedAccount._id || selectedAccount.financeId, { removeManualOverdueIndex: mIdx });
                                      setSelectedAccount(saved);
                                      await fetchAccounts();
                                    }}
                                    className="text-rose-600 hover:underline font-semibold"
                                  >
                                    Remove
                                  </button>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })()}
            </div>

            {/* Drawer Footer */}
            <div className="p-4 border-t border-[#e6e5e1] bg-[#fbfbfa] flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <button
                  onClick={() => {
                    const sb = getFinanceBreakdown(selectedAccount);
                    const el = document.getElementById('schedule-statement-print');
                    const w = window.open('', '_blank', 'width=900,height=700');
                    if (!w || !el) return window.print();
                    w.document.write(`<!DOCTYPE html><html><head><title>Finance Statement - ${selectedAccount.financeId || selectedAccount.accountNumber}</title><style>@page{size:A4;margin:14mm;}body{font-family:system-ui,sans-serif;color:#141413;font-size:12px;}table{width:100%;border-collapse:collapse;margin:10px 0;}th,td{border:1px solid #ddd;padding:6px 8px;text-align:left;}th{background:#f5f4ef;font-size:10px;text-transform:uppercase;}.summary{display:flex;gap:12px;background:#f5f4ef;padding:10px;border:1px solid #ddd;margin-bottom:12px;}.summary div{flex:1;}button{display:none!important;}</style></head><body><h2>Maa Durga Automobile — Finance &amp; Overdue Statement</h2><p><strong>Account:</strong> ${selectedAccount.accountNumber || selectedAccount.financeId} | <strong>Customer:</strong> ${selectedAccount.customerName || selectedAccount.customer} (${selectedAccount.customerMobile || selectedAccount.customerPhone || '—'}) | <strong>Vehicle:</strong> ${selectedAccount.vehicleName} (${selectedAccount.registrationNumber})</p><div class="summary"><div><small>Total Payable</small><br/><strong>₹${sb.totalPayable.toLocaleString('en-IN')}</strong></div><div><small>Total Paid</small><br/><strong>₹${sb.totalPaid.toLocaleString('en-IN')}</strong></div><div><small>Base Remaining</small><br/><strong>₹${sb.baseRemaining.toLocaleString('en-IN')}</strong></div><div><small>Late Fee + Overdue</small><br/><strong>+₹${(sb.autoOverdue + sb.manualOverdue).toLocaleString('en-IN')}</strong></div><div><small>Final Net Due</small><br/><strong style="color:#c81e1e;">₹${sb.outstanding.toLocaleString('en-IN')}</strong></div></div>${el.innerHTML}</body></html>`);
                    w.document.close();
                    w.focus();
                    setTimeout(() => { w.print(); w.close(); }, 300);
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#141413] border border-[#e6e5e1] rounded-lg hover:bg-white"
                >
                  <Printer size={13} /> Print Statement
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
      {isCollectModalOpen && selectedAccount && (() => {
        const preview = computeCollectPreview(selectedAccount, collectData.paymentDate || new Date().toISOString().slice(0, 10));
        const { cb, nextPending, fullEmiDue, graceDays, lateMonths, thisEmiLateCharge, prevUnpaidOverdue } = preview;
        const currentLate = Math.max(0, Number(collectData.lateCharge ?? thisEmiLateCharge));
        const currentTotalOutstanding = cb.baseRemaining + cb.unpaidOverdue;
        const postPaymentDue = Math.max(0, (currentTotalOutstanding + thisEmiLateCharge) - Number(collectData.amount || 0));
        const nextEmiNo = nextPending ? (nextPending.emiNumber || nextPending.installmentNo) : null;
        return (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 backdrop-blur-[1px] p-4">
            <div className="w-full max-w-2xl max-h-[92vh] flex flex-col bg-white rounded-2xl shadow-2xl overflow-hidden border border-[#e6e5e1]">
              {/* Header */}
              <div className="px-6 py-4 border-b border-[#e6e5e1] flex items-center justify-between bg-[#fbfbfa]">
                <div>
                  <div className="flex items-center gap-2.5 flex-wrap">
                    <h3 className="text-base font-bold text-[#141413]">Collect EMI Payment</h3>
                    <span className="px-2.5 py-0.5 rounded-full text-[0.68rem] font-bold bg-[#141413] text-white">
                      {nextEmiNo ? `EMI #${nextEmiNo} of ${cb.totalTenure}` : 'Overdue Settlement'}
                    </span>
                  </div>
                  <p className="text-xs text-[#6e6c66] mt-1">
                    <span className="font-semibold text-[#141413]">{selectedAccount.customerName || selectedAccount.customer}</span>
                    {selectedAccount.customerMobile || selectedAccount.customerPhone ? ` (${selectedAccount.customerMobile || selectedAccount.customerPhone})` : ''}
                    {' · '}
                    <span className="font-medium text-[#141413]">{selectedAccount.vehicleName || 'Vehicle'}</span>
                    {' · '}
                    <span className="font-mono font-bold text-[#141413]">{selectedAccount.registrationNumber}</span>
                    {' · '}
                    <span className="text-[#7a7872]">{selectedAccount.accountNumber || selectedAccount.financeId}</span>
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setIsCollectModalOpen(false)}
                  className="p-1.5 rounded-lg text-[#7a7872] hover:bg-[#e6e5e1] hover:text-[#141413]"
                >
                  <X size={18} />
                </button>
              </div>

              <form onSubmit={handleCollectSubmit} className="flex-1 overflow-y-auto p-6 space-y-5">
                {errorMsg && (
                  <div className="p-3 bg-red-50 text-red-700 text-xs font-medium rounded-lg border border-red-200">
                    {errorMsg}
                  </div>
                )}

                {/* Main Account Snapshot Strip */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <div className="p-3 rounded-xl bg-[#f7f6f2] border border-[#e6e5e1]">
                    <div className="text-[0.65rem] font-semibold uppercase tracking-wide text-[#7a7872]">
                      {nextEmiNo ? `EMI #${nextEmiNo} Due` : 'Monthly EMI'}
                    </div>
                    <div className="text-base font-black text-[#141413] mt-1 num-tabular">
                      ₹{(fullEmiDue || cb.emiAmt).toLocaleString('en-IN')}
                    </div>
                    <div className="text-[0.68rem] text-[#6e6c66] mt-0.5">
                      {nextPending?.dueDate ? `Due: ${new Date(nextPending.dueDate).toLocaleDateString('en-IN')}` : `${cb.paidCount}/${cb.totalTenure} Paid`}
                    </div>
                  </div>

                  <div className="p-3 rounded-xl bg-[#f7f6f2] border border-[#e6e5e1]">
                    <div className="text-[0.65rem] font-semibold uppercase tracking-wide text-[#7a7872]">Base Remaining</div>
                    <div className="text-base font-bold text-[#141413] mt-1 num-tabular">
                      ₹{cb.baseRemaining.toLocaleString('en-IN')}
                    </div>
                    <div className="text-[0.68rem] text-[#6e6c66] mt-0.5">{cb.paidCount}/{cb.totalTenure} EMIs Paid</div>
                  </div>

                  <div className={`p-3 rounded-xl border ${currentLate > 0 ? 'bg-amber-50/70 border-amber-200' : 'bg-emerald-50/60 border-emerald-200'}`}>
                    <div className="text-[0.65rem] font-semibold uppercase tracking-wide text-[#7a7872]">Late Charge</div>
                    <div className={`text-base font-bold mt-1 num-tabular ${currentLate > 0 ? 'text-[#b45309]' : 'text-[#137333]'}`}>
                      {currentLate > 0 ? `+₹${currentLate.toLocaleString('en-IN')}` : '₹0'}
                    </div>
                    <div className="text-[0.68rem] text-[#6e6c66] mt-0.5">
                      {thisEmiLateCharge > 0 ? `${lateMonths} mo past ${graceDays}d grace` : `On-Time (${graceDays}d grace)`}
                    </div>
                  </div>

                  <div className="p-3 rounded-xl bg-red-50/60 border border-red-200">
                    <div className="text-[0.65rem] font-semibold uppercase tracking-wide text-[#c81e1e]">Total Outstanding</div>
                    <div className="text-base font-black text-[#c81e1e] mt-1 num-tabular">
                      ₹{cb.outstanding.toLocaleString('en-IN')}
                    </div>
                    <div className="text-[0.68rem] text-[#7a7872] mt-0.5">
                      {cb.unpaidOverdue > 0 ? `Incl. ₹${cb.unpaidOverdue.toLocaleString('en-IN')} overdue` : 'Base balance'}
                    </div>
                  </div>
                </div>

                {/* Main Editable Collection Inputs */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-[#141413] mb-1.5">
                      Collection Date *
                    </label>
                    <input
                      type="date"
                      required
                      value={collectData.paymentDate || new Date().toISOString().slice(0, 10)}
                      onChange={(e) => {
                        const nextDate = e.target.value;
                        const nextPrev = computeCollectPreview(selectedAccount, nextDate);
                        const baseEmi = nextPrev.fullEmiDue > 0 ? nextPrev.fullEmiDue : Number(collectData.emiAmount || 0);
                        const extraPrev = collectData.includePrevOverdue ? nextPrev.prevUnpaidOverdue : 0;
                        const autoLate = nextPrev.thisEmiLateCharge + extraPrev;
                        setCollectData({
                          ...collectData,
                          paymentDate: nextDate,
                          emiAmount: baseEmi,
                          lateCharge: autoLate,
                          amount: baseEmi + autoLate
                        });
                      }}
                      className="w-full px-3.5 py-2.5 bg-[#fbfbfa] border border-[#dad8d2] rounded-xl text-sm font-semibold text-[#141413] focus:outline-none focus:border-[#141413]"
                    />
                  </div>

                  <div>
                    <div className="flex items-center justify-between mb-1.5">
                      <label className="block text-xs font-semibold text-[#141413]">
                        EMI Amount (₹) *
                      </label>
                      {fullEmiDue > 0 && (
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => {
                              const lateVal = Math.max(0, Number(collectData.lateCharge || 0));
                              setCollectData({ ...collectData, emiAmount: fullEmiDue, amount: fullEmiDue + lateVal });
                            }}
                            className="px-2 py-0.5 rounded text-[0.62rem] font-bold bg-emerald-50 text-[#137333] border border-emerald-200 hover:bg-emerald-100"
                          >
                            Full
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              const half = Math.round(fullEmiDue / 2);
                              const lateVal = Math.max(0, Number(collectData.lateCharge || 0));
                              setCollectData({ ...collectData, emiAmount: half, amount: half + lateVal });
                            }}
                            className="px-2 py-0.5 rounded text-[0.62rem] font-bold bg-amber-50 text-[#b45309] border border-amber-200 hover:bg-amber-100"
                          >
                            Half
                          </button>
                        </div>
                      )}
                    </div>
                    <input
                      type="number"
                      required
                      min="0"
                      value={collectData.emiAmount ?? fullEmiDue}
                      onChange={(e) => {
                        const nextEmi = e.target.value === '' ? '' : Math.max(0, Number(e.target.value));
                        const lateVal = Math.max(0, Number(collectData.lateCharge || 0));
                        setCollectData({
                          ...collectData,
                          emiAmount: nextEmi,
                          amount: (nextEmi === '' ? 0 : nextEmi) + lateVal
                        });
                      }}
                      className="w-full px-3.5 py-2.5 bg-[#fbfbfa] border border-[#dad8d2] rounded-xl text-sm font-bold text-[#141413] focus:outline-none focus:border-[#141413]"
                    />
                  </div>

                  <div>
                    <div className="flex items-center justify-between mb-1.5">
                      <label className="block text-xs font-semibold text-[#141413]">
                        Late Charge / Overdue (₹)
                      </label>
                      <span className={`text-[0.65rem] font-bold px-2 py-0.5 rounded-full border ${thisEmiLateCharge > 0 ? 'bg-amber-50 text-[#b45309] border-amber-200' : 'bg-emerald-50 text-[#137333] border-emerald-200'}`}>
                        {thisEmiLateCharge > 0 ? `Late (+₹${thisEmiLateCharge})` : 'On-Time (₹0)'}
                      </span>
                    </div>
                    <input
                      type="number"
                      min="0"
                      value={collectData.lateCharge ?? thisEmiLateCharge}
                      onChange={(e) => {
                        const nextLate = e.target.value === '' ? '' : Math.max(0, Number(e.target.value));
                        const emiVal = Math.max(0, Number(collectData.emiAmount ?? fullEmiDue));
                        setCollectData({
                          ...collectData,
                          lateCharge: nextLate,
                          amount: emiVal + (nextLate === '' ? 0 : nextLate)
                        });
                      }}
                      className="w-full px-3.5 py-2.5 bg-[#fbfbfa] border border-[#dad8d2] rounded-xl text-sm font-bold text-[#b45309] focus:outline-none focus:border-[#141413]"
                    />
                    {prevUnpaidOverdue > 0 && (
                      <label className="mt-1.5 inline-flex items-center gap-1.5 text-[0.7rem] font-semibold text-[#b45309] cursor-pointer select-none">
                        <input
                          type="checkbox"
                          checked={Boolean(collectData.includePrevOverdue)}
                          onChange={(e) => {
                            const checked = e.target.checked;
                            const emiVal = Math.max(0, Number(collectData.emiAmount ?? fullEmiDue));
                            const nextLate = thisEmiLateCharge + (checked ? prevUnpaidOverdue : 0);
                            setCollectData({
                              ...collectData,
                              includePrevOverdue: checked,
                              lateCharge: nextLate,
                              amount: emiVal + nextLate
                            });
                          }}
                          className="rounded border-amber-400 accent-[#141413]"
                        />
                        Include previous unpaid late/overdue (+₹{prevUnpaidOverdue.toLocaleString('en-IN')})
                      </label>
                    )}
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-[#141413] mb-1.5">
                      Total Collection Amount (₹) *
                    </label>
                    <input
                      type="number"
                      required
                      min="1"
                      value={collectData.amount}
                      onChange={(e) => setCollectData({ ...collectData, amount: e.target.value })}
                      className="w-full px-3.5 py-2.5 bg-emerald-50/40 border border-emerald-300 rounded-xl text-sm font-black text-[#141413] focus:outline-none focus:border-[#141413]"
                      placeholder="Enter total amount"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-[#141413] mb-1.5">
                      Payment Mode *
                    </label>
                    <select
                      value={collectData.paymentMode}
                      onChange={(e) => setCollectData({ ...collectData, paymentMode: e.target.value })}
                      className="w-full px-3.5 py-2.5 bg-[#fbfbfa] border border-[#dad8d2] rounded-xl text-sm font-medium text-[#141413] focus:outline-none focus:border-[#141413]"
                    >
                      <option value="Cash">Cash (Showroom Cashier)</option>
                      <option value="UPI">UPI / Google Pay / PhonePe</option>
                      <option value="Bank Transfer">Bank Transfer (NEFT / RTGS)</option>
                      <option value="Cheque">Bank Cheque</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-[#141413] mb-1.5">
                      Receipt / Transaction Ref #
                    </label>
                    <input
                      type="text"
                      value={collectData.referenceNumber}
                      onChange={(e) => setCollectData({ ...collectData, referenceNumber: e.target.value })}
                      className="w-full px-3.5 py-2.5 bg-[#fbfbfa] border border-[#dad8d2] rounded-xl text-sm font-mono text-[#141413] focus:outline-none focus:border-[#141413]"
                      placeholder="e.g. REC-123456 or UPI Ref"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#141413] mb-1.5">
                    Remarks / Notes
                  </label>
                  <input
                    type="text"
                    value={collectData.notes}
                    onChange={(e) => setCollectData({ ...collectData, notes: e.target.value })}
                    className="w-full px-3.5 py-2.5 bg-[#fbfbfa] border border-[#dad8d2] rounded-xl text-sm text-[#141413] focus:outline-none focus:border-[#141413]"
                    placeholder="Optional payment note"
                  />
                </div>

                {/* Footer with Balance Preview & Action */}
                <div className="pt-4 border-t border-[#e6e5e1] flex flex-wrap items-center justify-between gap-3">
                  <div className="text-xs">
                    <span className="text-[#7a7872]">Balance After Payment: </span>
                    <span className="font-black text-sm text-[#141413] num-tabular">₹{postPaymentDue.toLocaleString('en-IN')}</span>
                  </div>
                  <div className="flex items-center gap-2.5">
                    <button
                      type="button"
                      onClick={() => setIsCollectModalOpen(false)}
                      className="px-4 py-2 text-xs font-semibold text-[#55534e] border border-[#dad8d2] hover:bg-[#f0efe9] rounded-xl"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={submitting}
                      className="px-5 py-2.5 bg-[#141413] hover:bg-black text-white text-xs font-bold rounded-xl disabled:opacity-50 shadow-xs"
                    >
                      {submitting ? 'Recording Payment...' : 'Confirm & Print Receipt'}
                    </button>
                  </div>
                </div>
              </form>
            </div>
          </div>
        );
      })()}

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

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-xs font-medium text-[#141413] mb-1">
                    Vehicle Cost / Selling Price (₹) *
                  </label>
                  <input
                    type="number"
                    required
                    min="0"
                    value={newAccount.vehiclePrice}
                    onChange={(e) => {
                      const vPrice = Math.max(0, Number(e.target.value));
                      const dPay = Math.max(0, Number(newAccount.downPayment || 0));
                      const base = Math.max(0, vPrice - dPay);
                      const procFee = Math.round(base * (Number(newAccount.processingFeePercent ?? 10) / 100));
                      setNewAccount({
                        ...newAccount,
                        vehiclePrice: vPrice,
                        processingFee: procFee,
                        financeAmount: base + procFee
                      });
                    }}
                    className="w-full bg-[#fbfbfa] border border-[#e6e5e1] rounded-lg px-3 py-2 text-xs font-semibold text-[#141413] focus:outline-none focus:border-[#141413]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#141413] mb-1">
                    Down Payment Paid (₹)
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={newAccount.downPayment}
                    onChange={(e) => {
                      const dPay = Math.max(0, Number(e.target.value));
                      const vPrice = Math.max(0, Number(newAccount.vehiclePrice || 0));
                      const base = Math.max(0, vPrice - dPay);
                      const procFee = Math.round(base * (Number(newAccount.processingFeePercent ?? 10) / 100));
                      setNewAccount({
                        ...newAccount,
                        downPayment: dPay,
                        processingFee: procFee,
                        financeAmount: base + procFee
                      });
                    }}
                    className="w-full bg-[#fbfbfa] border border-[#e6e5e1] rounded-lg px-3 py-2 text-xs font-semibold text-[#137333] focus:outline-none focus:border-[#141413]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                <div>
                  <label className="block text-xs font-medium text-[#141413] mb-1">
                    Proc. Fee (%) <span className="text-[0.62rem] text-[#7a7872]">Non-Refund</span>
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="0.5"
                    value={newAccount.processingFeePercent}
                    onChange={(e) => {
                      const pct = Math.max(0, Number(e.target.value));
                      const base = Math.max(0, Number(newAccount.vehiclePrice || 0) - Number(newAccount.downPayment || 0));
                      const procFee = Math.round(base * (pct / 100));
                      setNewAccount({
                        ...newAccount,
                        processingFeePercent: pct,
                        processingFee: procFee,
                        financeAmount: base + procFee
                      });
                    }}
                    className="w-full bg-[#fbfbfa] border border-[#e6e5e1] rounded-lg px-3 py-2 text-xs text-[#141413] focus:outline-none focus:border-[#141413]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#141413] mb-1">
                    Proc. Fee (₹) *
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={newAccount.processingFee}
                    onChange={(e) => {
                      const fee = Math.max(0, Number(e.target.value));
                      const base = Math.max(0, Number(newAccount.vehiclePrice || 0) - Number(newAccount.downPayment || 0));
                      const pct = base > 0 ? Number(((fee / base) * 100).toFixed(2)) : 0;
                      setNewAccount({
                        ...newAccount,
                        processingFee: fee,
                        processingFeePercent: pct,
                        financeAmount: base + fee
                      });
                    }}
                    className="w-full bg-[#fbfbfa] border border-[#e6e5e1] rounded-lg px-3 py-2 text-xs font-semibold text-[#141413] focus:outline-none focus:border-[#141413]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#141413] mb-1">
                    Interest (% / month) *
                  </label>
                  <input
                    type="number"
                    required
                    min="0"
                    step="0.1"
                    value={newAccount.monthlyInterestRate}
                    onChange={(e) => {
                      const mRate = Math.max(0, Number(e.target.value));
                      setNewAccount({
                        ...newAccount,
                        monthlyInterestRate: mRate,
                        interestRate: Number((mRate * 12).toFixed(2))
                      });
                    }}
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
                  <div className="flex flex-wrap gap-1 mt-1">
                    {[{ m: 10, l: '10m' }, { m: 12, l: '1yr' }, { m: 18, l: '1.5yr' }, { m: 24, l: '2yr' }].map(opt => (
                      <button
                        key={opt.m}
                        type="button"
                        onClick={() => setNewAccount({ ...newAccount, totalTenureMonths: opt.m })}
                        className={`px-1.5 py-0.5 rounded text-[0.6rem] font-semibold border ${Number(newAccount.totalTenureMonths) === opt.m ? 'bg-[#141413] text-white border-[#141413]' : 'bg-white text-[#55534e] border-[#e6e5e1] hover:bg-[#f0efe9]'}`}
                      >
                        {opt.l}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {(() => {
                const base = Math.max(0, Number(newAccount.vehiclePrice || 0) - Number(newAccount.downPayment || 0));
                const fee = Math.max(0, Number(newAccount.processingFee || 0));
                const netPrincipal = base + fee;
                const mRate = Math.max(0, Number(newAccount.monthlyInterestRate ?? 2));
                const tenure = Math.max(1, Number(newAccount.totalTenureMonths || 10));
                const mInt = Math.round(netPrincipal * (mRate / 100));
                const totalInt = mInt * tenure;
                const totalPay = netPrincipal + totalInt;
                const emi = Math.round(totalPay / tenure);
                return (
                  <div className="p-3 rounded-lg bg-[#f5f4ef] border border-[#e6e5e1] grid grid-cols-2 sm:grid-cols-4 gap-2 text-center text-[0.7rem]">
                    <div>
                      <span className="text-[#7a7872] block text-[0.6rem] uppercase">Net Financed</span>
                      <span className="font-bold text-[#141413]">₹{netPrincipal.toLocaleString('en-IN')}</span>
                      <span className="block text-[0.58rem] text-[#7a7872]">₹{base.toLocaleString('en-IN')} + ₹{fee.toLocaleString('en-IN')} fee</span>
                    </div>
                    <div>
                      <span className="text-[#7a7872] block text-[0.6rem] uppercase">Monthly Interest</span>
                      <span className="font-bold text-[#b45309]">₹{mInt.toLocaleString('en-IN')}/mo</span>
                      <span className="block text-[0.58rem] text-[#7a7872]">{mRate}% × {tenure} Mo = ₹{totalInt.toLocaleString('en-IN')}</span>
                    </div>
                    <div>
                      <span className="text-[#7a7872] block text-[0.6rem] uppercase">Total Payable</span>
                      <span className="font-bold text-[#141413]">₹{totalPay.toLocaleString('en-IN')}</span>
                      <span className="block text-[0.58rem] text-[#7a7872]">Fee 1-time non-refund</span>
                    </div>
                    <div>
                      <span className="text-[#7a7872] block text-[0.6rem] uppercase">Monthly EMI</span>
                      <span className="font-black text-[#c81e1e] text-xs">₹{emi.toLocaleString('en-IN')}/mo</span>
                      <span className="block text-[0.58rem] text-[#7a7872]">× {tenure} Months</span>
                    </div>
                  </div>
                );
              })()}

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
                    1st EMI Start Date *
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
                    Grace Period (1 Week = 7 Days Default)
                  </label>
                  <select
                    value={newAccount.graceDays || 7}
                    onChange={(e) => setNewAccount({ ...newAccount, graceDays: Number(e.target.value) })}
                    className="w-full bg-[#fbfbfa] border border-[#e6e5e1] rounded-lg px-3 py-2 text-xs text-[#141413] focus:outline-none focus:border-[#141413]"
                  >
                    <option value={7}>7 days (1 Week)</option>
                    <option value={15}>15 days</option>
                    <option value={30}>30 days</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#141413] mb-1">
                    Late EMI Fee (₹ / month per late EMI)
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={newAccount.lateFeePerMonth ?? 200}
                    onChange={(e) => setNewAccount({ ...newAccount, lateFeePerMonth: Math.max(0, Number(e.target.value)) })}
                    className="w-full bg-[#fbfbfa] border border-[#e6e5e1] rounded-lg px-3 py-2 text-xs font-semibold text-[#141413] focus:outline-none focus:border-[#141413]"
                  />
                </div>
              </div>
              <p className="text-[0.65rem] text-[#7a7872] -mt-1">After 1 week (7 days) grace period, a flat ₹200/month late fee applies per late EMI. Extra post-tenure overdue interest can be added manually.</p>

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
      {/* Early Closure / Manual Interest Adjustment Modal */}
      {isEarlyCloseModalOpen && selectedAccount && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-xl border border-[#e5e4de] shadow-2xl w-full max-w-md overflow-hidden">
            <div className="px-5 py-3.5 bg-[#faf9f7] border-b border-[#e5e4de] flex items-center justify-between">
              <div>
                <h3 className="text-sm font-bold text-[#141413]">Early Closure &amp; Interest Adjustment</h3>
                <p className="text-[0.72rem] text-[#75736d]">
                  {selectedAccount.customerName} · {selectedAccount.accountNumber}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsEarlyCloseModalOpen(false)}
                className="p-1.5 rounded-lg hover:bg-[#efeee9] text-[#52514d]"
              >
                ✕
              </button>
            </div>
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                const base = Number(selectedAccount.outstandingAmount || 0);
                const rebate = Math.max(0, Number(earlyCloseData.interestRebate || 0));
                const finalAmount = Math.max(0, base - rebate);
                try {
                  await api.collectFinanceEmi(selectedAccount._id, {
                    amount: finalAmount,
                    paymentMode: earlyCloseData.paymentMode,
                    remarks: `${earlyCloseData.remarks} (Foreclosure Rebate: ₹${rebate})`,
                    isForeclosure: true,
                    interestRebate: rebate,
                    overduePenalty: 0
                  });
                  setIsEarlyCloseModalOpen(false);
                  const updatedList = await api.getFinanceAccounts();
                  const allAccs = Array.isArray(updatedList) ? updatedList : (updatedList?.data || []);
                  const freshAcc = allAccs.find(a => a._id === selectedAccount._id);
                  setAccounts(allAccs);
                  if ((isScheduleOpen || isViewModalOpen) && freshAcc) setSelectedAccount(freshAcc);
                } catch (err) {
                  alert(err.message || 'Failed to process early closure');
                }
              }}
              className="p-5 space-y-3.5 text-xs"
            >
              {(() => {
                const eb = getFinanceBreakdown(selectedAccount);
                return (
                  <div className="space-y-2">
                    <div className="bg-[#f6f6f4] border border-[#e5e4de] rounded-lg p-3 flex items-center justify-between">
                      <span className="text-[#52514d] font-medium">Current Outstanding</span>
                      <span className="font-bold text-[#141413] text-sm num-tabular">
                        ₹{Number(selectedAccount.outstandingAmount || 0).toLocaleString('en-IN')}
                      </span>
                    </div>
                    <div className="bg-blue-50/60 border border-blue-200 rounded-lg p-2.5 text-[0.7rem] space-y-1">
                      <div className="flex justify-between">
                        <span className="text-[#55534e]">Paid vs Remaining Months:</span>
                        <span className="font-semibold text-[#141413]">{eb.paidCount} Paid · {eb.remainingMonths} Remaining (of {eb.totalTenure} Mo)</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-[#55534e]">Foreclose Interest Benefit ({eb.remainingMonths} mo × ₹{eb.monthlyInterestAmount.toLocaleString('en-IN')}/mo):</span>
                        <span className="font-bold text-[#137333]">₹{eb.suggestedForecloseRebate.toLocaleString('en-IN')}</span>
                      </div>
                      {eb.processingFee > 0 && (
                        <div className="text-[0.64rem] text-[#b45309] font-medium pt-0.5 border-t border-blue-200/70">
                          Note: Processing Fee ₹{eb.processingFee.toLocaleString('en-IN')} ({eb.processingFeePercent}%) is 1-time Non-Refundable.
                        </div>
                      )}
                    </div>
                  </div>
                );
              })()}
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="block text-[0.72rem] font-semibold text-[#52514d]">
                    Foreclosure Interest Rebate / Discount (₹)
                  </label>
                  <button
                    type="button"
                    onClick={() => setEarlyCloseData({ ...earlyCloseData, interestRebate: getFinanceBreakdown(selectedAccount).suggestedForecloseRebate })}
                    className="text-[0.65rem] font-semibold text-blue-700 hover:underline"
                  >
                    Auto Fill (₹{getFinanceBreakdown(selectedAccount).suggestedForecloseRebate.toLocaleString('en-IN')})
                  </button>
                </div>
                <input
                  type="number"
                  min="0"
                  value={earlyCloseData.interestRebate}
                  onChange={(e) => setEarlyCloseData({ ...earlyCloseData, interestRebate: Number(e.target.value) })}
                  className="w-full px-3 py-2 bg-[#f6f6f4] border border-[#e5e4de] rounded-md font-semibold focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-[0.72rem] font-semibold text-[#52514d] mb-1">Payment Mode</label>
                <select
                  value={earlyCloseData.paymentMode}
                  onChange={(e) => setEarlyCloseData({ ...earlyCloseData, paymentMode: e.target.value })}
                  className="w-full px-3 py-2 bg-[#f6f6f4] border border-[#e5e4de] rounded-md font-semibold focus:outline-none"
                >
                  <option value="Cash">Cash</option>
                  <option value="UPI">UPI</option>
                  <option value="Bank Transfer">Bank Transfer</option>
                </select>
              </div>
              <div className="bg-emerald-50 border border-emerald-200 rounded-lg p-3 flex items-center justify-between">
                <span className="text-emerald-900 font-semibold">Final Settlement Amount</span>
                <span className="font-bold text-emerald-900 text-base num-tabular">
                  ₹{Math.max(0, Number(selectedAccount.outstandingAmount || 0) - Number(earlyCloseData.interestRebate || 0)).toLocaleString('en-IN')}
                </span>
              </div>
              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsEarlyCloseModalOpen(false)}
                  className="px-3.5 py-2 rounded-md border border-[#e5e4de] text-[#52514d] font-semibold hover:bg-[#f6f6f4]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-md bg-[#141413] hover:bg-black text-white font-bold"
                >
                  Confirm Early Closure
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      {/* ================= MODAL: VIEW FULL VEHICLE & FINANCE DETAILS ================= */}
      {isViewModalOpen && selectedAccount && (() => {
        const vb = getFinanceBreakdown(selectedAccount);
        const isClosed = selectedAccount.isAccountClosed || selectedAccount.accountClosedStatus === 'Closed' || selectedAccount.accountClosedStatus === 'Settled';
        const paidEmis = vb.schedule.filter(i => i.status === 'Paid').length;
        const pendingEmis = vb.schedule.filter(i => i.status === 'Pending').length;
        const partialEmis = vb.schedule.filter(i => i.status === 'Partial').length;
        const overdueEmis = vb.schedule.filter(i => i.status === 'Overdue').length;
        const payHist = Array.isArray(selectedAccount.paymentHistory) ? selectedAccount.paymentHistory : [];

        return (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-3 sm:p-5">
            <div className={`bg-white rounded-xl shadow-2xl flex flex-col border border-[#e6e5e1] overflow-hidden transition-all duration-200 ${isViewFullScreen ? 'w-[96vw] h-[94vh]' : 'w-full max-w-4xl max-h-[90vh]'}`}>
              {/* Modal Header */}
              <div className="p-4 border-b border-[#e6e5e1] flex items-center justify-between bg-[#fbfbfa]">
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <Car size={16} className="text-[#141413]" />
                    <h3 className="text-sm font-bold text-[#141413]">
                      Complete Vehicle &amp; Finance Details · {selectedAccount.accountNumber || selectedAccount.financeId}
                    </h3>
                    <span className={`px-2 py-0.5 rounded-full text-[0.65rem] font-semibold ${isClosed ? 'bg-[#e6f4ea] text-[#137333]' : selectedAccount.vehicleSeizedStatus !== 'Normal' ? 'bg-amber-100 text-amber-800' : 'bg-[#f0efe9] text-[#141413]'}`}>
                      {isClosed ? 'Settled / Closed' : (selectedAccount.vehicleSeizedStatus !== 'Normal' ? selectedAccount.vehicleSeizedStatus : 'Active')}
                    </span>
                  </div>
                  <p className="text-[0.72rem] text-[#7a7872] mt-0.5">
                    {selectedAccount.vehicleName} ({selectedAccount.registrationNumber}) · {selectedAccount.customerName || selectedAccount.customer}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setIsViewFullScreen(!isViewFullScreen)}
                    className="px-2.5 py-1 text-[0.7rem] font-medium text-[#141413] bg-white border border-[#e6e5e1] rounded-md hover:bg-[#f0efe9] transition-colors"
                  >
                    {isViewFullScreen ? 'Exit Full Screen' : 'Full Screen'}
                  </button>
                  <button
                    onClick={() => {
                      setIsViewModalOpen(false);
                      setEditTermsData(null);
                    }}
                    className="p-1.5 rounded-lg text-[#7a7872] hover:bg-[#e6e5e1]"
                  >
                    <X size={16} />
                  </button>
                </div>
              </div>

              {/* Scrollable Details Body */}
              <div id="vehicle-finance-view-print" className="flex-1 overflow-y-auto p-5 space-y-5 text-xs">
                {/* 1. Vehicle & Customer Details */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="p-3.5 rounded-lg border border-[#e6e5e1] bg-[#fbfbfa] space-y-1.5">
                    <div className="text-[0.68rem] font-bold uppercase tracking-wider text-[#7a7872] mb-2 flex items-center gap-1.5">
                      <Car size={13} /> Vehicle &amp; Finance Info
                    </div>
                    <div className="flex justify-between"><span className="text-[#7a7872]">Vehicle Name / Model:</span><span className="font-semibold text-[#141413]">{selectedAccount.vehicleName || '—'}</span></div>
                    <div className="flex justify-between"><span className="text-[#7a7872]">Registration Number:</span><span className="font-mono font-bold text-[#141413]">{selectedAccount.registrationNumber || '—'}</span></div>
                    <div className="flex justify-between"><span className="text-[#7a7872]">Finance Provider:</span><span className="font-semibold text-[#141413]">{selectedAccount.financeProvider || selectedAccount.emiSource || 'Showroom Finance'}</span></div>
                    <div className="flex justify-between"><span className="text-[#7a7872]">Finance / Purchase Date:</span><span className="font-semibold text-[#141413]">{selectedAccount.financeDate ? new Date(selectedAccount.financeDate).toLocaleDateString('en-IN') : '—'}</span></div>
                    <div className="flex justify-between"><span className="text-[#7a7872]">1st EMI Start Date:</span><span className="font-semibold text-[#141413]">{(selectedAccount.firstDueDate || vb.schedule[0]?.dueDate) ? new Date(selectedAccount.firstDueDate || vb.schedule[0]?.dueDate).toLocaleDateString('en-IN') : '—'}</span></div>
                    <div className="flex justify-between"><span className="text-[#7a7872]">Next EMI Due Date:</span><span className="font-semibold text-[#141413]">{vb.nextDueDate && !isClosed ? new Date(vb.nextDueDate).toLocaleDateString('en-IN') : '—'}</span></div>
                  </div>

                  <div className="p-3.5 rounded-lg border border-[#e6e5e1] bg-[#fbfbfa] space-y-1.5">
                    <div className="text-[0.68rem] font-bold uppercase tracking-wider text-[#7a7872] mb-2 flex items-center gap-1.5">
                      <User size={13} /> Customer &amp; Policy Info
                    </div>
                    <div className="flex justify-between"><span className="text-[#7a7872]">Customer Name:</span><span className="font-bold text-[#141413]">{selectedAccount.customerName || selectedAccount.customer || '—'}</span></div>
                    <div className="flex justify-between"><span className="text-[#7a7872]">Mobile Number:</span><span className="font-semibold text-[#141413]">{selectedAccount.customerMobile || selectedAccount.customerPhone || '—'}</span></div>
                    <div className="flex justify-between"><span className="text-[#7a7872]">Grace Period:</span><span className="font-semibold text-[#141413]">{selectedAccount.graceDays || 7} days (1 Week)</span></div>
                    <div className="flex justify-between"><span className="text-[#7a7872]">Late EMI Rule:</span><span className="font-semibold text-[#b45309]">₹{vb.lateFeePerMonth}/month per late EMI</span></div>
                    <div className="flex justify-between"><span className="text-[#7a7872]">Post-Tenure Overdue:</span><span className="font-semibold text-blue-700">Manual Extra-Month Interest</span></div>
                  </div>
                </div>

                {/* Vehicle Deal Price, Down Payment & Processing Fee Strip */}
                {(Number(selectedAccount.vehiclePrice || 0) > 0 || Number(selectedAccount.downPayment || 0) > 0 || vb.processingFee > 0) && (
                  <div className="space-y-2">
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 p-3 rounded-lg border border-blue-200 bg-blue-50/40 text-center">
                      <div>
                        <div className="text-[0.62rem] uppercase text-[#55534e]">
                          Vehicle Total Cost {selectedAccount.saleInvoiceNo ? `· ${selectedAccount.saleInvoiceNo}` : ''}
                        </div>
                        <div className="text-sm font-bold text-[#141413] mt-0.5 num-tabular">
                          ₹{Number(selectedAccount.vehiclePrice || (vb.baseLoanAmount + Number(selectedAccount.downPayment || 0))).toLocaleString('en-IN')}
                        </div>
                      </div>
                      <div>
                        <div className="text-[0.62rem] uppercase text-[#137333]">Down Payment Paid</div>
                        <div className="text-sm font-bold text-[#137333] mt-0.5 num-tabular">
                          − ₹{Number(selectedAccount.downPayment || 0).toLocaleString('en-IN')}
                        </div>
                        <div className="text-[0.58rem] text-[#55534e]">Balance: ₹{vb.baseLoanAmount.toLocaleString('en-IN')}</div>
                      </div>
                      <div>
                        <div className="text-[0.62rem] uppercase text-[#b45309]">Processing Fee ({vb.processingFeePercent}%)</div>
                        <div className="text-sm font-bold text-[#b45309] mt-0.5 num-tabular">
                          + ₹{vb.processingFee.toLocaleString('en-IN')}
                        </div>
                        <div className="text-[0.58rem] text-[#7a7872]">1-Time Non-Refundable</div>
                      </div>
                      <div>
                        <div className="text-[0.62rem] uppercase text-blue-800">Net Financed Principal</div>
                        <div className="text-sm font-bold text-blue-900 mt-0.5 num-tabular">
                          ₹{Number(selectedAccount.financeAmount || 0).toLocaleString('en-IN')}
                        </div>
                        <div className="text-[0.58rem] text-blue-700">₹{vb.monthlyInterestAmount.toLocaleString('en-IN')}/mo ({vb.monthlyInterestRate}%/mo)</div>
                      </div>
                    </div>
                    {!isClosed && !editTermsData && (
                      <div className="flex justify-end">
                        <button
                          type="button"
                          onClick={() => {
                            const vP = Number(selectedAccount.vehiclePrice || (vb.baseLoanAmount + Number(selectedAccount.downPayment || 0)));
                            const dP = Number(selectedAccount.downPayment || 0);
                            const base = Math.max(0, vP - dP);
                            const pPct = Number(selectedAccount.processingFeePercent ?? 10);
                            const pFee = Number(selectedAccount.processingFee || Math.round(base * (pPct / 100)));
                            const rawFirst = selectedAccount.firstDueDate || vb.schedule[0]?.dueDate;
                            const dFirst = rawFirst ? new Date(rawFirst) : new Date();
                            const firstDueStr = `${dFirst.getFullYear()}-${String(dFirst.getMonth() + 1).padStart(2, '0')}-${String(dFirst.getDate()).padStart(2, '0')}`;
                            setEditTermsData({
                              vehiclePrice: vP,
                              downPayment: dP,
                              processingFeePercent: pPct,
                              processingFee: pFee,
                              monthlyInterestRate: Number(selectedAccount.monthlyInterestRate ?? 2),
                              tenureMonths: Number(vb.totalTenure || 10),
                              firstDueDate: firstDueStr
                            });
                          }}
                          className="px-2.5 py-1 text-[0.68rem] font-semibold bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 rounded-md"
                        >
                          ✏️ Edit Formula / Tenure / EMI Start Date ({vb.totalTenure} Mo)
                        </button>
                      </div>
                    )}
                  </div>
                )}

                {/* Inline Formula & Tenure Editor */}
                {editTermsData && !isClosed && (() => {
                  const eBase = Math.max(0, Number(editTermsData.vehiclePrice || 0) - Number(editTermsData.downPayment || 0));
                  const eFee = Math.max(0, Number(editTermsData.processingFee || 0));
                  const eNet = eBase + eFee;
                  const eRate = Math.max(0, Number(editTermsData.monthlyInterestRate ?? 2));
                  const eTen = Math.max(1, Number(editTermsData.tenureMonths || 10));
                  const eMInt = Math.round(eNet * (eRate / 100));
                  const eTotInt = eMInt * eTen;
                  const eTotPay = eNet + eTotInt;
                  const eEmi = Math.round(eTotPay / eTen);
                  return (
                    <div className="p-3.5 rounded-lg border-2 border-amber-300 bg-amber-50/40 space-y-3">
                      <div className="flex items-center justify-between">
                        <span className="font-bold text-[#141413] text-xs">Edit Loan Formula (Proc. Fee, 2%/mo, Tenure &amp; 1st EMI Date)</span>
                        <button type="button" onClick={() => setEditTermsData(null)} className="text-[#7a7872] hover:text-[#141413]">✕</button>
                      </div>
                      <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2">
                        <div>
                          <label className="block text-[0.62rem] text-[#55534e] mb-0.5">Vehicle Cost</label>
                          <input
                            type="number"
                            value={editTermsData.vehiclePrice}
                            onChange={(e) => {
                              const vp = Math.max(0, Number(e.target.value));
                              const base = Math.max(0, vp - Number(editTermsData.downPayment || 0));
                              const fee = Math.round(base * (Number(editTermsData.processingFeePercent || 0) / 100));
                              setEditTermsData({ ...editTermsData, vehiclePrice: vp, processingFee: fee });
                            }}
                            className="w-full px-2 py-1 bg-white border border-[#e6e5e1] rounded text-xs font-semibold"
                          />
                        </div>
                        <div>
                          <label className="block text-[0.62rem] text-[#55534e] mb-0.5">Down Payment</label>
                          <input
                            type="number"
                            value={editTermsData.downPayment}
                            onChange={(e) => {
                              const dp = Math.max(0, Number(e.target.value));
                              const base = Math.max(0, Number(editTermsData.vehiclePrice || 0) - dp);
                              const fee = Math.round(base * (Number(editTermsData.processingFeePercent || 0) / 100));
                              setEditTermsData({ ...editTermsData, downPayment: dp, processingFee: fee });
                            }}
                            className="w-full px-2 py-1 bg-white border border-[#e6e5e1] rounded text-xs font-semibold"
                          />
                        </div>
                        <div>
                          <label className="block text-[0.62rem] text-[#55534e] mb-0.5">Proc. Fee (%)</label>
                          <input
                            type="number"
                            step="0.5"
                            value={editTermsData.processingFeePercent}
                            onChange={(e) => {
                              const pct = Math.max(0, Number(e.target.value));
                              const fee = Math.round(eBase * (pct / 100));
                              setEditTermsData({ ...editTermsData, processingFeePercent: pct, processingFee: fee });
                            }}
                            className="w-full px-2 py-1 bg-white border border-[#e6e5e1] rounded text-xs font-semibold"
                          />
                        </div>
                        <div>
                          <label className="block text-[0.62rem] text-[#55534e] mb-0.5">Proc. Fee (₹)</label>
                          <input
                            type="number"
                            value={editTermsData.processingFee}
                            onChange={(e) => {
                              const fee = Math.max(0, Number(e.target.value));
                              const pct = eBase > 0 ? Number(((fee / eBase) * 100).toFixed(2)) : 0;
                              setEditTermsData({ ...editTermsData, processingFee: fee, processingFeePercent: pct });
                            }}
                            className="w-full px-2 py-1 bg-white border border-[#e6e5e1] rounded text-xs font-semibold"
                          />
                        </div>
                        <div>
                          <label className="block text-[0.62rem] text-[#55534e] mb-0.5">Int. (%/mo)</label>
                          <input
                            type="number"
                            step="0.1"
                            value={editTermsData.monthlyInterestRate}
                            onChange={(e) => setEditTermsData({ ...editTermsData, monthlyInterestRate: Math.max(0, Number(e.target.value)) })}
                            className="w-full px-2 py-1 bg-white border border-[#e6e5e1] rounded text-xs font-semibold"
                          />
                        </div>
                        <div>
                          <label className="block text-[0.62rem] text-[#55534e] mb-0.5">Tenure (Mo)</label>
                          <input
                            type="number"
                            min="1"
                            max="84"
                            value={editTermsData.tenureMonths}
                            onChange={(e) => setEditTermsData({ ...editTermsData, tenureMonths: Math.max(1, Number(e.target.value)) })}
                            className="w-full px-2 py-1 bg-white border border-[#e6e5e1] rounded text-xs font-semibold"
                          />
                        </div>
                        <div>
                          <label className="block text-[0.62rem] text-[#55534e] mb-0.5">1st EMI Start Date</label>
                          <input
                            type="date"
                            value={editTermsData.firstDueDate || ''}
                            onChange={(e) => setEditTermsData({ ...editTermsData, firstDueDate: e.target.value })}
                            className="w-full px-1.5 py-1 bg-white border border-[#e6e5e1] rounded text-[0.7rem] font-semibold"
                          />
                        </div>
                      </div>
                      <div className="flex flex-wrap items-center justify-between gap-2 text-[0.68rem]">
                        <div className="flex items-center gap-1">
                          <span className="text-[#55534e]">Quick Tenure:</span>
                          {[{ m: 10, l: '10 Mo' }, { m: 12, l: '12 Mo (1 Yr)' }, { m: 18, l: '18 Mo (1.5 Yr)' }, { m: 24, l: '24 Mo (2 Yr)' }].map(opt => (
                            <button
                              key={opt.m}
                              type="button"
                              onClick={() => setEditTermsData({ ...editTermsData, tenureMonths: opt.m })}
                              className={`px-2 py-0.5 rounded border font-semibold ${eTen === opt.m ? 'bg-[#141413] text-white border-[#141413]' : 'bg-white text-[#55534e] border-[#e6e5e1]'}`}
                            >
                              {opt.l}
                            </button>
                          ))}
                        </div>
                        <div className="font-semibold text-[#141413]">
                          Net: ₹{eNet.toLocaleString('en-IN')} + Int: ₹{eTotInt.toLocaleString('en-IN')} (₹{eMInt}/mo) = <span className="text-[#c81e1e] font-bold">₹{eTotPay.toLocaleString('en-IN')}</span> (EMI: ₹{eEmi.toLocaleString('en-IN')}/mo)
                        </div>
                      </div>
                      <div className="flex justify-end gap-2">
                        <button type="button" onClick={() => setEditTermsData(null)} className="px-3 py-1 rounded border border-[#e6e5e1] bg-white text-xs">Cancel</button>
                        <button
                          type="button"
                          onClick={async () => {
                            try {
                              const saved = await api.updateFinanceStatus(selectedAccount._id || selectedAccount.financeId, { recalculateTerms: editTermsData });
                              setSelectedAccount(saved);
                              setEditTermsData(null);
                              await fetchAccounts();
                            } catch (err) {
                              alert(err.message || 'Failed to update loan terms');
                            }
                          }}
                          className="px-3.5 py-1 rounded bg-[#141413] text-white text-xs font-bold hover:bg-black"
                        >
                          Save &amp; Recalculate
                        </button>
                      </div>
                    </div>
                  );
                })()}

                {/* 2. Loan & Balance Breakdown Cards */}
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5 text-center">
                  <div className="p-3 rounded-lg border border-[#e6e5e1] bg-white">
                    <div className="text-[0.62rem] uppercase text-[#8a8882]">Principal Financed</div>
                    <div className="text-sm font-bold text-[#141413] mt-0.5 num-tabular">₹{Number(selectedAccount.financeAmount || 0).toLocaleString('en-IN')}</div>
                    <div className="text-[0.62rem] text-[#7a7872] flex items-center justify-center gap-1">
                      <span>{vb.monthlyInterestRate}%/mo (₹{vb.monthlyInterestAmount.toLocaleString('en-IN')}) · {vb.totalTenure} Mo</span>
                      {!isClosed && (
                        <button
                          type="button"
                          onClick={() => {
                            const vP = Number(selectedAccount.vehiclePrice || (vb.baseLoanAmount + Number(selectedAccount.downPayment || 0)));
                            const dP = Number(selectedAccount.downPayment || 0);
                            const base = Math.max(0, vP - dP);
                            const pPct = Number(selectedAccount.processingFeePercent ?? 10);
                            const pFee = Number(selectedAccount.processingFee || Math.round(base * (pPct / 100)));
                            const rawFirst = selectedAccount.firstDueDate || vb.schedule[0]?.dueDate;
                            const dFirst = rawFirst ? new Date(rawFirst) : new Date();
                            const firstDueStr = `${dFirst.getFullYear()}-${String(dFirst.getMonth() + 1).padStart(2, '0')}-${String(dFirst.getDate()).padStart(2, '0')}`;
                            setEditTermsData({
                              vehiclePrice: vP,
                              downPayment: dP,
                              processingFeePercent: pPct,
                              processingFee: pFee,
                              monthlyInterestRate: Number(selectedAccount.monthlyInterestRate ?? 2),
                              tenureMonths: Number(vb.totalTenure || 10),
                              firstDueDate: firstDueStr
                            });
                          }}
                          title="Edit Formula / Tenure / EMI Start Date"
                          className="text-[0.62rem] text-blue-600 hover:underline"
                        >
                          ✏️
                        </button>
                      )}
                    </div>
                  </div>
                  <div className="p-3 rounded-lg border border-[#e6e5e1] bg-white">
                    <div className="text-[0.62rem] uppercase text-[#8a8882]">Total Payable</div>
                    <div className="text-sm font-bold text-[#141413] mt-0.5 num-tabular">₹{vb.totalPayable.toLocaleString('en-IN')}</div>
                    <div className="text-[0.62rem] text-[#7a7872]">EMI ₹{vb.emiAmt.toLocaleString('en-IN')}/mo</div>
                  </div>
                  <div className="p-3 rounded-lg border border-emerald-200 bg-emerald-50/40">
                    <div className="text-[0.62rem] uppercase text-[#137333]">Total Paid</div>
                    <div className="text-sm font-bold text-[#137333] mt-0.5 num-tabular">₹{vb.totalPaid.toLocaleString('en-IN')}</div>
                    <div className="text-[0.62rem] text-[#137333]">{vb.paidCount}/{vb.totalTenure} EMIs paid</div>
                  </div>
                  <div className="p-3 rounded-lg border border-[#e6e5e1] bg-white">
                    <div className="text-[0.62rem] uppercase text-[#8a8882]">Base Remaining (Due)</div>
                    <div className="text-sm font-bold text-[#141413] mt-0.5 num-tabular">₹{vb.baseRemaining.toLocaleString('en-IN')}</div>
                    <div className="text-[0.62rem] text-[#7a7872]">{pendingEmis + partialEmis + overdueEmis} EMIs pending</div>
                  </div>
                  <div className="p-3 rounded-lg border border-amber-200 bg-amber-50/50">
                    <div className="text-[0.62rem] uppercase text-[#b45309]">Unpaid Late + Overdue</div>
                    <div className="text-sm font-bold text-[#b45309] mt-0.5 num-tabular">+₹{vb.unpaidOverdue.toLocaleString('en-IN')}</div>
                    <div className="text-[0.6rem] text-[#7a7872]">
                      Charged: ₹{vb.totalOverdueCharged.toLocaleString('en-IN')} | Paid: ₹{vb.overduePaid.toLocaleString('en-IN')}
                    </div>
                  </div>
                  <div className="p-3 rounded-lg border border-red-200 bg-red-50/50">
                    <div className="text-[0.62rem] uppercase text-[#c81e1e]">Final Net Due</div>
                    <div className="text-base font-black text-[#c81e1e] mt-0.5 num-tabular">₹{vb.outstanding.toLocaleString('en-IN')}</div>
                    <div className="text-[0.6rem] text-[#c81e1e]">Base + Unpaid Overdue</div>
                  </div>
                </div>

                {/* 3. Installment Status Chips */}
                <div className="flex flex-wrap items-center justify-between gap-2 p-3 rounded-lg border border-[#e6e5e1] bg-[#fbfbfa]">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-semibold text-[#141413] mr-1">EMI Status Count:</span>
                    <span className="px-3 py-1 rounded-full text-xs font-bold bg-[#e6f4ea] text-[#137333]">Paid: {paidEmis}</span>
                    <span className="px-3 py-1 rounded-full text-xs font-semibold bg-[#f0efe9] text-[#55534e]">Pending: {pendingEmis}</span>
                    {partialEmis > 0 && <span className="px-3 py-1 rounded-full text-xs font-bold bg-amber-100 text-amber-800">Unfinished Installments: {partialEmis}</span>}
                    {overdueEmis > 0 && <span className="px-3 py-1 rounded-full text-xs font-bold bg-red-100 text-red-700">Overdue: {overdueEmis}</span>}
                  </div>
                </div>

                {/* 4. Auto Late Fee (₹200/mo) + Manual Post-Tenure Overdue Interest */}
                <div className="grid grid-cols-1 gap-3">
                  {vb.isPostTenureOverdue && (
                    <div className="p-2.5 rounded-lg border border-blue-300 bg-blue-50 flex flex-wrap items-center justify-between gap-2 text-xs">
                      <span className="font-semibold text-blue-900">
                        Tenure period ({vb.totalTenure} Mo) completed with ₹{vb.baseRemaining.toLocaleString('en-IN')} remaining — Add post-tenure overdue interest (₹{vb.monthlyInterestAmount.toLocaleString('en-IN')}/mo)?
                      </span>
                      <button
                        type="button"
                        onClick={() => setManualOverdueForm({
                          months: 1,
                          amount: vb.monthlyInterestAmount || 0,
                          reason: `${vb.totalTenure + 1}th Month Overdue Interest (Post-Tenure)`
                        })}
                        className="px-2.5 py-1 rounded bg-blue-700 text-white text-[0.68rem] font-semibold hover:bg-blue-800"
                      >
                        + Add {vb.totalTenure + 1}th Month Interest
                      </button>
                    </div>
                  )}
                  <div className="border border-amber-200 rounded-lg bg-amber-50/30 p-3 space-y-2">
                    <div className="flex items-center justify-between flex-wrap gap-2">
                      <h4 className="font-bold text-[#141413]">Auto Late EMI Fee Breakdown ({selectedAccount.graceDays || 7}d Grace · ₹{vb.lateFeePerMonth}/mo per Late EMI)</h4>
                      <span className="font-bold text-[#b45309]">Charged: ₹{vb.autoOverdue.toLocaleString('en-IN')} · Paid: ₹{vb.overduePaid.toLocaleString('en-IN')} · Unpaid: ₹{vb.unpaidOverdue.toLocaleString('en-IN')}</span>
                    </div>
                    {vb.overdueLogWithStatus.length === 0 ? (
                      <div className="text-[0.7rem] text-[#137333] bg-[#e6f4ea] rounded px-2.5 py-1.5">
                        No late EMI fees — all EMIs are within the grace period ({selectedAccount.graceDays || 7} days).
                      </div>
                    ) : (
                      <div className="overflow-x-auto">
                      <table className="w-full text-left text-[0.7rem] border-collapse bg-white rounded border border-amber-200">
                        <thead>
                          <tr className="bg-amber-50 border-b border-amber-200 text-[#7a7872] uppercase text-[0.62rem]">
                            <th className="py-1.5 px-2.5">EMI # &amp; Date</th>
                            <th className="py-1.5 px-2.5">Late Months</th>
                            <th className="py-1.5 px-2.5">Rate / Mo</th>
                            <th className="py-1.5 px-2.5">Late Fee</th>
                            <th className="py-1.5 px-2.5">Status</th>
                            <th className="py-1.5 px-2.5">Reason</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-amber-100">
                          {vb.overdueLogWithStatus.map((log, idx) => (
                            <tr key={idx}>
                              <td className="py-1.5 px-2.5 font-semibold">{log.emiNumber ? `EMI #${log.emiNumber} · ` : ''}{log.monthLabel} ({log.cycleDate ? new Date(log.cycleDate).toLocaleDateString('en-IN') : '—'})</td>
                              <td className="py-1.5 px-2.5">{log.lateMonths || 1} mo</td>
                              <td className="py-1.5 px-2.5">₹{Number(log.ratePercent || vb.lateFeePerMonth).toLocaleString('en-IN')}/mo</td>
                              <td className="py-1.5 px-2.5 font-bold text-[#b45309] num-tabular">+₹{Number(log.interestAmount || 0).toLocaleString('en-IN')}</td>
                              <td className="py-1.5 px-2.5">
                                {log.isSettled ? (
                                  <span className="inline-block px-2.5 py-1 rounded-full text-xs font-bold bg-[#e6f4ea] text-[#137333]">
                                    Paid
                                  </span>
                                ) : (
                                  <button
                                    type="button"
                                    onClick={() => openDueFeeModal(log.emiNumber, log.feeUnpaid)}
                                    className="inline-block px-2.5 py-1 rounded-full text-xs font-bold bg-red-50 hover:bg-red-100 text-[#c81e1e] border border-red-200 cursor-pointer"
                                    title="Click to pay due fee"
                                  >
                                    Due ₹{log.feeUnpaid.toLocaleString('en-IN')} · Pay
                                  </button>
                                )}
                              </td>
                              <td className="py-1.5 px-2.5 text-[#55534e]">{log.reason}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                      </div>
                    )}
                  </div>

                  <div className="border border-blue-200 rounded-lg bg-blue-50/30 p-3 space-y-2">
                    <div className="flex items-center justify-between flex-wrap gap-2">
                      <h4 className="font-bold text-[#141413]">Manual Extra-Month Overdue Interest (Post-Tenure · 11th+ Month)</h4>
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-blue-800">Total Manual: ₹{vb.manualOverdue.toLocaleString('en-IN')}</span>
                        {!isClosed && (
                          <button
                            type="button"
                            onClick={() => setManualOverdueForm({
                              months: 1,
                              amount: vb.monthlyInterestAmount || 0,
                              reason: `${vb.totalTenure + 1}th Month Overdue Interest (Post-Tenure)`
                            })}
                            className="px-2.5 py-1 rounded bg-[#141413] text-white text-[0.65rem] font-semibold hover:bg-black"
                          >
                            + Add Overdue Interest
                          </button>
                        )}
                      </div>
                    </div>
                    {manualOverdueForm && (
                      <div className="p-2.5 bg-white border border-blue-200 rounded-md grid grid-cols-1 sm:grid-cols-4 gap-2 items-end">
                        <div>
                          <label className="block text-[0.62rem] text-[#55534e] mb-0.5">Extra Months</label>
                          <input
                            type="number"
                            min="1"
                            value={manualOverdueForm.months}
                            onChange={(e) => {
                              const m = Math.max(1, Number(e.target.value));
                              setManualOverdueForm({ ...manualOverdueForm, months: m, amount: m * (vb.monthlyInterestAmount || 0) });
                            }}
                            className="w-full px-2 py-1 border border-[#e6e5e1] rounded text-xs font-semibold"
                          />
                        </div>
                        <div>
                          <label className="block text-[0.62rem] text-[#55534e] mb-0.5">Interest Amount (₹)</label>
                          <input
                            type="number"
                            min="1"
                            value={manualOverdueForm.amount}
                            onChange={(e) => setManualOverdueForm({ ...manualOverdueForm, amount: Math.max(0, Number(e.target.value)) })}
                            className="w-full px-2 py-1 border border-[#e6e5e1] rounded text-xs font-semibold"
                          />
                        </div>
                        <div>
                          <label className="block text-[0.62rem] text-[#55534e] mb-0.5">Reason / Month Note</label>
                          <input
                            type="text"
                            value={manualOverdueForm.reason}
                            onChange={(e) => setManualOverdueForm({ ...manualOverdueForm, reason: e.target.value })}
                            className="w-full px-2 py-1 border border-[#e6e5e1] rounded text-xs"
                          />
                        </div>
                        <div className="flex gap-1.5">
                          <button
                            type="button"
                            onClick={async () => {
                              if (!manualOverdueForm.amount || manualOverdueForm.amount <= 0) return alert('Please enter a valid interest amount');
                              const saved = await api.updateFinanceStatus(selectedAccount._id || selectedAccount.financeId, {
                                addManualOverdue: manualOverdueForm
                              });
                              setSelectedAccount(saved);
                              setManualOverdueForm(null);
                              await fetchAccounts();
                            }}
                            className="px-2.5 py-1 bg-[#137333] text-white rounded text-xs font-semibold"
                          >
                            Save
                          </button>
                          <button
                            type="button"
                            onClick={() => setManualOverdueForm(null)}
                            className="px-2 py-1 border border-[#e6e5e1] rounded text-xs"
                          >
                            Cancel
                          </button>
                        </div>
                      </div>
                    )}
                    {vb.manualOverdueLog.length === 0 ? (
                      <div className="text-[0.7rem] text-[#7a7872]">No manual extra-month overdue interest has been added.</div>
                    ) : (
                      <div className="overflow-x-auto">
                      <table className="w-full text-left text-[0.7rem] border-collapse bg-white rounded border border-blue-200">
                        <thead>
                          <tr className="bg-blue-50 border-b border-blue-200 text-[#7a7872] uppercase text-[0.62rem]">
                            <th className="py-1.5 px-2.5">Date</th>
                            <th className="py-1.5 px-2.5">Extra Months</th>
                            <th className="py-1.5 px-2.5">Amount Added</th>
                            <th className="py-1.5 px-2.5">Reason</th>
                            <th className="py-1.5 px-2.5 text-right">Action</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-blue-100">
                          {vb.manualOverdueLog.map((m, mIdx) => (
                            <tr key={mIdx}>
                              <td className="py-1.5 px-2.5">{m.addedDate ? new Date(m.addedDate).toLocaleDateString('en-IN') : '—'}</td>
                              <td className="py-1.5 px-2.5">{m.months || 1} mo</td>
                              <td className="py-1.5 px-2.5 font-bold text-blue-800 num-tabular">+₹{Number(m.amount || 0).toLocaleString('en-IN')}</td>
                              <td className="py-1.5 px-2.5 text-[#55534e]">{m.reason}</td>
                              <td className="py-1.5 px-2.5 text-right">
                                <button
                                  type="button"
                                  onClick={async () => {
                                    const saved = await api.updateFinanceStatus(selectedAccount._id || selectedAccount.financeId, { removeManualOverdueIndex: mIdx });
                                    setSelectedAccount(saved);
                                    await fetchAccounts();
                                  }}
                                  className="text-rose-600 hover:underline font-semibold"
                                >
                                  Remove
                                </button>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                      </div>
                    )}
                  </div>
                </div>

                {/* 5. Payment History */}
                <div className="border border-[#e6e5e1] rounded-lg p-3 space-y-2">
                  <div className="flex items-center justify-between flex-wrap gap-2">
                    <h4 className="font-bold text-[#141413]">Payment Collection History ({payHist.length} Transactions)</h4>
                    <span className="font-bold text-[#137333]">Total Collected: ₹{vb.totalPaid.toLocaleString('en-IN')}</span>
                  </div>
                  {payHist.length === 0 ? (
                    <div className="text-[0.7rem] text-[#7a7872] py-2">No EMI payments have been recorded yet.</div>
                  ) : (
                    <div className="overflow-x-auto">
                    <table className="w-full text-left text-[0.7rem] border-collapse">
                      <thead>
                        <tr className="bg-[#fbfbfa] border-b border-[#e6e5e1] text-[#7a7872] uppercase text-[0.62rem]">
                          <th className="py-1.5 px-2.5">Receipt #</th>
                          <th className="py-1.5 px-2.5">Date</th>
                          <th className="py-1.5 px-2.5">Amount</th>
                          <th className="py-1.5 px-2.5">Mode</th>
                          <th className="py-1.5 px-2.5">Ref / Notes</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#f0efe9]">
                        {payHist.map((p, pIdx) => (
                          <tr key={pIdx}>
                            <td className="py-1.5 px-2.5 font-mono font-semibold">{p.receiptNo || p.paymentId || '—'}</td>
                            <td className="py-1.5 px-2.5">{p.date ? new Date(p.date).toLocaleDateString('en-IN') : '—'}</td>
                            <td className="py-1.5 px-2.5 font-bold text-[#137333] num-tabular">₹{Number(p.amount || 0).toLocaleString('en-IN')}</td>
                            <td className="py-1.5 px-2.5">{p.paymentMode || 'Cash'}</td>
                            <td className="py-1.5 px-2.5 text-[#55534e]">{p.transactionRef || p.note || '—'}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                    </div>
                  )}
                </div>

                {selectedAccount.remarks && (
                  <div className="p-3 rounded-lg border border-[#e6e5e1] bg-[#fbfbfa] text-[0.7rem] text-[#55534e]">
                    <span className="font-bold text-[#141413]">Remarks: </span>{selectedAccount.remarks}
                  </div>
                )}
              </div>

              {/* Footer Actions */}
              <div className="p-4 border-t border-[#e6e5e1] bg-[#fbfbfa] flex flex-wrap items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => {
                    const el = document.getElementById('vehicle-finance-view-print');
                    const w = window.open('', '_blank', 'width=900,height=700');
                    if (!w || !el) return window.print();
                    w.document.write(`<!DOCTYPE html><html><head><title>Vehicle Finance Details - ${selectedAccount.registrationNumber}</title><style>@page{size:A4;margin:14mm;}body{font-family:system-ui,sans-serif;color:#141413;font-size:12px;}table{width:100%;border-collapse:collapse;margin:8px 0;}th,td{border:1px solid #ddd;padding:5px 7px;text-align:left;}th{background:#f5f4ef;font-size:10px;text-transform:uppercase;}button{display:none!important;}</style></head><body><h2>Maa Durga Automobile — Complete Vehicle &amp; Finance Report</h2>${el.innerHTML}</body></html>`);
                    w.document.close();
                    w.focus();
                    setTimeout(() => { w.print(); w.close(); }, 300);
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#141413] border border-[#e6e5e1] bg-white rounded-lg hover:bg-[#f0efe9]"
                >
                  <Printer size={13} /> Print Full Details
                </button>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setIsViewModalOpen(false);
                      handleViewSchedule(selectedAccount);
                    }}
                    className="px-3 py-1.5 text-xs font-semibold bg-[#f0efe9] hover:bg-[#e6e5e1] text-[#141413] rounded-lg"
                  >
                    Open EMI Schedule
                  </button>
                  {!isClosed && (
                    <button
                      type="button"
                      onClick={() => {
                        setIsViewModalOpen(false);
                        handleOpenCollect(selectedAccount);
                      }}
                      className="px-3.5 py-1.5 text-xs font-semibold bg-[#141413] hover:bg-black text-white rounded-lg"
                    >
                      Collect EMI
                    </button>
                  )}
                </div>
              </div>
            </div>
          </div>
        );
      })()}

      {/* Printable EMI Receipt Modal */}
      {emiReceiptData && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-xl border border-[#e5e4de] shadow-2xl w-full max-w-md overflow-hidden">
            <div className="px-5 py-3.5 bg-[#141413] text-white flex items-center justify-between">
              <div>
                <h3 className="text-sm font-bold">EMI Payment Receipt</h3>
                <p className="text-[0.7rem] text-slate-300">Maa Durga Automobile · Raipur (CG)</p>
              </div>
              <button
                type="button"
                onClick={() => setEmiReceiptData(null)}
                className="p-1 rounded hover:bg-white/10 text-white"
              >
                ✕
              </button>
            </div>
            <div id="emi-receipt-print" className="p-5 space-y-3 text-xs">
              <div className="flex justify-between border-b border-[#e5e4de] pb-2">
                <div>
                  <div className="text-[#75736d]">Receipt #</div>
                  <div className="font-bold text-[#141413]">{emiReceiptData.receiptNo}</div>
                </div>
                <div className="text-right">
                  <div className="text-[#75736d]">Date</div>
                  <div className="font-bold text-[#141413]">{emiReceiptData.date}</div>
                </div>
              </div>
              <div className="space-y-1">
                <div className="flex justify-between"><span className="text-[#75736d]">Account #:</span><span className="font-semibold">{emiReceiptData.accountNumber}</span></div>
                <div className="flex justify-between"><span className="text-[#75736d]">Customer:</span><span className="font-semibold">{emiReceiptData.customerName}</span></div>
                <div className="flex justify-between"><span className="text-[#75736d]">Vehicle:</span><span className="font-semibold">{emiReceiptData.vehicleName} ({emiReceiptData.registrationNumber})</span></div>
                <div className="flex justify-between"><span className="text-[#75736d]">Payment Mode:</span><span className="font-semibold">{emiReceiptData.paymentMode}</span></div>
              </div>
              <div className="bg-emerald-50 border border-emerald-200 rounded-lg p-3 flex justify-between items-center">
                <span className="font-semibold text-emerald-900">Amount Paid</span>
                <span className="text-base font-black text-emerald-900 num-tabular">₹{emiReceiptData.paidAmount.toLocaleString('en-IN')}</span>
              </div>
              <div className="bg-[#f6f6f4] border border-[#e5e4de] rounded-lg p-3 space-y-1">
                {emiReceiptData.baseRemaining !== undefined && (
                  <div className="flex justify-between text-[0.7rem] text-[#52514d]">
                    <span>Base Balance Remaining</span>
                    <span className="font-semibold num-tabular">₹{Number(emiReceiptData.baseRemaining || 0).toLocaleString('en-IN')}</span>
                  </div>
                )}
                {Number(emiReceiptData.autoOverdue || 0) > 0 && (
                  <div className="flex justify-between text-[0.7rem] text-[#b45309]">
                    <span>Late EMI Fee (₹200/mo)</span>
                    <span className="font-semibold num-tabular">+₹{Number(emiReceiptData.autoOverdue).toLocaleString('en-IN')}</span>
                  </div>
                )}
                {Number(emiReceiptData.manualOverdue || 0) > 0 && (
                  <div className="flex justify-between text-[0.7rem] text-blue-700">
                    <span>Manual Overdue Interest</span>
                    <span className="font-semibold num-tabular">+₹{Number(emiReceiptData.manualOverdue).toLocaleString('en-IN')}</span>
                  </div>
                )}
                <div className="flex justify-between items-center pt-1 border-t border-[#e5e4de]">
                  <span className="font-semibold text-[#141413]">Net Balance Due</span>
                  <span className="text-sm font-bold text-[#c81e1e] num-tabular">₹{emiReceiptData.balanceDue.toLocaleString('en-IN')}</span>
                </div>
              </div>
            </div>
            <div className="px-5 py-3 bg-[#faf9f7] border-t border-[#e5e4de] flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setEmiReceiptData(null)}
                className="px-3.5 py-1.5 rounded-md border border-[#e5e4de] text-xs font-semibold text-[#52514d] hover:bg-[#efeee9]"
              >
                Close
              </button>
              <button
                type="button"
                onClick={() => {
                  const el = document.getElementById('emi-receipt-print');
                  const w = window.open('', '_blank', 'width=700,height=600');
                  if (!w || !el) return window.print();
                  w.document.write(`<!DOCTYPE html><html><head><title>EMI Receipt - ${emiReceiptData.receiptNo}</title><style>@page{size:A4;margin:15mm;}body{font-family:system-ui,sans-serif;color:#141413;padding:20px;max-width:480px;margin:auto;}</style></head><body><h2>Maa Durga Automobile — EMI Receipt</h2>${el.innerHTML}</body></html>`);
                  w.document.close();
                  w.focus();
                  setTimeout(() => { w.print(); w.close(); }, 300);
                }}
                className="px-4 py-1.5 rounded-md bg-[#141413] hover:bg-black text-white text-xs font-bold"
              >
                Print / Save PDF Receipt
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Collect Due Late Fee Modal (Opened by clicking Due pill) */}
      {dueFeePayData && selectedAccount && (
        <div className="fixed inset-0 z-[60] bg-black/55 backdrop-blur-[1px] flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-[#e6e5e1] shadow-2xl w-full max-w-md overflow-hidden">
            <div className="px-5 py-3.5 bg-[#fbfbfa] border-b border-[#e6e5e1] flex items-center justify-between">
              <div>
                <h3 className="text-sm font-bold text-[#141413]">
                  Pay Due Late Fee {dueFeePayData.emiNumber ? `· EMI #${dueFeePayData.emiNumber}` : ''}
                </h3>
                <p className="text-[0.7rem] text-[#6e6c66] mt-0.5">
                  {selectedAccount.customerName || selectedAccount.customer} · {selectedAccount.registrationNumber}
                  {dueFeePayData.dueDateLabel ? ` · Grace ended ${dueFeePayData.dueDateLabel}` : ''}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setDueFeePayData(null)}
                className="p-1 rounded-lg text-[#7a7872] hover:bg-[#e6e5e1]"
              >
                <X size={16} />
              </button>
            </div>
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                const amt = Number(dueFeePayData.amount || 0);
                if (!amt || amt <= 0) return alert('Please enter a valid due fee amount');
                try {
                  setSubmitting(true);
                  await api.collectFinanceEmi(selectedAccount._id, {
                    amount: amt,
                    overduePaidAmount: amt,
                    isOverdueOnly: true,
                    targetEmiNumber: dueFeePayData.emiNumber,
                    paymentDate: dueFeePayData.paymentDate,
                    paymentMode: dueFeePayData.paymentMode,
                    referenceNumber: dueFeePayData.referenceNumber,
                    notes: dueFeePayData.notes
                  });
                  const updatedList = await api.getFinanceAccounts();
                  const allAccs = Array.isArray(updatedList) ? updatedList : (updatedList?.data || []);
                  const freshAcc = allAccs.find(a => a._id === selectedAccount._id) || selectedAccount;
                  const b = getFinanceBreakdown(freshAcc);
                  setAccounts(allAccs);
                  setSelectedAccount(freshAcc);
                  setDueFeePayData(null);
                  setEmiReceiptData({
                    receiptNo: dueFeePayData.referenceNumber || `FEE-${Date.now().toString().slice(-6)}`,
                    date: dueFeePayData.paymentDate ? new Date(dueFeePayData.paymentDate).toLocaleDateString('en-IN') : new Date().toLocaleDateString('en-IN'),
                    accountNumber: freshAcc.accountNumber || freshAcc.financeId,
                    customerName: freshAcc.customerName || freshAcc.customer,
                    customerMobile: freshAcc.customerMobile || freshAcc.customerPhone,
                    vehicleName: freshAcc.vehicleName,
                    registrationNumber: freshAcc.registrationNumber,
                    paidAmount: amt,
                    paymentMode: dueFeePayData.paymentMode,
                    baseRemaining: b.baseRemaining,
                    autoOverdue: b.unpaidOverdue,
                    manualOverdue: 0,
                    balanceDue: b.outstanding,
                    notes: dueFeePayData.notes
                  });
                } catch (err) {
                  alert(err.message || 'Failed to record due fee payment');
                } finally {
                  setSubmitting(false);
                }
              }}
              className="p-5 space-y-3.5 text-xs"
            >
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[0.7rem] font-semibold text-[#141413] mb-1">Due Fee Amount (₹) *</label>
                  <input
                    type="number"
                    required
                    min="1"
                    value={dueFeePayData.amount}
                    onChange={(e) => setDueFeePayData({ ...dueFeePayData, amount: e.target.value })}
                    className="w-full px-3 py-2 bg-[#fbfbfa] border border-[#dad8d2] rounded-lg text-sm font-bold text-[#c81e1e] focus:outline-none focus:border-[#141413]"
                  />
                </div>
                <div>
                  <label className="block text-[0.7rem] font-semibold text-[#141413] mb-1">Payment Date *</label>
                  <input
                    type="date"
                    required
                    value={dueFeePayData.paymentDate}
                    onChange={(e) => setDueFeePayData({ ...dueFeePayData, paymentDate: e.target.value })}
                    className="w-full px-3 py-2 bg-[#fbfbfa] border border-[#dad8d2] rounded-lg text-sm font-semibold text-[#141413] focus:outline-none focus:border-[#141413]"
                  />
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[0.7rem] font-semibold text-[#141413] mb-1">Payment Mode *</label>
                  <select
                    value={dueFeePayData.paymentMode}
                    onChange={(e) => setDueFeePayData({ ...dueFeePayData, paymentMode: e.target.value })}
                    className="w-full px-3 py-2 bg-[#fbfbfa] border border-[#dad8d2] rounded-lg text-xs font-medium text-[#141413] focus:outline-none focus:border-[#141413]"
                  >
                    <option value="Cash">Cash</option>
                    <option value="UPI">UPI / Google Pay / PhonePe</option>
                    <option value="Bank Transfer">Bank Transfer</option>
                    <option value="Cheque">Cheque</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[0.7rem] font-semibold text-[#141413] mb-1">Receipt / Ref #</label>
                  <input
                    type="text"
                    value={dueFeePayData.referenceNumber}
                    onChange={(e) => setDueFeePayData({ ...dueFeePayData, referenceNumber: e.target.value })}
                    className="w-full px-3 py-2 bg-[#fbfbfa] border border-[#dad8d2] rounded-lg text-xs font-mono text-[#141413] focus:outline-none focus:border-[#141413]"
                  />
                </div>
              </div>
              <div>
                <label className="block text-[0.7rem] font-semibold text-[#141413] mb-1">Notes</label>
                <input
                  type="text"
                  value={dueFeePayData.notes}
                  onChange={(e) => setDueFeePayData({ ...dueFeePayData, notes: e.target.value })}
                  className="w-full px-3 py-2 bg-[#fbfbfa] border border-[#dad8d2] rounded-lg text-xs text-[#141413] focus:outline-none focus:border-[#141413]"
                />
              </div>
              <div className="pt-2 border-t border-[#e6e5e1] flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setDueFeePayData(null)}
                  className="px-3.5 py-1.5 rounded-lg border border-[#dad8d2] text-xs font-semibold text-[#55534e] hover:bg-[#f0efe9]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-4 py-2 rounded-lg bg-[#141413] hover:bg-black text-white text-xs font-bold disabled:opacity-50"
                >
                  {submitting ? 'Saving...' : 'Pay Due Fee & Update Status'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
