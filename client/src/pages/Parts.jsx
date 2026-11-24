import React, { useState, useEffect, useMemo } from 'react';
import { 
  Package, Plus, Search, Filter, Edit, Trash2, 
  AlertTriangle, DollarSign, Layers, ArrowUpRight, ArrowDownLeft,
  ChevronRight, X, History, Car, CheckCircle2, ShieldCheck
} from 'lucide-react';
import { api } from '../api';
import { canDeleteRecord } from '../utils/permissions';

const CATEGORIES = [
  'All',
  'Lubricants & Oils',
  'Braking & Pads',
  'Engine & Transmission',
  'Electrical & Batteries',
  'Suspension & Steering',
  'Tires & Tubes',
  'Body & Lighting',
  'General Spares'
];

export default function Parts({ currentUser }) {
  const [parts, setParts] = useState([]);
  const [summary, setSummary] = useState(null);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('All');
  const [lowStockFilter, setLowStockFilter] = useState(false);

  // Modals
  const [isAddEditOpen, setIsAddEditOpen] = useState(false);
  const [selectedPart, setSelectedPart] = useState(null);
  const [isMovementModalOpen, setIsMovementModalOpen] = useState(false);
  const [movementPart, setMovementPart] = useState(null);
  const [isHistoryOpen, setIsHistoryOpen] = useState(false);
  const [historyPart, setHistoryPart] = useState(null);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  // Part Form
  const [partForm, setPartForm] = useState({
    partName: '',
    sku: '',
    category: 'Lubricants & Oils',
    compatibleModel: 'Universal',
    quantity: 0,
    minStock: 3,
    purchasePrice: 0,
    sellingPrice: 0,
    supplier: 'Raipur Petro Distributors',
    supplierPhone: '',
    location: 'Bay A1',
    notes: ''
  });

  // Movement Form (Stock In / Stock Out)
  const [movementForm, setMovementForm] = useState({
    type: 'IN', // 'IN' or 'OUT'
    quantity: 1,
    reason: 'Stock Inward Purchase',
    vehicleRegNo: '',
    supplier: ''
  });

  const fetchParts = async () => {
    try {
      setLoading(true);
      const res = await api.get('/parts');
      const list = res?.data || (Array.isArray(res) ? res : []);
      setParts(list);
      if (res?.summary) setSummary(res.summary);
    } catch (err) {
      console.error('Failed to load parts:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchParts();
  }, []);

  const filteredParts = useMemo(() => {
    return parts.filter(p => {
      const q = search.toLowerCase();
      const matchesSearch = !q ||
        (p.partName || p.name || '').toLowerCase().includes(q) ||
        (p.sku || p.partNo || p.partCode || '').toLowerCase().includes(q) ||
        (p.supplier || '').toLowerCase().includes(q) ||
        (p.category || '').toLowerCase().includes(q);

      const matchesCat = categoryFilter === 'All' || p.category === categoryFilter;
      const isLowStock = Number(p.quantity !== undefined ? p.quantity : (p.stock || 0)) <= Number(p.minStock || 3);
      const matchesLow = !lowStockFilter || isLowStock;

      return matchesSearch && matchesCat && matchesLow;
    });
  }, [parts, search, categoryFilter, lowStockFilter]);

  // Aggregate Metrics
  const totalSKUs = parts.length;
  const totalUnits = parts.reduce((sum, p) => sum + Number(p.quantity !== undefined ? p.quantity : (p.stock || 0)), 0);
  const totalValuation = parts.reduce((sum, p) => {
    const qty = Number(p.quantity !== undefined ? p.quantity : (p.stock || 0));
    const cost = Number(p.purchasePrice || p.unitCost || 0);
    return sum + (qty * cost);
  }, 0);
  const lowStockCount = parts.filter(p => Number(p.quantity !== undefined ? p.quantity : (p.stock || 0)) <= Number(p.minStock || 3)).length;

  const handleSavePart = async (e) => {
    e.preventDefault();
    if (!partForm.partName) {
      setError('Part Name is required.');
      return;
    }
    setError('');
    setSubmitting(true);
    try {
      if (selectedPart && selectedPart._id) {
        await api.updatePart(selectedPart._id, partForm);
      } else {
        await api.createPart(partForm);
      }
      setIsAddEditOpen(false);
      setSelectedPart(null);
      await fetchParts();
    } catch (err) {
      setError(err.message || 'Failed to save part');
    } finally {
      setSubmitting(false);
    }
  };

  const handleSaveMovement = async (e) => {
    e.preventDefault();
    if (!movementForm.quantity || Number(movementForm.quantity) <= 0) {
      setError('Please provide a positive quantity.');
      return;
    }
    setError('');
    setSubmitting(true);
    try {
      await api.recordPartMovement(movementPart._id || movementPart.partId, movementForm);
      setIsMovementModalOpen(false);
      setMovementPart(null);
      await fetchParts();
    } catch (err) {
      setError(err.message || 'Failed to record movement');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (id) => {
    if (window.confirm('Delete this spare part item?')) {
      try {
        await api.deletePart(id);
        await fetchParts();
      } catch (err) {
        alert(err.message || 'Failed to delete');
      }
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-[#e6e5e1]">
        <div>
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#8a8882]">
            <span>Inventory &amp; Logistics</span>
            <ChevronRight size={12} />
            <span className="text-[#c81e1e]">Auto Parts &amp; Spares</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold text-[#141413] tracking-tight mt-1">
            Auto Parts &amp; Inventory Management
          </h1>
          <p className="text-[0.875rem] font-medium text-[#4b5563] mt-1">
            Spare parts stock, reorder alerts &amp; inventory tracking.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            onClick={() => {
              const defaultP = parts[0] || null;
              if (defaultP) {
                setMovementPart(defaultP);
                setMovementForm({
                  type: 'IN',
                  quantity: 1,
                  reason: 'Stock Inward Purchase',
                  vehicleRegNo: '',
                  supplier: defaultP.supplier || 'Raipur Petro Distributors'
                });
                setIsMovementModalOpen(true);
              } else {
                alert('Please add a spare part first before recording stock movement.');
              }
            }}
            className="inline-flex items-center gap-2 px-4 py-2.5 bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold rounded-lg shadow-sm transition-colors"
          >
            <ArrowDownLeft size={15} />
            <span>+ Quick Stock Inward</span>
          </button>

          <button
            onClick={() => {
              setSelectedPart(null);
              setPartForm({
                partName: '',
                sku: `SKU-${Math.floor(1000 + Math.random() * 9000)}`,
                category: 'Lubricants & Oils',
                compatibleModel: 'Universal',
                quantity: 0,
                minStock: 3,
                purchasePrice: 0,
                sellingPrice: 0,
                supplier: 'Raipur Petro Distributors',
                supplierPhone: '',
                location: 'Bay A1',
                notes: ''
              });
              setIsAddEditOpen(true);
            }}
            className="inline-flex items-center gap-2 px-4 py-2.5 bg-[#c81e1e] hover:bg-[#a61717] text-white text-xs font-bold rounded-lg shadow-sm transition-colors"
          >
            <Plus size={15} />
            <span>+ Add New Spare Part</span>
          </button>
        </div>
      </div>

      {/* Metric Cards — Spacious & Balanced */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5 sm:gap-6">
        <div className="settings-card panel-card rounded-2xl p-5 sm:p-6 shadow-xs border">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-[#374151] dark:text-slate-300 uppercase tracking-wider">Registered SKUs</span>
            <span className="p-2 rounded-xl bg-blue-50 dark:bg-blue-950/60 text-[#1d4ed8] dark:text-blue-400 border border-blue-200 dark:border-blue-900/40"><Package size={18} /></span>
          </div>
          <div className="text-3xl font-black text-[#1d4ed8] dark:text-blue-400 mt-3 num-tabular">{totalSKUs}</div>
          <div className="text-xs font-semibold text-[#4b5563] dark:text-slate-400 mt-1">Active spare part categories</div>
        </div>

        <div className="settings-card panel-card rounded-2xl p-5 sm:p-6 shadow-xs border">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-[#374151] dark:text-slate-300 uppercase tracking-wider">Total Physical Quantity</span>
            <span className="p-2 rounded-xl bg-teal-50 dark:bg-teal-950/60 text-[#0f766e] dark:text-teal-400 border border-teal-200 dark:border-teal-900/40"><Layers size={18} /></span>
          </div>
          <div className="text-3xl font-black text-[#0f766e] dark:text-teal-400 mt-3 num-tabular">{totalUnits} Units</div>
          <div className="text-xs font-semibold text-[#4b5563] dark:text-slate-400 mt-1">Units on hand in warehouse</div>
        </div>

        <div className="settings-card panel-card rounded-2xl p-5 sm:p-6 shadow-xs border">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-[#374151] dark:text-slate-300 uppercase tracking-wider">Inventory Capital Valuation</span>
            <span className="p-2 rounded-xl bg-purple-50 dark:bg-purple-950/60 text-[#7e22ce] dark:text-purple-400 border border-purple-200 dark:border-purple-900/40"><DollarSign size={18} /></span>
          </div>
          <div className="text-3xl font-black text-[#7e22ce] dark:text-purple-400 mt-3 num-tabular">
            ₹{totalValuation.toLocaleString('en-IN')}
          </div>
          <div className="text-xs font-semibold text-[#4b5563] dark:text-slate-400 mt-1">Total purchasing capital tied up</div>
        </div>

        <div className="settings-card panel-card rounded-2xl p-5 sm:p-6 shadow-xs border">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-[#374151] dark:text-slate-300 uppercase tracking-wider">Low Stock Alerts</span>
            <span className={`p-2 rounded-xl ${lowStockCount > 0 ? 'bg-red-50 dark:bg-red-950/60 text-[#c81e1e] dark:text-red-400 border border-red-200 dark:border-red-900/40' : 'bg-emerald-50 dark:bg-emerald-950/60 text-[#15803d] dark:text-emerald-400 border border-emerald-200 dark:border-emerald-900/40'}`}><AlertTriangle size={18} /></span>
          </div>
          <div className={`text-3xl font-black mt-3 num-tabular ${lowStockCount > 0 ? 'text-[#c81e1e] dark:text-red-400' : 'text-[#15803d] dark:text-emerald-400'}`}>{lowStockCount} SKUs</div>
          <div className="text-xs font-semibold text-[#4b5563] dark:text-slate-400 mt-1">{lowStockCount > 0 ? 'Reorder threshold reached' : 'Stock levels healthy'}</div>
        </div>
      </div>

      {/* Filters Bar */}
      <div className="settings-card panel-card rounded-2xl p-4 sm:p-5 shadow-xs border flex flex-col sm:flex-row items-center justify-between gap-4">
        <div className="relative w-full sm:w-80">
          <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#8a8882]" />
          <input
            type="text"
            placeholder="Search by Part Name, SKU, Supplier..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-8 pr-3 py-1.5 text-xs bg-[#f6f6f4] border border-[#e5e4de] rounded-md focus:outline-none focus:border-[#c81e1e]"
          />
        </div>

        <div className="flex items-center gap-2 w-full sm:w-auto">
          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="text-xs bg-[#f6f6f4] border border-[#e5e4de] rounded-md px-2.5 py-1.5 focus:outline-none"
          >
            {CATEGORIES.map(c => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>

          <button
            onClick={() => setLowStockFilter(!lowStockFilter)}
            className={`px-3 py-1.5 rounded-md text-xs font-semibold border transition-colors ${
              lowStockFilter 
                ? 'bg-[#c81e1e] text-white border-[#c81e1e]' 
                : 'bg-[#f6f6f4] text-[#75736d] border-[#e5e4de] hover:bg-white'
            }`}
          >
            {lowStockFilter ? 'Showing Low Stock' : 'Filter Low Stock'}
          </button>
        </div>
      </div>

      {/* SECTION BANNER: Auto Spare Parts Catalog */}
      <div className="flex items-center justify-between px-4 py-3 bg-teal-50/70 dark:bg-teal-950/40 border border-teal-200/70 dark:border-teal-900/40 rounded-xl shadow-2xs">
        <div className="flex items-center gap-2.5">
          <span className="w-2.5 h-2.5 rounded-full bg-[#0d9488]"></span>
          <h2 className="text-[0.82rem] font-bold text-teal-950 dark:text-teal-200 uppercase tracking-wider">
            Spare Parts Catalog &amp; Warehouse Bin Register
          </h2>
          <span className="text-xs font-semibold px-2 py-0.5 rounded-md bg-teal-100/80 dark:bg-teal-900/60 text-teal-800 dark:text-teal-300">
            {filteredParts.length} SKUs Listed
          </span>
        </div>
        <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
          Stock In/Out &amp; Reorder Thresholds
        </div>
      </div>

      {/* Table */}
      <div className="bg-white border border-[#e5e4de] rounded-lg shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-[#f6f6f4] border-b border-[#e5e4de] text-[#75736d] uppercase font-semibold">
                <th className="py-3 px-3.5">SKU / Code</th>
                <th className="py-3 px-3.5">Part Name & Category</th>
                <th className="py-3 px-3.5">Supplier</th>
                <th className="py-3 px-3.5 text-right">Purchase Price</th>
                <th className="py-3 px-3.5 text-right">Selling Price</th>
                <th className="py-3 px-3.5 text-center">Stock on Hand</th>
                <th className="py-3 px-3.5 text-center">Stock Status</th>
                <th className="py-3 px-3.5 text-right">Stock In / Out</th>
                <th className="py-3 px-3.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#e5e4de]">
              {loading ? (
                <tr>
                  <td colSpan="9" className="text-center py-8 text-[#8a8882]">
                    Loading parts inventory from MongoDB Atlas...
                  </td>
                </tr>
              ) : filteredParts.length === 0 ? (
                <tr>
                  <td colSpan="9" className="text-center py-8 text-[#8a8882]">
                    No spare parts found. Click "+ Add New Spare Part" to create your inventory.
                  </td>
                </tr>
              ) : (
                filteredParts.map(p => {
                  const qty = Number(p.quantity !== undefined ? p.quantity : (p.stock || 0));
                  const min = Number(p.minStock || p.minimumStock || 3);
                  const isLow = qty <= min;
                  const cost = Number(p.purchasePrice || p.unitCost || 0);
                  const sell = Number(p.sellingPrice || 0);

                  return (
                    <tr key={p._id || p.partId} className="hover:bg-[#faf9f6] transition-colors">
                      <td className="py-3 px-3.5 font-mono font-bold text-[#141413]">
                        {p.sku || p.partNo || p.partId}
                      </td>
                      <td className="py-3 px-3.5">
                        <div className="font-bold text-sm text-[#141413]">{p.partName || p.name}</div>
                        <div className="text-xs text-[#8a8882]">{p.category} · {p.compatibleModel || 'Universal'}</div>
                      </td>
                      <td className="py-3 px-3.5 text-[#75736d]">
                        <div className="font-medium">{p.supplier || 'Local Distributor'}</div>
                        <div className="text-xs text-[#8a8882]">{p.location || 'Bay A1'}</div>
                      </td>
                      <td className="py-3 px-3.5 text-right font-semibold text-[#141413] num-tabular">
                        ₹{cost.toLocaleString('en-IN')}
                      </td>
                      <td className="py-3 px-3.5 text-right font-bold text-emerald-700 dark:text-emerald-400 num-tabular">
                        ₹{sell.toLocaleString('en-IN')}
                      </td>
                      <td className="py-3 px-3.5 text-center font-black text-sm text-[#141413] num-tabular">
                        {qty}
                      </td>
                      <td className="py-3 px-3.5 text-center">
                        <span className={`inline-flex items-center px-2 py-0.5 rounded text-[0.68rem] font-semibold border ${
                          isLow 
                            ? 'bg-red-50 text-red-700 border-red-200' 
                            : 'bg-emerald-50 text-emerald-700 border-emerald-200'
                        }`}>
                          {isLow ? `Low Stock (Min ${min})` : 'Adequate'}
                        </span>
                      </td>
                      <td className="py-3 px-3.5 text-right">
                        <button
                          onClick={() => {
                            setMovementPart(p);
                            setMovementForm({
                              type: 'IN',
                              quantity: 1,
                              reason: 'Stock Inward Purchase',
                              vehicleRegNo: '',
                              supplier: p.supplier || ''
                            });
                            setIsMovementModalOpen(true);
                          }}
                          className="px-2.5 py-1 text-[0.7rem] font-semibold rounded bg-[#f6f6f4] hover:bg-[#141413] hover:text-white border border-[#e5e4de] transition-colors"
                        >
                          ± Adjust Stock
                        </button>
                      </td>
                      <td className="py-3 px-3.5 text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            onClick={() => {
                              setHistoryPart(p);
                              setIsHistoryOpen(true);
                            }}
                            title="View Stock Movement Audit Trail"
                            className="p-1 rounded bg-[#f6f6f4] hover:bg-red-50 hover:text-[#c81e1e] text-[#141413] transition-colors"
                          >
                            <History size={13} />
                          </button>
                          <button
                            onClick={() => {
                              setSelectedPart(p);
                              setPartForm({
                                partName: p.partName || p.name || '',
                                sku: p.sku || p.partNo || '',
                                category: p.category || 'Lubricants & Oils',
                                compatibleModel: p.compatibleModel || 'Universal',
                                quantity: qty,
                                minStock: min,
                                purchasePrice: cost,
                                sellingPrice: sell,
                                supplier: p.supplier || '',
                                supplierPhone: p.supplierPhone || '',
                                location: p.location || 'Bay A1',
                                notes: p.notes || ''
                              });
                              setIsAddEditOpen(true);
                            }}
                            title="Edit Part"
                            className="p-1 rounded bg-[#f6f6f4] hover:bg-[#e5e4de] text-[#141413] transition-colors"
                          >
                            <Edit size={13} />
                          </button>
                          {canDeleteRecord(currentUser?.role) && (
                            <button
                              onClick={() => handleDelete(p._id || p.partId)}
                              title="Delete Part (Admin Only)"
                              className="p-1 rounded bg-red-50 hover:bg-red-100 text-red-700 transition-colors"
                            >
                              <Trash2 size={13} />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modal: Add / Edit Part */}
      {isAddEditOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4 overflow-y-auto">
          <div className="bg-white rounded-lg shadow-2xl border border-[#262523] w-full max-w-lg my-8 overflow-hidden animate-in fade-in zoom-in-95 duration-150">
            <div className="flex items-center justify-between px-5 py-3.5 bg-[#141413] text-white">
              <div className="flex items-center gap-2">
                <Package size={17} className="text-[#c81e1e]" />
                <h2 className="text-sm font-semibold tracking-wide">
                  {selectedPart ? 'Edit Spare Part Details' : 'Add New Auto Part to Inventory'}
                </h2>
              </div>
              <button 
                onClick={() => setIsAddEditOpen(false)}
                className="text-[#8a8882] hover:text-white transition-colors"
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleSavePart} className="p-5 space-y-4 max-h-[80vh] overflow-y-auto text-xs">
              {error && (
                <div className="p-3 bg-red-50 border border-red-200 text-red-700 rounded-md">
                  {error}
                </div>
              )}

              <div>
                <label className="block text-[0.72rem] font-medium text-[#75736d] mb-1">Part Name *</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Hero 4T Plus 10W-30 Engine Oil"
                  value={partForm.partName}
                  onChange={(e) => setPartForm({ ...partForm, partName: e.target.value })}
                  className="w-full px-2.5 py-1.5 bg-[#f6f6f4] border border-[#e5e4de] rounded focus:outline-none focus:border-[#c81e1e]"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[0.72rem] font-medium text-[#75736d] mb-1">SKU / Part Code</label>
                  <input
                    type="text"
                    value={partForm.sku}
                    onChange={(e) => setPartForm({ ...partForm, sku: e.target.value })}
                    className="w-full px-2.5 py-1.5 bg-[#f6f6f4] border border-[#e5e4de] rounded font-mono focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[0.72rem] font-medium text-[#75736d] mb-1">Category</label>
                  <select
                    value={partForm.category}
                    onChange={(e) => setPartForm({ ...partForm, category: e.target.value })}
                    className="w-full px-2.5 py-1.5 bg-[#f6f6f4] border border-[#e5e4de] rounded focus:outline-none"
                  >
                    {CATEGORIES.filter(c => c !== 'All').map(c => (
                      <option key={c} value={c}>{c}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-[0.72rem] font-medium text-[#75736d] mb-1">Quantity on Hand</label>
                  <input
                    type="number"
                    value={partForm.quantity}
                    onChange={(e) => setPartForm({ ...partForm, quantity: Number(e.target.value) })}
                    className="w-full px-2.5 py-1.5 bg-[#f6f6f4] border border-[#e5e4de] rounded font-bold focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[0.72rem] font-medium text-[#75736d] mb-1">Min Reorder Alert</label>
                  <input
                    type="number"
                    value={partForm.minStock}
                    onChange={(e) => setPartForm({ ...partForm, minStock: Number(e.target.value) })}
                    className="w-full px-2.5 py-1.5 bg-[#f6f6f4] border border-[#e5e4de] rounded focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[0.72rem] font-medium text-[#75736d] mb-1">Warehouse Bay</label>
                  <input
                    type="text"
                    value={partForm.location}
                    onChange={(e) => setPartForm({ ...partForm, location: e.target.value })}
                    className="w-full px-2.5 py-1.5 bg-[#f6f6f4] border border-[#e5e4de] rounded focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[0.72rem] font-medium text-[#75736d] mb-1">Purchase Cost (₹) *</label>
                  <input
                    type="number"
                    value={partForm.purchasePrice}
                    onChange={(e) => setPartForm({ ...partForm, purchasePrice: Number(e.target.value) })}
                    className="w-full px-2.5 py-1.5 bg-[#f6f6f4] border border-[#e5e4de] rounded focus:outline-none font-semibold"
                  />
                </div>
                <div>
                  <label className="block text-[0.72rem] font-medium text-[#75736d] mb-1">Selling Price (₹)</label>
                  <input
                    type="number"
                    value={partForm.sellingPrice}
                    onChange={(e) => setPartForm({ ...partForm, sellingPrice: Number(e.target.value) })}
                    className="w-full px-2.5 py-1.5 bg-[#f6f6f4] border border-[#e5e4de] rounded focus:outline-none font-semibold text-emerald-700"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[0.72rem] font-medium text-[#75736d] mb-1">Supplier Name</label>
                  <input
                    type="text"
                    value={partForm.supplier}
                    onChange={(e) => setPartForm({ ...partForm, supplier: e.target.value })}
                    className="w-full px-2.5 py-1.5 bg-[#f6f6f4] border border-[#e5e4de] rounded focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[0.72rem] font-medium text-[#75736d] mb-1">Compatible Model</label>
                  <input
                    type="text"
                    value={partForm.compatibleModel}
                    onChange={(e) => setPartForm({ ...partForm, compatibleModel: e.target.value })}
                    className="w-full px-2.5 py-1.5 bg-[#f6f6f4] border border-[#e5e4de] rounded focus:outline-none"
                  />
                </div>
              </div>

              <div className="flex items-center justify-end gap-3 pt-3 border-t border-[#e5e4de]">
                <button
                  type="button"
                  onClick={() => setIsAddEditOpen(false)}
                  className="px-4 py-2 border border-[#e5e4de] rounded text-[#75736d] hover:bg-[#f6f6f4] transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-5 py-2 bg-[#c81e1e] hover:bg-[#a61717] text-white rounded font-semibold transition-colors"
                >
                  {submitting ? 'Saving...' : 'Save Part Record'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Adjust Stock Movement (Stock In / Stock Out) */}
      {isMovementModalOpen && movementPart && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4 overflow-y-auto">
          <div className="bg-white rounded-lg shadow-2xl border border-[#262523] w-full max-w-md my-8 overflow-hidden animate-in fade-in zoom-in-95 duration-150">
            <div className="flex items-center justify-between px-5 py-3.5 bg-[#141413] text-white">
              <div className="flex items-center gap-2">
                <Layers size={17} className="text-[#c81e1e]" />
                <h2 className="text-sm font-semibold tracking-wide">
                  Adjust Stock: {movementPart.partName || movementPart.name}
                </h2>
              </div>
              <button 
                onClick={() => setIsMovementModalOpen(false)}
                className="text-[#8a8882] hover:text-white transition-colors"
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleSaveMovement} className="p-5 space-y-4 text-xs">
              {error && (
                <div className="p-3 bg-red-50 border border-red-200 text-red-700 rounded-md">
                  {error}
                </div>
              )}

              <div>
                <label className="block text-[0.72rem] font-medium text-[#75736d] mb-1">Target Spare Part *</label>
                <select
                  value={movementPart._id || movementPart.partId}
                  onChange={(e) => {
                    const selected = parts.find(p => (p._id === e.target.value || p.partId === e.target.value));
                    if (selected) {
                      setMovementPart(selected);
                      setMovementForm({ ...movementForm, supplier: selected.supplier || movementForm.supplier });
                    }
                  }}
                  className="w-full px-2.5 py-1.5 bg-[#f6f6f4] border border-[#e5e4de] rounded font-semibold text-xs focus:outline-none"
                >
                  {parts.map(p => (
                    <option key={p._id || p.partId} value={p._id || p.partId}>
                      {p.partName || p.name} (In Stock: {p.quantity !== undefined ? p.quantity : (p.stock || 0)} | SKU: {p.sku || p.partNo})
                    </option>
                  ))}
                </select>
              </div>

              <div className="p-3 bg-[#f6f6f4] rounded border border-[#e5e4de] flex items-center justify-between">
                <span className="text-[#75736d]">Current Physical Stock:</span>
                <span className="font-bold text-sm text-[#141413]">
                  {Number(movementPart.quantity !== undefined ? movementPart.quantity : (movementPart.stock || 0))} units
                </span>
              </div>

              <div>
                <label className="block text-[0.72rem] font-medium text-[#75736d] mb-1">Movement Type *</label>
                <div className="grid grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={() => setMovementForm({ ...movementForm, type: 'IN', reason: 'Stock Inward Purchase' })}
                    className={`py-2 px-3 rounded font-semibold border flex items-center justify-center gap-1.5 ${
                      movementForm.type === 'IN' 
                        ? 'bg-emerald-600 text-white border-emerald-600' 
                        : 'bg-[#f6f6f4] text-[#75736d] border-[#e5e4de]'
                    }`}
                  >
                    <ArrowDownLeft size={14} />
                    <span>Stock IN (+)</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setMovementForm({ ...movementForm, type: 'OUT', reason: 'Fitted to Vehicle' })}
                    className={`py-2 px-3 rounded font-semibold border flex items-center justify-center gap-1.5 ${
                      movementForm.type === 'OUT' 
                        ? 'bg-[#c81e1e] text-white border-[#c81e1e]' 
                        : 'bg-[#f6f6f4] text-[#75736d] border-[#e5e4de]'
                    }`}
                  >
                    <ArrowUpRight size={14} />
                    <span>Stock OUT (-)</span>
                  </button>
                </div>
              </div>

              <div>
                <label className="block text-[0.72rem] font-medium text-[#75736d] mb-1">Quantity *</label>
                <input
                  type="number"
                  min="1"
                  required
                  value={movementForm.quantity}
                  onChange={(e) => setMovementForm({ ...movementForm, quantity: Number(e.target.value) })}
                  className="w-full px-2.5 py-1.5 bg-[#f6f6f4] border border-[#e5e4de] rounded font-bold text-sm focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-[0.72rem] font-medium text-[#75736d] mb-1">Reason / Reference</label>
                <input
                  type="text"
                  placeholder="e.g. Inward consignment from Supplier, or fitted for repair"
                  value={movementForm.reason}
                  onChange={(e) => setMovementForm({ ...movementForm, reason: e.target.value })}
                  className="w-full px-2.5 py-1.5 bg-[#f6f6f4] border border-[#e5e4de] rounded focus:outline-none"
                />
              </div>

              {movementForm.type === 'OUT' && (
                <div>
                  <label className="block text-[0.72rem] font-medium text-[#75736d] mb-1">Vehicle Reg No. (Vehicle Usage Link)</label>
                  <input
                    type="text"
                    placeholder="e.g. CG-04-MB-1234"
                    value={movementForm.vehicleRegNo}
                    onChange={(e) => setMovementForm({ ...movementForm, vehicleRegNo: e.target.value.toUpperCase() })}
                    className="w-full px-2.5 py-1.5 bg-[#f6f6f4] border border-[#e5e4de] rounded font-mono font-bold text-[#c81e1e] focus:outline-none"
                  />
                  <p className="text-[0.68rem] text-[#8a8882] mt-1">Linking registration will auto-update vehicle refurbishment costs.</p>
                </div>
              )}

              <div className="flex items-center justify-end gap-3 pt-3 border-t border-[#e5e4de]">
                <button
                  type="button"
                  onClick={() => setIsMovementModalOpen(false)}
                  className="px-4 py-2 border border-[#e5e4de] rounded text-[#75736d] hover:bg-[#f6f6f4] transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-5 py-2 bg-[#141413] hover:bg-[#262523] text-white rounded font-semibold transition-colors"
                >
                  {submitting ? 'Recording...' : 'Confirm Movement'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Movement History / Audit Trail Modal */}
      {isHistoryOpen && historyPart && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4 overflow-y-auto">
          <div className="bg-white rounded-lg shadow-2xl border border-[#262523] w-full max-w-xl my-8 overflow-hidden animate-in fade-in zoom-in-95 duration-150">
            <div className="flex items-center justify-between px-5 py-3.5 bg-[#141413] text-white">
              <div className="flex items-center gap-2">
                <History size={17} className="text-[#c81e1e]" />
                <h2 className="text-sm font-semibold tracking-wide">
                  Stock Movements: {historyPart.partName || historyPart.name} ({historyPart.sku})
                </h2>
              </div>
              <button 
                onClick={() => setIsHistoryOpen(false)}
                className="text-[#8a8882] hover:text-white transition-colors"
              >
                <X size={18} />
              </button>
            </div>

            <div className="p-5 space-y-4 max-h-[80vh] overflow-y-auto text-xs">
              <div className="flex items-center justify-between p-3 bg-[#f6f6f4] rounded border border-[#e5e4de]">
                <div>
                  <div className="font-bold text-[#141413]">{historyPart.partName || historyPart.name}</div>
                  <div className="text-[0.68rem] text-[#8a8882]">{historyPart.category} · {historyPart.supplier}</div>
                </div>
                <div className="text-right">
                  <div className="text-lg font-bold text-[#141413]">
                    {Number(historyPart.quantity !== undefined ? historyPart.quantity : (historyPart.stock || 0))} units
                  </div>
                  <div className="text-[0.68rem] text-emerald-700 font-semibold">Active Inventory</div>
                </div>
              </div>

              <div>
                <h3 className="font-bold text-[#141413] uppercase tracking-wider text-[0.72rem] mb-2">
                  Stock Movement Log
                </h3>

                {historyPart.stockMovements?.length > 0 ? (
                  <div className="space-y-2">
                    {historyPart.stockMovements.map((m, idx) => (
                      <div key={idx} className="p-2.5 bg-white border border-[#e5e4de] rounded flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <span className={`px-2 py-0.5 rounded text-[0.68rem] font-bold ${
                            m.type === 'IN' ? 'bg-emerald-50 text-emerald-700' : 'bg-red-50 text-red-700'
                          }`}>
                            {m.type === 'IN' ? '+ Stock IN' : '- Stock OUT'}
                          </span>
                          <div>
                            <div className="font-medium text-[#141413]">{m.reason}</div>
                            {m.vehicleRegNo && (
                              <div className="text-[0.68rem] font-mono text-[#c81e1e] font-bold">
                                Fitted to: {m.vehicleRegNo}
                              </div>
                            )}
                          </div>
                        </div>
                        <div className="text-right">
                          <div className="font-bold text-[#141413]">{m.quantity} units</div>
                          <div className="text-[0.68rem] text-[#8a8882]">
                            {m.date ? new Date(m.date).toLocaleDateString('en-IN') : ''}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="p-4 bg-[#faf9f6] border border-[#e5e4de] rounded text-[#8a8882] text-center">
                    No individual stock movements recorded yet. Opening balance: {historyPart.quantity || 0} units.
                  </div>
                )}
              </div>

              <div className="flex justify-end pt-2">
                <button
                  type="button"
                  onClick={() => setIsHistoryOpen(false)}
                  className="px-4 py-1.5 bg-[#141413] text-white rounded font-medium hover:bg-[#262523] transition-colors"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
