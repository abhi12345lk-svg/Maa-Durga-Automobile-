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
        className={`fixed inset-y-0 left-0 z-50 w-[264px] bg-[#141413] text-[#c7c5be] flex flex-col transition-transform duration-200 ease-out border-r border-[#262523] lg:relative lg:translate-x-0 ${mobileOpen ? 'translate-x-0 shadow-2xl' : '-translate-x-full'}`}
      >
        {/* Brand Header */}
        <div className="flex items-center justify-between px-4 py-4 border-b border-[#242321]">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-md bg-[#c81e1e] flex items-center justify-center text-white font-bold text-xs tracking-wider shrink-0">
              MD
            </div>
            <div>
              <div className="text-[0.92rem] font-semibold text-white tracking-tight leading-tight">
                Maa Durga Auto
              </div>
              <div className="text-[0.68rem] font-medium text-[#8a8882] tracking-wide mt-0.5">
                Raipur · Admin Panel
              </div>
            </div>
          </div>
          <button 
            onClick={onCloseMobile} 
            className="lg:hidden p-1.5 rounded-md bg-[#232220] text-[#b4b2aa] hover:text-white transition-colors"
          >
            <X size={18} />
          </button>
        </div>

        {/* Search */}
        <div className="px-3 py-3">
          <div className="relative flex items-center">
            <Search size={14} className="absolute left-3 text-[#75736d]" />
            <input 
              type="text"
              placeholder="Jump to module..."
              value={searchFilter}
              onChange={(e) => setSearchFilter(e.target.value)}
              className="w-full bg-[#1c1c1a] border border-[#2c2b28] rounded-md pl-8 pr-7 py-1.5 text-[0.82rem] text-[#f0efe9] focus:outline-none focus:border-[#52514d] transition-colors placeholder-[#75736d]"
            />
            {searchFilter && (
              <button 
                onClick={() => setSearchFilter('')}
                className="absolute right-2.5 text-[#75736d] hover:text-[#f0efe9] transition-colors"
              >
                <X size={13} />
              </button>
            )}
          </div>
        </div>

        {/* Navigation Area */}
        <div ref={scrollContainerRef} className="flex-1 overflow-y-auto px-3 pb-6 custom-scrollbar">
          {visibleGroups.map((group, idx) => (
            <div key={idx} className="mb-5">
              <div className="mb-1.5 px-2.5">
                <span className="text-[0.65rem] font-semibold text-[#75736d] uppercase tracking-[0.09em]">{group.group}</span>
              </div>
              <ul className="space-y-0.5">
                {group.items.map(item => {
                  const isActive = activeTab === item.id;
                  const Icon = item.icon;
                  return (
                    <li key={item.id}>
                      <button
                        className={`w-full flex items-center justify-between px-2.5 py-2 rounded-md text-[0.835rem] transition-colors duration-150 group relative ${
                          isActive 
                            ? 'bg-white/[0.08] text-white font-medium' 
                            : 'text-[#a3a19a] hover:bg-white/[0.04] hover:text-[#f0efe9] font-normal'
                        }`}
                        onClick={() => {
                          setActiveTab(item.id);
                          if (mobileOpen && onCloseMobile) onCloseMobile();
                        }}
                      >
                        {isActive && (
                          <span className="absolute left-0 top-1.5 bottom-1.5 w-[2.5px] rounded-r bg-[#c81e1e]" />
                        )}
                        <div className="flex items-center gap-2.5 min-w-0">
                          <Icon size={16} strokeWidth={isActive ? 2 : 1.75} className={`shrink-0 transition-colors ${isActive ? 'text-white' : 'text-[#75736d] group-hover:text-[#c7c5be]'}`} />
                          <span className="truncate">{item.label}</span>
                        </div>
                        {item.badge > 0 && (
                          <span className={`text-[0.66rem] font-medium px-1.5 py-0.5 rounded tabular-nums ${
                            isActive 
                              ? 'bg-[#c81e1e] text-white' 
                              : 'bg-[#232220] text-[#9c9a93]'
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
            <div className="text-center py-8 text-xs text-[#75736d]">
              No modules match "{searchFilter}"
            </div>
          )}
        </div>

        {/* User Footer */}
        <div className="p-3.5 border-t border-[#242321] bg-[#141413] flex flex-col gap-2.5">
          <div className="flex items-center gap-2.5 px-1">
            <div className="w-8 h-8 rounded-md bg-[#232220] border border-[#32312d] flex items-center justify-center text-[#f0efe9] font-semibold text-xs shrink-0">
              {userInitials}
            </div>
            <div className="overflow-hidden">
              <div className="text-[0.82rem] font-medium text-[#f0efe9] truncate">{userName}</div>
              <div className="text-[0.7rem] text-[#7a7872]">Raipur, Chhattisgarh</div>
            </div>
          </div>
          <button
            onClick={onLogout}
            className="w-full flex items-center justify-center gap-2 py-2 rounded-md bg-transparent text-[#a3a19a] text-[0.8rem] font-medium border border-[#2a2926] hover:bg-[#232220] hover:text-white transition-colors"
          >
            <LogOut size={14} /> Sign out
          </button>
        </div>
      </aside>
    </>
  );
});

export default Sidebar;
