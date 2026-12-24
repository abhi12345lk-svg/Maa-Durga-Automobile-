import React, { useState, useEffect, useCallback } from 'react';
import {
  History, Search, Download, RefreshCw, Clock, User, Car, ShoppingBag,
  Receipt, Wrench, Package, Landmark, Building, CheckCircle2, AlertTriangle,
  Info, Calendar, ArrowRight, SlidersHorizontal, BookOpen, Wallet,
  Database, Lock, Shield, X, Printer
} from 'lucide-react';
import { api } from '../api';

const toIsoDate = (d) => {
  const dt = new Date(d);
  if (Number.isNaN(dt.getTime())) return '';
  return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`;
};

const HIDDEN_TECHNICAL_KEYS = new Set([
  'req', '_id', '__v', 'collections', 'before', 'after',
  'gracePolicyMigrated', 'formulaConfigured', 'emiSchedule',
  'overdueInterestLog', 'manualOverdueLog', 'installmentDateUpdate',
  'recalculateTerms', 'days', 'deletedCount', 'insertedCount', 'manualPreserved'
]);

const FIELD_LABELS = {
  showroomName: 'Showroom Name',
  dealershipName: 'Dealership Name',
  gstin: 'GSTIN Number',
  gstNumber: 'GSTIN Number',
  phone: 'Mobile Number',
  contactPhone: 'Mobile Number',
  address: 'Showroom Address',
  defaultGraceDays: 'Grace Period',
  defaultLateFeePerMonth: 'Late Fee / Month',
  graceDays: 'Grace Period',
  lateFeePerMonth: 'Late Fee / Month',
  amount: 'Amount',
  loanAmount: 'Cash Given',
  financeAmount: 'Financed Amount',
  processingFee: 'Processing Fee',
  totalPayable: 'Total Payable',
  emiAmount: 'Monthly EMI',
  tenure: 'Tenure',
  paymentMode: 'Payment Mode',
  disbursementMode: 'Handover Mode',
  category: 'Category',
  role: 'Staff Role',
  isActive: 'Account Status',
  direction: 'Entry Type',
  vehicleRegNo: 'Vehicle No',
  registrationNumber: 'Vehicle No',
  receiptNo: 'Receipt #'
};

const formatLabel = (key) => FIELD_LABELS[key] || key.replace(/([A-Z])/g, ' $1').replace(/^./, s => s.toUpperCase());

const formatValue = (key, val) => {
  if (val === undefined || val === null || val === '') return 'Blank';
  if (typeof val === 'boolean') return val ? 'Active' : 'Inactive';
  if (typeof val === 'object') return '';
  const k = key.toLowerCase();
  if (k.includes('grace')) return `${val} days`;
  if (typeof val === 'number' && (k.includes('amount') || k.includes('fee') || k.includes('payable') || k.includes('price'))) {
    return `₹${Number(val).toLocaleString('en-IN')}`;
  }
  return String(val);
};

export default function ActivityLogs() {
  const [logs, setLogs] = useState([]);
  const [actorsList, setActorsList] = useState([]);
  const [loading, setLoading] = useState(true);
  const [stats, setStats] = useState({
    totalLogs: 0,
    todayCount: 0,
    deleteCount: 0,
    paymentsCount: 0
  });

  // Clean business filters only
  const [search, setSearch] = useState('');
  const [moduleFilter, setModuleFilter] = useState('ALL');
  const [actionFilter, setActionFilter] = useState('ALL');
  const [actorFilter, setActorFilter] = useState('ALL');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [datePreset, setDatePreset] = useState('ALL');
  const [viewMode, setViewMode] = useState('table');
  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalCount, setTotalCount] = useState(0);

  const [selectedLog, setSelectedLog] = useState(null);
  const [toastMsg, setToastMsg] = useState('');

  const showToast = (msg) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(''), 3500);
  };

  const buildParams = useCallback((page = 1) => {
    const params = { page, limit: 40 };
    if (search.trim()) params.search = search.trim();
    if (moduleFilter !== 'ALL') params.module = moduleFilter;
    if (actionFilter !== 'ALL') params.action = actionFilter;
    if (actorFilter !== 'ALL') params.performedBy = actorFilter;
    if (startDate) params.startDate = startDate;
    if (endDate) params.endDate = endDate;
    return params;
  }, [search, moduleFilter, actionFilter, actorFilter, startDate, endDate]);

  const fetchLogs = useCallback(async (page = 1) => {
    try {
      setLoading(true);
      const res = await api.getActivityLogs(buildParams(page));
      if (res && res.data) {
        setLogs(res.data);
        setTotalPages(res.pages || 1);
        setTotalCount(res.total || 0);
        setCurrentPage(res.page || 1);
        if (res.stats) setStats(res.stats);
        if (res.actorsList) setActorsList(res.actorsList);
      } else if (Array.isArray(res)) {
        setLogs(res);
        setTotalCount(res.length);
      }
    } catch (err) {
      console.error('Failed to load activity logs:', err);
    } finally {
      setLoading(false);
    }
  }, [buildParams]);

  useEffect(() => {
    fetchLogs(1);
  }, [fetchLogs]);

  const applyDatePreset = (preset) => {
    setDatePreset(preset);
    const now = new Date();
    if (preset === 'ALL') {
      setStartDate('');
      setEndDate('');
    } else if (preset === 'TODAY') {
      const iso = toIsoDate(now);
      setStartDate(iso);
      setEndDate(iso);
    } else if (preset === 'YESTERDAY') {
      const y = new Date(now);
      y.setDate(y.getDate() - 1);
      const iso = toIsoDate(y);
      setStartDate(iso);
      setEndDate(iso);
    } else if (preset === 'LAST_7') {
      const p = new Date(now);
      p.setDate(p.getDate() - 7);
      setStartDate(toIsoDate(p));
      setEndDate(toIsoDate(now));
    } else if (preset === 'THIS_MONTH') {
      setStartDate(toIsoDate(new Date(now.getFullYear(), now.getMonth(), 1)));
      setEndDate(toIsoDate(now));
    }
  };

  const handleClearFilters = () => {
    setSearch('');
    setModuleFilter('ALL');
    setActionFilter('ALL');
    setActorFilter('ALL');
    setStartDate('');
    setEndDate('');
    setDatePreset('ALL');
  };

  const handleExportCSV = async () => {
    try {
      const params = buildParams(1);
      delete params.page;
      delete params.limit;
      const csvText = await api.downloadActivityLogsCSV(params);
      const blob = new Blob([csvText], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `Showroom_Activity_Log_${toIsoDate(new Date())}.csv`;
      link.click();
      URL.revokeObjectURL(url);
      showToast('Activity log exported to CSV.');
    } catch (err) {
      showToast(err.message || 'Export failed.');
    }
  };

  const handlePrintLog = () => {
    const w = window.open('', '_blank', 'width=980,height=740');
    if (!w) return;
    w.document.write(`
      <html>
        <head>
          <title>Maa Durga Auto - Activity History</title>
          <style>
            body { font-family: Arial, sans-serif; color: #0f172a; margin: 24px; font-size: 11px; }
            .hdr { display:flex; justify-content:space-between; border-bottom:2px solid #0f172a; padding-bottom:10px; margin-bottom:14px; }
            table { width:100%; border-collapse:collapse; }
            th { background:#0f172a; color:#fff; padding:7px 6px; text-align:left; font-size:10px; text-transform:uppercase; }
            td { border-bottom:1px solid #e2e8f0; padding:6px; vertical-align:top; }
          </style>
        </head>
        <body>
          <div class="hdr">
            <div><h2 style="margin:0;">MAA DURGA AUTO · ACTIVITY REGISTER</h2><p style="margin:3px 0 0;color:#475569;">Staff Actions, Payments, Edits &amp; Logins</p></div>
            <div style="text-align:right;"><div><strong>Printed:</strong> ${new Date().toLocaleString('en-IN')}</div><div><strong>Entries Shown:</strong> ${logs.length}</div></div>
          </div>
          <table>
            <thead><tr><th>Date &amp; Time</th><th>Section</th><th>Activity</th><th>Details</th><th>Vehicle / Ref</th><th>Staff Member</th></tr></thead>
            <tbody>
              ${logs.map(l => `
                <tr>
                  <td>${formatTimestamp(l.timestamp)}</td>
                  <td>${getModuleBadge(l.module).label}</td>
                  <td>${getActionBadge(l.action).label}</td>
                  <td>${l.description}</td>
                  <td>${l.entityId || '—'}</td>
                  <td>${l.performedBy || 'Admin'}</td>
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

  const getModuleBadge = (mod) => {
    switch (mod) {
      case 'PURCHASES': return { label: 'Purchases', bg: 'bg-blue-50 text-blue-700 border-blue-200', icon: ShoppingBag };
      case 'SALES': return { label: 'Sales & Deals', bg: 'bg-emerald-50 text-emerald-700 border-emerald-200', icon: Receipt };
      case 'VEHICLES': return { label: 'Vehicle Stock', bg: 'bg-indigo-50 text-indigo-700 border-indigo-200', icon: Car };
      case 'REPAIRS': return { label: 'Workshop', bg: 'bg-amber-50 text-amber-700 border-amber-200', icon: Wrench };
      case 'PARTS': return { label: 'Spare Parts', bg: 'bg-teal-50 text-teal-700 border-teal-200', icon: Package };
      case 'FINANCE': return { label: 'Finance & EMI', bg: 'bg-purple-50 text-purple-700 border-purple-200', icon: Landmark };
      case 'LOANS': return { label: 'Cash Loans', bg: 'bg-violet-50 text-violet-700 border-violet-200', icon: Building };
      case 'LEDGER': return { label: 'Customer Ledger', bg: 'bg-sky-50 text-sky-700 border-sky-200', icon: BookOpen };
      case 'PAYMENTS': return { label: 'Cashbook', bg: 'bg-green-50 text-green-700 border-green-200', icon: Wallet };
      case 'TRANSFERS': return { label: 'Transfers', bg: 'bg-orange-50 text-orange-700 border-orange-200', icon: ArrowRight };
      case 'RTO': return { label: 'RTO Work', bg: 'bg-cyan-50 text-cyan-700 border-cyan-200', icon: CheckCircle2 };
      case 'STAFF': return { label: 'Staff Accounts', bg: 'bg-fuchsia-50 text-fuchsia-700 border-fuchsia-200', icon: User };
      case 'AUTH': return { label: 'Login Activity', bg: 'bg-slate-100 text-slate-800 border-slate-300', icon: Lock };
      case 'SECURITY': return { label: 'Security', bg: 'bg-rose-50 text-rose-700 border-rose-200', icon: Shield };
      case 'BACKUP':
      case 'DATABASE': return { label: 'Backup & Restore', bg: 'bg-indigo-50 text-indigo-800 border-indigo-200', icon: Database };
      case 'SETTINGS': return { label: 'Settings', bg: 'bg-rose-50 text-rose-700 border-rose-200', icon: SlidersHorizontal };
      default: return { label: mod || 'Showroom', bg: 'bg-slate-100 text-slate-700 border-slate-200', icon: Info };
    }
  };

  const getActionBadge = (action) => {
    switch (action) {
      case 'CREATE': return { label: 'New Entry', bg: 'bg-emerald-50 text-emerald-700 border-emerald-200' };
      case 'PAYMENT': return { label: 'Payment', bg: 'bg-green-50 text-green-700 border-green-200' };
      case 'UPDATE': return { label: 'Edited', bg: 'bg-blue-50 text-blue-700 border-blue-200' };
      case 'DELETE': return { label: 'Deleted', bg: 'bg-rose-50 text-rose-700 border-rose-200' };
      case 'STATUS_CHANGE': return { label: 'Status Updated', bg: 'bg-purple-50 text-purple-700 border-purple-200' };
      case 'SETTINGS_CHANGE': return { label: 'Settings Updated', bg: 'bg-amber-50 text-amber-700 border-amber-200' };
      case 'LOGIN': return { label: 'Signed In', bg: 'bg-indigo-50 text-indigo-700 border-indigo-200' };
      case 'RESTORE': return { label: 'Restored', bg: 'bg-amber-50 text-amber-800 border-amber-200' };
      default: return { label: action || 'Activity', bg: 'bg-slate-100 text-slate-700 border-slate-200' };
    }
  };

  const formatTimestamp = (dateStr) => {
    if (!dateStr) return 'N/A';
    return new Date(dateStr).toLocaleString('en-IN', {
      day: '2-digit', month: 'short', year: 'numeric',
      hour: '2-digit', minute: '2-digit', hour12: true
    });
  };

  const getRelativeTime = (dateStr) => {
    if (!dateStr) return '';
    const diffSec = Math.floor((Date.now() - new Date(dateStr).getTime()) / 1000);
    if (diffSec < 60) return 'Just now';
    const m = Math.floor(diffSec / 60);
    if (m < 60) return `${m}m ago`;
    const h = Math.floor(m / 60);
    if (h < 24) return `${h}h ago`;
    return `${Math.floor(h / 24)}d ago`;
  };

  return (
    <div className="space-y-6">
      {toastMsg && (
        <div className="fixed top-5 right-6 z-50 flex items-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 shadow-lg text-xs font-bold">
          <CheckCircle2 size={15} />
          <span>{toastMsg}</span>
        </div>
      )}

      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 border-b border-[#e6e5e1] pb-5">
        <div>
          <div className="flex items-center gap-2.5 flex-wrap">
            <h1 className="text-2xl sm:text-3xl font-bold text-[#141413] tracking-tight">
              Showroom Activity &amp; History
            </h1>
            <span className="px-2 py-0.5 text-[0.75rem] font-bold bg-[#f0efe9] text-[#55534e] rounded border border-[#e0dfd8]">
              Security &amp; Records
            </span>
          </div>
          <p className="text-[0.875rem] font-medium text-[#4b5563] mt-1">
            Complete record of showroom sales, payments, edits, staff logins &amp; deleted entries.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => fetchLogs(currentPage)}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-[#141413] bg-white border border-[#e6e5e1] hover:bg-[#fbfbfa] rounded-xl shadow-xs"
          >
            <RefreshCw size={14} className={loading ? 'animate-spin text-blue-600' : ''} />
            <span>Refresh</span>
          </button>

          <button
            onClick={handlePrintLog}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-[#141413] bg-white border border-[#e6e5e1] hover:bg-[#fbfbfa] rounded-xl shadow-xs"
          >
            <Printer size={14} /> Print
          </button>

          <button
            onClick={handleExportCSV}
            className="inline-flex items-center gap-1.5 bg-[#141413] hover:bg-[#2b2a27] text-white px-4 py-2 rounded-xl text-xs font-bold tracking-wide shadow-xs"
          >
            <Download size={14} /> Export CSV
          </button>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
        <div className="settings-card panel-card p-5 rounded-2xl shadow-xs border">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-[#374151] uppercase tracking-wider">Total Activities</span>
            <span className="p-2 rounded-xl bg-blue-50 text-[#1d4ed8] border border-blue-200"><History size={18} /></span>
          </div>
          <div className="text-2xl sm:text-3xl font-black text-[#1d4ed8] mt-2 num-tabular">{stats.totalLogs.toLocaleString('en-IN')}</div>
          <div className="text-xs font-semibold text-[#4b5563] mt-1">All recorded showroom actions</div>
        </div>

        <div className="settings-card panel-card p-5 rounded-2xl shadow-xs border">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-[#374151] uppercase tracking-wider">Today&apos;s Activity</span>
            <span className="p-2 rounded-xl bg-emerald-50 text-[#15803d] border border-emerald-200"><Clock size={18} /></span>
          </div>
          <div className="text-2xl sm:text-3xl font-black text-[#15803d] mt-2 num-tabular">{stats.todayCount}</div>
          <div className="text-xs font-semibold text-[#4b5563] mt-1">Actions performed today</div>
        </div>

        <div className="settings-card panel-card p-5 rounded-2xl shadow-xs border">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-[#374151] uppercase tracking-wider">Payments &amp; Sales</span>
            <span className="p-2 rounded-xl bg-purple-50 text-[#7e22ce] border border-purple-200"><Receipt size={18} /></span>
          </div>
          <div className="text-2xl sm:text-3xl font-black text-[#7e22ce] mt-2 num-tabular">{stats.paymentsCount}</div>
          <div className="text-xs font-semibold text-[#4b5563] mt-1">Receipts, EMIs &amp; sales deals</div>
        </div>

        <div className="settings-card panel-card p-5 rounded-2xl shadow-xs border">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-[#374151] uppercase tracking-wider">Deleted Entries</span>
            <span className="p-2 rounded-xl bg-rose-50 text-[#c81e1e] border border-rose-200"><AlertTriangle size={18} /></span>
          </div>
          <div className="text-2xl sm:text-3xl font-black text-[#c81e1e] mt-2 num-tabular">{stats.deleteCount}</div>
          <div className="text-xs font-semibold text-[#4b5563] mt-1">Removed or reversed records</div>
        </div>
      </div>

      {/* Filters Bar */}
      <form onSubmit={(e) => { e.preventDefault(); fetchLogs(1); }} className="settings-card panel-card rounded-2xl p-4 sm:p-5 shadow-xs border flex flex-col gap-3">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-2.5">
          <div className="relative lg:col-span-2">
            <Search size={14} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              placeholder="Search customer, vehicle no, invoice, receipt, or staff..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full pl-9 pr-3 py-2 text-xs bg-[#f6f6f4] border border-[#e5e4de] rounded-xl outline-none focus:border-blue-500"
            />
          </div>

          <select value={moduleFilter} onChange={(e) => setModuleFilter(e.target.value)} className="text-xs bg-[#f6f6f4] border border-[#e5e4de] rounded-xl px-3 py-2 font-semibold">
            <option value="ALL">All Sections</option>
            <option value="SALES">Sales &amp; Deals</option>
            <option value="PURCHASES">Purchases</option>
            <option value="FINANCE">Finance &amp; EMI</option>
            <option value="LOANS">Cash Loans</option>
            <option value="LEDGER">Customer Ledger</option>
            <option value="PAYMENTS">Cashbook &amp; Expenses</option>
            <option value="REPAIRS">Workshop</option>
            <option value="RTO">RTO Work</option>
            <option value="TRANSFERS">Transfers</option>
            <option value="SETTINGS">Showroom Settings</option>
            <option value="STAFF">Staff Accounts</option>
            <option value="AUTH">Login Activity</option>
            <option value="BACKUP">Backups</option>
          </select>

          <select value={actionFilter} onChange={(e) => setActionFilter(e.target.value)} className="text-xs bg-[#f6f6f4] border border-[#e5e4de] rounded-xl px-3 py-2 font-semibold">
            <option value="ALL">All Activities</option>
            <option value="PAYMENT">Payment / Receipt</option>
            <option value="CREATE">New Entry</option>
            <option value="UPDATE">Edited / Updated</option>
            <option value="DELETE">Deleted</option>
            <option value="SETTINGS_CHANGE">Settings Changed</option>
            <option value="LOGIN">Staff Sign In</option>
          </select>

          <select value={actorFilter} onChange={(e) => setActorFilter(e.target.value)} className="text-xs bg-[#f6f6f4] border border-[#e5e4de] rounded-xl px-3 py-2 font-semibold">
            <option value="ALL">All Staff Members</option>
            {actorsList.map(a => <option key={a} value={a}>{a}</option>)}
          </select>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 text-xs pt-2 border-t border-slate-100">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1 font-bold text-slate-600"><Calendar size={13} /> Date:</span>
            <input type="date" value={startDate} onChange={(e) => { setStartDate(e.target.value); setDatePreset('CUSTOM'); }} className="bg-[#f6f6f4] border rounded-lg px-2.5 py-1 text-xs" />
            <span className="text-slate-400">to</span>
            <input type="date" value={endDate} onChange={(e) => { setEndDate(e.target.value); setDatePreset('CUSTOM'); }} className="bg-[#f6f6f4] border rounded-lg px-2.5 py-1 text-xs" />
            {[
              { id: 'ALL', label: 'All Time' },
              { id: 'TODAY', label: 'Today' },
              { id: 'YESTERDAY', label: 'Yesterday' },
              { id: 'LAST_7', label: 'Last 7 Days' },
              { id: 'THIS_MONTH', label: 'This Month' }
            ].map(p => (
              <button
                key={p.id}
                type="button"
                onClick={() => applyDatePreset(p.id)}
                className={`px-2.5 py-1 rounded-md text-[0.7rem] font-semibold border ${
                  datePreset === p.id ? 'bg-[#141413] text-white border-[#141413]' : 'bg-[#f6f6f4] text-slate-600 border-[#e5e4de]'
                }`}
              >
                {p.label}
              </button>
            ))}
            {(startDate || endDate || search || moduleFilter !== 'ALL' || actionFilter !== 'ALL' || actorFilter !== 'ALL') && (
              <button type="button" onClick={handleClearFilters} className="text-xs text-rose-600 hover:underline font-semibold ml-1">
                Reset
              </button>
            )}
          </div>

          <div className="flex items-center gap-3">
            <span className="text-xs text-slate-500 font-medium">Showing {logs.length} of {totalCount} records</span>
            <div className="flex bg-[#f0efe9] p-0.5 rounded-xl border border-[#e0dfd8]">
              <button type="button" onClick={() => setViewMode('table')} className={`px-3 py-1 text-xs font-bold rounded-lg ${viewMode === 'table' ? 'bg-white text-[#141413] shadow-xs' : 'text-[#7a7872]'}`}>Table</button>
              <button type="button" onClick={() => setViewMode('timeline')} className={`px-3 py-1 text-xs font-bold rounded-lg ${viewMode === 'timeline' ? 'bg-white text-[#141413] shadow-xs' : 'text-[#7a7872]'}`}>Timeline</button>
            </div>
          </div>
        </div>
      </form>

      {/* Main Content */}
      {loading ? (
        <div className="settings-card panel-card rounded-2xl p-12 text-center text-slate-400 border">
          <RefreshCw size={24} className="animate-spin text-blue-600 mx-auto mb-2" />
          <span className="text-xs font-semibold">Loading activity history...</span>
        </div>
      ) : logs.length === 0 ? (
        <div className="settings-card panel-card rounded-2xl p-12 text-center text-slate-400 border">
          <History size={34} className="mx-auto mb-2 text-slate-300" />
          <h3 className="text-sm font-bold text-slate-700">No Activity Records Found</h3>
          <p className="text-xs text-slate-500 mt-1">Try clearing filters or selecting a wider date range.</p>
        </div>
      ) : viewMode === 'table' ? (
        <div className="settings-card panel-card rounded-2xl shadow-xs border overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 uppercase font-bold tracking-wider text-[0.68rem]">
                  <th className="py-3 px-4">Date &amp; Time</th>
                  <th className="py-3 px-3">Section</th>
                  <th className="py-3 px-3">Activity</th>
                  <th className="py-3 px-4">What Happened</th>
                  <th className="py-3 px-3">Vehicle / Ref #</th>
                  <th className="py-3 px-3 text-right">Staff Member</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {logs.map((log) => {
                  const modBadge = getModuleBadge(log.module);
                  const actBadge = getActionBadge(log.action);
                  const Icon = modBadge.icon;
                  return (
                    <tr
                      key={log._id || log.logId}
                      onClick={() => setSelectedLog(log)}
                      className="hover:bg-slate-50/90 transition-colors cursor-pointer"
                    >
                      <td className="py-3 px-4 whitespace-nowrap">
                        <div className="font-bold text-slate-900">{formatTimestamp(log.timestamp)}</div>
                        <div className="text-[0.65rem] text-blue-600 font-semibold mt-0.5">{getRelativeTime(log.timestamp)}</div>
                      </td>
                      <td className="py-3 px-3 whitespace-nowrap">
                        <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[0.72rem] font-bold border ${modBadge.bg}`}>
                          <Icon size={12} /> <span>{modBadge.label}</span>
                        </span>
                      </td>
                      <td className="py-3 px-3 whitespace-nowrap">
                        <span className={`px-2.5 py-0.5 rounded text-[0.68rem] font-bold border ${actBadge.bg}`}>{actBadge.label}</span>
                      </td>
                      <td className="py-3 px-4 max-w-lg"><div className="font-medium text-slate-800">{log.description}</div></td>
                      <td className="py-3 px-3 whitespace-nowrap">
                        {log.entityId ? <span className="vehicle-plate-badge text-[0.7rem]">{log.entityId}</span> : <span className="text-slate-400">—</span>}
                      </td>
                      <td className="py-3 px-3 text-right whitespace-nowrap">
                        <div className="font-bold text-slate-800">{log.performedBy || 'Admin'}</div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <div className="settings-card panel-card rounded-2xl p-6 shadow-xs border">
          <div className="relative pl-7 border-l-2 border-slate-200 space-y-4">
            {logs.map((log) => {
              const modBadge = getModuleBadge(log.module);
              const actBadge = getActionBadge(log.action);
              const Icon = modBadge.icon;
              return (
                <div key={log._id || log.logId} onClick={() => setSelectedLog(log)} className="relative cursor-pointer">
                  <div className={`absolute -left-[39px] top-1.5 w-7 h-7 rounded-full flex items-center justify-center border-2 border-white shadow-xs ${modBadge.bg}`}>
                    <Icon size={13} />
                  </div>
                  <div className="bg-slate-50/90 hover:bg-slate-100 p-4 rounded-xl border border-slate-200/80 transition-all">
                    <div className="flex flex-wrap justify-between items-center gap-2 mb-1.5">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className={`px-2 py-0.5 rounded text-[0.68rem] font-bold border ${actBadge.bg}`}>{actBadge.label}</span>
                        <span className={`px-2 py-0.5 rounded-md text-[0.7rem] font-bold border ${modBadge.bg}`}>{modBadge.label}</span>
                        {log.entityId && <span className="vehicle-plate-badge text-[0.68rem]">{log.entityId}</span>}
                      </div>
                      <span className="text-xs text-slate-500">{formatTimestamp(log.timestamp)} ({getRelativeTime(log.timestamp)})</span>
                    </div>
                    <p className="text-xs font-semibold text-slate-800">{log.description}</p>
                    <div className="text-[0.7rem] text-slate-500 mt-1.5 flex items-center gap-1.5">
                      <User size={12} /> <span>By <strong>{log.performedBy || 'Admin'}</strong></span>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex items-center justify-between px-4 py-3 bg-white border border-slate-200 rounded-xl text-xs">
          <span>Page <strong>{currentPage}</strong> of <strong>{totalPages}</strong> ({totalCount} records)</span>
          <div className="flex gap-2">
            <button onClick={() => fetchLogs(currentPage - 1)} disabled={currentPage <= 1} className="px-3 py-1.5 font-bold rounded-lg border disabled:opacity-40">&larr; Previous</button>
            <button onClick={() => fetchLogs(currentPage + 1)} disabled={currentPage >= totalPages} className="px-3 py-1.5 font-bold rounded-lg border disabled:opacity-40">Next &rarr;</button>
          </div>
        </div>
      )}

      {/* MODAL: CLEAN ACTIVITY DETAILS (NO DEVELOPER CODE) */}
      {selectedLog && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="bg-white rounded-2xl border border-slate-200 w-full max-w-lg p-5 shadow-2xl space-y-4 text-xs">
            <div className="flex justify-between items-center border-b pb-3">
              <div>
                <h3 className="font-bold text-sm text-slate-900">Activity Details</h3>
                <p className="text-[0.7rem] text-slate-500">{formatTimestamp(selectedLog.timestamp)}</p>
              </div>
              <button onClick={() => setSelectedLog(null)} className="p-1 rounded hover:bg-slate-100"><X size={18} /></button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 bg-slate-50 p-3 rounded-xl border">
              <div><span className="text-slate-500 block">Section</span><strong>{getModuleBadge(selectedLog.module).label}</strong></div>
              <div><span className="text-slate-500 block">Activity Type</span><strong>{getActionBadge(selectedLog.action).label}</strong></div>
              <div><span className="text-slate-500 block">Staff Member</span><strong>{selectedLog.performedBy || 'Admin'}</strong></div>
              <div><span className="text-slate-500 block">Vehicle / Ref #</span><strong>{selectedLog.entityId || '—'}</strong></div>
            </div>

            <div>
              <span className="text-slate-500 font-bold uppercase text-[0.65rem] block mb-1">Summary</span>
              <div className="p-3 rounded-xl bg-white border font-medium text-slate-800 leading-relaxed">{selectedLog.description}</div>
            </div>

            {selectedLog.metadata && Object.keys(selectedLog.metadata).length > 0 && (() => {
              const meta = selectedLog.metadata;
              if (meta.before && meta.after) {
                const keys = Array.from(new Set([...Object.keys(meta.before), ...Object.keys(meta.after)]));
                const changed = keys.filter(k => !HIDDEN_TECHNICAL_KEYS.has(k) && String(meta.before[k] ?? '') !== String(meta.after[k] ?? ''));
                if (changed.length === 0) return null;
                return (
                  <div>
                    <span className="text-slate-500 font-bold uppercase text-[0.65rem] block mb-1.5">What Changed</span>
                    <div className="overflow-x-auto rounded-xl border border-slate-200">
                      <table className="w-full text-left text-xs border-collapse">
                        <thead>
                          <tr className="bg-slate-50 border-b text-[0.66rem] uppercase text-slate-500">
                            <th className="py-2 px-3">Field</th>
                            <th className="py-2 px-3">Previous</th>
                            <th className="py-2 px-3">Updated To</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y">
                          {changed.map(k => (
                            <tr key={k}>
                              <td className="py-2 px-3 font-semibold text-slate-800">{formatLabel(k)}</td>
                              <td className="py-2 px-3 text-rose-700 line-through">{formatValue(k, meta.before[k])}</td>
                              <td className="py-2 px-3 font-bold text-emerald-700">{formatValue(k, meta.after[k])}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                );
              }

              const displayPairs = Object.entries(meta)
                .filter(([k, v]) => !HIDDEN_TECHNICAL_KEYS.has(k) && v !== undefined && v !== null && v !== '' && typeof v !== 'object')
                .slice(0, 6);

              if (displayPairs.length === 0) return null;

              return (
                <div>
                  <span className="text-slate-500 font-bold uppercase text-[0.65rem] block mb-1.5">Extra Details</span>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 bg-slate-50 p-3 rounded-xl border">
                    {displayPairs.map(([k, v]) => (
                      <div key={k}>
                        <span className="text-[0.65rem] text-slate-500 block">{formatLabel(k)}</span>
                        <strong className="text-slate-800">{formatValue(k, v)}</strong>
                      </div>
                    ))}
                  </div>
                </div>
              );
            })()}

            <div className="flex justify-end pt-2 border-t">
              <button onClick={() => setSelectedLog(null)} className="px-4 py-2 bg-[#141413] text-white font-bold rounded-lg">Close</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
