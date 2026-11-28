const mongoose = require('mongoose');
const crypto = require('crypto');
const VehicleRepair = require('../models/VehicleRepair');
const Vehicle = require('../models/Vehicle');
const VehicleSale = require('../models/VehicleSale');
const Customer = require('../models/Customer');
const Part = require('../models/Part');
const financialService = require('../services/financialService');
const { logActivity } = require('../services/activityLogger');

const generateRepairId = async () => {
  const count = await VehicleRepair.countDocuments();
  const rand = Math.floor(1000 + Math.random() * 9000);
  return `MDA-REP-${(count + 1).toString().padStart(4, '0')}-${rand}`;
};

// @desc Get all vehicle repairs
exports.getRepairs = async (req, res) => {
  try {
    const { status, registrationNumber, vehicleId, workflowType, reviewRequired, search, page = 1, limit = 100 } = req.query;
    const filter = {};

    if (status) filter.repairStatus = status;
    if (registrationNumber) filter.registrationNumber = registrationNumber.toUpperCase();
    if (vehicleId) filter.vehicleId = vehicleId;
    if (workflowType) filter.workflowType = workflowType;
    if (reviewRequired !== undefined) filter.reviewRequired = (reviewRequired === 'true');

    if (search) {
      const q = search.trim();
      filter.$or = [
        { repairId: new RegExp(q, 'i') },
        { registrationNumber: new RegExp(q, 'i') },
        { customerName: new RegExp(q, 'i') },
        { repairDescription: new RegExp(q, 'i') },
        { technicianName: new RegExp(q, 'i') }
      ];
    }

    const total = await VehicleRepair.countDocuments(filter);
    const repairs = await VehicleRepair.find(filter)
      .sort({ createdAt: -1, _id: -1 })
      .skip((page - 1) * limit)
      .limit(Number(limit));

    // Stats
    const activeRepairsCount = await VehicleRepair.countDocuments({
      repairStatus: { $in: ['Open', 'In Progress'] }
    });

    const preDeliveryCount = await VehicleRepair.countDocuments({
      $or: [
        { workflowType: 'PRE_DELIVERY_REFURBISHMENT' },
        { workflowType: { $exists: false }, repairType: 'Pre-Delivery Refurbishment' }
      ]
    });

    const customerWorkshopCount = await VehicleRepair.countDocuments({
      $or: [
        { workflowType: 'CUSTOMER_WORKSHOP' },
        { workflowType: { $exists: false }, repairType: { $in: ['General Service', 'Accidental Repair'] } }
      ]
    });

    const warrantyClaimsCount = await VehicleRepair.countDocuments({
      $or: [
        { workflowType: 'WARRANTY_CLAIM' },
        { isWarrantyClaim: true },
        { repairType: 'Warranty Claim (After-Sale Complaint)' }
      ]
    });

    const reviewRequiredCount = await VehicleRepair.countDocuments({
      $or: [
        { workflowType: 'AMBIGUOUS_REVIEW_REQUIRED' },
        { reviewRequired: true }
      ]
    });

    res.json({
      data: repairs,
      total,
      activeRepairsCount,
      workflowCounts: {
        preDelivery: preDeliveryCount,
        customerWorkshop: customerWorkshopCount,
        warrantyClaims: warrantyClaimsCount,
        reviewRequired: reviewRequiredCount
      },
      page: Number(page),
      pages: Math.ceil(total / limit)
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

// @desc Get single repair by ID
exports.getRepairById = async (req, res) => {
  try {
    const { id } = req.params;
    let repair = null;
    if (typeof id === 'string' && id.match(/^[0-9a-fA-F]{24}$/)) repair = await VehicleRepair.findById(id);
    if (!repair) {
      repair = await VehicleRepair.findOne({
        $or: [
          { repairId: id },
          { repairNumber: id },
          { jobCardNumber: id },
          { jobCardId: id },
          { ticketNo: id },
          { ticket_number: id }
        ]
      });
    }
    if (!repair) return res.status(404).json({ error: 'Repair order not found' });
    res.json(repair);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

// @desc Create a new vehicle repair & automatically deduct spare parts stock
exports.createRepair = async (req, res) => {
  try {
    const rawRegNo = req.body.registrationNumber || req.body.registrationNo || req.body.vin || req.body.regNo || '';
    const regNo = String(rawRegNo).trim().toUpperCase();

    const repairDesc = (
      req.body.repairDescription ||
      req.body.complaint ||
      req.body.notes ||
      req.body.jobType ||
      'General Workshop Service'
    ).trim();

    if (!regNo || !repairDesc) {
      return res.status(400).json({ error: 'Vehicle Registration Number and Repair Description are required' });
    }

    const vehicleId = req.body.vehicleId || '';
    const vehicleName = req.body.vehicleName || req.body.vehicle_model || req.body.vehicle_name || '';
    const customerId = req.body.customerId || req.body.customer_id || '';
    const customerName = req.body.customerName || req.body.customer_name || '';
    const customerPhone = req.body.customerPhone || req.body.customer_phone || '';
    const repairDate = req.body.repairDate || req.body.serviceDate || new Date();
    const complaint = req.body.complaint || repairDesc;
    const technicianName = req.body.technicianName || req.body.technician || req.body.assigned_technician || 'Head Workshop Mechanic';
    const bayNumber = req.body.bayNumber || req.body.bay_number || 'Bay 1';
    const rawParts = req.body.sparePartsUsed || req.body.partsUsed || req.body.parts || [];
    const labourCharges = Number(req.body.labourCharges ?? req.body.labourCost ?? req.body.labor_charges ?? 0);
    const otherRepairExpenses = Number(req.body.otherRepairExpenses ?? req.body.other_charges ?? 0);
    const repairStatus = req.body.repairStatus || req.body.status || 'In Progress';
    // Link vehicle
    let v = await Vehicle.findOne({
      $or: [
        { registrationNumber: regNo },
        { vehicleId: vehicleId }
      ]
    });

    // -------------------------------------------------------------------------
    // Workflow Classification Resolution (Phase 3C.3)
    // -------------------------------------------------------------------------
    const rawWorkflow = req.body.workflowType || req.body.workflow_type || '';
    const rawType = req.body.repairType || req.body.jobType || req.body.serviceType || '';
    const isExplicitWarranty = Boolean(req.body.isWarrantyClaim) || rawType === 'Warranty Claim (After-Sale Complaint)' || rawWorkflow === 'WARRANTY_CLAIM';

    let resolvedWorkflow = 'PRE_DELIVERY_REFURBISHMENT';
    let reviewReq = false;
    let reviewMsg = '';

    if (rawWorkflow) {
      const up = String(rawWorkflow).toUpperCase().trim();
      if (up === 'PRE_DELIVERY_REFURBISHMENT' || up === 'PRE_DELIVERY' || up === 'REFURBISHMENT') {
        resolvedWorkflow = 'PRE_DELIVERY_REFURBISHMENT';
      } else if (up === 'CUSTOMER_WORKSHOP' || up === 'CUSTOMER' || up === 'WORKSHOP') {
        resolvedWorkflow = 'CUSTOMER_WORKSHOP';
      } else if (up === 'WARRANTY_CLAIM' || up === 'WARRANTY') {
        resolvedWorkflow = 'WARRANTY_CLAIM';
      } else if (up === 'AMBIGUOUS_REVIEW_REQUIRED' || up === 'REVIEW_REQUIRED') {
        resolvedWorkflow = 'AMBIGUOUS_REVIEW_REQUIRED';
        reviewReq = true;
        reviewMsg = req.body.reviewReason || 'Explicitly flagged for workflow review';
      } else {
        resolvedWorkflow = 'AMBIGUOUS_REVIEW_REQUIRED';
        reviewReq = true;
        reviewMsg = `Unrecognized workflowType: "${rawWorkflow}"`;
      }
    } else if (isExplicitWarranty) {
      resolvedWorkflow = 'WARRANTY_CLAIM';
    } else if (rawType) {
      const tLow = rawType.toLowerCase();
      if (tLow.includes('pre-delivery') || tLow.includes('refurbish') || tLow.includes('fleet')) {
        resolvedWorkflow = 'PRE_DELIVERY_REFURBISHMENT';
      } else if (
        tLow.includes('general') || 
        tLow.includes('service') || 
        tLow.includes('accidental') || 
        tLow.includes('customer') ||
        tLow.includes('oil change') ||
        tLow.includes('brake') ||
        tLow.includes('electrical') ||
        tLow.includes('washing')
      ) {
        resolvedWorkflow = 'CUSTOMER_WORKSHOP';
      } else if (tLow.includes('warranty')) {
        resolvedWorkflow = 'WARRANTY_CLAIM';
      } else {
        resolvedWorkflow = 'AMBIGUOUS_REVIEW_REQUIRED';
        reviewReq = true;
        reviewMsg = `Ambiguous legacy repairType: "${rawType}"`;
      }
    } else {
      if (customerName && customerName !== 'Showroom Stock' && customerName !== 'Showroom Stock Vehicle') {
        resolvedWorkflow = 'CUSTOMER_WORKSHOP';
      } else if (v) {
        resolvedWorkflow = 'PRE_DELIVERY_REFURBISHMENT';
      } else {
        resolvedWorkflow = 'AMBIGUOUS_REVIEW_REQUIRED';
        reviewReq = true;
        reviewMsg = 'No vehicle or customer association could determine workflow';
      }
    }

    // -------------------------------------------------------------------------
    // Workflow A: Pre-Delivery Refurbishment Validation Rules
    // -------------------------------------------------------------------------
    if (resolvedWorkflow === 'PRE_DELIVERY_REFURBISHMENT') {
      if (!v) {
        return res.status(400).json({
          error: 'Pre-Delivery Refurbishment requires a registered dealership inventory vehicle'
        });
      }
      const existingSale = await VehicleSale.findOne({
        $or: [
          { registrationNumber: v.registrationNumber },
          { registrationNo: v.registrationNumber },
          ...(v.vehicleId ? [{ vehicleId: v.vehicleId }] : [])
        ],
        status: { $ne: 'Cancelled' }
      });
      if (existingSale || v.status === 'Sold' || v.status === 'Delivered' || v.lifecycle_stage === 'SOLD' || v.lifecycle_stage === 'DELIVERED') {
        return res.status(400).json({
          error: 'Pre-Delivery Refurbishment cannot be created for a vehicle that is already sold or delivered'
        });
      }
    }

    // -------------------------------------------------------------------------
    // Workflow B: Customer Workshop & Goodwill Validation Rules
    // -------------------------------------------------------------------------
    const isGoodwill = Boolean(req.body.isGoodwill) || req.body.paymentStatus === 'Goodwill Free Repair';
    const goodwillReason = (req.body.goodwillReason || '').trim();
    if (isGoodwill) {
      const userRole = req.user?.role || '';
      const isAdmin = userRole === 'ADMIN' || Boolean(req.user?.isAdmin);
      if (!isAdmin) {
        return res.status(403).json({
          error: 'Goodwill free repairs require Administrator authorization'
        });
      }
      if (!goodwillReason) {
        return res.status(400).json({
          error: 'Mandatory goodwill authorization reason must be provided for audit'
        });
      }
    }

    // Estimated costs
    const estimatedPartsCost = Number(req.body.estimatedPartsCost || req.body.estimated_parts_cost || 0);
    const estimatedLabourCharges = Number(req.body.estimatedLabourCharges || req.body.estimated_labour_charges || req.body.estimatedLabour || 0);
    const estimatedTotalCost = Number(req.body.estimatedTotalCost || req.body.estimated_total_cost || (estimatedPartsCost + estimatedLabourCharges));

    const isWarranty = (resolvedWorkflow === 'WARRANTY_CLAIM');
    const warrantyClaimDetails = req.body.warrantyClaimDetails || {};
    const remarks = req.body.remarks || req.body.notes || '';
    const amountPaid = Number(req.body.amountPaid ?? req.body.paidAmount ?? 0);
    const paymentMode = req.body.paymentMode || 'Cash';
    const paymentRef = req.body.paymentRef || req.body.transactionRef || '';

    const repairId = req.body.repairId || req.body.jobCardNumber || await generateRepairId();

    // Format spare parts (normalize legacy name/unitPrice to partName/unitCost)
    // If unitCost or partName is omitted, look up Part document for dealer purchasePrice
    const partsFormatted = await Promise.all((rawParts || []).map(async (p) => {
      const q = Math.max(1, Number(p.quantity || 1));
      let uCost = Number(p.unitCost ?? p.purchasePrice ?? p.unitPrice ?? p.price ?? 0);
      let sPrice = Number(p.sellingPrice ?? p.unitPrice ?? 0);
      let pName = p.partName || p.name || '';
      let sku = p.sku || '';

      const pId = p.partId || p.sku || p.id || 'SPARE-PART';
      if (!uCost || !pName) {
        const foundPart = await Part.findOne({
          $or: [{ partId: pId }, { sku: pId }, { partNo: pId }]
        });
        if (foundPart) {
          if (!uCost) uCost = Number(foundPart.purchasePrice || foundPart.unitCost || 0);
          if (!sPrice) sPrice = Number(foundPart.sellingPrice || 0);
          if (!pName) pName = foundPart.partName || foundPart.name || 'Spare Part';
          if (!sku) sku = foundPart.sku || foundPart.partNo || '';
        }
      }

      return {
        partId: pId,
        sku,
        partName: pName || 'Spare Part',
        quantity: q,
        unitCost: uCost,
        sellingPrice: sPrice,
        totalCost: Number(p.totalCost ?? (q * uCost))
      };
    }));

    const calculatedPartsCost = partsFormatted.reduce((sum, p) => sum + p.totalCost, 0);
    const calculatedTotalRepairCost = calculatedPartsCost + labourCharges + otherRepairExpenses;

    const repair = new VehicleRepair({
      repairId,
      repairNumber: repairId,
      jobCardNumber: repairId,
      ticketNo: repairId,
      ticket_number: repairId,
      vehicleId: v?.vehicleId || vehicleId || '',
      registrationNumber: regNo,
      vehicleName: v ? `${v.make} ${v.model}` : (vehicleName || ''),
      customerName: resolvedWorkflow === 'PRE_DELIVERY_REFURBISHMENT' ? 'Showroom Stock Vehicle' : (customerName || (v ? 'Showroom Stock' : 'Walk-In Customer')),
      customerPhone: customerPhone || '',
      customerId: resolvedWorkflow === 'PRE_DELIVERY_REFURBISHMENT' ? '' : (customerId || req.body.customerId || ''),
      repairDate: repairDate ? new Date(repairDate) : new Date(),
      repairDescription: repairDesc,
      complaint: complaint || repairDesc,
      technicianName,
      bayNumber,
      sparePartsUsed: partsFormatted,
      partsCost: calculatedPartsCost,
      labourCharges: Number(labourCharges || 0),
      otherRepairExpenses: Number(otherRepairExpenses || 0),
      totalRepairCost: calculatedTotalRepairCost,
      repairStatus,
      status: repairStatus,
      workflowType: resolvedWorkflow,
      reviewRequired: reviewReq,
      reviewReason: reviewMsg,
      estimatedPartsCost,
      estimatedLabourCharges,
      estimatedTotalCost,
      isGoodwill,
      goodwillAuthorizedBy: isGoodwill ? (req.user?.name || 'Administrator') : '',
      goodwillReason: isGoodwill ? goodwillReason : '',
      repairType: isWarranty
        ? 'Warranty Claim (After-Sale Complaint)'
        : (resolvedWorkflow === 'PRE_DELIVERY_REFURBISHMENT'
          ? 'Pre-Delivery Refurbishment'
          : (resolvedWorkflow === 'AMBIGUOUS_REVIEW_REQUIRED'
            ? 'Other / Review Required'
            : (['General Service', 'Accidental Repair'].includes(rawType) ? rawType : 'General Service'))),
      isWarrantyClaim: isWarranty,
      warrantyClaimDetails: isWarranty ? {
        saleId: warrantyClaimDetails?.saleId || '',
        invoiceNo: warrantyClaimDetails?.invoiceNo || '',
        saleDate: warrantyClaimDetails?.saleDate ? new Date(warrantyClaimDetails.saleDate) : undefined,
        complaintReportedDate: warrantyClaimDetails?.complaintReportedDate ? new Date(warrantyClaimDetails.complaintReportedDate) : new Date(),
        warrantyCovered: warrantyClaimDetails?.warrantyCovered !== false,
        costBorneBy: warrantyClaimDetails?.costBorneBy || 'Dealership (Full)'
      } : {},
      paymentStatus: isWarranty
        ? 'Free Under Warranty'
        : (isGoodwill
          ? 'Goodwill Free Repair'
          : (resolvedWorkflow === 'PRE_DELIVERY_REFURBISHMENT'
            ? 'Billed to Fleet'
            : (req.body.paymentStatus || 'Unpaid'))),
      amountPaid: isGoodwill || isWarranty || resolvedWorkflow === 'PRE_DELIVERY_REFURBISHMENT' ? 0 : Number(amountPaid || req.body.paidAmount || 0),
      paymentMode: paymentMode || 'Cash',
      paymentRef: paymentRef || req.body.transactionRef || '',
      stockDeducted: false,
      remarks: remarks || '',
      linkedVehicleId: v?._id
    });

    await repair.save();

    // Auto deduct parts from inventory if spare parts are used
    if (partsFormatted.length > 0) {
      try {
        await financialService.deductPartsForRepair(repair);
      } catch (stockErr) {
        // Rollback created repair if stock is insufficient
        await VehicleRepair.findByIdAndDelete(repair._id);
        return res.status(400).json({ error: stockErr.message });
      }
    } else if (v && resolvedWorkflow === 'PRE_DELIVERY_REFURBISHMENT') {
      // Just update vehicle repair cost strictly for Pre-Delivery Refurbishment
      v.repairCost = (Number(v.repairCost) || 0) + calculatedTotalRepairCost;
      const otherCosts = (Number(v.documentationCost) || 0) +
                         (Number(v.transportationCost) || 0) +
                         (Number(v.labourCost) || 0) +
                         (Number(v.challanCost) || 0) +
                         (Number(v.otherCost) || 0);
      v.totalCost = Number(v.purchaseCost || v.purchase_price || 0) + Number(v.repairCost || 0) + otherCosts;
      v.total_cost = v.totalCost;
      const currentSellingPrice = Number(v.sellingPrice || v.price || 0);
      if (currentSellingPrice > 0) {
        v.expected_profit = currentSellingPrice - v.totalCost;
        v.profit = v.expected_profit;
      }
      // Check completion status for unsold dealership vehicles
      if (repairStatus === 'Completed' || repairStatus === 'Delivered') {
        const saleExists = await VehicleSale.findOne({
          $or: [
            { registrationNumber: v.registrationNumber },
            { registrationNo: v.registrationNumber },
            ...(v.vehicleId ? [{ vehicleId: v.vehicleId }] : [])
          ],
          status: { $ne: 'Cancelled' }
        });
        if (!saleExists && v.status === 'Under Repair' && v.lifecycle_stage !== 'SOLD' && v.lifecycle_stage !== 'DELIVERED') {
          v.status = 'Available';
          v.lifecycle_stage = 'READY_FOR_SALE';
        }
      }
      await v.save();
    }

    // Crucial Business Logic: If it's a post-sale Warranty Claim, update VehicleSale warranty expenses & adjusted net profit!
    if (isWarranty) {
      let sale = null;
      if (warrantyClaimDetails?.saleId) {
        sale = await VehicleSale.findOne({ saleId: warrantyClaimDetails.saleId });
      }
      if (!sale && regNo) {
        sale = await VehicleSale.findOne({
          $or: [
            { registrationNumber: regNo },
            { registrationNo: regNo },
            { vehicleId: v?.vehicleId || vehicleId }
          ]
        }).sort({ createdAt: -1 });
      }

      if (sale) {
        if (!repair.warrantyClaimDetails?.saleId) {
          repair.warrantyClaimDetails = {
            ...repair.warrantyClaimDetails,
            saleId: sale.saleId,
            invoiceNo: sale.invoiceNo || ''
          };
          await repair.save();
        }

        const claimExpense = calculatedTotalRepairCost;
        sale.warrantyClaimsCost = (Number(sale.warrantyClaimsCost) || 0) + claimExpense;
        const baseProfit = Number(sale.netProfit !== undefined ? sale.netProfit : (sale.profit || 0));
        sale.adjustedNetProfit = baseProfit - sale.warrantyClaimsCost;

        sale.warrantyClaims.push({
          claimId: `CLM-${repair.repairId}`,
          repairId: repair.repairId,
          repairJobId: repair.repairId,
          complaintDate: repair.repairDate || new Date(),
          complaintText: repair.complaint || repair.repairDescription,
          customerComplaint: repair.complaint || repair.repairDescription,
          partsReplaced: partsFormatted.map(p => `${p.partName} x${p.quantity}`).join(', '),
          costBorne: claimExpense,
          totalClaimCost: claimExpense,
          partsCost: repair.partsCost,
          labourCost: repair.labourCharges,
          resolvedDate: repair.repairStatus === 'Completed' ? new Date() : undefined,
          technicianName: repair.technicianName,
          resolutionSummary: `Warranty repair executed under 30-day showroom guarantee`,
          costBorneBy: warrantyClaimDetails?.costBorneBy || 'Dealership (Full)',
          status: repair.repairStatus === 'Completed' ? 'Resolved' : 'In Progress'
        });
        await sale.save();
      }
    }

    // Sync financial transactions (Cashbook & Customer Ledger) for retail repairs
    try {
      await financialService.syncRepairFinancials(repair, req.body, req.user);
    } catch (finErr) {
      console.error('Failed to sync repair financials:', finErr);
    }

    logActivity({
      action: 'CREATE',
      module: 'REPAIRS',
      description: `Created Workshop Job Card #${repair.repairId} for ${repair.registrationNumber}: "${repair.repairDescription}" [${repair.repairType}]. Total Billed: ₹${Number(repair.totalRepairCost || 0).toLocaleString('en-IN')}.`,
      entityId: repair.repairId,
      entityType: 'VehicleRepair',
      severity: isWarranty ? 'WARNING' : 'INFO',
      metadata: { repairId: repair.repairId, partsCost: repair.partsCost, labourCharges: repair.labourCharges, isWarrantyClaim: isWarranty },
      req
    });

    res.status(201).json({
      success: true,
      data: repair
    });
  } catch (err) {
    console.error('Create repair error:', err);
    res.status(500).json({ error: err.message });
  }
};

const getTransactionSession = async () => {
  const isReplicaSet = Boolean(
    mongoose.connection.client?.topology?.description?.type === 'ReplicaSetWithPrimary' ||
    mongoose.connection.client?.topology?.description?.setName
  );
  if (!isReplicaSet) return null;
  try {
    const session = await mongoose.startSession();
    session.startTransaction();
    return session;
  } catch (err) {
    return null;
  }
};

// Lock Lease Management (Phase 3C.2.3.2.4: Recoverable lock leases with heartbeat renewal & safe release)
exports.acquireRepairLock = async (repairId, action, session = null, ttlMs = 15000, extraSet = {}) => {
  const now = new Date();
  const token = crypto.randomUUID();
  const expiresAt = new Date(now.getTime() + (ttlMs || 15000));

  let currentDoc = null;
  if (repairId && repairId.toString().match(/^[0-9a-fA-F]{24}$/)) {
    currentDoc = await VehicleRepair.findById(repairId).session(session);
  }
  if (!currentDoc) {
    currentDoc = await VehicleRepair.findOne({
      $or: [
        { repairId: repairId },
        { repairNumber: repairId },
        { jobCardNumber: repairId },
        { jobCardId: repairId },
        { ticketNo: repairId }
      ]
    }).session(session);
  }
  if (!currentDoc) {
    return { acquired: false, reason: 'NOT_FOUND', repair: null };
  }

  // Active lease: if locked and expiration date is in the future, lock is held
  if (currentDoc.isLocked && currentDoc.lockExpiresAt && currentDoc.lockExpiresAt > now) {
    return { acquired: false, reason: 'LOCKED', repair: currentDoc };
  }

  // Pre-reclamation operation state recovery:
  // If previously crashed while holding lock and left pendingEdit in uncommitted state
  if (currentDoc.isLocked && currentDoc.pendingEdit) {
    if (currentDoc.pendingEdit.status === 'MUTATED_PARTS') {
      currentDoc.pendingEdit.status = 'RECOVERED_ON_EXPIRED_LEASE';
      currentDoc.pendingEdit.recoveredAt = now;
      currentDoc.markModified('pendingEdit');
      await currentDoc.save({ session });
    }
  }

  // Atomic lock acquisition or reclamation
  const updatedDoc = await VehicleRepair.findOneAndUpdate(
    {
      _id: currentDoc._id,
      $or: [
        { isLocked: false },
        { isLocked: { $exists: false } },
        { isLocked: true, lockExpiresAt: { $lte: now } },
        { isLocked: true, lockExpiresAt: null },
        { isLocked: true, lockExpiresAt: { $exists: false } }
      ]
    },
    {
      $set: {
        isLocked: true,
        lockToken: token,
        lockAction: action,
        lockAcquiredAt: now,
        lockHeartbeatAt: now,
        lockExpiresAt: expiresAt,
        ...extraSet
      }
    },
    { returnDocument: 'after', session }
  );

  if (!updatedDoc) {
    return { acquired: false, reason: 'RACE_LOST', repair: currentDoc };
  }

  return { acquired: true, token, repair: updatedDoc };
};

exports.releaseRepairLock = async (repairId, token, session = null) => {
  if (!token) return false;
  const isMongoId = mongoose.Types.ObjectId.isValid(repairId);
  const filter = {
    $and: [
      isMongoId ? { $or: [{ _id: repairId }, { repairId: repairId }] } : { repairId: repairId },
      { lockToken: token, isLocked: true }
    ]
  };
  const released = await VehicleRepair.findOneAndUpdate(
    filter,
    {
      $set: {
        isLocked: false,
        lockToken: null,
        lockAction: '',
        lockExpiresAt: null
      }
    },
    { returnDocument: 'after', session }
  );
  return Boolean(released);
};

exports.renewRepairLock = async (repairId, token, session = null, extendMs = 15000) => {
  if (!token) return false;
  const now = new Date();
  const expiresAt = new Date(now.getTime() + (extendMs || 15000));
  const isMongoId = mongoose.Types.ObjectId.isValid(repairId);
  const filter = {
    $and: [
      isMongoId ? { $or: [{ _id: repairId }, { repairId: repairId }] } : { repairId: repairId },
      { lockToken: token, isLocked: true }
    ]
  };
  const renewed = await VehicleRepair.findOneAndUpdate(
    filter,
    {
      $set: {
        lockHeartbeatAt: now,
        lockExpiresAt: expiresAt
      }
    },
    { returnDocument: 'after', session }
  );
  return Boolean(renewed);
};

// @desc Update repair order (Rules A, B, C, D, E, F)
exports.updateRepair = async (req, res) => {
  const session = await getTransactionSession();

  try {
    const { id } = req.params || {};
    if (!id) {
      if (session) await session.abortTransaction();
      return res.status(400).json({ error: 'Repair ID parameter is required' });
    }
    let repair = null;
    if (typeof id === 'string' && id.match(/^[0-9a-fA-F]{24}$/)) repair = await VehicleRepair.findById(id).session(session);
    if (!repair) {
      repair = await VehicleRepair.findOne({
        $or: [
          { repairId: id },
          { repairNumber: id },
          { jobCardNumber: id },
          { jobCardId: id },
          { ticketNo: id }
        ]
      }).session(session);
    }
    if (!repair) {
      if (session) await session.abortTransaction();
      return res.status(404).json({ error: 'Repair order not found' });
    }

    const newStatus = req.body.repairStatus || req.body.status;
    const isCancelling = (newStatus === 'Cancelled');
    const isAlreadyCancelled = (repair.repairStatus === 'Cancelled' || repair.status === 'Cancelled');

    // =========================================================================
    // CASE 1: CANCELLATION WORKFLOW (Fixes A, B, C, E, F)
    // =========================================================================
    if (isCancelling) {
      const cancelOpId = req.body.cancellationOpId || `CANCEL-${repair.repairId}-${Date.now()}`;

      // Fix B & C: Idempotency check with recovery for incomplete partial crashes
      if (isAlreadyCancelled) {
        const now = new Date();
        // If an operation is actively holding the lock within valid lease, return existing state
        if (repair.isLocked && repair.lockExpiresAt && repair.lockExpiresAt > now) {
          if (session) await session.commitTransaction();
          return res.json(repair);
        }

        // If lock expired or unlocked, acquire lock for recovery
        const lockRes = await exports.acquireRepairLock(repair._id, 'CANCELLATION_RECOVERY', session, 15000);
        if (!lockRes.acquired) {
          if (session) await session.commitTransaction();
          return res.json(repair);
        }
        const recoveryToken = lockRes.token;
        repair = lockRes.repair;

        try {
          let stateChanged = false;

          // Recovery: Check if spare parts stock restoration was interrupted
          if (!repair.stockRestored && repair.stockDeducted) {
            await financialService.restorePartsForRepair(repair, req.user, session, cancelOpId);
            stateChanged = true;
          }

          // Recovery: Check if warranty reversal was interrupted
          if (repair.isWarrantyClaim || repair.repairType === 'Warranty Claim (After-Sale Complaint)') {
            if (!repair.warrantyReversed) {
              await financialService.reverseWarrantyClaim(repair, session);
              stateChanged = true;
            }
          } else {
            // Recovery: Check if vehicle cost reconciliation was interrupted
            if (!repair.costReconciled) {
              await financialService.reconcileVehicleRepairCost(repair.registrationNumber, repair.vehicleId, session);
              repair.costReconciled = true;
              repair.costReconciledAt = new Date();
              stateChanged = true;
            }
          }

          // Recovery: Reverse financial postings (Cashbook receipts & Ledger balance)
          await financialService.reverseRepairFinancials(repair, req.user, session);

          if (stateChanged) {
            await repair.save({ session });
          }
        } finally {
          repair.isLocked = false;
          repair.lockToken = null;
          repair.lockAction = '';
          repair.lockExpiresAt = null;
          await exports.releaseRepairLock(repair._id, recoveryToken, session);
        }

        if (session) await session.commitTransaction();
        return res.json(repair);
      }

      const prevStatus = repair.repairStatus || repair.status;

      // Fix E: Atomic conditional lock lease acquisition & transition
      const lockRes = await exports.acquireRepairLock(
        repair._id,
        'CANCELLATION',
        session,
        15000,
        {
          repairStatus: 'Cancelled',
          status: 'Cancelled',
          cancelledAt: new Date(),
          cancelledBy: req.user?.name || 'Workshop Bay',
          cancellationReason: req.body.cancellationReason || req.body.remarks || 'Job Card Cancelled',
          cancellationOpId: cancelOpId
        }
      );

      if (!lockRes.acquired) {
        // Check if another concurrent request just cancelled it: run recovery check
        const current = await VehicleRepair.findById(repair._id).session(session);
        if (current && (current.repairStatus === 'Cancelled' || current.status === 'Cancelled')) {
          const now = new Date();
          // If the concurrent cancellation request is actively in progress, return without duplicating work
          if (current.isLocked && current.lockExpiresAt && current.lockExpiresAt > now) {
            if (session) await session.commitTransaction();
            return res.json(current);
          }
          if (!current.stockRestored && current.stockDeducted) {
            await financialService.restorePartsForRepair(current, req.user, session, cancelOpId);
          }
          if (current.isWarrantyClaim || current.repairType === 'Warranty Claim (After-Sale Complaint)') {
            if (!current.warrantyReversed) await financialService.reverseWarrantyClaim(current, session);
          } else {
            if (!current.costReconciled) {
              await financialService.reconcileVehicleRepairCost(current.registrationNumber, current.vehicleId, session);
              current.costReconciled = true;
              current.costReconciledAt = new Date();
              await current.save({ session });
            }
          }
          await financialService.reverseRepairFinancials(current, req.user, session);
          if (session) await session.commitTransaction();
          return res.json(current);
        }
        if (session) await session.abortTransaction();
        return res.status(409).json({ error: 'Job Card is locked by another operation or already cancelled' });
      }
      const cancelToken = lockRes.token;
      repair = lockRes.repair;

      try {
        // Fix A: Restore spare parts stock (durable per-part tracking & atomic opId idempotency)
        await financialService.restorePartsForRepair(repair, req.user, session, cancelOpId);

        // Fix C: Reverse Warranty Claim if warranty repair
        if (repair.isWarrantyClaim || repair.repairType === 'Warranty Claim (After-Sale Complaint)') {
          await financialService.reverseWarrantyClaim(repair, session);
        } else {
          const isPreDelivery = (
            repair.workflowType === 'PRE_DELIVERY_REFURBISHMENT' ||
            (!repair.workflowType && repair.repairType === 'Pre-Delivery Refurbishment')
          );

          if (isPreDelivery) {
            // Fix B: Reconcile vehicle repair cost immediately
            await financialService.reconcileVehicleRepairCost(repair.registrationNumber, repair.vehicleId, session);
            repair.costReconciled = true;
            repair.costReconciledAt = new Date();

            // Fix F: Completed Job Card cancellation & vehicle status transitions (standardized UNDER_REPAIR)
            if (repair.registrationNumber) {
              const regNoUpper = repair.registrationNumber.toUpperCase();
              const v = await Vehicle.findOne({
                $or: [
                  { registrationNumber: regNoUpper },
                  { registration_no: regNoUpper },
                  ...(repair.vehicleId ? [{ vehicleId: repair.vehicleId }] : [])
                ]
              }).session(session);

              if (v) {
                const saleExists = await VehicleSale.findOne({
                  $or: [
                    { registrationNumber: v.registrationNumber },
                    { registrationNo: v.registrationNumber },
                    ...(v.vehicleId ? [{ vehicleId: v.vehicleId }] : [])
                  ],
                  status: { $ne: 'Cancelled' }
                }).session(session);

                const isSold = Boolean(
                  saleExists ||
                  v.status === 'Sold' ||
                  v.status === 'Delivered' ||
                  v.lifecycle_stage === 'SOLD' ||
                  v.lifecycle_stage === 'DELIVERED'
                );

                if (!isSold) {
                  // Query remaining active non-warranty repairs
                  const activeRepairs = await VehicleRepair.find({
                    $or: [
                      { registrationNumber: regNoUpper },
                      ...(v.vehicleId ? [{ vehicleId: v.vehicleId }] : [])
                    ],
                    _id: { $ne: repair._id },
                    workflowType: 'PRE_DELIVERY_REFURBISHMENT',
                    isWarrantyClaim: { $ne: true },
                    repairType: { $ne: 'Warranty Claim (After-Sale Complaint)' },
                    repairStatus: { $ne: 'Cancelled' },
                    status: { $ne: 'Cancelled' }
                  }).session(session);

                  const hasOtherCompleted = activeRepairs.some(r => r.repairStatus === 'Completed' || r.status === 'Completed');
                  const hasOtherInProgress = activeRepairs.some(r => r.repairStatus === 'In Progress' || r.repairStatus === 'Open' || r.status === 'In Progress' || r.status === 'Open');

                  if (hasOtherCompleted) {
                    v.status = 'Available';
                    v.lifecycle_stage = 'READY_FOR_SALE';
                  } else if (hasOtherInProgress) {
                    v.status = 'Under Repair';
                    v.lifecycle_stage = 'UNDER_REPAIR';
                  } else {
                    // No active repairs remain. If this job was completed, revert status to Under Repair
                    if (prevStatus === 'Completed' || prevStatus === 'Delivered') {
                      v.status = 'Under Repair';
                      v.lifecycle_stage = 'UNDER_REPAIR';
                    }
                  }
                  await v.save({ session });
                }
              }
            }
          }
        }
        // Reverse financial postings (Cashbook receipts & Ledger balance)
        await financialService.reverseRepairFinancials(repair, req.user, session);
        await repair.save({ session });
      } finally {
        repair.isLocked = false;
        repair.lockToken = null;
        repair.lockAction = '';
        repair.lockExpiresAt = null;
        await exports.releaseRepairLock(repair._id, cancelToken, session);
      }

      if (session) await session.commitTransaction();

      logActivity({
        action: 'UPDATE',
        module: 'REPAIRS',
        description: `Cancelled Workshop Job Card #${repair.repairId} for ${repair.registrationNumber}. Spare parts stock restored and costs reconciled.`,
        entityId: repair.repairId,
        entityType: 'VehicleRepair',
        severity: 'WARNING',
        metadata: { repairId: repair.repairId, status: 'Cancelled' },
        req
      });

      return res.json(repair);
    }

    // =========================================================================
    // CASE 2: REGULAR UPDATE & DIFFERENTIAL PARTS EDIT (Fixes D, E)
    // =========================================================================

    // Reject edits to already-cancelled Job Cards
    if (isAlreadyCancelled) {
      if (session) await session.abortTransaction();
      return res.status(400).json({ error: 'Cannot modify a cancelled Job Card' });
    }

    // Fix E: Acquire atomic lock for edit with lease
    const editLockRes = await exports.acquireRepairLock(repair._id, 'EDIT', session, 15000);
    if (!editLockRes.acquired) {
      if (session) await session.abortTransaction();
      return res.status(409).json({ error: 'Job Card is locked by another operation or already cancelled' });
    }
    const editToken = editLockRes.token;
    repair = editLockRes.repair;

    try {
      // If sparePartsUsed is provided, execute differential inventory adjustment with opId journaling
      if (req.body.sparePartsUsed !== undefined) {
        await financialService.adjustPartsForRepair(repair, req.body.sparePartsUsed, req.user, session, req.body.editOpId);
      }

      // Validate goodwill authorization on update
      if (req.body.isGoodwill || req.body.paymentStatus === 'Goodwill Free Repair') {
        const userRole = req.user?.role || '';
        const isAdmin = userRole === 'ADMIN' || Boolean(req.user?.isAdmin);
        if (!isAdmin) {
          if (session) await session.abortTransaction();
          return res.status(403).json({ error: 'Goodwill free repairs require Administrator authorization' });
        }
        const reason = (req.body.goodwillReason || repair.goodwillReason || '').trim();
        if (!reason) {
          if (session) await session.abortTransaction();
          return res.status(400).json({ error: 'Mandatory goodwill authorization reason must be provided for audit' });
        }
        repair.isGoodwill = true;
        repair.goodwillAuthorizedBy = req.user?.name || 'Administrator';
        repair.goodwillReason = reason;
        repair.paymentStatus = 'Goodwill Free Repair';
        repair.amountPaid = 0;
      }

      const fields = [
        'repairDescription', 'complaint', 'technicianName', 'bayNumber',
        'labourCharges', 'otherRepairExpenses', 'repairStatus', 'status',
        'repairType', 'workflowType', 'isWarrantyClaim', 'paymentStatus',
        'customerId', 'customerName', 'customerPhone',
        'amountPaid', 'paymentMode', 'paymentRef',
        'estimatedPartsCost', 'estimatedLabourCharges', 'estimatedTotalCost',
        'isGoodwill', 'goodwillAuthorizedBy', 'goodwillReason',
        'reviewRequired', 'reviewReason',
        'remarks', 'completionDate'
      ];

      fields.forEach(f => {
        if (req.body[f] !== undefined) repair[f] = req.body[f];
      });

      if (repair.repairStatus === 'Completed' && !repair.completionDate) {
        repair.completionDate = new Date();
      }

      // Recompute totalRepairCost if labour or other expenses changed
      repair.totalRepairCost = Number(repair.partsCost || 0) +
        Number(repair.labourCharges || 0) +
        Number(repair.otherRepairExpenses || 0);

      await repair.save({ session });
    } finally {
      repair.isLocked = false;
      repair.lockToken = null;
      repair.lockAction = '';
      repair.lockExpiresAt = null;
      await exports.releaseRepairLock(repair._id, editToken, session);
    }

    // If this repair is a warranty claim and status is Completed, sync the claim in VehicleSale
    if (repair.isWarrantyClaim && (repair.repairStatus === 'Completed' || repair.repairStatus === 'Delivered')) {
      let sale = null;
      if (repair.warrantyClaimDetails?.saleId) {
        sale = await VehicleSale.findOne({ saleId: repair.warrantyClaimDetails.saleId }).session(session);
      }
      if (!sale) {
        sale = await VehicleSale.findOne({
          $or: [
            { 'warrantyClaims.repairId': repair.repairId },
            { 'warrantyClaims.repairJobId': repair.repairId }
          ]
        }).session(session);
      }

      if (sale && Array.isArray(sale.warrantyClaims)) {
        let updated = false;
        sale.warrantyClaims.forEach(claim => {
          if (claim.repairId === repair.repairId || claim.repairJobId === repair.repairId) {
            claim.status = 'Resolved';
            claim.resolvedDate = repair.completionDate || new Date();
            updated = true;
          }
        });
        if (updated) await sale.save({ session });
      }
    }

    const isPreDelivery = (
      repair.workflowType === 'PRE_DELIVERY_REFURBISHMENT' ||
      (!repair.workflowType && repair.repairType === 'Pre-Delivery Refurbishment')
    );

    // Sync vehicle status if completed (P0-01: Only genuinely unsold dealership stock under Pre-Delivery Refurbishment becomes Available)
    if (repair.repairStatus === 'Completed' && repair.registrationNumber && isPreDelivery) {
      const regNoUpper = repair.registrationNumber.toUpperCase();
      const v = await Vehicle.findOne({
        $or: [
          { registrationNumber: regNoUpper },
          { registration_no: regNoUpper },
          ...(repair.vehicleId ? [{ vehicleId: repair.vehicleId }] : [])
        ]
      }).session(session);

      if (v && v.status === 'Under Repair') {
        const saleExists = await VehicleSale.findOne({
          $or: [
            { registrationNumber: v.registrationNumber },
            { registrationNo: v.registrationNumber },
            ...(v.vehicleId ? [{ vehicleId: v.vehicleId }] : [])
          ],
          status: { $ne: 'Cancelled' }
        });
        if (!saleExists && !repair.isWarrantyClaim && v.lifecycle_stage !== 'SOLD' && v.lifecycle_stage !== 'DELIVERED') {
          v.status = 'Available';
          v.lifecycle_stage = 'READY_FOR_SALE';
          await v.save({ session });
        }
      }
    }

    // Reconcile vehicle repair cost strictly if Pre-Delivery Refurbishment
    if (isPreDelivery && !repair.isWarrantyClaim && repair.repairType !== 'Warranty Claim (After-Sale Complaint)') {
      await financialService.reconcileVehicleRepairCost(repair.registrationNumber, repair.vehicleId, session);
    }

    // Sync financial postings (Cashbook receipts & Ledger entries)
    await financialService.syncRepairFinancials(repair, req.body, req.user, session);

    if (session) await session.commitTransaction();
    res.json(repair);
  } catch (err) {
    if (session) await session.abortTransaction();
    console.error('Update repair error:', err);
    res.status(err.message && err.message.includes('Insufficient stock') ? 400 : 500).json({ error: err.message });
  } finally {
    if (session) session.endSession();
  }
};

// @desc Delete repair order (Rule G: Protect financial & stock history)
exports.deleteRepair = async (req, res) => {
  const session = await getTransactionSession();

  try {
    const { id } = req.params || {};
    if (!id) {
      if (session) await session.abortTransaction();
      return res.status(400).json({ error: 'Repair ID parameter is required' });
    }
    let repair = null;
    if (typeof id === 'string' && id.match(/^[0-9a-fA-F]{24}$/)) repair = await VehicleRepair.findById(id).session(session);
    if (!repair) {
      repair = await VehicleRepair.findOne({
        $or: [
          { repairId: id },
          { repairNumber: id },
          { jobCardNumber: id },
          { jobCardId: id },
          { ticketNo: id }
        ]
      }).session(session);
    }
    if (!repair) {
      if (session) await session.abortTransaction();
      return res.status(404).json({ error: 'Repair order not found' });
    }

    const hasDeductedParts = Boolean(repair.stockDeducted && !repair.stockRestored);
    const hasFinancialCost = Number(repair.totalRepairCost || 0) > 0;
    const isAlreadyCancelled = (repair.repairStatus === 'Cancelled' || repair.status === 'Cancelled');

    // Rule G: A Job Card with deducted inventory or recorded expenses must NOT be permanently hard-deleted.
    // Route deletion to the approved cancellation/void workflow, preserving the record.
    if (hasDeductedParts || hasFinancialCost || isAlreadyCancelled) {
      if (!isAlreadyCancelled) {
        repair.repairStatus = 'Cancelled';
        repair.status = 'Cancelled';
        repair.cancelledAt = new Date();
        repair.cancelledBy = req.user?.name || 'Administrator';
        repair.cancellationReason = 'Archived via delete request';
        repair.remarks = `${repair.remarks || ''} [Voided/Cancelled on ${new Date().toISOString().slice(0, 10)}]`.trim();
        await repair.save({ session });

        // Restore stock and reconcile
        if (repair.isWarrantyClaim || repair.repairType === 'Warranty Claim (After-Sale Complaint)') {
          await financialService.reverseWarrantyClaim(repair, session);
          await financialService.restorePartsForRepair(repair, req.user, session);
        } else {
          await financialService.restorePartsForRepair(repair, req.user, session);
          await financialService.reconcileVehicleRepairCost(repair.registrationNumber, repair.vehicleId, session);
        }
        await financialService.reverseRepairFinancials(repair, req.user, session);
      }

      if (session) await session.commitTransaction();

      logActivity({
        action: 'STATUS_CHANGE',
        module: 'REPAIRS',
        description: `Safely archived/voided Job Card #${repair.repairId} on delete request. Financial and stock history preserved.`,
        entityId: repair.repairId,
        entityType: 'VehicleRepair',
        severity: 'INFO',
        metadata: { repairId: repair.repairId, repairStatus: 'Cancelled' },
        req
      });

      return res.json({
        success: true,
        message: 'Job Card has inventory/financial history: archived as Cancelled and preserved for audit history.',
        data: repair
      });
    }

    // Only empty draft without stock deduction or financial cost can be hard deleted
    await financialService.reverseRepairFinancials(repair, req.user, session);
    await VehicleRepair.findByIdAndDelete(repair._id).session(session);
    if (session) await session.commitTransaction();
    res.json({ success: true, message: 'Repair record deleted' });
  } catch (err) {
    if (session) await session.abortTransaction();
    console.error('Delete repair error:', err);
    res.status(500).json({ error: err.message });
  } finally {
    if (session) session.endSession();
  }
};

// =========================================================================
// PHASE 3C.2.6: COMPATIBILITY ADAPTERS FOR UNIFIED JOB CARD ARCHITECTURE
// =========================================================================

// @desc Legacy vehicle service history lookup by VIN / Registration
exports.getVehicleRepairHistory = async (req, res) => {
  try {
    const { vin } = req.params;
    if (!vin) return res.json([]);
    const cleanVin = decodeURIComponent(vin).trim().toUpperCase();
    const repairs = await VehicleRepair.find({
      $or: [
        { registrationNumber: cleanVin },
        { registration_no: cleanVin },
        { vehicleId: cleanVin },
        { vin: cleanVin }
      ]
    }).sort({ repairDate: -1, createdAt: -1 });
    res.json(repairs);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

// @desc Legacy part allocation adapter (POST /job-cards/:id/parts & /allocate-parts)
// Routes directly into authoritative differential stock adjustment & cost reconciliation
exports.allocatePartLegacyAdapter = async (req, res) => {
  try {
    const { id } = req.params;
    let repair = null;
    if (typeof id === 'string' && id.match(/^[0-9a-fA-F]{24}$/)) repair = await VehicleRepair.findById(id);
    if (!repair) {
      repair = await VehicleRepair.findOne({
        $or: [
          { repairId: id },
          { repairNumber: id },
          { jobCardNumber: id },
          { jobCardId: id },
          { ticketNo: id }
        ]
      });
    }
    if (!repair) return res.status(404).json({ error: 'Job Card not found' });

    // Handle single part or array of parts
    const rawParts = req.body.parts || [req.body];
    const incomingParts = (Array.isArray(rawParts) ? rawParts : [rawParts]).map(p => ({
      partId: p.partId || p.sku || p.id,
      sku: p.sku || '',
      partName: p.partName || p.name || 'Spare Part',
      quantity: Math.max(1, Number(p.quantity || 1)),
      unitCost: Number(p.unitCost ?? p.purchasePrice ?? p.unitPrice ?? 0),
      sellingPrice: Number(p.sellingPrice ?? p.unitPrice ?? 0)
    })).filter(p => p.partId);

    // Merge with existing parts
    const currentParts = (repair.sparePartsUsed || []).map(p => ({
      partId: p.partId,
      sku: p.sku || '',
      partName: p.partName,
      quantity: Number(p.quantity || 0),
      unitCost: Number(p.unitCost || 0),
      sellingPrice: Number(p.sellingPrice || 0)
    }));

    for (const inc of incomingParts) {
      const existing = currentParts.find(p => p.partId === inc.partId);
      if (existing) {
        existing.quantity += inc.quantity;
      } else {
        currentParts.push(inc);
      }
    }

    const editOpId = req.body.operationId || req.body.editOpId || `LEGACY-ALLOC-${Date.now()}`;
    await financialService.adjustPartsForRepair(repair, currentParts, req.user, null, editOpId);

    // Sync financial postings
    await financialService.syncRepairFinancials(repair, req.body, req.user);

    res.json(repair);
  } catch (err) {
    console.error('Legacy part allocation error:', err);
    res.status(err.message && err.message.includes('Insufficient stock') ? 400 : 500).json({ error: err.message });
  }
};

// @desc Legacy labour update adapter (POST /job-cards/:id/labour)
exports.updateLabourLegacyAdapter = async (req, res) => {
  try {
    const { id } = req.params;
    let repair = null;
    if (typeof id === 'string' && id.match(/^[0-9a-fA-F]{24}$/)) repair = await VehicleRepair.findById(id);
    if (!repair) {
      repair = await VehicleRepair.findOne({
        $or: [
          { repairId: id },
          { repairNumber: id },
          { jobCardNumber: id },
          { jobCardId: id },
          { ticketNo: id }
        ]
      });
    }
    if (!repair) return res.status(404).json({ error: 'Job Card not found' });

    const newLabour = Number(req.body.labourCharges ?? req.body.labourCost ?? req.body.labour ?? 0);
    repair.labourCharges = newLabour;
    repair.totalRepairCost = Number(repair.partsCost || 0) + newLabour + Number(repair.otherRepairExpenses || 0);
    await repair.save();

    await financialService.syncRepairFinancials(repair, req.body, req.user);
    res.json(repair);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};
