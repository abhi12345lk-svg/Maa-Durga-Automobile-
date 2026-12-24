import React, { useMemo } from 'react';
import Modal from '../Modal';
import { Clock, Receipt, Wrench, FileText } from 'lucide-react';

export default function VehicleHistoryModal({ isOpen, onClose, vehicle, sales = [], services = [], financeApps = [] }) {
  const vehicleSales = useMemo(() => {
    if (!vehicle) return [];
    const vid = String(vehicle._id || vehicle.id || '');
    const vreg = String(vehicle.registration_no || vehicle.registrationNumber || '').trim().toUpperCase();
    return sales.filter(s => {
      const sid = String(s.vehicle_id || s.linkedVehicleId || s.vehicleId || '');
      const sreg = String(s.registrationNumber || s.registration_no || '').trim().toUpperCase();
      return (vid && sid && sid === vid) || (vreg && sreg && sreg === vreg);
    });
  }, [sales, vehicle]);

  const vehicleServices = useMemo(() => {
    if (!vehicle) return [];
    const vid = String(vehicle._id || vehicle.id || '');
    const vreg = String(vehicle.registration_no || vehicle.registrationNumber || '').trim().toUpperCase();
    return services.filter(s => {
      const sid = String(s.vehicle_id || s.linkedVehicleId || s.vehicleId || '');
      const sreg = String(s.registrationNumber || s.registration_no || '').trim().toUpperCase();
      return (vid && sid && sid === vid) || (vreg && sreg && sreg === vreg);
    });
  }, [services, vehicle]);

  const vehicleFinance = useMemo(() => {
    if (!vehicle?.id) return [];
    return financeApps.filter(f => f.vehicle_id === vehicle.id);
  }, [financeApps, vehicle?.id]);

  const timeline = useMemo(() => {
    if (!vehicle) return [];
    let events = [];
    
    events.push({
      id: `add-${vehicle.id}`,
      date: vehicle.createdAt || vehicle.created_at || new Date().toISOString(),
      type: 'Added',
      icon: Clock,
      color: '#64748b',
      title: 'Vehicle Added to Inventory',
      desc: `Registered as ${vehicle.lifecycle_stage || 'Available'}`
    });

    vehicleServices.forEach(srv => {
      const amt = Number(srv.totalRepairCost ?? srv.totalCost ?? srv.total_amount ?? 0);
      const ref = srv.repairId || srv.ticketNo || srv.ticket_number || 'Job Card';
      const descText = srv.repairDescription || srv.description || '';
      const wfLabel =
        srv.workflowType === 'WARRANTY_CLAIM' || srv.isWarrantyClaim ? 'Warranty Claim (30-Day)' :
        srv.workflowType === 'PRE_DELIVERY_REFURBISHMENT' ? 'Pre-Delivery' : 'Customer Workshop';
      events.push({
        id: `srv-${srv._id || srv.id || ref}`,
        date: srv.repairDate || srv.service_date || srv.createdAt || srv.created_at,
        type: 'Service',
        icon: Wrench,
        color: '#ea580c',
        title: `[${wfLabel}] Job Card #${ref}${descText ? ` — ${descText}` : ''}`,
        desc: `Parts: ₹${Number(srv.partsCost || 0).toLocaleString('en-IN')} | Labour: ₹${Number(srv.labourCharges || 0).toLocaleString('en-IN')} | Total: ₹${amt.toLocaleString('en-IN')} · ${srv.repairStatus || srv.status || 'Completed'}`,
        partsList: Array.isArray(srv.partsUsed) ? srv.partsUsed : []
      });
    });

    vehicleFinance.forEach(fin => {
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

    vehicleSales.forEach(sale => {
      events.push({
        id: `sale-${sale._id || sale.id || sale.saleId}`,
        date: sale.saleDate || sale.sale_date || sale.createdAt || sale.created_at || new Date().toISOString(),
        type: 'Sale',
        icon: Receipt,
        color: '#16a34a',
        title: `Vehicle Sold`,
        desc: `Customer: ${sale.customerName || sale.customer_name} | Amount: ₹${Number(sale.totalAmount || sale.total_amount || 0).toLocaleString('en-IN')}`
      });
    });

    return events.sort((a, b) => new Date(b.date) - new Date(a.date));
  }, [vehicle, vehicleSales, vehicleServices, vehicleFinance]);

  if (!vehicle) return null;

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={`Vehicle History — ${vehicle.brand} ${vehicle.model}`}
      subtitle={`VIN: ${vehicle.vin || 'N/A'} | Reg: ${vehicle.registration_no || 'N/A'}`}
      maxWidth="960px"
    >
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 2.2fr', gap: '20px' }}>
        {/* Left Column: Summary */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          <div className="glass-card bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 rounded-xl" style={{ padding: '16px' }}>
            <h4 className="text-sm font-bold text-slate-900 dark:text-white mb-3">Vehicle Details</h4>
            <div className="flex flex-col gap-2 text-xs text-slate-600 dark:text-slate-300">
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span>Status:</span>
                <strong className="text-slate-900 dark:text-white font-bold">{vehicle.status}</strong>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span>Odometer:</span>
                <strong className="text-slate-900 dark:text-white font-bold num-tabular">{Number(vehicle.odometer_km || 0).toLocaleString('en-IN')} KM</strong>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span>Purchased:</span>
                <strong className="text-slate-900 dark:text-white font-bold num-tabular">₹{Number(vehicle.purchase_price || 0).toLocaleString('en-IN')}</strong>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span>Landed Cost:</span>
                <strong className="text-rose-600 dark:text-rose-400 font-bold num-tabular">₹{Number(vehicle.total_cost || vehicle.purchase_price || 0).toLocaleString('en-IN')}</strong>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span>Selling Price:</span>
                <strong className="text-emerald-600 dark:text-emerald-400 font-bold num-tabular">₹{Number(vehicle.price || vehicle.selling_price || 0).toLocaleString('en-IN')}</strong>
              </div>
            </div>
          </div>
          
          <div className="glass-card bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 rounded-xl" style={{ padding: '16px' }}>
            <h4 className="text-sm font-bold text-slate-900 dark:text-white mb-3">Activity Summary</h4>
            <div className="flex flex-col gap-2 text-xs text-slate-600 dark:text-slate-300">
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span>Sales Status:</span>
                <strong className={`font-bold ${vehicleSales.length > 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-blue-600 dark:text-blue-400'}`}>
                  {vehicleSales.length > 0 ? 'Sold' : 'In Stock'}
                </strong>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span>Service Visits:</span>
                <strong className="text-slate-900 dark:text-white font-bold num-tabular">{vehicleServices.length}</strong>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span>Finance Records:</span>
                <strong className="text-slate-900 dark:text-white font-bold num-tabular">{vehicleFinance.length}</strong>
              </div>
            </div>
          </div>
        </div>

        {/* Right Column: Timeline */}
        <div className="glass-card bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 rounded-xl" style={{ padding: '20px', maxHeight: '580px', overflowY: 'auto' }}>
          <h3 className="text-base font-bold text-slate-900 dark:text-white mb-5">Lifecycle Timeline</h3>
          
          {timeline.length === 0 ? (
            <div className="text-center py-10 px-5 text-slate-500 dark:text-slate-400 text-sm">
              No history recorded yet for this vehicle.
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
                      {event.partsList && event.partsList.length > 0 && (
                        <div className="mt-1.5 flex flex-wrap gap-1.5">
                          {event.partsList.map((pt, idx) => (
                            <span
                              key={idx}
                              className="inline-flex items-center px-2 py-0.5 rounded text-[11px] font-medium bg-orange-50 text-orange-800 border border-orange-200 dark:bg-orange-950/40 dark:text-orange-300 dark:border-orange-800"
                            >
                              {pt.name || pt.partName || 'Part'} (Qty: {pt.quantity || 1})
                            </span>
                          ))}
                        </div>
                      )}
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
