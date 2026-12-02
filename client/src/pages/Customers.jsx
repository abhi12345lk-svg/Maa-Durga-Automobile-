import React, { useState, useEffect, useMemo } from 'react';
import { 
  Users, UserCheck, ShoppingBag, Plus, Search, Filter, 
  Phone, MapPin, FileText, Edit, Trash2, Eye, ChevronRight, 
  X, Car, Clock, CheckCircle2, Building
} from 'lucide-react';
import { api } from '../api';
import { canDeleteRecord } from '../utils/permissions';
import { openWhatsApp } from '../utils/whatsapp';

export default function Customers({ onViewHistory, currentUser }) {
  const [activePartyTab, setActivePartyTab] = useState('CUSTOMERS'); // 'CUSTOMERS' or 'SELLERS'
  const [parties, setParties] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [selectedParty, setSelectedParty] = useState(null);
  const [isHistoryOpen, setIsHistoryOpen] = useState(false);
  const [historyData, setHistoryData] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const [formData, setFormData] = useState({
    name: '',
    mobile: '',
    alternateNumber: '',
    address: '',
    city: 'Raipur',
    state: 'Chhattisgarh',
    pincode: '492001',
    partyType: 'CUSTOMER',
    remarks: ''
  });

  const fetchParties = async () => {
    try {
      setLoading(true);
      const res = await api.getCustomers();
      const list = res?.data || (Array.isArray(res) ? res : []);
      setParties(list);
    } catch (err) {
      console.error('Failed to load customers/sellers:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchParties();
    const handleSync = () => fetchParties();
    window.addEventListener('mda_data_sync', handleSync);
    return () => window.removeEventListener('mda_data_sync', handleSync);
  }, []);

  const filteredParties = useMemo(() => {
    return parties.filter(p => {
      const isSeller = p.partyType === 'SELLER' || p.partyType === 'BOTH';
      const isCustomer = p.partyType === 'CUSTOMER' || p.partyType === 'BOTH' || !p.partyType;
      
      const tabMatch = activePartyTab === 'SELLERS' ? isSeller : isCustomer;
      const q = search.toLowerCase();
      const searchMatch = !q ||
        (p.name || '').toLowerCase().includes(q) ||
        (p.mobile || p.phone || '').toLowerCase().includes(q) ||
        (p.alternateNumber || '').toLowerCase().includes(q) ||
        (p.city || '').toLowerCase().includes(q) ||
        (p.customerId || '').toLowerCase().includes(q);

      return tabMatch && searchMatch;
    });
  }, [parties, activePartyTab, search]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!formData.name || !formData.mobile) {
      setError('Please provide Name and Mobile Number.');
      return;
    }
    setError('');
    setSubmitting(true);
    try {
      if (selectedParty && selectedParty._id) {
        await api.updateCustomer(selectedParty._id, formData);
      } else {
        await api.createCustomer({
          ...formData,
          partyType: activePartyTab === 'SELLERS' ? 'SELLER' : 'CUSTOMER'
        });
      }
      setIsModalOpen(false);
      setSelectedParty(null);
      await fetchParties();
    } catch (err) {
      setError(err.message || 'Failed to save party record');
    } finally {
      setSubmitting(false);
    }
  };

  const handleEdit = (p) => {
    setSelectedParty(p);
    setFormData({
      name: p.name || '',
      mobile: p.mobile || p.phone || '',
      alternateNumber: p.alternateNumber || '',
      address: p.address || '',
      city: p.city || 'Raipur',
      state: p.state || 'Chhattisgarh',
      pincode: p.pincode || '492001',
      partyType: p.partyType || (activePartyTab === 'SELLERS' ? 'SELLER' : 'CUSTOMER'),
      remarks: p.remarks || p.notes || ''
    });
    setIsModalOpen(true);
  };

  const handleDelete = async (id) => {
    if (window.confirm('Delete this stakeholder profile?')) {
      try {
        await api.deleteCustomer(id);
        await fetchParties();
      } catch (err) {
        alert(err.message || 'Failed to delete');
      }
    }
  };

  const handleViewHistory = async (party) => {
    try {
      const fullProfile = await api.get(`/customers/${party._id || party.customerId}`);
      setHistoryData(fullProfile);
      setIsHistoryOpen(true);
    } catch {
      setHistoryData(party);
      setIsHistoryOpen(true);
    }
  };

  const customersCount = parties.filter(p => p.partyType === 'CUSTOMER' || p.partyType === 'BOTH' || !p.partyType).length;
  const sellersCount = parties.filter(p => p.partyType === 'SELLER' || p.partyType === 'BOTH').length;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-[#262523]">
        <div>
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#8a8882]">
            <span>CRM & Stakeholders</span>
            <ChevronRight size={12} />
            <span className="text-[#c81e1e]">Directory</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold text-[#141413] tracking-tight mt-1">
            Customer & Seller Management
          </h1>
          <p className="text-[0.875rem] font-medium text-[#4b5563] mt-1">
            Buyer &amp; seller directory with deal history.
          </p>
        </div>

        <button
          onClick={() => {
            setSelectedParty(null);
            setFormData({
              name: '',
              mobile: '',
              alternateNumber: '',
              address: '',
              city: 'Raipur',
              state: 'Chhattisgarh',
              pincode: '492001',
              partyType: activePartyTab === 'SELLERS' ? 'SELLER' : 'CUSTOMER',
              remarks: ''
            });
            setIsModalOpen(true);
          }}
          className="inline-flex items-center gap-2 px-4 py-2 bg-[#c81e1e] hover:bg-[#a61717] text-white text-xs font-semibold rounded-md shadow-sm transition-colors"
        >
          <Plus size={15} />
          <span>{activePartyTab === 'SELLERS' ? '+ Add New Seller' : '+ Add New Customer'}</span>
        </button>
      </div>

      {/* Tabs Switcher: Customers vs Sellers */}
      <div className="flex items-center gap-3 border-b border-[#e5e4de] pb-1">
        <button
          onClick={() => setActivePartyTab('CUSTOMERS')}
          className={`pb-2 px-3 text-[0.875rem] font-bold transition-colors relative flex items-center gap-2 ${
            activePartyTab === 'CUSTOMERS'
              ? 'text-[#c81e1e] border-b-2 border-[#c81e1e]'
              : 'text-[#4b5563] hover:text-[#141413]'
          }`}
        >
          <UserCheck size={16} />
          <span>Customers (Buyers)</span>
          <span className="px-2 py-0.5 rounded-full text-[0.75rem] bg-[#eff6ff] text-[#1d4ed8] font-extrabold">
            {customersCount}
          </span>
        </button>

        <button
          onClick={() => setActivePartyTab('SELLERS')}
          className={`pb-2 px-3 text-[0.875rem] font-bold transition-colors relative flex items-center gap-2 ${
            activePartyTab === 'SELLERS'
              ? 'text-[#c81e1e] border-b-2 border-[#c81e1e]'
              : 'text-[#4b5563] hover:text-[#141413]'
          }`}
        >
          <ShoppingBag size={16} />
          <span>Vehicle Sellers (Suppliers)</span>
          <span className="px-2 py-0.5 rounded-full text-[0.75rem] bg-[#fff7ed] text-[#c2410c] font-extrabold">
            {sellersCount}
          </span>
        </button>
      </div>

      {/* Search and Filters */}
      <div className="bg-white border border-[#e5e4de] rounded-lg p-3 shadow-sm flex flex-col sm:flex-row items-center justify-between gap-3">
        <div className="relative w-full sm:w-80">
          <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#8a8882]" />
          <input
            type="text"
            placeholder={`Search ${activePartyTab === 'SELLERS' ? 'sellers' : 'customers'} by name, mobile, city...`}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-8 pr-3 py-1.5 text-xs bg-[#f6f6f4] border border-[#e5e4de] rounded-md focus:outline-none focus:border-[#c81e1e]"
          />
        </div>

        <div className="text-xs text-[#75736d]">
          Showing {filteredParties.length} {activePartyTab === 'SELLERS' ? 'registered sellers' : 'registered customers'}
        </div>
      </div>

      {/* SECTION BANNER: Stakeholder Directory Register */}
      <div className="flex items-center justify-between px-4 py-3 bg-slate-100/80 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700/60 rounded-xl shadow-2xs">
        <div className="flex items-center gap-2.5">
          <span className="w-2.5 h-2.5 rounded-full bg-[#475569]"></span>
          <h2 className="text-[0.82rem] font-bold text-slate-900 dark:text-slate-100 uppercase tracking-wider">
            {activePartyTab === 'SELLERS' ? 'Vehicle Sellers & Suppliers Register' : 'Vehicle Buyers & Customers Directory'}
          </h2>
          <span className="text-xs font-semibold px-2 py-0.5 rounded-md bg-slate-200/80 dark:bg-slate-700/80 text-slate-800 dark:text-slate-200">
            {filteredParties.length} Profiles
          </span>
        </div>
        <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
          KYC Profiles &amp; Historical Handshake Records
        </div>
      </div>

      {/* Data Table */}
      <div className="bg-white border border-[#e5e4de] rounded-lg shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-[#f6f6f4] border-b border-[#e5e4de] text-[#75736d] uppercase font-semibold">
                <th className="py-3 px-3.5">ID / Code</th>
                <th className="py-3 px-3.5">Full Name</th>
                <th className="py-3 px-3.5">Primary Mobile</th>
                <th className="py-3 px-3.5">Alternate Mobile</th>
                <th className="py-3 px-3.5">Address & City</th>
                <th className="py-3 px-3.5">Category</th>
                <th className="py-3 px-3.5">Remarks / KYC</th>
                <th className="py-3 px-3.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#e5e4de]">
              {loading ? (
                <tr>
                  <td colSpan="8" className="text-center py-8 text-[#8a8882]">
                    Loading directory from MongoDB Atlas...
                  </td>
                </tr>
              ) : filteredParties.length === 0 ? (
                <tr>
                  <td colSpan="8" className="text-center py-8 text-[#8a8882]">
                    No {activePartyTab === 'SELLERS' ? 'sellers' : 'customers'} found. Click "+ Add" to create a profile.
                  </td>
                </tr>
              ) : (
                filteredParties.map(p => {
                  const partyType = p.partyType || 'CUSTOMER';
                  return (
                    <tr key={p._id || p.customerId} className="hover:bg-[#faf9f6] transition-colors">
                      <td className="py-3 px-3.5 font-bold text-[#141413]">
                        {p.customerId || 'MDA-ID'}
                      </td>
                      <td className="py-3 px-3.5">
                        <div className="font-bold text-sm text-[#141413]">{p.name}</div>
                        <div className="text-xs text-[#8a8882]">{p.email || ''}</div>
                      </td>
                      <td className="py-3 px-3.5 font-mono text-[#141413] font-bold text-sm">
                        {p.mobile || p.phone || 'N/A'}
                      </td>
                      <td className="py-3 px-3.5 font-mono text-[#75736d] text-xs font-medium">
                        {p.alternateNumber || 'None'}
                      </td>
                      <td className="py-3 px-3.5 text-[#75736d]">
                        <div className="font-medium">{p.address || 'Raipur'}</div>
                        <div className="text-xs text-[#8a8882]">{p.city || 'Raipur'}, {p.state || 'Chhattisgarh'}</div>
                      </td>
                      <td className="py-3 px-3.5">
                        <span className={`inline-flex items-center px-2.5 py-1 rounded text-xs font-bold border ${
                          partyType === 'SELLER' 
                            ? 'bg-amber-50 text-amber-700 border-amber-200' 
                            : partyType === 'BOTH'
                            ? 'bg-purple-50 text-purple-700 border-purple-200'
                            : 'bg-blue-50 text-blue-700 border-blue-200'
                        }`}>
                          {partyType === 'BOTH' ? 'Buyer & Seller' : (partyType === 'SELLER' ? 'Vehicle Seller' : 'Customer (Buyer)')}
                        </span>
                      </td>
                      <td className="py-3 px-3.5 text-[#75736d] max-w-xs truncate text-xs font-medium">
                        {p.remarks || p.notes || 'KYC Verified'}
                      </td>
                      <td className="py-3 px-3.5 text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          {(p.mobile || p.phone) && (
                            <button
                              onClick={() => openWhatsApp(p.mobile || p.phone, `Namaste ${p.name} ji, Maa Durga Automobile (Raipur) se sampark kar rahe hain.`)}
                              title="Send WhatsApp Message"
                              className="px-2 py-1 rounded bg-[#25D366]/10 hover:bg-[#25D366] text-[#15803d] hover:text-white font-semibold text-[0.68rem] transition-colors"
                            >
                              WhatsApp
                            </button>
                          )}
                          <button
                            onClick={() => handleViewHistory(p)}
                            title="View Vehicle Deal History"
                            className="inline-flex items-center gap-1 px-2 py-1 rounded bg-[#f6f6f4] hover:bg-red-50 hover:text-[#c81e1e] text-[#141413] font-semibold text-[0.68rem] transition-colors"
                          >
                            <Eye size={12} />
                            <span>History</span>
                          </button>
                          <button
                            onClick={() => handleEdit(p)}
                            title="Edit Profile"
                            className="p-1 rounded bg-[#f6f6f4] hover:bg-[#e5e4de] text-[#141413] transition-colors"
                          >
                            <Edit size={13} />
                          </button>
                          {canDeleteRecord(currentUser?.role) && (
                            <button
                              onClick={() => handleDelete(p._id || p.customerId)}
                              title="Delete Profile (Admin Only)"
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

      {/* Profile Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4 overflow-y-auto">
          <div className="bg-white rounded-lg shadow-2xl border border-[#262523] w-full max-w-lg my-8 overflow-hidden animate-in fade-in zoom-in-95 duration-150">
            <div className="flex items-center justify-between px-5 py-3.5 bg-[#141413] text-white">
              <div className="flex items-center gap-2">
                <Users size={17} className="text-[#c81e1e]" />
                <h2 className="text-sm font-semibold tracking-wide">
                  {selectedParty ? 'Edit Profile' : `Add New ${activePartyTab === 'SELLERS' ? 'Vehicle Seller' : 'Customer (Buyer)'}`}
                </h2>
              </div>
              <button 
                onClick={() => setIsModalOpen(false)}
                className="text-[#8a8882] hover:text-white transition-colors"
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="p-5 space-y-4 max-h-[80vh] overflow-y-auto text-xs">
              {error && (
                <div className="p-3 bg-red-50 border border-red-200 text-red-700 rounded-md">
                  {error}
                </div>
              )}

              <div>
                <label className="block text-[0.72rem] font-medium text-[#75736d] mb-1">Full Legal Name *</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Rameshwar Sahu"
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  className="w-full px-2.5 py-1.5 bg-[#f6f6f4] border border-[#e5e4de] rounded focus:outline-none focus:border-[#c81e1e]"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[0.72rem] font-medium text-[#75736d] mb-1">Primary Mobile *</label>
                  <input
                    type="tel"
                    required
                    placeholder="e.g. 9827100000"
                    value={formData.mobile}
                    onChange={(e) => setFormData({ ...formData, mobile: e.target.value })}
                    className="w-full px-2.5 py-1.5 bg-[#f6f6f4] border border-[#e5e4de] rounded focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[0.72rem] font-medium text-[#75736d] mb-1">Alternate Mobile</label>
                  <input
                    type="tel"
                    placeholder="Optional"
                    value={formData.alternateNumber}
                    onChange={(e) => setFormData({ ...formData, alternateNumber: e.target.value })}
                    className="w-full px-2.5 py-1.5 bg-[#f6f6f4] border border-[#e5e4de] rounded focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[0.72rem] font-medium text-[#75736d] mb-1">Street Address</label>
                <input
                  type="text"
                  placeholder="e.g. Pachpedi Naka / Fafadih"
                  value={formData.address}
                  onChange={(e) => setFormData({ ...formData, address: e.target.value })}
                  className="w-full px-2.5 py-1.5 bg-[#f6f6f4] border border-[#e5e4de] rounded focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-[0.72rem] font-medium text-[#75736d] mb-1">City</label>
                  <input
                    type="text"
                    value={formData.city}
                    onChange={(e) => setFormData({ ...formData, city: e.target.value })}
                    className="w-full px-2.5 py-1.5 bg-[#f6f6f4] border border-[#e5e4de] rounded focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[0.72rem] font-medium text-[#75736d] mb-1">State</label>
                  <input
                    type="text"
                    value={formData.state}
                    onChange={(e) => setFormData({ ...formData, state: e.target.value })}
                    className="w-full px-2.5 py-1.5 bg-[#f6f6f4] border border-[#e5e4de] rounded focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[0.72rem] font-medium text-[#75736d] mb-1">Pincode</label>
                  <input
                    type="text"
                    value={formData.pincode}
                    onChange={(e) => setFormData({ ...formData, pincode: e.target.value })}
                    className="w-full px-2.5 py-1.5 bg-[#f6f6f4] border border-[#e5e4de] rounded focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[0.72rem] font-medium text-[#75736d] mb-1">Remarks / Documents Checklist</label>
                <textarea
                  rows="2"
                  placeholder="e.g. Aadhaar copy received, PAN verified"
                  value={formData.remarks}
                  onChange={(e) => setFormData({ ...formData, remarks: e.target.value })}
                  className="w-full px-2.5 py-1.5 bg-[#f6f6f4] border border-[#e5e4de] rounded focus:outline-none"
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-3 border-t border-[#e5e4de]">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-4 py-2 border border-[#e5e4de] rounded text-[#75736d] hover:bg-[#f6f6f4] transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-5 py-2 bg-[#c81e1e] hover:bg-[#a61717] text-white rounded font-semibold transition-colors"
                >
                  {submitting ? 'Saving...' : 'Save Profile'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Vehicle History Drawer / Modal */}
      {isHistoryOpen && historyData && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4 overflow-y-auto">
          <div className="bg-white rounded-lg shadow-2xl border border-[#262523] w-full max-w-xl my-8 overflow-hidden animate-in fade-in zoom-in-95 duration-150">
            <div className="flex items-center justify-between px-5 py-3.5 bg-[#141413] text-white">
              <div className="flex items-center gap-2">
                <Car size={17} className="text-[#c81e1e]" />
                <h2 className="text-sm font-semibold tracking-wide">
                  Vehicle History: {historyData.name} ({historyData.customerId})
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
              {/* Profile Card */}
              <div className="bg-[#f6f6f4] p-3 rounded border border-[#e5e4de] flex items-center justify-between">
                <div>
                  <div className="font-bold text-[#141413] text-sm">{historyData.name}</div>
                  <div className="text-[#75736d] text-[0.72rem] mt-0.5">
                    📱 {historyData.mobile || historyData.phone} | 📍 {historyData.address}, {historyData.city}
                  </div>
                </div>
                <span className="px-2 py-0.5 rounded text-[0.68rem] font-bold bg-[#141413] text-white">
                  {historyData.partyType || 'CUSTOMER'}
                </span>
              </div>

              {/* Vehicles Sold to Dealership (If Seller) */}
              <div>
                <h3 className="font-bold text-[#141413] uppercase tracking-wider text-[0.72rem] mb-2 flex items-center gap-1.5">
                  <ShoppingBag size={14} className="text-[#c81e1e]" />
                  <span>Vehicles Sold to Dealership (Inward Purchases)</span>
                </h3>
                {historyData.vehicleHistory?.soldToDealership?.length > 0 ? (
                  <div className="space-y-2">
                    {historyData.vehicleHistory.soldToDealership.map(pur => (
                      <div key={pur._id || pur.purchaseId} className="p-2.5 bg-white border border-[#e5e4de] rounded flex items-center justify-between">
                        <div>
                          <div className="font-semibold text-[#141413]">
                            {pur.make && pur.model ? `${pur.make} ${pur.model}` : (pur.vehicleName || pur.model || 'Vehicle')}
                          </div>
                          <div className="text-[0.68rem] font-mono text-[#c81e1e] font-bold">{pur.registrationNumber || pur.registration_no}</div>
                        </div>
                        <div className="text-right">
                          <div className="font-bold text-[#141413]">₹{(pur.purchasePrice || pur.purchase_cost || 0).toLocaleString('en-IN')}</div>
                          <div className="text-[0.68rem] text-[#8a8882]">{pur.purchaseDate ? new Date(pur.purchaseDate).toLocaleDateString('en-IN') : ''}</div>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="p-3 bg-[#faf9f6] border border-[#e5e4de] rounded text-[#8a8882] text-center">
                    No vehicles recorded as sold by this party.
                  </div>
                )}
              </div>

              {/* Vehicles Purchased from Dealership (If Buyer) */}
              <div>
                <h3 className="font-bold text-[#141413] uppercase tracking-wider text-[0.72rem] mb-2 flex items-center gap-1.5">
                  <Car size={14} className="text-[#c81e1e]" />
                  <span>Vehicles Purchased from Dealership</span>
                </h3>
                {historyData.vehicleHistory?.purchasedFromDealership?.length > 0 ? (
                  <div className="space-y-2">
                    {historyData.vehicleHistory.purchasedFromDealership.map(s => (
                      <div key={s._id || s.saleId} className="p-2.5 bg-white border border-[#e5e4de] rounded flex items-center justify-between">
                        <div>
                          <div className="font-semibold text-[#141413]">
                            {s.make && s.model ? `${s.make} ${s.model}` : (s.vehicleName || s.model || 'Vehicle')}
                          </div>
                          <div className="text-[0.68rem] font-mono text-[#c81e1e] font-bold">{s.registrationNumber || s.registration_no}</div>
                        </div>
                        <div className="text-right">
                          <div className="font-bold text-[#141413]">₹{(s.salePrice || s.finalPrice || 0).toLocaleString('en-IN')}</div>
                          <div className="text-[0.68rem] text-[#8a8882]">{s.saleDate ? new Date(s.saleDate).toLocaleDateString('en-IN') : ''}</div>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="p-3 bg-[#faf9f6] border border-[#e5e4de] rounded text-[#8a8882] text-center">
                    No showroom purchases recorded for this customer yet.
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
