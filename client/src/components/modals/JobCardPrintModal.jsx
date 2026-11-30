import React, { useState, useEffect } from 'react';
import Modal from '../Modal';
import { Printer, Wrench, Car, CheckCircle2 } from 'lucide-react';
import { api } from '../../api';

export default function JobCardPrintModal({ isOpen, onClose, ticket, settings = {} }) {
  if (!ticket) return null;

  const handlePrint = () => {
    window.print();
  };

  const showroom = settings.showroom_name || settings.showroomName || settings.dealershipName || settings.dealership_name || 'Maa Durga Auto';
  const tagline = settings.tagline || 'Authorized Automobile Workshop & Dealership — Raipur (C.G.)';
  const address = settings.address || 'Bilaspur Road, Fafadih, Raipur, Chhattisgarh - 492009';
  const phone = settings.phone || settings.contactPhone || '';
  const email = settings.email || settings.contactEmail || 'contact@maadurgaautoraipur.in';
  const gstin = settings.gstin || settings.gstNumber || '';
  const currency = settings.currency_symbol || settings.currencySymbol || '₹';
  const logoUrl = settings.logo_url || settings.logoUrl;

  const ticketNo = ticket.repairId || ticket.ticketNo || ticket.ticket_number || `JC-${ticket._id || ticket.id}`;
  const regNo = ticket.registrationNumber || ticket.registration_no || ticket.regNo || 'N/A';
  const vehicleModel = ticket.vehicleName || ticket.vehicleModel || ticket.vehicle_model || 'Vehicle';
  const serviceType = ticket.repairDescription || ticket.serviceType || ticket.service_type || 'General Maintenance';
  const technician = ticket.technicianName || ticket.technician || ticket.assigned_technician || 'Workshop Team';
  const status = ticket.repairStatus || ticket.status || 'In Progress';
  const isCancelled = (status === 'Cancelled');
  const isWarranty = Boolean(ticket.isWarrantyClaim) || ticket.repairType === 'Warranty Claim (After-Sale Complaint)';

  const labour = Number(ticket.labourCharges || ticket.labour_charge || 0);
  const partsCharge = Number(ticket.partsCost || ticket.parts_charge || 0);
  const consumables = Number(ticket.consumables_charge || 0);
  const washing = Number(ticket.washing_charge || 0);
  const other = Number(ticket.otherRepairExpenses || ticket.other_charges || 0);
  const discount = Number(ticket.discount || 0);
  
  const totalCost = Number(ticket.totalRepairCost || ticket.estimatedCost || ticket.total_service_cost || ticket.total_amount || 0);
  const taxAmount = Number(ticket.tax_amount || 0);
  const grandTotal = Number(ticket.totalRepairCost || ticket.total_amount || totalCost);
  const paidAmount = Number(ticket.paid_amount || (ticket.paymentStatus === 'Paid' ? grandTotal : 0));
  const balanceDue = Number(ticket.balance_due !== undefined ? ticket.balance_due : (grandTotal - paidAmount));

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
            {(phone || email) && (
              <p style={{ fontSize: '0.8rem', color: '#64748b', margin: '2px 0' }}>
                {phone ? `Phone: ${phone}` : ''}{phone && email ? ' • ' : ''}{email ? `Email: ${email}` : ''}
              </p>
            )}
            {gstin ? <p style={{ fontSize: '0.72rem', color: '#64748b', margin: '2px 0' }}>GSTIN: <strong>{gstin}</strong></p> : null}
          </div>

          <div style={{ textAlign: 'right' }}>
            <span style={{
              display: 'inline-block',
              padding: '4px 10px',
              borderRadius: '6px',
              background: isCancelled ? '#fef2f2' : '#fff7ed',
              color: isCancelled ? '#dc2626' : '#ea580c',
              border: isCancelled ? '1px solid #fecaca' : '1px solid #ffedd5',
              fontWeight: 700,
              fontSize: '0.8rem',
              marginBottom: '6px'
            }}>
              {isCancelled ? '❌ CANCELLED / VOID' : 'JOB CARD / REPAIR ORDER'}
            </span>
            <div style={{ fontSize: '1.15rem', fontWeight: 800, color: '#0f172a' }}>
              {ticketNo}
            </div>
            <div style={{ fontSize: '0.78rem', color: '#64748b', marginTop: '2px' }}>
              Date: {ticket.repairDate ? new Date(ticket.repairDate).toLocaleDateString('en-IN') : (ticket.service_date || ticket.created_at?.split('T')[0] || new Date().toISOString().split('T')[0])}
            </div>
            <div style={{ fontSize: '0.78rem', color: '#64748b' }}>
              Status: <strong style={{ color: isCancelled ? '#dc2626' : (status === 'Completed' || status === 'Work Completed' ? '#16a34a' : '#ea580c') }}>{status}</strong>
            </div>
          </div>
        </div>

        {/* Cancelled Banner if Job Card was voided */}
        {isCancelled && (
          <div style={{
            padding: '12px 16px',
            background: '#fef2f2',
            border: '2px dashed #ef4444',
            borderRadius: '8px',
            color: '#991b1b',
            marginBottom: '20px',
            textAlign: 'center'
          }}>
            <div style={{ fontSize: '1.05rem', fontWeight: 900, letterSpacing: '1px' }}>
              ⚠️ VOID / CANCELLED WORKSHOP JOB CARD
            </div>
            <div style={{ fontSize: '0.8rem', marginTop: '4px' }}>
              Cancelled on {ticket.cancelledAt ? new Date(ticket.cancelledAt).toLocaleString('en-IN') : 'N/A'} {ticket.cancelledBy ? `by ${ticket.cancelledBy}` : ''}.
              {ticket.cancellationReason && ` Reason: "${ticket.cancellationReason}"`}
            </div>
            <div style={{ fontSize: '0.75rem', color: '#b91c1c', marginTop: '2px' }}>
              All consumed spare parts stock has been restored to warehouse inventory. Vehicle landed repair costs have been reconciled.
            </div>
          </div>
        )}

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
              {ticket.customerName || ticket.customer_name || 'Showroom Stock Vehicle'}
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
              {vehicleModel}
            </div>
            <div style={{ fontSize: '0.8rem', color: '#475569', fontFamily: 'monospace' }}>
              Reg: <strong>{regNo}</strong> {ticket.vin ? `| VIN: ${ticket.vin}` : ''}
            </div>
            <div style={{ fontSize: '0.8rem', color: '#475569' }}>
              Category: {ticket.repairType || (isWarranty ? '30-Day Warranty Claim' : 'Pre-Delivery Refurbishment')}
            </div>
          </div>
        </div>

        {/* Service Scope */}
        <div style={{ marginBottom: '20px' }}>
          <div style={{ fontSize: '0.75rem', fontWeight: 700, color: '#64748b', textTransform: 'uppercase', marginBottom: '8px' }}>
            Service Description & Scope
          </div>
          <div style={{ background: '#f1f5f9', padding: '12px', borderRadius: '6px', fontSize: '0.85rem', color: '#334155', border: '1px solid #e2e8f0' }}>
            <strong>{serviceType}</strong>
            {ticket.complaint && <p style={{ marginTop: '4px', color: '#64748b' }}>Complaint: {ticket.complaint}</p>}
            {ticket.remarks && <p style={{ marginTop: '4px', color: '#64748b' }}>Remarks: {ticket.remarks}</p>}
          </div>
          <div style={{ marginTop: '8px', fontSize: '0.8rem', color: '#64748b' }}>
            Lead Technician: <strong>{technician}</strong> {ticket.bayNumber ? `· Bay: ${ticket.bayNumber}` : ''}
          </div>
        </div>

        {/* Spare Parts Fitted Table */}
        {Array.isArray(ticket.sparePartsUsed) && ticket.sparePartsUsed.length > 0 && (
          <div style={{ marginBottom: '20px' }}>
            <div style={{ fontSize: '0.75rem', fontWeight: 700, color: '#64748b', textTransform: 'uppercase', marginBottom: '8px' }}>
              Spare Parts & Materials Fitted
            </div>
            <table style={{ width: '100%', fontSize: '0.8rem', borderCollapse: 'collapse', border: '1px solid #e2e8f0' }}>
              <thead>
                <tr style={{ background: '#f8fafc', borderBottom: '1px solid #e2e8f0', textAlign: 'left', color: '#475569' }}>
                  <th style={{ padding: '8px 10px' }}>Part Name</th>
                  <th style={{ padding: '8px 10px', textAlign: 'center' }}>Qty</th>
                  <th style={{ padding: '8px 10px', textAlign: 'right' }}>Unit Cost</th>
                  <th style={{ padding: '8px 10px', textAlign: 'right' }}>Total</th>
                  {isCancelled && <th style={{ padding: '8px 10px', textAlign: 'center' }}>Stock Status</th>}
                </tr>
              </thead>
              <tbody>
                {ticket.sparePartsUsed.map((p, idx) => (
                  <tr key={idx} style={{ borderBottom: '1px solid #f1f5f9' }}>
                    <td style={{ padding: '8px 10px', fontWeight: 600 }}>{p.partName || p.partId}</td>
                    <td style={{ padding: '8px 10px', textAlign: 'center' }}>{p.quantity}</td>
                    <td style={{ padding: '8px 10px', textAlign: 'right' }}>{currency}{Number(p.unitCost || 0).toLocaleString('en-IN')}</td>
                    <td style={{ padding: '8px 10px', textAlign: 'right', fontWeight: 700 }}>{currency}{Number(p.totalCost || (p.quantity * (p.unitCost || 0))).toLocaleString('en-IN')}</td>
                    {isCancelled && (
                      <td style={{ padding: '8px 10px', textAlign: 'center', color: '#16a34a', fontSize: '0.72rem', fontWeight: 600 }}>
                        Restored to Stock
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* Costing / Bill Breakdown */}
        {status === 'Completed' || status === 'Work Completed' || isCancelled || totalCost > 0 ? (
          <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: '24px' }}>
            <div style={{ width: '100%', maxWidth: '340px', display: 'flex', flexDirection: 'column', gap: '6px' }}>
              {isCancelled && (
                <div style={{ fontSize: '0.75rem', color: '#dc2626', fontWeight: 700, paddingBottom: '4px', borderBottom: '1px solid #fecaca', marginBottom: '4px' }}>
                  * Historical Record: Voided / Reconciled on Cancellation
                </div>
              )}
              {isWarranty && (
                <div style={{ fontSize: '0.75rem', color: '#7e22ce', fontWeight: 700, paddingBottom: '4px', borderBottom: '1px solid #e9d5ff', marginBottom: '4px' }}>
                  🛡️ 100% Dealership Warranty Expense (Zero Customer Liability)
                </div>
              )}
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
              {taxAmount > 0 && (
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.85rem', color: '#64748b' }}>
                  <span>Taxes (GST):</span>
                  <span style={{ color: '#0f172a' }}>{currency}{taxAmount.toLocaleString('en-IN')}</span>
                </div>
              )}
              
              <div style={{
                display: 'flex',
                justifyContent: 'space-between',
                fontSize: '1.1rem',
                fontWeight: 800,
                color: isCancelled ? '#dc2626' : '#0f172a',
                borderTop: '2px solid #e2e8f0',
                paddingTop: '8px',
                marginTop: '4px'
              }}>
                <span>{isCancelled ? 'Void Total:' : 'Total Repair Bill:'}</span>
                <span>{currency}{grandTotal.toLocaleString('en-IN')}</span>
              </div>
              
              {!isCancelled && !isWarranty && (
                <>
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
                </>
              )}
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
