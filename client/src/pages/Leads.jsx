import React, { useState } from 'react';
import { Search, Plus, UserPlus, Phone, Calendar, ArrowRight, Edit2, TrendingUp, CheckCircle2, Clock } from 'lucide-react';

export default function Leads({ enquiries = [], onAddLead, onEditLead }) {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');

  const filtered = enquiries.filter(l => {
    const q = search.toLowerCase();
    const matchSearch = (
      (l.name || l.customerName || '').toLowerCase().includes(q) ||
      (l.phone || l.customerPhone || '').toLowerCase().includes(q) ||
      (l.leadId || '').toLowerCase().includes(q) ||
      (l.vehicleInterest || '').toLowerCase().includes(q)
    );
    const matchStatus = statusFilter === 'ALL' || l.status === statusFilter;
    return matchSearch && matchStatus;
  });

  const hotCount = enquiries.filter(l => l.status === 'Hot').length;
  const warmCount = enquiries.filter(l => l.status === 'Warm').length;
  const totalQuoted = enquiries.reduce((sum, l) => sum + Number(l.priceQuoted || 0), 0);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-4 md:mb-6 w-full" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '12px' }}>
        <div>
          <h1 style={{ fontSize: '1.6rem', color: '#0f172a', letterSpacing: '-0.02em', margin: 0, fontWeight: 800 }}>
            Leads & Customer Enquiries
          </h1>
          <div style={{ fontSize: '0.85rem', color: '#64748b', marginTop: '4px' }}>
            Pipeline tracking, vehicle interest matching, price quotations and CRM follow-ups
          </div>
        </div>
        <div style={{ display: 'flex', gap: '10px' }}>
          <button onClick={onAddLead} className="flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-blue-600 text-white font-bold text-sm shadow-md hover:bg-blue-700 w-full sm:w-auto transition-all" style={{ padding: '9px 18px', fontSize: '0.9rem', display: 'flex', alignItems: 'center', gap: '8px' }}>
            <Plus size={16} /> + New Enquiry
          </button>
        </div>
      </div>

      {/* Metric Cards */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '16px' }}>
        <div className="glass-card stat-card" style={{ padding: '18px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ fontSize: '0.82rem', color: '#64748b', fontWeight: 600 }}>Total Active Inquiries</span>
            <div style={{ padding: '8px', borderRadius: '8px', background: 'rgba(56, 189, 248, 0.15)', color: '#0284c7' }}>
              <UserPlus size={18} />
            </div>
          </div>
          <div style={{ fontSize: '1.7rem', fontWeight: 800, color: '#0f172a', marginTop: '8px' }}>
            {enquiries.length}
          </div>
          <div style={{ fontSize: '0.78rem', color: '#0284c7', marginTop: '4px' }}>
            Total CRM Pipeline Prospects
          </div>
        </div>

        <div className="glass-card stat-card" style={{ padding: '18px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ fontSize: '0.82rem', color: '#64748b', fontWeight: 600 }}>Hot Enquiries (Ready to Buy)</span>
            <div style={{ padding: '8px', borderRadius: '8px', background: 'rgba(239, 68, 68, 0.15)', color: '#ef4444' }}>
              <TrendingUp size={18} />
            </div>
          </div>
          <div style={{ fontSize: '1.7rem', fontWeight: 800, color: '#ef4444', marginTop: '8px' }}>
            {hotCount}
          </div>
          <div style={{ fontSize: '0.78rem', color: '#ef4444', marginTop: '4px' }}>
            High Purchase Probability
          </div>
        </div>

        <div className="glass-card stat-card" style={{ padding: '18px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ fontSize: '0.82rem', color: '#64748b', fontWeight: 600 }}>Quoted Pipeline Value</span>
            <div style={{ padding: '8px', borderRadius: '8px', background: 'rgba(34, 197, 94, 0.15)', color: '#16a34a' }}>
              <CheckCircle2 size={18} />
            </div>
          </div>
          <div style={{ fontSize: '1.7rem', fontWeight: 800, color: '#16a34a', marginTop: '8px' }}>
            ₹{totalQuoted.toLocaleString('en-IN')}
          </div>
          <div style={{ fontSize: '0.78rem', color: '#16a34a', marginTop: '4px' }}>
            Cumulative Dealership Quotes
          </div>
        </div>
      </div>

      {/* Control Bar */}
      <div className="bg-white p-4 md:p-6 rounded-xl md:rounded-2xl shadow-sm border border-slate-200 w-full overflow-hidden" style={{ padding: '14px 18px', display: 'flex', gap: '12px', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between' }}>
        <div style={{ position: 'relative', flex: '1 1 240px', minWidth: '180px' }}>
          <Search size={16} style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)', color: '#64748b' }} />
          <input 
            type="text" 
            placeholder="Search leads by customer, phone, or vehicle..." 
            value={search}
            onChange={e => setSearch(e.target.value)}
            className="form-input"
            style={{ paddingLeft: '36px', height: '38px', fontSize: '0.85rem' }}
          />
        </div>

        <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
          {['ALL', 'Hot', 'Warm', 'Cold', 'Won', 'Lost'].map(s => (
            <button 
              key={s}
              onClick={() => setStatusFilter(s)}
              className={`filter-btn ${statusFilter === s ? 'active' : ''}`}
              style={{ fontSize: '0.8rem', padding: '6px 14px' }}
            >
              {s}
            </button>
          ))}
        </div>
      </div>

      {/* Table */}
      <div className="bg-white p-4 md:p-6 rounded-xl md:rounded-2xl shadow-sm border border-slate-200 w-full overflow-hidden" style={{ padding: '0', overflowX: 'auto' }}>
        <div className="w-full overflow-x-auto bg-white rounded-xl" style={{ border: 'none' }}>
          <table className="w-full text-left border-collapse whitespace-nowrap min-w-[600px]">
            <thead>
              <tr>
                <th>Lead ID</th>
                <th>Customer Info</th>
                <th>Vehicle of Interest</th>
                <th>Price Quoted</th>
                <th>Lead Status</th>
                <th>Next Follow-up</th>
                <th style={{ textAlign: 'right' }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan="7" style={{ textAlign: 'center', padding: '36px', color: '#64748b' }}>
                    No matching leads found. Click "+ New Enquiry" to add one.
                  </td>
                </tr>
              ) : (
                filtered.map((l, i) => (
                  <tr key={l.id || l._id || i}>
                    <td style={{ fontWeight: 700, color: '#0284c7' }}>{l.leadId || `ENQ-${i+1}`}</td>
                    <td>
                      <div style={{ fontWeight: 600, color: '#0f172a' }}>{l.name || l.customerName || 'Prospect'}</div>
                      <div style={{ fontSize: '0.75rem', color: '#64748b' }}>{l.phone || l.customerPhone || ''}</div>
                    </td>
                    <td>
                      <div style={{ fontWeight: 500 }}>{l.vehicleInterest || 'General Enquiry'}</div>
                      <div style={{ fontSize: '0.75rem', color: '#64748b' }}>Source: {l.leadSource || 'Walk-in'}</div>
                    </td>
                    <td style={{ fontWeight: 800, color: '#0f172a' }}>
                      ₹{Number(l.priceQuoted || 0).toLocaleString('en-IN')}
                    </td>
                    <td>
                      <span className={`badge ${l.status === 'Hot' ? 'badge-sold' : l.status === 'Warm' ? 'badge-transit' : l.status === 'Won' ? 'badge-success' : 'badge-neutral'}`}>
                        {l.status || 'Warm'}
                      </span>
                    </td>
                    <td style={{ fontSize: '0.85rem', color: '#64748b' }}>
                      {l.nextFollowUp ? new Date(l.nextFollowUp).toLocaleDateString('en-GB') : 'No Date Set'}
                    </td>
                    <td style={{ textAlign: 'right' }}>
                      {onEditLead && (
                        <button 
                          onClick={() => onEditLead(l)}
                          className="flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-white border border-slate-200 text-slate-700 font-bold text-sm shadow-sm hover:bg-slate-50 w-full sm:w-auto transition-all"
                          style={{ padding: '6px 12px', fontSize: '0.78rem', display: 'inline-flex', alignItems: 'center', gap: '5px' }}
                        >
                          <Edit2 size={13} /> Edit
                        </button>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
