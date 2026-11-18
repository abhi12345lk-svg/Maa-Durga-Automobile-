import React, { useState, useEffect } from 'react';
import { Printer, Search, Plus, CheckCircle2, Clock, FileText, IndianRupee, Eye, ArrowUpRight } from 'lucide-react';
import Modal from '../components/Modal';
import { api } from '../api';

export default function BillingTab() {
  const [invoices, setInvoices] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [selectedInvoice, setSelectedInvoice] = useState(null);

  // Form state
  const [formData, setFormData] = useState({
    customerName: '',
    customerPhone: '',
    vehicleName: '',
    registrationNo: '',
    salePrice: '',
    gstRate: 28,
    paymentMode: 'Bank Transfer / RTGS',
    paidAmount: '',
    notes: ''
  });

  const loadInvoices = async () => {
    try {
      setLoading(true);
      const res = await api.getSales();
      setInvoices(Array.isArray(res) ? res : []);
    } catch (err) {
      console.error('Failed to load invoices:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadInvoices();
  }, []);

  const handleGenerate = async (e) => {
    e.preventDefault();
    try {
      const basePrice = Number(formData.salePrice || 0);
      const taxRate = Number(formData.gstRate || 28);
      const taxAmt = Math.round(basePrice * (taxRate / 100));
      const totalAmt = basePrice + taxAmt;
      const initialPaid = Number(formData.paidAmount || 0);
      const balanceDue = Math.max(0, totalAmt - initialPaid);

      const payload = {
        invoiceNo: `INV-${Date.now().toString().slice(-6)}`,
        saleId: `SALE-${Date.now()}`,
        customerName: formData.customerName,
        customerPhone: formData.customerPhone,
        vehicleName: formData.vehicleName,
        registrationNo: formData.registrationNo,
        sellingPrice: basePrice,
        taxAmount: taxAmt,
        totalAmount: totalAmt,
        paidAmount: initialPaid,
        balanceDue: balanceDue,
        paymentMode: formData.paymentMode,
        status: balanceDue === 0 ? 'Paid' : (initialPaid > 0 ? 'Partial' : 'Pending'),
        saleDate: new Date().toISOString().split('T')[0],
        notes: formData.notes
      };

      await api.createSale(payload);
      setIsModalOpen(false);
      setFormData({
        customerName: '',
        customerPhone: '',
        vehicleName: '',
        registrationNo: '',
        salePrice: '',
        gstRate: 28,
        paymentMode: 'Bank Transfer / RTGS',
        paidAmount: '',
        notes: ''
      });
      loadInvoices();
    } catch (err) {
      console.error('Invoice creation error:', err);
      alert('Error creating invoice: ' + (err.message || 'Please check fields'));
    }
  };

  const handlePrint = (inv) => {
    const printWindow = window.open('', '_blank', 'width=850,height=900');
    if (!printWindow) return alert('Please allow popups to print invoices.');

    const subTotal = Number(inv.sellingPrice || inv.totalAmount || 0);
    const gstRate = 28;
    const gstAmt = Math.round(subTotal * 0.28);
    const grandTotal = Number(inv.totalAmount || (subTotal + gstAmt));

    printWindow.document.write(`
      <!DOCTYPE html>
      <html>
      <head>
        <title>Tax Invoice - ${inv.invoiceNo || 'INV'}</title>
        <style>
          body { font-family: 'Segoe UI', Arial, sans-serif; padding: 40px; color: #1e293b; line-height: 1.5; }
          .header { display: flex; justify-content: space-between; border-bottom: 2px solid #0284c7; padding-bottom: 20px; }
          .title { font-size: 24px; font-weight: 800; color: #0f172a; }
          .subtitle { font-size: 13px; color: #64748b; }
          .badge { display: inline-block; padding: 4px 10px; border-radius: 4px; font-weight: 700; font-size: 12px; background: #e0f2fe; color: #0369a1; }
          .meta-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 30px; margin: 25px 0; }
          .box { background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 8px; padding: 16px; }
          .table { width: 100%; border-collapse: collapse; margin: 20px 0; }
          .table th { background: #0f172a; color: #fff; text-align: left; padding: 10px; font-size: 12px; }
          .table td { border-bottom: 1px solid #e2e8f0; padding: 12px 10px; font-size: 13px; }
          .total-box { margin-left: auto; width: 320px; background: #f1f5f9; padding: 16px; border-radius: 8px; }
          .row { display: flex; justify-content: space-between; margin-bottom: 8px; font-size: 13px; }
          .grand { font-size: 16px; font-weight: 800; border-top: 1px solid #cbd5e1; padding-top: 8px; color: #0f172a; }
          .footer { margin-top: 50px; font-size: 12px; color: #64748b; text-align: center; border-top: 1px solid #e2e8f0; padding-top: 20px; }
        </style>
      </head>
      <body>
        <div class="header">
          <div>
            <div class="title">MAA DURGA AUTOMOBILE</div>
            <div class="subtitle">Authorized Multi-Brand Dealership & Service Centre</div>
            <div class="subtitle">GSTIN: 27AABCA1234F1Z8 | CIN: U50100MH2026PTC123456</div>
            <div class="subtitle">Plot 42, Automobile Hub, Mumbai, MH - 400001</div>
          </div>
          <div style="text-align: right;">
            <span class="badge">ORIGINAL TAX INVOICE</span>
            <div style="font-size: 18px; font-weight: 800; margin-top: 10px;">${inv.invoiceNo || 'INV-2026-001'}</div>
            <div class="subtitle">Date: ${inv.saleDate || new Date().toLocaleDateString('en-GB')}</div>
          </div>
        </div>

        <div class="meta-grid">
          <div class="box">
            <strong style="color: #0f172a;">Billed To (Customer):</strong><br/>
            <strong>${inv.customerName || 'Valued Customer'}</strong><br/>
            Phone: ${inv.customerPhone || 'N/A'}<br/>
            Place of Supply: Maharashtra (27)
          </div>
          <div class="box">
            <strong style="color: #0f172a;">Vehicle Specifics:</strong><br/>
            <strong>${inv.vehicleName || 'Vehicle Delivery'}</strong><br/>
            Registration / Temp No: ${inv.registrationNo || 'Under Allotment'}<br/>
            Chassis / VIN: ${inv.vin || 'VIN-VERIFIED'}
          </div>
        </div>

        <table class="table">
          <thead>
            <tr>
              <th>#</th>
              <th>Description of Goods</th>
              <th>HSN / SAC</th>
              <th>Qty</th>
              <th>Taxable Value</th>
              <th>GST Rate</th>
              <th>Total Amount</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td>1</td>
              <td><strong>${inv.vehicleName || 'Vehicle'}</strong><br/><span style="color:#64748b;">Complete on-road delivery with standard tool kit</span></td>
              <td>8703</td>
              <td>1 Unit</td>
              <td>₹${subTotal.toLocaleString('en-IN')}</td>
              <td>28% GST</td>
              <td>₹${grandTotal.toLocaleString('en-IN')}</td>
            </tr>
          </tbody>
        </table>

        <div class="total-box">
          <div class="row"><span>Taxable Amount:</span> <span>₹${subTotal.toLocaleString('en-IN')}</span></div>
          <div class="row"><span>CGST (14%):</span> <span>₹${Math.round(gstAmt/2).toLocaleString('en-IN')}</span></div>
          <div class="row"><span>SGST (14%):</span> <span>₹${Math.round(gstAmt/2).toLocaleString('en-IN')}</span></div>
          <div class="row grand"><span>Total Invoiced:</span> <span>₹${grandTotal.toLocaleString('en-IN')}</span></div>
          <div class="row" style="color: #16a34a; margin-top: 8px;"><span>Amount Received:</span> <span>₹${Number(inv.paidAmount || 0).toLocaleString('en-IN')}</span></div>
          <div class="row" style="color: #dc2626; font-weight: 700;"><span>Balance Due:</span> <span>₹${Number(inv.balanceDue || 0).toLocaleString('en-IN')}</span></div>
        </div>

        <div class="footer">
          This is a computer-generated official tax invoice under Section 31 of CGST Act. Certified that the particulars given above are true and correct.
        </div>
      </body>
      </html>
    `);
    printWindow.document.close();
    printWindow.focus();
    setTimeout(() => printWindow.print(), 350);
  };

  const filteredInvoices = invoices.filter(b => {
    const q = search.toLowerCase();
    const matchSearch = (
      (b.invoiceNo || '').toLowerCase().includes(q) ||
      (b.customerName || '').toLowerCase().includes(q) ||
      (b.vehicleName || '').toLowerCase().includes(q) ||
      (b.registrationNo || '').toLowerCase().includes(q)
    );
    const matchStatus = statusFilter === 'ALL' || b.status === statusFilter || (statusFilter === 'Pending' && (b.balanceDue || 0) > 0);
    return matchSearch && matchStatus;
  });

  const totalRevenue = invoices.reduce((sum, s) => sum + Number(s.totalAmount || 0), 0);
  const totalReceived = invoices.reduce((sum, s) => sum + Number(s.paidAmount || 0), 0);
  const totalPending = invoices.reduce((sum, s) => sum + Math.max(0, Number(s.balanceDue || 0)), 0);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-4 md:mb-6 w-full" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '12px' }}>
        <div>
          <h1 style={{ fontSize: '1.6rem', color: '#0f172a', letterSpacing: '-0.02em', margin: 0, fontWeight: 800 }}>
            Sales Billing & Tax Invoices
          </h1>
          <div style={{ fontSize: '0.85rem', color: '#64748b', marginTop: '4px' }}>
            GST compliant sales billing, printable invoices and receivables tracking
          </div>
        </div>
        <div style={{ display: 'flex', gap: '10px' }}>
          <button 
            className="flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-blue-600 text-white font-bold text-sm shadow-md hover:bg-blue-700 w-full sm:w-auto transition-all" 
            style={{ padding: '9px 18px', fontSize: '0.9rem', display: 'flex', alignItems: 'center', gap: '8px' }}
            onClick={() => setIsModalOpen(true)}
          >
            <Plus size={16} /> + Generate Tax Invoice
          </button>
        </div>
      </div>

      {/* Metric Cards */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '16px' }}>
        <div className="glass-card stat-card" style={{ padding: '18px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ fontSize: '0.82rem', color: '#64748b', fontWeight: 600 }}>Total Invoiced</span>
            <div style={{ padding: '8px', borderRadius: '8px', background: 'rgba(56, 189, 248, 0.15)', color: '#0284c7' }}>
              <FileText size={18} />
            </div>
          </div>
          <div style={{ fontSize: '1.7rem', fontWeight: 800, color: '#0f172a', marginTop: '8px' }}>
            ₹{totalRevenue.toLocaleString('en-IN')}
          </div>
          <div style={{ fontSize: '0.78rem', color: '#0284c7', marginTop: '4px' }}>
            {invoices.length} Registered Dealership Invoices
          </div>
        </div>

        <div className="glass-card stat-card" style={{ padding: '18px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ fontSize: '0.82rem', color: '#64748b', fontWeight: 600 }}>Collected Amount</span>
            <div style={{ padding: '8px', borderRadius: '8px', background: 'rgba(34, 197, 94, 0.15)', color: '#16a34a' }}>
              <CheckCircle2 size={18} />
            </div>
          </div>
          <div style={{ fontSize: '1.7rem', fontWeight: 800, color: '#16a34a', marginTop: '8px' }}>
            ₹{totalReceived.toLocaleString('en-IN')}
          </div>
          <div style={{ fontSize: '0.78rem', color: '#16a34a', marginTop: '4px' }}>
            Direct Bank Transfers & Cash
          </div>
        </div>

        <div className="glass-card stat-card" style={{ padding: '18px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ fontSize: '0.82rem', color: '#64748b', fontWeight: 600 }}>Pending Receivables</span>
            <div style={{ padding: '8px', borderRadius: '8px', background: 'rgba(239, 68, 68, 0.15)', color: '#dc2626' }}>
              <Clock size={18} />
            </div>
          </div>
          <div style={{ fontSize: '1.7rem', fontWeight: 800, color: '#dc2626', marginTop: '8px' }}>
            ₹{totalPending.toLocaleString('en-IN')}
          </div>
          <div style={{ fontSize: '0.78rem', color: '#dc2626', marginTop: '4px' }}>
            Outstanding Balance Due
          </div>
        </div>
      </div>

      {/* Control Bar */}
      <div className="bg-white p-4 md:p-6 rounded-xl md:rounded-2xl shadow-sm border border-slate-200 w-full overflow-hidden" style={{ padding: '14px 18px', display: 'flex', gap: '12px', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between' }}>
        <div style={{ position: 'relative', flex: '1 1 240px', minWidth: '180px' }}>
          <Search size={16} style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)', color: '#64748b' }} />
          <input 
            type="text" 
            placeholder="Search by Invoice No, Customer, or Vehicle..." 
            value={search}
            onChange={e => setSearch(e.target.value)}
            className="form-input"
            style={{ paddingLeft: '36px', height: '38px', fontSize: '0.85rem' }}
          />
        </div>

        <div style={{ display: 'flex', gap: '8px' }}>
          {['ALL', 'Paid', 'Pending'].map(s => (
            <button 
              key={s}
              onClick={() => setStatusFilter(s)}
              className={`filter-btn ${statusFilter === s ? 'active' : ''}`}
              style={{ fontSize: '0.8rem', padding: '6px 14px' }}
            >
              {s}
            </button>
          ))}
        </div>
      </div>

      {/* Invoices Table */}
      <div className="bg-white p-4 md:p-6 rounded-xl md:rounded-2xl shadow-sm border border-slate-200 w-full overflow-hidden" style={{ padding: '0', overflowX: 'auto' }}>
        <div className="w-full overflow-x-auto bg-white rounded-xl" style={{ border: 'none' }}>
          <table className="w-full text-left border-collapse whitespace-nowrap min-w-[600px]">
            <thead>
              <tr>
                <th>Invoice No.</th>
                <th>Customer Info</th>
                <th>Vehicle Specifics</th>
                <th>Taxable Value</th>
                <th>Total Invoiced</th>
                <th>Paid Amount</th>
                <th>Balance Due</th>
                <th>Status</th>
                <th style={{ textAlign: 'right' }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {filteredInvoices.map((b, i) => (
                <tr key={b.id || i}>
                  <td style={{ fontWeight: 700, color: '#0284c7' }}>{b.invoiceNo || `INV-${b.id}`}</td>
                  <td>
                    <div style={{ fontWeight: 600, color: '#0f172a' }}>{b.customerName || 'N/A'}</div>
                    <div style={{ fontSize: '0.75rem', color: '#64748b' }}>{b.customerPhone || ''}</div>
                  </td>
                  <td>
                    <div style={{ fontWeight: 500 }}>{b.vehicleName || 'Vehicle'}</div>
                    <div style={{ fontSize: '0.75rem', color: '#64748b' }}>{b.registrationNo || 'Pending Reg'}</div>
                  </td>
                  <td style={{ fontSize: '0.85rem' }}>₹{Number(b.sellingPrice || (b.totalAmount ? b.totalAmount * 0.78 : 0)).toLocaleString('en-IN', { maximumFractionDigits: 0 })}</td>
                  <td style={{ fontWeight: 800, color: '#0f172a' }}>₹{Number(b.totalAmount || 0).toLocaleString('en-IN')}</td>
                  <td style={{ color: '#16a34a', fontWeight: 600 }}>₹{Number(b.paidAmount || 0).toLocaleString('en-IN')}</td>
                  <td style={{ color: (b.balanceDue || 0) > 0 ? '#dc2626' : '#64748b', fontWeight: 600 }}>
                    ₹{Number(b.balanceDue || 0).toLocaleString('en-IN')}
                  </td>
                  <td>
                    <span className={`badge ${(b.balanceDue || 0) <= 0 || b.status === 'Paid' ? 'badge-success' : 'badge-sold'}`}>
                      {(b.balanceDue || 0) <= 0 || b.status === 'Paid' ? 'Paid' : 'Pending'}
                    </span>
                  </td>
                  <td style={{ textAlign: 'right' }}>
                    <button 
                      onClick={() => handlePrint(b)}
                      className="flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-white border border-slate-200 text-slate-700 font-bold text-sm shadow-sm hover:bg-slate-50 w-full sm:w-auto transition-all"
                      style={{ padding: '6px 12px', fontSize: '0.78rem', display: 'inline-flex', alignItems: 'center', gap: '5px' }}
                      title="Print Official GST Tax Invoice"
                    >
                      <Printer size={13} /> Print Invoice
                    </button>
                  </td>
                </tr>
              ))}
              {filteredInvoices.length === 0 && !loading && (
                <tr>
                  <td colSpan="9" style={{ textAlign: 'center', padding: '36px', color: '#64748b' }}>
                    No matching invoices found in database.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Generate Invoice Modal */}
      <Modal 
        isOpen={isModalOpen} 
        onClose={() => setIsModalOpen(false)} 
        title="Generate Tax Invoice"
        subtitle="Issue official dealership GST sales invoice"
        maxWidth="680px"
      >
        <form onSubmit={handleGenerate}>
          <div className="modal-body" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '14px' }}>
            <div className="form-group">
              <label className="form-label">Customer Name</label>
              <input 
                type="text" 
                required
                className="form-input" 
                value={formData.customerName}
                onChange={e => setFormData({...formData, customerName: e.target.value})}
                placeholder="e.g. Ramesh Chandra"
              />
            </div>
            <div className="form-group">
              <label className="form-label">Customer Phone</label>
              <input 
                type="text" 
                required
                className="form-input" 
                value={formData.customerPhone}
                onChange={e => setFormData({...formData, customerPhone: e.target.value})}
                placeholder="+91 98200 11223"
              />
            </div>
            <div className="form-group">
              <label className="form-label">Vehicle Make & Model</label>
              <input 
                type="text" 
                required
                className="form-input" 
                value={formData.vehicleName}
                onChange={e => setFormData({...formData, vehicleName: e.target.value})}
                placeholder="e.g. Maruti Swift ZXI+"
              />
            </div>
            <div className="form-group">
              <label className="form-label">Registration / Temp Number</label>
              <input 
                type="text" 
                className="form-input" 
                value={formData.registrationNo}
                onChange={e => setFormData({...formData, registrationNo: e.target.value})}
                placeholder="e.g. MH02AB1234 or TEMP"
              />
            </div>
            <div className="form-group">
              <label className="form-label">Base Sale Price (Ex-Showroom ₹)</label>
              <input 
                type="number" 
                required
                min="0"
                className="form-input" 
                value={formData.salePrice}
                onChange={e => setFormData({...formData, salePrice: e.target.value})}
                placeholder="e.g. 750000"
              />
            </div>
            <div className="form-group">
              <label className="form-label">GST Tax Rate</label>
              <select 
                className="form-input"
                value={formData.gstRate}
                onChange={e => setFormData({...formData, gstRate: Number(e.target.value)})}
              >
                <option value={28}>28% (Automobiles Standard)</option>
                <option value={18}>18% (Commercial / Two Wheelers)</option>
                <option value={12}>12% (EV Reduced Rate)</option>
                <option value={0}>0% (Exempt)</option>
              </select>
            </div>
            <div className="form-group">
              <label className="form-label">Initial Paid / Down Payment (₹)</label>
              <input 
                type="number" 
                min="0"
                className="form-input" 
                value={formData.paidAmount}
                onChange={e => setFormData({...formData, paidAmount: e.target.value})}
                placeholder="e.g. 200000"
              />
            </div>
            <div className="form-group">
              <label className="form-label">Payment Mode</label>
              <select 
                className="form-input"
                value={formData.paymentMode}
                onChange={e => setFormData({...formData, paymentMode: e.target.value})}
              >
                <option value="Bank Transfer / RTGS">Bank Transfer / RTGS</option>
                <option value="Cheque / DD">Cheque / Demand Draft</option>
                <option value="UPI">UPI</option>
                <option value="Cash">Cash</option>
                <option value="In-House Loan">In-House Loan Finance</option>
              </select>
            </div>
            <div className="form-group" style={{ gridColumn: 'span 2' }}>
              <label className="form-label">Invoice Notes</label>
              <textarea 
                className="form-input"
                rows="2"
                value={formData.notes}
                onChange={e => setFormData({...formData, notes: e.target.value})}
                placeholder="Optional delivery or warranty remarks"
              />
            </div>
          </div>
          <div className="modal-footer" style={{ display: 'flex', justifyContent: 'flex-end', gap: '12px', padding: '16px 20px', borderTop: '1px solid #e2e8f0', background: '#f8fafc' }}>
            <button type="button" className="flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-white border border-slate-200 text-slate-700 font-bold text-sm shadow-sm hover:bg-slate-50 w-full sm:w-auto transition-all" onClick={() => setIsModalOpen(false)}>Cancel</button>
            <button type="submit" className="flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-blue-600 text-white font-bold text-sm shadow-md hover:bg-blue-700 w-full sm:w-auto transition-all">+ Generate & Save Invoice</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
