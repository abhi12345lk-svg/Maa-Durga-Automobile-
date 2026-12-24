import React, { useState, useEffect, useCallback, useMemo } from 'react';
import Sidebar from './components/Sidebar';
import Header from './components/Header';
import Dashboard from './pages/Dashboard';
import Inventory from './pages/Inventory';
import Customers from './pages/Customers';
import Sales from './pages/Sales';
import Staff from './pages/Staff';
import Settings from './pages/Settings';
import Parts from './pages/Parts';
import Login from './pages/Login';

import Purchases from './pages/Purchases';
import OwnershipTransfer from './pages/OwnershipTransfer';
import RTOManagement from './pages/RTOManagement';
import RepairManagement from './pages/RepairManagement';
import FinanceManagement from './pages/FinanceManagement';
import LoanManagement from './pages/LoanManagement';
import CustomerLedger from './pages/CustomerLedger';
import BusinessReports from './pages/BusinessReports';
import Payments from './pages/Payments';
import ActivityLogs from './pages/ActivityLogs';

import InvoiceModal from './components/InvoiceModal';
import VehicleModal from './components/modals/VehicleModal';
import VehicleHistoryModal from './components/modals/VehicleHistoryModal';
import CustomerModal from './components/modals/CustomerModal';
import CustomerHistoryModal from './components/modals/CustomerHistoryModal';
import SaleModal from './components/modals/SaleModal';
import StaffModal from './components/modals/StaffModal';
import PartModal from './components/modals/PartModal';
import ReceiptModal from './components/ReceiptModal';

import { api } from './api';
import { CheckCircle2, AlertCircle, ShieldAlert } from 'lucide-react';
import { canAccessTab, canDeleteRecord } from './utils/permissions';

export default function App() {
  // Authentication state (persisted across page refresh via localStorage & sessionStorage)
  const [currentUser, setCurrentUser] = useState(() => {
    try {
      const saved = localStorage.getItem('apex_user') || sessionStorage.getItem('drivesync_user');
      const token = localStorage.getItem('apex_token') || sessionStorage.getItem('drivesync_token');
      if (saved && token) {
        const parsed = JSON.parse(saved);
        if (parsed && parsed.name && /abhishek/i.test(parsed.name)) {
          parsed.name = 'Maa Durga Auto Admin';
          try {
            localStorage.setItem('apex_user', JSON.stringify(parsed));
          } catch {}
        }
        return parsed;
      }
      return null;
    } catch {
      return null;
    }
  });

  // Determine initial active tab from URL hash, localStorage, or default to dashboard
  const getInitialTab = () => {
    try {
      const hash = window.location.hash ? window.location.hash.replace(/^#\/?/, '').trim() : '';
      if (hash) return hash;
      const stored = localStorage.getItem('mda_active_tab') || sessionStorage.getItem('mda_active_tab');
      if (stored) return stored;
      return 'dashboard';
    } catch {
      return 'dashboard';
    }
  };

  const [activeTab, setActiveTabState] = useState(getInitialTab);

  const setActiveTab = useCallback((tab) => {
    if (!tab) return;
    setActiveTabState(tab);
    try {
      localStorage.setItem('mda_active_tab', tab);
      sessionStorage.setItem('mda_active_tab', tab);
      if (window.location.hash !== `#${tab}`) {
        window.history.replaceState(null, '', `#${tab}`);
      }
    } catch {}
  }, []);

  // Synchronize browser URL hash, back/forward buttons, and F5 page refresh
  useEffect(() => {
    const handleHashSync = () => {
      try {
        const hash = window.location.hash ? window.location.hash.replace(/^#\/?/, '').trim() : '';
        if (hash && hash !== activeTab) {
          setActiveTabState(hash);
          localStorage.setItem('mda_active_tab', hash);
          sessionStorage.setItem('mda_active_tab', hash);
        }
      } catch {}
    };

    // Ensure URL has current hash on initial load
    try {
      const currentHash = window.location.hash ? window.location.hash.replace(/^#\/?/, '').trim() : '';
      if (!currentHash && activeTab) {
        window.history.replaceState(null, '', `#${activeTab}`);
      } else if (currentHash && currentHash !== activeTab) {
        setActiveTabState(currentHash);
      }
    } catch {}

    window.addEventListener('hashchange', handleHashSync);
    window.addEventListener('popstate', handleHashSync);
    return () => {
      window.removeEventListener('hashchange', handleHashSync);
      window.removeEventListener('popstate', handleHashSync);
    };
  }, [activeTab]);

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [theme, setTheme] = useState(() => {
    try {
      return localStorage.getItem('mda_theme') || 'light';
    } catch {
      return 'light';
    }
  });

  useEffect(() => {
    try {
      document.documentElement.setAttribute('data-theme', theme);
      if (theme === 'dark') {
        document.documentElement.classList.add('dark');
      } else {
        document.documentElement.classList.remove('dark');
      }
      localStorage.setItem('mda_theme', theme);
    } catch {}
  }, [theme]);

  const toggleTheme = useCallback(() => {
    setTheme(prev => prev === 'dark' ? 'light' : 'dark');
  }, []);

  const [sidebarOpen, setSidebarOpen] = useState(() => {
    try {
      const saved = localStorage.getItem('mda_sidebar_open');
      return saved !== null ? JSON.parse(saved) : true;
    } catch {
      return true;
    }
  });

  const toggleSidebar = useCallback(() => {
    setSidebarOpen(prev => {
      const next = !prev;
      try {
        localStorage.setItem('mda_sidebar_open', JSON.stringify(next));
      } catch {}
      return next;
    });
  }, []);

  const [searchQuery, setSearchQuery] = useState('');
  const [toast, setToast] = useState(null);

  // Core Data States (Strict 12 Business Modules)
  const [dashboardData, setDashboardData] = useState(null);
  const [vehicles, setVehicles] = useState([]);
  const [customers, setCustomers] = useState([]);
  const [sales, setSales] = useState([]);
  const [services, setServices] = useState([]);
  const [staff, setStaff] = useState([]);
  const [settings, setSettings] = useState({});
  const [parts, setParts] = useState([]);
  const [payments, setPayments] = useState([]);
  const [notificationsList, setNotificationsList] = useState([]);
  const [loading, setLoading] = useState(true);
  const [dbError, setDbError] = useState(null);

  // Modals state
  const [isInvoiceOpen, setIsInvoiceOpen] = useState(false);
  const [selectedInvoiceSale, setSelectedInvoiceSale] = useState(null);
  const [initialPaymentData, setInitialPaymentData] = useState(null);
  const [isReceiptModalOpen, setIsReceiptModalOpen] = useState(false);
  const [selectedReceipt, setSelectedReceipt] = useState(null);

  const [isVehicleModalOpen, setIsVehicleModalOpen] = useState(false);
  const [editingVehicle, setEditingVehicle] = useState(null);
  const [isVehicleHistoryOpen, setIsVehicleHistoryOpen] = useState(false);
  const [selectedVehicleForHistory, setSelectedVehicleForHistory] = useState(null);

  const [isCustomerModalOpen, setIsCustomerModalOpen] = useState(false);
  const [editingCustomer, setEditingCustomer] = useState(null);
  const [isCustomerHistoryOpen, setIsCustomerHistoryOpen] = useState(false);
  const [selectedCustomerForHistory, setSelectedCustomerForHistory] = useState(null);

  const [isSaleModalOpen, setIsSaleModalOpen] = useState(false);
  const [preselectedVehicleForSale, setPreselectedVehicleForSale] = useState(null);

  const [isStaffModalOpen, setIsStaffModalOpen] = useState(false);
  const [editingStaff, setEditingStaff] = useState(null);

  const [isPartModalOpen, setIsPartModalOpen] = useState(false);
  const [editingPart, setEditingPart] = useState(null);

  const showToast = (message, type = 'success') => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 3500);
  };

  useEffect(() => {
    const onSessionExpired = () => {
      setCurrentUser(null);
      setDbError(null);
    };
    window.addEventListener('mda_session_expired', onSessionExpired);
    return () => window.removeEventListener('mda_session_expired', onSessionExpired);
  }, []);

  const handleLogin = (user, token) => {
    setCurrentUser(user);
    try {
      localStorage.setItem('apex_user', JSON.stringify(user));
      sessionStorage.setItem('drivesync_user', JSON.stringify(user));
      if (token) {
        localStorage.setItem('apex_token', token);
        sessionStorage.setItem('drivesync_token', token);
      }
    } catch {}
    const role = (user.role || '').toUpperCase();
    if (role !== 'ADMIN' && ['staff', 'settings', 'reports', 'parts'].includes(activeTab)) {
      setActiveTab('dashboard');
    }
    showToast(`Signed in as ${user.name} (${role === 'ADMIN' ? 'Administrator' : 'Sales Floor Executive'})`);
  };

  const handleLogout = async () => {
    try {
      await api.logout();
    } catch {}
    setCurrentUser(null);
    try {
      sessionStorage.removeItem('drivesync_user');
      sessionStorage.removeItem('drivesync_token');
      localStorage.removeItem('apex_user');
      localStorage.removeItem('apex_token');
      localStorage.removeItem('mda_active_tab');
      sessionStorage.removeItem('mda_active_tab');
      window.history.replaceState(null, '', '#dashboard');
    } catch {}
    setActiveTab('dashboard');
    showToast('Logged out of dealership session.');
  };

  // Fetch live datasets for the 12 active business modules
  const loadAllData = useCallback(async () => {
    if (!currentUser) return;
    try {
      // Only show full-screen spinner on first cold initialization
      setLoading(prev => (prev && !dashboardData ? true : false));

      try {
        const bundle = await api.getBootstrap();
        if (bundle && (bundle.dashboard || bundle.vehicles || bundle.customers)) {
          const toArr = (val) => Array.isArray(val) ? val : (Array.isArray(val?.data) ? val.data : []);
          if (bundle.dashboard) setDashboardData(bundle.dashboard?.data || bundle.dashboard);
          if (bundle.vehicles) setVehicles(toArr(bundle.vehicles));
          if (bundle.customers) setCustomers(toArr(bundle.customers));
          if (bundle.sales) setSales(toArr(bundle.sales));
          if (bundle.payments) setPayments(toArr(bundle.payments));
          if (bundle.repairs) setServices(toArr(bundle.repairs));
          if (bundle.staff) setStaff(toArr(bundle.staff));
          if (bundle.settings) setSettings(bundle.settings?.data || bundle.settings || {});
          if (bundle.parts) setParts(toArr(bundle.parts));
          const notifs = bundle.notifications;
          if (notifs?.alerts || notifs?.data?.alerts) setNotificationsList(notifs?.alerts || notifs?.data?.alerts || []);
          setDbError(null);
          return;
        }
      } catch (bundleErr) {
        if (bundleErr?.isAuthError || bundleErr?.status === 401) {
          setDbError(null);
          return;
        }
        if (bundleErr?.status && bundleErr.status !== 404) {
          setDbError(bundleErr.message || 'Unable to connect to database. Please retry.');
          return;
        }
      }

      const results = await Promise.allSettled([
        api.getDashboard(),
        api.getVehicles(),
        api.getCustomers(),
        api.getSales(),
        api.getPayments(),
        api.getRepairs(),
        api.getStaff(),
        api.getSettings(),
        api.getParts(),
        api.getDealershipNotifications()
      ]);

      const firstCoreFailure = results.slice(0, 4).find(r => r.status === 'rejected');
      if (firstCoreFailure && !firstCoreFailure.reason?.isAuthError && firstCoreFailure.reason?.status !== 401) {
        setDbError(firstCoreFailure.reason?.message || 'Unable to connect to database. Please retry.');
      } else {
        setDbError(null);
      }

      const getVal = (idx, fallback) => results[idx].status === 'fulfilled' ? results[idx].value : null;
      const toArr = (val) => Array.isArray(val) ? val : (Array.isArray(val?.data) ? val.data : []);

      const dash = getVal(0);
      const vehs = getVal(1);
      const custs = getVal(2);
      const sls = getVal(3);
      const pays = getVal(4);
      const srvs = getVal(5);
      const stf = getVal(6);
      const stgs = getVal(7);
      const prts = getVal(8);
      const notifs = getVal(9);

      if (dash) setDashboardData(dash?.data || dash);
      if (vehs !== null) setVehicles(toArr(vehs));
      if (custs !== null) setCustomers(toArr(custs));
      if (sls !== null) setSales(toArr(sls));
      if (pays !== null) setPayments(toArr(pays));
      if (srvs !== null) setServices(toArr(srvs));
      if (stf !== null) setStaff(toArr(stf));
      if (stgs !== null) setSettings(stgs?.data || stgs || {});
      if (prts !== null) setParts(toArr(prts));
      if (notifs?.alerts || notifs?.data?.alerts) setNotificationsList(notifs?.alerts || notifs?.data?.alerts || []);
    } catch (err) {
      console.error('Failed to load showroom datasets:', err);
    } finally {
      setLoading(false);
    }
  }, [currentUser]);

  // Load live data once on login/mount (instant reactive sync handles updates on CRUD)
  useEffect(() => {
    loadAllData();
  }, [loadAllData]);

  // Instant reactive sync: refresh all module datasets whenever ANY CRUD occurs
  useEffect(() => {
    const handleDataSync = () => {
      loadAllData();
    };
    window.addEventListener('mda_data_sync', handleDataSync);
    return () => window.removeEventListener('mda_data_sync', handleDataSync);
  }, [loadAllData]);

  const handleSelectVehicleForSale = (vehicle) => {
    setPreselectedVehicleForSale(vehicle);
    setIsSaleModalOpen(true);
  };

  const handleOpenInvoice = (sale) => {
    setSelectedInvoiceSale(sale);
    setIsInvoiceOpen(true);
  };

  const handleTriggerPayment = (data) => {
    setInitialPaymentData(data);
    setActiveTab('collections');
  };

  // ================= CRUD HANDLERS =================

  // Vehicles
  const handleSaveVehicle = async (data) => {
    try {
      if (editingVehicle) {
        const updated = await api.updateVehicle(editingVehicle.id, data);
        setVehicles(prev => prev.map(v => v.id === editingVehicle.id ? updated : v));
        showToast(`Vehicle ${data.brand} ${data.model} updated successfully.`);
      } else {
        const created = await api.createVehicle(data);
        setVehicles(prev => [created, ...prev]);
        showToast(`New vehicle ${data.brand} ${data.model} added to stock.`);
      }
      setIsVehicleModalOpen(false);
      loadAllData();
    } catch {
      showToast('Failed to save vehicle.', 'error');
    }
  };

  const handleDeleteVehicle = async (id) => {
    if (!window.confirm('Are you sure you want to remove this vehicle from inventory?')) return;
    try {
      await api.deleteVehicle(id);
      setVehicles(prev => prev.filter(v => v.id !== id));
      showToast('Vehicle removed from inventory.');
      loadAllData();
    } catch (err) {
      showToast(err.message || 'Failed to delete vehicle.', 'error');
    }
  };

  // Customers
  const handleSaveCustomer = async (data) => {
    try {
      if (editingCustomer) {
        const updated = await api.updateCustomer(editingCustomer.id, data);
        setCustomers(prev => prev.map(c => c.id === editingCustomer.id ? updated : c));
        showToast(`Customer ${data.name} updated.`);
      } else {
        const created = await api.createCustomer(data);
        setCustomers(prev => [created, ...prev]);
        showToast(`Customer ${data.name} registered.`);
      }
      setIsCustomerModalOpen(false);
      loadAllData();
    } catch {
      showToast('Failed to save customer.', 'error');
    }
  };

  // Sales
  const handleSaveSale = async (data) => {
    try {
      const res = await api.createSale(data);
      const created = res?.data || res;
      setSales(prev => [created, ...(Array.isArray(prev) ? prev : [])]);
      showToast(`Sale Order #${created.saleOrderNumber || created.invoiceNo || 'Recorded'} executed! Vehicle marked SOLD.`);
      setIsSaleModalOpen(false);
      await loadAllData();
      setSelectedInvoiceSale(created);
      setIsInvoiceOpen(true);
    } catch (err) {
      showToast(err.message || 'Failed to process sale order.', 'error');
    }
  };

  const handleDeleteSale = async (id) => {
    if (!window.confirm('Delete this sales invoice record?')) return;
    try {
      await api.deleteSale(id);
      setSales(prev => prev.filter(s => s.id !== id));
      showToast('Sale record deleted.');
      loadAllData();
    } catch {
      showToast('Failed to delete sale record.', 'error');
    }
  };

  // Spare Parts
  const handleSavePart = async (data) => {
    try {
      if (editingPart) {
        const updated = await api.updatePart(editingPart.id, data);
        setParts(prev => prev.map(p => p.id === editingPart.id ? updated : p));
        showToast(`Spare part ${data.name} updated.`);
      } else {
        const created = await api.createPart(data);
        setParts(prev => [created, ...prev]);
        showToast(`Spare part ${data.name} added to stock.`);
      }
      setIsPartModalOpen(false);
      loadAllData();
    } catch {
      showToast('Failed to save part.', 'error');
    }
  };

  const handleUpdatePartStock = async (id, newStock) => {
    try {
      const updated = await api.updatePart(id, { stock: newStock });
      setParts(prev => prev.map(p => p.id === id ? updated : p));
      showToast('Part stock quantity updated.');
      loadAllData();
    } catch {
      showToast('Failed to update stock.', 'error');
    }
  };

  const handleDeletePart = async (id) => {
    if (!window.confirm('Delete this spare part entry?')) return;
    try {
      await api.deletePart(id);
      setParts(prev => prev.filter(p => p.id !== id));
      showToast('Spare part deleted.');
      loadAllData();
    } catch {
      showToast('Failed to delete part.', 'error');
    }
  };

  // Staff
  const handleSaveStaff = async (data) => {
    try {
      if (editingStaff) {
        const updated = await api.updateStaff(editingStaff.id, data);
        setStaff(prev => prev.map(s => s.id === editingStaff.id ? updated : s));
        showToast(`Staff member ${data.name} updated.`);
      } else {
        const created = await api.createStaff(data);
        setStaff(prev => [created, ...prev]);
        showToast(`Staff member ${data.name} added.`);
      }
      setIsStaffModalOpen(false);
      loadAllData();
    } catch {
      showToast('Failed to save staff.', 'error');
    }
  };

  const handleDeleteStaff = async (id) => {
    if (!window.confirm('Remove this staff member?')) return;
    try {
      await api.deleteStaff(id);
      setStaff(prev => prev.filter(s => s.id !== id));
      showToast('Staff member removed.');
      loadAllData();
    } catch {
      showToast('Failed to delete staff member.', 'error');
    }
  };

  // Settings
  const handleSaveSettings = async (data) => {
    try {
      const updated = await api.updateSettings(data);
      setSettings(updated);
      showToast('Showroom settings updated successfully.');
      loadAllData();
    } catch {
      showToast('Failed to save settings.', 'error');
    }
  };

  // Sidebar Counts for 12 Modules
  const counts = useMemo(() => ({
    purchases: dashboardData?.purchasedVehicles ?? 0,
    vehicles: vehicles.length,
    services: services.length,
    parts: parts.length,
    transfers: dashboardData?.pendingOwnershipTransfers ?? 0,
    rto: dashboardData?.pendingRtoWork ?? 0,
    sales: sales.length,
    customers: customers.length,
    finance: dashboardData?.activeLoans ?? 0,
    loans: dashboardData?.activeLoans ?? 0,
    payments: payments.length,
    staff: staff.length,
  }), [dashboardData, vehicles, services, parts, sales, customers, payments, staff]);

  // If not logged in, show Login page
  if (!currentUser) {
    return <Login onLogin={handleLogin} />;
  }

  return (
    <div className="flex h-full w-full bg-[#f6f6f4] dark:bg-[#0f172a] overflow-hidden font-sans text-[#171716] dark:text-slate-100">
      {/* Toast Notification */}
      {toast && (
        <div className={`fixed bottom-5 right-5 z-[2000] flex items-center gap-2.5 px-4 py-2.5 rounded-lg shadow-lg text-[0.83rem] font-medium text-white border transition-all ${toast.type === 'success' ? 'bg-[#171716] border-[#2e2d2a]' : 'bg-[#991b1b] border-[#b91c1c]'}`}>
          {toast.type === 'success' ? <CheckCircle2 size={16} className="text-emerald-400 shrink-0" /> : <AlertCircle size={16} className="text-red-200 shrink-0" />}
          <span>{toast.message}</span>
        </div>
      )}

      {/* Sidebar with Approved 12 Modules */}
      <Sidebar 
        activeTab={activeTab} 
        setActiveTab={setActiveTab}
        counts={counts}
        currentUser={currentUser}
        onLogout={handleLogout}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
        sidebarOpen={sidebarOpen}
        onToggleSidebar={toggleSidebar}
      />

      <div className="flex-1 flex flex-col min-w-0 h-full max-w-full overflow-hidden bg-[#f6f6f4] dark:bg-[#0f172a] relative">
        <Header 
          activeTab={activeTab}
          onNavigate={setActiveTab}
          searchQuery={searchQuery}
          setSearchQuery={setSearchQuery}
          currentUser={currentUser}
          onLogout={handleLogout}
          onOpenMobileMenu={() => setMobileMenuOpen(true)}
          sidebarOpen={sidebarOpen}
          onToggleSidebar={toggleSidebar}
          theme={theme}
          onToggleTheme={toggleTheme}
          vehicles={vehicles}
          customers={customers}
          sales={sales}
          alerts={notificationsList.length > 0 ? notificationsList : [
            ...vehicles.filter(v => Number(v.stock_quantity ?? v.stock ?? 1) <= 1 && v.status !== 'Sold').slice(0, 3).map(v => ({
              title: `Low Stock: ${v.brand || v.make || ''} ${v.model || ''}`.trim(),
              desc: `Only ${v.stock_quantity ?? v.stock ?? 0} unit(s) remaining in showroom.`,
              tab: 'inventory'
            })),
            ...services.filter(s => s.status !== 'Completed' && s.status !== 'Delivered').slice(0, 3).map(s => ({
              title: `Open Service: ${s.vehicleName || s.vehicle_model || 'Workshop Ticket'}`,
              desc: `${s.customerName || s.customer_name || 'Customer'} · ${s.status || 'In Progress'}`,
              tab: 'repairs'
            }))
          ]}
        />

        <main className="flex-1 overflow-y-auto w-full flex flex-col custom-scrollbar">
          <div className="flex-1 p-3 sm:p-4 md:p-6 lg:p-8 w-full min-w-0">
          {dbError && (
            <div className="mb-4 p-3.5 rounded-xl bg-red-50 border border-red-200 text-red-800 flex flex-wrap items-center justify-between gap-3 text-xs font-semibold">
              <div className="flex items-center gap-2">
                <AlertCircle size={16} className="text-red-600 shrink-0" />
                <span>Database Sync Error: {dbError}</span>
              </div>
              <button
                onClick={() => loadAllData()}
                className="px-3 py-1.5 rounded-lg bg-red-600 hover:bg-red-700 text-white font-bold transition-colors cursor-pointer"
              >
                Retry Connection
              </button>
            </div>
          )}
          {loading && !dashboardData && vehicles.length === 0 ? (
            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', minHeight: '50vh', gap: '14px' }}>
              <div className="spinner" />
              <p style={{ color: '#94a3b8', fontSize: '0.9rem' }}>Connecting to Maa Durga Automobile Cloud Engine...</p>
            </div>
          ) : !canAccessTab(currentUser?.role, activeTab) ? (
            <div className="flex flex-col items-center justify-center min-h-[50vh] p-8 text-center bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm max-w-lg mx-auto mt-12">
              <div className="w-16 h-16 rounded-2xl bg-amber-50 dark:bg-amber-950/60 border border-amber-200 dark:border-amber-800 text-amber-600 dark:text-amber-400 flex items-center justify-center mb-4 shadow-xs">
                <ShieldAlert size={32} />
              </div>
              <h2 className="text-xl font-black text-slate-900 dark:text-white">Module Access Restricted</h2>
              <p className="text-xs font-semibold text-slate-500 dark:text-slate-400 max-w-sm mt-1.5 mb-6">
                Your currently active role (<span className="text-red-600 dark:text-red-400 uppercase font-bold">{currentUser?.role || 'STAFF'}</span>) does not have access permissions for this department.
              </p>
              <button 
                onClick={() => setActiveTab('dashboard')} 
                className="px-6 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs shadow-md transition-all cursor-pointer"
              >
                Return to Dashboard
              </button>
            </div>
          ) : (
            <>
              {/* 1. Executive Dashboard (16 Real KPIs) */}
              {(activeTab === 'dashboard' || activeTab === 'workshop-dashboard' || activeTab === 'finance-dashboard') && (
                <Dashboard 
                  dashboardData={dashboardData}
                  vehicles={vehicles}
                  sales={sales}
                  services={services}
                  customers={customers}
                  currentUser={currentUser}
                  onNavigate={setActiveTab}
                  onViewInvoice={(sale) => { setSelectedInvoiceSale(sale); setIsInvoiceOpen(true); }}
                  onOpenAddSale={() => { setPreselectedVehicleForSale(null); setIsSaleModalOpen(true); }}
                  onOpenAddVehicle={() => { setEditingVehicle(null); setIsVehicleModalOpen(true); }}
                />
              )}

              {/* 2. Vehicle Purchases & Landed Cost */}
              {(activeTab === 'purchases' || activeTab === 'tradeins' || activeTab === 'vehicle-purchase') && (
                <Purchases 
                  currentUser={currentUser}
                  onSelectVehicleForSale={handleSelectVehicleForSale}
                  onOpenInvoice={handleOpenInvoice}
                  onRefreshData={loadAllData}
                />
              )}

              {/* 3. Vehicle Fleet Stock / Inventory */}
              {activeTab === 'inventory' && (
                <Inventory 
                  currentUser={currentUser}
                  vehicles={vehicles}
                  onAddVehicle={() => { setEditingVehicle(null); setIsVehicleModalOpen(true); }}
                  onEditVehicle={(v) => { setEditingVehicle(v); setIsVehicleModalOpen(true); }}
                  onDeleteVehicle={handleDeleteVehicle}
                  onSellVehicle={(v) => { setPreselectedVehicleForSale(v); setIsSaleModalOpen(true); }}
                  onViewHistory={(v) => { setSelectedVehicleForHistory(v); setIsVehicleHistoryOpen(true); }}
                  onRefreshData={loadAllData}
                />
              )}

              {/* 4. Vehicle Repairs & Job Cards */}
              {(activeTab === 'service' || activeTab === 'repairs') && (
                <RepairManagement 
                  currentUser={currentUser}
                  onRefreshData={loadAllData}
                />
              )}

              {/* 5. Auto Parts & Inventory Management */}
              {activeTab === 'parts' && (
                <Parts
                  currentUser={currentUser}
                  parts={parts}
                  onAddPart={() => { setEditingPart(null); setIsPartModalOpen(true); }}
                  onEditPart={(p) => { setEditingPart(p); setIsPartModalOpen(true); }}
                  onDeletePart={handleDeletePart}
                  onUpdateStock={handleUpdatePartStock}
                />
              )}

              {/* 6. Ownership Transfer Management */}
              {(activeTab === 'transfers' || activeTab === 'ownership-transfers') && (
                <OwnershipTransfer 
                  currentUser={currentUser}
                  onRefreshData={loadAllData}
                />
              )}

              {/* 7. RTO Management */}
              {(activeTab === 'rto' || activeTab === 'rto-management') && (
                <RTOManagement 
                  currentUser={currentUser}
                  onRefreshData={loadAllData}
                />
              )}

              {/* 8. Vehicle Sales & Invoices */}
              {activeTab === 'sales' && (
                <Sales 
                  currentUser={currentUser}
                  activeTab={activeTab}
                  sales={sales}
                  onAddSale={() => { setPreselectedVehicleForSale(null); setIsSaleModalOpen(true); }}
                  onDeleteSale={handleDeleteSale}
                  onViewInvoice={(sale) => { setSelectedInvoiceSale(sale); setIsInvoiceOpen(true); }}
                  onRecordPayment={handleTriggerPayment}
                  onRefreshSales={loadAllData}
                />
              )}

              {/* 9. Customers & Sellers Directory */}
              {activeTab === 'customers' && (
                <Customers 
                  currentUser={currentUser}
                  onRefreshData={loadAllData}
                  onViewHistory={(c) => { setSelectedCustomerForHistory(c); setIsCustomerHistoryOpen(true); }}
                />
              )}

              {/* 10. Institutional & Showroom Finance */}
              {(activeTab === 'finance-accounts' || activeTab === 'finance-management') && (
                <FinanceManagement 
                  currentUser={currentUser}
                  settings={settings}
                  onRefreshData={loadAllData}
                />
              )}

              {/* 11. Refinance & Cash Loans */}
              {(activeTab === 'paper-finance' || activeTab === 'loans' || activeTab === 'loan-management' || activeTab === 'finance-apps') && (
                <LoanManagement 
                  currentUser={currentUser}
                  settings={settings}
                  onRefreshData={loadAllData}
                />
              )}

              {/* 12. Customer Ledger */}
              {(activeTab === 'customer-ledger' || activeTab === 'ledger') && (
                <CustomerLedger 
                  currentUser={currentUser}
                  settings={settings}
                  onNavigate={setActiveTab}
                />
              )}

              {/* Centralized Payments & Cashbook */}
              {(activeTab === 'collections' || activeTab === 'payments') && (
                <Payments 
                  currentUser={currentUser}
                  activeTab={activeTab}
                  sales={sales}
                  settings={settings}
                  initialPaymentData={initialPaymentData}
                  onNavigate={setActiveTab}
                  onRefreshData={loadAllData}
                  onClearInitialPaymentData={() => setInitialPaymentData(null)}
                />
              )}

              {/* 12 Business Reports */}
              {activeTab === 'reports' && (
                <BusinessReports 
                  currentUser={currentUser}
                  settings={settings}
                />
              )}

              {/* Dedicated Activity Logs & Audit Trail Page */}
              {(activeTab === 'activity-logs' || activeTab === 'audit-logs' || activeTab === 'logs') && (
                <ActivityLogs 
                  currentUser={currentUser}
                />
              )}

              {/* User Management / Staff Directory */}
              {activeTab === 'staff' && (
                <Staff 
                  currentUser={currentUser}
                  staff={staff}
                  onAddStaff={() => { setEditingStaff(null); setIsStaffModalOpen(true); }}
                  onEditStaff={(member) => { setEditingStaff(member); setIsStaffModalOpen(true); }}
                  onDeleteStaff={handleDeleteStaff}
                />
              )}

              {/* Showroom Settings */}
              {activeTab === 'settings' && (
                <Settings 
                  currentUser={currentUser}
                  settings={settings}
                  onSaveSettings={handleSaveSettings}
                />
              )}
            </>
          )}
          </div>

          {/* Dealership Application Footer */}
          <footer className="mt-auto px-4 sm:px-6 py-3.5 bg-white dark:bg-[#1e293b] border-t border-[#e6e5e1] dark:border-slate-700 w-full shrink-0">
            <div className="flex flex-col md:flex-row items-center justify-between gap-2 md:gap-3 text-[0.75rem] font-medium text-[#7a7872] text-center md:text-left">
              <div className="flex items-center gap-2.5">
                <span className="text-[#171716] font-semibold tracking-wide uppercase">{settings.showroomName || settings.dealershipName || settings.showroom_name || 'MAA DURGA AUTO'}</span>
                <span className="hidden sm:inline text-[#d9d7d0]">|</span>
                <span>{(!settings.address || String(settings.address).includes('Mumbai')) ? 'Bilaspur Road, Fafadih, Raipur, Chhattisgarh' : settings.address}</span>
              </div>
              <div className="flex items-center gap-2.5 flex-wrap justify-center">
                <span>{(settings.gstin || settings.gstNumber) ? `GSTIN: ${settings.gstin || settings.gstNumber}` : `CG State Code ${settings.stateCode || '22'}`}</span>
                <span className="hidden sm:inline text-[#d9d7d0]">|</span>
                <span>© {new Date().getFullYear()} {settings.showroomName || settings.dealershipName || 'Maa Durga Auto'}</span>
              </div>
            </div>
          </footer>
        </main>
      </div>

      {/* ================= MODALS ================= */}
      <InvoiceModal 
        isOpen={isInvoiceOpen}
        onClose={() => setIsInvoiceOpen(false)}
        sale={selectedInvoiceSale}
        settings={settings}
        onRecordPayment={handleTriggerPayment}
      />

      {selectedReceipt && (
        <ReceiptModal
          isOpen={isReceiptModalOpen}
          onClose={() => { setIsReceiptModalOpen(false); setSelectedReceipt(null); }}
          receipt={selectedReceipt}
          settings={settings}
        />
      )}

      <VehicleModal 
        isOpen={isVehicleModalOpen}
        onClose={() => setIsVehicleModalOpen(false)}
        onSave={handleSaveVehicle}
        vehicle={editingVehicle}
      />

      <VehicleHistoryModal 
        isOpen={isVehicleHistoryOpen}
        onClose={() => setIsVehicleHistoryOpen(false)}
        vehicle={selectedVehicleForHistory}
        sales={sales}
        services={services}
      />

      <CustomerModal 
        isOpen={isCustomerModalOpen}
        onClose={() => setIsCustomerModalOpen(false)}
        onSave={handleSaveCustomer}
        customer={editingCustomer}
      />

      <CustomerHistoryModal 
        isOpen={isCustomerHistoryOpen}
        onClose={() => setIsCustomerHistoryOpen(false)}
        customer={selectedCustomerForHistory}
        sales={sales}
        services={services}
      />

      <SaleModal 
        isOpen={isSaleModalOpen}
        onClose={() => setIsSaleModalOpen(false)}
        onSave={handleSaveSale}
        vehicles={vehicles}
        customers={customers}
        staff={staff}
        settings={settings}
        preselectedVehicle={preselectedVehicleForSale}
      />

      <StaffModal 
        isOpen={isStaffModalOpen}
        onClose={() => setIsStaffModalOpen(false)}
        onSave={handleSaveStaff}
        staffMember={editingStaff}
      />

      <PartModal 
        isOpen={isPartModalOpen}
        onClose={() => setIsPartModalOpen(false)}
        onSave={handleSavePart}
        part={editingPart}
      />
    </div>
  );
}
