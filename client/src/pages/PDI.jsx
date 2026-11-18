import React, { useState } from 'react';
import { 
  ClipboardCheck, 
  CheckCircle2, 
  Clock, 
  AlertTriangle, 
  Search, 
  Plus, 
  Printer, 
  ShieldCheck, 
  Car, 
  User, 
  Key, 
  Wrench,
  X,
  FileCheck,
  AlertCircle
} from 'lucide-react';
import Modal from '../components/Modal';

export default function PDI({ pdiList = [], sales = [], vehicles = [], onAddPDI, onUpdatePDI }) {
  const [search, setSearch] = useState('');
  const [filterStatus, setFilterStatus] = useState('ALL');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [selectedPdi, setSelectedPdi] = useState(null);
  const [viewCertificateModal, setViewCertificateModal] = useState(null);

  // Form State for all 13 inspection fields (Requirement #2)
  const [formData, setFormData] = useState({
    vehicleId: '',
    saleId: '',
    invoiceNo: '',
    vehicleName: '',
    vin: '',
    customerName: 'Showroom Stock',
    inspectorName: 'Vikram Malhotra',
    inspectionDate: new Date().toISOString().split('T')[0],
    
    // 13 Required Checkpoint Fields
    engine: 'Good',
    gearbox: 'Good',
    body: 'Good',
    interior: 'Good',
    tyres: 'Good',
    battery: 'Good',
    ac: 'Good',
    electrical: 'Good',
    suspension: 'Good',
    brakes: 'Good',
    accidentHistory: 'None',
    estimatedRepairCost: 0,
    overallStatus: 'READY_FOR_SALE',
    remarks: '',

    // Standard accessories
    toolkitProvided: true,
    keysProvided: 2,
    status: 'Passed'
  });

  const handleVehicleSelect = (vehicleId) => {
    const v = vehicles.find(item => item.id === vehicleId);
    if (v) {
      setFormData(prev => ({
        ...prev,
        vehicleId: v.id,
        vehicleName: `${v.brand} ${v.model}`,
        vin: v.vin || 'VIN-TBD',
        customerName: 'Showroom Inventory'
      }));
    }
  };

  const handleSaleSelect = (saleId) => {
    const s = sales.find(item => item.id === saleId);
    if (s) {
      setFormData(prev => ({
        ...prev,
        saleId: s.id,
        vehicleId: s.vehicle_id || s.vehicleId || '',
        invoiceNo: s.invoiceNo,
        vehicleName: s.vehicleName,
        vin: s.vin || 'VIN-TBD',
        customerName: s.customerName
      }));
    }
  };

  const handleOpenNew = () => {
    setSelectedPdi(null);
    setFormData({
      vehicleId: '',
      saleId: '',
      invoiceNo: '',
      vehicleName: '',
      vin: '',
      customerName: 'Showroom Stock',
      inspectorName: 'Vikram Malhotra',
      inspectionDate: new Date().toISOString().split('T')[0],
      engine: 'Good',
      gearbox: 'Good',
      body: 'Good',
      interior: 'Good',
      tyres: 'Good',
      battery: 'Good',
      ac: 'Good',
      electrical: 'Good',
      suspension: 'Good',
      brakes: 'Good',
      accidentHistory: 'None',
      estimatedRepairCost: 0,
      overallStatus: 'READY_FOR_SALE',
      remarks: '',
      toolkitProvided: true,
      keysProvided: 2,
      status: 'Passed'
    });
    setIsModalOpen(true);
  };

  const handleOpenEdit = (item) => {
    setSelectedPdi(item);
    setFormData({
      ...item,
      vehicleId: item.vehicleId || item.vehicle_id || '',
      engine: item.engine || item.engineFluidsStatus || 'Good',
      gearbox: item.gearbox || 'Good',
      body: item.body || item.exteriorStatus || 'Good',
      interior: item.interior || item.interiorStatus || 'Good',
      tyres: item.tyres || 'Good',
      battery: item.battery || 'Good',
      ac: item.ac || 'Good',
      electrical: item.electrical || item.electricalsStatus || 'Good',
      suspension: item.suspension || 'Good',
      brakes: item.brakes || 'Good',
      accidentHistory: item.accidentHistory || item.accident_history || 'None',
      estimatedRepairCost: Number(item.estimatedRepairCost || item.estimatedRepairsCost || 0),
      overallStatus: item.overallStatus || (Number(item.estimatedRepairCost || 0) > 0 ? 'UNDER_REPAIR' : 'READY_FOR_SALE'),
      remarks: item.remarks || item.notes || '',
      toolkitProvided: item.toolkitProvided === 1 || item.toolkitProvided === true
    });
    setIsModalOpen(true);
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    const payload = {
      ...formData,
      status: formData.overallStatus === 'READY_FOR_SALE' ? 'Passed' : 'Needs Attention',
      notes: formData.remarks
    };

    if (selectedPdi) {
      onUpdatePDI(selectedPdi.id, payload);
    } else {
      onAddPDI(payload);
    }
    setIsModalOpen(false);
  };

  const filtered = pdiList.filter(item => {
    const matchesSearch = (
      (item.customerName || '').toLowerCase().includes(search.toLowerCase()) ||
      (item.vehicleName || '').toLowerCase().includes(search.toLowerCase()) ||
      (item.pdiNo || '').toLowerCase().includes(search.toLowerCase()) ||
      (item.vin || '').toLowerCase().includes(search.toLowerCase())
    );
    const matchesStatus = filterStatus === 'ALL' || item.status === filterStatus || item.overallStatus === filterStatus;
    return matchesSearch && matchesStatus;
  });

  const passedCount = pdiList.filter(p => p.status === 'Passed' || p.overallStatus === 'READY_FOR_SALE').length;
  const underRepairCount = pdiList.filter(p => p.status === 'Needs Attention' || p.overallStatus === 'UNDER_REPAIR' || Number(p.estimatedRepairCost || 0) > 0).length;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
      
      {/* Header & Metrics */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '16px' }}>
        <div className="glass-card stat-card" style={{ padding: '20px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ fontSize: '0.85rem', color: '#64748b' }}>Total Inspections</span>
            <div style={{ padding: '8px', borderRadius: '8px', background: 'rgba(56, 189, 248, 0.15)', color: '#38bdf8' }}>
              <ClipboardCheck size={20} />
            </div>
          </div>
          <div style={{ fontSize: '1.8rem', fontWeight: 800, color: '#0f172a', marginTop: '8px' }}>
            {pdiList.length}
          </div>
          <div style={{ fontSize: '0.78rem', color: '#38bdf8', marginTop: '4px' }}>
            13-Point Technical Vehicle Checklist
          </div>
        </div>

        <div className="glass-card stat-card" style={{ padding: '20px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ fontSize: '0.85rem', color: '#64748b' }}>Ready for Sale (Passed)</span>
            <div style={{ padding: '8px', borderRadius: '8px', background: 'rgba(34, 197, 94, 0.15)', color: '#22c55e' }}>
              <CheckCircle2 size={20} />
            </div>
          </div>
          <div style={{ fontSize: '1.8rem', fontWeight: 800, color: '#22c55e', marginTop: '8px' }}>
            {passedCount}
          </div>
          <div style={{ fontSize: '0.78rem', color: '#64748b', marginTop: '4px' }}>
            Vehicle Stage: READY_FOR_SALE
          </div>
        </div>

        <div className="glass-card stat-card" style={{ padding: '20px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ fontSize: '0.85rem', color: '#64748b' }}>Under Repair / Refurb</span>
            <div style={{ padding: '8px', borderRadius: '8px', background: 'rgba(239, 68, 68, 0.15)', color: '#ef4444' }}>
              <Wrench size={20} />
            </div>
          </div>
          <div style={{ fontSize: '1.8rem', fontWeight: 800, color: '#ef4444', marginTop: '8px' }}>
            {underRepairCount}
          </div>
          <div style={{ fontSize: '0.78rem', color: '#64748b', marginTop: '4px' }}>
            Vehicle Stage: UNDER_REPAIR
          </div>
        </div>
      </div>

      {/* Control Bar */}
      <div className="glass-card control-bar" style={{ padding: '16px 20px', gap: '14px' }}>
        <div className="control-bar-left" style={{ display: 'flex', alignItems: 'center', gap: '12px', flex: '1 1 280px', minWidth: 0, flexWrap: 'wrap' }}>
          <div style={{ position: 'relative', width: '100%', maxWidth: '340px', minWidth: '160px', flex: '1 1 180px' }}>
            <Search size={16} style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)', color: '#64748b' }} />
            <input 
              type="text" 
              placeholder="Search inspection by vehicle, VIN, or report #..." 
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="input-field"
              style={{ paddingLeft: '36px' }}
            />
          </div>

          <div className="filter-chip-row">
            {['ALL', 'Passed', 'Needs Attention'].map(st => (
              <button
                key={st}
                onClick={() => setFilterStatus(st)}
                className={`filter-btn ${filterStatus === st ? 'active' : ''}`}
                style={{ fontSize: '0.82rem', padding: '6px 14px' }}
              >
                {st}
              </button>
            ))}
          </div>
        </div>

        <button onClick={handleOpenNew} className="flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-blue-600 text-white font-bold text-sm shadow-md hover:bg-blue-700 w-full sm:w-auto transition-all" style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <Plus size={16} />
          <span>New 13-Point Inspection</span>
        </button>
      </div>

      {/* Cross-Module Consistency Notice */}
      <div style={{
        background: '#eff6ff',
        border: '1px solid #bfdbfe',
        borderRadius: '10px',
        padding: '12px 18px',
        fontSize: '0.84rem',
        color: '#1e40af',
        display: 'flex',
        alignItems: 'center',
        gap: '10px'
      }}>
        <ShieldCheck size={18} color="#2563eb" />
        <span>
          <strong>Cross-Module Automation:</strong> If an inspection marks repairs required or an estimated repair cost &gt; 0, the vehicle will automatically transition to <strong>UNDER_REPAIR</strong> and update landed refurbishment costing. When fully cleared, it transitions to <strong>READY_FOR_SALE</strong>. Sold vehicles remain locked from status modification.
        </span>
      </div>

      {/* PDI Records Table */}
      <div className="glass-card data-table-wrapper table-container" style={{ padding: '0px', overflowX: 'auto', WebkitOverflowScrolling: 'touch', maxWidth: '100%' }}>
        <table className="w-full text-left border-collapse whitespace-nowrap min-w-[600px]">
          <thead>
            <tr>
              <th>Inspection No</th>
              <th>Vehicle &amp; VIN</th>
              <th>Date</th>
              <th>Major Checkpoints</th>
              <th>Estimated Repairs</th>
              <th>Inspector</th>
              <th>Overall Status</th>
              <th style={{ textAlign: 'right' }}>Actions</th>
            </tr>
          </thead>
          <tbody>
            {filtered.length === 0 ? (
              <tr>
                <td colSpan="8" style={{ textAlign: 'center', padding: '40px', color: '#64748b' }}>
                  No vehicle inspection reports match your search criteria.
                </td>
              </tr>
            ) : (
              filtered.map(pdi => (
                <tr key={pdi.id}>
                  <td>
                    <div style={{ fontWeight: 700, color: '#38bdf8' }}>{pdi.pdiNo}</div>
                    <div style={{ fontSize: '0.72rem', color: '#64748b' }}>{pdi.registrationNo || 'Fleet'}</div>
                  </td>
                  <td>
                    <div style={{ fontWeight: 600, color: '#0f172a' }}>{pdi.vehicleName}</div>
                    <div style={{ fontSize: '0.72rem', fontFamily: 'monospace', color: '#64748b' }}>VIN: {pdi.vin}</div>
                  </td>
                  <td>
                    <span style={{ fontSize: '0.82rem', color: '#475569' }}>{pdi.inspectionDate}</span>
                  </td>
                  <td>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '4px', maxWidth: '280px' }}>
                      <span className="badge" style={{ fontSize: '0.7rem', padding: '2px 6px', background: pdi.engine === 'Good' ? '#14532d' : '#7f1d1d' }}>Engine: {pdi.engine || 'Good'}</span>
                      <span className="badge" style={{ fontSize: '0.7rem', padding: '2px 6px', background: pdi.gearbox === 'Good' ? '#14532d' : '#7f1d1d' }}>Gearbox: {pdi.gearbox || 'Good'}</span>
                      <span className="badge" style={{ fontSize: '0.7rem', padding: '2px 6px', background: pdi.brakes === 'Good' ? '#14532d' : '#7f1d1d' }}>Brakes: {pdi.brakes || 'Good'}</span>
                    </div>
                  </td>
                  <td>
                    <span style={{ fontWeight: 700, color: Number(pdi.estimatedRepairCost || 0) > 0 ? '#f87171' : '#34d399' }}>
                      ₹{Number(pdi.estimatedRepairCost || 0).toLocaleString('en-IN')}
                    </span>
                  </td>
                  <td>
                    <span style={{ fontSize: '0.82rem', color: '#475569' }}>{pdi.inspectorName}</span>
                  </td>
                  <td>
                    <span className={`badge ${pdi.overallStatus === 'READY_FOR_SALE' || pdi.status === 'Passed' ? 'badge-available' : 'badge-reserved'}`}>
                      {pdi.overallStatus || pdi.status}
                    </span>
                  </td>
                  <td style={{ textAlign: 'right' }}>
                    <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '6px' }}>
                      <button 
                        onClick={() => setViewCertificateModal(pdi)}
                        className="btn btn-secondary btn-sm"
                        style={{ padding: '6px 10px' }}
                        title="View Certificate"
                      >
                        <FileCheck size={14} />
                      </button>
                      <button 
                        onClick={() => handleOpenEdit(pdi)}
                        className="btn btn-secondary btn-sm"
                        style={{ padding: '6px 10px' }}
                        title="Edit Inspection"
                      >
                        <Wrench size={14} />
                      </button>
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* New / Edit Inspection Modal (With all 13 required fields) */}
      <Modal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title={selectedPdi ? 'Edit Vehicle Inspection Checklist' : 'Log Technical Vehicle Inspection (13 Checkpoints)'}
        subtitle="Full technical inspection directly updates vehicle lifecycle and landed refurbishment costing"
        maxWidth="750px"
      >
        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          
          {/* Target Vehicle Selector */}
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '14px' }}>
            <div className="input-group">
              <label>Select Inventory Vehicle *</label>
              <select 
                value={formData.vehicleId} 
                onChange={(e) => handleVehicleSelect(e.target.value)}
                className="input-field"
              >
                <option value="">-- Choose Showroom Vehicle --</option>
                {vehicles.map(v => (
                  <option key={v.id} value={v.id}>
                    {v.brand} {v.model} ({v.vin ? v.vin.slice(-6) : v.id}) — [{v.status || v.lifecycle_stage}]
                  </option>
                ))}
              </select>
            </div>

            <div className="input-group">
              <label>Or Link Sold Customer Deal</label>
              <select 
                value={formData.saleId} 
                onChange={(e) => handleSaleSelect(e.target.value)}
                className="input-field"
              >
                <option value="">-- Manual / Showroom Inward --</option>
                {sales.map(s => (
                  <option key={s.id} value={s.id}>
                    #{s.invoiceNo || s.orderNumber} - {s.customerName} ({s.vehicleName})
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '14px' }}>
            <div className="input-group">
              <label>Vehicle Name / Description *</label>
              <input 
                type="text" 
                value={formData.vehicleName}
                onChange={(e) => setFormData({ ...formData, vehicleName: e.target.value })}
                className="input-field"
                required
              />
            </div>
            <div className="input-group">
              <label>VIN / Chassis Number</label>
              <input 
                type="text" 
                value={formData.vin}
                onChange={(e) => setFormData({ ...formData, vin: e.target.value })}
                className="input-field"
              />
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '14px' }}>
            <div className="input-group">
              <label>Inspector Name *</label>
              <input 
                type="text" 
                value={formData.inspectorName}
                onChange={(e) => setFormData({ ...formData, inspectorName: e.target.value })}
                className="input-field"
                required
              />
            </div>
            <div className="input-group">
              <label>Inspection Date *</label>
              <input 
                type="date" 
                value={formData.inspectionDate}
                onChange={(e) => setFormData({ ...formData, inspectionDate: e.target.value })}
                className="input-field"
                required
              />
            </div>
          </div>

          {/* 13 TECHNICAL CHECKPOINT FIELDS (Requirement #2) */}
          <div style={{ background: '#f8fafc', padding: '16px', borderRadius: '10px', border: '1px solid #e2e8f0' }}>
            <h4 style={{ fontSize: '0.9rem', fontWeight: 800, color: '#0f172a', marginBottom: '12px', display: 'flex', alignItems: 'center', gap: '8px' }}>
              <ShieldCheck size={16} color="#2563eb" />
              13-Point Technical Condition Checklist
            </h4>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '12px' }}>
              
              {/* 1. Engine */}
              <div className="input-group">
                <label style={{ fontSize: '0.78rem', color: '#475569' }}>1. Engine Condition</label>
                <select 
                  value={formData.engine} 
                  onChange={(e) => setFormData({ ...formData, engine: e.target.value })}
                  className="input-field"
                >
                  <option value="Good">Good (Compression &amp; Oil Normal)</option>
                  <option value="Needs Repair">Needs Repair / Tuning</option>
                  <option value="Critical">Critical Issue</option>
                </select>
              </div>

              {/* 2. Gearbox */}
              <div className="input-group">
                <label style={{ fontSize: '0.78rem', color: '#475569' }}>2. Gearbox / Transmission</label>
                <select 
                  value={formData.gearbox} 
                  onChange={(e) => setFormData({ ...formData, gearbox: e.target.value })}
                  className="input-field"
                >
                  <option value="Good">Good (Smooth Shifts)</option>
                  <option value="Needs Repair">Stiff / Clutch Worn</option>
                  <option value="Critical">Slipping / Noise</option>
                </select>
              </div>

              {/* 3. Body */}
              <div className="input-group">
                <label style={{ fontSize: '0.78rem', color: '#475569' }}>3. Body &amp; Paint</label>
                <select 
                  value={formData.body} 
                  onChange={(e) => setFormData({ ...formData, body: e.target.value })}
                  className="input-field"
                >
                  <option value="Good">Good (Original Paint)</option>
                  <option value="Scratches / Dents">Scratches / Dents</option>
                  <option value="Repainted">Repainted Panels</option>
                </select>
              </div>

              {/* 4. Interior */}
              <div className="input-group">
                <label style={{ fontSize: '0.78rem', color: '#475569' }}>4. Interior &amp; Upholstery</label>
                <select 
                  value={formData.interior} 
                  onChange={(e) => setFormData({ ...formData, interior: e.target.value })}
                  className="input-field"
                >
                  <option value="Good">Good (Clean &amp; Sanitized)</option>
                  <option value="Needs Cleaning">Needs Detailing</option>
                  <option value="Damaged">Seat/Trim Damaged</option>
                </select>
              </div>

              {/* 5. Tyres */}
              <div className="input-group">
                <label style={{ fontSize: '0.78rem', color: '#475569' }}>5. Tyres Condition</label>
                <select 
                  value={formData.tyres} 
                  onChange={(e) => setFormData({ ...formData, tyres: e.target.value })}
                  className="input-field"
                >
                  <option value="Good">Good (&gt;75% Tread Left)</option>
                  <option value="Fair">Fair (50% Tread)</option>
                  <option value="Needs Replacement">Replace Immediately</option>
                </select>
              </div>

              {/* 6. Battery */}
              <div className="input-group">
                <label style={{ fontSize: '0.78rem', color: '#475569' }}>6. Battery Health</label>
                <select 
                  value={formData.battery} 
                  onChange={(e) => setFormData({ ...formData, battery: e.target.value })}
                  className="input-field"
                >
                  <option value="Good">Good (12.6V+ Healthy)</option>
                  <option value="Weak">Weak (Needs Charge)</option>
                  <option value="Replace">Dead / Needs Replace</option>
                </select>
              </div>

              {/* 7. AC */}
              <div className="input-group">
                <label style={{ fontSize: '0.78rem', color: '#475569' }}>7. AC &amp; Climate Control</label>
                <select 
                  value={formData.ac} 
                  onChange={(e) => setFormData({ ...formData, ac: e.target.value })}
                  className="input-field"
                >
                  <option value="Good">Good (Chilling Fast)</option>
                  <option value="Low Gas">Gas Top-up Required</option>
                  <option value="Compressor Issue">Compressor Fault</option>
                </select>
              </div>

              {/* 8. Electrical */}
              <div className="input-group">
                <label style={{ fontSize: '0.78rem', color: '#475569' }}>8. Electrical &amp; Sensors</label>
                <select 
                  value={formData.electrical} 
                  onChange={(e) => setFormData({ ...formData, electrical: e.target.value })}
                  className="input-field"
                >
                  <option value="Good">Good (All Lights/OBD OK)</option>
                  <option value="Minor Fault">Minor Sensor Issue</option>
                  <option value="Major Fault">Wiring / Short Issue</option>
                </select>
              </div>

              {/* 9. Suspension */}
              <div className="input-group">
                <label style={{ fontSize: '0.78rem', color: '#475569' }}>9. Suspension &amp; Steering</label>
                <select 
                  value={formData.suspension} 
                  onChange={(e) => setFormData({ ...formData, suspension: e.target.value })}
                  className="input-field"
                >
                  <option value="Good">Good (Firm &amp; No Noise)</option>
                  <option value="Noise / Play">Noise on Rough Roads</option>
                  <option value="Leakage">Shock Absorber Leak</option>
                </select>
              </div>

              {/* 10. Brakes */}
              <div className="input-group">
                <label style={{ fontSize: '0.78rem', color: '#475569' }}>10. Brakes &amp; ABS</label>
                <select 
                  value={formData.brakes} 
                  onChange={(e) => setFormData({ ...formData, brakes: e.target.value })}
                  className="input-field"
                >
                  <option value="Good">Good (Sharp Bite, Pads &gt;50%)</option>
                  <option value="Pads Worn">Pads Low</option>
                  <option value="Rotor Scored">Rotor Scored / Fluid Leak</option>
                </select>
              </div>

              {/* 11. Accident History */}
              <div className="input-group">
                <label style={{ fontSize: '0.78rem', color: '#475569' }}>11. Accident History</label>
                <select 
                  value={formData.accidentHistory} 
                  onChange={(e) => setFormData({ ...formData, accidentHistory: e.target.value })}
                  className="input-field"
                >
                  <option value="None">None (Clean Chassis &amp; Apron)</option>
                  <option value="Minor Fender">Minor Bumper / Fender</option>
                  <option value="Major Structural">Structural Damage</option>
                </select>
              </div>

              {/* 12. Estimated Repair Cost */}
              <div className="input-group">
                <label style={{ fontSize: '0.78rem', color: '#b91c1c', fontWeight: 700 }}>12. Estimated Repair Cost (₹) *</label>
                <input 
                  type="number" 
                  min="0"
                  step="500"
                  value={formData.estimatedRepairCost}
                  onChange={(e) => {
                    const cost = Number(e.target.value);
                    setFormData(prev => ({
                      ...prev,
                      estimatedRepairCost: cost,
                      overallStatus: cost > 0 ? 'UNDER_REPAIR' : 'READY_FOR_SALE'
                    }));
                  }}
                  className="input-field"
                  style={{ borderColor: formData.estimatedRepairCost > 0 ? '#ef4444' : '#cbd5e1' }}
                />
              </div>

            </div>
          </div>

          {/* 13. Overall Status & Remarks */}
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '14px' }}>
            <div className="input-group">
              <label style={{ fontWeight: 800 }}>13. Overall Inspection Status *</label>
              <select 
                value={formData.overallStatus} 
                onChange={(e) => setFormData({ ...formData, overallStatus: e.target.value })}
                className="input-field"
                style={{ fontWeight: 700 }}
              >
                <option value="READY_FOR_SALE">READY_FOR_SALE (Vehicle Cleared)</option>
                <option value="UNDER_REPAIR">UNDER_REPAIR (Sent to Workshop)</option>
                <option value="REJECTED">REJECTED (Accidental / Non-salable)</option>
              </select>
            </div>

            <div className="input-group">
              <label>Remarks &amp; Rectification Plan</label>
              <input 
                type="text" 
                value={formData.remarks}
                onChange={(e) => setFormData({ ...formData, remarks: e.target.value })}
                className="input-field"
                placeholder="e.g. Brake pads replaced, dry cleaning completed"
              />
            </div>
          </div>

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', marginTop: '10px' }}>
            <button type="button" onClick={() => setIsModalOpen(false)} className="flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-white border border-slate-200 text-slate-700 font-bold text-sm shadow-sm hover:bg-slate-50 w-full sm:w-auto transition-all">
              Cancel
            </button>
            <button type="submit" className="flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-blue-600 text-white font-bold text-sm shadow-md hover:bg-blue-700 w-full sm:w-auto transition-all">
              {selectedPdi ? 'Update Inspection Record' : 'Save & Update Vehicle Status'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Printable 13-Point Certificate Modal */}
      {viewCertificateModal && (
        <Modal
          isOpen={!!viewCertificateModal}
          onClose={() => setViewCertificateModal(null)}
          title="Vehicle Quality &amp; Technical Inspection Certificate"
          subtitle={`Report #${viewCertificateModal.pdiNo || viewCertificateModal.id}`}
          maxWidth="700px"
        >
          <div className="printable-invoice" style={{ background: '#fff', color: '#0f172a', padding: '28px', borderRadius: '8px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', borderBottom: '2px solid #e2e8f0', paddingBottom: '16px', marginBottom: '20px' }}>
              <div>
                <h2 style={{ fontSize: '1.4rem', fontWeight: 800, margin: 0 }}>MAA DURGA AUTO • RAIPUR (C.G.)</h2>
                <div style={{ fontSize: '0.85rem', color: '#64748b' }}>13-Point Technical Vehicle Certification</div>
              </div>
              <div style={{ textAlign: 'right' }}>
                <div style={{ fontWeight: 800, color: '#2563eb' }}>{viewCertificateModal.pdiNo}</div>
                <div style={{ fontSize: '0.8rem', color: '#64748b' }}>Date: {viewCertificateModal.inspectionDate}</div>
              </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px', marginBottom: '20px', background: '#f8fafc', padding: '14px', borderRadius: '8px' }}>
              <div>
                <div><strong>Vehicle:</strong> {viewCertificateModal.vehicleName}</div>
                <div><strong>VIN / Chassis:</strong> {viewCertificateModal.vin}</div>
              </div>
              <div>
                <div><strong>Inspector:</strong> {viewCertificateModal.inspectorName}</div>
                <div><strong>Estimated Repair:</strong> ₹{Number(viewCertificateModal.estimatedRepairCost || 0).toLocaleString('en-IN')}</div>
              </div>
            </div>

            <div style={{ marginBottom: '20px' }}>
              <h4 style={{ fontSize: '0.95rem', fontWeight: 800, marginBottom: '10px' }}>Checkpoint Results:</h4>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px', fontSize: '0.85rem' }}>
                <div>1. Engine: <strong>{viewCertificateModal.engine || 'Good'}</strong></div>
                <div>2. Gearbox: <strong>{viewCertificateModal.gearbox || 'Good'}</strong></div>
                <div>3. Body: <strong>{viewCertificateModal.body || 'Good'}</strong></div>
                <div>4. Interior: <strong>{viewCertificateModal.interior || 'Good'}</strong></div>
                <div>5. Tyres: <strong>{viewCertificateModal.tyres || 'Good'}</strong></div>
                <div>6. Battery: <strong>{viewCertificateModal.battery || 'Good'}</strong></div>
                <div>7. AC: <strong>{viewCertificateModal.ac || 'Good'}</strong></div>
                <div>8. Electrical: <strong>{viewCertificateModal.electrical || 'Good'}</strong></div>
                <div>9. Suspension: <strong>{viewCertificateModal.suspension || 'Good'}</strong></div>
                <div>10. Brakes: <strong>{viewCertificateModal.brakes || 'Good'}</strong></div>
                <div>11. Accident: <strong>{viewCertificateModal.accidentHistory || 'None'}</strong></div>
                <div>12. Overall Status: <strong>{viewCertificateModal.overallStatus || viewCertificateModal.status}</strong></div>
              </div>
            </div>

            <div style={{ borderTop: '1px solid #e2e8f0', paddingTop: '14px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div>
                <span className={`badge ${viewCertificateModal.overallStatus === 'READY_FOR_SALE' ? 'badge-available' : 'badge-reserved'}`}>
                  {viewCertificateModal.overallStatus || viewCertificateModal.status}
                </span>
              </div>
              <button onClick={() => window.print()} className="btn btn-secondary btn-sm" style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                <Printer size={14} />
                <span>Print Certificate</span>
              </button>
            </div>
          </div>
        </Modal>
      )}

    </div>
  );
}
