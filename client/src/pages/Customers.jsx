import React, { useState, useEffect, useMemo } from 'react';
import {
  Users, UserCheck, ShoppingBag, Plus, Search,
  Edit, Trash2, Eye, ChevronRight,
  X, Car, Clock, CheckCircle2, Calendar,
  ArrowRight, Landmark, ShieldCheck, Printer, AlertTriangle
} from 'lucide-react';
import { api } from '../api';
import { canDeleteRecord } from '../utils/permissions';
import { openWhatsApp } from '../utils/whatsapp';

const formatINR = (val) => `₹${Number(val || 0).toLocaleString('en-IN')}`;

const formatDate = (d) => {
  if (!d) return '—';
  const dt = new Date(d);
  if (Number.isNaN(dt.getTime())) return '—';
  return dt.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
};

const toIsoDay = (d) => {
  if (!d) return '';
  const dt = new Date(d);
  if (Number.isNaN(dt.getTime())) return '';
  return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`;
};

const transferBadgeClass = (status) => {
  if (status === 'Completed') return 'bg-emerald-50 text-emerald-700 border-emerald-200';
  if (status === 'In Process') return 'bg-blue-50 text-blue-700 border-blue-200';
  if (status === 'Rejected') return 'bg-red-50 text-red-700 border-red-200';
  return 'bg-amber-50 text-amber-700 border-amber-200';
};

export default function Customers({ currentUser }) {
  const [activePartyTab, setActivePartyTab] = useState('ALL'); // 'ALL' | 'CUSTOMERS' | 'SELLERS'
  const [parties, setParties] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [selectedParty, setSelectedParty] = useState(null);
  const [isHistoryOpen, setIsHistoryOpen] = useState(false);
  const [historyData, setHistoryData] = useState(null);
  const [historyLoading, setHistoryLoading] = useState(false);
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
    return parties.filter((p) => {
      const isSeller = p.partyType === 'SELLER' || p.partyType === 'BOTH';
      const isCustomer = p.partyType === 'CUSTOMER' || p.partyType === 'BOTH' || !p.partyType;

      const tabMatch =
        activePartyTab === 'ALL' ? true :
        activePartyTab === 'SELLERS' ? isSeller :
        isCustomer;

      if (!tabMatch) return false;

      const deals = p.dealSummary?.dealsPreview || [];
      const q = search.trim().toLowerCase();
      if (q) {
        const dealTokens = deals
          .map((d) => `${d.registrationNumber || ''} ${d.vehicleName || ''} ${d.sellerName || ''} ${d.buyerName || ''}`)
          .join(' ')
          .toLowerCase();
        const selfTokens = `${p.name || ''} ${p.mobile || p.phone || ''} ${p.alternateNumber || ''} ${p.city || ''} ${p.address || ''} ${p.customerId || ''}`.toLowerCase();
        if (!selfTokens.includes(q) && !dealTokens.includes(q)) return false;
      }

      if (dateFrom || dateTo) {
        const fromMs = dateFrom ? new Date(`${dateFrom}T00:00:00`).getTime() : null;
        const toMs = dateTo ? new Date(`${dateTo}T23:59:59`).getTime() : null;
        const dateHit = deals.some((d) => {
          const dates = [d.purchaseDate, d.saleDate].filter(Boolean);
          return dates.some((dt) => {
            const ms = new Date(dt).getTime();
            if (Number.isNaN(ms)) return false;
            if (fromMs && ms < fromMs) return false;
            if (toMs && ms > toMs) return false;
            return true;
          });
        });
        if (!dateHit) return false;
      }

      return true;
    });
  }, [parties, activePartyTab, search, dateFrom, dateTo]);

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
          partyType: activePartyTab === 'SELLERS' ? 'SELLER' : (formData.partyType || 'CUSTOMER')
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

  const handleEdit = (p, e) => {
    if (e) e.stopPropagation();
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

  const handleDelete = async (id, e) => {
    if (e) e.stopPropagation();
    if (window.confirm('Delete this stakeholder profile?')) {
      try {
        await api.deleteCustomer(id);
        await fetchParties();
      } catch (err) {
        alert(err.message || 'Failed to delete');
      }
    }
  };

  const handleViewHistory = async (party, e) => {
    if (e) e.stopPropagation();
    setHistoryLoading(true);
    setIsHistoryOpen(true);
    try {
      const fullProfile = await api.get(`/customers/${party._id || party.customerId}`);
      setHistoryData(fullProfile);
    } catch {
      setHistoryData(party);
    } finally {
      setHistoryLoading(false);
    }
  };

  const handlePrintDealSheet = () => {
    if (!historyData) return;
    const printEl = document.getElementById('party-deal-chain-print');
    if (!printEl) return;
    const w = window.open('', '_blank', 'width=900,height=700');
    if (!w) return;
    w.document.write(`<!DOCTYPE html><html><head><title>Party Deal History - ${historyData.name}</title><style>@page{size:A4;margin:12mm;}body{font-family:system-ui,-apple-system,sans-serif;color:#141413;margin:0;padding:16px;font-size:12px;}table{width:100%;border-collapse:collapse;}th,td{border:1px solid #e5e4de;padding:6px;text-align:left;}.no-print,button{display:none!important;}</style></head><body>${printEl.innerHTML}</body></html>`);
    w.document.close();
    setTimeout(() => { w.focus(); w.print(); }, 250);
  };

  const customersCount = parties.filter((p) => p.partyType === 'CUSTOMER' || p.partyType === 'BOTH' || !p.partyType).length;
  const sellersCount = parties.filter((p) => p.partyType === 'SELLER' || p.partyType === 'BOTH').length;
  const totalSalesDeals = parties.reduce((sum, p) => sum + Number(p.dealSummary?.salesCount || 0), 0);
  const completedTransfers = parties.reduce((sum, p) => sum + Number(p.dealSummary?.completedTransfersCount || 0), 0);
  const totalPendingAcrossParties = parties.reduce((sum, p) => sum + Number(p.dealSummary?.totalPendingBalance || 0), 0);
  const activeLoansOrFinanceCount = parties.filter((p) => Number(p.dealSummary?.totalPendingBalance || 0) > 0 || Number(p.dealSummary?.loansCount || 0) > 0).length;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-[#e5e4de]">
        <div>
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#8a8882]">
            <span>CRM &amp; Stakeholders</span>
            <ChevronRight size={12} />
            <span className="text-[#c81e1e]">Vehicle Deal Directory</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold text-[#141413] tracking-tight mt-1">
            Customers &amp; Sellers Deal Directory
          </h1>
          <p className="text-[0.875rem] font-medium text-[#4b5563] mt-1">
            Complete Seller → Showroom → Buyer chain, exact dates, vehicle numbers, transfers &amp; EMI/loan status.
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
          className="inline-flex items-center gap-2 px-4 py-2.5 bg-[#c81e1e] hover:bg-[#a61717] text-white text-xs font-bold rounded-lg shadow-sm transition-colors cursor-pointer"
        >
          <Plus size={15} />
          <span>{activePartyTab === 'SELLERS' ? '+ Add New Seller' : '+ Add New Customer'}</span>
        </button>
      </div>

      {/* 4 KPI Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
        <div className="settings-card panel-card rounded-2xl p-5 shadow-xs border">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-[#374151] uppercase tracking-wider">Customers (Buyers)</span>
            <span className="p-2 rounded-xl bg-blue-50 text-[#1d4ed8] border border-blue-200"><UserCheck size={18} /></span>
          </div>
          <div className="text-3xl font-black text-[#1d4ed8] mt-3 num-tabular">{customersCount}</div>
          <div className="text-xs font-semibold text-[#4b5563] mt-1">Buyers &amp; Loan Clients</div>
        </div>

        <div className="settings-card panel-card rounded-2xl p-5 shadow-xs border">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-[#374151] uppercase tracking-wider">Vehicle Sellers</span>
            <span className="p-2 rounded-xl bg-amber-50 text-[#c2410c] border border-amber-200"><ShoppingBag size={18} /></span>
          </div>
          <div className="text-3xl font-black text-[#c2410c] mt-3 num-tabular">{sellersCount}</div>
          <div className="text-xs font-semibold text-[#4b5563] mt-1">Inward Vehicle Suppliers</div>
        </div>

        <div className="settings-card panel-card rounded-2xl p-5 shadow-xs border">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-[#374151] uppercase tracking-wider">Deals &amp; Transfers</span>
            <span className="p-2 rounded-xl bg-emerald-50 text-[#15803d] border border-emerald-200"><CheckCircle2 size={18} /></span>
          </div>
          <div className="text-3xl font-black text-[#15803d] mt-3 num-tabular">{totalSalesDeals} Sold</div>
          <div className="text-xs font-semibold text-[#4b5563] mt-1">{completedTransfers} RTO Transfers Completed</div>
        </div>

        <div className="settings-card panel-card rounded-2xl p-5 shadow-xs border">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-[#374151] uppercase tracking-wider">Outstanding Dues</span>
            <span className="p-2 rounded-xl bg-purple-50 text-[#7e22ce] border border-purple-200"><Landmark size={18} /></span>
          </div>
          <div className="text-3xl font-black text-[#7e22ce] mt-3 num-tabular">{formatINR(totalPendingAcrossParties)}</div>
          <div className="text-xs font-semibold text-[#4b5563] mt-1">{activeLoansOrFinanceCount} Active EMI / Loan / Due accounts</div>
        </div>
      </div>

      {/* Tabs Switcher */}
      <div className="flex flex-wrap items-center gap-3 border-b border-[#e5e4de] pb-1">
        <button
          onClick={() => setActivePartyTab('ALL')}
          className={`pb-2 px-3 text-[0.875rem] font-bold transition-colors flex items-center gap-2 cursor-pointer ${
            activePartyTab === 'ALL'
              ? 'text-[#c81e1e] border-b-2 border-[#c81e1e]'
              : 'text-[#4b5563] hover:text-[#141413]'
          }`}
        >
          <Users size={16} />
          <span>All Parties</span>
          <span className="px-2 py-0.5 rounded-full text-[0.75rem] bg-slate-100 text-slate-800 font-extrabold">
            {parties.length}
          </span>
        </button>

        <button
          onClick={() => setActivePartyTab('CUSTOMERS')}
          className={`pb-2 px-3 text-[0.875rem] font-bold transition-colors flex items-center gap-2 cursor-pointer ${
            activePartyTab === 'CUSTOMERS'
              ? 'text-[#c81e1e] border-b-2 border-[#c81e1e]'
              : 'text-[#4b5563] hover:text-[#141413]'
          }`}
        >
          <UserCheck size={16} />
          <span>Customers (Buyers &amp; Loans)</span>
          <span className="px-2 py-0.5 rounded-full text-[0.75rem] bg-[#eff6ff] text-[#1d4ed8] font-extrabold">
            {customersCount}
          </span>
        </button>

        <button
          onClick={() => setActivePartyTab('SELLERS')}
          className={`pb-2 px-3 text-[0.875rem] font-bold transition-colors flex items-center gap-2 cursor-pointer ${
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

      {/* Search & Calendar Filters */}
      <div className="bg-white border border-[#e5e4de] rounded-xl p-3.5 shadow-sm flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-3">
        <div className="relative flex-1 min-w-[240px]">
          <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#8a8882]" />
          <input
            type="text"
            placeholder="Search by Customer/Seller Name, Mobile, Vehicle Reg No (e.g. CG04...), City..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-8 pr-3 py-2 text-xs bg-[#f6f6f4] border border-[#e5e4de] rounded-lg focus:outline-none focus:border-[#c81e1e]"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1.5 text-xs text-[#4b5563]">
            <Calendar size={13} className="text-[#8a8882]" />
            <input
              type="date"
              title="Deal From Date"
              value={dateFrom}
              onChange={(e) => setDateFrom(e.target.value)}
              className="px-2.5 py-1.5 text-xs bg-[#f6f6f4] border border-[#e5e4de] rounded-lg"
            />
            <span>to</span>
            <input
              type="date"
              title="Deal To Date"
              value={dateTo}
              onChange={(e) => setDateTo(e.target.value)}
              className="px-2.5 py-1.5 text-xs bg-[#f6f6f4] border border-[#e5e4de] rounded-lg"
            />
          </div>
          <button
            type="button"
            onClick={() => {
              const now = new Date();
              setDateFrom(toIsoDay(new Date(now.getFullYear(), now.getMonth(), 1)));
              setDateTo(toIsoDay(new Date(now.getFullYear(), now.getMonth() + 1, 0)));
            }}
            className="px-2.5 py-1.5 text-xs font-bold bg-[#f6f6f4] hover:bg-[#e5e4de] border border-[#e5e4de] rounded-lg cursor-pointer"
          >
            This Month
          </button>
          {(search || dateFrom || dateTo) && (
            <button
              type="button"
              onClick={() => { setSearch(''); setDateFrom(''); setDateTo(''); }}
              className="px-2.5 py-1.5 text-xs font-bold bg-red-50 text-red-700 border border-red-200 rounded-lg cursor-pointer"
            >
              Clear
            </button>
          )}
        </div>
      </div>

      {/* Directory Register Table */}
      <div className="bg-white border border-[#e5e4de] rounded-xl shadow-sm overflow-hidden">
        <div className="px-4 py-3 bg-slate-50 border-b border-[#e5e4de] flex items-center justify-between">
          <div className="text-xs font-bold text-slate-800 uppercase tracking-wider">
            {activePartyTab === 'SELLERS' ? 'Vehicle Sellers & Deal Timeline' : activePartyTab === 'CUSTOMERS' ? 'Buyers, Loans & Deal Timeline' : 'Complete Customers & Sellers Deal Chain'} ({filteredParties.length})
          </div>
          <span className="text-[0.7rem] text-slate-500 font-medium">Click any row to open full Seller → Buyer → Transfer timeline</span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-[#f6f6f4] border-b border-[#e5e4de] text-[#75736d] uppercase font-semibold">
                <th className="py-3 px-3.5">Party &amp; Contact</th>
                <th className="py-3 px-3.5">Role</th>
                <th className="py-3 px-3.5">Vehicle Deal Chain (Seller → Buyer &amp; Dates)</th>
                <th className="py-3 px-3.5 text-right">Deal Value &amp; Dues</th>
                <th className="py-3 px-3.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#e5e4de]">
              {loading ? (
                <tr>
                  <td colSpan="5" className="text-center py-8 text-[#8a8882]">
                    Loading party directory &amp; vehicle deal chains...
                  </td>
                </tr>
              ) : filteredParties.length === 0 ? (
                <tr>
                  <td colSpan="5" className="text-center py-8 text-[#8a8882]">
                    No matching parties found for current search/date filter.
                  </td>
                </tr>
              ) : (
                filteredParties.map((p) => {
                  const partyType = p.partyType || 'CUSTOMER';
                  const deals = p.dealSummary?.dealsPreview || [];
                  const totalValue = Number(p.dealSummary?.totalSaleValue || 0) + Number(p.dealSummary?.totalPurchaseValue || 0) + Number(p.dealSummary?.totalLoanValue || 0);
                  const pendingDue = Number(p.dealSummary?.totalPendingBalance || 0);

                  return (
                    <tr
                      key={p._id || p.customerId}
                      onClick={() => handleViewHistory(p)}
                      className="hover:bg-[#faf9f6] transition-colors cursor-pointer align-top"
                    >
                      <td className="py-3.5 px-3.5">
                        <div className="flex items-center gap-2">
                          <span className="font-bold text-sm text-[#141413]">{p.name}</span>
                          <span className="px-1.5 py-0.5 rounded bg-slate-100 text-slate-600 font-mono text-[0.65rem] font-bold">
                            {p.customerId}
                          </span>
                        </div>
                        <div className="font-mono text-xs text-[#141413] font-bold mt-1">
                          📱 {p.mobile || p.phone || 'N/A'}
                          {p.alternateNumber ? <span className="text-[#75736d] font-normal"> · Alt: {p.alternateNumber}</span> : null}
                        </div>
                        <div className="text-[0.72rem] text-[#75736d] mt-0.5">
                          📍 {p.address || 'Raipur'}{p.city ? `, ${p.city}` : ''}
                        </div>
                      </td>

                      <td className="py-3.5 px-3.5">
                        <span className={`inline-flex items-center px-2.5 py-1 rounded text-[0.7rem] font-bold border ${
                          partyType === 'SELLER'
                            ? 'bg-amber-50 text-amber-700 border-amber-200'
                            : partyType === 'BOTH'
                            ? 'bg-purple-50 text-purple-700 border-purple-200'
                            : 'bg-blue-50 text-blue-700 border-blue-200'
                        }`}>
                          {partyType === 'BOTH' ? 'Buyer & Seller' : (partyType === 'SELLER' ? 'Vehicle Seller' : 'Customer (Buyer)')}
                        </span>
                        {p.remarks && (
                          <div className="text-[0.68rem] text-[#75736d] mt-1 max-w-[150px] truncate" title={p.remarks}>
                            {p.remarks}
                          </div>
                        )}
                      </td>

                      <td className="py-3.5 px-3.5">
                        {deals.length === 0 ? (
                          <span className="text-[#8a8882] italic">No vehicle deals or loans recorded yet</span>
                        ) : (
                          <div className="space-y-2 max-w-md">
                            {deals.slice(0, 3).map((d, i) => (
                              <div key={i} className="p-2 rounded-lg bg-[#f8f7f4] border border-[#e5e4de] text-[0.72rem]">
                                <div className="flex flex-wrap items-center gap-1.5 font-bold text-[#141413]">
                                  <span className="vehicle-plate-badge text-[0.65rem] px-1.5 py-0.5">
                                    {d.registrationNumber || 'CASH-LOAN'}
                                  </span>
                                  <span>{d.vehicleName}</span>
                                  {d.transferStatus && (
                                    <span className={`px-1.5 py-0.5 rounded border text-[0.62rem] font-bold ${transferBadgeClass(d.transferStatus)}`}>
                                      RTO Transfer: {d.transferStatus}
                                    </span>
                                  )}
                                </div>

                                {d.direction === 'LOAN' ? (
                                  <div className="text-[#4b5563] mt-1 flex flex-wrap items-center gap-1.5">
                                    <span className="font-semibold text-purple-700">{d.sellerName}</span>
                                    <span>· Date: <strong>{formatDate(d.saleDate)}</strong></span>
                                    <span>· {formatINR(d.amount)}</span>
                                    {d.financeStatus && <span className="text-slate-600">({d.financeStatus})</span>}
                                  </div>
                                ) : (
                                  <div className="text-[#4b5563] mt-1 flex flex-wrap items-center gap-1">
                                    <span className="font-semibold text-amber-800">{d.sellerName || 'Showroom'}</span>
                                    {d.purchaseDate && <span className="text-[0.68rem]">({formatDate(d.purchaseDate)})</span>}
                                    <ArrowRight size={11} className="text-[#8a8882] inline" />
                                    <span className={`font-semibold ${d.buyerName === 'Showroom Stock' ? 'text-blue-700' : 'text-emerald-800'}`}>
                                      {d.buyerName}
                                    </span>
                                    {d.saleDate && <span className="text-[0.68rem]">({formatDate(d.saleDate)})</span>}
                                  </div>
                                )}

                                {d.pendingDocs && (
                                  <div className="text-[0.65rem] text-amber-700 font-semibold mt-0.5">
                                    Pending Docs: {d.pendingDocs}
                                  </div>
                                )}
                              </div>
                            ))}
                            {deals.length > 3 && (
                              <div className="text-[0.68rem] font-bold text-[#c81e1e]">+{deals.length - 3} more deals (click to view all)</div>
                            )}
                          </div>
                        )}
                      </td>

                      <td className="py-3.5 px-3.5 text-right whitespace-nowrap">
                        <div className="font-extrabold text-sm text-[#141413] num-tabular">
                          {formatINR(totalValue)}
                        </div>
                        <div className="text-[0.68rem] text-[#75736d]">
                          {deals.length} {deals.length === 1 ? 'Transaction' : 'Transactions'}
                        </div>
                        {pendingDue > 0 ? (
                          <div className="inline-block mt-1 px-2 py-0.5 rounded bg-red-50 text-red-700 border border-red-200 font-bold text-[0.68rem] num-tabular">
                            Due: {formatINR(pendingDue)}
                          </div>
                        ) : deals.length > 0 ? (
                          <div className="inline-block mt-1 px-2 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-200 font-bold text-[0.68rem]">
                            Cleared / Stock
                          </div>
                        ) : null}
                      </td>

                      <td className="py-3.5 px-3.5 text-right">
                        <div className="flex items-center justify-end gap-1.5 flex-wrap">
                          <button
                            onClick={(e) => handleViewHistory(p, e)}
                            title="View Complete Seller → Buyer Deal Timeline"
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#141413] hover:bg-black text-white font-bold text-[0.68rem] transition-colors cursor-pointer"
                          >
                            <Eye size={12} />
                            <span>Deal Timeline</span>
                          </button>
                          {(p.mobile || p.phone) && (
                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                openWhatsApp(p.mobile || p.phone, `Hello ${p.name}, we are contacting you from Maa Durga Automobile (Raipur).`);
                              }}
                              title="Send WhatsApp Message"
                              className="px-2 py-1.5 rounded-lg bg-[#25D366]/15 hover:bg-[#25D366] text-[#15803d] hover:text-white font-bold text-[0.68rem] transition-colors cursor-pointer"
                            >
                              WhatsApp
                            </button>
                          )}
                          <button
                            onClick={(e) => handleEdit(p, e)}
                            title="Edit Profile"
                            className="p-1.5 rounded-lg bg-[#f6f6f4] hover:bg-[#e5e4de] text-[#141413] transition-colors cursor-pointer"
                          >
                            <Edit size={13} />
                          </button>
                          {canDeleteRecord(currentUser?.role) && (
                            <button
                              onClick={(e) => handleDelete(p._id || p.customerId, e)}
                              title="Delete Profile (Admin Only)"
                              className="p-1.5 rounded-lg bg-red-50 hover:bg-red-100 text-red-700 transition-colors cursor-pointer"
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

      {/* Add/Edit Profile Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4 overflow-y-auto">
          <div className="bg-white rounded-xl shadow-2xl border border-[#262523] w-full max-w-lg my-8 overflow-hidden">
            <div className="flex items-center justify-between px-5 py-3.5 bg-[#141413] text-white">
              <div className="flex items-center gap-2">
                <Users size={17} className="text-[#c81e1e]" />
                <h2 className="text-sm font-semibold tracking-wide">
                  {selectedParty ? 'Edit Party Profile' : `Add New ${activePartyTab === 'SELLERS' ? 'Vehicle Seller' : 'Customer (Buyer)'}`}
                </h2>
              </div>
              <button onClick={() => setIsModalOpen(false)} className="text-[#8a8882] hover:text-white">
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="p-5 space-y-4 max-h-[80vh] overflow-y-auto text-xs">
              {error && <div className="p-3 bg-red-50 border border-red-200 text-red-700 rounded-md">{error}</div>}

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
                <label className="block text-[0.72rem] font-medium text-[#75736d] mb-1">Party Role</label>
                <select
                  value={formData.partyType}
                  onChange={(e) => setFormData({ ...formData, partyType: e.target.value })}
                  className="w-full px-2.5 py-1.5 bg-[#f6f6f4] border border-[#e5e4de] rounded font-semibold"
                >
                  <option value="CUSTOMER">Customer (Buyer / Loan Client)</option>
                  <option value="SELLER">Vehicle Seller (Supplier)</option>
                  <option value="BOTH">Both (Buyer &amp; Seller)</option>
                </select>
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
                  <input type="text" value={formData.city} onChange={(e) => setFormData({ ...formData, city: e.target.value })} className="w-full px-2.5 py-1.5 bg-[#f6f6f4] border border-[#e5e4de] rounded" />
                </div>
                <div>
                  <label className="block text-[0.72rem] font-medium text-[#75736d] mb-1">State</label>
                  <input type="text" value={formData.state} onChange={(e) => setFormData({ ...formData, state: e.target.value })} className="w-full px-2.5 py-1.5 bg-[#f6f6f4] border border-[#e5e4de] rounded" />
                </div>
                <div>
                  <label className="block text-[0.72rem] font-medium text-[#75736d] mb-1">Pincode</label>
                  <input type="text" value={formData.pincode} onChange={(e) => setFormData({ ...formData, pincode: e.target.value })} className="w-full px-2.5 py-1.5 bg-[#f6f6f4] border border-[#e5e4de] rounded" />
                </div>
              </div>

              <div>
                <label className="block text-[0.72rem] font-medium text-[#75736d] mb-1">Remarks / KYC Notes</label>
                <textarea
                  rows="2"
                  placeholder="e.g. Aadhaar copy received, PAN verified"
                  value={formData.remarks}
                  onChange={(e) => setFormData({ ...formData, remarks: e.target.value })}
                  className="w-full px-2.5 py-1.5 bg-[#f6f6f4] border border-[#e5e4de] rounded focus:outline-none"
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-3 border-t border-[#e5e4de]">
                <button type="button" onClick={() => setIsModalOpen(false)} className="px-4 py-2 border border-[#e5e4de] rounded text-[#75736d] hover:bg-[#f6f6f4]">
                  Cancel
                </button>
                <button type="submit" disabled={submitting} className="px-5 py-2 bg-[#c81e1e] hover:bg-[#a61717] text-white rounded font-semibold">
                  {submitting ? 'Saving...' : 'Save Profile'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Full Deal Chain & History Modal */}
      {isHistoryOpen && historyData && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl shadow-2xl border border-[#262523] w-full max-w-3xl my-6 overflow-hidden">
            <div className="flex items-center justify-between px-5 py-4 bg-[#141413] text-white">
              <div className="flex items-center gap-2.5">
                <Car size={18} className="text-[#c81e1e]" />
                <div>
                  <h2 className="text-sm font-bold tracking-wide">
                    Complete Deal Chain — {historyData.name} ({historyData.customerId})
                  </h2>
                  <p className="text-[0.7rem] text-slate-300">
                    Seller → Showroom → Buyer · Exact Dates, Pricing, Transfers &amp; Finance Status
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handlePrintDealSheet}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded bg-slate-800 hover:bg-slate-700 text-xs font-bold text-white cursor-pointer"
                >
                  <Printer size={13} />
                  <span>Print</span>
                </button>
                <button onClick={() => setIsHistoryOpen(false)} className="text-[#8a8882] hover:text-white p-1">
                  <X size={18} />
                </button>
              </div>
            </div>

            <div id="party-deal-chain-print" className="p-5 space-y-5 max-h-[82vh] overflow-y-auto text-xs">
              {historyLoading ? (
                <div className="py-10 text-center text-[#75736d]">Loading full vehicle &amp; deal timeline...</div>
              ) : (
                <>
                  {/* Party Summary Header */}
                  <div className="bg-[#f6f6f4] p-4 rounded-xl border border-[#e5e4de] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div>
                      <div className="font-bold text-[#141413] text-base">{historyData.name}</div>
                      <div className="text-[#4b5563] text-xs mt-1">
                        📱 {historyData.mobile || historyData.phone}
                        {historyData.alternateNumber ? ` · Alt: ${historyData.alternateNumber}` : ''}
                        {' | '}📍 {historyData.address || 'Raipur'}, {historyData.city || 'Raipur'}
                      </div>
                      {historyData.remarks && <div className="text-[0.72rem] text-[#75736d] mt-1">Notes: {historyData.remarks}</div>}
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="px-2.5 py-1 rounded-md text-[0.7rem] font-bold bg-[#141413] text-white">
                        {historyData.partyType === 'BOTH' ? 'BUYER & SELLER' : (historyData.partyType || 'CUSTOMER')}
                      </span>
                      {(historyData.mobile || historyData.phone) && (
                        <button
                          type="button"
                          onClick={() => openWhatsApp(historyData.mobile || historyData.phone, `Hello ${historyData.name}, greetings from Maa Durga Automobile (Raipur).`)}
                          className="px-2.5 py-1 rounded-md text-[0.7rem] font-bold bg-[#25D366] text-white cursor-pointer"
                        >
                          WhatsApp
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Quick Deal Stats */}
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                    <div className="p-3 rounded-xl border border-blue-200 bg-blue-50/70">
                      <div className="text-[0.65rem] font-bold uppercase text-blue-800">Bought From Showroom</div>
                      <div className="text-lg font-black text-blue-900 mt-0.5">{historyData.vehicleHistory?.purchasedFromDealership?.length || 0} Vehicles</div>
                      <div className="text-[0.7rem] font-semibold text-blue-700">{formatINR(historyData.dealSummary?.totalSaleValue)}</div>
                    </div>
                    <div className="p-3 rounded-xl border border-amber-200 bg-amber-50/70">
                      <div className="text-[0.65rem] font-bold uppercase text-amber-800">Sold To Showroom</div>
                      <div className="text-lg font-black text-amber-900 mt-0.5">{historyData.vehicleHistory?.soldToDealership?.length || 0} Vehicles</div>
                      <div className="text-[0.7rem] font-semibold text-amber-700">{formatINR(historyData.dealSummary?.totalPurchaseValue)}</div>
                    </div>
                    <div className="p-3 rounded-xl border border-purple-200 bg-purple-50/70">
                      <div className="text-[0.65rem] font-bold uppercase text-purple-800">Refinance / Cash Loan</div>
                      <div className="text-lg font-black text-purple-900 mt-0.5">{historyData.vehicleHistory?.loansAndRefinance?.length || 0} Loans</div>
                      <div className="text-[0.7rem] font-semibold text-purple-700">{formatINR(historyData.dealSummary?.totalLoanValue)}</div>
                    </div>
                    <div className="p-3 rounded-xl border border-red-200 bg-red-50/70">
                      <div className="text-[0.65rem] font-bold uppercase text-red-800">Pending Due / EMI</div>
                      <div className="text-lg font-black text-red-800 mt-0.5">{formatINR(historyData.dealSummary?.totalPendingBalance)}</div>
                      <div className="text-[0.7rem] font-semibold text-red-700">Total Receivable</div>
                    </div>
                  </div>

                  {/* Section 1: Vehicles Purchased from Dealership (Buyer Deals) */}
                  <div>
                    <h3 className="font-bold text-[#141413] uppercase tracking-wider text-xs mb-2.5 flex items-center gap-1.5">
                      <Car size={15} className="text-blue-600" />
                      <span>1. Vehicles Sold By Showroom to {historyData.name} (Seller → Showroom → Buyer)</span>
                    </h3>
                    {historyData.vehicleHistory?.purchasedFromDealership?.length > 0 ? (
                      <div className="space-y-3">
                        {historyData.vehicleHistory.purchasedFromDealership.map((s) => (
                          <div key={s._id || s.saleId} className="p-3.5 bg-white border border-slate-200 rounded-xl space-y-2.5 shadow-2xs">
                            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-2">
                              <div className="flex items-center gap-2">
                                <span className="vehicle-plate-badge">{s.registrationNumber || 'N/A'}</span>
                                <span className="font-bold text-sm text-[#141413]">{s.vehicleDisplayName}</span>
                                <span className="text-[0.68rem] font-mono text-slate-500">({s.invoiceNo || s.saleId})</span>
                              </div>
                              <div className="text-right">
                                <span className="font-black text-sm text-emerald-700">{formatINR(s.sellingPrice)}</span>
                                <span className="text-[0.7rem] text-slate-500 block">Sold on: <strong>{formatDate(s.saleDate)}</strong></span>
                              </div>
                            </div>

                            {/* Origin Seller -> Buyer Chain */}
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 bg-slate-50 p-2.5 rounded-lg border border-slate-200/70">
                              <div>
                                <div className="text-[0.65rem] font-bold uppercase text-amber-800">Origin Seller (Showroom Bought From)</div>
                                {s.originPurchase ? (
                                  <div className="text-xs text-[#141413] mt-0.5">
                                    <strong>{s.originPurchase.sellerName}</strong> {s.originPurchase.sellerPhone ? `(${s.originPurchase.sellerPhone})` : ''}
                                    <div className="text-[0.68rem] text-slate-600">
                                      Purchased on <strong>{formatDate(s.originPurchase.purchaseDate)}</strong>
                                      {s.originPurchase.purchasePrice ? ` · Cost: ${formatINR(s.originPurchase.purchasePrice)}` : ''}
                                    </div>
                                  </div>
                                ) : (
                                  <div className="text-xs text-slate-500 mt-0.5">Direct Showroom Stock</div>
                                )}
                              </div>
                              <div>
                                <div className="text-[0.65rem] font-bold uppercase text-emerald-800">Sold To Buyer &amp; Settlement</div>
                                <div className="text-xs text-[#141413] mt-0.5">
                                  <strong>{historyData.name}</strong> on <strong>{formatDate(s.saleDate)}</strong>
                                  <div className="text-[0.68rem] text-slate-600">
                                    Paid: <strong>{formatINR(s.paidAmount)}</strong> · Balance Due: <strong className={s.balanceDue > 0 ? 'text-red-700' : 'text-emerald-700'}>{formatINR(s.balanceDue)}</strong> ({s.financeType || 'Self-Funded'})
                                  </div>
                                </div>
                              </div>
                            </div>

                            {/* Finance, Transfer & Warranty Badges */}
                            <div className="flex flex-wrap items-center gap-2 text-[0.7rem]">
                              {s.financeAccount && (
                                <span className="px-2.5 py-1 rounded-md bg-purple-50 text-purple-800 border border-purple-200 font-bold">
                                  EMI Finance ({s.financeAccount.financeId}): {s.financeAccount.paidEmis}/{s.financeAccount.totalEMI} Paid · Due {formatINR(s.financeAccount.outstandingAmount)} ({s.financeAccount.accountClosedStatus})
                                </span>
                              )}
                              {s.ownershipTransfer ? (
                                <span className={`px-2.5 py-1 rounded-md border font-bold ${transferBadgeClass(s.ownershipTransfer.transferStatus)}`}>
                                  RTO Transfer: {s.ownershipTransfer.transferStatus} ({s.ownershipTransfer.currentOwner} → {s.ownershipTransfer.newOwner})
                                  {s.ownershipTransfer.completedDate ? ` on ${formatDate(s.ownershipTransfer.completedDate)}` : s.ownershipTransfer.rtoSubmissionDate ? ` · Filed ${formatDate(s.ownershipTransfer.rtoSubmissionDate)}` : ''}
                                </span>
                              ) : (
                                <span className="px-2.5 py-1 rounded-md bg-slate-100 text-slate-600 border border-slate-200 font-semibold">
                                  RTO Transfer: Not Filed Yet
                                </span>
                              )}
                              <span className={`px-2.5 py-1 rounded-md border font-semibold ${s.warrantyDaysRemaining > 0 ? 'bg-emerald-50 text-emerald-700 border-emerald-200' : 'bg-slate-50 text-slate-600 border-slate-200'}`}>
                                <ShieldCheck size={11} className="inline mr-1" />
                                {s.warrantyDaysRemaining > 0 ? `30-Day Warranty Active (${s.warrantyDaysRemaining}d left)` : '30-Day Warranty Period Ended'}
                                {s.warrantyClaimsCost > 0 ? ` · Claims: ${formatINR(s.warrantyClaimsCost)}` : ''}
                              </span>
                            </div>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <div className="p-3 bg-[#faf9f6] border border-[#e5e4de] rounded-lg text-[#8a8882] text-center">
                        No showroom vehicle sales recorded for this party.
                      </div>
                    )}
                  </div>

                  {/* Section 2: Vehicles Sold to Dealership (Seller Deals) */}
                  <div>
                    <h3 className="font-bold text-[#141413] uppercase tracking-wider text-xs mb-2.5 flex items-center gap-1.5">
                      <ShoppingBag size={15} className="text-amber-600" />
                      <span>2. Vehicles Purchased From {historyData.name} (Seller → Showroom → Next Buyer)</span>
                    </h3>
                    {historyData.vehicleHistory?.soldToDealership?.length > 0 ? (
                      <div className="space-y-3">
                        {historyData.vehicleHistory.soldToDealership.map((pur) => (
                          <div key={pur._id || pur.purchaseId} className="p-3.5 bg-white border border-slate-200 rounded-xl space-y-2.5 shadow-2xs">
                            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-2">
                              <div className="flex items-center gap-2">
                                <span className="vehicle-plate-badge">{pur.registrationNumber || 'N/A'}</span>
                                <span className="font-bold text-sm text-[#141413]">{pur.vehicleDisplayName}</span>
                                <span className="text-[0.68rem] font-mono text-slate-500">({pur.purchaseId})</span>
                              </div>
                              <div className="text-right">
                                <span className="font-black text-sm text-[#141413]">{formatINR(pur.purchasePrice)}</span>
                                <span className="text-[0.7rem] text-slate-500 block">Purchased on: <strong>{formatDate(pur.purchaseDate)}</strong></span>
                              </div>
                            </div>

                            {/* Seller -> Showroom -> Next Buyer */}
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 bg-slate-50 p-2.5 rounded-lg border border-slate-200/70">
                              <div>
                                <div className="text-[0.65rem] font-bold uppercase text-amber-800">Bought From Seller</div>
                                <div className="text-xs text-[#141413] mt-0.5">
                                  <strong>{historyData.name}</strong> on <strong>{formatDate(pur.purchaseDate)}</strong>
                                  <div className="text-[0.68rem] text-slate-600">
                                    Purchase Price: <strong>{formatINR(pur.purchasePrice)}</strong> · Mode: {pur.paymentMode || 'Cash'}
                                  </div>
                                </div>
                              </div>
                              <div>
                                <div className="text-[0.65rem] font-bold uppercase text-blue-800">Forward Sale Status (Sold To Buyer)</div>
                                {pur.downstreamSale ? (
                                  <div className="text-xs text-[#141413] mt-0.5">
                                    Sold to <strong>{pur.downstreamSale.buyerName}</strong> {pur.downstreamSale.buyerPhone ? `(${pur.downstreamSale.buyerPhone})` : ''}
                                    <div className="text-[0.68rem] text-emerald-700 font-semibold">
                                      Sale Date: {formatDate(pur.downstreamSale.saleDate)} · Price: {formatINR(pur.downstreamSale.sellingPrice)}
                                    </div>
                                  </div>
                                ) : (
                                  <div className="text-xs font-bold text-blue-700 mt-0.5">
                                    Still In Showroom Stock ({pur.vehicleStatus || 'READY_FOR_SALE'})
                                  </div>
                                )}
                              </div>
                            </div>

                            <div className="flex flex-wrap items-center gap-2 text-[0.7rem]">
                              {pur.documentsPending && !['none', 'nil', ''].includes(String(pur.documentsPending).trim().toLowerCase()) && (
                                <span className="px-2.5 py-1 rounded-md bg-amber-50 text-amber-800 border border-amber-300 font-bold">
                                  <AlertTriangle size={11} className="inline mr-1" />
                                  Pending Seller Docs: {pur.documentsPending}
                                </span>
                              )}
                              {pur.ownershipTransfer && (
                                <span className={`px-2.5 py-1 rounded-md border font-bold ${transferBadgeClass(pur.ownershipTransfer.transferStatus)}`}>
                                  RTO Transfer: {pur.ownershipTransfer.transferStatus} ({pur.ownershipTransfer.currentOwner} → {pur.ownershipTransfer.newOwner})
                                </span>
                              )}
                            </div>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <div className="p-3 bg-[#faf9f6] border border-[#e5e4de] rounded-lg text-[#8a8882] text-center">
                        No vehicles recorded as bought from this party.
                      </div>
                    )}
                  </div>

                  {/* Section 3: Refinance & Cash Loans */}
                  {historyData.vehicleHistory?.loansAndRefinance?.length > 0 && (
                    <div>
                      <h3 className="font-bold text-[#141413] uppercase tracking-wider text-xs mb-2.5 flex items-center gap-1.5">
                        <Landmark size={15} className="text-purple-600" />
                        <span>3. Refinance &amp; Cash Loans</span>
                      </h3>
                      <div className="space-y-2.5">
                        {historyData.vehicleHistory.loansAndRefinance.map((ln) => (
                          <div key={ln.loanId} className="p-3.5 bg-purple-50/40 border border-purple-200 rounded-xl flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                            <div>
                              <div className="flex items-center gap-2">
                                <span className="px-2 py-0.5 rounded bg-purple-100 text-purple-900 font-bold text-[0.68rem]">{ln.loanType}</span>
                                <span className="font-bold text-[#141413]">{ln.loanId}</span>
                                <span className="vehicle-plate-badge text-[0.65rem]">{ln.registrationNumber}</span>
                              </div>
                              <div className="text-[0.72rem] text-slate-600 mt-1">
                                Loan Date: <strong>{formatDate(ln.loanDate)}</strong> · EMIs: <strong>{ln.paidEmis}/{ln.totalEMI} Paid</strong> · Status: <strong>{ln.accountClosedStatus}</strong>
                              </div>
                              {ln.documentsHeld && (
                                <div className="text-[0.68rem] text-purple-800 mt-0.5">
                                  Vault Docs: {ln.documentsHeld} {ln.releaseDate ? `(Released: ${formatDate(ln.releaseDate)})` : ''}
                                </div>
                              )}
                            </div>
                            <div className="text-right shrink-0">
                              <div className="font-black text-sm text-[#141413]">{formatINR(ln.loanAmount)} Given</div>
                              <div className={`text-xs font-bold ${ln.outstandingAmount > 0 ? 'text-red-700' : 'text-emerald-700'}`}>
                                Due: {formatINR(ln.outstandingAmount)}
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </>
              )}

              <div className="flex justify-end pt-2 no-print">
                <button
                  type="button"
                  onClick={() => setIsHistoryOpen(false)}
                  className="px-5 py-2 bg-[#141413] text-white rounded-lg font-bold hover:bg-[#262523] cursor-pointer"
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
