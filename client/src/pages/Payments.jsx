import React, { useState, useEffect, useMemo, useCallback } from 'react';
import {
  Search, Plus, Calendar, Printer,
  ArrowUpRight, ArrowDownRight, CheckCircle2, X, Download,
  Banknote, Landmark, Smartphone, Edit3, Trash2, MessageCircle, Wallet,
  BookOpen, ArrowRight, LayoutList, Layers
} from 'lucide-react';
import { api } from '../api';
import { openWhatsApp } from '../utils/whatsapp';

const formatINR = (num) => {
  const n = Number(num || 0);
  return `${n < 0 ? '-' : ''}₹${Math.abs(Math.round(n)).toLocaleString('en-IN')}`;
};

const toIsoDate = (d) => {
  if (!d) return new Date().toISOString().substring(0, 10);
  const dt = new Date(d);
  if (Number.isNaN(dt.getTime())) return new Date().toISOString().substring(0, 10);
  return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`;
};

const formatDate = (d) => {
  if (!d) return '—';
  const dt = new Date(d);
  if (Number.isNaN(dt.getTime())) return '—';
  return dt.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
};

const formatDayBanner = (isoDay) => {
  if (!isoDay) return 'Unknown Date';
  const todayIso = toIsoDate(new Date());
  const y = new Date();
  y.setDate(y.getDate() - 1);
  const yesterdayIso = toIsoDate(y);
  const label = formatDate(`${isoDay}T12:00:00`);
  if (isoDay === todayIso) return `${label} · Today`;
  if (isoDay === yesterdayIso) return `${label} · Yesterday`;
  return label;
};

const CATEGORY_LABELS = {
  VEHICLE_SALE: 'Vehicle Sale',
  DOWN_PAYMENT: 'Down Payment',
  VEHICLE_PURCHASE: 'Vehicle Purchase',
  REPAIR_BILL: 'Workshop Service Bill',
  FINANCE_EMI: 'Finance EMI',
  LOAN_EMI: 'Cash / Refinance Loan',
  LATE_FEE: 'Late / Overdue Fee',
  RTO_AGENT_FEE: 'RTO Agent Fee',
  RTO_EXPENSE: 'RTO Office Fee',
  SPARE_PARTS: 'Spare Parts',
  SHOWROOM_EXPENSE: 'Showroom Expense',
  WORKSHOP_LABOUR: 'Workshop Labour',
  FUEL: 'Fuel / Transport',
  SALARY: 'Staff Salary / Advance',
  RENT: 'Showroom Rent',
  TEA_SNACKS: 'Tea & Refreshment',
  OFFICE_EXPENSE: 'Office / Electricity / Wi-Fi',
  OTHER: 'Other'
};

const getCatLabel = (cat) => CATEGORY_LABELS[cat] || (cat || 'Other').replace(/_/g, ' ');

const EXPENSE_OUT_CATEGORIES = [
  'SALARY', 'RENT', 'FUEL', 'TEA_SNACKS', 'OFFICE_EXPENSE',
  'SHOWROOM_EXPENSE', 'RTO_EXPENSE', 'WORKSHOP_LABOUR', 'SPARE_PARTS', 'VEHICLE_PURCHASE', 'RTO_AGENT_FEE', 'OTHER'
];

export default function Payments({
  settings = {},
  sales = [],
  initialPaymentData,
  onClearInitialPaymentData,
  onRefreshData,
  onNavigate
}) {
  const [activeTab, setActiveTab] = useState('CASHBOOK'); // 'CASHBOOK' | 'PAYMENT_IN' | 'PAYMENT_OUT' | 'EXPENSES' | 'PENDING'
  const [dayGrouped, setDayGrouped] = useState(true);
  const [payments, setPayments] = useState([]);
  const [customers, setCustomers] = useState([]);
  const [expenseCategories, setExpenseCategories] = useState([]);
  const [cashbookSummary, setCashbookSummary] = useState({
    totalMoneyIn: 0,
    totalMoneyOut: 0,
    netCashbookBalance: 0,
    openingBalance: 0,
    periodIn: 0,
    periodOut: 0,
    periodClosingBalance: 0,
    modeBalances: {
      cash: { in: 0, out: 0, net: 0 },
      bank: { in: 0, out: 0, net: 0 },
      upi: { in: 0, out: 0, net: 0 }
    }
  });
  const [loading, setLoading] = useState(true);

  // Filters
  const [search, setSearch] = useState('');
  const [modeFilter, setModeFilter] = useState('ALL');
  const [categoryFilter, setCategoryFilter] = useState('ALL');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [datePreset, setDatePreset] = useState('ALL');

  // Modals & Toasts
  const [isReceiptModalOpen, setIsReceiptModalOpen] = useState(false);
  const [selectedReceipt, setSelectedReceipt] = useState(null);
  const [isAddInModalOpen, setIsAddInModalOpen] = useState(false);
  const [isAddOutModalOpen, setIsAddOutModalOpen] = useState(false);
  const [editingPayment, setEditingPayment] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [toastMsg, setToastMsg] = useState('');

  const showToast = (msg) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(''), 3500);
  };

  const defaultFormIn = () => ({
    direction: 'IN',
    partyId: '',
    partyName: '',
    partyPhone: '',
    partyType: 'Customer',
    category: 'VEHICLE_SALE',
    amount: '',
    paymentMode: 'Cash',
    vehicleRegNo: '',
    referenceId: '',
    transactionRef: '',
    paymentDate: toIsoDate(new Date()),
    notes: 'Showroom payment receipt'
  });

  const defaultFormOut = () => ({
    direction: 'OUT',
    partyName: '',
    partyPhone: '',
    partyType: 'Vendor',
    category: 'SHOWROOM_EXPENSE',
    amount: '',
    paymentMode: 'Cash',
    vehicleRegNo: '',
    transactionRef: '',
    paymentDate: toIsoDate(new Date()),
    notes: ''
  });

  const [formIn, setFormIn] = useState(defaultFormIn);
  const [formOut, setFormOut] = useState(defaultFormOut);

  const fetchPayments = useCallback(async () => {
    try {
      setLoading(true);
      const params = { limit: 500 };
      if (search.trim()) params.search = search.trim();
      if (modeFilter !== 'ALL') params.paymentMode = modeFilter;
      if (categoryFilter !== 'ALL') params.category = categoryFilter;
      if (fromDate) params.fromDate = fromDate;
      if (toDate) params.toDate = toDate;

      const [res, custRes] = await Promise.all([
        api.getCashbookPayments(params),
        api.getCustomers().catch(() => [])
      ]);
      const list = res?.data || (Array.isArray(res) ? res : []);
      setPayments(list);
      if (res?.cashbookSummary) setCashbookSummary(res.cashbookSummary);
      if (res?.expenseCategories) setExpenseCategories(res.expenseCategories);
      setCustomers(Array.isArray(custRes) ? custRes : (custRes?.data || []));
    } catch (err) {
      console.error('Failed to load cashbook:', err);
    } finally {
      setLoading(false);
    }
  }, [search, modeFilter, categoryFilter, fromDate, toDate]);

  useEffect(() => {
    fetchPayments();
    const handleSync = () => fetchPayments();
    window.addEventListener('mda_data_sync', handleSync);
    return () => window.removeEventListener('mda_data_sync', handleSync);
  }, [fetchPayments]);

  useEffect(() => {
    if (initialPaymentData) {
      setFormIn({
        direction: 'IN',
        partyId: initialPaymentData.customerId || '',
        partyName: initialPaymentData.customerName || '',
        partyPhone: initialPaymentData.customerPhone || '',
        partyType: 'Customer',
        category: 'VEHICLE_SALE',
        amount: initialPaymentData.balanceDue || '',
        paymentMode: 'Cash',
        vehicleRegNo: initialPaymentData.registrationNumber || '',
        referenceId: initialPaymentData.invoiceNo || '',
        transactionRef: `INV-${Date.now().toString().slice(-6)}`,
        paymentDate: toIsoDate(new Date()),
        notes: `Settlement for Invoice #${initialPaymentData.invoiceNo || 'INV'}`
      });
      setIsAddInModalOpen(true);
      if (onClearInitialPaymentData) onClearInitialPaymentData();
    }
  }, [initialPaymentData, onClearInitialPaymentData]);

  const applyDatePreset = (preset) => {
    setDatePreset(preset);
    const today = new Date();
    if (preset === 'ALL') {
      setFromDate('');
      setToDate('');
    } else if (preset === 'TODAY') {
      const iso = toIsoDate(today);
      setFromDate(iso);
      setToDate(iso);
    } else if (preset === 'YESTERDAY') {
      const y = new Date(today);
      y.setDate(y.getDate() - 1);
      const iso = toIsoDate(y);
      setFromDate(iso);
      setToDate(iso);
    } else if (preset === 'THIS_MONTH') {
      const first = new Date(today.getFullYear(), today.getMonth(), 1);
      setFromDate(toIsoDate(first));
      setToDate(toIsoDate(today));
    } else if (preset === 'LAST_30') {
      const prev = new Date(today);
      prev.setDate(prev.getDate() - 30);
      setFromDate(toIsoDate(prev));
      setToDate(toIsoDate(today));
    }
  };

  const filteredPayments = useMemo(() => {
    return payments.filter((p) => {
      if (activeTab === 'PAYMENT_IN') return p.direction === 'IN';
      if (activeTab === 'PAYMENT_OUT') return p.direction === 'OUT';
      if (activeTab === 'EXPENSES') return p.direction === 'OUT' && EXPENSE_OUT_CATEGORIES.includes(p.category);
      return true;
    });
  }, [payments, activeTab]);

  // Daybook groups
  const groupedDays = useMemo(() => {
    const groups = [];
    const map = new Map();
    filteredPayments.forEach((p) => {
      const isoDay = toIsoDate(p.paymentDate || p.createdAt);
      if (!map.has(isoDay)) {
        const g = { isoDay, label: formatDayBanner(isoDay), totalIn: 0, totalOut: 0, items: [] };
        map.set(isoDay, g);
        groups.push(g);
      }
      const grp = map.get(isoDay);
      const amt = Number(p.amount || 0);
      if (p.direction === 'IN') grp.totalIn += amt;
      else grp.totalOut += amt;
      grp.items.push(p);
    });
    return groups;
  }, [filteredPayments]);

  const pendingInvoices = useMemo(() => {
    return (sales || [])
      .filter(s => {
        const balance = Number(s.balanceDue ?? (Number(s.totalAmount || 0) - Number(s.paidAmount || 0)));
        return balance > 1;
      })
      .map(s => ({
        saleId: s._id || s.saleId || s.id,
        invoiceNo: s.invoiceNo || s.saleId || 'INV',
        customerId: s.customerId || '',
        customerName: s.customerName || s.customer || 'Customer',
        customerPhone: s.customerPhone || 'N/A',
        vehicleName: s.vehicleName || 'Vehicle',
        registrationNumber: s.registrationNo || s.registrationNumber || '',
        totalAmount: Number(s.sellingPrice || s.totalAmount || 0),
        paidAmount: Number(s.paidAmount || 0),
        balanceDue: Number(s.balanceDue ?? (Number(s.sellingPrice || s.totalAmount || 0) - Number(s.paidAmount || 0)))
      }));
  }, [sales]);

  const totalPendingReceivable = useMemo(() => pendingInvoices.reduce((sum, item) => sum + item.balanceDue, 0), [pendingInvoices]);

  const handleOpenCustomerKhata = (partyName) => {
    if (!onNavigate) return;
    try { sessionStorage.setItem('mda_ledger_focus_customer', partyName || ''); } catch {}
    onNavigate('customer-ledger');
  };

  const handleSubmitPaymentIn = async (e) => {
    e.preventDefault();
    if (!formIn.partyName || !formIn.amount || Number(formIn.amount) <= 0) {
      setErrorMsg('Please enter Customer / Payer name and positive amount.');
      return;
    }
    try {
      setSubmitting(true);
      await api.createCentralPayment({ ...formIn, amount: Number(formIn.amount) });
      setIsAddInModalOpen(false);
      setFormIn(defaultFormIn());
      showToast('Cash receipt recorded & Cashbook updated.');
      await fetchPayments();
      if (onRefreshData) onRefreshData();
    } catch (err) {
      setErrorMsg(err.message || 'Failed to record receipt.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleSubmitPaymentOut = async (e) => {
    e.preventDefault();
    if (!formOut.partyName || !formOut.amount || Number(formOut.amount) <= 0) {
      setErrorMsg('Please enter Payee / Vendor name and positive amount.');
      return;
    }
    try {
      setSubmitting(true);
      await api.createCentralPayment({ ...formOut, amount: Number(formOut.amount) });
      setIsAddOutModalOpen(false);
      setFormOut(defaultFormOut());
      showToast('Expense / Payout voucher recorded.');
      await fetchPayments();
      if (onRefreshData) onRefreshData();
    } catch (err) {
      setErrorMsg(err.message || 'Failed to record voucher.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleSaveEdit = async (e) => {
    e.preventDefault();
    if (!editingPayment) return;
    try {
      setSubmitting(true);
      await api.updateCentralPayment(editingPayment._id || editingPayment.paymentId, {
        partyName: editingPayment.partyName,
        amount: Number(editingPayment.amount),
        paymentMode: editingPayment.paymentMode,
        category: editingPayment.category,
        vehicleRegNo: editingPayment.vehicleRegNo,
        paymentDate: editingPayment.editDate,
        transactionRef: editingPayment.transactionRef,
        notes: editingPayment.notes
      });
      setEditingPayment(null);
      showToast('Cashbook entry updated.');
      await fetchPayments();
      if (onRefreshData) onRefreshData();
    } catch (err) {
      alert(err.message || 'Failed to update entry');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeletePayment = async (p) => {
    if (!window.confirm(`Delete voucher ${p.receiptNo || p.paymentId} (₹${Number(p.amount || 0).toLocaleString('en-IN')})?`)) return;
    try {
      await api.deleteCentralPayment(p._id || p.paymentId);
      showToast(`Deleted ${p.receiptNo || p.paymentId}.`);
      await fetchPayments();
      if (onRefreshData) onRefreshData();
    } catch (err) {
      alert(err.message || 'Failed to delete entry');
    }
  };

  const handleExportCSV = () => {
    if (!filteredPayments.length) {
      showToast('No cashbook entries to export.');
      return;
    }
    const headers = ['Date', 'Voucher #', 'Direction', 'Party', 'Phone', 'Category', 'Vehicle Reg', 'Mode', 'Ref #', 'Inflow (INR)', 'Outflow (INR)', 'Running Cashbook Bal', 'Notes'];
    const rows = [
      headers.join(','),
      ...filteredPayments.map(p => [
        formatDate(p.paymentDate || p.createdAt),
        `"${p.receiptNo || p.paymentId}"`,
        p.direction,
        `"${(p.partyName || '').replace(/"/g, '""')}"`,
        `"${p.partyPhone || ''}"`,
        `"${getCatLabel(p.category)}"`,
        `"${p.vehicleRegNo || ''}"`,
        `"${p.paymentMode || ''}"`,
        `"${p.transactionRef || ''}"`,
        p.direction === 'IN' ? p.amount : 0,
        p.direction === 'OUT' ? p.amount : 0,
        p.runningBalance ?? 0,
        `"${(p.notes || '').replace(/"/g, '""')}"`
      ].join(','))
    ];
    const blob = new Blob([rows.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `MaaDurga_Cashbook_${toIsoDate(new Date())}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handlePrintRegister = () => {
    const w = window.open('', '_blank', 'width=960,height=740');
    if (!w) return;
    w.document.write(`
      <html>
        <head>
          <title>Maa Durga Auto - Cashbook Statement</title>
          <style>
            body { font-family: Arial, sans-serif; color: #111; margin: 28px; font-size: 12px; }
            .hdr { display:flex; justify-content:space-between; border-bottom:2px solid #111; padding-bottom:10px; margin-bottom:14px; }
            .grid { display:grid; grid-template-columns:repeat(4,1fr); gap:10px; margin-bottom:14px; }
            .box { border:1px solid #d4d4d8; padding:10px; border-radius:6px; background:#fafafa; }
            table { width:100%; border-collapse:collapse; }
            th { background:#111; color:#fff; padding:7px; text-align:left; font-size:11px; }
            td { border-bottom:1px solid #e5e7eb; padding:7px; }
            .num { text-align:right; white-space:nowrap; }
          </style>
        </head>
        <body>
          <div class="hdr">
            <div><h2 style="margin:0;">${(settings.showroomName || settings.dealershipName || 'MAA DURGA AUTO').toUpperCase()} · CASHBOOK STATEMENT</h2><p style="margin:3px 0 0;color:#555;">${(!settings.address || String(settings.address).includes('Mumbai')) ? 'Bilaspur Road, Fafadih, Raipur, CG' : settings.address}</p></div>
            <div style="text-align:right;"><div><strong>Period:</strong> ${fromDate ? formatDate(fromDate) : 'All Time'} to ${toDate ? formatDate(toDate) : 'Today'}</div><div><strong>Printed:</strong> ${formatDate(new Date())}</div></div>
          </div>
          <div class="grid">
            <div class="box"><strong>Opening Bal:</strong><br/>${formatINR(cashbookSummary.openingBalance)}</div>
            <div class="box"><strong>Period Receipts (+):</strong><br/><span style="color:#15803d;">${formatINR(cashbookSummary.periodIn)}</span></div>
            <div class="box"><strong>Period Vouchers (-):</strong><br/><span style="color:#b91c1c;">${formatINR(cashbookSummary.periodOut)}</span></div>
            <div class="box"><strong>Closing Cashbook:</strong><br/><strong>${formatINR(cashbookSummary.periodClosingBalance)}</strong></div>
          </div>
          <table>
            <thead><tr><th>Date</th><th>Voucher #</th><th>Party</th><th>Category / Notes</th><th>Mode</th><th class="num">Inflow</th><th class="num">Outflow</th><th class="num">Balance</th></tr></thead>
            <tbody>
              ${filteredPayments.map(p => `
                <tr>
                  <td>${formatDate(p.paymentDate || p.createdAt)}</td>
                  <td>${p.receiptNo || p.paymentId}</td>
                  <td>${p.partyName}</td>
                  <td><strong>${getCatLabel(p.category)}</strong>${p.notes ? ' · ' + p.notes : ''}</td>
                  <td>${p.paymentMode}</td>
                  <td class="num" style="color:#15803d;">${p.direction === 'IN' ? formatINR(p.amount) : '—'}</td>
                  <td class="num" style="color:#b91c1c;">${p.direction === 'OUT' ? formatINR(p.amount) : '—'}</td>
                  <td class="num"><strong>${formatINR(p.runningBalance)}</strong></td>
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

  const handleWhatsAppReceipt = (p) => {
    const phone = p.partyPhone || '';
    if (!phone || phone === '0000000000') {
      showToast(`No valid mobile number linked to ${p.partyName}.`);
      return;
    }
    const msg = [
      `*MAA DURGA AUTO - Payment ${p.direction === 'IN' ? 'Receipt' : 'Voucher'}*`,
      `Voucher #: ${p.receiptNo || p.paymentId}`,
      `Date: ${formatDate(p.paymentDate || p.createdAt)}`,
      `Party: ${p.partyName}`,
      `Category: ${getCatLabel(p.category)}`,
      p.vehicleRegNo ? `Vehicle: ${p.vehicleRegNo}` : '',
      `*Amount: ${formatINR(p.amount)}* (${p.paymentMode})`,
      p.notes ? `Notes: ${p.notes}` : '',
      `Thank you · Maa Durga Auto, Raipur`
    ].filter(Boolean).join('\n');
    openWhatsApp(phone, msg);
  };

  const mb = cashbookSummary.modeBalances || { cash: { in: 0, out: 0, net: 0 }, bank: { in: 0, out: 0, net: 0 }, upi: { in: 0, out: 0, net: 0 } };

  const renderEntryRow = (p) => {
    const isIn = p.direction === 'IN';
    const hasCustomerKhata = onNavigate && (p.partyType === 'Customer' || p.partyId);
    return (
      <tr key={p._id || p.paymentId} className="hover:bg-[#fbfbfa] transition-colors">
        <td className="py-3 px-4 whitespace-nowrap">
          <div className="font-mono font-semibold text-[#141413] flex items-center gap-1.5">
            <span className={`w-2 h-2 rounded-full ${isIn ? 'bg-emerald-600' : 'bg-red-600'}`} />
            <span>{p.receiptNo || p.paymentId}</span>
          </div>
          <div className="text-[0.68rem] text-[#7a7872] mt-0.5">{formatDate(p.paymentDate || p.createdAt)}</div>
        </td>
        <td className="py-3 px-4">
          <div className="flex items-center gap-1.5 flex-wrap">
            <span className="font-bold text-[#141413]">{p.partyName}</span>
            {hasCustomerKhata && (
              <button
                onClick={() => handleOpenCustomerKhata(p.partyName)}
                className="px-1.5 py-0.5 rounded bg-indigo-50 hover:bg-indigo-100 text-indigo-700 text-[0.62rem] font-bold cursor-pointer"
                title="Open Customer Ledger & Passbook"
              >
                Ledger →
              </button>
            )}
          </div>
          <div className="text-[0.68rem] text-[#7a7872]">{p.partyType || 'Party'} {p.partyPhone ? `· ${p.partyPhone}` : ''}</div>
        </td>
        <td className="py-3 px-4 max-w-xs">
          <span className={`inline-flex px-2 py-0.5 rounded-full text-[0.66rem] font-bold ${
            isIn ? 'bg-emerald-50 text-emerald-800 border border-emerald-200' : 'bg-red-50 text-red-800 border border-red-200'
          }`}>
            {getCatLabel(p.category)}
          </span>
          {p.vehicleRegNo && (
            <span className="vehicle-plate-badge text-[0.62rem] px-1.5 py-0.5 ml-1.5">{p.vehicleRegNo}</span>
          )}
          {p.notes && <div className="text-[0.7rem] text-[#64748b] truncate mt-0.5">{p.notes}</div>}
        </td>
        <td className="py-3 px-4 whitespace-nowrap">
          <span className="px-2 py-0.5 rounded text-[0.68rem] font-bold bg-[#f0efe9] text-[#374151]">{p.paymentMode}</span>
          {p.transactionRef && <div className="text-[0.65rem] text-[#8a8882] font-mono mt-0.5">Ref: {p.transactionRef}</div>}
        </td>
        <td className={`py-3 px-4 text-right font-black whitespace-nowrap num-tabular text-sm ${isIn ? 'text-[#137333]' : 'text-[#c81e1e]'}`}>
          {isIn ? `+${formatINR(p.amount)}` : `-${formatINR(p.amount)}`}
        </td>
        <td className="py-3 px-4 text-right font-extrabold text-[#141413] whitespace-nowrap num-tabular">
          {formatINR(p.runningBalance)}
        </td>
        <td className="py-3 px-4 text-right whitespace-nowrap">
          <div className="inline-flex items-center gap-1">
            <button
              onClick={() => { setSelectedReceipt(p); setIsReceiptModalOpen(true); }}
              className="p-1.5 text-[#55534e] hover:text-[#141413] hover:bg-[#f0efe9] rounded-md cursor-pointer"
              title="Print Official Voucher"
            >
              <Printer size={13} />
            </button>
            {p.partyPhone && (
              <button
                onClick={() => handleWhatsAppReceipt(p)}
                className="p-1.5 text-emerald-600 hover:bg-emerald-50 rounded-md cursor-pointer"
                title="Send WhatsApp Receipt"
              >
                <MessageCircle size={13} />
              </button>
            )}
            <button
              onClick={() => setEditingPayment({ ...p, editDate: toIsoDate(p.paymentDate || p.createdAt) })}
              className="p-1.5 text-blue-600 hover:bg-blue-50 rounded-md cursor-pointer"
              title="Edit Entry"
            >
              <Edit3 size={13} />
            </button>
            <button
              onClick={() => handleDeletePayment(p)}
              className="p-1.5 text-red-600 hover:bg-red-50 rounded-md cursor-pointer"
              title="Delete Entry"
            >
              <Trash2 size={13} />
            </button>
          </div>
        </td>
      </tr>
    );
  };

  return (
    <div className="space-y-5">
      {toastMsg && (
        <div className="fixed top-5 right-6 z-50 flex items-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 shadow-lg text-xs font-bold">
          <CheckCircle2 size={15} />
          <span>{toastMsg}</span>
        </div>
      )}

      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 border-b border-[#e6e5e1] pb-5">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-2xl sm:text-3xl font-bold text-[#141413] tracking-tight">Payments &amp; Cashbook Management</h1>
            <span className="px-2 py-0.5 text-[0.72rem] font-bold bg-[#f0efe9] text-[#55534e] rounded border border-[#e0dfd8]">
              Module 5
            </span>
          </div>
          <p className="text-[0.875rem] font-medium text-[#4b5563] mt-1">
            Showroom Cash Drawer, Bank &amp; UPI balances, daily closing &amp; expense vouchers.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {onNavigate && (
            <button
              onClick={() => onNavigate('customer-ledger')}
              className="inline-flex items-center gap-1.5 bg-indigo-50 hover:bg-indigo-100 text-indigo-800 border border-indigo-200 px-3 py-2.5 rounded-lg text-xs font-bold transition-colors cursor-pointer"
              title="View customer-wise passbook & dues"
            >
              <BookOpen size={14} />
              <span>Open Customer Ledger</span>
              <ArrowRight size={13} />
            </button>
          )}
          <button
            onClick={handleExportCSV}
            className="inline-flex items-center gap-1.5 bg-white hover:bg-[#f0efe9] text-[#141413] border border-[#e6e5e1] px-3 py-2.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer"
          >
            <Download size={14} /> Export CSV
          </button>
          <button
            onClick={handlePrintRegister}
            className="inline-flex items-center gap-1.5 bg-white hover:bg-[#f0efe9] text-[#141413] border border-[#e6e5e1] px-3 py-2.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer"
          >
            <Printer size={14} /> Print Cashbook
          </button>
          <button
            onClick={() => { setErrorMsg(''); setFormIn(defaultFormIn()); setIsAddInModalOpen(true); }}
            className="inline-flex items-center gap-1.5 bg-[#137333] hover:bg-[#0f5c29] text-white px-3.5 py-2.5 rounded-lg text-xs font-semibold tracking-wide transition-colors cursor-pointer"
          >
            <Plus size={14} /> Receipt (In)
          </button>
          <button
            onClick={() => { setErrorMsg(''); setFormOut(defaultFormOut()); setIsAddOutModalOpen(true); }}
            className="inline-flex items-center gap-1.5 bg-[#141413] hover:bg-[#2b2a27] text-white px-3.5 py-2.5 rounded-lg text-xs font-semibold tracking-wide transition-colors cursor-pointer"
          >
            <Plus size={14} /> Expense / Out
          </button>
        </div>
      </div>

      {/* Clickable Mode-Wise Drawer / Bank / UPI Liquidity KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <button
          type="button"
          onClick={() => setModeFilter(modeFilter === 'Cash' ? 'ALL' : 'Cash')}
          className={`text-left bg-white p-4 rounded-xl border transition-all cursor-pointer ${
            modeFilter === 'Cash' ? 'border-emerald-600 ring-2 ring-emerald-200 shadow-sm' : 'border-[#e6e5e1] shadow-xs hover:border-emerald-300'
          }`}
          title="Click to filter Cash drawer entries"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-[#374151] uppercase tracking-wider">Cash in Drawer (Net)</span>
            <div className="w-7 h-7 rounded-full bg-emerald-50 text-emerald-700 flex items-center justify-center"><Banknote size={14} /></div>
          </div>
          <span className={`text-2xl sm:text-3xl font-black mt-2 block num-tabular ${mb.cash.net >= 0 ? 'text-emerald-700' : 'text-red-700'}`}>
            {formatINR(mb.cash.net)}
          </span>
          <div className="flex items-center justify-between text-xs font-semibold text-[#4b5563] mt-1 num-tabular">
            <span><span className="text-emerald-700">In: {formatINR(mb.cash.in)}</span> · <span className="text-red-700">Out: {formatINR(mb.cash.out)}</span></span>
            <span className="text-[0.65rem] text-emerald-700 font-bold">{modeFilter === 'Cash' ? 'Filtered ✓' : 'Click to filter'}</span>
          </div>
        </button>

        <button
          type="button"
          onClick={() => setModeFilter(modeFilter === 'Bank Transfer' ? 'ALL' : 'Bank Transfer')}
          className={`text-left bg-white p-4 rounded-xl border transition-all cursor-pointer ${
            modeFilter === 'Bank Transfer' ? 'border-blue-600 ring-2 ring-blue-200 shadow-sm' : 'border-[#e6e5e1] shadow-xs hover:border-blue-300'
          }`}
          title="Click to filter Bank / Cheque entries"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-[#374151] uppercase tracking-wider">Bank / Cheque (Net)</span>
            <div className="w-7 h-7 rounded-full bg-blue-50 text-blue-700 flex items-center justify-center"><Landmark size={14} /></div>
          </div>
          <span className={`text-2xl sm:text-3xl font-black mt-2 block num-tabular ${mb.bank.net >= 0 ? 'text-blue-700' : 'text-red-700'}`}>
            {formatINR(mb.bank.net)}
          </span>
          <div className="flex items-center justify-between text-xs font-semibold text-[#4b5563] mt-1 num-tabular">
            <span><span className="text-emerald-700">In: {formatINR(mb.bank.in)}</span> · <span className="text-red-700">Out: {formatINR(mb.bank.out)}</span></span>
            <span className="text-[0.65rem] text-blue-700 font-bold">{modeFilter === 'Bank Transfer' ? 'Filtered ✓' : 'Click to filter'}</span>
          </div>
        </button>

        <button
          type="button"
          onClick={() => setModeFilter(modeFilter === 'UPI' ? 'ALL' : 'UPI')}
          className={`text-left bg-white p-4 rounded-xl border transition-all cursor-pointer ${
            modeFilter === 'UPI' ? 'border-violet-600 ring-2 ring-violet-200 shadow-sm' : 'border-[#e6e5e1] shadow-xs hover:border-violet-300'
          }`}
          title="Click to filter UPI / QR entries"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-[#374151] uppercase tracking-wider">UPI / QR Wallet (Net)</span>
            <div className="w-7 h-7 rounded-full bg-violet-50 text-violet-700 flex items-center justify-center"><Smartphone size={14} /></div>
          </div>
          <span className={`text-2xl sm:text-3xl font-black mt-2 block num-tabular ${mb.upi.net >= 0 ? 'text-violet-700' : 'text-red-700'}`}>
            {formatINR(mb.upi.net)}
          </span>
          <div className="flex items-center justify-between text-xs font-semibold text-[#4b5563] mt-1 num-tabular">
            <span><span className="text-emerald-700">In: {formatINR(mb.upi.in)}</span> · <span className="text-red-700">Out: {formatINR(mb.upi.out)}</span></span>
            <span className="text-[0.65rem] text-violet-700 font-bold">{modeFilter === 'UPI' ? 'Filtered ✓' : 'Click to filter'}</span>
          </div>
        </button>

        <button
          type="button"
          onClick={() => { setModeFilter('ALL'); setActiveTab(activeTab === 'PENDING' ? 'CASHBOOK' : 'PENDING'); }}
          className="text-left bg-white p-4 rounded-xl border border-[#e6e5e1] shadow-xs hover:border-slate-400 transition-all cursor-pointer"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-[#374151] uppercase tracking-wider">Total Net Liquidity</span>
            <div className="w-7 h-7 rounded-full bg-slate-100 text-slate-800 flex items-center justify-center"><Wallet size={14} /></div>
          </div>
          <span className={`text-2xl sm:text-3xl font-black mt-2 block num-tabular ${(cashbookSummary.netCashbookBalance || 0) >= 0 ? 'text-[#141413]' : 'text-red-700'}`}>
            {formatINR(cashbookSummary.netCashbookBalance)}
          </span>
          <div className="text-xs font-semibold text-[#c2410c] mt-1 num-tabular">
            Pending Sales Due: {formatINR(totalPendingReceivable)} ({pendingInvoices.length})
          </div>
        </button>
      </div>

      {/* Filters, Search & Calendar Date Range */}
      <div className="bg-white p-4 rounded-xl border border-[#e6e5e1] space-y-3">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          {/* Tabs */}
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1 lg:pb-0">
            {[
              { id: 'CASHBOOK', label: 'Cashbook (All)' },
              { id: 'PAYMENT_IN', label: 'Receipts (In)' },
              { id: 'PAYMENT_OUT', label: 'Payout Vouchers (Out)' },
              { id: 'EXPENSES', label: 'Showroom Expenses' },
              { id: 'PENDING', label: `Pending Invoices (${pendingInvoices.length})` }
            ].map(t => (
              <button
                key={t.id}
                onClick={() => setActiveTab(t.id)}
                className={`px-3 py-1.5 text-xs font-semibold rounded-lg whitespace-nowrap transition-colors cursor-pointer ${
                  activeTab === t.id ? 'bg-[#141413] text-white' : 'bg-[#fbfbfa] text-[#55534e] hover:bg-[#f0efe9] border border-[#e6e5e1]'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          {activeTab !== 'PENDING' && (
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative flex-1 sm:w-52">
                <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#8a8882]" />
                <input
                  type="text"
                  placeholder="Search party, voucher #, reg..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  className="w-full bg-[#fbfbfa] border border-[#e6e5e1] rounded-lg pl-8 pr-3 py-1.5 text-xs"
                />
              </div>
              <select
                value={modeFilter}
                onChange={(e) => setModeFilter(e.target.value)}
                className="bg-[#fbfbfa] border border-[#e6e5e1] rounded-lg px-2.5 py-1.5 text-xs"
              >
                <option value="ALL">All Modes</option>
                <option value="Cash">Cash</option>
                <option value="UPI">UPI / QR</option>
                <option value="Bank Transfer">Bank Transfer</option>
                <option value="Cheque">Cheque</option>
              </select>
              <select
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value)}
                className="bg-[#fbfbfa] border border-[#e6e5e1] rounded-lg px-2.5 py-1.5 text-xs"
              >
                <option value="ALL">All Categories</option>
                {Object.entries(CATEGORY_LABELS).map(([k, v]) => (
                  <option key={k} value={k}>{v}</option>
                ))}
              </select>
              <div className="flex bg-slate-100 p-0.5 rounded-lg border border-slate-200">
                <button
                  type="button"
                  onClick={() => setDayGrouped(true)}
                  className={`px-2 py-1 rounded-md text-[0.68rem] font-bold flex items-center gap-1 cursor-pointer ${dayGrouped ? 'bg-white text-[#141413] shadow-2xs' : 'text-slate-600'}`}
                  title="Group entries by Date (Daybook)"
                >
                  <Layers size={12} /> Daybook
                </button>
                <button
                  type="button"
                  onClick={() => setDayGrouped(false)}
                  className={`px-2 py-1 rounded-md text-[0.68rem] font-bold flex items-center gap-1 cursor-pointer ${!dayGrouped ? 'bg-white text-[#141413] shadow-2xs' : 'text-slate-600'}`}
                  title="Flat chronological list"
                >
                  <LayoutList size={12} /> Flat
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Calendar Date Range + Presets */}
        {activeTab !== 'PENDING' && (
          <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#f0efe9] text-xs">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1 font-semibold text-[#4b5563]"><Calendar size={13} /> Date:</span>
              <input
                type="date"
                value={fromDate}
                onChange={(e) => { setFromDate(e.target.value); setDatePreset('CUSTOM'); }}
                className="border border-[#e6e5e1] rounded-lg px-2 py-1 text-xs"
              />
              <span className="text-[#7a7872]">to</span>
              <input
                type="date"
                value={toDate}
                onChange={(e) => { setToDate(e.target.value); setDatePreset('CUSTOM'); }}
                className="border border-[#e6e5e1] rounded-lg px-2 py-1 text-xs"
              />
              {[
                { id: 'ALL', label: 'All Time' },
                { id: 'TODAY', label: 'Today' },
                { id: 'YESTERDAY', label: 'Yesterday' },
                { id: 'THIS_MONTH', label: 'This Month' },
                { id: 'LAST_30', label: 'Last 30 Days' }
              ].map(p => (
                <button
                  key={p.id}
                  onClick={() => applyDatePreset(p.id)}
                  className={`px-2.5 py-1 rounded-md text-[0.7rem] font-semibold border cursor-pointer ${
                    datePreset === p.id ? 'bg-[#141413] text-white border-[#141413]' : 'bg-[#fbfbfa] text-[#4b5563] border-[#e6e5e1]'
                  }`}
                >
                  {p.label}
                </button>
              ))}
            </div>

            {/* Period Opening / Closing Summary */}
            <div className="flex flex-wrap items-center gap-3 font-semibold text-[0.72rem] bg-slate-50 px-3 py-1.5 rounded-lg border">
              {fromDate && <span>Opening: <strong>{formatINR(cashbookSummary.openingBalance)}</strong></span>}
              <span className="text-emerald-700">Period In: +{formatINR(cashbookSummary.periodIn)}</span>
              <span className="text-red-700">Period Out: -{formatINR(cashbookSummary.periodOut)}</span>
              <span className="text-[#141413]">Closing: <strong>{formatINR(cashbookSummary.periodClosingBalance)}</strong></span>
            </div>
          </div>
        )}
      </div>

      {/* Category Summary Chips on Expenses Tab */}
      {activeTab === 'EXPENSES' && expenseCategories.length > 0 && (
        <div className="flex flex-wrap gap-2 bg-white p-3.5 rounded-xl border border-[#e6e5e1] text-xs">
          <span className="font-bold text-[#374151] mr-1 self-center">Outflow Breakdown:</span>
          {expenseCategories.map(c => (
            <button
              key={c.category}
              onClick={() => setCategoryFilter(categoryFilter === c.category ? 'ALL' : c.category)}
              className={`px-2.5 py-1 rounded-lg border font-semibold cursor-pointer ${
                categoryFilter === c.category ? 'bg-[#141413] text-white border-[#141413]' : 'bg-red-50/70 text-red-900 border-red-200'
              }`}
            >
              {getCatLabel(c.category)}: {formatINR(c.total)} ({c.count})
            </button>
          ))}
        </div>
      )}

      {/* Main Content */}
      {activeTab === 'PENDING' ? (
        <div className="bg-white rounded-xl border border-[#e6e5e1] shadow-xs overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-[#fbfbfa] border-b border-[#e6e5e1] text-[#7a7872] uppercase tracking-wider font-semibold text-[0.68rem]">
                  <th className="py-3 px-4">Invoice #</th>
                  <th className="py-3 px-4">Customer &amp; Phone</th>
                  <th className="py-3 px-4">Vehicle Details</th>
                  <th className="py-3 px-4">Invoice Total</th>
                  <th className="py-3 px-4">Paid So Far</th>
                  <th className="py-3 px-4">Balance Due</th>
                  <th className="py-3 px-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#f0efe9]">
                {pendingInvoices.length === 0 ? (
                  <tr><td colSpan={7} className="py-12 text-center text-[#8a8882]">No pending sales invoices.</td></tr>
                ) : (
                  pendingInvoices.map((inv) => (
                    <tr key={inv.saleId} className="hover:bg-[#fbfbfa]">
                      <td className="py-3.5 px-4 font-mono font-semibold">{inv.invoiceNo}</td>
                      <td className="py-3.5 px-4"><div className="font-semibold">{inv.customerName}</div><div className="text-[0.68rem] text-[#7a7872]">{inv.customerPhone}</div></td>
                      <td className="py-3.5 px-4"><div>{inv.vehicleName}</div><div className="text-[0.68rem] font-mono text-[#7a7872]">{inv.registrationNumber || 'N/A'}</div></td>
                      <td className="py-3.5 px-4 font-semibold">{formatINR(inv.totalAmount)}</td>
                      <td className="py-3.5 px-4 text-[#137333] font-semibold">{formatINR(inv.paidAmount)}</td>
                      <td className="py-3.5 px-4 font-bold text-[#c81e1e]">{formatINR(inv.balanceDue)}</td>
                      <td className="py-3.5 px-4 text-right">
                        <button
                          onClick={() => {
                            setFormIn({
                              direction: 'IN',
                              partyId: inv.customerId,
                              partyName: inv.customerName,
                              partyPhone: inv.customerPhone === 'N/A' ? '' : inv.customerPhone,
                              partyType: 'Customer',
                              category: 'VEHICLE_SALE',
                              amount: inv.balanceDue,
                              paymentMode: 'Cash',
                              vehicleRegNo: inv.registrationNumber,
                              referenceId: inv.invoiceNo,
                              transactionRef: `INV-${inv.invoiceNo}`,
                              paymentDate: toIsoDate(new Date()),
                              notes: `Balance settlement for Invoice #${inv.invoiceNo}`
                            });
                            setErrorMsg('');
                            setIsAddInModalOpen(true);
                          }}
                          className="px-3 py-1.5 bg-[#137333] hover:bg-[#0f5c29] text-white text-xs font-semibold rounded-lg cursor-pointer"
                        >
                          Collect Payment
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      ) : dayGrouped ? (
        /* DATE-GROUPED DAYBOOK VIEW */
        <div className="space-y-4">
          {loading ? (
            <div className="bg-white rounded-xl border border-[#e6e5e1] p-12 text-center text-xs text-[#8a8882]">Loading cashbook entries...</div>
          ) : groupedDays.length === 0 ? (
            <div className="bg-white rounded-xl border border-[#e6e5e1] p-12 text-center text-xs text-[#8a8882]">No cashbook entries match your selected filters.</div>
          ) : (
            groupedDays.map((grp) => {
              const dayNet = grp.totalIn - grp.totalOut;
              return (
                <div key={grp.isoDay} className="bg-white rounded-xl border border-[#e6e5e1] shadow-xs overflow-hidden">
                  <div className="px-4 py-2.5 bg-slate-50 border-b border-[#e6e5e1] flex flex-wrap items-center justify-between gap-2 text-xs">
                    <div className="font-extrabold text-[#141413] flex items-center gap-2">
                      <Calendar size={14} className="text-[#c81e1e]" />
                      <span>{grp.label}</span>
                      <span className="px-2 py-0.5 rounded-full bg-slate-200/80 text-slate-700 font-bold text-[0.65rem]">
                        {grp.items.length} {grp.items.length === 1 ? 'Entry' : 'Entries'}
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center gap-3 font-bold num-tabular text-[0.72rem]">
                      <span className="text-emerald-700">Inflow: +{formatINR(grp.totalIn)}</span>
                      <span className="text-red-700">Outflow: -{formatINR(grp.totalOut)}</span>
                      <span className={`px-2 py-0.5 rounded ${dayNet >= 0 ? 'bg-emerald-100 text-emerald-900' : 'bg-red-100 text-red-900'}`}>
                        Day Net: {dayNet >= 0 ? `+${formatINR(dayNet)}` : formatINR(dayNet)}
                      </span>
                    </div>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse text-xs">
                      <thead>
                        <tr className="bg-[#fbfbfa] border-b border-[#e6e5e1] text-[#7a7872] uppercase tracking-wider font-semibold text-[0.66rem]">
                          <th className="py-2.5 px-4">Voucher &amp; Date</th>
                          <th className="py-2.5 px-4">Party</th>
                          <th className="py-2.5 px-4">Category &amp; Details</th>
                          <th className="py-2.5 px-4">Mode</th>
                          <th className="py-2.5 px-4 text-right">Amount (+ / -)</th>
                          <th className="py-2.5 px-4 text-right">Cashbook Bal</th>
                          <th className="py-2.5 px-4 text-right">Actions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#f0efe9]">
                        {grp.items.map(renderEntryRow)}
                      </tbody>
                    </table>
                  </div>
                </div>
              );
            })
          )}
        </div>
      ) : (
        /* FLAT CHRONOLOGICAL TABLE */
        <div className="bg-white rounded-xl border border-[#e6e5e1] shadow-xs overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-[#fbfbfa] border-b border-[#e6e5e1] text-[#7a7872] uppercase tracking-wider font-semibold text-[0.68rem]">
                  <th className="py-3 px-4">Voucher &amp; Date</th>
                  <th className="py-3 px-4">Party</th>
                  <th className="py-3 px-4">Category &amp; Details</th>
                  <th className="py-3 px-4">Mode</th>
                  <th className="py-3 px-4 text-right">Amount (+ / -)</th>
                  <th className="py-3 px-4 text-right">Cashbook Bal</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#f0efe9]">
                {loading ? (
                  <tr><td colSpan={7} className="py-12 text-center text-[#8a8882]">Loading cashbook entries...</td></tr>
                ) : filteredPayments.length === 0 ? (
                  <tr><td colSpan={7} className="py-12 text-center text-[#8a8882]">No cashbook entries match your selected filters.</td></tr>
                ) : (
                  filteredPayments.map(renderEntryRow)
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ================= MODAL: RECORD PAYMENT IN ================= */}
      {isAddInModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-md bg-white rounded-xl shadow-xl overflow-hidden border border-[#e6e5e1]">
            <div className="p-4 border-b flex items-center justify-between bg-emerald-50/60">
              <div className="flex items-center gap-2"><ArrowDownRight size={18} className="text-[#137333]" /><h3 className="text-sm font-bold">Record Payment In (Cash Receipt)</h3></div>
              <button onClick={() => setIsAddInModalOpen(false)}><X size={16} /></button>
            </div>
            <form onSubmit={handleSubmitPaymentIn} className="p-4 space-y-3 text-xs">
              {errorMsg && <div className="p-2.5 bg-red-50 text-red-700 rounded-md border border-red-200">{errorMsg}</div>}

              <div>
                <label className="block font-semibold mb-1">Link Customer (Optional Autofill)</label>
                <select
                  value={formIn.partyId}
                  onChange={(e) => {
                    const cid = e.target.value;
                    const found = customers.find(c => (c.customerId || c._id) === cid);
                    setFormIn(prev => ({
                      ...prev,
                      partyId: cid,
                      partyName: found?.name || prev.partyName,
                      partyPhone: (found?.mobile && found.mobile !== '0000000000') ? found.mobile : prev.partyPhone
                    }));
                  }}
                  className="w-full border rounded-lg px-3 py-2 bg-[#fbfbfa]"
                >
                  <option value="">-- Select Registered Customer or Type Below --</option>
                  {customers.map(c => (
                    <option key={c.customerId || c._id} value={c.customerId || c._id}>{c.name} ({c.mobile})</option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold mb-1">Payer Name *</label>
                  <input type="text" required value={formIn.partyName} onChange={(e) => setFormIn({ ...formIn, partyName: e.target.value })} className="w-full border rounded-lg px-3 py-2" placeholder="Customer name" />
                </div>
                <div>
                  <label className="block font-semibold mb-1">Mobile Number</label>
                  <input type="text" value={formIn.partyPhone} onChange={(e) => setFormIn({ ...formIn, partyPhone: e.target.value })} className="w-full border rounded-lg px-3 py-2" placeholder="Optional" />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold mb-1">Amount Received (₹) *</label>
                  <input type="number" required min="1" value={formIn.amount} onChange={(e) => setFormIn({ ...formIn, amount: e.target.value })} className="w-full border rounded-lg px-3 py-2 font-bold" />
                </div>
                <div>
                  <label className="block font-semibold mb-1">Payment Mode *</label>
                  <select value={formIn.paymentMode} onChange={(e) => setFormIn({ ...formIn, paymentMode: e.target.value })} className="w-full border rounded-lg px-3 py-2">
                    <option value="Cash">Cash (Cash Drawer)</option>
                    <option value="UPI">UPI / QR Code</option>
                    <option value="Bank Transfer">Bank Transfer (NEFT/RTGS)</option>
                    <option value="Cheque">Cheque</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold mb-1">Receipt Category</label>
                  <select value={formIn.category} onChange={(e) => setFormIn({ ...formIn, category: e.target.value })} className="w-full border rounded-lg px-3 py-2">
                    <option value="VEHICLE_SALE">Vehicle Sale Deal</option>
                    <option value="DOWN_PAYMENT">Down Payment / Advance</option>
                    <option value="FINANCE_EMI">Finance EMI Receipt</option>
                    <option value="LOAN_EMI">Cash Loan Repayment</option>
                    <option value="LATE_FEE">Late / Overdue Fee</option>
                    <option value="REPAIR_BILL">Workshop Service Bill</option>
                    <option value="SPARE_PARTS">Spare Parts Sale</option>
                    <option value="RTO_AGENT_FEE">RTO Fee Receipt</option>
                    <option value="OTHER">Other Income</option>
                  </select>
                </div>
                <div>
                  <label className="block font-semibold mb-1">Vehicle Reg No</label>
                  <input type="text" value={formIn.vehicleRegNo} onChange={(e) => setFormIn({ ...formIn, vehicleRegNo: e.target.value.toUpperCase() })} className="w-full border rounded-lg px-3 py-2 font-mono" placeholder="CG04..." />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold mb-1">Receipt Date</label>
                  <input type="date" value={formIn.paymentDate} onChange={(e) => setFormIn({ ...formIn, paymentDate: e.target.value })} className="w-full border rounded-lg px-3 py-2" />
                </div>
                <div>
                  <label className="block font-semibold mb-1">Ref / UTR #</label>
                  <input type="text" value={formIn.transactionRef} onChange={(e) => setFormIn({ ...formIn, transactionRef: e.target.value })} className="w-full border rounded-lg px-3 py-2" placeholder="Optional UTR / Ref" />
                </div>
              </div>

              <div>
                <label className="block font-semibold mb-1">Narration / Notes</label>
                <input type="text" value={formIn.notes} onChange={(e) => setFormIn({ ...formIn, notes: e.target.value })} className="w-full border rounded-lg px-3 py-2" />
              </div>

              <div className="pt-2 flex justify-end gap-2 border-t">
                <button type="button" onClick={() => setIsAddInModalOpen(false)} className="px-3 py-1.5 border rounded-lg">Cancel</button>
                <button type="submit" disabled={submitting} className="px-4 py-2 bg-[#137333] text-white font-semibold rounded-lg">
                  {submitting ? 'Saving...' : 'Save Receipt'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ================= MODAL: RECORD PAYMENT OUT / EXPENSE ================= */}
      {isAddOutModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-md bg-white rounded-xl shadow-xl overflow-hidden border border-[#e6e5e1]">
            <div className="p-4 border-b flex items-center justify-between bg-red-50/60">
              <div className="flex items-center gap-2"><ArrowUpRight size={18} className="text-[#c81e1e]" /><h3 className="text-sm font-bold">Record Payment Out (Expense Voucher)</h3></div>
              <button onClick={() => setIsAddOutModalOpen(false)}><X size={16} /></button>
            </div>
            <form onSubmit={handleSubmitPaymentOut} className="p-4 space-y-3 text-xs">
              {errorMsg && <div className="p-2.5 bg-red-50 text-red-700 rounded-md border border-red-200">{errorMsg}</div>}

              {/* Quick Expense Templates */}
              <div>
                <div className="text-[0.68rem] font-bold text-[#64748b] uppercase mb-1.5">1-Click Quick Templates:</div>
                <div className="flex flex-wrap gap-1.5">
                  {[
                    { label: 'Tea & Snacks', cat: 'TEA_SNACKS', party: 'Local Tea Stall', notes: 'Daily Showroom Tea & Hospitality' },
                    { label: 'Fuel / Petrol', cat: 'FUEL', party: 'Petrol Pump', notes: 'Vehicle Fuel Expense' },
                    { label: 'Electricity / Wi-Fi', cat: 'OFFICE_EXPENSE', party: 'CSPDCL / Internet', notes: 'Electricity / Internet Bill' },
                    { label: 'Showroom Rent', cat: 'RENT', party: 'Showroom Landlord', notes: 'Showroom Yard Monthly Rent' },
                    { label: 'Staff Salary', cat: 'SALARY', party: 'Showroom Staff', notes: 'Monthly Staff Salary / Advance' },
                    { label: 'RTO Cash', cat: 'RTO_EXPENSE', party: 'RTO Office / Agent', notes: 'RTO Paperwork & Fee Expense' },
                    { label: 'Workshop Labour', cat: 'WORKSHOP_LABOUR', party: 'Workshop Mechanic', notes: 'Workshop Labour Payout' },
                    { label: 'Spare Parts', cat: 'SPARE_PARTS', party: 'Auto Spares Distributor', notes: 'Spare Parts Purchase' }
                  ].map(p => (
                    <button
                      key={p.cat}
                      type="button"
                      onClick={() => setFormOut(prev => ({
                        ...prev,
                        category: p.cat,
                        partyName: prev.partyName || p.party,
                        notes: p.notes
                      }))}
                      className={`px-2 py-1 rounded-md border font-semibold text-[0.68rem] cursor-pointer transition-colors ${
                        formOut.category === p.cat
                          ? 'bg-[#141413] text-white border-[#141413]'
                          : 'bg-slate-50 hover:bg-slate-100 text-slate-800 border-slate-200'
                      }`}
                    >
                      {p.label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block font-semibold mb-1">Payee / Vendor / Staff Name *</label>
                <input type="text" required value={formOut.partyName} onChange={(e) => setFormOut({ ...formOut, partyName: e.target.value })} className="w-full border rounded-lg px-3 py-2" placeholder="e.g. Raipur Auto Spares, Landlord, Staff" />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold mb-1">Amount Paid (₹) *</label>
                  <input type="number" required min="1" value={formOut.amount} onChange={(e) => setFormOut({ ...formOut, amount: e.target.value })} className="w-full border rounded-lg px-3 py-2 font-bold" />
                </div>
                <div>
                  <label className="block font-semibold mb-1">Payment Mode *</label>
                  <select value={formOut.paymentMode} onChange={(e) => setFormOut({ ...formOut, paymentMode: e.target.value })} className="w-full border rounded-lg px-3 py-2">
                    <option value="Cash">Cash (Cash Drawer)</option>
                    <option value="UPI">UPI / QR Code</option>
                    <option value="Bank Transfer">Bank Transfer (NEFT/RTGS)</option>
                    <option value="Cheque">Cheque</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold mb-1">Expense / Payout Category</label>
                  <select value={formOut.category} onChange={(e) => setFormOut({ ...formOut, category: e.target.value })} className="w-full border rounded-lg px-3 py-2">
                    <option value="SHOWROOM_EXPENSE">Showroom Expense</option>
                    <option value="SALARY">Staff Salary / Advance</option>
                    <option value="RENT">Showroom Yard Rent</option>
                    <option value="FUEL">Fuel / Petrol / Diesel</option>
                    <option value="TEA_SNACKS">Tea &amp; Refreshment</option>
                    <option value="OFFICE_EXPENSE">Electricity / Office Bill</option>
                    <option value="SPARE_PARTS">Spare Parts Purchase</option>
                    <option value="WORKSHOP_LABOUR">Workshop Labour Payout</option>
                    <option value="RTO_EXPENSE">RTO Official / Agent Fee</option>
                    <option value="VEHICLE_PURCHASE">Vehicle Purchase Payout</option>
                    <option value="OTHER">Other Payout</option>
                  </select>
                </div>
                <div>
                  <label className="block font-semibold mb-1">Vehicle Reg No (Optional)</label>
                  <input type="text" value={formOut.vehicleRegNo} onChange={(e) => setFormOut({ ...formOut, vehicleRegNo: e.target.value.toUpperCase() })} className="w-full border rounded-lg px-3 py-2 font-mono" placeholder="e.g. CG04..." />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold mb-1">Voucher Date</label>
                  <input type="date" value={formOut.paymentDate} onChange={(e) => setFormOut({ ...formOut, paymentDate: e.target.value })} className="w-full border rounded-lg px-3 py-2" />
                </div>
                <div>
                  <label className="block font-semibold mb-1">Bill / Voucher Ref #</label>
                  <input type="text" value={formOut.transactionRef} onChange={(e) => setFormOut({ ...formOut, transactionRef: e.target.value })} className="w-full border rounded-lg px-3 py-2" placeholder="Optional" />
                </div>
              </div>

              <div>
                <label className="block font-semibold mb-1">Narration / Notes</label>
                <input type="text" value={formOut.notes} onChange={(e) => setFormOut({ ...formOut, notes: e.target.value })} className="w-full border rounded-lg px-3 py-2" placeholder="Describe this expense or payout..." />
              </div>

              <div className="pt-2 flex justify-end gap-2 border-t">
                <button type="button" onClick={() => setIsAddOutModalOpen(false)} className="px-3 py-1.5 border rounded-lg">Cancel</button>
                <button type="submit" disabled={submitting} className="px-4 py-2 bg-[#141413] text-white font-semibold rounded-lg">
                  {submitting ? 'Saving...' : 'Save Voucher'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ================= MODAL: EDIT CASHBOOK ENTRY ================= */}
      {editingPayment && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-md bg-white rounded-xl shadow-xl border p-5 space-y-3 text-xs">
            <div className="flex justify-between items-center border-b pb-2.5">
              <h3 className="font-bold text-sm">Edit Voucher · {editingPayment.receiptNo || editingPayment.paymentId}</h3>
              <button onClick={() => setEditingPayment(null)}><X size={16} /></button>
            </div>
            <form onSubmit={handleSaveEdit} className="space-y-3">
              <div>
                <label className="block font-semibold mb-1">Party Name *</label>
                <input type="text" required value={editingPayment.partyName} onChange={(e) => setEditingPayment({ ...editingPayment, partyName: e.target.value })} className="w-full border rounded-lg px-3 py-2" />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold mb-1">Amount (₹) *</label>
                  <input type="number" required min="1" value={editingPayment.amount} onChange={(e) => setEditingPayment({ ...editingPayment, amount: e.target.value })} className="w-full border rounded-lg px-3 py-2 font-bold" />
                </div>
                <div>
                  <label className="block font-semibold mb-1">Payment Mode</label>
                  <select value={editingPayment.paymentMode} onChange={(e) => setEditingPayment({ ...editingPayment, paymentMode: e.target.value })} className="w-full border rounded-lg px-3 py-2">
                    <option value="Cash">Cash</option>
                    <option value="UPI">UPI</option>
                    <option value="Bank Transfer">Bank Transfer</option>
                    <option value="Cheque">Cheque</option>
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold mb-1">Category</label>
                  <select value={editingPayment.category} onChange={(e) => setEditingPayment({ ...editingPayment, category: e.target.value })} className="w-full border rounded-lg px-3 py-2">
                    {Object.entries(CATEGORY_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                  </select>
                </div>
                <div>
                  <label className="block font-semibold mb-1">Date</label>
                  <input type="date" value={editingPayment.editDate} onChange={(e) => setEditingPayment({ ...editingPayment, editDate: e.target.value })} className="w-full border rounded-lg px-3 py-2" />
                </div>
              </div>
              <div>
                <label className="block font-semibold mb-1">Notes</label>
                <input type="text" value={editingPayment.notes || ''} onChange={(e) => setEditingPayment({ ...editingPayment, notes: e.target.value })} className="w-full border rounded-lg px-3 py-2" />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setEditingPayment(null)} className="px-3 py-1.5 border rounded-lg">Cancel</button>
                <button type="submit" disabled={submitting} className="px-4 py-2 bg-[#141413] text-white font-semibold rounded-lg">Save Changes</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ================= MODAL: PRINT OFFICIAL VOUCHER ================= */}
      {isReceiptModalOpen && selectedReceipt && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <div className="w-full max-w-lg bg-white rounded-xl shadow-2xl overflow-hidden border border-[#e6e5e1]">
            <div className="p-4 border-b flex items-center justify-between bg-[#fbfbfa]">
              <div className="text-xs font-bold">Official Dealership Voucher / Receipt</div>
              <button onClick={() => setIsReceiptModalOpen(false)}><X size={16} /></button>
            </div>

            <div className="p-6 space-y-4 text-xs" id="printable-voucher">
              <div className="text-center border-b border-[#242321] pb-3">
                <div className="text-base font-bold tracking-wide uppercase">{settings.showroomName || settings.dealershipName || 'MAA DURGA AUTO'}</div>
                <div className="text-[0.68rem] text-[#7a7872]">{(!settings.address || String(settings.address).includes('Mumbai')) ? 'Bilaspur Road, Fafadih, Raipur, Chhattisgarh - 492009 (CG-22)' : settings.address}</div>
                <div className="text-[0.68rem] font-semibold mt-0.5">
                  GSTIN: {settings.gstin || settings.gstNumber || `CG-${settings.stateCode || '22'}`} {(settings.phone || settings.contactPhone) ? `· Mobile: ${settings.phone || settings.contactPhone}` : ''}
                </div>
                {(settings.bankName || settings.upiId) && (
                  <div className="text-[0.64rem] text-[#7a7872] mt-0.5">
                    {settings.bankName ? `${settings.bankName} A/C: ${settings.bankAccountNo} (${settings.bankIfsc})` : ''} {settings.upiId ? `· UPI: ${settings.upiId}` : ''}
                  </div>
                )}
              </div>

              <div className="flex justify-between items-center text-xs">
                <div><span className="text-[#7a7872]">VOUCHER NO: </span><strong className="font-mono">{selectedReceipt.receiptNo || selectedReceipt.paymentId}</strong></div>
                <div><span className="text-[#7a7872]">DATE: </span><strong className="font-mono">{formatDate(selectedReceipt.paymentDate || selectedReceipt.createdAt)}</strong></div>
              </div>

              <div className="p-3 bg-[#fbfbfa] rounded-lg border space-y-2">
                <div className="flex justify-between"><span className="text-[#7a7872]">{selectedReceipt.direction === 'IN' ? 'RECEIVED FROM:' : 'PAID TO:'}</span><strong>{selectedReceipt.partyName}</strong></div>
                <div className="flex justify-between"><span className="text-[#7a7872]">CATEGORY:</span><strong>{getCatLabel(selectedReceipt.category)}</strong></div>
                {selectedReceipt.vehicleRegNo && <div className="flex justify-between"><span className="text-[#7a7872]">VEHICLE REG NO:</span><strong className="font-mono">{selectedReceipt.vehicleRegNo}</strong></div>}
                <div className="flex justify-between"><span className="text-[#7a7872]">PAYMENT MODE:</span><strong>{selectedReceipt.paymentMode} {selectedReceipt.transactionRef ? `(${selectedReceipt.transactionRef})` : ''}</strong></div>
                {selectedReceipt.notes && <div className="text-[0.68rem] text-[#7a7872] border-t pt-1">Narration: {selectedReceipt.notes}</div>}
              </div>

              <div className="p-3 bg-[#f5f4ef] rounded-lg flex items-center justify-between">
                <span className="font-bold uppercase">Amount ({selectedReceipt.direction === 'IN' ? 'Received' : 'Paid'}):</span>
                <span className="text-base font-black">{formatINR(selectedReceipt.amount)}</span>
              </div>

              <div className="pt-8 flex justify-between items-end text-[0.68rem] text-[#7a7872]">
                <div className="text-center"><div className="border-t border-[#7a7872] w-32 pt-1">Receiver's Signature</div></div>
                <div className="text-center"><div className="border-t border-[#7a7872] w-36 pt-1 font-semibold text-[#141413]">For MAA DURGA AUTO<br />(Authorized Signatory)</div></div>
              </div>
            </div>

            <div className="p-4 border-t bg-[#fbfbfa] flex items-center justify-end gap-2">
              <button onClick={() => setIsReceiptModalOpen(false)} className="px-3 py-1.5 border rounded-lg text-xs">Close</button>
              <button onClick={() => window.print()} className="px-4 py-1.5 bg-[#141413] text-white text-xs font-semibold rounded-lg flex items-center gap-1.5">
                <Printer size={13} /> Print Official Voucher
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
