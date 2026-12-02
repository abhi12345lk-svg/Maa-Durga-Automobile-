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
        <div className="flex items-center justify-between flex-wrap gap-2 p-3 bg-slate-100 dark:bg-slate-900 rounded-lg border border-slate-200 dark:border-slate-800">
          <span className="text-xs font-bold text-slate-800 dark:text-slate-100">
            Vehicle Source ({availableVehicles.length} available in showroom)
          </span>
          <div className="flex gap-1.5">
            <button
              type="button"
              onClick={() => setEntryMode('inventory')}
              disabled={availableVehicles.length === 0}
              className={`px-3 py-1.5 rounded-md text-xs font-bold transition-all border cursor-pointer ${
                entryMode === 'inventory'
                  ? 'bg-red-700 text-white border-red-700 shadow-xs'
                  : 'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700'
              } ${availableVehicles.length === 0 ? 'opacity-50 cursor-not-allowed' : ''}`}
            >
              From Fleet Inventory
            </button>
            <button
              type="button"
              onClick={() => setEntryMode('manual')}
              className={`px-3 py-1.5 rounded-md text-xs font-bold transition-all border cursor-pointer ${
                entryMode === 'manual'
                  ? 'bg-red-700 text-white border-red-700 shadow-xs'
                  : 'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700'
              }`}
            >
              Direct Entry
            </button>
          </div>
        </div>

        {/* Landed Cost Breakdown Card */}
        {entryMode === 'inventory' && selectedVehicle && (
          <div className="bg-slate-50 dark:bg-slate-900/80 border border-slate-200 dark:border-slate-700/80 rounded-lg p-3">
            <div className="flex justify-between items-center mb-2">
              <span className="text-xs font-bold text-slate-800 dark:text-slate-200 uppercase tracking-wide">
                Landed Investment Breakdown (Original Modules)
              </span>
              <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                Reg: {selectedVehicle.registrationNumber || selectedVehicle.registration_no || 'N/A'}
              </span>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-2 text-center text-xs">
              <div className="bg-white dark:bg-slate-800 p-2 rounded-md border border-slate-200 dark:border-slate-700">
                <span className="text-[0.68rem] text-slate-500 dark:text-slate-400 block font-medium">Purchase</span>
                <strong className="text-slate-900 dark:text-slate-100 font-bold">₹{costing.purchasePrice.toLocaleString('en-IN')}</strong>
              </div>
              <div className="bg-white dark:bg-slate-800 p-2 rounded-md border border-slate-200 dark:border-slate-700">
                <span className="text-[0.68rem] text-slate-500 dark:text-slate-400 block font-medium">Repairs & Spares</span>
                <strong className="text-slate-900 dark:text-slate-100 font-bold">₹{costing.repairCost.toLocaleString('en-IN')}</strong>
              </div>
              <div className="bg-white dark:bg-slate-800 p-2 rounded-md border border-slate-200 dark:border-slate-700">
                <span className="text-[0.68rem] text-slate-500 dark:text-slate-400 block font-medium">RTO Charges</span>
                <strong className="text-slate-900 dark:text-slate-100 font-bold">₹{costing.rtoExpenses.toLocaleString('en-IN')}</strong>
              </div>
              <div className="bg-white dark:bg-slate-800 p-2 rounded-md border border-slate-200 dark:border-slate-700">
                <span className="text-[0.68rem] text-slate-500 dark:text-slate-400 block font-medium">Other Expenses</span>
                <strong className="text-slate-900 dark:text-slate-100 font-bold">₹{costing.otherExpenses.toLocaleString('en-IN')}</strong>
              </div>
              <div className="bg-amber-50 dark:bg-amber-950/40 p-2 rounded-md border border-amber-200 dark:border-amber-900/60">
                <span className="text-[0.68rem] text-amber-900 dark:text-amber-200 block font-bold">Total Investment</span>
                <strong className="text-red-600 dark:text-red-400 font-black text-sm">₹{totalInvestment.toLocaleString('en-IN')}</strong>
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
        <div className="bg-slate-50 dark:bg-slate-900/80 border border-slate-200 dark:border-slate-700/80 rounded-lg p-3.5 grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-center num-tabular">
          <div>
            <div className="text-xs font-semibold text-slate-500 dark:text-slate-400">Vehicle Landed Cost</div>
            <div className="text-sm font-bold text-slate-900 dark:text-slate-100 mt-0.5">
              ₹{totalInvestment.toLocaleString('en-IN')}
            </div>
          </div>
          <div>
            <div className="text-xs font-semibold text-slate-500 dark:text-slate-400">Final Sale Price</div>
            <div className="text-sm font-bold text-slate-900 dark:text-slate-100 mt-0.5">
              ₹{taxableAmount.toLocaleString('en-IN')}
            </div>
          </div>
          <div>
            <div className="text-xs font-semibold text-slate-500 dark:text-slate-400">Actual Deal Profit</div>
            <div className={`text-sm font-extrabold mt-0.5 ${netProfitLoss >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-red-600 dark:text-red-400'}`}>
              {netProfitLoss >= 0 ? `+₹${netProfitLoss.toLocaleString('en-IN')}` : `-₹${Math.abs(netProfitLoss).toLocaleString('en-IN')}`}
            </div>
          </div>
          <div>
            <div className="text-xs font-semibold text-slate-500 dark:text-slate-400">Customer Balance Due</div>
            <div className={`text-sm font-extrabold mt-0.5 ${dueAmount > 0 ? 'text-amber-600 dark:text-amber-400' : 'text-emerald-600 dark:text-emerald-400'}`}>
              ₹{dueAmount.toLocaleString('en-IN')}
            </div>
          </div>
        </div>

        {/* Sticky Action Footer */}
        <div className="sticky -bottom-5 bg-white dark:bg-slate-900 py-3 mt-2 border-t border-slate-200 dark:border-slate-800 flex justify-end gap-2.5 z-10">
          <button type="button" onClick={onClose} className="btn btn-secondary">
            Cancel
          </button>
          <button
            type="submit"
            className="btn btn-primary flex items-center gap-2"
          >
            <CheckCircle2 size={16} />
            <span>Execute Sale &amp; Mark Vehicle Sold</span>
          </button>
        </div>
      </form>
    </Modal>
  );
}
