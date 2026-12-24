import React, { useState, useMemo, useEffect, useRef } from 'react';
import { 
  LayoutDashboard, Car, ShoppingBag, ClipboardCheck, FolderOpen, 
  Receipt, Users, Building2, Banknote, Wrench, 
  FileSpreadsheet, Building, CreditCard, BarChart3, Settings, 
  UserCheck, Printer, Package, X, LogOut, Hexagon, Landmark, 
  CheckCircle2, Search, Calculator, CalendarCheck, History
} from 'lucide-react';
import { canAccessTab, normalizeRole } from '../utils/permissions';

const Sidebar = React.memo(function Sidebar({ 
  activeTab, 
  setActiveTab, 
  counts = {}, 
  currentUser = { role: 'ADMIN', name: 'Admin' }, 
  onLogout,
  mobileOpen = false,
  onCloseMobile,
  sidebarOpen = true,
  onToggleSidebar
}) {
  const [searchFilter, setSearchFilter] = useState('');
  const role = (currentUser?.role || 'ADMIN').toUpperCase();
  const isAdmin = role === 'ADMIN';

  const menuGroups = [
    {
      group: 'OVERVIEW',
      items: [
        { id: 'dashboard', label: 'Executive Dashboard', icon: LayoutDashboard },
      ]
    },
    {
      group: 'VEHICLE OPERATIONS',
      items: [
        { id: 'purchases', label: 'Vehicle Purchases', icon: ShoppingBag, badge: counts.purchases },
        { id: 'inventory', label: 'Vehicle Fleet Stock', icon: Car, badge: counts.vehicles },
        { id: 'repairs', label: 'Vehicle Repairs & Job Cards', icon: Wrench, badge: counts.services },
        { id: 'parts', label: 'Auto Parts & Stock', icon: Package, badge: counts.parts },
        { id: 'rto', label: 'RTO Management', icon: CheckCircle2, badge: counts.rto },
        { id: 'transfers', label: 'Ownership Transfers', icon: ClipboardCheck, badge: counts.transfers },
      ]
    },
    {
      group: 'SALES & CUSTOMERS',
      items: [
        { id: 'sales', label: 'Vehicle Sales & Deals', icon: Receipt, badge: counts.sales },
        { id: 'customers', label: 'Customers & Sellers', icon: Users, badge: counts.customers },
      ]
    },
    {
      group: 'FINANCE & LEDGER',
      items: [
        { id: 'finance-accounts', label: 'Finance & Ledger', icon: Landmark, badge: counts.finance },
        { id: 'paper-finance', label: 'Refinance & Cash Loans', icon: Building, badge: counts.loans },
        { id: 'customer-ledger', label: 'Customer Ledger', icon: FileSpreadsheet },
        { id: 'collections', label: 'Cashbook & Payments', icon: CreditCard, badge: counts.payments },
      ]
    },
    {
      group: 'REPORTS & SYSTEM',
      items: [
        { id: 'reports', label: '12 Business Reports', icon: BarChart3 },
        { id: 'activity-logs', label: 'Activity Logs & Audit Trail', icon: History },
        { id: 'settings', label: 'Showroom Settings', icon: Settings },
      ]
    }
  ];

  const visibleGroups = useMemo(() => {
    const q = searchFilter.trim().toLowerCase();
    const userRole = currentUser?.role || 'ADMIN';

    return menuGroups.map(group => {
      // Role-based filtering: hide modules not allowed for current role
      const roleAllowedItems = group.items.filter(item => canAccessTab(userRole, item.id));

      const filteredItems = q 
        ? roleAllowedItems.filter(item => item.label.toLowerCase().includes(q) || group.group.toLowerCase().includes(q))
        : roleAllowedItems;

      return { ...group, items: filteredItems };
    }).filter(group => group.items.length > 0);
  }, [menuGroups, searchFilter, currentUser]);

  const rawName = currentUser?.name || 'Maa Durga Auto Admin';
  const userName = rawName.replace(/\s*\(Abhishek\)/gi, '').trim() || 'Maa Durga Auto Admin';
  const userInitials = 'MD';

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
        className={`fixed inset-y-0 left-0 z-50 h-[100dvh] lg:h-auto w-[min(264px,85vw)] bg-[#141413] text-[#c7c5be] flex flex-col transition-all duration-300 ease-in-out border-r border-[#262523] lg:relative ${
          mobileOpen
            ? 'translate-x-0 shadow-2xl pointer-events-auto'
            : '-translate-x-full pointer-events-none lg:pointer-events-auto'
        } ${
          sidebarOpen 
            ? 'lg:translate-x-0 lg:w-[264px] lg:min-w-[264px]' 
            : 'lg:-translate-x-full lg:w-0 lg:min-w-0 lg:overflow-hidden lg:border-none lg:p-0'
        }`}
      >
        {/* Brand Header */}
        <div className="flex items-center justify-between px-4 py-4 border-b border-[#242321] whitespace-nowrap overflow-hidden">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-8 h-8 rounded-md bg-[#c81e1e] flex items-center justify-center text-white font-bold text-xs tracking-wider shrink-0">
              MD
            </div>
            <div className="min-w-0">
              <div className="text-[0.92rem] font-semibold text-white tracking-tight leading-tight truncate">
                Maa Durga Auto
              </div>
              <div className="text-[0.68rem] font-medium text-[#8a8882] tracking-wide mt-0.5 truncate">
                Raipur · Admin Panel
              </div>
            </div>
          </div>
          <button 
            onClick={() => {
              if (typeof window !== 'undefined' && window.innerWidth < 1024) {
                if (onCloseMobile) onCloseMobile();
              } else if (onToggleSidebar) {
                onToggleSidebar();
              } else if (onCloseMobile) {
                onCloseMobile();
              }
            }}
            className="p-1.5 rounded-md bg-[#232220] text-[#b4b2aa] hover:text-white transition-colors cursor-pointer shrink-0"
            title="Collapse sidebar"
            aria-label="Collapse sidebar"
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
                            ? 'bg-white/[0.08] text-white font-semibold' 
                            : 'text-[#c7c5be] hover:bg-white/[0.05] hover:text-white font-medium'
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

        {/* User Footer with Role Badge */}
        <div className="p-3 border-t border-[#242321] bg-[#121211] flex flex-col gap-2.5">
          <div className="p-2 rounded-lg bg-[#1a1918] border border-[#2a2926] flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-md bg-gradient-to-br from-red-600 to-amber-600 flex items-center justify-center text-white font-bold text-xs tracking-wider shadow-sm shrink-0 border border-red-500/30">
              {userInitials}
            </div>
            <div className="min-w-0 flex-1">
              <div className="text-[0.82rem] font-semibold text-[#f5f4ef] truncate tracking-tight" title={userName}>
                {userName}
              </div>
              <div className="flex items-center gap-1.5 mt-0.5">
                <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[0.6rem] font-bold uppercase tracking-wider bg-red-500/15 text-red-400 border border-red-500/30">
                  MASTER ADMIN
                </span>
              </div>
            </div>
          </div>
          <button
            onClick={onLogout}
            className="w-full flex items-center justify-center gap-2 py-2 px-3 rounded-lg bg-[#1a1918] text-[#a3a19a] hover:text-white hover:bg-white/[0.08] text-[0.8rem] font-medium border border-[#2a2926] hover:border-[#383733] transition-colors"
          >
            <LogOut size={14} className="text-[#8e8c85]" />
            <span>Sign out</span>
          </button>
        </div>
      </aside>
    </>
  );
});

export default Sidebar;
