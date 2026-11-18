import React, { useState, useMemo, useEffect, useRef } from 'react';
import { 
  LayoutDashboard, Car, ShoppingBag, ClipboardCheck, FolderOpen, 
  Receipt, Users, Building2, Banknote, Wrench, 
  FileSpreadsheet, Building, CreditCard, BarChart3, Settings, 
  UserCheck, Printer, Package, X, LogOut, Hexagon, Landmark, 
  CheckCircle2, Search, Calculator, CalendarCheck
} from 'lucide-react';

const Sidebar = React.memo(function Sidebar({ 
  activeTab, 
  setActiveTab, 
  counts = {}, 
  currentUser = { role: 'ADMIN', name: 'Admin' }, 
  onLogout,
  mobileOpen = false,
  onCloseMobile
}) {
  const [searchFilter, setSearchFilter] = useState('');
  const role = (currentUser?.role || 'ADMIN').toUpperCase();
  const isAdmin = role === 'ADMIN';

  const menuGroups = [
    {
      group: 'OVERVIEW',
      color: 'bg-blue-500',
      items: [
        { id: 'dashboard', label: 'Main Dashboard', icon: LayoutDashboard, roles: ['ADMIN', 'SALES_EXECUTIVE'] },
      ]
    },
    {
      group: 'STOCKS & INVENTORY',
      color: 'bg-pink-500',
      items: [
        { id: 'stocks', label: 'Stocks (Vehicles & Parts)', icon: Car, roles: ['ADMIN', 'SALES_EXECUTIVE'] },
        { id: 'inventory', label: 'Showroom Fleet Inventory', icon: Building2, badge: counts.vehicles, roles: ['ADMIN', 'SALES_EXECUTIVE'] },
        { id: 'parts', label: 'Spare Parts Inventory', icon: Package, badge: counts.parts, roles: ['ADMIN'] },
        { id: 'vehicle-purchase', label: 'Purchases & Trade-ins', icon: ShoppingBag, badge: counts.tradeins, roles: ['ADMIN', 'SALES_EXECUTIVE'] },
      ]
    },
    {
      group: 'VEHICLES DETAIL',
      color: 'bg-amber-500',
      items: [
        { id: 'vehicles-detail', label: 'Vehicle Master Details', icon: ClipboardCheck, roles: ['ADMIN', 'SALES_EXECUTIVE'] },
        { id: 'vehicle-inspection', label: 'Vehicle Inspections (PDI)', icon: CheckCircle2, badge: counts.pdi, roles: ['ADMIN', 'SALES_EXECUTIVE'] },
        { id: 'documents', label: 'Vehicle Documents (PUC/Ins)', icon: FolderOpen, roles: ['ADMIN', 'SALES_EXECUTIVE'] },
      ]
    },
    {
      group: 'LEADS & CRM',
      color: 'bg-violet-500',
      items: [
        { id: 'leads', label: 'Leads (Price Quoted)', icon: Users, badge: counts.enquiries, roles: ['ADMIN', 'SALES_EXECUTIVE'] },
        { id: 'customers', label: 'Customers Directory', icon: UserCheck, badge: counts.customers, roles: ['ADMIN', 'SALES_EXECUTIVE'] },
      ]
    },
    {
      group: 'FINANCE MANAGEMENT',
      color: 'bg-emerald-500',
      items: [
        { id: 'finance', label: 'Finance (Vehicle & Cash)', icon: Landmark, badge: counts.financeApps, roles: ['ADMIN', 'SALES_EXECUTIVE'] },
        { id: 'paper-finance', label: 'Cash Finance & Collateral', icon: Banknote, roles: ['ADMIN', 'SALES_EXECUTIVE'] },
        { id: 'collections', label: 'Finance Collections (EMI)', icon: CreditCard, badge: counts.payments, roles: ['ADMIN', 'SALES_EXECUTIVE'] },
        { id: 'finance-accounts', label: 'Accounts Ledger', icon: FileSpreadsheet, roles: ['ADMIN'] },
        { id: 'expenses', label: 'Dealership Expenses', icon: Receipt, roles: ['ADMIN'] },
      ]
    },
    {
      group: 'BILLING & SALES',
      color: 'bg-red-500',
      items: [
        { id: 'billing', label: 'Generate Sales Billing', icon: Printer, roles: ['ADMIN', 'SALES_EXECUTIVE'] },
        { id: 'sales', label: 'Sales Orders & Invoices', icon: Receipt, badge: counts.sales, roles: ['ADMIN', 'SALES_EXECUTIVE'] },
        { id: 'emi-calculator', label: 'EMI Loan Calculator', icon: Calculator, roles: ['ADMIN', 'SALES_EXECUTIVE'] },
      ]
    },
    {
      group: 'WORKSHOP & SERVICE',
      color: 'bg-sky-500',
      items: [
        { id: 'job-cards', label: 'Job Cards & RO', icon: Wrench, roles: ['ADMIN'] },
        { id: 'service', label: 'Service Records', icon: ClipboardCheck, badge: counts.services, roles: ['ADMIN'] },
        { id: 'repairs', label: 'Repairs & Labour', icon: Users, roles: ['ADMIN'] },
        { id: 'service-billing', label: 'Service Billing', icon: FileSpreadsheet, roles: ['ADMIN'] },
        { id: 'appointments', label: 'Bay Appointments', icon: CalendarCheck, badge: counts.appointments, roles: ['ADMIN'] },
      ]
    },
    {
      group: 'ADMINISTRATION',
      color: 'bg-slate-500',
      items: [
        { id: 'reports', label: 'Reports & Analytics', icon: BarChart3, roles: ['ADMIN', 'SALES_EXECUTIVE'] },
        { id: 'vendors', label: 'Vendors & Suppliers', icon: Building, badge: counts.vendors, roles: ['ADMIN'] },
        { id: 'staff', label: 'Staff & Roles', icon: UserCheck, badge: counts.staff, roles: ['ADMIN'] },
        { id: 'settings', label: 'Masters & Settings', icon: Settings, roles: ['ADMIN'] },
      ]
    }
  ];

  const visibleGroups = useMemo(() => {
    const q = searchFilter.trim().toLowerCase();
    return menuGroups.map(group => {
      const allowedItems = group.items.filter(item => 
        item.roles.includes(role) || (role === 'SALES' && item.roles.includes('SALES_EXECUTIVE'))
      );
      const filteredItems = q 
        ? allowedItems.filter(item => item.label.toLowerCase().includes(q) || group.group.toLowerCase().includes(q))
        : allowedItems;

      return { ...group, items: filteredItems };
    }).filter(group => group.items.length > 0);
  }, [menuGroups, role, searchFilter]);

  const userName = currentUser?.name || 'Administrator';
  const userInitials = userName.split(' ').map(n => n[0]).join('').substring(0, 2).toUpperCase() || 'AD';

  const scrollContainerRef = useRef(null);
  useEffect(() => {
    if (mobileOpen && scrollContainerRef.current) scrollContainerRef.current.scrollTop = 0;
  }, [mobileOpen]);

  return (
    <>
      {/* Mobile Drawer Backdrop */}
      <div 
        onClick={onCloseMobile}
        className={`fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-40 transition-opacity duration-300 lg:hidden ${mobileOpen ? 'opacity-100' : 'opacity-0 pointer-events-none'}`}
      />

      {/* Sidebar Container */}
      <aside 
        className={`fixed inset-y-0 left-0 z-50 w-[280px] bg-slate-900 text-slate-300 flex flex-col transition-transform duration-300 ease-in-out border-r border-slate-800 lg:relative lg:translate-x-0 ${mobileOpen ? 'translate-x-0 shadow-2xl' : '-translate-x-full'}`}
      >
        {/* Brand Header */}
        <div className="flex items-center justify-between p-4 border-b border-slate-800">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-blue-600 to-blue-800 flex items-center justify-center text-white shadow-lg shadow-blue-900/50">
              <Hexagon size={24} />
            </div>
            <div>
              <div className="text-base font-bold text-white tracking-tight leading-tight">
                Maa Durga <span className="text-blue-500">Auto</span>
              </div>
              <div className="flex items-center gap-1.5 mt-0.5">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 shadow-[0_0_6px_rgba(16,185,129,0.8)]"></span>
                <span className="text-[0.65rem] font-bold text-slate-400 uppercase tracking-widest">
                  {isAdmin ? 'Super Admin' : 'Sales Exec'}
                </span>
              </div>
            </div>
          </div>
          <button 
            onClick={onCloseMobile} 
            className="lg:hidden p-1.5 rounded-lg bg-slate-800 text-slate-300 hover:bg-slate-700 hover:text-white transition-colors"
          >
            <X size={20} />
          </button>
        </div>

        {/* Search */}
        <div className="p-3">
          <div className="relative flex items-center">
            <Search size={16} className="absolute left-3 text-slate-500" />
            <input 
              type="text"
              placeholder="Search module..."
              value={searchFilter}
              onChange={(e) => setSearchFilter(e.target.value)}
              className="w-full bg-slate-800/50 border border-slate-700/50 rounded-lg pl-9 pr-8 py-2 text-sm text-slate-200 focus:outline-none focus:border-blue-500/50 focus:ring-1 focus:ring-blue-500/50 transition-all placeholder-slate-500"
            />
            {searchFilter && (
              <button 
                onClick={() => setSearchFilter('')}
                className="absolute right-2.5 text-slate-500 hover:text-slate-300 transition-colors"
              >
                <X size={14} />
              </button>
            )}
          </div>
        </div>

        {/* Navigation Area */}
        <div ref={scrollContainerRef} className="flex-1 overflow-y-auto px-3 pb-6 custom-scrollbar">
          {visibleGroups.map((group, idx) => (
            <div key={idx} className="mb-6">
              <div className="flex items-center gap-2 mb-2 px-2">
                <span className={`w-1.5 h-1.5 rounded-full ${group.color}`}></span>
                <span className="text-[0.65rem] font-bold text-slate-500 uppercase tracking-[0.1em]">{group.group}</span>
              </div>
              <ul className="space-y-1">
                {group.items.map(item => {
                  const isActive = activeTab === item.id;
                  const Icon = item.icon;
                  return (
                    <li key={item.id}>
                      <button
                        className={`w-full flex items-center justify-between px-3 py-2 rounded-lg text-sm transition-all duration-200 group relative overflow-hidden ${
                          isActive 
                            ? 'bg-blue-600/10 text-blue-400 font-semibold border-l-2 border-blue-500' 
                            : 'text-slate-400 hover:bg-slate-800/60 hover:text-slate-200 font-medium border-l-2 border-transparent'
                        }`}
                        onClick={() => {
                          setActiveTab(item.id);
                          if (mobileOpen && onCloseMobile) onCloseMobile();
                        }}
                      >
                        <div className="flex items-center gap-3">
                          <Icon size={18} className={`transition-colors duration-200 ${isActive ? 'text-blue-500' : 'text-slate-500 group-hover:text-slate-300'}`} />
                          <span>{item.label}</span>
                        </div>
                        {item.badge > 0 && (
                          <span className={`text-[0.65rem] font-bold px-2 py-0.5 rounded-full border ${
                            isActive 
                              ? 'bg-blue-600 text-white border-blue-500 shadow-[0_0_8px_rgba(59,130,246,0.5)]' 
                              : 'bg-slate-800/80 text-slate-400 border-slate-700/50'
                          }`}>
                            {item.badge}
                          </span>
                        )}
                      </button>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
          {visibleGroups.length === 0 && (
            <div className="text-center py-8 text-sm text-slate-500">
              No modules match "{searchFilter}"
            </div>
          )}
        </div>

        {/* User Footer */}
        <div className="p-4 border-t border-slate-800 bg-slate-900/95 flex flex-col gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-gradient-to-br from-slate-800 to-slate-700 border border-slate-600/50 flex items-center justify-center text-blue-400 font-bold text-sm shadow-inner">
              {userInitials}
            </div>
            <div className="overflow-hidden">
              <div className="text-sm font-semibold text-slate-200 truncate">{userName}</div>
              <div className="text-xs text-slate-500">Atlas Cloud Synced</div>
            </div>
          </div>
          <button
            onClick={onLogout}
            className="w-full flex items-center justify-center gap-2 py-2.5 rounded-lg bg-red-500/10 text-red-500 text-sm font-semibold border border-red-500/20 hover:bg-red-500/20 hover:text-red-400 hover:border-red-500/30 transition-all"
          >
            <LogOut size={16} /> Sign Out
          </button>
        </div>
      </aside>
    </>
  );
});

export default Sidebar;
