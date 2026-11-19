import React, { useState, useEffect } from 'react';
import Modal from '../Modal';
import { CheckCircle2, AlertCircle, Wrench, ShieldAlert, ArrowUpRight, TrendingUp, TrendingDown, DollarSign } from 'lucide-react';
import { api } from '../../api';

export default function SaleModal({
  isOpen,
  onClose,
  onSave,
  vehicles = [],
  customers = [],
  staff = [],
  settings = {},
  preselectedVehicle
}) {
  const availableVehicles = vehicles.filter(v => {
    const st = (v.status || '').toLowerCase();
    const lc = (v.lifecycle_stage || '').toLowerCase();
    const qty = Number(v.stock ?? v.stock_quantity ?? 1);
    return st !== 'sold' && lc !== 'sold' && qty > 0;
  });

  const [entryMode, setEntryMode] = useState('inventory'); // 'inventory' | 'manual'
  const [selectedVehicleId, setSelectedVehicleId] = useState('');
  const [manualVehicleName, setManualVehicleName] = useState('');
  const [manualRegNo, setManualRegNo] = useState('');
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [basePrice, setBasePrice] = useState(0);
  const [discount, setDiscount] = useState(0);
  const [taxRate, setTaxRate] = useState(Number(settings.defaultTaxRate || settings.tax_rate || 18));
  const [amountReceived, setAmountReceived] = useState(0);
  const [paymentMethod, setPaymentMethod] = useState('Cash');
  const [financeStatus, setFinanceStatus] = useState('Self-Funded');
  const [documentsHandover, setDocumentsHandover] = useState('RC Smart Card, Valid Insurance, Form 29/30, Delivery Challan, 2 Keys');
  const [salesAgent, setSalesAgent] = useState('Maa Durga Auto Admin');
  const [deliveryDate, setDeliveryDate] = useState(new Date().toISOString().split('T')[0]);
  const [formError, setFormError] = useState('');

  // Landed Cost State
  const [costing, setCosting] = useState({
    purchasePrice: 0,
    repairCost: 0,
    sparePartsCost: 0,
    labourCharges: 0,
    rtoExpenses: 0,
    otherExpenses: 0,
    totalInvestment: 0
  });
  const [loadingCosting, setLoadingCosting] = useState(false);

  // Fetch Landed Cost from original modules
  const fetchLandedCost = async (regNo) => {
    if (!regNo) return;
    try {
      setLoadingCosting(true);
      const res = await api.getVehicleLandedCost(regNo);
      if (res?.data) {
        setCosting({
          purchasePrice: res.data.purchasePrice || 0,
          repairCost: res.data.repairCost || 0,
          sparePartsCost: res.data.sparePartsCost || 0,
          labourCharges: res.data.labourCharges || 0,
          rtoExpenses: res.data.rtoExpenses || 0,
          otherExpenses: res.data.otherExpenses || 0,
          totalInvestment: res.data.totalInvestment || 0
        });
      }
    } catch (err) {
      console.warn('Could not fetch landed cost:', err);
    } finally {
      setLoadingCosting(false);
    }
  };

  useEffect(() => {
    if (!isOpen) return;
    setFormError('');
    setDiscount(0);
    const defaultTax = Number(settings.defaultTaxRate || settings.tax_rate || 18);
    setTaxRate(defaultTax);

    if (preselectedVehicle) {
      setEntryMode('inventory');
      const vId = preselectedVehicle.id || preselectedVehicle._id || preselectedVehicle.vehicleId;
      setSelectedVehicleId(vId);
      const pr = Number(preselectedVehicle.price || preselectedVehicle.sellingPrice || preselectedVehicle.selling_price || 0);
      setBasePrice(pr);
      const totalWithTax = +(pr + pr * (defaultTax / 100)).toFixed(2);
      setAmountReceived(totalWithTax);
      setCustomerName(preselectedVehicle.customerName || preselectedVehicle.customer_name || '');
      setCustomerPhone(preselectedVehicle.customerPhone || '');
      
      const reg = preselectedVehicle.registrationNumber || preselectedVehicle.registration_no;
      if (reg) fetchLandedCost(reg);
    } else if (availableVehicles.length > 0) {
      setEntryMode('inventory');
      const first = availableVehicles[0];
      const vId = first.id || first._id || first.vehicleId;
      setSelectedVehicleId(vId);
      const pr = Number(first.price || first.sellingPrice || first.selling_price || 0);
      setBasePrice(pr);
      const totalWithTax = +(pr + pr * (defaultTax / 100)).toFixed(2);
      setAmountReceived(totalWithTax);
      setCustomerName('');
      setCustomerPhone('');
      const reg = first.registrationNumber || first.registration_no;
      if (reg) fetchLandedCost(reg);
    } else {
      setEntryMode('manual');
      setSelectedVehicleId('');
      setManualVehicleName('');
      setManualRegNo('');
      setBasePrice(0);
      setAmountReceived(0);
      setCustomerName('');
      setCustomerPhone('');
      setCosting({
        purchasePrice: 0,
        repairCost: 0,
        sparePartsCost: 0,
        labourCharges: 0,
        rtoExpenses: 0,
        otherExpenses: 0,
        totalInvestment: 0
      });
    }

    if (staff.length > 0 && staff[0].name && !staff[0].name.includes('Julian')) {
      setSalesAgent(staff[0].name);
    } else {
      setSalesAgent('Rajesh Sharma (Sales Manager)');
    }
  }, [preselectedVehicle, vehicles.length, settings, isOpen]);

  const selectedVehicle = vehicles.find(item => 
    item.id === selectedVehicleId || item._id === selectedVehicleId || item.vehicleId === selectedVehicleId
  );

  const handleVehicleChange = (id) => {
    setSelectedVehicleId(id);
    const v = vehicles.find(item => 
      item.id === id || item._id === id || item.vehicleId === id
    );
    if (v) {
      const pr = Number(v.price || v.sellingPrice || v.selling_price || 0);
      setBasePrice(pr);
      const totalWithTax = +(pr + pr * (Number(taxRate || 0) / 100)).toFixed(2);
      setAmountReceived(totalWithTax);
      const reg = v.registrationNumber || v.registration_no;
      if (reg) fetchLandedCost(reg);
    }
  };

  const handleCustomerChange = (val) => {
    setCustomerName(val);
    const match = customers.find(c => (c.name || '').toLowerCase() === val.trim().toLowerCase());
    if (match && match.phone) {
      setCustomerPhone(match.phone);
    }
  };

  // Calculations
  const taxableAmount = Math.max(0, Number(basePrice || 0) - Number(discount || 0));
  const taxAmount = +(taxableAmount * (Number(taxRate || 0) / 100)).toFixed(2);
  const totalAmount = +(taxableAmount + taxAmount).toFixed(2);
  const dueAmount = Math.max(0, +(totalAmount - Number(amountReceived || 0)).toFixed(2));

  // Landed Cost & Net Profit / Loss Calculation
  const totalInvestment = costing.totalInvestment > 0 
    ? costing.totalInvestment 
    : (entryMode === 'inventory' ? Number(selectedVehicle?.totalCost || selectedVehicle?.purchaseCost || 0) : 0);

  const netProfitLoss = taxableAmount - totalInvestment;

  const handleSubmit = (e) => {
    e.preventDefault();
    setFormError('');

    if (entryMode === 'inventory' && !selectedVehicle) {
      setFormError('Please select an available vehicle from inventory or switch to Direct Entry.');
      return;
    }
    if (entryMode === 'manual' && !manualVehicleName.trim()) {
      setFormError('Please enter the vehicle brand and model name.');
      return;
    }
    if (!customerName.trim()) {
      setFormError('Please enter customer name.');
      return;
    }
    if (Number(basePrice) <= 0) {
      setFormError('Selling price must be greater than ₹0.');
      return;
    }

    const matchedCustomer = customers.find(c => (c.name || '').toLowerCase() === customerName.trim().toLowerCase());
    const regNo = entryMode === 'inventory' 
      ? (selectedVehicle.registrationNumber || selectedVehicle.registration_no || '')
      : manualRegNo.trim().toUpperCase();

    const salePayload = {
      vehicleId: entryMode === 'inventory' ? selectedVehicle.id : '',
      vehicleName: entryMode === 'inventory'
        ? `${selectedVehicle.brand || selectedVehicle.make} ${selectedVehicle.model}${selectedVehicle.year ? ` (${selectedVehicle.year})` : ''}`
        : manualVehicleName.trim(),
      registrationNumber: regNo,
      registrationNo: regNo,
      customerId: matchedCustomer ? (matchedCustomer.customerId || matchedCustomer.id) : '',
      customerName: customerName.trim(),
      customerPhone: customerPhone.trim(),
      
      // Landed Investment Breakdown
      purchasePrice: costing.purchasePrice,
      repairCost: costing.repairCost,
      sparePartsCost: costing.sparePartsCost,
      labourCharges: costing.labourCharges,
      rtoExpenses: costing.rtoExpenses,
      otherExpenses: costing.otherExpenses,
      totalInvestment,
      
      // Selling & Profit / Loss
      sellingPrice: Number(basePrice),
      totalAmount,
      discount: Number(discount || 0),
      taxRate: Number(taxRate || 0),
      taxAmount,
      netProfit: netProfitLoss,
      profit: netProfitLoss,
      
      // Payment & Handover
      paidAmount: Number(amountReceived || 0),
      downPayment: Number(amountReceived || 0),
      balanceDue: dueAmount,
      paymentMode: paymentMethod,
      financeType: financeStatus,
      documentsHandover,
      salesAgent,
      saleDate: new Date().toISOString().split('T')[0],
      deliveryDate
    };

    onSave(salePayload);
    onClose();
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Execute Vehicle Deal & Bill of Sale"
      subtitle="Complete vehicle handover agreement, compute total landed investment and actual net profit/loss"
      maxWidth="760px"
    >
      <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
        {formError && (
          <div style={{
            background: '#fef2f2',
            border: '1px solid #fecaca',
            borderRadius: '8px',
            padding: '10px 14px',
            color: '#991b1b',
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
            fontSize: '0.84rem',
            fontWeight: 500
          }}>
            <AlertCircle size={16} />
            <span>{formError}</span>
          </div>
        )}

        {/* Vehicle Source Switcher */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '8px', padding: '10px 12px', background: '#f6f6f4', borderRadius: '8px', border: '1px solid #e6e5e1' }}>
          <span style={{ fontSize: '0.8rem', fontWeight: 600, color: '#171716' }}>
            Vehicle Source ({availableVehicles.length} available in showroom)
          </span>
          <div style={{ display: 'flex', gap: '6px' }}>
            <button
              type="button"
              onClick={() => setEntryMode('inventory')}
              disabled={availableVehicles.length === 0}
              style={{
                padding: '5px 11px', borderRadius: '6px', fontSize: '0.76rem', fontWeight: 600, cursor: availableVehicles.length === 0 ? 'not-allowed' : 'pointer',
                border: '1px solid #d9d7d0',
                background: entryMode === 'inventory' ? '#171716' : '#ffffff',
                color: entryMode === 'inventory' ? '#ffffff' : '#52514d',
                opacity: availableVehicles.length === 0 ? 0.5 : 1
              }}
            >
              From Fleet Inventory
            </button>
            <button
              type="button"
              onClick={() => setEntryMode('manual')}
              style={{
                padding: '5px 11px', borderRadius: '6px', fontSize: '0.76rem', fontWeight: 600, cursor: 'pointer',
                border: '1px solid #d9d7d0',
                background: entryMode === 'manual' ? '#171716' : '#ffffff',
                color: entryMode === 'manual' ? '#ffffff' : '#52514d'
              }}
            >
              Direct Entry
            </button>
          </div>
        </div>

        {/* Landed Cost Breakdown Card */}
        {entryMode === 'inventory' && selectedVehicle && (
          <div style={{
            background: '#faf9f7',
            border: '1px solid #e6e5e1',
            borderRadius: '8px',
            padding: '12px 14px'
          }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
              <span style={{ fontSize: '0.75rem', fontWeight: 700, color: '#171716', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                Landed Investment Breakdown (Original Modules)
              </span>
              <span style={{ fontSize: '0.72rem', color: '#7a7872' }}>
                Reg: {selectedVehicle.registrationNumber || selectedVehicle.registration_no || 'N/A'}
              </span>
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)', gap: '8px', fontSize: '0.75rem', textAlign: 'center' }}>
              <div style={{ background: '#ffffff', padding: '6px', borderRadius: '6px', border: '1px solid #e6e5e1' }}>
                <span style={{ color: '#7a7872', display: 'block', fontSize: '0.65rem' }}>Purchase</span>
                <strong style={{ color: '#171716' }}>₹{costing.purchasePrice.toLocaleString('en-IN')}</strong>
              </div>
              <div style={{ background: '#ffffff', padding: '6px', borderRadius: '6px', border: '1px solid #e6e5e1' }}>
                <span style={{ color: '#7a7872', display: 'block', fontSize: '0.65rem' }}>Repairs & Spares</span>
                <strong style={{ color: '#171716' }}>₹{costing.repairCost.toLocaleString('en-IN')}</strong>
              </div>
              <div style={{ background: '#ffffff', padding: '6px', borderRadius: '6px', border: '1px solid #e6e5e1' }}>
                <span style={{ color: '#7a7872', display: 'block', fontSize: '0.65rem' }}>RTO Charges</span>
                <strong style={{ color: '#171716' }}>₹{costing.rtoExpenses.toLocaleString('en-IN')}</strong>
              </div>
              <div style={{ background: '#ffffff', padding: '6px', borderRadius: '6px', border: '1px solid #e6e5e1' }}>
                <span style={{ color: '#7a7872', display: 'block', fontSize: '0.65rem' }}>Other Expenses</span>
                <strong style={{ color: '#171716' }}>₹{costing.otherExpenses.toLocaleString('en-IN')}</strong>
              </div>
              <div style={{ background: '#f5f4ef', padding: '6px', borderRadius: '6px', border: '1px solid #d9d7d0' }}>
                <span style={{ color: '#171716', display: 'block', fontSize: '0.65rem', fontWeight: 700 }}>Total Investment</span>
                <strong style={{ color: '#c81e1e', fontSize: '0.85rem' }}>₹{totalInvestment.toLocaleString('en-IN')}</strong>
              </div>
            </div>
          </div>
        )}

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '14px' }}>
          {entryMode === 'inventory' ? (
            <div className="form-group" style={{ gridColumn: 'span 2' }}>
              <label className="form-label">Select Vehicle from Inventory *</label>
              <select
                className="form-select"
                value={selectedVehicleId}
                onChange={(e) => handleVehicleChange(e.target.value)}
                required
              >
                {availableVehicles.length === 0 ? (
                  <option value="" disabled>⚠️ No vehicles currently in stock. Switch to "Direct / Walk-in Deal" mode above.</option>
                ) : (
                  availableVehicles.map(v => (
                    <option key={v.id || v._id || v.vehicleId} value={v.id || v._id || v.vehicleId}>
                      {v.brand || v.make} {v.model} {v.variant || ''} ({v.year || ''}) — Reg: {v.registrationNumber || v.registration_no || 'Unreg'} — Listed: ₹{(v.price || v.sellingPrice || 0).toLocaleString('en-IN')}
                    </option>
                  ))
                )}
              </select>
            </div>
          ) : (
            <>
              <div className="form-group">
                <label className="form-label">Vehicle Brand & Model *</label>
                <input
                  type="text"
                  className="form-input"
                  placeholder="e.g. Maruti Suzuki Swift Dzire VXI"
                  value={manualVehicleName}
                  onChange={(e) => setManualVehicleName(e.target.value)}
                  required
                />
              </div>
              <div className="form-group">
                <label className="form-label">Registration Number</label>
                <input
                  type="text"
                  className="form-input"
                  placeholder="e.g. CG-04-MB-1234"
                  value={manualRegNo}
                  onChange={(e) => {
                    setManualRegNo(e.target.value);
                    if (e.target.value.length > 5) fetchLandedCost(e.target.value);
                  }}
                />
              </div>
            </>
          )}

          <div className="form-group">
            <label className="form-label">Purchaser / Customer Name *</label>
            <input
              type="text"
              className="form-input"
              list="customer-suggestions"
              placeholder="Select or enter customer name"
              value={customerName}
              onChange={(e) => handleCustomerChange(e.target.value)}
              required
            />
            <datalist id="customer-suggestions">
              {customers.map((c, i) => (
                <option key={i} value={c.name} />
              ))}
            </datalist>
          </div>

          <div className="form-group">
            <label className="form-label">Customer Mobile</label>
            <input
              type="text"
              className="form-input"
              placeholder="10-digit mobile number"
              value={customerPhone}
              onChange={(e) => setCustomerPhone(e.target.value)}
            />
          </div>

          <div className="form-group">
            <label className="form-label">Selling Listed Price (₹) *</label>
            <input
              type="number"
              className="form-input"
              min="1"
              value={basePrice}
              onChange={(e) => setBasePrice(Number(e.target.value))}
              required
            />
          </div>

          <div className="form-group">
            <label className="form-label">Showroom Discount (₹)</label>
            <input
              type="number"
              className="form-input"
              min="0"
              value={discount}
              onChange={(e) => setDiscount(Number(e.target.value))}
            />
          </div>

          <div className="form-group">
            <label className="form-label">Amount Received / Down Payment (₹) *</label>
            <input
              type="number"
              className="form-input"
              min="0"
              max={totalAmount}
              value={amountReceived}
              onChange={(e) => setAmountReceived(Number(e.target.value))}
              required
            />
          </div>

          <div className="form-group">
            <label className="form-label">Payment Mode</label>
            <select
              className="form-select"
              value={paymentMethod}
              onChange={(e) => setPaymentMethod(e.target.value)}
            >
              <option value="Cash">Cash (Showroom Desk)</option>
              <option value="UPI">UPI / QR Transfer</option>
              <option value="Bank Transfer">Bank Transfer (NEFT / RTGS)</option>
              <option value="Cheque">Cheque</option>
            </select>
          </div>

          <div className="form-group">
            <label className="form-label">Financing Status</label>
            <select
              className="form-select"
              value={financeStatus}
              onChange={(e) => setFinanceStatus(e.target.value)}
            >
              <option value="Self-Funded">Self-Funded (Direct Settlement)</option>
              <option value="In-House Finance">Maa Durga In-House Finance</option>
              <option value="Bank Finance">Bank / External Finance</option>
            </select>
          </div>

          <div className="form-group">
            <label className="form-label">Handover / Delivery Date</label>
            <input
              type="date"
              className="form-input"
              value={deliveryDate}
              onChange={(e) => setDeliveryDate(e.target.value)}
              required
            />
          </div>

          <div className="form-group">
            <label className="form-label">Assigned Sales Executive</label>
            <select
              className="form-select"
              value={salesAgent}
              onChange={(e) => setSalesAgent(e.target.value)}
            >
              <option value="Rajesh Sharma (Sales Manager)">Rajesh Sharma (Sales Manager)</option>
              <option value="Amit Verma (Senior Advisor)">Amit Verma (Senior Advisor)</option>
              <option value="Vikram Sahu (Client Executive)">Vikram Sahu (Client Executive)</option>
              <option value="Maa Durga Auto Admin">Maa Durga Auto Admin</option>
              {staff.filter(s => s.name && !s.name.includes('Julian')).map(s => (
                <option key={s.id || s.staffId || s._id} value={`${s.name} (${s.role || 'Staff'})`}>
                  {s.name} ({s.role || 'Sales'})
                </option>
              ))}
            </select>
          </div>

          <div className="form-group" style={{ gridColumn: 'span 2' }}>
            <label className="form-label">Documents &amp; Items Handover Checklist</label>
            <input
              type="text"
              className="form-input"
              value={documentsHandover}
              onChange={(e) => setDocumentsHandover(e.target.value)}
            />
          </div>
        </div>

        {/* Financial Result Summary: Total Investment vs Selling Price vs Profit/Loss */}
        <div style={{
          background: '#faf9f7',
          border: '1px solid #e6e5e1',
          borderRadius: '8px',
          padding: '14px 16px',
          display: 'grid',
          gridTemplateColumns: 'repeat(4, 1fr)',
          gap: '10px',
          textAlign: 'center',
          fontVariantNumeric: 'tabular-nums'
        }}>
          <div>
            <div style={{ fontSize: '0.72rem', color: '#7a7872' }}>Vehicle Landed Cost</div>
            <div style={{ fontSize: '1.02rem', fontWeight: 700, color: '#171716', marginTop: '2px' }}>
              ₹{totalInvestment.toLocaleString('en-IN')}
            </div>
          </div>
          <div>
            <div style={{ fontSize: '0.72rem', color: '#7a7872' }}>Final Sale Price</div>
            <div style={{ fontSize: '1.02rem', fontWeight: 700, color: '#171716', marginTop: '2px' }}>
              ₹{taxableAmount.toLocaleString('en-IN')}
            </div>
          </div>
          <div>
            <div style={{ fontSize: '0.72rem', color: '#7a7872' }}>Actual Deal Profit</div>
            <div style={{ 
              fontSize: '1.05rem', 
              fontWeight: 800, 
              color: netProfitLoss >= 0 ? '#166534' : '#b91c1c', 
              marginTop: '2px' 
            }}>
              {netProfitLoss >= 0 ? `+₹${netProfitLoss.toLocaleString('en-IN')}` : `-₹${Math.abs(netProfitLoss).toLocaleString('en-IN')}`}
            </div>
          </div>
          <div>
            <div style={{ fontSize: '0.72rem', color: '#7a7872' }}>Customer Balance Due</div>
            <div style={{ fontSize: '1.02rem', fontWeight: 700, color: dueAmount > 0 ? '#b91c1c' : '#166534', marginTop: '2px' }}>
              ₹{dueAmount.toLocaleString('en-IN')}
            </div>
          </div>
        </div>

        {/* Sticky Action Footer */}
        <div style={{
          position: 'sticky',
          bottom: '-20px',
          background: '#ffffff',
          padding: '12px 0 6px',
          marginTop: '6px',
          borderTop: '1px solid #f0efe9',
          display: 'flex',
          justifyContent: 'flex-end',
          gap: '10px',
          zIndex: 10
        }}>
          <button type="button" onClick={onClose} className="btn btn-secondary">
            Cancel
          </button>
          <button
            type="submit"
            style={{
              display: 'inline-flex', alignItems: 'center', gap: '8px',
              padding: '10px 22px', borderRadius: '8px', border: 'none',
              background: '#171716', color: '#ffffff', fontWeight: 600, fontSize: '0.88rem', cursor: 'pointer'
            }}
          >
            <CheckCircle2 size={16} />
            <span>Execute Sale &amp; Mark Vehicle Sold</span>
          </button>
        </div>
      </form>
    </Modal>
  );
}
