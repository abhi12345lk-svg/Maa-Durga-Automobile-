import React, { useState, useEffect } from 'react';
import Modal from '../Modal';
import { Wrench } from 'lucide-react';

export default function ServiceModal({ isOpen, onClose, onSave, staff = [], customers = [], vehicles = [] }) {
  const [form, setForm] = useState({
    customerName: '',
    vehicleName: '',
    registrationNo: '',
    jobType: 'Periodic Service',
    technicianName: 'Workshop Technician',
    bayNumber: 'Bay-1',
    labourCost: 0,
    notes: ''
  });

  useEffect(() => {
    if (isOpen) {
      setForm({
        customerName: '',
        vehicleName: '',
        registrationNo: '',
        jobType: 'Periodic Service',
        technicianName: staff.length > 0 ? staff[0].name : 'Workshop Technician',
        bayNumber: 'Bay-1',
        labourCost: 0,
        notes: ''
      });
    }
  }, [isOpen, staff.length]);

  const handleSubmit = (e) => {
    e.preventDefault();
    const labour = Number(form.labourCost || 0);
    onSave({
      customerName: form.customerName.trim(),
      vehicleName: form.vehicleName.trim(),
      vin: form.registrationNo.trim().toUpperCase(),
      registrationNo: form.registrationNo.trim().toUpperCase(),
      jobType: form.jobType,
      complaint: form.notes.trim() || form.jobType,
      technicianName: form.technicianName,
      bayNumber: form.bayNumber,
      labourCost: labour,
      totalPartsCost: 0,
      totalBill: labour,
      estimatedCost: labour,
      status: 'In Progress',
      notes: form.notes.trim()
    });
    onClose();
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="New Workshop Job Card"
      subtitle="Open a service bay ticket for vehicle repair or scheduled maintenance"
      maxWidth="620px"
    >
      <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '14px' }}>
          <div className="form-group">
            <label className="form-label">Customer Name *</label>
            <input
              type="text"
              list="service-customers-list"
              placeholder="e.g. Rajesh Verma"
              className="form-input"
              value={form.customerName}
              onChange={(e) => setForm({ ...form, customerName: e.target.value })}
              required
            />
            <datalist id="service-customers-list">
              {customers.map(c => (
                <option key={c.id} value={c.name} />
              ))}
            </datalist>
          </div>

          <div className="form-group">
            <label className="form-label">Vehicle Make &amp; Model *</label>
            <input
              type="text"
              list="service-vehicles-list"
              placeholder="e.g. Hero Splendor+ / HF Deluxe"
              className="form-input"
              value={form.vehicleName}
              onChange={(e) => setForm({ ...form, vehicleName: e.target.value })}
              required
            />
            <datalist id="service-vehicles-list">
              {vehicles.map(v => (
                <option key={v.id} value={`${v.brand || v.make} ${v.model}`} />
              ))}
            </datalist>
          </div>

          <div className="form-group">
            <label className="form-label">Registration / Chassis No.</label>
            <input
              type="text"
              placeholder="e.g. CG-04-XX-1234"
              className="form-input"
              value={form.registrationNo}
              onChange={(e) => setForm({ ...form, registrationNo: e.target.value.toUpperCase() })}
            />
          </div>

          <div className="form-group">
            <label className="form-label">Service / Job Type *</label>
            <select
              className="form-select"
              value={form.jobType}
              onChange={(e) => setForm({ ...form, jobType: e.target.value })}
            >
              <option value="Free Service (1st / 2nd / 3rd)">Free Service (1st / 2nd / 3rd)</option>
              <option value="Periodic Service">Periodic Service &amp; Oil Change</option>
              <option value="Engine & Clutch Repair">Engine &amp; Clutch Repair</option>
              <option value="Brake & Suspension Work">Brake &amp; Suspension Work</option>
              <option value="Electrical & Battery Check">Electrical &amp; Battery Check</option>
              <option value="Accidental / Body Repair">Accidental / Body Repair</option>
              <option value="Washing & General Checkup">Washing &amp; General Checkup</option>
            </select>
          </div>

          <div className="form-group">
            <label className="form-label">Assigned Technician</label>
            <input
              type="text"
              list="service-tech-list"
              placeholder="Enter or select technician"
              className="form-input"
              value={form.technicianName}
              onChange={(e) => setForm({ ...form, technicianName: e.target.value })}
            />
            <datalist id="service-tech-list">
              <option value="Workshop Technician" />
              {staff.map(s => (
                <option key={s.id || s._id} value={s.name} />
              ))}
            </datalist>
          </div>

          <div className="form-group">
            <label className="form-label">Estimated Labour Charges (₹)</label>
            <input
              type="number"
              min="0"
              placeholder="0"
              className="form-input"
              value={form.labourCost}
              onChange={(e) => setForm({ ...form, labourCost: e.target.value })}
              required
            />
          </div>

          <div className="form-group" style={{ gridColumn: 'span 2' }}>
            <label className="form-label">Customer Complaint / Inspection Notes</label>
            <textarea
              rows={2}
              placeholder="Reported issue, odometer reading, parts to inspect..."
              className="form-textarea"
              value={form.notes}
              onChange={(e) => setForm({ ...form, notes: e.target.value })}
            />
          </div>
        </div>

        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', marginTop: '6px' }}>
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
            <Wrench size={15} />
            <span>Create Job Card</span>
          </button>
        </div>
      </form>
    </Modal>
  );
}
