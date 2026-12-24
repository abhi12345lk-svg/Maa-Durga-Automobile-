import React, { useState, useEffect, useMemo } from 'react';
import {
  Building, Search, Plus, Calendar, Clock, AlertTriangle, ShieldCheck,
  Printer, X, Lock, Unlock, Eye, Banknote, Trash2, CheckCircle2, FileText
} from 'lucide-react';
import { api } from '../api';
import { shareEmiPaymentReceipt, shareEmiDueReminder } from '../utils/whatsapp';

const WhatsAppIcon = ({ size = 14, className = '' }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" className={className}>
    <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413Z" />
  </svg>
);

const toIsoDate = (d) => {
  if (!d) return new Date().toISOString().substring(0, 10);
  const dt = new Date(d);
  if (Number.isNaN(dt.getTime())) return new Date().toISOString().substring(0, 10);
  return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`;
};

const getLoanBreakdown = (loan) => {
  if (!loan) {
    return {
      schedule: [], totalTenure: 0, paidCount: 0, emiAmt: 0,
      cashHandover: 0, processingFee: 0, processingFeePercent: 0, netPrincipal: 0,
      monthlyInterestRate: 2, monthlyInterestAmount: 0, totalInterestAmount: 0,
      totalPayable: 0, totalPaid: 0, schedulePaid: 0, baseRemaining: 0,
      autoOverdue: 0, manualOverdue: 0, totalOverdueCharged: 0, overduePaid: 0, unpaidOverdue: 0,
      overdueLogWithStatus: [], isPostTenureOverdue: false, manualOverdueLog: [],
      lateFeePerMonth: 200, outstanding: 0, nextDueDate: null, overdueCount: 0,
      overdueLog: [], remainingMonths: 0, suggestedForecloseRebate: 0
    };
  }

  const schedule = loan.emiSchedule || loan.installments || [];
  const totalTenure = Number(loan.totalEMI || schedule.length || 0);
  const paidCount = schedule.filter(i => i.status === 'Paid').length;
  const emiAmt = Number(loan.emiAmount || schedule[0]?.amount || 0);
  const cashHandover = Number(loan.loanAmount || 0);
  const processingFee = Number(loan.processingFee || 0);
  const processingFeePercent = Number(loan.processingFeePercent ?? 0);
  const netPrincipal = Number(loan.financeAmount || (cashHandover + processingFee));
  const monthlyInterestRate = Number(loan.monthlyInterestRate ?? loan.interestRate ?? 2);
  const monthlyInterestAmount = Number(loan.monthlyInterestAmount || Math.round(netPrincipal * (monthlyInterestRate / 100)));
  const totalInterestAmount = Number(loan.totalInterestAmount || (monthlyInterestAmount * (totalTenure || 1)));
  const totalPayable = Number(loan.totalPayable || (netPrincipal + totalInterestAmount) || (emiAmt * (totalTenure || 1)));
  const schedulePaid = schedule.reduce((s, i) => s + Number(i.paidAmount || 0), 0);
  const totalPaid = Number(loan.totalPaid ?? schedulePaid);
  const baseRemaining = Math.max(0, totalPayable - Math.min(schedulePaid, totalPayable));

  const overdueLog = Array.isArray(loan.overdueInterestLog) ? loan.overdueInterestLog : [];
  const manualOverdueLog = Array.isArray(loan.manualOverdueLog) ? loan.manualOverdueLog : [];
  const lateFeePerMonth = Number(loan.lateFeePerMonth ?? 200);
  const autoOverdue = Number(loan.autoOverdueInterest ?? overdueLog.reduce((s, l) => s + Number(l.interestAmount || 0), 0));
  const manualOverdue = Number(loan.manualOverdueInterest ?? manualOverdueLog.reduce((s, m) => s + Number(m.amount || 0), 0));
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

  const outstanding = Number(loan.outstandingAmount ?? Math.max(0, baseRemaining + unpaidOverdue));
  const lastInstDue = schedule.length > 0 ? schedule[schedule.length - 1]?.dueDate : null;
  const isClosed = loan.accountClosedStatus === 'Closed' || loan.accountClosedStatus === 'Settled' || loan.isAccountClosed;
  const isPostTenureOverdue = Boolean(lastInstDue && new Date(lastInstDue).getTime() < Date.now() && baseRemaining > 0 && !isClosed);
  const nextPending = schedule.find(i => i.status !== 'Paid');
  const overdueCount = schedule.filter(i => i.status === 'Overdue').length;
  const remainingMonths = Math.max(0, totalTenure - paidCount);
  const suggestedForecloseRebate = remainingMonths * monthlyInterestAmount;

  return {
    schedule, totalTenure, paidCount, emiAmt,
    cashHandover, processingFee, processingFeePercent, netPrincipal,
    monthlyInterestRate, monthlyInterestAmount, totalInterestAmount,
    totalPayable, totalPaid, schedulePaid, baseRemaining,
    autoOverdue, manualOverdue, totalOverdueCharged, overduePaid, unpaidOverdue,
    overdueLogWithStatus, isPostTenureOverdue, manualOverdueLog,
    lateFeePerMonth, outstanding,
    nextDueDate: nextPending?.dueDate || null,
    overdueCount, overdueLog,
    remainingMonths, suggestedForecloseRebate
  };
};

const computeLoanCollectPreview = (loan, paymentDateStr) => {
  const cb = getLoanBreakdown(loan);
  const sched = cb.schedule || [];
  const nextPending = sched.find(i => i.status !== 'Paid');
  const fullEmiDue = nextPending
    ? Math.max(0, Number(nextPending.amount || 0) - Number(nextPending.paidAmount || 0))
    : 0;
  const graceDays = Number(loan?.graceDays || 7);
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

  return { cb, nextPending, fullEmiDue, graceDays, lateMonths, thisEmiLateCharge, prevUnpaidOverdue };
};

export default function LoanManagement({ settings = {} }) {
  const [loans, setLoans] = useState([]);
  const [customers, setCustomers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');

  const [selectedLoan, setSelectedLoan] = useState(null);
  const [isViewModalOpen, setIsViewModalOpen] = useState(false);
  const [isScheduleOpen, setIsScheduleOpen] = useState(false);
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [isCollectModalOpen, setIsCollectModalOpen] = useState(false);
  const [isEarlyCloseModalOpen, setIsEarlyCloseModalOpen] = useState(false);
  const [isReleaseModalOpen, setIsReleaseModalOpen] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [toastMsg, setToastMsg] = useState('');

  // Inline schedule date edit & late fee settlement
  const [editingDateIdx, setEditingDateIdx] = useState(null);
  const [editingDateVal, setEditingDateVal] = useState('');
  const [lateFeeModalInst, setLateFeeModalInst] = useState(null);
  const [lateFeePayForm, setLateFeePayForm] = useState({ amount: '', paymentDate: toIsoDate(new Date()), paymentMode: 'Cash' });

  // Inline terms edit inside View Modal
  const [isEditingTerms, setIsEditingTerms] = useState(false);
  const [editTermsData, setEditTermsData] = useState({
    loanAmount: 0,
    processingFeePercent: 0,
    processingFee: 0,
    monthlyInterestRate: 2,
    tenureMonths: 6,
    firstDueDate: '',
    graceDays: 7,
    lateFeePerMonth: 200,
    documentsHeld: ''
  });

  // Manual post-tenure overdue interest inside View/Schedule
  const [showManualOverdueBox, setShowManualOverdueBox] = useState(false);
  const [manualOverdueForm, setManualOverdueForm] = useState({ months: 1, amount: '', reason: 'Post-tenure extra month overdue interest' });

  // Collect EMI Form
  const [collectData, setCollectData] = useState({
    amount: '',
    overduePaidAmount: 0,
    paymentDate: toIsoDate(new Date()),
    paymentMode: 'Cash',
    referenceNumber: '',
    notes: 'Loan EMI collection'
  });

  // Early Close Form
  const [earlyCloseData, setEarlyCloseData] = useState({
    interestRebate: 0,
    overduePenalty: 0,
    paymentMode: 'Cash',
    remarks: 'Early Closure / Foreclosure Settlement'
  });

  // Release RC Notes
  const [releaseNotes, setReleaseNotes] = useState('Original RC Smart Card and Form 29/30 handed over in person after full settlement.');

  // Create Cash / Refinance Loan Form
  const defaultNewLoan = () => {
    const procPct = Number(settings?.loanProcessingFeePercent ?? 0);
    const cashAmt = 30000;
    return {
      loanType: 'Cash Loan',
      customerId: '',
      customer: '',
      customerPhone: '',
      registrationNumber: '',
      vehicleName: '',
      loanDate: toIsoDate(new Date()),
      firstDueDate: toIsoDate(new Date(Date.now() + 30 * 24 * 60 * 60 * 1000)),
      disbursementMode: 'Cash in Hand',
      loanAmount: cashAmt,
      processingFeePercent: procPct,
      processingFee: Math.round(cashAmt * (procPct / 100)),
      monthlyInterestRate: Number(settings?.defaultMonthlyInterestRate ?? 2),
      totalEMI: Number(settings?.defaultLoanTenure ?? 6),
      graceDays: Number(settings?.defaultGraceDays ?? 7),
      lateFeePerMonth: Number(settings?.defaultLateFeePerMonth ?? 200),
      emiSource: settings?.defaultLoanDeskName || 'Maa Durga Cash Finance Desk',
      documentsHeld: 'Original RC Smart Card, Signed Form 29/30, 2 Blank Cheques',
      remarks: ''
    };
  };
  const [newLoan, setNewLoan] = useState(defaultNewLoan);

  const showToast = (msg) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(''), 3500);
  };

  const fetchLoans = async () => {
    try {
      setLoading(true);
      const [res, custRes] = await Promise.all([
        api.getLoans(),
        api.getCustomers().catch(() => [])
      ]);
      const list = res?.data || (Array.isArray(res) ? res : []);
      setLoans(list);
      setCustomers(Array.isArray(custRes) ? custRes : (custRes?.data || []));
      if (selectedLoan) {
        const fresh = list.find(l => l._id === selectedLoan._id || l.loanId === selectedLoan.loanId);
        if (fresh) setSelectedLoan(fresh);
      }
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
      const isClosed = l.accountClosedStatus === 'Closed' || l.accountClosedStatus === 'Settled' || l.isAccountClosed;
      const lb = getLoanBreakdown(l);
      const hasOverdue = lb.overdueCount > 0 || lb.unpaidOverdue > 0 || lb.isPostTenureOverdue;

      const matchesStatus = statusFilter === 'ALL' ||
        (statusFilter === 'Active' ? !isClosed :
         statusFilter === 'Overdue' ? (!isClosed && hasOverdue) :
         statusFilter === 'Closed' ? isClosed : true);

      return matchesSearch && matchesType && matchesStatus;
    });
  }, [loans, search, typeFilter, statusFilter]);

  const totalPrincipal = useMemo(() => loans.reduce((acc, l) => acc + Number(l.loanAmount || 0), 0), [loans]);
  const totalOutstanding = useMemo(() => loans.reduce((acc, l) => acc + Number(l.outstandingAmount || 0), 0), [loans]);
  const activeCount = useMemo(() => loans.filter(l => l.accountClosedStatus !== 'Closed' && l.accountClosedStatus !== 'Settled' && !l.isAccountClosed).length, [loans]);
  const cashCount = useMemo(() => loans.filter(l => l.loanType === 'Cash Loan' && l.accountClosedStatus === 'Active').length, [loans]);
  const refinanceCount = useMemo(() => loans.filter(l => l.loanType === 'Refinance' && l.accountClosedStatus === 'Active').length, [loans]);
  const rcHeldCount = useMemo(() => loans.filter(l => l.accountClosedStatus === 'Active' && l.documentsHeld).length, [loans]);
  const overdueLoansCount = useMemo(() => loans.filter(l => {
    const isClosed = l.accountClosedStatus === 'Closed' || l.accountClosedStatus === 'Settled';
    const lb = getLoanBreakdown(l);
    return !isClosed && (lb.overdueCount > 0 || lb.unpaidOverdue > 0 || lb.isPostTenureOverdue);
  }).length, [loans]);

  // Live preview inside Create Loan Modal
  const newLoanPreview = useMemo(() => {
    const cash = Math.max(0, Number(newLoan.loanAmount || 0));
    const proc = Math.max(0, Number(newLoan.processingFee || 0));
    const netPrin = cash + proc;
    const rate = Math.max(0, Number(newLoan.monthlyInterestRate || 0));
    const tenure = Math.max(1, Number(newLoan.totalEMI || 1));
    const monthlyInt = Math.round(netPrin * (rate / 100));
    const totalInt = monthlyInt * tenure;
    const totalPay = netPrin + totalInt;
    const emi = Math.round(totalPay / tenure);
    return { cash, proc, netPrin, monthlyInt, totalInt, totalPay, emi };
  }, [newLoan]);

  const handleOpenCollect = (loan) => {
    setSelectedLoan(loan);
    const todayStr = toIsoDate(new Date());
    const preview = computeLoanCollectPreview(loan, todayStr);
    const autoAmt = preview.fullEmiDue + preview.thisEmiLateCharge + preview.prevUnpaidOverdue;
    setCollectData({
      amount: autoAmt > 0 ? autoAmt : (loan.emiAmount || 0),
      overduePaidAmount: preview.thisEmiLateCharge + preview.prevUnpaidOverdue,
      paymentDate: todayStr,
      paymentMode: 'Cash',
      referenceNumber: `REC-${Date.now().toString().slice(-6)}`,
      notes: `${loan.loanType} EMI #${preview.nextPending?.emiNumber || 1} for ${loan.registrationNumber}`
    });
    setErrorMsg('');
    setIsCollectModalOpen(true);
  };

  const handleCollectDateChange = (newDateStr) => {
    if (!selectedLoan) return;
    const preview = computeLoanCollectPreview(selectedLoan, newDateStr);
    const totalSuggested = preview.fullEmiDue + preview.thisEmiLateCharge + preview.prevUnpaidOverdue;
    setCollectData(prev => ({
      ...prev,
      paymentDate: newDateStr,
      amount: totalSuggested,
      overduePaidAmount: preview.thisEmiLateCharge + preview.prevUnpaidOverdue
    }));
  };

  const handleCollectSubmit = async (e) => {
    e.preventDefault();
    if (!collectData.amount || Number(collectData.amount) <= 0) {
      setErrorMsg('Please enter a valid positive amount.');
      return;
    }
    try {
      setSubmitting(true);
      await api.collectLoanEmi(selectedLoan._id || selectedLoan.loanId, {
        amount: Number(collectData.amount),
        overduePaidAmount: Number(collectData.overduePaidAmount || 0),
        paymentDate: collectData.paymentDate,
        paymentMode: collectData.paymentMode,
        transactionRef: collectData.referenceNumber,
        note: collectData.notes
      });
      setIsCollectModalOpen(false);
      showToast('Installment payment recorded and ledger updated.');
      await fetchLoans();
    } catch (err) {
      setErrorMsg(err.message || 'Failed to collect payment.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleOpenEarlyClose = (loan) => {
    setSelectedLoan(loan);
    const eb = getLoanBreakdown(loan);
    setEarlyCloseData({
      interestRebate: eb.suggestedForecloseRebate,
      overduePenalty: eb.unpaidOverdue,
      paymentMode: 'Cash',
      remarks: `Early Closure Settlement (${eb.remainingMonths} remaining months × ₹${eb.monthlyInterestAmount}/mo interest waived)`
    });
    setErrorMsg('');
    setIsEarlyCloseModalOpen(true);
  };

  const handleOpenRelease = (loan) => {
    setSelectedLoan(loan);
    setReleaseNotes('Original RC Smart Card and Form 29/30 handed over in person after full settlement.');
    setErrorMsg('');
    setIsReleaseModalOpen(true);
  };

  const handleReleaseSubmit = async (e) => {
    e.preventDefault();
    try {
      setSubmitting(true);
      await api.releaseLoanDocuments(selectedLoan._id || selectedLoan.loanId, { releaseNotes });
      setIsReleaseModalOpen(false);
      showToast('RC vault documents released and loan marked closed.');
      await fetchLoans();
    } catch (err) {
      setErrorMsg(err.message || 'Failed to release RC documents.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleCreateSubmit = async (e) => {
    e.preventDefault();
    if (!newLoan.registrationNumber || !newLoan.customer || !newLoan.loanAmount) {
      setErrorMsg('Registration Number, Customer Name, and Cash Amount are required.');
      return;
    }
    try {
      setSubmitting(true);
      await api.createLoan(newLoan);
      setIsCreateModalOpen(false);
      setNewLoan(defaultNewLoan());
      showToast('Cash Loan / Refinance disbursed and scheduled.');
      await fetchLoans();
    } catch (err) {
      setErrorMsg(err.message || 'Failed to create loan.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleOpenView = (loan) => {
    setSelectedLoan(loan);
    setIsEditingTerms(false);
    setShowManualOverdueBox(false);
    setIsViewModalOpen(true);
  };

  const startEditTerms = (loan) => {
    const lb = getLoanBreakdown(loan);
    const firstDue = loan.firstDueDate || lb.schedule[0]?.dueDate;
    setEditTermsData({
      loanAmount: lb.cashHandover,
      processingFeePercent: lb.processingFeePercent,
      processingFee: lb.processingFee,
      monthlyInterestRate: lb.monthlyInterestRate,
      tenureMonths: lb.totalTenure || 6,
      firstDueDate: firstDue ? toIsoDate(firstDue) : '',
      graceDays: Number(loan.graceDays || 7),
      lateFeePerMonth: Number(loan.lateFeePerMonth ?? 200),
      documentsHeld: loan.documentsHeld || ''
    });
    setIsEditingTerms(true);
  };

  const saveEditTerms = async () => {
    if (!selectedLoan) return;
    try {
      setSubmitting(true);
      const updated = await api.updateLoan(selectedLoan._id || selectedLoan.loanId, {
        graceDays: Number(editTermsData.graceDays),
        lateFeePerMonth: Number(editTermsData.lateFeePerMonth),
        documentsHeld: editTermsData.documentsHeld,
        recalculateTerms: {
          loanAmount: Number(editTermsData.loanAmount),
          processingFeePercent: Number(editTermsData.processingFeePercent),
          processingFee: Number(editTermsData.processingFee),
          monthlyInterestRate: Number(editTermsData.monthlyInterestRate),
          tenureMonths: Number(editTermsData.tenureMonths),
          firstDueDate: editTermsData.firstDueDate || undefined
        }
      });
      setSelectedLoan(updated);
      setIsEditingTerms(false);
      showToast('Loan terms and EMI schedule updated.');
      await fetchLoans();
    } catch (err) {
      alert(err.message || 'Failed to update loan terms');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteLoan = async (loan) => {
    if (!window.confirm(`Are you sure you want to delete ${loan.loanId} (${loan.customer})? This will remove this loan and its synced ledger entries.`)) return;
    try {
      await api.deleteLoan(loan._id || loan.loanId);
      setIsViewModalOpen(false);
      setIsScheduleOpen(false);
      showToast(`Deleted loan ${loan.loanId}.`);
      await fetchLoans();
    } catch (err) {
      alert(err.message || 'Failed to delete loan');
    }
  };

  const handlePrintLoan = (loan) => {
    const lb = getLoanBreakdown(loan);
    const w = window.open('', '_blank', 'width=920,height=720');
    if (!w) return;
    w.document.write(`
      <html>
        <head>
          <title>Loan Summary - ${loan.loanId}</title>
          <style>
            body { font-family: Arial, sans-serif; color: #111; margin: 28px; font-size: 12px; }
            .hdr { display:flex; justify-content:space-between; border-bottom:2px solid #111; padding-bottom:10px; margin-bottom:14px; }
            .grid { display:grid; grid-template-columns:repeat(3,1fr); gap:10px; margin-bottom:16px; }
            .box { border:1px solid #d4d4d8; padding:10px; border-radius:6px; background:#fafafa; }
            table { width:100%; border-collapse:collapse; margin-top:10px; }
            th { background:#111; color:#fff; padding:7px; text-align:left; font-size:11px; }
            td { border-bottom:1px solid #e5e7eb; padding:7px; }
          </style>
        </head>
        <body>
          <div class="hdr">
            <div>
              <h2 style="margin:0;">${(settings?.showroomName || settings?.dealershipName || 'MAA DURGA AUTO').toUpperCase()} · ${loan.loanType?.toUpperCase()}</h2>
              <p style="margin:3px 0 0;color:#555;">${(!settings?.address || String(settings.address).includes('Mumbai')) ? 'Bilaspur Road, Fafadih, Raipur, CG' : settings.address} · Ref: ${loan.loanId}</p>
            </div>
            <div style="text-align:right;">
              <div><strong>Date:</strong> ${new Date(loan.loanDate || loan.createdAt).toLocaleDateString('en-IN')}</div>
              <div><strong>Handover Mode:</strong> ${loan.disbursementMode || 'Cash in Hand'}</div>
            </div>
          </div>
          <div class="grid">
            <div class="box"><strong>Customer:</strong> ${loan.customer}<br/>Mobile: ${loan.customerPhone || 'N/A'}</div>
            <div class="box"><strong>Vehicle:</strong> ${loan.vehicleName || 'Vehicle'}<br/>Reg No: ${loan.registrationNumber}</div>
            <div class="box"><strong>RC Vault Custody:</strong><br/>${loan.documentsHeld || 'Original RC Held'}</div>
          </div>
          <div class="grid">
            <div class="box"><strong>Cash in Hand:</strong> ₹${lb.cashHandover.toLocaleString('en-IN')}<br/>Proc Fee: ₹${lb.processingFee.toLocaleString('en-IN')} (${lb.processingFeePercent}%)</div>
            <div class="box"><strong>Interest:</strong> ${lb.monthlyInterestRate}% / mo (₹${lb.monthlyInterestAmount.toLocaleString('en-IN')}/mo)<br/>Total Payable: ₹${lb.totalPayable.toLocaleString('en-IN')}</div>
            <div class="box"><strong>Total Paid:</strong> ₹${lb.totalPaid.toLocaleString('en-IN')}<br/><strong>Net Balance Due: ₹${lb.outstanding.toLocaleString('en-IN')}</strong></div>
          </div>
          <table>
            <thead><tr><th>#</th><th>Due Date</th><th>EMI</th><th>Paid</th><th>Status</th><th>Late Fee</th><th>Paid Date</th></tr></thead>
            <tbody>
              ${lb.schedule.map(i => `
                <tr>
                  <td>${i.emiNumber}</td>
                  <td>${new Date(i.dueDate).toLocaleDateString('en-IN')}</td>
                  <td>₹${Number(i.amount || 0).toLocaleString('en-IN')}</td>
                  <td>₹${Number(i.paidAmount || 0).toLocaleString('en-IN')}</td>
                  <td>${i.status}</td>
                  <td>${i.penaltyApplied ? '₹' + i.penaltyApplied : '—'}</td>
                  <td>${i.paymentDate ? new Date(i.paymentDate).toLocaleDateString('en-IN') : '—'}</td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </body>
      </html>
    `);
    w.document.close();
    setTimeout(() => w.print(), 250);
  };

  const collectPreview = useMemo(
    () => (selectedLoan ? computeLoanCollectPreview(selectedLoan, collectData.paymentDate) : null),
    [selectedLoan, collectData.paymentDate]
  );

  return (
    <div className="space-y-6">
      {toastMsg && (
        <div className="fixed top-5 right-6 z-50 flex items-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 shadow-lg text-xs font-bold">
          <CheckCircle2 size={15} />
          <span>{toastMsg}</span>
        </div>
      )}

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
            Cash-in-hand & refinance loans against RC vault holding · Same 2%/mo flat EMI, 7d grace & ₹200/mo late fee rules.
          </p>
        </div>
        <button
          onClick={() => { setErrorMsg(''); setNewLoan(defaultNewLoan()); setIsCreateModalOpen(true); }}
          className="inline-flex items-center justify-center gap-2 bg-[#141413] hover:bg-[#2b2a27] text-white px-4 py-2.5 rounded-lg text-xs font-semibold tracking-wide transition-colors"
        >
          <Plus size={15} />
          New Cash Loan / Refinance
        </button>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5 sm:gap-6">
        <div className="settings-card panel-card p-5 sm:p-6 rounded-2xl shadow-xs border">
          <span className="text-xs font-bold text-[#374151] uppercase tracking-wider block">Cash Disbursed (In Hand)</span>
          <span className="text-2xl sm:text-3xl font-black text-[#1d4ed8] mt-2 block">₹{totalPrincipal.toLocaleString('en-IN')}</span>
          <span className="text-xs font-semibold text-[#4b5563] mt-1 block">{loans.length} Total Loans</span>
        </div>
        <div className="settings-card panel-card p-5 sm:p-6 rounded-2xl shadow-xs border">
          <span className="text-xs font-bold text-[#374151] uppercase tracking-wider block">Total Outstanding</span>
          <span className="text-2xl sm:text-3xl font-black text-[#c81e1e] mt-2 block">₹{totalOutstanding.toLocaleString('en-IN')}</span>
          <span className="text-xs font-semibold text-[#4b5563] mt-1 block">Principal + Interest + Late Fee</span>
        </div>
        <div className="settings-card panel-card p-5 sm:p-6 rounded-2xl shadow-xs border">
          <span className="text-xs font-bold text-[#374151] uppercase tracking-wider block">Active Accounts</span>
          <span className="text-2xl sm:text-3xl font-black text-[#2563eb] mt-2 block">{activeCount}</span>
          <span className="text-xs font-semibold text-[#4b5563] mt-1 block">{cashCount} Cash Loan · {refinanceCount} Refinance</span>
        </div>
        <div className="settings-card panel-card p-5 sm:p-6 rounded-2xl shadow-xs border">
          <span className="text-xs font-bold text-[#374151] uppercase tracking-wider block">RCs in Vault</span>
          <span className="text-2xl sm:text-3xl font-black text-[#15803d] mt-2 block">{rcHeldCount}</span>
          <span className="text-xs font-semibold text-[#4b5563] mt-1 block">Held until ₹0 balance</span>
        </div>
      </div>

      {/* Filters & Search */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-4 settings-card panel-card p-4 sm:p-5 rounded-2xl shadow-xs border">
        <div className="relative flex-1">
          <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#8a8882]" />
          <input
            type="text"
            placeholder="Search by loan ref, customer name, vehicle, phone or reg no..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full bg-[#fbfbfa] border border-[#e6e5e1] rounded-lg pl-9 pr-3 py-1.5 text-xs text-[#141413] focus:outline-none focus:border-[#141413]"
          />
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center bg-[#f0efe9] p-0.5 rounded-lg border border-[#e0dfd8]">
            {['ALL', 'Cash Loan', 'Refinance'].map(t => (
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
          <div className="flex items-center bg-[#f0efe9] p-0.5 rounded-lg border border-[#e0dfd8]">
            {[
              { id: 'ALL', label: 'All Status' },
              { id: 'Active', label: 'Active' },
              { id: 'Overdue', label: `Overdue (${overdueLoansCount})` },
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

      {/* Portfolio Banner */}
      <div className="flex items-center justify-between px-4 py-3 bg-violet-50/70 border border-violet-200/70 rounded-xl shadow-2xs">
        <div className="flex items-center gap-2.5">
          <span className="w-2.5 h-2.5 rounded-full bg-[#7c3aed]"></span>
          <h2 className="text-[0.82rem] font-bold text-violet-950 uppercase tracking-wider">
            Refinance & Cash Loan Portfolio
          </h2>
          <span className="text-xs font-semibold px-2 py-0.5 rounded-md bg-violet-100/80 text-violet-800">
            {filteredLoans.length} Loans
          </span>
        </div>
        <div className="text-xs font-medium text-slate-500">
          7d Grace · ₹200/mo Late Fee · RC Vault Custody
        </div>
      </div>

      {/* Main Clean Table */}
      <div className="bg-white rounded-xl border border-[#e6e5e1] shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-[#fbfbfa] border-b border-[#e6e5e1] text-[#7a7872] uppercase tracking-wider font-semibold text-[0.68rem]">
                <th className="py-3 px-4">Loan Ref / Type</th>
                <th className="py-3 px-4">Customer & Contact</th>
                <th className="py-3 px-4">Vehicle & Handover</th>
                <th className="py-3 px-4">Cash Given / Plan</th>
                <th className="py-3 px-4">Monthly EMI</th>
                <th className="py-3 px-4">Outstanding Bal</th>
                <th className="py-3 px-4">RC Vault Status</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#f0efe9]">
              {loading ? (
                <tr><td colSpan={8} className="py-12 text-center text-[#8a8882]">Loading loan records...</td></tr>
              ) : filteredLoans.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-12 text-center text-[#8a8882]">
                    No Cash Loan or Refinance records found. Click "New Cash Loan / Refinance" to create one.
                  </td>
                </tr>
              ) : (
                filteredLoans.map((l) => {
                  const lb = getLoanBreakdown(l);
                  const isClosed = l.accountClosedStatus === 'Closed' || l.accountClosedStatus === 'Settled' || l.isAccountClosed;
                  const isRefinance = l.loanType === 'Refinance';
                  const isDelinquent = !isClosed && (lb.overdueCount > 0 || lb.unpaidOverdue > 0 || lb.isPostTenureOverdue);

                  return (
                    <tr key={l._id || l.loanId} className="hover:bg-[#fbfbfa] transition-colors">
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
                        <div className="mt-1 flex items-center gap-1.5 flex-wrap">
                          <span className="vehicle-plate-badge">{l.registrationNumber}</span>
                          <span className="px-1.5 py-0.5 rounded bg-slate-100 text-slate-700 text-[0.65rem] font-semibold">
                            {l.disbursementMode || 'Cash in Hand'}
                          </span>
                        </div>
                      </td>
                      <td className="py-3.5 px-4 num-tabular">
                        <div className="font-bold text-[#141413]">₹{lb.cashHandover.toLocaleString('en-IN')}</div>
                        <div className="text-xs text-[#7a7872]">
                          {lb.monthlyInterestRate}%/mo · {lb.totalTenure} Mo
                          {lb.processingFee > 0 ? ` · +Proc ₹${lb.processingFee.toLocaleString('en-IN')}` : ''}
                        </div>
                      </td>
                      <td className="py-3.5 px-4 num-tabular">
                        <div className="font-bold text-[#141413]">₹{lb.emiAmt.toLocaleString('en-IN')}</div>
                        <div className="text-xs text-[#7a7872]">Paid: {lb.paidCount}/{lb.totalTenure}</div>
                      </td>
                      <td className="py-3.5 px-4 num-tabular">
                        <div className="font-black text-sm text-[#c81e1e]">₹{lb.outstanding.toLocaleString('en-IN')}</div>
                        {lb.unpaidOverdue > 0 && (
                          <div className="text-[0.68rem] font-bold text-amber-700">
                            Late/Overdue: +₹{lb.unpaidOverdue.toLocaleString('en-IN')}
                          </div>
                        )}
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
                            onClick={() => handleOpenView(l)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 text-[0.7rem] font-semibold bg-blue-50 hover:bg-blue-100 text-blue-800 border border-blue-200 rounded-md transition-colors"
                          >
                            <Eye size={12} /> View
                          </button>
                          <button
                            onClick={() => { setSelectedLoan(l); setShowManualOverdueBox(false); setIsScheduleOpen(true); }}
                            className="px-2.5 py-1 text-[0.7rem] font-medium bg-[#f0efe9] hover:bg-[#e6e5e1] text-[#141413] rounded-md transition-colors"
                          >
                            Schedule
                          </button>
                          {!isClosed && (
                            <>
                              <button
                                onClick={() => handleOpenCollect(l)}
                                className="px-2.5 py-1 text-[0.7rem] font-semibold bg-[#141413] hover:bg-[#2b2a27] text-white rounded-md transition-colors"
                              >
                                Collect EMI
                              </button>
                              <button
                                onClick={() => handleOpenEarlyClose(l)}
                                className="px-2.5 py-1 text-[0.7rem] font-semibold bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 rounded-md transition-colors"
                              >
                                Early Close
                              </button>
                            </>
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
                                monthlyEmi: lb.emiAmt,
                                dueDate: lb.nextDueDate,
                                outstandingAmount: lb.outstanding,
                                isOverdue: isDelinquent
                              })}
                              className="p-1 text-[#25D366] hover:bg-[#25D366]/10 rounded transition-colors"
                              title="Send Loan Reminder via WhatsApp"
                            >
                              <WhatsAppIcon size={14} />
                            </button>
                          )}
                          {!isClosed && (
                            <button
                              onClick={() => handleOpenRelease(l)}
                              className="px-2 py-1 text-[0.7rem] font-medium text-[#7a7872] hover:text-[#137333] hover:bg-[#f0efe9] rounded-md transition-colors"
                              title="Release RC Vault & Close"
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

      {/* ================= MODAL: VIEW 360 LOAN DETAILS ================= */}
      {isViewModalOpen && selectedLoan && (() => {
        const vb = getLoanBreakdown(selectedLoan);
        const isClosed = selectedLoan.accountClosedStatus === 'Closed' || selectedLoan.accountClosedStatus === 'Settled' || selectedLoan.isAccountClosed;
        const payHistory = Array.isArray(selectedLoan.paymentHistory) ? selectedLoan.paymentHistory : [];

        return (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs p-3 sm:p-4">
            <div className="bg-white rounded-2xl border border-[#e6e5e1] w-full max-w-4xl max-h-[90vh] flex flex-col shadow-2xl overflow-hidden">
              <div className="p-4 border-b border-[#e6e5e1] bg-[#fbfbfa] flex items-center justify-between">
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="text-base font-bold text-[#141413]">Complete Loan & RC Vault Details · {selectedLoan.loanId}</h3>
                    <span className="px-2 py-0.5 rounded text-[0.68rem] font-bold bg-violet-100 text-violet-800">{selectedLoan.loanType}</span>
                    <span className={`px-2 py-0.5 rounded-full text-[0.65rem] font-bold ${isClosed ? 'bg-emerald-100 text-emerald-800' : 'bg-blue-100 text-blue-800'}`}>
                      {isClosed ? 'Closed · RC Released' : 'Active · RC Held'}
                    </span>
                  </div>
                  <p className="text-xs text-[#7a7872] mt-0.5">
                    {selectedLoan.customer} ({selectedLoan.customerPhone || 'N/A'}) · {selectedLoan.vehicleName || 'Vehicle'} ({selectedLoan.registrationNumber})
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => handlePrintLoan(selectedLoan)}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold bg-[#f0efe9] hover:bg-[#e6e5e1] rounded-lg"
                  >
                    <Printer size={13} /> Print
                  </button>
                  <button onClick={() => setIsViewModalOpen(false)} className="p-1.5 rounded-lg text-[#7a7872] hover:bg-[#e6e5e1]">
                    <X size={18} />
                  </button>
                </div>
              </div>

              <div className="flex-1 overflow-y-auto p-5 space-y-5">
                {/* Summary Info */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                  <div className="p-4 rounded-xl bg-[#fbfbfa] border border-[#e6e5e1] space-y-2">
                    <div className="font-bold text-[#141413] uppercase tracking-wider text-[0.68rem]">Loan & Handover Info</div>
                    <div className="flex justify-between"><span className="text-[#7a7872]">Disbursement Date:</span><span className="font-semibold">{new Date(selectedLoan.loanDate || selectedLoan.createdAt).toLocaleDateString('en-IN')}</span></div>
                    <div className="flex justify-between"><span className="text-[#7a7872]">Handover Mode:</span><span className="font-semibold">{selectedLoan.disbursementMode || 'Cash in Hand'}</span></div>
                    <div className="flex justify-between"><span className="text-[#7a7872]">1st EMI Start Date:</span><span className="font-semibold">{(selectedLoan.firstDueDate || vb.schedule[0]?.dueDate) ? new Date(selectedLoan.firstDueDate || vb.schedule[0]?.dueDate).toLocaleDateString('en-IN') : '—'}</span></div>
                    <div className="flex justify-between"><span className="text-[#7a7872]">Next EMI Due Date:</span><span className="font-semibold text-blue-700">{vb.nextDueDate ? new Date(vb.nextDueDate).toLocaleDateString('en-IN') : 'Completed'}</span></div>
                  </div>
                  <div className="p-4 rounded-xl bg-[#fbfbfa] border border-[#e6e5e1] space-y-2">
                    <div className="font-bold text-[#141413] uppercase tracking-wider text-[0.68rem]">Policy & RC Vault Security</div>
                    <div className="flex justify-between"><span className="text-[#7a7872]">Grace Period:</span><span className="font-semibold">{selectedLoan.graceDays || 7} days</span></div>
                    <div className="flex justify-between"><span className="text-[#7a7872]">Auto Late Fee Rate:</span><span className="font-semibold text-amber-800">₹{vb.lateFeePerMonth}/month per late EMI</span></div>
                    <div className="flex justify-between"><span className="text-[#7a7872]">Interest Rule:</span><span className="font-semibold">{vb.monthlyInterestRate}% / month (Flat)</span></div>
                    <div className="pt-1 border-t border-[#e6e5e1]"><span className="text-[#7a7872]">Vault Custody:</span> <span className="font-semibold text-[#141413]">{selectedLoan.documentsHeld || 'Original RC Smart Card'}</span></div>
                  </div>
                </div>

                {/* Cash-in-Hand Formula Breakdown */}
                <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-[0.7rem] font-bold uppercase tracking-wider text-slate-700">Cash Loan & EMI Calculation Formula (Same as Module 2)</span>
                    {!isClosed && (
                      <button
                        type="button"
                        onClick={() => isEditingTerms ? setIsEditingTerms(false) : startEditTerms(selectedLoan)}
                        className="px-2.5 py-1 text-[0.7rem] font-semibold bg-white border border-slate-300 rounded-md hover:bg-slate-100"
                      >
                        {isEditingTerms ? 'Close Editor' : 'Edit Loan Terms'}
                      </button>
                    )}
                  </div>

                  {!isEditingTerms ? (
                    <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5 text-center text-xs">
                      <div className="p-2.5 rounded-lg bg-white border border-slate-200">
                        <div className="text-[0.62rem] uppercase text-slate-500">Cash in Hand</div>
                        <div className="font-bold text-sm mt-0.5">₹{vb.cashHandover.toLocaleString('en-IN')}</div>
                      </div>
                      <div className="p-2.5 rounded-lg bg-white border border-amber-200">
                        <div className="text-[0.62rem] uppercase text-amber-700">Proc. Fee ({vb.processingFeePercent}%)</div>
                        <div className="font-bold text-sm text-amber-800 mt-0.5">+ ₹{vb.processingFee.toLocaleString('en-IN')}</div>
                      </div>
                      <div className="p-2.5 rounded-lg bg-white border border-indigo-200">
                        <div className="text-[0.62rem] uppercase text-indigo-700">Net Principal</div>
                        <div className="font-bold text-sm text-indigo-900 mt-0.5">₹{vb.netPrincipal.toLocaleString('en-IN')}</div>
                      </div>
                      <div className="p-2.5 rounded-lg bg-white border border-blue-200">
                        <div className="text-[0.62rem] uppercase text-blue-700">{vb.totalTenure} Mo Interest ({vb.monthlyInterestRate}%/mo)</div>
                        <div className="font-bold text-sm text-blue-900 mt-0.5">+ ₹{vb.totalInterestAmount.toLocaleString('en-IN')}</div>
                      </div>
                      <div className="p-2.5 rounded-lg bg-[#141413] text-white">
                        <div className="text-[0.62rem] uppercase text-slate-300">Monthly EMI ({vb.totalTenure} Mo)</div>
                        <div className="font-extrabold text-sm mt-0.5">₹{vb.emiAmt.toLocaleString('en-IN')}/mo</div>
                      </div>
                    </div>
                  ) : (
                    <div className="p-3 bg-white rounded-xl border border-slate-300 space-y-3 text-xs">
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                        <div>
                          <label className="block text-[0.68rem] font-semibold text-slate-600 mb-1">Cash in Hand (₹)</label>
                          <input
                            type="number"
                            value={editTermsData.loanAmount}
                            onChange={(e) => {
                              const ca = Math.max(0, Number(e.target.value || 0));
                              const fee = Math.round(ca * (Number(editTermsData.processingFeePercent || 0) / 100));
                              setEditTermsData({ ...editTermsData, loanAmount: ca, processingFee: fee });
                            }}
                            className="w-full border rounded px-2.5 py-1.5"
                          />
                        </div>
                        <div>
                          <label className="block text-[0.68rem] font-semibold text-slate-600 mb-1">Proc. Fee (%)</label>
                          <input
                            type="number"
                            step="0.5"
                            value={editTermsData.processingFeePercent}
                            onChange={(e) => {
                              const pct = Math.max(0, Number(e.target.value || 0));
                              const fee = Math.round(Number(editTermsData.loanAmount || 0) * (pct / 100));
                              setEditTermsData({ ...editTermsData, processingFeePercent: pct, processingFee: fee });
                            }}
                            className="w-full border rounded px-2.5 py-1.5"
                          />
                        </div>
                        <div>
                          <label className="block text-[0.68rem] font-semibold text-slate-600 mb-1">Proc. Fee (₹)</label>
                          <input
                            type="number"
                            value={editTermsData.processingFee}
                            onChange={(e) => {
                              const fee = Math.max(0, Number(e.target.value || 0));
                              const ca = Math.max(1, Number(editTermsData.loanAmount || 1));
                              setEditTermsData({ ...editTermsData, processingFee: fee, processingFeePercent: Number(((fee / ca) * 100).toFixed(2)) });
                            }}
                            className="w-full border rounded px-2.5 py-1.5"
                          />
                        </div>
                        <div>
                          <label className="block text-[0.68rem] font-semibold text-slate-600 mb-1">Interest (% / Mo)</label>
                          <input
                            type="number"
                            step="0.1"
                            value={editTermsData.monthlyInterestRate}
                            onChange={(e) => setEditTermsData({ ...editTermsData, monthlyInterestRate: Number(e.target.value || 0) })}
                            className="w-full border rounded px-2.5 py-1.5"
                          />
                        </div>
                        <div>
                          <label className="block text-[0.68rem] font-semibold text-slate-600 mb-1">Tenure (Months)</label>
                          <input
                            type="number"
                            min="1"
                            max="84"
                            value={editTermsData.tenureMonths}
                            onChange={(e) => setEditTermsData({ ...editTermsData, tenureMonths: Number(e.target.value || 1) })}
                            className="w-full border rounded px-2.5 py-1.5"
                          />
                        </div>
                        <div>
                          <label className="block text-[0.68rem] font-semibold text-slate-600 mb-1">1st EMI Date</label>
                          <input
                            type="date"
                            value={editTermsData.firstDueDate}
                            onChange={(e) => setEditTermsData({ ...editTermsData, firstDueDate: e.target.value })}
                            className="w-full border rounded px-2.5 py-1.5"
                          />
                        </div>
                        <div>
                          <label className="block text-[0.68rem] font-semibold text-slate-600 mb-1">Grace (Days)</label>
                          <select
                            value={editTermsData.graceDays}
                            onChange={(e) => setEditTermsData({ ...editTermsData, graceDays: Number(e.target.value) })}
                            className="w-full border rounded px-2.5 py-1.5"
                          >
                            <option value={7}>7 Days</option>
                            <option value={15}>15 Days</option>
                            <option value={30}>30 Days</option>
                          </select>
                        </div>
                        <div>
                          <label className="block text-[0.68rem] font-semibold text-slate-600 mb-1">Late Fee (₹/Mo)</label>
                          <input
                            type="number"
                            value={editTermsData.lateFeePerMonth}
                            onChange={(e) => setEditTermsData({ ...editTermsData, lateFeePerMonth: Number(e.target.value || 0) })}
                            className="w-full border rounded px-2.5 py-1.5"
                          />
                        </div>
                      </div>
                      <div className="flex justify-end gap-2">
                        <button type="button" onClick={() => setIsEditingTerms(false)} className="px-3 py-1.5 border rounded-lg">Cancel</button>
                        <button type="button" onClick={saveEditTerms} disabled={submitting} className="px-4 py-1.5 bg-[#141413] text-white font-semibold rounded-lg">
                          {submitting ? 'Updating...' : 'Save & Recalculate'}
                        </button>
                      </div>
                    </div>
                  )}
                </div>

                {/* 5 Summary Numbers */}
                <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 text-center text-xs">
                  <div className="p-3 rounded-xl border bg-white"><span className="text-[0.65rem] text-[#7a7872] uppercase block">Total Payable</span><span className="font-bold text-sm mt-1 block">₹{vb.totalPayable.toLocaleString('en-IN')}</span></div>
                  <div className="p-3 rounded-xl border bg-emerald-50/50 border-emerald-200"><span className="text-[0.65rem] text-emerald-700 uppercase block">Total Paid</span><span className="font-bold text-sm text-emerald-800 mt-1 block">₹{vb.totalPaid.toLocaleString('en-IN')}</span></div>
                  <div className="p-3 rounded-xl border bg-white"><span className="text-[0.65rem] text-[#7a7872] uppercase block">Base Due</span><span className="font-bold text-sm mt-1 block">₹{vb.baseRemaining.toLocaleString('en-IN')}</span></div>
                  <div className="p-3 rounded-xl border bg-amber-50/60 border-amber-200"><span className="text-[0.65rem] text-amber-800 uppercase block">Unpaid Late Fee</span><span className="font-bold text-sm text-amber-900 mt-1 block">+₹{vb.unpaidOverdue.toLocaleString('en-IN')}</span></div>
                  <div className="p-3 rounded-xl bg-[#141413] text-white"><span className="text-[0.65rem] text-slate-300 uppercase block">Final Net Due</span><span className="font-black text-base mt-1 block">₹{vb.outstanding.toLocaleString('en-IN')}</span></div>
                </div>

                {/* Payment Collection History */}
                <div>
                  <h4 className="text-xs font-bold uppercase tracking-wider text-[#4b5563] mb-2">Payment Collection History ({payHistory.length})</h4>
                  <div className="border border-[#e6e5e1] rounded-xl overflow-x-auto text-xs">
                    <table className="w-full text-left border-collapse">
                      <thead>
                        <tr className="bg-[#fbfbfa] border-b border-[#e6e5e1] text-[0.68rem] uppercase text-[#7a7872]">
                          <th className="py-2 px-3">Receipt #</th>
                          <th className="py-2 px-3">Date</th>
                          <th className="py-2 px-3">Amount</th>
                          <th className="py-2 px-3">Mode</th>
                          <th className="py-2 px-3">Notes</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#f0efe9]">
                        {payHistory.length === 0 ? (
                          <tr><td colSpan={5} className="py-5 text-center text-[#8a8882]">No repayments collected yet.</td></tr>
                        ) : (
                          payHistory.map((p, idx) => (
                            <tr key={p.receiptNo || idx}>
                              <td className="py-2 px-3 font-mono font-semibold">{p.receiptNo}</td>
                              <td className="py-2 px-3">{new Date(p.date).toLocaleDateString('en-IN')}</td>
                              <td className="py-2 px-3 font-bold text-emerald-700">₹{Number(p.amount || 0).toLocaleString('en-IN')}</td>
                              <td className="py-2 px-3">{p.paymentMode || 'Cash'}</td>
                              <td className="py-2 px-3 text-[#4b5563]">{p.note || '—'}</td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>

              <div className="p-4 border-t border-[#e6e5e1] bg-[#fbfbfa] flex flex-wrap items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => handleDeleteLoan(selectedLoan)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-red-700 bg-red-50 hover:bg-red-100 border border-red-200 rounded-lg"
                >
                  <Trash2 size={13} /> Delete Record
                </button>
                <div className="flex flex-wrap gap-2">
                  <button
                    onClick={() => { setIsViewModalOpen(false); setIsScheduleOpen(true); }}
                    className="px-3.5 py-2 text-xs font-semibold bg-[#f0efe9] hover:bg-[#e6e5e1] rounded-lg"
                  >
                    Open Schedule
                  </button>
                  {!isClosed && (
                    <button
                      onClick={() => { setIsViewModalOpen(false); handleOpenCollect(selectedLoan); }}
                      className="px-4 py-2 text-xs font-bold bg-[#141413] hover:bg-[#2b2a27] text-white rounded-lg"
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

      {/* ================= DRAWER: EMI SCHEDULE + AUTO LATE FEE + MANUAL OVERDUE ================= */}
      {isScheduleOpen && selectedLoan && (() => {
        const sb = getLoanBreakdown(selectedLoan);
        const isClosed = selectedLoan.accountClosedStatus === 'Closed' || selectedLoan.accountClosedStatus === 'Settled' || selectedLoan.isAccountClosed;

        return (
          <div className="fixed inset-0 z-50 flex justify-end bg-black/40 backdrop-blur-xs">
            <div className="w-full max-w-2xl bg-white h-full shadow-2xl flex flex-col">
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

              {/* Grace & Late Fee Bar */}
              <div className="px-4 py-2.5 border-b border-[#e6e5e1] flex flex-wrap items-center justify-between gap-2 text-xs bg-slate-50">
                <div className="flex flex-wrap items-center gap-3">
                  <span className="font-semibold text-[#374151]">Grace:</span>
                  <select
                    value={selectedLoan.graceDays || 7}
                    onChange={async (e) => {
                      const saved = await api.updateLoan(selectedLoan._id || selectedLoan.loanId, { graceDays: Number(e.target.value) });
                      setSelectedLoan(saved);
                      await fetchLoans();
                    }}
                    className="bg-white border border-[#d1d5db] rounded px-2 py-1 font-medium"
                  >
                    <option value={7}>7 days (1 Week)</option>
                    <option value={15}>15 days</option>
                    <option value={30}>30 days</option>
                  </select>
                  <span className="font-semibold text-[#374151]">Late Fee:</span>
                  <div className="inline-flex items-center gap-1">
                    <span>₹</span>
                    <input
                      type="number"
                      min="0"
                      defaultValue={selectedLoan.lateFeePerMonth ?? 200}
                      key={`lf-${selectedLoan.lateFeePerMonth ?? 200}`}
                      onBlur={async (e) => {
                        const saved = await api.updateLoan(selectedLoan._id || selectedLoan.loanId, { lateFeePerMonth: Number(e.target.value || 0) });
                        setSelectedLoan(saved);
                        await fetchLoans();
                      }}
                      className="w-16 bg-white border border-[#d1d5db] rounded px-2 py-1"
                    />
                    <span className="text-[#6b7280]">/ mo</span>
                  </div>
                </div>
                {!isClosed && (
                  <button
                    type="button"
                    onClick={() => setShowManualOverdueBox(!showManualOverdueBox)}
                    className="px-2.5 py-1 rounded bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 font-semibold"
                  >
                    + Add Extra Overdue Interest
                  </button>
                )}
              </div>

              {showManualOverdueBox && (
                <div className="p-3 bg-amber-50/70 border-b border-amber-200 flex flex-wrap items-end gap-2 text-xs">
                  <div>
                    <label className="block text-[0.65rem] font-semibold text-amber-900">Extra Months</label>
                    <input
                      type="number"
                      min="1"
                      value={manualOverdueForm.months}
                      onChange={(e) => {
                        const m = Math.max(1, Number(e.target.value || 1));
                        setManualOverdueForm({ ...manualOverdueForm, months: m, amount: m * sb.monthlyInterestAmount });
                      }}
                      className="w-16 border rounded px-2 py-1 bg-white"
                    />
                  </div>
                  <div>
                    <label className="block text-[0.65rem] font-semibold text-amber-900">Amount (₹)</label>
                    <input
                      type="number"
                      min="1"
                      placeholder={sb.monthlyInterestAmount}
                      value={manualOverdueForm.amount}
                      onChange={(e) => setManualOverdueForm({ ...manualOverdueForm, amount: e.target.value })}
                      className="w-24 border rounded px-2 py-1 bg-white"
                    />
                  </div>
                  <div className="flex-1 min-w-[140px]">
                    <label className="block text-[0.65rem] font-semibold text-amber-900">Reason</label>
                    <input
                      type="text"
                      value={manualOverdueForm.reason}
                      onChange={(e) => setManualOverdueForm({ ...manualOverdueForm, reason: e.target.value })}
                      className="w-full border rounded px-2 py-1 bg-white"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={async () => {
                      const amt = Number(manualOverdueForm.amount || sb.monthlyInterestAmount);
                      if (amt <= 0) return;
                      const saved = await api.updateLoan(selectedLoan._id || selectedLoan.loanId, {
                        addManualOverdue: { months: manualOverdueForm.months, amount: amt, reason: manualOverdueForm.reason }
                      });
                      setSelectedLoan(saved);
                      setShowManualOverdueBox(false);
                      showToast(`Added ₹${amt.toLocaleString('en-IN')} manual overdue interest.`);
                      await fetchLoans();
                    }}
                    className="px-3 py-1.5 rounded bg-amber-700 text-white font-bold"
                  >
                    Add Charge
                  </button>
                </div>
              )}

              {/* Metrics */}
              <div className="p-3 bg-[#f5f4ef] border-b border-[#e6e5e1] grid grid-cols-2 sm:grid-cols-4 gap-2 text-center text-xs">
                <div><span className="text-[#8a8882] text-[0.65rem] uppercase block">Cash Disbursed</span><span className="font-bold text-[#141413]">₹{sb.cashHandover.toLocaleString('en-IN')}</span></div>
                <div><span className="text-[#8a8882] text-[0.65rem] uppercase block">Monthly EMI</span><span className="font-bold text-[#141413]">₹{sb.emiAmt.toLocaleString('en-IN')}</span></div>
                <div><span className="text-[#8a8882] text-[0.65rem] uppercase block">Total Paid</span><span className="font-bold text-[#15803d]">₹{sb.totalPaid.toLocaleString('en-IN')}</span></div>
                <div><span className="text-[#8a8882] text-[0.65rem] uppercase block">Net Outstanding</span><span className="font-extrabold text-[#c81e1e]">₹{sb.outstanding.toLocaleString('en-IN')}</span></div>
              </div>

              {/* Installments Table */}
              <div className="flex-1 overflow-y-auto p-4 space-y-4">
                <div className="overflow-x-auto">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="bg-[#fbfbfa] border-b border-[#e6e5e1] text-[#7a7872] font-semibold text-[0.68rem] uppercase">
                      <th className="py-2 px-3">#</th>
                      <th className="py-2 px-3">Due Date</th>
                      <th className="py-2 px-3">Installment</th>
                      <th className="py-2 px-3">Paid</th>
                      <th className="py-2 px-3">Status</th>
                      <th className="py-2 px-3">Late Fee</th>
                      <th className="py-2 px-3 text-right">Paid Date / Receipt</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#f0efe9]">
                    {sb.schedule.map((inst, idx) => {
                      const isPaid = inst.status === 'Paid';
                      const isOverdue = inst.status === 'Overdue';
                      const lateEntry = sb.overdueLogWithStatus.find(l => Number(l.emiNumber) === Number(inst.emiNumber));
                      const lateFeeAmt = Number(lateEntry?.interestAmount || inst.penaltyApplied || 0);
                      const lateUnpaid = Number(lateEntry?.feeUnpaid ?? (lateFeeAmt - Number(inst.penaltyPaid || 0)));

                      return (
                        <tr key={inst.emiNumber || idx} className={isOverdue ? 'bg-amber-50/50' : ''}>
                          <td className="py-2.5 px-3 font-medium text-[#7a7872]">{inst.emiNumber}</td>
                          <td className="py-2.5 px-3 font-mono">{new Date(inst.dueDate).toLocaleDateString('en-IN')}</td>
                          <td className="py-2.5 px-3 font-semibold">₹{Number(inst.amount || 0).toLocaleString('en-IN')}</td>
                          <td className="py-2.5 px-3 font-semibold text-[#2563eb]">₹{Number(inst.paidAmount || 0).toLocaleString('en-IN')}</td>
                          <td className="py-2.5 px-3">
                            {isPaid ? (
                              <span className={`px-2.5 py-1 rounded-full text-xs font-bold ${lateFeeAmt > 0 ? 'bg-amber-100 text-amber-800' : 'bg-[#e6f4ea] text-[#137333]'}`}>
                                {lateFeeAmt > 0 ? `Paid (Late +₹${lateFeeAmt})` : 'Paid'}
                              </span>
                            ) : isOverdue ? (
                              <span className="px-2 py-0.5 rounded-full text-[0.65rem] font-bold bg-red-100 text-red-700">Overdue</span>
                            ) : (
                              <span className="px-2 py-0.5 rounded-full text-[0.65rem] font-medium bg-[#f0efe9] text-[#55534e]">Pending</span>
                            )}
                          </td>
                          <td className="py-2.5 px-3">
                            {lateFeeAmt > 0 ? (
                              lateUnpaid > 0 && !isClosed ? (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setLateFeeModalInst(inst);
                                    setLateFeePayForm({ amount: lateUnpaid, paymentDate: toIsoDate(new Date()), paymentMode: 'Cash' });
                                  }}
                                  className="px-2 py-0.5 rounded-full text-[0.68rem] font-bold bg-amber-100 hover:bg-amber-200 text-amber-900 border border-amber-300"
                                >
                                  ₹{lateUnpaid} Due
                                </button>
                              ) : (
                                <span className="px-2 py-0.5 rounded-full text-[0.68rem] font-semibold bg-emerald-50 text-emerald-700">
                                  ₹{lateFeeAmt} Paid
                                </span>
                              )
                            ) : '—'}
                          </td>
                          <td className="py-2.5 px-3 text-right text-[0.72rem] text-[#7a7872]">
                            {editingDateIdx === idx ? (
                              <div className="inline-flex items-center gap-1">
                                <input type="date" value={editingDateVal} onChange={(e) => setEditingDateVal(e.target.value)} className="border rounded px-1 py-0.5 text-[0.7rem]" />
                                <button
                                  onClick={async () => {
                                    const saved = await api.updateLoan(selectedLoan._id || selectedLoan.loanId, {
                                      installmentDateUpdate: { index: idx, paymentDate: editingDateVal }
                                    });
                                    setSelectedLoan(saved);
                                    setEditingDateIdx(null);
                                    await fetchLoans();
                                  }}
                                  className="px-1.5 py-0.5 bg-[#141413] text-white rounded text-[0.65rem]"
                                >
                                  OK
                                </button>
                              </div>
                            ) : (
                              <div className="flex items-center justify-end gap-1.5">
                                <span>{inst.paymentDate ? new Date(inst.paymentDate).toLocaleDateString('en-IN') : '—'}</span>
                                {isPaid && (
                                  <>
                                    <button
                                      type="button"
                                      onClick={() => { setEditingDateIdx(idx); setEditingDateVal(toIsoDate(inst.paymentDate)); }}
                                      className="text-slate-400 hover:text-slate-800"
                                      title="Edit Payment Date"
                                    >
                                      ✏️
                                    </button>
                                    {selectedLoan.customerPhone && (
                                      <button
                                        type="button"
                                        onClick={() => shareEmiPaymentReceipt({
                                          customerName: selectedLoan.customer,
                                          customerMobile: selectedLoan.customerPhone,
                                          accountNumber: selectedLoan.loanId,
                                          vehicleName: selectedLoan.vehicleName,
                                          registrationNumber: selectedLoan.registrationNumber,
                                          amountPaid: inst.paidAmount,
                                          receiptNo: inst.receiptNo,
                                          paymentDate: inst.paymentDate,
                                          outstandingAmount: sb.outstanding
                                        })}
                                        className="p-1 rounded text-[#25D366] hover:bg-[#25D366]/10"
                                        title="Send Receipt on WhatsApp"
                                      >
                                        <WhatsAppIcon size={12} />
                                      </button>
                                    )}
                                  </>
                                )}
                              </div>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
                </div>

                {/* Manual Overdue Log if any */}
                {sb.manualOverdueLog.length > 0 && (
                  <div className="p-3 rounded-xl bg-amber-50/70 border border-amber-200 text-xs space-y-1.5">
                    <div className="font-bold text-amber-900">Extra-Month Manual Overdue Interest (Total: ₹{sb.manualOverdue.toLocaleString('en-IN')})</div>
                    {sb.manualOverdueLog.map((m, idx) => (
                      <div key={idx} className="flex justify-between items-center bg-white px-2.5 py-1.5 rounded border border-amber-100">
                        <span>{m.reason} ({m.months} mo · {new Date(m.addedDate).toLocaleDateString('en-IN')})</span>
                        <div className="flex items-center gap-2">
                          <span className="font-bold text-amber-900">+₹{Number(m.amount || 0).toLocaleString('en-IN')}</span>
                          {!isClosed && (
                            <button
                              type="button"
                              onClick={async () => {
                                const saved = await api.updateLoan(selectedLoan._id || selectedLoan.loanId, { removeManualOverdueIndex: idx });
                                setSelectedLoan(saved);
                                await fetchLoans();
                              }}
                              className="text-red-600 hover:underline text-[0.68rem]"
                            >
                              Remove
                            </button>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="p-4 border-t border-[#e6e5e1] bg-[#fbfbfa] flex items-center justify-between">
                <button
                  onClick={() => { setIsScheduleOpen(false); handleOpenView(selectedLoan); }}
                  className="px-3 py-2 text-xs font-semibold bg-[#f0efe9] rounded-lg"
                >
                  View Full Details
                </button>
                {!isClosed && (
                  <div className="flex gap-2">
                    <button
                      onClick={() => { setIsScheduleOpen(false); handleOpenEarlyClose(selectedLoan); }}
                      className="px-3 py-2 text-xs font-semibold bg-amber-50 text-amber-800 border border-amber-200 rounded-lg"
                    >
                      Early Close
                    </button>
                    <button
                      onClick={() => { setIsScheduleOpen(false); handleOpenCollect(selectedLoan); }}
                      className="px-4 py-2 text-xs font-bold bg-[#141413] text-white rounded-lg"
                    >
                      Collect EMI
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>
        );
      })()}

      {/* ================= MODAL: COLLECT LATE FEE QUICK ================= */}
      {lateFeeModalInst && selectedLoan && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="bg-white rounded-xl border p-5 w-full max-w-sm shadow-2xl space-y-3 text-xs">
            <div className="flex justify-between items-center">
              <h3 className="font-bold text-sm">Collect Late Fee · EMI #{lateFeeModalInst.emiNumber}</h3>
              <button onClick={() => setLateFeeModalInst(null)}><X size={16} /></button>
            </div>
            <div>
              <label className="block font-semibold mb-1">Late Fee Amount (₹)</label>
              <input
                type="number"
                value={lateFeePayForm.amount}
                onChange={(e) => setLateFeePayForm({ ...lateFeePayForm, amount: e.target.value })}
                className="w-full border rounded-lg px-3 py-2"
              />
            </div>
            <div>
              <label className="block font-semibold mb-1">Payment Date</label>
              <input
                type="date"
                value={lateFeePayForm.paymentDate}
                onChange={(e) => setLateFeePayForm({ ...lateFeePayForm, paymentDate: e.target.value })}
                className="w-full border rounded-lg px-3 py-2"
              />
            </div>
            <div>
              <label className="block font-semibold mb-1">Mode</label>
              <select
                value={lateFeePayForm.paymentMode}
                onChange={(e) => setLateFeePayForm({ ...lateFeePayForm, paymentMode: e.target.value })}
                className="w-full border rounded-lg px-3 py-2"
              >
                <option value="Cash">Cash</option>
                <option value="UPI">UPI</option>
                <option value="Bank Transfer">Bank Transfer</option>
              </select>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button onClick={() => setLateFeeModalInst(null)} className="px-3 py-1.5 border rounded-lg">Cancel</button>
              <button
                onClick={async () => {
                  const res = await api.collectLoanEmi(selectedLoan._id || selectedLoan.loanId, {
                    amount: Number(lateFeePayForm.amount),
                    overduePaidAmount: Number(lateFeePayForm.amount),
                    isOverdueOnly: true,
                    targetEmiNumber: lateFeeModalInst.emiNumber,
                    paymentDate: lateFeePayForm.paymentDate,
                    paymentMode: lateFeePayForm.paymentMode,
                    note: `Late fee settlement for EMI #${lateFeeModalInst.emiNumber}`
                  });
                  setLateFeeModalInst(null);
                  if (res?.data?.account) setSelectedLoan(res.data.account);
                  showToast('Late fee collected.');
                  await fetchLoans();
                }}
                className="px-4 py-1.5 bg-[#141413] text-white font-bold rounded-lg"
              >
                Collect Fee
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ================= MODAL: COLLECT EMI ================= */}
      {isCollectModalOpen && selectedLoan && collectPreview && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs p-4">
          <div className="bg-white rounded-2xl border border-[#e6e5e1] w-full max-w-lg p-6 shadow-2xl">
            <div className="flex justify-between items-center pb-3 border-b border-[#e6e5e1]">
              <div>
                <h3 className="text-base font-bold text-[#141413]">Collect Loan EMI Payment</h3>
                <p className="text-xs text-[#7a7872]">{selectedLoan.customer} · {selectedLoan.loanId} ({selectedLoan.registrationNumber})</p>
              </div>
              <button onClick={() => setIsCollectModalOpen(false)}><X size={18} /></button>
            </div>

            <form onSubmit={handleCollectSubmit} className="space-y-4 mt-4 text-xs">
              {errorMsg && <div className="p-2.5 bg-red-50 border border-red-200 text-red-700 rounded-lg">{errorMsg}</div>}

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 p-3 rounded-xl bg-slate-50 border text-center">
                <div><span className="text-[0.65rem] text-slate-500 block">Next EMI Due</span><strong className="text-sm">₹{collectPreview.fullEmiDue.toLocaleString('en-IN')}</strong></div>
                <div><span className="text-[0.65rem] text-amber-700 block">Late Fee ({collectPreview.lateMonths} mo)</span><strong className="text-sm text-amber-800">+₹{collectPreview.thisEmiLateCharge.toLocaleString('en-IN')}</strong></div>
                <div><span className="text-[0.65rem] text-slate-500 block">Prev Unpaid Late</span><strong className="text-sm">+₹{collectPreview.prevUnpaidOverdue.toLocaleString('en-IN')}</strong></div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold mb-1">Payment Date *</label>
                  <input
                    type="date"
                    required
                    value={collectData.paymentDate}
                    onChange={(e) => handleCollectDateChange(e.target.value)}
                    className="w-full border rounded-lg px-3 py-2"
                  />
                </div>
                <div>
                  <label className="block font-bold mb-1">Total Collect Amount (₹) *</label>
                  <input
                    type="number"
                    required
                    min="1"
                    value={collectData.amount}
                    onChange={(e) => setCollectData({ ...collectData, amount: e.target.value })}
                    className="w-full border rounded-lg px-3 py-2 font-bold"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold mb-1">Payment Mode</label>
                  <select
                    value={collectData.paymentMode}
                    onChange={(e) => setCollectData({ ...collectData, paymentMode: e.target.value })}
                    className="w-full border rounded-lg px-3 py-2"
                  >
                    <option value="Cash">Cash</option>
                    <option value="UPI">UPI</option>
                    <option value="Bank Transfer">Bank Transfer</option>
                    <option value="Cheque">Cheque</option>
                  </select>
                </div>
                <div>
                  <label className="block font-bold mb-1">Receipt / Ref #</label>
                  <input
                    type="text"
                    value={collectData.referenceNumber}
                    onChange={(e) => setCollectData({ ...collectData, referenceNumber: e.target.value })}
                    className="w-full border rounded-lg px-3 py-2"
                  />
                </div>
              </div>

              <div>
                <label className="block font-bold mb-1">Notes</label>
                <input
                  type="text"
                  value={collectData.notes}
                  onChange={(e) => setCollectData({ ...collectData, notes: e.target.value })}
                  className="w-full border rounded-lg px-3 py-2"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setIsCollectModalOpen(false)} className="px-4 py-2 border rounded-lg">Cancel</button>
                <button type="submit" disabled={submitting} className="px-5 py-2 bg-[#141413] text-white font-bold rounded-lg">
                  {submitting ? 'Saving...' : 'Confirm & Print Receipt'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ================= MODAL: EARLY CLOSE / FORECLOSURE ================= */}
      {isEarlyCloseModalOpen && selectedLoan && (() => {
        const eb = getLoanBreakdown(selectedLoan);
        const rebate = Number(earlyCloseData.interestRebate || 0);
        const extraPen = Number(earlyCloseData.overduePenalty || 0);
        const finalNet = Math.max(0, eb.baseRemaining + extraPen - rebate);

        return (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs p-4">
            <div className="bg-white rounded-2xl border border-[#e6e5e1] w-full max-w-md p-5 shadow-2xl space-y-4 text-xs">
              <div className="flex justify-between items-center border-b pb-3">
                <div>
                  <h3 className="font-bold text-sm">Early Close / Foreclosure Settlement</h3>
                  <p className="text-[#7a7872]">{selectedLoan.customer} · {selectedLoan.loanId}</p>
                </div>
                <button onClick={() => setIsEarlyCloseModalOpen(false)}><X size={18} /></button>
              </div>

              <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 space-y-1">
                <div className="flex justify-between"><span>Base Balance Remaining:</span><strong>₹{eb.baseRemaining.toLocaleString('en-IN')}</strong></div>
                <div className="flex justify-between text-emerald-700"><span>Auto Rebate ({eb.remainingMonths} Mo × ₹{eb.monthlyInterestAmount}/mo):</span><strong>-₹{eb.suggestedForecloseRebate.toLocaleString('en-IN')}</strong></div>
                {eb.processingFee > 0 && (
                  <div className="text-[0.68rem] text-amber-800 pt-1">Note: Processing Fee ₹{eb.processingFee.toLocaleString('en-IN')} is 1-time Non-Refundable.</div>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold mb-1">Interest Rebate Waiver (₹)</label>
                  <input
                    type="number"
                    min="0"
                    value={earlyCloseData.interestRebate}
                    onChange={(e) => setEarlyCloseData({ ...earlyCloseData, interestRebate: Number(e.target.value || 0) })}
                    className="w-full border rounded-lg px-3 py-2 font-bold text-emerald-700"
                  />
                </div>
                <div>
                  <label className="block font-bold mb-1">Unpaid Late Fee (₹)</label>
                  <input
                    type="number"
                    min="0"
                    value={earlyCloseData.overduePenalty}
                    onChange={(e) => setEarlyCloseData({ ...earlyCloseData, overduePenalty: Number(e.target.value || 0) })}
                    className="w-full border rounded-lg px-3 py-2"
                  />
                </div>
              </div>

              <div className="p-3 rounded-xl bg-[#141413] text-white flex justify-between items-center">
                <span className="font-semibold">Final Foreclosure Settlement:</span>
                <span className="text-lg font-black">₹{finalNet.toLocaleString('en-IN')}</span>
              </div>

              <div className="flex justify-end gap-2">
                <button type="button" onClick={() => setIsEarlyCloseModalOpen(false)} className="px-4 py-2 border rounded-lg">Cancel</button>
                <button
                  type="button"
                  disabled={submitting}
                  onClick={async () => {
                    setSubmitting(true);
                    try {
                      await api.collectLoanEmi(selectedLoan._id || selectedLoan.loanId, {
                        amount: finalNet,
                        isForeclosure: true,
                        interestRebate: rebate,
                        overduePenalty: Math.max(0, extraPen - eb.unpaidOverdue),
                        paymentMode: earlyCloseData.paymentMode,
                        note: earlyCloseData.remarks
                      });
                      setIsEarlyCloseModalOpen(false);
                      showToast('Loan foreclosed! You can now release RC documents from vault.');
                      await fetchLoans();
                    } finally {
                      setSubmitting(false);
                    }
                  }}
                  className="px-5 py-2 bg-[#141413] text-white font-bold rounded-lg"
                >
                  {submitting ? 'Settling...' : 'Confirm Foreclosure'}
                </button>
              </div>
            </div>
          </div>
        );
      })()}

      {/* ================= MODAL: RELEASE RC VAULT DOCUMENTS ================= */}
      {isReleaseModalOpen && selectedLoan && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="bg-white rounded-2xl border w-full max-w-md p-5 shadow-2xl space-y-4 text-xs">
            <div className="flex justify-between items-center border-b pb-3">
              <h3 className="font-bold text-sm flex items-center gap-2"><ShieldCheck size={16} className="text-emerald-600" /> Release RC Vault Documents</h3>
              <button onClick={() => setIsReleaseModalOpen(false)}><X size={18} /></button>
            </div>
            {errorMsg && <div className="p-2.5 bg-red-50 border border-red-200 text-red-700 rounded-lg">{errorMsg}</div>}
            <div className="p-3 rounded-lg bg-slate-50 border space-y-1">
              <div><strong>Customer:</strong> {selectedLoan.customer}</div>
              <div><strong>Documents Held:</strong> {selectedLoan.documentsHeld || 'Original RC Smart Card'}</div>
              <div><strong>Outstanding Balance:</strong> <span className={Number(selectedLoan.outstandingAmount) > 0 ? 'text-red-700 font-bold' : 'text-emerald-700 font-bold'}>₹{Number(selectedLoan.outstandingAmount || 0).toLocaleString('en-IN')}</span></div>
            </div>
            <form onSubmit={handleReleaseSubmit} className="space-y-3">
              <div>
                <label className="block font-bold mb-1">Handover Confirmation Notes</label>
                <textarea rows={2} value={releaseNotes} onChange={(e) => setReleaseNotes(e.target.value)} className="w-full border rounded-lg px-3 py-2" />
              </div>
              <div className="flex justify-end gap-2">
                <button type="button" onClick={() => setIsReleaseModalOpen(false)} className="px-4 py-2 border rounded-lg">Cancel</button>
                <button type="submit" disabled={submitting} className="px-4 py-2 bg-emerald-700 text-white font-bold rounded-lg">
                  {submitting ? 'Releasing...' : 'Confirm Release RC'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ================= MODAL: NEW CASH LOAN / REFINANCE ================= */}
      {isCreateModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs p-3 sm:p-4">
          <div className="bg-white rounded-2xl border border-[#e6e5e1] w-full max-w-2xl max-h-[92vh] overflow-y-auto p-6 shadow-2xl">
            <div className="flex justify-between items-center border-b pb-3 mb-4">
              <div>
                <h3 className="text-base font-bold text-[#141413]">Disburse New Cash Loan / Refinance (RC Vault)</h3>
                <p className="text-xs text-[#7a7872]">Cash-in-hand loan calculation · Same 2%/mo flat EMI, 7d grace & ₹200/mo late fee.</p>
              </div>
              <button onClick={() => setIsCreateModalOpen(false)}><X size={18} /></button>
            </div>

            <form onSubmit={handleCreateSubmit} className="space-y-4 text-xs">
              {errorMsg && <div className="p-2.5 bg-red-50 border border-red-200 text-red-700 rounded-lg">{errorMsg}</div>}

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block font-bold mb-1">Loan Category *</label>
                  <select
                    value={newLoan.loanType}
                    onChange={(e) => setNewLoan({ ...newLoan, loanType: e.target.value })}
                    className="w-full border rounded-lg px-3 py-2 font-semibold"
                  >
                    <option value="Cash Loan">Cash Loan (In Hand)</option>
                    <option value="Refinance">Vehicle Refinance</option>
                  </select>
                </div>
                <div>
                  <label className="block font-bold mb-1">Handover Mode *</label>
                  <select
                    value={newLoan.disbursementMode}
                    onChange={(e) => setNewLoan({ ...newLoan, disbursementMode: e.target.value })}
                    className="w-full border rounded-lg px-3 py-2 font-semibold"
                  >
                    <option value="Cash in Hand">Cash in Hand</option>
                    <option value="UPI">UPI</option>
                    <option value="Bank Transfer">Bank Transfer</option>
                  </select>
                </div>
                <div>
                  <label className="block font-bold mb-1">Existing Customer (Optional)</label>
                  <select
                    value={newLoan.customerId}
                    onChange={(e) => {
                      const cid = e.target.value;
                      const found = customers.find(c => (c.customerId || c._id) === cid);
                      setNewLoan({
                        ...newLoan,
                        customerId: cid,
                        customer: found?.name || newLoan.customer,
                        customerPhone: (found?.mobile && found.mobile !== '0000000000') ? found.mobile : newLoan.customerPhone
                      });
                    }}
                    className="w-full border rounded-lg px-3 py-2"
                  >
                    <option value="">-- Type New Below --</option>
                    {customers.map(c => (
                      <option key={c.customerId || c._id} value={c.customerId || c._id}>{c.name} ({c.mobile})</option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold mb-1">Customer Full Name *</label>
                  <input type="text" required value={newLoan.customer} onChange={(e) => setNewLoan({ ...newLoan, customer: e.target.value })} className="w-full border rounded-lg px-3 py-2" placeholder="Customer name" />
                </div>
                <div>
                  <label className="block font-bold mb-1">Mobile Number</label>
                  <input type="text" value={newLoan.customerPhone} onChange={(e) => setNewLoan({ ...newLoan, customerPhone: e.target.value })} className="w-full border rounded-lg px-3 py-2" placeholder="10-digit mobile" />
                </div>
                <div>
                  <label className="block font-bold mb-1">Vehicle Reg No (RC Pledge) *</label>
                  <input type="text" required value={newLoan.registrationNumber} onChange={(e) => setNewLoan({ ...newLoan, registrationNumber: e.target.value.toUpperCase() })} className="w-full border rounded-lg px-3 py-2 font-mono" placeholder="e.g. CG-04-..." />
                </div>
                <div>
                  <label className="block font-bold mb-1">Vehicle Model</label>
                  <input type="text" value={newLoan.vehicleName} onChange={(e) => setNewLoan({ ...newLoan, vehicleName: e.target.value })} className="w-full border rounded-lg px-3 py-2" placeholder="e.g. Honda Activa 6G" />
                </div>
              </div>

              {/* Financial Inputs */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2 border-t">
                <div>
                  <label className="block font-bold mb-1">Cash Given (₹) *</label>
                  <input
                    type="number"
                    required
                    min="1"
                    value={newLoan.loanAmount}
                    onChange={(e) => {
                      const amt = Math.max(0, Number(e.target.value || 0));
                      const fee = Math.round(amt * (Number(newLoan.processingFeePercent || 0) / 100));
                      setNewLoan({ ...newLoan, loanAmount: amt, processingFee: fee });
                    }}
                    className="w-full border rounded-lg px-3 py-2 font-bold"
                  />
                </div>
                <div>
                  <label className="block font-bold mb-1">Proc. Fee (%)</label>
                  <input
                    type="number"
                    step="0.5"
                    min="0"
                    value={newLoan.processingFeePercent}
                    onChange={(e) => {
                      const pct = Math.max(0, Number(e.target.value || 0));
                      const fee = Math.round(Number(newLoan.loanAmount || 0) * (pct / 100));
                      setNewLoan({ ...newLoan, processingFeePercent: pct, processingFee: fee });
                    }}
                    className="w-full border rounded-lg px-3 py-2"
                  />
                </div>
                <div>
                  <label className="block font-bold mb-1">Proc. Fee (₹)</label>
                  <input
                    type="number"
                    min="0"
                    value={newLoan.processingFee}
                    onChange={(e) => {
                      const fee = Math.max(0, Number(e.target.value || 0));
                      const base = Math.max(1, Number(newLoan.loanAmount || 1));
                      setNewLoan({ ...newLoan, processingFee: fee, processingFeePercent: Number(((fee / base) * 100).toFixed(2)) });
                    }}
                    className="w-full border rounded-lg px-3 py-2"
                  />
                </div>
                <div>
                  <label className="block font-bold mb-1">Monthly Interest (%)</label>
                  <input
                    type="number"
                    step="0.1"
                    min="0"
                    value={newLoan.monthlyInterestRate}
                    onChange={(e) => setNewLoan({ ...newLoan, monthlyInterestRate: Number(e.target.value || 0) })}
                    className="w-full border rounded-lg px-3 py-2"
                  />
                </div>
                <div>
                  <label className="block font-bold mb-1">Tenure (Months) *</label>
                  <input
                    type="number"
                    min="1"
                    max="84"
                    required
                    value={newLoan.totalEMI}
                    onChange={(e) => setNewLoan({ ...newLoan, totalEMI: Number(e.target.value || 1) })}
                    className="w-full border rounded-lg px-3 py-2 font-bold"
                  />
                </div>
                <div>
                  <label className="block font-bold mb-1">Loan Date</label>
                  <input type="date" value={newLoan.loanDate} onChange={(e) => setNewLoan({ ...newLoan, loanDate: e.target.value })} className="w-full border rounded-lg px-3 py-2" />
                </div>
                <div>
                  <label className="block font-bold mb-1">1st EMI Start Date *</label>
                  <input type="date" required value={newLoan.firstDueDate} onChange={(e) => setNewLoan({ ...newLoan, firstDueDate: e.target.value })} className="w-full border rounded-lg px-3 py-2 font-semibold" />
                </div>
                <div>
                  <label className="block font-bold mb-1">Late Fee (₹/Mo)</label>
                  <input type="number" min="0" value={newLoan.lateFeePerMonth} onChange={(e) => setNewLoan({ ...newLoan, lateFeePerMonth: Number(e.target.value || 0) })} className="w-full border rounded-lg px-3 py-2" />
                </div>
              </div>

              {/* Live Formula Box */}
              <div className="p-3 rounded-xl bg-slate-900 text-white grid grid-cols-2 sm:grid-cols-4 gap-2 text-center">
                <div><span className="text-[0.62rem] text-slate-400 uppercase block">Net Principal</span><strong className="text-sm">₹{newLoanPreview.netPrin.toLocaleString('en-IN')}</strong></div>
                <div><span className="text-[0.62rem] text-slate-400 uppercase block">Interest ({newLoan.monthlyInterestRate}%/mo × {newLoan.totalEMI})</span><strong className="text-sm">+₹{newLoanPreview.totalInt.toLocaleString('en-IN')}</strong></div>
                <div><span className="text-[0.62rem] text-slate-400 uppercase block">Total Payable</span><strong className="text-sm">₹{newLoanPreview.totalPay.toLocaleString('en-IN')}</strong></div>
                <div><span className="text-[0.62rem] text-emerald-300 uppercase block">Monthly EMI</span><strong className="text-base text-emerald-400">₹{newLoanPreview.emi.toLocaleString('en-IN')}/mo</strong></div>
              </div>

              <div>
                <label className="block font-bold mb-1">Documents Held in RC Vault</label>
                <input type="text" value={newLoan.documentsHeld} onChange={(e) => setNewLoan({ ...newLoan, documentsHeld: e.target.value })} className="w-full border rounded-lg px-3 py-2" />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setIsCreateModalOpen(false)} className="px-4 py-2 border rounded-lg">Cancel</button>
                <button type="submit" disabled={submitting} className="px-5 py-2 bg-[#141413] text-white font-bold rounded-lg">
                  {submitting ? 'Disbursing...' : 'Confirm & Disburse Loan'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
