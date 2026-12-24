import React, { useState, useEffect, useMemo, useRef } from 'react';
import { 
  Wrench, Plus, Search, Filter, Edit, Trash2, 
  CheckCircle2, Clock, AlertTriangle, Layers, ChevronRight, 
  X, Car, User, DollarSign, Package, Ban, Printer, Eye, 
  RotateCcw, RefreshCw, AlertCircle, ShieldCheck, Check, Info
} from 'lucide-react';
import { api } from '../api';
import { canDeleteRecord } from '../utils/permissions';
import JobCardPrintModal from '../components/modals/JobCardPrintModal';

export default function RepairManagement({ currentUser }) {
  const [repairs, setRepairs] = useState([]);
  const [partsList, setPartsList] = useState([]);
  const [vehiclesList, setVehiclesList] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [typeFilter, setTypeFilter] = useState('ALL');
  
  // Notification Toast / Banner
  const [notification, setNotification] = useState(null);

  // Modal State for Create / Edit
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [selectedRepair, setSelectedRepair] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [isLockedConflict, setIsLockedConflict] = useState(false);

  // Cancellation Modal State
  const [cancelModalOpen, setCancelModalOpen] = useState(false);
  const [repairToCancel, setRepairToCancel] = useState(null);
  const [cancellationReason, setCancellationReason] = useState('');
  const [cancelling, setCancelling] = useState(false);
  const [cancelError, setCancelError] = useState('');

  // Safe Deletion Modal State
  const [deleteModalOpen, setDeleteModalOpen] = useState(false);
  const [repairToDelete, setRepairToDelete] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteFeedback, setDeleteFeedback] = useState(null);

  // Print Modal State
  const [isPrintModalOpen, setIsPrintModalOpen] = useState(false);
  const [selectedPrintTicket, setSelectedPrintTicket] = useState(null);

  // Stable Operation ID Refs (Preserved across retries of the same operation)
  const editOpIdRef = useRef(null);
  const cancellationOpIdRef = useRef(null);

  // Form State
  const [formData, setFormData] = useState({
    registrationNumber: '',
    vehicleName: '',
    customerName: '',
    customerPhone: '',
    repairDate: new Date().toISOString().substring(0, 10),
    repairDescription: '',
    complaint: '',
    technicianName: 'Head Workshop Mechanic',
    bayNumber: 'Bay 1',
    labourCharges: 0,
    otherRepairExpenses: 0,
    repairStatus: 'In Progress',
    workflowType: 'PRE_DELIVERY_REFURBISHMENT',
    repairType: 'Pre-Delivery Refurbishment',
    isWarrantyClaim: false,
    warrantyClaimDetails: {
      saleId: '',
      invoiceNo: '',
      costBorneBy: 'Dealership (Full)'
    },
    estimatedPartsCost: 0,
    estimatedLabourCharges: 0,
    estimatedTotalCost: 0,
    isGoodwill: false,
    goodwillReason: '',
    paymentStatus: 'Billed to Fleet',
    amountPaid: 0,
    paymentMode: 'Cash',
    paymentRef: '',
    remarks: '',
    sparePartsUsed: [] // [{ partId, sku, partName, quantity, unitCost, totalCost }]
  });

  const showNotification = (message, type = 'success') => {
    setNotification({ message, type });
    setTimeout(() => {
      setNotification(prev => (prev?.message === message ? null : prev));
    }, 6000);
  };

  const fetchRepairs = async () => {
    try {
      setLoading(true);
      const res = await api.getRepairs();
      const list = res?.data || (Array.isArray(res) ? res : []);
      setRepairs(list);

      // Load parts for the spare parts picker
      const pRes = await api.get('/parts');
      const parts = pRes?.data || (Array.isArray(pRes) ? pRes : []);
      setPartsList(parts);

      // Load vehicles for quick fleet selection
      const vRes = await api.get('/vehicles');
      const vehicles = vRes?.data || (Array.isArray(vRes) ? vRes : []);
      setVehiclesList(vehicles);
    } catch (err) {
      if (err?.isAuthError || err?.status === 401) return;
      console.error('Failed to load repairs:', err);
      showNotification('Failed to load workshop repair records: ' + (err.message || 'Network error'), 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchRepairs();
    const handleSync = () => fetchRepairs();
    window.addEventListener('mda_data_sync', handleSync);
    return () => window.removeEventListener('mda_data_sync', handleSync);
  }, []);

  const filteredRepairs = useMemo(() => {
    return repairs.filter(r => {
      const q = search.toLowerCase();
      const matchesSearch = !q ||
        (r.registrationNumber || '').toLowerCase().includes(q) ||
        (r.repairDescription || '').toLowerCase().includes(q) ||
        (r.customerName || '').toLowerCase().includes(q) ||
        (r.repairId || '').toLowerCase().includes(q) ||
        (r.technicianName || '').toLowerCase().includes(q);

      const rStatus = r.repairStatus || r.status;
      const matchesStatus = statusFilter === 'ALL' || rStatus === statusFilter;
      
      const isWarranty = r.workflowType === 'WARRANTY_CLAIM' || r.isWarrantyClaim || r.repairType === 'Warranty Claim (After-Sale Complaint)';
      const isPreDelivery = r.workflowType === 'PRE_DELIVERY_REFURBISHMENT' || (!r.workflowType && r.repairType === 'Pre-Delivery Refurbishment' && !isWarranty);
      const isCustomer = r.workflowType === 'CUSTOMER_WORKSHOP' || (!r.workflowType && !isPreDelivery && !isWarranty);
      const isReviewReq = r.workflowType === 'AMBIGUOUS_REVIEW_REQUIRED' || Boolean(r.reviewRequired);

      let matchesType = true;
      if (typeFilter === 'PRE_DELIVERY') matchesType = isPreDelivery;
      else if (typeFilter === 'CUSTOMER_WORKSHOP' || typeFilter === 'GENERAL') matchesType = isCustomer;
      else if (typeFilter === 'WARRANTY') matchesType = isWarranty;
      else if (typeFilter === 'REVIEW_REQUIRED') matchesType = isReviewReq;
      else if (typeFilter === 'CANCELLED') matchesType = (rStatus === 'Cancelled');

      return matchesSearch && matchesStatus && matchesType;
    });
  }, [repairs, search, statusFilter, typeFilter]);

  // Is selected repair cancelled (read-only mode)
  const isSelectedRepairCancelled = Boolean(
    selectedRepair && 
    (selectedRepair.repairStatus === 'Cancelled' || selectedRepair.status === 'Cancelled')
  );

  // Dynamic Cost Calculation
  const computedPartsCost = (formData.sparePartsUsed || []).reduce((sum, p) => sum + Number(p.totalCost || 0), 0);
  const computedTotalCost = computedPartsCost + Number(formData.labourCharges || 0) + Number(formData.otherRepairExpenses || 0);

  // =========================================================================
  // SPARE PARTS EDITING (ADD, INCREASE, DECREASE, REMOVE, REPLACE)
  // =========================================================================

  const handleAddPartLine = (partId) => {
    if (isSelectedRepairCancelled || !partId) return;
    const part = partsList.find(p => p.partId === partId || p._id === partId);
    if (!part) return;

    const availableStock = Number(part.quantity !== undefined ? part.quantity : (part.stock || 0));
    const existingIndex = formData.sparePartsUsed.findIndex(p => p.partId === part.partId);

    if (existingIndex > -1) {
      const currentInForm = formData.sparePartsUsed[existingIndex].quantity || 0;
      // When adding, verify available stock in warehouse
      if (availableStock <= 0) {
        showNotification(`No additional stock available for "${part.partName}". Available in warehouse: ${availableStock}`, 'warning');
        return;
      }
      const updated = [...formData.sparePartsUsed];
      updated[existingIndex].quantity += 1;
      updated[existingIndex].totalCost = updated[existingIndex].quantity * updated[existingIndex].unitCost;
      setFormData({ ...formData, sparePartsUsed: updated });
    } else {
      if (availableStock <= 0) {
        showNotification(`Cannot add "${part.partName}": Out of stock in warehouse (Available: 0).`, 'warning');
        return;
      }
      const unitCost = Number(part.purchasePrice || part.unitCost || 0);
      const newLine = {
        partId: part.partId,
        sku: part.sku || '',
        partName: part.partName || part.name,
        quantity: 1,
        unitCost,
        sellingPrice: Number(part.sellingPrice || 0),
        totalCost: unitCost
      };
      setFormData({ ...formData, sparePartsUsed: [...formData.sparePartsUsed, newLine] });
    }
  };

  const handleRemovePartLine = (index) => {
    if (isSelectedRepairCancelled) return;
    const updated = formData.sparePartsUsed.filter((_, idx) => idx !== index);
    setFormData({ ...formData, sparePartsUsed: updated });
  };

  const handlePartQtyChange = (index, qty) => {
    if (isSelectedRepairCancelled) return;
    const item = formData.sparePartsUsed[index];
    if (!item) return;

    const q = Math.max(1, Number(qty || 1));
    const partInWarehouse = partsList.find(p => p.partId === item.partId || p.sku === item.sku);
    const availableWarehouse = Number(partInWarehouse?.quantity !== undefined ? partInWarehouse.quantity : (partInWarehouse?.stock || 0));

    // Calculate baseline quantity from original repair if editing
    const origItem = selectedRepair?.sparePartsUsed?.find(p => p.partId === item.partId);
    const origQty = origItem ? Number(origItem.quantity || 0) : 0;
    const additionalRequired = q - origQty;

    if (additionalRequired > 0 && availableWarehouse < additionalRequired) {
      showNotification(`Warning: Only ${availableWarehouse} additional units available in warehouse for "${item.partName}".`, 'warning');
    }

    const updated = [...formData.sparePartsUsed];
    updated[index].quantity = q;
    updated[index].totalCost = q * updated[index].unitCost;
    setFormData({ ...formData, sparePartsUsed: updated });
  };

  // =========================================================================
  // SUBMISSION & STABLE OPERATION ID (PRESERVED ON RETRY)
  // =========================================================================

  const handleSubmit = async (e) => {
    if (e && e.preventDefault) e.preventDefault();
    if (isSelectedRepairCancelled) return;

    if (!formData.registrationNumber || !formData.repairDescription) {
      setError('Please provide Vehicle Registration Number and Repair Description.');
      return;
    }

    setError('');
    setIsLockedConflict(false);
    setSubmitting(true);

    // Stable edit operation ID: reuse if retrying, or generate if fresh edit
    if (!editOpIdRef.current && selectedRepair) {
      editOpIdRef.current = `EDIT-${selectedRepair.repairId}-${Date.now()}`;
    }

    try {
      const payload = {
        ...formData,
        editOpId: editOpIdRef.current || undefined
      };

      if (selectedRepair && selectedRepair._id) {
        await api.updateRepair(selectedRepair._id, payload);
        showNotification(`Job Card #${selectedRepair.repairId} updated successfully. Inventory and costs reconciled.`);
      } else {
        await api.createRepair(payload);
        showNotification(`New Workshop Job Card created for ${formData.registrationNumber}. Spare parts stock deducted.`);
      }

      setIsModalOpen(false);
      setSelectedRepair(null);
      editOpIdRef.current = null;
      await fetchRepairs();
    } catch (err) {
      console.error('Save repair error:', err);
      if (err.status === 409 || err.message?.includes('locked by another operation')) {
        setIsLockedConflict(true);
        setError('This Job Card is currently locked by another workshop operation or lease. Click "Retry Operation" to safely re-attempt.');
      } else if (err.status === 400 || err.message?.includes('Insufficient stock')) {
        setError(err.message || 'Insufficient warehouse stock for one or more requested parts.');
      } else {
        setError(err.message || 'Failed to save repair record. Please try again.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleEdit = (r) => {
    setSelectedRepair(r);
    setError('');
    setIsLockedConflict(false);

    // Generate fresh edit operation ID for this edit session
    editOpIdRef.current = `EDIT-${r.repairId}-${Date.now()}`;

    const isW = Boolean(r.isWarrantyClaim) || r.repairType === 'Warranty Claim (After-Sale Complaint)' || r.workflowType === 'WARRANTY_CLAIM';
    const wfType = r.workflowType || (isW ? 'WARRANTY_CLAIM' : (r.repairType === 'Pre-Delivery Refurbishment' ? 'PRE_DELIVERY_REFURBISHMENT' : 'CUSTOMER_WORKSHOP'));

    setFormData({
      registrationNumber: r.registrationNumber || '',
      vehicleName: r.vehicleName || '',
      customerName: r.customerName || '',
      customerPhone: r.customerPhone || '',
      repairDate: r.repairDate ? new Date(r.repairDate).toISOString().substring(0, 10) : new Date().toISOString().substring(0, 10),
      repairDescription: r.repairDescription || '',
      complaint: r.complaint || '',
      technicianName: r.technicianName || 'Head Workshop Mechanic',
      bayNumber: r.bayNumber || 'Bay 1',
      labourCharges: r.labourCharges || 0,
      otherRepairExpenses: r.otherRepairExpenses || 0,
      repairStatus: r.repairStatus || r.status || 'In Progress',
      workflowType: wfType,
      repairType: r.repairType || (isW ? 'Warranty Claim (After-Sale Complaint)' : (wfType === 'PRE_DELIVERY_REFURBISHMENT' ? 'Pre-Delivery Refurbishment' : 'General Service')),
      isWarrantyClaim: isW,
      warrantyClaimDetails: {
        saleId: r.warrantyClaimDetails?.saleId || '',
        invoiceNo: r.warrantyClaimDetails?.invoiceNo || '',
        costBorneBy: r.warrantyClaimDetails?.costBorneBy || 'Dealership (Full)'
      },
      estimatedPartsCost: r.estimatedPartsCost || 0,
      estimatedLabourCharges: r.estimatedLabourCharges || 0,
      estimatedTotalCost: r.estimatedTotalCost || 0,
      isGoodwill: Boolean(r.isGoodwill),
      goodwillReason: r.goodwillReason || '',
      paymentStatus: r.paymentStatus || (wfType === 'PRE_DELIVERY_REFURBISHMENT' ? 'Billed to Fleet' : (isW ? 'Free Under Warranty' : 'Unpaid')),
      amountPaid: r.amountPaid || 0,
      paymentMode: r.paymentMode || 'Cash',
      paymentRef: r.paymentRef || '',
      remarks: r.remarks || '',
      sparePartsUsed: (r.sparePartsUsed || []).map(p => ({
        partId: p.partId,
        sku: p.sku || '',
        partName: p.partName,
        quantity: p.quantity,
        unitCost: p.unitCost,
        sellingPrice: p.sellingPrice || 0,
        totalCost: p.totalCost || (p.quantity * (p.unitCost || 0))
      }))
    });
    setIsModalOpen(true);
  };

  // =========================================================================
  // JOB CARD CANCELLATION WORKFLOW (MANDATORY REASON + RESTORATION)
  // =========================================================================

  const openCancelModal = (repair) => {
    if (repair.repairStatus === 'Cancelled' || repair.status === 'Cancelled') {
      showNotification('This Workshop Job Card is already cancelled.', 'warning');
      return;
    }
    setRepairToCancel(repair);
    setCancellationReason('');
    setCancelError('');
    // Initialize stable cancellation operation ID
    cancellationOpIdRef.current = `CANCEL-${repair.repairId}-${Date.now()}`;
    setCancelModalOpen(true);
  };

  const handleConfirmCancellation = async () => {
    if (!cancellationReason.trim()) {
      setCancelError('Please provide a mandatory cancellation reason for the audit trail.');
      return;
    }

    setCancelling(true);
    setCancelError('');

    try {
      const payload = {
        repairStatus: 'Cancelled',
        status: 'Cancelled',
        cancellationReason: cancellationReason.trim(),
        cancellationOpId: cancellationOpIdRef.current
      };

      await api.updateRepair(repairToCancel._id || repairToCancel.repairId, payload);

      showNotification(`Job Card #${repairToCancel.repairId} cancelled successfully. Spare parts returned to warehouse stock and costs reconciled.`, 'success');
      setCancelModalOpen(false);
      setRepairToCancel(null);
      cancellationOpIdRef.current = null;
      await fetchRepairs();
    } catch (err) {
      console.error('Cancellation error:', err);
      if (err.status === 409 || err.message?.includes('locked by another operation')) {
        setCancelError('Job Card is locked by an active lease. You can retry with the same operation ID.');
      } else {
        setCancelError(err.message || 'Failed to cancel Job Card. Please retry.');
      }
    } finally {
      setCancelling(false);
    }
  };

  // =========================================================================
  // SAFE DELETE WORKFLOW (ARCHIVING RECORDS WITH HISTORY)
  // =========================================================================

  const openDeleteModal = (repair) => {
    setRepairToDelete(repair);
    setDeleteFeedback(null);
    setDeleteModalOpen(true);
  };

  const handleConfirmDelete = async () => {
    if (!repairToDelete) return;

    setDeleting(true);
    setDeleteFeedback(null);

    try {
      const res = await api.deleteRepair(repairToDelete._id || repairToDelete.repairId);
      const msg = res?.message || 'Operation completed successfully.';

      showNotification(msg, 'info');
      setDeleteModalOpen(false);
      setRepairToDelete(null);
      await fetchRepairs();
    } catch (err) {
      console.error('Delete error:', err);
      setDeleteFeedback({
        type: 'error',
        message: err.message || 'Failed to process deletion request.'
      });
    } finally {
      setDeleting(false);
    }
  };

  // Calculate Metrics (Phase 3C.3 Workflow Separation)
  const activeRepairs = repairs.filter(r => (r.repairStatus || r.status) !== 'Cancelled');
  const cancelledRepairsCount = repairs.filter(r => (r.repairStatus || r.status) === 'Cancelled').length;
  const inProgressRepairs = repairs.filter(r => (r.repairStatus || r.status) === 'In Progress').length;

  // 1. Pre-Delivery Refurbishments (Dealership Fleet Investment -> Landed Cost)
  const preDeliveryRepairs = activeRepairs.filter(r => 
    r.workflowType === 'PRE_DELIVERY_REFURBISHMENT' || 
    (!r.workflowType && r.repairType === 'Pre-Delivery Refurbishment' && !r.isWarrantyClaim)
  );
  const totalPreDeliveryCost = preDeliveryRepairs.reduce((sum, r) => sum + Number(r.totalRepairCost || 0), 0);

  // 2. Customer Workshop Repairs (External Customer Revenue)
  const customerRepairs = activeRepairs.filter(r =>
    r.workflowType === 'CUSTOMER_WORKSHOP' ||
    (!r.workflowType && r.repairType !== 'Pre-Delivery Refurbishment' && !r.isWarrantyClaim && r.repairType !== 'Warranty Claim (After-Sale Complaint)')
  );
  const totalCustomerWorkshopRevenue = customerRepairs.reduce((sum, r) => sum + Number(r.totalRepairCost || 0), 0);

  // 3. Warranty Claims (Dealership Guarantee Expenses)
  const warrantyClaims = activeRepairs.filter(r => 
    r.workflowType === 'WARRANTY_CLAIM' || 
    r.isWarrantyClaim || 
    r.repairType === 'Warranty Claim (After-Sale Complaint)'
  );
  const totalWarrantyClaimsCost = warrantyClaims.reduce((sum, r) => sum + Number(r.totalRepairCost || 0), 0);

  // 4. Ambiguous / Review Required
  const reviewRequiredRepairs = repairs.filter(r => r.workflowType === 'AMBIGUOUS_REVIEW_REQUIRED' || r.reviewRequired);

  return (
    <div className="space-y-6">
      {/* Toast Notification Banner */}
      {notification && (
        <div className={`p-4 rounded-xl border flex items-center justify-between shadow-sm transition-all duration-200 ${
          notification.type === 'error' ? 'bg-red-50 border-red-200 text-red-900' :
          notification.type === 'warning' ? 'bg-amber-50 border-amber-200 text-amber-900' :
          notification.type === 'info' ? 'bg-blue-50 border-blue-200 text-blue-900' :
          'bg-emerald-50 border-emerald-200 text-emerald-900'
        }`}>
          <div className="flex items-center gap-2.5 text-xs font-semibold">
            {notification.type === 'error' ? <AlertCircle size={16} className="text-red-600 shrink-0" /> :
             notification.type === 'warning' ? <AlertTriangle size={16} className="text-amber-600 shrink-0" /> :
             notification.type === 'info' ? <Info size={16} className="text-blue-600 shrink-0" /> :
             <CheckCircle2 size={16} className="text-emerald-600 shrink-0" />}
            <span>{notification.message}</span>
          </div>
          <button 
            onClick={() => setNotification(null)}
            className="text-slate-400 hover:text-slate-700 p-1"
          >
            <X size={14} />
          </button>
        </div>
      )}

      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-[#262523]">
        <div>
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#8a8882]">
            <span>Workshop &amp; Service Bay</span>
            <ChevronRight size={12} />
            <span className="text-[#c81e1e]">Vehicle Repairs</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold text-[#141413] tracking-tight mt-1">
            Vehicle Repair Management
          </h1>
          <p className="text-[0.875rem] font-medium text-[#4b5563] mt-1">
            Workshop job cards, spare parts inventory deduction, costing &amp; warranty management.
          </p>
        </div>

        <button
          onClick={() => {
            setSelectedRepair(null);
            editOpIdRef.current = null;
            setError('');
            setIsLockedConflict(false);
            setFormData({
              registrationNumber: '',
              vehicleName: '',
              customerName: 'Showroom Stock Vehicle',
              customerPhone: '',
              repairDate: new Date().toISOString().substring(0, 10),
              repairDescription: '',
              complaint: '',
              technicianName: 'Head Workshop Mechanic',
              bayNumber: 'Bay 1',
              labourCharges: 0,
              otherRepairExpenses: 0,
              repairStatus: 'In Progress',
              workflowType: 'PRE_DELIVERY_REFURBISHMENT',
              repairType: 'Pre-Delivery Refurbishment',
              isWarrantyClaim: false,
              warrantyClaimDetails: {
                saleId: '',
                invoiceNo: '',
                costBorneBy: 'Dealership (Full)'
              },
              estimatedPartsCost: 0,
              estimatedLabourCharges: 0,
              estimatedTotalCost: 0,
              isGoodwill: false,
              goodwillReason: '',
              paymentStatus: 'Billed to Fleet',
              amountPaid: 0,
              paymentMode: 'Cash',
              paymentRef: '',
              remarks: '',
              sparePartsUsed: []
            });
            setIsModalOpen(true);
          }}
          className="inline-flex items-center gap-2 px-4 py-2 bg-[#c81e1e] hover:bg-[#a61717] text-white text-xs font-semibold rounded-md shadow-sm transition-colors cursor-pointer"
        >
          <Plus size={15} />
          <span>+ Create Vehicle Repair Job</span>
        </button>
      </div>

      {/* Metric Cards — 4 Workshop KPI Panels (Phase 3C.3 Workflow Separation) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5 sm:gap-6">
        <div className="settings-card panel-card rounded-2xl p-5 sm:p-6 shadow-xs border">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-[#374151] dark:text-slate-300 uppercase tracking-wider">Pre-Delivery Refurbishment</span>
            <span className="p-2 rounded-xl bg-blue-50 dark:bg-blue-950/60 text-[#1d4ed8] dark:text-blue-400 border border-blue-200 dark:border-blue-900/40"><Wrench size={18} /></span>
          </div>
          <div className="text-3xl font-black text-[#1d4ed8] dark:text-blue-400 mt-3 num-tabular">
            ₹{totalPreDeliveryCost.toLocaleString('en-IN')}
          </div>
          <div className="text-xs font-semibold text-[#4b5563] dark:text-slate-400 mt-1">
            {preDeliveryRepairs.length} jobs · Added to vehicle landed cost
          </div>
        </div>

        <div className="settings-card panel-card rounded-2xl p-5 sm:p-6 shadow-xs border">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-[#374151] dark:text-slate-300 uppercase tracking-wider">Customer Workshop Revenue</span>
            <span className="p-2 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 text-[#15803d] dark:text-emerald-400 border border-emerald-200 dark:border-emerald-900/40"><DollarSign size={18} /></span>
          </div>
          <div className="text-3xl font-black text-[#15803d] dark:text-emerald-400 mt-3 num-tabular">
            ₹{totalCustomerWorkshopRevenue.toLocaleString('en-IN')}
          </div>
          <div className="text-xs font-semibold text-[#4b5563] dark:text-slate-400 mt-1">
            {customerRepairs.length} jobs · Direct retail collections &amp; ledger
          </div>
        </div>

        <div className="settings-card panel-card rounded-2xl p-5 sm:p-6 shadow-xs border">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-[#374151] dark:text-slate-300 uppercase tracking-wider">30-Day Warranty Claims</span>
            <span className="p-2 rounded-xl bg-purple-50 dark:bg-purple-950/60 text-[#7e22ce] dark:text-purple-400 border border-purple-200 dark:border-purple-900/40"><AlertTriangle size={18} /></span>
          </div>
          <div className="text-3xl font-black text-[#7e22ce] dark:text-purple-400 mt-3 num-tabular">{warrantyClaims.length}</div>
          <div className="text-xs font-semibold text-[#4b5563] dark:text-slate-400 mt-1">₹{totalWarrantyClaimsCost.toLocaleString('en-IN')} dealer guarantee expenses</div>
        </div>

        <div className="settings-card panel-card rounded-2xl p-5 sm:p-6 shadow-xs border">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-[#374151] dark:text-slate-300 uppercase tracking-wider">Bays In Progress</span>
            <span className="p-2 rounded-xl bg-amber-50 dark:bg-amber-950/60 text-[#c2410c] dark:text-amber-400 border border-amber-200 dark:border-amber-900/40"><Clock size={18} /></span>
          </div>
          <div className="text-3xl font-black text-[#c2410c] dark:text-amber-400 mt-3 num-tabular">{inProgressRepairs}</div>
          <div className="text-xs font-semibold text-[#4b5563] dark:text-slate-400 mt-1">
            Vehicles active in service {cancelledRepairsCount > 0 && `(${cancelledRepairsCount} voided)`}
          </div>
        </div>
      </div>

      {/* Review Required Warning Banner */}
      {reviewRequiredRepairs.length > 0 && (
        <div className="p-3 bg-orange-50 border border-orange-300 rounded-xl text-orange-950 flex items-center justify-between shadow-2xs">
          <div className="flex items-center gap-2 text-xs font-semibold">
            <AlertCircle size={16} className="text-orange-600 shrink-0" />
            <span>
              {reviewRequiredRepairs.length} legacy job card(s) require classification review. They are isolated from automated financial alterations until reviewed.
            </span>
          </div>
          <button
            onClick={() => setTypeFilter('REVIEW_REQUIRED')}
            className="text-xs font-bold text-orange-700 underline hover:text-orange-900 cursor-pointer"
          >
            Filter Review Required
          </button>
        </div>
      )}

      {/* Filter and Search Bar */}
      <div className="settings-card panel-card rounded-2xl p-4 sm:p-5 shadow-xs border flex flex-col sm:flex-row items-center justify-between gap-4">
        <div className="relative w-full sm:w-80">
          <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#8a8882]" />
          <input
            type="text"
            placeholder="Search by Reg No, Description, Repair ID..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-8 pr-3 py-1.5 text-xs bg-[#f6f6f4] border border-[#e5e4de] rounded-md focus:outline-none focus:border-[#c81e1e]"
          />
        </div>

        <div className="flex items-center gap-2 w-full sm:w-auto">
          <select
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value)}
            className="text-xs bg-[#f6f6f4] border border-[#e5e4de] rounded-md px-2.5 py-1.5 focus:outline-none font-semibold"
          >
            <option value="ALL">All Workflows</option>
            <option value="PRE_DELIVERY">🏢 Pre-Delivery Refurbishment</option>
            <option value="CUSTOMER_WORKSHOP">👤 Customer Workshop</option>
            <option value="WARRANTY">🛡️ 30-Day Warranty Claims</option>
            <option value="REVIEW_REQUIRED">⚠️ Review Required</option>
            <option value="CANCELLED">❌ Voided / Cancelled</option>
          </select>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="text-xs bg-[#f6f6f4] border border-[#e5e4de] rounded-md px-2.5 py-1.5 focus:outline-none font-semibold"
          >
            <option value="ALL">All Repair Statuses</option>
            <option value="Open">Open</option>
            <option value="In Progress">In Progress</option>
            <option value="Completed">Completed</option>
            <option value="Delivered">Delivered</option>
            <option value="Cancelled">Cancelled (Voided)</option>
          </select>
        </div>
      </div>

      {/* SECTION BANNER: Workshop Job Cards & Refurbishment Register */}
      <div className="flex items-center justify-between px-4 py-3 bg-amber-50/70 dark:bg-amber-950/40 border border-amber-200/70 dark:border-amber-900/40 rounded-xl shadow-2xs">
        <div className="flex items-center gap-2.5">
          <span className="w-2.5 h-2.5 rounded-full bg-[#c2410c]"></span>
          <h2 className="text-[0.82rem] font-bold text-amber-950 dark:text-amber-200 uppercase tracking-wider">
            Workshop Job Cards &amp; Service Bay Register
          </h2>
          <span className="text-xs font-semibold px-2 py-0.5 rounded-md bg-amber-100/80 dark:bg-amber-900/60 text-amber-800 dark:text-amber-300">
            {filteredRepairs.length} Job Cards
          </span>
        </div>
        <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
          Parts, Labour &amp; Maintenance Tracking
        </div>
      </div>

      {/* Repairs Table */}
      <div className="bg-white border border-[#e5e4de] rounded-lg shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-[#f6f6f4] border-b border-[#e5e4de] text-[#75736d] uppercase font-semibold">
                <th className="py-3 px-3.5">Job / Ref</th>
                <th className="py-3 px-3.5">Vehicle Reg No.</th>
                <th className="py-3 px-3.5">Repair Description</th>
                <th className="py-3 px-3.5">Spares Fitted</th>
                <th className="py-3 px-3.5 text-right">Parts (₹)</th>
                <th className="py-3 px-3.5 text-right">Labour (₹)</th>
                <th className="py-3 px-3.5 text-right font-bold text-[#141413]">Total (₹)</th>
                <th className="py-3 px-3.5 text-center">Status</th>
                <th className="py-3 px-3.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#e5e4de]">
              {loading ? (
                <tr>
                  <td colSpan="9" className="text-center py-8 text-[#8a8882]">
                    Loading repair records from MongoDB Atlas...
                  </td>
                </tr>
              ) : filteredRepairs.length === 0 ? (
                <tr>
                  <td colSpan="9" className="text-center py-8 text-[#8a8882]">
                    No repair jobs found. Click "+ Create Vehicle Repair Job" to record maintenance.
                  </td>
                </tr>
              ) : (
                filteredRepairs.map(r => {
                  const status = r.repairStatus || r.status || 'In Progress';
                  const isCancelled = (status === 'Cancelled');
                  const isWarranty = Boolean(r.isWarrantyClaim) || r.repairType === 'Warranty Claim (After-Sale Complaint)';

                  let statusBadge = 'bg-amber-50 text-amber-700 border-amber-200';
                  if (status === 'Completed' || status === 'Delivered') statusBadge = 'bg-emerald-50 text-emerald-700 border-emerald-200';
                  if (status === 'Open') statusBadge = 'bg-blue-50 text-blue-700 border-blue-200';
                  if (isCancelled) statusBadge = 'bg-red-50 text-red-700 border-red-300 font-bold';

                  const sparesCount = (r.sparePartsUsed || []).reduce((sum, p) => sum + Number(p.quantity || 1), 0);

                  return (
                    <tr 
                      key={r._id || r.repairId} 
                      className={`transition-colors ${isCancelled ? 'bg-red-50/20 hover:bg-red-50/40 text-slate-500' : 'hover:bg-[#faf9f6]'}`}
                    >
                      <td className="py-3 px-3.5 font-bold text-[#141413]">
                        <div className="flex items-center gap-1.5">
                          <span>{r.repairId || 'REP-REF'}</span>
                          {isCancelled && <Ban size={13} className="text-red-500 shrink-0" />}
                        </div>
                        <div className="mt-1 flex items-center gap-1">
                          {isWarranty ? (
                            <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[0.62rem] font-bold bg-purple-50 text-purple-700 border border-purple-200">
                              🛡️ Warranty Claim
                            </span>
                          ) : r.isGoodwill ? (
                            <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[0.62rem] font-bold bg-amber-50 text-amber-800 border border-amber-300">
                              ⭐ Goodwill
                            </span>
                          ) : r.workflowType === 'CUSTOMER_WORKSHOP' || r.repairType === 'General Service' || r.repairType === 'Accidental Repair' ? (
                            <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[0.62rem] font-medium bg-emerald-50 text-emerald-700 border border-emerald-200">
                              👤 Customer Workshop
                            </span>
                          ) : r.workflowType === 'AMBIGUOUS_REVIEW_REQUIRED' || r.reviewRequired ? (
                            <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[0.62rem] font-bold bg-orange-50 text-orange-800 border border-orange-300">
                              ⚠️ Review Required
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[0.62rem] font-medium bg-blue-50 text-blue-700 border border-blue-200">
                              🏢 Pre-Delivery
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="py-3 px-3.5">
                        <span className="vehicle-plate-badge">{r.registrationNumber}</span>
                        <div className="text-xs font-semibold text-slate-500 dark:text-slate-400 mt-1">{r.vehicleName || 'Vehicle'}</div>
                      </td>
                      <td className="py-3 px-3.5 max-w-xs">
                        <div className="font-semibold text-[#141413] truncate">{r.repairDescription}</div>
                        <div className="text-xs text-[#8a8882] mt-0.5">{r.technicianName} · {r.bayNumber || 'Bay 1'}</div>
                      </td>
                      <td className="py-3 px-3.5">
                        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#141413]">
                          <Package size={13} className={isCancelled ? 'text-slate-400' : 'text-[#8a8882]'} />
                          <span>{sparesCount} parts</span>
                          {isCancelled && <span className="text-[0.65rem] text-emerald-600 font-bold ml-1">(Restored)</span>}
                        </span>
                      </td>
                      <td className="py-3 px-3.5 text-right font-medium text-[#75736d] num-tabular">
                        {isCancelled ? (
                          <span className="line-through text-slate-400">₹{Number(r.partsCost || 0).toLocaleString('en-IN')}</span>
                        ) : (
                          `₹${Number(r.partsCost || 0).toLocaleString('en-IN')}`
                        )}
                      </td>
                      <td className="py-3 px-3.5 text-right font-medium text-[#75736d] num-tabular">
                        {isCancelled ? (
                          <span className="line-through text-slate-400">₹{Number(r.labourCharges || 0).toLocaleString('en-IN')}</span>
                        ) : (
                          `₹${Number(r.labourCharges || 0).toLocaleString('en-IN')}`
                        )}
                      </td>
                      <td className="py-3 px-3.5 text-right font-black num-tabular text-sm">
                        {isCancelled ? (
                          <div>
                            <span className="line-through text-slate-400 text-xs">₹{Number(r.totalRepairCost || 0).toLocaleString('en-IN')}</span>
                            <div className="text-[0.7rem] font-bold text-red-600">₹0 (Voided)</div>
                          </div>
                        ) : (
                          <div>
                            <span className="text-red-600 dark:text-red-400">₹{Number(r.totalRepairCost || 0).toLocaleString('en-IN')}</span>
                            {(r.workflowType === 'CUSTOMER_WORKSHOP' || r.repairType === 'Customer Workshop') &&
                              !r.isGoodwillRepair &&
                              Math.max(0, Number(r.totalRepairCost || 0) - Number(r.amountPaid || 0)) > 0 && (
                                <div className="text-[0.68rem] font-bold text-amber-700 mt-0.5">
                                  Pending: ₹{Math.max(0, Number(r.totalRepairCost || 0) - Number(r.amountPaid || 0)).toLocaleString('en-IN')}
                                </div>
                              )}
                          </div>
                        )}
                      </td>
                      <td className="py-3 px-3.5 text-center">
                        <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[0.68rem] font-semibold border ${statusBadge}`}>
                          {isCancelled && <Ban size={10} />}
                          <span>{status}</span>
                        </span>
                      </td>
                      <td className="py-3 px-3.5 text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          {/* Print / View Ticket */}
                          <button
                            onClick={() => {
                              setSelectedPrintTicket(r);
                              setIsPrintModalOpen(true);
                            }}
                            title="Print / View Job Card Bill"
                            className="p-1 rounded bg-[#f6f6f4] hover:bg-[#e5e4de] text-slate-700 transition-colors cursor-pointer"
                          >
                            <Printer size={13} />
                          </button>

                          {/* Edit / Inspect Job Card */}
                          <button
                            onClick={() => handleEdit(r)}
                            title={isCancelled ? 'View Cancelled Job Card (Read Only)' : 'Edit Repair Order & Parts'}
                            className={`p-1 rounded transition-colors cursor-pointer ${
                              isCancelled 
                                ? 'bg-slate-100 hover:bg-slate-200 text-slate-600' 
                                : 'bg-[#f6f6f4] hover:bg-[#e5e4de] text-[#141413]'
                            }`}
                          >
                            {isCancelled ? <Eye size={13} /> : <Edit size={13} />}
                          </button>

                          {/* Cancel Job Card Action */}
                          {!isCancelled && (
                            <button
                              onClick={() => openCancelModal(r)}
                              title="Cancel Job Card & Restore Stock"
                              className="p-1 rounded bg-amber-50 hover:bg-amber-100 text-amber-800 transition-colors cursor-pointer"
                            >
                              <Ban size={13} />
                            </button>
                          )}

                          {/* Safe Delete / Archive (Admin Only) */}
                          {canDeleteRecord(currentUser?.role) && (
                            <button
                              onClick={() => openDeleteModal(r)}
                              title="Safe Delete / Archive Record (Admin Only)"
                              className="p-1 rounded bg-red-50 hover:bg-red-100 text-red-700 transition-colors cursor-pointer"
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

      {/* ===================================================================== */}
      {/* MODAL 1: CREATE / EDIT / INSPECT JOB CARD */}
      {/* ===================================================================== */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4 overflow-y-auto">
          <div className="bg-white rounded-lg shadow-2xl border border-[#262523] w-full max-w-4xl my-8 overflow-hidden animate-in fade-in zoom-in-95 duration-150">
            <div className="flex items-center justify-between px-5 py-3.5 bg-[#141413] text-white">
              <div className="flex items-center gap-2">
                <Wrench size={17} className={isSelectedRepairCancelled ? 'text-red-500' : 'text-[#c81e1e]'} />
                <h2 className="text-sm font-semibold tracking-wide">
                  {isSelectedRepairCancelled 
                    ? `Job Card #${selectedRepair?.repairId} (Cancelled — Read Only)` 
                    : selectedRepair 
                      ? `Edit Workshop Job Card #${selectedRepair?.repairId}` 
                      : 'Create New Vehicle Repair & Spare Parts Order'}
                </h2>
              </div>
              <button 
                onClick={() => {
                  setIsModalOpen(false);
                  editOpIdRef.current = null;
                }}
                className="text-[#8a8882] hover:text-white transition-colors cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="p-5 space-y-4 max-h-[80vh] overflow-y-auto text-xs">
              {/* Cancelled Protection Banner */}
              {isSelectedRepairCancelled && (
                <div className="p-3 bg-red-50 border-2 border-red-300 rounded-md text-red-950 space-y-1">
                  <div className="flex items-center gap-1.5 font-bold text-xs text-red-900">
                    <Ban size={15} className="text-red-600 shrink-0" />
                    <span>THIS JOB CARD HAS BEEN CANCELLED AND VOIDED</span>
                  </div>
                  <p className="text-[0.72rem] text-red-800 leading-relaxed">
                    Cancelled on {selectedRepair?.cancelledAt ? new Date(selectedRepair.cancelledAt).toLocaleString('en-IN') : 'Record'} 
                    {selectedRepair?.cancelledBy ? ` by ${selectedRepair.cancelledBy}` : ''}.
                    {selectedRepair?.cancellationReason && ` Reason: "${selectedRepair.cancellationReason}"`}
                  </p>
                  <p className="text-[0.7rem] text-red-700 font-semibold">
                    All spare parts inventory has been restored to warehouse stock. Vehicle landed costs were reconciled. Editing is permanently disabled.
                  </p>
                </div>
              )}

              {/* Error Banner with Retry */}
              {error && (
                <div className="p-3 bg-red-50 border border-red-200 text-red-800 rounded-md flex items-start justify-between gap-2">
                  <div className="flex items-start gap-1.5">
                    <AlertCircle size={15} className="text-red-600 shrink-0 mt-0.5" />
                    <div>
                      <div className="font-bold text-xs">Operation Error</div>
                      <div className="text-[0.72rem] mt-0.5">{error}</div>
                    </div>
                  </div>
                  {isLockedConflict && (
                    <button
                      type="button"
                      onClick={handleSubmit}
                      disabled={submitting}
                      className="px-2.5 py-1 bg-red-600 hover:bg-red-700 text-white font-semibold rounded text-xs shrink-0 cursor-pointer"
                    >
                      {submitting ? 'Retrying...' : 'Retry Operation'}
                    </button>
                  )}
                </div>
              )}

              {/* 1. Workflow Selection Tabs (Pre-Delivery vs Customer Workshop vs Warranty Claim) */}
              <div className="space-y-1.5">
                <label className="block text-[0.72rem] font-bold text-[#75736d] uppercase tracking-wider">
                  Workshop Business Workflow *
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <button
                    type="button"
                    disabled={isSelectedRepairCancelled}
                    onClick={() => {
                      if (formData.workflowType === 'PRE_DELIVERY_REFURBISHMENT') return;
                      setFormData({
                        ...formData,
                        workflowType: 'PRE_DELIVERY_REFURBISHMENT',
                        repairType: 'Pre-Delivery Refurbishment',
                        isWarrantyClaim: false,
                        paymentStatus: 'Billed to Fleet',
                        customerName: 'Showroom Stock Vehicle',
                        customerPhone: '',
                        registrationNumber: '',
                        vehicleName: '',
                        repairDescription: '',
                        partsCost: 0,
                        labourCharges: 0,
                        otherRepairExpenses: 0,
                        sparePartsUsed: [],
                        estimatedPartsCost: 0,
                        estimatedLabourCost: 0,
                        amountPaid: 0,
                        isGoodwill: false,
                        goodwillReason: ''
                      });
                    }}
                    className={`py-2 px-3 rounded-lg border text-left transition-all cursor-pointer ${
                      formData.workflowType === 'PRE_DELIVERY_REFURBISHMENT'
                        ? 'border-blue-600 bg-blue-50/80 text-blue-900 font-bold shadow-xs'
                        : 'border-[#e5e4de] bg-[#f6f6f4] text-[#75736d] hover:bg-slate-100'
                    }`}
                  >
                    <div className="flex items-center gap-1.5">
                      <Wrench size={14} className="text-blue-600 shrink-0" />
                      <span className="text-xs">Pre-Delivery</span>
                    </div>
                    <div className="text-[0.65rem] font-normal text-slate-500 mt-0.5">Dealership Stock Prep</div>
                  </button>

                  <button
                    type="button"
                    disabled={isSelectedRepairCancelled}
                    onClick={() => {
                      if (formData.workflowType === 'CUSTOMER_WORKSHOP') return;
                      setFormData({
                        ...formData,
                        workflowType: 'CUSTOMER_WORKSHOP',
                        repairType: 'General Service',
                        isWarrantyClaim: false,
                        paymentStatus: 'Unpaid',
                        customerName: '',
                        customerPhone: '',
                        registrationNumber: '',
                        vehicleName: '',
                        repairDescription: '',
                        partsCost: 0,
                        labourCharges: 0,
                        otherRepairExpenses: 0,
                        sparePartsUsed: [],
                        estimatedPartsCost: 0,
                        estimatedLabourCost: 0,
                        amountPaid: 0
                      });
                    }}
                    className={`py-2 px-3 rounded-lg border text-left transition-all cursor-pointer ${
                      formData.workflowType === 'CUSTOMER_WORKSHOP'
                        ? 'border-emerald-600 bg-emerald-50/80 text-emerald-900 font-bold shadow-xs'
                        : 'border-[#e5e4de] bg-[#f6f6f4] text-[#75736d] hover:bg-slate-100'
                    }`}
                  >
                    <div className="flex items-center gap-1.5">
                      <User size={14} className="text-emerald-600 shrink-0" />
                      <span className="text-xs">Customer Workshop</span>
                    </div>
                    <div className="text-[0.65rem] font-normal text-slate-500 mt-0.5">Retail Paid Repairs</div>
                  </button>

                  <button
                    type="button"
                    disabled={isSelectedRepairCancelled}
                    onClick={() => {
                      if (formData.workflowType === 'WARRANTY_CLAIM') return;
                      setFormData({
                        ...formData,
                        workflowType: 'WARRANTY_CLAIM',
                        repairType: 'Warranty Claim (After-Sale Complaint)',
                        isWarrantyClaim: true,
                        paymentStatus: 'Free Under Warranty',
                        customerName: '',
                        customerPhone: '',
                        registrationNumber: '',
                        vehicleName: '',
                        repairDescription: '',
                        partsCost: 0,
                        labourCharges: 0,
                        otherRepairExpenses: 0,
                        sparePartsUsed: [],
                        estimatedPartsCost: 0,
                        estimatedLabourCost: 0,
                        amountPaid: 0,
                        isGoodwill: false,
                        goodwillReason: ''
                      });
                    }}
                    className={`py-2 px-3 rounded-lg border text-left transition-all cursor-pointer ${
                      formData.workflowType === 'WARRANTY_CLAIM'
                        ? 'border-purple-600 bg-purple-50/80 text-purple-900 font-bold shadow-xs'
                        : 'border-[#e5e4de] bg-[#f6f6f4] text-[#75736d] hover:bg-slate-100'
                    }`}
                  >
                    <div className="flex items-center gap-1.5">
                      <AlertTriangle size={14} className="text-purple-600 shrink-0" />
                      <span className="text-xs">Warranty Claim</span>
                    </div>
                    <div className="text-[0.65rem] font-normal text-slate-500 mt-0.5">30-Day Guarantee</div>
                  </button>
                </div>
              </div>

              {/* Workflow Details & Customer/Goodwill Section */}
              {formData.workflowType === 'PRE_DELIVERY_REFURBISHMENT' ? (
                <div className="p-2.5 bg-blue-50/60 border border-blue-200 rounded-md text-[0.72rem] text-blue-900 flex items-center gap-2">
                  <Info size={15} className="text-blue-600 shrink-0" />
                  <span>
                    Dealership Pre-Delivery Refurbishment applies strictly to unsold inventory vehicles. Incurred costs automatically join pre-sale vehicle landed cost.
                  </span>
                </div>
              ) : formData.workflowType === 'CUSTOMER_WORKSHOP' ? (
                <div className="space-y-3 p-3 bg-emerald-50/50 border border-emerald-200 rounded-md">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[0.72rem] font-medium text-emerald-950 mb-1">Customer / Owner Name *</label>
                      <input
                        type="text"
                        disabled={isSelectedRepairCancelled}
                        placeholder="e.g. Ramesh Kumar or Walk-In Customer"
                        value={formData.customerName}
                        onChange={(e) => setFormData({ ...formData, customerName: e.target.value })}
                        className="w-full px-2.5 py-1.5 bg-white border border-emerald-300 rounded focus:outline-none disabled:opacity-60"
                      />
                    </div>
                    <div>
                      <label className="block text-[0.72rem] font-medium text-emerald-950 mb-1">Customer Phone Number</label>
                      <input
                        type="text"
                        disabled={isSelectedRepairCancelled}
                        placeholder="e.g. +91 98765 43210"
                        value={formData.customerPhone}
                        onChange={(e) => setFormData({ ...formData, customerPhone: e.target.value })}
                        className="w-full px-2.5 py-1.5 bg-white border border-emerald-300 rounded focus:outline-none disabled:opacity-60"
                      />
                    </div>
                  </div>

                  {/* Payment Status & Goodwill Toggle */}
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
                    <div>
                      <label className="block text-[0.72rem] font-medium text-emerald-950 mb-1">Billing Status</label>
                      <select
                        disabled={isSelectedRepairCancelled || formData.isGoodwill}
                        value={formData.isGoodwill ? 'Goodwill Free Repair' : formData.paymentStatus}
                        onChange={(e) => setFormData({ ...formData, paymentStatus: e.target.value })}
                        className="w-full px-2.5 py-1.5 bg-white border border-emerald-300 rounded text-xs font-semibold focus:outline-none disabled:opacity-60"
                      >
                        <option value="Unpaid">Unpaid (Billed to Account)</option>
                        <option value="Paid">Paid in Full</option>
                        <option value="Partial">Partial Payment</option>
                        <option value="Goodwill Free Repair">Goodwill Free Repair</option>
                      </select>
                    </div>

                    <div>
                      <label className="block text-[0.72rem] font-medium text-emerald-950 mb-1">Payment Mode</label>
                      <select
                        disabled={isSelectedRepairCancelled || formData.isGoodwill || formData.paymentStatus === 'Unpaid'}
                        value={formData.paymentMode}
                        onChange={(e) => setFormData({ ...formData, paymentMode: e.target.value })}
                        className="w-full px-2.5 py-1.5 bg-white border border-emerald-300 rounded text-xs focus:outline-none disabled:opacity-60"
                      >
                        <option value="Cash">Cash</option>
                        <option value="UPI">UPI / QR Code</option>
                        <option value="Bank Transfer">Bank Transfer (NEFT/RTGS)</option>
                        <option value="Cheque">Cheque</option>
                      </select>
                    </div>

                    <div>
                      <label className="block text-[0.72rem] font-medium text-emerald-950 mb-1">Amount Received (₹)</label>
                      <input
                        type="number"
                        min="0"
                        disabled={isSelectedRepairCancelled || formData.isGoodwill || formData.paymentStatus === 'Unpaid'}
                        value={formData.amountPaid}
                        onChange={(e) => setFormData({ ...formData, amountPaid: Number(e.target.value) })}
                        className="w-full px-2.5 py-1.5 bg-white border border-emerald-300 rounded text-xs font-semibold focus:outline-none disabled:opacity-60"
                      />
                    </div>
                  </div>

                  {/* Goodwill Free Repair Checkbox & Authorization Reason */}
                  <div className="pt-2 border-t border-emerald-200/80 space-y-2">
                    <label className="flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        disabled={isSelectedRepairCancelled}
                        checked={formData.isGoodwill}
                        onChange={(e) => {
                          const checked = e.target.checked;
                          setFormData({
                            ...formData,
                            isGoodwill: checked,
                            paymentStatus: checked ? 'Goodwill Free Repair' : 'Unpaid',
                            amountPaid: checked ? 0 : formData.amountPaid
                          });
                        }}
                        className="rounded text-amber-600 focus:ring-amber-500"
                      />
                      <span className="text-xs font-bold text-amber-900">
                        Authorize as Free Goodwill Repair (Requires Admin Authorization)
                      </span>
                    </label>

                    {formData.isGoodwill && (
                      <div className="p-2.5 bg-amber-50 border border-amber-300 rounded space-y-1">
                        <div className="flex items-center justify-between text-[0.7rem] font-semibold text-amber-950">
                          <span>Mandatory Goodwill Reason *</span>
                          {currentUser?.role !== 'ADMIN' && (
                            <span className="text-red-600 font-bold">⚠️ Admin Authorization Required</span>
                          )}
                        </div>
                        <input
                          type="text"
                          required={formData.isGoodwill}
                          placeholder="Provide audit justification (e.g. VIP customer complimentary service, repeat visit courtesy)"
                          value={formData.goodwillReason}
                          onChange={(e) => setFormData({ ...formData, goodwillReason: e.target.value })}
                          className="w-full px-2.5 py-1.5 bg-white border border-amber-300 rounded text-xs focus:outline-none"
                        />
                      </div>
                    )}
                  </div>
                </div>
              ) : null}

              {/* Dynamic 30-Day Showroom Warranty Callout */}
              {(formData.isWarrantyClaim || formData.repairType === 'Warranty Claim (After-Sale Complaint)') && (
                <div className="p-3 bg-purple-50/80 border border-purple-200 rounded-md text-purple-900 space-y-2">
                  <div className="font-bold flex items-center justify-between text-xs">
                    <div className="flex items-center gap-1.5 text-purple-950">
                      <AlertTriangle size={14} className="text-purple-700" />
                      <span>30-Day Showroom Warranty Claim</span>
                    </div>
                    <span className="text-[0.68rem] bg-purple-200 text-purple-900 px-1.5 py-0.5 rounded font-bold">
                      Billed to Dealership
                    </span>
                  </div>
                  <p className="text-[0.7rem] text-purple-800 leading-relaxed">
                    This job card expenses (parts + labour) will automatically be charged under the 30-day warranty guarantee and deducted from the Net Profit of this vehicle's sale invoice. If cancelled, warranty expenses are completely reversed.
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
                    <div>
                      <label className="block text-[0.68rem] font-semibold text-purple-900 mb-0.5">Cost Borne By</label>
                      <select
                        disabled={isSelectedRepairCancelled}
                        value={formData.warrantyClaimDetails?.costBorneBy || 'Dealership (Full)'}
                        onChange={(e) => setFormData({
                          ...formData,
                          warrantyClaimDetails: { ...(formData.warrantyClaimDetails || {}), costBorneBy: e.target.value }
                        })}
                        className="w-full px-2 py-1 bg-white border border-purple-300 rounded text-xs font-semibold focus:outline-none disabled:opacity-60"
                      >
                        <option value="Dealership (Full)">Dealership (Full Warranty)</option>
                        <option value="Customer">Customer (Out of Warranty / Paid)</option>
                        <option value="Shared">Shared (50% Dealership / 50% Customer)</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-[0.68rem] font-semibold text-purple-900 mb-0.5">Sale Invoice / Ref (Optional)</label>
                      <input
                        type="text"
                        disabled={isSelectedRepairCancelled}
                        placeholder="e.g. MDA-INV-001"
                        value={formData.warrantyClaimDetails?.invoiceNo || ''}
                        onChange={(e) => setFormData({
                          ...formData,
                          warrantyClaimDetails: { ...(formData.warrantyClaimDetails || {}), invoiceNo: e.target.value }
                        })}
                        className="w-full px-2 py-1 bg-white border border-purple-300 rounded text-xs focus:outline-none disabled:opacity-60"
                      />
                    </div>
                  </div>
                </div>
              )}

              {/* 2. Vehicle & Repair Details */}
              {!selectedRepair && vehiclesList.length > 0 && (
                <div className="bg-slate-50 border border-slate-200 rounded-lg p-2.5">
                  <label className="block text-[0.72rem] font-bold text-slate-700 mb-1">
                    Quick Select Vehicle from Showroom Fleet (Optional)
                  </label>
                  <select
                    value=""
                    onChange={(e) => {
                      const reg = e.target.value;
                      if (!reg) return;
                      const found = vehiclesList.find(v => (v.registrationNumber || v.registrationNo) === reg);
                      if (found) {
                        setFormData(prev => ({
                          ...prev,
                          registrationNumber: (found.registrationNumber || found.registrationNo || '').toUpperCase(),
                          vehicleName: `${found.make || found.brand || ''} ${found.model || ''} ${found.variant || ''}`.trim()
                        }));
                      }
                    }}
                    className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded text-xs font-semibold text-slate-800 focus:outline-none focus:border-[#c81e1e]"
                  >
                    <option value="">-- Select a Showroom Vehicle (Auto-fills Reg No &amp; Model) --</option>
                    {vehiclesList
                      .filter(v => v.status !== 'Sold' && v.lifecycle_stage !== 'SOLD')
                      .map((v, idx) => {
                        const reg = v.registrationNumber || v.registrationNo || 'N/A';
                        const name = `${v.make || v.brand || ''} ${v.model || ''}`.trim();
                        return (
                          <option key={v._id || idx} value={reg}>
                            {reg} — {name} ({v.status || 'In Stock'})
                          </option>
                        );
                      })}
                  </select>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-[0.72rem] font-medium text-[#75736d] mb-1">Registration No. *</label>
                  <input
                    type="text"
                    required
                    disabled={isSelectedRepairCancelled}
                    placeholder="e.g. CG-04-MB-1234"
                    value={formData.registrationNumber}
                    onChange={(e) => setFormData({ ...formData, registrationNumber: e.target.value.toUpperCase() })}
                    className="w-full px-2.5 py-1.5 bg-[#f6f6f4] border border-[#e5e4de] rounded font-mono font-semibold text-[#c81e1e] focus:outline-none disabled:opacity-60 disabled:bg-slate-100"
                  />
                </div>
                <div>
                  <label className="block text-[0.72rem] font-medium text-[#75736d] mb-1">Vehicle Name / Model</label>
                  <input
                    type="text"
                    disabled={isSelectedRepairCancelled}
                    placeholder="e.g. Hero Splendor Plus"
                    value={formData.vehicleName}
                    onChange={(e) => setFormData({ ...formData, vehicleName: e.target.value })}
                    className="w-full px-2.5 py-1.5 bg-[#f6f6f4] border border-[#e5e4de] rounded focus:outline-none disabled:opacity-60 disabled:bg-slate-100"
                  />
                </div>
                <div>
                  <label className="block text-[0.72rem] font-medium text-[#75736d] mb-1">Repair Date</label>
                  <input
                    type="date"
                    disabled={isSelectedRepairCancelled}
                    value={formData.repairDate}
                    onChange={(e) => setFormData({ ...formData, repairDate: e.target.value })}
                    className="w-full px-2.5 py-1.5 bg-[#f6f6f4] border border-[#e5e4de] rounded focus:outline-none disabled:opacity-60 disabled:bg-slate-100"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[0.72rem] font-medium text-[#75736d] mb-1">Repair Description / Work Order *</label>
                <input
                  type="text"
                  required
                  disabled={isSelectedRepairCancelled}
                  placeholder="e.g. Carburetor tuning, clutch cable replacement, brake overhaul"
                  value={formData.repairDescription}
                  onChange={(e) => setFormData({ ...formData, repairDescription: e.target.value })}
                  className="w-full px-2.5 py-1.5 bg-[#f6f6f4] border border-[#e5e4de] rounded focus:outline-none disabled:opacity-60 disabled:bg-slate-100"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-[0.72rem] font-medium text-[#75736d] mb-1">Technician / Mechanic</label>
                  <input
                    type="text"
                    disabled={isSelectedRepairCancelled}
                    value={formData.technicianName}
                    onChange={(e) => setFormData({ ...formData, technicianName: e.target.value })}
                    className="w-full px-2.5 py-1.5 bg-[#f6f6f4] border border-[#e5e4de] rounded focus:outline-none disabled:opacity-60 disabled:bg-slate-100"
                  />
                </div>
                <div>
                  <label className="block text-[0.72rem] font-medium text-[#75736d] mb-1">Workshop Bay</label>
                  <input
                    type="text"
                    disabled={isSelectedRepairCancelled}
                    value={formData.bayNumber}
                    onChange={(e) => setFormData({ ...formData, bayNumber: e.target.value })}
                    className="w-full px-2.5 py-1.5 bg-[#f6f6f4] border border-[#e5e4de] rounded focus:outline-none disabled:opacity-60 disabled:bg-slate-100"
                  />
                </div>
                <div>
                  <label className="block text-[0.72rem] font-medium text-[#75736d] mb-1">Repair Status</label>
                  <select
                    disabled={isSelectedRepairCancelled}
                    value={formData.repairStatus}
                    onChange={(e) => setFormData({ ...formData, repairStatus: e.target.value })}
                    className="w-full px-2.5 py-1.5 bg-[#f6f6f4] border border-[#e5e4de] rounded font-semibold focus:outline-none disabled:opacity-60 disabled:bg-slate-100"
                  >
                    <option value="Open">Open</option>
                    <option value="In Progress">In Progress</option>
                    <option value="Completed">Completed</option>
                    <option value="Delivered">Delivered</option>
                    {isSelectedRepairCancelled && <option value="Cancelled">Cancelled (Voided)</option>}
                  </select>
                </div>
              </div>

              {/* 2. Spare Parts Picker with Real Inventory Integration */}
              <div className="bg-[#f6f6f4] p-3 rounded-md border border-[#e5e4de] space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-[#141413] text-[0.8rem]">Spare Parts Used from Warehouse</span>
                  <span className="text-[0.7rem] text-[#8a8882]">
                    {isSelectedRepairCancelled ? 'Stock restored to warehouse' : 'Auto-deducts physical inventory'}
                  </span>
                </div>

                {/* Dropdown to add spare parts (Disabled if Cancelled) */}
                {!isSelectedRepairCancelled && (
                  <div className="flex items-center gap-2">
                    <select
                      onChange={(e) => {
                        handleAddPartLine(e.target.value);
                        e.target.value = '';
                      }}
                      className="w-full px-2.5 py-1.5 bg-white border border-[#e5e4de] rounded text-xs focus:outline-none"
                    >
                      <option value="">-- Select Spare Part from Warehouse --</option>
                      {partsList.map(p => {
                        const stock = Number(p.quantity !== undefined ? p.quantity : (p.stock || 0));
                        return (
                          <option 
                            key={p.partId || p._id} 
                            value={p.partId}
                            disabled={stock <= 0}
                          >
                            {p.partName || p.name} (Available: {stock} | ₹{p.purchasePrice || p.unitCost}) {stock <= 0 ? '— [OUT OF STOCK]' : ''}
                          </option>
                        );
                      })}
                    </select>
                  </div>
                )}

                {/* Selected parts table */}
                {formData.sparePartsUsed.length > 0 ? (
                  <div className="space-y-1.5 pt-2">
                    {formData.sparePartsUsed.map((p, idx) => {
                      const warehousePart = partsList.find(item => item.partId === p.partId);
                      const warehouseStock = Number(warehousePart?.quantity !== undefined ? warehousePart.quantity : (warehousePart?.stock || 0));

                      return (
                        <div key={idx} className="flex items-center justify-between p-2 bg-white rounded border border-[#e5e4de]">
                          <div className="font-semibold text-[#141413] flex-1">
                            <div>{p.partName}</div>
                            <div className="text-[0.68rem] text-[#8a8882]">
                              @ ₹{p.unitCost} {!isSelectedRepairCancelled && `· Available in warehouse: ${warehouseStock}`}
                            </div>
                          </div>
                          <div className="flex items-center gap-2">
                            <input
                              type="number"
                              min="1"
                              disabled={isSelectedRepairCancelled}
                              value={p.quantity}
                              onChange={(e) => handlePartQtyChange(idx, e.target.value)}
                              className="w-16 px-1.5 py-0.5 border border-[#e5e4de] rounded text-center font-bold disabled:bg-slate-100 disabled:opacity-60"
                            />
                            <span className="font-bold text-[#141413] w-20 text-right">₹{p.totalCost}</span>
                            {!isSelectedRepairCancelled && (
                              <button
                                type="button"
                                onClick={() => handleRemovePartLine(idx)}
                                title="Remove Part"
                                className="p-1 text-red-600 hover:bg-red-50 rounded cursor-pointer"
                              >
                                <X size={13} />
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <div className="text-[0.72rem] text-[#8a8882] italic py-1">
                    No spare parts added. Select from dropdown above if parts are fitted.
                  </div>
                )}
              </div>

              {/* 3. Estimated Quotation (Separated from Actual Incurred) */}
              <div className="bg-[#f6f6f4] p-3 rounded-md border border-[#e5e4de] space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-[#141413] text-[0.8rem]">Initial Quotation / Estimate (₹)</span>
                  <span className="text-[0.7rem] text-[#8a8882]">Pre-work estimate given to customer / showroom</span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-[0.72rem] font-medium text-[#75736d] mb-1">Estimated Parts (₹)</label>
                    <input
                      type="number"
                      min="0"
                      disabled={isSelectedRepairCancelled}
                      value={formData.estimatedPartsCost}
                      onChange={(e) => {
                        const val = Number(e.target.value);
                        setFormData({
                          ...formData,
                          estimatedPartsCost: val,
                          estimatedTotalCost: val + Number(formData.estimatedLabourCharges || 0)
                        });
                      }}
                      className="w-full px-2.5 py-1.5 bg-white border border-[#e5e4de] rounded focus:outline-none disabled:bg-slate-100"
                    />
                  </div>
                  <div>
                    <label className="block text-[0.72rem] font-medium text-[#75736d] mb-1">Estimated Labour (₹)</label>
                    <input
                      type="number"
                      min="0"
                      disabled={isSelectedRepairCancelled}
                      value={formData.estimatedLabourCharges}
                      onChange={(e) => {
                        const val = Number(e.target.value);
                        setFormData({
                          ...formData,
                          estimatedLabourCharges: val,
                          estimatedTotalCost: Number(formData.estimatedPartsCost || 0) + val
                        });
                      }}
                      className="w-full px-2.5 py-1.5 bg-white border border-[#e5e4de] rounded focus:outline-none disabled:bg-slate-100"
                    />
                  </div>
                  <div>
                    <label className="block text-[0.72rem] font-medium text-[#75736d] mb-1">Total Estimated (₹)</label>
                    <input
                      type="number"
                      readOnly
                      value={Number(formData.estimatedPartsCost || 0) + Number(formData.estimatedLabourCharges || 0)}
                      className="w-full px-2.5 py-1.5 bg-[#e5e4de] border border-[#d9d7d0] rounded font-bold text-[#141413]"
                    />
                  </div>
                </div>
              </div>

              {/* 4. Actual Incurred Cost Breakdown */}
              <div className="bg-[#f6f6f4] p-3 rounded-md border border-[#e5e4de] space-y-3">
                <div className="font-semibold text-[#141413] text-[0.8rem]">Actual Incurred Cost &amp; Labour Calculation</div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-[0.72rem] font-medium text-[#75736d] mb-1">Parts Cost (₹)</label>
                    <input
                      type="number"
                      readOnly
                      value={computedPartsCost}
                      className="w-full px-2.5 py-1.5 bg-[#e5e4de] border border-[#d9d7d0] rounded font-bold text-[#141413] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-[0.72rem] font-medium text-[#75736d] mb-1">Labour Charges (₹)</label>
                    <input
                      type="number"
                      disabled={isSelectedRepairCancelled}
                      value={formData.labourCharges}
                      onChange={(e) => setFormData({ ...formData, labourCharges: Number(e.target.value) })}
                      className="w-full px-2.5 py-1.5 bg-white border border-[#e5e4de] rounded font-semibold focus:outline-none disabled:bg-slate-100 disabled:opacity-60"
                    />
                  </div>
                  <div>
                    <label className="block text-[0.72rem] font-medium text-[#75736d] mb-1">Other Expenses (₹)</label>
                    <input
                      type="number"
                      disabled={isSelectedRepairCancelled}
                      value={formData.otherRepairExpenses}
                      onChange={(e) => setFormData({ ...formData, otherRepairExpenses: Number(e.target.value) })}
                      className="w-full px-2.5 py-1.5 bg-white border border-[#e5e4de] rounded focus:outline-none disabled:bg-slate-100 disabled:opacity-60"
                    />
                  </div>
                </div>

                <div className="p-3 bg-white rounded border border-[#e5e4de] space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-[#141413]">
                      {isSelectedRepairCancelled ? 'Historical Cost (Reconciled):' : 'Total Repair Billable Cost:'}
                    </span>
                    <span className={`text-base font-bold ${isSelectedRepairCancelled ? 'line-through text-slate-400' : 'text-[#c81e1e]'}`}>
                      ₹{computedTotalCost.toLocaleString('en-IN')}
                    </span>
                  </div>
                  {formData.workflowType === 'CUSTOMER_WORKSHOP' && !formData.isGoodwillRepair && !isSelectedRepairCancelled && (
                    <div className="flex items-center justify-between text-xs pt-1.5 border-t border-[#efeee9]">
                      <span className="text-[#75736d]">
                        Received: ₹{Number(formData.amountPaid || 0).toLocaleString('en-IN')}
                      </span>
                      <span className={`font-bold ${Math.max(0, computedTotalCost - Number(formData.amountPaid || 0)) > 0 ? 'text-amber-700' : 'text-emerald-700'}`}>
                        Pending / Balance Due: ₹{Math.max(0, computedTotalCost - Number(formData.amountPaid || 0)).toLocaleString('en-IN')}
                      </span>
                    </div>
                  )}
                </div>
              </div>

              <div className="flex items-center justify-end gap-3 pt-3 border-t border-[#e5e4de]">
                <button
                  type="button"
                  onClick={() => {
                    setIsModalOpen(false);
                    editOpIdRef.current = null;
                  }}
                  className="px-4 py-2 border border-[#e5e4de] rounded text-[#75736d] hover:bg-[#f6f6f4] transition-colors cursor-pointer"
                >
                  Close
                </button>
                {!isSelectedRepairCancelled && (
                  <button
                    type="submit"
                    disabled={submitting}
                    className="px-5 py-2 bg-[#c81e1e] hover:bg-[#a61717] text-white rounded font-semibold transition-colors disabled:opacity-60 cursor-pointer"
                  >
                    {submitting ? 'Saving & Updating Stock...' : selectedRepair ? 'Update Repair & Adjust Inventory' : 'Confirm Repair & Deduct Stock'}
                  </button>
                )}
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* MODAL 2: CONFIRM JOB CARD CANCELLATION */}
      {/* ===================================================================== */}
      {cancelModalOpen && repairToCancel && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4 overflow-y-auto">
          <div className="bg-white rounded-lg shadow-2xl border border-red-300 w-full max-w-lg my-8 overflow-hidden animate-in fade-in zoom-in-95 duration-150">
            <div className="flex items-center justify-between px-5 py-3.5 bg-red-800 text-white">
              <div className="flex items-center gap-2">
                <Ban size={18} />
                <h2 className="text-sm font-semibold tracking-wide">
                  Cancel Workshop Job Card #{repairToCancel.repairId}
                </h2>
              </div>
              <button 
                onClick={() => setCancelModalOpen(false)}
                className="text-red-200 hover:text-white transition-colors cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>

            <div className="p-5 space-y-4 text-xs">
              {cancelError && (
                <div className="p-3 bg-red-50 border border-red-200 text-red-800 rounded-md flex items-center gap-2">
                  <AlertCircle size={15} className="text-red-600 shrink-0" />
                  <span>{cancelError}</span>
                </div>
              )}

              <div className="p-3 bg-amber-50 border border-amber-200 rounded-md text-amber-900 space-y-1.5">
                <div className="font-bold flex items-center gap-1.5">
                  <AlertTriangle size={15} className="text-amber-700" />
                  <span>Inventory &amp; Cost Reconciliation Notice</span>
                </div>
                <ul className="list-disc list-inside space-y-1 text-[0.72rem] text-amber-800">
                  <li>
                    All consumed spare parts (<strong>{repairToCancel.sparePartsUsed?.length || 0} items</strong>) will be restored back to warehouse inventory.
                  </li>
                  <li>
                    The vehicle actual repair cost (<strong>₹{Number(repairToCancel.totalRepairCost || 0).toLocaleString('en-IN')}</strong>) will be automatically reconciled.
                  </li>
                  {repairToCancel.isWarrantyClaim && (
                    <li>
                      30-Day warranty claim expense will be reversed and sales profit restored.
                    </li>
                  )}
                  <li>
                    Historical record is preserved with full audit trail for accountability.
                  </li>
                </ul>
              </div>

              <div>
                <label className="block text-[0.72rem] font-bold text-slate-700 mb-1">
                  Cancellation Reason (Mandatory for Audit Trail) *
                </label>
                <textarea
                  rows="3"
                  required
                  placeholder="e.g. Customer cancelled refurbishment request, wrong parts entered, job duplicated"
                  value={cancellationReason}
                  onChange={(e) => setCancellationReason(e.target.value)}
                  className="w-full px-2.5 py-1.5 bg-[#f6f6f4] border border-[#e5e4de] rounded focus:outline-none focus:border-red-600 font-medium"
                ></textarea>
              </div>

              <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setCancelModalOpen(false)}
                  disabled={cancelling}
                  className="px-4 py-2 border border-slate-300 rounded text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer"
                >
                  Keep Job Card
                </button>
                <button
                  type="button"
                  onClick={handleConfirmCancellation}
                  disabled={cancelling || !cancellationReason.trim()}
                  className="px-5 py-2 bg-red-700 hover:bg-red-800 text-white rounded font-semibold transition-colors disabled:opacity-60 flex items-center gap-1.5 cursor-pointer"
                >
                  {cancelling ? (
                    <>
                      <RefreshCw size={13} className="animate-spin" />
                      <span>Restoring Stock &amp; Cancelling...</span>
                    </>
                  ) : (
                    <>
                      <Ban size={14} />
                      <span>Confirm Cancellation</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* MODAL 3: SAFE DELETE / ARCHIVAL CONFIRMATION */}
      {/* ===================================================================== */}
      {deleteModalOpen && repairToDelete && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4 overflow-y-auto">
          <div className="bg-white rounded-lg shadow-2xl border border-slate-300 w-full max-w-md my-8 overflow-hidden animate-in fade-in zoom-in-95 duration-150">
            <div className="flex items-center justify-between px-5 py-3.5 bg-slate-900 text-white">
              <div className="flex items-center gap-2">
                <Trash2 size={16} className="text-red-400" />
                <h2 className="text-sm font-semibold tracking-wide">
                  Delete / Archive Job Card #{repairToDelete.repairId}
                </h2>
              </div>
              <button 
                onClick={() => setDeleteModalOpen(false)}
                className="text-slate-400 hover:text-white transition-colors cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>

            <div className="p-5 space-y-4 text-xs">
              {deleteFeedback && (
                <div className={`p-3 rounded-md text-xs font-semibold ${
                  deleteFeedback.type === 'error' ? 'bg-red-50 text-red-800 border border-red-200' : 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                }`}>
                  {deleteFeedback.message}
                </div>
              )}

              {/* History check explanation */}
              {(repairToDelete.sparePartsUsed?.length > 0 || Number(repairToDelete.totalRepairCost || 0) > 0 || repairToDelete.repairStatus === 'Cancelled') ? (
                <div className="p-3 bg-blue-50 border border-blue-200 rounded-md text-blue-900 space-y-1.5">
                  <div className="font-bold flex items-center gap-1.5">
                    <ShieldCheck size={16} className="text-blue-700" />
                    <span>Safe Financial &amp; Stock Archiving</span>
                  </div>
                  <p className="text-[0.72rem] text-blue-800 leading-relaxed">
                    This Job Card contains inventory movements or financial expense records. Under Dealership Audit Compliance (Rule G), deleting this record will <strong>safely void &amp; archive it</strong>, restore spare parts stock, and reconcile landed costs while preserving the history.
                  </p>
                </div>
              ) : (
                <div className="p-3 bg-slate-50 border border-slate-200 rounded-md text-slate-800 space-y-1">
                  <div className="font-bold">Permanent Empty Draft Deletion</div>
                  <p className="text-[0.72rem] text-slate-600">
                    This draft Job Card has no spare parts or recorded expenses. It will be permanently removed from the database.
                  </p>
                </div>
              )}

              <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setDeleteModalOpen(false)}
                  disabled={deleting}
                  className="px-4 py-2 border border-slate-300 rounded text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleConfirmDelete}
                  disabled={deleting}
                  className="px-5 py-2 bg-red-700 hover:bg-red-800 text-white rounded font-semibold transition-colors disabled:opacity-60 flex items-center gap-1.5 cursor-pointer"
                >
                  {deleting ? (
                    <>
                      <RefreshCw size={13} className="animate-spin" />
                      <span>Processing...</span>
                    </>
                  ) : (
                    <span>Confirm Delete / Archive</span>
                  )}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* MODAL 4: PRINT / VIEW JOB CARD BILL */}
      {/* ===================================================================== */}
      <JobCardPrintModal
        isOpen={isPrintModalOpen}
        onClose={() => {
          setIsPrintModalOpen(false);
          setSelectedPrintTicket(null);
        }}
        ticket={selectedPrintTicket}
        settings={{
          showroom_name: 'Maa Durga Automobile',
          tagline: 'Premium Pre-Owned Two-Wheelers & Multibrand Workshop',
          address: 'Main Road, Phoolchowk, Raipur, Chhattisgarh 492001',
          phone: '+91 98261 23456',
          email: 'service@maadurgaauto.in',
          gstin: '22AAAAA0000A1Z5',
          currency_symbol: '₹'
        }}
      />
    </div>
  );
}
