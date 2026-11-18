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
      items: [
        { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
      ]
    },
    {
      group: 'INVENTORY & STOCK',
      items: [
        { id: 'inventory', label: 'Vehicle Inventory', icon: Car, badge: counts.vehicles },
        { id: 'parts', label: 'Spare Parts', icon: Package, badge: counts.parts },
        { id: 'vehicle-purchase', label: 'Purchases & Trade-Ins', icon: ShoppingBag, badge: counts.tradeins },
        { id: 'vehicle-inspection', label: 'Vehicle Inspection (PDI)', icon: CheckCircle2, badge: counts.pdi },
      ]
    },
    {
      group: 'SALES & CRM',
      items: [
        { id: 'leads', label: 'Leads & Enquiries', icon: Users, badge: counts.enquiries },
        { id: 'customers', label: 'Customers', icon: UserCheck, badge: counts.customers },
        { id: 'sales', label: 'Sales & GST Invoices', icon: Receipt, badge: counts.sales },
      ]
    },
    {
      group: 'FINANCE & ACCOUNTS',
      items: [
        { id: 'paper-finance', label: 'Vehicle & Cash Finance', icon: Landmark, badge: counts.financeApps },
        { id: 'collections', label: 'Payments & Receipts', icon: CreditCard, badge: counts.payments },
        { id: 'expenses', label: 'Expenses', icon: Banknote },
        { id: 'emi-calculator', label: 'EMI Calculator', icon: Calculator },
      ]
    },
    {
      group: 'WORKSHOP & SERVICE',
      items: [
        { id: 'service', label: 'Service & Job Cards', icon: Wrench, badge: counts.services },
        { id: 'appointments', label: 'Service Appointments', icon: CalendarCheck, badge: counts.appointments },
      ]
    },
    {
      group: 'ADMINISTRATION',
      items: [
        { id: 'reports', label: 'Reports & Ledger', icon: BarChart3 },
        { id: 'vendors', label: 'Vendors & Suppliers', icon: Building, badge: counts.vendors },
        { id: 'staff', label: 'Staff Directory', icon: UserCheck, badge: counts.staff },
        { id: 'payroll', label: 'Staff Payroll', icon: FileSpreadsheet },
        { id: 'settings', label: 'Showroom Settings', icon: Settings },
      ]
    }
  ];

  const visibleGroups = useMemo(() => {
    const q = searchFilter.trim().toLowerCase();
    return menuGroups.map(group => {
      const filteredItems = q 
        ? group.items.filter(item => item.label.toLowerCase().includes(q) || group.group.toLowerCase().includes(q))
        : group.items;

      return { ...group, items: filteredItems };
    }).filter(group => group.items.length > 0);
  }, [menuGroups, searchFilter]);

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

      {/* Sidebar Container — Clean Light Mode */}
      <aside 
        className={`fixed inset-y-0 left-0 z-50 w-[260px] bg-white text-slate-700 flex flex-col transition-transform duration-200 ease-out border-r border-slate-200 lg:relative lg:translate-x-0 ${mobileOpen ? 'translate-x-0 shadow-xl' : '-translate-x-full'}`}
      >
        {/* Brand Header */}
        <div className="flex items-center justify-between px-4 py-3.5 border-b border-slate-200">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-md bg-red-600 flex items-center justify-center text-white font-bold text-xs tracking-wider shrink-0">
              MD
            </div>
            <div>
              <div className="text-[0.92rem] font-bold text-slate-900 tracking-tight leading-tight">
                Maa Durga Auto
              </div>
              <div className="text-[0.68rem] font-medium text-slate-500 mt-0.5">
                Raipur · Admin Panel
              </div>
            </div>
          </div>
          <button 
            onClick={onCloseMobile} 
            className="lg:hidden p-1.5 rounded-md bg-slate-100 text-slate-500 hover:text-slate-900 transition-colors"
          >
            <X size={18} />
          </button>
        </div>

        {/* Search */}
        <div className="px-3 py-3">
          <div className="relative flex items-center">
            <Search size={14} className="absolute left-3 text-slate-400" />
            <input 
              type="text"
              placeholder="Search menu..."
              value={searchFilter}
              onChange={(e) => setSearchFilter(e.target.value)}
              className="w-full bg-slate-50 border border-slate-200 rounded-md pl-8 pr-7 py-1.5 text-[0.82rem] text-slate-800 focus:outline-none focus:border-red-500 focus:bg-white transition-colors placeholder-slate-400"
            />
            {searchFilter && (
              <button 
                onClick={() => setSearchFilter('')}
                className="absolute right-2.5 text-slate-400 hover:text-slate-700 transition-colors"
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
                <span className="text-[0.65rem] font-semibold text-slate-400 uppercase tracking-[0.08em]">{group.group}</span>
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
                            ? 'bg-red-50 text-red-700 font-semibold' 
                            : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 font-medium'
                        }`}
                        onClick={() => {
                          setActiveTab(item.id);
                          if (mobileOpen && onCloseMobile) onCloseMobile();
                        }}
                      >
                        {isActive && (
                          <span className="absolute left-0 top-1.5 bottom-1.5 w-[3px] rounded-r bg-red-600" />
                        )}
                        <div className="flex items-center gap-2.5 min-w-0">
                          <Icon size={16} strokeWidth={isActive ? 2 : 1.75} className={`shrink-0 transition-colors ${isActive ? 'text-red-600' : 'text-slate-400 group-hover:text-slate-600'}`} />
                          <span className="truncate">{item.label}</span>
                        </div>
                        {item.badge > 0 && (
                          <span className={`text-[0.66rem] font-semibold px-1.5 py-0.5 rounded tabular-nums ${
                            isActive 
                              ? 'bg-red-600 text-white' 
                              : 'bg-slate-100 text-slate-600'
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
            <div className="text-center py-8 text-xs text-slate-400">
              No modules match "{searchFilter}"
            </div>
          )}
        </div>

        {/* User Footer */}
        <div className="p-3.5 border-t border-slate-200 bg-slate-50/70 flex flex-col gap-2.5">
          <div className="flex items-center gap-2.5 px-1">
            <div className="w-8 h-8 rounded-md bg-red-50 border border-red-200 flex items-center justify-center text-red-700 font-bold text-xs shrink-0">
              {userInitials}
            </div>
            <div className="overflow-hidden">
              <div className="text-[0.82rem] font-semibold text-slate-800 truncate">{userName}</div>
              <div className="text-[0.7rem] text-slate-500">Raipur, Chhattisgarh</div>
            </div>
          </div>
          <button
            onClick={onLogout}
            className="w-full flex items-center justify-center gap-2 py-2 rounded-md bg-white text-slate-700 text-[0.8rem] font-medium border border-slate-200 hover:bg-red-50 hover:text-red-700 hover:border-red-200 transition-colors"
          >
            <LogOut size={14} /> Sign out
          </button>
        </div>
      </aside>
    </>
  );
});

export default Sidebar;
