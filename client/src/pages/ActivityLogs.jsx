import React, { useState, useEffect, useMemo } from 'react';
import { 
  History, Search, Filter, Download, RefreshCw, Shield, 
  Clock, User, Car, ShoppingBag, Receipt, Wrench, Package, 
  Landmark, Building, CheckCircle2, AlertTriangle, AlertCircle, 
  Info, Eye, Calendar, ArrowRight, Check, Trash2, SlidersHorizontal
} from 'lucide-react';
import { api } from '../api';
import { canClearAuditLogs } from '../utils/permissions';

export default function ActivityLogs({ currentUser }) {
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [stats, setStats] = useState({
    totalLogs: 0,
    todayCount: 0,
    deleteCount: 0,
    paymentsCount: 0
  });

  // Filters
  const [search, setSearch] = useState('');
  const [moduleFilter, setModuleFilter] = useState('ALL');
  const [actionFilter, setActionFilter] = useState('ALL');
  const [severityFilter, setSeverityFilter] = useState('ALL');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [viewMode, setViewMode] = useState('table'); // 'table' | 'timeline'
  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalCount, setTotalCount] = useState(0);

  const fetchLogs = async (page = 1) => {
    try {
      setLoading(true);
      const params = {
        page,
        limit: 40
      };
      if (search.trim()) params.search = search.trim();
      if (moduleFilter !== 'ALL') params.module = moduleFilter;
      if (actionFilter !== 'ALL') params.action = actionFilter;
      if (severityFilter !== 'ALL') params.severity = severityFilter;
      if (startDate) params.startDate = startDate;
      if (endDate) params.endDate = endDate;

      const res = await api.getActivityLogs(params);
      if (res && res.data) {
        setLogs(res.data);
        setTotalPages(res.pages || 1);
        setTotalCount(res.total || 0);
        setCurrentPage(res.page || 1);
        if (res.stats) setStats(res.stats);
      } else if (Array.isArray(res)) {
        setLogs(res);
        setTotalCount(res.length);
      }
    } catch (err) {
      console.error('Failed to load activity logs:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchLogs(1);
  }, [moduleFilter, actionFilter, severityFilter, startDate, endDate]);

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    fetchLogs(1);
  };

  const handleClearFilters = () => {
    setSearch('');
    setModuleFilter('ALL');
    setActionFilter('ALL');
    setSeverityFilter('ALL');
    setStartDate('');
    setEndDate('');
  };

  const handleExportCSV = () => {
    const params = {};
    if (search.trim()) params.search = search.trim();
    if (moduleFilter !== 'ALL') params.module = moduleFilter;
    if (actionFilter !== 'ALL') params.action = actionFilter;
    if (startDate) params.startDate = startDate;
    if (endDate) params.endDate = endDate;

    const exportUrl = api.exportActivityLogsCSVUrl(params);
    const link = document.createElement('a');
    link.href = exportUrl;
    link.download = `MDA_Audit_Logs_${Date.now()}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const getModuleBadge = (mod) => {
    switch (mod) {
      case 'PURCHASES':
        return { label: 'Purchases', bg: 'bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 border-blue-200 dark:border-blue-900/50', icon: ShoppingBag };
      case 'SALES':
        return { label: 'Sales & Deals', bg: 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-900/50', icon: Receipt };
      case 'VEHICLES':
        return { label: 'Fleet Stock', bg: 'bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 border-indigo-200 dark:border-indigo-900/50', icon: Car };
      case 'REPAIRS':
        return { label: 'Workshop', bg: 'bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 border-amber-200 dark:border-amber-900/50', icon: Wrench };
      case 'PARTS':
        return { label: 'Auto Parts', bg: 'bg-teal-50 dark:bg-teal-950/60 text-teal-700 dark:text-teal-300 border-teal-200 dark:border-teal-900/50', icon: Package };
      case 'FINANCE':
        return { label: 'Finance', bg: 'bg-purple-50 dark:bg-purple-950/60 text-purple-700 dark:text-purple-300 border-purple-200 dark:border-purple-900/50', icon: Landmark };
      case 'LOANS':
        return { label: 'Refinance', bg: 'bg-violet-50 dark:bg-violet-950/60 text-violet-700 dark:text-violet-300 border-violet-200 dark:border-violet-900/50', icon: Building };
      case 'TRANSFERS':
        return { label: 'Transfers', bg: 'bg-orange-50 dark:bg-orange-950/60 text-orange-700 dark:text-orange-300 border-orange-200 dark:border-orange-900/50', icon: ArrowRight };
      case 'RTO':
        return { label: 'RTO Desk', bg: 'bg-cyan-50 dark:bg-cyan-950/60 text-cyan-700 dark:text-cyan-300 border-cyan-200 dark:border-cyan-900/50', icon: CheckCircle2 };
      case 'SETTINGS':
        return { label: 'Settings', bg: 'bg-rose-50 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 border-rose-200 dark:border-rose-900/50', icon: SlidersHorizontal };
      default:
        return { label: mod || 'General', bg: 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700', icon: Info };
    }
  };

  const getActionBadge = (action) => {
    switch (action) {
      case 'CREATE':
        return { label: 'CREATE', bg: 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400 border-emerald-200 dark:border-emerald-800' };
      case 'PAYMENT':
        return { label: 'PAYMENT', bg: 'bg-green-50 dark:bg-green-950/60 text-green-700 dark:text-green-300 border-green-200 dark:border-green-800' };
      case 'UPDATE':
        return { label: 'UPDATE', bg: 'bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-400 border-blue-200 dark:border-blue-800' };
      case 'DELETE':
        return { label: 'DELETE', bg: 'bg-rose-50 dark:bg-rose-950/60 text-rose-700 dark:text-rose-400 border-rose-200 dark:border-rose-800' };
      case 'STATUS_CHANGE':
        return { label: 'STATUS', bg: 'bg-purple-50 dark:bg-purple-950/60 text-purple-700 dark:text-purple-400 border-purple-200 dark:border-purple-800' };
      case 'SETTINGS_CHANGE':
        return { label: 'CONFIG', bg: 'bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-400 border-amber-200 dark:border-amber-800' };
      case 'LOGIN':
        return { label: 'LOGIN', bg: 'bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-400 border-indigo-200 dark:border-indigo-800' };
      default:
        return { label: action || 'ACTION', bg: 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700' };
    }
  };

  const formatTimestamp = (dateStr) => {
    if (!dateStr) return 'N/A';
    const d = new Date(dateStr);
    return d.toLocaleString('en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: true
    });
  };

  const getRelativeTime = (dateStr) => {
    if (!dateStr) return '';
    const now = new Date();
    const past = new Date(dateStr);
    const diffMs = now - past;
    const diffSec = Math.floor(diffMs / 1000);
    const diffMin = Math.floor(diffSec / 60);
    const diffHours = Math.floor(diffMin / 60);
    const diffDays = Math.floor(diffHours / 24);

    if (diffDays > 0) return `${diffDays}d ago`;
    if (diffHours > 0) return `${diffHours}h ago`;
    if (diffMin > 0) return `${diffMin}m ago`;
    return 'Just now';
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-[#e6e5e1] dark:border-slate-800 pb-5">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-2xl sm:text-3xl font-bold text-[#141413] dark:text-white tracking-tight">
              System Activity Logs &amp; Audit Trail
            </h1>
            <span className="px-2 py-0.5 text-[0.75rem] font-bold bg-[#f0efe9] dark:bg-slate-800 text-[#55534e] dark:text-slate-300 rounded border border-[#e0dfd8] dark:border-slate-700">
              Compliance &amp; Security
            </span>
          </div>
          <p className="text-[0.875rem] font-medium text-[#4b5563] dark:text-slate-400 mt-1">
            Real-time system audit trail &amp; user activity history.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => fetchLogs(currentPage)}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-[#141413] dark:text-slate-200 bg-white dark:bg-slate-800 border border-[#e6e5e1] dark:border-slate-700 hover:bg-[#fbfbfa] dark:hover:bg-slate-700/60 rounded-xl transition-all shadow-xs"
            title="Refresh Activity Logs"
          >
            <RefreshCw size={14} className={loading ? 'animate-spin text-blue-600' : ''} />
            <span>Refresh</span>
          </button>
          <button
            onClick={handleExportCSV}
            className="inline-flex items-center gap-1.5 bg-[#141413] dark:bg-blue-600 hover:bg-[#2b2a27] dark:hover:bg-blue-700 text-white px-4 py-2 rounded-xl text-xs font-bold tracking-wide transition-all shadow-xs"
          >
            <Download size={14} />
            <span>Export CSV</span>
          </button>
        </div>
      </div>

      {/* KPI Stats Counters */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5 sm:gap-6">
        <div className="settings-card panel-card p-5 sm:p-6 rounded-2xl shadow-xs border">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-[#374151] dark:text-slate-300 uppercase tracking-wider">Total Audit Logs</span>
            <span className="p-2 rounded-xl bg-blue-50 dark:bg-blue-950/60 text-[#1d4ed8] dark:text-blue-400 border border-blue-200 dark:border-blue-900/40">
              <History size={18} />
            </span>
          </div>
          <div className="text-2xl sm:text-3xl font-black text-[#1d4ed8] dark:text-blue-400 mt-2 block num-tabular">
            {stats.totalLogs.toLocaleString('en-IN')}
          </div>
          <div className="text-xs font-semibold text-[#4b5563] dark:text-slate-400 mt-1">
            Permanent showroom history
          </div>
        </div>

        <div className="settings-card panel-card p-5 sm:p-6 rounded-2xl shadow-xs border">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-[#374151] dark:text-slate-300 uppercase tracking-wider">Today's Activities</span>
            <span className="p-2 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 text-[#15803d] dark:text-emerald-400 border border-emerald-200 dark:border-emerald-900/40">
              <Clock size={18} />
            </span>
          </div>
          <div className="text-2xl sm:text-3xl font-black text-[#15803d] dark:text-emerald-400 mt-2 block num-tabular">
            {stats.todayCount}
          </div>
          <div className="text-xs font-semibold text-[#4b5563] dark:text-slate-400 mt-1">
            Logged in current calendar day
          </div>
        </div>

        <div className="settings-card panel-card p-5 sm:p-6 rounded-2xl shadow-xs border">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-[#374151] dark:text-slate-300 uppercase tracking-wider">Financial &amp; Deals</span>
            <span className="p-2 rounded-xl bg-purple-50 dark:bg-purple-950/60 text-[#7e22ce] dark:text-purple-400 border border-purple-200 dark:border-purple-900/40">
              <Receipt size={18} />
            </span>
          </div>
          <div className="text-2xl sm:text-3xl font-black text-[#7e22ce] dark:text-purple-400 mt-2 block num-tabular">
            {stats.paymentsCount}
          </div>
          <div className="text-xs font-semibold text-[#4b5563] dark:text-slate-400 mt-1">
            Sales, vouchers &amp; EMI collections
          </div>
        </div>

        <div className="settings-card panel-card p-5 sm:p-6 rounded-2xl shadow-xs border">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-[#374151] dark:text-slate-300 uppercase tracking-wider">System Deletions</span>
            <span className="p-2 rounded-xl bg-rose-50 dark:bg-rose-950/60 text-[#c81e1e] dark:text-rose-400 border border-rose-200 dark:border-rose-900/40">
              <AlertTriangle size={18} />
            </span>
          </div>
          <div className="text-2xl sm:text-3xl font-black text-[#c81e1e] dark:text-rose-400 mt-2 block num-tabular">
            {stats.deleteCount}
          </div>
          <div className="text-xs font-semibold text-[#4b5563] dark:text-slate-400 mt-1">
            Tracked record cancellations
          </div>
        </div>
      </div>

      {/* Control & Search Bar */}
      <form onSubmit={handleSearchSubmit} className="settings-card panel-card rounded-2xl p-4 sm:p-5 shadow-xs border flex flex-col gap-4">
        <div className="flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-3">
          {/* Search Box */}
          <div className="relative flex-1">
            <Search size={14} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              placeholder="Search by action, operator, car plate (e.g. CG-04-KZ-5678), invoice #, or description..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full pl-9 pr-3.5 py-2 text-xs bg-[#f6f6f4] dark:bg-slate-800 border border-[#e5e4de] dark:border-slate-700 rounded-xl outline-none focus:border-blue-500 text-slate-900 dark:text-white"
            />
          </div>

          {/* Module Filter Dropdown */}
          <select
            value={moduleFilter}
            onChange={(e) => setModuleFilter(e.target.value)}
            className="text-xs bg-[#f6f6f4] dark:bg-slate-800 border border-[#e5e4de] dark:border-slate-700 rounded-xl px-3 py-2 outline-none text-slate-800 dark:text-slate-200 font-semibold"
          >
            <option value="ALL">All Modules (Entire ERP)</option>
            <option value="PURCHASES">Purchases</option>
            <option value="SALES">Sales &amp; Deals</option>
            <option value="VEHICLES">Fleet Stock</option>
            <option value="REPAIRS">Workshop Repairs</option>
            <option value="PARTS">Auto Spares</option>
            <option value="TRANSFERS">Ownership Transfers</option>
            <option value="RTO">RTO Legal Desk</option>
            <option value="FINANCE">Finance Book</option>
            <option value="LOANS">Refinance &amp; Cash Loans</option>
            <option value="LEDGER">Customer Ledger</option>
            <option value="PAYMENTS">Cashbook &amp; Payouts</option>
            <option value="SETTINGS">Showroom Settings</option>
            <option value="BACKUP">Database Backups &amp; Security</option>
            <option value="AUTH">User Authentication</option>
          </select>

          {/* Action Filter Dropdown */}
          <select
            value={actionFilter}
            onChange={(e) => setActionFilter(e.target.value)}
            className="text-xs bg-[#f6f6f4] dark:bg-slate-800 border border-[#e5e4de] dark:border-slate-700 rounded-xl px-3 py-2 outline-none text-slate-800 dark:text-slate-200 font-semibold"
          >
            <option value="ALL">All Action Types</option>
            <option value="CREATE">CREATE (Inward, Jobs, Accounts)</option>
            <option value="PAYMENT">PAYMENT (Sales &amp; Collections)</option>
            <option value="UPDATE">UPDATE (Costing, Notes, Edits)</option>
            <option value="STATUS_CHANGE">STATUS (RTO, Transfers, Seizure)</option>
            <option value="SETTINGS_CHANGE">CONFIG (GST, Bank, Profile)</option>
            <option value="DELETE">DELETE (Pruned Records)</option>
            <option value="LOGIN">LOGIN (System Access)</option>
          </select>

          {/* View Mode Toggle */}
          <div className="flex bg-[#f0efe9] dark:bg-slate-800 p-0.5 rounded-xl border border-[#e0dfd8] dark:border-slate-700 shrink-0">
            <button
              type="button"
              onClick={() => setViewMode('table')}
              className={`px-3 py-1.5 text-xs font-bold rounded-lg transition-all ${
                viewMode === 'table' ? 'bg-white dark:bg-slate-700 text-[#141413] dark:text-white shadow-xs' : 'text-[#7a7872] dark:text-slate-400'
              }`}
            >
              Table View
            </button>
            <button
              type="button"
              onClick={() => setViewMode('timeline')}
              className={`px-3 py-1.5 text-xs font-bold rounded-lg transition-all ${
                viewMode === 'timeline' ? 'bg-white dark:bg-slate-700 text-[#141413] dark:text-white shadow-xs' : 'text-[#7a7872] dark:text-slate-400'
              }`}
            >
              Timeline Feed
            </button>
          </div>
        </div>

        {/* Date Filter Row */}
        <div className="flex flex-wrap items-center justify-between gap-3 text-xs pt-1 border-t border-slate-100 dark:border-slate-800">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider text-[0.7rem]">Date Filter:</span>
            <input
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="bg-[#f6f6f4] dark:bg-slate-800 border border-[#e5e4de] dark:border-slate-700 rounded-lg px-2.5 py-1 text-xs text-slate-800 dark:text-slate-200 outline-none"
            />
            <span className="text-slate-400 text-xs">to</span>
            <input
              type="date"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              className="bg-[#f6f6f4] dark:bg-slate-800 border border-[#e5e4de] dark:border-slate-700 rounded-lg px-2.5 py-1 text-xs text-slate-800 dark:text-slate-200 outline-none"
            />
            {(startDate || endDate || search || moduleFilter !== 'ALL' || actionFilter !== 'ALL') && (
              <button
                type="button"
                onClick={handleClearFilters}
                className="text-xs text-rose-600 dark:text-rose-400 hover:underline font-semibold ml-2"
              >
                Reset Filters
              </button>
            )}
          </div>

          <div className="text-xs text-slate-500 dark:text-slate-400 font-medium">
            Showing {logs.length} of {totalCount} total audit entries
          </div>
        </div>
      </form>

      {/* SECTION BANNER: Showroom Audit Trail Register */}
      <div className="flex items-center justify-between px-4 py-3 bg-slate-100/80 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700/60 rounded-xl shadow-2xs">
        <div className="flex items-center gap-2.5">
          <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse"></span>
          <h2 className="text-[0.82rem] font-bold text-slate-900 dark:text-slate-100 uppercase tracking-wider">
            Showroom Audit Trail &amp; Transaction Register
          </h2>
          <span className="text-xs font-semibold px-2 py-0.5 rounded-md bg-slate-200/80 dark:bg-slate-700/80 text-slate-800 dark:text-slate-200">
            {totalCount} Logged Events
          </span>
        </div>
        <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
          Immutable Dealership Audit Trail
        </div>
      </div>

      {/* Main Content: Table or Timeline */}
      {loading ? (
        <div className="settings-card panel-card rounded-2xl p-12 text-center text-slate-400 dark:text-slate-500 border">
          <div className="flex flex-col items-center justify-center gap-3">
            <RefreshCw size={24} className="animate-spin text-blue-600 dark:text-blue-400" />
            <span className="text-xs font-semibold">Loading real-time audit logs from MongoDB Atlas...</span>
          </div>
        </div>
      ) : logs.length === 0 ? (
        <div className="settings-card panel-card rounded-2xl p-12 text-center text-slate-400 dark:text-slate-500 border">
          <History size={36} className="mx-auto mb-2 text-slate-300 dark:text-slate-600" />
          <h3 className="text-sm font-bold text-slate-700 dark:text-slate-300">No Activity Logs Found</h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Try adjusting your search query, action filter, or date range.
          </p>
        </div>
      ) : viewMode === 'table' ? (
        /* TABLE VIEW */
        <div className="settings-card panel-card rounded-2xl shadow-xs border overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-50 dark:bg-slate-800/80 border-b border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 uppercase font-bold tracking-wider text-[0.68rem]">
                  <th className="py-3 px-4">Timestamp &amp; Ref</th>
                  <th className="py-3 px-3.5">Module</th>
                  <th className="py-3 px-3.5">Action</th>
                  <th className="py-3 px-4">Activity Description</th>
                  <th className="py-3 px-3.5">Entity / Plate</th>
                  <th className="py-3 px-3.5">Operator</th>
                  <th className="py-3 px-3 text-right">Origin IP</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {logs.map((log) => {
                  const modBadge = getModuleBadge(log.module);
                  const actBadge = getActionBadge(log.action);
                  const Icon = modBadge.icon;

                  return (
                    <tr key={log._id || log.logId} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors">
                      <td className="py-3.5 px-4">
                        <div className="font-bold text-slate-900 dark:text-slate-100 whitespace-nowrap">
                          {formatTimestamp(log.timestamp)}
                        </div>
                        <div className="flex items-center gap-1.5 mt-0.5">
                          <span className="font-mono text-[0.65rem] text-slate-400 dark:text-slate-500">
                            {log.logId}
                          </span>
                          <span className="text-[0.65rem] text-blue-600 dark:text-blue-400 font-semibold">
                            • {getRelativeTime(log.timestamp)}
                          </span>
                        </div>
                      </td>

                      <td className="py-3.5 px-3.5">
                        <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[0.72rem] font-bold border ${modBadge.bg}`}>
                          <Icon size={12} />
                          <span>{modBadge.label}</span>
                        </span>
                      </td>

                      <td className="py-3.5 px-3.5">
                        <span className={`inline-block px-2.5 py-0.5 rounded text-[0.68rem] font-black tracking-wider uppercase border ${actBadge.bg}`}>
                          {actBadge.label}
                        </span>
                      </td>

                      <td className="py-3.5 px-4 max-w-md">
                        <div className="font-medium text-slate-800 dark:text-slate-200 leading-relaxed">
                          {log.description}
                        </div>
                      </td>

                      <td className="py-3.5 px-3.5">
                        {log.entityId ? (
                          <span className="vehicle-plate-badge text-[0.72rem]">
                            {log.entityId}
                          </span>
                        ) : (
                          <span className="text-slate-400 text-xs">—</span>
                        )}
                      </td>

                      <td className="py-3.5 px-3.5">
                        <div className="flex items-center gap-2">
                          <div className="w-6 h-6 rounded-full bg-slate-200 dark:bg-slate-700 flex items-center justify-center font-bold text-[0.65rem] text-slate-700 dark:text-slate-200 shrink-0">
                            {(log.performedBy || 'AD').substring(0, 2).toUpperCase()}
                          </div>
                          <div>
                            <div className="font-bold text-slate-800 dark:text-slate-200 leading-tight">
                              {log.performedBy || 'Admin'}
                            </div>
                            <div className="text-[0.65rem] text-slate-400 uppercase font-semibold">
                              {log.userRole || 'ADMIN'}
                            </div>
                          </div>
                        </div>
                      </td>

                      <td className="py-3.5 px-3 text-right">
                        <span className="font-mono text-[0.68rem] text-slate-500 dark:text-slate-400 bg-slate-100 dark:bg-slate-800 px-2 py-0.5 rounded">
                          {log.ipAddress || 'Local'}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        /* TIMELINE FEED VIEW */
        <div className="settings-card panel-card rounded-2xl p-6 sm:p-8 shadow-xs border">
          <div className="relative pl-6 sm:pl-8 border-l-2 border-slate-200 dark:border-slate-800 space-y-6">
            {logs.map((log) => {
              const modBadge = getModuleBadge(log.module);
              const actBadge = getActionBadge(log.action);
              const Icon = modBadge.icon;

              return (
                <div key={log._id || log.logId} className="relative group">
                  {/* Timeline Node Icon */}
                  <div className={`absolute -left-[35px] sm:-left-[43px] top-1.5 w-7 h-7 sm:w-8 sm:h-8 rounded-full flex items-center justify-center border-2 border-white dark:border-slate-900 shadow-xs ${modBadge.bg}`}>
                    <Icon size={14} />
                  </div>

                  {/* Card Content */}
                  <div className="bg-slate-50/80 dark:bg-slate-800/50 hover:bg-slate-100/80 dark:hover:bg-slate-800/80 p-4 rounded-xl border border-slate-200/80 dark:border-slate-700/80 transition-all">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-2">
                      <div className="flex items-center gap-2">
                        <span className={`px-2 py-0.5 rounded text-[0.68rem] font-black uppercase border ${actBadge.bg}`}>
                          {actBadge.label}
                        </span>
                        <span className={`px-2 py-0.5 rounded-md text-[0.7rem] font-bold border ${modBadge.bg}`}>
                          {modBadge.label}
                        </span>
                        {log.entityId && (
                          <span className="vehicle-plate-badge text-[0.68rem]">
                            {log.entityId}
                          </span>
                        )}
                      </div>

                      <div className="flex items-center gap-2 text-xs text-slate-400 dark:text-slate-500">
                        <Clock size={12} />
                        <span>{formatTimestamp(log.timestamp)}</span>
                        <span>({getRelativeTime(log.timestamp)})</span>
                      </div>
                    </div>

                    <p className="text-xs font-semibold text-slate-800 dark:text-slate-200 leading-relaxed mb-3">
                      {log.description}
                    </p>

                    <div className="flex items-center justify-between text-[0.7rem] text-slate-500 dark:text-slate-400 pt-2 border-t border-slate-200/60 dark:border-slate-700/60">
                      <div className="flex items-center gap-1.5">
                        <User size={12} className="text-slate-400" />
                        <span>Operator: <strong className="text-slate-700 dark:text-slate-300">{log.performedBy}</strong> ({log.userRole || 'ADMIN'})</span>
                      </div>
                      <div className="font-mono text-[0.65rem]">
                        ID: {log.logId}
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Pagination Controls */}
      {totalPages > 1 && (
        <div className="flex items-center justify-between px-4 py-3 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl">
          <div className="text-xs text-slate-500 dark:text-slate-400">
            Page <strong className="text-slate-800 dark:text-slate-200">{currentPage}</strong> of <strong>{totalPages}</strong> ({totalCount} logs)
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => fetchLogs(currentPage - 1)}
              disabled={currentPage <= 1}
              className="px-3 py-1.5 text-xs font-bold rounded-lg border border-slate-200 dark:border-slate-700 disabled:opacity-40 disabled:cursor-not-allowed hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300"
            >
              &larr; Previous
            </button>
            <button
              onClick={() => fetchLogs(currentPage + 1)}
              disabled={currentPage >= totalPages}
              className="px-3 py-1.5 text-xs font-bold rounded-lg border border-slate-200 dark:border-slate-700 disabled:opacity-40 disabled:cursor-not-allowed hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300"
            >
              Next &rarr;
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
