import React, { useState, useEffect, useMemo } from 'react';
import { 
  Shield, Plus, Search, Filter, Edit, Trash2, 
  CheckCircle2, Clock, AlertTriangle, ChevronRight, X, 
  FileCheck, IndianRupee, HelpCircle, BookOpen, UserCheck, Calendar,
  CreditCard, Send, Check
} from 'lucide-react';
import { api } from '../api';
import { canDeleteRecord } from '../utils/permissions';

const SERVICE_TYPES = [
  'PUC', 
  'Tax / Road Tax', 
  'Horse Power Addition',
  'HP Termination', 
  'Ownership Transfer',
  'Aadhaar / Name Correction', 
  'Address Correction', 
  'Challan', 
  'DRC (Duplicate RC)', 
  'Seller to Transfer',
  'Fitness Renewal',
  'NOC Issuance',
  'Other'
];

const PAYMENT_SERVICES = [
  'Tax / Road Tax',
  'Horse Power Addition',
  'HP Termination',
  'PUC',
  'Address Correction',
  'Aadhaar / Name Correction',
  'Challan',
  'DRC (Duplicate RC)'
];

const emptyPayoutForm = () => ({
  agentName: '',
  agentPhone: '',
  payoutDate: new Date().toISOString().substring(0, 10),
  amountPaid: 0,
  paymentMode: 'Cash',
  totalFiles: 1,
  vehicleRegNos: '',
  serviceType: 'Road Tax batch',
  receiptNo: '',
  notes: '',
  vehicleBreakdowns: []
});

const lineAmount = (line) => {
  if (line?.serviceType) return Number(line.amount || 0);
  return Number(line?.pucFee || 0) + Number(line?.taxFee || 0) + Number(line?.otherFee || 0);
};

const colourTone = (status) => {
  if (status === 'Completed') return 'bg-emerald-500 text-white';
  if (status === 'In Process') return 'bg-amber-400 text-amber-950';
  if (status === 'Not started') return 'bg-slate-200 text-slate-700';
  return 'bg-red-500 text-white';
};

const colourLabel = (status) => {
  if (status === 'Completed') return 'Done';
  if (status === 'In Process') return 'In process';
  if (status === 'Not started') return 'Not started';
  if (status === 'Rejected') return 'Rejected';
  return 'Pending';
};

function ColourBoard({ board, filter, onFilter, onOpen }) {
  const rows = (board.rows || []).filter((row) => {
    if (filter === 'done') return row.bothDone;
    if (filter === 'open') return !row.bothDone;
    return true;
  });
  const counts = board.counts || {};
  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-bold text-[#141413]">HP Termination &amp; Ownership Transfer Tracker</h2>
          <p className="text-xs text-[#4b5563] mt-1">
            Step 1: Complete HP Termination · Step 2: Complete Ownership Transfer. Green = Completed, Amber = In Process, Red = Pending.
          </p>
        </div>
        <div className="flex gap-2">
          {[
            ['all', 'All Vehicles'],
            ['open', `Pending (${counts.hpOpen || 0} HP · ${counts.ownershipOpen || 0} Transfer)`],
            ['done', `Completed (${counts.bothDone || 0})`]
          ].map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => onFilter(id)}
              className={`px-3.5 py-2 rounded-lg text-xs font-bold border transition-colors ${filter === id ? 'bg-[#141413] text-white border-[#141413]' : 'bg-white text-[#4b5563] border-[#e5e4de] hover:bg-[#f6f6f4]'}`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {rows.length === 0 ? (
          <div className="col-span-full text-center py-10 bg-white rounded-2xl border border-[#e5e4de] text-sm text-[#75736d]">
            No vehicles found in this filter.
          </div>
        ) : rows.map((row) => (
          <button
            key={row.registrationNumber}
            type="button"
            onClick={() => onOpen(row.registrationNumber)}
            className="text-left rounded-2xl border border-[#e5e4de] bg-white p-5 shadow-xs hover:shadow-md hover:border-[#141413] transition-all"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="vehicle-plate-badge text-xs px-3 py-1">{row.registrationNumber}</span>
              <span className="text-xs font-semibold text-[#52514d] truncate">{row.vehicleName}</span>
            </div>
            {row.ownerLine && <div className="text-xs font-medium text-[#4b5563] mt-2">{row.ownerLine}</div>}
            <div className="grid grid-cols-2 gap-3 mt-4">
              <div className={`rounded-xl px-4 py-3 ${colourTone(row.hp)}`}>
                <div className="text-[0.68rem] font-bold uppercase tracking-wide opacity-85">HP Termination</div>
                <div className="text-base font-black mt-0.5">{colourLabel(row.hp)}</div>
              </div>
              <div className={`rounded-xl px-4 py-3 ${colourTone(row.ownership)}`}>
                <div className="text-[0.68rem] font-bold uppercase tracking-wide opacity-85">Ownership Transfer</div>
                <div className="text-base font-black mt-0.5">{colourLabel(row.ownership)}</div>
              </div>
            </div>
          </button>
        ))}
      </div>
    </div>
  );
};

const hasAnyFile = (result) => {
  const filed = (result.services || []).some((row) => Array.isArray(row.history) && row.history.length > 0);
  return filed || (Array.isArray(result.payouts) && result.payouts.length > 0);
};

export default function RTOManagement({ currentUser }) {
  const [activeSubTab, setActiveSubTab] = useState('services'); // 'services' | 'agent-payouts' | 'colour-board'
  const [colourBoard, setColourBoard] = useState({ rows: [], counts: {} });
  const [colourFilter, setColourFilter] = useState('open');

  // Standard RTO Service Records State
  const [records, setRecords] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [serviceFilter, setServiceFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [dateFilter, setDateFilter] = useState('');
  const [monthFilter, setMonthFilter] = useState('');
  const [selectedVehicleSublist, setSelectedVehicleSublist] = useState(null);
  const [sublistEdits, setSublistEdits] = useState({});
  const [sublistSaving, setSublistSaving] = useState(false);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [selectedRecord, setSelectedRecord] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  // Agent Batch Payout Diary State
  const [payouts, setPayouts] = useState([]);
  const [payoutsSummary, setPayoutsSummary] = useState(null);
  const [payoutsLoading, setPayoutsLoading] = useState(false);
  const [payoutSearch, setPayoutSearch] = useState('');
  const [payoutAgentFilter, setPayoutAgentFilter] = useState('ALL');
  const [isPayoutModalOpen, setIsPayoutModalOpen] = useState(false);
  const [selectedPayout, setSelectedPayout] = useState(null);
  const [payoutSubmitting, setPayoutSubmitting] = useState(false);
  const [payoutError, setPayoutError] = useState('');
  const [confirmDuplicate, setConfirmDuplicate] = useState(false);
  const [payoutFrom, setPayoutFrom] = useState('');
  const [payoutTo, setPayoutTo] = useState('');
  const [agentStatement, setAgentStatement] = useState(null);
  const [plateQuery, setPlateQuery] = useState('');
  const [plateResult, setPlateResult] = useState(null);
  const [plateLoading, setPlateLoading] = useState(false);
  const [plateError, setPlateError] = useState('');
  const [batchPlates, setBatchPlates] = useState('');
  const [batchService, setBatchService] = useState('Tax / Road Tax');
  const [batchAmount, setBatchAmount] = useState('');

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
    challanPaidBy: 'Business',
    challanNumber: '',
    applicationNumber: '',
    remarks: ''
  });

  const [payoutFormData, setPayoutFormData] = useState(emptyPayoutForm);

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

  const fetchPayouts = async () => {
    try {
      setPayoutsLoading(true);
      const res = await api.getRtoAgentPayouts();
      const list = res?.data || (Array.isArray(res) ? res : []);
      setPayouts(list);
      if (res?.summary) setPayoutsSummary(res.summary);
    } catch (err) {
      console.error('Failed to load RTO agent payouts:', err);
    } finally {
      setPayoutsLoading(false);
    }
  };

  const fetchBoard = async () => {
    try {
      const res = await api.getRtoColourBoard();
      setColourBoard(res?.rows ? res : { rows: [], counts: {} });
    } catch (err) {
      console.error('Failed to load HP and ownership board:', err);
    }
  };

  const fetchStatement = async (agent = payoutAgentFilter, from = payoutFrom, to = payoutTo) => {
    try {
      const params = new URLSearchParams();
      if (agent && agent !== 'ALL') params.set('agentName', agent);
      if (from) params.set('fromDate', from);
      if (to) params.set('toDate', to);
      const res = await api.getRtoAgentStatement(params.toString());
      setAgentStatement(res && res.totals ? res : { agents: [], totals: { given: 0, deposited: 0, withAgent: 0, stillToPay: 0 } });
    } catch (err) {
      console.error('Failed to load agent statement:', err);
    }
  };

  useEffect(() => {
    fetchRecords();
    fetchPayouts();
    fetchStatement();
    fetchBoard();
    const handleSync = () => {
      fetchRecords();
      fetchPayouts();
      fetchStatement();
      fetchBoard();
    };
    window.addEventListener('mda_data_sync', handleSync);
    return () => window.removeEventListener('mda_data_sync', handleSync);
  }, [payoutAgentFilter, payoutFrom, payoutTo]);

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
      const recDate = r.applicationDate || r.createdAt;
      const isoDate = recDate ? new Date(recDate).toISOString().slice(0, 10) : '';
      const matchesDate = !dateFilter || isoDate === dateFilter;
      const matchesMonth = !monthFilter || isoDate.slice(0, 7) === monthFilter;

      return matchesSearch && matchesService && matchesStatus && matchesDate && matchesMonth;
    });
  }, [records, search, serviceFilter, statusFilter, dateFilter, monthFilter]);

  const groupedVehicles = useMemo(() => {
    const map = new Map();
    filteredRecords.forEach(r => {
      const reg = (r.registrationNumber || 'UNKNOWN').toUpperCase();
      if (!map.has(reg)) {
        map.set(reg, {
          registrationNumber: reg,
          vehicleName: r.vehicleName || 'Vehicle',
          puc: r.puc,
          carRtoCost: Number(r.carRtoCost || 0),
          latestDate: r.applicationDate || r.createdAt,
          items: []
        });
      }
      const g = map.get(reg);
      g.items.push(r);
      if (r.puc?.state === 'valid') g.puc = r.puc;
      if (Number(r.carRtoCost || 0) > g.carRtoCost) g.carRtoCost = Number(r.carRtoCost || 0);
    });
    return Array.from(map.values());
  }, [filteredRecords]);

  const filteredPayouts = useMemo(() => {
    return payouts.filter(p => {
      const q = payoutSearch.toLowerCase();
      const matchesSearch = !q ||
        (p.payoutId || '').toLowerCase().includes(q) ||
        (p.agentName || '').toLowerCase().includes(q) ||
        (p.receiptNo || '').toLowerCase().includes(q) ||
        (p.vehicleRegNos || []).some(v => v.toLowerCase().includes(q)) ||
        (p.notes || '').toLowerCase().includes(q);

      const matchesAgent = payoutAgentFilter === 'ALL' || p.agentName === payoutAgentFilter;
      const when = p.payoutDate ? new Date(p.payoutDate) : null;
      const fromOk = !payoutFrom || (when && when >= new Date(`${payoutFrom}T00:00:00`));
      const toOk = !payoutTo || (when && when <= new Date(`${payoutTo}T23:59:59`));
      return matchesSearch && matchesAgent && fromOk && toOk;
    });
  }, [payouts, payoutSearch, payoutAgentFilter, payoutFrom, payoutTo]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!formData.registrationNumber || !formData.serviceType) {
      setError('Please provide Vehicle Registration Number and Service Type.');
      return;
    }
    if (['In Process', 'Completed'].includes(formData.serviceStatus)) {
      if (formData.serviceType === 'PUC' && (!String(formData.pucCertificateNo || '').trim() || !formData.pucIssueDate)) {
        setError('Enter the PUC certificate number and issue date before this file can move ahead.');
        return;
      }
      const known = records.find((row) => row.registrationNumber === formData.registrationNumber)?.puc;
      if (formData.serviceType !== 'PUC' && known?.state !== 'valid') {
        setError(known?.state === 'expired'
          ? 'This PUC certificate is older than 6 months. Renew it before the file can move ahead.'
          : 'Save a PUC certificate before this file can move ahead. A certificate lasts 6 months.');
        return;
      }
    }
    setError('');
    setSubmitting(true);
    try {
      const saved = selectedRecord && selectedRecord._id
        ? await api.updateRtoRecord(selectedRecord._id, formData)
        : await api.createRtoRecord(formData);
      const closed = Number(saved?.hpCleared ?? saved?.data?.hpCleared ?? 0);
      setNotice(closed > 0
        ? `DRC completed. ${closed} open HP termination ${closed === 1 ? 'file was' : 'files were'} closed on this plate.`
        : '');
      setIsModalOpen(false);
      setSelectedRecord(null);
      await fetchRecords();
    } catch (err) {
      if (err.details?.code === 'DUPLICATE_RTO_PAYMENT') {
        setFormData((prev) => ({ ...prev, confirmDuplicate: true }));
      }
      setError(err.details?.code === 'DUPLICATE_RTO_PAYMENT'
        ? `${err.message} Clicking Save again will record this as a separate payment.`
        : (err.message || 'Failed to save RTO record'));
    } finally {
      setSubmitting(false);
    }
  };

  const handlePayoutSubmit = async (e, forceDuplicate = false) => {
    e.preventDefault();
    const cleanBreakdowns = (payoutFormData.vehicleBreakdowns || [])
      .filter(b => b.registrationNumber && b.registrationNumber.trim())
      .map(b => {
        if (b.serviceType) {
          return {
            registrationNumber: b.registrationNumber.trim().toUpperCase(),
            serviceType: b.serviceType,
            amount: Math.max(0, Number(b.amount || 0)),
            agentPaidRtoOn: b.agentPaidRtoOn || '',
            challanNumber: b.challanNumber || '',
            challanPhoto: b.challanPhoto || ''
          };
        }
        const pucFee = Math.max(0, Number(b.pucFee || 0));
        const taxFee = Math.max(0, Number(b.taxFee || 0));
        const otherFee = Math.max(0, Number(b.otherFee || 0));
        return {
          registrationNumber: b.registrationNumber.trim().toUpperCase(),
          pucFee,
          taxFee,
          otherFee,
          total: pucFee + taxFee + otherFee
        };
      });
    const namedLines = cleanBreakdowns.filter(b => b.serviceType);
    const breakdownSum = cleanBreakdowns.reduce((sum, b) => sum + lineAmount(b), 0);
    const finalAmount = Number(payoutFormData.amountPaid) > 0 ? Number(payoutFormData.amountPaid) : breakdownSum;

    if (!payoutFormData.agentName || finalAmount <= 0) {
      setPayoutError('Please enter agent name and amount, or fill service amounts per vehicle.');
      return;
    }
    if (namedLines.length === 0 && !(selectedPayout && cleanBreakdowns.some(b => !b.serviceType))) {
      setPayoutError('Please add vehicle number and service type for each vehicle: Road Tax, HP, PUC, Address, or Name Correction.');
      return;
    }
    setPayoutError('');
    setPayoutSubmitting(true);
    try {
      const regList = Array.from(new Set([
        ...(payoutFormData.vehicleRegNos ? payoutFormData.vehicleRegNos.split(',').map(s => s.trim().toUpperCase()).filter(Boolean) : []),
        ...cleanBreakdowns.map(b => b.registrationNumber)
      ]));

      const payload = {
        ...payoutFormData,
        amountPaid: finalAmount,
        totalFiles: Number(payoutFormData.totalFiles || regList.length || cleanBreakdowns.length || 1),
        vehicleRegNos: regList,
        vehicleBreakdowns: cleanBreakdowns,
        confirmDuplicate: forceDuplicate || confirmDuplicate
      };

      if (selectedPayout && (selectedPayout._id || selectedPayout.payoutId)) {
        await api.updateRtoAgentPayout(selectedPayout._id || selectedPayout.payoutId, payload);
      } else {
        await api.createRtoAgentPayout(payload);
      }

      setIsPayoutModalOpen(false);
      setSelectedPayout(null);
      setConfirmDuplicate(false);
      setPayoutFormData(emptyPayoutForm());
      setBatchPlates('');
      setBatchAmount('');
      await fetchPayouts();
      await fetchRecords();
    } catch (err) {
      if (err.details?.code === 'DUPLICATE_RTO_PAYMENT') setConfirmDuplicate(true);
      setPayoutError(err.message || 'Failed to record agent payout');
    } finally {
      setPayoutSubmitting(false);
    }
  };

  const addBatchLines = () => {
    const plates = batchPlates.split(/[\s,]+/).map(s => s.trim().toUpperCase()).filter(Boolean);
    if (!plates.length) {
      setPayoutError('Enter vehicle numbers separated by commas.');
      return;
    }
    const amount = Math.max(0, Number(batchAmount || 0));
    const existing = new Set((payoutFormData.vehicleBreakdowns || []).map(b => `${b.registrationNumber}|${b.serviceType}`));
    const next = [...(payoutFormData.vehicleBreakdowns || [])];
    plates.forEach((plate) => {
      const key = `${plate}|${batchService}`;
      if (existing.has(key)) return;
      existing.add(key);
      next.push({
        registrationNumber: plate,
        serviceType: batchService,
        amount,
        agentPaidRtoOn: '',
        challanNumber: '',
        challanPhoto: ''
      });
    });
    const sum = next.reduce((total, line) => total + lineAmount(line), 0);
    setPayoutError('');
    setPayoutFormData({
      ...payoutFormData,
      vehicleBreakdowns: next,
      amountPaid: sum,
      totalFiles: new Set(next.map(line => line.registrationNumber)).size
    });
    setBatchPlates('');
  };

  const lookupPlate = async (event, plateOverride) => {
    event?.preventDefault();
    const plate = String(plateOverride || plateQuery).trim().toUpperCase();
    if (!plate) return;
    setPlateLoading(true);
    setPlateError('');
    try {
      const result = await api.getRtoByVehicle(plate);
      setPlateResult(result);
      setPlateQuery(plate);
    } catch (err) {
      setPlateResult(null);
      setPlateError(err.message || 'Vehicle payment status not found');
    } finally {
      setPlateLoading(false);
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
      challanPaidBy: r.challanPaidBy || 'Business',
      challanNumber: r.challanNumber || '',
      applicationNumber: r.applicationNumber || '',
      pucCertificateNo: r.pucCertificateNo || '',
      pucIssueDate: r.pucIssueDate ? (() => {
        const issued = new Date(r.pucIssueDate);
        return `${issued.getFullYear()}-${String(issued.getMonth() + 1).padStart(2, '0')}-${String(issued.getDate()).padStart(2, '0')}`;
      })() : '',
      remarks: r.remarks || '',
      paymentStatus: r.paymentStatus || 'Pending',
      dealerPaidAgentOn: r.dealerPaidAgentOn ? String(r.dealerPaidAgentOn).substring(0, 10) : '',
      agentPaidRtoOn: r.agentPaidRtoOn ? String(r.agentPaidRtoOn).substring(0, 10) : ''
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

  const handleDeletePayout = async (id) => {
    if (window.confirm('Delete this RTO agent payout entry from the diary?')) {
      try {
        await api.deleteRtoAgentPayout(id);
        await fetchPayouts();
      } catch (err) {
        alert(err.message || 'Failed to delete agent payout');
      }
    }
  };

  // Metrics
  const totalRtoRecords = records.length;
  const pendingRecords = records.filter(r => (r.serviceStatus || r.status) !== 'Completed').length;
  const totalAgentFeesPaid = records.reduce((sum, r) => sum + Number(r.amountPaidToAgent || 0) + Number(r.govtFee || 0), 0);
  const pendingChallansCount = records.filter(r => r.serviceType === 'Challan' && (r.serviceStatus || r.status) === 'Pending').length;

  const totalPayoutsAmount = payouts.reduce((sum, p) => sum + Number(p.amountPaid || 0), 0);
  const totalFilesDispatched = payouts.reduce((sum, p) => sum + Number(p.totalFiles || 1), 0);
  const uniqueAgents = Array.from(new Set(payouts.map(p => p.agentName).filter(Boolean)));
  const pucExpiry = (iso) => {
    if (!iso) return null;
    const [year, month, day] = String(iso).split('-').map(Number);
    if (!year || !month || !day) return null;
    return new Date(year, month - 1 + 6, day);
  };
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const ownExpiry = pucExpiry(formData.pucIssueDate);
  const ownCertificateValid = Boolean(String(formData.pucCertificateNo || '').trim() && ownExpiry && ownExpiry >= today);
  const knownPuc = records.find((row) => row.registrationNumber === String(formData.registrationNumber || '').toUpperCase())?.puc;
  const pucCanMove = formData.serviceType === 'PUC' ? ownCertificateValid : knownPuc?.state === 'valid';

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-[#e6e5e1]">
        <div>
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#8a8882]">
            <span>Legal &amp; Compliance</span>
            <ChevronRight size={12} />
            <span className="text-[#c81e1e]">RTO Operations</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold text-[#141413] tracking-tight mt-1">
            RTO Management &amp; Agent Payout Diary
          </h1>
          <p className="text-[0.875rem] font-medium text-[#4b5563] mt-1">
            PUC, road tax, HP removal, challans &amp; batch RTO agent payout diary.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          {activeSubTab !== 'agent-payouts' ? (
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
                  challanPaidBy: 'Business',
                  challanNumber: '',
                  applicationNumber: '',
                  pucCertificateNo: '',
                  pucIssueDate: '',
                  remarks: '',
                  paymentStatus: 'Pending',
                  dealerPaidAgentOn: '',
                  agentPaidRtoOn: ''
                });
                setIsModalOpen(true);
              }}
              className="inline-flex items-center gap-2 px-4 py-2.5 bg-[#c81e1e] hover:bg-[#a61717] text-white text-xs font-bold rounded-lg shadow-sm transition-colors"
            >
              <Plus size={15} />
              <span>New RTO Service Request</span>
            </button>
          ) : (
            <button
              onClick={() => {
                setSelectedPayout(null);
                setConfirmDuplicate(false);
                setPayoutError('');
                setPayoutFormData(emptyPayoutForm());
                setBatchPlates('');
                setBatchAmount('');
                setIsPayoutModalOpen(true);
              }}
              className="inline-flex items-center gap-2 px-4 py-2.5 bg-[#141413] hover:bg-[#2b2a27] text-white text-xs font-bold rounded-lg shadow-sm transition-colors"
            >
              <Plus size={15} />
              <span>Record Agent Batch Payout</span>
            </button>
          )}
        </div>
      </div>

      <form onSubmit={lookupPlate} className="settings-card panel-card rounded-2xl p-4 sm:p-5 shadow-xs border space-y-3">
        <div>
          <h2 className="text-sm font-bold text-[#141413]">RTO Payment Lookup by Vehicle Number</h2>
          <p className="text-xs text-[#4b5563] mt-1">View Road Tax, HP, PUC, Corrections, Challan, DRC, and Ownership status together for this vehicle.</p>
        </div>
        <div className="flex flex-col sm:flex-row gap-2">
          <input
            value={plateQuery}
            onChange={(e) => setPlateQuery(e.target.value.toUpperCase())}
            placeholder="CG04AB1234"
            className="flex-1 px-3 py-2 bg-[#f6f6f4] border border-[#e5e4de] rounded-lg font-mono font-bold uppercase tracking-wide focus:outline-none focus:border-[#c81e1e]"
          />
          <button type="submit" disabled={plateLoading} className="px-4 py-2 bg-[#c81e1e] text-white text-xs font-bold rounded-lg">
            {plateLoading ? 'Searching...' : 'Check Status'}
          </button>
        </div>
        {plateError && <div className="text-xs font-semibold text-red-700">{plateError}</div>}
        {plateResult && !plateHasRecord(plateResult) && (
          <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2.5 text-sm font-semibold text-red-700">
            {plateResult.registrationNumber} — no RTO record found for this vehicle number.
          </div>
        )}
        {plateResult && plateHasRecord(plateResult) && (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center gap-3 text-sm">
              <span className="vehicle-plate-badge">{plateResult.registrationNumber}</span>
              <span className="font-bold text-emerald-700">Total paid for this vehicle: ₹{Number(plateResult.totalPaid || 0).toLocaleString('en-IN')}</span>
            </div>
            {(plateResult.services || []).some((row) => paymentLines(row).length > 0) && (
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="text-left text-[#75736d] uppercase">
                    <th className="py-2 pr-3">Service</th>
                    <th className="py-2 pr-3">Status</th>
                    <th className="py-2 pr-3 text-right">Amount</th>
                    <th className="py-2 pr-3">Agent</th>
                    <th className="py-2 pr-3">Paid to Agent</th>
                    <th className="py-2 pr-3">Deposited at RTO</th>
                    <th className="py-2">Challan</th>
                  </tr>
                </thead>
                <tbody>
                  {(plateResult.services || []).flatMap((row) => paymentLines(row)).map((row) => (
                    <tr key={row.key} className="border-t border-[#e5e4de]">
                      <td className="py-2 pr-3 font-semibold">
                        <div>{row.serviceType}</div>
                        {row.note && <div className="text-[0.65rem] font-medium text-slate-500">{row.note}</div>}
                        {row.extra && <div className="text-[0.65rem] font-medium text-slate-500">{row.extra}</div>}
                        {row.challanPaidBy && <div className="text-[0.65rem] font-medium text-slate-500">Paid by {row.challanPaidBy}</div>}
                      </td>
                      <td className="py-2 pr-3">
                        <span className={`inline-flex px-2 py-0.5 rounded border font-semibold ${paymentBadge(row.paymentStatus)}`}>
                          {row.paymentStatus}
                        </span>
                      </td>
                      <td className="py-2 pr-3 text-right font-bold">₹{Number(row.amount || 0).toLocaleString('en-IN')}</td>
                      <td className="py-2 pr-3">{row.agentName || '—'}</td>
                      <td className="py-2 pr-3">{row.dealerPaidAgentOn ? new Date(row.dealerPaidAgentOn).toLocaleDateString('en-IN') : '—'}</td>
                      <td className="py-2 pr-3">{row.agentPaidRtoOn ? new Date(row.agentPaidRtoOn).toLocaleDateString('en-IN') : '—'}</td>
                      <td className="py-2">
                        <div>{row.challanNumber || '—'}</div>
                        {row.receiptUrl && <a href={row.receiptUrl} target="_blank" rel="noreferrer" className="text-[#c81e1e] font-semibold">Receipt</a>}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            )}
            {Array.isArray(plateResult.payouts) && plateResult.payouts.length > 0 && (
              <div className="text-xs text-[#4b5563]">
                Agent payments: {plateResult.payouts.map((payout) => `${payout.agentName} ₹${Number(payout.amountPaid || 0).toLocaleString('en-IN')} on ${payout.payoutDate ? new Date(payout.payoutDate).toLocaleDateString('en-IN') : '—'}`).join(' · ')}
              </div>
            )}
          </div>
        )}
      </form>

      {/* Sub-Tabs Switcher */}
      <div className="flex items-center gap-2 border-b border-[#e6e5e1] pb-1">
        <button
          onClick={() => setActiveSubTab('services')}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-lg text-xs font-bold transition-colors ${
            activeSubTab === 'services'
              ? 'bg-[#141413] text-white shadow-xs'
              : 'text-[#75736d] hover:bg-[#f0efe9]'
          }`}
        >
          <FileCheck size={14} />
          <span>RTO Clearances &amp; Service Filings ({records.length})</span>
        </button>

        <button
          onClick={() => setActiveSubTab('agent-payouts')}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-lg text-xs font-bold transition-colors ${
            activeSubTab === 'agent-payouts'
              ? 'bg-[#141413] text-white shadow-xs'
              : 'text-[#75736d] hover:bg-[#f0efe9]'
          }`}
        >
          <BookOpen size={14} className="text-amber-500" />
          <span>Agent Batch Payout Diary ({payouts.length} Batches)</span>
        </button>

        <button
          onClick={() => setActiveSubTab('colour-board')}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-lg text-xs font-bold transition-colors ${
            activeSubTab === 'colour-board'
              ? 'bg-[#141413] text-white shadow-xs'
              : 'text-[#75736d] hover:bg-[#f0efe9]'
          }`}
        >
          <Shield size={14} className="text-emerald-600" />
          <span>HP &amp; Ownership ({colourBoard.counts?.hpOpen || 0} open)</span>
        </button>
      </div>

      {activeSubTab === 'colour-board' && (
        <ColourBoard
          board={colourBoard}
          filter={colourFilter}
          onFilter={setColourFilter}
          onOpen={(plate) => {
            setPlateQuery(plate);
            lookupPlate(null, plate);
          }}
        />
      )}

      {/* VIEW 1: Standard RTO Service Clearances */}
      {activeSubTab === 'services' && (
        <div className="space-y-6">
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

          {notice && (
            <div className="rounded-md border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-800">{notice}</div>
          )}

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

              <input
                type="date"
                title="Filter by Date"
                value={dateFilter}
                onChange={(e) => { setDateFilter(e.target.value); if (e.target.value) setMonthFilter(''); }}
                className="text-xs bg-[#f6f6f4] border border-[#e5e4de] rounded-md px-2.5 py-1.5 focus:outline-none"
              />

              <input
                type="month"
                title="Filter by Month"
                value={monthFilter}
                onChange={(e) => { setMonthFilter(e.target.value); if (e.target.value) setDateFilter(''); }}
                className="text-xs bg-[#f6f6f4] border border-[#e5e4de] rounded-md px-2.5 py-1.5 focus:outline-none"
              />

              {(dateFilter || monthFilter) && (
                <button
                  type="button"
                  onClick={() => { setDateFilter(''); setMonthFilter(''); }}
                  className="text-xs px-2 py-1.5 rounded-md bg-red-50 text-red-600 border border-red-200 hover:bg-red-100"
                >
                  Clear
                </button>
              )}
            </div>
          </div>

          {/* SECTION BANNER: Legal & Compliance Services Register */}
          <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 bg-indigo-50/70 dark:bg-indigo-950/40 border border-indigo-200/70 dark:border-indigo-900/40 rounded-xl shadow-2xs">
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
                    <th className="py-3 px-3.5">Agent &amp; Govt Fee</th>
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
                  ) : groupedVehicles.length === 0 ? (
                    <tr>
                      <td colSpan="8" className="text-center py-8 text-[#8a8882]">
                        No RTO records found. Click "+ New RTO Service Request" to record PUC, Challan, or RC transfer.
                      </td>
                    </tr>
                  ) : (
                    groupedVehicles.map(g => {
                      const slotStatus = (matchFn, compulsory) => {
                        const m = g.items.find(it => matchFn(it.serviceType));
                        if (!m) return compulsory ? 'Pending' : 'NIL';
                        return m.serviceStatus || m.status || 'Pending';
                      };
                      const badgeCls = (st) =>
                        st === 'Completed' ? 'bg-emerald-50 text-emerald-700 border-emerald-200' :
                        st === 'In Process' ? 'bg-blue-50 text-blue-700 border-blue-200' :
                        st === 'NIL' ? 'bg-slate-100 text-slate-500 border-slate-200' :
                        'bg-amber-50 text-amber-700 border-amber-200';
                      const slots = [
                        ['Tax', slotStatus(t => t === 'Tax / Road Tax' || t === 'Tax', true)],
                        ['HP Add', slotStatus(t => t === 'Horse Power Addition' || t === 'Horse Power', false)],
                        ['HP Term', slotStatus(t => t === 'HP Termination', false)],
                        ['Corr.', slotStatus(t => (t || '').includes('Correction'), false)],
                        ['Transfer', slotStatus(t => t === 'Ownership Transfer' || t === 'Seller to Transfer', true)]
                      ];
                      const totalFee = g.items.reduce((s, it) => s + Number(it.amountPaidToAgent || 0) + Number(it.govtFee || 0), 0);

                      return (
                        <tr
                          key={g.registrationNumber}
                          onClick={() => setSelectedVehicleSublist(g.registrationNumber)}
                          className="hover:bg-[#faf9f6] transition-colors cursor-pointer"
                        >
                          <td className="py-3 px-3.5 font-bold text-[#141413]">
                            {g.items.length} {g.items.length === 1 ? 'File' : 'Files'}
                          </td>
                          <td className="py-3 px-3.5">
                            <span className="vehicle-plate-badge">{g.registrationNumber}</span>
                            <div className="text-xs font-semibold text-slate-500 dark:text-slate-400 mt-1">{g.vehicleName}</div>
                            <div className={`text-[0.68rem] font-bold mt-1 ${g.puc?.state === 'valid' ? 'text-emerald-700' : 'text-[#c81e1e]'}`}>
                              {g.puc?.state === 'valid'
                                ? `PUC till ${new Date(g.puc.expiry).toLocaleDateString('en-IN')}`
                                : g.puc?.state === 'expired' ? 'PUC expired' : 'No PUC certificate'}
                            </div>
                          </td>
                          <td className="py-3 px-3.5" colSpan="3">
                            <div className="flex flex-wrap gap-1.5">
                              {slots.map(([lbl, st]) => (
                                <span key={lbl} className={`px-2 py-0.5 rounded text-[0.68rem] font-bold border ${badgeCls(st)}`}>
                                  {lbl}: {st === 'Completed' ? '✓' : st}
                                </span>
                              ))}
                            </div>
                          </td>
                          <td className="py-3 px-3.5 font-bold text-[#141413] num-tabular">
                            ₹{totalFee.toLocaleString('en-IN')}
                          </td>
                          <td className="py-3 px-3.5 text-center text-[0.7rem] text-[#75736d]">
                            {new Date(g.latestDate).toLocaleDateString('en-IN')}
                          </td>
                          <td className="py-3 px-3.5 text-right">
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setSelectedVehicleSublist(g.registrationNumber);
                              }}
                              className="px-3 py-1.5 rounded-md bg-[#141413] hover:bg-black text-white text-[0.7rem] font-bold"
                            >
                              Manage Checklist
                            </button>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* VIEW 2: Agent Batch Payout Diary */}
      {activeSubTab === 'agent-payouts' && (
        <div className="space-y-6">
          {/* Agent Payout KPI Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5 sm:gap-6">
            <div className="settings-card panel-card rounded-2xl p-5 sm:p-6 shadow-xs border">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-[#374151] dark:text-slate-300 uppercase tracking-wider">Total Agent Disbursements</span>
                <span className="p-2 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 text-[#15803d] dark:text-emerald-400 border border-emerald-200 dark:border-emerald-900/40"><IndianRupee size={18} /></span>
              </div>
              <div className="text-3xl font-black text-[#15803d] dark:text-emerald-400 mt-3 num-tabular">
                ₹{totalPayoutsAmount.toLocaleString('en-IN')}
              </div>
              <div className="text-xs font-semibold text-[#4b5563] dark:text-slate-400 mt-1">Paid to RTO Agents</div>
            </div>

            <div className="settings-card panel-card rounded-2xl p-5 sm:p-6 shadow-xs border">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-[#374151] dark:text-slate-300 uppercase tracking-wider">Total Vehicle Files</span>
                <span className="p-2 rounded-xl bg-blue-50 dark:bg-blue-950/60 text-[#1d4ed8] dark:text-blue-400 border border-blue-200 dark:border-blue-900/40"><FileCheck size={18} /></span>
              </div>
              <div className="text-3xl font-black text-[#1d4ed8] dark:text-blue-400 mt-3 num-tabular">
                {totalFilesDispatched} Files
              </div>
              <div className="text-xs font-semibold text-[#4b5563] dark:text-slate-400 mt-1">Dispatched to RTO Raipur</div>
            </div>

            <div className="settings-card panel-card rounded-2xl p-5 sm:p-6 shadow-xs border">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-[#374151] dark:text-slate-300 uppercase tracking-wider">Payout Batches</span>
                <span className="p-2 rounded-xl bg-purple-50 dark:bg-purple-950/60 text-[#7e22ce] dark:text-purple-400 border border-purple-200 dark:border-purple-900/40"><BookOpen size={18} /></span>
              </div>
              <div className="text-3xl font-black text-[#7e22ce] dark:text-purple-400 mt-3 num-tabular">
                {payouts.length} Batches
              </div>
              <div className="text-xs font-semibold text-[#4b5563] dark:text-slate-400 mt-1">Diary entries recorded</div>
            </div>

            <div className="settings-card panel-card rounded-2xl p-5 sm:p-6 shadow-xs border">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-[#374151] dark:text-slate-300 uppercase tracking-wider">Active Agents</span>
                <span className="p-2 rounded-xl bg-amber-50 dark:bg-amber-950/60 text-[#c2410c] dark:text-amber-400 border border-amber-200 dark:border-amber-900/40"><UserCheck size={18} /></span>
              </div>
              <div className="text-3xl font-black text-[#c2410c] dark:text-amber-400 mt-3 num-tabular">
                {uniqueAgents.length} Agents
              </div>
              <div className="text-xs font-semibold text-[#4b5563] dark:text-slate-400 mt-1">Working on vehicle transfers</div>
            </div>
          </div>

          {/* Agent breakdown chips */}
          {payoutsSummary?.agentBreakdown?.length > 0 && (
            <div className="p-4 bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 rounded-xl space-y-2">
              <span className="text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wide">
                Agent-Wise Disbursements Summary:
              </span>
              <div className="flex items-center gap-2 flex-wrap">
                {payoutsSummary.agentBreakdown.map((ab, i) => (
                  <div key={i} className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-xs">
                    <span className="font-bold text-slate-800 dark:text-slate-200">{ab.agentName}:</span>
                    <span className="font-bold text-emerald-700 dark:text-emerald-400">₹{Number(ab.totalPaid || 0).toLocaleString('en-IN')}</span>
                    <span className="text-slate-400">({ab.filesCount} files / {ab.payoutsCount} payouts)</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Filter Bar */}
          <div className="settings-card panel-card rounded-2xl p-4 sm:p-5 shadow-xs border flex flex-col sm:flex-row items-center justify-between gap-4">
            <div className="relative w-full sm:w-80">
              <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#8a8882]" />
              <input
                type="text"
                placeholder="Search by Agent, Payout ID, Reg No, Receipt..."
                value={payoutSearch}
                onChange={(e) => setPayoutSearch(e.target.value)}
                className="w-full pl-8 pr-3 py-1.5 text-xs bg-[#f6f6f4] border border-[#e5e4de] rounded-md focus:outline-none focus:border-[#c81e1e]"
              />
            </div>

            <div className="flex items-center gap-2 w-full sm:w-auto flex-wrap">
              <input type="date" value={payoutFrom} onChange={(e) => setPayoutFrom(e.target.value)} className="text-xs bg-[#f6f6f4] border border-[#e5e4de] rounded-md px-2.5 py-1.5" title="From date" />
              <input type="date" value={payoutTo} onChange={(e) => setPayoutTo(e.target.value)} className="text-xs bg-[#f6f6f4] border border-[#e5e4de] rounded-md px-2.5 py-1.5" title="To date" />
              <button
                type="button"
                onClick={() => {
                  const now = new Date();
                  const start = new Date(now.getFullYear(), now.getMonth(), 1);
                  const end = new Date(now.getFullYear(), now.getMonth() + 1, 0);
                  const iso = (date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
                  setPayoutFrom(iso(start));
                  setPayoutTo(iso(end));
                }}
                className="text-xs font-bold px-2.5 py-1.5 rounded-md border border-[#e5e4de] bg-white"
              >
                This Month
              </button>
              <select
                value={payoutAgentFilter}
                onChange={(e) => setPayoutAgentFilter(e.target.value)}
                className="text-xs bg-[#f6f6f4] border border-[#e5e4de] rounded-md px-2.5 py-1.5 focus:outline-none"
              >
                <option value="ALL">All Agents</option>
                {uniqueAgents.map(a => (
                  <option key={a} value={a}>{a}</option>
                ))}
              </select>
            </div>
          </div>

          {agentStatement && (
            <div className="settings-card panel-card rounded-2xl p-4 sm:p-5 shadow-xs border space-y-4">
              <div>
                <h2 className="text-sm font-bold text-[#141413]">Agent Ledger Summary</h2>
                <p className="text-xs text-[#4b5563] mt-1">
                  Balance with Agent = Total Paid to Agent minus Amount Deposited at RTO. Leave dates empty for all-time ledger, or click "This Month" for current month only.
                </p>
              </div>
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                <div className="rounded-xl border border-[#e5e4de] p-3">
                  <div className="text-[0.68rem] font-bold uppercase text-[#75736d]">Paid to Agent</div>
                  <div className="text-xl font-black text-[#141413] mt-1">₹{Number(agentStatement.totals?.given || 0).toLocaleString('en-IN')}</div>
                </div>
                <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3">
                  <div className="text-[0.68rem] font-bold uppercase text-emerald-800">Deposited at RTO</div>
                  <div className="text-xl font-black text-emerald-700 mt-1">₹{Number(agentStatement.totals?.deposited || 0).toLocaleString('en-IN')}</div>
                </div>
                <div className="rounded-xl border border-amber-200 bg-amber-50 p-3">
                  <div className="text-[0.68rem] font-bold uppercase text-amber-800">Held by Agent</div>
                  <div className="text-xl font-black text-amber-700 mt-1">₹{Number(agentStatement.totals?.withAgent || 0).toLocaleString('en-IN')}</div>
                </div>
                <div className="rounded-xl border border-red-200 bg-red-50 p-3">
                  <div className="text-[0.68rem] font-bold uppercase text-red-800">Balance Payable to Agent</div>
                  <div className="text-xl font-black text-red-700 mt-1">₹{Number(agentStatement.totals?.stillToPay || 0).toLocaleString('en-IN')}</div>
                </div>
              </div>
              {(agentStatement.agents || []).length === 0 ? (
                <div className="text-xs text-[#75736d]">No agent payments found for this filter.</div>
              ) : (agentStatement.agents || []).map((agent) => (
                <div key={agent.agentName} className="border border-[#e5e4de] rounded-xl p-3 space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className="font-bold text-[#141413]">{agent.agentName}</span>
                    <span className="text-[#4b5563]">
                      Paid ₹{Number(agent.given || 0).toLocaleString('en-IN')}
                      {' · '}Deposited ₹{Number(agent.deposited || 0).toLocaleString('en-IN')}
                      {' · '}With Agent ₹{Number(agent.withAgent || 0).toLocaleString('en-IN')}
                      {Number(agent.stillToPay) > 0 ? ` · Payable ₹${Number(agent.stillToPay).toLocaleString('en-IN')}` : ''}
                    </span>
                  </div>
                  {agent.openLines?.length > 0 ? (
                    <div className="overflow-x-auto">
                      <table className="w-full text-xs">
                        <thead>
                          <tr className="text-left text-[#75736d] uppercase">
                            <th className="py-1 pr-3">Date</th>
                            <th className="py-1 pr-3">Vehicle</th>
                            <th className="py-1 pr-3">Service</th>
                            <th className="py-1 pr-3 text-right">Amount</th>
                            <th className="py-1">Pending Reason</th>
                          </tr>
                        </thead>
                        <tbody>
                          {agent.openLines.map((line, index) => (
                            <tr key={`${line.payoutId}-${line.registrationNumber}-${line.serviceType}-${index}`} className="border-t border-[#eee]">
                              <td className="py-1.5 pr-3">{line.payoutDate ? new Date(line.payoutDate).toLocaleDateString('en-IN') : '—'}</td>
                              <td className="py-1.5 pr-3 font-mono">{line.registrationNumber || '—'}</td>
                              <td className="py-1.5 pr-3">{line.serviceType}</td>
                              <td className="py-1.5 pr-3 text-right font-bold">₹{Number(line.amount || 0).toLocaleString('en-IN')}</td>
                              <td className="py-1.5">{line.reason}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  ) : (
                    <div className="text-xs font-semibold text-emerald-700">No unutilized balance with this agent. All funds have been deposited at the RTO.</div>
                  )}
                </div>
              ))}
            </div>
          )}

          {/* SECTION BANNER: Agent Payout Diary */}
          <div className="flex items-center justify-between px-4 py-3 bg-amber-50/70 dark:bg-amber-950/40 border border-amber-200/70 dark:border-amber-900/40 rounded-xl shadow-2xs">
            <div className="flex items-center gap-2.5">
              <span className="w-2.5 h-2.5 rounded-full bg-amber-600"></span>
              <h2 className="text-[0.82rem] font-bold text-amber-950 dark:text-amber-200 uppercase tracking-wider">
                RTO Agent Batch Payout Diary &amp; File Movement Ledger
              </h2>
              <span className="text-xs font-semibold px-2 py-0.5 rounded-md bg-amber-100/80 dark:bg-amber-900/60 text-amber-800 dark:text-amber-300">
                {filteredPayouts.length} Batches Recorded
              </span>
            </div>
            <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Disbursements &amp; File Handover Ledger
            </div>
          </div>

          {/* Payouts Table */}
          <div className="bg-white border border-[#e5e4de] rounded-lg shadow-sm overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-[#f6f6f4] border-b border-[#e5e4de] text-[#75736d] uppercase font-semibold">
                    <th className="py-3 px-3.5">Payout ID &amp; Date</th>
                    <th className="py-3 px-3.5">Agent Details</th>
                    <th className="py-3 px-3.5 text-right">Amount Paid</th>
                    <th className="py-3 px-3.5">Payment Mode</th>
                    <th className="py-3 px-3.5">Files &amp; Vehicle Numbers</th>
                    <th className="py-3 px-3.5">Service Type</th>
                    <th className="py-3 px-3.5">Receipt / Notes</th>
                    <th className="py-3 px-3.5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#e5e4de]">
                  {payoutsLoading ? (
                    <tr>
                      <td colSpan="8" className="text-center py-8 text-[#8a8882]">
                        Loading agent payout diary from MongoDB Atlas...
                      </td>
                    </tr>
                  ) : filteredPayouts.length === 0 ? (
                    <tr>
                      <td colSpan="8" className="text-center py-8 text-[#8a8882]">
                        No agent payouts recorded yet. Click "+ Record Agent Batch Payout" to log payments made to RTO agents.
                      </td>
                    </tr>
                  ) : (
                    filteredPayouts.map(p => (
                      <tr key={p._id || p.payoutId} className="hover:bg-[#faf9f6] transition-colors">
                        <td className="py-3 px-3.5 font-bold text-[#141413]">
                          <div>{p.payoutId}</div>
                          <div className="text-xs text-[#8a8882] font-normal">
                            {p.payoutDate ? new Date(p.payoutDate).toLocaleDateString('en-IN') : 'N/A'}
                          </div>
                        </td>
                        <td className="py-3 px-3.5">
                          <div className="font-bold text-[#141413]">{p.agentName}</div>
                          {p.agentPhone && <div className="text-xs text-slate-500">{p.agentPhone}</div>}
                        </td>
                        <td className="py-3 px-3.5 text-right font-black text-emerald-700 text-sm num-tabular">
                          ₹{Number(p.amountPaid || 0).toLocaleString('en-IN')}
                        </td>
                        <td className="py-3 px-3.5 font-semibold text-slate-800">
                          {p.paymentMode || 'Cash'}
                        </td>
                        <td className="py-3 px-3.5">
                          <div className="font-bold text-slate-900 mb-1">{p.totalFiles} Vehicle Files</div>
                          <div className="flex items-center gap-1 flex-wrap max-w-xs">
                            {(p.vehicleRegNos || []).map((v, idx) => (
                              <span key={idx} className="vehicle-plate-badge text-[0.6rem] px-1 py-0.5">
                                {v}
                              </span>
                            ))}
                          </div>
                          {Array.isArray(p.vehicleBreakdowns) && p.vehicleBreakdowns.length > 0 && (
                            <div className="mt-1.5 text-[0.65rem] text-slate-600 space-y-0.5 max-h-28 overflow-y-auto">
                              {p.vehicleBreakdowns.map((b, bIdx) => (
                                <div key={bIdx} className="font-mono">
                                  {b.serviceType
                                    ? `${b.registrationNumber}: ${b.serviceType === 'Aadhaar / Name Correction' ? 'Name Correction' : b.serviceType} ₹${Number(b.amount || b.total || 0).toLocaleString('en-IN')}`
                                    : `${b.registrationNumber}: PUC ₹${b.pucFee || 0} · Tax ₹${b.taxFee || 0} · Other ₹${b.otherFee || 0}`}
                                </div>
                              ))}
                            </div>
                          )}
                        </td>
                        <td className="py-3 px-3.5 font-medium text-slate-800">
                          {p.serviceType || 'Ownership Transfer Batch'}
                        </td>
                        <td className="py-3 px-3.5 text-slate-600">
                          {p.receiptNo && <div className="font-mono text-xs font-semibold">Ref: {p.receiptNo}</div>}
                          <div className="text-[0.68rem] text-slate-500">{p.notes || '—'}</div>
                        </td>
                        <td className="py-3 px-3.5 text-right">
                          <div className="flex items-center justify-end gap-1.5">
                            <button
                              onClick={() => {
                                setSelectedPayout(p);
                                setPayoutFormData({
                                  agentName: p.agentName || '',
                                  agentPhone: p.agentPhone || '',
                                  payoutDate: p.payoutDate ? new Date(p.payoutDate).toISOString().substring(0, 10) : new Date().toISOString().substring(0, 10),
                                  amountPaid: p.amountPaid || 0,
                                  paymentMode: p.paymentMode || 'Cash',
                                  totalFiles: p.totalFiles || 1,
                                  vehicleRegNos: (p.vehicleRegNos || []).join(', '),
                                  serviceType: p.serviceType || 'Ownership Transfer Batch',
                                  receiptNo: p.receiptNo || '',
                                  notes: p.notes || '',
                                  vehicleBreakdowns: Array.isArray(p.vehicleBreakdowns) ? p.vehicleBreakdowns : []
                                });
                                setIsPayoutModalOpen(true);
                              }}
                              title="Edit Batch / Per-Vehicle Breakdown"
                              className="p-1 rounded bg-slate-100 hover:bg-slate-200 text-slate-700 transition-colors"
                            >
                              <Edit size={13} />
                            </button>
                            {canDeleteRecord(currentUser?.role) && (
                              <button
                                onClick={() => handleDeletePayout(p._id || p.payoutId)}
                                title="Delete Payout (Admin Only)"
                                className="p-1 rounded bg-red-50 hover:bg-red-100 text-red-700 transition-colors"
                              >
                                <Trash2 size={13} />
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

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
                    <option value="In Process" disabled={!pucCanMove}>In Process</option>
                    <option value="Completed" disabled={!pucCanMove}>Completed</option>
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

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-[0.72rem] font-medium text-[#75736d] mb-1">Payment status</label>
                  <select
                    value={formData.paymentStatus || 'Pending'}
                    onChange={(e) => setFormData({ ...formData, paymentStatus: e.target.value })}
                    className="w-full px-2.5 py-1.5 bg-[#f6f6f4] border border-[#e5e4de] rounded font-semibold focus:outline-none"
                  >
                    <option value="Pending">Pending</option>
                    <option value="Paid">Paid</option>
                    <option value="In Process">In Process</option>
                    <option value="Rejected">Rejected</option>
                    <option value="Refunded">Refunded</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[0.72rem] font-medium text-[#75736d] mb-1">Paid by Dealer to Agent</label>
                  <input
                    type="date"
                    value={formData.dealerPaidAgentOn || ''}
                    onChange={(e) => setFormData({ ...formData, dealerPaidAgentOn: e.target.value })}
                    className="w-full px-2.5 py-1.5 bg-[#f6f6f4] border border-[#e5e4de] rounded focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[0.72rem] font-medium text-[#75736d] mb-1">Deposited by Agent at RTO</label>
                  <input
                    type="date"
                    value={formData.agentPaidRtoOn || ''}
                    onChange={(e) => setFormData({ ...formData, agentPaidRtoOn: e.target.value })}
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

              {formData.serviceType === 'PUC' && (
                <div className="p-2.5 bg-emerald-50 border border-emerald-200 rounded-md grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[0.72rem] font-semibold text-emerald-950 mb-1">PUC certificate number</label>
                    <input
                      type="text"
                      value={formData.pucCertificateNo || ''}
                      onChange={(e) => setFormData({ ...formData, pucCertificateNo: e.target.value.trimStart() })}
                      placeholder="Certificate number"
                      className="w-full px-2.5 py-1.5 bg-white border border-emerald-300 rounded font-mono focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-[0.72rem] font-semibold text-emerald-950 mb-1">Issue date</label>
                    <input
                      type="date"
                      value={formData.pucIssueDate || ''}
                      onChange={(e) => setFormData({ ...formData, pucIssueDate: e.target.value })}
                      className="w-full px-2.5 py-1.5 bg-white border border-emerald-300 rounded focus:outline-none"
                    />
                  </div>
                  <p className="sm:col-span-2 text-[0.68rem] text-emerald-900">The certificate expires 6 months after the issue date. In Process and Completed stay locked until it is saved and still valid.</p>
                </div>
              )}
              {formData.serviceType !== 'PUC' && !pucCanMove && (
                <p className="text-[0.68rem] text-amber-800">This file stays on Pending until the car has a PUC certificate that is less than 6 months old.</p>
              )}

              {['DRC', 'DRC (Duplicate RC)'].includes(formData.serviceType) && (
                <p className="text-[0.68rem] font-semibold text-emerald-800">
                  {formData.serviceStatus === 'Completed'
                    ? `Saving this DRC as Completed closes every open HP termination on ${formData.registrationNumber?.trim() || 'this plate'}. Pending and In Process HP files become Completed on their own.`
                    : 'When this DRC is marked Completed, every open HP termination on the same plate closes on its own. A rejected HP file stays rejected.'}
                </p>
              )}

              {formData.serviceType === 'Challan' && (
                <div className="p-2.5 bg-amber-50 border border-amber-200 rounded-md">
                  <label className="block text-[0.72rem] font-semibold text-amber-900 mb-1">Traffic Challan Paid By / Liability</label>
                  <select
                    value={formData.challanPaidBy || 'Business'}
                    onChange={(e) => setFormData({ ...formData, challanPaidBy: e.target.value })}
                    className="w-full px-2.5 py-1.5 bg-white border border-amber-300 rounded font-semibold text-xs focus:outline-none"
                  >
                    <option value="Business">Dealership (Business Paid)</option>
                    <option value="Seller">Seller (Deducted from Seller Settlement)</option>
                    <option value="Buyer">Buyer (Purchaser Liability)</option>
                    <option value="Pending">Pending Decision / Holdback</option>
                  </select>
                </div>
              )}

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

      {/* Modal 2: Record Batch Agent Payout */}
      {isPayoutModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl shadow-2xl border border-slate-300 w-full max-w-4xl my-6 overflow-hidden animate-in fade-in duration-150">
            <div className="flex items-center justify-between px-6 py-4 bg-[#141413] text-white">
              <div className="flex items-center gap-2.5">
                <BookOpen size={20} className="text-amber-400" />
                <div>
                  <h2 className="text-base font-bold tracking-wide">Record RTO Agent Batch Payout</h2>
                  <p className="text-sm text-slate-200">
                    Log lump sum disbursements and file transfers to RTO agents
                  </p>
                </div>
              </div>
              <button 
                onClick={() => setIsPayoutModalOpen(false)}
                className="text-slate-400 hover:text-white transition-colors"
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handlePayoutSubmit} className="p-6 space-y-4 max-h-[82vh] overflow-y-auto text-sm text-[#141413]">
              {payoutError && (
                <div className="p-3 bg-red-50 border border-red-200 text-red-700 rounded-xl">
                  {payoutError}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-sm font-bold text-[#141413] mb-1.5">Agent Name *</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Ramesh Sharma RTO"
                    value={payoutFormData.agentName}
                    onChange={(e) => setPayoutFormData({ ...payoutFormData, agentName: e.target.value })}
                    className="w-full px-3 py-2.5 bg-white border border-slate-400 rounded-xl text-base font-semibold text-[#141413] placeholder:text-slate-500 focus:outline-none focus:border-[#141413]"
                  />
                </div>
                <div>
                  <label className="block text-sm font-bold text-[#141413] mb-1.5">Agent Phone</label>
                  <input
                    type="tel"
                    placeholder="e.g. 9827011223"
                    value={payoutFormData.agentPhone}
                    onChange={(e) => setPayoutFormData({ ...payoutFormData, agentPhone: e.target.value })}
                    className="w-full px-3 py-2.5 bg-white border border-slate-400 rounded-xl text-base font-semibold text-[#141413] placeholder:text-slate-500 focus:outline-none focus:border-[#141413]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-sm font-bold text-[#141413] mb-1.5">Amount Paid (₹) *</label>
                  <input
                    type="number"
                    required
                    min={1}
                    placeholder="e.g. 15000"
                    value={payoutFormData.amountPaid}
                    onChange={(e) => setPayoutFormData({ ...payoutFormData, amountPaid: Number(e.target.value) })}
                    className="w-full px-3 py-2.5 bg-white border border-slate-400 rounded-xl text-base font-black text-emerald-800 focus:outline-none focus:border-[#141413]"
                  />
                </div>
                <div>
                  <label className="block text-sm font-bold text-[#141413] mb-1.5">Payment Mode</label>
                  <select
                    value={payoutFormData.paymentMode}
                    onChange={(e) => setPayoutFormData({ ...payoutFormData, paymentMode: e.target.value })}
                    className="w-full px-3 py-2.5 bg-white border border-slate-400 rounded-xl text-base font-semibold text-[#141413] focus:outline-none focus:border-[#141413]"
                  >
                    <option value="Cash">Cash Handover</option>
                    <option value="UPI / Online">UPI / PhonePe / GPay</option>
                    <option value="Bank Transfer">Bank Transfer (NEFT/IMPS)</option>
                    <option value="Cheque">Cheque</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-sm font-bold text-[#141413] mb-1.5">Payout Date</label>
                  <input
                    type="date"
                    value={payoutFormData.payoutDate}
                    onChange={(e) => setPayoutFormData({ ...payoutFormData, payoutDate: e.target.value })}
                    className="w-full px-3 py-2.5 bg-white border border-slate-400 rounded-xl text-base font-semibold text-[#141413] focus:outline-none focus:border-[#141413]"
                  />
                </div>
                <div>
                  <label className="block text-sm font-bold text-[#141413] mb-1.5">Total Files Dispatched</label>
                  <input
                    type="number"
                    min={1}
                    value={payoutFormData.totalFiles}
                    onChange={(e) => setPayoutFormData({ ...payoutFormData, totalFiles: Number(e.target.value) })}
                    className="w-full px-3 py-2.5 bg-white border border-slate-400 rounded-xl text-base font-bold text-[#141413] focus:outline-none focus:border-[#141413]"
                  />
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="block text-sm font-bold text-[#141413]">Vehicles Included in This Payment</label>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-4 gap-2">
                  <input
                    type="text"
                    placeholder="CG04AB1234, CG04CD5678"
                    value={batchPlates}
                    onChange={(e) => setBatchPlates(e.target.value.toUpperCase())}
                    className="sm:col-span-2 px-3 py-2.5 bg-white border border-slate-400 rounded-xl uppercase font-mono text-base font-bold text-[#141413] placeholder:text-slate-500"
                  />
                  <select
                    value={batchService}
                    onChange={(e) => setBatchService(e.target.value)}
                    className="px-3 py-2.5 bg-white border border-slate-400 rounded-xl text-base font-semibold text-[#141413]"
                  >
                    {PAYMENT_SERVICES.map((service) => (
                      <option key={service} value={service}>{service === 'Aadhaar / Name Correction' ? 'Name Correction' : service}</option>
                    ))}
                  </select>
                  <div className="flex gap-2">
                    <input
                      type="number"
                      min={0}
                      placeholder="₹ per vehicle"
                      value={batchAmount}
                      onChange={(e) => setBatchAmount(e.target.value)}
                      className="w-full px-3 py-2.5 bg-white border border-slate-400 rounded-xl text-base font-semibold text-[#141413] placeholder:text-slate-500"
                    />
                    <button type="button" onClick={addBatchLines} className="px-3 py-2 bg-[#141413] text-white rounded-xl font-bold whitespace-nowrap">Add</button>
                  </div>
                </div>
                <span className="text-sm font-medium text-slate-700 mt-1 block">Add multiple vehicles from the same day at once. For different services (HP, PUC), change the service type and click Add again.</span>
              </div>

              {(payoutFormData.vehicleBreakdowns || []).length > 0 && (
                <div className="bg-slate-50 border border-slate-300 rounded-xl p-4 space-y-3 max-h-80 overflow-y-auto">
                  <div className="flex items-center justify-between text-sm font-bold text-[#141413]">
                    <span>{payoutFormData.vehicleBreakdowns.length} lines · ₹{payoutFormData.vehicleBreakdowns.reduce((sum, line) => sum + lineAmount(line), 0).toLocaleString('en-IN')}</span>
                    <button
                      type="button"
                      onClick={() => {
                        const sum = payoutFormData.vehicleBreakdowns.reduce((total, line) => total + lineAmount(line), 0);
                        setPayoutFormData({ ...payoutFormData, amountPaid: sum });
                      }}
                      className="text-emerald-700 hover:underline"
                    >
                      Set as Total
                    </button>
                  </div>
                  {payoutFormData.vehicleBreakdowns.map((b, idx) => (
                    <div key={`${b.registrationNumber}-${b.serviceType || 'old'}-${idx}`} className="grid grid-cols-1 sm:grid-cols-6 gap-2 items-center text-sm">
                      <span className="font-mono font-bold text-[#141413]">{b.registrationNumber}</span>
                      {b.serviceType ? (
                        <>
                          <span className="font-bold text-[#141413]">{b.serviceType === 'Aadhaar / Name Correction' ? 'Name Correction' : b.serviceType}</span>
                          <input type="number" min={0} value={b.amount} onChange={(e) => {
                            const next = [...payoutFormData.vehicleBreakdowns];
                            next[idx] = { ...next[idx], amount: Number(e.target.value) };
                            setPayoutFormData({ ...payoutFormData, vehicleBreakdowns: next, amountPaid: next.reduce((sum, line) => sum + lineAmount(line), 0) });
                          }} className="px-2.5 py-2 bg-white border border-slate-400 rounded-lg text-sm font-semibold text-[#141413]" />
                          <input type="date" value={b.agentPaidRtoOn ? String(b.agentPaidRtoOn).substring(0, 10) : ''} onChange={(e) => {
                            const next = [...payoutFormData.vehicleBreakdowns];
                            next[idx] = { ...next[idx], agentPaidRtoOn: e.target.value };
                            setPayoutFormData({ ...payoutFormData, vehicleBreakdowns: next });
                          }} className="px-2.5 py-2 bg-white border border-slate-400 rounded-lg text-sm font-semibold text-[#141413]" title="Date agent deposited at RTO" />
                          <div className="flex flex-col gap-1">
                            <input type="text" placeholder="Challan no." value={b.challanNumber || ''} onChange={(e) => {
                              const next = [...payoutFormData.vehicleBreakdowns];
                              next[idx] = { ...next[idx], challanNumber: e.target.value };
                              setPayoutFormData({ ...payoutFormData, vehicleBreakdowns: next });
                            }} className="px-2.5 py-2 bg-white border border-slate-400 rounded-lg text-sm font-semibold text-[#141413] placeholder:text-slate-500" />
                            <input type="file" accept="image/*" onChange={(e) => {
                              const file = e.target.files?.[0];
                              if (!file) return;
                              if (file.size > 700000) {
                                setPayoutError('Please keep the receipt photo under 700 KB.');
                                return;
                              }
                              const reader = new FileReader();
                              reader.onload = () => {
                                const next = [...payoutFormData.vehicleBreakdowns];
                                next[idx] = { ...next[idx], challanPhoto: reader.result };
                                setPayoutFormData({ ...payoutFormData, vehicleBreakdowns: next });
                              };
                              reader.readAsDataURL(file);
                            }} className="text-sm font-medium text-[#141413]" />
                          </div>
                        </>
                      ) : (
                        <>
                          <input type="number" min={0} value={b.pucFee || 0} onChange={(e) => {
                            const next = [...payoutFormData.vehicleBreakdowns];
                            next[idx] = { ...next[idx], pucFee: Number(e.target.value) };
                            setPayoutFormData({ ...payoutFormData, vehicleBreakdowns: next });
                          }} className="px-2 py-1 bg-white border border-slate-200 rounded" placeholder="PUC" />
                          <input type="number" min={0} value={b.taxFee || 0} onChange={(e) => {
                            const next = [...payoutFormData.vehicleBreakdowns];
                            next[idx] = { ...next[idx], taxFee: Number(e.target.value) };
                            setPayoutFormData({ ...payoutFormData, vehicleBreakdowns: next });
                          }} className="px-2 py-1 bg-white border border-slate-200 rounded" placeholder="Tax" />
                          <input type="number" min={0} value={b.otherFee || 0} onChange={(e) => {
                            const next = [...payoutFormData.vehicleBreakdowns];
                            next[idx] = { ...next[idx], otherFee: Number(e.target.value) };
                            setPayoutFormData({ ...payoutFormData, vehicleBreakdowns: next });
                          }} className="px-2 py-1 bg-white border border-slate-200 rounded" placeholder="Other" />
                          <span />
                        </>
                      )}
                      <button type="button" onClick={() => {
                        const next = payoutFormData.vehicleBreakdowns.filter((_, lineIndex) => lineIndex !== idx);
                        setPayoutFormData({ ...payoutFormData, vehicleBreakdowns: next, amountPaid: next.reduce((sum, line) => sum + lineAmount(line), 0) });
                      }} className="text-red-700 font-bold">Remove</button>
                    </div>
                  ))}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-sm font-bold text-[#141413] mb-1.5">Service Batch Category</label>
                  <input
                    type="text"
                    value={payoutFormData.serviceType}
                    onChange={(e) => setPayoutFormData({ ...payoutFormData, serviceType: e.target.value })}
                    className="w-full px-3 py-2.5 bg-white border border-slate-400 rounded-xl text-base font-semibold text-[#141413] focus:outline-none focus:border-[#141413]"
                  />
                </div>
                <div>
                  <label className="block text-sm font-bold text-[#141413] mb-1.5">Voucher / Receipt Ref #</label>
                  <input
                    type="text"
                    placeholder="e.g. VCH-9921"
                    value={payoutFormData.receiptNo}
                    onChange={(e) => setPayoutFormData({ ...payoutFormData, receiptNo: e.target.value })}
                    className="w-full px-3 py-2.5 bg-white border border-slate-400 rounded-xl text-base font-mono font-semibold text-[#141413] placeholder:text-slate-500 focus:outline-none focus:border-[#141413]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-sm font-bold text-[#141413] mb-1.5">Diary Notes / Settlement Remarks</label>
                <textarea
                  rows={2}
                  placeholder="e.g. Paid advance for 15 files ownership transfer at RTO Raipur"
                  value={payoutFormData.notes}
                  onChange={(e) => setPayoutFormData({ ...payoutFormData, notes: e.target.value })}
                  className="w-full px-3 py-2.5 bg-white border border-slate-400 rounded-xl text-base font-semibold text-[#141413] placeholder:text-slate-500 focus:outline-none focus:border-[#141413]"
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => { setIsPayoutModalOpen(false); setConfirmDuplicate(false); }}
                  className="px-4 py-2.5 border border-slate-400 rounded-xl text-[#141413] hover:bg-slate-50 transition-colors font-bold"
                >
                  Cancel
                </button>
                {confirmDuplicate && (
                  <button
                    type="button"
                    disabled={payoutSubmitting}
                    onClick={(e) => handlePayoutSubmit(e, true)}
                    className="px-4 py-2 bg-amber-600 text-white rounded-xl font-bold"
                  >
                    Save Anyway
                  </button>
                )}
                <button
                  type="submit"
                  disabled={payoutSubmitting}
                  className="px-5 py-2 bg-[#141413] hover:bg-black text-white rounded-xl font-bold transition-colors shadow-xs"
                >
                  {payoutSubmitting ? 'Recording...' : 'Record Batch Payout'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      {/* Vehicle RTO Sub-list Modal */}
      {selectedVehicleSublist && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-xl border border-[#e5e4de] shadow-2xl w-full max-w-2xl overflow-hidden">
            <div className="px-5 py-3.5 bg-[#faf9f7] border-b border-[#e5e4de] flex items-center justify-between">
              <div>
                <h3 className="text-sm font-bold text-[#141413]">
                  RTO Sub-list — {selectedVehicleSublist}
                </h3>
                <p className="text-[0.72rem] text-[#75736d]">
                  All RTO clearances, taxes, HP termination, corrections &amp; challans for this vehicle
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedVehicleSublist(null)}
                className="p-1.5 rounded-lg hover:bg-[#efeee9] text-[#52514d]"
              >
                <X size={16} />
              </button>
            </div>
            <div className="p-5 max-h-[65vh] overflow-y-auto">
              {(() => {
                const vRecords = records.filter(
                  rec => (rec.registrationNumber || '').toUpperCase() === selectedVehicleSublist.toUpperCase()
                );
                const pucRec = vRecords.find(rec => rec.serviceType === 'PUC');
                const vTotal = vRecords.reduce(
                  (sum, rec) => sum + Number(rec.amountPaidToAgent || 0) + Number(rec.govtFee || 0),
                  0
                );
                return (
                  <>
                    <div className="mb-3 flex items-center justify-between text-xs bg-indigo-50 border border-indigo-200 rounded-lg px-3.5 py-2">
                      <span className="font-semibold text-indigo-900">Total Filings: {vRecords.length}</span>
                      <span className="font-bold text-indigo-900 num-tabular">Total RTO Spend: ₹{vTotal.toLocaleString('en-IN')}</span>
                    </div>
                    <div className={`mb-3 flex items-center justify-between text-xs rounded-lg px-3.5 py-2 border ${
                      pucRec ? 'bg-emerald-50 border-emerald-200 text-emerald-900' : 'bg-amber-50 border-amber-200 text-amber-900'
                    }`}>
                      <div>
                        <span className="font-bold">PUC Certificate: </span>
                        <span>{pucRec ? `✓ ${pucRec.pucNumber || 'Saved'} (${pucRec.serviceStatus || 'Completed'})` : 'Missing (Required first)'}</span>
                      </div>
                      <div className="flex items-center gap-1.5">
                        {pucRec ? (
                          <>
                            <button
                              type="button"
                              onClick={() => {
                                setSelectedVehicleSublist(null);
                                handleOpenEdit(pucRec);
                              }}
                              className="px-2 py-1 rounded bg-white border border-emerald-300 text-emerald-800 font-bold text-[0.68rem] hover:bg-emerald-100"
                            >
                              Edit PUC
                            </button>
                            <button
                              type="button"
                              onClick={async () => {
                                if (!window.confirm('Delete PUC certificate for this vehicle?')) return;
                                await api.deleteRtoRecord(pucRec._id || pucRec.rtoRecordId);
                                await fetchRecords();
                              }}
                              className="px-2 py-1 rounded bg-red-50 border border-red-200 text-red-700 font-bold text-[0.68rem] hover:bg-red-100"
                            >
                              Delete PUC
                            </button>
                          </>
                        ) : (
                          <button
                            type="button"
                            onClick={() => {
                              const regNo = selectedVehicleSublist;
                              setSelectedVehicleSublist(null);
                              setSelectedRecord(null);
                              setFormData({ ...emptyForm(), registrationNumber: regNo, serviceType: 'PUC' });
                              setIsModalOpen(true);
                            }}
                            className="px-2.5 py-1 rounded bg-[#141413] text-white font-bold text-[0.68rem] hover:bg-black"
                          >
                            + Add PUC
                          </button>
                        )}
                      </div>
                    </div>
                    <div className="divide-y divide-[#e5e4de] border border-[#e5e4de] rounded-lg">
                      {[
                        { label: 'Tax (Road Tax)', defaultService: 'Tax / Road Tax', compulsory: true, match: (t) => t === 'Tax / Road Tax' || t === 'Tax' },
                        { label: 'Horse Power Addition', defaultService: 'Horse Power Addition', compulsory: false, match: (t) => t === 'Horse Power Addition' || t === 'Horse Power' },
                        { label: 'HP Termination', defaultService: 'HP Termination', compulsory: false, match: (t) => t === 'HP Termination' },
                        { label: 'Correction (Name / Address)', defaultService: 'Aadhaar / Name Correction', compulsory: false, match: (t) => (t || '').includes('Correction') },
                        { label: 'Ownership Transfer', defaultService: 'Ownership Transfer', compulsory: true, match: (t) => t === 'Ownership Transfer' || t === 'Seller to Transfer' }
                      ].map((slot) => {
                        const matched = vRecords.filter(rec => slot.match(rec.serviceType));
                        const slotCost = matched.reduce((s, rec) => s + Number(rec.amountPaidToAgent || 0) + Number(rec.govtFee || 0), 0);
                        const latest = matched[0];
                        const st = latest ? (latest.serviceStatus || latest.status || 'Pending') : (slot.compulsory ? 'Pending' : 'NIL');
                        return (
                          <div key={slot.label} className="px-3.5 py-2.5 flex items-center justify-between gap-3 text-xs">
                            <div>
                              <div className="font-bold text-[#141413] flex items-center gap-2">
                                <span>{slot.label}</span>
                                <span className={`text-[0.62rem] px-1.5 py-0.5 rounded font-semibold ${
                                  slot.compulsory ? 'bg-indigo-50 text-indigo-700' : 'bg-slate-100 text-slate-600'
                                }`}>
                                  {slot.compulsory ? 'Compulsory' : 'Optional'}
                                </span>
                              </div>
                              {latest ? (
                                <div className="text-[0.7rem] text-[#75736d]">
                                  {latest.rtoRecordId} · {new Date(latest.applicationDate || latest.createdAt).toLocaleDateString('en-IN')} · Agent: {latest.agentName || 'N/A'}
                                </div>
                              ) : (
                                <div className="text-[0.7rem] text-[#8a8882]">
                                  {slot.compulsory ? 'Not filed yet' : 'Not applicable (NIL)'}
                                </div>
                              )}
                            </div>
                            <div className="flex items-center gap-2">
                              <input
                                type="number"
                                min="0"
                                placeholder="Fee ₹"
                                value={sublistEdits[slot.label]?.fee ?? (matched.length > 0 ? slotCost : '')}
                                onChange={(e) => setSublistEdits(prev => ({
                                  ...prev,
                                  [slot.label]: {
                                    ...(prev[slot.label] || {}),
                                    fee: e.target.value,
                                    status: prev[slot.label]?.status ?? st,
                                    latestId: latest?._id || latest?.rtoRecordId || null,
                                    defaultService: slot.defaultService
                                  }
                                }))}
                                className="w-20 px-2 py-1 bg-[#f6f6f4] border border-[#e5e4de] rounded text-xs font-bold text-[#141413] num-tabular"
                              />
                              <select
                                value={sublistEdits[slot.label]?.status ?? st}
                                onChange={(e) => setSublistEdits(prev => ({
                                  ...prev,
                                  [slot.label]: {
                                    ...(prev[slot.label] || {}),
                                    status: e.target.value,
                                    fee: prev[slot.label]?.fee ?? (matched.length > 0 ? slotCost : 0),
                                    latestId: latest?._id || latest?.rtoRecordId || null,
                                    defaultService: slot.defaultService
                                  }
                                }))}
                                className={`px-2 py-1 rounded text-[0.7rem] font-bold border ${
                                  (sublistEdits[slot.label]?.status ?? st) === 'Completed' ? 'bg-emerald-50 text-emerald-700 border-emerald-200' :
                                  (sublistEdits[slot.label]?.status ?? st) === 'In Process' ? 'bg-blue-50 text-blue-700 border-blue-200' :
                                  (sublistEdits[slot.label]?.status ?? st) === 'Rejected' ? 'bg-red-50 text-red-700 border-red-200' :
                                  (sublistEdits[slot.label]?.status ?? st) === 'NIL' ? 'bg-slate-100 text-slate-500 border-slate-200' :
                                  'bg-amber-50 text-amber-700 border-amber-200'
                                }`}
                              >
                                {!slot.compulsory && <option value="NIL">NIL</option>}
                                <option value="Pending">Pending</option>
                                <option value="In Process">In Process</option>
                                <option value="Completed">Completed</option>
                              </select>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                    {Object.keys(sublistEdits).length > 0 && (
                      <div className="mt-4 flex items-center justify-end gap-2 pt-3 border-t border-[#e5e4de]">
                        <button
                          type="button"
                          onClick={() => setSublistEdits({})}
                          className="px-3 py-1.5 rounded-md border border-[#e5e4de] text-xs font-semibold text-[#52514d] hover:bg-[#f6f6f4]"
                        >
                          Reset
                        </button>
                        <button
                          type="button"
                          disabled={sublistSaving}
                          onClick={async () => {
                            setSublistSaving(true);
                            try {
                              for (const entry of Object.values(sublistEdits)) {
                                if (entry.status === 'NIL' && !entry.latestId) continue;
                                const payload = {
                                  registrationNumber: selectedVehicleSublist,
                                  serviceType: entry.defaultService,
                                  govtFee: Number(entry.fee || 0),
                                  amountPaidToAgent: 0,
                                  serviceStatus: entry.status === 'NIL' ? 'Pending' : entry.status,
                                  applicationDate: new Date().toISOString().slice(0, 10)
                                };
                                if (entry.latestId) {
                                  await api.updateRtoRecord(entry.latestId, payload);
                                } else {
                                  await api.createRtoRecord(payload);
                                }
                              }
                              setSublistEdits({});
                              await fetchRecords();
                              setSelectedVehicleSublist(null);
                            } catch (err) {
                              alert(err.message || 'Failed to save RTO sub-list changes');
                            } finally {
                              setSublistSaving(false);
                            }
                          }}
                          className="px-4 py-1.5 rounded-md bg-[#141413] hover:bg-black text-white text-xs font-bold"
                        >
                          {sublistSaving ? 'Saving...' : 'Save All Changes'}
                        </button>
                      </div>
                    )}
                  </>
                );
              })()}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
