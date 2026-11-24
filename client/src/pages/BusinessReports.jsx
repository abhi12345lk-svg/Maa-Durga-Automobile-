import React, { useState, useEffect, useMemo } from 'react';
import { 
  FileSpreadsheet, Download, Printer, TrendingUp, TrendingDown, 
  DollarSign, Package, Car, Wrench, Layers, CheckCircle2, 
  ShieldCheck, Landmark, Building2, Users, AlertTriangle, 
  Filter, Calendar, Search, X, ChevronRight, FileText
} from 'lucide-react';
import { api } from '../api';

export default function BusinessReports({ settings = {} }) {
  const [activeReport, setActiveReport] = useState('sales'); // default to sales
  const [reportData, setReportData] = useState([]);
  const [summary, setSummary] = useState({});
  const [loading, setLoading] = useState(false);

  // Filters
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [vehicleFilter, setVehicleFilter] = useState('');
  const [customerFilter, setCustomerFilter] = useState('');
  const [sellerFilter, setSellerFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [typeFilter, setTypeFilter] = useState('ALL');

  const reportList = [
    { id: 'purchases', label: '1. Vehicle Purchase Report', icon: Package },
    { id: 'inventory', label: '2. Vehicle Inventory Report', icon: Car },
    { id: 'repairs', label: '3. Vehicle Repair Report', icon: Wrench },
    { id: 'parts-stock', label: '4. Spare Parts Stock Report', icon: Layers },
    { id: 'transfers', label: '5. Ownership Transfer Report', icon: CheckCircle2 },
    { id: 'rto', label: '6. RTO Work Report', icon: ShieldCheck },
    { id: 'finance-collections', label: '7. Finance Collection Report', icon: Landmark },
    { id: 'loans', label: '8. Refinance & Cash Loan Report', icon: Building2 },
    { id: 'ledger', label: '9. Customer Ledger Report', icon: Users },
    { id: 'emi-due', label: '10. EMI Due & Overdue Report', icon: AlertTriangle },
    { id: 'sales', label: '11. Vehicle Sales Report', icon: DollarSign },
    { id: 'profit-loss', label: '12. Profit & Loss Report', icon: TrendingUp },
  ];

  const fetchReport = async () => {
    try {
      setLoading(true);
      const params = { reportType: activeReport };
      if (startDate) params.startDate = startDate;
      if (endDate) params.endDate = endDate;
      if (vehicleFilter) params.vehicle = vehicleFilter;
      if (customerFilter) params.customer = customerFilter;
      if (sellerFilter) params.seller = sellerFilter;
      if (statusFilter !== 'ALL') params.status = statusFilter;
      if (typeFilter !== 'ALL') params.transactionType = typeFilter;

      const res = await api.getUnifiedReport(params);
      if (res?.success) {
        setReportData(res.data || []);
        setSummary(res.summary || {});
      }
    } catch (err) {
      console.error('Failed to load report:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchReport();
  }, [activeReport, startDate, endDate, statusFilter, typeFilter]);

  const handleApplyFilter = (e) => {
    e.preventDefault();
    fetchReport();
  };

  const handleClearFilters = () => {
    setStartDate('');
    setEndDate('');
    setVehicleFilter('');
    setCustomerFilter('');
    setSellerFilter('');
    setStatusFilter('ALL');
    setTypeFilter('ALL');
  };

  // 1-Click Excel / CSV Export
  const handleExportCSV = () => {
    if (!reportData || reportData.length === 0) return;
    const currentRep = reportList.find(r => r.id === activeReport)?.label || 'Report';

    // Get table keys
    const firstRow = reportData[0];
    const keys = Object.keys(firstRow).filter(k => typeof firstRow[k] !== 'object' && !k.startsWith('_'));
    
    const headers = keys.join(',');
    const rows = reportData.map(row => 
      keys.map(k => `"${(row[k] !== undefined && row[k] !== null ? String(row[k]) : '').replace(/"/g, '""')}"`).join(',')
    );

    const csvContent = 'data:text/csv;charset=utf-8,' + [headers, ...rows].join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `MDA_${activeReport}_${Date.now()}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-[#e6e5e1] pb-5">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-2xl sm:text-3xl font-bold text-[#141413] tracking-tight">Business Reports &amp; Financial Audits</h1>
            <span className="px-2 py-0.5 text-[0.75rem] font-bold bg-[#f0efe9] text-[#55534e] rounded border border-[#e0dfd8]">
              Module 4
            </span>
          </div>
          <p className="text-[0.875rem] font-medium text-[#4b5563] mt-1">
            Audited reports, P&amp;L statements &amp; CSV exports.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={handleExportCSV}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-[#141413] bg-white border border-[#e6e5e1] hover:bg-[#fbfbfa] rounded-lg transition-colors"
          >
            <Download size={14} /> Export CSV / Excel
          </button>
          <button
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 bg-[#141413] hover:bg-[#2b2a27] text-white px-3.5 py-2 rounded-lg text-xs font-semibold tracking-wide transition-colors"
          >
            <Printer size={14} /> Print Official Report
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
                onClick={() => setActiveReport(rep.id)}
                className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-medium transition-all ${
                  isActive 
                    ? 'bg-[#141413] text-white shadow-xs' 
                    : 'text-[#7a7872] hover:text-[#141413] hover:bg-white'
                }`}
              >
                <Icon size={14} className={isActive ? 'text-white' : 'text-[#8a8882]'} />
                <span>{rep.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Dynamic Summary Cards for the Active Report — Spacious & Balanced */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5 sm:gap-6">
        {Object.entries(summary).map(([key, val], idx) => {
          const isCurrency = typeof val === 'number' && (key.toLowerCase().includes('cost') || key.toLowerCase().includes('revenue') || key.toLowerCase().includes('profit') || key.toLowerCase().includes('collected') || key.toLowerCase().includes('valuation') || key.toLowerCase().includes('total') || key.toLowerCase().includes('disbursed') || key.toLowerCase().includes('outstanding'));
          const formattedKey = key.replace(/([A-Z])/g, ' $1').replace(/^./, str => str.toUpperCase());
          const isProfit = key.toLowerCase().includes('profit');
          const isOutflow = key.toLowerCase().includes('cost') || key.toLowerCase().includes('outstanding') || key.toLowerCase().includes('loss');
          const isValuation = key.toLowerCase().includes('valuation') || key.toLowerCase().includes('disbursed');

          let colorClass = 'text-[#1d4ed8] dark:text-blue-400';
          if (isProfit) {
            colorClass = Number(val) >= 0 ? 'text-[#15803d] dark:text-emerald-400' : 'text-[#c81e1e] dark:text-rose-400';
          } else if (isOutflow) {
            colorClass = 'text-[#c81e1e] dark:text-rose-400';
          } else if (isValuation) {
            colorClass = 'text-[#7e22ce] dark:text-purple-400';
          }

          return (
            <div key={idx} className="settings-card panel-card p-5 sm:p-6 rounded-2xl shadow-xs border">
              <span className="text-xs font-bold text-[#374151] dark:text-slate-300 uppercase tracking-wider block">
                {formattedKey}
              </span>
              <span className={`text-2xl sm:text-3xl font-black mt-2 block ${colorClass}`}>
                {isCurrency ? `₹${Number(val).toLocaleString('en-IN')}` : (typeof val === 'number' ? val.toLocaleString('en-IN') : String(val))}
              </span>
            </div>
          );
        })}
      </div>

      {/* Filter Bar */}
      <form onSubmit={handleApplyFilter} className="bg-white p-3 rounded-xl border border-[#e6e5e1] flex flex-wrap items-center justify-between gap-3 text-xs">
        <div className="flex flex-wrap items-center gap-2.5 flex-1">
          <div className="flex items-center gap-1.5">
            <span className="font-semibold text-[#141413]">Dates:</span>
            <input
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="bg-[#fbfbfa] border border-[#e6e5e1] rounded-md px-2 py-1 text-xs text-[#141413]"
            />
            <span className="text-[#8a8882]">to</span>
            <input
              type="date"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              className="bg-[#fbfbfa] border border-[#e6e5e1] rounded-md px-2 py-1 text-xs text-[#141413]"
            />
          </div>

          <input
            type="text"
            placeholder="Filter Vehicle / Reg..."
            value={vehicleFilter}
            onChange={(e) => setVehicleFilter(e.target.value)}
            className="bg-[#fbfbfa] border border-[#e6e5e1] rounded-md px-2.5 py-1 text-xs text-[#141413] w-36"
          />

          <input
            type="text"
            placeholder="Filter Customer..."
            value={customerFilter}
            onChange={(e) => setCustomerFilter(e.target.value)}
            className="bg-[#fbfbfa] border border-[#e6e5e1] rounded-md px-2.5 py-1 text-xs text-[#141413] w-36"
          />

          <button
            type="submit"
            className="px-3 py-1 bg-[#141413] text-white font-semibold rounded-md hover:bg-[#2b2a27]"
          >
            Apply
          </button>

          {(startDate || endDate || vehicleFilter || customerFilter || sellerFilter || statusFilter !== 'ALL') && (
            <button
              type="button"
              onClick={handleClearFilters}
              className="text-[#7a7872] hover:text-[#141413] flex items-center gap-1"
            >
              <X size={12} /> Clear
            </button>
          )}
        </div>

        <div className="text-[0.68rem] text-[#8a8882]">
          Showing {reportData.length} records from live database
        </div>
      </form>

      {/* SECTION BANNER: Active Audit Report Statement */}
      <div className="flex items-center justify-between px-4 py-3 bg-blue-50/70 dark:bg-blue-950/40 border border-blue-200/70 dark:border-blue-900/40 rounded-xl shadow-2xs">
        <div className="flex items-center gap-2.5">
          <span className="w-2.5 h-2.5 rounded-full bg-[#1d4ed8]"></span>
          <h2 className="text-[0.82rem] font-bold text-blue-950 dark:text-blue-200 uppercase tracking-wider">
            {reportList.find(r => r.id === activeReport)?.label || 'Audit Report Table'}
          </h2>
          <span className="text-xs font-semibold px-2 py-0.5 rounded-md bg-blue-100/80 dark:bg-blue-900/60 text-blue-800 dark:text-blue-300">
            {reportData.length} Records Loaded
          </span>
        </div>
        <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
          Statutory ERP Report Data
        </div>
      </div>

      {/* Main Report Table & Printable Statement Container */}
      <div className="bg-white rounded-xl border border-[#e6e5e1] shadow-xs overflow-hidden" id="printable-report">
        {/* Dealership Letterhead (Visible on Print) */}
        <div className="p-5 border-b border-[#242321] text-center hidden print:block">
          <div className="text-lg font-bold text-[#141413] uppercase tracking-wide">MAA DURGA AUTO</div>
          <div className="text-xs text-[#7a7872]">Bilaspur Road, Fafadih, Raipur, Chhattisgarh - 492009 (CG-22)</div>
          <div className="text-xs font-semibold text-[#141413] mt-0.5">
            GSTIN: {settings.gstin || '22AAAAA0000A1Z5'} · {reportList.find(r => r.id === activeReport)?.label}
          </div>
        </div>

        <div className="overflow-x-auto">
          {loading ? (
            <div className="py-16 text-center text-[#8a8882] text-xs">
              Loading report records from MongoDB Atlas...
            </div>
          ) : reportData.length === 0 ? (
            <div className="py-16 text-center text-[#8a8882] text-xs">
              No records found for the selected report filters.
            </div>
          ) : (
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-[#fbfbfa] border-b border-[#e6e5e1] text-[#7a7872] uppercase tracking-wider font-semibold text-[0.68rem]">
                  {/* Dynamic headers based on active report */}
                  {activeReport === 'profit-loss' ? (
                    <>
                      <th className="py-3 px-4">Invoice # &amp; Date</th>
                      <th className="py-3 px-4">Vehicle &amp; Reg No</th>
                      <th className="py-3 px-4">Customer</th>
                      <th className="py-3 px-4 text-right">Purchase (₹)</th>
                      <th className="py-3 px-4 text-right">Repairs (₹)</th>
                      <th className="py-3 px-4 text-right">RTO (₹)</th>
                      <th className="py-3 px-4 text-right">Total Landed (₹)</th>
                      <th className="py-3 px-4 text-right">Selling Price (₹)</th>
                      <th className="py-3 px-4 text-right">Net Profit / Loss (₹)</th>
                    </>
                  ) : activeReport === 'purchases' ? (
                    <>
                      <th className="py-3 px-4">Purchase Ref #</th>
                      <th className="py-3 px-4">Vehicle &amp; Reg No</th>
                      <th className="py-3 px-4">Seller Name &amp; Contact</th>
                      <th className="py-3 px-4">Date</th>
                      <th className="py-3 px-4 text-right">Purchase Price (₹)</th>
                      <th className="py-3 px-4 text-right">Amount Paid (₹)</th>
                      <th className="py-3 px-4">Documents Status</th>
                    </>
                  ) : activeReport === 'repairs' ? (
                    <>
                      <th className="py-3 px-4">Repair ID</th>
                      <th className="py-3 px-4">Vehicle Reg No</th>
                      <th className="py-3 px-4">Description</th>
                      <th className="py-3 px-4 text-right">Parts Cost (₹)</th>
                      <th className="py-3 px-4 text-right">Labour (₹)</th>
                      <th className="py-3 px-4 text-right">Total Cost (₹)</th>
                      <th className="py-3 px-4">Status</th>
                    </>
                  ) : activeReport === 'parts-stock' ? (
                    <>
                      <th className="py-3 px-4">SKU / Code</th>
                      <th className="py-3 px-4">Part Name</th>
                      <th className="py-3 px-4">Category</th>
                      <th className="py-3 px-4 text-right">Stock Qty</th>
                      <th className="py-3 px-4 text-right">Unit Cost (₹)</th>
                      <th className="py-3 px-4 text-right">Valuation (₹)</th>
                      <th className="py-3 px-4">Reorder Status</th>
                    </>
                  ) : activeReport === 'transfers' ? (
                    <>
                      <th className="py-3 px-4">Transfer Ref</th>
                      <th className="py-3 px-4">Vehicle &amp; Reg No</th>
                      <th className="py-3 px-4">Current Owner</th>
                      <th className="py-3 px-4">New Buyer</th>
                      <th className="py-3 px-4">Status</th>
                      <th className="py-3 px-4">Form 29/30</th>
                    </>
                  ) : activeReport === 'rto' ? (
                    <>
                      <th className="py-3 px-4">RTO Ref</th>
                      <th className="py-3 px-4">Vehicle Reg No</th>
                      <th className="py-3 px-4">Service Type</th>
                      <th className="py-3 px-4 text-right">Govt Fee (₹)</th>
                      <th className="py-3 px-4 text-right">Agent Fee (₹)</th>
                      <th className="py-3 px-4 text-right">Total Cost (₹)</th>
                      <th className="py-3 px-4">Status</th>
                    </>
                  ) : activeReport === 'emi-due' ? (
                    <>
                      <th className="py-3 px-4">Account Ref</th>
                      <th className="py-3 px-4">Customer &amp; Phone</th>
                      <th className="py-3 px-4">Vehicle Reg No</th>
                      <th className="py-3 px-4">Due Date</th>
                      <th className="py-3 px-4 text-right">Installment (₹)</th>
                      <th className="py-3 px-4 text-right">Balance Due (₹)</th>
                      <th className="py-3 px-4">Due Status</th>
                    </>
                  ) : (
                    <>
                      <th className="py-3 px-4">Reference #</th>
                      <th className="py-3 px-4">Vehicle / Entity</th>
                      <th className="py-3 px-4">Party Details</th>
                      <th className="py-3 px-4">Date</th>
                      <th className="py-3 px-4 text-right">Primary Amount (₹)</th>
                      <th className="py-3 px-4 text-right">Balance / Net (₹)</th>
                      <th className="py-3 px-4">Status</th>
                    </>
                  )}
                </tr>
              </thead>
              <tbody className="divide-y divide-[#f0efe9]">
                {reportData.map((row, i) => {
                  if (activeReport === 'profit-loss') {
                    return (
                      <tr key={i} className="hover:bg-[#fbfbfa]">
                        <td className="py-3 px-4 font-mono font-semibold text-[#141413]">
                          <div>{row.invoiceNo || row.saleId}</div>
                          <div className="text-[0.68rem] text-[#8a8882]">{row.saleDate}</div>
                        </td>
                        <td className="py-3 px-4">
                          <div className="font-semibold text-[#141413]">{row.vehicleName}</div>
                          <div className="font-mono text-[0.68rem] text-[#8a8882]">{row.registrationNumber}</div>
                        </td>
                        <td className="py-3 px-4 font-medium text-[#141413]">{row.customerName}</td>
                        <td className="py-3 px-4 text-right font-medium text-[#141413]">₹{(row.purchasePrice || 0).toLocaleString('en-IN')}</td>
                        <td className="py-3 px-4 text-right font-medium text-[#7a7872]">₹{(row.repairCost || 0).toLocaleString('en-IN')}</td>
                        <td className="py-3 px-4 text-right font-medium text-[#7a7872]">₹{(row.rtoExpenses || 0).toLocaleString('en-IN')}</td>
                        <td className="py-3 px-4 text-right font-bold text-[#141413]">₹{(row.totalInvestment || 0).toLocaleString('en-IN')}</td>
                        <td className="py-3 px-4 text-right font-bold text-[#141413]">₹{(row.sellingPrice || 0).toLocaleString('en-IN')}</td>
                        <td className={`py-3 px-4 text-right font-bold ${row.isProfit ? 'text-[#137333]' : 'text-[#c81e1e]'}`}>
                          {row.isProfit ? `+₹${Number(row.netProfit || 0).toLocaleString('en-IN')}` : `-₹${Math.abs(Number(row.netProfit || 0)).toLocaleString('en-IN')}`}
                          <span className="block text-[0.65rem] font-normal text-[#8a8882]">{row.marginPercent}% margin</span>
                        </td>
                      </tr>
                    );
                  }

                  if (activeReport === 'purchases') {
                    return (
                      <tr key={i} className="hover:bg-[#fbfbfa]">
                        <td className="py-3 px-4 font-mono font-semibold text-[#141413]">{row.purchaseId}</td>
                        <td className="py-3 px-4 font-semibold text-[#141413]">
                          <div>{row.vehicleName || `${row.make || ''} ${row.model || ''}`}</div>
                          <div className="font-mono text-[0.68rem] text-[#8a8882]">{row.registrationNumber}</div>
                        </td>
                        <td className="py-3 px-4">
                          <div className="font-medium text-[#141413]">{row.sellerName}</div>
                          <div className="text-[0.68rem] text-[#7a7872]">{row.sellerPhone}</div>
                        </td>
                        <td className="py-3 px-4 font-mono text-[#7a7872]">
                          {row.purchaseDate ? new Date(row.purchaseDate).toLocaleDateString('en-IN') : '—'}
                        </td>
                        <td className="py-3 px-4 text-right font-bold text-[#141413]">₹{(row.purchasePrice || 0).toLocaleString('en-IN')}</td>
                        <td className="py-3 px-4 text-right font-semibold text-[#137333]">₹{(row.amountPaid || 0).toLocaleString('en-IN')}</td>
                        <td className="py-3 px-4">
                          <span className="text-[0.68rem] text-[#7a7872]">{row.documentsPending || 'All Received'}</span>
                        </td>
                      </tr>
                    );
                  }

                  if (activeReport === 'repairs') {
                    return (
                      <tr key={i} className="hover:bg-[#fbfbfa]">
                        <td className="py-3 px-4 font-mono font-semibold text-[#141413]">{row.repairId}</td>
                        <td className="py-3 px-4 font-mono font-semibold text-[#141413]">{row.registrationNumber}</td>
                        <td className="py-3 px-4 text-[#141413] max-w-xs truncate">{row.repairDescription}</td>
                        <td className="py-3 px-4 text-right font-medium text-[#141413]">₹{(row.partsCost || 0).toLocaleString('en-IN')}</td>
                        <td className="py-3 px-4 text-right font-medium text-[#141413]">₹{(row.labourCharges || 0).toLocaleString('en-IN')}</td>
                        <td className="py-3 px-4 text-right font-bold text-[#c81e1e]">₹{(row.totalRepairCost || 0).toLocaleString('en-IN')}</td>
                        <td className="py-3 px-4">
                          <span className="px-2 py-0.5 rounded-full text-[0.65rem] font-semibold bg-[#e6f4ea] text-[#137333]">
                            {row.repairStatus || 'Completed'}
                          </span>
                        </td>
                      </tr>
                    );
                  }

                  if (activeReport === 'parts-stock') {
                    return (
                      <tr key={i} className="hover:bg-[#fbfbfa]">
                        <td className="py-3 px-4 font-mono font-semibold text-[#141413]">{row.sku || row.partId}</td>
                        <td className="py-3 px-4 font-semibold text-[#141413]">{row.partName}</td>
                        <td className="py-3 px-4 text-[#7a7872]">{row.category}</td>
                        <td className="py-3 px-4 text-right font-bold text-[#141413]">{row.currentStock} units</td>
                        <td className="py-3 px-4 text-right font-medium text-[#141413]">₹{Number(row.unitCost || 0).toLocaleString('en-IN')}</td>
                        <td className="py-3 px-4 text-right font-bold text-[#141413]">₹{Number(row.stockValuation || 0).toLocaleString('en-IN')}</td>
                        <td className="py-3 px-4">
                          {row.isLowStock ? (
                            <span className="px-2 py-0.5 rounded-full text-[0.65rem] font-semibold bg-red-100 text-red-700">
                              Low Stock Alert
                            </span>
                          ) : (
                            <span className="px-2 py-0.5 rounded-full text-[0.65rem] font-medium bg-[#e6f4ea] text-[#137333]">
                              In Stock
                            </span>
                          )}
                        </td>
                      </tr>
                    );
                  }

                  if (activeReport === 'emi-due') {
                    return (
                      <tr key={i} className="hover:bg-[#fbfbfa]">
                        <td className="py-3 px-4 font-mono font-semibold text-[#141413]">{row.accountRef}</td>
                        <td className="py-3 px-4">
                          <div className="font-semibold text-[#141413]">{row.customerName}</div>
                          <div className="text-[0.68rem] text-[#7a7872]">{row.customerPhone}</div>
                        </td>
                        <td className="py-3 px-4 font-mono text-[#141413]">{row.registrationNumber}</td>
                        <td className="py-3 px-4 font-mono text-[#141413]">
                          {new Date(row.dueDate).toLocaleDateString('en-IN')}
                        </td>
                        <td className="py-3 px-4 text-right font-medium text-[#141413]">₹{Number(row.amount || 0).toLocaleString('en-IN')}</td>
                        <td className="py-3 px-4 text-right font-bold text-[#c81e1e]">₹{Number(row.dueBalance || 0).toLocaleString('en-IN')}</td>
                        <td className="py-3 px-4">
                          <span className={`px-2 py-0.5 rounded-full text-[0.65rem] font-semibold ${
                            row.isOverdue ? 'bg-red-100 text-red-700' : 'bg-amber-100 text-amber-800'
                          }`}>
                            {row.status}
                          </span>
                        </td>
                      </tr>
                    );
                  }

                  // Default Fallback Row
                  return (
                    <tr key={i} className="hover:bg-[#fbfbfa]">
                      <td className="py-3 px-4 font-mono font-semibold text-[#141413]">
                        {row.invoiceNo || row.saleId || row.rtoRecordId || row.transferId || row.referenceNo || `REF-${i}`}
                      </td>
                      <td className="py-3 px-4 font-semibold text-[#141413]">
                        {row.vehicleName || row.registrationNumber || row.partName || 'Entity'}
                      </td>
                      <td className="py-3 px-4 text-[#141413]">
                        {row.customerName || row.sellerName || row.newOwnerName || 'Party'}
                      </td>
                      <td className="py-3 px-4 font-mono text-[#7a7872]">
                        {row.saleDate || row.date || row.applicationDate || '—'}
                      </td>
                      <td className="py-3 px-4 text-right font-bold text-[#141413]">
                        ₹{Number(row.sellingPrice || row.amount || row.purchasePrice || row.totalCost || 0).toLocaleString('en-IN')}
                      </td>
                      <td className="py-3 px-4 text-right font-medium text-[#7a7872]">
                        ₹{Number(row.balanceDue || row.netProfit || 0).toLocaleString('en-IN')}
                      </td>
                      <td className="py-3 px-4">
                        <span className="px-2 py-0.5 rounded text-[0.65rem] bg-[#f0efe9] text-[#55534e]">
                          {row.status || row.transferStatus || row.serviceStatus || 'Recorded'}
                        </span>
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
