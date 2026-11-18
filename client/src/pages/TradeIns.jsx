import React, { useState, useEffect } from 'react';
import { 
  ArrowLeftRight, 
  Car, 
  Search, 
  Plus, 
  CheckCircle2, 
  Clock, 
  TrendingUp, 
  DollarSign, 
  Gauge, 
  Calendar,
  ShoppingBag,
  FileText,
  Building,
  User
} from 'lucide-react';
import Modal from '../components/Modal';
import { api } from '../api';

export default function TradeIns({ 
  tradeIns = [], 
  sales = [], 
  onAddTradeIn, 
  onUpdateTradeIn,
  onRefreshAllData 
}) {
  const [activeTab, setActiveTab] = useState('purchases'); // 'purchases' | 'exchanges'
  const [search, setSearch] = useState('');
  const [filterStatus, setFilterStatus] = useState('ALL');

  // Direct Vehicle Purchase State
  const [purchases, setPurchases] = useState([]);
  const [loadingPurchases, setLoadingPurchases] = useState(false);
  const [isPurchaseModalOpen, setIsPurchaseModalOpen] = useState(false);
  const [purchaseForm, setPurchaseForm] = useState({
    purchase_date: new Date().toISOString().split('T')[0],
    seller_name: '',
    seller_phone: '',
    seller_type: 'Individual',
    purchase_source: 'Direct Walk-In',
    make: '',
    model: '',
    variant: 'Standard',
    year: 2022,
    fuel: 'Petrol',
    registration_no: '',
    odometer_km: 35000,
    vin: '',
    purchase_cost: 1200000,
    amount_paid: 1000000,
    payment_mode: 'RTGS / Bank Transfer',
    documents_received: 'RC Smart Card, Form 29/30, Valid Insurance',
    remarks: 'Clean single owner title, verified service records.'
  });

  // Trade-In Exchange State
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [selectedTrade, setSelectedTrade] = useState(null);
  const [formData, setFormData] = useState({
    customerName: '',
    customerPhone: '',
    oldBrand: '',
    oldModel: '',
    oldYear: 2019,
    registrationNo: '',
    odometerKm: 45000,
    conditionRating: 'Good',
    estimatedValuation: 650000,
    approvedAdjustmentAmount: 650000,
    adjustedAgainstSaleId: '',
    status: 'Evaluated',
    notes: ''
  });

  // Load Direct Purchases
  const loadPurchases = async () => {
    try {
      setLoadingPurchases(true);
      const res = await api.getVehiclePurchases();
      setPurchases(Array.isArray(res) ? res : []);
    } catch {
      setPurchases([]);
    } finally {
      setLoadingPurchases(false);
    }
  };

  useEffect(() => {
    loadPurchases();
  }, []);

  const handleOpenNewPurchase = () => {
    setPurchaseForm({
      purchase_date: new Date().toISOString().split('T')[0],
      seller_name: '',
      seller_phone: '',
      seller_type: 'Individual',
      purchase_source: 'Direct Walk-In',
      make: '',
      model: '',
      variant: 'Top Spec',
      year: 2022,
      fuel: 'Petrol',
      registration_no: '',
      odometer_km: 35000,
      vin: `VIN-${Date.now().toString().slice(-6)}`,
      purchase_cost: 1200000,
      amount_paid: 1000000,
      payment_mode: 'RTGS / Bank Transfer',
      documents_received: 'RC Smart Card, Form 29/30, Insurance',
      remarks: 'Inspected and verified'
    });
    setIsPurchaseModalOpen(true);
  };

  const handleSavePurchase = async (e) => {
    e.preventDefault();
    try {
      const due = Math.max(0, Number(purchaseForm.purchase_cost) - Number(purchaseForm.amount_paid));
      const payload = {
        ...purchaseForm,
        purchase_cost: Number(purchaseForm.purchase_cost),
        amount_paid: Number(purchaseForm.amount_paid),
        due_amount: due,
        year: Number(purchaseForm.year),
        odometer_km: Number(purchaseForm.odometer_km)
      };

      const created = await api.createVehiclePurchase(payload);
      setPurchases(prev => [created, ...prev]);
      setIsPurchaseModalOpen(false);
      if (onRefreshAllData) onRefreshAllData();
      loadPurchases();
    } catch (err) {
      alert(err.message || 'Failed to record vehicle purchase.');
    }
  };

  // Trade-In Exchange Handlers
  const handleOpenNewTradeIn = () => {
    setSelectedTrade(null);
    setFormData({
      customerName: '',
      customerPhone: '',
      oldBrand: '',
      oldModel: '',
      oldYear: 2019,
      registrationNo: '',
      odometerKm: 45000,
      conditionRating: 'Good',
      estimatedValuation: 650000,
      approvedAdjustmentAmount: 650000,
      adjustedAgainstSaleId: '',
      status: 'Evaluated',
      notes: ''
    });
    setIsModalOpen(true);
  };

  const handleOpenEdit = (item) => {
    setSelectedTrade(item);
    setFormData({ ...item });
    setIsModalOpen(true);
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (selectedTrade) {
      onUpdateTradeIn(selectedTrade.id, formData);
    } else {
      onAddTradeIn(formData);
    }
    setIsModalOpen(false);
  };

  // Filtered views
  const filteredPurchases = purchases.filter(p => {
    const s = search.toLowerCase();
    return (
      (p.seller_name || '').toLowerCase().includes(s) ||
      (p.make || '').toLowerCase().includes(s) ||
      (p.model || '').toLowerCase().includes(s) ||
      (p.registration_no || '').toLowerCase().includes(s) ||
      (p.purchase_no || '').toLowerCase().includes(s)
    );
  });

  const filteredTradeIns = tradeIns.filter(t => {
    const s = search.toLowerCase();
    const matchesSearch = (
      (t.customerName || '').toLowerCase().includes(s) ||
      (t.oldBrand || '').toLowerCase().includes(s) ||
      (t.oldModel || '').toLowerCase().includes(s) ||
      (t.registrationNo || '').toLowerCase().includes(s) ||
      (t.exchangeNo || '').toLowerCase().includes(s)
    );
    const matchesStatus = filterStatus === 'ALL' || t.status === filterStatus;
    return matchesSearch && matchesStatus;
  });

  const totalPurchaseSpend = purchases.reduce((sum, p) => sum + Number(p.amount_paid || 0), 0);
  const totalPurchaseDue = purchases.reduce((sum, p) => sum + Number(p.due_amount || 0), 0);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
      {/* Top Banner / Switcher */}
      <div className="bg-white p-4 md:p-6 rounded-xl md:rounded-2xl shadow-sm border border-slate-200 w-full overflow-hidden" style={{
        padding: '18px 24px',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        flexWrap: 'wrap',
        gap: '12px'
      }}>
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <span style={{ fontSize: '0.72rem', background: '#2563eb', color: '#fff', padding: '2px 8px', borderRadius: '4px', fontWeight: 700, textTransform: 'uppercase' }}>
              Procurement & Acquisition
            </span>
            <h2 style={{ fontSize: '1.25rem', fontWeight: 700, color: '#0f172a' }}>
              Vehicle Purchase & Exchange Desk
            </h2>
          </div>
          <p style={{ fontSize: '0.82rem', color: '#64748b', marginTop: '2px' }}>
            Inward vehicle purchases from sellers/auctions and customer trade-in vehicle adjustments.
          </p>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap', width: '100%' }}>
          {/* Sub-tab toggle */}
          <div style={{ background: '#f1f5f9', padding: '4px', borderRadius: '10px', display: 'flex', gap: '4px', flexWrap: 'wrap', flex: '1 1 auto' }}>
            <button
              onClick={() => setActiveTab('purchases')}
              style={{
                flex: '1 1 auto',
                justifyContent: 'center',
                padding: '8px 14px',
                borderRadius: '8px',
                border: 'none',
                fontSize: '0.82rem',
                fontWeight: 600,
                cursor: 'pointer',
                background: activeTab === 'purchases' ? '#ffffff' : 'transparent',
                color: activeTab === 'purchases' ? '#0f172a' : '#64748b',
                boxShadow: activeTab === 'purchases' ? '0 1px 3px rgba(0,0,0,0.1)' : 'none',
                display: 'flex',
                alignItems: 'center',
                gap: '6px'
              }}
            >
              <ShoppingBag size={15} />
              <span style={{ whiteSpace: 'nowrap' }}>Direct Purchases</span>

            </button>
            <button
              onClick={() => setActiveTab('exchanges')}
              style={{
                flex: '1 1 auto',
                justifyContent: 'center',
                padding: '8px 14px',
                borderRadius: '8px',
                border: 'none',
                fontSize: '0.82rem',
                fontWeight: 600,
                cursor: 'pointer',
                background: activeTab === 'exchanges' ? '#ffffff' : 'transparent',
                color: activeTab === 'exchanges' ? '#0f172a' : '#64748b',
                boxShadow: activeTab === 'exchanges' ? '0 1px 3px rgba(0,0,0,0.1)' : 'none',
                display: 'flex',
                alignItems: 'center',
                gap: '6px'
              }}
            >
              <ArrowLeftRight size={15} />
              <span style={{ whiteSpace: 'nowrap' }}>Customer Trade-Ins ({tradeIns.length})</span>
            </button>
          </div>

          {activeTab === 'purchases' ? (
            <button onClick={handleOpenNewPurchase} className="flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-blue-600 text-white font-bold text-sm shadow-md hover:bg-blue-700 w-full sm:w-auto transition-all" style={{ flex: '1 1 auto', height: '38px', fontSize: '0.85rem' }}>
              <Plus size={16} />
              <span style={{ whiteSpace: 'nowrap' }}>Inward Vehicle Purchase</span>
            </button>
          ) : (
            <button onClick={handleOpenNewTradeIn} className="flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-blue-600 text-white font-bold text-sm shadow-md hover:bg-blue-700 w-full sm:w-auto transition-all" style={{ flex: '1 1 auto', height: '38px', fontSize: '0.85rem' }}>
              <Plus size={16} />
              <span style={{ whiteSpace: 'nowrap' }}>New Trade-In Evaluation</span>
            </button>
          )}
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-2 md:grid-cols-4 gap-3 md:gap-6" style={{ marginBottom: '8px' }}>
        <div className="glass-card stat-card" style={{ padding: '18px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ fontSize: '0.82rem', color: '#64748b' }}>Vehicles Purchased</span>
            <div style={{ padding: '6px', borderRadius: '6px', background: '#eff6ff', color: '#2563eb' }}>
              <Car size={18} />
            </div>
          </div>
          <div style={{ fontSize: '1.6rem', fontWeight: 800, color: '#0f172a', marginTop: '6px' }}>
            {purchases.length} Units
          </div>
          <div style={{ fontSize: '0.75rem', color: '#2563eb', marginTop: '2px' }}>
            Inward inventory additions
          </div>
        </div>

        <div className="glass-card stat-card" style={{ padding: '18px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ fontSize: '0.82rem', color: '#64748b' }}>Acquisition Capital Paid</span>
            <div style={{ padding: '6px', borderRadius: '6px', background: '#f0fdf4', color: '#16a34a' }}>
              <DollarSign size={18} />
            </div>
          </div>
          <div style={{ fontSize: '1.6rem', fontWeight: 800, color: '#16a34a', marginTop: '6px' }}>
            ₹{(totalPurchaseSpend / 100000).toFixed(1)} Lakhs
          </div>
          <div style={{ fontSize: '0.75rem', color: '#64748b', marginTop: '2px' }}>
            Direct disbursements to sellers
          </div>
        </div>

        <div className="glass-card stat-card" style={{ padding: '18px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ fontSize: '0.82rem', color: '#64748b' }}>Seller Payable Balance</span>
            <div style={{ padding: '6px', borderRadius: '6px', background: '#fef2f2', color: '#dc2626' }}>
              <Clock size={18} />
            </div>
          </div>
          <div style={{ fontSize: '1.6rem', fontWeight: 800, color: '#dc2626', marginTop: '6px' }}>
            ₹{(totalPurchaseDue / 100000).toFixed(1)} Lakhs
          </div>
          <div style={{ fontSize: '0.75rem', color: '#dc2626', marginTop: '2px' }}>
            Pending due payments
          </div>
        </div>

        <div className="glass-card stat-card" style={{ padding: '18px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ fontSize: '0.82rem', color: '#64748b' }}>Trade-In Exchange Units</span>
            <div style={{ padding: '6px', borderRadius: '6px', background: '#fff7ed', color: '#ea580c' }}>
              <ArrowLeftRight size={18} />
            </div>
          </div>
          <div style={{ fontSize: '1.6rem', fontWeight: 800, color: '#ea580c', marginTop: '6px' }}>
            {tradeIns.length} Files
          </div>
          <div style={{ fontSize: '0.75rem', color: '#64748b', marginTop: '2px' }}>
            Customer vehicle trade-ins
          </div>
        </div>
      </div>

      {/* Control Bar */}
      <div className="bg-white p-4 md:p-6 rounded-xl md:rounded-2xl shadow-sm border border-slate-200 w-full overflow-hidden" style={{ padding: '14px 20px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '10px' }}>
        <div style={{ position: 'relative', flex: '1 1 240px', minWidth: '180px' }}>
          <Search size={15} style={{ position: 'absolute', left: '10px', top: '50%', transform: 'translateY(-50%)', color: '#64748b' }} />
          <input
            type="text"
            placeholder={activeTab === 'purchases' ? "Search by seller, vehicle, reg no, purchase ID..." : "Search trade-in customers, cars, reg no..."}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="form-input"
            style={{ paddingLeft: '32px', height: '36px', fontSize: '0.82rem' }}
          />
        </div>
      </div>

      {/* Main Tab Content */}
      {activeTab === 'purchases' ? (
        /* DIRECT VEHICLE PURCHASES TABLE */
        <div className="bg-white p-4 md:p-6 rounded-xl md:rounded-2xl shadow-sm border border-slate-200 w-full overflow-hidden" style={{ padding: '0', overflowX: 'auto', maxWidth: '100%' }}>
          <div className="w-full overflow-x-auto bg-white rounded-xl" style={{ border: 'none' }}>
            <table className="w-full text-left border-collapse whitespace-nowrap min-w-[600px]">
              <thead>
                <tr>
                  <th>Purchase ID</th>
                  <th>Vehicle Details</th>
                  <th>Seller & Type</th>
                  <th>Purchase Date</th>
                  <th>Purchase Cost</th>
                  <th>Paid & Due</th>
                  <th>Payment Mode</th>
                  <th>Documents</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {filteredPurchases.length === 0 ? (
                  <tr>
                    <td colSpan="9" style={{ textAlign: 'center', padding: '40px', color: '#64748b' }}>
                      No vehicle purchase records found. Click "Inward Vehicle Purchase" to add.
                    </td>
                  </tr>
                ) : (
                  filteredPurchases.map(p => (
                    <tr key={p.id}>
                      <td>
                        <div style={{ fontWeight: 700, color: '#2563eb', fontFamily: 'monospace' }}>
                          {p.purchase_no || `PUR-${p.id}`}
                        </div>
                        <div style={{ fontSize: '0.72rem', color: '#64748b' }}>{p.purchase_source || 'Direct'}</div>
                      </td>
                      <td>
                        <div style={{ fontWeight: 600, color: '#0f172a' }}>
                          {p.make} {p.model}
                        </div>
                        <div style={{ fontSize: '0.72rem', color: '#2563eb', fontFamily: 'monospace', fontWeight: 600 }}>
                          {p.registration_no || 'REG-PENDING'}
                        </div>
                      </td>
                      <td>
                        <div style={{ fontWeight: 600, color: '#0f172a' }}>{p.seller_name}</div>
                        <div style={{ fontSize: '0.72rem', color: '#64748b' }}>{p.seller_type || 'Individual'}</div>
                      </td>
                      <td>
                        <div style={{ fontSize: '0.82rem', color: '#475569' }}>{p.purchase_date}</div>
                      </td>
                      <td style={{ fontWeight: 700, color: '#dc2626' }}>
                        ₹{Number(p.purchase_cost || 0).toLocaleString('en-IN')}
                      </td>
                      <td>
                        <div style={{ fontWeight: 600, color: '#16a34a' }}>
                          Paid: ₹{Number(p.amount_paid || 0).toLocaleString('en-IN')}
                        </div>
                        {Number(p.due_amount || 0) > 0 && (
                          <div style={{ fontSize: '0.72rem', color: '#dc2626', fontWeight: 600 }}>
                            Due: ₹{Number(p.due_amount).toLocaleString('en-IN')}
                          </div>
                        )}
                      </td>
                      <td>
                        <div style={{ fontSize: '0.82rem', color: '#0f172a' }}>{p.payment_mode}</div>
                      </td>
                      <td>
                        <div style={{ fontSize: '0.75rem', color: '#64748b', maxWidth: '140px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }} title={p.documents_received}>
                          {p.documents_received || 'RC, Form 29/30'}
                        </div>
                      </td>
                      <td>
                        <span style={{ fontSize: '0.72rem', fontWeight: 600, padding: '3px 8px', borderRadius: '4px', background: '#dcfce7', color: '#16a34a' }}>
                          {p.status || 'Purchased'}
                        </span>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        /* CUSTOMER TRADE-INS TABLE */
        <div className="glass-card data-table-wrapper" style={{ padding: '0px', overflowX: 'auto', maxWidth: '100%' }}>
          <table className="w-full text-left border-collapse whitespace-nowrap min-w-[600px]">
            <thead>
              <tr>
                <th>Exchange Ref</th>
                <th>Customer</th>
                <th>Trade-in Vehicle</th>
                <th>Registration No</th>
                <th>Valuation</th>
                <th>Approved Offset</th>
                <th>Status</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {filteredTradeIns.length === 0 ? (
                <tr>
                  <td colSpan="8" style={{ textAlign: 'center', padding: '40px', color: '#64748b' }}>
                    No trade-in evaluations found.
                  </td>
                </tr>
              ) : (
                filteredTradeIns.map(item => (
                  <tr key={item.id}>
                    <td>
                      <div style={{ fontWeight: 700, color: '#2563eb' }}>{item.exchangeNo || `EX-${item.id}`}</div>
                    </td>
                    <td>
                      <div style={{ fontWeight: 600, color: '#0f172a' }}>{item.customerName}</div>
                      <div style={{ fontSize: '0.75rem', color: '#64748b' }}>{item.customerPhone}</div>
                    </td>
                    <td>
                      <div style={{ fontWeight: 600, color: '#0f172a' }}>
                        {item.oldBrand} {item.oldModel} ({item.oldYear})
                      </div>
                      <div style={{ fontSize: '0.75rem', color: '#64748b' }}>
                        {Number(item.odometerKm || 0).toLocaleString('en-IN')} KM
                      </div>
                    </td>
                    <td>
                      <div style={{ fontFamily: 'monospace', fontWeight: 600, color: '#2563eb' }}>
                        {item.registrationNo}
                      </div>
                    </td>
                    <td style={{ color: '#64748b' }}>
                      ₹{Number(item.estimatedValuation || 0).toLocaleString('en-IN')}
                    </td>
                    <td style={{ fontWeight: 700, color: '#16a34a' }}>
                      ₹{Number(item.approvedAdjustmentAmount || 0).toLocaleString('en-IN')}
                    </td>
                    <td>
                      <span className={`badge ${item.status === 'Adjusted' ? 'badge-available' : 'badge-reserved'}`}>
                        {item.status}
                      </span>
                    </td>
                    <td>
                      <button onClick={() => handleOpenEdit(item)} className="btn btn-secondary btn-sm">
                        Edit
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}

      {/* Inward Vehicle Purchase Modal */}
      <Modal
        isOpen={isPurchaseModalOpen}
        onClose={() => setIsPurchaseModalOpen(false)}
        title="Inward Vehicle Purchase Transaction"
        subtitle="Record acquisition details, seller credentials, disbursement, and create inventory item"
        maxWidth="760px"
      >
        <form onSubmit={handleSavePurchase} style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '14px' }}>
            <div className="form-group">
              <label className="form-label">Purchase Date *</label>
              <input
                type="date"
                className="form-input"
                value={purchaseForm.purchase_date}
                onChange={(e) => setPurchaseForm({ ...purchaseForm, purchase_date: e.target.value })}
                required
              />
            </div>

            <div className="form-group">
              <label className="form-label">Seller Type *</label>
              <select
                className="form-select"
                value={purchaseForm.seller_type}
                onChange={(e) => setPurchaseForm({ ...purchaseForm, seller_type: e.target.value })}
              >
                <option value="Individual">Individual (Direct Owner)</option>
                <option value="Registered Dealer">Registered Dealership / Trader</option>
                <option value="Bank Auction">Bank Repo / Institutional Auction</option>
                <option value="Corporate Fleet">Corporate Fleet Lease Return</option>
              </select>
            </div>

            <div className="form-group">
              <label className="form-label">Seller Full Name *</label>
              <input
                type="text"
                placeholder="Seller Name"
                className="form-input"
                value={purchaseForm.seller_name}
                onChange={(e) => setPurchaseForm({ ...purchaseForm, seller_name: e.target.value })}
                required
              />
            </div>

            <div className="form-group">
              <label className="form-label">Seller Phone / Mobile</label>
              <input
                type="tel"
                placeholder="+91 98..."
                className="form-input"
                value={purchaseForm.seller_phone}
                onChange={(e) => setPurchaseForm({ ...purchaseForm, seller_phone: e.target.value })}
              />
            </div>

            <div className="form-group">
              <label className="form-label">Vehicle Make / Brand *</label>
              <input
                type="text"
                placeholder="e.g. Toyota, Honda, Hyundai"
                className="form-input"
                value={purchaseForm.make}
                onChange={(e) => setPurchaseForm({ ...purchaseForm, make: e.target.value })}
                required
              />
            </div>

            <div className="form-group">
              <label className="form-label">Vehicle Model & Variant *</label>
              <input
                type="text"
                placeholder="e.g. Fortuner 2.8 4x4 AT"
                className="form-input"
                value={purchaseForm.model}
                onChange={(e) => setPurchaseForm({ ...purchaseForm, model: e.target.value })}
                required
              />
            </div>

            <div className="form-group">
              <label className="form-label">Registration Number (RTO) *</label>
              <input
                type="text"
                placeholder="e.g. MH-02-EE-8821"
                className="form-input"
                value={purchaseForm.registration_no}
                onChange={(e) => setPurchaseForm({ ...purchaseForm, registration_no: e.target.value.toUpperCase() })}
                required
              />
            </div>

            <div className="form-group">
              <label className="form-label">Model Year</label>
              <input
                type="number"
                className="form-input"
                value={purchaseForm.year}
                onChange={(e) => setPurchaseForm({ ...purchaseForm, year: e.target.value })}
                required
              />
            </div>

            <div className="form-group">
              <label className="form-label">Agreed Purchase Cost (₹ INR) *</label>
              <input
                type="number"
                className="form-input"
                value={purchaseForm.purchase_cost}
                onChange={(e) => setPurchaseForm({ ...purchaseForm, purchase_cost: e.target.value })}
                required
              />
            </div>

            <div className="form-group">
              <label className="form-label">Disbursed Amount Paid (₹ INR) *</label>
              <input
                type="number"
                className="form-input"
                value={purchaseForm.amount_paid}
                onChange={(e) => setPurchaseForm({ ...purchaseForm, amount_paid: e.target.value })}
                required
              />
            </div>

            <div className="form-group">
              <label className="form-label">Payment Mode</label>
              <select
                className="form-select"
                value={purchaseForm.payment_mode}
                onChange={(e) => setPurchaseForm({ ...purchaseForm, payment_mode: e.target.value })}
              >
                <option value="RTGS / Bank Transfer">RTGS / NEFT Bank Transfer</option>
                <option value="Cheque / DD">Bank Demand Draft / Cheque</option>
                <option value="UPI / Online">Immediate UPI Transfer</option>
                <option value="Cash">Cash at Cashier Desk</option>
              </select>
            </div>

            <div className="form-group">
              <label className="form-label">Purchase Source</label>
              <select
                className="form-select"
                value={purchaseForm.purchase_source}
                onChange={(e) => setPurchaseForm({ ...purchaseForm, purchase_source: e.target.value })}
              >
                <option value="Direct Walk-In">Direct Walk-In Seller</option>
                <option value="Online Exchange">Online Used Car Portal</option>
                <option value="Broker / Channel">Authorized Sourcing Broker</option>
                <option value="Auction">Commercial Bank Repo Auction</option>
              </select>
            </div>

            <div className="form-group" style={{ gridColumn: 'span 2' }}>
              <label className="form-label">Documents Held / Handed Over</label>
              <input
                type="text"
                placeholder="e.g. RC Smart Card, Valid Insurance, Form 29 & 30 signed, PUC"
                className="form-input"
                value={purchaseForm.documents_received}
                onChange={(e) => setPurchaseForm({ ...purchaseForm, documents_received: e.target.value })}
              />
            </div>

            <div className="form-group" style={{ gridColumn: 'span 2' }}>
              <label className="form-label">Remarks / Inspection Notes</label>
              <textarea
                className="form-textarea"
                rows="2"
                value={purchaseForm.remarks}
                onChange={(e) => setPurchaseForm({ ...purchaseForm, remarks: e.target.value })}
              />
            </div>
          </div>

          <div style={{
            background: '#f8fafc',
            border: '1px solid #e2e8f0',
            borderRadius: '6px',
            padding: '12px 16px',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            fontSize: '0.84rem'
          }}>
            <span>Outstanding Balance Due to Seller:</span>
            <span style={{ fontWeight: 800, color: '#dc2626', fontSize: '1rem' }}>
              ₹{Math.max(0, Number(purchaseForm.purchase_cost || 0) - Number(purchaseForm.amount_paid || 0)).toLocaleString('en-IN')}
            </span>
          </div>

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px' }}>
            <button type="button" onClick={() => setIsPurchaseModalOpen(false)} className="flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-white border border-slate-200 text-slate-700 font-bold text-sm shadow-sm hover:bg-slate-50 w-full sm:w-auto transition-all">
              Cancel
            </button>
            <button type="submit" className="flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-blue-600 text-white font-bold text-sm shadow-md hover:bg-blue-700 w-full sm:w-auto transition-all" style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
              <CheckCircle2 size={16} />
              <span>Confirm Vehicle Purchase & Add to Fleet</span>
            </button>
          </div>
        </form>
      </Modal>

      {/* Customer Trade-in Modal */}
      <Modal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title={selectedTrade ? 'Edit Trade-In File' : 'New Customer Vehicle Trade-In'}
        subtitle="Evaluate old vehicle for showroom exchange offset against booking"
        maxWidth="680px"
      >
        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '14px' }}>
            <div className="form-group">
              <label className="form-label">Customer Name *</label>
              <input
                type="text"
                className="form-input"
                value={formData.customerName}
                onChange={(e) => setFormData({ ...formData, customerName: e.target.value })}
                required
              />
            </div>
            <div className="form-group">
              <label className="form-label">Phone Number *</label>
              <input
                type="tel"
                className="form-input"
                value={formData.customerPhone}
                onChange={(e) => setFormData({ ...formData, customerPhone: e.target.value })}
                required
              />
            </div>
            <div className="form-group">
              <label className="form-label">Old Car Brand *</label>
              <input
                type="text"
                className="form-input"
                value={formData.oldBrand}
                onChange={(e) => setFormData({ ...formData, oldBrand: e.target.value })}
                required
              />
            </div>
            <div className="form-group">
              <label className="form-label">Old Car Model *</label>
              <input
                type="text"
                className="form-input"
                value={formData.oldModel}
                onChange={(e) => setFormData({ ...formData, oldModel: e.target.value })}
                required
              />
            </div>
            <div className="form-group">
              <label className="form-label">Manufacturing Year</label>
              <input
                type="number"
                className="form-input"
                value={formData.oldYear}
                onChange={(e) => setFormData({ ...formData, oldYear: Number(e.target.value) })}
                required
              />
            </div>
            <div className="form-group">
              <label className="form-label">Registration Number</label>
              <input
                type="text"
                className="form-input"
                value={formData.registrationNo}
                onChange={(e) => setFormData({ ...formData, registrationNo: e.target.value.toUpperCase() })}
                required
              />
            </div>
            <div className="form-group">
              <label className="form-label">Approved Adjustment Offset (₹)</label>
              <input
                type="number"
                className="form-input"
                value={formData.approvedAdjustmentAmount}
                onChange={(e) => setFormData({ ...formData, approvedAdjustmentAmount: Number(e.target.value) })}
                required
              />
            </div>
            <div className="form-group">
              <label className="form-label">Exchange Status</label>
              <select
                className="form-select"
                value={formData.status}
                onChange={(e) => setFormData({ ...formData, status: e.target.value })}
              >
                <option value="Evaluated">Evaluated</option>
                <option value="Approved">Approved by Manager</option>
                <option value="Adjusted">Adjusted Against Sale</option>
                <option value="Rejected">Rejected</option>
              </select>
            </div>
          </div>

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', marginTop: '10px' }}>
            <button type="button" onClick={() => setIsModalOpen(false)} className="flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-white border border-slate-200 text-slate-700 font-bold text-sm shadow-sm hover:bg-slate-50 w-full sm:w-auto transition-all">
              Cancel
            </button>
            <button type="submit" className="flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-blue-600 text-white font-bold text-sm shadow-md hover:bg-blue-700 w-full sm:w-auto transition-all">
              <span>{selectedTrade ? 'Update Trade-In' : 'Save Trade-In'}</span>
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
