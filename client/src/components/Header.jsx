import React, { useState, useEffect, useRef, useMemo } from 'react';
import { 
  Search, Bell, Settings, LogOut, Menu, X, Hexagon, Sun, Moon
} from 'lucide-react';
import { api } from '../api';

const Header = React.memo(function Header({ 
  activeTab, 
  searchQuery, 
  setSearchQuery, 
  alerts = [],
  currentUser = { role: 'admin', name: 'Admin' },
  onLogout,
  onNavigate,
  vehicles = [],
  customers = [],
  sales = [],
  onOpenMobileMenu,
  sidebarOpen = true,
  onToggleSidebar,
  theme = 'light',
  onToggleTheme
}) {
  const [bellOpen, setBellOpen] = useState(false);
  const [bellTab, setBellTab] = useState('alerts');
  const [recentUpdates, setRecentUpdates] = useState([]);
  const [searchOpen, setSearchOpen] = useState(false);
  const [mobileSearchOpen, setMobileSearchOpen] = useState(false);
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  
  const bellRef = useRef(null);
  const searchRef = useRef(null);
  const userMenuRef = useRef(null);

  useEffect(() => {
    const handler = (e) => { 
      if (bellRef.current && !bellRef.current.contains(e.target)) setBellOpen(false); 
      if (searchRef.current && !searchRef.current.contains(e.target)) setSearchOpen(false);
      if (userMenuRef.current && !userMenuRef.current.contains(e.target)) setUserMenuOpen(false);
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  const tabTitles = {
    'dashboard': 'Executive Dashboard',
    'purchases': 'Vehicle Purchases & Landed Cost',
    'inventory': 'Vehicle Fleet Stock',
    'repairs': 'Vehicle Repairs & Job Cards',
    'service': 'Vehicle Repairs & Job Cards',
    'parts': 'Auto Parts & Stock',
    'transfers': 'Ownership Transfers',
    'rto': 'RTO Management',
    'sales': 'Vehicle Sales & Deals',
    'customers': 'Customers & Sellers',
    'finance-accounts': 'Finance & Ledger',
    'paper-finance': 'Refinance & Cash Loans',
    'customer-ledger': 'Customer Ledger',
    'collections': 'Cashbook & Payments',
    'reports': '12 Business Reports',
    'activity-logs': 'Activity Logs & Audit Trail',
    'audit-logs': 'Activity Logs & Audit Trail',
    'staff': 'User Management & Roles',
    'settings': 'Showroom Settings'
  };

  const getTabTitle = (tab) => {
    if (tabTitles[tab]) return tabTitles[tab];
    if (!tab) return 'Dashboard';
    const split = tab.split('-');
    return split.map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(' ');
  };

  const searchResults = useMemo(() => {
    const q = (searchQuery || '').trim().toLowerCase();
    if (!q || q.length < 2) return null;
    const vMatch = vehicles.filter(v => (v.brand?.toLowerCase().includes(q) || v.model?.toLowerCase().includes(q))).slice(0, 3);
    const cMatch = customers.filter(c => (c.name?.toLowerCase().includes(q) || c.phone?.includes(q))).slice(0, 3);
    return {
      total: vMatch.length + cMatch.length,
      vehicles: vMatch,
      customers: cMatch
    };
  }, [searchQuery, vehicles, customers]);

  const isAdmin = (currentUser?.role || '').toLowerCase() === 'admin';
  const cleanName = (currentUser?.name || 'Maa Durga Auto Admin').replace(/\s*\(Abhishek\)/gi, '').trim() || 'Maa Durga Auto Admin';
  const initial = cleanName.charAt(0).toUpperCase() || 'M';

  return (
    <>
    <header className="h-14 px-2.5 sm:px-4 lg:px-7 flex items-center justify-between gap-2 bg-white border-b border-[#e6e5e1] sticky top-0 z-30">
      {/* Left Area (Mobile & Desktop Menu Trigger & Title) */}
      <div className="flex items-center gap-2 sm:gap-3 min-w-0 flex-1">
        <button
          onClick={() => {
            if (window.innerWidth < 1024) {
              if (onOpenMobileMenu) onOpenMobileMenu();
            } else {
              if (onToggleSidebar) onToggleSidebar();
            }
          }}
          className="flex items-center justify-center w-8 h-8 sm:w-9 sm:h-9 shrink-0 rounded-md bg-[#f6f6f4] hover:bg-[#eae8e1] border border-[#e6e5e1] text-[#52514d] hover:text-[#171716] transition-colors cursor-pointer"
          aria-label="Toggle Navigation"
          title={sidebarOpen ? "Collapse sidebar" : "Expand sidebar"}
        >
          <Menu size={17} />
        </button>
        <div className="min-w-0 overflow-hidden">
          <div className="text-[0.6rem] sm:text-[0.65rem] font-semibold text-[#8a8882] uppercase tracking-wider lg:hidden truncate">
            Maa Durga Auto · Raipur
          </div>
          <h1 className="text-[0.92rem] sm:text-[1.05rem] lg:text-[1.18rem] font-bold text-[#141413] tracking-tight leading-tight truncate">
            {getTabTitle(activeTab)}
          </h1>
        </div>
      </div>

      {/* Right Area (Controls & Profile) */}
      <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
        {/* Search */}
        <div ref={searchRef} className="relative hidden md:block">
          <div className="relative w-56 lg:w-68 group">
            <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#8a8882] group-focus-within:text-[#171716] transition-colors" />
            <input
              type="text"
              placeholder="Search vehicles, clients..."
              value={searchQuery || ''}
              onChange={(e) => {
                if (setSearchQuery) setSearchQuery(e.target.value);
                setSearchOpen(true);
              }}
              onFocus={() => setSearchOpen(true)}
              className="w-full h-9 pl-9 pr-8 rounded-md bg-[#f6f6f4] border border-[#e6e5e1] text-[0.83rem] text-[#171716] placeholder-[#8a8882] focus:outline-none focus:border-[#171716] focus:bg-white transition-colors"
            />
            {searchQuery && (
              <button 
                onClick={() => { if(setSearchQuery) setSearchQuery(''); setSearchOpen(false); }} 
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#8a8882] hover:text-[#171716]"
              >
                <X size={13} />
              </button>
            )}
          </div>
          
          {/* Dropdown */}
          {searchOpen && searchResults && (
            <div className="absolute top-11 right-0 w-80 bg-white rounded-lg border border-[#e6e5e1] shadow-lg overflow-hidden z-50">
              <div className="px-3.5 py-2 bg-[#f6f6f4] border-b border-[#e6e5e1] flex justify-between items-center text-[0.7rem] font-semibold text-[#7a7872] uppercase tracking-wider">
                <span>Results</span>
                <span className="tabular-nums">{searchResults.total}</span>
              </div>
              <div className="max-h-80 overflow-y-auto p-1.5">
                {searchResults.total === 0 ? (
                  <div className="py-7 text-center text-xs text-[#8a8882]">No matches found.</div>
                ) : (
                  <>
                    {searchResults.vehicles.length > 0 && (
                      <div className="mb-1.5">
                        <div className="px-2.5 py-1 text-[0.65rem] font-semibold text-[#8a8882] uppercase tracking-wider">Vehicles</div>
                        {searchResults.vehicles.map(v => (
                          <div key={v.id} onClick={() => { if(onNavigate) onNavigate('inventory'); setSearchOpen(false); }} className="px-2.5 py-1.5 text-[0.83rem] font-medium text-[#171716] hover:bg-[#f6f6f4] rounded-md cursor-pointer">
                            {v.brand} {v.model}
                          </div>
                        ))}
                      </div>
                    )}
                    {searchResults.customers.length > 0 && (
                      <div>
                        <div className="px-2.5 py-1 text-[0.65rem] font-semibold text-[#8a8882] uppercase tracking-wider">Customers</div>
                        {searchResults.customers.map(c => (
                          <div key={c.id} onClick={() => { if(onNavigate) onNavigate('customers'); setSearchOpen(false); }} className="px-2.5 py-1.5 text-[0.83rem] font-medium text-[#171716] hover:bg-[#f6f6f4] rounded-md cursor-pointer">
                            {c.name}
                          </div>
                        ))}
                      </div>
                    )}
                  </>
                )}
              </div>
            </div>
          )}
        </div>

        <div className="flex items-center gap-1.5">
          {/* Mobile Search Trigger */}
          <button
            type="button"
            onClick={() => setMobileSearchOpen(prev => !prev)}
            title="Search vehicles or clients"
            aria-label="Search"
            className="flex md:hidden items-center justify-center w-8 h-8 rounded-md bg-white border border-[#e6e5e1] text-[#52514d] hover:bg-[#f6f6f4]"
          >
            {mobileSearchOpen ? <X size={15} /> : <Search size={15} />}
          </button>

          {/* Settings Button (Desktop only) */}
          <button 
            onClick={() => onNavigate && onNavigate('settings')}
            title="Showroom Settings"
            className="hidden md:flex items-center justify-center w-9 h-9 rounded-md bg-white border border-[#e6e5e1] text-[#52514d] hover:bg-[#f6f6f4] hover:text-[#171716] transition-colors"
          >
            <Settings size={16} strokeWidth={1.8} />
          </button>

          {/* Theme Switcher Button */}
          <button
            onClick={onToggleTheme}
            className="flex items-center justify-center w-9 h-9 rounded-md bg-white border border-[#e6e5e1] text-[#52514d] hover:bg-[#f6f6f4] hover:text-[#171716] transition-colors cursor-pointer shadow-2xs"
            title={theme === 'dark' ? 'Switch to Light Theme' : 'Switch to Dark Theme'}
            aria-label="Toggle Theme"
          >
            {theme === 'dark' ? (
              <Sun size={17} className="text-amber-400 hover:rotate-45 transition-transform" />
            ) : (
              <Moon size={17} className="text-[#374151] hover:-rotate-12 transition-transform" />
            )}
          </button>

          {/* Notifications */}
          <div ref={bellRef} className="relative">
            <button
              onClick={() => setBellOpen(!bellOpen)}
              title="Operational Alerts"
              className="flex items-center justify-center w-9 h-9 rounded-md bg-white border border-[#e6e5e1] text-[#52514d] hover:bg-[#f6f6f4] hover:text-[#171716] transition-colors relative"
            >
              <Bell size={16} strokeWidth={1.8} />
              {alerts.length > 0 && (
                <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 flex items-center justify-center bg-[#c81e1e] text-white text-[0.62rem] font-semibold rounded-full border-2 border-white tabular-nums">
                  {alerts.length}
                </span>
              )}
            </button>

            {bellOpen && (
              <div className="fixed left-2 right-2 top-16 sm:absolute sm:left-auto sm:top-12 sm:right-0 sm:w-96 bg-white rounded-lg border border-[#e6e5e1] shadow-xl overflow-hidden z-50">
                <div className="px-3 py-2 border-b border-[#efeee9] bg-[#faf9f7] flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setBellTab('alerts')}
                    className={`flex-1 py-1.5 px-2 rounded text-[0.72rem] font-bold transition-colors ${
                      bellTab === 'alerts' ? 'bg-[#171716] text-white' : 'text-[#52514d] hover:bg-[#efeee9]'
                    }`}
                  >
                    Operational Alerts ({alerts.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setBellTab('updates');
                      if (recentUpdates.length === 0 && api?.getActivityLogs) {
                        api.getActivityLogs().then(res => {
                          const list = Array.isArray(res) ? res : (res?.logs || res?.data || []);
                          const cutoff = Date.now() - 3 * 24 * 60 * 60 * 1000;
                          setRecentUpdates(list.filter(l => new Date(l.createdAt || l.timestamp || Date.now()).getTime() >= cutoff).slice(0, 20));
                        }).catch(() => {});
                      }
                    }}
                    className={`flex-1 py-1.5 px-2 rounded text-[0.72rem] font-bold transition-colors ${
                      bellTab === 'updates' ? 'bg-indigo-600 text-white' : 'text-[#52514d] hover:bg-[#efeee9]'
                    }`}
                  >
                    Updates (3 Days)
                  </button>
                </div>
                <div className="max-h-96 overflow-y-auto p-2 space-y-1">
                  {bellTab === 'alerts' ? (
                    alerts.length === 0 ? (
                      <div className="py-8 text-center text-xs text-[#8a8882]">
                        All clear — no pending operational alerts.
                      </div>
                    ) : (
                      alerts.map((al, i) => (
                        <button
                          key={i}
                          onClick={() => {
                            if (onNavigate && al.tab) onNavigate(al.tab);
                            setBellOpen(false);
                          }}
                          className="w-full text-left px-3.5 py-2.5 rounded-md hover:bg-[#f6f6f4] transition-colors flex flex-col gap-1"
                        >
                          <span className="text-[0.84rem] font-semibold text-[#171716]">{al.title}</span>
                          <span className="text-[0.76rem] text-[#7a7872] leading-snug">{al.desc}</span>
                        </button>
                      ))
                    )
                  ) : recentUpdates.length === 0 ? (
                    <div className="py-8 text-center text-xs text-[#8a8882]">
                      No vehicle/module updates in the last 3 days.
                    </div>
                  ) : (
                    recentUpdates.map((u, idx) => (
                      <div key={u._id || idx} className="px-3.5 py-2.5 rounded-md bg-[#faf9f7] border border-[#efeee9] flex flex-col gap-0.5">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[0.75rem] font-bold text-indigo-700">{u.module || u.action || 'Update'}</span>
                          <span className="text-[0.65rem] text-[#8a8882]">{new Date(u.createdAt || u.timestamp || Date.now()).toLocaleDateString('en-IN')}</span>
                        </div>
                        <span className="text-[0.76rem] text-[#171716] leading-snug">{u.description || u.details || 'Record updated'}</span>
                      </div>
                    ))
                  )}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* User Menu */}
        <div ref={userMenuRef} className="relative pl-1.5 sm:pl-3 border-l border-[#e6e5e1]">
          <button 
            onClick={() => setUserMenuOpen(!userMenuOpen)}
            className="flex items-center gap-2.5 focus:outline-none group"
          >
            <div className="w-8 h-8 rounded-md flex items-center justify-center text-white font-semibold text-xs bg-[#171716] group-hover:bg-[#c81e1e] transition-colors">
              {initial}
            </div>
            <div className="hidden lg:flex flex-col text-left">
              <span className="text-[0.82rem] font-semibold text-[#171716] dark:text-white leading-tight">{cleanName}</span>
              <span className="text-[0.62rem] font-black uppercase tracking-wider text-red-600 dark:text-red-400">
                MASTER ADMIN
              </span>
            </div>
          </button>

          {userMenuOpen && (
            <div className="absolute top-12 right-0 w-52 bg-white dark:bg-slate-900 rounded-lg border border-[#e6e5e1] dark:border-slate-800 shadow-xl overflow-hidden z-50">
              <div className="px-3.5 py-2.5 border-b border-[#efeee9] dark:border-slate-800 bg-[#faf9f7] dark:bg-slate-800/80">
                <div className="text-[0.83rem] font-bold text-[#171716] dark:text-white truncate">{cleanName}</div>
                <div className="flex items-center gap-1.5 mt-1">
                  <span className="text-[0.62rem] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded bg-red-100 text-red-800 dark:bg-red-950 dark:text-red-300 border border-red-200 dark:border-red-900/60">
                    MASTER ADMIN
                  </span>
                </div>
              </div>

              <div className="p-1.5 border-b border-[#efeee9] dark:border-slate-800">
                <button
                  onClick={() => { setUserMenuOpen(false); if (onNavigate) onNavigate('settings'); }}
                  className="w-full flex items-center gap-2 px-2.5 py-1.5 text-[0.8rem] font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-md transition-colors"
                >
                  <Settings size={14} className="text-slate-500 dark:text-slate-400" /> Showroom Settings
                </button>
              </div>

              <div className="p-1.5">
                <button
                  onClick={() => { setUserMenuOpen(false); if (onLogout) onLogout(); }}
                  className="w-full flex items-center gap-2 px-2.5 py-1.5 text-[0.82rem] font-medium text-[#991b1b] hover:bg-[#fef2f2] dark:hover:bg-red-950/40 rounded-md transition-colors"
                >
                  <LogOut size={15} /> Sign out
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </header>
    {mobileSearchOpen && (
      <div className="md:hidden bg-white border-b border-[#e6e5e1] px-3 py-2.5 sticky top-14 z-20 shadow-xs">
        <div className="relative">
          <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#8a8882]" />
          <input
            type="text"
            placeholder="Search vehicles or clients..."
            value={searchQuery || ''}
            onChange={(e) => setSearchQuery && setSearchQuery(e.target.value)}
            className="w-full h-9 pl-8 pr-8 rounded-md bg-[#f6f6f4] border border-[#e6e5e1] text-xs text-[#171716] focus:outline-none focus:border-[#171716]"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery && setSearchQuery('')}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#8a8882]"
            >
              <X size={13} />
            </button>
          )}
        </div>
        {searchResults && (
          <div className="mt-2 max-h-56 overflow-y-auto border border-[#e6e5e1] rounded-md bg-white p-1.5">
            {searchResults.total === 0 ? (
              <div className="py-4 text-center text-xs text-[#8a8882]">No matches found.</div>
            ) : (
              <>
                {searchResults.vehicles.map(v => (
                  <div key={v.id} onClick={() => { if(onNavigate) onNavigate('inventory'); setMobileSearchOpen(false); }} className="px-2.5 py-1.5 text-xs font-medium text-[#171716] hover:bg-[#f6f6f4] rounded cursor-pointer">
                    🚗 {v.brand} {v.model}
                  </div>
                ))}
                {searchResults.customers.map(c => (
                  <div key={c.id} onClick={() => { if(onNavigate) onNavigate('customers'); setMobileSearchOpen(false); }} className="px-2.5 py-1.5 text-xs font-medium text-[#171716] hover:bg-[#f6f6f4] rounded cursor-pointer">
                    👤 {c.name}
                  </div>
                ))}
              </>
            )}
          </div>
        )}
      </div>
    )}
    </>
  );
});

export default Header;
