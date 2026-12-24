import React, { useState, useEffect, useMemo, useCallback } from 'react';
import {
  BookOpen, Search, Plus, Download, Printer, ArrowUpRight, ArrowDownLeft,
  Calendar, Filter, RefreshCw, X, CheckCircle2, FileText, Users, Car,
  MessageCircle, ArrowLeft, Wallet, Receipt, Wrench, Banknote, ChevronRight,
  ArrowRight, Clock
} from 'lucide-react';
import { api } from '../api';
import { openWhatsApp } from '../utils/whatsapp';

const formatINR = (num) => {
  const n = Number(num || 0);
  const abs = Math.abs(Math.round(n));
  return `${n < 0 ? '-' : ''}₹${abs.toLocaleString('en-IN')}`;
};

const formatDate = (d) => {
  if (!d) return '—';
  const dt = new Date(d);
  if (Number.isNaN(dt.getTime())) return '—';
  return dt.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
};

const toIsoDate = (d) => {
  const dt = new Date(d);
  if (Number.isNaN(dt.getTime())) return '';
  const y = dt.getFullYear();
  const m = String(dt.getMonth() + 1).padStart(2, '0');
  const day = String(dt.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
};

const CATEGORY_META = {
  VEHICLE_SALE: { label: 'Vehicle Sale', pill: 'bg-indigo-50 text-indigo-700 border border-indigo-200 dark:bg-indigo-950/50 dark:text-indigo-300 dark:border-indigo-800/60' },
  SALE: { label: 'Sale', pill: 'bg-indigo-50 text-indigo-700 border border-indigo-200 dark:bg-indigo-950/50 dark:text-indigo-300 dark:border-indigo-800/60' },
  DOWN_PAYMENT: { label: 'Down Payment', pill: 'bg-emerald-50 text-emerald-700 border border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-800/60' },
  FINANCE_CHARGES: { label: 'Finance Charges', pill: 'bg-violet-50 text-violet-700 border border-violet-200 dark:bg-violet-950/50 dark:text-violet-300 dark:border-violet-800/60' },
  FINANCE_DISBURSEMENT: { label: 'Finance Plan', pill: 'bg-violet-50 text-violet-700 border border-violet-200 dark:bg-violet-950/50 dark:text-violet-300 dark:border-violet-800/60' },
  EMI_PAYMENT: { label: 'EMI / Repayment', pill: 'bg-emerald-50 text-emerald-700 border border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-800/60' },
  EMI: { label: 'EMI Payment', pill: 'bg-emerald-50 text-emerald-700 border border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-800/60' },
  LATE_FEE: { label: 'Late / Overdue Fee', pill: 'bg-amber-50 text-amber-800 border border-amber-200 dark:bg-amber-950/50 dark:text-amber-300 dark:border-amber-800/60' },
  PENALTY: { label: 'Penalty', pill: 'bg-red-50 text-red-700 border border-red-200 dark:bg-red-950/50 dark:text-red-300 dark:border-red-800/60' },
  REPAIR_BILL: { label: 'Workshop Bill', pill: 'bg-amber-50 text-amber-800 border border-amber-200 dark:bg-amber-950/50 dark:text-amber-300 dark:border-amber-800/60' },
  REPAIR: { label: 'Workshop Bill', pill: 'bg-amber-50 text-amber-800 border border-amber-200 dark:bg-amber-950/50 dark:text-amber-300 dark:border-amber-800/60' },
  SPARE_PARTS: { label: 'Spare Parts', pill: 'bg-sky-50 text-sky-700 border border-sky-200 dark:bg-sky-950/50 dark:text-sky-300 dark:border-sky-800/60' },
  LOAN_ADVANCE: { label: 'Loan Disbursed', pill: 'bg-purple-50 text-purple-700 border border-purple-200 dark:bg-purple-950/50 dark:text-purple-300 dark:border-purple-800/60' },
  RTO: { label: 'RTO Charges', pill: 'bg-slate-100 text-slate-700 border border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700' },
  REFUND: { label: 'Rebate / Refund', pill: 'bg-teal-50 text-teal-700 border border-teal-200 dark:bg-teal-950/50 dark:text-teal-300 dark:border-teal-800/60' },
  OPENING_BALANCE: { label: 'Opening Balance', pill: 'bg-slate-50 text-slate-700 border border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700' },
  OTHER: { label: 'Adjustment', pill: 'bg-slate-50 text-slate-600 border border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700' }
};

const getCatMeta = (cat) => CATEGORY_META[cat] || { label: (cat || 'Other').replace(/_/g, ' '), pill: 'bg-slate-50 text-slate-600 border border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700' };

const getCatIcon = (cat) => {
  if (cat === 'VEHICLE_SALE' || cat === 'SALE') return Car;
  if (cat === 'REPAIR_BILL' || cat === 'REPAIR' || cat === 'SPARE_PARTS') return Wrench;
  if (cat === 'LATE_FEE' || cat === 'PENALTY') return Clock;
  if (cat === 'FINANCE_CHARGES' || cat === 'FINANCE_DISBURSEMENT' || cat === 'LOAN_ADVANCE') return Banknote;
  return Receipt;
};

const CustomerLedger = ({ settings = {}, onNavigate }) => {
  const [entries, setEntries] = useState([]);
  const [customerSummaries, setCustomerSummaries] = useState([]);
  const [vehiclesList, setVehiclesList] = useState([]);
  const [customers, setCustomers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);

  const [globalSummary, setGlobalSummary] = useState({
    totalDebits: 0,
    totalCredits: 0,
    netReceivable: 0,
    totalCustomers: 0,
    customersWithBalance: 0
  });
  const [filteredSummary, setFilteredSummary] = useState({
    totalDebits: 0,
    totalCredits: 0,
    netBalance: 0,
    count: 0
  });

  // View Mode: 'summary' | 'transactions'
  const [activeTab, setActiveTab] = useState('summary');
  // Quick Status Filter Pills
  const [dueStatusPill, setDueStatusPill] = useState('ALL'); // 'ALL' | 'DUE' | 'SETTLED' | 'LATE'

  // Filters
  const [search, setSearch] = useState('');
  const [selectedCustomerId, setSelectedCustomerId] = useState('ALL');
  const [selectedVehicleReg, setSelectedVehicleReg] = useState('ALL');
  const [categoryFilter, setCategoryFilter] = useState('ALL');
  const [typeFilter, setTypeFilter] = useState('ALL');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [datePreset, setDatePreset] = useState('ALL');

  // Customer 360° Passbook state
  const [customerPassbook, setCustomerPassbook] = useState(null);
  const [passbookLoading, setPassbookLoading] = useState(false);

  // Toast message
  const [toast, setToast] = useState(null);

  // Manual Entry Modal
  const [showEntryModal, setShowEntryModal] = useState(false);
  const [entryForm, setEntryForm] = useState({
    customerId: '',
    customerName: '',
    customerPhone: '',
    date: toIsoDate(new Date()),
    transactionType: 'CREDIT',
    category: 'EMI_PAYMENT',
    amount: '',
    paymentMode: 'Cash',
    vehicleRegNo: '',
    referenceNo: '',
    notes: ''
  });
  const [savingEntry, setSavingEntry] = useState(false);

  const showNotice = (msg, type = 'success') => {
    setToast({ msg, type });
    setTimeout(() => setToast(null), 4000);
  };

  // Pick up customer focus handoff from Cashbook ("Khata ->") if present
  useEffect(() => {
    try {
      const focusNameOrId = sessionStorage.getItem('mda_ledger_focus_customer');
      if (focusNameOrId) {
        sessionStorage.removeItem('mda_ledger_focus_customer');
        setSearch(focusNameOrId);
      }
    } catch {}
  }, []);

  const fetchCustomersList = useCallback(async () => {
    try {
      const custRes = await api.getCustomers();
      const arr = Array.isArray(custRes) ? custRes : (custRes?.data || []);
      setCustomers(arr);
    } catch {}
  }, []);

  const fetchLedgerOverview = useCallback(async () => {
    setLoading(true);
    try {
      const params = { limit: 500 };
      if (search.trim()) params.search = search.trim();
      if (selectedCustomerId !== 'ALL') params.customerId = selectedCustomerId;
      if (selectedVehicleReg !== 'ALL') params.vehicleRegNo = selectedVehicleReg;
      if (categoryFilter !== 'ALL') params.category = categoryFilter;
      if (typeFilter !== 'ALL') params.transactionType = typeFilter;
      if (fromDate) params.fromDate = fromDate;
      if (toDate) params.toDate = toDate;

      const res = await api.getAllLedgerEntries(params);
      setEntries(res.data || []);
      setGlobalSummary(res.summary || {
        totalDebits: 0,
        totalCredits: 0,
        netReceivable: 0,
        totalCustomers: 0,
        customersWithBalance: 0
      });
      setFilteredSummary(res.filteredSummary || {
        totalDebits: 0,
        totalCredits: 0,
        netBalance: 0,
        count: (res.data || []).length
      });
      setCustomerSummaries(res.customerSummaries || []);
      setVehiclesList(res.vehiclesList || []);
    } catch (err) {
      showNotice(err.message || 'Failed to load customer ledger', 'error');
    } finally {
      setLoading(false);
    }
  }, [search, selectedCustomerId, selectedVehicleReg, categoryFilter, typeFilter, fromDate, toDate]);

  const fetchCustomerPassbook = useCallback(async (cid) => {
    if (!cid || cid === 'ALL') {
      setCustomerPassbook(null);
      return;
    }
    setPassbookLoading(true);
    try {
      const params = {};
      if (selectedVehicleReg !== 'ALL') params.vehicleRegNo = selectedVehicleReg;
      if (categoryFilter !== 'ALL') params.category = categoryFilter;
      if (typeFilter !== 'ALL') params.transactionType = typeFilter;
      if (fromDate) params.fromDate = fromDate;
      if (toDate) params.toDate = toDate;

      const data = await api.getCustomerLedger(cid, params);
      setCustomerPassbook(data);
    } catch (err) {
      showNotice(err.message || 'Failed to fetch customer passbook', 'error');
    } finally {
      setPassbookLoading(false);
    }
  }, [selectedVehicleReg, categoryFilter, typeFilter, fromDate, toDate]);

  useEffect(() => { fetchCustomersList(); }, [fetchCustomersList]);
  useEffect(() => { fetchLedgerOverview(); }, [fetchLedgerOverview]);
  useEffect(() => {
    if (selectedCustomerId !== 'ALL') fetchCustomerPassbook(selectedCustomerId);
    else setCustomerPassbook(null);
  }, [selectedCustomerId, fetchCustomerPassbook]);

  const handleSyncRecords = async () => {
    setSyncing(true);
    try {
      const res = await api.syncCustomerLedger();
      showNotice(res.message || 'All customer records synchronized cleanly.');
      await fetchLedgerOverview();
      if (selectedCustomerId !== 'ALL') await fetchCustomerPassbook(selectedCustomerId);
    } catch (err) {
      showNotice(err.message || 'Sync failed', 'error');
    } finally {
      setSyncing(false);
    }
  };

  const applyDatePreset = (preset) => {
    setDatePreset(preset);
    const today = new Date();
    if (preset === 'ALL') {
      setFromDate('');
      setToDate('');
      return;
    }
    if (preset === 'TODAY') {
      const iso = toIsoDate(today);
      setFromDate(iso);
      setToDate(iso);
      return;
    }
    if (preset === 'THIS_MONTH') {
      const first = new Date(today.getFullYear(), today.getMonth(), 1);
      setFromDate(toIsoDate(first));
      setToDate(toIsoDate(today));
      return;
    }
    if (preset === 'LAST_30') {
      const prev = new Date(today);
      prev.setDate(prev.getDate() - 30);
      setFromDate(toIsoDate(prev));
      setToDate(toIsoDate(today));
      return;
    }
    if (preset === 'LAST_90') {
      const prev = new Date(today);
      prev.setDate(prev.getDate() - 90);
      setFromDate(toIsoDate(prev));
      setToDate(toIsoDate(today));
    }
  };

  const clearAllFilters = () => {
    setSearch('');
    setSelectedCustomerId('ALL');
    setSelectedVehicleReg('ALL');
    setCategoryFilter('ALL');
    setTypeFilter('ALL');
    setDueStatusPill('ALL');
    setFromDate('');
    setToDate('');
    setDatePreset('ALL');
  };

  const customerDropdownOptions = useMemo(() => {
    const map = new Map();
    customerSummaries.forEach((s) => {
      map.set(s.customerId, {
        customerId: s.customerId,
        name: s.customerName,
        phone: s.customerPhone,
        netBalance: s.netBalance
      });
    });
    customers.forEach((c) => {
      const cid = c.customerId || c._id;
      if (!map.has(cid)) {
        map.set(cid, {
          customerId: cid,
          name: c.name,
          phone: c.mobile || c.phone || '',
          netBalance: 0
        });
      }
    });
    return Array.from(map.values()).sort((a, b) => (a.name || '').localeCompare(b.name || ''));
  }, [customerSummaries, customers]);

  const filteredSummaries = useMemo(() => {
    return customerSummaries.filter((c) => {
      if (dueStatusPill === 'DUE') return Number(c.netBalance || 0) > 0;
      if (dueStatusPill === 'SETTLED') return Number(c.netBalance || 0) <= 0;
      if (dueStatusPill === 'LATE') return Number(c.lateFeesTotal || 0) > 0;
      return true;
    });
  }, [customerSummaries, dueStatusPill]);

  const handleOpenManualModal = (prefillCustomerId = '', presetType = 'CREDIT', presetNotes = '') => {
    const cid = prefillCustomerId || (selectedCustomerId !== 'ALL' ? selectedCustomerId : '');
    const matched = customerDropdownOptions.find((c) => c.customerId === cid);
    setEntryForm({
      customerId: cid,
      customerName: matched?.name || '',
      customerPhone: matched?.phone || '',
      date: toIsoDate(new Date()),
      transactionType: presetType,
      category: presetType === 'CREDIT' ? 'EMI_PAYMENT' : 'LATE_FEE',
      amount: '',
      paymentMode: 'Cash',
      vehicleRegNo: selectedVehicleReg !== 'ALL' ? selectedVehicleReg : '',
      referenceNo: '',
      notes: presetNotes
    });
    setShowEntryModal(true);
  };

  const handleCreateEntry = async (e) => {
    e.preventDefault();
    if (!entryForm.customerId || !entryForm.amount || Number(entryForm.amount) <= 0) {
      showNotice('Please select a customer and enter a valid positive amount.', 'error');
      return;
    }
    setSavingEntry(true);
    try {
      await api.createLedgerEntry({
        ...entryForm,
        amount: Number(entryForm.amount)
      });
      setShowEntryModal(false);
      showNotice('Ledger entry posted and running balance updated.');
      await fetchLedgerOverview();
      if (selectedCustomerId !== 'ALL') {
        await fetchCustomerPassbook(selectedCustomerId);
      }
    } catch (err) {
      showNotice(err.message || 'Failed to save entry', 'error');
    } finally {
      setSavingEntry(false);
    }
  };

  const handleExportCSV = () => {
    const rows = selectedCustomerId !== 'ALL' && customerPassbook
      ? (customerPassbook.entries || [])
      : entries;

    if (!rows.length) {
      showNotice('No rows available to export.', 'error');
      return;
    }

    const headers = ['Date', 'Reference #', 'Customer ID', 'Customer Name', 'Phone', 'Vehicle Reg', 'Category', 'Details', 'Billed / Debit (Dr)', 'Paid / Credit (Cr)', 'Running Balance', 'Mode'];
    const csvRows = [
      headers.join(','),
      ...rows.map((r) => {
        const bal = r.periodRunningBalance ?? r.runningBalance ?? 0;
        return [
          formatDate(r.date),
          `"${(r.referenceNo || '').replace(/"/g, '""')}"`,
          `"${r.customerId || ''}"`,
          `"${(r.customerName || '').replace(/"/g, '""')}"`,
          `"${r.customerPhone || ''}"`,
          `"${r.vehicleRegNo || ''}"`,
          `"${getCatMeta(r.category).label}"`,
          `"${(r.notes || '').replace(/"/g, '""')}"`,
          r.debitAmount || 0,
          r.creditAmount || 0,
          bal,
          `"${r.paymentMode || ''}"`
        ].join(',');
      })
    ];

    const blob = new Blob([csvRows.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    const tag = selectedCustomerId !== 'ALL'
      ? (customerPassbook?.customer?.name || selectedCustomerId).replace(/\s+/g, '_')
      : 'All_Customers';
    a.download = `MaaDurga_Ledger_${tag}_${toIsoDate(new Date())}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handlePrintPassbook = () => {
    const isSingle = selectedCustomerId !== 'ALL' && customerPassbook;
    const rows = isSingle ? (customerPassbook.entries || []) : entries;
    const cust = isSingle ? customerPassbook.customer : null;
    const sum = isSingle ? customerPassbook.summary : {
      openingBalance: 0,
      totalDebits: filteredSummary.totalDebits,
      totalCredits: filteredSummary.totalCredits,
      netClosingBalance: filteredSummary.netBalance
    };

    const w = window.open('', '_blank', 'width=960,height=740');
    if (!w) return;

    w.document.write(`
      <html>
        <head>
          <title>Customer Account Statement - Maa Durga Auto</title>
          <style>
            body { font-family: 'Segoe UI', Arial, sans-serif; color: #0f172a; margin: 28px; font-size: 12px; }
            .header { display: flex; justify-content: space-between; align-items: flex-start; border-bottom: 2px solid #0f172a; padding-bottom: 12px; margin-bottom: 16px; }
            .brand h1 { margin: 0; font-size: 20px; letter-spacing: 0.4px; }
            .brand p { margin: 3px 0 0; color: #475569; font-size: 11px; }
            .meta { text-align: right; font-size: 11px; color: #334155; }
            .party-box { display: flex; justify-content: space-between; background: #f8fafc; border: 1px solid #cbd5e1; border-radius: 8px; padding: 12px 14px; margin-bottom: 16px; }
            .kpis { display: grid; grid-template-columns: repeat(4, 1fr); gap: 10px; margin-bottom: 16px; }
            .kpi { border: 1px solid #e2e8f0; border-radius: 6px; padding: 10px; background: #fff; }
            .kpi label { display: block; font-size: 10px; color: #64748b; text-transform: uppercase; font-weight: 700; }
            .kpi strong { font-size: 15px; margin-top: 3px; display: block; }
            table { width: 100%; border-collapse: collapse; margin-top: 6px; }
            th { background: #0f172a; color: #fff; text-align: left; padding: 8px 6px; font-size: 11px; }
            td { border-bottom: 1px solid #e2e8f0; padding: 7px 6px; vertical-align: top; }
            .num { text-align: right; font-variant-numeric: tabular-nums; white-space: nowrap; }
            .dr { color: #b91c1c; font-weight: 600; }
            .cr { color: #047857; font-weight: 600; }
            .footer { margin-top: 20px; font-size: 10px; color: #64748b; display: flex; justify-content: space-between; border-top: 1px dashed #cbd5e1; padding-top: 10px; }
          </style>
        </head>
        <body>
          <div class="header">
            <div class="brand">
              <h1>${(settings?.showroomName || settings?.dealershipName || 'MAA DURGA AUTO').toUpperCase()}</h1>
              <p>${(!settings?.address || String(settings.address).includes('Mumbai')) ? 'Bilaspur Road, Fafadih, Raipur, Chhattisgarh' : settings.address} · Customer Ledger & Passbook Statement</p>
            </div>
            <div class="meta">
              <div><strong>Statement Date:</strong> ${formatDate(new Date())}</div>
              <div><strong>Period:</strong> ${fromDate ? formatDate(fromDate) : 'Beginning'} to ${toDate ? formatDate(toDate) : 'Today'}</div>
              ${selectedVehicleReg !== 'ALL' ? `<div><strong>Vehicle Filter:</strong> ${selectedVehicleReg}</div>` : ''}
            </div>
          </div>

          ${isSingle ? `
            <div class="party-box">
              <div>
                <div style="font-size:10px;color:#64748b;font-weight:700;text-transform:uppercase;">Account Holder</div>
                <div style="font-size:15px;font-weight:700;margin-top:2px;">${cust?.name || 'Customer'} (${cust?.customerId || ''})</div>
                <div style="color:#475569;margin-top:2px;">Mobile: ${cust?.mobile || cust?.phone || 'N/A'} ${cust?.address ? '· ' + cust.address : ''}</div>
              </div>
              <div style="text-align:right;">
                <div style="font-size:10px;color:#64748b;font-weight:700;text-transform:uppercase;">Account Status</div>
                <div style="font-size:14px;font-weight:700;margin-top:2px;color:${sum.netClosingBalance > 0 ? '#b91c1c' : '#047857'};">${sum.status || 'Active'}</div>
              </div>
            </div>
          ` : ''}

          <div class="kpis">
            <div class="kpi"><label>Opening Balance</label><strong>${formatINR(sum.openingBalance || 0)}</strong></div>
            <div class="kpi"><label>Total Billed (Dr)</label><strong style="color:#b91c1c;">${formatINR(sum.totalDebits)}</strong></div>
            <div class="kpi"><label>Total Paid (Cr)</label><strong style="color:#047857;">${formatINR(sum.totalCredits)}</strong></div>
            <div class="kpi"><label>Closing Balance</label><strong>${formatINR(Math.abs(sum.netClosingBalance))} ${sum.netClosingBalance > 0 ? 'Dr' : (sum.netClosingBalance < 0 ? 'Cr' : '')}</strong></div>
          </div>

          <table>
            <thead>
              <tr>
                <th>Date</th>
                <th>Ref #</th>
                ${isSingle ? '' : '<th>Customer</th>'}
                <th>Vehicle</th>
                <th>Category / Particulars</th>
                <th class="num">Billed (Dr)</th>
                <th class="num">Paid (Cr)</th>
                <th class="num">Balance</th>
              </tr>
            </thead>
            <tbody>
              ${isSingle && (sum.openingBalance || 0) !== 0 ? `
                <tr style="background:#f8fafc;font-weight:600;">
                  <td>${fromDate ? formatDate(fromDate) : '—'}</td>
                  <td>OPENING</td>
                  <td>—</td>
                  <td>Opening Balance Brought Forward</td>
                  <td class="num">—</td>
                  <td class="num">—</td>
                  <td class="num">${formatINR(Math.abs(sum.openingBalance))} ${sum.openingBalance > 0 ? 'Dr' : 'Cr'}</td>
                </tr>
              ` : ''}
              ${rows.map((r) => {
                const bal = r.periodRunningBalance ?? r.runningBalance ?? 0;
                return `
                  <tr>
                    <td>${formatDate(r.date)}</td>
                    <td>${r.referenceNo || '—'}</td>
                    ${isSingle ? '' : `<td><strong>${r.customerName || ''}</strong><br/><span style="color:#64748b;font-size:10px;">${r.customerPhone || ''}</span></td>`}
                    <td>${r.vehicleRegNo || '—'}</td>
                    <td><strong>${getCatMeta(r.category).label}</strong><br/><span style="color:#475569;">${r.notes || ''}</span></td>
                    <td class="num dr">${r.debitAmount > 0 ? formatINR(r.debitAmount) : '—'}</td>
                    <td class="num cr">${r.creditAmount > 0 ? formatINR(r.creditAmount) : '—'}</td>
                    <td class="num"><strong>${formatINR(Math.abs(bal))} ${bal > 0 ? 'Dr' : (bal < 0 ? 'Cr' : '')}</strong></td>
                  </tr>
                `;
              }).join('')}
            </tbody>
          </table>

          <div class="footer">
            <span>Generated by Maa Durga Auto Financial Suite</span>
            <span>Authorized Signatory</span>
          </div>
        </body>
      </html>
    `);
    w.document.close();
    setTimeout(() => w.print(), 300);
  };

  const handleShareWhatsApp = (custSummaryOrPassbook, e) => {
    if (e) e.stopPropagation();
    const isPassbook = Boolean(custSummaryOrPassbook?.customer);
    const name = isPassbook ? custSummaryOrPassbook.customer?.name : custSummaryOrPassbook.customerName;
    const phone = isPassbook ? (custSummaryOrPassbook.customer?.mobile || custSummaryOrPassbook.customer?.phone) : custSummaryOrPassbook.customerPhone;
    const totalDr = isPassbook ? custSummaryOrPassbook.summary?.allTimeDebits : custSummaryOrPassbook.totalDebits;
    const totalCr = isPassbook ? custSummaryOrPassbook.summary?.allTimeCredits : custSummaryOrPassbook.totalCredits;
    const netBal = isPassbook ? custSummaryOrPassbook.summary?.allTimeBalance : custSummaryOrPassbook.netBalance;

    if (!phone || phone === '0000000000') {
      showNotice(`No valid mobile number saved for ${name}.`, 'error');
      return;
    }

    const msg = [
      `*MAA DURGA AUTO - Account Statement*`,
      `Dear ${name},`,
      `Here is your updated account ledger summary:`,
      `• Total Billed (Vehicle / Charges): ${formatINR(totalDr)}`,
      `• Total Paid (DP / EMIs): ${formatINR(totalCr)}`,
      `• *Net Balance Due: ${netBal > 0 ? formatINR(netBal) : '₹0 (Settled)'}*`,
      ``,
      `Thank you for your continued association with Maa Durga Auto, Raipur.`
    ].join('\n');

    openWhatsApp(phone, msg);
  };

  const activeFiltersCount = [
    search.trim() !== '',
    selectedCustomerId !== 'ALL',
    selectedVehicleReg !== 'ALL',
    categoryFilter !== 'ALL',
    typeFilter !== 'ALL',
    dueStatusPill !== 'ALL',
    fromDate !== '',
    toDate !== ''
  ].filter(Boolean).length;

  return (
    <div className="space-y-5">
      {toast && (
        <div
          className={`fixed top-5 right-6 z-50 flex items-center gap-2 px-4 py-2.5 rounded-xl border shadow-lg text-xs font-bold ${
            toast.type === 'error'
              ? 'bg-red-50 border-red-200 text-red-900'
              : 'bg-emerald-50 border-emerald-200 text-emerald-900'
          }`}
        >
          <CheckCircle2 size={15} />
          <span>{toast.msg}</span>
        </div>
      )}

      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-[#e6e5e1] pb-4">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-xl bg-[#141413] text-white flex items-center justify-center shrink-0">
            <BookOpen size={20} />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-2xl sm:text-3xl font-bold text-[#141413] tracking-tight">Customer Ledger &amp; Passbooks</h1>
              <span className="px-2 py-0.5 text-[0.72rem] font-bold bg-indigo-50 text-indigo-700 border border-indigo-200 rounded">
                Module 4
              </span>
            </div>
            <p className="text-[0.85rem] font-medium text-[#4b5563] mt-0.5">
              Customer-wise account passbook: total billed (+), paid (-), and running balance due.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {onNavigate && (
            <button
              onClick={() => onNavigate('collections')}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-emerald-200 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 text-xs font-bold transition-colors cursor-pointer"
              title="View Showroom Cash, Bank & UPI Cashbook"
            >
              <Wallet size={14} />
              <span>Open Cashbook</span>
              <ArrowRight size={13} />
            </button>
          )}
          <button
            onClick={handleSyncRecords}
            disabled={syncing}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#e6e5e1] bg-white hover:bg-[#f0efe9] text-[#141413] text-xs font-semibold cursor-pointer"
          >
            <RefreshCw size={14} className={syncing ? 'animate-spin' : ''} />
            <span>{syncing ? 'Syncing...' : 'Sync All'}</span>
          </button>
          <button
            onClick={handleExportCSV}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#e6e5e1] bg-white hover:bg-[#f0efe9] text-[#141413] text-xs font-semibold cursor-pointer"
          >
            <Download size={14} /> Export CSV
          </button>
          <button
            onClick={handlePrintPassbook}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#e6e5e1] bg-white hover:bg-[#f0efe9] text-[#141413] text-xs font-semibold cursor-pointer"
          >
            <Printer size={14} /> Print Passbook
          </button>
          <button
            onClick={() => handleOpenManualModal()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#141413] hover:bg-black text-white text-xs font-bold cursor-pointer"
          >
            <Plus size={14} /> + Manual Entry
          </button>
        </div>
      </div>

      {/* Top 4 KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white p-4 rounded-xl border border-[#e6e5e1] shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-[0.72rem] font-bold text-[#64748b] uppercase tracking-wider">Total Billed (Debits +)</span>
            <ArrowUpRight size={16} className="text-red-600" />
          </div>
          <div className="text-2xl sm:text-3xl font-black text-[#141413] mt-2 num-tabular">{formatINR(globalSummary.totalDebits)}</div>
          <div className="text-xs text-[#64748b] mt-1">Sales, Finance Interest, Late Fees &amp; Loans</div>
        </div>

        <div className="bg-white p-4 rounded-xl border border-[#e6e5e1] shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-[0.72rem] font-bold text-[#64748b] uppercase tracking-wider">Total Collected (Credits -)</span>
            <ArrowDownLeft size={16} className="text-emerald-600" />
          </div>
          <div className="text-2xl sm:text-3xl font-black text-emerald-700 mt-2 num-tabular">{formatINR(globalSummary.totalCredits)}</div>
          <div className="text-xs text-[#64748b] mt-1">Down Payments, EMIs, Rebates &amp; Receipts</div>
        </div>

        <div className="bg-white p-4 rounded-xl border border-[#e6e5e1] shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-[0.72rem] font-bold text-[#64748b] uppercase tracking-wider">Net Receivable (Market Due)</span>
            <Wallet size={16} className="text-red-700" />
          </div>
          <div className={`text-2xl sm:text-3xl font-black mt-2 num-tabular ${globalSummary.netReceivable > 0 ? 'text-red-700' : 'text-emerald-700'}`}>
            {formatINR(globalSummary.netReceivable)}
          </div>
          <div className="text-xs text-[#64748b] mt-1">
            {globalSummary.customersWithBalance || 0} of {globalSummary.totalCustomers || 0} customers with pending dues
          </div>
        </div>

        <div className="bg-slate-50 p-4 rounded-xl border border-slate-200 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-[0.72rem] font-bold text-slate-600 uppercase tracking-wider">Filtered Snapshot</span>
            <Filter size={16} className="text-slate-600" />
          </div>
          <div className="text-2xl sm:text-3xl font-black text-[#141413] mt-2 num-tabular">{filteredSummary.count} Entries</div>
          <div className="text-xs text-slate-600 mt-1 num-tabular">
            Billed: {formatINR(filteredSummary.totalDebits)} · Paid: {formatINR(filteredSummary.totalCredits)}
          </div>
        </div>
      </div>

      {/* Quick Pills & Filters Bar */}
      <div className="bg-white p-4 rounded-xl border border-[#e6e5e1] shadow-xs space-y-3">
        {/* Status Quick Pills + View Switcher */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            {[
              { id: 'ALL', label: `All Customers (${customerSummaries.length})`, cls: 'bg-[#141413] text-white' },
              { id: 'DUE', label: `Pending Due (${customerSummaries.filter(c => c.netBalance > 0).length})`, cls: 'bg-red-600 text-white' },
              { id: 'SETTLED', label: `Settled / Zero Due (${customerSummaries.filter(c => c.netBalance <= 0).length})`, cls: 'bg-emerald-600 text-white' },
              { id: 'LATE', label: `With Late Fee (${customerSummaries.filter(c => (c.lateFeesTotal || 0) > 0).length})`, cls: 'bg-amber-600 text-white' }
            ].map((pill) => (
              <button
                key={pill.id}
                onClick={() => { setDueStatusPill(pill.id); setActiveTab('summary'); }}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold border transition-colors cursor-pointer ${
                  dueStatusPill === pill.id && activeTab === 'summary'
                    ? `${pill.cls} border-transparent shadow-2xs`
                    : 'bg-[#fbfbfa] text-[#4b5563] border-[#e6e5e1] hover:bg-[#f0efe9]'
                }`}
              >
                {pill.label}
              </button>
            ))}

            <button
              onClick={() => { setSelectedCustomerId('ALL'); setActiveTab('transactions'); }}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold border transition-colors cursor-pointer flex items-center gap-1.5 ${
                activeTab === 'transactions' && selectedCustomerId === 'ALL'
                  ? 'bg-indigo-700 text-white border-transparent'
                  : 'bg-[#fbfbfa] text-[#4b5563] border-[#e6e5e1] hover:bg-[#f0efe9]'
              }`}
            >
              <FileText size={13} />
              <span>All Transactions ({entries.length})</span>
            </button>
          </div>

          {activeFiltersCount > 0 && (
            <button
              onClick={clearAllFilters}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-red-50 text-red-700 border border-red-200 text-xs font-bold cursor-pointer"
            >
              <X size={13} /> Clear Filters ({activeFiltersCount})
            </button>
          )}
        </div>

        {/* Search, Vehicle, Category & Calendar Filters */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5">
          <div className="relative">
            <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#8a8882]" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search name, mobile, reg #, ref..."
              className="w-full pl-8 pr-3 py-2 text-xs bg-[#fbfbfa] border border-[#e6e5e1] rounded-lg focus:outline-none focus:border-[#141413]"
            />
          </div>

          <select
            value={selectedVehicleReg}
            onChange={(e) => setSelectedVehicleReg(e.target.value)}
            className="px-2.5 py-2 text-xs bg-[#fbfbfa] border border-[#e6e5e1] rounded-lg"
          >
            <option value="ALL">All Vehicles</option>
            {vehiclesList.map((v) => (
              <option key={v.registrationNumber} value={v.registrationNumber}>
                {v.registrationNumber} {v.vehicleName ? `· ${v.vehicleName}` : ''} ({v.customerName})
              </option>
            ))}
          </select>

          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="px-2.5 py-2 text-xs bg-[#fbfbfa] border border-[#e6e5e1] rounded-lg"
          >
            <option value="ALL">All Categories</option>
            <option value="VEHICLE_SALE">Vehicle Sale</option>
            <option value="DOWN_PAYMENT">Down Payment</option>
            <option value="FINANCE_CHARGES">Finance Charges (Proc Fee + Int)</option>
            <option value="EMI_PAYMENT">EMI / Loan Repayment</option>
            <option value="LATE_FEE">Late / Overdue Fee</option>
            <option value="REPAIR_BILL">Workshop Repair Bill</option>
            <option value="LOAN_ADVANCE">Cash / Refinance Loan</option>
            <option value="REFUND">Rebate / Refund</option>
          </select>

          <select
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value)}
            className="px-2.5 py-2 text-xs bg-[#fbfbfa] border border-[#e6e5e1] rounded-lg"
          >
            <option value="ALL">Billed &amp; Paid (Dr + Cr)</option>
            <option value="DEBIT">Only Billed (Debits +)</option>
            <option value="CREDIT">Only Paid (Credits -)</option>
          </select>

          <div className="flex items-center gap-1.5">
            <input
              type="date"
              value={fromDate}
              onChange={(e) => { setFromDate(e.target.value); setDatePreset('CUSTOM'); }}
              className="flex-1 min-w-0 px-2 py-2 text-xs bg-[#fbfbfa] border border-[#e6e5e1] rounded-lg"
              title="From Date"
            />
            <span className="text-xs text-[#64748b]">to</span>
            <input
              type="date"
              value={toDate}
              onChange={(e) => { setToDate(e.target.value); setDatePreset('CUSTOM'); }}
              className="flex-1 min-w-0 px-2 py-2 text-xs bg-[#fbfbfa] border border-[#e6e5e1] rounded-lg"
              title="To Date"
            />
          </div>
        </div>

        {/* Date Presets */}
        <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-[#f0efe9] text-xs">
          <span className="inline-flex items-center gap-1 text-[#64748b] font-semibold mr-1"><Calendar size={13} /> Quick Dates:</span>
          {[
            { id: 'ALL', label: 'All Time' },
            { id: 'TODAY', label: 'Today' },
            { id: 'THIS_MONTH', label: 'This Month' },
            { id: 'LAST_30', label: 'Last 30 Days' },
            { id: 'LAST_90', label: 'Last 90 Days' }
          ].map((p) => (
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
      </div>

      {/* MAIN WORKSPACE: Khatabook Split View OR All Transactions */}
      {activeTab === 'transactions' && selectedCustomerId === 'ALL' ? (
        <div className="bg-white rounded-xl border border-[#e6e5e1] shadow-xs overflow-hidden">
          <div className="px-4 py-3 bg-[#fbfbfa] border-b border-[#e6e5e1] flex items-center justify-between">
            <div>
              <h3 className="text-sm font-bold text-[#141413]">All Customers Transactions Register</h3>
              <p className="text-xs text-[#64748b]">Click any customer name to jump to their personal 360° Passbook</p>
            </div>
            <span className="text-xs font-bold text-slate-600">{entries.length} Entries</span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-50 border-b border-[#e6e5e1] text-[#64748b] uppercase text-[0.68rem] font-bold">
                  <th className="py-3 px-3.5">Date</th>
                  <th className="py-3 px-3.5">Ref #</th>
                  <th className="py-3 px-3.5">Customer</th>
                  <th className="py-3 px-3.5">Vehicle</th>
                  <th className="py-3 px-3.5">Category &amp; Details</th>
                  <th className="py-3 px-3.5 text-right">Billed (Dr +)</th>
                  <th className="py-3 px-3.5 text-right">Paid (Cr -)</th>
                  <th className="py-3 px-3.5 text-right">Running Balance</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#f0efe9]">
                {loading ? (
                  <tr><td colSpan={8} className="py-10 text-center text-[#8a8882]">Loading transactions...</td></tr>
                ) : entries.length === 0 ? (
                  <tr><td colSpan={8} className="py-10 text-center text-[#8a8882]">No transactions match selected filters.</td></tr>
                ) : (
                  entries.map((entry, idx) => {
                    const cat = getCatMeta(entry.category);
                    const CatIcon = getCatIcon(entry.category);
                    const bal = Number(entry.runningBalance || 0);
                    return (
                      <tr key={entry._id || entry.ledgerId || idx} className="hover:bg-[#fbfbfa]">
                        <td className="py-3 px-3.5 whitespace-nowrap">{formatDate(entry.date)}</td>
                        <td className="py-3 px-3.5 font-mono text-[0.72rem] whitespace-nowrap">{entry.referenceNo}</td>
                        <td className="py-3 px-3.5">
                          <button
                            onClick={() => { setSelectedCustomerId(entry.customerId); setActiveTab('summary'); }}
                            className="font-bold text-blue-600 hover:underline text-left cursor-pointer"
                          >
                            {entry.customerName}
                          </button>
                          <div className="text-[0.68rem] text-[#64748b]">{entry.customerPhone || entry.customerId}</div>
                        </td>
                        <td className="py-3 px-3.5 whitespace-nowrap">
                          {entry.vehicleRegNo ? (
                            <span className="vehicle-plate-badge text-[0.65rem] px-1.5 py-0.5">{entry.vehicleRegNo}</span>
                          ) : '—'}
                        </td>
                        <td className="py-3 px-3.5 max-w-sm">
                          <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[0.68rem] font-bold ${cat.pill}`}>
                            <CatIcon size={11} />
                            {cat.label}
                          </span>
                          <div className="text-[0.72rem] text-[#4b5563] mt-0.5 truncate">{entry.notes || '—'}</div>
                        </td>
                        <td className="py-3 px-3.5 text-right font-bold text-red-700 whitespace-nowrap num-tabular">
                          {entry.debitAmount > 0 ? `+${formatINR(entry.debitAmount)}` : '—'}
                        </td>
                        <td className="py-3 px-3.5 text-right font-bold text-emerald-700 whitespace-nowrap num-tabular">
                          {entry.creditAmount > 0 ? `-${formatINR(entry.creditAmount)}` : '—'}
                        </td>
                        <td className={`py-3 px-3.5 text-right font-extrabold whitespace-nowrap num-tabular ${bal > 0 ? 'text-red-700' : 'text-emerald-700'}`}>
                          {formatINR(Math.abs(bal))} {bal > 0 ? 'Due' : (bal < 0 ? 'Adv' : 'Nil')}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        /* KHATABOOK-STYLE MASTER-DETAIL SPLIT LAYOUT */
        <div className="grid grid-cols-1 lg:grid-cols-[340px_1fr] gap-5 items-start">
          {/* LEFT PANEL: Instant Customer Khata List */}
          <div className="bg-white rounded-xl border border-[#e6e5e1] shadow-xs overflow-hidden">
            <div className="px-4 py-3 bg-[#fbfbfa] border-b border-[#e6e5e1] flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Users size={15} className="text-[#141413]" />
                <span className="text-xs font-bold text-[#141413] uppercase tracking-wider">Customer Accounts ({filteredSummaries.length})</span>
              </div>
              {selectedCustomerId !== 'ALL' && (
                <button
                  onClick={() => setSelectedCustomerId('ALL')}
                  className="text-[0.7rem] font-bold text-blue-600 hover:underline cursor-pointer"
                >
                  Show Summary Table
                </button>
              )}
            </div>

            <div className="divide-y divide-[#f0efe9] max-h-[640px] overflow-y-auto">
              {loading ? (
                <div className="p-6 text-center text-xs text-[#8a8882]">Loading customers...</div>
              ) : filteredSummaries.length === 0 ? (
                <div className="p-6 text-center text-xs text-[#8a8882]">No customer accounts match filters.</div>
              ) : (
                filteredSummaries.map((c) => {
                  const isSelected = selectedCustomerId === c.customerId;
                  return (
                    <div
                      key={c.customerId}
                      onClick={() => setSelectedCustomerId(c.customerId)}
                      className={`p-3.5 cursor-pointer transition-colors ${
                        isSelected
                          ? 'bg-slate-900 dark:bg-[#0f172a] text-white border-l-4 border-l-[#c81e1e]'
                          : 'hover:bg-[#faf9f6] text-[#141413]'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="font-bold text-sm truncate">{c.customerName}</div>
                          <div className={`text-[0.7rem] mt-0.5 ${isSelected ? 'text-slate-300' : 'text-[#64748b]'}`}>
                            📱 {c.customerPhone && c.customerPhone !== '0000000000' ? c.customerPhone : 'No phone'}
                            {c.vehicles?.length > 0 ? ` · ${c.vehicles.map(v => v.regNo).join(', ')}` : ''}
                          </div>
                        </div>
                        <div className="text-right shrink-0">
                          {c.netBalance > 0 ? (
                            <span className={`font-extrabold text-xs px-2 py-0.5 rounded-md num-tabular ${
                              isSelected ? 'bg-red-500 text-white' : 'bg-red-50 text-red-700 border border-red-200'
                            }`}>
                              {formatINR(c.netBalance)} Due
                            </span>
                          ) : (
                            <span className={`font-bold text-[0.68rem] px-2 py-0.5 rounded-md ${
                              isSelected ? 'bg-emerald-600 text-white' : 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                            }`}>
                              Settled
                            </span>
                          )}
                          <div className={`text-[0.65rem] mt-1 ${isSelected ? 'text-slate-300' : 'text-[#8a8882]'}`}>
                            {c.emiProgress || `${c.transactionCount} entries`}
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>

          {/* RIGHT PANEL: Either Selected Customer 360° Passbook OR All Customers Summary Table */}
          <div className="min-w-0">
            {selectedCustomerId !== 'ALL' ? (
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <button
                    onClick={() => setSelectedCustomerId('ALL')}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#e6e5e1] bg-white hover:bg-[#f0efe9] text-xs font-bold cursor-pointer"
                  >
                    <ArrowLeft size={14} /> Back to All Customers
                  </button>

                  {customerPassbook && (
                    <div className="flex flex-wrap gap-2">
                      <button
                        onClick={(e) => handleShareWhatsApp(customerPassbook, e)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-emerald-200 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 text-xs font-bold cursor-pointer"
                      >
                        <MessageCircle size={14} /> WhatsApp Reminder
                      </button>
                      <button
                        onClick={() => handleOpenManualModal(selectedCustomerId, 'CREDIT', `Payment received from ${customerPassbook.customer?.name}`)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#137333] hover:bg-[#0f5c29] text-white text-xs font-bold cursor-pointer"
                      >
                        <Plus size={14} /> Receive / Add Entry
                      </button>
                    </div>
                  )}
                </div>

                {passbookLoading || !customerPassbook ? (
                  <div className="bg-white rounded-xl border border-[#e6e5e1] p-12 text-center text-xs text-[#64748b]">
                    Loading Customer 360° Passbook...
                  </div>
                ) : (
                  <>
                    {/* Passbook Header Card */}
                    <div className="bg-white rounded-xl border border-[#e6e5e1] p-5 shadow-xs space-y-4">
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <h2 className="text-xl font-extrabold text-[#141413]">{customerPassbook.customer?.name}</h2>
                            <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-700 font-mono text-[0.7rem] font-bold">
                              {customerPassbook.customer?.customerId}
                            </span>
                            <span className={`px-2.5 py-0.5 rounded-full text-[0.7rem] font-bold ${
                              customerPassbook.summary?.netClosingBalance > 0
                                ? 'bg-red-50 text-red-700 border border-red-200'
                                : 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                            }`}>
                              {customerPassbook.summary?.status}
                            </span>
                          </div>
                          <div className="text-xs text-[#4b5563] mt-1">
                            📱 <strong>{customerPassbook.customer?.mobile || customerPassbook.customer?.phone || 'N/A'}</strong>
                            {customerPassbook.vehicles?.length > 0 && (
                              <span> · Vehicles: {customerPassbook.vehicles.map(v => `${v.vehicleName ? `${v.vehicleName} ` : ''}(${v.registrationNumber})`).join(', ')}</span>
                            )}
                          </div>
                        </div>
                      </div>

                      {/* 4 Summary Boxes */}
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                        <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                          <div className="text-[0.65rem] font-bold text-slate-500 uppercase">Opening Balance</div>
                          <div className="text-lg font-black text-[#141413] mt-1 num-tabular">{formatINR(customerPassbook.summary?.openingBalance || 0)}</div>
                        </div>
                        <div className="p-3 rounded-xl bg-red-50 border border-red-200">
                          <div className="text-[0.65rem] font-bold text-red-800 uppercase">Total Billed (Debits +)</div>
                          <div className="text-lg font-black text-red-700 mt-1 num-tabular">{formatINR(customerPassbook.summary?.totalDebits || 0)}</div>
                        </div>
                        <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200">
                          <div className="text-[0.65rem] font-bold text-emerald-800 uppercase">Total Paid (Credits -)</div>
                          <div className="text-lg font-black text-emerald-700 mt-1 num-tabular">{formatINR(customerPassbook.summary?.totalCredits || 0)}</div>
                        </div>
                        <div className={`p-3 rounded-xl text-white ${customerPassbook.summary?.netClosingBalance > 0 ? 'bg-[#141413]' : 'bg-emerald-800'}`}>
                          <div className="text-[0.65rem] font-bold uppercase opacity-80">Net Balance Due</div>
                          <div className="text-lg font-black mt-1 num-tabular">
                            {formatINR(Math.abs(customerPassbook.summary?.netClosingBalance || 0))}{' '}
                            <span className="text-xs font-semibold">
                              {customerPassbook.summary?.netClosingBalance > 0 ? 'Due' : (customerPassbook.summary?.netClosingBalance < 0 ? 'Adv' : 'Nil')}
                            </span>
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* Linked Deals Mini-Cards */}
                    {(customerPassbook.deals?.sales?.length > 0 ||
                      customerPassbook.deals?.financeAccounts?.length > 0 ||
                      customerPassbook.deals?.loans?.length > 0 ||
                      customerPassbook.deals?.repairs?.length > 0) && (
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                        {(customerPassbook.deals?.sales || []).map((s) => (
                          <div key={s.saleId} className="bg-white border border-indigo-200 rounded-xl p-3.5 text-xs">
                            <div className="flex justify-between font-bold text-indigo-700">
                              <span className="flex items-center gap-1.5"><Car size={14} /> SALE · {s.invoiceNo || s.saleId}</span>
                              <span className="text-slate-500">{formatDate(s.saleDate)}</span>
                            </div>
                            <div className="font-bold text-sm text-[#141413] mt-1">{s.vehicleName} ({s.registrationNo})</div>
                            <div className="flex justify-between mt-2 text-slate-600">
                              <span>Price: <strong>{formatINR(s.sellingPrice)}</strong></span>
                              <span>Paid: <strong className="text-emerald-700">{formatINR(s.paidAmount)}</strong></span>
                              <span>Due: <strong>{formatINR(s.balanceDue)}</strong></span>
                            </div>
                          </div>
                        ))}
                        {(customerPassbook.deals?.financeAccounts || []).map((f) => {
                          const paidEmis = (f.emiSchedule || []).filter((i) => i.status === 'Paid').length;
                          const nextDue = (f.emiSchedule || []).find((i) => i.status !== 'Paid');
                          return (
                            <div key={f.financeId} className="bg-white border border-purple-200 rounded-xl p-3.5 text-xs">
                              <div className="flex justify-between font-bold text-purple-700">
                                <span className="flex items-center gap-1.5"><Receipt size={14} /> FINANCE · {f.financeId}</span>
                                <span>{paidEmis}/{f.totalEMI} EMIs · {f.accountClosedStatus}</span>
                              </div>
                              <div className="font-bold text-sm text-[#141413] mt-1">{f.vehicleName} ({f.registrationNumber})</div>
                              <div className="flex justify-between mt-2 text-slate-600">
                                <span>Payable: <strong>{formatINR(f.totalPayable)}</strong></span>
                                <span>Paid: <strong className="text-emerald-700">{formatINR(f.totalPaid)}</strong></span>
                                <span>Due: <strong className="text-red-700">{formatINR(f.outstandingAmount)}</strong></span>
                              </div>
                              <div className="text-[0.68rem] text-slate-500 mt-1">
                                Proc: {formatINR(f.processingFee)} · Int: {formatINR(f.totalInterestAmount)} · Late: {formatINR(f.overdueCharges)}
                                {nextDue ? ` · Next Due: ${formatDate(nextDue.dueDate)}` : ''}
                              </div>
                            </div>
                          );
                        })}
                        {(customerPassbook.deals?.loans || []).map((l) => (
                          <div key={l.loanId} className="bg-white border border-purple-200 rounded-xl p-3.5 text-xs">
                            <div className="flex justify-between font-bold text-purple-700">
                              <span className="flex items-center gap-1.5"><Banknote size={14} /> {l.loanType?.toUpperCase()} · {l.loanId}</span>
                              <span>{l.accountClosedStatus}</span>
                            </div>
                            <div className="font-bold text-sm text-[#141413] mt-1">{l.vehicleName || 'Cash Loan'} ({l.registrationNumber})</div>
                            <div className="flex justify-between mt-2 text-slate-600">
                              <span>Payable: <strong>{formatINR(l.totalPayable)}</strong></span>
                              <span>Paid: <strong className="text-emerald-700">{formatINR(l.totalPaid)}</strong></span>
                              <span>Due: <strong className="text-red-700">{formatINR(l.outstandingAmount)}</strong></span>
                            </div>
                          </div>
                        ))}
                        {(customerPassbook.deals?.repairs || []).map((r) => (
                          <div key={r.repairId} className="bg-white border border-orange-200 rounded-xl p-3.5 text-xs">
                            <div className="flex justify-between font-bold text-orange-700">
                              <span className="flex items-center gap-1.5"><Wrench size={14} /> WORKSHOP · {r.jobCardNumber || r.repairId}</span>
                              <span>{formatDate(r.repairDate)}</span>
                            </div>
                            <div className="font-bold text-sm text-[#141413] mt-1">{r.registrationNumber} — {r.repairDescription}</div>
                            <div className="text-slate-600 mt-1">Total Bill: <strong>{formatINR(r.totalRepairCost)}</strong></div>
                          </div>
                        ))}
                      </div>
                    )}

                    {/* Chronological Passbook Table */}
                    <div className="bg-white rounded-xl border border-[#e6e5e1] shadow-xs overflow-hidden">
                      <div className="px-4 py-3 bg-[#fbfbfa] border-b border-[#e6e5e1] flex items-center justify-between">
                        <div>
                          <h3 className="text-sm font-bold text-[#141413]">Passbook Statement (Date-Wise)</h3>
                          <p className="text-[0.7rem] text-[#64748b]">Chronological statement with step-by-step running balance</p>
                        </div>
                        <span className="text-xs font-bold text-slate-600">{customerPassbook.entries?.length || 0} Entries</span>
                      </div>

                      <div className="overflow-x-auto">
                        <table className="w-full text-left border-collapse text-xs">
                          <thead>
                            <tr className="bg-slate-50 border-b border-[#e6e5e1] text-[#64748b] uppercase text-[0.68rem] font-bold">
                              <th className="py-3 px-3.5">Date &amp; Ref</th>
                              <th className="py-3 px-3.5">Particulars</th>
                              <th className="py-3 px-3.5 text-right">Billed (Debit +)</th>
                              <th className="py-3 px-3.5 text-right">Paid (Credit -)</th>
                              <th className="py-3 px-3.5 text-right">Running Balance</th>
                              <th className="py-3 px-3.5">Mode</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-[#f0efe9]">
                            {(customerPassbook.summary?.openingBalance || 0) !== 0 && (
                              <tr className="bg-slate-50 font-bold">
                                <td className="py-3 px-3.5">{fromDate ? formatDate(fromDate) : '—'} · OPENING</td>
                                <td className="py-3 px-3.5 text-slate-600">Opening Balance Brought Forward</td>
                                <td className="py-3 px-3.5 text-right">—</td>
                                <td className="py-3 px-3.5 text-right">—</td>
                                <td className="py-3 px-3.5 text-right">{formatINR(Math.abs(customerPassbook.summary.openingBalance))}</td>
                                <td className="py-3 px-3.5">—</td>
                              </tr>
                            )}
                            {(!customerPassbook.entries || customerPassbook.entries.length === 0) ? (
                              <tr><td colSpan={6} className="py-10 text-center text-[#8a8882]">No transactions in selected date/filter range.</td></tr>
                            ) : (
                              customerPassbook.entries.map((entry, idx) => {
                                const cat = getCatMeta(entry.category);
                                const CatIcon = getCatIcon(entry.category);
                                const bal = entry.periodRunningBalance ?? entry.runningBalance ?? 0;
                                return (
                                  <tr key={entry._id || entry.ledgerId || idx} className="hover:bg-[#fbfbfa]">
                                    <td className="py-3 px-3.5 whitespace-nowrap">
                                      <div className="font-semibold text-[#141413]">{formatDate(entry.date)}</div>
                                      <div className="text-[0.68rem] font-mono text-[#64748b]">{entry.referenceNo}</div>
                                    </td>
                                    <td className="py-3 px-3.5 max-w-md">
                                      <div className="flex flex-wrap items-center gap-1.5">
                                        <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[0.66rem] font-bold ${cat.pill}`}>
                                          <CatIcon size={10} />
                                          {cat.label}
                                        </span>
                                        {entry.vehicleRegNo && (
                                          <span className="vehicle-plate-badge text-[0.62rem] px-1.5 py-0.5">{entry.vehicleRegNo}</span>
                                        )}
                                      </div>
                                      <div className="text-[0.72rem] text-[#4b5563] mt-1">{entry.notes || '—'}</div>
                                    </td>
                                    <td className="py-3 px-3.5 text-right font-bold text-red-700 whitespace-nowrap num-tabular">
                                      {entry.debitAmount > 0 ? `+${formatINR(entry.debitAmount)}` : '—'}
                                    </td>
                                    <td className="py-3 px-3.5 text-right font-bold text-emerald-700 whitespace-nowrap num-tabular">
                                      {entry.creditAmount > 0 ? `-${formatINR(entry.creditAmount)}` : '—'}
                                    </td>
                                    <td className={`py-3 px-3.5 text-right font-extrabold whitespace-nowrap num-tabular ${bal > 0 ? 'text-red-700' : 'text-emerald-700'}`}>
                                      {formatINR(Math.abs(bal))} {bal > 0 ? 'Due' : (bal < 0 ? 'Adv' : 'Nil')}
                                    </td>
                                    <td className="py-3 px-3.5 text-[0.72rem] text-[#64748b] whitespace-nowrap">{entry.paymentMode || 'Cash'}</td>
                                  </tr>
                                );
                              })
                            )}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  </>
                )}
              </div>
            ) : (
              /* RIGHT PANEL DEFAULT: Full Customer Khata Summary Table with Quick Collect & WhatsApp */
              <div className="bg-white rounded-xl border border-[#e6e5e1] shadow-xs overflow-hidden">
                <div className="px-4 py-3 bg-[#fbfbfa] border-b border-[#e6e5e1] flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-bold text-[#141413]">Customer-Wise Account Summary</h3>
                    <p className="text-[0.72rem] text-[#64748b]">Click any customer on the left or any row below to open their 360° Passbook</p>
                  </div>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="bg-slate-50 border-b border-[#e6e5e1] text-[#64748b] uppercase text-[0.68rem] font-bold">
                        <th className="py-3 px-3.5">Customer &amp; Vehicle</th>
                        <th className="py-3 px-3.5 text-right">Billed (+)</th>
                        <th className="py-3 px-3.5 text-right">Paid (-)</th>
                        <th className="py-3 px-3.5 text-right">Balance Due</th>
                        <th className="py-3 px-3.5 text-right">Quick Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#f0efe9]">
                      {loading ? (
                        <tr><td colSpan={5} className="py-10 text-center text-[#8a8882]">Loading customer ledger summary...</td></tr>
                      ) : filteredSummaries.length === 0 ? (
                        <tr><td colSpan={5} className="py-10 text-center text-[#8a8882]">No customer accounts match current filters.</td></tr>
                      ) : (
                        filteredSummaries.map((c) => (
                          <tr
                            key={c.customerId}
                            onClick={() => setSelectedCustomerId(c.customerId)}
                            className="hover:bg-[#faf9f6] cursor-pointer transition-colors"
                          >
                            <td className="py-3 px-3.5">
                              <div className="font-bold text-sm text-[#141413]">{c.customerName}</div>
                              <div className="text-[0.7rem] text-[#64748b] mt-0.5">
                                {c.customerPhone && c.customerPhone !== '0000000000' ? c.customerPhone : 'No phone'}
                                {c.vehicles?.length > 0 && (
                                  <span className="ml-1.5">
                                    {c.vehicles.map(v => (
                                      <span key={v.regNo} className="vehicle-plate-badge text-[0.62rem] px-1.5 py-0.5 ml-1">{v.regNo}</span>
                                    ))}
                                  </span>
                                )}
                              </div>
                              <div className="flex flex-wrap gap-1 mt-1">
                                {c.emiProgress && <span className="px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-700 font-bold text-[0.65rem]">{c.emiProgress}</span>}
                                {c.lateFeesTotal > 0 && <span className="px-1.5 py-0.5 rounded bg-amber-50 text-amber-800 font-bold text-[0.65rem]">Late Fee: {formatINR(c.lateFeesTotal)}</span>}
                              </div>
                            </td>
                            <td className="py-3 px-3.5 text-right font-bold text-red-700 whitespace-nowrap num-tabular">{formatINR(c.totalDebits)}</td>
                            <td className="py-3 px-3.5 text-right font-bold text-emerald-700 whitespace-nowrap num-tabular">{formatINR(c.totalCredits)}</td>
                            <td className="py-3 px-3.5 text-right whitespace-nowrap">
                              {c.netBalance > 0 ? (
                                <span className="font-extrabold text-sm text-red-700 num-tabular">{formatINR(c.netBalance)} Due</span>
                              ) : (
                                <span className="px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 font-bold text-[0.7rem]">Settled</span>
                              )}
                            </td>
                            <td className="py-3 px-3.5 text-right whitespace-nowrap" onClick={(e) => e.stopPropagation()}>
                              <div className="inline-flex items-center gap-1.5">
                                <button
                                  onClick={() => handleOpenManualModal(c.customerId, 'CREDIT', `Payment received from ${c.customerName}`)}
                                  title="Receive Payment / Post Entry"
                                  className="px-2.5 py-1.5 rounded-lg bg-[#137333] hover:bg-[#0f5c29] text-white font-bold text-[0.68rem] cursor-pointer"
                                >
                                  + Receive
                                </button>
                                <button
                                  onClick={(e) => handleShareWhatsApp(c, e)}
                                  title="WhatsApp Balance Reminder"
                                  className="p-1.5 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 cursor-pointer"
                                >
                                  <MessageCircle size={13} />
                                </button>
                                <button
                                  onClick={() => setSelectedCustomerId(c.customerId)}
                                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#141413] text-white font-bold text-[0.68rem] cursor-pointer"
                                >
                                  <span>Passbook</span>
                                  <ChevronRight size={12} />
                                </button>
                              </div>
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Post Manual Ledger Entry Modal */}
      {showEntryModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4">
          <div className="bg-white rounded-2xl w-full max-w-lg p-5 shadow-2xl border border-[#e6e5e1]">
            <div className="flex justify-between items-center pb-3 border-b border-[#f0efe9] mb-4">
              <h3 className="text-base font-extrabold text-[#141413]">Post Manual Ledger Entry</h3>
              <button onClick={() => setShowEntryModal(false)} className="text-slate-400 hover:text-slate-700 cursor-pointer">
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleCreateEntry} className="space-y-3 text-xs">
              <div>
                <label className="block font-bold mb-1">Customer *</label>
                <select
                  required
                  value={entryForm.customerId}
                  onChange={(e) => {
                    const cid = e.target.value;
                    const found = customerDropdownOptions.find((c) => c.customerId === cid);
                    setEntryForm((prev) => ({
                      ...prev,
                      customerId: cid,
                      customerName: found?.name || '',
                      customerPhone: found?.phone || ''
                    }));
                  }}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-[#fbfbfa]"
                >
                  <option value="">Select Customer...</option>
                  {customerDropdownOptions.map((c) => (
                    <option key={c.customerId} value={c.customerId}>
                      {c.name} {c.phone ? `(${c.phone})` : ''}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold mb-1">Date *</label>
                  <input
                    type="date"
                    required
                    value={entryForm.date}
                    onChange={(e) => setEntryForm((prev) => ({ ...prev, date: e.target.value }))}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300"
                  />
                </div>
                <div>
                  <label className="block font-bold mb-1">Entry Type *</label>
                  <select
                    value={entryForm.transactionType}
                    onChange={(e) => setEntryForm((prev) => ({ ...prev, transactionType: e.target.value }))}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 font-semibold"
                  >
                    <option value="CREDIT">Credit / Payment (- Reduces Balance Due)</option>
                    <option value="DEBIT">Debit / Charge (+ Increases Balance Due)</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold mb-1">Category</label>
                  <select
                    value={entryForm.category}
                    onChange={(e) => setEntryForm((prev) => ({ ...prev, category: e.target.value }))}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300"
                  >
                    <option value="EMI_PAYMENT">EMI / Loan Payment</option>
                    <option value="DOWN_PAYMENT">Down Payment</option>
                    <option value="LATE_FEE">Late / Overdue Fee</option>
                    <option value="REPAIR_BILL">Workshop Repair Bill</option>
                    <option value="SPARE_PARTS">Spare Parts</option>
                    <option value="RTO">RTO Charges</option>
                    <option value="OPENING_BALANCE">Opening Balance</option>
                    <option value="REFUND">Discount / Rebate / Refund</option>
                    <option value="OTHER">Other Adjustment</option>
                  </select>
                </div>
                <div>
                  <label className="block font-bold mb-1">Amount (₹) *</label>
                  <input
                    type="number"
                    min="1"
                    required
                    value={entryForm.amount}
                    onChange={(e) => setEntryForm((prev) => ({ ...prev, amount: e.target.value }))}
                    placeholder="e.g. 5000"
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 font-bold"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold mb-1">Vehicle Reg No (Optional)</label>
                  <input
                    type="text"
                    value={entryForm.vehicleRegNo}
                    onChange={(e) => setEntryForm((prev) => ({ ...prev, vehicleRegNo: e.target.value.toUpperCase() }))}
                    placeholder="e.g. CG04..."
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 font-mono"
                  />
                </div>
                <div>
                  <label className="block font-bold mb-1">Payment Mode</label>
                  <select
                    value={entryForm.paymentMode}
                    onChange={(e) => setEntryForm((prev) => ({ ...prev, paymentMode: e.target.value }))}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300"
                  >
                    <option value="Cash">Cash</option>
                    <option value="UPI">UPI</option>
                    <option value="Bank Transfer">Bank Transfer</option>
                    <option value="Cheque">Cheque</option>
                    <option value="Adjustment">Account Adjustment</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block font-bold mb-1">Reference / Receipt # (Optional)</label>
                <input
                  type="text"
                  value={entryForm.referenceNo}
                  onChange={(e) => setEntryForm((prev) => ({ ...prev, referenceNo: e.target.value }))}
                  placeholder="Auto-generated if left blank"
                  className="w-full px-3 py-2 rounded-lg border border-slate-300"
                />
              </div>

              <div>
                <label className="block font-bold mb-1">Notes / Particulars *</label>
                <textarea
                  rows={2}
                  required
                  value={entryForm.notes}
                  onChange={(e) => setEntryForm((prev) => ({ ...prev, notes: e.target.value }))}
                  placeholder="Describe this payment or charge..."
                  className="w-full px-3 py-2 rounded-lg border border-slate-300"
                />
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-[#f0efe9]">
                <button type="button" onClick={() => setShowEntryModal(false)} className="px-4 py-2 rounded-lg border border-slate-300 font-semibold">
                  Cancel
                </button>
                <button type="submit" disabled={savingEntry} className="px-5 py-2 rounded-lg bg-[#141413] text-white font-bold cursor-pointer">
                  {savingEntry ? 'Saving...' : 'Save Ledger Entry'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default CustomerLedger;
