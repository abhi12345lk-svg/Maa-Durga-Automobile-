import React, { useState, useEffect } from 'react';
import { 
  Plus, Search, Eye, FileText, Trash2, CreditCard, 
  CheckCircle2, Clock, DollarSign, TrendingUp, TrendingDown, Receipt, X,
  Shield, ShieldCheck, Wrench, AlertTriangle, Printer, Sparkles, Check, ChevronRight
} from 'lucide-react';
import { canDeleteRecord, canCreateSale } from '../utils/permissions';
import { api } from '../api';
import { shareWorkProofSummary, openWhatsApp } from '../utils/whatsapp';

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

export default function Sales({ 
  activeTab,
  sales = [], 
  onAddSale, 
  onDeleteSale, 
  onViewInvoice,
  onRecordPayment,
  onRefreshSales,
  currentUser
}) {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');

  // Warranty Claim State
  const [selectedSaleForWarranty, setSelectedSaleForWarranty] = useState(null);
  const [isWarrantyModalOpen, setIsWarrantyModalOpen] = useState(false);
  const [warrantySubmitting, setWarrantySubmitting] = useState(false);
  const [warrantyError, setWarrantyError] = useState('');
  const [availableParts, setAvailableParts] = useState([]);
  const [warrantyForm, setWarrantyForm] = useState({
    customerComplaint: '',
    partsCost: 0,
    labourCost: 0,
    technicianName: 'Workshop Mechanic',
    resolutionSummary: '',
    costBorneBy: 'Dealership (Warranty Cost)',
    selectedPartId: '',
    selectedPartQty: 1
  });

  // Pre-Delivery Work Proof & Warranty Certificate State
  const [selectedSaleForWorkProof, setSelectedSaleForWorkProof] = useState(null);
  const [workProofData, setWorkProofData] = useState(null);
  const [workProofLoading, setWorkProofLoading] = useState(false);
  const [isWorkProofModalOpen, setIsWorkProofModalOpen] = useState(false);

  // Load parts inventory for warranty spare replacement
  useEffect(() => {
    api.getParts().then(res => {
      const list = res?.data || (Array.isArray(res) ? res : []);
      setAvailableParts(list);
    }).catch(() => {});
  }, []);

  useEffect(() => {
    if (activeTab === 'outstanding-ledger') setStatusFilter('Pending');
    else if (activeTab === 'sales-receipts' || activeTab === 'workshop-receipts') setStatusFilter('Paid');
    else setStatusFilter('All');
  }, [activeTab]);

  const safeSales = Array.isArray(sales) ? sales : (Array.isArray(sales?.data) ? sales.data : []);

  const filtered = safeSales.filter(s => {
    const q = search.toLowerCase();
    const matchSearch = 
      `${s.invoiceNo || s.invoice_number || ''} ${s.saleId || s.saleOrderNumber || ''} ${s.customerName || s.customer_name || ''} ${s.vehicleName || s.vehicle_name || ''} ${s.registrationNumber || s.registrationNo || s.registration_no || ''}`
        .toLowerCase()
        .includes(q);
    
    if (!matchSearch) return false;
    if (statusFilter === 'All') return true;
    if (statusFilter === 'Paid') return Number(s.balanceDue ?? s.balance_due ?? 0) <= 0.01;
    if (statusFilter === 'Pending') return Number(s.balanceDue ?? s.balance_due ?? 0) > 0.01;
    return s.status === statusFilter || s.invoiceStatus === statusFilter;
  });

  const totalGross = safeSales.reduce((sum, s) => sum + Number(s.sellingPrice || s.totalAmount || s.total_amount || 0), 0);
  const totalInvestment = safeSales.reduce((sum, s) => sum + Number(s.totalInvestment || s.totalCost || s.total_cost || 0) + Number(s.warrantyClaimsCost || 0), 0);
  const totalCollected = safeSales.reduce((sum, s) => sum + Number(s.paidAmount || s.paid_amount || s.downPayment || 0), 0);
  const totalOutstanding = safeSales.reduce((sum, s) => sum + Math.max(0, Number(s.balanceDue ?? (Number(s.sellingPrice || s.totalAmount || 0) - Number(s.paidAmount || 0)))), 0);
  const totalWarrantyClaims = safeSales.reduce((sum, s) => sum + Number(s.warrantyClaimsCost || 0), 0);
  const totalProfit = safeSales.reduce((sum, s) => {
    const p = Number(s.adjustedNetProfit !== undefined ? s.adjustedNetProfit : (s.netProfit !== undefined ? s.netProfit : (Number(s.sellingPrice || 0) - Number(s.totalInvestment || 0))));
    return sum + p;
  }, 0);

  // Open Warranty Claim Modal
  const handleOpenWarranty = (sale) => {
    setSelectedSaleForWarranty(sale);
    setWarrantyError('');
    setWarrantyForm({
      customerComplaint: '',
      partsCost: 0,
      labourCost: 0,
      technicianName: 'Workshop Head Mechanic',
      resolutionSummary: '',
      costBorneBy: 'Dealership (Warranty Cost)',
      selectedPartId: '',
      selectedPartQty: 1
    });
    setIsWarrantyModalOpen(true);
  };

  // Submit Warranty Claim
  const handleSubmitWarranty = async (e) => {
    e.preventDefault();
    if (!warrantyForm.customerComplaint) {
      setWarrantyError('Please enter the customer complaint description.');
      return;
    }
    setWarrantySubmitting(true);
    setWarrantyError('');
    try {
      const partsReplaced = [];
      if (warrantyForm.selectedPartId) {
        const found = availableParts.find(p => p._id === warrantyForm.selectedPartId || p.partId === warrantyForm.selectedPartId);
        if (found) {
          partsReplaced.push({
            partId: found._id,
            partName: found.partName || found.name,
            quantity: Number(warrantyForm.selectedPartQty || 1),
            unitCost: Number(found.purchasePrice || found.unitCost || 0)
          });
        }
      }

      await api.recordWarrantyClaim(selectedSaleForWarranty._id || selectedSaleForWarranty.saleId, {
        customerComplaint: warrantyForm.customerComplaint,
        partsCost: Number(warrantyForm.partsCost || 0),
        labourCost: Number(warrantyForm.labourCost || 0),
        technicianName: warrantyForm.technicianName,
        resolutionSummary: warrantyForm.resolutionSummary,
        costBorneBy: warrantyForm.costBorneBy,
        partsReplaced
      });

      setIsWarrantyModalOpen(false);
      setSelectedSaleForWarranty(null);
      if (onRefreshSales) onRefreshSales();
      else window.location.reload();
    } catch (err) {
      setWarrantyError(err.message || 'Failed to record warranty claim');
    } finally {
      setWarrantySubmitting(false);
    }
  };

  // Open Pre-Delivery Work Proof & Warranty Certificate Modal
  const handleOpenWorkProof = async (sale) => {
    const regNo = sale.registrationNumber || sale.registrationNo;
    setSelectedSaleForWorkProof(sale);
    setIsWorkProofModalOpen(true);
    setWorkProofLoading(true);
    try {
      const res = await api.getVehicleWorkProof(regNo);
      setWorkProofData(res?.data || res);
    } catch (err) {
      console.error('Failed to load work proof sheet:', err);
    } finally {
      setWorkProofLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-[#e6e5e1] pb-5">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-2xl sm:text-3xl font-bold text-[#141413] tracking-tight">Vehicle Selling &amp; Profit/Loss Management</h1>
            <span className="px-2.5 py-1 text-[0.75rem] font-bold bg-[#f0efe9] text-[#44403c] rounded border border-[#d6d3d1]">
              Module 1
            </span>
          </div>
          <p className="text-[0.875rem] font-medium text-[#4b5563] mt-1">
            Vehicle sales orders, profit/loss &amp; tax invoicing.
          </p>
        </div>
        <button
          onClick={onAddSale}
          className="inline-flex items-center justify-center gap-2 bg-[#141413] hover:bg-[#2b2a27] text-white px-4 py-2.5 rounded-lg text-xs font-bold tracking-wide transition-colors shadow-xs"
        >
          <Plus size={15} />
          Execute Vehicle Sale
        </button>
      </div>

      {/* KPI Counters — Spacious & Balanced */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-5">
        <div className="settings-card panel-card p-5 rounded-2xl shadow-xs border">
          <span className="text-xs font-bold text-[#374151] dark:text-slate-300 uppercase tracking-wider block">Contracted Sales</span>
          <span className="text-2xl font-black text-[#1d4ed8] dark:text-blue-400 mt-2 block">₹{totalGross.toLocaleString('en-IN')}</span>
          <span className="text-xs font-semibold text-[#4b5563] dark:text-slate-400 mt-1 block">{sales.length} Deals Executed</span>
        </div>

        <div className="settings-card panel-card p-5 rounded-2xl shadow-xs border">
          <span className="text-xs font-bold text-[#374151] dark:text-slate-300 uppercase tracking-wider block">Total Landed Investment</span>
          <span className="text-2xl font-black text-[#475569] dark:text-slate-300 mt-2 block">₹{totalInvestment.toLocaleString('en-IN')}</span>
          <span className="text-xs font-semibold text-[#4b5563] dark:text-slate-400 mt-1 block">Purchase, repair, and warranty</span>
        </div>

        <div className="settings-card panel-card p-5 rounded-2xl shadow-xs border">
          <span className="text-xs font-bold text-[#374151] dark:text-slate-300 uppercase tracking-wider block">Net Realized Profit</span>
          <span className={`text-2xl font-black mt-2 block ${totalProfit >= 0 ? 'text-[#15803d] dark:text-emerald-400' : 'text-[#c81e1e] dark:text-rose-400'}`}>
            {totalProfit >= 0 ? `+₹${totalProfit.toLocaleString('en-IN')}` : `-₹${Math.abs(totalProfit).toLocaleString('en-IN')}`}
          </span>
          <span className="text-xs font-semibold text-[#4b5563] dark:text-slate-400 mt-1 block">
            {totalGross > 0 ? `${((totalProfit / totalGross) * 100).toFixed(1)}% Realized Margin` : 'Net Landed Margin'}
          </span>
        </div>

        <div className="settings-card panel-card p-5 rounded-2xl shadow-xs border">
          <span className="text-xs font-bold text-[#374151] dark:text-slate-300 uppercase tracking-wider block">1-Mo. Warranty Cost</span>
          <span className={`text-2xl font-black mt-2 block ${totalWarrantyClaims > 0 ? 'text-amber-600 dark:text-amber-400' : 'text-slate-600 dark:text-slate-400'}`}>
            ₹{totalWarrantyClaims.toLocaleString('en-IN')}
          </span>
          <span className="text-xs font-semibold text-[#4b5563] dark:text-slate-400 mt-1 block">
            After-Sale Claims Incurred
          </span>
        </div>

        <div className="settings-card panel-card p-5 rounded-2xl shadow-xs border">
          <span className="text-xs font-bold text-[#374151] dark:text-slate-300 uppercase tracking-wider block">Outstanding Balance</span>
          <span className={`text-2xl font-black mt-2 block ${totalOutstanding > 0 ? 'text-[#c2410c] dark:text-amber-400' : 'text-[#15803d] dark:text-emerald-400'}`}>
            ₹{totalOutstanding.toLocaleString('en-IN')}
          </span>
          <span className="text-xs font-semibold text-[#4b5563] dark:text-slate-400 mt-1 block">Receivable Invoices</span>
        </div>
      </div>

      {/* Control Bar */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-4 settings-card panel-card p-4 sm:p-5 rounded-2xl shadow-xs border">
        <div className="relative flex-1">
          <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#8a8882]" />
          <input
            type="text"
            placeholder="Search invoice #, customer name, vehicle, or reg no.."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full bg-[#fbfbfa] border border-[#e6e5e1] rounded-lg pl-9 pr-3 py-1.5 text-xs text-[#141413] focus:outline-none focus:border-[#141413]"
          />
        </div>
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 sm:pb-0">
          {['All', 'Paid', 'Pending'].map(s => (
            <button
              key={s}
              onClick={() => setStatusFilter(s)}
              className={`px-3 py-1.5 text-xs font-medium rounded-lg whitespace-nowrap transition-colors ${
                statusFilter === s
                  ? 'bg-[#141413] text-white'
                  : 'bg-[#fbfbfa] text-[#7a7872] hover:bg-[#f0efe9] border border-[#e6e5e1]'
              }`}
            >
              {s === 'All' ? 'All Invoices' : s === 'Paid' ? 'Fully Paid' : 'Pending Balance'}
            </button>
          ))}
        </div>
      </div>

      {/* SECTION BANNER: Executed Vehicle Sales Orders & Profit/Loss Register */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 bg-emerald-50/70 dark:bg-emerald-950/40 border border-emerald-200/70 dark:border-emerald-900/40 rounded-xl shadow-2xs">
        <div className="flex items-center gap-2.5">
          <span className="w-2.5 h-2.5 rounded-full bg-[#15803d]"></span>
          <h2 className="text-[0.82rem] font-bold text-emerald-950 dark:text-emerald-200 uppercase tracking-wider">
            Executed Vehicle Deals &amp; Profit Ledger
          </h2>
          <span className="text-xs font-semibold px-2 py-0.5 rounded-md bg-emerald-100/80 dark:bg-emerald-900/60 text-emerald-800 dark:text-emerald-300">
            {safeSales.length} Deals Executed
          </span>
        </div>
        <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
          GST Invoices &amp; Margin Realization
        </div>
      </div>

      {/* Sales Table */}
      <div className="bg-white rounded-xl border border-[#e6e5e1] shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-[#fbfbfa] border-b border-[#e6e5e1] text-[#7a7872] uppercase tracking-wider font-semibold text-[0.68rem]">
                <th className="py-3 px-4">Invoice # & Date</th>
                <th className="py-3 px-4">Vehicle & Reg No</th>
                <th className="py-3 px-4">Purchaser Customer</th>
                <th className="py-3 px-4 text-right">Total Investment</th>
                <th className="py-3 px-4 text-right">Selling Price</th>
                <th className="py-3 px-4 text-right">Net Profit / Loss</th>
                <th className="py-3 px-4 text-right">Paid / Balance Due</th>
                <th className="py-3 px-4">Status & Docs</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#f0efe9]">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={9} className="py-12 text-center text-[#8a8882]">
                    No vehicle sales orders found matching criteria. Click "Execute Vehicle Sale" to record a deal.
                  </td>
                </tr>
              ) : (
                filtered.map((sale) => {
                  const sPrice = Number(sale.sellingPrice || sale.totalAmount || sale.final_price || 0);
                  const baseInv = Number(sale.totalInvestment || sale.totalCost || sale.total_cost || (sPrice * 0.85));
                  const wCost = Number(sale.warrantyClaimsCost || 0);
                  const inv = baseInv + wCost;
                  const origProfit = Number(sale.netProfit !== undefined ? sale.netProfit : (sale.profit !== undefined ? sale.profit : (sPrice - baseInv)));
                  const profit = Number(sale.adjustedNetProfit !== undefined ? sale.adjustedNetProfit : (origProfit - wCost));
                  const paid = Number(sale.paidAmount || sale.paid_amount || sale.downPayment || 0);
                  const balance = Math.max(0, Number(sale.balanceDue ?? (sPrice - paid)));
                  const isSettled = balance <= 0.01;
                  const reg = sale.registrationNumber || sale.registrationNo || sale.registration_no || 'N/A';

                  // Calculate 1-Month warranty active status
                  let warrantyDaysRemaining = 0;
                  let isWarrantyActive = false;
                  if (sale.saleDate) {
                    const elapsedDays = Math.floor((new Date() - new Date(sale.saleDate)) / (1000 * 60 * 60 * 24));
                    const period = sale.warrantyPeriodDays || 30;
                    warrantyDaysRemaining = Math.max(0, period - elapsedDays);
                    isWarrantyActive = elapsedDays <= period;
                  }

                  return (
                    <tr key={sale._id || sale.id} className="hover:bg-[#fbfbfa] transition-colors">
                      <td className="py-3.5 px-4 font-mono">
                        <div 
                          onClick={() => onViewInvoice && onViewInvoice(sale)}
                          className="font-bold text-[#141413] hover:text-[#2563eb] cursor-pointer flex items-center gap-1.5"
                        >
                          <Receipt size={14} className="text-[#c81e1e]" />
                          {sale.invoiceNo || sale.saleId}
                        </div>
                        <div className="text-xs text-[#8a8882] mt-0.5">
                          {sale.saleDate || sale.sellingDate || (sale.createdAt ? new Date(sale.createdAt).toLocaleDateString('en-IN') : '—')}
                        </div>
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="font-bold text-[#141413]">{sale.vehicleName || 'Vehicle'}</div>
                        <div className="mt-1"><span className="vehicle-plate-badge">{reg}</span></div>
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="font-bold text-[#141413]">{sale.customerName || 'Valued Customer'}</div>
                        <div className="text-xs text-[#7a7872]">{sale.customerPhone || 'N/A'}</div>
                      </td>
                      <td className="py-3.5 px-4 text-right num-tabular">
                        <div className="font-semibold text-[#141413]">₹{inv.toLocaleString('en-IN')}</div>
                        <div className="text-xs text-[#8a8882]" title="Purchase price stays. Warranty complaint is added into what was spent.">
                          {wCost > 0 ? `Kharcha · warranty ₹${wCost.toLocaleString('en-IN')}` : 'Landed Cost'}
                        </div>
                      </td>
                      <td className="py-3.5 px-4 text-right num-tabular">
                        <div className="font-black text-[#141413] text-sm">₹{sPrice.toLocaleString('en-IN')}</div>
                        <div className="text-xs text-[#8a8882]">{sale.paymentMode || 'Cash'}</div>
                      </td>
                      <td className="py-3.5 px-4 text-right num-tabular">
                        <span className={`inline-block font-extrabold text-sm ${profit >= 0 ? 'text-[#137333] dark:text-emerald-400' : 'text-[#c81e1e] dark:text-red-400'}`}>
                          {profit >= 0 ? `+₹${profit.toLocaleString('en-IN')}` : `-₹${Math.abs(profit).toLocaleString('en-IN')}`}
                        </span>
                        <div className="text-xs text-[#8a8882]">
                          {sPrice > 0 ? `${((profit / sPrice) * 100).toFixed(1)}%` : '0%'} Margin
                        </div>
                        {wCost > 0 && (
                          <div className="text-[0.62rem] text-amber-700 dark:text-amber-400 font-bold mt-0.5">
                            -₹{wCost.toLocaleString('en-IN')} warranty adj.
                          </div>
                        )}
                      </td>
                      <td className="py-3.5 px-4 text-right num-tabular">
                        <div className="font-bold text-[#137333] dark:text-emerald-400">Paid: ₹{paid.toLocaleString('en-IN')}</div>
                        <div className={`text-xs font-black mt-0.5 ${isSettled ? 'text-[#137333] dark:text-emerald-400' : 'text-[#c81e1e] dark:text-red-400'}`}>
                          {isSettled ? 'Settled (₹0 Due)' : `Due: ₹${balance.toLocaleString('en-IN')}`}
                        </div>
                      </td>
                      <td className="py-3.5 px-4">
                        <span className={`px-2 py-0.5 rounded-full text-[0.65rem] font-semibold ${
                          isSettled ? 'bg-[#e6f4ea] text-[#137333]' : 'bg-amber-100 text-amber-800'
                        }`}>
                          {isSettled ? 'Settled' : 'Pending Due'}
                        </span>
                        {/* 1-Month Warranty Status Badge */}
                        <div className="mt-1 flex items-center gap-1 flex-wrap">
                          {isWarrantyActive ? (
                            <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[0.62rem] font-bold bg-blue-50 text-blue-700 border border-blue-200">
                              <ShieldCheck size={10} />
                              <span>1-Mo. Warranty ({warrantyDaysRemaining}d left)</span>
                            </span>
                          ) : (
                            <span className="text-[0.6rem] text-slate-400 font-medium">Warranty Expired</span>
                          )}
                          {wCost > 0 && (
                            <span className="px-1 py-0.5 rounded text-[0.6rem] font-bold bg-amber-50 text-amber-800 border border-amber-200">
                              {sale.warrantyClaims?.length || 1} Claim (₹{wCost.toLocaleString('en-IN')})
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="py-3.5 px-4 text-right">
                        <div className="flex items-center justify-end gap-1.5 flex-wrap">
                          <button
                            onClick={() => handleOpenWorkProof(sale)}
                            className="px-2 py-1 text-[0.7rem] font-semibold bg-blue-50 hover:bg-blue-100 text-blue-700 border border-blue-200 rounded-md transition-colors flex items-center gap-1"
                            title="View Pre-Delivery Work Proof & Warranty Sheet"
                          >
                            <FileText size={11} />
                            <span>Work Proof</span>
                          </button>
                          <button
                            onClick={() => handleOpenWarranty(sale)}
                            className="px-2 py-1 text-[0.7rem] font-semibold bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 rounded-md transition-colors flex items-center gap-1"
                            title="Log After-Sale Customer Complaint under 1-Month Warranty"
                          >
                            <Wrench size={11} />
                            <span>Log Claim</span>
                          </button>
                          {onViewInvoice && (
                            <button
                              onClick={() => onViewInvoice(sale)}
                              className="px-2 py-1 text-[0.7rem] font-medium bg-[#f0efe9] hover:bg-[#e6e5e1] text-[#141413] rounded-md transition-colors"
                              title="Print Invoice"
                            >
                              Invoice
                            </button>
                          )}
                          {!isSettled && onRecordPayment && (
                            <button
                              onClick={() => onRecordPayment(sale)}
                              className="px-2 py-1 text-[0.7rem] font-semibold bg-[#137333] hover:bg-[#0f5c29] text-white rounded-md transition-colors"
                              title="Collect Balance"
                            >
                              Collect
                            </button>
                          )}
                          {canDeleteRecord(currentUser?.role) && onDeleteSale && (
                            <button
                              onClick={() => onDeleteSale(sale._id || sale.id)}
                              className="p-1 text-[#7a7872] hover:text-[#c81e1e] transition-colors"
                              title="Cancel / Revert Deal (Admin Only)"
                            >
                              <Trash2 size={13} />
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

      {/* 1. Modal: Log After-Sale 1-Month Warranty Claim */}
      {isWarrantyModalOpen && selectedSaleForWarranty && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 max-w-2xl w-full my-8 overflow-hidden animate-in fade-in duration-150">
            <div className="flex items-center justify-between px-5 py-4 bg-[#141413] text-white">
              <div className="flex items-center gap-2.5">
                <ShieldCheck size={18} className="text-amber-400" />
                <div>
                  <h2 className="text-sm font-bold tracking-wide">1-Month Warranty Complaint &amp; Cost Adjustment</h2>
                  <p className="text-[0.7rem] text-slate-400">
                    {selectedSaleForWarranty.vehicleName} ({selectedSaleForWarranty.registrationNumber}) · Customer: {selectedSaleForWarranty.customerName}
                  </p>
                </div>
              </div>
              <button
                onClick={() => setIsWarrantyModalOpen(false)}
                className="text-slate-400 hover:text-white transition-colors"
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleSubmitWarranty} className="p-5 space-y-4 text-xs">
              {warrantyError && (
                <div className="p-3 bg-red-50 border border-red-200 text-red-700 rounded-lg">
                  {warrantyError}
                </div>
              )}

              {/* Notice Banner */}
              <div className="p-3 bg-blue-50 border border-blue-200 rounded-xl text-blue-900 space-y-1">
                <div className="font-bold flex items-center gap-1.5 text-[0.78rem]">
                  <Sparkles size={14} className="text-blue-600" />
                  <span>Automatic Landed Profit Adjustment Policy</span>
                </div>
                <p className="text-[0.72rem] text-blue-800 leading-relaxed">
                  Any replacement spare parts and workshop labour recorded here will be deducted from this sale's realized profit, ensuring the dealership maintains an 100% accurate financial picture.
                </p>
              </div>

              {/* Complaint Input */}
              <div className="space-y-1">
                <label className="block text-[0.75rem] font-bold text-slate-700">
                  Customer Complaint / Defect Reported *
                </label>
                <textarea
                  required
                  rows={2}
                  placeholder="e.g. Brake noise during slow stops, self-motor sluggish start..."
                  value={warrantyForm.customerComplaint}
                  onChange={(e) => setWarrantyForm({ ...warrantyForm, customerComplaint: e.target.value })}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none focus:border-blue-500 font-medium text-slate-800"
                />
              </div>

              {/* Spare Part Replacement from Inventory */}
              <div className="bg-slate-50 p-3.5 rounded-xl border border-slate-200 space-y-3">
                <div className="font-bold text-slate-800 text-[0.75rem] flex items-center justify-between">
                  <span>Replace Spare Part from Inventory (Auto-deduct stock)</span>
                  <span className="text-[0.65rem] text-slate-500">Optional</span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div className="sm:col-span-2">
                    <label className="block text-[0.7rem] font-semibold text-slate-600 mb-1">Select Spare Part</label>
                    <select
                      value={warrantyForm.selectedPartId}
                      onChange={(e) => {
                        const partId = e.target.value;
                        const part = availableParts.find(p => p._id === partId || p.partId === partId);
                        const cost = part ? Number(part.purchasePrice || part.unitCost || 0) : 0;
                        setWarrantyForm({
                          ...warrantyForm,
                          selectedPartId: partId,
                          partsCost: cost * Number(warrantyForm.selectedPartQty || 1)
                        });
                      }}
                      className="w-full px-2.5 py-1.5 bg-white border border-slate-200 rounded-lg text-xs font-medium"
                    >
                      <option value="">-- No Spare Part Replaced --</option>
                      {availableParts.map(p => (
                        <option key={p._id || p.partId} value={p._id || p.partId}>
                          {p.partName || p.name} (Stock: {p.quantity || p.stock || 0}) — ₹{Number(p.purchasePrice || p.unitCost || 0)}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-[0.7rem] font-semibold text-slate-600 mb-1">Qty</label>
                    <input
                      type="number"
                      min={1}
                      value={warrantyForm.selectedPartQty}
                      onChange={(e) => {
                        const qty = Number(e.target.value || 1);
                        const part = availableParts.find(p => p._id === warrantyForm.selectedPartId || p.partId === warrantyForm.selectedPartId);
                        const unitCost = part ? Number(part.purchasePrice || part.unitCost || 0) : 0;
                        setWarrantyForm({
                          ...warrantyForm,
                          selectedPartQty: qty,
                          partsCost: unitCost * qty
                        });
                      }}
                      className="w-full px-2.5 py-1.5 bg-white border border-slate-200 rounded-lg text-xs"
                    />
                  </div>
                </div>
              </div>

              {/* Financial Costs */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[0.72rem] font-semibold text-slate-600 mb-1">Spare Parts Cost (₹)</label>
                  <input
                    type="number"
                    min={0}
                    value={warrantyForm.partsCost}
                    onChange={(e) => setWarrantyForm({ ...warrantyForm, partsCost: Number(e.target.value) })}
                    className="w-full px-2.5 py-1.5 bg-white border border-slate-200 rounded-lg font-semibold"
                  />
                </div>
                <div>
                  <label className="block text-[0.72rem] font-semibold text-slate-600 mb-1">Workshop Labour Cost (₹)</label>
                  <input
                    type="number"
                    min={0}
                    value={warrantyForm.labourCost}
                    onChange={(e) => setWarrantyForm({ ...warrantyForm, labourCost: Number(e.target.value) })}
                    className="w-full px-2.5 py-1.5 bg-white border border-slate-200 rounded-lg font-semibold"
                  />
                </div>
              </div>

              {/* Technician & Resolution */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[0.72rem] font-semibold text-slate-600 mb-1">Technician / Mechanic</label>
                  <input
                    type="text"
                    value={warrantyForm.technicianName}
                    onChange={(e) => setWarrantyForm({ ...warrantyForm, technicianName: e.target.value })}
                    className="w-full px-2.5 py-1.5 bg-white border border-slate-200 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-[0.72rem] font-semibold text-slate-600 mb-1">Resolution Summary</label>
                  <input
                    type="text"
                    placeholder="e.g. Brake calipers cleaned, shoes replaced"
                    value={warrantyForm.resolutionSummary}
                    onChange={(e) => setWarrantyForm({ ...warrantyForm, resolutionSummary: e.target.value })}
                    className="w-full px-2.5 py-1.5 bg-white border border-slate-200 rounded-lg"
                  />
                </div>
              </div>

              {/* Dynamic Profit Impact Calculation Card */}
              {(() => {
                const claimCost = Number(warrantyForm.partsCost || 0) + Number(warrantyForm.labourCost || 0);
                const currentProfit = Number(selectedSaleForWarranty.adjustedNetProfit !== undefined ? selectedSaleForWarranty.adjustedNetProfit : selectedSaleForWarranty.netProfit || 0);
                const nextProfit = currentProfit - claimCost;

                return (
                  <div className="p-3.5 bg-amber-50/80 border border-amber-200 rounded-xl space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-amber-900">Total Warranty Claim Cost:</span>
                      <span className="font-bold text-amber-900">₹{claimCost.toLocaleString('en-IN')}</span>
                    </div>
                    <div className="flex items-center justify-between text-xs pt-1 border-t border-amber-200">
                      <span className="font-semibold text-slate-700">Sale Net Profit (Current → Adjusted):</span>
                      <span className="font-black text-[#15803d]">
                        ₹{currentProfit.toLocaleString('en-IN')} → ₹{nextProfit.toLocaleString('en-IN')}
                      </span>
                    </div>
                  </div>
                );
              })()}

              <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setIsWarrantyModalOpen(false)}
                  className="px-4 py-2 border border-slate-200 rounded-xl text-slate-600 hover:bg-slate-50 transition-colors font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={warrantySubmitting}
                  className="px-5 py-2 bg-amber-600 hover:bg-amber-700 text-white rounded-xl font-bold transition-colors shadow-xs"
                >
                  {warrantySubmitting ? 'Recording Claim...' : 'Record Claim & Adjust Landed Profit'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* 2. Modal: Pre-Delivery Work Proof & 1-Month Warranty Certificate Sheet */}
      {isWorkProofModalOpen && selectedSaleForWorkProof && (
        <div className="printable-invoice-area fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4 overflow-y-auto">
          <div id="work-proof-sheet" className="bg-white rounded-2xl shadow-2xl border border-slate-200 max-w-4xl w-full my-8 overflow-hidden animate-in fade-in duration-150">
            <div className="flex items-center justify-between px-6 py-4 bg-[#141413] text-white">
              <div className="flex items-center gap-2.5">
                <ShieldCheck size={20} className="text-emerald-400" />
                <div>
                  <h2 className="text-sm font-bold tracking-wide">
                    Pre-Delivery Work Proof &amp; 1-Month Warranty Sheet
                  </h2>
                  <p className="text-[0.7rem] text-slate-400">
                    Official Dealership Delivery Proof &amp; Customer Satisfaction Certificate
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => shareWorkProofSummary(workProofData)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#25D366] hover:bg-[#1ebd59] text-white rounded-lg text-xs font-bold transition-all shadow-xs"
                  title="Send Pre-Delivery Work Proof & Warranty details directly to customer via WhatsApp"
                >
                  <WhatsAppIcon size={14} />
                  <span>WhatsApp Share</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const el = document.getElementById('work-proof-sheet');
                    if (!el) return window.print();
                    const w = window.open('', '_blank', 'width=900,height=700');
                    if (!w) return window.print();
                    w.document.write(`<!DOCTYPE html><html><head><title>Work Proof & Warranty Sheet</title><style>@page{size:A4;margin:12mm;}body{font-family:system-ui,-apple-system,sans-serif;color:#141413;margin:0;padding:16px;}table{width:100%;border-collapse:collapse;}th,td{border:1px solid #e5e4de;padding:8px;text-align:left;font-size:12px;}.no-print,button{display:none!important;}</style></head><body>${el.innerHTML}</body></html>`);
                    w.document.close();
                    w.focus();
                    setTimeout(() => { w.print(); w.close(); }, 300);
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-white/10 hover:bg-white/20 text-white rounded-lg text-xs font-semibold transition-colors"
                >
                  <Printer size={13} />
                  <span>Print Sheet</span>
                </button>
                <button
                  type="button"
                  onClick={() => setIsWorkProofModalOpen(false)}
                  className="text-slate-400 hover:text-white transition-colors"
                >
                  <X size={20} />
                </button>
              </div>
            </div>

            <div className="p-6 space-y-5 max-h-[80vh] overflow-y-auto text-xs">
              {workProofLoading ? (
                <div className="text-center py-12 text-slate-500 font-semibold">
                  Aggregating workshop job cards, parts consumption, and RTO clearances...
                </div>
              ) : workProofData ? (
                <>
                  {/* Dealership Letterhead */}
                  <div className="border-b-2 border-slate-800 pb-4 flex items-center justify-between">
                    <div>
                      <h3 className="text-lg font-black text-[#141413] tracking-tight">MAA DURGA AUTOMOBILE</h3>
                      <p className="text-xs text-slate-600 font-medium">Station Road, Raipur / Dhamtari (C.G.)</p>
                      <p className="text-[0.68rem] text-slate-500">Helpline: +91 98271 23456 · GSTIN: 22AAAAA0000A1Z5</p>
                    </div>
                    <div className="text-right">
                      <span className="px-3 py-1 rounded-full bg-emerald-100 text-emerald-800 font-black text-xs uppercase tracking-wider">
                        Pre-Delivery Certified
                      </span>
                      <div className="text-[0.7rem] text-slate-500 mt-1">Invoice #{workProofData.sale?.invoiceNo || 'N/A'}</div>
                    </div>
                  </div>

                  {/* Vehicle Identity */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3 p-4 bg-slate-50 rounded-xl border border-slate-200">
                    <div>
                      <span className="text-[0.68rem] text-slate-500 font-semibold block">Vehicle</span>
                      <span className="font-bold text-slate-900 text-sm block">
                        {workProofData.vehicle?.make} {workProofData.vehicle?.model} {workProofData.vehicle?.variant}
                      </span>
                    </div>
                    <div>
                      <span className="text-[0.68rem] text-slate-500 font-semibold block">Reg Number</span>
                      <span className="font-mono font-bold text-red-700 text-sm block">
                        {workProofData.registrationNumber}
                      </span>
                    </div>
                    <div>
                      <span className="text-[0.68rem] text-slate-500 font-semibold block">Customer Name</span>
                      <span className="font-bold text-slate-900 text-sm block">
                        {workProofData.sale?.customerName || 'Valued Buyer'}
                      </span>
                    </div>
                    <div>
                      <span className="text-[0.68rem] text-slate-500 font-semibold block">Delivery Date</span>
                      <span className="font-semibold text-slate-800 text-sm block">
                        {workProofData.sale?.deliveryDate ? new Date(workProofData.sale.deliveryDate).toLocaleDateString('en-IN') : 'N/A'}
                      </span>
                    </div>
                  </div>

                  {/* Pre-Delivery Work Proof Table */}
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <h4 className="font-bold text-slate-900 text-xs flex items-center gap-1.5 uppercase tracking-wide">
                        <Wrench size={14} className="text-blue-600" />
                        <span>Pre-Delivery Workshop Refurbishment &amp; Parts Replaced</span>
                      </h4>
                      <span className="text-[0.7rem] font-bold text-blue-700 bg-blue-50 px-2 py-0.5 rounded border border-blue-200">
                        {workProofData.preDeliveryRefurbishment?.totalJobs || 0} Jobs Performed
                      </span>
                    </div>

                    {workProofData.preDeliveryRefurbishment?.jobs?.length > 0 ? (
                      <div className="border border-slate-200 rounded-xl overflow-x-auto">
                        <table className="w-full text-left border-collapse text-xs">
                          <thead className="bg-slate-100 text-slate-700 font-bold uppercase text-[0.65rem]">
                            <tr>
                              <th className="py-2 px-3">Job ID &amp; Type</th>
                              <th className="py-2 px-3">Service Description</th>
                              <th className="py-2 px-3">Parts Installed</th>
                              <th className="py-2 px-3">Mechanic</th>
                              <th className="py-2 px-3 text-right">Job Cost</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-200">
                            {workProofData.preDeliveryRefurbishment.jobs.map((j, idx) => (
                              <tr key={idx} className="hover:bg-slate-50">
                                <td className="py-2 px-3 font-semibold text-slate-900">{j.repairId}</td>
                                <td className="py-2 px-3 text-slate-700">{j.description || 'General Service'}</td>
                                <td className="py-2 px-3 text-slate-800 font-medium">
                                  {Array.isArray(j.partsUsed)
                                    ? j.partsUsed.map(p => (typeof p === 'object' && p !== null ? `${p.partName || p.name || 'Part'} (x${p.quantity || 1})` : String(p))).join(', ') || 'None'
                                    : (typeof j.partsUsed === 'object' && j.partsUsed !== null)
                                      ? (j.partsUsed.partName || j.partsUsed.name || 'None')
                                      : (j.partsUsed || 'None')}
                                </td>
                                <td className="py-2 px-3 text-slate-600">{j.mechanic}</td>
                                <td className="py-2 px-3 text-right font-bold text-slate-900">₹{Number(j.totalCost || 0).toLocaleString('en-IN')}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    ) : (
                      <div className="p-4 bg-slate-50 border border-slate-200 rounded-xl text-center text-slate-500">
                        Vehicle inward condition was showroom certified; no major mechanical repairs were required prior to sale.
                      </div>
                    )}
                  </div>

                  {/* RTO & Traffic Challan Verification */}
                  <div className="p-4 bg-emerald-50/70 border border-emerald-200 rounded-xl space-y-2">
                    <h4 className="font-bold text-emerald-950 text-xs flex items-center gap-1.5 uppercase tracking-wide">
                      <CheckCircle2 size={14} className="text-emerald-600" />
                      <span>RTO Clearances &amp; Traffic Challan Verification</span>
                    </h4>
                    <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3 text-slate-800">
                      <div>
                        <span className="text-[0.68rem] text-slate-500 block">Traffic Challan</span>
                        <span className="font-bold text-emerald-700 text-xs">
                          {workProofData.purchase?.challanStatus === 'Paid' ? 'Paid / Cleared' : (workProofData.purchase?.challanStatus || 'Verified None')}
                        </span>
                      </div>
                      <div>
                        <span className="text-[0.68rem] text-slate-500 block">Documents Received</span>
                        <span className="font-semibold text-slate-800 text-xs">
                          {workProofData.purchase?.documentsReceived || 'RC, Form 29/30'}
                        </span>
                      </div>
                      <div>
                        <span className="text-[0.68rem] text-slate-500 block">RTO Services Active</span>
                        <span className="font-semibold text-slate-800 text-xs">
                          {workProofData.rtoClearances?.length || 0} Services Processed
                        </span>
                      </div>
                      <div>
                        <span className="text-[0.68rem] text-slate-500 block">Ownership Status</span>
                        <span className="font-bold text-emerald-700 text-xs">In Progress / Cleared</span>
                      </div>
                    </div>
                  </div>

                  {/* 1-Month Dealership Warranty Certificate */}
                  <div className="p-4 bg-blue-50/80 border border-blue-200 rounded-xl space-y-2">
                    <div className="flex items-center justify-between">
                      <h4 className="font-bold text-blue-950 text-xs flex items-center gap-1.5 uppercase tracking-wide">
                        <ShieldCheck size={14} className="text-blue-600" />
                        <span>1-Month Comprehensive Dealership Warranty</span>
                      </h4>
                      <span className={`px-2.5 py-0.5 rounded-full text-xs font-bold ${
                        workProofData.sale?.isWarrantyActive ? 'bg-blue-600 text-white' : 'bg-slate-200 text-slate-700'
                      }`}>
                        {workProofData.sale?.isWarrantyActive 
                          ? `Active (${workProofData.sale?.warrantyDaysRemaining} Days Remaining)` 
                          : 'Expired'}
                      </span>
                    </div>
                    <p className="text-[0.72rem] text-blue-900 leading-relaxed">
                      Maa Durga Automobile certifies that this vehicle was thoroughly serviced, safety-inspected, and road-tested. This vehicle carries our signature 30-day powertrain and running repairs warranty.
                    </p>
                    {workProofData.warrantyClaims?.length > 0 && (
                      <div className="mt-2 pt-2 border-t border-blue-200">
                        <span className="font-bold text-slate-800 text-[0.72rem] block mb-1">
                          After-Sale Warranty Claims Serviced ({workProofData.warrantyClaims.length}):
                        </span>
                        <ul className="space-y-1">
                          {workProofData.warrantyClaims.map((wc, i) => (
                            <li key={i} className="text-[0.7rem] text-slate-700 flex items-center justify-between">
                              <span>• {wc.customerComplaint} ({wc.technicianName})</span>
                              <span className="font-semibold text-amber-700">Cost: ₹{Number(wc.totalClaimCost || 0).toLocaleString('en-IN')} (Dealership Borne)</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </div>

                  {/* Signatures */}
                  <div className="pt-6 grid grid-cols-1 sm:grid-cols-2 gap-6 sm:gap-8 text-center text-slate-600">
                    <div className="border-t border-slate-300 pt-2">
                      <span className="text-[0.72rem] font-bold text-slate-800 block">Customer Signature</span>
                      <span className="text-[0.65rem] text-slate-500">I confirm delivery with full work proof verification</span>
                    </div>
                    <div className="border-t border-slate-300 pt-2">
                      <span className="text-[0.72rem] font-bold text-slate-800 block">For Maa Durga Automobile</span>
                      <span className="text-[0.65rem] text-slate-500">Authorized Workshop Signatory</span>
                    </div>
                  </div>
                </>
              ) : (
                <div className="text-center py-8 text-slate-500">
                  Could not load work proof record for this vehicle.
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
