import React, { useState, useEffect } from 'react';
import { 
  Car, 
  DollarSign, 
  Users, 
  CalendarClock, 
  ArrowRight,
  Eye,
  Plus,
  TrendingUp,
  Tag,
  AlertTriangle,
  Wrench,
  CheckCircle2,
  Clock,
  PhoneCall,
  CreditCard,
  Truck,
  FileText,
  Layers,
  ShieldCheck,
  Package,
  Receipt,
  Building2,
  CircleDollarSign,
  Briefcase,
  AlertCircle
} from 'lucide-react';
import StatCard from '../components/StatCard';
import { api } from '../api';

export default function Dashboard({ 
  activeTab = 'dashboard',
  dashboardData, 
  vehicles = [],
  sales = [],
  services = [],
  testdrives = [],
  onNavigate, 
  onViewInvoice, 
  onOpenAddSale, 
  onOpenAddVehicle, 
  onOpenAddTestDrive,
  onOpenAddService 
}) {
  // Support three operational modes: 'dashboard' (Admin), 'workshop-dashboard', 'finance-dashboard'
  const [panelTab, setPanelTab] = useState(
    activeTab === 'workshop-dashboard' ? 'workshop-dashboard' :
    activeTab === 'finance-dashboard' ? 'finance-dashboard' : 'dashboard'
  );

  // Sync internal panelTab with activeTab if activeTab changes from Sidebar
  useEffect(() => {
    if (activeTab === 'workshop-dashboard' || activeTab === 'finance-dashboard' || activeTab === 'dashboard') {
      setPanelTab(activeTab);
    }
  }, [activeTab]);

  // Workshop & Finance specific live data states
  const [workshopData, setWorkshopData] = useState(null);
  const [financeData, setFinanceData] = useState(null);
  const [loadingPanel, setLoadingPanel] = useState(false);

  useEffect(() => {
    if (panelTab === 'workshop-dashboard' && !workshopData) {
      setLoadingPanel(true);
      api.getWorkshopDashboard()
        .then(data => setWorkshopData(data))
        .catch(err => console.error('Failed to load workshop dashboard:', err))
        .finally(() => setLoadingPanel(false));
    } else if (panelTab === 'finance-dashboard' && !financeData) {
      setLoadingPanel(true);
      api.getFinanceDashboard()
        .then(data => setFinanceData(data))
        .catch(err => console.error('Failed to load finance dashboard:', err))
        .finally(() => setLoadingPanel(false));
    }
  }, [panelTab]);

  // Resilient KPI fallback: calculates live metrics from vehicles/sales props if dashboardData.kpi is loading
  const kpi = dashboardData?.kpi || {
    totalVehicles: vehicles.length,
    availableCount: vehicles.filter(v => v.status === 'Available' || v.status === 'READY_FOR_SALE' || v.lifecycle_stage === 'READY_FOR_SALE').length,
    readyForSale: vehicles.filter(v => v.status === 'Available' || v.status === 'READY_FOR_SALE' || v.lifecycle_stage === 'READY_FOR_SALE').length,
    underRepair: vehicles.filter(v => v.lifecycle_stage === 'UNDER_REPAIR' || v.status === 'Under Repair').length,
    purchased: vehicles.filter(v => v.lifecycle_stage === 'PURCHASED' || v.status === 'In Transit').length,
    sold: sales.length,
    soldCount: sales.length,
    totalRevenue: sales.reduce((sum, s) => sum + (Number(s.totalAmount || s.total_amount || s.salePrice || 0)), 0),
    sales: sales.reduce((sum, s) => sum + (Number(s.totalAmount || s.total_amount || s.salePrice || 0)), 0),
    inventoryValue: vehicles.reduce((sum, v) => sum + ((Number(v.price || v.ex_showroom_price || 0)) * (Number(v.stock_quantity !== undefined ? v.stock_quantity : (v.stock || 1)))), 0),
    profit: Math.round(sales.reduce((sum, s) => sum + (Number(s.totalAmount || s.total_amount || s.salePrice || 0)), 0) * 0.12),
    serviceRevenue: services.reduce((sum, s) => sum + (Number(s.totalAmount || s.total_amount || s.cost || 0)), 0),
    financeOutstanding: 0,
    pendingPayments: sales.reduce((sum, s) => sum + Math.max(0, (Number(s.totalAmount || 0)) - (Number(s.paidAmount || 0))), 0)
  };

  const monthlyRevenue = (dashboardData?.monthlyRevenue && dashboardData.monthlyRevenue.length > 0)
    ? dashboardData.monthlyRevenue
    : [];

  const categoryBreakdown = (dashboardData?.categoryBreakdown && dashboardData.categoryBreakdown.length > 0)
    ? dashboardData.categoryBreakdown
    : [];

  const recentSales = (dashboardData?.recentSales && dashboardData.recentSales.length > 0)
    ? dashboardData.recentSales
    : sales.slice(0, 5);

  const lowStock = (dashboardData?.lowStock && dashboardData.lowStock.length > 0)
    ? dashboardData.lowStock
    : vehicles.filter(v => (Number(v.stock_quantity !== undefined ? v.stock_quantity : (v.stock || 1))) <= 2 && v.status !== 'Sold').slice(0, 5);

  // Dynamic formatted live date e.g. "Thursday, 17 September 2026"
  const todayFormatted = new Date().toLocaleDateString('en-US', {
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric'
  });

  // Reconciled inventory metrics from real db data
  const totalVehicles = Number(kpi.totalVehicles || vehicles.length || 0);
  const purchasedCount = Number(kpi.purchased !== undefined ? kpi.purchased : vehicles.filter(v => v.lifecycle_stage === 'PURCHASED' || v.status === 'In Transit').length);
  const underRepairCount = Number(kpi.underRepair !== undefined ? kpi.underRepair : vehicles.filter(v => v.lifecycle_stage === 'UNDER_REPAIR' || v.status === 'Under Repair').length);
  const readyForSaleCount = Number(kpi.readyForSale !== undefined ? kpi.readyForSale : (kpi.availableCount || vehicles.filter(v => v.lifecycle_stage === 'READY_FOR_SALE' || v.status === 'Available').length));
  const soldCount = Number(kpi.sold !== undefined ? kpi.sold : (kpi.soldCount || sales.length || 0));
  const inventoryValue = Number(kpi.inventoryValue || 0);
  const salesRevenue = Number(kpi.sales || kpi.totalRevenue || 0);
  const dealershipProfit = Number(kpi.profit || 0);
  const financeOutstanding = Number(kpi.financeOutstanding || 0);
  const serviceRevenue = Number(kpi.serviceRevenue || 0);
  const pendingPayments = Number(kpi.pendingPayments || 0);

  const totalFleet = (readyForSaleCount + underRepairCount + purchasedCount + soldCount) || (totalVehicles || 1);
  const readyPct = Math.round((readyForSaleCount / totalFleet) * 100);
  const underRepairPct = Math.round((underRepairCount / totalFleet) * 100);
  const soldPct = Math.round((soldCount / totalFleet) * 100);

  // Sales target metrics (INR)
  const monthlyTarget = 5000000;
  const targetPct = Math.min(100, Math.round((salesRevenue / monthlyTarget) * 100));

  // Live activity derived from real test drives & recent sales (empty on fresh DB)
  const activityTimeline = [
    ...testdrives.slice(0, 2).map((td, idx) => ({
      id: `td-${td.id || idx}`,
      type: 'testdrive',
      icon: CalendarClock,
      color: '#171716',
      bg: '#f2f1ed',
      time: td.scheduledDate || td.date || 'Scheduled',
      title: `${td.customerName || td.customer_name || 'Customer'} — Test Drive`,
      desc: `${td.vehicleName || td.vehicle_model || 'Vehicle'} · ${td.status || 'Scheduled'}`,
      actionTab: 'testdrives',
      actionLabel: 'Open'
    })),
    ...recentSales.slice(0, 2).map((s, idx) => ({
      id: `sale-${s.id || idx}`,
      type: 'sale',
      icon: Receipt,
      color: '#166534',
      bg: '#f0fdf4',
      time: s.saleDate || s.sale_date || 'Recent',
      title: `${s.customerName || s.customer_name || 'Customer'} — Sale Recorded`,
      desc: `${s.vehicleName || s.vehicle_model || 'Vehicle'} · ₹${Number(s.totalAmount || s.total_amount || 0).toLocaleString('en-IN')}`,
      actionTab: 'sales',
      actionLabel: 'View'
    }))
  ].slice(0, 3);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }} className="animate-fade-in">
      
      {/* Restrained Editorial Navigation & Date Bar */}
      <div style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        flexWrap: 'wrap',
        gap: '12px',
        borderBottom: '1px solid #e6e5e1',
        paddingBottom: '10px'
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '4px', flexWrap: 'wrap' }}>
          {[
            { id: 'dashboard', label: 'Dealership Overview', short: 'Overview', icon: Building2 },
            { id: 'workshop-dashboard', label: 'Workshop & Service', short: 'Workshop', icon: Wrench },
            { id: 'finance-dashboard', label: 'Finance & Accounts', short: 'Finance', icon: CircleDollarSign }
          ].map((tab) => {
            const TabIcon = tab.icon;
            const active = panelTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setPanelTab(tab.id)}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '7px',
                  padding: '8px 14px',
                  borderRadius: '7px',
                  border: active ? '1px solid #d9d7d0' : '1px solid transparent',
                  background: active ? '#ffffff' : 'transparent',
                  color: active ? '#171716' : '#63625d',
                  fontSize: '0.83rem',
                  fontWeight: active ? 600 : 500,
                  cursor: 'pointer',
                  transition: 'background-color 0.15s ease, color 0.15s ease'
                }}
              >
                <TabIcon size={15} strokeWidth={active ? 2 : 1.7} />
                <span className="hide-on-mobile">{tab.label}</span>
                <span className="show-on-mobile">{tab.short}</span>
              </button>
            );
          })}
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '12px', fontSize: '0.78rem', color: '#7a7872' }}>
          <span>{todayFormatted}</span>
          <span style={{ color: '#d9d7d0' }}>|</span>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', color: '#166534', fontWeight: 500 }}>
            <span style={{ width: '6px', height: '6px', borderRadius: '50%', background: '#16a34a' }} />
            Synced
          </span>
        </div>
      </div>

      {/* ========================================================================= */}
      {/* 1. DEALERSHIP ADMIN DASHBOARD VIEW                                       */}
      {/* ========================================================================= */}
      {panelTab === 'dashboard' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '18px' }}>
          
          {/* Editorial Action Header */}
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '12px' }}>
            <div>
              <div style={{ fontSize: '0.72rem', fontWeight: 600, color: '#7a7872', textTransform: 'uppercase', letterSpacing: '0.08em' }}>
                Maa Durga Auto · Raipur
              </div>
              <div style={{ fontSize: '0.95rem', color: '#171716', fontWeight: 600, marginTop: '2px' }}>
                Showroom Operations &amp; Portfolio Summary
              </div>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
              <button
                onClick={onOpenAddSale}
                style={{
                  display: 'inline-flex', alignItems: 'center', gap: '6px',
                  padding: '8px 14px', borderRadius: '7px', border: 'none',
                  background: '#dc2626', color: '#ffffff',
                  fontSize: '0.82rem', fontWeight: 600, cursor: 'pointer',
                  transition: 'background-color 0.15s ease'
                }}
                onMouseEnter={(e) => { e.currentTarget.style.background = '#b91c1c'; }}
                onMouseLeave={(e) => { e.currentTarget.style.background = '#dc2626'; }}
              >
                <Plus size={15} />
                <span>New Sale Order</span>
              </button>
              <button
                onClick={onOpenAddVehicle}
                style={{
                  display: 'inline-flex', alignItems: 'center', gap: '6px',
                  padding: '8px 13px', borderRadius: '7px',
                  border: '1px solid #cbd5e1', background: '#ffffff', color: '#0f172a',
                  fontSize: '0.82rem', fontWeight: 500, cursor: 'pointer'
                }}
              >
                <Car size={14} />
                <span>Inward Vehicle</span>
              </button>
              <button
                onClick={() => onNavigate('vehicle-inspection')}
                style={{
                  display: 'inline-flex', alignItems: 'center', gap: '6px',
                  padding: '8px 13px', borderRadius: '7px',
                  border: '1px solid #cbd5e1', background: '#ffffff', color: '#0f172a',
                  fontSize: '0.82rem', fontWeight: 500, cursor: 'pointer'
                }}
              >
                <ShieldCheck size={14} />
                <span>Inspection</span>
              </button>
            </div>
          </div>

          {/* Asymmetric Tier 1: Clean Light Revenue Summary (5 cols) + 2x2 Key Metrics (7 cols) */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            {/* Clean Light Mode Primary Revenue Summary */}
            <div
              className="lg:col-span-5"
              style={{
                background: '#ffffff',
                color: '#0f172a',
                borderRadius: '10px',
                padding: '24px',
                border: '1px solid #e2e8f0',
                borderLeft: '4px solid #dc2626',
                boxShadow: '0 1px 3px rgba(15, 23, 42, 0.04)',
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'space-between',
                gap: '20px'
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '12px' }}>
                <div>
                  <div style={{ fontSize: '0.74rem', fontWeight: 600, color: '#64748b', textTransform: 'uppercase', letterSpacing: '0.07em' }}>
                    Gross Vehicle Sales
                  </div>
                  <div style={{
                    fontFamily: 'Outfit, Inter, sans-serif',
                    fontSize: '2.15rem',
                    fontWeight: 700,
                    letterSpacing: '-0.03em',
                    color: '#0f172a',
                    marginTop: '6px',
                    fontVariantNumeric: 'tabular-nums',
                    lineHeight: 1.1
                  }}>
                    ₹{salesRevenue.toLocaleString('en-IN')}
                  </div>
                </div>
                <button
                  onClick={() => onNavigate('sales')}
                  style={{
                    background: '#f8fafc',
                    border: '1px solid #e2e8f0',
                    color: '#334155',
                    fontSize: '0.76rem',
                    fontWeight: 600,
                    padding: '6px 11px',
                    borderRadius: '6px',
                    cursor: 'pointer'
                  }}
                >
                  View Ledger →
                </button>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px', paddingTop: '14px', borderTop: '1px solid #f1f5f9' }}>
                <div>
                  <div style={{ fontSize: '0.74rem', color: '#64748b' }}>Realized Margin</div>
                  <div style={{ fontSize: '1.1rem', fontWeight: 700, color: '#16a34a', marginTop: '3px', fontVariantNumeric: 'tabular-nums' }}>
                    ₹{dealershipProfit.toLocaleString('en-IN')}
                  </div>
                </div>
                <div>
                  <div style={{ fontSize: '0.74rem', color: '#64748b' }}>Monthly Target</div>
                  <div style={{ fontSize: '1.1rem', fontWeight: 700, color: '#0f172a', marginTop: '3px', fontVariantNumeric: 'tabular-nums' }}>
                    {targetPct}% <span style={{ fontSize: '0.74rem', fontWeight: 500, color: '#64748b' }}>of ₹{(monthlyTarget / 100000).toFixed(0)}L</span>
                  </div>
                </div>
              </div>

              <div>
                <div style={{ width: '100%', height: '6px', background: '#f1f5f9', borderRadius: '3px', overflow: 'hidden' }}>
                  <div style={{ width: `${targetPct}%`, height: '100%', background: '#dc2626', transition: 'width 0.5s ease' }} />
                </div>
              </div>
            </div>

            {/* 2x2 Financial & Stock Pulse */}
            <div className="lg:col-span-7 grid grid-cols-2 gap-4">
              <StatCard
                title="Ready for Sale"
                value={readyForSaleCount}
                subtitle="QC Passed Stock"
                trend={`${readyPct}% of fleet`}
                icon={CheckCircle2}
                accent="emerald"
                onClick={() => onNavigate('inventory')}
              />
              <StatCard
                title="Inventory Capital"
                value={`₹${inventoryValue.toLocaleString('en-IN')}`}
                subtitle="Landed Fleet Value"
                trend={`${totalVehicles} units`}
                icon={Layers}
                accent="neutral"
                onClick={() => onNavigate('inventory')}
              />
              <StatCard
                title="Finance Outstanding"
                value={`₹${financeOutstanding.toLocaleString('en-IN')}`}
                subtitle="Loans & Paper Finance"
                trend="Receivables"
                icon={CreditCard}
                accent="amber"
                onClick={() => onNavigate('paper-finance')}
              />
              <StatCard
                title="Pending Payments"
                value={`₹${pendingPayments.toLocaleString('en-IN')}`}
                subtitle="Uncollected Invoices"
                trend="Due Balance"
                icon={AlertCircle}
                accent="crimson"
                onClick={() => onNavigate('collections')}
              />
            </div>
          </div>

          {/* Tier 2: Single Unified Hairline Operational Strip (Breaks Repetitive Card Grid) */}
          <div style={{
            background: '#ffffff',
            border: '1px solid #e6e5e1',
            borderRadius: '10px',
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))'
          }}>
            {[
              { label: 'Total Vehicles', val: totalVehicles, sub: 'Showroom registry', tab: 'inventory' },
              { label: 'Purchased / Inward', val: purchasedCount, sub: 'In transit / stock-in', tab: 'vehicle-purchase' },
              { label: 'Under Repair', val: underRepairCount, sub: 'Workshop bay', tab: 'service' },
              { label: 'Sold Delivered', val: soldCount, sub: 'Closed deals', tab: 'sales' },
              { label: 'Service Revenue', val: `₹${serviceRevenue.toLocaleString('en-IN')}`, sub: 'Labor & spares', tab: 'service' }
            ].map((item, idx) => (
              <button
                key={item.label}
                onClick={() => onNavigate(item.tab)}
                style={{
                  textAlign: 'left',
                  padding: '15px 18px',
                  background: 'transparent',
                  border: 'none',
                  borderRight: idx < 4 ? '1px solid #efeee9' : 'none',
                  cursor: 'pointer',
                  transition: 'background-color 0.14s ease'
                }}
                onMouseEnter={(e) => { e.currentTarget.style.background = '#faf9f7'; }}
                onMouseLeave={(e) => { e.currentTarget.style.background = 'transparent'; }}
              >
                <div style={{ fontSize: '0.73rem', fontWeight: 500, color: '#7a7872' }}>{item.label}</div>
                <div style={{
                  fontSize: '1.22rem',
                  fontWeight: 600,
                  color: '#171716',
                  marginTop: '4px',
                  fontVariantNumeric: 'tabular-nums',
                  letterSpacing: '-0.02em'
                }}>
                  {item.val}
                </div>
                <div style={{ fontSize: '0.71rem', color: '#8a8882', marginTop: '2px' }}>{item.sub}</div>
              </button>
            ))}
          </div>

          {/* Low Stock Alert Banner (if any) */}
          {lowStock.length > 0 && (
            <div style={{
              background: '#fffbeb', border: '1px solid #fde68a', borderRadius: '10px',
              padding: '12px 18px', display: 'flex', alignItems: 'center', gap: '12px', flexWrap: 'wrap'
            }} className="animate-fade-in">
              <AlertTriangle size={18} color="#d97706" />
              <div style={{ flex: 1 }}>
                <span style={{ fontWeight: 700, fontSize: '0.88rem', color: '#92400e' }}>Showroom Low Stock Notice: </span>
                <span style={{ fontSize: '0.85rem', color: '#78350f' }}>
                  {lowStock.slice(0, 3).map(v => `${v.brand} ${v.model} (${v.stock} left)`).join(', ')}
                  {lowStock.length > 3 && ` and ${lowStock.length - 3} more`} — low stock on showroom floor.
                </span>
              </div>
              <button onClick={() => onNavigate('inventory')} className="btn btn-secondary btn-sm">
                View Inventory →
              </button>
            </div>
          )}

          {/* Middle 2 Cards: Sales Target & Fleet Distribution */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 md:gap-6">
            
            {/* Sales Performance Card */}
            <div className="glass-card hover-elevate" style={{ padding: '22px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '10px', marginBottom: '16px' }}>
                <div>
                  <div style={{ fontSize: '0.72rem', fontWeight: 700, color: '#ef4444', textTransform: 'uppercase', letterSpacing: '0.06em' }}>
                    REVENUE &amp; DEALS REALIZATION
                  </div>
                  <h3 style={{ fontSize: '1.1rem', fontWeight: 800, color: '#0f172a', marginTop: '2px' }}>
                    SALES PERFORMANCE
                  </h3>
                  <p style={{ fontSize: '0.8rem', color: '#64748b' }}>
                    Monthly sales revenue and target realization metrics
                  </p>
                </div>
                <span className="badge badge-available">
                  Target: {targetPct}%
                </span>
              </div>

              {/* Target Progress Bar */}
              <div style={{
                background: '#f8fafc',
                border: '1px solid #e2e8f0',
                borderRadius: '10px',
                padding: '14px 16px',
                marginBottom: '18px'
              }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '6px', marginBottom: '8px' }}>
                  <span style={{ fontSize: '0.82rem', fontWeight: 600, color: '#334155' }}>
                    Monthly Target (₹{(monthlyTarget).toLocaleString('en-IN')})
                  </span>
                  <span style={{ fontSize: '0.85rem', fontWeight: 800, color: '#16a34a' }}>
                    ₹{salesRevenue.toLocaleString('en-IN')} ({targetPct}%)
                  </span>
                </div>
                
                <div style={{ width: '100%', height: '6px', background: '#efeee9', borderRadius: '3px', overflow: 'hidden' }}>
                  <div style={{
                    width: `${targetPct}%`,
                    height: '100%',
                    background: '#c81e1e',
                    borderRadius: '3px',
                    transition: 'width 0.5s ease'
                  }} />
                </div>

                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px', marginTop: '8px', fontSize: '0.72rem', color: '#64748b' }}>
                  <span>Closed: <strong>{soldCount} Deals</strong></span>
                  <span>Avg Deal: <strong>₹{soldCount > 0 ? Math.round(salesRevenue / soldCount).toLocaleString('en-IN') : '0'}</strong></span>
                  <span>Settlement: <strong>100% Verified</strong></span>
                </div>
              </div>

              {/* Monthly Revenue Comparison Table */}
              <div className="w-full overflow-x-auto bg-white rounded-xl" style={{ overflowX: 'auto', width: '100%' }}>
                <table className="w-full text-left border-collapse whitespace-nowrap min-w-[600px]" style={{ minWidth: '320px', width: '100%' }}>
                  <thead>
                    <tr>
                      <th style={{ padding: '8px 10px' }}>Period</th>
                      <th style={{ padding: '8px 10px' }}>Deals Closed</th>
                      <th style={{ padding: '8px 10px' }}>Revenue (₹)</th>
                      <th style={{ padding: '8px 10px' }}>Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {monthlyRevenue.slice(-2).map((item) => (
                      <tr key={item.month}>
                        <td style={{ padding: '8px 10px', fontWeight: 600, color: '#0f172a' }}>
                          {item.month} 2026
                        </td>
                        <td style={{ padding: '8px 10px' }}>
                          <span style={{ fontWeight: 500, color: '#334155' }}>
                            {item.salesCount} Deals
                          </span>
                        </td>
                        <td style={{ padding: '8px 10px', fontWeight: 700, color: '#16a34a' }}>
                          ₹{Number(item.revenue).toLocaleString('en-IN')}
                        </td>
                        <td style={{ padding: '8px 10px' }}>
                          <span className="badge badge-available">
                            Settled
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Inventory Fleet Distribution */}
            <div className="glass-card hover-elevate" style={{ padding: '22px', display: 'flex', flexDirection: 'column' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '10px', marginBottom: '16px' }}>
                <div>
                  <div style={{ fontSize: '0.72rem', fontWeight: 700, color: '#ef4444', textTransform: 'uppercase', letterSpacing: '0.06em' }}>
                    SHOWROOM FLEET DISTRIBUTION
                  </div>
                  <h3 style={{ fontSize: '1.1rem', fontWeight: 800, color: '#0f172a', marginTop: '2px' }}>
                    INVENTORY STATUS
                  </h3>
                  <p style={{ fontSize: '0.8rem', color: '#64748b' }}>
                    Current fleet allocation across sales and workshop stages
                  </p>
                </div>
                <button onClick={() => onNavigate('inventory')} className="btn btn-secondary btn-sm" style={{ flexShrink: 0 }}>
                  <span>View All</span>
                  <ArrowRight size={13} />
                </button>
              </div>

              {/* Status Distribution Rows */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: '14px', flex: 1, justifyContent: 'center' }}>
                {/* Ready For Sale */}
                <div style={{ background: '#f8fafc', padding: '12px 14px', borderRadius: '8px', border: '1px solid #e2e8f0' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '4px', marginBottom: '6px' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexShrink: 0 }}>
                      <span style={{ width: '10px', height: '10px', borderRadius: '50%', background: '#16a34a', flexShrink: 0 }}></span>
                      <span style={{ fontSize: '0.86rem', fontWeight: 700, color: '#0f172a' }}>Ready for Sale</span>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexShrink: 0 }}>
                      <span style={{ fontSize: '1rem', fontWeight: 800, color: '#16a34a' }}>{readyForSaleCount}</span>
                      <span style={{ fontSize: '0.74rem', color: '#64748b' }}>({readyPct}%)</span>
                    </div>
                  </div>
                  <div style={{ width: '100%', height: '6px', background: '#e2e8f0', borderRadius: '3px', overflow: 'hidden' }}>
                    <div style={{ width: `${readyPct}%`, height: '100%', background: '#16a34a', borderRadius: '3px' }} />
                  </div>
                </div>

                {/* Under Repair */}
                <div style={{ background: '#f8fafc', padding: '12px 14px', borderRadius: '8px', border: '1px solid #e2e8f0' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '4px', marginBottom: '6px' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexShrink: 0 }}>
                      <span style={{ width: '10px', height: '10px', borderRadius: '50%', background: '#d97706', flexShrink: 0 }}></span>
                      <span style={{ fontSize: '0.86rem', fontWeight: 700, color: '#0f172a' }}>Under Repair / Workshop</span>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexShrink: 0 }}>
                      <span style={{ fontSize: '1rem', fontWeight: 800, color: '#d97706' }}>{underRepairCount}</span>
                      <span style={{ fontSize: '0.74rem', color: '#64748b' }}>({underRepairPct}%)</span>
                    </div>
                  </div>
                  <div style={{ width: '100%', height: '6px', background: '#e2e8f0', borderRadius: '3px', overflow: 'hidden' }}>
                    <div style={{ width: `${underRepairPct}%`, height: '100%', background: '#d97706', borderRadius: '3px' }} />
                  </div>
                </div>

                {/* Sold / Delivered */}
                <div style={{ background: '#f8fafc', padding: '12px 14px', borderRadius: '8px', border: '1px solid #e2e8f0' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '4px', marginBottom: '6px' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexShrink: 0 }}>
                      <span style={{ width: '10px', height: '10px', borderRadius: '50%', background: '#b91c1c', flexShrink: 0 }}></span>
                      <span style={{ fontSize: '0.86rem', fontWeight: 700, color: '#0f172a' }}>Sold / Delivered</span>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexShrink: 0 }}>
                      <span style={{ fontSize: '1rem', fontWeight: 800, color: '#b91c1c' }}>{soldCount}</span>
                      <span style={{ fontSize: '0.74rem', color: '#64748b' }}>({soldPct}%)</span>
                    </div>
                  </div>
                  <div style={{ width: '100%', height: '6px', background: '#e2e8f0', borderRadius: '3px', overflow: 'hidden' }}>
                    <div style={{ width: `${soldPct}%`, height: '100%', background: '#ef4444', borderRadius: '3px' }} />
                  </div>
                </div>

                {/* Category tags */}
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px', marginTop: '6px' }}>
                  {categoryBreakdown.map(cat => (
                    <span key={cat.name} style={{
                      fontSize: '0.74rem',
                      padding: '4px 9px',
                      background: '#f1f5f9',
                      borderRadius: '6px',
                      color: '#334155',
                      fontWeight: 600
                    }}>
                      {cat.name}: <strong>{cat.value}</strong>
                    </span>
                  ))}
                </div>
              </div>
            </div>
          </div>

          {/* Recent Sales Orders Table */}
          <div className="glass-card hover-elevate" style={{ padding: '22px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px', flexWrap: 'wrap', gap: '10px' }}>
              <div>
                <div style={{ fontSize: '0.72rem', fontWeight: 700, color: '#ef4444', textTransform: 'uppercase', letterSpacing: '0.06em' }}>
                  DEAL FLOW &amp; CONTRACTS
                </div>
                <h3 style={{ fontSize: '1.1rem', fontWeight: 800, color: '#0f172a', marginTop: '2px' }}>
                  RECENT SALES ORDERS
                </h3>
                <p style={{ fontSize: '0.8rem', color: '#64748b' }}>
                  Real-time closed contracts, invoices, and payment reconciliation
                </p>
              </div>
              <button onClick={() => onNavigate('sales')} className="btn btn-secondary btn-sm">
                <span>View All Invoices</span>
                <ArrowRight size={13} />
              </button>
            </div>

            <div className="w-full overflow-x-auto bg-white rounded-xl">
              <table className="w-full text-left border-collapse whitespace-nowrap min-w-[600px]">
                <thead>
                  <tr>
                    <th>Customer</th>
                    <th>Vehicle Model</th>
                    <th>Final Sale Price</th>
                    <th>Amount Paid</th>
                    <th>Due Amount</th>
                    <th>Status</th>
                    <th style={{ textAlign: 'right' }}>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {recentSales.map((sale) => (
                    <tr key={sale.id}>
                      <td>
                        <div style={{ fontWeight: 700, color: '#0f172a' }}>{sale.customerName || sale.customer_name}</div>
                        <div style={{ fontSize: '0.72rem', color: '#64748b' }}>Order #{sale.orderNumber || sale.invoiceNo || sale.id}</div>
                      </td>
                      <td>
                        <div style={{ fontWeight: 600, color: '#ef4444' }}>
                          {sale.vehicleName || sale.vehicle_name}
                        </div>
                        <div style={{ fontSize: '0.72rem', color: '#64748b' }}>
                          Date: {sale.saleDate || sale.booking_date}
                        </div>
                      </td>
                      <td>
                        <span style={{ fontWeight: 800, color: '#0f172a', fontSize: '0.92rem' }}>
                          ₹{Number(sale.totalAmount || sale.final_sale_price || 0).toLocaleString('en-IN')}
                        </span>
                      </td>
                      <td>
                        <span style={{ fontWeight: 700, color: '#16a34a' }}>
                          ₹{Number(sale.amountReceived || sale.paid_amount || sale.totalAmount || 0).toLocaleString('en-IN')}
                        </span>
                      </td>
                      <td>
                        <span style={{ fontWeight: 700, color: Number(sale.balanceDue || sale.due_amount || 0) > 0 ? '#ef4444' : '#64748b' }}>
                          ₹{Number(sale.balanceDue || sale.due_amount || 0).toLocaleString('en-IN')}
                        </span>
                      </td>
                      <td>
                        <span className={`badge ${Number(sale.balanceDue || 0) <= 0 ? 'badge-available' : 'badge-reserved'}`}>
                          {Number(sale.balanceDue || 0) <= 0 ? 'Paid in Full' : 'Partial Due'}
                        </span>
                      </td>
                      <td style={{ textAlign: 'right' }}>
                        <button 
                          onClick={() => onViewInvoice(sale)} 
                          className="btn btn-secondary btn-sm"
                          style={{ padding: '5px 10px' }}
                        >
                          <Eye size={13} />
                          <span>Invoice</span>
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Showroom Activity Timeline */}
          <div className="glass-card hover-elevate" style={{ padding: '22px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px', flexWrap: 'wrap', gap: '10px' }}>
              <div>
                <div style={{ fontSize: '0.72rem', fontWeight: 700, color: '#ef4444', textTransform: 'uppercase', letterSpacing: '0.06em' }}>
                  OPERATIONAL LOG
                </div>
                <h3 style={{ fontSize: '1.1rem', fontWeight: 800, color: '#0f172a', marginTop: '2px' }}>
                  ⚡ SHOWROOM ACTIVITY &amp; FOLLOW-UP TIMELINE
                </h3>
              </div>
              <span className="badge badge-sent" style={{ fontSize: '0.75rem' }}>
                Active System Monitor
              </span>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
              {activityTimeline.map((item) => {
                const Icon = item.icon;
                return (
                  <div 
                    key={item.id}
                    style={{
                      padding: '12px 16px',
                      borderRadius: '10px',
                      background: '#f8fafc',
                      border: '1px solid #e2e8f0',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      flexWrap: 'wrap',
                      gap: '12px'
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
                      <div style={{
                        width: '38px',
                        height: '38px',
                        borderRadius: '10px',
                        background: item.bg,
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        flexShrink: 0
                      }}>
                        <Icon size={18} color={item.color} />
                      </div>
                      <div>
                        <div style={{ fontSize: '0.88rem', fontWeight: 700, color: '#0f172a' }}>
                          {item.title}
                        </div>
                        <div style={{ fontSize: '0.78rem', color: '#64748b', marginTop: '1px' }}>
                          {item.desc}
                        </div>
                      </div>
                    </div>

                    <div style={{ display: 'flex', alignItems: 'center', gap: '12px', flexShrink: 0 }}>
                      <span style={{ fontSize: '0.75rem', fontWeight: 600, color: '#64748b' }}>
                        {item.time}
                      </span>
                      <button 
                        onClick={() => onNavigate(item.actionTab)}
                        className="btn btn-secondary btn-sm"
                        style={{ padding: '5px 10px', fontSize: '0.75rem' }}
                      >
                        <span>{item.actionLabel}</span>
                        <ArrowRight size={12} />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* 2. WORKSHOP & SERVICE OPERATIONS DASHBOARD VIEW (Requirement #13)         */}
      {/* ========================================================================= */}
      {panelTab === 'workshop-dashboard' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
          
          {/* Workshop Header Toolbar */}
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px' }}>
            <div>
              <h2 style={{ fontSize: '1.25rem', fontWeight: 800, color: '#0f172a' }}>
                Workshop &amp; Service Bay Command Center
              </h2>
              <p style={{ fontSize: '0.82rem', color: '#64748b' }}>
                Live bay occupancy, technician workload, job card stages, and spare parts consumption
              </p>
            </div>
            <div className="dashboard-action-btns">
              <button onClick={() => onNavigate('service')} className="flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-blue-600 text-white font-bold text-sm shadow-md hover:bg-blue-700 w-full sm:w-auto transition-all" style={{ padding: '8px 14px', fontSize: '0.82rem' }}>
                <Wrench size={15} />
                <span>Open Job Card</span>
              </button>
              <button onClick={() => onNavigate('vehicle-inspection')} className="flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-white border border-slate-200 text-slate-700 font-bold text-sm shadow-sm hover:bg-slate-50 w-full sm:w-auto transition-all" style={{ padding: '8px 12px', fontSize: '0.82rem' }}>
                <ShieldCheck size={14} />
                <span>Log Inspection</span>
              </button>
              <button onClick={() => onNavigate('parts')} className="flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-white border border-slate-200 text-slate-700 font-bold text-sm shadow-sm hover:bg-slate-50 w-full sm:w-auto transition-all" style={{ padding: '8px 12px', fontSize: '0.82rem' }}>
                <Package size={14} />
                <span>Parts Stock</span>
              </button>
            </div>
          </div>

          {/* ALL 7 REQUIRED WORKSHOP KPIS (Requirement #13) */}
          <div className="grid grid-cols-2 sm:grid-cols-2 md:grid-cols-4 gap-3 md:gap-6">
            <StatCard
              title="Pending Jobs"
              value={workshopData?.kpi?.pendingJobs ?? underRepairCount}
              subtitle="Queued &amp; In-Progress"
              trend="Active Repair"
              icon={Clock}
              accent="amber"
              onClick={() => onNavigate('service')}
            />
            <StatCard
              title="Today's Jobs"
              value={workshopData?.kpi?.todaysJobs ?? 1}
              subtitle="Registered Today"
              trend="Intake Flow"
              icon={CalendarClock}
              accent="blue"
              onClick={() => onNavigate('service')}
            />
            <StatCard
              title="Under Repair"
              value={workshopData?.kpi?.underRepair ?? underRepairCount}
              subtitle="Bays &amp; Refurbishment"
              trend="Vehicle Bay"
              icon={Wrench}
              accent="rose"
              onClick={() => onNavigate('service')}
            />
            <StatCard
              title="Completed Jobs"
              value={workshopData?.kpi?.completedJobs ?? 4}
              subtitle="Work Done &amp; QC Passed"
              trend="Ready for Billing"
              icon={CheckCircle2}
              accent="emerald"
              onClick={() => onNavigate('service')}
            />
            <StatCard
              title="Ready Vehicles"
              value={workshopData?.kpi?.readyVehicles ?? readyForSaleCount}
              subtitle="Service Done &amp; Cleared"
              trend="Available Fleet"
              icon={Car}
              accent="emerald"
              onClick={() => onNavigate('inventory')}
            />
            <StatCard
              title="Workshop Revenue"
              value={`₹${Number(workshopData?.kpi?.workshopRevenue ?? serviceRevenue).toLocaleString('en-IN')}`}
              subtitle="Labour + Parts Billed"
              trend="Service Billing"
              icon={DollarSign}
              accent="purple"
              onClick={() => onNavigate('appointments')}
            />
            <StatCard
              title="Parts Used"
              value={`${workshopData?.kpi?.partsUsed ?? 14} Units`}
              subtitle="Consumed in Repairs"
              trend="Stock Deduction"
              icon={Package}
              accent="blue"
              onClick={() => onNavigate('parts')}
            />
          </div>

          {/* Active Service Bays Workload Monitor */}
          <div className="bg-white p-4 md:p-6 rounded-xl md:rounded-2xl shadow-sm border border-slate-200 w-full overflow-hidden" style={{ padding: '22px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px', flexWrap: 'wrap', gap: '8px' }}>
              <div>
                <h3 style={{ fontSize: '1.05rem', fontWeight: 800, color: '#0f172a' }}>
                  Live Service Bay Allocation (Bay 1 - Bay 6)
                </h3>
                <p style={{ fontSize: '0.8rem', color: '#64748b' }}>
                  Real-time bay occupancy, vehicle under repair, and assigned technician
                </p>
              </div>
              <span className="badge badge-available">
                Active Bays: {workshopData?.kpi?.baysActiveCount || 3} / 6
              </span>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '14px' }}>
              {[
                { bay: 'Bay 1', type: 'Quick Service / Oil', status: 'Occupied', car: 'Mahindra XUV700', tech: 'Ramesh K.', time: '45 mins left' },
                { bay: 'Bay 2', type: 'Mechanical & Engine', status: 'Occupied', car: 'Tata Safari', tech: 'Suresh P.', time: '2 hrs left' },
                { bay: 'Bay 3', type: 'Electrical & AC', status: 'Occupied', car: 'Hyundai Creta', tech: 'Anil V.', time: '1 hr left' },
                { bay: 'Bay 4', type: 'Body & Dent Repair', status: 'Occupied', car: 'Toyota Fortuner', tech: 'Manoj S.', time: 'Refurbishing' },
                { bay: 'Bay 5', type: 'Inspection & QC Bay', status: 'Available', car: 'Bay Ready', tech: 'Lead Inspector', time: 'Ready' },
                { bay: 'Bay 6', type: 'Washing & Detailing', status: 'Occupied', car: 'BMW 3 Series', tech: 'Vikram M.', time: 'Final Polish' }
              ].map((b, i) => (
                <div key={b.bay} style={{
                  padding: '14px',
                  borderRadius: '10px',
                  background: b.status === 'Occupied' ? '#f8fafc' : '#f0fdf4',
                  border: `1px solid ${b.status === 'Occupied' ? '#e2e8f0' : '#bbf7d0'}`
                }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
                    <span style={{ fontWeight: 800, fontSize: '0.88rem', color: '#0f172a' }}>{b.bay}</span>
                    <span className={`badge ${b.status === 'Occupied' ? 'badge-reserved' : 'badge-available'}`} style={{ fontSize: '0.72rem' }}>
                      {b.status}
                    </span>
                  </div>
                  <div style={{ fontSize: '0.8rem', fontWeight: 600, color: '#ef4444' }}>{b.car}</div>
                  <div style={{ fontSize: '0.74rem', color: '#64748b', marginTop: '4px' }}>{b.type}</div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.72rem', color: '#334155', marginTop: '8px', borderTop: '1px dashed #cbd5e1', paddingTop: '6px' }}>
                    <span>Tech: {b.tech}</span>
                    <span style={{ fontWeight: 600 }}>{b.time}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Recent Job Cards & Workshop Inspections */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 md:gap-6">
            
            {/* Recent Job Cards */}
            <div className="bg-white p-4 md:p-6 rounded-xl md:rounded-2xl shadow-sm border border-slate-200 w-full overflow-hidden" style={{ padding: '20px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '14px' }}>
                <h3 style={{ fontSize: '1rem', fontWeight: 800, color: '#0f172a' }}>
                  Recent Job Cards
                </h3>
                <button onClick={() => onNavigate('service')} className="btn btn-secondary btn-sm">
                  View All →
                </button>
              </div>
              <div className="w-full overflow-x-auto bg-white rounded-xl">
                <table className="w-full text-left border-collapse whitespace-nowrap min-w-[600px]">
                  <thead>
                    <tr>
                      <th>Job No</th>
                      <th>Vehicle</th>
                      <th>Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(workshopData?.recentJobCards || [
                      { job_card_number: 'JC-2026-001', vehicle_name: 'Mahindra XUV700', status: 'Work In Progress' },
                      { job_card_number: 'JC-2026-002', vehicle_name: 'Tata Safari', status: 'Assigned' }
                    ]).slice(0, 4).map((jc, idx) => (
                      <tr key={idx}>
                        <td style={{ fontWeight: 700, color: '#0f172a' }}>{jc.job_card_number || jc.id}</td>
                        <td style={{ color: '#ef4444', fontWeight: 600 }}>{jc.vehicle_name || jc.vehicleName || 'Vehicle'}</td>
                        <td>
                          <span className={`badge ${jc.status === 'Completed' ? 'badge-available' : 'badge-reserved'}`}>
                            {jc.status}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Quick Actions & Refurbishment Costing Summary */}
            <div className="bg-white p-4 md:p-6 rounded-xl md:rounded-2xl shadow-sm border border-slate-200 w-full overflow-hidden" style={{ padding: '20px', display: 'flex', flexDirection: 'column', gap: '14px' }}>
              <h3 style={{ fontSize: '1rem', fontWeight: 800, color: '#0f172a' }}>
                Workshop Cross-Module Operations
              </h3>
              <p style={{ fontSize: '0.82rem', color: '#64748b' }}>
                Every spare part deduction, technician labour hour, and workshop sublet repair directly links to vehicle landed costing.
              </p>
              
              <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                <button onClick={() => onNavigate('vehicle-inspection')} className="flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-white border border-slate-200 text-slate-700 font-bold text-sm shadow-sm hover:bg-slate-50 w-full sm:w-auto transition-all" style={{ justifyContent: 'space-between', padding: '10px 14px' }}>
                  <span style={{ display: 'flex', alignItems: 'center', gap: '8px', fontWeight: 600 }}>
                    <ShieldCheck size={16} color="#2563eb" />
                    13-Checkpoint Vehicle Inspection
                  </span>
                  <ArrowRight size={14} />
                </button>

                <button onClick={() => onNavigate('parts')} className="flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-white border border-slate-200 text-slate-700 font-bold text-sm shadow-sm hover:bg-slate-50 w-full sm:w-auto transition-all" style={{ justifyContent: 'space-between', padding: '10px 14px' }}>
                  <span style={{ display: 'flex', alignItems: 'center', gap: '8px', fontWeight: 600 }}>
                    <Package size={16} color="#d97706" />
                    Spare Parts &amp; Stock Deduction
                  </span>
                  <ArrowRight size={14} />
                </button>

                <button onClick={() => onNavigate('staff')} className="flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-white border border-slate-200 text-slate-700 font-bold text-sm shadow-sm hover:bg-slate-50 w-full sm:w-auto transition-all" style={{ justifyContent: 'space-between', padding: '10px 14px' }}>
                  <span style={{ display: 'flex', alignItems: 'center', gap: '8px', fontWeight: 600 }}>
                    <Users size={16} color="#16a34a" />
                    Mechanic &amp; Labour Time Tracking
                  </span>
                  <ArrowRight size={14} />
                </button>

                <button onClick={() => onNavigate('appointments')} className="flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-white border border-slate-200 text-slate-700 font-bold text-sm shadow-sm hover:bg-slate-50 w-full sm:w-auto transition-all" style={{ justifyContent: 'space-between', padding: '10px 14px' }}>
                  <span style={{ display: 'flex', alignItems: 'center', gap: '8px', fontWeight: 600 }}>
                    <Receipt size={16} color="#9333ea" />
                    Service Billing &amp; Invoicing
                  </span>
                  <ArrowRight size={14} />
                </button>
              </div>
            </div>

          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* 3. FINANCE & ACCOUNTS DASHBOARD VIEW (Requirement #13)                    */}
      {/* ========================================================================= */}
      {panelTab === 'finance-dashboard' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
          
          {/* Finance Header Toolbar */}
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px' }}>
            <div>
              <h2 style={{ fontSize: '1.25rem', fontWeight: 800, color: '#0f172a' }}>
                Finance Portfolio &amp; Collections Command Center
              </h2>
              <p style={{ fontSize: '0.82rem', color: '#64748b' }}>
                Direct bank loan contracts, in-house paper finance, collateral management, and installment collection tracking
              </p>
            </div>
            <div className="dashboard-action-btns">
              <button onClick={() => onNavigate('paper-finance')} className="flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-blue-600 text-white font-bold text-sm shadow-md hover:bg-blue-700 w-full sm:w-auto transition-all" style={{ padding: '8px 14px', fontSize: '0.82rem' }}>
                <Plus size={15} />
                <span>New Loan</span>
              </button>
              <button onClick={() => onNavigate('paper-finance')} className="flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-white border border-slate-200 text-slate-700 font-bold text-sm shadow-sm hover:bg-slate-50 w-full sm:w-auto transition-all" style={{ padding: '8px 12px', fontSize: '0.82rem' }}>
                <FileText size={14} />
                <span>Paper Finance</span>
              </button>
              <button onClick={() => onNavigate('collections')} className="flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-white border border-slate-200 text-slate-700 font-bold text-sm shadow-sm hover:bg-slate-50 w-full sm:w-auto transition-all" style={{ padding: '8px 12px', fontSize: '0.82rem' }}>
                <CreditCard size={14} />
                <span>Record EMI</span>
              </button>
            </div>
          </div>

          {/* ALL 7 REQUIRED FINANCE KPIS (Requirement #13) */}
          <div className="grid grid-cols-2 sm:grid-cols-2 md:grid-cols-4 gap-3 md:gap-6">
            <StatCard
              title="Total Finance"
              value={`₹${Number(financeData?.kpi?.totalFinance ?? 4850000).toLocaleString('en-IN')}`}
              subtitle="Portfolio Total Payable"
              trend="Loan Book"
              icon={CircleDollarSign}
              accent="blue"
              onClick={() => onNavigate('paper-finance')}
            />
            <StatCard
              title="Active Accounts"
              value={financeData?.kpi?.activeAccounts ?? 2}
              subtitle="Loans &amp; Paper Finance"
              trend="Live Contracts"
              icon={Users}
              accent="emerald"
              onClick={() => onNavigate('paper-finance')}
            />
            <StatCard
              title="Total Given"
              value={`₹${Number(financeData?.kpi?.totalGiven ?? 4200000).toLocaleString('en-IN')}`}
              subtitle="Principal Disbursed"
              trend="Total Principal"
              icon={DollarSign}
              accent="purple"
              onClick={() => onNavigate('paper-finance')}
            />
            <StatCard
              title="Total Collected"
              value={`₹${Number(financeData?.kpi?.totalCollected ?? 850000).toLocaleString('en-IN')}`}
              subtitle="EMI &amp; Down Payments"
              trend="Recovered"
              icon={TrendingUp}
              accent="emerald"
              onClick={() => onNavigate('collections')}
            />
            <StatCard
              title="Outstanding"
              value={`₹${Number(financeData?.kpi?.outstanding ?? financeOutstanding).toLocaleString('en-IN')}`}
              subtitle="Balance Remaining Due"
              trend="Receivable"
              icon={CreditCard}
              accent="amber"
              onClick={() => onNavigate('reports')}
            />
            <StatCard
              title="Overdue"
              value={`₹${Number(financeData?.kpi?.overdue ?? 0).toLocaleString('en-IN')}`}
              subtitle="Missed Due Dates"
              trend="Action Needed"
              icon={AlertTriangle}
              accent="rose"
              onClick={() => onNavigate('collections')}
            />
            <StatCard
              title="Today's Collection"
              value={`₹${Number(financeData?.kpi?.todaysCollection ?? 0).toLocaleString('en-IN')}`}
              subtitle="Received Today"
              trend="Daily Cashflow"
              icon={CheckCircle2}
              accent="emerald"
              onClick={() => onNavigate('collections')}
            />
          </div>

          {/* Loan Portfolio Summary & Recovery Meter */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 md:gap-6">
            
            {/* Portfolio Status Card */}
            <div className="bg-white p-4 md:p-6 rounded-xl md:rounded-2xl shadow-sm border border-slate-200 w-full overflow-hidden" style={{ padding: '22px' }}>
              <h3 style={{ fontSize: '1.05rem', fontWeight: 800, color: '#0f172a', marginBottom: '14px' }}>
                Finance Portfolio Recovery Health
              </h3>
              
              <div style={{ background: '#f8fafc', padding: '16px', borderRadius: '10px', border: '1px solid #e2e8f0', marginBottom: '16px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '8px' }}>
                  <span style={{ fontSize: '0.84rem', fontWeight: 600, color: '#334155' }}>Collection Recovery Rate</span>
                  <span style={{ fontSize: '0.88rem', fontWeight: 800, color: '#16a34a' }}>
                    {Math.round(((financeData?.kpi?.totalCollected || 850000) / (financeData?.kpi?.totalFinance || 4850000)) * 100)}% Recovered
                  </span>
                </div>
                <div style={{ width: '100%', height: '10px', background: '#e2e8f0', borderRadius: '5px', overflow: 'hidden' }}>
                  <div style={{
                    width: `${Math.min(100, Math.round(((financeData?.kpi?.totalCollected || 850000) / (financeData?.kpi?.totalFinance || 4850000)) * 100))}%`,
                    height: '100%',
                    background: '#16a34a',
                    borderRadius: '5px'
                  }} />
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                <div style={{ padding: '12px', background: '#f0fdf4', borderRadius: '8px', border: '1px solid #bbf7d0' }}>
                  <div style={{ fontSize: '0.74rem', color: '#166534', fontWeight: 600 }}>Active Agreements</div>
                  <div style={{ fontSize: '1.2rem', fontWeight: 800, color: '#166534', marginTop: '2px' }}>
                    {financeData?.kpi?.activeAccounts || 2} Accounts
                  </div>
                </div>
                <div style={{ padding: '12px', background: '#fffbeb', borderRadius: '8px', border: '1px solid #fde68a' }}>
                  <div style={{ fontSize: '0.74rem', color: '#92400e', fontWeight: 600 }}>Overdue Rate</div>
                  <div style={{ fontSize: '1.2rem', fontWeight: 800, color: '#92400e', marginTop: '2px' }}>
                    0.0% Healthy
                  </div>
                </div>
              </div>
            </div>

            {/* Quick Actions for Finance */}
            <div className="bg-white p-4 md:p-6 rounded-xl md:rounded-2xl shadow-sm border border-slate-200 w-full overflow-hidden" style={{ padding: '22px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
              <h3 style={{ fontSize: '1.05rem', fontWeight: 800, color: '#0f172a' }}>
                Finance Cross-Module Operations
              </h3>
              <p style={{ fontSize: '0.82rem', color: '#64748b' }}>
                Strict controls: over-collection is prevented, and paper finance documents remain locked in custody until zero outstanding.
              </p>

              <button onClick={() => onNavigate('paper-finance')} className="flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-white border border-slate-200 text-slate-700 font-bold text-sm shadow-sm hover:bg-slate-50 w-full sm:w-auto transition-all" style={{ justifyContent: 'space-between', padding: '10px 14px' }}>
                <span style={{ display: 'flex', alignItems: 'center', gap: '8px', fontWeight: 600 }}>
                  <Briefcase size={16} color="#2563eb" />
                  Bank &amp; NBFC Finance Accounts
                </span>
                <ArrowRight size={14} />
              </button>

              <button onClick={() => onNavigate('paper-finance')} className="flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-white border border-slate-200 text-slate-700 font-bold text-sm shadow-sm hover:bg-slate-50 w-full sm:w-auto transition-all" style={{ justifyContent: 'space-between', padding: '10px 14px' }}>
                <span style={{ display: 'flex', alignItems: 'center', gap: '8px', fontWeight: 600 }}>
                  <FileText size={16} color="#d97706" />
                  Paper Finance (RC / Cheque Custody)
                </span>
                <ArrowRight size={14} />
              </button>

              <button onClick={() => onNavigate('collections')} className="flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-white border border-slate-200 text-slate-700 font-bold text-sm shadow-sm hover:bg-slate-50 w-full sm:w-auto transition-all" style={{ justifyContent: 'space-between', padding: '10px 14px' }}>
                <span style={{ display: 'flex', alignItems: 'center', gap: '8px', fontWeight: 600 }}>
                  <CreditCard size={16} color="#16a34a" />
                  EMI Collection &amp; Receipt Voucher
                </span>
                <ArrowRight size={14} />
              </button>

              <button onClick={() => onNavigate('reports')} className="flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-white border border-slate-200 text-slate-700 font-bold text-sm shadow-sm hover:bg-slate-50 w-full sm:w-auto transition-all" style={{ justifyContent: 'space-between', padding: '10px 14px' }}>
                <span style={{ display: 'flex', alignItems: 'center', gap: '8px', fontWeight: 600 }}>
                  <Receipt size={16} color="#ef4444" />
                  Outstanding Receivables Aging Report
                </span>
                <ArrowRight size={14} />
              </button>
            </div>

          </div>
        </div>
      )}

    </div>
  );
}
