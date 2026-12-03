import React from 'react';
import {
  Car, ShoppingBag, CheckCircle2, TrendingUp, TrendingDown,
  Wrench, FileText, Landmark, Clock, AlertTriangle, Package,
  ArrowUpRight, ArrowDownRight, Layers, Users, Plus, ShieldAlert,
  ChevronRight, Building2, CreditCard, ShieldCheck, BellRing, ExternalLink
} from 'lucide-react';
import { openWhatsApp } from '../utils/whatsapp';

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

export default function Dashboard({
  dashboardData,
  vehicles = [],
  sales = [],
  services = [],
  customers = [],
  onNavigate,
  onViewInvoice,
  onOpenAddSale,
  currentUser
}) {
  const d = dashboardData?.data || dashboardData || {};

  const safeVehicles = Array.isArray(vehicles) ? vehicles : [];
  const safeSales = Array.isArray(sales) ? sales : [];

  // Core 16 Real Database Statistics (with fallback calculation from client state if initial load)
  const totalVehicles = Number(d.totalVehicles ?? safeVehicles.length);
  const purchasedVehicles = Number(d.purchasedVehicles ?? 0);
  const availableVehicles = Number(d.availableVehicles ?? safeVehicles.filter(v => (v.status || '').toLowerCase() === 'available').length);
  const soldVehicles = Number(d.soldVehicles ?? safeSales.length);

  const totalInvestment = Number(d.totalInvestment ?? 0);
  const totalRepairExpenses = Number(d.totalRepairExpenses ?? 0);
  const totalSales = Number(d.totalSales ?? safeSales.reduce((sum, s) => sum + Number(s.sellingPrice || s.totalAmount || 0), 0));
  const totalProfitLoss = Number(d.totalProfitLoss ?? (totalSales - totalInvestment));

  const pendingOwnershipTransfers = Number(d.pendingOwnershipTransfers ?? 0);
  const pendingRtoWork = Number(d.pendingRtoWork ?? 0);

  const emiCollections = Number(d.emiCollections ?? 0);
  const emiOutstanding = Number(d.emiOutstanding ?? 0);
  const overdueAccounts = Number(d.overdueAccounts ?? 0);
  const bouncedAccounts = Number(d.bouncedAccounts ?? 0);
  const bouncedEmiCount = Number(d.bouncedEmiCount ?? 0);
  const activeLoans = Number(d.activeLoans ?? 0);
  const closedLoans = Number(d.closedLoans ?? 0);
  const lowStockItems = Number(d.lowStockItems ?? 0);

  const fmtINR = (val) => `₹${Number(val || 0).toLocaleString('en-IN')}`;

  const recentSales = safeSales.slice(0, 5);

  // Operational Alerts extracted from live backend or local sales state
  const warrantyWatchlist = (d.alerts?.activeWarrantyWatchlist && d.alerts.activeWarrantyWatchlist.length > 0)
    ? d.alerts.activeWarrantyWatchlist
    : safeSales.map(s => {
        const saleDate = new Date(s.saleDate || s.createdAt || Date.now());
        const warrantyDays = Number(s.warrantyPeriodDays || 30);
        const expiryDate = new Date(saleDate.getTime() + warrantyDays * 24 * 60 * 60 * 1000);
        const now = new Date();
        const daysRemaining = Math.max(0, Math.ceil((expiryDate - now) / (1000 * 60 * 60 * 24)));
        return {
          saleId: s.saleId,
          invoiceNo: s.invoiceNo,
          vehicleName: s.vehicleName,
          registrationNumber: s.registrationNumber,
          customerName: s.customerName,
          customerPhone: s.customerPhone,
          saleDate,
          warrantyPeriodDays: warrantyDays,
          daysRemaining,
          isWarrantyActive: daysRemaining > 0,
          claimsCount: (s.warrantyClaims || []).length,
          claimsCost: Number(s.warrantyClaimsCost || 0)
        };
      }).filter(w => w.daysRemaining > 0);

  const pucAlerts = d.alerts?.pucAndTaxAlerts || [];

  return (
    <div className="space-y-6">
      {/* Dealership Executive Command Header */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 border-b border-[#e6e5e1] pb-5">
        <div>
          <div className="flex flex-wrap items-center gap-1.5 sm:gap-2 text-[0.7rem] sm:text-xs font-bold uppercase tracking-wider text-[#7a7872] mb-1">
            <span className="whitespace-nowrap">Maa Durga Automobile</span>
            <ChevronRight size={13} className="text-[#8a8882] shrink-0" />
            <span className="text-[#c81e1e] whitespace-nowrap">Executive Command Center</span>
            <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded text-[0.68rem] font-bold bg-[#f0efe9] text-[#15803d] border border-[#e0dfd8] whitespace-nowrap shrink-0">
              <span className="w-1.5 h-1.5 rounded-full bg-[#15803d] animate-pulse shrink-0"></span>
              Live Atlas Sync
            </span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-[#141413] tracking-tight">
            Showroom Overview &amp; Portfolio Analytics
          </h1>
          <p className="text-[0.875rem] text-[#4b5563] font-medium mt-1">
            Live fleet, sales, profit/loss &amp; loan analytics.
          </p>
        </div>

        {/* Quick Dealership Action Strip */}
        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => onNavigate && onNavigate('purchases')}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-bold text-[#141413] bg-white border border-[#e6e5e1] hover:bg-[#f6f6f4] rounded-md transition-all shadow-xs"
            title="Inward Vehicle Purchase Agreement"
          >
            <ShoppingBag size={14} className="text-[#1d4ed8]" />
            <span>+ Inward Vehicle</span>
          </button>
          <button
            onClick={() => onNavigate && onNavigate('repairs')}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-bold text-[#141413] bg-white border border-[#e6e5e1] hover:bg-[#f6f6f4] rounded-md transition-all shadow-xs"
            title="Create Workshop Job Card"
          >
            <Wrench size={14} className="text-[#c2410c]" />
            <span>+ Workshop Job</span>
          </button>
          <button
            onClick={() => onNavigate && onNavigate('collections')}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-bold text-[#141413] bg-white border border-[#e6e5e1] hover:bg-[#f6f6f4] rounded-md transition-all shadow-xs"
            title="Record Cashbook Receipt / Payment"
          >
            <CreditCard size={14} className="text-[#15803d]" />
            <span>+ Payment In/Out</span>
          </button>
          <button
            onClick={onOpenAddSale}
            className="inline-flex items-center gap-1.5 bg-[#c81e1e] hover:bg-[#a61717] text-white px-3.5 py-2 rounded-md text-xs font-bold tracking-wide transition-all shadow-xs"
            title="Execute Vehicle Customer Sale"
          >
            <Plus size={14} />
            <span>Execute Sale Order</span>
          </button>
        </div>
      </div>

      {/* SECTION 1: VEHICLE FLEET & INVENTORY (4 KPIs) */}
      <div>
        <div className="flex flex-wrap items-center justify-between gap-2 mb-3.5 px-3.5 sm:px-4 py-3 bg-blue-50/70 dark:bg-blue-950/40 border border-blue-200/70 dark:border-blue-900/40 rounded-xl shadow-2xs">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="w-2.5 h-2.5 rounded-full bg-[#1d4ed8] shrink-0"></span>
            <h2 className="text-[0.8rem] sm:text-[0.82rem] font-bold text-blue-950 dark:text-blue-200 uppercase tracking-wider">
              1. Fleet Stock &amp; Inventory Volume
            </h2>
          </div>
          <button
            onClick={() => onNavigate && onNavigate('inventory')}
            className="text-xs font-bold text-[#1d4ed8] dark:text-blue-400 hover:underline flex items-center gap-1 whitespace-nowrap shrink-0"
          >
            <span>View Fleet Register</span>
            <span>&rarr;</span>
          </button>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5 sm:gap-6">
          <div 
            onClick={() => onNavigate && onNavigate('inventory')}
            className="bg-white p-4 rounded-lg border border-[#e6e5e1] shadow-xs cursor-pointer hover:border-[#1d4ed8] transition-colors"
          >
            <div className="flex items-center justify-between">
              <span className="text-[0.78rem] font-bold text-[#374151] uppercase tracking-wider">Total Vehicles</span>
              <span className="p-1.5 rounded-md bg-[#eff6ff] text-[#1d4ed8]"><Car size={16} /></span>
            </div>
            <span className="text-2xl sm:text-3xl font-extrabold text-[#1d4ed8] mt-2 block num-tabular">{totalVehicles}</span>
            <span className="text-[0.8rem] font-semibold text-[#4b5563] mt-1 block">Showroom registered fleet</span>
          </div>

          <div 
            onClick={() => onNavigate && onNavigate('purchases')}
            className="bg-white p-4 rounded-lg border border-[#e6e5e1] shadow-xs cursor-pointer hover:border-[#1d4ed8] transition-colors"
          >
            <div className="flex items-center justify-between">
              <span className="text-[0.78rem] font-bold text-[#374151] uppercase tracking-wider">Purchased Inward</span>
              <span className="p-1.5 rounded-md bg-[#eff6ff] text-[#1d4ed8]"><ShoppingBag size={16} /></span>
            </div>
            <span className="text-2xl sm:text-3xl font-extrabold text-[#1d4ed8] mt-2 block num-tabular">{purchasedVehicles}</span>
            <span className="text-[0.8rem] font-semibold text-[#4b5563] mt-1 block">Inward purchase agreements</span>
          </div>

          <div 
            onClick={() => onNavigate && onNavigate('inventory')}
            className="bg-white p-4 rounded-lg border border-[#e6e5e1] shadow-xs cursor-pointer hover:border-[#15803d] transition-colors"
          >
            <div className="flex items-center justify-between">
              <span className="text-[0.78rem] font-bold text-[#374151] uppercase tracking-wider">Available Stock</span>
              <span className="p-1.5 rounded-md bg-[#f0fdf4] text-[#15803d]"><CheckCircle2 size={16} /></span>
            </div>
            <span className="text-2xl sm:text-3xl font-extrabold text-[#15803d] mt-2 block num-tabular">{availableVehicles}</span>
            <span className="text-[0.8rem] font-semibold text-[#4b5563] mt-1 block">Ready on showroom floor</span>
          </div>

          <div 
            onClick={() => onNavigate && onNavigate('sales')}
            className="bg-white p-4 rounded-lg border border-[#e6e5e1] shadow-xs cursor-pointer hover:border-[#c81e1e] transition-colors"
          >
            <div className="flex items-center justify-between">
              <span className="text-[0.78rem] font-bold text-[#374151] uppercase tracking-wider">Delivered &amp; Sold</span>
              <span className="p-1.5 rounded-md bg-[#fef2f2] text-[#c81e1e]"><ArrowUpRight size={16} /></span>
            </div>
            <span className="text-2xl sm:text-3xl font-extrabold text-[#c81e1e] mt-2 block num-tabular">{soldVehicles}</span>
            <span className="text-[0.8rem] font-semibold text-[#4b5563] mt-1 block">Delivered customer deals</span>
          </div>
        </div>
      </div>

      {/* SECTION 2: SALES, INVESTMENT & PROFIT/LOSS (4 KPIs) */}
      <div>
        <div className="flex flex-wrap items-center justify-between gap-2 mb-3.5 px-3.5 sm:px-4 py-3 bg-emerald-50/70 dark:bg-emerald-950/40 border border-emerald-200/70 dark:border-emerald-900/40 rounded-xl shadow-2xs">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="w-2.5 h-2.5 rounded-full bg-[#15803d] shrink-0"></span>
            <h2 className="text-[0.8rem] sm:text-[0.82rem] font-bold text-emerald-950 dark:text-emerald-200 uppercase tracking-wider">
              2. Financial Performance &amp; Realized Margins
            </h2>
          </div>
          <button
            onClick={() => onNavigate && onNavigate('reports')}
            className="text-xs font-bold text-[#15803d] dark:text-emerald-400 hover:underline flex items-center gap-1 whitespace-nowrap shrink-0"
          >
            <span>P&amp;L Statements</span>
            <span>&rarr;</span>
          </button>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5 sm:gap-6">
          <div className="bg-white p-4 rounded-lg border border-[#e6e5e1] shadow-xs">
            <div className="flex items-center justify-between">
              <span className="text-[0.78rem] font-bold text-[#374151] uppercase tracking-wider">Total Sales Revenue</span>
              <span className="p-1.5 rounded-md bg-[#eff6ff] text-[#1d4ed8]"><TrendingUp size={16} /></span>
            </div>
            <span className="text-xl sm:text-2xl font-extrabold text-[#1d4ed8] mt-2 block num-tabular">{fmtINR(totalSales)}</span>
            <span className="text-[0.8rem] font-semibold text-[#4b5563] mt-1 block">Executed customer deal value</span>
          </div>

          <div className="bg-white p-4 rounded-lg border border-[#e6e5e1] shadow-xs">
            <div className="flex items-center justify-between">
              <span className="text-[0.78rem] font-bold text-[#374151] uppercase tracking-wider">Total Landed Investment</span>
              <span className="p-1.5 rounded-md bg-[#fef2f2] text-[#c81e1e]"><ShoppingBag size={16} /></span>
            </div>
            <span className="text-xl sm:text-2xl font-extrabold text-[#c81e1e] mt-2 block num-tabular">{fmtINR(totalInvestment)}</span>
            <span className="text-[0.8rem] font-semibold text-[#4b5563] mt-1 block">Purchase, Spares, RTO &amp; Labour</span>
          </div>

          <div className="bg-white p-4 rounded-lg border border-[#e6e5e1] shadow-xs">
            <div className="flex items-center justify-between">
              <span className="text-[0.78rem] font-bold text-[#374151] uppercase tracking-wider">Net Realized Profit / Loss</span>
              <span className={`p-1.5 rounded-md ${totalProfitLoss >= 0 ? 'bg-[#f0fdf4] text-[#15803d]' : 'bg-[#fef2f2] text-[#c81e1e]'}`}>
                {totalProfitLoss >= 0 ? <TrendingUp size={16} /> : <TrendingDown size={16} />}
              </span>
            </div>
            <span className={`text-xl sm:text-2xl font-extrabold mt-2 block num-tabular ${totalProfitLoss >= 0 ? 'text-[#15803d]' : 'text-[#c81e1e]'}`}>
              {totalProfitLoss >= 0 ? `+${fmtINR(totalProfitLoss)}` : `-${fmtINR(Math.abs(totalProfitLoss))}`}
            </span>
            <span className="text-[0.8rem] font-semibold text-[#4b5563] mt-1 block">
              {totalSales > 0 ? `${((totalProfitLoss / totalSales) * 100).toFixed(1)}% Realized Margin` : 'Net Bottomline'}
            </span>
          </div>

          <div 
            onClick={() => onNavigate && onNavigate('repairs')}
            className="bg-white p-4 rounded-lg border border-[#e6e5e1] shadow-xs cursor-pointer hover:border-[#c2410c] transition-colors"
          >
            <div className="flex items-center justify-between">
              <span className="text-[0.78rem] font-bold text-[#374151] uppercase tracking-wider">Workshop Expenses</span>
              <span className="p-1.5 rounded-md bg-[#fff7ed] text-[#c2410c]"><Wrench size={16} /></span>
            </div>
            <span className="text-xl sm:text-2xl font-extrabold text-[#c2410c] mt-2 block num-tabular">{fmtINR(totalRepairExpenses)}</span>
            <span className="text-[0.8rem] font-semibold text-[#4b5563] mt-1 block">Workshop labour &amp; refurbishment</span>
          </div>
        </div>
      </div>

      {/* SECTION 3: FINANCE, LOANS & DELINQUENCY (4 KPIs) */}
      <div>
        <div className="flex flex-wrap items-center justify-between gap-2 mb-3.5 px-3.5 sm:px-4 py-3 bg-purple-50/70 dark:bg-purple-950/40 border border-purple-200/70 dark:border-purple-900/40 rounded-xl shadow-2xs">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="w-2.5 h-2.5 rounded-full bg-[#7e22ce] shrink-0"></span>
            <h2 className="text-[0.8rem] sm:text-[0.82rem] font-bold text-purple-950 dark:text-purple-200 uppercase tracking-wider">
              3. Institutional Finance &amp; Loan Book
            </h2>
          </div>
          <button
            onClick={() => onNavigate && onNavigate('finance-accounts')}
            className="text-xs font-bold text-[#7e22ce] dark:text-purple-400 hover:underline flex items-center gap-1 whitespace-nowrap shrink-0"
          >
            <span>View Finance Book</span>
            <span>&rarr;</span>
          </button>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5 sm:gap-6">
          <div 
            onClick={() => onNavigate && onNavigate('finance-accounts')}
            className="bg-white p-4 rounded-lg border border-[#e6e5e1] shadow-xs cursor-pointer hover:border-[#15803d] transition-colors"
          >
            <div className="flex items-center justify-between">
              <span className="text-[0.78rem] font-bold text-[#374151] uppercase tracking-wider">EMI Collections</span>
              <span className="p-1.5 rounded-md bg-[#f0fdf4] text-[#15803d]"><ArrowDownRight size={16} /></span>
            </div>
            <span className="text-xl sm:text-2xl font-extrabold text-[#15803d] mt-2 block num-tabular">{fmtINR(emiCollections)}</span>
            <span className="text-[0.8rem] font-semibold text-[#4b5563] mt-1 block">Realized EMI collections</span>
          </div>

          <div 
            onClick={() => onNavigate && onNavigate('finance-accounts')}
            className="bg-white p-4 rounded-lg border border-[#e6e5e1] shadow-xs cursor-pointer hover:border-[#c81e1e] transition-colors"
          >
            <div className="flex items-center justify-between">
              <span className="text-[0.78rem] font-bold text-[#374151] uppercase tracking-wider">EMI Outstanding</span>
              <span className="p-1.5 rounded-md bg-[#fef2f2] text-[#c81e1e]"><Clock size={16} /></span>
            </div>
            <span className="text-xl sm:text-2xl font-extrabold text-[#c81e1e] mt-2 block num-tabular">{fmtINR(emiOutstanding)}</span>
            <span className="text-[0.8rem] font-semibold text-[#4b5563] mt-1 block">Uncollected principal &amp; interest</span>
          </div>

          <div 
            onClick={() => onNavigate && onNavigate('finance-accounts')}
            className="bg-white p-4 rounded-lg border border-[#e6e5e1] shadow-xs cursor-pointer hover:border-[#c2410c] transition-colors"
          >
            <div className="flex items-center justify-between">
              <span className="text-[0.78rem] font-bold text-[#374151] uppercase tracking-wider">Overdue &amp; Bounced</span>
              <span className="p-1.5 rounded-md bg-[#fff7ed] text-[#c2410c]"><AlertTriangle size={16} /></span>
            </div>
            <div className="flex items-baseline gap-2 mt-2">
              <span className="text-xl sm:text-2xl font-extrabold text-[#c2410c] num-tabular">{overdueAccounts}</span>
              {bouncedAccounts > 0 && (
                <span className="text-[0.68rem] font-bold px-2 py-0.5 rounded-full bg-rose-100 text-rose-700 border border-rose-300">
                  {bouncedAccounts} Bounced
                </span>
              )}
            </div>
            <span className="text-[0.8rem] font-semibold text-[#4b5563] mt-1 block">
              {bouncedAccounts > 0 ? `⚠️ ${bouncedEmiCount} Cheque/ECS Bounced cases` : 'Accounts requiring collection notice'}
            </span>
          </div>

          <div 
            onClick={() => onNavigate && onNavigate('paper-finance')}
            className="bg-white p-4 rounded-lg border border-[#e6e5e1] shadow-xs cursor-pointer hover:border-[#1d4ed8] transition-colors"
          >
            <div className="flex items-center justify-between">
              <span className="text-[0.78rem] font-bold text-[#374151] uppercase tracking-wider">Refinance &amp; Cash Loans</span>
              <span className="p-1.5 rounded-md bg-[#eff6ff] text-[#1d4ed8]"><Landmark size={16} /></span>
            </div>
            <div className="text-xl sm:text-2xl font-extrabold text-[#141413] mt-2 num-tabular">
              <span className="text-[#1d4ed8]">{activeLoans} Active</span>
              <span className="text-[#64748b] text-xs font-semibold"> / {closedLoans} Closed</span>
            </div>
            <span className="text-[0.8rem] font-semibold text-[#4b5563] mt-1 block">Collateralized Cash Loan Portfolio</span>
          </div>
        </div>
      </div>

      {/* SECTION 4: TRANSFERS, RTO & INVENTORY ALERTS (4 KPIs) */}
      <div>
        <div className="flex flex-wrap items-center justify-between gap-2 mb-3.5 px-3.5 sm:px-4 py-3 bg-amber-50/70 dark:bg-amber-950/40 border border-amber-200/70 dark:border-amber-900/40 rounded-xl shadow-2xs">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="w-2.5 h-2.5 rounded-full bg-[#c2410c] shrink-0"></span>
            <h2 className="text-[0.8rem] sm:text-[0.82rem] font-bold text-amber-950 dark:text-amber-200 uppercase tracking-wider">
              4. Operational Compliance &amp; Spare Stock Alerts
            </h2>
          </div>
          <button
            onClick={() => onNavigate && onNavigate('transfers')}
            className="text-xs font-bold text-[#c2410c] dark:text-amber-400 hover:underline flex items-center gap-1 whitespace-nowrap shrink-0"
          >
            <span>RTO Dashboard</span>
            <span>&rarr;</span>
          </button>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5 sm:gap-6">
          <div 
            onClick={() => onNavigate && onNavigate('transfers')}
            className="bg-white p-4 rounded-lg border border-[#e6e5e1] shadow-xs cursor-pointer hover:border-[#c2410c] transition-colors"
          >
            <div className="flex items-center justify-between">
              <span className="text-[0.78rem] font-bold text-[#374151] uppercase tracking-wider">Pending Transfers</span>
              <span className="p-1.5 rounded-md bg-[#fff7ed] text-[#c2410c]"><FileText size={16} /></span>
            </div>
            <span className="text-xl sm:text-2xl font-extrabold text-[#c2410c] mt-2 block num-tabular">{pendingOwnershipTransfers}</span>
            <span className="text-[0.8rem] font-semibold text-[#4b5563] mt-1 block">Form 29/30 RTO files</span>
          </div>

          <div 
            onClick={() => onNavigate && onNavigate('rto')}
            className="bg-white p-4 rounded-lg border border-[#e6e5e1] shadow-xs cursor-pointer hover:border-[#1d4ed8] transition-colors"
          >
            <div className="flex items-center justify-between">
              <span className="text-[0.78rem] font-bold text-[#374151] uppercase tracking-wider">Pending RTO Work</span>
              <span className="p-1.5 rounded-md bg-[#eff6ff] text-[#1d4ed8]"><Clock size={16} /></span>
            </div>
            <span className="text-xl sm:text-2xl font-extrabold text-[#1d4ed8] mt-2 block num-tabular">{pendingRtoWork}</span>
            <span className="text-[0.8rem] font-semibold text-[#4b5563] mt-1 block">Tax, PUC, NOC, Challans</span>
          </div>

          <div 
            onClick={() => onNavigate && onNavigate('parts')}
            className="bg-white p-4 rounded-lg border border-[#e6e5e1] shadow-xs cursor-pointer hover:border-[#c81e1e] transition-colors"
          >
            <div className="flex items-center justify-between">
              <span className="text-[0.78rem] font-bold text-[#374151] uppercase tracking-wider">Low Stock Spares</span>
              <span className={`p-1.5 rounded-md ${lowStockItems > 0 ? 'bg-[#fef2f2] text-[#c81e1e]' : 'bg-[#f0fdf4] text-[#15803d]'}`}><Package size={16} /></span>
            </div>
            <span className={`text-xl sm:text-2xl font-extrabold mt-2 block num-tabular ${lowStockItems > 0 ? 'text-[#c81e1e]' : 'text-[#15803d]'}`}>
              {lowStockItems} SKUs
            </span>
            <span className="text-[0.8rem] font-semibold text-[#4b5563] mt-1 block">Below reorder threshold</span>
          </div>

          <div 
            onClick={() => onNavigate && onNavigate('collections')}
            className="bg-white p-4 rounded-lg border border-[#e6e5e1] shadow-xs cursor-pointer hover:border-[#15803d] transition-colors"
          >
            <div className="flex items-center justify-between">
              <span className="text-[0.78rem] font-bold text-[#374151] uppercase tracking-wider">Cashbook Liquidity</span>
              <span className="p-1.5 rounded-md bg-[#f0fdf4] text-[#15803d]"><CreditCard size={16} /></span>
            </div>
            <span className="text-xl sm:text-2xl font-extrabold text-[#15803d] mt-2 block num-tabular">
              {fmtINR(d.cashbook?.netPosition || 0)}
            </span>
            <span className="text-[0.8rem] font-semibold text-[#4b5563] mt-1 block">Net liquid funds in hand</span>
          </div>
        </div>
      </div>

      {/* SECTION 5: LIVE COMPLIANCE & CUSTOMER WARRANTY RADAR (2-Column Grid) */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* WIDGET 1: 30-Day After-Sale Warranty Watchlist */}
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-blue-200/80 dark:border-blue-900/60 shadow-xs p-4 sm:p-5">
          <div className="flex flex-wrap items-start sm:items-center justify-between gap-2 pb-3 mb-3 border-b border-blue-100 dark:border-blue-900/40">
            <div className="flex items-start sm:items-center gap-2 min-w-0 flex-1">
              <span className="p-1.5 rounded-lg bg-blue-50 dark:bg-blue-950 text-blue-600 dark:text-blue-400 shrink-0">
                <ShieldCheck size={17} />
              </span>
              <div className="min-w-0">
                <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100 flex flex-wrap items-center gap-1.5 sm:gap-2">
                  <span>1-Month Warranty Watchlist</span>
                  <span className="px-2 py-0.5 rounded-full text-[0.68rem] font-extrabold bg-blue-100 text-blue-800 dark:bg-blue-900/60 dark:text-blue-300 whitespace-nowrap shrink-0">
                    {warrantyWatchlist.length} Active
                  </span>
                </h3>
                <p className="text-[0.72rem] text-slate-500 dark:text-slate-400 font-medium mt-0.5">
                  Recently sold vehicles in 30-day showroom warranty window
                </p>
              </div>
            </div>
            <button
              onClick={() => onNavigate && onNavigate('sales')}
              className="text-xs font-bold text-blue-600 dark:text-blue-400 hover:underline flex items-center gap-1 whitespace-nowrap shrink-0"
            >
              <span>Sales Book</span>
              <span>&rarr;</span>
            </button>
          </div>

          {warrantyWatchlist.length === 0 ? (
            <div className="py-6 text-center text-xs text-slate-500">
              No vehicles currently under active 30-day warranty window.
            </div>
          ) : (
            <div className="space-y-2.5 max-h-[260px] overflow-y-auto pr-1">
              {warrantyWatchlist.slice(0, 5).map((w, idx) => (
                <div
                  key={idx}
                  className="flex items-center justify-between p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700/60 hover:border-blue-300 transition-colors"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-xs text-slate-900 dark:text-slate-100 truncate">
                        {w.vehicleName}
                      </span>
                      <span className="px-1.5 py-0.5 rounded font-mono text-[0.65rem] font-bold bg-amber-100 text-amber-900 border border-amber-300">
                        {w.registrationNumber}
                      </span>
                    </div>
                    <div className="text-[0.7rem] text-slate-500 dark:text-slate-400 mt-0.5 flex items-center gap-2">
                      <span>👤 {w.customerName}</span>
                      <span>·</span>
                      <span>📞 {w.customerPhone || 'N/A'}</span>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 pl-3">
                    <div className="text-right">
                      <span className="px-2 py-0.5 rounded-full text-[0.68rem] font-extrabold bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300 block">
                        {w.daysRemaining}d Left
                      </span>
                      {w.claimsCost > 0 && (
                        <span className="text-[0.65rem] font-bold text-red-600 block mt-0.5">
                          Claims: {fmtINR(w.claimsCost)}
                        </span>
                      )}
                    </div>
                    {w.customerPhone && (
                      <button
                        onClick={() => openWhatsApp(w.customerPhone, `Namaste ${w.customerName} ji! Maa Durga Automobile se hum aapki gaadi ${w.vehicleName} (${w.registrationNumber}) ke 1-Month Warranty status aur performance feedback ke sambandh me contact kar rahe hain. Gaadi kaisa chal raha hai? Kisi service ki zaroorat ho toh batayein!`)}
                        title="Customer Warranty Follow-up via WhatsApp"
                        className="p-1.5 rounded-lg bg-[#25D366]/10 text-[#25D366] hover:bg-[#25D366] hover:text-white transition-all"
                      >
                        <WhatsAppIcon size={14} />
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* WIDGET 2: RTO PUC & Road Tax Compliance Radar */}
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-amber-200/80 dark:border-amber-900/60 shadow-xs p-4 sm:p-5">
          <div className="flex flex-wrap items-start sm:items-center justify-between gap-2 pb-3 mb-3 border-b border-amber-100 dark:border-amber-900/40">
            <div className="flex items-start sm:items-center gap-2 min-w-0 flex-1">
              <span className="p-1.5 rounded-lg bg-amber-50 dark:bg-amber-950 text-amber-600 dark:text-amber-400 shrink-0">
                <BellRing size={17} />
              </span>
              <div className="min-w-0">
                <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100 flex flex-wrap items-center gap-1.5 sm:gap-2">
                  <span>RTO PUC &amp; Tax Compliance Radar</span>
                  <span className="px-2 py-0.5 rounded-full text-[0.68rem] font-extrabold bg-amber-100 text-amber-800 dark:bg-amber-900/60 dark:text-amber-300 whitespace-nowrap shrink-0">
                    {pucAlerts.length} Pending
                  </span>
                </h3>
                <p className="text-[0.72rem] text-slate-500 dark:text-slate-400 font-medium mt-0.5">
                  Pollution Under Control &amp; Road Tax renewals currently with RTO
                </p>
              </div>
            </div>
            <button
              onClick={() => onNavigate && onNavigate('rto')}
              className="text-xs font-bold text-amber-700 dark:text-amber-400 hover:underline flex items-center gap-1 whitespace-nowrap shrink-0"
            >
              <span>RTO Section</span>
              <span>&rarr;</span>
            </button>
          </div>

          {pucAlerts.length === 0 ? (
            <div className="py-6 text-center text-xs text-slate-500">
              Zero pending PUC / Road Tax services in pipeline. All fleet filings cleared!
            </div>
          ) : (
            <div className="space-y-2.5 max-h-[260px] overflow-y-auto pr-1">
              {pucAlerts.slice(0, 5).map((r, idx) => (
                <div
                  key={idx}
                  className="flex items-center justify-between p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700/60 hover:border-amber-300 transition-colors"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-xs text-slate-900 dark:text-slate-100">
                        {r.serviceType}
                      </span>
                      <span className="px-1.5 py-0.5 rounded font-mono text-[0.65rem] font-bold bg-slate-200 dark:bg-slate-700 text-slate-900 dark:text-slate-100">
                        {r.registrationNumber}
                      </span>
                    </div>
                    <div className="text-[0.7rem] text-slate-500 dark:text-slate-400 mt-0.5">
                      <span>{r.detail || `Assigned: ${r.agentName || 'RTO Agent'}`}</span>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 pl-3">
                    <span className="px-2 py-0.5 rounded-full text-[0.68rem] font-bold bg-amber-100 text-amber-900 dark:bg-amber-950 dark:text-amber-300">
                      {r.kind === 'expired' ? 'Expired' : r.kind === 'missing' ? 'No PUC' : `${r.daysPending || 1}d in RTO`}
                    </span>
                    <button
                      onClick={() => onNavigate && onNavigate('rto')}
                      className="p-1.5 rounded-lg bg-slate-200/60 hover:bg-slate-300 text-slate-700 dark:bg-slate-700 dark:hover:bg-slate-600 dark:text-slate-200 transition-all"
                      title="Open RTO Management"
                    >
                      <ExternalLink size={13} />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Recent Sales Orders Feed */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-[#e6e5e1] dark:border-slate-800 shadow-xs p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-4 px-3.5 sm:px-4 py-3 bg-slate-100/80 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700/60 rounded-xl">
          <div className="min-w-0">
            <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100 uppercase tracking-wider">Recent Vehicle Sales Deals</h3>
            <p className="text-xs text-[#4b5563] dark:text-slate-400 font-medium">Executed showroom sales &amp; deal profits</p>
          </div>
          <button
            onClick={() => onNavigate && onNavigate('sales')}
            className="text-xs font-bold text-[#1d4ed8] dark:text-blue-400 hover:underline whitespace-nowrap shrink-0"
          >
            View All Deals &rarr;
          </button>
        </div>

        {recentSales.length === 0 ? (
          <div className="py-8 text-center text-xs text-[#8a8882]">
            No sales executed yet. Click "Execute Sale Order" to log a vehicle handover.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="border-b border-[#e6e5e1] text-[#374151] font-bold text-[0.75rem] uppercase">
                  <th className="py-3 px-3.5">Invoice #</th>
                  <th className="py-3 px-3.5">Vehicle &amp; Reg Plate</th>
                  <th className="py-3 px-3.5">Customer / Contact</th>
                  <th className="py-3 px-3.5 text-right">Selling Price</th>
                  <th className="py-3 px-3.5 text-right">Landed Profit</th>
                  <th className="py-3 px-3.5 text-right">Official Document</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#f0efe9]">
                {recentSales.map(s => {
                  const sp = Number(s.sellingPrice || s.totalAmount || 0);
                  const prof = Number(s.netProfit !== undefined ? s.netProfit : (s.profit || 0));
                  const regNo = s.registrationNumber || s.registrationNo || 'UNREGISTERED';
                  return (
                    <tr key={s._id || s.id} className="hover:bg-[#fbfbfa] transition-colors">
                      <td className="py-3 px-3.5 font-mono font-bold text-[#141413]">
                        {s.invoiceNo || s.saleId}
                      </td>
                      <td className="py-3 px-3.5">
                        <div className="font-bold text-[#141413]">{s.vehicleName}</div>
                        <div className="mt-1">
                          <span className="vehicle-plate-badge text-[0.72rem]">
                            {regNo}
                          </span>
                        </div>
                      </td>
                      <td className="py-3 px-3.5">
                        <div className="font-bold text-[#141413]">{s.customerName}</div>
                        <div className="text-[0.75rem] text-[#4b5563] font-medium">{s.customerPhone || 'N/A'}</div>
                      </td>
                      <td className="py-3 px-3.5 text-right font-extrabold text-[#141413] num-tabular">
                        {fmtINR(sp)}
                      </td>
                      <td className="py-3 px-3.5 text-right font-extrabold text-[#15803d] num-tabular">
                        +{fmtINR(prof)}
                      </td>
                      <td className="py-3 px-3.5 text-right">
                        <button
                          onClick={() => onViewInvoice && onViewInvoice(s)}
                          className="px-3 py-1.5 text-xs font-bold bg-[#f0efe9] hover:bg-[#e6e5e1] text-[#141413] rounded-md transition-colors"
                        >
                          View Invoice
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
