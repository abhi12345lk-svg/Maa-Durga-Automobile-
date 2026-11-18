import React, { useState, useEffect, useMemo } from 'react';
import Modal from '../Modal';
import { DollarSign, CheckCircle2, ShieldCheck, AlertCircle, FileCheck, Calculator } from 'lucide-react';
import { calculateActualProfit } from '../../utils/costingCalculator';

export default function SaleModal({ 
  isOpen, 
  onClose, 
  onSave, 
  vehicles = [], 
  customers = [], 
  settings = {},
  preselectedVehicle 
}) {
  const [selectedVehicleId, setSelectedVehicleId] = useState('');
  const [customerName, setCustomerName] = useState('');
  const [basePrice, setBasePrice] = useState(0);
  const [discount, setDiscount] = useState(0);
  const [taxRate, setTaxRate] = useState(Number(settings.tax_rate || settings.defaultTaxRate || 18.0));
  const [amountReceived, setAmountReceived] = useState(0);
  const [paymentMethod, setPaymentMethod] = useState('Net Banking / RTGS');
  const [financeStatus, setFinanceStatus] = useState('Self-Funded');
  const [documentsHandover, setDocumentsHandover] = useState('RC Smart Card, Valid Insurance, Form 29/30, Delivery Challan, 2 Keys');
  const [salesAgent, setSalesAgent] = useState('Julian Vance');
  const [deliveryDate, setDeliveryDate] = useState(
    new Date(Date.now() + 5 * 24 * 60 * 60 * 1000).toISOString().split('T')[0]
  );

  useEffect(() => {
    if (preselectedVehicle) {
      setSelectedVehicleId(preselectedVehicle.id || preselectedVehicle.vehicleId);
      const pr = Number(preselectedVehicle.price || preselectedVehicle.selling_price || preselectedVehicle.ex_showroom_price || 0);
      setBasePrice(pr);
      setAmountReceived(pr);
      if (preselectedVehicle.customerName || preselectedVehicle.customer_name) {
        setCustomerName(preselectedVehicle.customerName || preselectedVehicle.customer_name);
      }
    } else if (vehicles.length > 0) {
      const avail = vehicles.find(v => v.status === 'Available' || v.lifecycle_stage === 'READY_FOR_SALE') || vehicles[0];
      setSelectedVehicleId(avail.id);
      const pr = Number(avail.price || avail.selling_price || avail.ex_showroom_price || 0);
      setBasePrice(pr);
      setAmountReceived(pr);
    }
    if (settings.tax_rate || settings.defaultTaxRate) {
      setTaxRate(Number(settings.tax_rate || settings.defaultTaxRate));
    }
  }, [preselectedVehicle, vehicles, settings, isOpen]);

  const selectedVehicle = vehicles.find(item => item.id === selectedVehicleId);
  const isVehicleSold = selectedVehicle?.status === 'Sold' || selectedVehicle?.lifecycle_stage === 'SOLD';
  const isVehicleUnavailable = selectedVehicle && selectedVehicle.status !== 'Available' && selectedVehicle.lifecycle_stage !== 'READY_FOR_SALE';

  const handleVehicleChange = (id) => {
    setSelectedVehicleId(id);
    const v = vehicles.find(item => item.id === id);
    if (v) {
      const pr = Number(v.price || v.selling_price || v.ex_showroom_price || 0);
      setBasePrice(pr);
      setAmountReceived(pr);
    }
  };

  // Calculations
  const taxableAmount = Math.max(0, basePrice - Number(discount || 0));
  const taxAmount = +(taxableAmount * (Number(taxRate || 18) / 100)).toFixed(2);
  const totalAmount = +(taxableAmount + taxAmount).toFixed(2);
  const dueAmount = Math.max(0, +(totalAmount - Number(amountReceived || 0)).toFixed(2));

  // Landed Cost & Profit calculation
  const vehicleLandedCost = Number(selectedVehicle?.total_cost || selectedVehicle?.purchase_price || (basePrice * 0.82));
  const calculatedProfit = calculateActualProfit(totalAmount, vehicleLandedCost);

  const handleSubmit = (e) => {
    e.preventDefault();
    if (isVehicleSold || isVehicleUnavailable) {
      alert(`Cannot sell vehicle: Current status is '${selectedVehicle?.status || selectedVehicle?.lifecycle_stage}'. Only Available vehicles can be sold.`);
      return;
    }

    const matchedCustomer = customers.find(c => c.name.toLowerCase() === customerName.trim().toLowerCase());

    const salePayload = {
      quotation_id: preselectedVehicle?.quotationId || preselectedVehicle?.quotation_id || null,
      vehicle_id: selectedVehicleId,
      vehicleId: selectedVehicleId,
      vehicleName: selectedVehicle ? `${selectedVehicle.brand} ${selectedVehicle.model} (${selectedVehicle.year})` : 'Vehicle',
      vin: selectedVehicle ? selectedVehicle.vin : 'VIN-TBD',
      registration_no: selectedVehicle?.registration_no || selectedVehicle?.vin?.slice(0, 10),
      customer_id: matchedCustomer ? matchedCustomer.id : null,
      customerId: matchedCustomer ? matchedCustomer.id : null,
      customer_name: customerName,
      customerName: customerName,
      base_price: basePrice,
      basePrice,
      selling_price: basePrice,
      discount: Number(discount || 0),
      tax_rate: Number(taxRate),
      taxRate: Number(taxRate),
      taxAmount,
      total_amount: totalAmount,
      totalAmount,
      final_price: totalAmount,
      amount_received: Number(amountReceived || 0),
      amountReceived: Number(amountReceived || 0),
      due: dueAmount,
      balanceDue: dueAmount,
      payment_method: paymentMethod,
      paymentMethod,
      finance_status: financeStatus,
      financeStatus,
      documents_handover: documentsHandover,
      documentsHandover,
      total_cost: vehicleLandedCost,
      profit: calculatedProfit,
      salesAgent,
      booking_date: new Date().toISOString().split('T')[0],
      expected_delivery_date: deliveryDate,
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
      subtitle="Complete handover agreement, record down payment, calculate dealer profit, and mark vehicle SOLD"
      maxWidth="740px"
    >
      <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
        {isVehicleSold && (
          <div style={{
            background: '#fef2f2',
            border: '1px solid #fecaca',
            borderRadius: '6px',
            padding: '12px 16px',
            color: '#dc2626',
            display: 'flex',
            alignItems: 'center',
            gap: '10px',
            fontSize: '0.85rem'
          }}>
            <AlertCircle size={18} />
            <div>
              <strong>Vehicle is already SOLD!</strong> This vehicle has already been sold and cannot be resold.
            </div>
          </div>
        )}

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '14px' }}>
          {/* Vehicle Selector */}
          <div className="form-group" style={{ gridColumn: 'span 2' }}>
            <label className="form-label">Select Vehicle from Inventory *</label>
            <select
              className="form-select"
              value={selectedVehicleId}
              onChange={(e) => handleVehicleChange(e.target.value)}
              required
            >
              {vehicles.map(v => (
                <option key={v.id} value={v.id} disabled={v.status === 'Sold' || v.lifecycle_stage === 'SOLD'}>
                  {v.brand} {v.model} ({v.year}) [{v.registration_no || v.vin}] - ₹{Number(v.price || v.selling_price).toLocaleString('en-IN')} [{v.lifecycle_stage || v.status}]
                </option>
              ))}
            </select>
          </div>

          {/* Customer Input */}
          <div className="form-group">
            <label className="form-label">Purchaser / Customer Name *</label>
            <input
              type="text"
              list="customer-datalist"
              placeholder="Select or enter customer name"
              className="form-input"
              value={customerName}
              onChange={(e) => setCustomerName(e.target.value)}
              required
            />
            <datalist id="customer-datalist">
              {customers.map(c => (
                <option key={c.id} value={c.name} />
              ))}
            </datalist>
          </div>

          {/* Sales Advisor */}
          <div className="form-group">
            <label className="form-label">Assigned Sales Executive</label>
            <select
              className="form-select"
              value={salesAgent}
              onChange={(e) => setSalesAgent(e.target.value)}
            >
              <option value="Julian Vance">Julian Vance (Senior Client Advisor)</option>
              <option value="Alex Rivera">Alex Rivera (Key Account Executive)</option>
              <option value="Marcus Vance">Marcus Vance (Showroom Director)</option>
            </select>
          </div>

          {/* Base Price */}
          <div className="form-group">
            <label className="form-label">Selling Listed Price (₹ INR) *</label>
            <input
              type="number"
              className="form-input"
              value={basePrice}
              onChange={(e) => setBasePrice(Number(e.target.value))}
              required
            />
          </div>

          {/* Executive Incentive / Discount */}
          <div className="form-group">
            <label className="form-label">Showroom Discount / Concession (₹)</label>
            <input
              type="number"
              className="form-input"
              value={discount}
              onChange={(e) => setDiscount(Number(e.target.value))}
            />
          </div>

          {/* Amount Received Today */}
          <div className="form-group">
            <label className="form-label">Amount Received / Down Payment (₹) *</label>
            <input
              type="number"
              className="form-input"
              value={amountReceived}
              onChange={(e) => setAmountReceived(Number(e.target.value))}
              required
            />
          </div>

          {/* Payment Method */}
          <div className="form-group">
            <label className="form-label">Payment Mode</label>
            <select
              className="form-select"
              value={paymentMethod}
              onChange={(e) => setPaymentMethod(e.target.value)}
            >
              <option value="Net Banking / RTGS">Net Banking / RTGS Online Transfer</option>
              <option value="Bank Auto Loan Disbursal">Bank Auto Loan Disbursal</option>
              <option value="In-House Paper Finance">In-House Paper Finance</option>
              <option value="UPI / Card">UPI / Debit / Credit Card</option>
              <option value="Cheque / DD">Bank Demand Draft / Cheque</option>
              <option value="Cash">Cash at Dealership Cashier</option>
            </select>
          </div>

          {/* Finance Status */}
          <div className="form-group">
            <label className="form-label">Financing Status</label>
            <select
              className="form-select"
              value={financeStatus}
              onChange={(e) => setFinanceStatus(e.target.value)}
            >
              <option value="Self-Funded">Self-Funded (Direct Settlement)</option>
              <option value="In-House Paper Finance">In-House Dealership Paper Finance</option>
              <option value="Partner Bank Loan">Commercial Bank Loan (HDFC/ICICI/SBI)</option>
              <option value="Pending Disbursement">Financing In Process / Pending</option>
            </select>
          </div>

          {/* Expected Handover Date */}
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

          {/* Documents Handover */}
          <div className="form-group" style={{ gridColumn: 'span 2' }}>
            <label className="form-label">Documents & Items Handover Checklist</label>
            <input
              type="text"
              className="form-input"
              value={documentsHandover}
              onChange={(e) => setDocumentsHandover(e.target.value)}
            />
          </div>
        </div>

        {/* Live Settlement & Deal Profit Breakdown */}
        <div style={{
          background: '#f8fafc',
          border: '1px solid #e2e8f0',
          borderRadius: '8px',
          padding: '16px',
          display: 'grid',
          gridTemplateColumns: 'repeat(4, 1fr)',
          gap: '10px',
          textAlign: 'center'
        }}>
          <div>
            <div style={{ fontSize: '0.72rem', color: '#64748b' }}>Vehicle Landed Cost</div>
            <div style={{ fontSize: '1.05rem', fontWeight: 700, color: '#dc2626' }}>
              ₹{vehicleLandedCost.toLocaleString('en-IN')}
            </div>
          </div>
          <div>
            <div style={{ fontSize: '0.72rem', color: '#64748b' }}>Final Sale Price</div>
            <div style={{ fontSize: '1.05rem', fontWeight: 800, color: '#2563eb' }}>
              ₹{totalAmount.toLocaleString('en-IN')}
            </div>
          </div>
          <div>
            <div style={{ fontSize: '0.72rem', color: '#64748b' }}>Actual Deal Profit</div>
            <div style={{ fontSize: '1.05rem', fontWeight: 800, color: calculatedProfit >= 0 ? '#16a34a' : '#dc2626' }}>
              +₹{calculatedProfit.toLocaleString('en-IN')}
            </div>
          </div>
          <div>
            <div style={{ fontSize: '0.72rem', color: '#64748b' }}>Customer Balance Due</div>
            <div style={{ fontSize: '1.05rem', fontWeight: 800, color: dueAmount > 0 ? '#dc2626' : '#16a34a' }}>
              ₹{dueAmount.toLocaleString('en-IN')}
            </div>
          </div>
        </div>

        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', marginTop: '8px' }}>
          <button type="button" onClick={onClose} className="btn btn-secondary">
            Cancel
          </button>
          <button type="submit" className="btn btn-primary" style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <CheckCircle2 size={16} />
            <span>Complete Sale & Handover</span>
          </button>
        </div>
      </form>
    </Modal>
  );
}
