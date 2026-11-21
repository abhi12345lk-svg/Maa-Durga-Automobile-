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
          <div className="glass-card bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 rounded-xl" style={{ padding: '16px' }}>
            <h4 className="text-sm font-bold text-slate-900 dark:text-white mb-3">Customer Summary</h4>
            <div className="flex flex-col gap-2 text-xs text-slate-600 dark:text-slate-300">
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span>Type:</span>
                <strong className="text-slate-900 dark:text-white font-bold">{customer.type || 'Standard'}</strong>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span>Address:</span>
                <strong className="text-slate-900 dark:text-white font-bold">{customer.address || customer.city || 'N/A'}</strong>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span>Total Purchases:</span>
                <strong className="text-emerald-600 dark:text-emerald-400 font-bold num-tabular">{custSales.length}</strong>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span>Total Services:</span>
                <strong className="text-amber-600 dark:text-amber-400 font-bold num-tabular">{custServices.length}</strong>
              </div>
            </div>
          </div>
          
          <div className="glass-card bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 rounded-xl" style={{ padding: '16px' }}>
            <h4 className="text-sm font-bold text-slate-900 dark:text-white mb-3">Financial Value</h4>
            <div className="flex flex-col gap-2 text-xs text-slate-600 dark:text-slate-300">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span>Lifetime Value (LTV):</span>
                <strong className="text-blue-600 dark:text-blue-400 font-black text-base num-tabular">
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
        <div className="glass-card bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 rounded-xl" style={{ padding: '20px', maxHeight: '500px', overflowY: 'auto' }}>
          <h3 className="text-base font-bold text-slate-900 dark:text-white mb-5">Engagement Timeline</h3>
          
          {timeline.length === 0 ? (
            <div className="text-center py-10 px-5 text-slate-500 dark:text-slate-400 text-sm">
              No history recorded yet for this customer.
            </div>
          ) : (
            <div className="relative border-l-2 border-slate-200 dark:border-slate-700 ml-3 pl-6 flex flex-col gap-5">
              {timeline.map((event, index) => {
                const Icon = event.icon;
                return (
                  <div key={event.id} style={{ position: 'relative' }}>
                    <div 
                      className="bg-white dark:bg-slate-900 shadow-xs"
                      style={{
                        position: 'absolute',
                        left: '-36px',
                        top: '0',
                        width: '24px',
                        height: '24px',
                        borderRadius: '50%',
                        border: `2px solid ${event.color}`,
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        color: event.color
                      }}
                    >
                      <Icon size={12} />
                    </div>
                    <div>
                      <div className="text-xs text-slate-500 dark:text-slate-400 mb-0.5 num-tabular font-medium">
                        {new Date(event.date).toLocaleString()}
                      </div>
                      <div className="text-sm font-bold text-slate-900 dark:text-white">
                        {event.title}
                      </div>
                      <div className="text-xs text-slate-600 dark:text-slate-300 mt-1">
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
