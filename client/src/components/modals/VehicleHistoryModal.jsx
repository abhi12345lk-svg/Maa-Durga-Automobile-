import React, { useMemo } from 'react';
import Modal from '../Modal';
import { Clock, Receipt, Wrench, FileText, CalendarClock } from 'lucide-react';

export default function VehicleHistoryModal({ isOpen, onClose, vehicle, sales = [], services = [], testdrives = [], pdiList = [], financeApps = [] }) {
  const vehicleSales = useMemo(() => {
    if (!vehicle?.id) return [];
    return sales.filter(s => s.vehicle_id === vehicle.id);
  }, [sales, vehicle?.id]);

  const vehicleServices = useMemo(() => {
    if (!vehicle?.id) return [];
    return services.filter(s => s.vehicle_id === vehicle.id);
  }, [services, vehicle?.id]);

  const vehicleTestDrives = useMemo(() => {
    if (!vehicle?.id) return [];
    return testdrives.filter(t => t.vehicle_id === vehicle.id);
  }, [testdrives, vehicle?.id]);

  const vehiclePDI = useMemo(() => {
    if (!vehicle?.id) return [];
    return pdiList.filter(p => p.vehicle_id === vehicle.id);
  }, [pdiList, vehicle?.id]);

  const vehicleFinance = useMemo(() => {
    if (!vehicle?.id) return [];
    return financeApps.filter(f => f.vehicle_id === vehicle.id);
  }, [financeApps, vehicle?.id]);

  const timeline = useMemo(() => {
    if (!vehicle) return [];
    let events = [];
    
    events.push({
      id: `add-${vehicle.id}`,
      date: vehicle.created_at || new Date().toISOString(),
      type: 'Added',
      icon: Clock,
      color: '#64748b',
      title: 'Vehicle Added to Inventory',
      desc: `Registered as ${vehicle.lifecycle_stage || 'Available'}`
    });

    vehicleTestDrives.forEach(td => {
      events.push({
        id: `td-${td.id}`,
        date: td.date || td.created_at,
        type: 'Test Drive',
        icon: CalendarClock,
        color: '#d97706',
        title: `Test Drive by ${td.customerName || td.customer_name}`,
        desc: `Status: ${td.status}`
      });
    });

    vehiclePDI.forEach(pdi => {
      events.push({
        id: `pdi-${pdi.id}`,
        date: pdi.inspection_date || pdi.created_at,
        type: 'Inspection',
        icon: FileText,
        color: '#2563eb',
        title: `PDI Inspection - ${pdi.overall_status}`,
        desc: `Inspector: ${pdi.inspector_name}`
      });
    });

    vehicleServices.forEach(srv => {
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
        id: `sale-${sale.id}`,
        date: sale.sale_date || sale.created_at,
        type: 'Sale',
        icon: Receipt,
        color: '#16a34a',
        title: `Vehicle Sold`,
        desc: `Customer: ${sale.customerName || sale.customer_name} | Amount: ₹${Number(sale.totalAmount || sale.total_amount || 0).toLocaleString('en-IN')}`
      });
    });

    return events.sort((a, b) => new Date(b.date) - new Date(a.date));
  }, [vehicle, vehicleSales, vehicleServices, vehicleTestDrives, vehiclePDI, vehicleFinance]);

  if (!vehicle) return null;

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={`Vehicle History — ${vehicle.brand} ${vehicle.model}`}
      subtitle={`VIN: ${vehicle.vin || 'N/A'} | Reg: ${vehicle.registration_no || 'N/A'}`}
      maxWidth="800px"
    >
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 2fr', gap: '20px' }}>
        {/* Left Column: Summary */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          <div className="glass-card" style={{ padding: '16px' }}>
            <h4 style={{ fontSize: '0.9rem', marginBottom: '12px', color: '#0f172a' }}>Vehicle Details</h4>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', fontSize: '0.8rem', color: '#475569' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span>Status:</span>
                <strong style={{ color: '#0f172a' }}>{vehicle.status}</strong>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span>Odometer:</span>
                <strong style={{ color: '#0f172a' }}>{Number(vehicle.odometer_km || 0).toLocaleString('en-IN')} KM</strong>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span>Purchased:</span>
                <strong style={{ color: '#0f172a' }}>₹{Number(vehicle.purchase_price || 0).toLocaleString('en-IN')}</strong>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span>Landed Cost:</span>
                <strong style={{ color: '#dc2626' }}>₹{Number(vehicle.total_cost || vehicle.purchase_price || 0).toLocaleString('en-IN')}</strong>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span>Selling Price:</span>
                <strong style={{ color: '#16a34a' }}>₹{Number(vehicle.price || vehicle.selling_price || 0).toLocaleString('en-IN')}</strong>
              </div>
            </div>
          </div>
          
          <div className="glass-card" style={{ padding: '16px' }}>
            <h4 style={{ fontSize: '0.9rem', marginBottom: '12px', color: '#0f172a' }}>Activity Summary</h4>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', fontSize: '0.8rem', color: '#475569' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span>Test Drives:</span>
                <strong style={{ color: '#0f172a' }}>{vehicleTestDrives.length}</strong>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span>Inspections:</span>
                <strong style={{ color: '#0f172a' }}>{vehiclePDI.length}</strong>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span>Service Visits:</span>
                <strong style={{ color: '#0f172a' }}>{vehicleServices.length}</strong>
              </div>
            </div>
          </div>
        </div>

        {/* Right Column: Timeline */}
        <div className="glass-card" style={{ padding: '20px', maxHeight: '500px', overflowY: 'auto' }}>
          <h3 style={{ fontSize: '1rem', fontWeight: 700, marginBottom: '20px', color: '#0f172a' }}>Lifecycle Timeline</h3>
          
          {timeline.length === 0 ? (
            <div style={{ textAlign: 'center', padding: '40px 20px', color: '#64748b' }}>
              No history recorded yet for this vehicle.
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
