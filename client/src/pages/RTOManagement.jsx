import React, { useState, useEffect, useMemo } from 'react';
import { 
  Shield, Plus, Search, Filter, Edit, Trash2, 
  CheckCircle2, Clock, AlertTriangle, ChevronRight, X, 
  FileCheck, IndianRupee, HelpCircle
} from 'lucide-react';
import { api } from '../api';
import { canDeleteRecord } from '../utils/permissions';

const SERVICE_TYPES = [
  'PUC', 
  'Tax / Road Tax', 
  'HP Termination', 
  'Name Correction', 
  'Address Correction', 
  'Challan', 
  'DRC', 
  'Seller to Transfer',
  'Fitness Renewal',
  'NOC Issuance',
  'Other'
];

export default function RTOManagement({ currentUser }) {
  const [records, setRecords] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [serviceFilter, setServiceFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [selectedRecord, setSelectedRecord] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const [formData, setFormData] = useState({
    registrationNumber: '',
    vehicleName: '',
    serviceType: 'PUC',
    applicationDate: new Date().toISOString().substring(0, 10),
    documentSubmissionDetails: 'Submitted to RTO Raipur (CG-04)',
    agentName: 'Raipur RTO Associate',
    amountPaidToAgent: 0,
    govtFee: 0,
    serviceStatus: 'Pending',
    challanNumber: '',
    applicationNumber: '',
    remarks: ''
  });

  const fetchRecords = async () => {
    try {
      setLoading(true);
      const res = await api.getRtoRecords();
      const list = res?.data || (Array.isArray(res) ? res : []);
      setRecords(list);
    } catch (err) {
      console.error('Failed to load RTO records:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchRecords();
  }, []);

  const filteredRecords = useMemo(() => {
    return records.filter(r => {
      const q = search.toLowerCase();
      const matchesSearch = !q ||
        (r.registrationNumber || '').toLowerCase().includes(q) ||
        (r.challanNumber || '').toLowerCase().includes(q) ||
        (r.applicationNumber || '').toLowerCase().includes(q) ||
        (r.agentName || '').toLowerCase().includes(q) ||
        (r.rtoRecordId || '').toLowerCase().includes(q);

      const matchesService = serviceFilter === 'ALL' || r.serviceType === serviceFilter;
      const matchesStatus = statusFilter === 'ALL' || (r.serviceStatus || r.status) === statusFilter;

      return matchesSearch && matchesService && matchesStatus;
    });
  }, [records, search, serviceFilter, statusFilter]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!formData.registrationNumber || !formData.serviceType) {
      setError('Please provide Vehicle Registration Number and Service Type.');
      return;
    }
    setError('');
    setSubmitting(true);
    try {
      if (selectedRecord && selectedRecord._id) {
        await api.updateRtoRecord(selectedRecord._id, formData);
      } else {
        await api.createRtoRecord(formData);
      }
      setIsModalOpen(false);
      setSelectedRecord(null);
      await fetchRecords();
    } catch (err) {
      setError(err.message || 'Failed to save RTO record');
    } finally {
      setSubmitting(false);
    }
  };

  const handleEdit = (r) => {
    setSelectedRecord(r);
    setFormData({
      registrationNumber: r.registrationNumber || '',
      vehicleName: r.vehicleName || '',
      serviceType: r.serviceType || 'PUC',
      applicationDate: r.applicationDate ? new Date(r.applicationDate).toISOString().substring(0, 10) : new Date().toISOString().substring(0, 10),
      documentSubmissionDetails: r.documentSubmissionDetails || 'Submitted to RTO Raipur (CG-04)',
      agentName: r.agentName || 'Raipur RTO Associate',
      amountPaidToAgent: r.amountPaidToAgent || 0,
      govtFee: r.govtFee || 0,
      serviceStatus: r.serviceStatus || r.status || 'Pending',
      challanNumber: r.challanNumber || '',
      applicationNumber: r.applicationNumber || '',
      remarks: r.remarks || ''
    });
    setIsModalOpen(true);
  };

  const handleDelete = async (id) => {
    if (window.confirm('Delete this RTO service record?')) {
      try {
        await api.deleteRtoRecord(id);
        await fetchRecords();
      } catch (err) {
        alert(err.message || 'Failed to delete');
      }
    }
  };

  // Metrics
  const totalRtoRecords = records.length;
  const pendingRecords = records.filter(r => (r.serviceStatus || r.status) !== 'Completed').length;
  const totalAgentFeesPaid = records.reduce((sum, r) => sum + Number(r.amountPaidToAgent || 0) + Number(r.govtFee || 0), 0);
  const pendingChallansCount = records.filter(r => r.serviceType === 'Challan' && (r.serviceStatus || r.status) === 'Pending').length;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-[#262523]">
        <div>
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#8a8882]">
            <span>Legal & Compliance</span>
            <ChevronRight size={12} />
            <span className="text-[#c81e1e]">RTO Desk</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold text-[#141413] tracking-tight mt-1">
            RTO Management & Services
          </h1>
          <p className="text-[0.875rem] font-medium text-[#4b5563] mt-1">
            PUC, road tax, HP removal, challans &amp; duplicate RC.
          </p>
        </div>

        <button
          onClick={() => {
            setSelectedRecord(null);
            setFormData({
              registrationNumber: '',
              vehicleName: '',
              serviceType: 'PUC',
              applicationDate: new Date().toISOString().substring(0, 10),
              documentSubmissionDetails: 'Submitted to RTO Raipur (CG-04)',
              agentName: 'Raipur RTO Associate',
              amountPaidToAgent: 0,
              govtFee: 0,
              serviceStatus: 'Pending',
              challanNumber: '',
              applicationNumber: '',
              remarks: ''
            });
            setIsModalOpen(true);
          }}
          className="inline-flex items-center gap-2 px-4 py-2 bg-[#c81e1e] hover:bg-[#a61717] text-white text-xs font-semibold rounded-md shadow-sm transition-colors"
        >
          <Plus size={15} />
          <span>+ New RTO Service Request</span>
        </button>
      </div>

      {/* Metric Cards — Spacious & Balanced */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5 sm:gap-6">
        <div className="settings-card panel-card rounded-2xl p-5 sm:p-6 shadow-xs border">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-[#374151] dark:text-slate-300 uppercase tracking-wider">Total Applications</span>
            <span className="p-2 rounded-xl bg-blue-50 dark:bg-blue-950/60 text-[#1d4ed8] dark:text-blue-400 border border-blue-200 dark:border-blue-900/40"><FileCheck size={18} /></span>
          </div>
          <div className="text-3xl font-black text-[#1d4ed8] dark:text-blue-400 mt-3 num-tabular">{totalRtoRecords}</div>
          <div className="text-xs font-semibold text-[#4b5563] dark:text-slate-400 mt-1">All RTO desk services</div>
        </div>

        <div className="settings-card panel-card rounded-2xl p-5 sm:p-6 shadow-xs border">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-[#374151] dark:text-slate-300 uppercase tracking-wider">Pending Clearances</span>
            <span className="p-2 rounded-xl bg-amber-50 dark:bg-amber-950/60 text-[#c2410c] dark:text-amber-400 border border-amber-200 dark:border-amber-900/40"><Clock size={18} /></span>
          </div>
          <div className="text-3xl font-black text-[#c2410c] dark:text-amber-400 mt-3 num-tabular">{pendingRecords}</div>
          <div className="text-xs font-semibold text-[#4b5563] dark:text-slate-400 mt-1">Awaiting RTO approval</div>
        </div>

        <div className="settings-card panel-card rounded-2xl p-5 sm:p-6 shadow-xs border">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-[#374151] dark:text-slate-300 uppercase tracking-wider">Traffic e-Challans Due</span>
            <span className="p-2 rounded-xl bg-red-50 dark:bg-red-950/60 text-[#c81e1e] dark:text-red-400 border border-red-200 dark:border-red-900/40"><AlertTriangle size={18} /></span>
          </div>
          <div className="text-3xl font-black text-[#c81e1e] dark:text-red-400 mt-3 num-tabular">{pendingChallansCount}</div>
          <div className="text-xs font-semibold text-[#4b5563] dark:text-slate-400 mt-1">Pending settlement before sale</div>
        </div>

        <div className="settings-card panel-card rounded-2xl p-5 sm:p-6 shadow-xs border">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-[#374151] dark:text-slate-300 uppercase tracking-wider">Total RTO &amp; Agent Fees</span>
            <span className="p-2 rounded-xl bg-purple-50 dark:bg-purple-950/60 text-[#7e22ce] dark:text-purple-400 border border-purple-200 dark:border-purple-900/40"><IndianRupee size={18} /></span>
          </div>
          <div className="text-3xl font-black text-[#7e22ce] dark:text-purple-400 mt-3 num-tabular">
            ₹{totalAgentFeesPaid.toLocaleString('en-IN')}
          </div>
          <div className="text-xs font-semibold text-[#4b5563] dark:text-slate-400 mt-1">Govt + Agent disbursements</div>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="settings-card panel-card rounded-2xl p-4 sm:p-5 shadow-xs border flex flex-col sm:flex-row items-center justify-between gap-4">
        <div className="relative w-full sm:w-80">
          <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#8a8882]" />
          <input
            type="text"
            placeholder="Search by Reg No, Challan No, App No, Agent..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-8 pr-3 py-1.5 text-xs bg-[#f6f6f4] border border-[#e5e4de] rounded-md focus:outline-none focus:border-[#c81e1e]"
          />
        </div>

        <div className="flex items-center gap-2 w-full sm:w-auto">
          <select
            value={serviceFilter}
            onChange={(e) => setServiceFilter(e.target.value)}
            className="text-xs bg-[#f6f6f4] border border-[#e5e4de] rounded-md px-2.5 py-1.5 focus:outline-none"
          >
            <option value="ALL">All Services</option>
            {SERVICE_TYPES.map(st => (
              <option key={st} value={st}>{st}</option>
            ))}
          </select>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="text-xs bg-[#f6f6f4] border border-[#e5e4de] rounded-md px-2.5 py-1.5 focus:outline-none"
          >
            <option value="ALL">All Statuses</option>
            <option value="Pending">Pending</option>
            <option value="In Process">In Process</option>
            <option value="Completed">Completed</option>
            <option value="Rejected">Rejected</option>
          </select>
        </div>
      </div>

      {/* SECTION BANNER: Legal & Compliance Services Register */}
      <div className="flex items-center justify-between px-4 py-3 bg-indigo-50/70 dark:bg-indigo-950/40 border border-indigo-200/70 dark:border-indigo-900/40 rounded-xl shadow-2xs">
        <div className="flex items-center gap-2.5">
          <span className="w-2.5 h-2.5 rounded-full bg-[#4f46e5]"></span>
          <h2 className="text-[0.82rem] font-bold text-indigo-950 dark:text-indigo-200 uppercase tracking-wider">
            RTO Legal Filings &amp; Statutory Compliance Register
          </h2>
          <span className="text-xs font-semibold px-2 py-0.5 rounded-md bg-indigo-100/80 dark:bg-indigo-900/60 text-indigo-800 dark:text-indigo-300">
            {filteredRecords.length} Filings
          </span>
        </div>
        <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
          Challans, Taxes &amp; Hypothecations
        </div>
      </div>

      {/* Data Table */}
      <div className="bg-white border border-[#e5e4de] rounded-lg shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-[#f6f6f4] border-b border-[#e5e4de] text-[#75736d] uppercase font-semibold">
                <th className="py-3 px-3.5">RTO Ref</th>
                <th className="py-3 px-3.5">Registration No.</th>
                <th className="py-3 px-3.5">Service Type</th>
                <th className="py-3 px-3.5">Application Date</th>
                <th className="py-3 px-3.5">Agent & Govt Fee</th>
                <th className="py-3 px-3.5">Ref / Challan No.</th>
                <th className="py-3 px-3.5 text-center">Status</th>
                <th className="py-3 px-3.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#e5e4de]">
              {loading ? (
                <tr>
                  <td colSpan="8" className="text-center py-8 text-[#8a8882]">
                    Loading RTO compliance records from MongoDB Atlas...
                  </td>
                </tr>
              ) : filteredRecords.length === 0 ? (
                <tr>
                  <td colSpan="8" className="text-center py-8 text-[#8a8882]">
                    No RTO records found. Click "+ New RTO Service Request" to record PUC, Challan, or RC transfer.
                  </td>
                </tr>
              ) : (
                filteredRecords.map(r => {
                  const status = r.serviceStatus || r.status || 'Pending';
                  let statusBadge = 'bg-amber-50 text-amber-700 border-amber-200';
                  if (status === 'Completed') statusBadge = 'bg-emerald-50 text-emerald-700 border-emerald-200';
                  if (status === 'In Process') statusBadge = 'bg-blue-50 text-blue-700 border-blue-200';
                  if (status === 'Rejected') statusBadge = 'bg-red-50 text-red-700 border-red-200';

                  const feeTotal = Number(r.amountPaidToAgent || 0) + Number(r.govtFee || 0);

                  return (
                    <tr key={r._id || r.rtoRecordId} className="hover:bg-[#faf9f6] transition-colors">
                      <td className="py-3 px-3.5 font-bold text-[#141413]">
                        {r.rtoRecordId || 'RTO-REF'}
                      </td>
                      <td className="py-3 px-3.5">
                        <span className="vehicle-plate-badge">{r.registrationNumber}</span>
                        <div className="text-xs font-semibold text-slate-500 dark:text-slate-400 mt-1">{r.vehicleName || 'Vehicle'}</div>
                      </td>
                      <td className="py-3 px-3.5 font-semibold text-[#141413]">
                        {r.serviceType}
                      </td>
                      <td className="py-3 px-3.5 text-[#75736d] font-medium">
                        {r.applicationDate ? new Date(r.applicationDate).toLocaleDateString('en-IN') : 'N/A'}
                      </td>
                      <td className="py-3 px-3.5 font-semibold text-[#141413] num-tabular">
                        <div>₹{feeTotal.toLocaleString('en-IN')}</div>
                        <div className="text-xs text-[#8a8882]">{r.agentName || 'RTO Desk'}</div>
                      </td>
                      <td className="py-3 px-3.5 font-mono text-[#75736d] font-semibold text-xs">
                        {r.challanNumber || r.applicationNumber || 'None'}
                      </td>
                      <td className="py-3 px-3.5 text-center">
                        <span className={`inline-flex items-center px-2 py-0.5 rounded text-[0.68rem] font-semibold border ${statusBadge}`}>
                          {status}
                        </span>
                      </td>
                      <td className="py-3 px-3.5 text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            onClick={() => handleEdit(r)}
                            title="Edit Record"
                            className="p-1 rounded bg-[#f6f6f4] hover:bg-[#e5e4de] text-[#141413] transition-colors"
                          >
                            <Edit size={13} />
                          </button>
                          {canDeleteRecord(currentUser?.role) && (
                            <button
                              onClick={() => handleDelete(r._id || r.rtoRecordId)}
                              title="Delete Record (Admin Only)"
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

      {/* Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4 overflow-y-auto">
          <div className="bg-white rounded-lg shadow-2xl border border-[#262523] w-full max-w-lg my-8 overflow-hidden animate-in fade-in zoom-in-95 duration-150">
            <div className="flex items-center justify-between px-5 py-3.5 bg-[#141413] text-white">
              <div className="flex items-center gap-2">
                <Shield size={17} className="text-[#c81e1e]" />
                <h2 className="text-sm font-semibold tracking-wide">
                  {selectedRecord ? 'Edit RTO Service Record' : 'Record New RTO Service / Challan'}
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

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[0.72rem] font-medium text-[#75736d] mb-1">Registration No. *</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. CG-04-MB-1234"
                    value={formData.registrationNumber}
                    onChange={(e) => setFormData({ ...formData, registrationNumber: e.target.value.toUpperCase() })}
                    className="w-full px-2.5 py-1.5 bg-[#f6f6f4] border border-[#e5e4de] rounded font-mono font-semibold text-[#c81e1e] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[0.72rem] font-medium text-[#75736d] mb-1">Service Type *</label>
                  <select
                    value={formData.serviceType}
                    onChange={(e) => setFormData({ ...formData, serviceType: e.target.value })}
                    className="w-full px-2.5 py-1.5 bg-[#f6f6f4] border border-[#e5e4de] rounded font-semibold focus:outline-none"
                  >
                    {SERVICE_TYPES.map(st => (
                      <option key={st} value={st}>{st}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[0.72rem] font-medium text-[#75736d] mb-1">Application Date</label>
                  <input
                    type="date"
                    value={formData.applicationDate}
                    onChange={(e) => setFormData({ ...formData, applicationDate: e.target.value })}
                    className="w-full px-2.5 py-1.5 bg-[#f6f6f4] border border-[#e5e4de] rounded focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[0.72rem] font-medium text-[#75736d] mb-1">Service Status *</label>
                  <select
                    value={formData.serviceStatus}
                    onChange={(e) => setFormData({ ...formData, serviceStatus: e.target.value })}
                    className="w-full px-2.5 py-1.5 bg-[#f6f6f4] border border-[#e5e4de] rounded font-semibold focus:outline-none"
                  >
                    <option value="Pending">Pending</option>
                    <option value="In Process">In Process</option>
                    <option value="Completed">Completed</option>
                    <option value="Rejected">Rejected</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[0.72rem] font-medium text-[#75736d] mb-1">Agent / Facilitator Name</label>
                  <input
                    type="text"
                    value={formData.agentName}
                    onChange={(e) => setFormData({ ...formData, agentName: e.target.value })}
                    className="w-full px-2.5 py-1.5 bg-[#f6f6f4] border border-[#e5e4de] rounded focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[0.72rem] font-medium text-[#75736d] mb-1">Amount Paid to Agent (₹)</label>
                  <input
                    type="number"
                    value={formData.amountPaidToAgent}
                    onChange={(e) => setFormData({ ...formData, amountPaidToAgent: Number(e.target.value) })}
                    className="w-full px-2.5 py-1.5 bg-[#f6f6f4] border border-[#e5e4de] rounded focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[0.72rem] font-medium text-[#75736d] mb-1">Govt Receipt Fee (₹)</label>
                  <input
                    type="number"
                    value={formData.govtFee}
                    onChange={(e) => setFormData({ ...formData, govtFee: Number(e.target.value) })}
                    className="w-full px-2.5 py-1.5 bg-[#f6f6f4] border border-[#e5e4de] rounded focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[0.72rem] font-medium text-[#75736d] mb-1">Challan / Application Ref No</label>
                  <input
                    type="text"
                    placeholder="e.g. CG-9988112"
                    value={formData.challanNumber || formData.applicationNumber}
                    onChange={(e) => setFormData({ ...formData, challanNumber: e.target.value, applicationNumber: e.target.value })}
                    className="w-full px-2.5 py-1.5 bg-[#f6f6f4] border border-[#e5e4de] rounded focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[0.72rem] font-medium text-[#75736d] mb-1">Remarks & Details</label>
                <textarea
                  rows="2"
                  placeholder="e.g. Cleared online via Parivahan portal"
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
                  {submitting ? 'Saving...' : 'Save RTO Record'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
