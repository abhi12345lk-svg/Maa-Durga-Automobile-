import React from 'react';
import {
  Car, ShoppingBag, CheckCircle2, TrendingUp, TrendingDown,
  Wrench, FileText, Landmark, Clock, AlertTriangle, Package,
  ArrowUpRight, ArrowDownRight, Layers, Users, Plus, ShieldAlert
} from 'lucide-react';

export default function Dashboard({
  dashboardData,
  vehicles = [],
  sales = [],
  services = [],
  customers = [],
  onNavigate,
  onViewInvoice,
  onOpenAddSale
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
  const activeLoans = Number(d.activeLoans ?? 0);
  const closedLoans = Number(d.closedLoans ?? 0);
  const lowStockItems = Number(d.lowStockItems ?? 0);

  const fmtINR = (val) => `₹${Number(val || 0).toLocaleString('en-IN')}`;

  const recentSales = safeSales.slice(0, 5);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-[#e6e5e1] pb-5">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-2xl sm:text-3xl font-bold text-[#141413] tracking-tight">Showroom Overview &amp; Portfolio Analytics</h1>
            <span className="px-2.5 py-1 text-[0.75rem] font-semibold bg-[#f0efe9] text-[#44403c] rounded border border-[#d6d3d1]">
              Live Atlas Sync
            </span>
          </div>
          <p className="text-[0.875rem] sm:text-[0.925rem] text-[#4b5563] font-medium mt-1">
            Real-time dealership intelligence, portfolio investment valuation, sales profit/loss, and RTO &amp; loan tracking.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => onNavigate && onNavigate('purchases')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-[#141413] bg-white border border-[#e6e5e1] hover:bg-[#fbfbfa] rounded-lg transition-colors shadow-2xs"
          >
            <ShoppingBag size={14} /> Inward Vehicle
          </button>
          <button
            onClick={onOpenAddSale}
            className="inline-flex items-center gap-1.5 bg-[#141413] hover:bg-[#2b2a27] text-white px-4 py-2 rounded-lg text-xs font-bold tracking-wide transition-colors shadow-xs"
          >
            <Plus size={14} /> Execute Sale Order
          </button>
        </div>
      </div>

      {/* SECTION 1: VEHICLE FLEET & INVENTORY (4 KPIs) */}
      <div>
        <div className="text-[0.85rem] font-bold text-[#374151] uppercase tracking-wider mb-2.5">
          1. Fleet Stock &amp; Inventory Volume
        </div>
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
          <div 
            onClick={() => onNavigate && onNavigate('inventory')}
            className="bg-white p-4 rounded-xl border border-[#e6e5e1] shadow-xs cursor-pointer hover:border-[#141413] transition-colors"
          >
            <div className="flex items-center justify-between">
              <span className="text-[0.78rem] font-bold text-[#374151] uppercase tracking-wider">Total Vehicles</span>
              <Car size={16} className="text-[#141413]" />
            </div>
            <span className="text-2xl font-bold text-[#141413] mt-2 block">{totalVehicles}</span>
            <span className="text-[0.8rem] font-semibold text-[#4b5563] mt-1 block">Showroom registered fleet</span>
          </div>

          <div 
            onClick={() => onNavigate && onNavigate('purchases')}
            className="bg-white p-4 rounded-xl border border-[#e6e5e1] shadow-xs cursor-pointer hover:border-[#141413] transition-colors"
          >
            <div className="flex items-center justify-between">
              <span className="text-[0.78rem] font-bold text-[#374151] uppercase tracking-wider">Purchased Vehicles</span>
              <ShoppingBag size={16} className="text-[#2563eb]" />
            </div>
            <span className="text-2xl font-bold text-[#2563eb] mt-2 block">{purchasedVehicles}</span>
            <span className="text-[0.8rem] font-semibold text-[#4b5563] mt-1 block">Inward purchase agreements</span>
          </div>

          <div 
            onClick={() => onNavigate && onNavigate('inventory')}
            className="bg-white p-4 rounded-xl border border-[#e6e5e1] shadow-xs cursor-pointer hover:border-[#141413] transition-colors"
          >
            <div className="flex items-center justify-between">
              <span className="text-[0.78rem] font-bold text-[#374151] uppercase tracking-wider">Available Stock</span>
              <CheckCircle2 size={16} className="text-[#137333]" />
            </div>
            <span className="text-2xl font-bold text-[#137333] mt-2 block">{availableVehicles}</span>
            <span className="text-[0.8rem] font-semibold text-[#4b5563] mt-1 block">Ready on showroom floor</span>
          </div>

          <div 
            onClick={() => onNavigate && onNavigate('sales')}
            className="bg-white p-4 rounded-xl border border-[#e6e5e1] shadow-xs cursor-pointer hover:border-[#141413] transition-colors"
          >
            <div className="flex items-center justify-between">
              <span className="text-[0.78rem] font-bold text-[#374151] uppercase tracking-wider">Sold Vehicles</span>
              <ArrowUpRight size={16} className="text-[#c81e1e]" />
            </div>
            <span className="text-2xl font-bold text-[#c81e1e] mt-2 block">{soldVehicles}</span>
            <span className="text-[0.8rem] font-semibold text-[#4b5563] mt-1 block">Delivered &amp; closed deals</span>
          </div>
        </div>
      </div>

      {/* SECTION 2: SALES, INVESTMENT & PROFIT/LOSS (4 KPIs) */}
      <div>
        <div className="text-[0.85rem] font-bold text-[#374151] uppercase tracking-wider mb-2.5">
          2. Financial Performance &amp; Landed Profit/Loss
        </div>
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
          <div className="bg-white p-4 rounded-xl border border-[#e6e5e1] shadow-xs">
            <span className="text-[0.78rem] font-bold text-[#374151] uppercase tracking-wider block">Total Sales Revenue</span>
            <span className="text-xl font-bold text-[#141413] mt-2 block">{fmtINR(totalSales)}</span>
            <span className="text-[0.8rem] font-semibold text-[#4b5563] mt-1 block">Executed customer deal value</span>
          </div>

          <div className="bg-white p-4 rounded-xl border border-[#e6e5e1] shadow-xs">
            <span className="text-[0.78rem] font-bold text-[#374151] uppercase tracking-wider block">Total Landed Investment</span>
            <span className="text-xl font-bold text-[#141413] mt-2 block">{fmtINR(totalInvestment)}</span>
            <span className="text-[0.8rem] font-semibold text-[#4b5563] mt-1 block">Purchase, Spares, RTO &amp; Labour</span>
          </div>

          <div className="bg-white p-4 rounded-xl border border-[#e6e5e1] shadow-xs">
            <span className="text-[0.78rem] font-bold text-[#374151] uppercase tracking-wider block">Net Realized Profit / Loss</span>
            <span className={`text-xl font-bold mt-2 block ${totalProfitLoss >= 0 ? 'text-[#137333]' : 'text-[#c81e1e]'}`}>
              {totalProfitLoss >= 0 ? `+${fmtINR(totalProfitLoss)}` : `-${fmtINR(Math.abs(totalProfitLoss))}`}
            </span>
            <span className="text-[0.8rem] font-semibold text-[#4b5563] mt-1 block">
              {totalSales > 0 ? `${((totalProfitLoss / totalSales) * 100).toFixed(1)}% Realized Margin` : 'Net Bottomline'}
            </span>
          </div>

          <div 
            onClick={() => onNavigate && onNavigate('service')}
            className="bg-white p-4 rounded-xl border border-[#e6e5e1] shadow-xs cursor-pointer hover:border-[#141413] transition-colors"
          >
            <span className="text-[0.78rem] font-bold text-[#374151] uppercase tracking-wider block">Total Repair Expenses</span>
            <span className="text-xl font-bold text-[#b45309] mt-2 block">{fmtINR(totalRepairExpenses)}</span>
            <span className="text-[0.8rem] font-semibold text-[#4b5563] mt-1 block">Workshop labour &amp; refurbishment</span>
          </div>
        </div>
      </div>

      {/* SECTION 3: FINANCE, LOANS & DELINQUENCY (4 KPIs) */}
      <div>
        <div className="text-[0.85rem] font-bold text-[#374151] uppercase tracking-wider mb-2.5">
          3. Institutional Finance &amp; Loan Book
        </div>
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
          <div 
            onClick={() => onNavigate && onNavigate('finance-accounts')}
            className="bg-white p-4 rounded-xl border border-[#e6e5e1] shadow-xs cursor-pointer hover:border-[#141413] transition-colors"
          >
            <span className="text-[0.78rem] font-bold text-[#374151] uppercase tracking-wider block">EMI Collections</span>
            <span className="text-lg font-bold text-[#137333] mt-2 block">{fmtINR(emiCollections)}</span>
            <span className="text-[0.8rem] font-semibold text-[#4b5563] mt-1 block">Realized EMI payments</span>
          </div>

          <div 
            onClick={() => onNavigate && onNavigate('finance-accounts')}
            className="bg-white p-4 rounded-xl border border-[#e6e5e1] shadow-xs cursor-pointer hover:border-[#141413] transition-colors"
          >
            <span className="text-[0.78rem] font-bold text-[#374151] uppercase tracking-wider block">EMI Outstanding</span>
            <span className="text-lg font-bold text-[#c81e1e] mt-2 block">{fmtINR(emiOutstanding)}</span>
            <span className="text-[0.8rem] font-semibold text-[#4b5563] mt-1 block">Uncollected principal &amp; interest</span>
          </div>

          <div 
            onClick={() => onNavigate && onNavigate('finance-accounts')}
            className="bg-white p-4 rounded-xl border border-[#e6e5e1] shadow-xs cursor-pointer hover:border-[#141413] transition-colors"
          >
            <span className="text-[0.78rem] font-bold text-[#374151] uppercase tracking-wider block">Overdue Accounts</span>
            <span className="text-lg font-bold text-[#b45309] mt-2 block">{overdueAccounts}</span>
            <span className="text-[0.8rem] font-semibold text-[#4b5563] mt-1 block">Delinquent accounts</span>
          </div>

          <div 
            onClick={() => onNavigate && onNavigate('paper-finance')}
            className="bg-white p-4 rounded-xl border border-[#e6e5e1] shadow-xs cursor-pointer hover:border-[#141413] transition-colors"
          >
            <span className="text-[0.78rem] font-bold text-[#374151] uppercase tracking-wider block">Active / Closed Loans</span>
            <div className="text-lg font-bold text-[#141413] mt-2">
              <span className="text-[#2563eb]">{activeLoans} Active</span>
              <span className="text-[#64748b] text-xs font-semibold"> / {closedLoans} Closed</span>
            </div>
            <span className="text-[0.8rem] font-semibold text-[#4b5563] mt-1 block">Refinance &amp; Cash Loans</span>
          </div>
        </div>
      </div>

      {/* SECTION 4: TRANSFERS, RTO & INVENTORY ALERTS (4 KPIs) */}
      <div>
        <div className="text-[0.85rem] font-bold text-[#374151] uppercase tracking-wider mb-2.5">
          4. Operational Compliance &amp; Spare Stock Alerts
        </div>
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
          <div 
            onClick={() => onNavigate && onNavigate('transfers')}
            className="bg-white p-4 rounded-xl border border-[#e6e5e1] shadow-xs cursor-pointer hover:border-[#141413] transition-colors"
          >
            <span className="text-[0.78rem] font-bold text-[#374151] uppercase tracking-wider block">Pending Transfers</span>
            <span className="text-lg font-bold text-[#141413] mt-2 block">{pendingOwnershipTransfers}</span>
            <span className="text-[0.8rem] font-semibold text-[#4b5563] mt-1 block">Form 29/30 RTO files</span>
          </div>

          <div 
            onClick={() => onNavigate && onNavigate('rto')}
            className="bg-white p-4 rounded-xl border border-[#e6e5e1] shadow-xs cursor-pointer hover:border-[#141413] transition-colors"
          >
            <span className="text-[0.78rem] font-bold text-[#374151] uppercase tracking-wider block">Pending RTO Work</span>
            <span className="text-lg font-bold text-[#141413] mt-2 block">{pendingRtoWork}</span>
            <span className="text-[0.8rem] font-semibold text-[#4b5563] mt-1 block">Tax, PUC, NOC, Challans</span>
          </div>

          <div 
            onClick={() => onNavigate && onNavigate('parts')}
            className="bg-white p-4 rounded-xl border border-[#e6e5e1] shadow-xs cursor-pointer hover:border-[#141413] transition-colors"
          >
            <span className="text-[0.78rem] font-bold text-[#374151] uppercase tracking-wider block">Low Stock Spares</span>
            <span className={`text-lg font-bold mt-2 block ${lowStockItems > 0 ? 'text-[#c81e1e]' : 'text-[#137333]'}`}>
              {lowStockItems} SKUs
            </span>
            <span className="text-[0.8rem] font-semibold text-[#4b5563] mt-1 block">Below reorder threshold</span>
          </div>

          <div 
            onClick={() => onNavigate && onNavigate('collections')}
            className="bg-white p-4 rounded-xl border border-[#e6e5e1] shadow-xs cursor-pointer hover:border-[#141413] transition-colors"
          >
            <span className="text-[0.78rem] font-bold text-[#374151] uppercase tracking-wider block">Cashbook Liquidity</span>
            <span className="text-lg font-bold text-[#137333] mt-2 block">
              {fmtINR(d.cashbook?.netPosition || 0)}
            </span>
            <span className="text-[0.8rem] font-semibold text-[#4b5563] mt-1 block">Net liquid funds in hand</span>
          </div>
        </div>
      </div>

      {/* Recent Sales Orders Feed */}
      <div className="bg-white rounded-xl border border-[#e6e5e1] shadow-xs p-5">
        <div className="flex items-center justify-between border-b border-[#e6e5e1] pb-3 mb-4">
          <div>
            <h3 className="text-base font-bold text-[#141413]">Recent Vehicle Sales Deals</h3>
            <p className="text-xs text-[#4b5563] font-medium">Latest executed showroom sales and deal profits</p>
          </div>
          <button
            onClick={() => onNavigate && onNavigate('sales')}
            className="text-xs font-bold text-[#2563eb] hover:underline"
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
                  <th className="py-2.5 px-3">Invoice #</th>
                  <th className="py-2.5 px-3">Vehicle &amp; Reg</th>
                  <th className="py-2.5 px-3">Customer</th>
                  <th className="py-2.5 px-3 text-right">Selling Price</th>
                  <th className="py-2.5 px-3 text-right">Landed Profit</th>
                  <th className="py-2.5 px-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#f0efe9]">
                {recentSales.map(s => {
                  const sp = Number(s.sellingPrice || s.totalAmount || 0);
                  const prof = Number(s.netProfit !== undefined ? s.netProfit : (s.profit || 0));
                  return (
                    <tr key={s._id || s.id} className="hover:bg-[#fbfbfa]">
                      <td className="py-2.5 px-3 font-mono font-semibold text-[#141413]">
                        {s.invoiceNo || s.saleId}
                      </td>
                      <td className="py-2.5 px-3">
                        <div className="font-semibold text-[#141413]">{s.vehicleName}</div>
                        <div className="text-[0.75rem] font-mono font-medium text-[#4b5563]">{s.registrationNumber || s.registrationNo}</div>
                      </td>
                      <td className="py-2.5 px-3">
                        <div className="font-semibold text-[#141413]">{s.customerName}</div>
                        <div className="text-[0.75rem] text-[#4b5563] font-medium">{s.customerPhone}</div>
                      </td>
                      <td className="py-2.5 px-3 text-right font-bold text-[#141413]">
                        {fmtINR(sp)}
                      </td>
                      <td className="py-2.5 px-3 text-right font-bold text-[#137333]">
                        +{fmtINR(prof)}
                      </td>
                      <td className="py-2.5 px-3 text-right">
                        <button
                          onClick={() => onViewInvoice && onViewInvoice(s)}
                          className="px-2.5 py-1 text-xs font-semibold bg-[#f0efe9] hover:bg-[#e6e5e1] text-[#141413] rounded-md transition-colors"
                        >
                          Invoice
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
