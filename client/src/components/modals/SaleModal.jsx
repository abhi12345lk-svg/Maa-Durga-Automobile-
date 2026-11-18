import React, { useState, useEffect } from 'react';
import Modal from '../Modal';
import { CheckCircle2, AlertCircle } from 'lucide-react';
import { calculateActualProfit } from '../../utils/costingCalculator';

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
  const availableVehicles = vehicles.filter(
    v => v.status !== 'Sold' && v.lifecycle_stage !== 'SOLD' && Number(v.stock ?? v.stock_quantity ?? 1) > 0
  );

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
  const [documentsHandover, setDocumentsHandover] = useState('Tax Invoice, Insurance Copy, Form 21/22, Delivery Challan, 2 Keys');
  const [salesAgent, setSalesAgent] = useState('Maa Durga Auto Admin');
  const [deliveryDate, setDeliveryDate] = useState(new Date().toISOString().split('T')[0]);
  const [formError, setFormError] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    setFormError('');
    setDiscount(0);
    const defaultTax = Number(settings.defaultTaxRate || settings.tax_rate || 18);
    setTaxRate(defaultTax);

    if (preselectedVehicle) {
      setEntryMode('inventory');
      setSelectedVehicleId(preselectedVehicle.id || preselectedVehicle.vehicleId);
      const pr = Number(preselectedVehicle.price || preselectedVehicle.sellingPrice || preselectedVehicle.selling_price || 0);
      setBasePrice(pr);
      const totalWithTax = +(pr + pr * (defaultTax / 100)).toFixed(2);
      setAmountReceived(totalWithTax);
      setCustomerName(preselectedVehicle.customerName || preselectedVehicle.customer_name || '');
      setCustomerPhone(preselectedVehicle.customerPhone || '');
    } else if (availableVehicles.length > 0) {
      setEntryMode('inventory');
      const first = availableVehicles[0];
      setSelectedVehicleId(first.id);
      const pr = Number(first.price || first.sellingPrice || first.selling_price || 0);
      setBasePrice(pr);
      const totalWithTax = +(pr + pr * (defaultTax / 100)).toFixed(2);
      setAmountReceived(totalWithTax);
      setCustomerName('');
      setCustomerPhone('');
    } else {
      // No stock in inventory yet: automatically allow clean manual vehicle billing
      setEntryMode('manual');
      setSelectedVehicleId('');
      setManualVehicleName('');
      setManualRegNo('');
      setBasePrice(0);
      setAmountReceived(0);
      setCustomerName('');
      setCustomerPhone('');
    }

    if (staff.length > 0) {
      setSalesAgent(staff[0].name || 'Maa Durga Auto Admin');
    } else {
      setSalesAgent('Maa Durga Auto Admin');
    }
  }, [preselectedVehicle, vehicles.length, settings, isOpen]);

  const selectedVehicle = vehicles.find(item => item.id === selectedVehicleId);

  const handleVehicleChange = (id) => {
    setSelectedVehicleId(id);
    const v = vehicles.find(item => item.id === id);
    if (v) {
      const pr = Number(v.price || v.sellingPrice || v.selling_price || 0);
      setBasePrice(pr);
      const totalWithTax = +(pr + pr * (Number(taxRate || 0) / 100)).toFixed(2);
      setAmountReceived(totalWithTax);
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

  const vehicleLandedCost = entryMode === 'inventory'
    ? Number(selectedVehicle?.totalCost || selectedVehicle?.total_cost || selectedVehicle?.purchaseCost || selectedVehicle?.purchase_price || 0)
    : 0;
  const calculatedProfit = vehicleLandedCost > 0 ? calculateActualProfit(totalAmount, vehicleLandedCost) : 0;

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

    const salePayload = {
      vehicleId: entryMode === 'inventory' ? selectedVehicle.id : '',
      vehicleName: entryMode === 'inventory'
        ? `${selectedVehicle.brand || selectedVehicle.make} ${selectedVehicle.model}${selectedVehicle.year ? ` (${selectedVehicle.year})` : ''}`
        : manualVehicleName.trim(),
      vin: entryMode === 'inventory' ? (selectedVehicle.vin || '') : '',
      registrationNo: entryMode === 'inventory'
        ? (selectedVehicle.registrationNumber || selectedVehicle.registration_no || '')
        : manualRegNo.trim().toUpperCase(),
      customerId: matchedCustomer ? matchedCustomer.id : '',
      customerName: customerName.trim(),
      customerPhone: customerPhone.trim(),
      sellingPrice: Number(basePrice),
      discount: Number(discount || 0),
      taxRate: Number(taxRate || 0),
      taxAmount,
      totalAmount,
      paidAmount: Number(amountReceived || 0),
      balanceDue: dueAmount,
      paymentMode: paymentMethod,
      financeType: financeStatus,
      documentsHandover,
      totalCost: vehicleLandedCost,
      profit: calculatedProfit,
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
      title="New Vehicle Sale & GST Invoice"
      subtitle="Record vehicle sale, GST calculation, payment received, and automatic stock update"
      maxWidth="720px"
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
            Vehicle Source ({availableVehicles.length} in stock)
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
              From Inventory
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
                <option value="">-- Choose available vehicle --</option>
                {availableVehicles.map(v => (
                  <option key={v.id} value={v.id}>
                    {v.brand || v.make} {v.model} {v.year ? `(${v.year})` : ''} · {v.registrationNumber || v.registration_no || 'New'} · Stock: {v.stock ?? 1} · ₹{Number(v.price || v.sellingPrice || 0).toLocaleString('en-IN')}
                  </option>
                ))}
              </select>
            </div>
          ) : (
            <>
              <div className="form-group">
                <label className="form-label">Vehicle Make &amp; Model *</label>
                <input
                  type="text"
                  placeholder="e.g. Hero Splendor+ XTEC / Honda Activa 6G"
                  className="form-input"
                  value={manualVehicleName}
                  onChange={(e) => setManualVehicleName(e.target.value)}
                  required
                />
              </div>
              <div className="form-group">
                <label className="form-label">Registration / Chassis No.</label>
                <input
                  type="text"
                  placeholder="e.g. CG-04-AB-1234"
                  className="form-input"
                  value={manualRegNo}
                  onChange={(e) => setManualRegNo(e.target.value)}
                />
              </div>
            </>
          )}

          {/* Customer Name & Phone */}
          <div className="form-group">
            <label className="form-label">Customer Name *</label>
            <input
              type="text"
              list="customer-datalist"
              placeholder="Select existing or enter new customer"
              className="form-input"
              value={customerName}
              onChange={(e) => handleCustomerChange(e.target.value)}
              required
            />
            <datalist id="customer-datalist">
              {customers.map(c => (
                <option key={c.id} value={c.name} />
              ))}
            </datalist>
          </div>

          <div className="form-group">
            <label className="form-label">Customer Mobile Number</label>
            <input
              type="tel"
              placeholder="e.g. +91 98261 00000"
              className="form-input"
              value={customerPhone}
              onChange={(e) => setCustomerPhone(e.target.value)}
            />
          </div>

          {/* Pricing & GST */}
          <div className="form-group">
            <label className="form-label">Ex-Showroom / Base Price (₹) *</label>
            <input
              type="number"
              min="0"
              className="form-input"
              value={basePrice}
              onChange={(e) => setBasePrice(Number(e.target.value))}
              required
            />
          </div>

          <div className="form-group">
            <label className="form-label">Discount / Concession (₹)</label>
            <input
              type="number"
              min="0"
              className="form-input"
              value={discount}
              onChange={(e) => setDiscount(Number(e.target.value))}
            />
          </div>

          <div className="form-group">
            <label className="form-label">GST Rate (%)</label>
            <select
              className="form-select"
              value={taxRate}
              onChange={(e) => setTaxRate(Number(e.target.value))}
            >
              <option value={0}>0% (Tax Exempt / Used Margin)</option>
              <option value={5}>5% GST (Electric Vehicles)</option>
              <option value={18}>18% GST (Standard)</option>
              <option value={28}>28% GST (Automobiles)</option>
            </select>
          </div>

          <div className="form-group">
            <label className="form-label">Amount Received Today (₹) *</label>
            <input
              type="number"
              min="0"
              className="form-input"
              value={amountReceived}
              onChange={(e) => setAmountReceived(Number(e.target.value))}
              required
            />
          </div>

          {/* Payment & Finance */}
          <div className="form-group">
            <label className="form-label">Payment Mode</label>
            <select
              className="form-select"
              value={paymentMethod}
              onChange={(e) => setPaymentMethod(e.target.value)}
            >
              <option value="Cash">Cash</option>
              <option value="UPI">UPI / QR</option>
              <option value="Bank Transfer / RTGS">Bank Transfer / RTGS / NEFT</option>
              <option value="Finance Disbursal">Finance Disbursal</option>
              <option value="Card">Debit / Credit Card</option>
              <option value="Cheque">Cheque / DD</option>
            </select>
          </div>

          <div className="form-group">
            <label className="form-label">Financing Type</label>
            <select
              className="form-select"
              value={financeStatus}
              onChange={(e) => setFinanceStatus(e.target.value)}
            >
              <option value="Self-Funded">Cash / Self-Funded</option>
              <option value="In-House Paper Finance">In-House Paper Finance</option>
              <option value="Bank / NBFC Loan">Bank / NBFC Auto Loan</option>
            </select>
          </div>

          <div className="form-group">
            <label className="form-label">Handled By</label>
            <select
              className="form-select"
              value={salesAgent}
              onChange={(e) => setSalesAgent(e.target.value)}
            >
              <option value="Maa Durga Auto Admin">Maa Durga Auto Admin</option>
              {staff.map(s => (
                <option key={s.id || s._id} value={s.name}>
                  {s.name}{s.role ? ` (${s.role})` : ''}
                </option>
              ))}
            </select>
          </div>

          <div className="form-group">
            <label className="form-label">Delivery Date</label>
            <input
              type="date"
              className="form-input"
              value={deliveryDate}
              onChange={(e) => setDeliveryDate(e.target.value)}
              required
            />
          </div>

          <div className="form-group" style={{ gridColumn: 'span 2' }}>
            <label className="form-label">Documents Handover Notes</label>
            <input
              type="text"
              className="form-input"
              value={documentsHandover}
              onChange={(e) => setDocumentsHandover(e.target.value)}
            />
          </div>
        </div>

        {/* Clean Live Billing Summary */}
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
            <div style={{ fontSize: '0.72rem', color: '#7a7872' }}>GST ({taxRate}%)</div>
            <div style={{ fontSize: '0.96rem', fontWeight: 600, color: '#171716', marginTop: '2px' }}>
              ₹{taxAmount.toLocaleString('en-IN')}
            </div>
          </div>
          <div>
            <div style={{ fontSize: '0.72rem', color: '#7a7872' }}>Final Invoice Total</div>
            <div style={{ fontSize: '1.02rem', fontWeight: 700, color: '#171716', marginTop: '2px' }}>
              ₹{totalAmount.toLocaleString('en-IN')}
            </div>
          </div>
          <div>
            <div style={{ fontSize: '0.72rem', color: '#7a7872' }}>Received Today</div>
            <div style={{ fontSize: '0.96rem', fontWeight: 600, color: '#166534', marginTop: '2px' }}>
              ₹{Number(amountReceived || 0).toLocaleString('en-IN')}
            </div>
          </div>
          <div>
            <div style={{ fontSize: '0.72rem', color: '#7a7872' }}>Balance Due</div>
            <div style={{ fontSize: '1.02rem', fontWeight: 700, color: dueAmount > 0 ? '#b91c1c' : '#166534', marginTop: '2px' }}>
              ₹{dueAmount.toLocaleString('en-IN')}
            </div>
          </div>
        </div>

        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', marginTop: '4px' }}>
          <button type="button" onClick={onClose} className="btn btn-secondary">
            Cancel
          </button>
          <button
            type="submit"
            style={{
              display: 'inline-flex', alignItems: 'center', gap: '8px',
              padding: '9px 18px', borderRadius: '8px', border: 'none',
              background: '#171716', color: '#ffffff', fontWeight: 600, fontSize: '0.86rem', cursor: 'pointer'
            }}
          >
            <CheckCircle2 size={16} />
            <span>Save Sale &amp; Generate Invoice</span>
          </button>
        </div>
      </form>
    </Modal>
  );
}
