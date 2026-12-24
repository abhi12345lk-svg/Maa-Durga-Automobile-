import React, { useState, useMemo } from 'react';
import { 
  Plus, 
  Search, 
  LayoutGrid, 
  List, 
  Gauge, 
  Fuel, 
  Zap, 
  Calendar, 
  Edit2, 
  Trash2, 
  DollarSign, 
  CalendarClock,
  Car,
  CheckCircle,
  CheckCircle2,
  Clock,
  Calculator,
  FolderOpen,
  ArrowRight,
  ShieldCheck,
  FileText,
  Upload,
  X,
  History,
  Printer,
  User
} from 'lucide-react';
import Modal from '../components/Modal';
import { api } from '../api';
import { calculateActualVehicleCost, calculateExpectedProfit } from '../utils/costingCalculator';

export default function Inventory({ 
  currentUser,
  vehicles = [], 
  onAddVehicle, 
  onEditVehicle, 
  onDeleteVehicle,
  onSellVehicle,
  onViewHistory,
  onRefreshData
}) {
  const [viewMode, setViewMode] = useState('grid'); // 'grid' | 'table' | 'costing'
  const [search, setSearch] = useState('');
  const [selectedBrand, setSelectedBrand] = useState('All');
  const [selectedStatus, setSelectedStatus] = useState('All');
  const [selectedLifecycle, setSelectedLifecycle] = useState('All');
  const [selectedFuel, setSelectedFuel] = useState('All');
  const [sortBy, setSortBy] = useState('price-desc');

  // Documents Modal State
  const [selectedVehicleForDocs, setSelectedVehicleForDocs] = useState(null);
  const [documentsList, setDocumentsList] = useState([]);
  const [docLoading, setDocLoading] = useState(false);
  const [newDocType, setNewDocType] = useState('Registration Certificate (RC)');
  const [newDocNumber, setNewDocNumber] = useState('');

  const brands = useMemo(() => {
    return ['All', ...new Set(vehicles.map(v => v.brand).filter(Boolean))];
  }, [vehicles]);

  const filteredVehicles = useMemo(() => {
    return vehicles.filter(v => {
      const matchSearch = 
        `${v.brand} ${v.model} ${v.variant || ''} ${v.registration_no || ''} ${v.vin || ''} ${v.category || ''}`
          .toLowerCase()
          .includes(search.toLowerCase());
      
      const matchBrand = selectedBrand === 'All' || v.brand === selectedBrand;
      const matchStatus = selectedStatus === 'All' || v.status === selectedStatus;
      const rawLc = v.lifecycle_stage || 'READY_FOR_SALE';
      const normLc = rawLc === 'WORKSHOP_REPAIR' ? 'UNDER_REPAIR' : rawLc;
      const matchLifecycle = selectedLifecycle === 'All' || normLc === selectedLifecycle;
      const matchFuel = selectedFuel === 'All' || v.fuel?.toLowerCase().includes(selectedFuel.toLowerCase());

      return matchSearch && matchBrand && matchStatus && matchLifecycle && matchFuel;
    }).sort((a, b) => {
      if (sortBy === 'price-desc') return Number(b.price || b.selling_price || 0) - Number(a.price || a.selling_price || 0);
      if (sortBy === 'price-asc') return Number(a.price || a.selling_price || 0) - Number(b.price || b.selling_price || 0);
      if (sortBy === 'profit-desc') {
        const pB = Number(b.expected_profit || (Number(b.price || 0) - Number(b.total_cost || 0)));
        const pA = Number(a.expected_profit || (Number(a.price || 0) - Number(a.total_cost || 0)));
        return pB - pA;
      }
      if (sortBy === 'year-desc') return Number(b.year) - Number(a.year);
      return 0;
    });
  }, [vehicles, search, selectedBrand, selectedStatus, selectedLifecycle, selectedFuel, sortBy]);

  const availableCount = vehicles.filter(v => v.status === 'Available' || v.lifecycle_stage === 'READY_FOR_SALE').length;
  const underRepairCount = vehicles.filter(v => v.lifecycle_stage === 'UNDER_REPAIR' || v.lifecycle_stage === 'WORKSHOP_REPAIR' || v.lifecycle_stage === 'INSPECTION_PENDING').length;
  const soldCount = vehicles.filter(v => v.status === 'Sold' || v.lifecycle_stage === 'SOLD').length;
  const totalValuation = vehicles.reduce((sum, v) => sum + (Number(v.price || v.selling_price || 0) * (Number(v.stock) || 1)), 0);

  const getLifecycleBadge = (stage) => {
    const normStage = stage === 'WORKSHOP_REPAIR' ? 'UNDER_REPAIR' : stage;
    switch (normStage) {
      case 'PURCHASED':
        return { label: 'Purchased (In-Transit)', bg: '#f1f5f9', color: '#475569', border: '#cbd5e1' };
      case 'INSPECTION_PENDING':
        return { label: 'Inspection Pending', bg: '#fef3c7', color: '#b45309', border: '#fde68a' };
      case 'UNDER_REPAIR':
        return { label: 'Under Workshop Repair', bg: '#fff7ed', color: '#c2410c', border: '#ffedd5' };
      case 'READY_FOR_SALE':
        return { label: 'Ready for Sale', bg: '#f0fdf4', color: '#15803d', border: '#bbf7d0' };
      case 'RESERVED':
        return { label: 'Reserved', bg: '#fefce8', color: '#a16207', border: '#fef08a' };
      case 'SOLD':
        return { label: 'Sold & Delivered', bg: '#f8fafc', color: '#64748b', border: '#e2e8f0' };
      default:
        return { label: stage || 'Ready for Sale', bg: '#f0fdf4', color: '#15803d', border: '#bbf7d0' };
    }
  };

  const handleQuickStatusChange = async (vehicleId, newStage) => {
    try {
      await api.updateVehicleStatus(vehicleId, newStage);
      if (onRefreshData) onRefreshData();
    } catch (err) {
      console.error('Failed to update vehicle stage:', err);
    }
  };

  const handleOpenDocuments = async (vehicle) => {
    setSelectedVehicleForDocs(vehicle);
    setDocLoading(true);
    try {
      const docs = await api.getVehicleDocuments(vehicle.id);
      setDocumentsList(docs || []);
    } catch {
      setDocumentsList([]);
    } finally {
      setDocLoading(false);
    }
  };

  const handleAddDocument = async (e) => {
    e.preventDefault();
    if (!selectedVehicleForDocs) return;
    try {
      await api.uploadVehicleDocument({
        vehicle_id: selectedVehicleForDocs.id,
        registrationNumber: selectedVehicleForDocs.registration_no || selectedVehicleForDocs.registrationNumber || '',
        document_type: newDocType,
        document_number: newDocNumber || `DOC-${Date.now().toString().slice(-6)}`,
        status: 'Verified',
        issue_date: new Date().toISOString().split('T')[0],
        document_url: 'https://images.unsplash.com/photo-1554224155-8d04cb21cd6c?auto=format&fit=crop&w=400&q=80'
      });
      const updated = await api.getVehicleDocuments(selectedVehicleForDocs.id);
      setDocumentsList(updated || []);
      setNewDocNumber('');
    } catch (err) {
      console.error('Failed to upload document:', err);
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
      {/* Top Inventory Summary Strip */}
      <div className="responsive-kpi-grid">
        <div className="bg-white dark:bg-slate-900 p-4 md:p-5 rounded-xl md:rounded-2xl shadow-xs border border-slate-200 dark:border-slate-800 w-full overflow-hidden flex items-center gap-4">
          <div className="w-12 h-12 rounded-xl bg-blue-50 dark:bg-blue-950/60 border border-blue-200 dark:border-blue-900/40 flex items-center justify-center text-blue-600 dark:text-blue-400 shrink-0">
            <Car size={22} />
          </div>
          <div>
            <div className="text-[0.72rem] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">Total Fleet Units</div>
            <div className="text-3xl font-black text-blue-600 dark:text-blue-400 num-tabular tracking-tight mt-0.5">{vehicles.length}</div>
            <div className="text-xs font-semibold text-slate-600 dark:text-slate-300 mt-0.5">Showroom Registered Fleet</div>
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 p-4 md:p-5 rounded-xl md:rounded-2xl shadow-xs border border-slate-200 dark:border-slate-800 w-full overflow-hidden flex items-center gap-4">
          <div className="w-12 h-12 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-900/40 flex items-center justify-center text-emerald-600 dark:text-emerald-400 shrink-0">
            <CheckCircle size={22} />
          </div>
          <div>
            <div className="text-[0.72rem] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">Ready for Sale</div>
            <div className="text-3xl font-black text-emerald-600 dark:text-emerald-400 num-tabular tracking-tight mt-0.5">{availableCount}</div>
            <div className="text-xs font-semibold text-slate-600 dark:text-slate-300 mt-0.5">On Showroom Floor</div>
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 p-4 md:p-5 rounded-xl md:rounded-2xl shadow-xs border border-slate-200 dark:border-slate-800 w-full overflow-hidden flex items-center gap-4">
          <div className="w-12 h-12 rounded-xl bg-amber-50 dark:bg-amber-950/60 border border-amber-200 dark:border-amber-900/40 flex items-center justify-center text-amber-600 dark:text-amber-400 shrink-0">
            <Clock size={22} />
          </div>
          <div>
            <div className="text-[0.72rem] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">Workshop / Inspection</div>
            <div className="text-3xl font-black text-amber-600 dark:text-amber-400 num-tabular tracking-tight mt-0.5">{underRepairCount}</div>
            <div className="text-xs font-semibold text-slate-600 dark:text-slate-300 mt-0.5">Active Job Cards & Spares</div>
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 p-4 md:p-5 rounded-xl md:rounded-2xl shadow-xs border border-slate-200 dark:border-slate-800 w-full overflow-hidden flex items-center gap-4">
          <div className="w-12 h-12 rounded-xl bg-purple-50 dark:bg-purple-950/60 border border-purple-200 dark:border-purple-900/40 flex items-center justify-center text-purple-600 dark:text-purple-400 shrink-0">
            <DollarSign size={22} />
          </div>
          <div>
            <div className="text-[0.72rem] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">Inventory Valuation</div>
            <div className="text-3xl font-black text-purple-600 dark:text-purple-400 num-tabular tracking-tight mt-0.5">₹{(totalValuation / 100000).toFixed(1)}L</div>
            <div className="text-xs font-semibold text-slate-600 dark:text-slate-300 mt-0.5">Live Portfolio Capital</div>
          </div>
        </div>
      </div>

      {/* Filter and Control Bar */}
      <div className="bg-white p-4 md:p-6 rounded-xl md:rounded-2xl shadow-sm border border-slate-200 w-full overflow-hidden" style={{ padding: '16px 20px' }}>
        <div style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: '12px'
        }}>
          {/* Left search & filters */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap', flex: 1 }}>
            {/* Search */}
            <div style={{ position: 'relative', flex: '1 1 180px', minWidth: '160px' }}>
              <Search size={15} color="#94a3b8" style={{ position: 'absolute', left: '10px', top: '50%', transform: 'translateY(-50%)' }} />
              <input
                type="text"
                placeholder="Search car, Reg No, VIN, variant..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="form-input"
                style={{ paddingLeft: '32px', height: '36px', fontSize: '0.85rem' }}
              />
            </div>

            {/* Brand Dropdown */}
            <select 
              value={selectedBrand} 
              onChange={(e) => setSelectedBrand(e.target.value)}
              className="form-select"
              style={{ flex: '1 1 120px', minWidth: '110px', height: '36px', fontSize: '0.85rem' }}
            >
              {brands.map(b => (
                <option key={b} value={b}>{b === 'All' ? 'All Brands' : b}</option>
              ))}
            </select>

            {/* Lifecycle Stage Filter */}
            <select 
              value={selectedLifecycle} 
              onChange={(e) => setSelectedLifecycle(e.target.value)}
              className="form-select"
              style={{ flex: '1 1 140px', minWidth: '130px', height: '36px', fontSize: '0.85rem' }}
            >
              <option value="All">All Lifecycles</option>
              <option value="PURCHASED">Purchased (In-Transit)</option>
              <option value="INSPECTION_PENDING">Inspection Pending</option>
              <option value="UNDER_REPAIR">Under Repair</option>
              <option value="READY_FOR_SALE">Ready for Sale</option>
              <option value="RESERVED">Reserved</option>
              <option value="SOLD">Sold</option>
            </select>

            {/* Sort Dropdown */}
            <select 
              value={sortBy} 
              onChange={(e) => setSortBy(e.target.value)}
              className="form-select"
              style={{ flex: '1 1 140px', minWidth: '120px', height: '36px', fontSize: '0.85rem' }}
            >
              <option value="price-desc">Price: High to Low</option>
              <option value="price-asc">Price: Low to High</option>
              <option value="profit-desc">Highest Expected Profit</option>
              <option value="year-desc">Newest Model Year</option>
            </select>
          </div>

          {/* Right Buttons: Grid/Table/Costing toggle & Add Vehicle */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap', flex: '1 1 auto', justifyContent: 'flex-start' }}>
            <div className="flex bg-slate-100 dark:bg-slate-800 p-1 rounded-lg border border-slate-200 dark:border-slate-700">
              <button
                onClick={() => setViewMode('grid')}
                className={`p-1.5 rounded-md transition-all ${
                  viewMode === 'grid'
                    ? 'bg-white dark:bg-slate-700 text-blue-600 dark:text-blue-400 shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
                title="Card View"
              >
                <LayoutGrid size={16} />
              </button>
              <button
                onClick={() => setViewMode('table')}
                className={`p-1.5 rounded-md transition-all ${
                  viewMode === 'table'
                    ? 'bg-white dark:bg-slate-700 text-blue-600 dark:text-blue-400 shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
                title="Table View"
              >
                <List size={16} />
              </button>
              <button
                onClick={() => setViewMode('costing')}
                className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-bold transition-all ${
                  viewMode === 'costing'
                    ? 'bg-white dark:bg-slate-700 text-blue-600 dark:text-blue-400 shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
                title="Unified Costing Engine View"
              >
                <Calculator size={15} />
                <span>Costing</span>
              </button>
            </div>

            <button onClick={onAddVehicle} className="flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-blue-600 text-white font-bold text-sm shadow-md hover:bg-blue-700 w-full sm:w-auto transition-all" style={{ height: '36px', fontSize: '0.85rem' }}>
              <Plus size={15} />
              <span>Inward Vehicle</span>
            </button>
          </div>
        </div>
      </div>

      {/* SECTION BANNER: Fleet Stock & Inventory Volume */}
      <div className="flex items-center justify-between px-4 py-3 bg-blue-50/70 dark:bg-blue-950/40 border border-blue-200/70 dark:border-blue-900/40 rounded-xl shadow-2xs">
        <div className="flex items-center gap-2.5">
          <span className="w-2.5 h-2.5 rounded-full bg-[#1d4ed8]"></span>
          <h2 className="text-[0.82rem] font-bold text-blue-950 dark:text-blue-200 uppercase tracking-wider">
            1. Fleet Stock &amp; Inventory Volume
          </h2>
          <span className="text-xs font-semibold px-2 py-0.5 rounded-md bg-blue-100/80 dark:bg-blue-900/60 text-blue-800 dark:text-blue-300">
            {filteredVehicles.length} of {vehicles.length} Units
          </span>
        </div>
        <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
          Live Showroom Inventory
        </div>
      </div>

      {/* Grid, Table, or Costing View */}
      {filteredVehicles.length === 0 ? (
        <div className="bg-white p-4 md:p-6 rounded-xl md:rounded-2xl shadow-sm border border-slate-200 w-full overflow-hidden" style={{ padding: '50px 20px', textAlign: 'center', color: '#64748b' }}>
          <div style={{ fontSize: '1rem', fontWeight: 600, color: '#0f172a', marginBottom: '4px' }}>
            No Vehicles Found
          </div>
          <p style={{ fontSize: '0.82rem' }}>
            Try adjusting your search terms or lifecycle filters.
          </p>
        </div>
      ) : viewMode === 'grid' ? (
        /* GRID CARD VIEW — Spacious, Clean & Balanced Automobile Cards */
        <div className="responsive-card-grid">
          {filteredVehicles.map(vehicle => {
            const stage = vehicle.lifecycle_stage || (vehicle.status === 'Sold' ? 'SOLD' : (vehicle.status === 'Under Repair' ? 'UNDER_REPAIR' : 'READY_FOR_SALE'));
            const badge = getLifecycleBadge(stage);
            const totalCost = Number(vehicle.totalCost ?? vehicle.total_cost ?? vehicle.purchaseCost ?? vehicle.purchase_price ?? 0);
            const sellingPrice = Number(vehicle.sellingPrice ?? vehicle.price ?? vehicle.selling_price ?? 0);
            const profit = (sellingPrice > 0 && totalCost > 0) ? (sellingPrice - totalCost) : Number(vehicle.expected_profit ?? (sellingPrice - totalCost));
            const isBike = /pulsar|splendor|shine|activa|platina|jupiter|apache|bullet|royal enfield|ktm|dio|access|motorcycle|bike/i.test(`${vehicle.brand || ''} ${vehicle.model || ''}`);
            const defaultImg = isBike
              ? 'https://images.unsplash.com/photo-1558981403-c5f9899a28bc?auto=format&fit=crop&w=800&q=80'
              : 'https://images.unsplash.com/photo-1503376780353-7e6692767b70?auto=format&fit=crop&w=800&q=80';
            const vehicleImg = vehicle.image_url || vehicle.image || (Array.isArray(vehicle.images) && vehicle.images[0]) || defaultImg;
            const partyName = vehicle.sellerName || vehicle.seller_name || (vehicle.notes?.match(/Purchased from (.*?)\./i)?.[1]) || (vehicle.notes?.match(/Acquired from (.*?) via/i)?.[1]) || (vehicle.ownerCount ? `${vehicle.ownerCount}st Owner` : `${vehicle.owner_count || 1}st Owner`);

            return (
              <div 
                key={vehicle.id} 
                className="settings-card panel-card rounded-2xl shadow-xs hover:shadow-md transition-all duration-200 border flex flex-col overflow-hidden"
              >
                {/* Vehicle Photograph & Badges Header */}
                <div className="relative h-48 sm:h-52 w-full bg-slate-100 dark:bg-slate-800 overflow-hidden shrink-0">
                  <img
                    src={vehicleImg}
                    alt={`${vehicle.brand || ''} ${vehicle.model || ''}`}
                    className="w-full h-full object-cover transition-transform duration-300 hover:scale-105"
                  />

                  {/* Clean Registration Number Plate */}
                  <div className="absolute top-3.5 left-3.5">
                    <span className="vehicle-plate-badge shadow-sm text-xs font-mono font-bold tracking-wider px-2.5 py-1">
                      {vehicle.registration_no || vehicle.vin?.slice(0, 10) || 'REG-PENDING'}
                    </span>
                  </div>

                  {/* Lifecycle Status Pill */}
                  <div className="absolute top-3.5 right-3.5">
                    <span 
                      className="text-xs font-bold px-3 py-1 rounded-full shadow-sm backdrop-blur-xs"
                      style={{
                        background: badge.bg,
                        color: badge.color,
                        border: `1px solid ${badge.border}`
                      }}
                    >
                      {badge.label}
                    </span>
                  </div>
                </div>

                {/* Card Details Body with Generous Spacing */}
                <div className="p-5 sm:p-6 flex flex-col flex-1 gap-4">
                  
                  {/* Vehicle Name & Price Block */}
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0 flex-1">
                      <span className="text-xs font-semibold text-slate-500 dark:text-slate-400 block truncate">
                        {vehicle.brand && vehicle.brand.toLowerCase() !== vehicle.model.toLowerCase() ? `${vehicle.brand} • ` : ''}{vehicle.year} {vehicle.variant ? `• ${vehicle.variant}` : ''}
                      </span>
                      <h3 className="text-xl font-bold text-slate-900 dark:text-white mt-1 truncate">
                        {vehicle.model}
                      </h3>
                      {stage === 'SOLD' && (vehicle.buyerName || vehicle.buyer_name) ? (
                        <div className="mt-1 flex items-center gap-1 text-xs text-blue-700 dark:text-blue-400 font-bold truncate">
                          <CheckCircle2 size={12} className="shrink-0 text-emerald-600" />
                          <span className="truncate">Sold to: <strong className="font-extrabold">{vehicle.buyerName || vehicle.buyer_name}</strong></span>
                        </div>
                      ) : partyName && !partyName.includes('Owner') ? (
                        <div className="mt-1 flex items-center gap-1 text-xs text-emerald-700 dark:text-emerald-400 font-semibold truncate" title={`Seller: ${partyName}`}>
                          <User size={12} className="shrink-0" />
                          <span className="truncate">Party: <strong className="font-bold">{partyName}</strong></span>
                        </div>
                      ) : null}
                    </div>
                    <div className="text-right shrink-0">
                      <div className="text-xl sm:text-2xl font-black text-blue-600 dark:text-blue-400 num-tabular tracking-tight">
                        ₹{sellingPrice.toLocaleString('en-IN')}
                      </div>
                      {profit > 0 ? (
                        <div className="inline-flex items-center gap-1 px-2.5 py-0.5 mt-1 rounded-md text-xs font-bold text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800/60 num-tabular">
                          Profit: +₹{profit.toLocaleString('en-IN')}
                        </div>
                      ) : profit < 0 ? (
                        <div className="inline-flex items-center gap-1 px-2.5 py-0.5 mt-1 rounded-md text-xs font-bold text-rose-700 dark:text-rose-300 bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-800/60 num-tabular" title="Selling price is below landed cost!">
                          Loss: -₹{Math.abs(profit).toLocaleString('en-IN')}
                        </div>
                      ) : null}
                    </div>
                  </div>

                  {/* Key Specifications Chips — Spacious 2-Column Grid */}
                  <div className="settings-inner-box grid grid-cols-2 gap-2.5 p-3 rounded-xl text-xs">
                    <div className="flex items-center gap-2">
                      <div className="w-6 h-6 rounded-md bg-blue-50 dark:bg-blue-950/50 flex items-center justify-center text-blue-600 dark:text-blue-400 shrink-0">
                        <Gauge size={13} />
                      </div>
                      <span className="font-semibold text-slate-700 dark:text-slate-200 num-tabular">
                        {Number(vehicle.odometer_km || vehicle.mileage || 0).toLocaleString('en-IN')} KM
                      </span>
                    </div>

                    <div className="flex items-center gap-2">
                      <div className="w-6 h-6 rounded-md bg-amber-50 dark:bg-amber-950/50 flex items-center justify-center text-amber-600 dark:text-amber-400 shrink-0">
                        <Fuel size={13} />
                      </div>
                      <span className="font-semibold text-slate-700 dark:text-slate-200">{vehicle.fuel}</span>
                    </div>

                    <div className="flex items-center gap-2 col-span-2 text-[11px] text-slate-500 dark:text-slate-400">
                      <span>Bought: <strong className="text-slate-700 dark:text-slate-200">{new Date(vehicle.purchaseDate || vehicle.purchase_date || vehicle.createdAt || Date.now()).toLocaleDateString('en-IN')}</strong></span>
                    </div>

                    <div className="flex items-center gap-2 min-w-0" title={`Party/Owner: ${partyName}`}>
                      <div className="w-6 h-6 rounded-md bg-emerald-50 dark:bg-emerald-950/50 flex items-center justify-center text-emerald-600 dark:text-emerald-400 shrink-0">
                        <User size={13} />
                      </div>
                      <span className="font-semibold text-slate-700 dark:text-slate-200 truncate">
                        {partyName}
                      </span>
                    </div>

                    <div className="flex items-center gap-2">
                      <div className="w-6 h-6 rounded-md bg-purple-50 dark:bg-purple-950/50 flex items-center justify-center text-purple-600 dark:text-purple-400 shrink-0">
                        <Calculator size={13} />
                      </div>
                      <span className="font-semibold text-slate-700 dark:text-slate-200 num-tabular">
                        Landed: {totalCost >= 100000 ? `₹${(totalCost / 100000).toFixed(1)}L` : `₹${totalCost.toLocaleString('en-IN')}`}
                        {Number(vehicle.warrantyCost || 0) > 0 ? ' · warranty' : ''}
                      </span>
                    </div>
                  </div>

                  {/* Quick Lifecycle Stage Transition */}
                  <div className="flex items-center gap-2.5">
                    <span className="text-xs font-bold text-slate-600 dark:text-slate-300 uppercase tracking-wide shrink-0">Stage:</span>
                    <select
                      className="form-select flex-1 rounded-xl text-xs font-semibold px-3 py-1.5 h-9"
                      value={stage}
                      onChange={(e) => handleQuickStatusChange(vehicle.id, e.target.value)}
                    >
                      <option value="PURCHASED">PURCHASED (In-Transit)</option>
                      <option value="INSPECTION_PENDING">INSPECTION PENDING</option>
                      <option value="UNDER_REPAIR">UNDER REPAIR</option>
                      <option value="READY_FOR_SALE">READY FOR SALE</option>
                      <option value="RESERVED">RESERVED</option>
                      <option value="SOLD">SOLD</option>
                    </select>
                  </div>

                  {/* Actions Footer with Generous Gaps */}
                  <div className="pt-4 mt-auto border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2">
                      <button 
                        onClick={() => onEditVehicle(vehicle)} 
                        className="w-9 h-9 rounded-xl flex items-center justify-center bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 transition-colors shadow-2xs"
                        title="Edit Vehicle & Costing"
                      >
                        <Edit2 size={14} />
                      </button>
                      <button 
                        onClick={() => handleOpenDocuments(vehicle)} 
                        className="w-9 h-9 rounded-xl flex items-center justify-center bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 transition-colors shadow-2xs"
                        title="Vehicle Documents"
                      >
                        <FolderOpen size={14} />
                      </button>
                      <button 
                        onClick={() => onViewHistory && onViewHistory(vehicle)} 
                        className="w-9 h-9 rounded-xl flex items-center justify-center bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 transition-colors shadow-2xs"
                        title="Vehicle History & Lifecycle"
                      >
                        <History size={14} />
                      </button>
                      {currentUser?.role === 'ADMIN' && (
                        <button 
                          onClick={() => onDeleteVehicle(vehicle.id)} 
                          className="w-9 h-9 rounded-xl flex items-center justify-center bg-rose-50 hover:bg-rose-100 dark:bg-rose-950/40 dark:hover:bg-rose-900/40 text-rose-600 dark:text-rose-400 border border-rose-200 dark:border-rose-900/50 transition-colors shadow-2xs"
                          title="Delete Vehicle"
                        >
                          <Trash2 size={14} />
                        </button>
                      )}
                    </div>

                    <div>
                      {stage !== 'SOLD' ? (
                        <button 
                          onClick={() => onSellVehicle(vehicle)} 
                          className="px-4 py-2 bg-red-600 hover:bg-red-700 text-white text-xs font-bold rounded-xl flex items-center gap-1.5 shadow-sm hover:shadow transition-all"
                        >
                          <DollarSign size={14} />
                          <span>Sell Vehicle</span>
                        </button>
                      ) : (
                        <div className="text-right">
                          <span className="px-3 py-1.5 bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 text-xs font-bold rounded-xl inline-flex items-center gap-1 border border-slate-200 dark:border-slate-700">
                            <CheckCircle2 size={13} className="text-emerald-600" />
                            <span>Deal Closed</span>
                          </span>
                          {(vehicle.buyerName || vehicle.soldTo || vehicle.saleDate || vehicle.soldDate) && (
                            <div className="text-[11px] font-semibold text-slate-600 dark:text-slate-400 mt-1">
                              {vehicle.buyerName || vehicle.soldTo ? `Sold to: ${vehicle.buyerName || vehicle.soldTo}` : 'Sold'}
                              {(vehicle.saleDate || vehicle.soldDate) ? ` · ${new Date(vehicle.saleDate || vehicle.soldDate).toLocaleDateString('en-IN')}` : ''}
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  </div>

                </div>
              </div>
            );
          })}
        </div>
      ) : viewMode === 'table' ? (
        /* STANDARD TABLE VIEW */
        <div className="bg-white p-4 md:p-6 rounded-xl md:rounded-2xl shadow-sm border border-slate-200 w-full overflow-hidden" style={{ padding: '0', overflowX: 'auto', maxWidth: '100%' }}>
          <div className="w-full overflow-x-auto bg-white rounded-xl" style={{ border: 'none' }}>
            <table className="w-full text-left border-collapse whitespace-nowrap min-w-[600px]">
              <thead>
                <tr>
                  <th>Vehicle & Reg No</th>
                  <th>Variant & Year</th>
                  <th>Odometer & Fuel</th>
                  <th>Landed Cost</th>
                  <th>Selling Price</th>
                  <th>Expected Profit</th>
                  <th>Lifecycle Stage</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredVehicles.map(vehicle => {
                  const stage = vehicle.lifecycle_stage || (vehicle.status === 'Sold' ? 'SOLD' : (vehicle.status === 'Under Repair' ? 'UNDER_REPAIR' : 'READY_FOR_SALE'));
                  const badge = getLifecycleBadge(stage);
                  const totalCost = Number(vehicle.totalCost ?? vehicle.total_cost ?? vehicle.purchaseCost ?? vehicle.purchase_price ?? 0);
                  const sellingPrice = Number(vehicle.sellingPrice ?? vehicle.price ?? vehicle.selling_price ?? 0);
                  const profit = (sellingPrice > 0 && totalCost > 0) ? (sellingPrice - totalCost) : Number(vehicle.expected_profit ?? (sellingPrice - totalCost));

                  const isBike = /pulsar|splendor|shine|activa|platina|jupiter|apache|bullet|royal enfield|ktm|dio|access|motorcycle|bike/i.test(`${vehicle.brand || ''} ${vehicle.model || ''}`);
                  const defaultImg = isBike
                    ? 'https://images.unsplash.com/photo-1558981403-c5f9899a28bc?auto=format&fit=crop&w=800&q=80'
                    : 'https://images.unsplash.com/photo-1503376780353-7e6692767b70?auto=format&fit=crop&w=800&q=80';
                  const vehicleImg = vehicle.image_url || vehicle.image || (Array.isArray(vehicle.images) && vehicle.images[0]) || defaultImg;
                  const partyName = vehicle.sellerName || vehicle.seller_name || (vehicle.notes?.match(/Purchased from (.*?)\./i)?.[1]) || (vehicle.notes?.match(/Acquired from (.*?) via/i)?.[1]) || (vehicle.ownerCount ? `${vehicle.ownerCount}st Owner` : `${vehicle.owner_count || 1}st Owner`);

                  return (
                    <tr key={vehicle.id}>
                      <td>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                          <img
                            src={vehicleImg}
                            alt={vehicle.model}
                            style={{ width: '48px', height: '34px', borderRadius: '4px', objectFit: 'cover' }}
                          />
                          <div>
                            <div className="font-bold text-slate-900 dark:text-white">
                              {vehicle.brand && vehicle.brand !== vehicle.model ? `${vehicle.brand} ` : ''}{vehicle.model}
                            </div>
                            <div className="mt-0.5">
                              <span className="vehicle-plate-badge text-[0.68rem] px-2 py-0.5">
                                {vehicle.registration_no || vehicle.vin}
                              </span>
                            </div>
                          </div>
                        </div>
                      </td>
                      <td>
                        <div className="font-semibold text-slate-800 dark:text-slate-200">{vehicle.variant || vehicle.category}</div>
                        <div className="text-xs text-slate-500 dark:text-slate-400">Year: {vehicle.year}</div>
                      </td>
                      <td>
                        <div className="font-semibold text-slate-900 dark:text-white num-tabular">
                          {Number(vehicle.odometer_km || vehicle.mileage || 0).toLocaleString('en-IN')} KM
                        </div>
                        <div className="text-xs text-slate-500 dark:text-slate-400 truncate max-w-[140px]" title={`Party: ${partyName}`}>
                          {vehicle.fuel} • Party: <strong className="text-emerald-700 dark:text-emerald-400">{partyName}</strong>
                        </div>
                      </td>
                      <td className="font-bold text-rose-600 dark:text-rose-400 num-tabular">
                        ₹{totalCost.toLocaleString('en-IN')}
                      </td>
                      <td className="font-black text-blue-600 dark:text-blue-400 num-tabular">
                        ₹{sellingPrice.toLocaleString('en-IN')}
                      </td>
                      <td className="font-black text-emerald-600 dark:text-emerald-400 num-tabular">
                        +₹{profit.toLocaleString('en-IN')}
                      </td>
                      <td>
                        <span style={{
                          fontSize: '0.72rem',
                          fontWeight: 700,
                          padding: '3px 8px',
                          borderRadius: '4px',
                          background: badge.bg,
                          color: badge.color,
                          border: `1px solid ${badge.border}`
                        }}>
                          {badge.label}
                        </span>
                      </td>
                      <td>
                        <div style={{ display: 'flex', gap: '5px' }}>
                          <button onClick={() => onEditVehicle(vehicle)} className="btn btn-secondary btn-icon" style={{ width: '28px', height: '28px' }} title="Edit">
                            <Edit2 size={12} />
                          </button>
                          <button onClick={() => handleOpenDocuments(vehicle)} className="btn btn-secondary btn-icon" style={{ width: '28px', height: '28px' }} title="Docs">
                            <FolderOpen size={12} />
                          </button>
                          <button onClick={() => onViewHistory && onViewHistory(vehicle)} className="btn btn-secondary btn-icon" style={{ width: '28px', height: '28px' }} title="History">
                            <History size={12} />
                          </button>
                          {currentUser?.role === 'ADMIN' && (
                            <button onClick={() => onDeleteVehicle(vehicle.id)} className="btn btn-danger btn-icon" style={{ width: '28px', height: '28px' }} title="Delete">
                              <Trash2 size={12} />
                            </button>
                          )}
                          {stage !== 'SOLD' && (
                            <button onClick={() => onSellVehicle(vehicle)} className="btn btn-primary btn-sm" style={{ padding: '3px 8px' }}>
                              Sell
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        /* UNIFIED VEHICLE COSTING LEDGER VIEW */
        <div className="bg-white dark:bg-slate-900 p-0 rounded-xl md:rounded-2xl shadow-sm border border-slate-200 dark:border-slate-800 w-full overflow-hidden">
          <div className="p-4 md:px-5 bg-slate-50 dark:bg-slate-800/80 border-b border-slate-200 dark:border-slate-700 flex justify-between items-center flex-wrap gap-3">
            <div>
              <h3 className="text-base font-bold text-slate-900 dark:text-white">Unified Vehicle Costing Ledger</h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Actual Cost = Purchase Cost + Refurbishment + Parts + Labour + RTO/Docs + Other. Expected Profit = Selling Price - Actual Cost.
              </p>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
              <span className="text-xs font-bold text-blue-700 dark:text-blue-300 bg-blue-50 dark:bg-blue-950/60 px-2.5 py-1 rounded-md border border-blue-200 dark:border-blue-900/40">
                Formula-Compliant Reusable Ledger
              </span>
              <button onClick={() => window.print()} className="btn btn-secondary btn-sm" style={{ display: 'flex', alignItems: 'center', gap: '6px', height: '28px' }}>
                <Printer size={13} />
                <span>Print Ledger</span>
              </button>
            </div>
          </div>

          <div className="w-full overflow-x-auto bg-white dark:bg-slate-900 rounded-xl" style={{ border: 'none' }}>
            <table className="w-full text-left border-collapse whitespace-nowrap min-w-[600px]">
              <thead>
                <tr>
                  <th>Vehicle & Reg No</th>
                  <th>Purchase Cost</th>
                  <th>Refurbishment</th>
                  <th>Spare Parts</th>
                  <th>Labour Charge</th>
                  <th>RTO & Other</th>
                  <th>Total Landed Cost</th>
                  <th>Selling Price</th>
                  <th>Margin / Profit</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {filteredVehicles.map(v => {
                  const purchase = Number(v.purchaseCost ?? v.purchase_price ?? 0);
                  const repair = Number(v.repairCost ?? v.refurbishment_cost ?? 0);
                  const partsCost = Number(v.partsCost ?? v.parts_cost ?? 0);
                  const labourCost = Number(v.labourCost ?? v.labour_cost ?? 0);
                  const rtoOther = Number(v.rtoCost ?? v.rto_cost ?? 0) + Number(v.otherCost ?? v.other_cost ?? 0);
                  const warrantyCost = Number(v.warrantyCost || 0);
                  const storedLanded = v.totalCost ?? v.total_cost;
                  const totalLanded = storedLanded != null
                    ? Number(storedLanded)
                    : purchase + repair + partsCost + labourCost + rtoOther + warrantyCost;
                  const selling = Number(v.sellingPrice ?? v.price ?? v.selling_price ?? 0);
                  const profit = Number(v.expected_profit !== undefined && v.expected_profit !== null ? v.expected_profit : (selling - totalLanded));
                  const marginPct = totalLanded > 0 ? Math.round((profit / totalLanded) * 100) : 0;

                  return (
                    <tr key={v.id}>
                      <td>
                        <div className="font-bold text-slate-900 dark:text-white">
                          {v.brand} {v.model} ({v.year})
                        </div>
                        <div className="mt-0.5">
                          <span className="vehicle-plate-badge text-[0.68rem] px-2 py-0.5">
                            {v.registration_no || v.vin}
                          </span>
                        </div>
                      </td>
                      <td className="font-semibold text-slate-900 dark:text-white num-tabular">₹{purchase.toLocaleString('en-IN')}</td>
                      <td className="font-semibold text-slate-600 dark:text-slate-300 num-tabular">₹{repair.toLocaleString('en-IN')}</td>
                      <td className="font-semibold text-slate-600 dark:text-slate-300 num-tabular">₹{partsCost.toLocaleString('en-IN')}</td>
                      <td className="font-semibold text-slate-600 dark:text-slate-300 num-tabular">₹{labourCost.toLocaleString('en-IN')}</td>
                      <td className="font-semibold text-slate-600 dark:text-slate-300 num-tabular">₹{rtoOther.toLocaleString('en-IN')}</td>
                      <td className="font-black text-rose-600 dark:text-rose-400 num-tabular">
                        ₹{totalLanded.toLocaleString('en-IN')}
                        {warrantyCost > 0 && (
                          <div className="text-[0.65rem] font-semibold text-amber-700">warranty ₹{warrantyCost.toLocaleString('en-IN')}</div>
                        )}
                      </td>
                      <td className="font-black text-blue-600 dark:text-blue-400 num-tabular">
                        ₹{selling.toLocaleString('en-IN')}
                      </td>
                      <td>
                        <div className={`font-black num-tabular ${profit >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'}`}>
                          +₹{profit.toLocaleString('en-IN')}
                        </div>
                        <div className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                          Margin: {marginPct}%
                        </div>
                      </td>
                      <td>
                        <button
                          onClick={() => onEditVehicle(v)}
                          className="btn btn-secondary btn-sm"
                          style={{ fontSize: '0.75rem', padding: '4px 8px' }}
                        >
                          Edit Costing
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Vehicle Documents Drawer/Modal */}
      {selectedVehicleForDocs && (
        <Modal
          isOpen={Boolean(selectedVehicleForDocs)}
          onClose={() => setSelectedVehicleForDocs(null)}
          title={`Vehicle Documents — ${selectedVehicleForDocs.brand} ${selectedVehicleForDocs.model}`}
          subtitle={`Reg No: ${selectedVehicleForDocs.registration_no || selectedVehicleForDocs.vin} | VIN: ${selectedVehicleForDocs.vin}`}
          maxWidth="700px"
        >
          <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
            {/* Upload New Document Form */}
            <form onSubmit={handleAddDocument} className="bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/80 rounded-xl p-3.5 grid grid-cols-1 sm:grid-cols-[1.2fr_1fr_auto] gap-2.5 items-end">
              <div>
                <label className="form-label" style={{ fontSize: '0.75rem' }}>Document Type</label>
                <select
                  className="form-select"
                  value={newDocType}
                  onChange={(e) => setNewDocType(e.target.value)}
                  style={{ height: '34px', fontSize: '0.8rem' }}
                >
                  <option value="Registration Certificate (RC)">Registration Certificate (RC Smart Card)</option>
                  <option value="Insurance Policy">Comprehensive Insurance Policy</option>
                  <option value="Pollution Certificate (PUC)">Pollution Under Control (PUC)</option>
                  <option value="Form 29 / 30 RTO Transfer">Form 29 / 30 RTO Transfer Set</option>
                  <option value="PDI Inspection Certificate">PDI 150-Point Inspection Report</option>
                  <option value="NOC from Financier">Financier NOC / Release Letter</option>
                </select>
              </div>

              <div>
                <label className="form-label" style={{ fontSize: '0.75rem' }}>Document / Policy Ref No</label>
                <input
                  type="text"
                  placeholder="e.g. POL-8821034"
                  className="form-input"
                  value={newDocNumber}
                  onChange={(e) => setNewDocNumber(e.target.value)}
                  style={{ height: '34px', fontSize: '0.8rem' }}
                />
              </div>

              <button type="submit" className="flex items-center justify-center gap-2 px-4 py-2 rounded-xl bg-blue-600 text-white font-bold text-sm shadow-md hover:bg-blue-700 w-full sm:w-auto transition-all" style={{ height: '34px', fontSize: '0.8rem' }}>
                <Upload size={14} />
                <span>Upload</span>
              </button>
            </form>

            {/* Existing Documents List */}
            {docLoading ? (
              <div style={{ textAlign: 'center', padding: '20px', color: '#64748b' }}>Loading documents...</div>
            ) : documentsList.length === 0 ? (
              <div className="text-center p-6 text-slate-500 dark:text-slate-400 bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/80 rounded-xl text-sm font-medium">
                No compliance documents uploaded for this vehicle yet. Upload RC, Insurance, or Form 29/30 above.
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                {documentsList.map(doc => (
                  <div key={doc.id} className="flex justify-between items-center p-3 rounded-lg bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700">
                    <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                      <FileText size={18} className="text-blue-600 dark:text-blue-400" />
                      <div>
                        <div className="font-bold text-sm text-slate-900 dark:text-white">{doc.document_type}</div>
                        <div className="text-xs text-slate-500 dark:text-slate-400 font-mono">Ref: {doc.document_number}</div>
                      </div>
                    </div>
                    <span className="text-xs font-bold text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-900/40 px-2.5 py-1 rounded-md">
                      {doc.status || 'Verified'}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </Modal>
      )}
    </div>
  );
}
