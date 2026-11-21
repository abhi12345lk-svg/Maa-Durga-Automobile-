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
  Clock,
  Calculator,
  FolderOpen,
  ArrowRight,
  ShieldCheck,
  FileText,
  Upload,
  X,
  History,
  Printer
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
      const matchLifecycle = selectedLifecycle === 'All' || (v.lifecycle_stage || 'READY_FOR_SALE') === selectedLifecycle;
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
  const underRepairCount = vehicles.filter(v => v.lifecycle_stage === 'UNDER_REPAIR' || v.lifecycle_stage === 'INSPECTION_PENDING').length;
  const soldCount = vehicles.filter(v => v.status === 'Sold' || v.lifecycle_stage === 'SOLD').length;
  const totalValuation = vehicles.reduce((sum, v) => sum + (Number(v.price || v.selling_price || 0) * (Number(v.stock) || 1)), 0);

  const getLifecycleBadge = (stage) => {
    switch (stage) {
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
        <div className="bg-white p-4 md:p-6 rounded-xl md:rounded-2xl shadow-xs border border-slate-200 w-full overflow-hidden" style={{ padding: '16px 20px', display: 'flex', alignItems: 'center', gap: '14px' }}>
          <div style={{ width: '42px', height: '42px', borderRadius: '10px', background: '#eff6ff', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#1d4ed8' }}>
            <Car size={20} />
          </div>
          <div>
            <div style={{ fontSize: '0.78rem', fontWeight: 700, color: '#374151', textTransform: 'uppercase', letterSpacing: '0.04em' }}>Total Fleet Units</div>
            <div style={{ fontSize: '1.45rem', fontWeight: 800, color: '#1d4ed8', marginTop: '2px' }}>{vehicles.length} Vehicles</div>
            <div style={{ fontSize: '0.8rem', fontWeight: 600, color: '#4b5563', marginTop: '2px' }}>Showroom Registered Fleet</div>
          </div>
        </div>

        <div className="bg-white p-4 md:p-6 rounded-xl md:rounded-2xl shadow-xs border border-slate-200 w-full overflow-hidden" style={{ padding: '16px 20px', display: 'flex', alignItems: 'center', gap: '14px' }}>
          <div style={{ width: '42px', height: '42px', borderRadius: '10px', background: '#f0fdf4', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#15803d' }}>
            <CheckCircle size={20} />
          </div>
          <div>
            <div style={{ fontSize: '0.78rem', fontWeight: 700, color: '#374151', textTransform: 'uppercase', letterSpacing: '0.04em' }}>Ready for Sale</div>
            <div style={{ fontSize: '1.45rem', fontWeight: 800, color: '#15803d', marginTop: '2px' }}>{availableCount} In Stock</div>
            <div style={{ fontSize: '0.8rem', fontWeight: 600, color: '#4b5563', marginTop: '2px' }}>Ready on Showroom Floor</div>
          </div>
        </div>

        <div className="bg-white p-4 md:p-6 rounded-xl md:rounded-2xl shadow-xs border border-slate-200 w-full overflow-hidden" style={{ padding: '16px 20px', display: 'flex', alignItems: 'center', gap: '14px' }}>
          <div style={{ width: '42px', height: '42px', borderRadius: '10px', background: '#fff7ed', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#c2410c' }}>
            <Clock size={20} />
          </div>
          <div>
            <div style={{ fontSize: '0.78rem', fontWeight: 700, color: '#374151', textTransform: 'uppercase', letterSpacing: '0.04em' }}>Workshop / Inspection</div>
            <div style={{ fontSize: '1.45rem', fontWeight: 800, color: '#c2410c', marginTop: '2px' }}>{underRepairCount} Units</div>
            <div style={{ fontSize: '0.8rem', fontWeight: 600, color: '#4b5563', marginTop: '2px' }}>Active Job Cards & Spares</div>
          </div>
        </div>

        <div className="bg-white p-4 md:p-6 rounded-xl md:rounded-2xl shadow-xs border border-slate-200 w-full overflow-hidden" style={{ padding: '16px 20px', display: 'flex', alignItems: 'center', gap: '14px' }}>
          <div style={{ width: '42px', height: '42px', borderRadius: '10px', background: '#faf5ff', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#7e22ce' }}>
            <DollarSign size={20} />
          </div>
          <div>
            <div style={{ fontSize: '0.78rem', fontWeight: 700, color: '#374151', textTransform: 'uppercase', letterSpacing: '0.04em' }}>Inventory Valuation</div>
            <div style={{ fontSize: '1.45rem', fontWeight: 800, color: '#7e22ce', marginTop: '2px' }}>₹{(totalValuation / 100000).toFixed(1)} Lakhs</div>
            <div style={{ fontSize: '0.8rem', fontWeight: 600, color: '#4b5563', marginTop: '2px' }}>Live Portfolio Capital</div>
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
            <div style={{
              display: 'flex',
              background: '#f1f5f9',
              padding: '2px',
              borderRadius: '6px',
              border: '1px solid #e2e8f0'
            }}>
              <button
                onClick={() => setViewMode('grid')}
                style={{
                  background: viewMode === 'grid' ? '#ffffff' : 'transparent',
                  color: viewMode === 'grid' ? '#0f172a' : '#64748b',
                  border: 'none',
                  padding: '5px 8px',
                  borderRadius: '4px',
                  cursor: 'pointer',
                  boxShadow: viewMode === 'grid' ? '0 1px 2px rgba(0,0,0,0.08)' : 'none'
                }}
                title="Card View"
              >
                <LayoutGrid size={15} />
              </button>
              <button
                onClick={() => setViewMode('table')}
                style={{
                  background: viewMode === 'table' ? '#ffffff' : 'transparent',
                  color: viewMode === 'table' ? '#0f172a' : '#64748b',
                  border: 'none',
                  padding: '5px 8px',
                  borderRadius: '4px',
                  cursor: 'pointer',
                  boxShadow: viewMode === 'table' ? '0 1px 2px rgba(0,0,0,0.08)' : 'none'
                }}
                title="Table View"
              >
                <List size={15} />
              </button>
              <button
                onClick={() => setViewMode('costing')}
                style={{
                  background: viewMode === 'costing' ? '#ffffff' : 'transparent',
                  color: viewMode === 'costing' ? '#0f172a' : '#64748b',
                  border: 'none',
                  padding: '5px 8px',
                  borderRadius: '4px',
                  cursor: 'pointer',
                  boxShadow: viewMode === 'costing' ? '0 1px 2px rgba(0,0,0,0.08)' : 'none',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '4px'
                }}
                title="Unified Costing Engine View"
              >
                <Calculator size={15} />
                <span style={{ fontSize: '0.75rem', fontWeight: 600 }}>Costing</span>
              </button>
            </div>

            <button onClick={onAddVehicle} className="flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-blue-600 text-white font-bold text-sm shadow-md hover:bg-blue-700 w-full sm:w-auto transition-all" style={{ height: '36px', fontSize: '0.85rem' }}>
              <Plus size={15} />
              <span>Inward Vehicle</span>
            </button>
          </div>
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
        /* GRID CARD VIEW */
        <div className="responsive-card-grid">
          {filteredVehicles.map(vehicle => {
            const stage = vehicle.lifecycle_stage || (vehicle.status === 'Sold' ? 'SOLD' : 'READY_FOR_SALE');
            const badge = getLifecycleBadge(stage);
            const totalCost = Number(vehicle.total_cost || vehicle.purchase_price || 0);
            const sellingPrice = Number(vehicle.price || vehicle.selling_price || 0);
            const profit = Number(vehicle.expected_profit || (sellingPrice - totalCost));

            return (
              <div 
                key={vehicle.id} 
                className="bg-white p-4 md:p-6 rounded-xl md:rounded-2xl shadow-sm border border-slate-200 w-full overflow-hidden"
                style={{
                  display: 'flex',
                  flexDirection: 'column',
                  overflow: 'hidden'
                }}
              >
                {/* Photo & Status */}
                <div style={{
                  position: 'relative',
                  height: '180px',
                  width: '100%',
                  background: '#e2e8f0',
                  overflow: 'hidden'
                }}>
                  <img
                    src={vehicle.image_url || vehicle.image || 'https://images.unsplash.com/photo-1503376780353-7e6692767b70?auto=format&fit=crop&w=800&q=80'}
                    alt={`${vehicle.brand} ${vehicle.model}`}
                    style={{
                      width: '100%',
                      height: '100%',
                      objectFit: 'cover'
                    }}
                  />

                  {/* Lifecycle Badge */}
                  <div style={{ position: 'absolute', top: '10px', right: '10px' }}>
                    <span style={{
                      fontSize: '0.7rem',
                      fontWeight: 700,
                      padding: '4px 8px',
                      borderRadius: '6px',
                      background: badge.bg,
                      color: badge.color,
                      border: `1px solid ${badge.border}`,
                      boxShadow: '0 2px 4px rgba(0,0,0,0.1)'
                    }}>
                      {badge.label}
                    </span>
                  </div>

                  {/* Registration Number Pill */}
                  <div style={{ position: 'absolute', top: '10px', left: '10px' }}>
                    <span style={{
                      fontSize: '0.72rem',
                      fontWeight: 700,
                      padding: '3px 8px',
                      borderRadius: '4px',
                      background: 'rgba(15, 23, 42, 0.85)',
                      color: '#ffffff',
                      fontFamily: 'monospace',
                      letterSpacing: '0.05em'
                    }}>
                      {vehicle.registration_no || vehicle.vin?.slice(0, 10) || 'REG-PENDING'}
                    </span>
                  </div>
                </div>

                {/* Details Body */}
                <div style={{ padding: '16px', display: 'flex', flexDirection: 'column', flex: 1 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                    <div>
                      <div style={{ fontSize: '0.78rem', color: '#64748b' }}>
                        {vehicle.brand} • {vehicle.year} {vehicle.variant ? `• ${vehicle.variant}` : ''}
                      </div>
                      <h3 style={{ fontSize: '1.05rem', fontWeight: 700, color: '#0f172a', marginTop: '2px' }}>
                        {vehicle.model}
                      </h3>
                    </div>
                    <div style={{ textAlign: 'right' }}>
                      <div style={{ fontSize: '1.15rem', fontWeight: 700, color: '#2563eb' }}>
                        ₹{sellingPrice.toLocaleString('en-IN')}
                      </div>
                      {profit > 0 && (
                        <div style={{ fontSize: '0.72rem', color: '#16a34a', fontWeight: 600 }}>
                          Profit: +₹{profit.toLocaleString('en-IN')}
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Specs Strip */}
                  <div style={{
                    display: 'grid',
                    gridTemplateColumns: '1fr 1fr',
                    gap: '6px',
                    margin: '12px 0',
                    padding: '10px',
                    borderRadius: '6px',
                    background: '#f8fafc',
                    border: '1px solid #f1f5f9',
                    fontSize: '0.75rem',
                    color: '#475569'
                  }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '5px' }}>
                      <Gauge size={13} color="#2563eb" />
                      <span>{Number(vehicle.odometer_km || vehicle.mileage || 0).toLocaleString('en-IN')} KM</span>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '5px' }}>
                      <Fuel size={13} color="#d97706" />
                      <span>{vehicle.fuel}</span>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '5px' }}>
                      <Zap size={13} color="#16a34a" />
                      <span>Owner: {vehicle.owner_count || 1}st</span>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '5px' }}>
                      <Calculator size={13} color="#7e22ce" />
                      <span>Landed: ₹{(totalCost / 100000).toFixed(1)}L</span>
                    </div>
                  </div>

                  {/* Quick Lifecycle Stage Transition */}
                  <div style={{ marginBottom: '12px', display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <span style={{ fontSize: '0.72rem', color: '#64748b' }}>Stage:</span>
                    <select
                      className="form-select"
                      style={{ height: '28px', fontSize: '0.75rem', padding: '0 8px', flex: 1 }}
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

                  {/* Actions */}
                  <div style={{
                    marginTop: 'auto',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    paddingTop: '12px',
                    borderTop: '1px solid #f1f5f9'
                  }}>
                    <div style={{ display: 'flex', gap: '6px' }}>
                      <button 
                        onClick={() => onEditVehicle(vehicle)} 
                        className="btn btn-secondary btn-icon"
                        title="Edit Vehicle & Costing"
                      >
                        <Edit2 size={13} />
                      </button>
                      <button 
                        onClick={() => handleOpenDocuments(vehicle)} 
                        className="btn btn-secondary btn-icon"
                        title="Vehicle Documents"
                      >
                        <FolderOpen size={13} />
                      </button>
                      <button 
                        onClick={() => onViewHistory && onViewHistory(vehicle)} 
                        className="btn btn-secondary btn-icon"
                        title="Vehicle History & Lifecycle"
                      >
                        <History size={13} />
                      </button>
                      {currentUser?.role === 'ADMIN' && (
                        <button 
                          onClick={() => onDeleteVehicle(vehicle.id)} 
                          className="btn btn-danger btn-icon"
                          title="Delete"
                        >
                          <Trash2 size={13} />
                        </button>
                      )}
                    </div>

                    <div style={{ display: 'flex', gap: '6px' }}>
                      {stage !== 'SOLD' && (
                        <button 
                          onClick={() => onSellVehicle(vehicle)} 
                          className="btn btn-primary btn-sm"
                        >
                          <DollarSign size={13} />
                          <span>Sell</span>
                        </button>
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
                  const stage = vehicle.lifecycle_stage || (vehicle.status === 'Sold' ? 'SOLD' : 'READY_FOR_SALE');
                  const badge = getLifecycleBadge(stage);
                  const totalCost = Number(vehicle.total_cost || vehicle.purchase_price || 0);
                  const sellingPrice = Number(vehicle.price || vehicle.selling_price || 0);
                  const profit = Number(vehicle.expected_profit || (sellingPrice - totalCost));

                  return (
                    <tr key={vehicle.id}>
                      <td>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                          <img
                            src={vehicle.image_url || vehicle.image || 'https://images.unsplash.com/photo-1503376780353-7e6692767b70?auto=format&fit=crop&w=100&q=80'}
                            alt={vehicle.model}
                            style={{ width: '48px', height: '34px', borderRadius: '4px', objectFit: 'cover' }}
                          />
                          <div>
                            <div style={{ fontWeight: 600, color: '#0f172a' }}>
                              {vehicle.brand} {vehicle.model}
                            </div>
                            <div style={{ fontSize: '0.72rem', color: '#2563eb', fontFamily: 'monospace', fontWeight: 600 }}>
                              {vehicle.registration_no || vehicle.vin}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td>
                        <div>{vehicle.variant || vehicle.category}</div>
                        <div style={{ fontSize: '0.72rem', color: '#64748b' }}>Year: {vehicle.year}</div>
                      </td>
                      <td>
                        <div style={{ color: '#0f172a', fontWeight: 500 }}>
                          {Number(vehicle.odometer_km || vehicle.mileage || 0).toLocaleString('en-IN')} KM
                        </div>
                        <div style={{ fontSize: '0.72rem', color: '#64748b' }}>
                          {vehicle.fuel} • Owner: {vehicle.owner_count || 1}
                        </div>
                      </td>
                      <td style={{ fontWeight: 600, color: '#dc2626' }}>
                        ₹{totalCost.toLocaleString('en-IN')}
                      </td>
                      <td style={{ fontWeight: 700, color: '#2563eb' }}>
                        ₹{sellingPrice.toLocaleString('en-IN')}
                      </td>
                      <td style={{ fontWeight: 700, color: '#16a34a' }}>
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
        <div className="bg-white p-4 md:p-6 rounded-xl md:rounded-2xl shadow-sm border border-slate-200 w-full overflow-hidden" style={{ padding: '0', overflowX: 'auto', maxWidth: '100%' }}>
          <div style={{ padding: '16px 20px', background: '#f8fafc', borderBottom: '1px solid #e2e8f0', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <div>
              <h3 style={{ fontSize: '1rem', fontWeight: 700, color: '#0f172a' }}>Unified Vehicle Costing Ledger</h3>
              <p style={{ fontSize: '0.78rem', color: '#64748b' }}>
                Actual Cost = Purchase Cost + Refurbishment + Parts + Labour + RTO/Docs + Other. Expected Profit = Selling Price - Actual Cost.
              </p>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
              <span style={{ fontSize: '0.75rem', fontWeight: 600, color: '#2563eb', background: '#eff6ff', padding: '4px 10px', borderRadius: '4px' }}>
                Formula-Compliant Reusable Ledger
              </span>
              <button onClick={() => window.print()} className="btn btn-secondary btn-sm" style={{ display: 'flex', alignItems: 'center', gap: '6px', height: '28px' }}>
                <Printer size={13} />
                <span>Print Ledger</span>
              </button>
            </div>
          </div>

          <div className="w-full overflow-x-auto bg-white rounded-xl" style={{ border: 'none' }}>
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
                  const purchase = Number(v.purchase_price || 0);
                  const repair = Number(v.refurbishment_cost || 0);
                  const partsCost = Number(v.parts_cost || 0);
                  const labourCost = Number(v.labour_cost || 0);
                  const rtoOther = Number(v.rto_cost || 0) + Number(v.other_cost || 0);
                  const totalLanded = Number(v.total_cost || (purchase + repair + partsCost + labourCost + rtoOther));
                  const selling = Number(v.price || v.selling_price || 0);
                  const profit = Number(v.expected_profit || (selling - totalLanded));
                  const marginPct = totalLanded > 0 ? Math.round((profit / totalLanded) * 100) : 0;

                  return (
                    <tr key={v.id}>
                      <td>
                        <div style={{ fontWeight: 600, color: '#0f172a' }}>
                          {v.brand} {v.model} ({v.year})
                        </div>
                        <div style={{ fontSize: '0.72rem', color: '#64748b', fontFamily: 'monospace' }}>
                          {v.registration_no || v.vin}
                        </div>
                      </td>
                      <td style={{ color: '#0f172a' }}>₹{purchase.toLocaleString('en-IN')}</td>
                      <td style={{ color: '#475569' }}>₹{repair.toLocaleString('en-IN')}</td>
                      <td style={{ color: '#475569' }}>₹{partsCost.toLocaleString('en-IN')}</td>
                      <td style={{ color: '#475569' }}>₹{labourCost.toLocaleString('en-IN')}</td>
                      <td style={{ color: '#475569' }}>₹{rtoOther.toLocaleString('en-IN')}</td>
                      <td style={{ fontWeight: 800, color: '#dc2626' }}>
                        ₹{totalLanded.toLocaleString('en-IN')}
                      </td>
                      <td style={{ fontWeight: 800, color: '#2563eb' }}>
                        ₹{selling.toLocaleString('en-IN')}
                      </td>
                      <td>
                        <div style={{ fontWeight: 700, color: profit >= 0 ? '#16a34a' : '#dc2626' }}>
                          +₹{profit.toLocaleString('en-IN')}
                        </div>
                        <div style={{ fontSize: '0.7rem', color: '#64748b' }}>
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
            <form onSubmit={handleAddDocument} style={{
              background: '#f8fafc',
              border: '1px solid #e2e8f0',
              borderRadius: '8px',
              padding: '14px',
              display: 'grid',
              gridTemplateColumns: '1.2fr 1fr auto',
              gap: '10px',
              alignItems: 'flex-end'
            }}>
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

              <button type="submit" className="flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-blue-600 text-white font-bold text-sm shadow-md hover:bg-blue-700 w-full sm:w-auto transition-all" style={{ height: '34px', fontSize: '0.8rem' }}>
                <Upload size={14} />
                <span>Upload</span>
              </button>
            </form>

            {/* Existing Documents List */}
            {docLoading ? (
              <div style={{ textAlign: 'center', padding: '20px', color: '#64748b' }}>Loading documents...</div>
            ) : documentsList.length === 0 ? (
              <div style={{ textAlign: 'center', padding: '24px', color: '#64748b', background: '#f8fafc', borderRadius: '8px' }}>
                No compliance documents uploaded for this vehicle yet. Upload RC, Insurance, or Form 29/30 above.
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                {documentsList.map(doc => (
                  <div key={doc.id} style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    padding: '10px 14px',
                    borderRadius: '6px',
                    background: '#f8fafc',
                    border: '1px solid #e2e8f0'
                  }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                      <FileText size={18} color="#2563eb" />
                      <div>
                        <div style={{ fontWeight: 600, fontSize: '0.85rem', color: '#0f172a' }}>{doc.document_type}</div>
                        <div style={{ fontSize: '0.72rem', color: '#64748b', fontFamily: 'monospace' }}>Ref: {doc.document_number}</div>
                      </div>
                    </div>
                    <span style={{ fontSize: '0.72rem', fontWeight: 600, color: '#16a34a', background: '#dcfce7', padding: '2px 8px', borderRadius: '4px' }}>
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
