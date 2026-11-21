import React, { useMemo } from 'react';
import Modal from '../Modal';
import { Clock, Receipt, Wrench, FileText } from 'lucide-react';

export default function CustomerHistoryModal({ isOpen, onClose, customer, sales = [], services = [], financeApps = [] }) {
  const custSales = useMemo(() => {
    if (!customer?.id) return [];
    return sales.filter(s => s.customer_id === customer.id || s.customerId === customer.id);
  }, [sales, customer?.id]);

  const custServices = useMemo(() => {
    if (!customer?.id) return [];
    return services.filter(s => s.customer_id === customer.id || s.customerId === customer.id);
  }, [services, customer?.id]);

  const custFinance = useMemo(() => {
    if (!customer?.id) return [];
    return financeApps.filter(f => f.customer_id === customer.id || f.customerId === customer.id);
  }, [financeApps, customer?.id]);

  const timeline = useMemo(() => {
    if (!customer) return [];
    let events = [];
    
    events.push({
      id: `add-${customer.id}`,
      date: customer.created_at || new Date().toISOString(),
      type: 'Added',
      icon: Clock,
      color: '#64748b',
      title: 'Customer Registered',
      desc: `Registered as ${customer.type || 'Standard'}`
    });

    custFinance.forEach(fin => {
      events.push({
        id: `fin-${fin.id}`,
        date: fin.application_date || fin.created_at,
        type: 'Finance',
        icon: FileText,
        color: '#7e22ce',
        title: `Loan Application #${fin.applicationNo || fin.application_number}`,
        desc: `Bank: ${fin.bank_name} - ${fin.status}`
      });
    });

    custSales.forEach(sale => {
      events.push({
        id: `sale-${sale.id}`,
        date: sale.sale_date || sale.created_at,
        type: 'Sale',
        icon: Receipt,
        color: '#16a34a',
        title: `Vehicle Purchase`,
        desc: `Amount: ₹${Number(sale.totalAmount || sale.total_amount || 0).toLocaleString('en-IN')}`
      });
    });

    custServices.forEach(srv => {
      events.push({
        id: `srv-${srv.id}`,
        date: srv.service_date || srv.created_at,
        type: 'Service',
        icon: Wrench,
        color: '#ea580c',
        title: `Service Job Card #${srv.ticketNo || srv.ticket_number}`,
        desc: `Amount: ₹${Number(srv.total_amount || 0).toLocaleString('en-IN')} - ${srv.status}`
      });
    });

    return events.sort((a, b) => new Date(b.date) - new Date(a.date));
  }, [customer, custSales, custServices, custFinance]);

  if (!customer) return null;

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={`Customer Profile 360° — ${customer.name || customer.customerName}`}
      subtitle={`Phone: ${customer.phone || customer.contact_number} | Email: ${customer.email || 'N/A'}`}
      maxWidth="800px"
    >
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 2fr', gap: '20px' }}>
        {/* Left Column: Summary */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          <div className="glass-card" style={{ padding: '16px' }}>
            <h4 style={{ fontSize: '0.9rem', marginBottom: '12px', color: '#0f172a' }}>Customer Summary</h4>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', fontSize: '0.8rem', color: '#475569' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span>Type:</span>
                <strong style={{ color: '#0f172a' }}>{customer.type || 'Standard'}</strong>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span>Address:</span>
                <strong style={{ color: '#0f172a' }}>{customer.address || customer.city || 'N/A'}</strong>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span>Total Purchases:</span>
                <strong style={{ color: '#16a34a' }}>{custSales.length}</strong>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span>Total Services:</span>
                <strong style={{ color: '#ea580c' }}>{custServices.length}</strong>
              </div>
            </div>
          </div>
          
          <div className="glass-card" style={{ padding: '16px' }}>
            <h4 style={{ fontSize: '0.9rem', marginBottom: '12px', color: '#0f172a' }}>Financial Value</h4>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', fontSize: '0.8rem', color: '#475569' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span>Lifetime Value (LTV):</span>
                <strong style={{ color: '#2563eb', fontSize: '1rem' }}>
                  ₹{(
                    custSales.reduce((acc, curr) => acc + Number(curr.totalAmount || curr.total_amount || 0), 0) +
                    custServices.reduce((acc, curr) => acc + Number(curr.total_amount || 0), 0)
                  ).toLocaleString('en-IN')}
                </strong>
              </div>
            </div>
          </div>
        </div>

        {/* Right Column: Timeline */}
        <div className="glass-card" style={{ padding: '20px', maxHeight: '500px', overflowY: 'auto' }}>
          <h3 style={{ fontSize: '1rem', fontWeight: 700, marginBottom: '20px', color: '#0f172a' }}>Engagement Timeline</h3>
          
          {timeline.length === 0 ? (
            <div style={{ textAlign: 'center', padding: '40px 20px', color: '#64748b' }}>
              No history recorded yet for this customer.
            </div>
          ) : (
            <div style={{ position: 'relative', borderLeft: '2px solid #e2e8f0', marginLeft: '12px', paddingLeft: '24px', display: 'flex', flexDirection: 'column', gap: '20px' }}>
              {timeline.map((event, index) => {
                const Icon = event.icon;
                return (
                  <div key={event.id} style={{ position: 'relative' }}>
                    <div style={{
                      position: 'absolute',
                      left: '-36px',
                      top: '0',
                      width: '24px',
                      height: '24px',
                      borderRadius: '50%',
                      background: '#ffffff',
                      border: `2px solid ${event.color}`,
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      color: event.color
                    }}>
                      <Icon size={12} />
                    </div>
                    <div>
                      <div style={{ fontSize: '0.75rem', color: '#64748b', marginBottom: '2px' }}>
                        {new Date(event.date).toLocaleString()}
                      </div>
                      <div style={{ fontSize: '0.9rem', fontWeight: 600, color: '#0f172a' }}>
                        {event.title}
                      </div>
                      <div style={{ fontSize: '0.8rem', color: '#475569', marginTop: '4px' }}>
                        {event.desc}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </Modal>
  );
}
