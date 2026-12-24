import React, { useState, useEffect, useMemo } from 'react';
import Modal from '../Modal';
import { Car, Save, Calculator, ShieldCheck, DollarSign, Layers } from 'lucide-react';
import { calculateActualVehicleCost, calculateSuggestedSellingPrice, calculateExpectedProfit } from '../../utils/costingCalculator';

export default function VehicleModal({ isOpen, onClose, onSave, vehicle }) {
  const [activeTab, setActiveTab] = useState('specs'); // 'specs' | 'costing'

  const initialForm = {
    brand: '',
    model: '',
    variant: '',
    year: new Date().getFullYear(),
    category: 'Two-Wheeler',
    registration_no: '',
    color: '',
    fuel: 'Petrol',
    transmission: 'Manual',
    engine: '',
    horsepower: '',
    mileage: '',
    odometer_km: 0,
    owner_count: 1,
    vin: '',
    stock: 1,
    status: 'Available',
    lifecycle_stage: 'READY_FOR_SALE',
    image_url: '',
    purchaseDate: new Date().toISOString().slice(0, 10),
    // Unified Costing Fields (Clean zero defaults)
    purchase_price: 0,
    refurbishment_cost: 0,
    parts_cost: 0,
    labour_cost: 0,
    rto_cost: 0,
    transport_cost: 0,
    other_cost: 0,
    target_margin: 10,
    price: 0
  };

  const [form, setForm] = useState(initialForm);

  useEffect(() => {
    if (vehicle) {
      setForm({
        ...initialForm,
        ...vehicle,
        image_url: vehicle.image_url || vehicle.image || initialForm.image_url,
        registration_no: vehicle.registration_no || vehicle.registrationNumber || vehicle.reg_no || vehicle.vin?.slice(0, 10) || '',
        odometer_km: vehicle.odometer_km || vehicle.mileage || 0,
        owner_count: vehicle.owner_count || vehicle.ownerCount || 1,
        lifecycle_stage: vehicle.lifecycle_stage || (vehicle.status === 'Sold' ? 'SOLD' : (vehicle.status === 'Under Repair' ? 'UNDER_REPAIR' : 'READY_FOR_SALE')),
        purchase_price: vehicle.purchase_price || vehicle.purchaseCost || vehicle.purchase_cost || Math.round(Number(vehicle.price || 0) * 0.8),
        refurbishment_cost: vehicle.refurbishment_cost || vehicle.repairCost || vehicle.repair_cost || 0,
        parts_cost: vehicle.parts_cost || vehicle.partsCost || 0,
        labour_cost: vehicle.labour_cost || vehicle.labourCost || 0,
        rto_cost: vehicle.rto_cost || vehicle.rtoCost || 0,
        other_cost: vehicle.other_cost || vehicle.otherCost || 0,
        target_margin: vehicle.target_margin || vehicle.targetMargin || 15
      });
    } else {
      setForm(initialForm);
    }
  }, [vehicle, isOpen]);

  // Unified Costing live calculations
  const costing = useMemo(() => {
    const actualCost = calculateActualVehicleCost({
      purchaseCost: form.purchase_price,
      repairCost: form.refurbishment_cost,
      partsCost: form.parts_cost,
      labourCost: form.labour_cost,
      rtoCost: form.rto_cost,
      transportCost: form.transport_cost,
      otherCost: form.other_cost
    });

    const suggestedPrice = calculateSuggestedSellingPrice(actualCost, form.target_margin);
    const expectedProfit = calculateExpectedProfit(suggestedPrice, actualCost);

    return { actualCost, suggestedPrice, expectedProfit };
  }, [
    form.purchase_price,
    form.refurbishment_cost,
    form.parts_cost,
    form.labour_cost,
    form.rto_cost,
    form.transport_cost,
    form.other_cost,
    form.target_margin
  ]);

  const handleSubmit = (e) => {
    e.preventDefault();

    // Map lifecycle_stage to valid backend status
    let mappedStatus = form.status;
    if (form.lifecycle_stage === 'PURCHASED') mappedStatus = 'In Transit';
    else if (form.lifecycle_stage === 'INSPECTION_PENDING') mappedStatus = 'PDI Pending';
    else if (form.lifecycle_stage === 'UNDER_REPAIR') mappedStatus = 'Under Repair';
    else if (form.lifecycle_stage === 'READY_FOR_SALE') mappedStatus = 'Available';
    else if (form.lifecycle_stage === 'RESERVED') mappedStatus = 'Reserved';
    else if (form.lifecycle_stage === 'SOLD') mappedStatus = 'Sold';

    const finalSellingPrice = Number(form.price) > 0 ? Number(form.price) : costing.suggestedPrice;

    onSave({
      ...form,
      registration_no: form.registration_no || form.vin?.slice(0, 10),
      variant: form.variant || '',
      odometer_km: Number(form.odometer_km || form.mileage || 0),
      owner_count: Number(form.owner_count || 1),
      price: finalSellingPrice,
      selling_price: finalSellingPrice,
      sellingPrice: finalSellingPrice,
      purchase_price: Number(form.purchase_price || 0),
      refurbishment_cost: Number(form.refurbishment_cost || 0),
      parts_cost: Number(form.parts_cost || 0),
      labour_cost: Number(form.labour_cost || 0),
      rto_cost: Number(form.rto_cost || 0),
      transport_cost: Number(form.transport_cost || 0),
      other_cost: Number(form.other_cost || 0),
      total_cost: costing.actualCost,
      target_margin: Number(form.target_margin || 15),
      expected_profit: costing.expectedProfit,
      lifecycle_stage: form.lifecycle_stage,
      status: mappedStatus,
      year: Number(form.year),
      horsepower: Number(form.horsepower || 0),
      mileage: Number(form.mileage || form.odometer_km || 0),
      stock: mappedStatus === 'Sold' ? 0 : Number(form.stock || 1)
    });
    onClose();
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={vehicle ? `Edit Vehicle — ${vehicle.brand} ${vehicle.model}` : 'Inward New Dealership Vehicle'}
      subtitle="Complete specifications, lifecycle stage, and unified landed costing"
      maxWidth="780px"
    >
      {/* Top Tab Switcher */}
      <div className="flex gap-2 p-1 bg-slate-100 dark:bg-slate-900 rounded-lg mb-4 border border-slate-200/80 dark:border-slate-800">
        <button
          type="button"
          onClick={() => setActiveTab('specs')}
          className={`flex-1 py-2 px-3 rounded-md font-bold text-xs flex items-center justify-center gap-1.5 transition-all cursor-pointer border-0 ${
            activeTab === 'specs'
              ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs'
              : 'bg-transparent text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
          }`}
        >
          <Car size={15} />
          <span>Identity & Technical Specs</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('costing')}
          className={`flex-1 py-2 px-3 rounded-md font-bold text-xs flex items-center justify-center gap-1.5 transition-all cursor-pointer border-0 ${
            activeTab === 'costing'
              ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs'
              : 'bg-transparent text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
          }`}
        >
          <Calculator size={15} />
          <span>Unified Costing & Profit Margin</span>
        </button>
      </div>

      <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
        {activeTab === 'specs' ? (
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '14px' }}>
            <div className="form-group">
              <label className="form-label">Manufacturer / Make *</label>
              <input
                type="text"
                placeholder="e.g. Hero, Honda, TVS, Bajaj, Maruti"
                className="form-input"
                value={form.brand}
                onChange={(e) => setForm({ ...form, brand: e.target.value })}
                required
              />
            </div>

            <div className="form-group">
              <label className="form-label">Model Name *</label>
              <input
                type="text"
                placeholder="e.g. Splendor+, HF Deluxe, Activa 6G"
                className="form-input"
                value={form.model}
                onChange={(e) => setForm({ ...form, model: e.target.value })}
                required
              />
            </div>

            <div className="form-group">
              <label className="form-label">Variant / Trim</label>
              <input
                type="text"
                placeholder="e.g. XTEC Disc, Self Start, Drum"
                className="form-input"
                value={form.variant}
                onChange={(e) => setForm({ ...form, variant: e.target.value })}
              />
            </div>

            <div className="form-group">
              <label className="form-label">Registration Number (RTO)</label>
              <input
                type="text"
                placeholder="e.g. CG-04-AB-1234 (or leave blank for new)"
                className="form-input"
                value={form.registration_no}
                onChange={(e) => setForm({ ...form, registration_no: e.target.value.toUpperCase() })}
              />
            </div>

            <div className="form-group">
              <label className="form-label">Model Year *</label>
              <input
                type="number"
                className="form-input"
                value={form.year}
                onChange={(e) => setForm({ ...form, year: e.target.value })}
                required
              />
            </div>

            <div className="form-group">
              <label className="form-label">Vehicle Category</label>
              <select
                className="form-select"
                value={form.category}
                onChange={(e) => setForm({ ...form, category: e.target.value })}
              >
                <option value="Two-Wheeler">Two-Wheeler (Motorcycle)</option>
                <option value="Scooter">Scooter</option>
                <option value="Electric">Electric (EV)</option>
                <option value="Three-Wheeler">Three-Wheeler / Auto</option>
                <option value="Hatchback">Hatchback</option>
                <option value="Sedan">Sedan</option>
                <option value="SUV">SUV</option>
                <option value="Commercial">Commercial Vehicle</option>
              </select>
            </div>

            <div className="form-group">
              <label className="form-label">Fuel Type</label>
              <select
                className="form-select"
                value={form.fuel}
                onChange={(e) => setForm({ ...form, fuel: e.target.value })}
              >
                <option value="Petrol">Petrol</option>
                <option value="Electric">Electric</option>
                <option value="CNG">CNG</option>
                <option value="Diesel">Diesel</option>
                <option value="Hybrid">Hybrid</option>
              </select>
            </div>

            <div className="form-group">
              <label className="form-label">Transmission</label>
              <select
                className="form-select"
                value={form.transmission}
                onChange={(e) => setForm({ ...form, transmission: e.target.value })}
              >
                <option value="Manual">Manual</option>
                <option value="Gearless">Gearless / CVT</option>
                <option value="Automatic">Automatic</option>
              </select>
            </div>

            <div className="form-group">
              <label className="form-label">Odometer (KM Driven)</label>
              <input
                type="number"
                placeholder="e.g. 38500"
                className="form-input"
                value={form.odometer_km}
                onChange={(e) => setForm({ ...form, odometer_km: e.target.value, mileage: e.target.value })}
              />
            </div>

            <div className="form-group">
              <label className="form-label">Owner Serial Count</label>
              <select
                className="form-select"
                value={form.owner_count}
                onChange={(e) => setForm({ ...form, owner_count: Number(e.target.value) })}
              >
                <option value="1">1st Owner (Single Owner)</option>
                <option value="2">2nd Owner</option>
                <option value="3">3rd Owner</option>
                <option value="4">4th+ Owner</option>
              </select>
            </div>

            <div className="form-group">
              <label className="form-label">VIN / Chassis Number *</label>
              <input
                type="text"
                placeholder="17-character VIN"
                className="form-input"
                value={form.vin}
                onChange={(e) => setForm({ ...form, vin: e.target.value.toUpperCase() })}
                required
              />
            </div>

            <div className="form-group">
              <label className="form-label">Lifecycle Stage *</label>
              <select
                className="form-select"
                value={form.lifecycle_stage}
                onChange={(e) => setForm({ ...form, lifecycle_stage: e.target.value })}
                style={{ fontWeight: 600, color: '#2563eb' }}
              >
                <option value="PURCHASED">1. PURCHASED (Inward In-Transit)</option>
                <option value="INSPECTION_PENDING">2. INSPECTION PENDING</option>
                <option value="UNDER_REPAIR">3. UNDER REPAIR / REFURBISHMENT</option>
                <option value="READY_FOR_SALE">4. READY FOR SALE (In Showroom)</option>
                <option value="RESERVED">5. RESERVED (Booking Token Active)</option>
                <option value="SOLD">6. SOLD (Customer Handover Complete)</option>
              </select>
            </div>

            <div className="form-group">
              <label className="form-label">Purchase Date</label>
              <input
                type="date"
                className="form-input"
                value={form.purchaseDate ? String(form.purchaseDate).slice(0, 10) : ''}
                onChange={(e) => setForm({ ...form, purchaseDate: e.target.value })}
              />
            </div>

            <div className="form-group" style={{ gridColumn: 'span 2' }}>
              <label className="form-label">Vehicle Photo (Upload Image)</label>
              <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                <input
                  type="file"
                  accept="image/*"
                  className="form-input"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (!file) return;
                    const reader = new FileReader();
                    reader.onload = () => setForm({ ...form, image_url: reader.result });
                    reader.readAsDataURL(file);
                  }}
                />
                {form.image_url && (
                  <img
                    src={form.image_url}
                    alt="Vehicle Preview"
                    style={{ width: '56px', height: '42px', objectFit: 'cover', borderRadius: '6px', border: '1px solid #e5e4de' }}
                  />
                )}
              </div>
            </div>
          </div>
        ) : (
          /* Costing & Profit Margin Tab */
          <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
            <div className="bg-blue-50 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-900/60 rounded-lg p-3 text-xs text-blue-800 dark:text-blue-300">
              <strong className="font-bold">Dealership Costing Engine:</strong> Actual Landed Cost = Purchase + Repair + Parts + Labour + RTO/Docs + Transport + Other. Suggested Price is computed from desired profit margin.
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '14px' }}>
              <div className="form-group">
                <label className="form-label">Purchase Price / Acquisition Cost (₹) *</label>
                <input
                  type="number"
                  className="form-input"
                  value={form.purchase_price}
                  onChange={(e) => setForm({ ...form, purchase_price: e.target.value })}
                  required
                />
              </div>

              <div className="form-group">
                <label className="form-label">Workshop Refurbishment / Repair Cost (₹)</label>
                <input
                  type="number"
                  className="form-input"
                  value={form.refurbishment_cost}
                  onChange={(e) => setForm({ ...form, refurbishment_cost: e.target.value })}
                />
              </div>

              <div className="form-group">
                <label className="form-label">Spare Parts Consumed Cost (₹)</label>
                <input
                  type="number"
                  className="form-input"
                  value={form.parts_cost}
                  onChange={(e) => setForm({ ...form, parts_cost: e.target.value })}
                />
              </div>

              <div className="form-group">
                <label className="form-label">Workshop Labour & Detailing (₹)</label>
                <input
                  type="number"
                  className="form-input"
                  value={form.labour_cost}
                  onChange={(e) => setForm({ ...form, labour_cost: e.target.value })}
                />
              </div>

              <div className="form-group">
                <label className="form-label">RTO Transfer & Documentation Cost (₹)</label>
                <input
                  type="number"
                  className="form-input"
                  value={form.rto_cost}
                  onChange={(e) => setForm({ ...form, rto_cost: e.target.value })}
                />
              </div>

              <div className="form-group">
                <label className="form-label">Transportation & Logistics (₹)</label>
                <input
                  type="number"
                  className="form-input"
                  value={form.transport_cost}
                  onChange={(e) => setForm({ ...form, transport_cost: e.target.value })}
                />
              </div>

              <div className="form-group">
                <label className="form-label">Other Miscellaneous Expenses (₹)</label>
                <input
                  type="number"
                  className="form-input"
                  value={form.other_cost}
                  onChange={(e) => setForm({ ...form, other_cost: e.target.value })}
                />
              </div>

              <div className="form-group">
                <label className="form-label">Target Profit Margin (%)</label>
                <input
                  type="number"
                  className="form-input"
                  value={form.target_margin}
                  onChange={(e) => setForm({ ...form, target_margin: e.target.value })}
                />
              </div>

              <div className="form-group" style={{ gridColumn: 'span 2' }}>
                <label className="form-label">Final Listed Selling Price (₹ INR)</label>
                <div style={{ display: 'flex', gap: '8px' }}>
                  <input
                    type="number"
                    className="form-input"
                    value={form.price ?? ''}
                    placeholder={costing.suggestedPrice ? String(costing.suggestedPrice) : '0'}
                    onChange={(e) => setForm({ ...form, price: e.target.value })}
                    required
                  />
                  <button
                    type="button"
                    className="btn btn-secondary"
                    style={{ whiteSpace: 'nowrap', fontSize: '0.8rem' }}
                    onClick={() => setForm({ ...form, price: costing.suggestedPrice })}
                  >
                    Apply Suggested
                  </button>
                </div>
              </div>
            </div>

            {/* Live Financial Summary Box */}
            <div className="bg-slate-50 dark:bg-slate-900/80 border border-slate-200 dark:border-slate-700/80 rounded-lg p-4 grid grid-cols-1 sm:grid-cols-3 gap-3 text-center">
              <div>
                <div className="text-xs font-semibold text-slate-500 dark:text-slate-400">Actual Landed Cost</div>
                <div className="text-lg font-black text-red-600 dark:text-red-400 num-tabular mt-0.5">
                  ₹{costing.actualCost.toLocaleString('en-IN')}
                </div>
              </div>
              <div>
                <div className="text-xs font-semibold text-slate-500 dark:text-slate-400">Suggested Selling Price</div>
                <div className="text-lg font-black text-blue-600 dark:text-blue-400 num-tabular mt-0.5">
                  ₹{costing.suggestedPrice.toLocaleString('en-IN')}
                </div>
              </div>
              <div>
                <div className="text-xs font-semibold text-slate-500 dark:text-slate-400">Expected Gross Profit</div>
                <div className="text-lg font-black text-emerald-600 dark:text-emerald-400 num-tabular mt-0.5">
                  +₹{costing.expectedProfit.toLocaleString('en-IN')}
                </div>
              </div>
            </div>
          </div>
        )}

        <div className="flex justify-end gap-2.5 pt-3 border-t border-slate-100 dark:border-slate-800">
          <button type="button" onClick={onClose} className="btn btn-secondary">
            Cancel
          </button>
          <button type="submit" className="btn btn-primary" style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <Save size={16} />
            <span>{vehicle ? 'Update Vehicle Record' : 'Save to Inventory'}</span>
          </button>
        </div>
      </form>
    </Modal>
  );
}
