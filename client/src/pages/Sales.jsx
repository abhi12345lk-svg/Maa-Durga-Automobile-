import React, { useState } from 'react';
import { 
  Plus, Search, Eye, FileText, Trash2, CreditCard, 
  CheckCircle2, Clock, DollarSign, TrendingUp, TrendingDown, Receipt, X
} from 'lucide-react';
import { canDeleteRecord, canCreateSale } from '../utils/permissions';

export default function Sales({ 
  activeTab,
  sales = [], 
  onAddSale, 
  onDeleteSale, 
  onViewInvoice,
  onRecordPayment,
  currentUser
}) {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');

  React.useEffect(() => {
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
  const totalInvestment = safeSales.reduce((sum, s) => sum + Number(s.totalInvestment || s.totalCost || s.total_cost || 0), 0);
  const totalCollected = safeSales.reduce((sum, s) => sum + Number(s.paidAmount || s.paid_amount || s.downPayment || 0), 0);
  const totalOutstanding = safeSales.reduce((sum, s) => sum + Math.max(0, Number(s.balanceDue ?? (Number(s.sellingPrice || s.totalAmount || 0) - Number(s.paidAmount || 0)))), 0);
  const totalProfit = safeSales.reduce((sum, s) => sum + Number(s.netProfit !== undefined ? s.netProfit : (s.profit !== undefined ? s.profit : (Number(s.sellingPrice || 0) - Number(s.totalInvestment || 0)))), 0);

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
          <span className="text-xs font-semibold text-[#4b5563] dark:text-slate-400 mt-1 block">Purchase, Spares, RTO, Labour</span>
        </div>

        <div className="settings-card panel-card p-5 rounded-2xl shadow-xs border">
          <span className="text-xs font-bold text-[#374151] dark:text-slate-300 uppercase tracking-wider block">Net Profit / Margin</span>
          <span className={`text-2xl font-black mt-2 block ${totalProfit >= 0 ? 'text-[#15803d] dark:text-emerald-400' : 'text-[#c81e1e] dark:text-rose-400'}`}>
            {totalProfit >= 0 ? `+₹${totalProfit.toLocaleString('en-IN')}` : `-₹${Math.abs(totalProfit).toLocaleString('en-IN')}`}
          </span>
          <span className="text-xs font-semibold text-[#4b5563] dark:text-slate-400 mt-1 block">
            {totalGross > 0 ? `${((totalProfit / totalGross) * 100).toFixed(1)}% Realized Margin` : 'Net Landed Margin'}
          </span>
        </div>

        <div className="settings-card panel-card p-5 rounded-2xl shadow-xs border">
          <span className="text-xs font-bold text-[#374151] dark:text-slate-300 uppercase tracking-wider block">Amount Received</span>
          <span className="text-2xl font-black text-[#2563eb] dark:text-blue-400 mt-2 block">₹{totalCollected.toLocaleString('en-IN')}</span>
          <span className="text-xs font-semibold text-[#4b5563] dark:text-slate-400 mt-1 block">Cash &amp; Bank Inflow</span>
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
      <div className="flex items-center justify-between px-4 py-3 bg-emerald-50/70 dark:bg-emerald-950/40 border border-emerald-200/70 dark:border-emerald-900/40 rounded-xl shadow-2xs">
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
                  const inv = Number(sale.totalInvestment || sale.totalCost || sale.total_cost || (sPrice * 0.85));
                  const profit = Number(sale.netProfit !== undefined ? sale.netProfit : (sale.profit !== undefined ? sale.profit : (sPrice - inv)));
                  const paid = Number(sale.paidAmount || sale.paid_amount || sale.downPayment || 0);
                  const balance = Math.max(0, Number(sale.balanceDue ?? (sPrice - paid)));
                  const isSettled = balance <= 0.01;
                  const reg = sale.registrationNumber || sale.registrationNo || sale.registration_no || 'N/A';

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
                        <div className="text-xs text-[#8a8882]" title="Includes Purchase, Repairs, RTO & Expenses">
                          Landed Cost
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
                        <div className="text-[0.65rem] text-[#8a8882] max-w-[120px] truncate mt-0.5" title={sale.documentsHandover || ''}>
                          {sale.documentsHandover ? 'Handover Checklist Done' : 'Keys & Docs'}
                        </div>
                      </td>
                      <td className="py-3.5 px-4 text-right">
                        <div className="flex items-center justify-end gap-1.5">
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
    </div>
  );
}
