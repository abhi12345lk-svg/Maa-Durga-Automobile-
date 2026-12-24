import React, { useState, useEffect, useMemo, useCallback } from 'react';
import {
  BookOpen, Search, Plus, Download, Printer, ArrowUpRight, ArrowDownLeft,
  Calendar, Filter, RefreshCw, X, CheckCircle2, FileText, Users, Car,
  MessageCircle, ArrowLeft, Wallet, Receipt, Wrench, Banknote, ChevronRight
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
  VEHICLE_SALE: { label: 'Vehicle Sale', color: '#4f46e5', bg: '#eef2ff' },
  SALE: { label: 'Sale', color: '#4f46e5', bg: '#eef2ff' },
  DOWN_PAYMENT: { label: 'Down Payment', color: '#059669', bg: '#ecfdf5' },
  FINANCE_CHARGES: { label: 'Finance Charges', color: '#7c3aed', bg: '#f5f3ff' },
  FINANCE_DISBURSEMENT: { label: 'Finance Plan', color: '#7c3aed', bg: '#f5f3ff' },
  EMI_PAYMENT: { label: 'EMI / Repayment', color: '#10b981', bg: '#ecfdf5' },
  EMI: { label: 'EMI Payment', color: '#10b981', bg: '#ecfdf5' },
  LATE_FEE: { label: 'Late / Overdue Fee', color: '#d97706', bg: '#fffbeb' },
  PENALTY: { label: 'Penalty', color: '#dc2626', bg: '#fef2f2' },
  REPAIR_BILL: { label: 'Workshop Bill', color: '#ea580c', bg: '#fff7ed' },
  REPAIR: { label: 'Workshop Bill', color: '#ea580c', bg: '#fff7ed' },
  SPARE_PARTS: { label: 'Spare Parts', color: '#0284c7', bg: '#f0f9ff' },
  LOAN_ADVANCE: { label: 'Loan Disbursed', color: '#9333ea', bg: '#faf5ff' },
  RTO: { label: 'RTO Charges', color: '#475569', bg: '#f1f5f9' },
  REFUND: { label: 'Rebate / Refund', color: '#0d9488', bg: '#f0fdfa' },
  OPENING_BALANCE: { label: 'Opening Balance', color: '#334155', bg: '#f8fafc' },
  OTHER: { label: 'Adjustment', color: '#64748b', bg: '#f8fafc' }
};

const getCatMeta = (cat) => CATEGORY_META[cat] || { label: (cat || 'Other').replace(/_/g, ' '), color: '#64748b', bg: '#f8fafc' };

const CustomerLedger = ({ settings = {} }) => {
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

  const fetchCustomersList = useCallback(async () => {
    try {
      const custRes = await api.getCustomers();
      const arr = Array.isArray(custRes) ? custRes : (custRes?.data || []);
      setCustomers(arr);
    } catch {
      // Ignore optional dropdown fallback
    }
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

  useEffect(() => {
    fetchCustomersList();
  }, [fetchCustomersList]);

  useEffect(() => {
    fetchLedgerOverview();
  }, [fetchLedgerOverview]);

  useEffect(() => {
    if (selectedCustomerId !== 'ALL') {
      fetchCustomerPassbook(selectedCustomerId);
    } else {
      setCustomerPassbook(null);
    }
  }, [selectedCustomerId, fetchCustomerPassbook]);

  const handleSyncRecords = async () => {
    setSyncing(true);
    try {
      const res = await api.syncCustomerLedger();
      showNotice(res.message || 'All customer records synchronized cleanly.');
      await fetchLedgerOverview();
      if (selectedCustomerId !== 'ALL') {
        await fetchCustomerPassbook(selectedCustomerId);
      }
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
    setFromDate('');
    setToDate('');
    setDatePreset('ALL');
  };

  // Merge customer options from both customerSummaries and Customer master list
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

  const handleOpenManualModal = (prefillCustomerId = '') => {
    const cid = prefillCustomerId || (selectedCustomerId !== 'ALL' ? selectedCustomerId : '');
    const matched = customerDropdownOptions.find((c) => c.customerId === cid);
    setEntryForm({
      customerId: cid,
      customerName: matched?.name || '',
      customerPhone: matched?.phone || '',
      date: toIsoDate(new Date()),
      transactionType: 'CREDIT',
      category: 'EMI_PAYMENT',
      amount: '',
      paymentMode: 'Cash',
      vehicleRegNo: selectedVehicleReg !== 'ALL' ? selectedVehicleReg : '',
      referenceNo: '',
      notes: ''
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

    const headers = ['Date', 'Reference #', 'Customer ID', 'Customer Name', 'Phone', 'Vehicle Reg', 'Category', 'Details', 'Debit (Dr)', 'Credit (Cr)', 'Running Balance', 'Mode'];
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
                <th class="num">Debit (Dr)</th>
                <th class="num">Credit (Cr)</th>
                <th class="num">Running Bal</th>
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

  const handleShareWhatsApp = (custSummaryOrPassbook) => {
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
    fromDate !== '',
    toDate !== ''
  ].filter(Boolean).length;

  return (
    <div style={{ padding: '24px', maxWidth: '1440px', margin: '0 auto', color: 'var(--text-primary)' }}>
      {/* Toast Notification */}
      {toast && (
        <div
          style={{
            position: 'fixed',
            top: '20px',
            right: '24px',
            zIndex: 9999,
            padding: '12px 18px',
            borderRadius: '12px',
            background: toast.type === 'error' ? '#fef2f2' : '#ecfdf5',
            border: `1px solid ${toast.type === 'error' ? '#fecaca' : '#a7f3d0'}`,
            color: toast.type === 'error' ? '#991b1b' : '#065f46',
            boxShadow: '0 10px 25px rgba(0,0,0,0.12)',
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
            fontWeight: 600,
            fontSize: '13px'
          }}
        >
          <CheckCircle2 size={16} />
          <span>{toast.msg}</span>
        </div>
      )}

      {/* Header */}
      <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: '16px', marginBottom: '20px' }}>
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <div style={{ width: '40px', height: '40px', borderRadius: '12px', background: 'linear-gradient(135deg, #0f172a, #334155)', color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <BookOpen size={20} />
            </div>
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <h1 style={{ margin: 0, fontSize: '22px', fontWeight: 800 }}>Customer Ledger & Running Accounts</h1>
                <span style={{ fontSize: '11px', fontWeight: 700, padding: '2px 8px', borderRadius: '999px', background: '#eef2ff', color: '#4338ca' }}>Module 4</span>
              </div>
              <p style={{ margin: '2px 0 0', fontSize: '13px', color: 'var(--text-secondary)' }}>
                A-to-Z customer Khata summary, vehicle-wise passbook & chronological debit/credit balance.
              </p>
            </div>
          </div>
        </div>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '10px' }}>
          <button
            onClick={handleSyncRecords}
            disabled={syncing}
            style={{
              display: 'flex', alignItems: 'center', gap: '6px', padding: '9px 14px',
              borderRadius: '10px', border: '1px solid var(--glass-border)',
              background: '#fff', color: '#0f172a', fontWeight: 600, fontSize: '13px', cursor: 'pointer'
            }}
          >
            <RefreshCw size={15} className={syncing ? 'animate-spin' : ''} />
            <span>{syncing ? 'Syncing...' : 'Sync All Records'}</span>
          </button>

          <button
            onClick={handleExportCSV}
            style={{
              display: 'flex', alignItems: 'center', gap: '6px', padding: '9px 14px',
              borderRadius: '10px', border: '1px solid var(--glass-border)',
              background: '#fff', color: '#0f172a', fontWeight: 600, fontSize: '13px', cursor: 'pointer'
            }}
          >
            <Download size={15} />
            <span>Export CSV</span>
          </button>

          <button
            onClick={handlePrintPassbook}
            style={{
              display: 'flex', alignItems: 'center', gap: '6px', padding: '9px 14px',
              borderRadius: '10px', border: '1px solid var(--glass-border)',
              background: '#fff', color: '#0f172a', fontWeight: 600, fontSize: '13px', cursor: 'pointer'
            }}
          >
            <Printer size={15} />
            <span>Print Statement</span>
          </button>

          <button
            onClick={() => handleOpenManualModal()}
            style={{
              display: 'flex', alignItems: 'center', gap: '6px', padding: '9px 16px',
              borderRadius: '10px', border: 'none',
              background: '#0f172a', color: '#fff', fontWeight: 700, fontSize: '13px', cursor: 'pointer'
            }}
          >
            <Plus size={16} />
            <span>Post Manual Entry</span>
          </button>
        </div>
      </div>

      {/* Top 4 KPI Cards */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(230px, 1fr))', gap: '14px', marginBottom: '18px' }}>
        <div style={{ background: '#fff', border: '1px solid #e2e8f0', borderRadius: '14px', padding: '16px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px' }}>
            <span style={{ fontSize: '11px', fontWeight: 700, color: '#64748b', textTransform: 'uppercase' }}>Total Billed (All Debits)</span>
            <ArrowUpRight size={16} color="#dc2626" />
          </div>
          <div style={{ fontSize: '24px', fontWeight: 800, color: '#0f172a' }}>{formatINR(globalSummary.totalDebits)}</div>
          <div style={{ fontSize: '12px', color: '#64748b', marginTop: '4px' }}>Sales, Finance Charges, Late Fees, Loans & Repairs</div>
        </div>

        <div style={{ background: '#fff', border: '1px solid #e2e8f0', borderRadius: '14px', padding: '16px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px' }}>
            <span style={{ fontSize: '11px', fontWeight: 700, color: '#64748b', textTransform: 'uppercase' }}>Total Collected (All Credits)</span>
            <ArrowDownLeft size={16} color="#059669" />
          </div>
          <div style={{ fontSize: '24px', fontWeight: 800, color: '#059669' }}>{formatINR(globalSummary.totalCredits)}</div>
          <div style={{ fontSize: '12px', color: '#64748b', marginTop: '4px' }}>Down Payments, EMIs, Rebates & Receipts</div>
        </div>

        <div style={{ background: '#fff', border: '1px solid #e2e8f0', borderRadius: '14px', padding: '16px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px' }}>
            <span style={{ fontSize: '11px', fontWeight: 700, color: '#64748b', textTransform: 'uppercase' }}>Net Receivable (Market Due)</span>
            <Wallet size={16} color="#b91c1c" />
          </div>
          <div style={{ fontSize: '24px', fontWeight: 800, color: globalSummary.netReceivable > 0 ? '#dc2626' : '#059669' }}>
            {formatINR(globalSummary.netReceivable)}
          </div>
          <div style={{ fontSize: '12px', color: '#64748b', marginTop: '4px' }}>
            {globalSummary.customersWithBalance || 0} of {globalSummary.totalCustomers || 0} customers with pending dues
          </div>
        </div>

        <div style={{ background: '#f8fafc', border: '1px solid #cbd5e1', borderRadius: '14px', padding: '16px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px' }}>
            <span style={{ fontSize: '11px', fontWeight: 700, color: '#475569', textTransform: 'uppercase' }}>Current Filter View</span>
            <Filter size={16} color="#475569" />
          </div>
          <div style={{ fontSize: '24px', fontWeight: 800, color: '#0f172a' }}>{filteredSummary.count} Txns</div>
          <div style={{ fontSize: '12px', color: '#475569', marginTop: '4px' }}>
            Dr: {formatINR(filteredSummary.totalDebits)} · Cr: {formatINR(filteredSummary.totalCredits)}
          </div>
        </div>
      </div>

      {/* Multi-Filter Toolbar: Customer, Vehicle, Calendar Dates, Category, Type */}
      <div style={{ background: '#fff', border: '1px solid #e2e8f0', borderRadius: '14px', padding: '16px', marginBottom: '18px' }}>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))', gap: '10px', marginBottom: '12px' }}>
          {/* Search */}
          <div style={{ position: 'relative' }}>
            <Search size={15} style={{ position: 'absolute', left: '11px', top: '50%', transform: 'translateY(-50%)', color: '#94a3b8' }} />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search name, phone, reg #, invoice..."
              style={{
                width: '100%', padding: '9px 10px 9px 34px', borderRadius: '9px',
                border: '1px solid #cbd5e1', fontSize: '13px', outline: 'none', boxSizing: 'border-box'
              }}
            />
          </div>

          {/* Customer Selector */}
          <select
            value={selectedCustomerId}
            onChange={(e) => setSelectedCustomerId(e.target.value)}
            style={{ padding: '9px 10px', borderRadius: '9px', border: '1px solid #cbd5e1', fontSize: '13px', background: '#fff' }}
          >
            <option value="ALL">All Customers (Khata Summary)</option>
            {customerDropdownOptions.map((c) => (
              <option key={c.customerId} value={c.customerId}>
                {c.name} {c.phone ? `(${c.phone})` : ''} {c.netBalance > 0 ? `— Due ₹${Math.round(c.netBalance).toLocaleString('en-IN')}` : ''}
              </option>
            ))}
          </select>

          {/* Vehicle Reg No Filter */}
          <select
            value={selectedVehicleReg}
            onChange={(e) => setSelectedVehicleReg(e.target.value)}
            style={{ padding: '9px 10px', borderRadius: '9px', border: '1px solid #cbd5e1', fontSize: '13px', background: '#fff' }}
          >
            <option value="ALL">All Vehicles</option>
            {vehiclesList.map((v) => (
              <option key={v.registrationNumber} value={v.registrationNumber}>
                {v.registrationNumber} {v.vehicleName ? `· ${v.vehicleName}` : ''} ({v.customerName})
              </option>
            ))}
          </select>

          {/* Category Filter */}
          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            style={{ padding: '9px 10px', borderRadius: '9px', border: '1px solid #cbd5e1', fontSize: '13px', background: '#fff' }}
          >
            <option value="ALL">All Categories</option>
            <option value="VEHICLE_SALE">Vehicle Sale</option>
            <option value="DOWN_PAYMENT">Down Payment</option>
            <option value="FINANCE_CHARGES">Finance Charges (Proc Fee + Int)</option>
            <option value="FINANCE_DISBURSEMENT">Finance Plan</option>
            <option value="EMI_PAYMENT">EMI / Loan Repayment</option>
            <option value="LATE_FEE">Late / Overdue Fee</option>
            <option value="REPAIR_BILL">Workshop Repair Bill</option>
            <option value="LOAN_ADVANCE">Cash / Refinance Loan</option>
            <option value="REFUND">Rebate / Refund</option>
            <option value="OPENING_BALANCE">Opening Balance</option>
            <option value="OTHER">Manual Adjustment</option>
          </select>

          {/* Transaction Type */}
          <select
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value)}
            style={{ padding: '9px 10px', borderRadius: '9px', border: '1px solid #cbd5e1', fontSize: '13px', background: '#fff' }}
          >
            <option value="ALL">All Types (Dr & Cr)</option>
            <option value="DEBIT">Debit Only (Billed +)</option>
            <option value="CREDIT">Credit Only (Paid -)</option>
          </select>
        </div>

        {/* Calendar Date Range & Presets */}
        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: '10px', paddingTop: '10px', borderTop: '1px solid #f1f5f9' }}>
          <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '8px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '5px', fontSize: '12px', fontWeight: 700, color: '#475569' }}>
              <Calendar size={14} />
              <span>Date Range:</span>
            </div>
            <input
              type="date"
              value={fromDate}
              onChange={(e) => { setFromDate(e.target.value); setDatePreset('CUSTOM'); }}
              style={{ padding: '6px 9px', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '12px' }}
              title="From Date"
            />
            <span style={{ fontSize: '12px', color: '#64748b' }}>to</span>
            <input
              type="date"
              value={toDate}
              onChange={(e) => { setToDate(e.target.value); setDatePreset('CUSTOM'); }}
              style={{ padding: '6px 9px', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '12px' }}
              title="To Date"
            />

            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '5px', marginLeft: '6px' }}>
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
                  style={{
                    padding: '5px 10px',
                    borderRadius: '7px',
                    fontSize: '11px',
                    fontWeight: 600,
                    cursor: 'pointer',
                    border: datePreset === p.id ? '1px solid #0f172a' : '1px solid #e2e8f0',
                    background: datePreset === p.id ? '#0f172a' : '#f8fafc',
                    color: datePreset === p.id ? '#fff' : '#475569'
                  }}
                >
                  {p.label}
                </button>
              ))}
            </div>
          </div>

          {activeFiltersCount > 0 && (
            <button
              onClick={clearAllFilters}
              style={{
                display: 'flex', alignItems: 'center', gap: '5px',
                padding: '6px 11px', borderRadius: '8px',
                border: '1px solid #fecaca', background: '#fef2f2', color: '#b91c1c',
                fontSize: '12px', fontWeight: 600, cursor: 'pointer'
              }}
            >
              <X size={13} />
              <span>Clear Filters ({activeFiltersCount})</span>
            </button>
          )}
        </div>
      </div>

      {/* CUSTOMER 360 PASSBOOK VIEW (When a customer is selected) */}
      {selectedCustomerId !== 'ALL' ? (
        <div>
          {/* Back Breadcrumb */}
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px' }}>
            <button
              onClick={() => setSelectedCustomerId('ALL')}
              style={{
                display: 'flex', alignItems: 'center', gap: '6px',
                padding: '7px 12px', borderRadius: '9px', border: '1px solid #cbd5e1',
                background: '#fff', color: '#0f172a', fontWeight: 600, fontSize: '13px', cursor: 'pointer'
              }}
            >
              <ArrowLeft size={15} />
              <span>Back to All Customers (Khata Summary)</span>
            </button>

            {customerPassbook && (
              <div style={{ display: 'flex', gap: '8px' }}>
                <button
                  onClick={() => handleShareWhatsApp(customerPassbook)}
                  style={{
                    display: 'flex', alignItems: 'center', gap: '6px',
                    padding: '7px 13px', borderRadius: '9px', border: '1px solid #bbf7d0',
                    background: '#f0fdf4', color: '#15803d', fontWeight: 600, fontSize: '13px', cursor: 'pointer'
                  }}
                >
                  <MessageCircle size={15} />
                  <span>WhatsApp Balance</span>
                </button>
                <button
                  onClick={() => handleOpenManualModal(selectedCustomerId)}
                  style={{
                    display: 'flex', alignItems: 'center', gap: '6px',
                    padding: '7px 13px', borderRadius: '9px', border: 'none',
                    background: '#0f172a', color: '#fff', fontWeight: 600, fontSize: '13px', cursor: 'pointer'
                  }}
                >
                  <Plus size={15} />
                  <span>Add Entry for {customerPassbook.customer?.name}</span>
                </button>
              </div>
            )}
          </div>

          {passbookLoading || !customerPassbook ? (
            <div style={{ background: '#fff', border: '1px solid #e2e8f0', borderRadius: '14px', padding: '48px', textAlign: 'center', color: '#64748b' }}>
              Loading Customer 360° Passbook...
            </div>
          ) : (
            <>
              {/* Customer 360 Header Card */}
              <div style={{ background: '#fff', border: '1px solid #e2e8f0', borderRadius: '16px', padding: '20px', marginBottom: '16px' }}>
                <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'flex-start', gap: '14px', marginBottom: '16px' }}>
                  <div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
                      <h2 style={{ margin: 0, fontSize: '20px', fontWeight: 800 }}>
                        {customerPassbook.customer?.name || 'Customer'}
                      </h2>
                      <span style={{ fontSize: '11px', fontWeight: 700, padding: '3px 9px', borderRadius: '999px', background: '#f1f5f9', color: '#334155', fontFamily: 'monospace' }}>
                        {customerPassbook.customer?.customerId}
                      </span>
                      <span style={{
                        fontSize: '11px', fontWeight: 700, padding: '3px 10px', borderRadius: '999px',
                        background: customerPassbook.summary?.netClosingBalance > 0 ? '#fef2f2' : '#ecfdf5',
                        color: customerPassbook.summary?.netClosingBalance > 0 ? '#b91c1c' : '#047857'
                      }}>
                        {customerPassbook.summary?.status}
                      </span>
                    </div>
                    <div style={{ fontSize: '13px', color: '#475569', marginTop: '5px', display: 'flex', flexWrap: 'wrap', gap: '12px' }}>
                      <span>Mobile: <strong>{customerPassbook.customer?.mobile || customerPassbook.customer?.phone || 'N/A'}</strong></span>
                      {customerPassbook.vehicles?.length > 0 && (
                        <span>
                          Vehicles: {customerPassbook.vehicles.map((v) => `${v.vehicleName ? `${v.vehicleName} ` : ''}(${v.registrationNumber})`).join(', ')}
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                {/* 5 Summary Figures */}
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))', gap: '12px' }}>
                  <div style={{ padding: '12px', borderRadius: '11px', background: '#f8fafc', border: '1px solid #e2e8f0' }}>
                    <div style={{ fontSize: '11px', fontWeight: 700, color: '#64748b' }}>OPENING BALANCE</div>
                    <div style={{ fontSize: '18px', fontWeight: 800, marginTop: '4px' }}>
                      {formatINR(customerPassbook.summary?.openingBalance || 0)}
                    </div>
                    <div style={{ fontSize: '11px', color: '#64748b' }}>{fromDate ? `Before ${formatDate(fromDate)}` : 'Account Start'}</div>
                  </div>

                  <div style={{ padding: '12px', borderRadius: '11px', background: '#fef2f2', border: '1px solid #fecaca' }}>
                    <div style={{ fontSize: '11px', fontWeight: 700, color: '#991b1b' }}>TOTAL BILLED (DEBITS)</div>
                    <div style={{ fontSize: '18px', fontWeight: 800, color: '#b91c1c', marginTop: '4px' }}>
                      {formatINR(customerPassbook.summary?.totalDebits || 0)}
                    </div>
                    <div style={{ fontSize: '11px', color: '#991b1b' }}>Vehicle + Charges + Late Fees</div>
                  </div>

                  <div style={{ padding: '12px', borderRadius: '11px', background: '#ecfdf5', border: '1px solid #a7f3d0' }}>
                    <div style={{ fontSize: '11px', fontWeight: 700, color: '#065f46' }}>TOTAL PAID (CREDITS)</div>
                    <div style={{ fontSize: '18px', fontWeight: 800, color: '#047857', marginTop: '4px' }}>
                      {formatINR(customerPassbook.summary?.totalCredits || 0)}
                    </div>
                    <div style={{ fontSize: '11px', color: '#065f46' }}>Down Payment + EMIs + Receipts</div>
                  </div>

                  <div style={{
                    padding: '12px', borderRadius: '11px',
                    background: customerPassbook.summary?.netClosingBalance > 0 ? '#0f172a' : '#064e3b',
                    color: '#fff'
                  }}>
                    <div style={{ fontSize: '11px', fontWeight: 700, opacity: 0.8 }}>CLOSING NET DUE</div>
                    <div style={{ fontSize: '20px', fontWeight: 800, marginTop: '4px' }}>
                      {formatINR(Math.abs(customerPassbook.summary?.netClosingBalance || 0))}
                      <span style={{ fontSize: '12px', marginLeft: '5px', fontWeight: 600 }}>
                        {customerPassbook.summary?.netClosingBalance > 0 ? 'Dr' : (customerPassbook.summary?.netClosingBalance < 0 ? 'Cr' : '')}
                      </span>
                    </div>
                    <div style={{ fontSize: '11px', opacity: 0.8 }}>
                      All-Time Due: {formatINR(customerPassbook.summary?.allTimeBalance || 0)}
                    </div>
                  </div>
                </div>

                {/* Category Breakdown Chips */}
                {customerPassbook.summary?.categoryTotals && (
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', marginTop: '14px', paddingTop: '12px', borderTop: '1px solid #f1f5f9', fontSize: '12px' }}>
                    <span style={{ padding: '4px 10px', borderRadius: '8px', background: '#eef2ff', color: '#3730a3', fontWeight: 600 }}>
                      Vehicle Sales: {formatINR(customerPassbook.summary.categoryTotals.vehicleSales)}
                    </span>
                    <span style={{ padding: '4px 10px', borderRadius: '8px', background: '#ecfdf5', color: '#065f46', fontWeight: 600 }}>
                      Down Payments: {formatINR(customerPassbook.summary.categoryTotals.downPayments)}
                    </span>
                    <span style={{ padding: '4px 10px', borderRadius: '8px', background: '#f5f3ff', color: '#5b21b6', fontWeight: 600 }}>
                      Finance Charges: {formatINR(customerPassbook.summary.categoryTotals.financeCharges)}
                    </span>
                    <span style={{ padding: '4px 10px', borderRadius: '8px', background: '#ecfdf5', color: '#047857', fontWeight: 600 }}>
                      EMIs Collected: {formatINR(customerPassbook.summary.categoryTotals.emiPaid)}
                    </span>
                    {customerPassbook.summary.categoryTotals.lateFees > 0 && (
                      <span style={{ padding: '4px 10px', borderRadius: '8px', background: '#fffbeb', color: '#b45309', fontWeight: 600 }}>
                        Late / Overdue Fees: {formatINR(customerPassbook.summary.categoryTotals.lateFees)}
                      </span>
                    )}
                    {customerPassbook.summary.categoryTotals.repairs > 0 && (
                      <span style={{ padding: '4px 10px', borderRadius: '8px', background: '#fff7ed', color: '#c2410c', fontWeight: 600 }}>
                        Workshop Bills: {formatINR(customerPassbook.summary.categoryTotals.repairs)}
                      </span>
                    )}
                    {customerPassbook.summary.categoryTotals.loans > 0 && (
                      <span style={{ padding: '4px 10px', borderRadius: '8px', background: '#faf5ff', color: '#7e22ce', fontWeight: 600 }}>
                        Cash / Refinance Loans: {formatINR(customerPassbook.summary.categoryTotals.loans)}
                      </span>
                    )}
                  </div>
                )}
              </div>

              {/* Linked Operational Deals Breakdown Cards (Sales, Finance Plans, Loans, Repairs) */}
              {(customerPassbook.deals?.sales?.length > 0 ||
                customerPassbook.deals?.financeAccounts?.length > 0 ||
                customerPassbook.deals?.loans?.length > 0 ||
                customerPassbook.deals?.repairs?.length > 0) && (
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: '14px', marginBottom: '16px' }}>
                  {/* Sales Cards */}
                  {(customerPassbook.deals?.sales || []).map((s) => (
                    <div key={s.saleId} style={{ background: '#fff', border: '1px solid #e2e8f0', borderRadius: '13px', padding: '14px' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
                        <span style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '12px', fontWeight: 700, color: '#4338ca' }}>
                          <Car size={15} /> VEHICLE PURCHASE · {s.invoiceNo || s.saleId}
                        </span>
                        <span style={{ fontSize: '11px', color: '#64748b' }}>{formatDate(s.saleDate)}</span>
                      </div>
                      <div style={{ fontWeight: 700, fontSize: '14px' }}>{s.vehicleName} ({s.registrationNo})</div>
                      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '12px', marginTop: '8px', color: '#475569' }}>
                        <span>Sale Price: <strong>{formatINR(s.sellingPrice)}</strong></span>
                        <span>Down Payment: <strong style={{ color: '#059669' }}>{formatINR(s.paidAmount)}</strong></span>
                        <span>Financed/Bal: <strong>{formatINR(s.balanceDue)}</strong></span>
                      </div>
                    </div>
                  ))}

                  {/* Finance Accounts Cards */}
                  {(customerPassbook.deals?.financeAccounts || []).map((f) => {
                    const paidEmis = (f.emiSchedule || []).filter((i) => i.status === 'Paid').length;
                    const nextDue = (f.emiSchedule || []).find((i) => i.status !== 'Paid');
                    return (
                      <div key={f.financeId} style={{ background: '#fff', border: '1px solid #ddd6fe', borderRadius: '13px', padding: '14px' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
                          <span style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '12px', fontWeight: 700, color: '#6d28d9' }}>
                            <Receipt size={15} /> FINANCE PLAN · {f.financeId}
                          </span>
                          <span style={{
                            fontSize: '11px', fontWeight: 700, padding: '2px 8px', borderRadius: '999px',
                            background: f.accountClosedStatus === 'Active' ? '#eef2ff' : '#ecfdf5',
                            color: f.accountClosedStatus === 'Active' ? '#4338ca' : '#047857'
                          }}>
                            {f.accountClosedStatus} · {paidEmis}/{f.totalEMI} EMIs
                          </span>
                        </div>
                        <div style={{ fontWeight: 700, fontSize: '14px' }}>{f.vehicleName} ({f.registrationNumber})</div>
                        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '6px', fontSize: '12px', marginTop: '8px', color: '#475569' }}>
                          <span>Net Principal: <strong>{formatINR(f.financeAmount)}</strong></span>
                          <span>Total Payable: <strong>{formatINR(f.totalPayable)}</strong></span>
                          <span>Total Paid: <strong style={{ color: '#059669' }}>{formatINR(f.totalPaid)}</strong></span>
                          <span>Plan Outstanding: <strong style={{ color: '#b91c1c' }}>{formatINR(f.outstandingAmount)}</strong></span>
                        </div>
                        <div style={{ fontSize: '11px', color: '#64748b', marginTop: '6px' }}>
                          Proc Fee: {formatINR(f.processingFee)} · Plan Interest: {formatINR(f.totalInterestAmount)} · Late/Overdue: {formatINR(f.overdueCharges)}
                          {nextDue ? ` · Next EMI Due: ${formatDate(nextDue.dueDate)}` : ''}
                        </div>
                      </div>
                    );
                  })}

                  {/* Standalone Loans */}
                  {(customerPassbook.deals?.loans || []).map((l) => (
                    <div key={l.loanId} style={{ background: '#fff', border: '1px solid #e9d5ff', borderRadius: '13px', padding: '14px' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
                        <span style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '12px', fontWeight: 700, color: '#7e22ce' }}>
                          <Banknote size={15} /> {l.loanType?.toUpperCase()} · {l.loanId}
                        </span>
                        <span style={{ fontSize: '11px', color: '#64748b' }}>{l.accountClosedStatus}</span>
                      </div>
                      <div style={{ fontWeight: 700, fontSize: '14px' }}>{l.vehicleName || 'Cash Loan'} ({l.registrationNumber})</div>
                      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '12px', marginTop: '8px', color: '#475569' }}>
                        <span>Payable: <strong>{formatINR(l.totalPayable)}</strong></span>
                        <span>Paid: <strong style={{ color: '#059669' }}>{formatINR(l.totalPaid)}</strong></span>
                        <span>Due: <strong style={{ color: '#b91c1c' }}>{formatINR(l.outstandingAmount)}</strong></span>
                      </div>
                    </div>
                  ))}

                  {/* Customer Workshop Repairs */}
                  {(customerPassbook.deals?.repairs || []).map((r) => (
                    <div key={r.repairId} style={{ background: '#fff', border: '1px solid #fed7aa', borderRadius: '13px', padding: '14px' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
                        <span style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '12px', fontWeight: 700, color: '#c2410c' }}>
                          <Wrench size={15} /> WORKSHOP BILL · {r.jobCardNumber || r.repairId}
                        </span>
                        <span style={{ fontSize: '11px', color: '#64748b' }}>{formatDate(r.repairDate)}</span>
                      </div>
                      <div style={{ fontWeight: 700, fontSize: '14px' }}>{r.registrationNumber} — {r.repairDescription}</div>
                      <div style={{ fontSize: '12px', marginTop: '6px', color: '#475569' }}>
                        Total Workshop Cost: <strong>{formatINR(r.totalRepairCost)}</strong>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {/* Chronological Customer Passbook Table */}
              <div style={{ background: '#fff', border: '1px solid #e2e8f0', borderRadius: '16px', overflow: 'hidden' }}>
                <div style={{ padding: '14px 18px', borderBottom: '1px solid #e2e8f0', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <div>
                    <h3 style={{ margin: 0, fontSize: '15px', fontWeight: 700 }}>Chronological Account Passbook</h3>
                    <span style={{ fontSize: '12px', color: '#64748b' }}>Oldest to newest with exact step-by-step running balance</span>
                  </div>
                  <span style={{ fontSize: '12px', fontWeight: 700, color: '#475569' }}>
                    {customerPassbook.entries?.length || 0} Transactions
                  </span>
                </div>

                <div style={{ overflowX: 'auto' }}>
                  <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '13px' }}>
                    <thead>
                      <tr style={{ background: '#f8fafc', borderBottom: '1px solid #e2e8f0', textAlign: 'left', color: '#475569', fontSize: '11px', textTransform: 'uppercase' }}>
                        <th style={{ padding: '11px 14px' }}>Date</th>
                        <th style={{ padding: '11px 14px' }}>Ref #</th>
                        <th style={{ padding: '11px 14px' }}>Vehicle</th>
                        <th style={{ padding: '11px 14px' }}>Category</th>
                        <th style={{ padding: '11px 14px' }}>Details / Particulars</th>
                        <th style={{ padding: '11px 14px', textAlign: 'right' }}>Debit (+ Owed)</th>
                        <th style={{ padding: '11px 14px', textAlign: 'right' }}>Credit (- Paid)</th>
                        <th style={{ padding: '11px 14px', textAlign: 'right' }}>Running Balance</th>
                        <th style={{ padding: '11px 14px' }}>Mode</th>
                      </tr>
                    </thead>
                    <tbody>
                      {(customerPassbook.summary?.openingBalance || 0) !== 0 && (
                        <tr style={{ background: '#f8fafc', borderBottom: '1px solid #e2e8f0', fontWeight: 700 }}>
                          <td style={{ padding: '11px 14px' }}>{fromDate ? formatDate(fromDate) : '—'}</td>
                          <td style={{ padding: '11px 14px', fontFamily: 'monospace' }}>OPENING</td>
                          <td style={{ padding: '11px 14px' }}>—</td>
                          <td style={{ padding: '11px 14px' }}>Opening Balance</td>
                          <td style={{ padding: '11px 14px', color: '#475569' }}>Balance brought forward prior to selected start date</td>
                          <td style={{ padding: '11px 14px', textAlign: 'right' }}>—</td>
                          <td style={{ padding: '11px 14px', textAlign: 'right' }}>—</td>
                          <td style={{ padding: '11px 14px', textAlign: 'right', color: customerPassbook.summary.openingBalance > 0 ? '#b91c1c' : '#047857' }}>
                            {formatINR(Math.abs(customerPassbook.summary.openingBalance))} {customerPassbook.summary.openingBalance > 0 ? 'Dr' : 'Cr'}
                          </td>
                          <td style={{ padding: '11px 14px' }}>—</td>
                        </tr>
                      )}

                      {(!customerPassbook.entries || customerPassbook.entries.length === 0) ? (
                        <tr>
                          <td colSpan={9} style={{ padding: '40px', textAlign: 'center', color: '#64748b' }}>
                            No transactions match the selected filters for this customer.
                          </td>
                        </tr>
                      ) : (
                        customerPassbook.entries.map((entry, idx) => {
                          const cat = getCatMeta(entry.category);
                          const bal = entry.periodRunningBalance ?? entry.runningBalance ?? 0;
                          return (
                            <tr key={entry._id || entry.ledgerId || idx} style={{ borderBottom: '1px solid #f1f5f9' }}>
                              <td style={{ padding: '11px 14px', whiteSpace: 'nowrap', color: '#334155' }}>{formatDate(entry.date)}</td>
                              <td style={{ padding: '11px 14px', fontFamily: 'monospace', fontSize: '12px', color: '#0f172a', whiteSpace: 'nowrap' }}>{entry.referenceNo}</td>
                              <td style={{ padding: '11px 14px', whiteSpace: 'nowrap' }}>
                                {entry.vehicleRegNo ? (
                                  <span style={{ fontSize: '11px', fontWeight: 700, padding: '2px 7px', borderRadius: '6px', background: '#f1f5f9', color: '#334155', fontFamily: 'monospace' }}>
                                    {entry.vehicleRegNo}
                                  </span>
                                ) : '—'}
                              </td>
                              <td style={{ padding: '11px 14px', whiteSpace: 'nowrap' }}>
                                <span style={{ fontSize: '11px', fontWeight: 700, padding: '3px 8px', borderRadius: '999px', background: cat.bg, color: cat.color }}>
                                  {cat.label}
                                </span>
                              </td>
                              <td style={{ padding: '11px 14px', color: '#334155', maxWidth: '380px' }}>{entry.notes || '—'}</td>
                              <td style={{ padding: '11px 14px', textAlign: 'right', fontWeight: 700, color: '#b91c1c', whiteSpace: 'nowrap' }}>
                                {entry.debitAmount > 0 ? formatINR(entry.debitAmount) : '—'}
                              </td>
                              <td style={{ padding: '11px 14px', textAlign: 'right', fontWeight: 700, color: '#047857', whiteSpace: 'nowrap' }}>
                                {entry.creditAmount > 0 ? formatINR(entry.creditAmount) : '—'}
                              </td>
                              <td style={{ padding: '11px 14px', textAlign: 'right', fontWeight: 800, whiteSpace: 'nowrap', color: bal > 0 ? '#b91c1c' : (bal < 0 ? '#0284c7' : '#059669') }}>
                                {formatINR(Math.abs(bal))} {bal > 0 ? 'Dr' : (bal < 0 ? 'Cr' : 'Nil')}
                              </td>
                              <td style={{ padding: '11px 14px', color: '#64748b', fontSize: '12px', whiteSpace: 'nowrap' }}>{entry.paymentMode || 'Cash'}</td>
                            </tr>
                          );
                        })
                      )}
                    </tbody>
                    {customerPassbook.entries && customerPassbook.entries.length > 0 && (
                      <tfoot>
                        <tr style={{ background: '#f8fafc', borderTop: '2px solid #cbd5e1', fontWeight: 800 }}>
                          <td colSpan={5} style={{ padding: '12px 14px', textAlign: 'right' }}>Period Totals & Closing Balance:</td>
                          <td style={{ padding: '12px 14px', textAlign: 'right', color: '#b91c1c' }}>{formatINR(customerPassbook.summary?.totalDebits || 0)}</td>
                          <td style={{ padding: '12px 14px', textAlign: 'right', color: '#047857' }}>{formatINR(customerPassbook.summary?.totalCredits || 0)}</td>
                          <td style={{ padding: '12px 14px', textAlign: 'right', color: '#0f172a' }}>
                            {formatINR(Math.abs(customerPassbook.summary?.netClosingBalance || 0))}{' '}
                            {customerPassbook.summary?.netClosingBalance > 0 ? 'Dr' : (customerPassbook.summary?.netClosingBalance < 0 ? 'Cr' : 'Nil')}
                          </td>
                          <td />
                        </tr>
                      </tfoot>
                    )}
                  </table>
                </div>
              </div>
            </>
          )}
        </div>
      ) : (
        /* OVERVIEW MODE: Tab 1 (Customer Khata Summary) & Tab 2 (All Transactions) */
        <div>
          {/* View Tabs */}
          <div style={{ display: 'flex', gap: '8px', marginBottom: '14px' }}>
            <button
              onClick={() => setActiveTab('summary')}
              style={{
                display: 'flex', alignItems: 'center', gap: '7px',
                padding: '9px 16px', borderRadius: '10px', fontSize: '13px', fontWeight: 700, cursor: 'pointer',
                border: activeTab === 'summary' ? '1px solid #0f172a' : '1px solid #cbd5e1',
                background: activeTab === 'summary' ? '#0f172a' : '#fff',
                color: activeTab === 'summary' ? '#fff' : '#334155'
              }}
            >
              <Users size={15} />
              <span>Customer Khata Summary ({customerSummaries.length})</span>
            </button>

            <button
              onClick={() => setActiveTab('transactions')}
              style={{
                display: 'flex', alignItems: 'center', gap: '7px',
                padding: '9px 16px', borderRadius: '10px', fontSize: '13px', fontWeight: 700, cursor: 'pointer',
                border: activeTab === 'transactions' ? '1px solid #0f172a' : '1px solid #cbd5e1',
                background: activeTab === 'transactions' ? '#0f172a' : '#fff',
                color: activeTab === 'transactions' ? '#fff' : '#334155'
              }}
            >
              <FileText size={15} />
              <span>All Transactions Passbook ({entries.length})</span>
            </button>
          </div>

          {activeTab === 'summary' ? (
            <div style={{ background: '#fff', border: '1px solid #e2e8f0', borderRadius: '16px', overflow: 'hidden' }}>
              <div style={{ padding: '14px 18px', borderBottom: '1px solid #e2e8f0', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <div>
                  <h3 style={{ margin: 0, fontSize: '15px', fontWeight: 700 }}>Customer-Wise Account Khata</h3>
                  <span style={{ fontSize: '12px', color: '#64748b' }}>Click any customer row or "View 360° Passbook" to see full A-to-Z vehicle, finance, EMI & payment history</span>
                </div>
              </div>

              <div style={{ overflowX: 'auto' }}>
                <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '13px' }}>
                  <thead>
                    <tr style={{ background: '#f8fafc', borderBottom: '1px solid #e2e8f0', textAlign: 'left', color: '#475569', fontSize: '11px', textTransform: 'uppercase' }}>
                      <th style={{ padding: '12px 14px' }}>Customer & Contact</th>
                      <th style={{ padding: '12px 14px' }}>Vehicle(s)</th>
                      <th style={{ padding: '12px 14px' }}>A-to-Z Summary</th>
                      <th style={{ padding: '12px 14px', textAlign: 'right' }}>Total Billed (Dr)</th>
                      <th style={{ padding: '12px 14px', textAlign: 'right' }}>Total Paid (Cr)</th>
                      <th style={{ padding: '12px 14px', textAlign: 'right' }}>Net Balance</th>
                      <th style={{ padding: '12px 14px' }}>Last Activity</th>
                      <th style={{ padding: '12px 14px', textAlign: 'right' }}>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {loading ? (
                      <tr><td colSpan={8} style={{ padding: '40px', textAlign: 'center', color: '#64748b' }}>Loading Khata summary...</td></tr>
                    ) : customerSummaries.length === 0 ? (
                      <tr><td colSpan={8} style={{ padding: '40px', textAlign: 'center', color: '#64748b' }}>No customer accounts found matching filters. Click "Sync All Records" above to rebuild from Sales & Finance.</td></tr>
                    ) : (
                      customerSummaries.map((c) => (
                        <tr
                          key={c.customerId}
                          onClick={() => setSelectedCustomerId(c.customerId)}
                          style={{ borderBottom: '1px solid #f1f5f9', cursor: 'pointer' }}
                        >
                          <td style={{ padding: '12px 14px' }}>
                            <div style={{ fontWeight: 700, color: '#0f172a', fontSize: '14px' }}>{c.customerName}</div>
                            <div style={{ fontSize: '11px', color: '#64748b', marginTop: '2px' }}>
                              {c.customerPhone && c.customerPhone !== '0000000000' ? c.customerPhone : 'No phone'} · <span style={{ fontFamily: 'monospace' }}>{c.customerId}</span>
                            </div>
                          </td>
                          <td style={{ padding: '12px 14px' }}>
                            {c.vehicles?.length > 0 ? (
                              <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                                {c.vehicles.map((v) => (
                                  <div key={v.regNo}>
                                    <span style={{ fontSize: '11px', fontWeight: 700, padding: '2px 7px', borderRadius: '6px', background: '#f1f5f9', color: '#0f172a', fontFamily: 'monospace' }}>
                                      {v.regNo}
                                    </span>
                                    {v.name && <div style={{ fontSize: '11px', color: '#64748b', marginTop: '2px' }}>{v.name}</div>}
                                  </div>
                                ))}
                              </div>
                            ) : '—'}
                          </td>
                          <td style={{ padding: '12px 14px', fontSize: '12px', color: '#475569' }}>
                            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '5px' }}>
                              {c.vehicleSalesTotal > 0 && <span style={{ padding: '2px 7px', borderRadius: '6px', background: '#eef2ff', color: '#3730a3' }}>Sale: {formatINR(c.vehicleSalesTotal)}</span>}
                              {c.financeChargesTotal > 0 && <span style={{ padding: '2px 7px', borderRadius: '6px', background: '#f5f3ff', color: '#5b21b6' }}>Fin. Chg: {formatINR(c.financeChargesTotal)}</span>}
                              {c.lateFeesTotal > 0 && <span style={{ padding: '2px 7px', borderRadius: '6px', background: '#fffbeb', color: '#b45309' }}>Late: {formatINR(c.lateFeesTotal)}</span>}
                              {c.emiProgress && <span style={{ padding: '2px 7px', borderRadius: '6px', background: '#ecfdf5', color: '#065f46', fontWeight: 600 }}>{c.emiProgress}</span>}
                            </div>
                          </td>
                          <td style={{ padding: '12px 14px', textAlign: 'right', fontWeight: 700, color: '#b91c1c', whiteSpace: 'nowrap' }}>
                            {formatINR(c.totalDebits)}
                          </td>
                          <td style={{ padding: '12px 14px', textAlign: 'right', fontWeight: 700, color: '#047857', whiteSpace: 'nowrap' }}>
                            {formatINR(c.totalCredits)}
                          </td>
                          <td style={{ padding: '12px 14px', textAlign: 'right', whiteSpace: 'nowrap' }}>
                            {c.netBalance > 0 ? (
                              <span style={{ fontWeight: 800, fontSize: '14px', color: '#b91c1c' }}>{formatINR(c.netBalance)} Dr</span>
                            ) : c.netBalance < 0 ? (
                              <span style={{ fontWeight: 800, fontSize: '14px', color: '#0284c7' }}>{formatINR(Math.abs(c.netBalance))} Cr</span>
                            ) : (
                              <span style={{ fontSize: '12px', fontWeight: 700, padding: '3px 9px', borderRadius: '999px', background: '#ecfdf5', color: '#047857' }}>Settled</span>
                            )}
                          </td>
                          <td style={{ padding: '12px 14px', fontSize: '12px', color: '#475569' }}>
                            <div>{formatDate(c.lastTransactionDate)}</div>
                            <div style={{ fontSize: '11px', color: '#64748b' }}>{c.transactionCount} txns</div>
                          </td>
                          <td style={{ padding: '12px 14px', textAlign: 'right', whiteSpace: 'nowrap' }} onClick={(e) => e.stopPropagation()}>
                            <div style={{ display: 'inline-flex', gap: '6px' }}>
                              <button
                                onClick={() => setSelectedCustomerId(c.customerId)}
                                style={{
                                  display: 'inline-flex', alignItems: 'center', gap: '4px',
                                  padding: '6px 10px', borderRadius: '8px', border: 'none',
                                  background: '#0f172a', color: '#fff', fontSize: '12px', fontWeight: 600, cursor: 'pointer'
                                }}
                              >
                                <span>Passbook</span>
                                <ChevronRight size={13} />
                              </button>
                              <button
                                onClick={() => handleShareWhatsApp(c)}
                                title="Send WhatsApp Balance Summary"
                                style={{
                                  padding: '6px 8px', borderRadius: '8px', border: '1px solid #bbf7d0',
                                  background: '#f0fdf4', color: '#15803d', cursor: 'pointer'
                                }}
                              >
                                <MessageCircle size={14} />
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
          ) : (
            /* ALL TRANSACTIONS REGISTER */
            <div style={{ background: '#fff', border: '1px solid #e2e8f0', borderRadius: '16px', overflow: 'hidden' }}>
              <div style={{ overflowX: 'auto' }}>
                <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '13px' }}>
                  <thead>
                    <tr style={{ background: '#f8fafc', borderBottom: '1px solid #e2e8f0', textAlign: 'left', color: '#475569', fontSize: '11px', textTransform: 'uppercase' }}>
                      <th style={{ padding: '11px 14px' }}>Date</th>
                      <th style={{ padding: '11px 14px' }}>Ref #</th>
                      <th style={{ padding: '11px 14px' }}>Customer</th>
                      <th style={{ padding: '11px 14px' }}>Vehicle</th>
                      <th style={{ padding: '11px 14px' }}>Category</th>
                      <th style={{ padding: '11px 14px' }}>Details / Notes</th>
                      <th style={{ padding: '11px 14px', textAlign: 'right' }}>Debit (Dr)</th>
                      <th style={{ padding: '11px 14px', textAlign: 'right' }}>Credit (Cr)</th>
                      <th style={{ padding: '11px 14px', textAlign: 'right' }}>Running Bal</th>
                      <th style={{ padding: '11px 14px' }}>Mode</th>
                    </tr>
                  </thead>
                  <tbody>
                    {loading ? (
                      <tr><td colSpan={10} style={{ padding: '40px', textAlign: 'center', color: '#64748b' }}>Loading transactions...</td></tr>
                    ) : entries.length === 0 ? (
                      <tr><td colSpan={10} style={{ padding: '40px', textAlign: 'center', color: '#64748b' }}>No transactions match the selected filters.</td></tr>
                    ) : (
                      entries.map((entry, idx) => {
                        const cat = getCatMeta(entry.category);
                        const bal = Number(entry.runningBalance || 0);
                        return (
                          <tr key={entry._id || entry.ledgerId || idx} style={{ borderBottom: '1px solid #f1f5f9' }}>
                            <td style={{ padding: '11px 14px', whiteSpace: 'nowrap' }}>{formatDate(entry.date)}</td>
                            <td style={{ padding: '11px 14px', fontFamily: 'monospace', fontSize: '12px', whiteSpace: 'nowrap' }}>{entry.referenceNo}</td>
                            <td style={{ padding: '11px 14px' }}>
                              <button
                                onClick={() => setSelectedCustomerId(entry.customerId)}
                                style={{
                                  background: 'none', border: 'none', padding: 0, cursor: 'pointer',
                                  fontWeight: 700, color: '#2563eb', textAlign: 'left', fontSize: '13px'
                                }}
                              >
                                {entry.customerName}
                              </button>
                              <div style={{ fontSize: '11px', color: '#64748b' }}>{entry.customerPhone || entry.customerId}</div>
                            </td>
                            <td style={{ padding: '11px 14px', whiteSpace: 'nowrap' }}>
                              {entry.vehicleRegNo ? (
                                <span style={{ fontSize: '11px', fontWeight: 700, padding: '2px 7px', borderRadius: '6px', background: '#f1f5f9', fontFamily: 'monospace' }}>
                                  {entry.vehicleRegNo}
                                </span>
                              ) : '—'}
                            </td>
                            <td style={{ padding: '11px 14px', whiteSpace: 'nowrap' }}>
                              <span style={{ fontSize: '11px', fontWeight: 700, padding: '3px 8px', borderRadius: '999px', background: cat.bg, color: cat.color }}>
                                {cat.label}
                              </span>
                            </td>
                            <td style={{ padding: '11px 14px', color: '#334155', maxWidth: '340px' }}>{entry.notes || '—'}</td>
                            <td style={{ padding: '11px 14px', textAlign: 'right', fontWeight: 700, color: '#b91c1c', whiteSpace: 'nowrap' }}>
                              {entry.debitAmount > 0 ? formatINR(entry.debitAmount) : '—'}
                            </td>
                            <td style={{ padding: '11px 14px', textAlign: 'right', fontWeight: 700, color: '#047857', whiteSpace: 'nowrap' }}>
                              {entry.creditAmount > 0 ? formatINR(entry.creditAmount) : '—'}
                            </td>
                            <td style={{ padding: '11px 14px', textAlign: 'right', fontWeight: 800, whiteSpace: 'nowrap', color: bal > 0 ? '#b91c1c' : '#047857' }}>
                              {formatINR(Math.abs(bal))} {bal > 0 ? 'Dr' : (bal < 0 ? 'Cr' : 'Nil')}
                            </td>
                            <td style={{ padding: '11px 14px', color: '#64748b', fontSize: '12px', whiteSpace: 'nowrap' }}>{entry.paymentMode || 'Cash'}</td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Post Manual Ledger Entry Modal */}
      {showEntryModal && (
        <div
          style={{
            position: 'fixed', inset: 0, background: 'rgba(15, 23, 42, 0.55)',
            display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 9999, padding: '16px'
          }}
        >
          <div style={{ background: '#fff', borderRadius: '16px', width: '100%', maxWidth: '520px', padding: '22px', boxShadow: '0 20px 50px rgba(0,0,0,0.2)' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
              <h3 style={{ margin: 0, fontSize: '17px', fontWeight: 800 }}>Post Manual Ledger Entry</h3>
              <button onClick={() => setShowEntryModal(false)} style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#64748b' }}>
                <X size={20} />
              </button>
            </div>

            <form onSubmit={handleCreateEntry} style={{ display: 'grid', gap: '12px' }}>
              <div>
                <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, marginBottom: '4px' }}>Customer *</label>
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
                  style={{ width: '100%', padding: '9px 10px', borderRadius: '9px', border: '1px solid #cbd5e1', fontSize: '13px' }}
                >
                  <option value="">Select Customer...</option>
                  {customerDropdownOptions.map((c) => (
                    <option key={c.customerId} value={c.customerId}>
                      {c.name} {c.phone ? `(${c.phone})` : ''}
                    </option>
                  ))}
                </select>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                <div>
                  <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, marginBottom: '4px' }}>Transaction Date *</label>
                  <input
                    type="date"
                    required
                    value={entryForm.date}
                    onChange={(e) => setEntryForm((prev) => ({ ...prev, date: e.target.value }))}
                    style={{ width: '100%', padding: '9px 10px', borderRadius: '9px', border: '1px solid #cbd5e1', fontSize: '13px', boxSizing: 'border-box' }}
                  />
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, marginBottom: '4px' }}>Entry Type *</label>
                  <select
                    value={entryForm.transactionType}
                    onChange={(e) => setEntryForm((prev) => ({ ...prev, transactionType: e.target.value }))}
                    style={{ width: '100%', padding: '9px 10px', borderRadius: '9px', border: '1px solid #cbd5e1', fontSize: '13px' }}
                  >
                    <option value="CREDIT">Credit (- Reduces Due / Payment)</option>
                    <option value="DEBIT">Debit (+ Increases Due / Charge)</option>
                  </select>
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                <div>
                  <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, marginBottom: '4px' }}>Category</label>
                  <select
                    value={entryForm.category}
                    onChange={(e) => setEntryForm((prev) => ({ ...prev, category: e.target.value }))}
                    style={{ width: '100%', padding: '9px 10px', borderRadius: '9px', border: '1px solid #cbd5e1', fontSize: '13px' }}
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
                  <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, marginBottom: '4px' }}>Amount (₹) *</label>
                  <input
                    type="number"
                    min="1"
                    required
                    value={entryForm.amount}
                    onChange={(e) => setEntryForm((prev) => ({ ...prev, amount: e.target.value }))}
                    placeholder="e.g. 5000"
                    style={{ width: '100%', padding: '9px 10px', borderRadius: '9px', border: '1px solid #cbd5e1', fontSize: '13px', boxSizing: 'border-box' }}
                  />
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                <div>
                  <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, marginBottom: '4px' }}>Vehicle Reg No (Optional)</label>
                  <input
                    type="text"
                    value={entryForm.vehicleRegNo}
                    onChange={(e) => setEntryForm((prev) => ({ ...prev, vehicleRegNo: e.target.value.toUpperCase() }))}
                    placeholder="e.g. CG-04-..."
                    style={{ width: '100%', padding: '9px 10px', borderRadius: '9px', border: '1px solid #cbd5e1', fontSize: '13px', boxSizing: 'border-box' }}
                  />
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, marginBottom: '4px' }}>Payment Mode</label>
                  <select
                    value={entryForm.paymentMode}
                    onChange={(e) => setEntryForm((prev) => ({ ...prev, paymentMode: e.target.value }))}
                    style={{ width: '100%', padding: '9px 10px', borderRadius: '9px', border: '1px solid #cbd5e1', fontSize: '13px' }}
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
                <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, marginBottom: '4px' }}>Reference / Receipt # (Optional)</label>
                <input
                  type="text"
                  value={entryForm.referenceNo}
                  onChange={(e) => setEntryForm((prev) => ({ ...prev, referenceNo: e.target.value }))}
                  placeholder="Auto-generated if left blank"
                  style={{ width: '100%', padding: '9px 10px', borderRadius: '9px', border: '1px solid #cbd5e1', fontSize: '13px', boxSizing: 'border-box' }}
                />
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, marginBottom: '4px' }}>Notes / Particulars *</label>
                <textarea
                  rows={2}
                  required
                  value={entryForm.notes}
                  onChange={(e) => setEntryForm((prev) => ({ ...prev, notes: e.target.value }))}
                  placeholder="Describe this payment or charge..."
                  style={{ width: '100%', padding: '9px 10px', borderRadius: '9px', border: '1px solid #cbd5e1', fontSize: '13px', boxSizing: 'border-box' }}
                />
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', marginTop: '6px' }}>
                <button
                  type="button"
                  onClick={() => setShowEntryModal(false)}
                  style={{ padding: '9px 16px', borderRadius: '9px', border: '1px solid #cbd5e1', background: '#fff', fontWeight: 600, cursor: 'pointer' }}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingEntry}
                  style={{ padding: '9px 18px', borderRadius: '9px', border: 'none', background: '#0f172a', color: '#fff', fontWeight: 700, cursor: 'pointer' }}
                >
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
