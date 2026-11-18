import React, { useState, useEffect } from 'react';
import { 
  Receipt, 
  Search, 
  Plus, 
  Printer, 
  CheckCircle2, 
  Clock, 
  DollarSign, 
  CreditCard, 
  Building, 
  ShieldCheck,
  AlertCircle,
  FileText,
  TrendingUp,
  TrendingDown,
  Layers,
  ArrowDownRight,
  ArrowUpRight
} from 'lucide-react';
import Modal from '../components/Modal';
import ReceiptModal from '../components/ReceiptModal';
import { api } from '../api';

export default function Payments({ 
  activeTab,
  payments = [], 
  sales = [], 
  onAddPayment, 
  onUpdatePayment, 
  settings = {},
  initialPaymentData,
  onClearInitialPaymentData
}) {
  const [activeSubTab, setActiveSubTab] = useState('payments'); // 'payments' | 'pending-invoices' | 'ledger'

  useEffect(() => {
    if (activeTab === 'finance-collections' || activeTab === 'installments' || activeTab === 'collections') {
      setActiveSubTab('payments');
    }
  }, [activeTab]);
  const [search, setSearch] = useState('');
  const [filterMode, setFilterMode] = useState('ALL');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [selectedPayment, setSelectedPayment] = useState(null);
  const [printReceiptData, setPrintReceiptData] = useState(null);

  // Central Ledger State
  const [centralLedger, setCentralLedger] = useState([]);
  const [ledgerSummary, setLedgerSummary] = useState({ total_income: 0, total_expense: 0, net_position: 0 });
  const [loadingLedger, setLoadingLedger] = useState(false);

  const [formData, setFormData] = useState({
    saleId: '',
    invoiceId: '',
    invoiceNo: '',
    customerId: '',
    customerName: '',
    amount: 500000,
    maxAllowedAmount: null,
    paymentMode: 'RTGS / NEFT',
    transactionRef: '',
    paymentType: 'Down Payment',
    paymentDate: new Date().toISOString().split('T')[0],
    status: 'Cleared',
    notes: ''
  });

  // Load Central Financial Ledger
  const loadCentralLedger = async () => {
    try {
      setLoadingLedger(true);
      const [txs, sum] = await Promise.all([
        api.get('/financial-transactions').catch(() => []),
        api.get('/financial-summary').catch(() => ({ total_income: 0, total_expense: 0, net_position: 0 }))
      ]);
      setCentralLedger(txs || []);
      setLedgerSummary(sum || { total_income: 0, total_expense: 0, net_position: 0 });
    } catch {
      setCentralLedger([]);
    } finally {
      setLoadingLedger(false);
    }
  };

  useEffect(() => {
    loadCentralLedger();
  }, [payments, sales]);

  // Handle triggered payment from Sales or Invoices
  useEffect(() => {
    if (initialPaymentData) {
      const { saleId, invoiceId, invoiceNo, customerId, customerName, balanceDue } = initialPaymentData;
      setFormData({
        saleId: saleId || '',
        invoiceId: invoiceId || '',
        invoiceNo: invoiceNo || '',
        customerId: customerId || '',
        customerName: customerName || '',
        amount: balanceDue ? Number(balanceDue) : 500000,
        maxAllowedAmount: balanceDue ? Number(balanceDue) : null,
        paymentMode: 'RTGS / NEFT',
        transactionRef: `UTR-${Date.now().toString().slice(-6)}`,
        paymentType: 'Full Settlement',
        paymentDate: new Date().toISOString().split('T')[0],
        status: 'Cleared',
        notes: `Settlement for Invoice #${invoiceNo || 'INV'}`
      });
      setIsModalOpen(true);
      if (onClearInitialPaymentData) onClearInitialPaymentData();
    }
  }, [initialPaymentData, onClearInitialPaymentData]);

  // Compute pending invoices from sales list
  const pendingInvoices = sales
    .filter(s => {
      const balance = Number(s.balanceDue ?? s.balance_due ?? (Number(s.totalAmount || 0) - Number(s.paidAmount || 0)));
      return balance > 0.01;
    })
    .map(s => ({
      saleId: s.id,
      invoiceId: s.invoiceId || s.invoice_id,
      invoiceNo: s.invoiceNo || s.invoice_number,
      customerName: s.customerName || s.customer_name,
      customerPhone: s.customerPhone || s.customer_phone,
      vehicleName: s.vehicleName || s.vehicle_name,
      totalAmount: Number(s.totalAmount || s.total_amount || 0),
      paidAmount: Number(s.paidAmount || s.paid_amount || 0),
      balanceDue: Number(s.balanceDue ?? s.balance_due ?? (Number(s.totalAmount || 0) - Number(s.paidAmount || 0))),
      status: s.invoiceStatus || 'Issued'
    }));

  const handleSaleSelect = (saleId) => {
    const s = sales.find(item => item.id === saleId);
    if (s) {
      const total = Number(s.totalAmount || s.total_amount || 0);
      const paid = Number(s.paidAmount || s.paid_amount || 0);
      const due = Number(s.balanceDue ?? s.balance_due ?? (total - paid));
      setFormData(prev => ({
        ...prev,
        saleId: s.id,
        invoiceId: s.invoiceId || s.invoice_id || '',
        invoiceNo: s.invoiceNo || s.invoice_number || '',
        customerId: s.customerId || s.customer_id || '',
        customerName: s.customerName || s.customer_name || '',
        amount: due > 0 ? due : total,
        maxAllowedAmount: due > 0 ? due : total
      }));
    }
  };

  const handlePaymentTypeChange = (type) => {
    let newAmount = formData.amount;
    if (type === 'Full Settlement' && formData.maxAllowedAmount) {
      newAmount = formData.maxAllowedAmount;
    } else if (type === 'Booking Advance' && formData.maxAllowedAmount) {
      newAmount = Math.min(formData.maxAllowedAmount, 500000);
    }
    setFormData(prev => ({
      ...prev,
      paymentType: type,
      amount: newAmount
    }));
  };

  const handleOpenNew = () => {
    setSelectedPayment(null);
    setFormData({
      saleId: '',
      invoiceId: '',
      invoiceNo: '',
      customerId: '',
      customerName: '',
      amount: 500000,
      maxAllowedAmount: null,
      paymentMode: 'RTGS / NEFT',
      transactionRef: `UTR-${Date.now().toString().slice(-6)}`,
      paymentType: 'Down Payment',
      paymentDate: new Date().toISOString().split('T')[0],
      status: 'Cleared',
      notes: ''
    });
    setIsModalOpen(true);
  };

  const handleCollectPending = (inv) => {
    setSelectedPayment(null);
    setFormData({
      saleId: inv.saleId,
      invoiceId: inv.invoiceId,
      invoiceNo: inv.invoiceNo,
      customerId: '',
      customerName: inv.customerName,
      amount: inv.balanceDue,
      maxAllowedAmount: inv.balanceDue,
      paymentMode: 'RTGS / NEFT',
      transactionRef: `UTR-${Date.now().toString().slice(-6)}`,
      paymentType: 'Full Settlement',
      paymentDate: new Date().toISOString().split('T')[0],
      status: 'Cleared',
      notes: `Balance settlement for Invoice #${inv.invoiceNo}`
    });
    setIsModalOpen(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (formData.maxAllowedAmount && formData.amount > formData.maxAllowedAmount) {
      alert(`Payment amount (₹${formData.amount.toLocaleString('en-IN')}) cannot exceed the outstanding balance due (₹${formData.maxAllowedAmount.toLocaleString('en-IN')}).`);
      return;
    }

    try {
      if (selectedPayment) {
        await onUpdatePayment(selectedPayment.id, formData);
      } else {
        const created = await onAddPayment(formData);
        if (created) {
          setPrintReceiptData({
            receiptNo: created.receiptNo || created.receipt_number || `REC-${Date.now().toString().slice(-6)}`,
            customerName: formData.customerName,
            amount: Number(formData.amount),
            paymentMode: formData.paymentMode,
            paymentType: formData.paymentType,
            paymentDate: formData.paymentDate,
            transactionRef: formData.transactionRef,
            invoiceNo: formData.invoiceNo,
            notes: formData.notes
          });
        }
      }
      setIsModalOpen(false);
      loadCentralLedger();
    } catch (err) {
      alert(err.message || 'Failed to record payment.');
    }
  };

  const filtered = payments.filter(item => {
    const s = search.toLowerCase();
    const matchesSearch = (
      (item.customerName || item.customer_name || '').toLowerCase().includes(s) ||
      (item.receiptNo || item.receipt_number || '').toLowerCase().includes(s) ||
      (item.invoiceNo || item.invoice_number || '').toLowerCase().includes(s) ||
      (item.transactionRef || item.transaction_id || '').toLowerCase().includes(s) ||
      (item.paymentMode || item.payment_mode || '').toLowerCase().includes(s)
    );
    const mode = item.paymentMode || item.payment_mode;
    const matchesMode = filterMode === 'ALL' || mode === filterMode;
    return matchesSearch && matchesMode;
  });

  const filteredLedger = centralLedger.filter(tx => {
    const s = search.toLowerCase();
    return (
      (tx.reference_no || '').toLowerCase().includes(s) ||
      (tx.category || '').toLowerCase().includes(s) ||
      (tx.description || '').toLowerCase().includes(s) ||
      (tx.payment_mode || '').toLowerCase().includes(s) ||
      (tx.transaction_type || '').toLowerCase().includes(s)
    );
  });

  const totalCollected = payments.reduce((sum, p) => sum + Number(p.amount || 0), 0);
  const totalPendingBalance = pendingInvoices.reduce((sum, i) => sum + i.balanceDue, 0);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
      {/* Dynamic Header */}
      <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
        <div style={{ background: '#3b82f6', color: '#fff', padding: '6px', borderRadius: '8px', display: 'flex' }}>
          <Receipt size={22} />
        </div>
        <h2 style={{ fontSize: '1.4rem', fontWeight: 800, color: '#0f172a', margin: 0 }}>
          {activeTab === 'installments' ? 'Finance Installments Ledger' : 
           activeTab === 'finance-collections' ? 'Finance Collections' : 
           'Payments & Customer Receipts'}
        </h2>
      </div>

      {/* Metrics */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '16px' }}>
        <div className="glass-card stat-card" style={{ padding: '18px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ fontSize: '0.82rem', color: '#64748b' }}>Customer Payments</span>
            <div style={{ padding: '6px', borderRadius: '6px', background: '#eff6ff', color: '#2563eb' }}>
              <Receipt size={18} />
            </div>
          </div>
          <div style={{ fontSize: '1.6rem', fontWeight: 800, color: '#0f172a', marginTop: '6px' }}>
            ₹{totalCollected.toLocaleString('en-IN')}
          </div>
          <div style={{ fontSize: '0.75rem', color: '#2563eb', marginTop: '2px' }}>
            {payments.length} Vouchers registered
          </div>
        </div>

        <div className="glass-card stat-card" style={{ padding: '18px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ fontSize: '0.82rem', color: '#64748b' }}>Pending Receivables</span>
            <div style={{ padding: '6px', borderRadius: '6px', background: '#fff7ed', color: '#ea580c' }}>
              <Clock size={18} />
            </div>
          </div>
          <div style={{ fontSize: '1.6rem', fontWeight: 800, color: totalPendingBalance > 0 ? '#ea580c' : '#16a34a', marginTop: '6px' }}>
            ₹{totalPendingBalance.toLocaleString('en-IN')}
          </div>
          <div style={{ fontSize: '0.75rem', color: '#64748b', marginTop: '2px' }}>
            {pendingInvoices.length} Invoices with balance
          </div>
        </div>

        <div className="glass-card stat-card" style={{ padding: '18px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ fontSize: '0.82rem', color: '#64748b' }}>Treasury Cash Inflow</span>
            <div style={{ padding: '6px', borderRadius: '6px', background: '#f0fdf4', color: '#16a34a' }}>
              <TrendingUp size={18} />
            </div>
          </div>
          <div style={{ fontSize: '1.6rem', fontWeight: 800, color: '#16a34a', marginTop: '6px' }}>
            ₹{Number(ledgerSummary.total_income || totalCollected).toLocaleString('en-IN')}
          </div>
          <div style={{ fontSize: '0.75rem', color: '#16a34a', marginTop: '2px' }}>
            Sales, Collections & Services
          </div>
        </div>

        <div className="glass-card stat-card" style={{ padding: '18px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ fontSize: '0.82rem', color: '#64748b' }}>Net Treasury Position</span>
            <div style={{ padding: '6px', borderRadius: '6px', background: '#faf5ff', color: '#7e22ce' }}>
              <Layers size={18} />
            </div>
          </div>
          <div style={{ fontSize: '1.6rem', fontWeight: 800, color: '#0f172a', marginTop: '6px' }}>
            ₹{Number(ledgerSummary.net_position || totalCollected).toLocaleString('en-IN')}
          </div>
          <div style={{ fontSize: '0.75rem', color: '#7e22ce', marginTop: '2px' }}>
            Total Inflow - Procurement/Expenses
          </div>
        </div>
      </div>

      {/* Tabs & Control Bar */}
      <div className="bg-white p-4 md:p-6 rounded-xl md:rounded-2xl shadow-sm border border-slate-200 w-full overflow-hidden" style={{ padding: '16px 20px', display: 'flex', flexDirection: 'column', gap: '14px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px' }}>
          <div style={{ display: 'flex', gap: '6px', background: '#f1f5f9', padding: '3px', borderRadius: '8px' }}>
            <button
              onClick={() => setActiveSubTab('payments')}
              className={`filter-btn ${activeSubTab === 'payments' ? 'active' : ''}`}
              style={{ fontSize: '0.82rem', padding: '6px 14px' }}
            >
              Customer Receipts ({payments.length})
            </button>
            <button
              onClick={() => setActiveSubTab('pending-invoices')}
              className={`filter-btn ${activeSubTab === 'pending-invoices' ? 'active' : ''}`}
              style={{ fontSize: '0.82rem', padding: '6px 14px', display: 'flex', alignItems: 'center', gap: '6px' }}
            >
              <span>Pending Receivables</span>
              {pendingInvoices.length > 0 && (
                <span style={{ background: '#ea580c', color: '#fff', borderRadius: '10px', padding: '1px 6px', fontSize: '0.7rem', fontWeight: 700 }}>
                  {pendingInvoices.length}
                </span>
              )}
            </button>
            <button
              onClick={() => setActiveSubTab('ledger')}
              className={`filter-btn ${activeSubTab === 'ledger' ? 'active' : ''}`}
              style={{ fontSize: '0.82rem', padding: '6px 14px', display: 'flex', alignItems: 'center', gap: '6px' }}
            >
              <FileText size={13} />
              <span>Central Traceable Ledger ({centralLedger.length})</span>
            </button>
          </div>

          <button onClick={handleOpenNew} className="flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-blue-600 text-white font-bold text-sm shadow-md hover:bg-blue-700 w-full sm:w-auto transition-all" style={{ display: 'flex', alignItems: 'center', gap: '8px', height: '36px', fontSize: '0.82rem' }}>
            <Plus size={15} />
            <span>Record Settlement</span>
          </button>
        </div>

        {/* Search */}
        <div style={{ position: 'relative', flex: '1 1 260px', maxWidth: '380px' }}>
          <Search size={15} style={{ position: 'absolute', left: '10px', top: '50%', transform: 'translateY(-50%)', color: '#64748b' }} />
          <input 
            type="text" 
            placeholder="Search reference, customer, voucher, category..." 
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="form-input"
            style={{ paddingLeft: '32px', height: '36px', fontSize: '0.82rem' }}
          />
        </div>
      </div>

      {/* Tab 1: Customer Payments & Receipts Table */}
      {activeSubTab === 'payments' && (
        <div className="bg-white p-4 md:p-6 rounded-xl md:rounded-2xl shadow-sm border border-slate-200 w-full overflow-hidden" style={{ padding: '0', overflowX: 'auto', maxWidth: '100%' }}>
          <div className="w-full overflow-x-auto bg-white rounded-xl" style={{ border: 'none' }}>
            <table className="w-full text-left border-collapse whitespace-nowrap min-w-[600px]">
              <thead>
                <tr>
                  <th>Receipt #</th>
                  <th>Customer</th>
                  <th>Linked Invoice</th>
                  <th>Category</th>
                  <th>Amount Paid</th>
                  <th>Payment Mode & UTR</th>
                  <th>Date</th>
                  <th>Status</th>
                  <th style={{ textAlign: 'right' }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {filtered.length === 0 ? (
                  <tr>
                    <td colSpan="9" style={{ textAlign: 'center', padding: '40px', color: '#64748b' }}>
                      No payment vouchers found.
                    </td>
                  </tr>
                ) : (
                  filtered.map(item => (
                    <tr key={item.id}>
                      <td>
                        <div 
                          onClick={() => setPrintReceiptData(item)}
                          style={{ fontWeight: 800, color: '#2563eb', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '5px' }}
                        >
                          <Receipt size={14} />
                          <span>{item.receiptNo || item.receipt_number || `REC-${item.id}`}</span>
                        </div>
                      </td>
                      <td>
                        <div style={{ fontWeight: 600, color: '#0f172a' }}>{item.customerName || item.customer_name}</div>
                        {item.customerPhone && (
                          <div style={{ fontSize: '0.72rem', color: '#64748b' }}>{item.customerPhone}</div>
                        )}
                      </td>
                      <td>
                        <div style={{ fontWeight: 600, color: '#0f172a' }}>{item.invoiceNo || item.invoice_number || 'Direct'}</div>
                      </td>
                      <td>
                        <span style={{ fontSize: '0.72rem', fontWeight: 600, padding: '2px 6px', borderRadius: '4px', background: '#eff6ff', color: '#2563eb' }}>
                          {item.paymentType || item.payment_type || 'Settlement'}
                        </span>
                      </td>
                      <td>
                        <div style={{ fontWeight: 800, color: '#16a34a', fontSize: '0.98rem' }}>
                          ₹{Number(item.amount).toLocaleString('en-IN')}
                        </div>
                      </td>
                      <td>
                        <div style={{ color: '#0f172a', fontWeight: 500 }}>{item.paymentMode || item.payment_mode}</div>
                        {(item.transactionRef || item.transaction_id) && (
                          <div style={{ fontSize: '0.72rem', color: '#64748b', fontFamily: 'monospace' }}>
                            Ref: {item.transactionRef || item.transaction_id}
                          </div>
                        )}
                      </td>
                      <td>
                        <div style={{ fontSize: '0.82rem', color: '#475569' }}>{item.paymentDate || item.payment_date}</div>
                      </td>
                      <td>
                        <span style={{ fontSize: '0.72rem', fontWeight: 600, padding: '2px 8px', borderRadius: '4px', background: '#dcfce7', color: '#16a34a' }}>
                          {item.status || 'Cleared'}
                        </span>
                      </td>
                      <td style={{ textAlign: 'right' }}>
                        <button 
                          onClick={() => setPrintReceiptData(item)}
                          className="btn btn-secondary btn-icon"
                          title="Print Receipt"
                          style={{ width: '28px', height: '28px' }}
                        >
                          <Printer size={13} />
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Tab 2: Pending Receivables Table */}
      {activeSubTab === 'pending-invoices' && (
        <div className="bg-white p-4 md:p-6 rounded-xl md:rounded-2xl shadow-sm border border-slate-200 w-full overflow-hidden" style={{ padding: '0', overflowX: 'auto', maxWidth: '100%' }}>
          <div className="w-full overflow-x-auto bg-white rounded-xl" style={{ border: 'none' }}>
            <table className="w-full text-left border-collapse whitespace-nowrap min-w-[600px]">
              <thead>
                <tr>
                  <th>Invoice #</th>
                  <th>Customer</th>
                  <th>Vehicle</th>
                  <th>Total On-Road</th>
                  <th>Already Paid</th>
                  <th>Balance Outstanding</th>
                  <th>Status</th>
                  <th style={{ textAlign: 'right' }}>Action</th>
                </tr>
              </thead>
              <tbody>
                {pendingInvoices.length === 0 ? (
                  <tr>
                    <td colSpan="8" style={{ textAlign: 'center', padding: '40px', color: '#16a34a' }}>
                      <CheckCircle2 size={28} style={{ margin: '0 auto 8px', display: 'block' }} />
                      All showroom invoices have been settled in full! No pending customer balances.
                    </td>
                  </tr>
                ) : (
                  pendingInvoices.map(inv => (
                    <tr key={inv.invoiceId || inv.saleId}>
                      <td>
                        <div style={{ fontWeight: 800, color: '#2563eb' }}>{inv.invoiceNo}</div>
                      </td>
                      <td>
                        <div style={{ fontWeight: 600, color: '#0f172a' }}>{inv.customerName}</div>
                        {inv.customerPhone && <div style={{ fontSize: '0.72rem', color: '#64748b' }}>{inv.customerPhone}</div>}
                      </td>
                      <td>
                        <div style={{ color: '#0f172a' }}>{inv.vehicleName}</div>
                      </td>
                      <td>
                        <div style={{ fontWeight: 700, color: '#0f172a' }}>₹{inv.totalAmount.toLocaleString('en-IN')}</div>
                      </td>
                      <td>
                        <div style={{ color: '#16a34a', fontWeight: 600 }}>₹{inv.paidAmount.toLocaleString('en-IN')}</div>
                      </td>
                      <td>
                        <div style={{ fontWeight: 800, color: '#dc2626' }}>₹{inv.balanceDue.toLocaleString('en-IN')}</div>
                      </td>
                      <td>
                        <span style={{ fontSize: '0.72rem', fontWeight: 600, padding: '2px 8px', borderRadius: '4px', background: '#fef3c7', color: '#b45309' }}>
                          Due
                        </span>
                      </td>
                      <td style={{ textAlign: 'right' }}>
                        <button onClick={() => handleCollectPending(inv)} className="btn btn-primary btn-sm" style={{ fontSize: '0.75rem', padding: '4px 10px' }}>
                          Collect
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Tab 3: Central Traceable Financial Ledger */}
      {activeSubTab === 'ledger' && (
        <div className="bg-white p-4 md:p-6 rounded-xl md:rounded-2xl shadow-sm border border-slate-200 w-full overflow-hidden" style={{ padding: '0', overflowX: 'auto', maxWidth: '100%' }}>
          <div style={{ padding: '16px 20px', background: '#f8fafc', borderBottom: '1px solid #e2e8f0', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <div>
              <h3 style={{ fontSize: '1rem', fontWeight: 700, color: '#0f172a' }}>Dealership Financial Money Movements</h3>
              <p style={{ fontSize: '0.78rem', color: '#64748b' }}>
                Unified ledger recording vehicle purchases, customer sales, finance disbursements & collections, service bills, and vendor payments.
              </p>
            </div>
            <span style={{ fontSize: '0.75rem', fontWeight: 600, color: '#2563eb', background: '#eff6ff', padding: '4px 10px', borderRadius: '4px' }}>
              Transaction Traceable
            </span>
          </div>

          <div className="w-full overflow-x-auto bg-white rounded-xl" style={{ border: 'none' }}>
            <table className="w-full text-left border-collapse whitespace-nowrap min-w-[600px]">
              <thead>
                <tr>
                  <th>Transaction Ref</th>
                  <th>Date & Time</th>
                  <th>Category</th>
                  <th>Narration / Remarks</th>
                  <th>Payment Mode</th>
                  <th>Type</th>
                  <th style={{ textAlign: 'right' }}>Amount (₹)</th>
                </tr>
              </thead>
              <tbody>
                {filteredLedger.length === 0 ? (
                  <tr>
                    <td colSpan="7" style={{ textAlign: 'center', padding: '40px', color: '#64748b' }}>
                      No financial transactions recorded in the central ledger yet.
                    </td>
                  </tr>
                ) : (
                  filteredLedger.map(tx => {
                    const isIncome = tx.transaction_type === 'INCOME';

                    return (
                      <tr key={tx.id}>
                        <td>
                          <div style={{ fontWeight: 700, color: '#2563eb', fontFamily: 'monospace' }}>
                            {tx.reference_no || `TX-${tx.id}`}
                          </div>
                        </td>
                        <td>
                          <div style={{ fontSize: '0.78rem', color: '#0f172a' }}>{tx.transaction_date}</div>
                        </td>
                        <td>
                          <span style={{
                            fontSize: '0.72rem',
                            fontWeight: 600,
                            padding: '3px 8px',
                            borderRadius: '4px',
                            background: isIncome ? '#eff6ff' : '#fff7ed',
                            color: isIncome ? '#2563eb' : '#ea580c'
                          }}>
                            {tx.category}
                          </span>
                        </td>
                        <td>
                          <div style={{ fontSize: '0.82rem', color: '#334155', maxWidth: '280px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }} title={tx.description}>
                            {tx.description || 'Dealership transaction'}
                          </div>
                        </td>
                        <td>
                          <div style={{ fontSize: '0.78rem', color: '#64748b' }}>{tx.payment_mode || 'Bank'}</div>
                        </td>
                        <td>
                          <span style={{
                            fontSize: '0.72rem',
                            fontWeight: 700,
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '3px',
                            color: isIncome ? '#16a34a' : '#dc2626'
                          }}>
                            {isIncome ? <ArrowDownRight size={13} /> : <ArrowUpRight size={13} />}
                            {isIncome ? 'INFLOW' : 'OUTFLOW'}
                          </span>
                        </td>
                        <td style={{ textAlign: 'right' }}>
                          <div style={{
                            fontSize: '0.98rem',
                            fontWeight: 800,
                            color: isIncome ? '#16a34a' : '#dc2626'
                          }}>
                            {isIncome ? '+' : '-'}₹{Number(tx.amount || 0).toLocaleString('en-IN')}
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
      )}

      {/* Record Payment Modal */}
      <Modal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title={selectedPayment ? "Edit Payment Voucher" : "Record Customer Payment Settlement"}
        subtitle="Issue official receipt, clear outstanding invoice balance, and post to general ledger"
        maxWidth="680px"
      >
        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
          <div className="input-group">
            <label>Link with Active Vehicle Invoice / Sale Order</label>
            <select
              value={formData.saleId}
              onChange={(e) => handleSaleSelect(e.target.value)}
              className="input-field"
            >
              <option value="">-- Direct Customer Payment (No linked sale) --</option>
              {sales.map(s => {
                const bal = Number(s.balanceDue ?? s.balance_due ?? (Number(s.totalAmount || 0) - Number(s.paidAmount || 0)));
                return (
                  <option key={s.id} value={s.id}>
                    {s.invoiceNo || s.invoice_number || 'INV'} • {s.customerName || s.customer_name} • {s.vehicleName || s.vehicle_name} (Balance Due: ₹{bal.toLocaleString('en-IN')})
                  </option>
                );
              })}
            </select>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '14px' }}>
            <div className="input-group">
              <label>Customer Name *</label>
              <input 
                type="text" 
                required 
                value={formData.customerName}
                onChange={(e) => setFormData({ ...formData, customerName: e.target.value })}
                className="input-field" 
              />
            </div>

            <div className="input-group">
              <label>Settlement Amount (₹) *</label>
              <input 
                type="number" 
                required 
                min="1"
                value={formData.amount}
                onChange={(e) => setFormData({ ...formData, amount: Number(e.target.value) })}
                className="input-field" 
              />
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '14px' }}>
            <div className="input-group">
              <label>Category *</label>
              <select 
                value={formData.paymentType}
                onChange={(e) => handlePaymentTypeChange(e.target.value)}
                className="input-field"
              >
                <option value="Booking Advance">Booking Advance</option>
                <option value="Down Payment">Down Payment</option>
                <option value="Full Settlement">Full Settlement</option>
                <option value="Service Bill">Service Bill</option>
                <option value="Finance Installment">Finance Installment</option>
              </select>
            </div>

            <div className="input-group">
              <label>Payment Mode *</label>
              <select 
                value={formData.paymentMode}
                onChange={(e) => setFormData({ ...formData, paymentMode: e.target.value })}
                className="input-field"
              >
                <option value="RTGS / NEFT">RTGS / NEFT Online Transfer</option>
                <option value="Car Loan / Bank">Bank Auto Loan Disbursal</option>
                <option value="UPI / Card">UPI / Card</option>
                <option value="Cheque">Bank Cheque</option>
                <option value="Cash">Cash at Dealership</option>
              </select>
            </div>

            <div className="input-group">
              <label>Payment Date</label>
              <input 
                type="date" 
                value={formData.paymentDate}
                onChange={(e) => setFormData({ ...formData, paymentDate: e.target.value })}
                className="input-field" 
              />
            </div>
          </div>

          <div className="input-group">
            <label>Transaction / UTR Reference Number *</label>
            <input 
              type="text" 
              required 
              placeholder="e.g. UTR-HDFC-991204"
              value={formData.transactionRef}
              onChange={(e) => setFormData({ ...formData, transactionRef: e.target.value })}
              className="input-field" 
            />
          </div>

          <div className="input-group">
            <label>Payment Remarks</label>
            <textarea 
              rows="2"
              value={formData.notes}
              onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
              className="input-field"
            />
          </div>

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', marginTop: '10px' }}>
            <button type="button" onClick={() => setIsModalOpen(false)} className="flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-white border border-slate-200 text-slate-700 font-bold text-sm shadow-sm hover:bg-slate-50 w-full sm:w-auto transition-all">
              Cancel
            </button>
            <button type="submit" className="flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-blue-600 text-white font-bold text-sm shadow-md hover:bg-blue-700 w-full sm:w-auto transition-all" style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
              <Receipt size={16} />
              <span>Register Settlement & Post to Ledger</span>
            </button>
          </div>
        </form>
      </Modal>

      {/* Printable Receipt Modal */}
      {printReceiptData && (
        <ReceiptModal
          isOpen={!!printReceiptData}
          onClose={() => setPrintReceiptData(null)}
          receipt={printReceiptData}
          settings={settings}
        />
      )}
    </div>
  );
}
