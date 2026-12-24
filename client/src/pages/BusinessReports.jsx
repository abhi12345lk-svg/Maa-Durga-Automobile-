import React, { useState, useEffect, useCallback } from 'react';
import {
  Download, Printer, TrendingUp, DollarSign, Package, Car, Wrench, Layers,
  CheckCircle2, ShieldCheck, Landmark, Building2, Users, AlertTriangle,
  Calendar, X, MessageCircle
} from 'lucide-react';
import { api } from '../api';
import { openWhatsApp } from '../utils/whatsapp';

const formatINR = (num) => {
  const n = Number(num || 0);
  return `${n < 0 ? '-' : ''}₹${Math.abs(Math.round(n)).toLocaleString('en-IN')}`;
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
  return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`;
};

const CURRENCY_KEYS = [
  'cost', 'revenue', 'profit', 'collected', 'valuation', 'disbursed',
  'outstanding', 'paid', 'receivable', 'debits', 'credits', 'margin',
  'fees', 'due', 'pending', 'income', 'expenses', 'charged', 'settlement'
];

const COUNT_ONLY_KEYS = ['count', 'totalunits', 'totalvehicles', 'totaljobs', 'totalskus', 'totalstockunits', 'totaltransfers', 'pendingtransfers', 'completedtransfers', 'totalapplications', 'totalreceipts', 'totalloans', 'totalentries', 'totaldueinstallments', 'overduecount', 'totaldeals', 'lowstockcount'];

const isCurrencyKey = (key) => {
  const k = key.toLowerCase();
  if (COUNT_ONLY_KEYS.some(ck => k === ck || k.includes('count'))) return false;
  if (k.includes('percent') || k.includes('ratio')) return false;
  return CURRENCY_KEYS.some(ck => k.includes(ck)) || k === 'totalcollected' || k === 'netreceivable';
};

export default function BusinessReports({ settings = {} }) {
  const [activeReport, setActiveReport] = useState('sales');
  const [reportData, setReportData] = useState([]);
  const [summary, setSummary] = useState({});
  const [extraMeta, setExtraMeta] = useState(null);
  const [loading, setLoading] = useState(false);

  // Filters
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [datePreset, setDatePreset] = useState('ALL');
  const [vehicleFilter, setVehicleFilter] = useState('');
  const [partyFilter, setPartyFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [typeFilter, setTypeFilter] = useState('ALL');

  const reportList = [
    { id: 'purchases', label: '1. Vehicle Purchase', icon: Package },
    { id: 'inventory', label: '2. Vehicle Inventory', icon: Car },
    { id: 'repairs', label: '3. Vehicle Repair', icon: Wrench },
    { id: 'parts-stock', label: '4. Spare Parts Stock', icon: Layers },
    { id: 'transfers', label: '5. Ownership Transfer', icon: CheckCircle2 },
    { id: 'rto', label: '6. RTO Work', icon: ShieldCheck },
    { id: 'finance-collections', label: '7. Finance Collections', icon: Landmark },
    { id: 'loans', label: '8. Refinance & Cash Loans', icon: Building2 },
    { id: 'ledger', label: '9. Customer Ledger', icon: Users },
    { id: 'emi-due', label: '10. EMI Due & Overdue', icon: AlertTriangle },
    { id: 'sales', label: '11. Vehicle Sales', icon: DollarSign },
    { id: 'profit-loss', label: '12. Profit & Loss Audit', icon: TrendingUp }
  ];

  const fetchReport = useCallback(async () => {
    try {
      setLoading(true);
      const params = { reportType: activeReport };
      if (startDate) params.startDate = startDate;
      if (endDate) params.endDate = endDate;
      if (vehicleFilter.trim()) params.vehicle = vehicleFilter.trim();
      if (partyFilter.trim()) {
        if (activeReport === 'purchases') params.seller = partyFilter.trim();
        else params.customer = partyFilter.trim();
      }
      if (statusFilter !== 'ALL') params.status = statusFilter;
      if (typeFilter !== 'ALL') params.transactionType = typeFilter;

      const res = await api.getUnifiedReport(params);
      if (res?.success) {
        setReportData(res.data || []);
        setSummary(res.summary || {});
        setExtraMeta(res.extraMeta || null);
      }
    } catch (err) {
      console.error('Failed to load report:', err);
    } finally {
      setLoading(false);
    }
  }, [activeReport, startDate, endDate, vehicleFilter, partyFilter, statusFilter, typeFilter]);

  useEffect(() => {
    fetchReport();
  }, [fetchReport]);

  const handleSwitchReport = (repId) => {
    setActiveReport(repId);
    setStatusFilter('ALL');
    setTypeFilter('ALL');
  };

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
    } else if (preset === 'THIS_MONTH') {
      setStartDate(toIsoDate(new Date(now.getFullYear(), now.getMonth(), 1)));
      setEndDate(toIsoDate(now));
    } else if (preset === 'LAST_MONTH') {
      setStartDate(toIsoDate(new Date(now.getFullYear(), now.getMonth() - 1, 1)));
      setEndDate(toIsoDate(new Date(now.getFullYear(), now.getMonth(), 0)));
    } else if (preset === 'LAST_90') {
      const p = new Date(now);
      p.setDate(p.getDate() - 90);
      setStartDate(toIsoDate(p));
      setEndDate(toIsoDate(now));
    } else if (preset === 'FY') {
      const y = now.getMonth() >= 3 ? now.getFullYear() : now.getFullYear() - 1;
      setStartDate(`${y}-04-01`);
      setEndDate(`${y + 1}-03-31`);
    }
  };

  const handleClearFilters = () => {
    setStartDate('');
    setEndDate('');
    setDatePreset('ALL');
    setVehicleFilter('');
    setPartyFilter('');
    setStatusFilter('ALL');
    setTypeFilter('ALL');
  };

  const handleExportCSV = () => {
    if (!reportData || reportData.length === 0) return;
    const firstRow = reportData[0];
    const keys = Object.keys(firstRow).filter(k => typeof firstRow[k] !== 'object' && !k.startsWith('_'));
    const headers = keys.join(',');
    const rows = reportData.map(row =>
      keys.map(k => `"${(row[k] !== undefined && row[k] !== null ? String(row[k]) : '').replace(/"/g, '""')}"`).join(',')
    );
    const blob = new Blob([[headers, ...rows].join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `MDA_${activeReport}_${toIsoDate(new Date())}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handlePrintAuditReport = () => {
    const repLabel = reportList.find(r => r.id === activeReport)?.label || 'Business Report';
    const w = window.open('', '_blank', 'width=1020,height=740');
    if (!w) return;

    const summaryCardsHtml = Object.entries(summary).map(([k, v]) => {
      const label = k.replace(/([A-Z])/g, ' $1').replace(/^./, s => s.toUpperCase());
      const valStr = isCurrencyKey(k) ? formatINR(v) : (typeof v === 'number' ? v.toLocaleString('en-IN') : String(v));
      return `<div class="kpi"><label>${label}</label><strong>${valStr}</strong></div>`;
    }).join('');

    const keys = reportData[0]
      ? Object.keys(reportData[0]).filter(k => typeof reportData[0][k] !== 'object' && !k.startsWith('_') && !k.endsWith('Id')).slice(0, 9)
      : [];

    w.document.write(`
      <html>
        <head>
          <title>${repLabel} - Maa Durga Auto</title>
          <style>
            body { font-family: Arial, sans-serif; color: #0f172a; margin: 26px; font-size: 11px; }
            .hdr { display:flex; justify-content:space-between; border-bottom:2px solid #0f172a; padding-bottom:10px; margin-bottom:14px; }
            .kpis { display:grid; grid-template-columns:repeat(auto-fit, minmax(150px, 1fr)); gap:10px; margin-bottom:16px; }
            .kpi { border:1px solid #cbd5e1; border-radius:6px; padding:9px; background:#f8fafc; }
            .kpi label { display:block; font-size:9px; text-transform:uppercase; color:#64748b; font-weight:700; }
            .kpi strong { display:block; font-size:14px; margin-top:3px; }
            table { width:100%; border-collapse:collapse; }
            th { background:#0f172a; color:#fff; text-align:left; padding:7px 6px; font-size:10px; text-transform:uppercase; }
            td { border-bottom:1px solid #e2e8f0; padding:6px; }
          </style>
        </head>
        <body>
          <div class="hdr">
            <div>
              <h2 style="margin:0;">${(settings.showroomName || settings.dealershipName || 'MAA DURGA AUTO').toUpperCase()} · ${repLabel.toUpperCase()}</h2>
              <p style="margin:3px 0 0;color:#475569;">${(!settings.address || String(settings.address).includes('Mumbai')) ? 'Bilaspur Road, Fafadih, Raipur, Chhattisgarh' : settings.address} · GSTIN: ${settings.gstin || settings.gstNumber || `CG-${settings.stateCode || '22'}`}</p>
            </div>
            <div style="text-align:right;">
              <div><strong>Period:</strong> ${startDate ? formatDate(startDate) : 'All Time'} to ${endDate ? formatDate(endDate) : 'Today'}</div>
              <div><strong>Printed:</strong> ${formatDate(new Date())} · <strong>Rows:</strong> ${reportData.length}</div>
            </div>
          </div>
          <div class="kpis">${summaryCardsHtml}</div>
          <table>
            <thead><tr>${keys.map(k => `<th>${k.replace(/([A-Z])/g, ' $1')}</th>`).join('')}</tr></thead>
            <tbody>
              ${reportData.map(r => `<tr>${keys.map(k => {
                const val = r[k];
                if (val && typeof val === 'string' && /^\d{4}-\d{2}-\d{2}T/.test(val)) return `<td>${formatDate(val)}</td>`;
                if (typeof val === 'number' && isCurrencyKey(k)) return `<td>${formatINR(val)}</td>`;
                return `<td>${val ?? '—'}</td>`;
              }).join('')}</tr>`).join('')}
            </tbody>
          </table>
        </body>
      </html>
    `);
    w.document.close();
    setTimeout(() => w.print(), 250);
  };

  const handleSendEmiReminder = (row) => {
    if (!row.customerPhone || row.customerPhone === '0000000000') return;
    const msg = [
      `*MAA DURGA AUTO - EMI Due Reminder*`,
      `Dear ${row.customerName},`,
      `Account: ${row.accountRef} (${row.registrationNumber})`,
      `EMI #${row.emiNumber} Due Date: ${formatDate(row.dueDate)}`,
      `EMI Balance Due: *${formatINR(row.dueBalance)}*${row.lateFeeDue > 0 ? ` (Includes ₹${row.lateFeeDue} Late Fee)` : ''}`,
      `Please settle at showroom desk. Thank you!`
    ].join('\n');
    openWhatsApp(row.customerPhone, msg);
  };

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-[#e6e5e1] pb-5">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-2xl sm:text-3xl font-bold text-[#141413] tracking-tight">Business Reports & Financial Audits</h1>
            <span className="px-2 py-0.5 text-[0.75rem] font-bold bg-[#f0efe9] text-[#55534e] rounded border border-[#e0dfd8]">
              Module 6
            </span>
          </div>
          <p className="text-[0.875rem] font-medium text-[#4b5563] mt-1">
            12 audited operational reports, full showroom P&amp;L statement, A4 print &amp; Excel CSV exports.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={handleExportCSV}
            disabled={!reportData.length}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-[#141413] bg-white border border-[#e6e5e1] hover:bg-[#fbfbfa] rounded-lg disabled:opacity-40"
          >
            <Download size={14} /> Export CSV / Excel
          </button>
          <button
            onClick={handlePrintAuditReport}
            className="inline-flex items-center gap-1.5 bg-[#141413] hover:bg-[#2b2a27] text-white px-3.5 py-2 rounded-lg text-xs font-semibold"
          >
            <Printer size={14} /> Print Official Audit Report
          </button>
        </div>
      </div>

      {/* 12 Report Navigation Pills */}
      <div className="bg-[#fbfbfa] border border-[#e6e5e1] rounded-xl p-2 overflow-x-auto">
        <div className="flex items-center gap-1.5 min-w-max">
          {reportList.map(rep => {
            const Icon = rep.icon;
            const isActive = activeReport === rep.id;
            return (
              <button
                key={rep.id}
                onClick={() => handleSwitchReport(rep.id)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                  isActive ? 'bg-[#141413] text-white shadow-xs' : 'text-[#55534e] hover:text-[#141413] hover:bg-white'
                }`}
              >
                <Icon size={13} className={isActive ? 'text-white' : 'text-[#8a8882]'} />
                <span>{rep.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Summary KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {Object.entries(summary).map(([key, val]) => {
          const isCurr = isCurrencyKey(key);
          const formattedKey = key.replace(/([A-Z])/g, ' $1').replace(/^./, str => str.toUpperCase());
          const kLower = key.toLowerCase();
          const isPositiveMetric = kLower.includes('profit') || kLower.includes('collected') || kLower.includes('income');
          const isRedMetric = kLower.includes('cost') || kLower.includes('outstanding') || kLower.includes('overdue') || kLower.includes('expense') || kLower.includes('receivable') || kLower.includes('pending');

          let colorClass = 'text-[#1d4ed8]';
          if (isPositiveMetric) colorClass = Number(val) >= 0 ? 'text-[#15803d]' : 'text-[#c81e1e]';
          else if (isRedMetric) colorClass = 'text-[#c81e1e]';

          return (
            <div key={key} className="bg-white p-4 sm:p-5 rounded-xl border border-[#e6e5e1] shadow-xs">
              <span className="text-xs font-bold text-[#4b5563] uppercase tracking-wider block">{formattedKey}</span>
              <span className={`text-2xl sm:text-3xl font-black mt-1.5 block num-tabular ${colorClass}`}>
                {isCurr ? formatINR(val) : (typeof val === 'number' ? val.toLocaleString('en-IN') : String(val))}
              </span>
            </div>
          );
        })}
      </div>

      {/* True Showroom P&L Breakdown Banner (Report #12 only) */}
      {activeReport === 'profit-loss' && extraMeta && (
        <div className="bg-slate-900 text-white rounded-2xl p-5 space-y-3">
          <div className="flex flex-wrap justify-between items-center gap-2 border-b border-slate-700 pb-3">
            <div>
              <h3 className="text-sm font-extrabold uppercase tracking-wider">True Showroom Financial P&L Statement</h3>
              <p className="text-xs text-slate-400">Vehicle Trading Margin + Finance/Loan Interest & Fees − Showroom Operating Expenses</p>
            </div>
            <div className="text-right">
              <span className="text-[0.68rem] uppercase text-slate-400 block">Overall Net Showroom Profit</span>
              <span className={`text-2xl font-black ${extraMeta.trueNetShowroomProfit >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                {formatINR(extraMeta.trueNetShowroomProfit)}
              </span>
            </div>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 text-xs">
            <div className="p-3 rounded-xl bg-slate-800/80"><span className="text-slate-400 block">Vehicle Trading Profit</span><strong className="text-base text-emerald-300">{formatINR(extraMeta.vehicleTradingProfit)}</strong></div>
            <div className="p-3 rounded-xl bg-slate-800/80"><span className="text-slate-400 block">+ Finance & Loan Interest</span><strong className="text-base text-blue-300">{formatINR(extraMeta.financeProcAndInterest)}</strong></div>
            <div className="p-3 rounded-xl bg-slate-800/80"><span className="text-slate-400 block">+ Late / Overdue Fees</span><strong className="text-base text-amber-300">{formatINR(extraMeta.lateFeeCharges)}</strong></div>
            <div className="p-3 rounded-xl bg-slate-800/80"><span className="text-slate-400 block">− Operating Expenses</span><strong className="text-base text-rose-300">-{formatINR(extraMeta.operatingExpenses)}</strong></div>
            <div className="p-3 rounded-xl bg-emerald-950 border border-emerald-700"><span className="text-emerald-300 block">Gross Vehicle Revenue</span><strong className="text-base text-white">{formatINR(extraMeta.totalGrossRevenue)}</strong></div>
          </div>
        </div>
      )}

      {/* Multi-Filter & Quick Date Bar */}
      <div className="bg-white p-3.5 rounded-xl border border-[#e6e5e1] space-y-2.5 text-xs">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1 font-bold text-[#141413]"><Calendar size={13} /> Period:</span>
            <input type="date" value={startDate} onChange={(e) => { setStartDate(e.target.value); setDatePreset('CUSTOM'); }} className="border rounded-md px-2 py-1" />
            <span className="text-[#8a8882]">to</span>
            <input type="date" value={endDate} onChange={(e) => { setEndDate(e.target.value); setDatePreset('CUSTOM'); }} className="border rounded-md px-2 py-1" />
            {[
              { id: 'ALL', label: 'All Time' },
              { id: 'TODAY', label: 'Today' },
              { id: 'THIS_MONTH', label: 'This Month' },
              { id: 'LAST_MONTH', label: 'Last Month' },
              { id: 'LAST_90', label: 'Last 90 Days' },
              { id: 'FY', label: 'This FY' }
            ].map(p => (
              <button
                key={p.id}
                type="button"
                onClick={() => applyDatePreset(p.id)}
                className={`px-2.5 py-1 rounded-md text-[0.7rem] font-semibold border ${
                  datePreset === p.id ? 'bg-[#141413] text-white border-[#141413]' : 'bg-[#fbfbfa] text-[#4b5563] border-[#e6e5e1]'
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>

          <div className="text-[0.7rem] font-semibold text-[#64748b]">
            {reportData.length} records loaded
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-[#f0efe9]">
          <input
            type="text"
            placeholder={activeReport === 'parts-stock' ? 'Filter Part / SKU...' : 'Filter Vehicle / Reg No...'}
            value={vehicleFilter}
            onChange={(e) => setVehicleFilter(e.target.value)}
            className="bg-[#fbfbfa] border border-[#e6e5e1] rounded-md px-2.5 py-1.5 w-44"
          />
          <input
            type="text"
            placeholder={activeReport === 'purchases' ? 'Filter Seller...' : activeReport === 'rto' ? 'Filter Agent...' : 'Filter Customer...'}
            value={partyFilter}
            onChange={(e) => setPartyFilter(e.target.value)}
            className="bg-[#fbfbfa] border border-[#e6e5e1] rounded-md px-2.5 py-1.5 w-44"
          />

          {/* Dynamic Status / Type Filter */}
          {activeReport === 'emi-due' && (
            <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="border rounded-md px-2.5 py-1.5 bg-[#fbfbfa]">
              <option value="ALL">All Dues</option>
              <option value="OVERDUE">Overdue Only</option>
              <option value="DUE_SOON">Upcoming (Due Soon)</option>
            </select>
          )}
          {activeReport === 'parts-stock' && (
            <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="border rounded-md px-2.5 py-1.5 bg-[#fbfbfa]">
              <option value="ALL">All Stock</option>
              <option value="LOW_STOCK">Low Stock Alerts Only</option>
            </select>
          )}
          {activeReport === 'loans' && (
            <>
              <select value={typeFilter} onChange={(e) => setTypeFilter(e.target.value)} className="border rounded-md px-2.5 py-1.5 bg-[#fbfbfa]">
                <option value="ALL">All Loan Types</option>
                <option value="Cash Loan">Cash Loan</option>
                <option value="Refinance">Refinance</option>
              </select>
              <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="border rounded-md px-2.5 py-1.5 bg-[#fbfbfa]">
                <option value="ALL">All Status</option>
                <option value="Active">Active</option>
                <option value="Closed">Closed</option>
              </select>
            </>
          )}
          {activeReport === 'ledger' && (
            <select value={typeFilter} onChange={(e) => setTypeFilter(e.target.value)} className="border rounded-md px-2.5 py-1.5 bg-[#fbfbfa]">
              <option value="ALL">All Types (Dr & Cr)</option>
              <option value="DEBIT">Debit Only (+)</option>
              <option value="CREDIT">Credit Only (-)</option>
            </select>
          )}
          {activeReport === 'sales' && (
            <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="border rounded-md px-2.5 py-1.5 bg-[#fbfbfa]">
              <option value="ALL">All Payment Status</option>
              <option value="Paid">Paid</option>
              <option value="Partial">Partial</option>
              <option value="Pending">Pending</option>
            </select>
          )}

          {(startDate || endDate || vehicleFilter || partyFilter || statusFilter !== 'ALL' || typeFilter !== 'ALL') && (
            <button type="button" onClick={handleClearFilters} className="inline-flex items-center gap-1 px-2.5 py-1 text-red-700 bg-red-50 border border-red-200 rounded-md font-semibold">
              <X size={12} /> Clear Filters
            </button>
          )}
        </div>
      </div>

      {/* Report Table Container */}
      <div className="bg-white rounded-xl border border-[#e6e5e1] shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          {loading ? (
            <div className="py-16 text-center text-[#8a8882] text-xs">Loading report data from database...</div>
          ) : reportData.length === 0 ? (
            <div className="py-16 text-center text-[#8a8882] text-xs">No records match the selected filters for this report.</div>
          ) : (
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-[#fbfbfa] border-b border-[#e6e5e1] text-[#64748b] uppercase tracking-wider font-semibold text-[0.68rem]">
                  {activeReport === 'purchases' && (<>
                    <th className="py-3 px-4">Purchase Ref #</th><th className="py-3 px-4">Vehicle & Reg No</th><th className="py-3 px-4">Seller</th><th className="py-3 px-4">Date</th><th className="py-3 px-4 text-right">Purchase Cost</th><th className="py-3 px-4 text-right">Paid</th><th className="py-3 px-4 text-right">Pending Bal</th><th className="py-3 px-4">Docs Status</th>
                  </>)}
                  {activeReport === 'inventory' && (<>
                    <th className="py-3 px-4">Vehicle ID</th><th className="py-3 px-4">Vehicle & Reg No</th><th className="py-3 px-4">Purchase Date</th><th className="py-3 px-4">Stock Age</th><th className="py-3 px-4 text-right">Purchase Cost</th><th className="py-3 px-4 text-right">Landed Cost</th><th className="py-3 px-4 text-right">Asking Price</th><th className="py-3 px-4">Status</th>
                  </>)}
                  {activeReport === 'repairs' && (<>
                    <th className="py-3 px-4">Job / Repair ID</th><th className="py-3 px-4">Vehicle Reg</th><th className="py-3 px-4">Work Description</th><th className="py-3 px-4">Date</th><th className="py-3 px-4 text-right">Parts Cost</th><th className="py-3 px-4 text-right">Labour</th><th className="py-3 px-4 text-right">Total Cost</th><th className="py-3 px-4">Status</th>
                  </>)}
                  {activeReport === 'parts-stock' && (<>
                    <th className="py-3 px-4">SKU / Part ID</th><th className="py-3 px-4">Part Name</th><th className="py-3 px-4">Category</th><th className="py-3 px-4 text-right">Stock Qty</th><th className="py-3 px-4 text-right">Unit Cost</th><th className="py-3 px-4 text-right">Stock Value</th><th className="py-3 px-4">Status</th>
                  </>)}
                  {activeReport === 'transfers' && (<>
                    <th className="py-3 px-4">Transfer ID</th><th className="py-3 px-4">Vehicle & Reg</th><th className="py-3 px-4">Previous Owner</th><th className="py-3 px-4">New Buyer</th><th className="py-3 px-4">Applied Date</th><th className="py-3 px-4">Forms</th><th className="py-3 px-4">Status</th>
                  </>)}
                  {activeReport === 'rto' && (<>
                    <th className="py-3 px-4">RTO Ref #</th><th className="py-3 px-4">Vehicle Reg</th><th className="py-3 px-4">Service Type</th><th className="py-3 px-4">Agent</th><th className="py-3 px-4">Date</th><th className="py-3 px-4 text-right">Govt Fee</th><th className="py-3 px-4 text-right">Agent Fee</th><th className="py-3 px-4 text-right">Total Cost</th><th className="py-3 px-4">Status</th>
                  </>)}
                  {activeReport === 'finance-collections' && (<>
                    <th className="py-3 px-4">Receipt #</th><th className="py-3 px-4">Plan Ref & Type</th><th className="py-3 px-4">Customer</th><th className="py-3 px-4">Vehicle Reg</th><th className="py-3 px-4">Paid Date</th><th className="py-3 px-4">Mode</th><th className="py-3 px-4 text-right">Collected</th><th className="py-3 px-4 text-right">Late Fee Paid</th>
                  </>)}
                  {activeReport === 'loans' && (<>
                    <th className="py-3 px-4">Loan ID & Type</th><th className="py-3 px-4">Customer</th><th className="py-3 px-4">Vehicle & Mode</th><th className="py-3 px-4">Date</th><th className="py-3 px-4 text-right">Cash Disbursed</th><th className="py-3 px-4 text-right">Total Payable</th><th className="py-3 px-4 text-right">Paid</th><th className="py-3 px-4 text-right">Outstanding</th><th className="py-3 px-4">Status</th>
                  </>)}
                  {activeReport === 'ledger' && (<>
                    <th className="py-3 px-4">Date</th><th className="py-3 px-4">Ref #</th><th className="py-3 px-4">Customer</th><th className="py-3 px-4">Vehicle</th><th className="py-3 px-4">Category & Notes</th><th className="py-3 px-4 text-right">Debit (Dr)</th><th className="py-3 px-4 text-right">Credit (Cr)</th><th className="py-3 px-4 text-right">Running Bal</th>
                  </>)}
                  {activeReport === 'emi-due' && (<>
                    <th className="py-3 px-4">Account & Source</th><th className="py-3 px-4">Customer & Phone</th><th className="py-3 px-4">Vehicle Reg</th><th className="py-3 px-4">EMI # & Due Date</th><th className="py-3 px-4 text-right">EMI Amt</th><th className="py-3 px-4 text-right">Late Fee Due</th><th className="py-3 px-4 text-right">Total Due</th><th className="py-3 px-4">Status</th><th className="py-3 px-4 text-right">Remind</th>
                  </>)}
                  {activeReport === 'sales' && (<>
                    <th className="py-3 px-4">Invoice # & Date</th><th className="py-3 px-4">Vehicle & Reg</th><th className="py-3 px-4">Customer</th><th className="py-3 px-4 text-right">Selling Price</th><th className="py-3 px-4 text-right">Collected</th><th className="py-3 px-4 text-right">Financed / Due</th><th className="py-3 px-4 text-right">Net Profit</th><th className="py-3 px-4">Status</th>
                  </>)}
                  {activeReport === 'profit-loss' && (<>
                    <th className="py-3 px-4">Invoice # & Date</th><th className="py-3 px-4">Vehicle & Reg</th><th className="py-3 px-4">Customer</th><th className="py-3 px-4 text-right">Purchase</th><th className="py-3 px-4 text-right">Repairs</th><th className="py-3 px-4 text-right">RTO</th><th className="py-3 px-4 text-right">Landed Cost</th><th className="py-3 px-4 text-right">Sale Price</th><th className="py-3 px-4 text-right">Net Profit</th>
                  </>)}
                </tr>
              </thead>
              <tbody className="divide-y divide-[#f0efe9]">
                {reportData.map((row, i) => {
                  if (activeReport === 'purchases') {
                    return (
                      <tr key={i} className="hover:bg-[#fbfbfa]">
                        <td className="py-3 px-4 font-mono font-semibold">{row.purchaseId}</td>
                        <td className="py-3 px-4"><div className="font-semibold">{row.vehicleName}</div><div className="font-mono text-[0.68rem] text-[#7a7872]">{row.registrationNumber}</div></td>
                        <td className="py-3 px-4"><div>{row.sellerName}</div><div className="text-[0.68rem] text-[#7a7872]">{row.sellerPhone}</div></td>
                        <td className="py-3 px-4 whitespace-nowrap">{formatDate(row.purchaseDate)}</td>
                        <td className="py-3 px-4 text-right font-bold">{formatINR(row.purchasePrice)}</td>
                        <td className="py-3 px-4 text-right font-semibold text-emerald-700">{formatINR(row.amountPaid)}</td>
                        <td className="py-3 px-4 text-right font-bold text-red-700">{formatINR(row.balanceDue)}</td>
                        <td className="py-3 px-4 text-[0.7rem] text-[#4b5563]">{row.documentsStatus}</td>
                      </tr>
                    );
                  }
                  if (activeReport === 'inventory') {
                    return (
                      <tr key={i} className="hover:bg-[#fbfbfa]">
                        <td className="py-3 px-4 font-mono font-semibold">{row.vehicleId}</td>
                        <td className="py-3 px-4"><div className="font-semibold">{row.vehicleName}</div><div className="font-mono text-[0.68rem] text-[#7a7872]">{row.registrationNumber}</div></td>
                        <td className="py-3 px-4 whitespace-nowrap">{formatDate(row.purchaseDate)}</td>
                        <td className="py-3 px-4"><span className={`px-2 py-0.5 rounded font-semibold ${row.stockAgeDays > 60 ? 'bg-amber-100 text-amber-800' : 'bg-slate-100 text-slate-700'}`}>{row.stockAgeDays} days</span></td>
                        <td className="py-3 px-4 text-right">{formatINR(row.purchaseCost)}</td>
                        <td className="py-3 px-4 text-right font-bold">{formatINR(row.landedCost)}</td>
                        <td className="py-3 px-4 text-right font-bold text-blue-700">{formatINR(row.askingPrice)}</td>
                        <td className="py-3 px-4"><span className="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 font-semibold">{row.status}</span></td>
                      </tr>
                    );
                  }
                  if (activeReport === 'repairs') {
                    return (
                      <tr key={i} className="hover:bg-[#fbfbfa]">
                        <td className="py-3 px-4 font-mono font-semibold">{row.jobCardNumber || row.repairId}</td>
                        <td className="py-3 px-4 font-mono font-semibold">{row.registrationNumber}</td>
                        <td className="py-3 px-4 max-w-xs truncate">{row.repairDescription}</td>
                        <td className="py-3 px-4 whitespace-nowrap">{formatDate(row.repairDate || row.createdAt)}</td>
                        <td className="py-3 px-4 text-right">{formatINR(row.partsCost)}</td>
                        <td className="py-3 px-4 text-right">{formatINR(row.labourCharges)}</td>
                        <td className="py-3 px-4 text-right font-bold text-red-700">{formatINR(row.totalRepairCost)}</td>
                        <td className="py-3 px-4"><span className="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 font-semibold">{row.repairStatus || 'Completed'}</span></td>
                      </tr>
                    );
                  }
                  if (activeReport === 'parts-stock') {
                    return (
                      <tr key={i} className="hover:bg-[#fbfbfa]">
                        <td className="py-3 px-4 font-mono font-semibold">{row.sku}</td>
                        <td className="py-3 px-4 font-semibold">{row.partName}</td>
                        <td className="py-3 px-4 text-[#4b5563]">{row.category}</td>
                        <td className="py-3 px-4 text-right font-bold">{row.currentStock}</td>
                        <td className="py-3 px-4 text-right">{formatINR(row.unitCost)}</td>
                        <td className="py-3 px-4 text-right font-bold">{formatINR(row.stockValuation)}</td>
                        <td className="py-3 px-4">{row.isLowStock ? <span className="px-2 py-0.5 rounded-full bg-red-100 text-red-700 font-semibold">Low Stock</span> : <span className="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 font-semibold">In Stock</span>}</td>
                      </tr>
                    );
                  }
                  if (activeReport === 'transfers') {
                    return (
                      <tr key={i} className="hover:bg-[#fbfbfa]">
                        <td className="py-3 px-4 font-mono font-semibold">{row.transferId}</td>
                        <td className="py-3 px-4"><div className="font-semibold">{row.vehicleName}</div><div className="font-mono text-[0.68rem] text-[#7a7872]">{row.registrationNumber}</div></td>
                        <td className="py-3 px-4">{row.previousOwner}</td>
                        <td className="py-3 px-4 font-semibold">{row.newBuyer}</td>
                        <td className="py-3 px-4 whitespace-nowrap">{formatDate(row.applicationDate)}</td>
                        <td className="py-3 px-4">{row.formsReady}</td>
                        <td className="py-3 px-4"><span className="px-2 py-0.5 rounded-full bg-slate-100 font-semibold">{row.transferStatus}</span></td>
                      </tr>
                    );
                  }
                  if (activeReport === 'rto') {
                    return (
                      <tr key={i} className="hover:bg-[#fbfbfa]">
                        <td className="py-3 px-4 font-mono font-semibold">{row.rtoId}</td>
                        <td className="py-3 px-4 font-mono font-semibold">{row.registrationNumber}</td>
                        <td className="py-3 px-4 font-semibold">{row.serviceType}</td>
                        <td className="py-3 px-4">{row.agentName}</td>
                        <td className="py-3 px-4 whitespace-nowrap">{formatDate(row.applicationDate)}</td>
                        <td className="py-3 px-4 text-right">{formatINR(row.govtFee)}</td>
                        <td className="py-3 px-4 text-right">{formatINR(row.agentFee)}</td>
                        <td className="py-3 px-4 text-right font-bold">{formatINR(row.totalCost)}</td>
                        <td className="py-3 px-4"><span className="px-2 py-0.5 rounded-full bg-slate-100 font-semibold">{row.serviceStatus}</span></td>
                      </tr>
                    );
                  }
                  if (activeReport === 'finance-collections') {
                    return (
                      <tr key={i} className="hover:bg-[#fbfbfa]">
                        <td className="py-3 px-4 font-mono font-semibold">{row.receiptNo}</td>
                        <td className="py-3 px-4"><div className="font-mono font-semibold">{row.accountRef}</div><div className="text-[0.68rem] text-[#7a7872]">{row.sourceType}</div></td>
                        <td className="py-3 px-4"><div className="font-semibold">{row.customerName}</div><div className="text-[0.68rem] text-[#7a7872]">{row.customerPhone}</div></td>
                        <td className="py-3 px-4 font-mono">{row.registrationNumber}</td>
                        <td className="py-3 px-4 whitespace-nowrap">{formatDate(row.paymentDate)}</td>
                        <td className="py-3 px-4"><span className="px-2 py-0.5 rounded bg-slate-100 font-semibold">{row.paymentMode}</span></td>
                        <td className="py-3 px-4 text-right font-bold text-emerald-700">{formatINR(row.amount)}</td>
                        <td className="py-3 px-4 text-right font-semibold text-amber-700">{row.lateFeePortion > 0 ? formatINR(row.lateFeePortion) : '—'}</td>
                      </tr>
                    );
                  }
                  if (activeReport === 'loans') {
                    return (
                      <tr key={i} className="hover:bg-[#fbfbfa]">
                        <td className="py-3 px-4"><div className="font-mono font-bold">{row.loanId}</div><span className="text-[0.68rem] text-violet-700 font-semibold">{row.loanType}</span></td>
                        <td className="py-3 px-4"><div className="font-semibold">{row.customerName}</div><div className="text-[0.68rem] text-[#7a7872]">{row.customerPhone}</div></td>
                        <td className="py-3 px-4"><div className="font-mono">{row.registrationNumber}</div><div className="text-[0.68rem] text-[#7a7872]">{row.disbursementMode}</div></td>
                        <td className="py-3 px-4 whitespace-nowrap">{formatDate(row.loanDate)}</td>
                        <td className="py-3 px-4 text-right font-bold">{formatINR(row.cashDisbursed)}</td>
                        <td className="py-3 px-4 text-right">{formatINR(row.totalPayable)}</td>
                        <td className="py-3 px-4 text-right text-emerald-700 font-semibold">{formatINR(row.totalPaid)}</td>
                        <td className="py-3 px-4 text-right text-red-700 font-bold">{formatINR(row.outstandingAmount)}</td>
                        <td className="py-3 px-4"><span className="px-2 py-0.5 rounded-full bg-slate-100 font-semibold">{row.accountClosedStatus}</span></td>
                      </tr>
                    );
                  }
                  if (activeReport === 'ledger') {
                    return (
                      <tr key={i} className="hover:bg-[#fbfbfa]">
                        <td className="py-3 px-4 whitespace-nowrap">{formatDate(row.date)}</td>
                        <td className="py-3 px-4 font-mono">{row.referenceNo}</td>
                        <td className="py-3 px-4 font-semibold">{row.customerName}</td>
                        <td className="py-3 px-4 font-mono">{row.vehicleRegNo || '—'}</td>
                        <td className="py-3 px-4"><div className="font-semibold">{(row.category || '').replace(/_/g, ' ')}</div><div className="text-[0.68rem] text-[#7a7872] truncate max-w-xs">{row.notes}</div></td>
                        <td className="py-3 px-4 text-right font-bold text-red-700">{row.debitAmount > 0 ? formatINR(row.debitAmount) : '—'}</td>
                        <td className="py-3 px-4 text-right font-bold text-emerald-700">{row.creditAmount > 0 ? formatINR(row.creditAmount) : '—'}</td>
                        <td className="py-3 px-4 text-right font-extrabold">{formatINR(row.runningBalance)}</td>
                      </tr>
                    );
                  }
                  if (activeReport === 'emi-due') {
                    return (
                      <tr key={i} className="hover:bg-[#fbfbfa]">
                        <td className="py-3 px-4"><div className="font-mono font-bold">{row.accountRef}</div><div className="text-[0.68rem] text-[#7a7872]">{row.sourceType}</div></td>
                        <td className="py-3 px-4"><div className="font-semibold">{row.customerName}</div><div className="text-[0.68rem] text-[#7a7872]">{row.customerPhone || 'N/A'}</div></td>
                        <td className="py-3 px-4 font-mono">{row.registrationNumber}</td>
                        <td className="py-3 px-4 whitespace-nowrap"><strong>EMI #{row.emiNumber}</strong> · {formatDate(row.dueDate)}</td>
                        <td className="py-3 px-4 text-right">{formatINR(row.amount)}</td>
                        <td className="py-3 px-4 text-right font-semibold text-amber-700">{row.lateFeeDue > 0 ? `+${formatINR(row.lateFeeDue)}` : '—'}</td>
                        <td className="py-3 px-4 text-right font-bold text-red-700">{formatINR(row.dueBalance)}</td>
                        <td className="py-3 px-4"><span className={`px-2 py-0.5 rounded-full text-[0.65rem] font-bold ${row.isPastGrace ? 'bg-red-100 text-red-800' : row.isOverdue ? 'bg-amber-100 text-amber-800' : 'bg-blue-50 text-blue-700'}`}>{row.status}</span></td>
                        <td className="py-3 px-4 text-right">
                          {row.customerPhone && (
                            <button onClick={() => handleSendEmiReminder(row)} className="p-1.5 rounded bg-emerald-50 text-emerald-700 hover:bg-emerald-100" title="Send WhatsApp Reminder">
                              <MessageCircle size={13} />
                            </button>
                          )}
                        </td>
                      </tr>
                    );
                  }
                  if (activeReport === 'sales') {
                    return (
                      <tr key={i} className="hover:bg-[#fbfbfa]">
                        <td className="py-3 px-4"><div className="font-mono font-bold">{row.invoiceNo}</div><div className="text-[0.68rem] text-[#7a7872]">{formatDate(row.saleDate)}</div></td>
                        <td className="py-3 px-4"><div className="font-semibold">{row.vehicleName}</div><div className="font-mono text-[0.68rem] text-[#7a7872]">{row.registrationNo}</div></td>
                        <td className="py-3 px-4"><div className="font-semibold">{row.customerName}</div><div className="text-[0.68rem] text-[#7a7872]">{row.customerPhone}</div></td>
                        <td className="py-3 px-4 text-right font-bold">{formatINR(row.sellingPrice)}</td>
                        <td className="py-3 px-4 text-right text-emerald-700 font-semibold">{formatINR(row.paidAmount)}</td>
                        <td className="py-3 px-4 text-right text-red-700 font-semibold">{formatINR(row.balanceDue)}</td>
                        <td className={`py-3 px-4 text-right font-bold ${row.netProfit >= 0 ? 'text-emerald-700' : 'text-red-700'}`}>{formatINR(row.netProfit)}</td>
                        <td className="py-3 px-4"><span className="px-2 py-0.5 rounded-full bg-slate-100 font-semibold">{row.paymentStatus}</span></td>
                      </tr>
                    );
                  }
                  // 12. Profit & Loss
                  return (
                    <tr key={i} className="hover:bg-[#fbfbfa]">
                      <td className="py-3 px-4"><div className="font-mono font-bold">{row.invoiceNo}</div><div className="text-[0.68rem] text-[#7a7872]">{formatDate(row.saleDate)}</div></td>
                      <td className="py-3 px-4"><div className="font-semibold">{row.vehicleName}</div><div className="font-mono text-[0.68rem] text-[#7a7872]">{row.registrationNumber}</div></td>
                      <td className="py-3 px-4 font-medium">{row.customerName}</td>
                      <td className="py-3 px-4 text-right">{formatINR(row.purchasePrice)}</td>
                      <td className="py-3 px-4 text-right text-[#64748b]">{formatINR(row.repairCost)}</td>
                      <td className="py-3 px-4 text-right text-[#64748b]">{formatINR(row.rtoExpenses)}</td>
                      <td className="py-3 px-4 text-right font-bold">{formatINR(row.totalInvestment)}</td>
                      <td className="py-3 px-4 text-right font-bold">{formatINR(row.sellingPrice)}</td>
                      <td className={`py-3 px-4 text-right font-bold ${row.isProfit ? 'text-emerald-700' : 'text-red-700'}`}>
                        {row.isProfit ? `+${formatINR(row.netProfit)}` : formatINR(row.netProfit)}
                        <span className="block text-[0.65rem] font-normal text-[#7a7872]">{row.marginPercent}% margin</span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </div>
  );
}
