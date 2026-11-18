import React, { useState, useEffect, useRef, useMemo } from 'react';
import { 
  Search, Bell, Settings, LogOut, Menu, X, Hexagon
} from 'lucide-react';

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
  quotations = [],
  sales = [],
  onOpenMobileMenu
}) {
  const [bellOpen, setBellOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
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
    'stocks': 'Stocks & Inventory',
    'inventory': 'Showroom Fleet',
    'parts': 'Spare Parts Inventory',
    'customers': 'Customers Directory',
    'sales': 'Sales Orders & Invoices',
    'settings': 'Masters & Settings'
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
  const initial = currentUser?.name ? currentUser.name.charAt(0).toUpperCase() : 'U';

  return (
    <header className="h-16 px-4 lg:px-6 flex items-center justify-between bg-white border-b border-slate-200 sticky top-0 z-30 shadow-sm">
      {/* Left Area (Mobile Menu Trigger & Title) */}
      <div className="flex items-center gap-3 min-w-0">
        <button
          onClick={onOpenMobileMenu}
          className="lg:hidden flex items-center justify-center w-10 h-10 rounded-xl bg-slate-100 border border-slate-200 text-slate-600 hover:bg-slate-200 transition-colors"
          aria-label="Toggle Navigation"
        >
          <Menu size={20} />
        </button>
        <div className="min-w-0 overflow-hidden">
          <div className="text-[0.65rem] font-bold text-slate-400 uppercase tracking-wider lg:hidden">
            Maa Durga Automobile
          </div>
          <h1 className="text-lg lg:text-xl font-bold text-slate-800 leading-tight truncate">
            {getTabTitle(activeTab)}
          </h1>
        </div>
      </div>

      {/* Right Area (Controls & Profile) */}
      <div className="flex items-center gap-3 sm:gap-4 shrink-0">
        {/* Search */}
        <div ref={searchRef} className="relative hidden md:block">
          <div className="relative w-56 lg:w-72 group">
            <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 group-focus-within:text-blue-500 transition-colors" />
            <input
              type="text"
              placeholder="Search vehicles, clients..."
              value={searchQuery || ''}
              onChange={(e) => {
                if (setSearchQuery) setSearchQuery(e.target.value);
                setSearchOpen(true);
              }}
              onFocus={() => setSearchOpen(true)}
              className="w-full h-10 pl-10 pr-10 rounded-full bg-slate-100 border border-slate-200 text-sm text-slate-700 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 focus:bg-white transition-all shadow-inner"
            />
            {searchQuery && (
              <button 
                onClick={() => { if(setSearchQuery) setSearchQuery(''); setSearchOpen(false); }} 
                className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
              >
                <X size={14} />
              </button>
            )}
          </div>
          
          {/* Dropdown */}
          {searchOpen && searchResults && (
            <div className="absolute top-12 right-0 w-80 bg-white rounded-xl border border-slate-200 shadow-xl overflow-hidden z-50">
              <div className="px-4 py-2 bg-slate-50 border-b border-slate-100 flex justify-between items-center text-xs font-bold text-slate-500">
                <span>SEARCH RESULTS</span>
                <span>{searchResults.total} matches</span>
              </div>
              <div className="max-h-80 overflow-y-auto p-2">
                {searchResults.total === 0 ? (
                  <div className="py-8 text-center text-sm text-slate-500">No results found.</div>
                ) : (
                  <>
                    {searchResults.vehicles.length > 0 && (
                      <div className="mb-2">
                        <div className="px-3 py-1 text-[0.65rem] font-bold text-red-500 bg-red-50 rounded uppercase tracking-wider mb-1">Vehicles</div>
                        {searchResults.vehicles.map(v => (
                          <div key={v.id} onClick={() => { if(onNavigate) onNavigate('inventory'); setSearchOpen(false); }} className="px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-100 rounded-lg cursor-pointer">
                            {v.brand} {v.model}
                          </div>
                        ))}
                      </div>
                    )}
                    {searchResults.customers.length > 0 && (
                      <div>
                        <div className="px-3 py-1 text-[0.65rem] font-bold text-blue-500 bg-blue-50 rounded uppercase tracking-wider mb-1">Customers</div>
                        {searchResults.customers.map(c => (
                          <div key={c.id} onClick={() => { if(onNavigate) onNavigate('customers'); setSearchOpen(false); }} className="px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-100 rounded-lg cursor-pointer">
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

        <div className="flex items-center gap-2">
          {/* Settings Button (Desktop only) */}
          <button 
            onClick={() => onNavigate && onNavigate('settings')}
            className="hidden md:flex items-center justify-center w-10 h-10 rounded-full bg-slate-50 border border-slate-200 text-slate-500 hover:bg-slate-100 hover:text-slate-700 transition-colors"
          >
            <Settings size={18} />
          </button>

          {/* Notifications */}
          <div ref={bellRef} className="relative">
            <button
              onClick={() => setBellOpen(!bellOpen)}
              className="flex items-center justify-center w-10 h-10 rounded-full bg-slate-50 border border-slate-200 text-slate-500 hover:bg-slate-100 hover:text-slate-700 transition-colors relative"
            >
              <Bell size={18} />
              {alerts.length > 0 && (
                <span className="absolute -top-1 -right-1 w-5 h-5 flex items-center justify-center bg-red-500 text-white text-[0.65rem] font-bold rounded-full border-2 border-white shadow-sm">
                  {alerts.length}
                </span>
              )}
            </button>
            {/* Alert Dropdown Placeholder */}
          </div>
        </div>

        {/* User Menu */}
        <div ref={userMenuRef} className="relative pl-3 sm:pl-4 border-l border-slate-200">
          <button 
            onClick={() => setUserMenuOpen(!userMenuOpen)}
            className="flex items-center gap-2.5 focus:outline-none"
          >
            <div className={`w-10 h-10 rounded-full flex items-center justify-center text-white font-bold text-sm shadow-md ${isAdmin ? 'bg-gradient-to-br from-red-500 to-red-700' : 'bg-gradient-to-br from-blue-500 to-blue-700'}`}>
              {initial}
            </div>
            <div className="hidden lg:flex flex-col text-left">
              <span className="text-sm font-bold text-slate-800 leading-tight">{currentUser?.name || 'User'}</span>
              <span className="text-[0.65rem] font-bold text-slate-500">{isAdmin ? 'Administrator' : 'Sales Exec'}</span>
            </div>
          </button>

          {userMenuOpen && (
            <div className="absolute top-14 right-0 w-48 bg-white rounded-xl border border-slate-200 shadow-xl overflow-hidden z-50">
              <div className="p-3 border-b border-slate-100 bg-slate-50">
                <div className="text-sm font-bold text-slate-800 truncate">{currentUser?.name}</div>
                <div className="text-xs text-slate-500">{isAdmin ? 'Super Admin' : 'Sales Exec'}</div>
              </div>
              <div className="p-1">
                <button
                  onClick={() => { setUserMenuOpen(false); if (onLogout) onLogout(); }}
                  className="w-full flex items-center gap-2 px-3 py-2 text-sm font-semibold text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                >
                  <LogOut size={16} /> Sign Out
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </header>
  );
});

export default Header;
