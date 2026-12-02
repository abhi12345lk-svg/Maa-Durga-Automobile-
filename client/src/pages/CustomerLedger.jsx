import React, { useState, useEffect, useMemo } from 'react';
import { 
  FileSpreadsheet, Search, Filter, Plus, Calendar, DollarSign, 
  Printer, Download, ArrowUpRight, ArrowDownRight, User, Car, 
  CheckCircle2, AlertCircle, X, ChevronRight, FileText
} from 'lucide-react';
import { api } from '../api';

export default function CustomerLedger() {
  const [viewMode, setViewMode] = useState('ALL'); // 'ALL' | 'CUSTOMER_STATEMENT'
  const [entries, setEntries] = useState([]);
  const [summary, setSummary] = useState({ totalDebits: 0, totalCredits: 0, netReceivable: 0 });
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState('ALL');
  
  // Customer Statement State
  const [customersList, setCustomersList] = useState([]);
  const [selectedCustomerId, setSelectedCustomerId] = useState('');
  const [customerStatement, setCustomerStatement] = useState(null);
  const [loadingStatement, setLoadingStatement] = useState(false);

  // Manual Entry Modal
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [formData, setFormData] = useState({
    customerId: '',
    customerName: '',
    customerPhone: '',
    vehicleRegNo: '',
    transactionType: 'DEBIT',
    category: 'SALE',
    amount: '',
    paymentMode: 'Cash',
    notes: 'Showroom account adjustment'
  });

  const fetchLedger = async () => {
    try {
      setLoading(true);
      const res = await api.getAllLedgerEntries();
      const list = res?.data || (Array.isArray(res) ? res : []);
      setEntries(list);
      if (res?.summary) setSummary(res.summary);

      // Also fetch customers list for selector
      const cRes = await api.getCustomers();
      const cList = cRes?.data || (Array.isArray(cRes) ? cRes : []);
      setCustomersList(cList);
    } catch (err) {
      console.error('Failed to load ledger:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchLedger();
  }, []);

  // Fetch individual customer statement
  const loadCustomerStatement = async (cId) => {
    if (!cId) {
      setCustomerStatement(null);
      return;
    }
    try {
      setLoadingStatement(true);
      const res = await api.getCustomerLedger(cId);
      setCustomerStatement(res);
    } catch (err) {
      console.error('Failed to load customer statement:', err);
    } finally {
      setLoadingStatement(false);
    }
  };

  const handleSelectCustomer = (cId) => {
    setSelectedCustomerId(cId);
    if (cId) {
      setViewMode('CUSTOMER_STATEMENT');
      loadCustomerStatement(cId);
    } else {
      setViewMode('ALL');
      setCustomerStatement(null);
    }
  };

  const filteredEntries = useMemo(() => {
    return entries.filter(e => {
      const q = search.toLowerCase();
      const matchesSearch = !q ||
        (e.customerName || '').toLowerCase().includes(q) ||
        (e.customerPhone || '').toLowerCase().includes(q) ||
        (e.referenceNo || '').toLowerCase().includes(q) ||
        (e.vehicleRegNo || '').toLowerCase().includes(q) ||
        (e.notes || '').toLowerCase().includes(q);

      const matchesType = typeFilter === 'ALL' || e.transactionType === typeFilter;
      return matchesSearch && matchesType;
    });
  }, [entries, search, typeFilter]);

  // Handle Manual Entry Submit
  const handleCreateSubmit = async (e) => {
    e.preventDefault();
    if (!formData.customerName || !formData.amount || Number(formData.amount) <= 0) {
      setErrorMsg('Please enter customer name and a valid amount.');
      return;
    }
    try {
      setSubmitting(true);
      await api.createLedgerEntry({
        ...formData,
        customerId: formData.customerId || `cust-${Date.now()}`,
        amount: Number(formData.amount)
      });
      setIsModalOpen(false);
      setFormData({
        customerId: '',
        customerName: '',
        customerPhone: '',
        vehicleRegNo: '',
        transactionType: 'DEBIT',
        category: 'SALE',
        amount: '',
        paymentMode: 'Cash',
        notes: 'Showroom account adjustment'
      });
      await fetchLedger();
      if (selectedCustomerId) {
        await loadCustomerStatement(selectedCustomerId);
      }
    } catch (err) {
      setErrorMsg(err.message || 'Failed to record ledger entry.');
    } finally {
      setSubmitting(false);
    }
  };

  // Export to CSV
  const exportToCSV = () => {
    const listToExport = viewMode === 'CUSTOMER_STATEMENT' && customerStatement ? customerStatement.entries : filteredEntries;
    if (!listToExport || listToExport.length === 0) return;

    const headers = ['Date', 'Reference No', 'Customer Name', 'Phone', 'Vehicle Reg', 'Type', 'Debit (INR)', 'Credit (INR)', 'Running Balance', 'Payment Mode', 'Narration'];
    const rows = listToExport.map(item => [
      new Date(item.date).toLocaleDateString('en-IN'),
      item.referenceNo || '',
      `"${item.customerName || ''}"`,
      item.customerPhone || '',
      item.vehicleRegNo || '',
      item.transactionType || '',
      item.debitAmount || 0,
      item.creditAmount || 0,
      item.runningBalance || 0,
      item.paymentMode || '',
      `"${(item.notes || '').replace(/"/g, '""')}"`
    ]);

    const csvContent = 'data:text/csv;charset=utf-8,' + [headers.join(','), ...rows.map(r => r.join(','))].join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `Maa_Durga_Ledger_${Date.now()}.csv`);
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
            <h1 className="text-2xl sm:text-3xl font-bold text-[#141413] tracking-tight">Customer Ledger & Running Accounts</h1>
            <span className="px-2 py-0.5 text-[0.75rem] font-bold bg-[#f0efe9] text-[#55534e] rounded border border-[#e0dfd8]">
              Module 4
            </span>
          </div>
          <p className="text-[0.875rem] font-medium text-[#4b5563] mt-1">
            Customer debit/credit ledger &amp; running balances.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={exportToCSV}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-[#141413] bg-white border border-[#e6e5e1] hover:bg-[#fbfbfa] rounded-lg transition-colors"
          >
            <Download size={14} /> Export CSV
          </button>
          <button
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-[#141413] bg-white border border-[#e6e5e1] hover:bg-[#fbfbfa] rounded-lg transition-colors"
          >
            <Printer size={14} /> Print Statement
          </button>
          <button
            onClick={() => { setErrorMsg(''); setIsModalOpen(true); }}
            className="inline-flex items-center gap-1.5 bg-[#141413] hover:bg-[#2b2a27] text-white px-3.5 py-2 rounded-lg text-xs font-semibold tracking-wide transition-colors"
          >
            <Plus size={14} /> Manual Entry
          </button>
        </div>
      </div>

      {/* KPI Cards — Spacious & Balanced */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
        <div className="settings-card panel-card rounded-2xl p-5 sm:p-6 shadow-xs border">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-[#374151] dark:text-slate-300 uppercase tracking-wider">Total Debited (Dr)</span>
            <div className="w-8 h-8 rounded-xl bg-red-50 dark:bg-red-950/60 text-[#c81e1e] dark:text-red-400 flex items-center justify-center font-bold border border-red-200 dark:border-red-900/40">
              <ArrowUpRight size={16} />
            </div>
          </div>
          <span className="text-2xl sm:text-3xl font-extrabold text-[#c81e1e] dark:text-red-400 mt-3 block">
            ₹{(viewMode === 'CUSTOMER_STATEMENT' && customerStatement ? customerStatement.summary.totalDebits : summary.totalDebits || 0).toLocaleString('en-IN')}
          </span>
          <span className="text-xs font-semibold text-[#4b5563] dark:text-slate-400 mt-1 block">Total Invoiced / Receivable Charges</span>
        </div>

        <div className="settings-card panel-card rounded-2xl p-5 sm:p-6 shadow-xs border">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-[#374151] dark:text-slate-300 uppercase tracking-wider">Total Credited (Cr)</span>
            <div className="w-8 h-8 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 text-[#15803d] dark:text-emerald-400 flex items-center justify-center font-bold border border-emerald-200 dark:border-emerald-900/40">
              <ArrowDownRight size={16} />
            </div>
          </div>
          <span className="text-2xl sm:text-3xl font-extrabold text-[#15803d] dark:text-emerald-400 mt-3 block">
            ₹{(viewMode === 'CUSTOMER_STATEMENT' && customerStatement ? customerStatement.summary.totalCredits : summary.totalCredits || 0).toLocaleString('en-IN')}
          </span>
          <span className="text-xs font-semibold text-[#4b5563] dark:text-slate-400 mt-1 block">Total Payments Received</span>
        </div>

        <div className="settings-card panel-card rounded-2xl p-5 sm:p-6 shadow-xs border">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-[#374151] dark:text-slate-300 uppercase tracking-wider">Net Position / Balance</span>
            <span className="text-xs px-2.5 py-1 rounded-md font-bold bg-[#f5f4ef] dark:bg-slate-800 text-[#141413] dark:text-slate-200 border border-slate-200 dark:border-slate-700">
              {(viewMode === 'CUSTOMER_STATEMENT' && customerStatement ? customerStatement.summary.netClosingBalance : summary.netReceivable || 0) >= 0 ? 'Dr (Receivable)' : 'Cr (Advance)'}
            </span>
          </div>
          <span className={`text-2xl sm:text-3xl font-extrabold mt-2 block ${
            (viewMode === 'CUSTOMER_STATEMENT' && customerStatement ? customerStatement.summary.netClosingBalance : summary.netReceivable || 0) > 0 
              ? 'text-[#c81e1e]' 
              : 'text-[#15803d]'
          }`}>
            ₹{Math.abs(viewMode === 'CUSTOMER_STATEMENT' && customerStatement ? customerStatement.summary.netClosingBalance : summary.netReceivable || 0).toLocaleString('en-IN')}
          </span>
          <span className="text-[0.8rem] font-semibold text-[#4b5563] mt-0.5 block">
            {viewMode === 'CUSTOMER_STATEMENT' && customerStatement 
              ? customerStatement.summary.status 
              : 'Dealership Net Customer Receivables'}
          </span>
        </div>
      </div>

      {/* Customer Selector & Mode Bar */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 bg-white p-3 rounded-xl border border-[#e6e5e1]">
        <div className="flex flex-col sm:flex-row items-start sm:items-center gap-2 flex-1">
          <label className="text-xs font-semibold text-[#141413] whitespace-nowrap">Filter Customer:</label>
          <select
            value={selectedCustomerId}
            onChange={(e) => handleSelectCustomer(e.target.value)}
            className="w-full sm:w-72 bg-[#fbfbfa] border border-[#e6e5e1] rounded-lg px-3 py-1.5 text-xs text-[#141413] focus:outline-none focus:border-[#141413]"
          >
            <option value="">-- All Customers (General Dealership Ledger) --</option>
            {customersList.map(c => (
              <option key={c.customerId || c._id} value={c.customerId || c._id}>
                {c.name} ({c.mobile || c.phone || 'No Phone'})
              </option>
            ))}
          </select>

          {selectedCustomerId && (
            <button
              onClick={() => handleSelectCustomer('')}
              className="text-xs text-[#7a7872] hover:text-[#141413] flex items-center gap-1"
            >
              <X size={13} /> Reset to General Ledger
            </button>
          )}
        </div>

        {/* Transaction Type Filter */}
        <div className="flex items-center gap-1">
          {['ALL', 'DEBIT', 'CREDIT'].map(t => (
            <button
              key={t}
              onClick={() => setTypeFilter(t)}
              className={`px-3 py-1 text-xs font-medium rounded-lg transition-colors ${
                typeFilter === t
                  ? 'bg-[#141413] text-white'
                  : 'bg-[#fbfbfa] text-[#7a7872] hover:bg-[#f0efe9] border border-[#e6e5e1]'
              }`}
            >
              {t === 'ALL' ? 'All Transactions' : t === 'DEBIT' ? 'Debits (Dr)' : 'Credits (Cr)'}
            </button>
          ))}
        </div>
      </div>

      {/* Printable Statement Header (Visible when Customer is Selected) */}
      {viewMode === 'CUSTOMER_STATEMENT' && customerStatement && (
        <div className="p-4 bg-white rounded-xl border border-[#e6e5e1] shadow-xs flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
          <div>
            <div className="text-xs font-bold text-[#c81e1e] uppercase tracking-wider">Customer Statement of Account</div>
            <div className="text-base font-bold text-[#141413] mt-0.5">
              {customerStatement.customer.name}
            </div>
            <div className="text-xs text-[#7a7872] mt-0.5">
              Contact: {customerStatement.customer.mobile || customerStatement.customer.phone || 'N/A'} · 
              ID: {customerStatement.customer.customerId || customerStatement.customer._id}
            </div>
          </div>
          <div className="text-right">
            <span className="text-[0.68rem] text-[#7a7872] uppercase block">Current Outstanding Balance</span>
            <span className="text-xl font-bold text-[#c81e1e]">
              ₹{customerStatement.summary.netClosingBalance.toLocaleString('en-IN')}
            </span>
            <span className="text-[0.68rem] text-[#8a8882] block mt-0.5">
              {customerStatement.summary.status}
            </span>
          </div>
        </div>
      )}

      {/* SECTION BANNER: General Ledger Statement */}
      <div className="flex items-center justify-between px-4 py-3 bg-emerald-50/70 dark:bg-emerald-950/40 border border-emerald-200/70 dark:border-emerald-900/40 rounded-xl shadow-2xs">
        <div className="flex items-center gap-2.5">
          <span className="w-2.5 h-2.5 rounded-full bg-[#15803d]"></span>
          <h2 className="text-[0.82rem] font-bold text-emerald-950 dark:text-emerald-200 uppercase tracking-wider">
            Double-Entry Accounting Ledger &amp; Statements
          </h2>
          <span className="text-xs font-semibold px-2 py-0.5 rounded-md bg-emerald-100/80 dark:bg-emerald-900/60 text-emerald-800 dark:text-emerald-300">
            {(viewMode === 'CUSTOMER_STATEMENT' ? customerStatement?.entries || [] : filteredEntries).length} Entries
          </span>
        </div>
        <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
          Audited Inflows &amp; Outflows
        </div>
      </div>

      {/* Statement Table */}
      <div className="bg-white rounded-xl border border-[#e6e5e1] shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-[#fbfbfa] border-b border-[#e6e5e1] text-[#7a7872] uppercase tracking-wider font-semibold text-[0.68rem]">
                <th className="py-3 px-4">Date</th>
                <th className="py-3 px-4">Ref #</th>
                <th className="py-3 px-4">Customer & Phone</th>
                <th className="py-3 px-4">Vehicle Reg</th>
                <th className="py-3 px-4">Description / Narration</th>
                <th className="py-3 px-4 text-right">Debit (Dr)</th>
                <th className="py-3 px-4 text-right">Credit (Cr)</th>
                <th className="py-3 px-4 text-right">Running Bal</th>
                <th className="py-3 px-4">Mode</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#f0efe9]">
              {loading || loadingStatement ? (
                <tr>
                  <td colSpan={9} className="py-12 text-center text-[#8a8882]">Loading ledger transactions...</td>
                </tr>
              ) : (viewMode === 'CUSTOMER_STATEMENT' ? customerStatement?.entries || [] : filteredEntries).length === 0 ? (
                <tr>
                  <td colSpan={9} className="py-12 text-center text-[#8a8882]">
                    No ledger transactions found matching the filter.
                  </td>
                </tr>
              ) : (
                (viewMode === 'CUSTOMER_STATEMENT' ? customerStatement?.entries || [] : filteredEntries).map((item) => {
                  const isDebit = item.transactionType === 'DEBIT';
                  return (
                    <tr key={item._id} className="hover:bg-[#fbfbfa] transition-colors">
                      <td className="py-3 px-4 font-mono text-[#141413]">
                        {new Date(item.date).toLocaleDateString('en-IN')}
                      </td>
                      <td className="py-3 px-4 font-mono font-medium text-[#141413]">
                        {item.referenceNo}
                      </td>
                      <td className="py-3 px-4">
                        <div className="font-semibold text-[#141413]">{item.customerName}</div>
                        <div className="text-[0.68rem] text-[#7a7872]">{item.customerPhone || 'N/A'}</div>
                      </td>
                      <td className="py-3 px-4 font-mono text-[#7a7872]">
                        {item.vehicleRegNo || '—'}
                      </td>
                      <td className="py-3 px-4 max-w-xs truncate text-[#141413]">
                        <span className="font-medium">{item.category}</span>
                        {item.notes && <span className="text-[#7a7872]"> · {item.notes}</span>}
                      </td>
                      <td className="py-3 px-4 text-right font-bold text-red-600 dark:text-red-400 num-tabular">
                        {item.debitAmount > 0 ? `₹${item.debitAmount.toLocaleString('en-IN')}` : '—'}
                      </td>
                      <td className="py-3 px-4 text-right font-bold text-emerald-700 dark:text-emerald-400 num-tabular">
                        {item.creditAmount > 0 ? `₹${item.creditAmount.toLocaleString('en-IN')}` : '—'}
                      </td>
                      <td className="py-3 px-4 text-right font-black text-[#141413] num-tabular">
                        ₹{(item.runningBalance || 0).toLocaleString('en-IN')}
                      </td>
                      <td className="py-3 px-4">
                        <span className="px-2 py-0.5 rounded text-[0.68rem] bg-[#f0efe9] text-[#55534e]">
                          {item.paymentMode || 'Cash'}
                        </span>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* ================= MODAL: MANUAL LEDGER ADJUSTMENT ================= */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-md bg-white rounded-xl shadow-xl overflow-hidden border border-[#e6e5e1]">
            <div className="p-4 border-b border-[#e6e5e1] flex items-center justify-between bg-[#fbfbfa]">
              <div className="flex items-center gap-2">
                <FileSpreadsheet size={16} className="text-[#141413]" />
                <h3 className="text-sm font-bold text-[#141413]">Record Ledger Journal Entry</h3>
              </div>
              <button onClick={() => setIsModalOpen(false)} className="text-[#7a7872] hover:bg-[#e6e5e1] p-1 rounded">
                <X size={16} />
              </button>
            </div>

            <form onSubmit={handleCreateSubmit} className="p-4 space-y-3.5">
              {errorMsg && (
                <div className="p-2.5 bg-red-50 text-red-700 text-xs rounded-md border border-red-200">
                  {errorMsg}
                </div>
              )}

              <div>
                <label className="block text-xs font-medium text-[#141413] mb-1">
                  Transaction Entry Type *
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <label className={`p-2.5 rounded-lg border text-xs cursor-pointer flex items-center justify-center gap-2 ${
                    formData.transactionType === 'DEBIT' ? 'border-red-600 bg-red-50 text-red-700 font-bold' : 'border-[#e6e5e1] text-[#7a7872]'
                  }`}>
                    <input
                      type="radio"
                      name="transactionType"
                      value="DEBIT"
                      checked={formData.transactionType === 'DEBIT'}
                      onChange={() => setFormData({ ...formData, transactionType: 'DEBIT' })}
                      className="accent-red-600"
                    />
                    DEBIT (Customer Owes)
                  </label>
                  <label className={`p-2.5 rounded-lg border text-xs cursor-pointer flex items-center justify-center gap-2 ${
                    formData.transactionType === 'CREDIT' ? 'border-emerald-600 bg-emerald-50 text-emerald-800 font-bold' : 'border-[#e6e5e1] text-[#7a7872]'
                  }`}>
                    <input
                      type="radio"
                      name="transactionType"
                      value="CREDIT"
                      checked={formData.transactionType === 'CREDIT'}
                      onChange={() => setFormData({ ...formData, transactionType: 'CREDIT' })}
                      className="accent-emerald-600"
                    />
                    CREDIT (Payment Received)
                  </label>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#141413] mb-1">
                  Select Existing Customer
                </label>
                <select
                  value={formData.customerId}
                  onChange={(e) => {
                    const c = customersList.find(item => (item.customerId || item._id) === e.target.value);
                    setFormData({
                      ...formData,
                      customerId: e.target.value,
                      customerName: c ? c.name : formData.customerName,
                      customerPhone: c ? (c.mobile || c.phone) : formData.customerPhone
                    });
                  }}
                  className="w-full bg-[#fbfbfa] border border-[#e6e5e1] rounded-lg px-3 py-2 text-xs text-[#141413] focus:outline-none focus:border-[#141413]"
                >
                  <option value="">-- Or enter custom customer below --</option>
                  {customersList.map(c => (
                    <option key={c.customerId || c._id} value={c.customerId || c._id}>
                      {c.name} ({c.mobile || c.phone})
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-[#141413] mb-1">
                    Customer Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={formData.customerName}
                    onChange={(e) => setFormData({ ...formData, customerName: e.target.value })}
                    className="w-full bg-[#fbfbfa] border border-[#e6e5e1] rounded-lg px-3 py-2 text-xs text-[#141413] focus:outline-none focus:border-[#141413]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#141413] mb-1">
                    Customer Phone
                  </label>
                  <input
                    type="text"
                    value={formData.customerPhone}
                    onChange={(e) => setFormData({ ...formData, customerPhone: e.target.value })}
                    className="w-full bg-[#fbfbfa] border border-[#e6e5e1] rounded-lg px-3 py-2 text-xs text-[#141413] focus:outline-none focus:border-[#141413]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-[#141413] mb-1">
                    Amount (INR) *
                  </label>
                  <input
                    type="number"
                    required
                    min="1"
                    value={formData.amount}
                    onChange={(e) => setFormData({ ...formData, amount: e.target.value })}
                    className="w-full bg-[#fbfbfa] border border-[#e6e5e1] rounded-lg px-3 py-2 text-xs font-semibold text-[#141413] focus:outline-none focus:border-[#141413]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#141413] mb-1">
                    Vehicle Reg No
                  </label>
                  <input
                    type="text"
                    value={formData.vehicleRegNo}
                    onChange={(e) => setFormData({ ...formData, vehicleRegNo: e.target.value.toUpperCase() })}
                    className="w-full bg-[#fbfbfa] border border-[#e6e5e1] rounded-lg px-3 py-2 text-xs font-mono text-[#141413] focus:outline-none focus:border-[#141413]"
                    placeholder="e.g. CG-04-XX-1234"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-[#141413] mb-1">
                    Category
                  </label>
                  <select
                    value={formData.category}
                    onChange={(e) => setFormData({ ...formData, category: e.target.value })}
                    className="w-full bg-[#fbfbfa] border border-[#e6e5e1] rounded-lg px-3 py-2 text-xs text-[#141413] focus:outline-none focus:border-[#141413]"
                  >
                    <option value="SALE">Vehicle Sale</option>
                    <option value="DOWN_PAYMENT">Down Payment</option>
                    <option value="EMI">EMI Installment</option>
                    <option value="REPAIR">Workshop Repair</option>
                    <option value="SPARE_PARTS">Spare Parts</option>
                    <option value="RTO">RTO Fees</option>
                    <option value="OPENING_BALANCE">Opening Balance</option>
                    <option value="OTHER">Other Adjustment</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#141413] mb-1">
                    Payment Mode
                  </label>
                  <select
                    value={formData.paymentMode}
                    onChange={(e) => setFormData({ ...formData, paymentMode: e.target.value })}
                    className="w-full bg-[#fbfbfa] border border-[#e6e5e1] rounded-lg px-3 py-2 text-xs text-[#141413] focus:outline-none focus:border-[#141413]"
                  >
                    <option value="Cash">Cash</option>
                    <option value="UPI">UPI / Google Pay</option>
                    <option value="Bank Transfer">Bank Transfer / NEFT</option>
                    <option value="Cheque">Cheque</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#141413] mb-1">
                  Narration / Notes
                </label>
                <textarea
                  rows={2}
                  value={formData.notes}
                  onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
                  className="w-full bg-[#fbfbfa] border border-[#e6e5e1] rounded-lg px-3 py-2 text-xs text-[#141413] focus:outline-none focus:border-[#141413]"
                />
              </div>

              <div className="pt-2 flex items-center justify-end gap-2 border-t border-[#e6e5e1]">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-3 py-1.5 text-xs text-[#7a7872] hover:bg-[#f0efe9] rounded-lg"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-4 py-2 bg-[#141413] hover:bg-[#2b2a27] text-white text-xs font-semibold rounded-lg disabled:opacity-50"
                >
                  {submitting ? 'Posting...' : 'Post Entry to Ledger'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
