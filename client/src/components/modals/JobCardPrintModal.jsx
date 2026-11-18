import React, { useState, useEffect } from 'react';
import Modal from '../Modal';
import { Printer, Wrench, Car, CheckCircle2 } from 'lucide-react';
import { api } from '../../api';

export default function JobCardPrintModal({ isOpen, onClose, ticket, settings = {} }) {
  if (!ticket) return null;

  const handlePrint = () => {
    window.print();
  };

  const showroom = settings.showroom_name || settings.showroomName || 'Apex Horizon Motors';
  const tagline = settings.tagline || 'Authorized Automobile Workshop & Dealership';
  const address = settings.address || 'Plot 42, Bandra-Kurla Complex, Bandra East, Mumbai 400051';
  const phone = settings.phone || '+91 98200 12345';
  const email = settings.email || 'service@apexhorizonmotors.in';
  const gstin = settings.gstin || '27AAACA9928P1Z8';
  const currency = settings.currency_symbol || settings.currencySymbol || '₹';
  const logoUrl = settings.logo_url || settings.logoUrl;

  const labour = Number(ticket.labour_charge || 0);
  const partsCharge = Number(ticket.parts_charge || 0);
  const consumables = Number(ticket.consumables_charge || 0);
  const washing = Number(ticket.washing_charge || 0);
  const other = Number(ticket.other_charges || 0);
  const discount = Number(ticket.discount || 0);
  
  const totalCost = Number(ticket.estimatedCost || ticket.total_service_cost || ticket.total_amount || 0);
  const taxAmount = Number(ticket.tax_amount || 0);
  const grandTotal = Number(ticket.total_amount || totalCost);
  const paidAmount = Number(ticket.paid_amount || 0);
  const balanceDue = Number(ticket.balance_due || (grandTotal - paidAmount));

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Print Workshop Job Card & Bill"
      subtitle={`Ticket Ref: ${ticket.ticketNo || ticket.ticket_number || ticket.id}`}
      maxWidth="760px"
    >
      <div className="printable-invoice" style={{
        background: '#ffffff',
        border: '1px solid #e2e8f0',
        borderRadius: '10px',
        padding: '28px',
        color: '#0f172a'
      }}>
        {/* Dealership Header */}
        <div style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'flex-start',
          borderBottom: '2px solid #ea580c',
          paddingBottom: '16px',
          marginBottom: '20px',
          flexWrap: 'wrap',
          gap: '12px'
        }}>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '4px' }}>
              {logoUrl ? (
                <img 
                  src={logoUrl.startsWith('/') ? logoUrl : `/${logoUrl}`} 
                  alt={showroom} 
                  style={{ maxHeight: '40px', maxWidth: '140px', objectFit: 'contain' }}
                  onError={(e) => { e.target.style.display = 'none'; }}
                />
              ) : (
                <div style={{
                  width: '32px',
                  height: '32px',
                  borderRadius: '6px',
                  background: '#ea580c',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  color: '#fff'
                }}>
                  <Wrench size={18} />
                </div>
              )}
              <div>
                <h2 style={{ fontSize: '1.25rem', fontWeight: 800, color: '#0f172a', margin: 0 }}>
                  {showroom}
                </h2>
                <div style={{ fontSize: '0.72rem', color: '#64748b' }}>{tagline}</div>
              </div>
            </div>
            <p style={{ fontSize: '0.8rem', color: '#64748b', margin: '2px 0' }}>{address}</p>
            <p style={{ fontSize: '0.8rem', color: '#64748b', margin: '2px 0' }}>Phone: {phone} • Email: {email}</p>
            <p style={{ fontSize: '0.72rem', color: '#64748b', margin: '2px 0' }}>GSTIN: <strong>{gstin}</strong></p>
          </div>

          <div style={{ textAlign: 'right' }}>
            <span style={{
              display: 'inline-block',
              padding: '4px 10px',
              borderRadius: '6px',
              background: '#fff7ed',
              color: '#ea580c',
              border: '1px solid #ffedd5',
              fontWeight: 700,
              fontSize: '0.8rem',
              marginBottom: '6px'
            }}>
              JOB CARD / REPAIR ORDER
            </span>
            <div style={{ fontSize: '1.15rem', fontWeight: 800, color: '#0f172a' }}>
              {ticket.ticketNo || ticket.ticket_number || `JC-${ticket.id}`}
            </div>
            <div style={{ fontSize: '0.78rem', color: '#64748b', marginTop: '2px' }}>
              Date: {ticket.service_date || ticket.created_at?.split('T')[0] || new Date().toISOString().split('T')[0]}
            </div>
            <div style={{ fontSize: '0.78rem', color: '#64748b' }}>
              Status: <strong style={{ color: ticket.status === 'Completed' || ticket.status === 'Work Completed' ? '#16a34a' : '#ea580c' }}>{ticket.status}</strong>
            </div>
          </div>
        </div>

        {/* Customer & Vehicle Info */}
        <div style={{
          display: 'grid',
          gridTemplateColumns: '1fr 1fr',
          gap: '20px',
          marginBottom: '20px',
          background: '#f8fafc',
          padding: '14px 18px',
          borderRadius: '6px',
          border: '1px solid #e2e8f0'
        }}>
          <div>
            <div style={{ fontSize: '0.7rem', fontWeight: 700, color: '#64748b', textTransform: 'uppercase', marginBottom: '4px' }}>
              Customer Details
            </div>
            <div style={{ fontSize: '0.95rem', fontWeight: 700, color: '#0f172a' }}>
              {ticket.customerName || ticket.customer_name}
            </div>
            <div style={{ fontSize: '0.8rem', color: '#475569' }}>
              Contact: {ticket.customerPhone || ticket.customer_phone || 'N/A'}
            </div>
          </div>

          <div>
            <div style={{ fontSize: '0.7rem', fontWeight: 700, color: '#64748b', textTransform: 'uppercase', marginBottom: '4px' }}>
              Vehicle Details
            </div>
            <div style={{ fontSize: '0.95rem', fontWeight: 700, color: '#0f172a' }}>
              {ticket.vehicleModel || ticket.vehicle_model}
            </div>
            <div style={{ fontSize: '0.8rem', color: '#475569', fontFamily: 'monospace' }}>
              Reg: {ticket.registration_no || 'N/A'} | VIN: {ticket.vin || 'N/A'}
            </div>
            <div style={{ fontSize: '0.8rem', color: '#475569' }}>
              Odometer: {Number(ticket.odometer_km || 0).toLocaleString('en-IN')} KM
            </div>
          </div>
        </div>

        {/* Service Scope */}
        <div style={{ marginBottom: '20px' }}>
          <div style={{ fontSize: '0.75rem', fontWeight: 700, color: '#64748b', textTransform: 'uppercase', marginBottom: '8px' }}>
            Service Description & Scope
          </div>
          <div style={{ background: '#f1f5f9', padding: '12px', borderRadius: '6px', fontSize: '0.85rem', color: '#334155', border: '1px solid #e2e8f0' }}>
            <strong>{ticket.serviceType || ticket.service_type || 'General Maintenance'}</strong>
            {ticket.notes && <p style={{ marginTop: '4px', color: '#64748b' }}>Notes: {ticket.notes}</p>}
          </div>
          <div style={{ marginTop: '8px', fontSize: '0.8rem', color: '#64748b' }}>
            Lead Technician: <strong>{ticket.technician || ticket.assigned_technician || 'Workshop Team'}</strong>
          </div>
        </div>

        {/* Costing / Bill Breakdown */}
        {ticket.status === 'Completed' || ticket.status === 'Work Completed' ? (
          <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: '24px' }}>
            <div style={{ width: '100%', maxWidth: '340px', display: 'flex', flexDirection: 'column', gap: '6px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.85rem', color: '#64748b' }}>
                <span>Labour Charges:</span>
                <span style={{ color: '#0f172a' }}>{currency}{labour.toLocaleString('en-IN')}</span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.85rem', color: '#64748b' }}>
                <span>Parts & Spares:</span>
                <span style={{ color: '#0f172a' }}>{currency}{partsCharge.toLocaleString('en-IN')}</span>
              </div>
              {consumables > 0 && (
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.85rem', color: '#64748b' }}>
                  <span>Consumables:</span>
                  <span style={{ color: '#0f172a' }}>{currency}{consumables.toLocaleString('en-IN')}</span>
                </div>
              )}
              {washing > 0 && (
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.85rem', color: '#64748b' }}>
                  <span>Washing & Cleaning:</span>
                  <span style={{ color: '#0f172a' }}>{currency}{washing.toLocaleString('en-IN')}</span>
                </div>
              )}
              {other > 0 && (
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.85rem', color: '#64748b' }}>
                  <span>Other Charges:</span>
                  <span style={{ color: '#0f172a' }}>{currency}{other.toLocaleString('en-IN')}</span>
                </div>
              )}
              {discount > 0 && (
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.85rem', color: '#dc2626' }}>
                  <span>Discount:</span>
                  <span>-{currency}{discount.toLocaleString('en-IN')}</span>
                </div>
              )}
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.85rem', color: '#64748b' }}>
                <span>Taxes (GST):</span>
                <span style={{ color: '#0f172a' }}>{currency}{taxAmount.toLocaleString('en-IN')}</span>
              </div>
              
              <div style={{
                display: 'flex',
                justifyContent: 'space-between',
                fontSize: '1.1rem',
                fontWeight: 800,
                color: '#0f172a',
                borderTop: '2px solid #e2e8f0',
                paddingTop: '8px',
                marginTop: '4px'
              }}>
                <span>Grand Total:</span>
                <span>{currency}{grandTotal.toLocaleString('en-IN')}</span>
              </div>
              
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.88rem', color: '#16a34a', fontWeight: 600 }}>
                <span>Paid Amount:</span>
                <span>{currency}{paidAmount.toLocaleString('en-IN')}</span>
              </div>
              <div style={{
                display: 'flex',
                justifyContent: 'space-between',
                fontSize: '1rem',
                fontWeight: 800,
                color: balanceDue <= 0 ? '#16a34a' : '#ea580c',
                borderTop: '1px dashed #cbd5e1',
                paddingTop: '6px'
              }}>
                <span>Balance Due:</span>
                <span>{balanceDue <= 0 ? '₹0.00' : `${currency}${balanceDue.toLocaleString('en-IN')}`}</span>
              </div>
            </div>
          </div>
        ) : (
          <div style={{ padding: '16px', background: '#fff7ed', border: '1px dashed #fdba74', borderRadius: '6px', textAlign: 'center', marginBottom: '24px' }}>
            <h4 style={{ color: '#c2410c', margin: '0 0 4px 0', fontSize: '0.95rem' }}>Service In Progress</h4>
            <p style={{ color: '#ea580c', fontSize: '0.8rem', margin: 0 }}>
              Estimated Cost: <strong>{currency}{totalCost.toLocaleString('en-IN')}</strong>
            </p>
            <p style={{ color: '#9a3412', fontSize: '0.75rem', margin: '4px 0 0 0' }}>Final bill breakdown will be available once the work is marked as Completed.</p>
          </div>
        )}

        {/* Footer */}
        <div style={{
          display: 'grid',
          gridTemplateColumns: '1fr 1fr',
          gap: '30px',
          paddingTop: '30px',
          marginTop: '20px',
          borderTop: '1px solid #e2e8f0',
          fontSize: '0.75rem',
          color: '#64748b'
        }}>
          <div>
            <div style={{ borderBottom: '1px solid #94a3b8', height: '32px', width: '80%', marginBottom: '6px' }}></div>
            <div style={{ fontWeight: 600, color: '#0f172a' }}>Service Advisor Signature</div>
          </div>
          <div>
            <div style={{ borderBottom: '1px solid #94a3b8', height: '32px', width: '80%', marginBottom: '6px' }}></div>
            <div style={{ fontWeight: 600, color: '#0f172a' }}>Customer Signature</div>
            <div style={{ fontSize: '0.7rem' }}>I authorize the repairs and acknowledge receipt</div>
          </div>
        </div>
      </div>

      <div style={{ marginTop: '20px', display: 'flex', justifyContent: 'flex-end', gap: '10px' }} className="no-print">
        <button onClick={onClose} className="btn btn-secondary">
          Close
        </button>
        <button onClick={handlePrint} className="btn btn-primary" style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
          <Printer size={15} />
          <span>Print / PDF Job Card</span>
        </button>
      </div>
    </Modal>
  );
}
