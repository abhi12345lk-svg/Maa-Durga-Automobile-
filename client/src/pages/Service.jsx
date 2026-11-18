import React, { useState, useMemo, useEffect } from 'react';
import { 
  Wrench, 
  Plus, 
  Search, 
  Trash2,
  CheckCircle2,
  Package,
  Clock,
  History,
  AlertTriangle,
  User,
  Car,
  X,
  Layers,
  ArrowRight,
  ShieldCheck,
  Calendar,
  Receipt,
  FileSpreadsheet,
  DollarSign,
  Printer
} from 'lucide-react';
import Modal from '../components/Modal';
import StatCard from '../components/StatCard';
import JobCardPrintModal from '../components/modals/JobCardPrintModal';
import { api } from '../api';
import { calculateServiceBill } from '../utils/costingCalculator';

export default function Service({ 
  services = [], 
  parts = [],
  customers = [],
  vehicles = [],
  onAddService, 
  onUpdateStatus, 
  onDeleteService,
  onAllocateParts,
  onRefreshData
}) {
  const [activeSubTab, setActiveSubTab] = useState('tickets'); // 'tickets' | 'history' | 'bills'
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');
  
  // Allocate Parts Modal
  const [selectedTicketForParts, setSelectedTicketForParts] = useState(null);
  const [selectedPartId, setSelectedPartId] = useState('');
  const [partQuantity, setPartQuantity] = useState(1);
  const [allocating, setAllocating] = useState(false);

  // History search state
  const [historySearch, setHistorySearch] = useState('');

  // Service Bills state
  const [serviceBills, setServiceBills] = useState([]);
  const [loadingBills, setLoadingBills] = useState(false);
  const [isBillingModalOpen, setIsBillingModalOpen] = useState(false);
  const [selectedTicketForBill, setSelectedTicketForBill] = useState(null);

  // Print Modal
  const [isPrintModalOpen, setIsPrintModalOpen] = useState(false);
  const [selectedTicketForPrint, setSelectedTicketForPrint] = useState(null);

  // Billing Form State
  const [billingForm, setBillingForm] = useState({
    labourCharge: 3500,
    partsTotal: 4200,
    consumablesCharge: 850,
    washingCharge: 600,
    otherCharges: 250,
    discount: 500,
    taxPercent: 18,
    paidAmount: 8900,
    paymentMode: 'UPI / Net Banking'
  });

  // Load Service Bills
  const loadServiceBills = async () => {
    try {
      setLoadingBills(true);
      const res = await api.get('/service-bills');
      setServiceBills(res || []);
    } catch {
      setServiceBills([]);
    } finally {
      setLoadingBills(false);
    }
  };

  useEffect(() => {
    loadServiceBills();
  }, []);

  const filtered = useMemo(() => {
    return services.filter(s => {
      const matchSearch = 
        `${s.ticketNo || s.ticket_number || ''} ${s.customerName || s.customer_name || ''} ${s.vehicleModel || s.vehicle_model || ''} ${s.serviceType || s.service_type || ''} ${s.technician || ''} ${s.vin || ''} ${s.registration_no || ''}`
          .toLowerCase()
          .includes(search.toLowerCase());
      const matchStatus = statusFilter === 'All' || s.status === statusFilter || (statusFilter === 'Completed' && s.status === 'Work Completed');
      return matchSearch && matchStatus;
    });
  }, [services, search, statusFilter]);

  // History list
  const historyList = useMemo(() => {
    return services.filter(s => {
      if (!historySearch.trim()) return true;
      const term = historySearch.toLowerCase();
      return (s.vin || '').toLowerCase().includes(term) ||
             (s.customerName || s.customer_name || '').toLowerCase().includes(term) ||
             (s.vehicleModel || s.vehicle_model || '').toLowerCase().includes(term) ||
             (s.ticketNo || s.ticket_number || '').toLowerCase().includes(term);
    });
  }, [services, historySearch]);

  const inProgressCount = services.filter(s => s.status === 'In Progress' || s.status === 'Open').length;
  const waitingCount = services.filter(s => s.status === 'Waiting on Parts' || s.status === 'Awaiting Parts').length;
  const completedCount = services.filter(s => s.status === 'Completed' || s.status === 'Work Completed').length;
  const totalCost = services.reduce((sum, s) => sum + Number(s.estimatedCost || s.total_service_cost || 0), 0);

  const getStatusBadge = (status) => {
    if (status === 'Completed' || status === 'Work Completed') return 'badge badge-available';
    if (status === 'Waiting on Parts' || status === 'Awaiting Parts') return 'badge badge-reserved';
    if (status === 'In Progress') return 'badge badge-blue';
    return 'badge';
  };

  const handleOpenAllocateParts = (ticket) => {
    setSelectedTicketForParts(ticket);
    const availablePart = parts.find(p => Number(p.stock || p.stock_quantity || 0) > 0);
    setSelectedPartId(availablePart ? availablePart.id : '');
    setPartQuantity(1);
  };

  const handleConfirmAllocateParts = async (e) => {
    e.preventDefault();
    if (!selectedTicketForParts || !selectedPartId) return;
    const targetPart = parts.find(p => p.id === selectedPartId);
    if (!targetPart) return;

    const jcId = selectedTicketForParts.job_card_id || selectedTicketForParts.jobCard?.id || selectedTicketForParts.id;

    try {
      setAllocating(true);
      await onAllocateParts(jcId, [
        {
          part_id: targetPart.id,
          quantity: Number(partQuantity),
          unit_price: Number(targetPart.sellingPrice || targetPart.selling_price || targetPart.unitCost || 2000)
        }
      ]);
      setSelectedTicketForParts(null);
      if (onRefreshData) onRefreshData();
    } finally {
      setAllocating(false);
    }
  };

  // Open Billing Modal
  const handleOpenBillingModal = (ticket) => {
    setSelectedTicketForBill(ticket);
    const estimated = Number(ticket.estimatedCost || ticket.total_service_cost || 5000);
    const partsEst = Math.round(estimated * 0.45);
    const labourEst = Math.round(estimated * 0.35);

    setBillingForm({
      labourCharge: labourEst,
      partsTotal: partsEst,
      consumablesCharge: 750,
      washingCharge: 500,
      otherCharges: 200,
      discount: 250,
      taxPercent: 18,
      paidAmount: estimated,
      paymentMode: 'UPI / Net Banking'
    });
    setIsBillingModalOpen(true);
  };

  // Calculate live bill breakdown
  const billCalc = useMemo(() => {
    return calculateServiceBill({
      labour: billingForm.labourCharge,
      parts: billingForm.partsTotal,
      consumables: billingForm.consumablesCharge,
      washing: billingForm.washingCharge,
      otherCharges: billingForm.otherCharges,
      discount: billingForm.discount,
      taxPercent: billingForm.taxPercent,
      paidAmount: billingForm.paidAmount
    });
  }, [billingForm]);

  // Submit Final Service Bill
  const handleSubmitServiceBill = async (e) => {
    e.preventDefault();
    if (!selectedTicketForBill) return;

    try {
      const payload = {
        job_card_id: selectedTicketForBill.job_card_id || selectedTicketForBill.id,
        customer_id: selectedTicketForBill.customer_id || null,
        vehicle_id: selectedTicketForBill.vehicle_id || null,
        labour_charge: Number(billingForm.labourCharge),
        parts_charge: Number(billingForm.partsTotal),
        consumables_charge: Number(billingForm.consumablesCharge),
        washing_charge: Number(billingForm.washingCharge),
        other_charges: Number(billingForm.otherCharges),
        discount: Number(billingForm.discount),
        tax_amount: billCalc.taxAmount,
        total_amount: billCalc.grandTotal,
        paid_amount: Number(billingForm.paidAmount),
        balance_due: billCalc.dueAmount,
        payment_status: billCalc.paymentStatus,
        payment_mode: billingForm.paymentMode
      };

      await api.post('/service-bills', payload);
      setIsBillingModalOpen(false);
      alert(`Service Bill #${selectedTicketForBill.ticketNo || 'SB-NEW'} generated successfully! Payment recorded in ledger.`);
      loadServiceBills();
      if (onUpdateStatus) onUpdateStatus(selectedTicketForBill.id, 'Completed');
      if (onRefreshData) onRefreshData();
    } catch (err) {
      alert(err.message || 'Failed to generate service bill.');
    }
  };

  const chosenPart = parts.find(p => p.id === selectedPartId);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '22px' }} className="animate-fade-in">
      {/* Top Banner */}
      <div className="glass-card hover-elevate glow-accent" style={{
        padding: '20px 24px',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        flexWrap: 'wrap',
        gap: '14px'
      }}>
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <span style={{ fontSize: '0.72rem', background: '#dc2626', color: '#fff', padding: '2px 8px', borderRadius: '4px', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.05em' }}>
              Workshop & Service Bay Desk
            </span>
            <h2 style={{ fontSize: '1.28rem', fontWeight: 700, color: '#0f172a' }}>
              Workshop Operations, Job Cards & Billing
            </h2>
          </div>
          <p style={{ fontSize: '0.82rem', color: '#64748b', marginTop: '4px' }}>
            Intake vehicles, diagnose complaints, assign technicians, allocate OEM parts, and issue final service bills.
          </p>
        </div>

        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 w-full sm:w-auto">
          {/* Sub-tab Switcher */}
          <div className="bg-slate-100 p-1 rounded-xl flex gap-1 overflow-x-auto max-w-full">
            <button
              onClick={() => setActiveSubTab('tickets')}
              style={{
                padding: '6px 14px',
                borderRadius: '6px',
                border: 'none',
                fontSize: '0.8rem',
                fontWeight: 600,
                cursor: 'pointer',
                background: activeSubTab === 'tickets' ? '#ffffff' : 'transparent',
                color: activeSubTab === 'tickets' ? '#0f172a' : '#64748b',
                boxShadow: activeSubTab === 'tickets' ? '0 1px 3px rgba(0,0,0,0.1)' : 'none'
              }}
            >
              Active Job Cards ({services.length})
            </button>
            <button
              onClick={() => setActiveSubTab('bills')}
              style={{
                padding: '6px 14px',
                borderRadius: '6px',
                border: 'none',
                fontSize: '0.8rem',
                fontWeight: 600,
                cursor: 'pointer',
                background: activeSubTab === 'bills' ? '#ffffff' : 'transparent',
                color: activeSubTab === 'bills' ? '#0f172a' : '#64748b',
                boxShadow: activeSubTab === 'bills' ? '0 1px 3px rgba(0,0,0,0.1)' : 'none',
                display: 'flex',
                alignItems: 'center',
                gap: '5px'
              }}
            >
              <FileSpreadsheet size={14} />
              <span>Service Bills ({serviceBills.length})</span>
            </button>
            <button
              onClick={() => setActiveSubTab('history')}
              style={{
                padding: '6px 14px',
                borderRadius: '6px',
                border: 'none',
                fontSize: '0.8rem',
                fontWeight: 600,
                cursor: 'pointer',
                background: activeSubTab === 'history' ? '#ffffff' : 'transparent',
                color: activeSubTab === 'history' ? '#0f172a' : '#64748b',
                boxShadow: activeSubTab === 'history' ? '0 1px 3px rgba(0,0,0,0.1)' : 'none'
              }}
            >
              Service History
            </button>
          </div>

          <button onClick={onAddService} className="flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-blue-600 text-white font-bold text-sm shadow-md hover:bg-blue-700 w-full sm:w-auto transition-all" style={{ padding: '9px 18px', fontSize: '0.82rem' }}>
            <Plus size={16} />
            <span>Open Job Card</span>
          </button>
        </div>
      </div>

      {/* KPI Cards */}
      <div style={{
        display: 'grid',
        gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
        gap: '16px'
      }}>
        <StatCard
          title="Active Workshop Jobs"
          value={inProgressCount}
          subtitle="Currently assigned on bays"
          icon={Wrench}
          accent="blue"
        />
        <StatCard
          title="Awaiting Spare Parts"
          value={waitingCount}
          subtitle="Stock allocation pending"
          icon={AlertTriangle}
          accent="amber"
        />
        <StatCard
          title="Completed & QC Passed"
          value={completedCount}
          subtitle="Ready for customer delivery"
          icon={CheckCircle2}
          accent="emerald"
        />
        <StatCard
          title="Service Revenue Billed"
          value={`₹${(totalCost / 1000).toFixed(0)}k`}
          subtitle="Labour + genuine parts"
          icon={DollarSign}
          accent="purple"
        />
      </div>

      {/* SUB-TAB 1: Active Job Cards */}
      {activeSubTab === 'tickets' && (
        <>
          <div className="bg-white p-4 md:p-6 rounded-xl md:rounded-2xl shadow-sm border border-slate-200 w-full overflow-hidden" style={{ padding: '16px 20px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '12px' }}>
            <div style={{ position: 'relative', flex: '1 1 240px', minWidth: '180px' }}>
              <Search size={15} color="#94a3b8" style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)', pointerEvents: 'none' }} />
              <input
                type="text"
                placeholder="Search Job Card #, customer, car model, reg no, tech..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="form-input"
                style={{ paddingLeft: '34px', height: '36px', fontSize: '0.82rem' }}
              />
            </div>

            <div style={{ display: 'flex', gap: '8px' }}>
              {['All', 'In Progress', 'Waiting on Parts', 'Completed'].map(st => (
                <button
                  key={st}
                  onClick={() => setStatusFilter(st)}
                  className={`btn ${statusFilter === st ? 'btn-primary' : 'btn-secondary'} btn-sm`}
                  style={{ fontSize: '0.78rem' }}
                >
                  {st}
                </button>
              ))}
            </div>
          </div>

          <div style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fill, minmax(340px, 1fr))',
            gap: '16px'
          }}>
            {filtered.length === 0 ? (
              <div className="bg-white p-4 md:p-6 rounded-xl md:rounded-2xl shadow-sm border border-slate-200 w-full overflow-hidden" style={{ gridColumn: '1 / -1', padding: '50px 20px', textAlign: 'center', color: '#64748b' }}>
                <div style={{ fontSize: '1rem', fontWeight: 600, color: '#0f172a' }}>No Job Cards Found</div>
                <p style={{ fontSize: '0.82rem', marginTop: '4px' }}>Click "Open Job Card" to intake a vehicle.</p>
              </div>
            ) : (
              filtered.map((srv) => {
                const isCompleted = srv.status === 'Completed' || srv.status === 'Work Completed';
                return (
                  <div
                    key={srv.id}
                    className="glass-card hover-elevate"
                    style={{
                      padding: '20px',
                      display: 'flex',
                      flexDirection: 'column',
                      borderLeft: isCompleted ? '4px solid #16a34a' : '4px solid #2563eb'
                    }}
                  >
                    {/* Header */}
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '12px' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                        <span style={{ fontWeight: 800, color: '#2563eb', fontSize: '0.9rem' }}>
                          {srv.ticketNo || srv.ticket_number || `JC-${srv.id}`}
                        </span>
                        <span style={{ fontSize: '0.72rem', color: '#64748b' }}>
                          {srv.date || srv.entry_date || 'Today'}
                        </span>
                      </div>
                      <span className={getStatusBadge(srv.status)}>
                        {srv.status}
                      </span>
                    </div>

                    {/* Vehicle & Customer */}
                    <div style={{ marginBottom: '12px' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontWeight: 700, color: '#0f172a', fontSize: '1.05rem' }}>
                        <Car size={16} color="#64748b" />
                        <span>{srv.vehicleModel || srv.vehicle_model}</span>
                      </div>
                      <div style={{ fontSize: '0.72rem', color: '#2563eb', fontFamily: 'monospace', fontWeight: 600, marginTop: '2px', marginLeft: '22px' }}>
                        {srv.registration_no || srv.vin || 'MH-02-REG'}
                      </div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '0.8rem', color: '#475569', marginTop: '6px', marginLeft: '22px' }}>
                        <User size={13} color="#94a3b8" />
                        <span>Customer: <strong>{srv.customerName || srv.customer_name}</strong></span>
                      </div>
                    </div>

                    {/* Job Details Box */}
                    <div style={{
                      background: '#f8fafc',
                      border: '1px solid #e2e8f0',
                      borderRadius: '8px',
                      padding: '10px 12px',
                      marginBottom: '14px'
                    }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <span style={{ fontSize: '0.7rem', color: '#64748b', textTransform: 'uppercase', fontWeight: 700 }}>
                          Job Type: {srv.serviceType || srv.service_type || 'General Service'}
                        </span>
                      </div>
                      <div style={{ fontSize: '0.78rem', color: '#334155', marginTop: '4px', fontStyle: 'italic' }}>
                        "{srv.customer_complaints || srv.complaints || srv.notes || 'Routine maintenance and diagnostics'}"
                      </div>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '8px', paddingTop: '6px', borderTop: '1px dashed #cbd5e1', fontSize: '0.74rem' }}>
                        <span style={{ color: '#64748b' }}>Assigned Tech: <strong>{srv.technician || srv.technician_name || 'Senior Mechanic'}</strong></span>
                        <span style={{ color: '#16a34a', fontWeight: 700 }}>₹{Number(srv.estimatedCost || srv.total_service_cost || 12000).toLocaleString('en-IN')}</span>
                      </div>
                    </div>

                    {/* Actions Footer */}
                    <div style={{
                      marginTop: 'auto',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      paddingTop: '12px',
                      borderTop: '1px solid #f1f5f9',
                      gap: '6px'
                    }}>
                      <div style={{ display: 'flex', gap: '6px' }}>
                        <button
                          onClick={() => { setSelectedTicketForPrint(srv); setIsPrintModalOpen(true); }}
                          className="btn btn-secondary btn-icon"
                          title="Print Job Card"
                        >
                          <Printer size={13} />
                        </button>
                        <button
                          onClick={() => onDeleteService(srv.id)}
                          className="btn btn-secondary btn-icon"
                          title="Delete Ticket"
                          style={{ color: '#ef4444' }}
                        >
                          <Trash2 size={13} />
                        </button>
                      </div>

                      <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                        {/* Allocate Parts Action */}
                        {onAllocateParts && !isCompleted && (
                          <button
                            onClick={() => handleOpenAllocateParts(srv)}
                            className="btn btn-secondary btn-sm"
                            title="Allocate genuine spare parts from inventory"
                            style={{ fontSize: '0.75rem', padding: '5px 9px', color: '#2563eb' }}
                          >
                            <Package size={13} />
                            <span>+ Parts</span>
                          </button>
                        )}

                        {/* Generate Service Bill Action */}
                        <button
                          onClick={() => handleOpenBillingModal(srv)}
                          className="btn btn-secondary btn-sm"
                          style={{ fontSize: '0.75rem', padding: '5px 9px', color: '#16a34a', borderColor: '#bbf7d0' }}
                          title="Generate Final Service Bill"
                        >
                          <Receipt size={13} />
                          <span>Bill</span>
                        </button>

                        {!isCompleted ? (
                          <button
                            onClick={() => onUpdateStatus(srv.id, 'Completed')}
                            className="btn btn-primary btn-sm"
                            style={{ fontSize: '0.75rem', padding: '5px 10px', background: '#16a34a', borderColor: '#16a34a' }}
                          >
                            <CheckCircle2 size={13} />
                            <span>Complete</span>
                          </button>
                        ) : (
                          <span style={{ fontSize: '0.78rem', color: '#16a34a', fontWeight: 700, display: 'flex', alignItems: 'center', gap: '4px' }}>
                            <ShieldCheck size={14} />
                            <span>QC Done ✓</span>
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </>
      )}

      {/* SUB-TAB 2: Service Bills & Invoices */}
      {activeSubTab === 'bills' && (
        <div className="bg-white p-4 md:p-6 rounded-xl md:rounded-2xl shadow-sm border border-slate-200 w-full overflow-hidden" style={{ padding: '0', overflowX: 'auto', maxWidth: '100%' }}>
          <div style={{ padding: '16px 20px', background: '#f8fafc', borderBottom: '1px solid #e2e8f0', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <div>
              <h3 style={{ fontSize: '1rem', fontWeight: 700, color: '#0f172a' }}>Workshop Service Bills Ledger</h3>
              <p style={{ fontSize: '0.78rem', color: '#64748b' }}>
                Formula: Bill = Labour + Parts + Consumables + Washing + Other Charges - Discount (+ GST)
              </p>
            </div>
            <span style={{ fontSize: '0.75rem', fontWeight: 600, color: '#16a34a', background: '#dcfce7', padding: '4px 10px', borderRadius: '4px' }}>
              Formula Compliant
            </span>
          </div>

          <div className="w-full overflow-x-auto bg-white rounded-xl" style={{ border: 'none' }}>
            <table className="w-full text-left border-collapse whitespace-nowrap min-w-[600px]">
              <thead>
                <tr>
                  <th>Bill No & Date</th>
                  <th>Job Card No</th>
                  <th>Customer</th>
                  <th>Labour Charge</th>
                  <th>Spare Parts</th>
                  <th>Consumables & Wash</th>
                  <th>Discount</th>
                  <th>Grand Total</th>
                  <th>Paid & Due</th>
                  <th>Payment Status</th>
                </tr>
              </thead>
              <tbody>
                {serviceBills.length === 0 ? (
                  <tr>
                    <td colSpan="10" style={{ textAlign: 'center', padding: '40px', color: '#64748b' }}>
                      No service bills generated yet. Click "Bill" on any active Job Card to issue an invoice.
                    </td>
                  </tr>
                ) : (
                  serviceBills.map(b => (
                    <tr key={b.id}>
                      <td>
                        <div style={{ fontWeight: 700, color: '#2563eb', fontFamily: 'monospace' }}>
                          {b.bill_no || `SB-${b.id}`}
                        </div>
                        <div style={{ fontSize: '0.72rem', color: '#64748b' }}>{b.bill_date || '2026-10-05'}</div>
                      </td>
                      <td>
                        <div style={{ fontWeight: 600, color: '#0f172a' }}>{b.job_card_number || 'JC-ON-FILE'}</div>
                      </td>
                      <td>
                        <div style={{ fontWeight: 600, color: '#0f172a' }}>{b.customer_name || 'Customer'}</div>
                      </td>
                      <td style={{ color: '#0f172a' }}>₹{Number(b.labour_charge || 0).toLocaleString('en-IN')}</td>
                      <td style={{ color: '#0f172a' }}>₹{Number(b.parts_charge || 0).toLocaleString('en-IN')}</td>
                      <td style={{ color: '#475569' }}>
                        ₹{(Number(b.consumables_charge || 0) + Number(b.washing_charge || 0)).toLocaleString('en-IN')}
                      </td>
                      <td style={{ color: '#dc2626' }}>-₹{Number(b.discount || 0).toLocaleString('en-IN')}</td>
                      <td style={{ fontWeight: 800, color: '#0f172a' }}>
                        ₹{Number(b.total_amount || 0).toLocaleString('en-IN')}
                      </td>
                      <td>
                        <div style={{ fontSize: '0.78rem', color: '#16a34a', fontWeight: 600 }}>
                          Paid: ₹{Number(b.paid_amount || 0).toLocaleString('en-IN')}
                        </div>
                        {Number(b.balance_due || 0) > 0 && (
                          <div style={{ fontSize: '0.74rem', color: '#dc2626', fontWeight: 700 }}>
                            Due: ₹{Number(b.balance_due).toLocaleString('en-IN')}
                          </div>
                        )}
                      </td>
                      <td>
                        <span style={{
                          fontSize: '0.72rem',
                          fontWeight: 700,
                          padding: '3px 8px',
                          borderRadius: '4px',
                          background: b.payment_status === 'Paid' ? '#dcfce7' : '#fef3c7',
                          color: b.payment_status === 'Paid' ? '#16a34a' : '#b45309'
                        }}>
                          {b.payment_status || 'Paid'}
                        </span>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* SUB-TAB 3: Vehicle Service History */}
      {activeSubTab === 'history' && (
        <div className="bg-white p-4 md:p-6 rounded-xl md:rounded-2xl shadow-sm border border-slate-200 w-full overflow-hidden" style={{ padding: '24px' }}>
          <div style={{ marginBottom: '20px' }}>
            <h3 style={{ fontSize: '1.15rem', fontWeight: 700, color: '#0f172a' }}>
              Vehicle Maintenance & Workshop Service History
            </h3>
            <p style={{ fontSize: '0.82rem', color: '#64748b', marginTop: '3px' }}>
              Search any vehicle VIN, customer name, or service ticket to review historical maintenance, replaced parts, and costs.
            </p>

            <div style={{ position: 'relative', maxWidth: '420px', marginTop: '14px' }}>
              <Search size={15} color="#94a3b8" style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)', pointerEvents: 'none' }} />
              <input
                type="text"
                placeholder="Search historical VIN, customer, ticket #..."
                value={historySearch}
                onChange={(e) => setHistorySearch(e.target.value)}
                className="form-input"
                style={{ paddingLeft: '34px', height: '36px', fontSize: '0.82rem' }}
              />
            </div>
          </div>

          <div className="w-full overflow-x-auto bg-white rounded-xl">
            <table className="w-full text-left border-collapse whitespace-nowrap min-w-[600px]">
              <thead>
                <tr>
                  <th>Ticket / Job #</th>
                  <th>Vehicle & Reg No</th>
                  <th>Customer</th>
                  <th>Service Type</th>
                  <th>Technician</th>
                  <th>Total Cost</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {historyList.map(item => (
                  <tr key={item.id}>
                    <td><code>{item.ticketNo || item.ticket_number}</code></td>
                    <td>
                      <div style={{ fontWeight: 600, color: '#0f172a' }}>{item.vehicleModel || item.vehicle_model}</div>
                      <div style={{ fontSize: '0.72rem', color: '#64748b', fontFamily: 'monospace' }}>{item.vin}</div>
                    </td>
                    <td>{item.customerName || item.customer_name}</td>
                    <td>{item.serviceType || item.service_type}</td>
                    <td>{item.technician || item.technician_name}</td>
                    <td style={{ fontWeight: 700, color: '#16a34a' }}>
                      ₹{Number(item.estimatedCost || item.total_service_cost || 0).toLocaleString('en-IN')}
                    </td>
                    <td>
                      <span className={getStatusBadge(item.status)}>{item.status}</span>
                    </td>
                    <td>
                      <button 
                        onClick={() => { setSelectedTicketForPrint(item); setIsPrintModalOpen(true); }}
                        className="btn btn-secondary btn-sm"
                        style={{ padding: '4px 8px' }}
                      >
                        Print
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Allocate Spare Parts Modal */}
      {selectedTicketForParts && (
        <Modal
          isOpen={Boolean(selectedTicketForParts)}
          onClose={() => setSelectedTicketForParts(null)}
          title="Allocate Genuine Spare Parts"
          subtitle={`Job Card: ${selectedTicketForParts.ticketNo || selectedTicketForParts.ticket_number} • ${selectedTicketForParts.vehicleModel || selectedTicketForParts.vehicle_model}`}
          maxWidth="500px"
        >
          <form onSubmit={handleConfirmAllocateParts} style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
              <div>
                <label className="form-label">Select Spare Part SKU *</label>
                <select
                  value={selectedPartId}
                  onChange={(e) => setSelectedPartId(e.target.value)}
                  className="form-select"
                  required
                >
                  <option value="">Choose genuine component...</option>
                  {parts.map(p => {
                    const st = Number(p.stock || p.stock_quantity || 0);
                    return (
                      <option key={p.id} value={p.id} disabled={st <= 0}>
                        {p.name} ({p.partNo || p.part_number}) — {st} in stock • ₹{Number(p.sellingPrice || p.selling_price || 2000).toLocaleString('en-IN')}
                      </option>
                    );
                  })}
                </select>
              </div>

              <div>
                <label className="form-label">Quantity to Allocate *</label>
                <input
                  type="number"
                  min="1"
                  max={chosenPart ? Number(chosenPart.stock || chosenPart.stock_quantity || 1) : 10}
                  value={partQuantity}
                  onChange={(e) => setPartQuantity(e.target.value)}
                  className="form-input"
                  required
                />
                {chosenPart && (
                  <div style={{ fontSize: '0.75rem', color: '#64748b', marginTop: '4px' }}>
                    Available in warehouse: <strong>{chosenPart.stock || chosenPart.stock_quantity} units</strong> (Shelf: {chosenPart.location || chosenPart.shelf_location || 'Bay-1'})
                  </div>
                )}
              </div>

              {chosenPart && (
                <div style={{
                  background: '#f8fafc',
                  border: '1px solid #e2e8f0',
                  borderRadius: '8px',
                  padding: '12px 16px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between'
                }}>
                  <div>
                    <div style={{ fontSize: '0.72rem', color: '#64748b', textTransform: 'uppercase', fontWeight: 600 }}>
                      Line Total Added to Bill
                    </div>
                    <div style={{ fontSize: '0.78rem', color: '#64748b' }}>
                      {partQuantity} x ₹{Number(chosenPart.sellingPrice || chosenPart.selling_price || 2000).toLocaleString('en-IN')}
                    </div>
                  </div>
                  <div style={{ fontSize: '1.25rem', fontWeight: 800, color: '#16a34a' }}>
                    ₹{(Number(partQuantity) * Number(chosenPart.sellingPrice || chosenPart.selling_price || 2000)).toLocaleString('en-IN')}
                  </div>
                </div>
              )}

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', marginTop: '10px' }}>
                <button type="button" onClick={() => setSelectedTicketForParts(null)} className="flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-white border border-slate-200 text-slate-700 font-bold text-sm shadow-sm hover:bg-slate-50 w-full sm:w-auto transition-all">
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={allocating || !chosenPart}
                  className="flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-blue-600 text-white font-bold text-sm shadow-md hover:bg-blue-700 w-full sm:w-auto transition-all"
                >
                  {allocating ? 'Deducting Stock...' : 'Confirm Stock Allocation'}
                </button>
              </div>
            </form>
        </Modal>
      )}

      {/* Generate Service Bill Modal */}
      {selectedTicketForBill && (
        <Modal
          isOpen={isBillingModalOpen}
          onClose={() => setIsBillingModalOpen(false)}
          title={`Generate Workshop Service Bill — ${selectedTicketForBill.ticketNo || selectedTicketForBill.id}`}
          subtitle={`Customer: ${selectedTicketForBill.customerName || selectedTicketForBill.customer_name} | Vehicle: ${selectedTicketForBill.vehicleModel || selectedTicketForBill.vehicle_model}`}
          maxWidth="720px"
        >
          <form onSubmit={handleSubmitServiceBill} style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
            <div style={{
              background: '#eff6ff',
              border: '1px solid #bfdbfe',
              borderRadius: '8px',
              padding: '12px 16px',
              fontSize: '0.8rem',
              color: '#1e40af'
            }}>
              <strong>Workshop Billing Formula:</strong> Final Bill = Labour + Parts + Consumables + Washing + Other Charges - Discount (+ 18% GST).
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div className="form-group">
                <label className="form-label">Labour Charge (₹) *</label>
                <input
                  type="number"
                  className="form-input"
                  value={billingForm.labourCharge}
                  onChange={(e) => setBillingForm({ ...billingForm, labourCharge: e.target.value })}
                  required
                />
              </div>

              <div className="form-group">
                <label className="form-label">Parts Consumed (₹) *</label>
                <input
                  type="number"
                  className="form-input"
                  value={billingForm.partsTotal}
                  onChange={(e) => setBillingForm({ ...billingForm, partsTotal: e.target.value })}
                  required
                />
              </div>

              <div className="form-group">
                <label className="form-label">Consumables & Lubricants (₹)</label>
                <input
                  type="number"
                  className="form-input"
                  value={billingForm.consumablesCharge}
                  onChange={(e) => setBillingForm({ ...billingForm, consumablesCharge: e.target.value })}
                />
              </div>

              <div className="form-group">
                <label className="form-label">Washing & Detailing (₹)</label>
                <input
                  type="number"
                  className="form-input"
                  value={billingForm.washingCharge}
                  onChange={(e) => setBillingForm({ ...billingForm, washingCharge: e.target.value })}
                />
              </div>

              <div className="form-group">
                <label className="form-label">Other Miscellaneous Charges (₹)</label>
                <input
                  type="number"
                  className="form-input"
                  value={billingForm.otherCharges}
                  onChange={(e) => setBillingForm({ ...billingForm, otherCharges: e.target.value })}
                />
              </div>

              <div className="form-group">
                <label className="form-label">Discount Given (₹)</label>
                <input
                  type="number"
                  className="form-input"
                  value={billingForm.discount}
                  onChange={(e) => setBillingForm({ ...billingForm, discount: e.target.value })}
                />
              </div>

              <div className="form-group">
                <label className="form-label">Amount Paid Today (₹) *</label>
                <input
                  type="number"
                  className="form-input"
                  value={billingForm.paidAmount}
                  onChange={(e) => setBillingForm({ ...billingForm, paidAmount: e.target.value })}
                  required
                />
              </div>

              <div className="form-group">
                <label className="form-label">Payment Mode</label>
                <select
                  className="form-select"
                  value={billingForm.paymentMode}
                  onChange={(e) => setBillingForm({ ...billingForm, paymentMode: e.target.value })}
                >
                  <option value="UPI / Net Banking">UPI / Immediate Net Banking</option>
                  <option value="Credit / Debit Card">Credit / Debit Card</option>
                  <option value="Cash">Cash at Counter</option>
                </select>
              </div>
            </div>

            {/* Live Calculation Preview */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 p-3.5 rounded-lg border border-slate-200 bg-slate-50 text-center">
              <div>
                <div style={{ fontSize: '0.72rem', color: '#64748b' }}>Subtotal</div>
                <div style={{ fontSize: '1.05rem', fontWeight: 700, color: '#0f172a' }}>₹{billCalc.subtotal.toLocaleString('en-IN')}</div>
              </div>
              <div>
                <div style={{ fontSize: '0.72rem', color: '#64748b' }}>GST (18%)</div>
                <div style={{ fontSize: '1.05rem', fontWeight: 700, color: '#2563eb' }}>₹{billCalc.taxAmount.toLocaleString('en-IN')}</div>
              </div>
              <div>
                <div style={{ fontSize: '0.72rem', color: '#64748b' }}>Grand Total</div>
                <div style={{ fontSize: '1.15rem', fontWeight: 800, color: '#0f172a' }}>₹{billCalc.grandTotal.toLocaleString('en-IN')}</div>
              </div>
              <div>
                <div style={{ fontSize: '0.72rem', color: '#64748b' }}>Balance Due</div>
                <div style={{ fontSize: '1.15rem', fontWeight: 800, color: billCalc.dueAmount > 0 ? '#dc2626' : '#16a34a' }}>
                  ₹{billCalc.dueAmount.toLocaleString('en-IN')}
                </div>
              </div>
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', marginTop: '10px' }}>
              <button type="button" onClick={() => setIsBillingModalOpen(false)} className="flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-white border border-slate-200 text-slate-700 font-bold text-sm shadow-sm hover:bg-slate-50 w-full sm:w-auto transition-all">
                Cancel
              </button>
              <button type="submit" className="flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-blue-600 text-white font-bold text-sm shadow-md hover:bg-blue-700 w-full sm:w-auto transition-all">
                Issue Final Service Bill & Receipt
              </button>
            </div>
          </form>
        </Modal>
      )}
      {/* Print Job Card / Service Bill Modal */}
      <JobCardPrintModal 
        isOpen={isPrintModalOpen}
        onClose={() => setIsPrintModalOpen(false)}
        ticket={selectedTicketForPrint}
      />
    </div>
  );
}
