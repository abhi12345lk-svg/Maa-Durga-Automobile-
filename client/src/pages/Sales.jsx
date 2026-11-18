import React, { useState } from 'react';
import { 
  Plus, 
  Search, 
  Eye, 
  FileText, 
  Trash2,
  CreditCard,
  CheckCircle2,
  Clock,
  DollarSign,
  TrendingUp,
  Receipt
} from 'lucide-react';

export default function Sales({ 
  activeTab,
  sales = [], 
  onAddSale, 
  onDeleteSale, 
  onViewInvoice,
  onRecordPayment
}) {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');

  React.useEffect(() => {
    if (activeTab === 'outstanding-ledger') setStatusFilter('Pending');
    else if (activeTab === 'sales-receipts' || activeTab === 'workshop-receipts') setStatusFilter('Paid');
    else setStatusFilter('All');
  }, [activeTab]);

  const filtered = sales.filter(s => {
    const q = search.toLowerCase();
    const matchSearch = 
      `${s.invoiceNo || s.invoice_number || ''} ${s.saleOrderNumber || s.sale_order_number || ''} ${s.customerName || s.customer_name || ''} ${s.vehicleName || s.vehicle_name || ''} ${s.registration_no || ''} ${s.vin || ''}`
        .toLowerCase()
        .includes(q);
    
    if (!matchSearch) return false;
    if (statusFilter === 'All') return true;
    if (statusFilter === 'Paid') return (s.balanceDue ?? s.balance_due) <= 0;
    if (statusFilter === 'Pending') return (s.balanceDue ?? s.balance_due) > 0;
    return s.status === statusFilter || s.invoiceStatus === statusFilter;
  });

  const totalGross = sales.reduce((sum, s) => sum + Number(s.totalAmount || s.total_amount || 0), 0);
  const totalCollected = sales.reduce((sum, s) => sum + Number(s.paidAmount || s.paid_amount || s.amount_received || 0), 0);
  const totalOutstanding = sales.reduce((sum, s) => sum + Math.max(0, Number(s.balanceDue ?? s.balance_due ?? (Number(s.totalAmount || 0) - Number(s.paidAmount || 0)))), 0);
  const totalProfit = sales.reduce((sum, s) => sum + Number(s.profit || (Number(s.totalAmount || s.total_amount || 0) * 0.12)), 0);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
      {/* Dynamic Header */}
      <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
        <div style={{ background: '#0ea5e9', color: '#fff', padding: '6px', borderRadius: '8px', display: 'flex' }}>
          <FileText size={22} />
        </div>
        <h2 style={{ fontSize: '1.4rem', fontWeight: 800, color: '#0f172a', margin: 0 }}>
          {activeTab === 'outstanding-ledger' ? 'Outstanding & Pending Receivables' : 
           activeTab === 'sales-receipts' ? 'Sales Invoices & Receipts' : 
           activeTab === 'workshop-receipts' ? 'Service & Workshop Receipts' : 
           'Sales & Service Billing'}
        </h2>
      </div>

      {/* Sales Counters */}
      <div style={{
        display: 'grid',
        gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))',
        gap: '14px'
      }}>
        <div className="bg-white p-4 md:p-6 rounded-xl md:rounded-2xl shadow-sm border border-slate-200 w-full overflow-hidden" style={{ padding: '16px 20px' }}>
          <div style={{ fontSize: '0.75rem', color: '#64748b' }}>
            Total Contracted Sales
          </div>
          <div style={{ fontSize: '1.45rem', fontWeight: 800, color: '#0f172a', marginTop: '4px' }}>
            ₹{totalGross.toLocaleString('en-IN', { minimumFractionDigits: 0 })}
          </div>
          <div style={{ fontSize: '0.75rem', color: '#2563eb', marginTop: '2px' }}>
            {sales.length} Deals closed
          </div>
        </div>

        <div className="bg-white p-4 md:p-6 rounded-xl md:rounded-2xl shadow-sm border border-slate-200 w-full overflow-hidden" style={{ padding: '16px 20px' }}>
          <div style={{ fontSize: '0.75rem', color: '#64748b' }}>
            Total Amount Received
          </div>
          <div style={{ fontSize: '1.45rem', fontWeight: 800, color: '#16a34a', marginTop: '4px' }}>
            ₹{totalCollected.toLocaleString('en-IN', { maximumFractionDigits: 0 })}
          </div>
          <div style={{ fontSize: '0.75rem', color: '#64748b', marginTop: '2px' }}>
            Realized cash & bank receipts
          </div>
        </div>

        <div className="bg-white p-4 md:p-6 rounded-xl md:rounded-2xl shadow-sm border border-slate-200 w-full overflow-hidden" style={{ padding: '16px 20px' }}>
          <div style={{ fontSize: '0.75rem', color: '#64748b' }}>
            Outstanding Balance Due
          </div>
          <div style={{ fontSize: '1.45rem', fontWeight: 800, color: totalOutstanding > 0 ? '#ea580c' : '#16a34a', marginTop: '4px' }}>
            ₹{totalOutstanding.toLocaleString('en-IN', { maximumFractionDigits: 0 })}
          </div>
          <div style={{ fontSize: '0.75rem', color: '#64748b', marginTop: '2px' }}>
            Customer receivables
          </div>
        </div>

        <div className="bg-white p-4 md:p-6 rounded-xl md:rounded-2xl shadow-sm border border-slate-200 w-full overflow-hidden" style={{ padding: '16px 20px' }}>
          <div style={{ fontSize: '0.75rem', color: '#64748b' }}>
            Cumulative Deal Profit
          </div>
          <div style={{ fontSize: '1.45rem', fontWeight: 800, color: '#16a34a', marginTop: '4px' }}>
            +₹{totalProfit.toLocaleString('en-IN', { maximumFractionDigits: 0 })}
          </div>
          <div style={{ fontSize: '0.75rem', color: '#16a34a', marginTop: '2px' }}>
            Landed cost gross profit
          </div>
        </div>
      </div>

      {/* Control Bar */}
      <div className="bg-white p-4 md:p-6 rounded-xl md:rounded-2xl shadow-sm border border-slate-200 w-full overflow-hidden" style={{ padding: '16px 20px' }}>
        <div style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: '12px'
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap', flex: 1, minWidth: 0 }}>
            <div style={{ position: 'relative', flex: '1 1 200px', minWidth: '160px' }}>
              <Search size={15} color="#94a3b8" style={{ position: 'absolute', left: '10px', top: '50%', transform: 'translateY(-50%)', pointerEvents: 'none' }} />
              <input
                type="text"
                placeholder="Search Sale ID, invoice, customer, reg no..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="form-input"
                style={{ paddingLeft: '32px', height: '36px', fontSize: '0.85rem' }}
              />
            </div>

            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="form-select"
              style={{ flex: '0 1 150px', minWidth: '130px', height: '36px', fontSize: '0.85rem' }}
            >
              <option value="All">All Invoices</option>
              <option value="Paid">Fully Paid</option>
              <option value="Pending">Pending Balance</option>
              <option value="Booked">Order Booked</option>
              <option value="Delivered">Delivered</option>
            </select>
          </div>

          <button onClick={onAddSale} className="flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-blue-600 text-white font-bold text-sm shadow-md hover:bg-blue-700 w-full sm:w-auto transition-all" style={{ height: '36px', fontSize: '0.85rem', flexShrink: 0 }}>
            <Plus size={15} />
            <span>Execute Vehicle Sale</span>
          </button>
        </div>
      </div>

      {/* Sales Table */}
      <div className="bg-white p-4 md:p-6 rounded-xl md:rounded-2xl shadow-sm border border-slate-200 w-full overflow-hidden" style={{ padding: '0', overflowX: 'auto', maxWidth: '100%' }}>
        <div className="w-full overflow-x-auto bg-white rounded-xl" style={{ border: 'none' }}>
          <table className="w-full text-left border-collapse whitespace-nowrap min-w-[600px]">
            <thead>
              <tr>
                <th>Sale ID & Date</th>
                <th>Vehicle & Reg No</th>
                <th>Customer</th>
                <th>Total Cost</th>
                <th>Selling Price</th>
                <th>Final & Received</th>
                <th>Due</th>
                <th>Deal Profit</th>
                <th>Finance & Docs</th>
                <th style={{ textAlign: 'right' }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan="10" style={{ textAlign: 'center', padding: '35px', color: '#64748b' }}>
                    No sales orders found matching criteria.
                  </td>
                </tr>
              ) : (
                filtered.map((sale) => {
                  const total = Number(sale.totalAmount || sale.total_amount || sale.final_price || 0);
                  const paid = Number(sale.paidAmount || sale.paid_amount || sale.amount_received || 0);
                  const balance = Number(sale.balanceDue ?? sale.balance_due ?? sale.due ?? (total - paid));
                  const isPaid = balance <= 0.01;
                  const isPartiallyPaid = paid > 0 && balance > 0.01;
                  const landedCost = Number(sale.total_cost || (total * 0.85));
                  const profit = Number(sale.profit || (total - landedCost));

                  return (
                    <tr key={sale.id}>
                      <td>
                        <div 
                          onClick={() => onViewInvoice(sale)}
                          style={{
                            fontWeight: 700,
                            color: '#2563eb',
                            cursor: 'pointer',
                            display: 'flex',
                            alignItems: 'center',
                            gap: '5px'
                          }}
                        >
                          <Receipt size={14} />
                          <span>{sale.invoiceNo || sale.invoice_number || `INV-${sale.id}`}</span>
                        </div>
                        <div style={{ fontSize: '0.72rem', color: '#64748b' }}>
                          {sale.saleDate || sale.booking_date || '2026-10-05'}
                        </div>
                      </td>
                      <td>
                        <div style={{ color: '#0f172a', fontWeight: 600 }}>
                          {sale.vehicleName || sale.vehicle_name}
                        </div>
                        <div style={{ fontSize: '0.72rem', color: '#2563eb', fontFamily: 'monospace', fontWeight: 600 }}>
                          {sale.registration_no || sale.vin?.slice(0, 10) || 'REG-MH-02'}
                        </div>
                      </td>
                      <td>
                        <div style={{ fontWeight: 600, color: '#0f172a' }}>
                          {sale.customerName || sale.customer_name}
                        </div>
                        {sale.customerPhone && (
                          <div style={{ fontSize: '0.72rem', color: '#64748b' }}>
                            {sale.customerPhone}
                          </div>
                        )}
                      </td>
                      <td style={{ color: '#dc2626', fontWeight: 600 }}>
                        ₹{landedCost.toLocaleString('en-IN')}
                      </td>
                      <td style={{ color: '#0f172a', fontWeight: 600 }}>
                        ₹{Number(sale.basePrice || sale.base_price || total).toLocaleString('en-IN')}
                        {Number(sale.discount || 0) > 0 && (
                          <div style={{ fontSize: '0.68rem', color: '#ea580c' }}>
                            Disc: -₹{Number(sale.discount).toLocaleString('en-IN')}
                          </div>
                        )}
                      </td>
                      <td>
                        <div style={{ fontWeight: 800, color: '#0f172a' }}>
                          ₹{total.toLocaleString('en-IN')}
                        </div>
                        <div style={{ fontSize: '0.72rem', color: '#16a34a', fontWeight: 600 }}>
                          Rec: ₹{paid.toLocaleString('en-IN')}
                        </div>
                      </td>
                      <td>
                        <div style={{ fontSize: '0.85rem', color: balance <= 0 ? '#16a34a' : '#dc2626', fontWeight: 700 }}>
                          {balance <= 0 ? '₹0 (Clear)' : `₹${balance.toLocaleString('en-IN')}`}
                        </div>
                      </td>
                      <td>
                        <span style={{ fontSize: '0.82rem', fontWeight: 800, color: profit >= 0 ? '#16a34a' : '#dc2626' }}>
                          +₹{profit.toLocaleString('en-IN')}
                        </span>
                      </td>
                      <td>
                        <div style={{ fontSize: '0.75rem', fontWeight: 600, color: '#2563eb' }}>
                          {sale.finance_status || sale.financeStatus || 'Self-Funded'}
                        </div>
                        <div style={{ fontSize: '0.68rem', color: '#64748b', maxWidth: '120px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }} title={sale.documents_handover || 'RC, Insurance, Keys'}>
                          {sale.documents_handover || 'Handover Done'}
                        </div>
                      </td>
                      <td style={{ textAlign: 'right' }}>
                        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '6px' }}>
                          <button 
                            onClick={() => onViewInvoice(sale)} 
                            className="btn btn-secondary btn-sm"
                            title="View Formal Bill of Sale & Invoice"
                          >
                            <Eye size={13} />
                            <span>Invoice</span>
                          </button>

                          {balance > 0 && onRecordPayment && (
                            <button
                              onClick={() => onRecordPayment(sale)}
                              className="btn btn-primary btn-sm"
                              style={{ background: '#16a34a', borderColor: '#16a34a' }}
                              title="Record Customer Payment"
                            >
                              <CreditCard size={13} />
                              <span>Collect</span>
                            </button>
                          )}

                          {onDeleteSale && (
                            <button 
                              onClick={() => onDeleteSale(sale.id)} 
                              className="btn btn-danger btn-icon"
                              style={{ width: '28px', height: '28px' }}
                              title="Delete Invoice"
                            >
                              <Trash2 size={12} />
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
