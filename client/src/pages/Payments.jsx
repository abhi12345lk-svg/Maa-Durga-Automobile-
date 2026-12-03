import React, { useState, useEffect, useMemo } from 'react';
import { 
  CreditCard, Search, Filter, Plus, Calendar, DollarSign, 
  Printer, ArrowUpRight, ArrowDownRight, CheckCircle2, Clock, 
  X, User, Car, FileText, ChevronRight, Download, Banknote, Landmark
} from 'lucide-react';
import { api } from '../api';

export default function Payments({
  settings = {},
  sales = [],
  initialPaymentData,
  onClearInitialPaymentData,
  onRefreshData
}) {
  const [activeTab, setActiveTab] = useState('CASHBOOK'); // 'CASHBOOK' | 'PAYMENT_IN' | 'PAYMENT_OUT' | 'PENDING'
  const [payments, setPayments] = useState([]);
  const [cashbookSummary, setCashbookSummary] = useState({
    totalMoneyIn: 0,
    totalMoneyOut: 0,
    netCashbookBalance: 0,
    breakdownIn: { cash: 0, bank: 0, upi: 0 }
  });
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [modeFilter, setModeFilter] = useState('ALL');

  // Modals
  const [isReceiptModalOpen, setIsReceiptModalOpen] = useState(false);
  const [selectedReceipt, setSelectedReceipt] = useState(null);
  const [isAddInModalOpen, setIsAddInModalOpen] = useState(false);
  const [isAddOutModalOpen, setIsAddOutModalOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  // Form State: Payment In
  const [formIn, setFormIn] = useState({
    direction: 'IN',
    partyName: '',
    partyType: 'Customer',
    category: 'VEHICLE_SALE',
    amount: '',
    paymentMode: 'Cash',
    vehicleRegNo: '',
    transactionRef: '',
    paymentDate: new Date().toISOString().substring(0, 10),
    notes: 'Showroom vehicle payment receipt'
  });

  // Form State: Payment Out
  const [formOut, setFormOut] = useState({
    direction: 'OUT',
    partyName: '',
    partyType: 'Vendor',
    category: 'SPARE_PARTS',
    amount: '',
    paymentMode: 'Cash',
    vehicleRegNo: '',
    transactionRef: '',
    paymentDate: new Date().toISOString().substring(0, 10),
    notes: 'Operational showroom payout'
  });

  const fetchPayments = async () => {
    try {
      setLoading(true);
      const res = await api.getCashbookPayments();
      const list = res?.data || (Array.isArray(res) ? res : []);
      setPayments(list);
      if (res?.cashbookSummary) setCashbookSummary(res.cashbookSummary);
    } catch (err) {
      console.error('Failed to load payments:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchPayments();
    const handleSync = () => fetchPayments();
    window.addEventListener('mda_data_sync', handleSync);
    return () => window.removeEventListener('mda_data_sync', handleSync);
  }, []);

  // Handle triggered payment from external triggers (e.g. Sales)
  useEffect(() => {
    if (initialPaymentData) {
      setFormIn({
        direction: 'IN',
        partyName: initialPaymentData.customerName || '',
        partyType: 'Customer',
        category: 'VEHICLE_SALE',
        amount: initialPaymentData.balanceDue || 50000,
        paymentMode: 'Bank Transfer',
        vehicleRegNo: initialPaymentData.registrationNumber || '',
        transactionRef: `INV-${Date.now().toString().slice(-6)}`,
        paymentDate: new Date().toISOString().substring(0, 10),
        notes: `Settlement for Invoice #${initialPaymentData.invoiceNo || 'INV'}`
      });
      setIsAddInModalOpen(true);
      if (onClearInitialPaymentData) onClearInitialPaymentData();
    }
  }, [initialPaymentData, onClearInitialPaymentData]);

  // Filtered Payments List
  const filteredPayments = useMemo(() => {
    return payments.filter(p => {
      const q = search.toLowerCase();
      const matchesSearch = !q ||
        (p.partyName || '').toLowerCase().includes(q) ||
        (p.paymentId || '').toLowerCase().includes(q) ||
        (p.receiptNo || '').toLowerCase().includes(q) ||
        (p.vehicleRegNo || '').toLowerCase().includes(q) ||
        (p.transactionRef || '').toLowerCase().includes(q) ||
        (p.notes || '').toLowerCase().includes(q);

      const matchesMode = modeFilter === 'ALL' || p.paymentMode === modeFilter;

      let matchesTab = true;
      if (activeTab === 'PAYMENT_IN') matchesTab = p.direction === 'IN';
      else if (activeTab === 'PAYMENT_OUT') matchesTab = p.direction === 'OUT';

      return matchesSearch && matchesMode && matchesTab;
    });
  }, [payments, search, modeFilter, activeTab]);

  // Pending Receivables calculation from Sales
  const pendingInvoices = useMemo(() => {
    return (sales || [])
      .filter(s => {
        const balance = Number(s.balanceDue ?? (Number(s.totalAmount || 0) - Number(s.paidAmount || 0)));
        return balance > 1;
      })
      .map(s => ({
        saleId: s._id || s.id,
        invoiceNo: s.invoiceNo || s.invoiceId || 'INV',
        customerName: s.customerName || s.customer || 'Customer',
        customerPhone: s.customerPhone || 'N/A',
        vehicleName: s.vehicleName || 'Vehicle',
        registrationNumber: s.registrationNumber || '',
        totalAmount: Number(s.totalAmount || 0),
        paidAmount: Number(s.paidAmount || 0),
        balanceDue: Number(s.balanceDue ?? (Number(s.totalAmount || 0) - Number(s.paidAmount || 0)))
      }));
  }, [sales]);

  const totalPendingReceivable = useMemo(() => {
    return pendingInvoices.reduce((sum, item) => sum + item.balanceDue, 0);
  }, [pendingInvoices]);

  // Handle Submit Payment In
  const handleSubmitPaymentIn = async (e) => {
    e.preventDefault();
    if (!formIn.partyName || !formIn.amount || Number(formIn.amount) <= 0) {
      setErrorMsg('Please enter customer/party name and valid amount.');
      return;
    }
    try {
      setSubmitting(true);
      await api.createCentralPayment({
        ...formIn,
        amount: Number(formIn.amount)
      });
      setIsAddInModalOpen(false);
      setFormIn({
        direction: 'IN',
        partyName: '',
        partyType: 'Customer',
        category: 'VEHICLE_SALE',
        amount: '',
        paymentMode: 'Cash',
        vehicleRegNo: '',
        transactionRef: '',
        paymentDate: new Date().toISOString().substring(0, 10),
        notes: 'Showroom vehicle payment receipt'
      });
      await fetchPayments();
      if (onRefreshData) onRefreshData();
    } catch (err) {
      setErrorMsg(err.message || 'Failed to record payment in.');
    } finally {
      setSubmitting(false);
    }
  };

  // Handle Submit Payment Out
  const handleSubmitPaymentOut = async (e) => {
    e.preventDefault();
    if (!formOut.partyName || !formOut.amount || Number(formOut.amount) <= 0) {
      setErrorMsg('Please enter payee/vendor name and valid amount.');
      return;
    }
    try {
      setSubmitting(true);
      await api.createCentralPayment({
        ...formOut,
        amount: Number(formOut.amount)
      });
      setIsAddOutModalOpen(false);
      setFormOut({
        direction: 'OUT',
        partyName: '',
        partyType: 'Vendor',
        category: 'SPARE_PARTS',
        amount: '',
        paymentMode: 'Cash',
        vehicleRegNo: '',
        transactionRef: '',
        paymentDate: new Date().toISOString().substring(0, 10),
        notes: 'Operational showroom payout'
      });
      await fetchPayments();
      if (onRefreshData) onRefreshData();
    } catch (err) {
      setErrorMsg(err.message || 'Failed to record payout voucher.');
    } finally {
      setSubmitting(false);
    }
  };

  const handlePrintVoucher = (payment) => {
    setSelectedReceipt(payment);
    setIsReceiptModalOpen(true);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-[#e6e5e1] pb-5">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-2xl sm:text-3xl font-bold text-[#141413] tracking-tight">Payments & Cashbook Management</h1>
            <span className="px-2 py-0.5 text-[0.75rem] font-bold bg-[#f0efe9] text-[#55534e] rounded border border-[#e0dfd8]">
              Module 5
            </span>
          </div>
          <p className="text-[0.875rem] font-medium text-[#4b5563] mt-1">
            Cash receipts, expense vouchers &amp; cashbook balance.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => { setErrorMsg(''); setIsAddInModalOpen(true); }}
            className="inline-flex items-center gap-1.5 bg-[#137333] hover:bg-[#0f5c29] text-white px-3.5 py-2.5 rounded-lg text-xs font-semibold tracking-wide transition-colors"
          >
            <Plus size={14} /> + Record Payment In (Receipt)
          </button>
          <button
            onClick={() => { setErrorMsg(''); setIsAddOutModalOpen(true); }}
            className="inline-flex items-center gap-1.5 bg-[#141413] hover:bg-[#2b2a27] text-white px-3.5 py-2.5 rounded-lg text-xs font-semibold tracking-wide transition-colors"
          >
            <Plus size={14} /> + Record Payment Out (Voucher)
          </button>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className="bg-white p-4 rounded-xl border border-[#e6e5e1] shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-[#374151] uppercase tracking-wider">Total Inflow (Receipts)</span>
            <div className="w-7 h-7 rounded-full bg-[#f0fdf4] text-[#15803d] flex items-center justify-center font-bold">
              <ArrowDownRight size={14} />
            </div>
          </div>
          <span className="text-2xl sm:text-3xl font-black text-[#15803d] mt-2 block num-tabular">
            ₹{(cashbookSummary.totalMoneyIn || 0).toLocaleString('en-IN')}
          </span>
          <div className="flex items-center gap-2 text-xs font-semibold text-[#4b5563] mt-1 num-tabular">
            <span>Cash: ₹{(cashbookSummary.breakdownIn?.cash || 0).toLocaleString('en-IN')}</span>
            <span>·</span>
            <span>Bank: ₹{(cashbookSummary.breakdownIn?.bank || 0).toLocaleString('en-IN')}</span>
          </div>
        </div>

        <div className="bg-white p-4 rounded-xl border border-[#e6e5e1] shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-[#374151] uppercase tracking-wider">Total Outflow (Expenses)</span>
            <div className="w-7 h-7 rounded-full bg-[#fef2f2] text-[#c81e1e] flex items-center justify-center font-bold">
              <ArrowUpRight size={14} />
            </div>
          </div>
          <span className="text-2xl sm:text-3xl font-black text-[#c81e1e] mt-2 block num-tabular">
            ₹{(cashbookSummary.totalMoneyOut || 0).toLocaleString('en-IN')}
          </span>
          <span className="text-xs font-semibold text-[#4b5563] mt-0.5 block">Disbursements & Overheads</span>
        </div>

        <div className="bg-white p-4 rounded-xl border border-[#e6e5e1] shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-[#374151] uppercase tracking-wider">Net Cashbook Balance</span>
            <div className="w-7 h-7 rounded-full bg-[#eff6ff] text-[#1d4ed8] flex items-center justify-center font-bold">
              <DollarSign size={14} />
            </div>
          </div>
          <span className={`text-2xl sm:text-3xl font-black mt-2 block num-tabular ${
            (cashbookSummary.netCashbookBalance || 0) >= 0 ? 'text-[#1d4ed8]' : 'text-[#c81e1e]'
          }`}>
            ₹{(cashbookSummary.netCashbookBalance || 0).toLocaleString('en-IN')}
          </span>
          <span className="text-xs font-semibold text-[#4b5563] mt-0.5 block">Net Dealership Liquidity</span>
        </div>

        <div className="bg-white p-4 rounded-xl border border-[#e6e5e1] shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-[#374151] uppercase tracking-wider">Uncollected Invoices</span>
            <div className="w-7 h-7 rounded-full bg-[#fff7ed] text-[#c2410c] flex items-center justify-center font-bold">
              <Clock size={14} />
            </div>
          </div>
          <span className="text-2xl sm:text-3xl font-black text-[#c2410c] mt-2 block num-tabular">
            ₹{totalPendingReceivable.toLocaleString('en-IN')}
          </span>
          <span className="text-xs font-semibold text-[#4b5563] mt-0.5 block">{pendingInvoices.length} Pending Vehicle Deals</span>
        </div>
      </div>

      {/* Tabs & Filters */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 bg-white p-3 rounded-xl border border-[#e6e5e1]">
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 sm:pb-0">
          {[
            { id: 'CASHBOOK', label: 'Cashbook (All Entries)' },
            { id: 'PAYMENT_IN', label: 'Payment In (Receipts)' },
            { id: 'PAYMENT_OUT', label: 'Payment Out (Vouchers)' },
            { id: 'PENDING', label: `Pending Invoices (${pendingInvoices.length})` }
          ].map(t => (
            <button
              key={t.id}
              onClick={() => setActiveTab(t.id)}
              className={`px-3 py-1.5 text-xs font-medium rounded-lg whitespace-nowrap transition-colors ${
                activeTab === t.id
                  ? 'bg-[#141413] text-white'
                  : 'bg-[#fbfbfa] text-[#7a7872] hover:bg-[#f0efe9] border border-[#e6e5e1]'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {activeTab !== 'PENDING' && (
          <div className="flex items-center gap-2">
            <div className="relative flex-1 sm:w-64">
              <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#8a8882]" />
              <input
                type="text"
                placeholder="Search party, voucher #, reg no.."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="w-full bg-[#fbfbfa] border border-[#e6e5e1] rounded-lg pl-9 pr-3 py-1 text-xs text-[#141413] focus:outline-none focus:border-[#141413]"
              />
            </div>
            <select
              value={modeFilter}
              onChange={(e) => setModeFilter(e.target.value)}
              className="bg-[#fbfbfa] border border-[#e6e5e1] rounded-lg px-2.5 py-1 text-xs text-[#141413] focus:outline-none"
            >
              <option value="ALL">All Modes</option>
              <option value="Cash">Cash</option>
              <option value="Bank">Bank Transfer</option>
              <option value="UPI">UPI</option>
              <option value="Cheque">Cheque</option>
            </select>
          </div>
        )}
      </div>

      {/* SECTION BANNER: Central Cashbook & Voucher Register */}
      <div className="flex items-center justify-between px-4 py-3 bg-emerald-50/70 dark:bg-emerald-950/40 border border-emerald-200/70 dark:border-emerald-900/40 rounded-xl shadow-2xs">
        <div className="flex items-center gap-2.5">
          <span className="w-2.5 h-2.5 rounded-full bg-[#15803d]"></span>
          <h2 className="text-[0.82rem] font-bold text-emerald-950 dark:text-emerald-200 uppercase tracking-wider">
            {activeTab === 'PENDING' ? 'Pending Customer Invoices' : 'Central Cashbook & Disbursal Register'}
          </h2>
          <span className="text-xs font-semibold px-2 py-0.5 rounded-md bg-emerald-100/80 dark:bg-emerald-900/60 text-emerald-800 dark:text-emerald-300">
            {activeTab === 'PENDING' ? `${pendingInvoices.length} Invoices` : `${filteredPayments.length} Transactions`}
          </span>
        </div>
        <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
          Audited Inflows &amp; Payout Vouchers
        </div>
      </div>

      {/* Main Content Area */}
      {activeTab === 'PENDING' ? (
        /* PENDING INVOICES TABLE */
        <div className="bg-white rounded-xl border border-[#e6e5e1] shadow-xs overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-[#fbfbfa] border-b border-[#e6e5e1] text-[#7a7872] uppercase tracking-wider font-semibold text-[0.68rem]">
                  <th className="py-3 px-4">Invoice #</th>
                  <th className="py-3 px-4">Customer & Phone</th>
                  <th className="py-3 px-4">Vehicle Details</th>
                  <th className="py-3 px-4">Invoice Total</th>
                  <th className="py-3 px-4">Paid So Far</th>
                  <th className="py-3 px-4">Balance Outstanding</th>
                  <th className="py-3 px-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#f0efe9]">
                {pendingInvoices.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-12 text-center text-[#8a8882]">
                      No pending sales invoices. All vehicle deals are settled!
                    </td>
                  </tr>
                ) : (
                  pendingInvoices.map((inv) => (
                    <tr key={inv.saleId} className="hover:bg-[#fbfbfa]">
                      <td className="py-3.5 px-4 font-mono font-semibold text-[#141413]">
                        {inv.invoiceNo}
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="font-semibold text-[#141413]">{inv.customerName}</div>
                        <div className="text-[0.68rem] text-[#7a7872]">{inv.customerPhone}</div>
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="font-medium text-[#141413]">{inv.vehicleName}</div>
                        <div className="text-[0.68rem] font-mono text-[#8a8882]">{inv.registrationNumber || 'N/A'}</div>
                      </td>
                      <td className="py-3.5 px-4 font-semibold text-[#141413]">
                        ₹{inv.totalAmount.toLocaleString('en-IN')}
                      </td>
                      <td className="py-3.5 px-4 text-[#137333] font-semibold">
                        ₹{inv.paidAmount.toLocaleString('en-IN')}
                      </td>
                      <td className="py-3.5 px-4 font-bold text-[#c81e1e]">
                        ₹{inv.balanceDue.toLocaleString('en-IN')}
                      </td>
                      <td className="py-3.5 px-4 text-right">
                        <button
                          onClick={() => {
                            setFormIn({
                              direction: 'IN',
                              partyName: inv.customerName,
                              partyType: 'Customer',
                              category: 'VEHICLE_SALE',
                              amount: inv.balanceDue,
                              paymentMode: 'Cash',
                              vehicleRegNo: inv.registrationNumber,
                              transactionRef: `INV-${inv.invoiceNo}`,
                              paymentDate: new Date().toISOString().substring(0, 10),
                              notes: `Settlement of balance for Invoice #${inv.invoiceNo}`
                            });
                            setErrorMsg('');
                            setIsAddInModalOpen(true);
                          }}
                          className="px-3 py-1.5 bg-[#137333] hover:bg-[#0f5c29] text-white text-xs font-semibold rounded-lg transition-colors"
                        >
                          Collect Payment
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        /* CASHBOOK / PAYMENT IN / PAYMENT OUT TABLE */
        <div className="bg-white rounded-xl border border-[#e6e5e1] shadow-xs overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-[#fbfbfa] border-b border-[#e6e5e1] text-[#7a7872] uppercase tracking-wider font-semibold text-[0.68rem]">
                  <th className="py-3 px-4">Date</th>
                  <th className="py-3 px-4">Voucher / Receipt #</th>
                  <th className="py-3 px-4">Party & Type</th>
                  <th className="py-3 px-4">Category & Details</th>
                  <th className="py-3 px-4">Vehicle Reg</th>
                  <th className="py-3 px-4">Mode & Ref</th>
                  <th className="py-3 px-4 text-right">Inflow (₹)</th>
                  <th className="py-3 px-4 text-right">Outflow (₹)</th>
                  <th className="py-3 px-4 text-right">Receipt</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#f0efe9]">
                {loading ? (
                  <tr>
                    <td colSpan={9} className="py-12 text-center text-[#8a8882]">Loading cashbook entries...</td>
                  </tr>
                ) : filteredPayments.length === 0 ? (
                  <tr>
                    <td colSpan={9} className="py-12 text-center text-[#8a8882]">
                      No cashbook records found. Click "+ Record Payment In" or "+ Record Payment Out" to post an entry.
                    </td>
                  </tr>
                ) : (
                  filteredPayments.map((p) => {
                    const isIn = p.direction === 'IN';
                    return (
                      <tr key={p._id} className="hover:bg-[#fbfbfa] transition-colors">
                        <td className="py-3 px-4 font-mono text-[#141413]">
                          {new Date(p.paymentDate || p.createdAt).toLocaleDateString('en-IN')}
                        </td>
                        <td className="py-3 px-4 font-mono font-medium text-[#141413]">
                          <div className="flex items-center gap-1.5">
                            <span className={`w-1.5 h-1.5 rounded-full ${isIn ? 'bg-emerald-600' : 'bg-red-600'}`} />
                            {p.receiptNo || p.paymentId}
                          </div>
                        </td>
                        <td className="py-3 px-4">
                          <div className="font-semibold text-[#141413]">{p.partyName}</div>
                          <div className="text-[0.68rem] text-[#7a7872]">{p.partyType || 'Party'}</div>
                        </td>
                        <td className="py-3 px-4 max-w-xs truncate">
                          <span className="font-medium text-[#141413]">{p.category === 'RTO_AGENT_FEE' ? 'RTO Agent Payment' : p.category}</span>
                          {p.notes && <span className="text-[#7a7872]"> · {p.notes}</span>}
                        </td>
                        <td className="py-3 px-4 font-mono text-[#7a7872]">
                          {p.vehicleRegNo || '—'}
                        </td>
                        <td className="py-3 px-4">
                          <span className="px-2 py-0.5 rounded text-[0.68rem] bg-[#f0efe9] text-[#55534e]">
                            {p.paymentMode}
                          </span>
                          {p.transactionRef && (
                            <div className="text-[0.65rem] text-[#8a8882] font-mono mt-0.5">
                              Ref: {p.transactionRef}
                            </div>
                          )}
                        </td>
                        <td className="py-3 px-4 text-right font-bold text-[#137333]">
                          {isIn ? `₹${(p.amount || 0).toLocaleString('en-IN')}` : '—'}
                        </td>
                        <td className="py-3 px-4 text-right font-bold text-[#c81e1e]">
                          {!isIn ? `₹${(p.amount || 0).toLocaleString('en-IN')}` : '—'}
                        </td>
                        <td className="py-3 px-4 text-right">
                          <button
                            onClick={() => handlePrintVoucher(p)}
                            className="p-1.5 text-[#7a7872] hover:text-[#141413] hover:bg-[#f0efe9] rounded-md transition-colors"
                            title="Print Receipt Voucher"
                          >
                            <Printer size={14} />
                          </button>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ================= MODAL: RECORD PAYMENT IN ================= */}
      {isAddInModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-md bg-white rounded-xl shadow-xl overflow-hidden border border-[#e6e5e1]">
            <div className="p-4 border-b border-[#e6e5e1] flex items-center justify-between bg-emerald-50/50">
              <div className="flex items-center gap-2">
                <ArrowDownRight size={18} className="text-[#137333]" />
                <h3 className="text-sm font-bold text-[#141413]">Record Payment In (Receipt)</h3>
              </div>
              <button onClick={() => setIsAddInModalOpen(false)} className="text-[#7a7872] hover:bg-[#e6e5e1] p-1 rounded">
                <X size={16} />
              </button>
            </div>

            <form onSubmit={handleSubmitPaymentIn} className="p-4 space-y-3.5">
              {errorMsg && (
                <div className="p-2.5 bg-red-50 text-red-700 text-xs rounded-md border border-red-200">
                  {errorMsg}
                </div>
              )}

              <div>
                <label className="block text-xs font-medium text-[#141413] mb-1">
                  Customer / Payer Name *
                </label>
                <input
                  type="text"
                  required
                  value={formIn.partyName}
                  onChange={(e) => setFormIn({ ...formIn, partyName: e.target.value })}
                  className="w-full bg-[#fbfbfa] border border-[#e6e5e1] rounded-lg px-3 py-2 text-xs text-[#141413] focus:outline-none focus:border-[#141413]"
                  placeholder="e.g. Rahul Sharma"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-[#141413] mb-1">
                    Amount Received (₹) *
                  </label>
                  <input
                    type="number"
                    required
                    min="1"
                    value={formIn.amount}
                    onChange={(e) => setFormIn({ ...formIn, amount: e.target.value })}
                    className="w-full bg-[#fbfbfa] border border-[#e6e5e1] rounded-lg px-3 py-2 text-xs font-semibold text-[#141413] focus:outline-none focus:border-[#141413]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#141413] mb-1">
                    Payment Mode *
                  </label>
                  <select
                    value={formIn.paymentMode}
                    onChange={(e) => setFormIn({ ...formIn, paymentMode: e.target.value })}
                    className="w-full bg-[#fbfbfa] border border-[#e6e5e1] rounded-lg px-3 py-2 text-xs text-[#141413] focus:outline-none focus:border-[#141413]"
                  >
                    <option value="Cash">Cash (Cash Desk)</option>
                    <option value="UPI">UPI / QR Code</option>
                    <option value="Bank">Bank (NEFT / RTGS)</option>
                    <option value="Cheque">Cheque</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-[#141413] mb-1">
                    Receipt Category
                  </label>
                  <select
                    value={formIn.category}
                    onChange={(e) => setFormIn({ ...formIn, category: e.target.value })}
                    className="w-full bg-[#fbfbfa] border border-[#e6e5e1] rounded-lg px-3 py-2 text-xs text-[#141413] focus:outline-none focus:border-[#141413]"
                  >
                    <option value="VEHICLE_SALE">Vehicle Sale Deal</option>
                    <option value="DOWN_PAYMENT">Down Payment / Advance</option>
                    <option value="EMI_PAYMENT">EMI Installment</option>
                    <option value="REPAIR_WORKSHOP">Workshop Service</option>
                    <option value="SPARE_PARTS">Spare Parts Counter</option>
                    <option value="RTO_SERVICE">RTO Processing Fee</option>
                    <option value="OTHER_INCOME">Other Inflow</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#141413] mb-1">
                    Vehicle Reg No
                  </label>
                  <input
                    type="text"
                    value={formIn.vehicleRegNo}
                    onChange={(e) => setFormIn({ ...formIn, vehicleRegNo: e.target.value.toUpperCase() })}
                    className="w-full bg-[#fbfbfa] border border-[#e6e5e1] rounded-lg px-3 py-2 text-xs font-mono text-[#141413] focus:outline-none focus:border-[#141413]"
                    placeholder="e.g. CG-04-XX-1234"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-[#141413] mb-1">
                    Payment Date
                  </label>
                  <input
                    type="date"
                    value={formIn.paymentDate}
                    onChange={(e) => setFormIn({ ...formIn, paymentDate: e.target.value })}
                    className="w-full bg-[#fbfbfa] border border-[#e6e5e1] rounded-lg px-3 py-2 text-xs text-[#141413] focus:outline-none focus:border-[#141413]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#141413] mb-1">
                    Ref / UTR #
                  </label>
                  <input
                    type="text"
                    value={formIn.transactionRef}
                    onChange={(e) => setFormIn({ ...formIn, transactionRef: e.target.value })}
                    className="w-full bg-[#fbfbfa] border border-[#e6e5e1] rounded-lg px-3 py-2 text-xs text-[#141413] focus:outline-none focus:border-[#141413]"
                    placeholder="e.g. UTR-929340"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#141413] mb-1">
                  Narration / Notes
                </label>
                <input
                  type="text"
                  value={formIn.notes}
                  onChange={(e) => setFormIn({ ...formIn, notes: e.target.value })}
                  className="w-full bg-[#fbfbfa] border border-[#e6e5e1] rounded-lg px-3 py-2 text-xs text-[#141413] focus:outline-none focus:border-[#141413]"
                />
              </div>

              <div className="pt-2 flex items-center justify-end gap-2 border-t border-[#e6e5e1]">
                <button
                  type="button"
                  onClick={() => setIsAddInModalOpen(false)}
                  className="px-3 py-1.5 text-xs text-[#7a7872] hover:bg-[#f0efe9] rounded-lg"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-4 py-2 bg-[#137333] hover:bg-[#0f5c29] text-white text-xs font-semibold rounded-lg disabled:opacity-50"
                >
                  {submitting ? 'Recording...' : 'Record Payment & Issue Receipt'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ================= MODAL: RECORD PAYMENT OUT ================= */}
      {isAddOutModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-md bg-white rounded-xl shadow-xl overflow-hidden border border-[#e6e5e1]">
            <div className="p-4 border-b border-[#e6e5e1] flex items-center justify-between bg-red-50/50">
              <div className="flex items-center gap-2">
                <ArrowUpRight size={18} className="text-[#c81e1e]" />
                <h3 className="text-sm font-bold text-[#141413]">Record Payment Out (Expense Voucher)</h3>
              </div>
              <button onClick={() => setIsAddOutModalOpen(false)} className="text-[#7a7872] hover:bg-[#e6e5e1] p-1 rounded">
                <X size={16} />
              </button>
            </div>

            <form onSubmit={handleSubmitPaymentOut} className="p-4 space-y-3.5">
              {errorMsg && (
                <div className="p-2.5 bg-red-50 text-red-700 text-xs rounded-md border border-red-200">
                  {errorMsg}
                </div>
              )}

              <div>
                <label className="block text-xs font-medium text-[#141413] mb-1">
                  Payee / Vendor / Recipient *
                </label>
                <input
                  type="text"
                  required
                  value={formOut.partyName}
                  onChange={(e) => setFormOut({ ...formOut, partyName: e.target.value })}
                  className="w-full bg-[#fbfbfa] border border-[#e6e5e1] rounded-lg px-3 py-2 text-xs text-[#141413] focus:outline-none focus:border-[#141413]"
                  placeholder="e.g. Raipur Auto Spares or Landlord"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-[#141413] mb-1">
                    Amount Paid (₹) *
                  </label>
                  <input
                    type="number"
                    required
                    min="1"
                    value={formOut.amount}
                    onChange={(e) => setFormOut({ ...formOut, amount: e.target.value })}
                    className="w-full bg-[#fbfbfa] border border-[#e6e5e1] rounded-lg px-3 py-2 text-xs font-semibold text-[#141413] focus:outline-none focus:border-[#141413]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#141413] mb-1">
                    Payment Mode *
                  </label>
                  <select
                    value={formOut.paymentMode}
                    onChange={(e) => setFormOut({ ...formOut, paymentMode: e.target.value })}
                    className="w-full bg-[#fbfbfa] border border-[#e6e5e1] rounded-lg px-3 py-2 text-xs text-[#141413] focus:outline-none focus:border-[#141413]"
                  >
                    <option value="Cash">Cash (Cash Drawer)</option>
                    <option value="Bank">Bank Transfer (NEFT/RTGS)</option>
                    <option value="UPI">UPI / Google Pay</option>
                    <option value="Cheque">Cheque</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-[#141413] mb-1">
                    Disbursement Category
                  </label>
                  <select
                    value={formOut.category}
                    onChange={(e) => setFormOut({ ...formOut, category: e.target.value })}
                    className="w-full bg-[#fbfbfa] border border-[#e6e5e1] rounded-lg px-3 py-2 text-xs text-[#141413] focus:outline-none focus:border-[#141413]"
                  >
                    <option value="VEHICLE_PURCHASE">Vehicle Purchase Payout</option>
                    <option value="SPARE_PARTS">Spare Parts Procurement</option>
                    <option value="WORKSHOP_LABOUR">Workshop Labour Payout</option>
                    <option value="FUEL">Fuel / Diesel / Petrol</option>
                    <option value="SALARY">Staff Salaries</option>
                    <option value="RENT">Showroom Yard Rent</option>
                    <option value="TEA_SNACKS">Tea & Refreshment</option>
                    <option value="RTO_EXPENSE">RTO Official Fees</option>
                    <option value="OFFICE_EXPENSE">Office Maintenance</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#141413] mb-1">
                    Vehicle Reg No (If linked)
                  </label>
                  <input
                    type="text"
                    value={formOut.vehicleRegNo}
                    onChange={(e) => setFormOut({ ...formOut, vehicleRegNo: e.target.value.toUpperCase() })}
                    className="w-full bg-[#fbfbfa] border border-[#e6e5e1] rounded-lg px-3 py-2 text-xs font-mono text-[#141413] focus:outline-none focus:border-[#141413]"
                    placeholder="e.g. CG-04-KA-9900"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-[#141413] mb-1">
                    Voucher Date
                  </label>
                  <input
                    type="date"
                    value={formOut.paymentDate}
                    onChange={(e) => setFormOut({ ...formOut, paymentDate: e.target.value })}
                    className="w-full bg-[#fbfbfa] border border-[#e6e5e1] rounded-lg px-3 py-2 text-xs text-[#141413] focus:outline-none focus:border-[#141413]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#141413] mb-1">
                    Voucher / Bill Ref #
                  </label>
                  <input
                    type="text"
                    value={formOut.transactionRef}
                    onChange={(e) => setFormOut({ ...formOut, transactionRef: e.target.value })}
                    className="w-full bg-[#fbfbfa] border border-[#e6e5e1] rounded-lg px-3 py-2 text-xs text-[#141413] focus:outline-none focus:border-[#141413]"
                    placeholder="e.g. BILL-4412"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#141413] mb-1">
                  Narration / Notes
                </label>
                <input
                  type="text"
                  value={formOut.notes}
                  onChange={(e) => setFormOut({ ...formOut, notes: e.target.value })}
                  className="w-full bg-[#fbfbfa] border border-[#e6e5e1] rounded-lg px-3 py-2 text-xs text-[#141413] focus:outline-none focus:border-[#141413]"
                />
              </div>

              <div className="pt-2 flex items-center justify-end gap-2 border-t border-[#e6e5e1]">
                <button
                  type="button"
                  onClick={() => setIsAddOutModalOpen(false)}
                  className="px-3 py-1.5 text-xs text-[#7a7872] hover:bg-[#f0efe9] rounded-lg"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-4 py-2 bg-[#141413] hover:bg-[#2b2a27] text-white text-xs font-semibold rounded-lg disabled:opacity-50"
                >
                  {submitting ? 'Recording...' : 'Disburse & Record Voucher'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ================= MODAL: PRINT RECEIPT / VOUCHER ================= */}
      {isReceiptModalOpen && selectedReceipt && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <div className="w-full max-w-lg bg-white rounded-xl shadow-2xl overflow-hidden border border-[#e6e5e1]">
            <div className="p-4 border-b border-[#e6e5e1] flex items-center justify-between bg-[#fbfbfa]">
              <div className="text-xs font-bold text-[#141413]">Official Dealership Voucher / Receipt</div>
              <button onClick={() => setIsReceiptModalOpen(false)} className="text-[#7a7872] hover:bg-[#e6e5e1] p-1 rounded">
                <X size={16} />
              </button>
            </div>

            {/* Printable Area */}
            <div className="p-6 space-y-4 text-xs font-sans" id="printable-voucher">
              {/* Header */}
              <div className="text-center border-b border-[#242321] pb-3">
                <div className="text-base font-bold text-[#141413] tracking-wide uppercase">
                  MAA DURGA AUTO
                </div>
                <div className="text-[0.68rem] text-[#7a7872]">
                  Bilaspur Road, Fafadih, Raipur, Chhattisgarh - 492009 (CG-22)
                </div>
                <div className="text-[0.68rem] font-semibold text-[#141413] mt-0.5">
                  GSTIN: {settings.gstin || '22AAAAA0000A1Z5'} · Mobile: 9827100000
                </div>
              </div>

              {/* Title */}
              <div className="flex justify-between items-center text-xs">
                <div>
                  <span className="text-[#7a7872]">VOUCHER NO: </span>
                  <span className="font-mono font-bold text-[#141413]">{selectedReceipt.receiptNo || selectedReceipt.paymentId}</span>
                </div>
                <div>
                  <span className="text-[#7a7872]">DATE: </span>
                  <span className="font-mono font-semibold text-[#141413]">
                    {new Date(selectedReceipt.paymentDate || selectedReceipt.createdAt).toLocaleDateString('en-IN')}
                  </span>
                </div>
              </div>

              {/* Voucher Box */}
              <div className="p-3 bg-[#fbfbfa] rounded-lg border border-[#e6e5e1] space-y-2">
                <div className="flex justify-between">
                  <span className="text-[#7a7872]">{selectedReceipt.direction === 'IN' ? 'RECEIVED FROM:' : 'PAID TO:'}</span>
                  <span className="font-bold text-[#141413]">{selectedReceipt.partyName}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#7a7872]">NATURE OF TRANSACTION:</span>
                  <span className="font-semibold text-[#141413]">{selectedReceipt.category === 'RTO_AGENT_FEE' ? 'RTO Agent Payment' : selectedReceipt.category}</span>
                </div>
                {selectedReceipt.vehicleRegNo && (
                  <div className="flex justify-between">
                    <span className="text-[#7a7872]">VEHICLE REG NO:</span>
                    <span className="font-mono font-bold text-[#141413]">{selectedReceipt.vehicleRegNo}</span>
                  </div>
                )}
                <div className="flex justify-between">
                  <span className="text-[#7a7872]">PAYMENT MODE:</span>
                  <span className="font-semibold text-[#141413]">{selectedReceipt.paymentMode} ({selectedReceipt.transactionRef || 'N/A'})</span>
                </div>
                {selectedReceipt.notes && (
                  <div className="text-[0.68rem] text-[#7a7872] border-t border-[#e6e5e1] pt-1">
                    Narration: {selectedReceipt.notes}
                  </div>
                )}
              </div>

              {/* Amount Box */}
              <div className="p-3 bg-[#f5f4ef] rounded-lg flex items-center justify-between">
                <span className="text-xs font-bold text-[#141413] uppercase">Amount in INR:</span>
                <span className="text-base font-bold text-[#141413]">₹{(selectedReceipt.amount || 0).toLocaleString('en-IN')}</span>
              </div>

              {/* Signatures */}
              <div className="pt-8 flex justify-between items-end text-[0.68rem] text-[#7a7872]">
                <div className="text-center">
                  <div className="border-t border-[#7a7872] w-32 pt-1">Receiver's Signature</div>
                </div>
                <div className="text-center">
                  <div className="border-t border-[#7a7872] w-36 pt-1 font-semibold text-[#141413]">
                    For MAA DURGA AUTO<br />(Authorized Signatory)
                  </div>
                </div>
              </div>
            </div>

            {/* Footer Actions */}
            <div className="p-4 border-t border-[#e6e5e1] bg-[#fbfbfa] flex items-center justify-end gap-2">
              <button
                onClick={() => setIsReceiptModalOpen(false)}
                className="px-3 py-1.5 text-xs text-[#7a7872] hover:bg-[#f0efe9] rounded-lg"
              >
                Close
              </button>
              <button
                onClick={() => window.print()}
                className="px-4 py-1.5 bg-[#141413] text-white text-xs font-semibold rounded-lg flex items-center gap-1.5"
              >
                <Printer size={13} /> Print Official Voucher
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
