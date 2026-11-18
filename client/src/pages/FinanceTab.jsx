import React, { useState, useEffect } from 'react';
import { Landmark, Banknote, Plus, FileText, CheckCircle2, ShieldCheck, UserCheck } from 'lucide-react';
import Modal from '../components/Modal';

export default function FinanceTab() {
  const [tab, setTab] = useState('vehicle_finance');
  const [isModalOpen, setIsModalOpen] = useState(false);

  // Initial data matching the handwritten spec
  const [vehicleFinanceData, setVehicleFinanceData] = useState(() => {
    try {
      const saved = localStorage.getItem('apex_vehicle_finance');
      if (saved) return JSON.parse(saved);
    } catch {}
    return [
      { appId: 'FIN-V-2001', name: 'Suresh Kumar', cNo: 'CUST-001', contact: '+91 9876543210', aadhaar: 'XXXX-XXXX-8921', pan: 'ABCDE1234F', addressProof: 'Electricity Bill', witnessName: 'Ramesh Singh', contactProof: 'Phone Bill / Verified', loanAmount: '₹3,00,000', status: 'Approved' },
      { appId: 'FIN-V-2002', name: 'Kiran Patel', cNo: 'CUST-002', contact: '+91 8765432109', aadhaar: 'XXXX-XXXX-4532', pan: 'FGHIJ5678K', addressProof: 'Passport', witnessName: 'Mitesh Patel', contactProof: 'Aadhaar OTP Verified', loanAmount: '₹5,50,000', status: 'Processing' }
    ];
  });

  const [cashFinanceData, setCashFinanceData] = useState(() => {
    try {
      const saved = localStorage.getItem('apex_cash_finance');
      if (saved) return JSON.parse(saved);
    } catch {}
    return [
      { appId: 'FIN-C-3001', name: 'Vikram Mehta', cNo: 'CUST-003', totalFinanced: '₹1,50,000', paid: '₹50,000', pending: '₹1,00,000', nextEmi: '05 Nov 2026', status: 'Active' },
      { appId: 'FIN-C-3002', name: 'Anita Sharma', cNo: 'CUST-004', totalFinanced: '₹2,00,000', paid: '₹2,00,000', pending: '₹0', nextEmi: 'N/A', status: 'Closed' }
    ];
  });

  useEffect(() => {
    try {
      localStorage.setItem('apex_vehicle_finance', JSON.stringify(vehicleFinanceData));
    } catch {}
  }, [vehicleFinanceData]);

  useEffect(() => {
    try {
      localStorage.setItem('apex_cash_finance', JSON.stringify(cashFinanceData));
    } catch {}
  }, [cashFinanceData]);

  // Form State
  const [formData, setFormData] = useState({});

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
  };

  const handleSave = (e) => {
    e.preventDefault();
    if (tab === 'vehicle_finance') {
      const newEntry = {
        appId: `FIN-V-${Math.floor(1000 + Math.random() * 9000)}`,
        name: formData.name || 'Valued Customer',
        cNo: formData.cNo || `CUST-${Math.floor(100 + Math.random() * 900)}`,
        contact: formData.contact || '',
        aadhaar: formData.aadhaar || 'Verified',
        pan: formData.pan || 'Verified',
        addressProof: formData.addressProof || 'Electricity Bill',
        witnessName: formData.witnessName || 'Showroom Representative',
        contactProof: formData.contactProof || 'Phone Verified',
        loanAmount: formData.loanAmount ? `₹${Number(formData.loanAmount).toLocaleString('en-IN')}` : '₹3,00,000',
        status: formData.status || 'Approved'
      };
      setVehicleFinanceData([newEntry, ...vehicleFinanceData]);
    } else {
      const amt = Number(formData.totalFinanced || 0);
      const paid = Number(formData.paid || 0);
      const pending = Math.max(0, amt - paid);
      const newEntry = {
        appId: `FIN-C-${Math.floor(1000 + Math.random() * 9000)}`,
        name: formData.name || 'Valued Customer',
        cNo: formData.cNo || `CUST-${Math.floor(100 + Math.random() * 900)}`,
        totalFinanced: `₹${amt.toLocaleString('en-IN')}`,
        paid: `₹${paid.toLocaleString('en-IN')}`,
        pending: `₹${pending.toLocaleString('en-IN')}`,
        nextEmi: formData.nextEmi || '10 Nov 2026',
        status: pending <= 0 ? 'Closed' : 'Active'
      };
      setCashFinanceData([newEntry, ...cashFinanceData]);
    }
    setIsModalOpen(false);
    setFormData({});
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-4 md:mb-6 w-full" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '12px' }}>
        <div>
          <h1 style={{ fontSize: '1.6rem', color: '#0f172a', letterSpacing: '-0.02em', marginBottom: '4px' }}>
            Finance Management
          </h1>
          <div style={{ fontSize: '0.85rem', color: '#64748b' }}>
            Vehicle Loan Verification (KYC &amp; Witness) &amp; Cash Finance Ledger
          </div>
        </div>
        <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
          <button className="flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-white border border-slate-200 text-slate-700 font-bold text-sm shadow-sm hover:bg-slate-50 w-full sm:w-auto transition-all" style={{ padding: '8px 14px', fontSize: '0.85rem' }}>
            View Ledger
          </button>
          <button 
            className="flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-blue-600 text-white font-bold text-sm shadow-md hover:bg-blue-700 w-full sm:w-auto transition-all" 
            style={{ padding: '8px 14px', fontSize: '0.85rem', display: 'flex', alignItems: 'center', gap: '6px' }}
            onClick={() => {
              setFormData({});
              setIsModalOpen(true);
            }}
          >
            <Plus size={16} /> + New Application
          </button>
        </div>
      </div>
      
      {/* Tab Switcher */}
      <div className="bg-white p-4 md:p-6 rounded-xl md:rounded-2xl shadow-sm border border-slate-200 w-full overflow-hidden" style={{ padding: '16px 20px', display: 'flex', flexDirection: 'column', gap: '14px' }}>
        <div className="responsive-pill-tabs">
          <button 
            onClick={() => setTab('vehicle_finance')}
            className={`filter-btn ${tab === 'vehicle_finance' ? 'active' : ''}`}
            style={{ fontSize: '0.82rem', padding: '6px 14px', display: 'flex', alignItems: 'center', gap: '6px' }}
          >
            <Landmark size={15} /> Vehicle Finance (KYC &amp; Witness)
          </button>
          <button 
            onClick={() => setTab('cash_finance')}
            className={`filter-btn ${tab === 'cash_finance' ? 'active' : ''}`}
            style={{ fontSize: '0.82rem', padding: '6px 14px', display: 'flex', alignItems: 'center', gap: '6px' }}
          >
            <Banknote size={15} /> Cash Finance (Amt, Paid, Pending)
          </button>
        </div>
      </div>

      {/* Main Table */}
      <div className="bg-white p-4 md:p-6 rounded-xl md:rounded-2xl shadow-sm border border-slate-200 w-full overflow-hidden" style={{ padding: '0', overflowX: 'auto', maxWidth: '100%' }}>
        <div className="w-full overflow-x-auto bg-white rounded-xl" style={{ border: 'none' }}>
          {tab === 'vehicle_finance' && (
            <table className="w-full text-left border-collapse whitespace-nowrap min-w-[600px]">
              <thead>
                <tr>
                  <th>App ID &amp; C.NO</th>
                  <th>Customer Info &amp; Contact</th>
                  <th>Aadhaar &amp; PAN</th>
                  <th>Address Proof</th>
                  <th>Witness Name &amp; Contact</th>
                  <th>Loan Amount</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {vehicleFinanceData.map((f, i) => (
                  <tr key={i}>
                    <td>
                      <div style={{ fontWeight: 600, color: '#0f172a' }}>{f.appId}</div>
                      <div style={{ fontSize: '0.75rem', color: '#64748b' }}>{f.cNo || `CUST-00${i+1}`}</div>
                    </td>
                    <td>
                      <div style={{ fontWeight: 500 }}>{f.name}</div>
                      <div style={{ fontSize: '0.75rem', color: '#64748b' }}>{f.contact}</div>
                    </td>
                    <td>
                      <div style={{ fontSize: '0.78rem', color: '#334155', fontWeight: 600 }}>UID: {f.aadhaar || 'Verified'}</div>
                      <div style={{ fontSize: '0.75rem', color: '#64748b' }}>PAN: {f.pan || 'Verified'}</div>
                    </td>
                    <td>
                      <span className="badge" style={{ background: '#f1f5f9', color: '#334155' }}>
                        {f.addressProof}
                      </span>
                    </td>
                    <td>
                      <div style={{ fontWeight: 500 }}>{f.witnessName}</div>
                      <div style={{ fontSize: '0.75rem', color: '#16a34a' }}>{f.contactProof || 'Verified'}</div>
                    </td>
                    <td style={{ fontWeight: 700, color: '#0f172a' }}>{f.loanAmount}</td>
                    <td>
                      <span className={`badge ${f.status === 'Approved' ? 'badge-success' : 'badge-transit'}`}>
                        {f.status}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}

          {tab === 'cash_finance' && (
            <table className="w-full text-left border-collapse whitespace-nowrap min-w-[600px]">
              <thead>
                <tr>
                  <th>App ID &amp; C.NO</th>
                  <th>Customer Name</th>
                  <th>Total Financed (Amt)</th>
                  <th>Amount Paid</th>
                  <th>Pending Balance</th>
                  <th>Next EMI Date</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {cashFinanceData.map((f, i) => (
                  <tr key={i}>
                    <td>
                      <div style={{ fontWeight: 600, color: '#0f172a' }}>{f.appId}</div>
                      <div style={{ fontSize: '0.75rem', color: '#64748b' }}>{f.cNo || `CUST-00${i+1}`}</div>
                    </td>
                    <td style={{ fontWeight: 500 }}>{f.name}</td>
                    <td style={{ fontWeight: 700, color: '#0f172a' }}>{f.totalFinanced}</td>
                    <td>
                      <span className="badge" style={{ background: '#dcfce7', color: '#166534', fontWeight: 700 }}>
                        {f.paid}
                      </span>
                    </td>
                    <td>
                      <span className="badge" style={{ background: f.pending === '₹0' ? '#f1f5f9' : '#fee2e2', color: f.pending === '₹0' ? '#64748b' : '#991b1b', fontWeight: 700 }}>
                        {f.pending}
                      </span>
                    </td>
                    <td style={{ fontSize: '0.85rem' }}>{f.nextEmi}</td>
                    <td>
                      <span className={`badge ${f.status === 'Closed' ? 'badge-success' : 'badge-transit'}`}>
                        {f.status}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>

      {/* Add New Application Modal */}
      <Modal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title={tab === 'vehicle_finance' ? "New Vehicle Finance Application" : "New Cash Finance Record"}
        subtitle={tab === 'vehicle_finance' ? "KYC verification with Aadhaar, PAN, Address Proof & Witness" : "Record financed amount, payment & balance"}
      >
        <form onSubmit={handleSave} style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          {tab === 'vehicle_finance' ? (
            <>
              <div style={{ display: 'flex', gap: '14px' }}>
                <div style={{ flex: 1 }}>
                  <label className="form-label">Customer Name</label>
                  <input type="text" name="name" required className="form-input" placeholder="e.g. Rajesh Kumar" value={formData.name || ''} onChange={handleInputChange} />
                </div>
                <div style={{ flex: 1 }}>
                  <label className="form-label">Customer No / C.NO</label>
                  <input type="text" name="cNo" className="form-input" placeholder="e.g. CUST-501" value={formData.cNo || ''} onChange={handleInputChange} />
                </div>
              </div>

              <div style={{ display: 'flex', gap: '14px' }}>
                <div style={{ flex: 1 }}>
                  <label className="form-label">Contact Number</label>
                  <input type="text" name="contact" required className="form-input" placeholder="e.g. +91 98765 43210" value={formData.contact || ''} onChange={handleInputChange} />
                </div>
                <div style={{ flex: 1 }}>
                  <label className="form-label">Loan Amount (₹)</label>
                  <input type="number" name="loanAmount" required className="form-input" placeholder="e.g. 400000" value={formData.loanAmount || ''} onChange={handleInputChange} />
                </div>
              </div>

              <div style={{ display: 'flex', gap: '14px' }}>
                <div style={{ flex: 1 }}>
                  <label className="form-label">Aadhaar Card No</label>
                  <input type="text" name="aadhaar" required className="form-input" placeholder="e.g. 5432-8765-1092" value={formData.aadhaar || ''} onChange={handleInputChange} />
                </div>
                <div style={{ flex: 1 }}>
                  <label className="form-label">PAN Card No</label>
                  <input type="text" name="pan" required className="form-input" placeholder="e.g. ABCDE1234F" value={formData.pan || ''} onChange={handleInputChange} />
                </div>
              </div>

              <div style={{ display: 'flex', gap: '14px' }}>
                <div style={{ flex: 1 }}>
                  <label className="form-label">Address Proof</label>
                  <select name="addressProof" className="form-input" value={formData.addressProof || 'Electricity Bill'} onChange={handleInputChange}>
                    <option value="Electricity Bill">Electricity Bill</option>
                    <option value="Aadhaar Card">Aadhaar Card</option>
                    <option value="Passport">Passport</option>
                    <option value="Voter ID Card">Voter ID Card</option>
                    <option value="Rent Agreement">Rent Agreement</option>
                  </select>
                </div>
                <div style={{ flex: 1 }}>
                  <label className="form-label">Witness Name</label>
                  <input type="text" name="witnessName" required className="form-input" placeholder="e.g. Suresh Patel" value={formData.witnessName || ''} onChange={handleInputChange} />
                </div>
              </div>

              <div>
                <label className="form-label">Witness Contact / Proof</label>
                <input type="text" name="contactProof" className="form-input" placeholder="e.g. +91 98111 22334 (Verified)" value={formData.contactProof || ''} onChange={handleInputChange} />
              </div>
            </>
          ) : (
            <>
              <div style={{ display: 'flex', gap: '14px' }}>
                <div style={{ flex: 1 }}>
                  <label className="form-label">Customer Name</label>
                  <input type="text" name="name" required className="form-input" placeholder="e.g. Vikram Sharma" value={formData.name || ''} onChange={handleInputChange} />
                </div>
                <div style={{ flex: 1 }}>
                  <label className="form-label">C.NO (Customer ID)</label>
                  <input type="text" name="cNo" className="form-input" placeholder="e.g. CUST-602" value={formData.cNo || ''} onChange={handleInputChange} />
                </div>
              </div>

              <div style={{ display: 'flex', gap: '14px' }}>
                <div style={{ flex: 1 }}>
                  <label className="form-label">Total Financed Amount (₹)</label>
                  <input type="number" name="totalFinanced" required className="form-input" placeholder="e.g. 200000" value={formData.totalFinanced || ''} onChange={handleInputChange} />
                </div>
                <div style={{ flex: 1 }}>
                  <label className="form-label">Amount Paid (₹)</label>
                  <input type="number" name="paid" required className="form-input" placeholder="e.g. 50000" value={formData.paid || ''} onChange={handleInputChange} />
                </div>
              </div>

              <div>
                <label className="form-label">Next EMI Due Date</label>
                <input type="date" name="nextEmi" className="form-input" value={formData.nextEmi || ''} onChange={handleInputChange} />
              </div>
            </>
          )}

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', marginTop: '12px' }}>
            <button type="button" className="flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-white border border-slate-200 text-slate-700 font-bold text-sm shadow-sm hover:bg-slate-50 w-full sm:w-auto transition-all" onClick={() => setIsModalOpen(false)}>
              Cancel
            </button>
            <button type="submit" className="flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-blue-600 text-white font-bold text-sm shadow-md hover:bg-blue-700 w-full sm:w-auto transition-all">
              Save Application
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
