import React from 'react';
import {
  Plus,
  Car,
  Wrench,
  ArrowUpRight,
  Receipt,
  Users,
  AlertTriangle,
  FileText,
  IndianRupee,
  Clock
} from 'lucide-react';

export default function Dashboard({
  dashboardData,
  vehicles = [],
  sales = [],
  services = [],
  customers = [],
  enquiries = [],
  expenses = [],
  onNavigate,
  onViewInvoice,
  onOpenAddSale,
  onOpenAddVehicle,
  onOpenAddService,
  onOpenAddLead
}) {
  // 100% Real live figures computed directly from MongoDB datasets (zero mock/demo fallbacks)
  const kpi = dashboardData?.kpi || {};

  const totalVehicles = vehicles.length;
  const readyForSaleCount = vehicles.filter(
    v => v.status === 'Available' || v.status === 'READY_FOR_SALE' || v.lifecycle_stage === 'READY_FOR_SALE'
  ).length;
  const underRepairCount = vehicles.filter(
    v => v.lifecycle_stage === 'UNDER_REPAIR' || v.status === 'Under Repair'
  ).length;
  const purchasedCount = vehicles.filter(
    v => v.lifecycle_stage === 'PURCHASED' || v.status === 'In Transit'
  ).length;
  const soldCount = sales.length;

  const inventoryValue = vehicles.reduce(
    (sum, v) =>
      sum +
      Number(v.price || v.sellingPrice || v.ex_showroom_price || 0) *
        Number(v.stock_quantity !== undefined ? v.stock_quantity : (v.stock ?? 1)),
    0
  );

  const salesRevenue = sales.reduce(
    (sum, s) => sum + Number(s.totalAmount || s.total_amount || s.salePrice || 0),
    0
  );

  const pendingPayments = sales.reduce(
    (sum, s) =>
      sum +
      Math.max(
        0,
        Number(s.totalAmount || s.total_amount || s.salePrice || 0) -
          Number(s.paidAmount || s.paid_amount || s.downPayment || 0)
      ),
    0
  );

  const financeOutstanding = Number(kpi.financeOutstanding || 0);
  const serviceRevenue = services.reduce(
    (sum, s) => sum + Number(s.totalBill || s.totalAmount || s.estimatedCost || s.cost || 0),
    0
  );
  const openServiceJobs = services.filter(
    s => s.status !== 'Completed' && s.status !== 'Delivered'
  );
  const totalExpenses = expenses.reduce((sum, e) => sum + Number(e.amount || 0), 0);

  const lowStockVehicles = vehicles
    .filter(
      v =>
        Number(v.stock_quantity !== undefined ? v.stock_quantity : (v.stock ?? 1)) <= 2 &&
        v.status !== 'Sold'
    )
    .slice(0, 5);

  const recentSales = sales.slice(0, 6);
  const recentLeads = enquiries.slice(0, 5);

  const todayFormatted = new Date().toLocaleDateString('en-IN', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric'
  });

  const fmtINR = (val) => `₹${Number(val || 0).toLocaleString('en-IN')}`;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }} className="animate-fade-in">
      {/* Top Operational Command Bar */}
      <div style={{
        display: 'flex',
        alignItems: 'flex-end',
        justifyContent: 'space-between',
        flexWrap: 'wrap',
        gap: '14px',
        paddingBottom: '14px',
        borderBottom: '1px solid #e6e5e1'
      }}>
        <div>
          <div style={{ fontSize: '0.72rem', fontWeight: 600, color: '#7a7872', textTransform: 'uppercase', letterSpacing: '0.09em' }}>
            Maa Durga Auto · Raipur, Chhattisgarh
          </div>
          <div style={{ display: 'flex', alignItems: 'baseline', gap: '12px', flexWrap: 'wrap', marginTop: '3px' }}>
            <h2 style={{ fontFamily: 'Outfit, Inter, sans-serif', fontSize: '1.35rem', fontWeight: 600, color: '#171716', margin: 0, letterSpacing: '-0.02em' }}>
              Daily Operations
            </h2>
            <span style={{ fontSize: '0.8rem', color: '#7a7872' }}>{todayFormatted}</span>
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
          <button
            onClick={onOpenAddSale}
            style={{
              display: 'inline-flex', alignItems: 'center', gap: '6px',
              padding: '8px 14px', borderRadius: '7px', border: 'none',
              background: '#171716', color: '#ffffff',
              fontSize: '0.82rem', fontWeight: 600, cursor: 'pointer',
              transition: 'background-color 0.15s ease'
            }}
            onMouseEnter={(e) => { e.currentTarget.style.background = '#c81e1e'; }}
            onMouseLeave={(e) => { e.currentTarget.style.background = '#171716'; }}
          >
            <Plus size={15} />
            <span>New Sale Invoice</span>
          </button>
          <button
            onClick={onOpenAddVehicle}
            style={{
              display: 'inline-flex', alignItems: 'center', gap: '6px',
              padding: '8px 13px', borderRadius: '7px',
              border: '1px solid #d9d7d0', background: '#ffffff', color: '#171716',
              fontSize: '0.82rem', fontWeight: 500, cursor: 'pointer'
            }}
          >
            <Car size={14} />
            <span>Add Vehicle</span>
          </button>
          <button
            onClick={onOpenAddService}
            style={{
              display: 'inline-flex', alignItems: 'center', gap: '6px',
              padding: '8px 13px', borderRadius: '7px',
              border: '1px solid #d9d7d0', background: '#ffffff', color: '#171716',
              fontSize: '0.82rem', fontWeight: 500, cursor: 'pointer'
            }}
          >
            <Wrench size={14} />
            <span>New Job Card</span>
          </button>
        </div>
      </div>

      {/* Low Stock Alert Strip (Only shown when real vehicles have low stock) */}
      {lowStockVehicles.length > 0 && (
        <div style={{
          background: '#fffbeb',
          border: '1px solid #f5e1a4',
          borderRadius: '8px',
          padding: '10px 16px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '12px',
          flexWrap: 'wrap'
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', fontSize: '0.83rem', color: '#78350f' }}>
            <AlertTriangle size={16} color="#b45309" />
            <span>
              <strong>Low Stock:</strong>{' '}
              {lowStockVehicles.slice(0, 3).map(v => `${v.brand || v.make || ''} ${v.model || ''} (${v.stock_quantity ?? v.stock ?? 0})`).join(', ')}
              {lowStockVehicles.length > 3 ? ` +${lowStockVehicles.length - 3} more` : ''}
            </span>
          </div>
          <button
            onClick={() => onNavigate('inventory')}
            style={{
              background: 'transparent', border: 'none', color: '#92400e',
              fontSize: '0.78rem', fontWeight: 600, cursor: 'pointer'
            }}
          >
            Manage Stock →
          </button>
        </div>
      )}

      {/* Primary 4-Column Live Business Ledger (Zero Duplication, 100% Real Data) */}
      <div style={{
        background: '#ffffff',
        border: '1px solid #e6e5e1',
        borderRadius: '10px',
        display: 'grid',
        gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))',
        overflow: 'hidden'
      }}>
        {[
          {
            label: 'Total Sales Revenue',
            value: fmtINR(salesRevenue),
            meta: `${soldCount} invoice${soldCount === 1 ? '' : 's'} recorded`,
            tab: 'sales',
            accent: '#171716'
          },
          {
            label: 'Showroom Stock',
            value: `${readyForSaleCount} Ready`,
            meta: `${totalVehicles} total · ${fmtINR(inventoryValue)} value`,
            tab: 'inventory',
            accent: '#166534'
          },
          {
            label: 'Workshop & Service',
            value: `${openServiceJobs.length} Open`,
            meta: `${services.length} total jobs · ${fmtINR(serviceRevenue)} billed`,
            tab: 'service',
            accent: '#171716'
          },
          {
            label: 'Pending Receivables',
            value: fmtINR(pendingPayments + financeOutstanding),
            meta: `Invoices ${fmtINR(pendingPayments)} · Finance ${fmtINR(financeOutstanding)}`,
            tab: 'collections',
            accent: pendingPayments + financeOutstanding > 0 ? '#b91c1c' : '#171716'
          }
        ].map((item, idx) => (
          <button
            key={item.label}
            onClick={() => onNavigate(item.tab)}
            style={{
              textAlign: 'left',
              padding: '20px 22px',
              background: 'transparent',
              border: 'none',
              borderRight: idx < 3 ? '1px solid #efeee9' : 'none',
              cursor: 'pointer',
              transition: 'background-color 0.14s ease',
              display: 'flex',
              flexDirection: 'column',
              gap: '6px'
            }}
            onMouseEnter={(e) => { e.currentTarget.style.background = '#faf9f7'; }}
            onMouseLeave={(e) => { e.currentTarget.style.background = 'transparent'; }}
          >
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', width: '100%' }}>
              <span style={{ fontSize: '0.75rem', fontWeight: 500, color: '#7a7872' }}>{item.label}</span>
              <ArrowUpRight size={14} color="#a19f98" />
            </div>
            <div style={{
              fontFamily: 'Outfit, Inter, sans-serif',
              fontSize: '1.65rem',
              fontWeight: 600,
              color: item.accent,
              letterSpacing: '-0.025em',
              fontVariantNumeric: 'tabular-nums',
              lineHeight: 1.15
            }}>
              {item.value}
            </div>
            <div style={{ fontSize: '0.75rem', color: '#7a7872', fontVariantNumeric: 'tabular-nums' }}>
              {item.meta}
            </div>
          </button>
        ))}
      </div>

      {/* Main Asymmetric Workspace: Recent Sales Register (8 cols) + Floor & Accounts Summary (4 cols) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Left 8 Columns: Recent Sales & GST Invoices Register */}
        <div
          className="lg:col-span-8"
          style={{
            background: '#ffffff',
            border: '1px solid #e6e5e1',
            borderRadius: '10px',
            display: 'flex',
            flexDirection: 'column',
            overflow: 'hidden'
          }}
        >
          <div style={{
            padding: '16px 20px',
            borderBottom: '1px solid #efeee9',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '12px'
          }}>
            <div>
              <h3 style={{ fontSize: '0.96rem', fontWeight: 600, color: '#171716', margin: 0 }}>
                Recent Sales &amp; GST Invoices
              </h3>
              <p style={{ fontSize: '0.76rem', color: '#7a7872', margin: '2px 0 0 0' }}>
                Latest vehicle deliveries and billing entries
              </p>
            </div>
            <button
              onClick={() => onNavigate('sales')}
              style={{
                background: 'transparent', border: '1px solid #e6e5e1',
                borderRadius: '6px', padding: '5px 10px',
                fontSize: '0.76rem', fontWeight: 500, color: '#52514d', cursor: 'pointer'
              }}
            >
              View All Sales →
            </button>
          </div>

          {recentSales.length === 0 ? (
            <div style={{
              padding: '44px 24px',
              textAlign: 'center',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              gap: '10px'
            }}>
              <div style={{
                width: '40px', height: '40px', borderRadius: '8px',
                background: '#f6f6f4', border: '1px solid #e6e5e1',
                display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#7a7872'
              }}>
                <Receipt size={18} />
              </div>
              <div style={{ fontSize: '0.9rem', fontWeight: 600, color: '#171716' }}>
                No sales invoices recorded yet
              </div>
              <div style={{ fontSize: '0.8rem', color: '#7a7872', maxWidth: '340px', lineHeight: 1.5 }}>
                Once you add vehicles to stock and create a sale, live GST invoices and revenue totals will appear here.
              </div>
              <button
                onClick={onOpenAddSale}
                style={{
                  marginTop: '6px', padding: '7px 14px', borderRadius: '7px',
                  border: '1px solid #d9d7d0', background: '#ffffff', color: '#171716',
                  fontSize: '0.8rem', fontWeight: 600, cursor: 'pointer'
                }}
              >
                + Record First Sale
              </button>
            </div>
          ) : (
            <div style={{ overflowX: 'auto' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.83rem' }}>
                <thead>
                  <tr style={{ background: '#faf9f7', borderBottom: '1px solid #efeee9', textAlign: 'left' }}>
                    <th style={{ padding: '10px 16px', fontSize: '0.72rem', fontWeight: 600, color: '#7a7872', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Invoice</th>
                    <th style={{ padding: '10px 16px', fontSize: '0.72rem', fontWeight: 600, color: '#7a7872', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Customer</th>
                    <th style={{ padding: '10px 16px', fontSize: '0.72rem', fontWeight: 600, color: '#7a7872', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Vehicle</th>
                    <th style={{ padding: '10px 16px', fontSize: '0.72rem', fontWeight: 600, color: '#7a7872', textTransform: 'uppercase', letterSpacing: '0.05em', textAlign: 'right' }}>Amount</th>
                    <th style={{ padding: '10px 16px', fontSize: '0.72rem', fontWeight: 600, color: '#7a7872', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Status</th>
                    <th style={{ padding: '10px 16px', width: '70px' }}></th>
                  </tr>
                </thead>
                <tbody>
                  {recentSales.map((s) => {
                    const total = Number(s.totalAmount || s.total_amount || s.salePrice || 0);
                    const paid = Number(s.paidAmount || s.paid_amount || 0);
                    const isPaid = paid >= total && total > 0;
                    return (
                      <tr key={s.id || s._id} style={{ borderBottom: '1px solid #f2f1ed' }}>
                        <td style={{ padding: '12px 16px', fontWeight: 600, color: '#171716', fontVariantNumeric: 'tabular-nums' }}>
                          {s.invoiceNo || s.invoice_number || 'INV'}
                        </td>
                        <td style={{ padding: '12px 16px', color: '#2c2c29' }}>
                          {s.customerName || s.customer_name || '—'}
                        </td>
                        <td style={{ padding: '12px 16px', color: '#52514d' }}>
                          {s.vehicleName || s.vehicle_model || '—'}
                        </td>
                        <td style={{ padding: '12px 16px', textAlign: 'right', fontWeight: 600, color: '#171716', fontVariantNumeric: 'tabular-nums' }}>
                          {fmtINR(total)}
                        </td>
                        <td style={{ padding: '12px 16px' }}>
                          <span style={{
                            display: 'inline-block',
                            padding: '2px 8px',
                            borderRadius: '4px',
                            fontSize: '0.72rem',
                            fontWeight: 600,
                            background: isPaid ? '#f0fdf4' : '#fffbeb',
                            color: isPaid ? '#166534' : '#92400e',
                            border: `1px solid ${isPaid ? '#bbf7d0' : '#fde68a'}`
                          }}>
                            {s.paymentStatus || (isPaid ? 'Paid' : 'Pending')}
                          </span>
                        </td>
                        <td style={{ padding: '12px 16px', textAlign: 'right' }}>
                          <button
                            onClick={() => onViewInvoice && onViewInvoice(s)}
                            style={{
                              background: 'transparent', border: 'none',
                              color: '#c81e1e', fontSize: '0.78rem', fontWeight: 600, cursor: 'pointer'
                            }}
                          >
                            Bill
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Right 4 Columns: Showroom Floor & Accounts Snapshot (Hairline Spec Table) */}
        <div
          className="lg:col-span-4"
          style={{
            background: '#ffffff',
            border: '1px solid #e6e5e1',
            borderRadius: '10px',
            display: 'flex',
            flexDirection: 'column',
            overflow: 'hidden'
          }}
        >
          <div style={{ padding: '16px 20px', borderBottom: '1px solid #efeee9' }}>
            <h3 style={{ fontSize: '0.96rem', fontWeight: 600, color: '#171716', margin: 0 }}>
              Showroom Summary
            </h3>
            <p style={{ fontSize: '0.76rem', color: '#7a7872', margin: '2px 0 0 0' }}>
              Live stock stages &amp; directory counts
            </p>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column' }}>
            {[
              { label: 'Vehicles Ready for Sale', val: readyForSaleCount, tab: 'inventory' },
              { label: 'Under Repair / Workshop', val: underRepairCount, tab: 'service' },
              { label: 'Inward / Purchases', val: purchasedCount, tab: 'vehicle-purchase' },
              { label: 'Registered Customers', val: customers.length, tab: 'customers' },
              { label: 'Active Leads & Enquiries', val: enquiries.length, tab: 'leads' },
              { label: 'Recorded Expenses', val: fmtINR(totalExpenses), tab: 'expenses' }
            ].map((row, idx, arr) => (
              <button
                key={row.label}
                onClick={() => onNavigate(row.tab)}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  padding: '13px 20px',
                  background: 'transparent',
                  border: 'none',
                  borderBottom: idx < arr.length - 1 ? '1px solid #f2f1ed' : 'none',
                  cursor: 'pointer',
                  transition: 'background-color 0.14s ease'
                }}
                onMouseEnter={(e) => { e.currentTarget.style.background = '#faf9f7'; }}
                onMouseLeave={(e) => { e.currentTarget.style.background = 'transparent'; }}
              >
                <span style={{ fontSize: '0.83rem', color: '#52514d', fontWeight: 500 }}>{row.label}</span>
                <span style={{ fontSize: '0.88rem', fontWeight: 600, color: '#171716', fontVariantNumeric: 'tabular-nums' }}>
                  {row.val}
                </span>
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Bottom Operational Queues: Workshop Job Cards + Customer Enquiries */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* Active Workshop Queue */}
        <div style={{
          background: '#ffffff',
          border: '1px solid #e6e5e1',
          borderRadius: '10px',
          overflow: 'hidden'
        }}>
          <div style={{
            padding: '15px 20px',
            borderBottom: '1px solid #efeee9',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between'
          }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <Wrench size={15} color="#52514d" />
              <h3 style={{ fontSize: '0.92rem', fontWeight: 600, color: '#171716', margin: 0 }}>
                Open Workshop Job Cards
              </h3>
            </div>
            <button
              onClick={() => onNavigate('service')}
              style={{
                background: 'transparent', border: 'none',
                fontSize: '0.76rem', fontWeight: 600, color: '#52514d', cursor: 'pointer'
              }}
            >
              Open Workshop →
            </button>
          </div>

          {openServiceJobs.length === 0 ? (
            <div style={{ padding: '32px 20px', textAlign: 'center', color: '#7a7872', fontSize: '0.82rem' }}>
              <div>No active service job cards in workshop bays.</div>
              <button
                onClick={onOpenAddService}
                style={{
                  marginTop: '10px', padding: '6px 12px', borderRadius: '6px',
                  border: '1px solid #e6e5e1', background: '#faf9f7', color: '#171716',
                  fontSize: '0.78rem', fontWeight: 600, cursor: 'pointer'
                }}
              >
                + Create Job Card
              </button>
            </div>
          ) : (
            <div>
              {openServiceJobs.slice(0, 5).map((job, idx, arr) => (
                <div
                  key={job.id || job._id || idx}
                  style={{
                    padding: '12px 20px',
                    borderBottom: idx < arr.length - 1 ? '1px solid #f2f1ed' : 'none',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: '12px'
                  }}
                >
                  <div style={{ minWidth: 0 }}>
                    <div style={{ fontSize: '0.84rem', fontWeight: 600, color: '#171716' }}>
                      {job.vehicleName || job.vehicle_model || 'Vehicle'}
                    </div>
                    <div style={{ fontSize: '0.76rem', color: '#7a7872', marginTop: '2px' }}>
                      {job.customerName || job.customer_name || 'Customer'} · {job.jobCardNumber || job.ticket_number || 'RO'}
                    </div>
                  </div>
                  <span style={{
                    fontSize: '0.72rem', fontWeight: 600, padding: '3px 8px', borderRadius: '4px',
                    background: '#f6f6f4', border: '1px solid #e6e5e1', color: '#52514d', whiteSpace: 'nowrap'
                  }}>
                    {job.status || 'In Progress'}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Recent Customer Leads & Enquiries */}
        <div style={{
          background: '#ffffff',
          border: '1px solid #e6e5e1',
          borderRadius: '10px',
          overflow: 'hidden'
        }}>
          <div style={{
            padding: '15px 20px',
            borderBottom: '1px solid #efeee9',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between'
          }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <Users size={15} color="#52514d" />
              <h3 style={{ fontSize: '0.92rem', fontWeight: 600, color: '#171716', margin: 0 }}>
                Recent Enquiries &amp; Leads
              </h3>
            </div>
            <button
              onClick={() => onNavigate('leads')}
              style={{
                background: 'transparent', border: 'none',
                fontSize: '0.76rem', fontWeight: 600, color: '#52514d', cursor: 'pointer'
              }}
            >
              View Pipeline →
            </button>
          </div>

          {recentLeads.length === 0 ? (
            <div style={{ padding: '32px 20px', textAlign: 'center', color: '#7a7872', fontSize: '0.82rem' }}>
              <div>No walk-in enquiries or leads added yet.</div>
              <button
                onClick={onOpenAddLead || (() => onNavigate('leads'))}
                style={{
                  marginTop: '10px', padding: '6px 12px', borderRadius: '6px',
                  border: '1px solid #e6e5e1', background: '#faf9f7', color: '#171716',
                  fontSize: '0.78rem', fontWeight: 600, cursor: 'pointer'
                }}
              >
                + Add Customer Enquiry
              </button>
            </div>
          ) : (
            <div>
              {recentLeads.map((lead, idx, arr) => (
                <div
                  key={lead.id || lead._id || idx}
                  style={{
                    padding: '12px 20px',
                    borderBottom: idx < arr.length - 1 ? '1px solid #f2f1ed' : 'none',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: '12px'
                  }}
                >
                  <div style={{ minWidth: 0 }}>
                    <div style={{ fontSize: '0.84rem', fontWeight: 600, color: '#171716' }}>
                      {lead.name || lead.customerName || 'Walk-in Lead'}
                    </div>
                    <div style={{ fontSize: '0.76rem', color: '#7a7872', marginTop: '2px' }}>
                      {lead.vehicleInterest || 'Vehicle Inquiry'} {lead.phone ? `· ${lead.phone}` : ''}
                    </div>
                  </div>
                  <span style={{
                    fontSize: '0.72rem', fontWeight: 600, padding: '3px 8px', borderRadius: '4px',
                    background: lead.status === 'Hot' ? '#fef2f2' : '#f6f6f4',
                    border: `1px solid ${lead.status === 'Hot' ? '#fecaca' : '#e6e5e1'}`,
                    color: lead.status === 'Hot' ? '#991b1b' : '#52514d',
                    whiteSpace: 'nowrap'
                  }}>
                    {lead.status || 'New'}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
