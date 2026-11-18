import React, { useState, useEffect } from 'react';
import Modal from '../Modal';
import { UserPlus, Save } from 'lucide-react';

export default function LeadModal({ isOpen, onClose, onSave, lead }) {
  const initialForm = {
    name: '',
    phone: '',
    vehicleInterest: '',
    priceQuoted: '',
    status: 'Warm',
    nextFollowUp: ''
  };

  const [form, setForm] = useState(initialForm);

  useEffect(() => {
    if (lead) {
      setForm({ ...lead, nextFollowUp: lead.nextFollowUp ? new Date(lead.nextFollowUp).toISOString().split('T')[0] : '' });
    } else {
      setForm(initialForm);
    }
  }, [lead, isOpen]);

  const handleSubmit = (e) => {
    e.preventDefault();
    onSave({
      ...form,
      priceQuoted: Number(form.priceQuoted || 0)
    });
    onClose();
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={lead ? 'Edit Enquiry / Lead' : 'Add New Enquiry / Lead'}
      subtitle="Track prospective customers and vehicle interests"
      maxWidth="500px"
    >
      <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr', gap: '14px' }}>
          
          <div className="form-group">
            <label className="form-label">Customer Name *</label>
            <input 
              type="text" 
              className="form-input" 
              placeholder="e.g. Rahul Sharma"
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              required
            />
          </div>

          <div className="form-group">
            <label className="form-label">Phone Number *</label>
            <input 
              type="text" 
              className="form-input" 
              placeholder="e.g. +91 9876543210"
              value={form.phone}
              onChange={(e) => setForm({ ...form, phone: e.target.value })}
              required
            />
          </div>

          <div className="form-group">
            <label className="form-label">Vehicle of Interest</label>
            <input 
              type="text" 
              className="form-input" 
              placeholder="e.g. Tata Nexon XZA+"
              value={form.vehicleInterest}
              onChange={(e) => setForm({ ...form, vehicleInterest: e.target.value })}
            />
          </div>

          <div className="form-group">
            <label className="form-label">Price Quoted (₹ INR)</label>
            <input 
              type="number" 
              className="form-input" 
              placeholder="e.g. 1150000"
              value={form.priceQuoted}
              onChange={(e) => setForm({ ...form, priceQuoted: e.target.value })}
            />
          </div>

          <div className="form-group">
            <label className="form-label">Lead Status</label>
            <select 
              className="form-select"
              value={form.status}
              onChange={(e) => setForm({ ...form, status: e.target.value })}
            >
              <option value="Hot">Hot (High Probability)</option>
              <option value="Warm">Warm (Interested)</option>
              <option value="Cold">Cold (Low Probability)</option>
              <option value="Lost">Lost / Dropped</option>
            </select>
          </div>

          <div className="form-group">
            <label className="form-label">Next Follow-Up Date</label>
            <input 
              type="date" 
              className="form-input" 
              value={form.nextFollowUp}
              onChange={(e) => setForm({ ...form, nextFollowUp: e.target.value })}
            />
          </div>

        </div>

        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', marginTop: '10px' }}>
          <button type="button" onClick={onClose} className="btn btn-secondary">
            Cancel
          </button>
          <button type="submit" className="btn btn-primary">
            <Save size={16} />
            <span>Save Lead</span>
          </button>
        </div>
      </form>
    </Modal>
  );
}
