import React, { useState, useEffect, useMemo } from 'react';
import { 
  Package, Car, Plus, Download, Search, CheckCircle2, 
  Clock, AlertCircle, Eye, X, Filter, Sparkles, Shield,
  Tag, Fuel, Gauge, DollarSign, Layers, ChevronRight
} from 'lucide-react';
import { api } from '../api/index';
import Modal from '../components/Modal';

export default function Stocks() {
  const [tab, setTab] = useState('vehicles');
  const [vehiclesData, setVehiclesData] = useState([]);
  const [sparePartsData, setSparePartsData] = useState([]);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  
  // Modals
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [selectedVehicle, setSelectedVehicle] = useState(null);
  const [formData, setFormData] = useState({
    status: 'Available',
    fuel: 'Petrol',
    transmission: 'Automatic',
    yr: new Date().getFullYear()
  });

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    setLoading(true);
    try {
      const [vehs, parts] = await Promise.all([
        api.getVehicles().catch(() => []),
        api.getParts().catch(() => [])
      ]);
      setVehiclesData(vehs || []);
      setSparePartsData(parts || []);
    } catch (err) {
      console.error('Error loading stocks:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleAddStock = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      if (tab === 'vehicles') {
        const payload = {
          registrationNumber: formData.vno || `MH-01-${Math.floor(1000 + Math.random() * 9000)}`,
          vin: formData.vin || `VIN-${Date.now().toString().slice(-8)}`,
          make: formData.brand,
          model: formData.model,
          variant: formData.variant || '',
          year: parseInt(formData.yr) || new Date().getFullYear(),
          color: formData.colour || 'Pearl White',
          fuel: formData.fuel || 'Petrol',
          transmission: formData.transmission || 'Automatic',
          category: formData.category || 'SUV',
          sellingPrice: parseInt(formData.price) || 1200000,
          purchaseCost: Math.round((parseInt(formData.price) || 1200000) * 0.82),
          status: formData.status || 'Available'
        };
        await api.createVehicle(payload);
      } else {
        const payload = {
          partId: `PRT-${Date.now().toString().slice(-6)}`,
          partName: formData.partName,
          category: formData.category || 'Consumables',
          currentStock: parseInt(formData.qty) || 10,
          stock: parseInt(formData.qty) || 10,
          sellingPrice: parseInt(formData.price) || 1500,
          unitCost: Math.round((parseInt(formData.price) || 1500) * 0.7),
          status: 'In Stock'
        };
        await api.createPart(payload);
      }
      setIsModalOpen(false);
      setFormData({
        status: 'Available',
        fuel: 'Petrol',
        transmission: 'Automatic',
        yr: new Date().getFullYear()
      });
      await loadData();
    } catch (err) {
      console.error(err);
      alert('Error adding stock: ' + (err.message || 'Please verify form fields'));
    } finally {
      setSubmitting(false);
    }
  };

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
  };

  // Color Swatch Helper
  const getColorHex = (colorName = '') => {
    const c = colorName.toLowerCase();
    if (c.includes('black')) return '#1e293b';
    if (c.includes('white')) return '#f8fafc';
    if (c.includes('blue')) return '#2563eb';
    if (c.includes('red')) return '#dc2626';
    if (c.includes('grey') || c.includes('gray')) return '#64748b';
    if (c.includes('silver')) return '#cbd5e1';
    if (c.includes('gold') || c.includes('oxide')) return '#d97706';
    if (c.includes('green')) return '#059669';
    return '#94a3b8';
  };

  // Filtered Lists
  const filteredVehicles = useMemo(() => {
    return vehiclesData.filter(v => {
      const matchSearch = 
        (v.registrationNumber || '').toLowerCase().includes(search.toLowerCase()) || 
        (v.make || v.brand || '').toLowerCase().includes(search.toLowerCase()) || 
        (v.model || '').toLowerCase().includes(search.toLowerCase()) ||
        (v.vin || '').toLowerCase().includes(search.toLowerCase()) ||
        (v.color || '').toLowerCase().includes(search.toLowerCase());
      
      const matchStatus = statusFilter === 'ALL' || (v.status || 'Available').toUpperCase() === statusFilter.toUpperCase();
      return matchSearch && matchStatus;
    });
  }, [vehiclesData, search, statusFilter]);

  const filteredParts = useMemo(() => {
    return sparePartsData.filter(p => {
      const matchSearch = 
        (p.partName || p.name || '').toLowerCase().includes(search.toLowerCase()) || 
        (p.category || '').toLowerCase().includes(search.toLowerCase()) ||
        (p.partId || p.partNo || '').toLowerCase().includes(search.toLowerCase());
      return matchSearch;
    });
  }, [sparePartsData, search]);

  // Export to CSV Function
  const handleExportCSV = () => {
    let csvContent = "data:text/csv;charset=utf-8,";
    if (tab === 'vehicles') {
      csvContent += "Registration No,Make,Model,Variant,Year,Color,Price (INR),Status,VIN\n";
      filteredVehicles.forEach(v => {
        csvContent += `"${v.registrationNumber || 'Unregistered'}","${v.make || ''}","${v.model || ''}","${v.variant || ''}","${v.year || ''}","${v.color || ''}","${v.sellingPrice || 0}","${v.status || 'Available'}","${v.vin || ''}"\n`;
      });
    } else {
      csvContent += "Part ID,Part Name,Category,Unit Price (INR),Stock Qty,Status\n";
      filteredParts.forEach(p => {
        csvContent += `"${p.partId || p.id}","${p.partName || p.name}","${p.category || ''}","${p.sellingPrice || 0}","${p.currentStock || 0}","${p.status || 'In Stock'}"\n`;
      });
    }
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", `dealership_${tab}_stock_${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  // KPI Calculations
  const stats = useMemo(() => {
    const totalVehs = vehiclesData.length;
    const available = vehiclesData.filter(v => (v.status || 'Available').toLowerCase() === 'available').length;
    const reserved = vehiclesData.filter(v => (v.status || '').toLowerCase() === 'reserved').length;
    const sold = vehiclesData.filter(v => (v.status || '').toLowerCase() === 'sold').length;
    const totalValuation = vehiclesData.reduce((acc, v) => acc + (Number(v.sellingPrice || v.price || 0)), 0);
    return { totalVehs, available, reserved, sold, totalValuation };
  }, [vehiclesData]);

  return (
    <div className="flex flex-col gap-6 max-w-7xl mx-auto pb-12">
      {/* Top Header Card */}
      <div className="bg-white rounded-2xl p-6 border border-slate-200/80 shadow-sm flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="w-2.5 h-2.5 rounded-full bg-blue-600 animate-pulse"></span>
            <span className="text-xs font-bold uppercase tracking-wider text-blue-600">Enterprise Inventory Matrix</span>
          </div>
          <h1 className="text-2xl font-black text-slate-900 tracking-tight">Stocks & Fleet Inventory</h1>
          <p className="text-sm font-medium text-slate-500 mt-0.5">
            Real-time multi-brand showroom fleet, vehicle valuation, and parts requisition ledger
          </p>
        </div>

        <div className="flex items-center gap-3 w-full md:w-auto">
          <button 
            onClick={handleExportCSV}
            className="flex-1 md:flex-none flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-slate-700 text-sm font-bold hover:bg-slate-100 hover:border-slate-300 transition-all shadow-sm"
          >
            <Download size={16} /> Export CSV
          </button>
          <button 
            onClick={() => setIsModalOpen(true)}
            className="flex-1 md:flex-none flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-blue-600 text-white text-sm font-bold shadow-md shadow-blue-500/20 hover:bg-blue-700 hover:shadow-lg transition-all"
          >
            <Plus size={18} /> Add {tab === 'vehicles' ? 'Vehicle' : 'Part'}
          </button>
        </div>
      </div>

      {/* KPI Stats Strip */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <div className="bg-white p-4 sm:p-5 rounded-2xl border border-slate-200/80 shadow-sm flex items-center justify-between">
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-slate-500">Total Fleet</p>
            <h3 className="text-2xl font-black text-slate-900 mt-1">{stats.totalVehs} <span className="text-xs font-semibold text-slate-400 font-normal">units</span></h3>
          </div>
          <div className="w-12 h-12 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center font-bold">
            <Car size={24} />
          </div>
        </div>

        <div className="bg-white p-4 sm:p-5 rounded-2xl border border-slate-200/80 shadow-sm flex items-center justify-between">
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-emerald-600">Available Stock</p>
            <h3 className="text-2xl font-black text-emerald-700 mt-1">{stats.available} <span className="text-xs font-semibold text-emerald-500 font-normal">ready</span></h3>
          </div>
          <div className="w-12 h-12 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center font-bold">
            <CheckCircle2 size={24} />
          </div>
        </div>

        <div className="bg-white p-4 sm:p-5 rounded-2xl border border-slate-200/80 shadow-sm flex items-center justify-between">
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-amber-600">In Booking / Deal</p>
            <h3 className="text-2xl font-black text-amber-700 mt-1">{stats.reserved} <span className="text-xs font-semibold text-amber-500 font-normal">reserved</span></h3>
          </div>
          <div className="w-12 h-12 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center font-bold">
            <Clock size={24} />
          </div>
        </div>

        <div className="bg-white p-4 sm:p-5 rounded-2xl border border-slate-200/80 shadow-sm flex items-center justify-between">
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-slate-500">Fleet Valuation</p>
            <h3 className="text-xl sm:text-2xl font-black text-slate-900 mt-1">₹{(stats.totalValuation / 10000000).toFixed(1)} Cr</h3>
          </div>
          <div className="w-12 h-12 rounded-xl bg-violet-50 text-violet-600 flex items-center justify-center font-bold">
            <DollarSign size={24} />
          </div>
        </div>
      </div>

      {/* Control Bar: Tabs, Search & Status Filters */}
      <div className="bg-white rounded-2xl p-4 border border-slate-200/80 shadow-sm flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-4">
        {/* Segmented Switcher */}
        <div className="inline-flex p-1 bg-slate-100/80 rounded-xl border border-slate-200/60 self-start w-full sm:w-auto">
          <button 
            onClick={() => { setTab('vehicles'); setSearch(''); }}
            className={`flex-1 sm:flex-none flex items-center justify-center gap-2 px-5 py-2 rounded-lg text-sm font-bold transition-all ${
              tab === 'vehicles' ? 'bg-white text-blue-600 shadow-sm' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Car size={16} /> Showroom Fleet
            <span className={`px-2 py-0.5 rounded-full text-xs ${tab === 'vehicles' ? 'bg-blue-100 text-blue-700' : 'bg-slate-200 text-slate-600'}`}>
              {vehiclesData.length}
            </span>
          </button>

          <button 
            onClick={() => { setTab('spare_parts'); setSearch(''); }}
            className={`flex-1 sm:flex-none flex items-center justify-center gap-2 px-5 py-2 rounded-lg text-sm font-bold transition-all ${
              tab === 'spare_parts' ? 'bg-white text-blue-600 shadow-sm' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Package size={16} /> Spare Parts
            <span className={`px-2 py-0.5 rounded-full text-xs ${tab === 'spare_parts' ? 'bg-blue-100 text-blue-700' : 'bg-slate-200 text-slate-600'}`}>
              {sparePartsData.length}
            </span>
          </button>
        </div>

        {/* Filters & Search Input */}
        <div className="flex flex-col sm:flex-row items-center gap-3 w-full lg:w-auto">
          {tab === 'vehicles' && (
            <div className="flex items-center gap-1.5 w-full sm:w-auto overflow-x-auto pb-1 sm:pb-0">
              {['ALL', 'AVAILABLE', 'RESERVED', 'SOLD'].map(st => (
                <button
                  key={st}
                  onClick={() => setStatusFilter(st)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold uppercase transition-all whitespace-nowrap ${
                    statusFilter === st 
                      ? 'bg-slate-900 text-white shadow-sm' 
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                  }`}
                >
                  {st}
                </button>
              ))}
            </div>
          )}

          <div className="relative w-full sm:w-72">
            <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
            <input 
              type="text" 
              placeholder={tab === 'vehicles' ? "Search make, model, reg, VIN..." : "Search part name, category, SKU..."}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full pl-9 pr-8 py-2 rounded-xl border border-slate-200 bg-slate-50 text-sm font-medium placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 focus:bg-white transition-all"
            />
            {search && (
              <button onClick={() => setSearch('')} className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600">
                <X size={14} />
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Data Table */}
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm overflow-hidden">
        {loading ? (
          <div className="p-16 flex flex-col items-center justify-center gap-3">
            <div className="w-8 h-8 border-3 border-blue-600 border-t-transparent rounded-full animate-spin"></div>
            <p className="text-sm font-medium text-slate-500">Loading dealership inventory records...</p>
          </div>
        ) : tab === 'vehicles' ? (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50/80 border-b border-slate-200 text-[0.75rem] font-bold text-slate-500 uppercase tracking-wider">
                  <th className="py-3.5 px-6">Vehicle Identity</th>
                  <th className="py-3.5 px-6">Make, Model & Variant</th>
                  <th className="py-3.5 px-6">Mfg. Year & Specs</th>
                  <th className="py-3.5 px-6">Color</th>
                  <th className="py-3.5 px-6">Listed Price</th>
                  <th className="py-3.5 px-6">Inventory Status</th>
                  <th className="py-3.5 px-6 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredVehicles.length > 0 ? filteredVehicles.map((v, i) => {
                  const regNo = v.registrationNumber || v.registrationNo || 'UNREGISTERED';
                  const isUnregistered = regNo.toUpperCase().includes('UNREGISTERED') || regNo === 'N/A';
                  const price = Number(v.sellingPrice || v.price || v.ex_showroom_price || 0);
                  const status = (v.status || 'Available').toUpperCase();

                  return (
                    <tr key={v.id || v._id || i} className="hover:bg-slate-50/80 transition-colors group">
                      {/* Identity */}
                      <td className="py-4 px-6 whitespace-nowrap">
                        <div className="flex items-center gap-3">
                          <div className="w-9 h-9 rounded-xl bg-slate-100 border border-slate-200 flex items-center justify-center text-slate-600 font-bold group-hover:bg-blue-50 group-hover:text-blue-600 group-hover:border-blue-200 transition-colors">
                            <Car size={18} />
                          </div>
                          <div>
                            <div className="text-sm font-black text-slate-900 tracking-tight">
                              {isUnregistered ? (
                                <span className="inline-flex items-center px-2 py-0.5 rounded bg-slate-100 text-slate-600 text-xs font-semibold">
                                  Unregistered Stock
                                </span>
                              ) : (
                                <span className="font-mono bg-slate-50 px-2 py-0.5 rounded border border-slate-200 text-slate-800">
                                  {regNo}
                                </span>
                              )}
                            </div>
                            <div className="text-[0.75rem] font-mono text-slate-400 mt-0.5">
                              {v.vin || `VIN-${v.vehicleId || i}`}
                            </div>
                          </div>
                        </div>
                      </td>

                      {/* Make & Model */}
                      <td className="py-4 px-6">
                        <div className="flex items-center gap-2">
                          <span className="text-sm font-bold text-slate-900">{v.make || v.brand || 'Vehicle'}</span>
                          <span className="text-sm font-semibold text-slate-700">{v.model || ''}</span>
                        </div>
                        <div className="flex items-center gap-2 mt-1">
                          {v.variant && (
                            <span className="text-xs font-medium text-slate-500">{v.variant}</span>
                          )}
                          <span className="px-2 py-0.5 rounded text-[0.68rem] font-bold uppercase tracking-wider bg-slate-100 text-slate-600 border border-slate-200">
                            {v.category || 'Standard'}
                          </span>
                        </div>
                      </td>

                      {/* Specs */}
                      <td className="py-4 px-6 whitespace-nowrap">
                        <div className="text-sm font-bold text-slate-800">{v.year || 2026}</div>
                        <div className="text-xs font-semibold text-slate-400 mt-0.5 flex items-center gap-1.5">
                          <span>{v.fuel || 'Petrol'}</span>
                          <span>•</span>
                          <span>{v.transmission || 'Automatic'}</span>
                        </div>
                      </td>

                      {/* Color */}
                      <td className="py-4 px-6 whitespace-nowrap">
                        <div className="flex items-center gap-2">
                          <span 
                            className="w-3.5 h-3.5 rounded-full border border-slate-300 shadow-sm flex-shrink-0"
                            style={{ backgroundColor: getColorHex(v.color) }}
                          />
                          <span className="text-sm font-semibold text-slate-700 capitalize">
                            {v.color || 'Pearl White'}
                          </span>
                        </div>
                      </td>

                      {/* Price */}
                      <td className="py-4 px-6 whitespace-nowrap">
                        <div className="text-sm font-black text-slate-900 tracking-tight">
                          ₹{price.toLocaleString('en-IN')}
                        </div>
                        <div className="text-[0.72rem] font-medium text-slate-400">Ex-Showroom</div>
                      </td>

                      {/* Status */}
                      <td className="py-4 px-6 whitespace-nowrap">
                        <span className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wide border ${
                          status === 'AVAILABLE' ? 'bg-emerald-50 text-emerald-700 border-emerald-200' :
                          status === 'RESERVED' ? 'bg-amber-50 text-amber-700 border-amber-200' :
                          status === 'SOLD' ? 'bg-slate-100 text-slate-600 border-slate-200' :
                          'bg-sky-50 text-sky-700 border-sky-200'
                        }`}>
                          <span className={`w-1.5 h-1.5 rounded-full ${
                            status === 'AVAILABLE' ? 'bg-emerald-500' :
                            status === 'RESERVED' ? 'bg-amber-500' :
                            status === 'SOLD' ? 'bg-slate-400' : 'bg-sky-500'
                          }`} />
                          {v.status || 'Available'}
                        </span>
                      </td>

                      {/* Actions */}
                      <td className="py-4 px-6 whitespace-nowrap text-right">
                        <button 
                          onClick={() => setSelectedVehicle(v)}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-bold text-slate-600 hover:text-blue-600 hover:bg-blue-50 border border-slate-200 transition-colors"
                        >
                          <Eye size={14} /> View
                        </button>
                      </td>
                    </tr>
                  );
                }) : (
                  <tr>
                    <td colSpan="7" className="py-16 text-center">
                      <div className="flex flex-col items-center justify-center max-w-sm mx-auto">
                        <div className="w-14 h-14 rounded-2xl bg-slate-100 flex items-center justify-center text-slate-400 mb-3">
                          <Car size={28} />
                        </div>
                        <h3 className="text-base font-bold text-slate-800">No vehicles match filter</h3>
                        <p className="text-xs font-medium text-slate-500 mt-1">
                          Try searching for another brand, clear your search query or add a new vehicle to fleet.
                        </p>
                      </div>
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        ) : (
          /* Spare Parts Table */
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50/80 border-b border-slate-200 text-[0.75rem] font-bold text-slate-500 uppercase tracking-wider">
                  <th className="py-3.5 px-6">Part ID / SKU</th>
                  <th className="py-3.5 px-6">Part Description & Category</th>
                  <th className="py-3.5 px-6">Compatible Models</th>
                  <th className="py-3.5 px-6">Unit Price</th>
                  <th className="py-3.5 px-6">Warehouse Stock</th>
                  <th className="py-3.5 px-6">Stock Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredParts.length > 0 ? filteredParts.map((p, i) => {
                  const stock = Number(p.currentStock || p.stock || 0);
                  const isLow = stock < 5;
                  const price = Number(p.sellingPrice || p.price || 0);

                  return (
                    <tr key={p.id || p._id || i} className="hover:bg-slate-50/80 transition-colors">
                      <td className="py-4 px-6 whitespace-nowrap font-mono text-sm font-bold text-slate-800">
                        {p.partId || p.partNo || `SKU-${100 + i}`}
                      </td>
                      <td className="py-4 px-6">
                        <div className="text-sm font-bold text-slate-900">{p.partName || p.name}</div>
                        <div className="text-xs font-medium text-slate-500 mt-0.5">{p.category || 'General Spare Parts'}</div>
                      </td>
                      <td className="py-4 px-6 text-xs font-medium text-slate-600">
                        {p.compatibleModel || p.compatible_models || 'All Showroom Models'}
                      </td>
                      <td className="py-4 px-6 whitespace-nowrap text-sm font-black text-slate-900">
                        ₹{price.toLocaleString('en-IN')}
                      </td>
                      <td className="py-4 px-6 whitespace-nowrap">
                        <span className="font-mono text-sm font-bold text-slate-800 bg-slate-100 px-2.5 py-1 rounded-md border border-slate-200">
                          {stock} units
                        </span>
                      </td>
                      <td className="py-4 px-6 whitespace-nowrap">
                        <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold uppercase tracking-wider border ${
                          isLow ? 'bg-red-50 text-red-700 border-red-200' : 'bg-emerald-50 text-emerald-700 border-emerald-200'
                        }`}>
                          <span className={`w-1.5 h-1.5 rounded-full ${isLow ? 'bg-red-500' : 'bg-emerald-500'}`} />
                          {isLow ? 'Low Stock' : 'In Stock'}
                        </span>
                      </td>
                    </tr>
                  );
                }) : (
                  <tr>
                    <td colSpan="6" className="py-16 text-center">
                      <div className="flex flex-col items-center justify-center max-w-sm mx-auto">
                        <div className="w-14 h-14 rounded-2xl bg-slate-100 flex items-center justify-center text-slate-400 mb-3">
                          <Package size={28} />
                        </div>
                        <h3 className="text-base font-bold text-slate-800">No spare parts found</h3>
                        <p className="text-xs font-medium text-slate-500 mt-1">Try adjusting search query or register new parts stock.</p>
                      </div>
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* ================= MODAL: ADD VEHICLE / PART ================= */}
      <Modal 
        isOpen={isModalOpen} 
        onClose={() => setIsModalOpen(false)} 
        title={tab === 'vehicles' ? "Register New Fleet Vehicle" : "Add Spare Part to Warehouse"}
        subtitle={tab === 'vehicles' ? "Complete specifications and pricing for inventory entry" : "Enter component specifications, compatible models, and stock quantity"}
        maxWidth="680px"
      >
        <form onSubmit={handleAddStock} className="flex flex-col gap-5">
          {tab === 'vehicles' ? (
            <>
              {/* Section 1: Registration & ID */}
              <div>
                <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-3 flex items-center gap-1.5">
                  <Shield size={14} className="text-blue-600" /> Vehicle Identification
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1.5">Registration Number *</label>
                    <input 
                      type="text" 
                      name="vno" 
                      required 
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50/50 text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 focus:bg-white transition-all uppercase placeholder-slate-400" 
                      value={formData.vno || ''} 
                      onChange={handleChange} 
                      placeholder="e.g. MH-02-EE-8821" 
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1.5">VIN / Chassis Number</label>
                    <input 
                      type="text" 
                      name="vin" 
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50/50 text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 focus:bg-white transition-all uppercase placeholder-slate-400" 
                      value={formData.vin || ''} 
                      onChange={handleChange} 
                      placeholder="e.g. MAT622019P1049281" 
                    />
                  </div>
                </div>
              </div>

              {/* Section 2: Model & Specs */}
              <div>
                <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-3 flex items-center gap-1.5">
                  <Car size={14} className="text-blue-600" /> Vehicle Model & Specifications
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1.5">Make / Brand *</label>
                    <input 
                      type="text" 
                      name="brand" 
                      required 
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50/50 text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 focus:bg-white transition-all placeholder-slate-400" 
                      value={formData.brand || ''} 
                      onChange={handleChange} 
                      placeholder="e.g. Tata, BMW, Maruti" 
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1.5">Model Name *</label>
                    <input 
                      type="text" 
                      name="model" 
                      required 
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50/50 text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 focus:bg-white transition-all placeholder-slate-400" 
                      value={formData.model || ''} 
                      onChange={handleChange} 
                      placeholder="e.g. Safari, XUV700" 
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1.5">Variant / Trim</label>
                    <input 
                      type="text" 
                      name="variant" 
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50/50 text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 focus:bg-white transition-all placeholder-slate-400" 
                      value={formData.variant || ''} 
                      onChange={handleChange} 
                      placeholder="e.g. Dark Edition AT" 
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5 mt-3.5">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1.5">Mfg. Year</label>
                    <input 
                      type="number" 
                      name="yr" 
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50/50 text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 focus:bg-white transition-all" 
                      value={formData.yr || 2026} 
                      onChange={handleChange} 
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1.5">Exterior Color *</label>
                    <input 
                      type="text" 
                      name="colour" 
                      required 
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50/50 text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 focus:bg-white transition-all placeholder-slate-400" 
                      value={formData.colour || ''} 
                      onChange={handleChange} 
                      placeholder="e.g. Oberon Black" 
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1.5">Body Segment</label>
                    <select 
                      name="category" 
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50/50 text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 focus:bg-white transition-all"
                      value={formData.category || 'SUV'} 
                      onChange={handleChange}
                    >
                      <option value="SUV">SUV</option>
                      <option value="Sedan">Sedan</option>
                      <option value="Luxury">Luxury</option>
                      <option value="Electric">Electric (EV)</option>
                      <option value="Hatchback">Hatchback</option>
                    </select>
                  </div>
                </div>
              </div>

              {/* Section 3: Commercials */}
              <div>
                <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-3 flex items-center gap-1.5">
                  <Tag size={14} className="text-blue-600" /> Commercial Valuation & Status
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1.5">Selling Price (₹) *</label>
                    <input 
                      type="number" 
                      name="price" 
                      required 
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50/50 text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 focus:bg-white transition-all" 
                      value={formData.price || ''} 
                      onChange={handleChange} 
                      placeholder="e.g. 2500000" 
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1.5">Fuel Type</label>
                    <select 
                      name="fuel" 
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50/50 text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 focus:bg-white transition-all"
                      value={formData.fuel || 'Petrol'} 
                      onChange={handleChange}
                    >
                      <option value="Petrol">Petrol</option>
                      <option value="Diesel">Diesel</option>
                      <option value="Electric">Electric</option>
                      <option value="Hybrid">Hybrid</option>
                      <option value="CNG">CNG</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1.5">Inventory Status</label>
                    <select 
                      name="status" 
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50/50 text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 focus:bg-white transition-all"
                      value={formData.status || 'Available'} 
                      onChange={handleChange}
                    >
                      <option value="Available">Available for Sale</option>
                      <option value="Reserved">Reserved / Under Booking</option>
                      <option value="Under Repair">Under Prep / Service</option>
                      <option value="Sold">Sold / Delivered</option>
                    </select>
                  </div>
                </div>
              </div>
            </>
          ) : (
            /* Spare Part Form Fields */
            <div className="flex flex-col gap-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">Part Name *</label>
                <input 
                  type="text" 
                  name="partName" 
                  required 
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50/50 text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 focus:bg-white transition-all placeholder-slate-400" 
                  value={formData.partName || ''} 
                  onChange={handleChange} 
                  placeholder="e.g. Front Carbon Ceramic Brake Pad Kit" 
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">Category *</label>
                  <input 
                    type="text" 
                    name="category" 
                    required 
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50/50 text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 focus:bg-white transition-all placeholder-slate-400" 
                    value={formData.category || ''} 
                    onChange={handleChange} 
                    placeholder="e.g. Braking, Electricals, Fluids" 
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">Initial Stock Qty</label>
                  <input 
                    type="number" 
                    name="qty" 
                    required 
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50/50 text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 focus:bg-white transition-all" 
                    value={formData.qty || ''} 
                    onChange={handleChange} 
                    placeholder="e.g. 15" 
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">Unit Selling Price (₹) *</label>
                <input 
                  type="number" 
                  name="price" 
                  required 
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50/50 text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 focus:bg-white transition-all" 
                  value={formData.price || ''} 
                  onChange={handleChange} 
                  placeholder="e.g. 4800" 
                />
              </div>
            </div>
          )}

          {/* Form Actions */}
          <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-100 mt-2">
            <button 
              type="button" 
              onClick={() => setIsModalOpen(false)}
              className="px-5 py-2.5 rounded-xl bg-slate-100 text-slate-700 text-sm font-bold hover:bg-slate-200 transition-colors"
            >
              Cancel
            </button>
            <button 
              type="submit" 
              disabled={submitting}
              className="px-6 py-2.5 rounded-xl bg-blue-600 text-white text-sm font-bold shadow-md shadow-blue-500/25 hover:bg-blue-700 transition-all flex items-center gap-2 disabled:opacity-50"
            >
              {submitting ? 'Registering...' : (tab === 'vehicles' ? 'Save Vehicle to Stock' : 'Add Part Stock')}
            </button>
          </div>
        </form>
      </Modal>

      {/* ================= MODAL: QUICK VIEW VEHICLE DETAILS ================= */}
      {selectedVehicle && (
        <Modal
          isOpen={Boolean(selectedVehicle)}
          onClose={() => setSelectedVehicle(null)}
          title={`${selectedVehicle.make} ${selectedVehicle.model}`}
          subtitle={`Vehicle Details & Commercial Card • ${selectedVehicle.registrationNumber || 'Unregistered'}`}
          maxWidth="560px"
        >
          <div className="flex flex-col gap-5">
            <div className="bg-slate-50 p-4 rounded-xl border border-slate-200 flex items-center justify-between">
              <div>
                <div className="text-xs font-bold text-slate-400 uppercase tracking-wider">Showroom Valuation</div>
                <div className="text-2xl font-black text-slate-900 mt-0.5">
                  ₹{Number(selectedVehicle.sellingPrice || selectedVehicle.price || 0).toLocaleString('en-IN')}
                </div>
              </div>
              <span className={`px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wider border ${
                (selectedVehicle.status || 'Available').toUpperCase() === 'AVAILABLE' 
                  ? 'bg-emerald-50 text-emerald-700 border-emerald-200' 
                  : 'bg-amber-50 text-amber-700 border-amber-200'
              }`}>
                {selectedVehicle.status || 'Available'}
              </span>
            </div>

            <div className="grid grid-cols-2 gap-3 text-sm">
              <div className="p-3 rounded-lg bg-slate-50 border border-slate-100">
                <span className="text-xs text-slate-400 block font-bold uppercase">VIN / Chassis</span>
                <span className="font-mono font-bold text-slate-800">{selectedVehicle.vin || 'N/A'}</span>
              </div>
              <div className="p-3 rounded-lg bg-slate-50 border border-slate-100">
                <span className="text-xs text-slate-400 block font-bold uppercase">Manufacturing Year</span>
                <span className="font-bold text-slate-800">{selectedVehicle.year || 2026}</span>
              </div>
              <div className="p-3 rounded-lg bg-slate-50 border border-slate-100">
                <span className="text-xs text-slate-400 block font-bold uppercase">Exterior Shade</span>
                <span className="font-bold text-slate-800 flex items-center gap-2 mt-0.5">
                  <span className="w-3 h-3 rounded-full border border-slate-300" style={{ backgroundColor: getColorHex(selectedVehicle.color) }} />
                  {selectedVehicle.color || 'Pearl White'}
                </span>
              </div>
              <div className="p-3 rounded-lg bg-slate-50 border border-slate-100">
                <span className="text-xs text-slate-400 block font-bold uppercase">Body Category</span>
                <span className="font-bold text-slate-800">{selectedVehicle.category || 'SUV'}</span>
              </div>
            </div>

            <div className="flex justify-end pt-3 border-t border-slate-100">
              <button 
                onClick={() => setSelectedVehicle(null)} 
                className="px-5 py-2 rounded-xl bg-slate-900 text-white font-bold text-sm hover:bg-slate-800 transition-colors"
              >
                Close Details
              </button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
}
