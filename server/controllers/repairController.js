const VehicleRepair = require('../models/VehicleRepair');
const Vehicle = require('../models/Vehicle');
const VehicleSale = require('../models/VehicleSale');
const Customer = require('../models/Customer');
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
    const { status, registrationNumber, vehicleId, search, page = 1, limit = 100 } = req.query;
    const filter = {};

    if (status) filter.repairStatus = status;
    if (registrationNumber) filter.registrationNumber = registrationNumber.toUpperCase();
    if (vehicleId) filter.vehicleId = vehicleId;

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
      .sort({ repairDate: -1, createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(Number(limit));

    // Stats
    const activeRepairsCount = await VehicleRepair.countDocuments({
      repairStatus: { $in: ['Open', 'In Progress'] }
    });

    res.json({
      data: repairs,
      total,
      activeRepairsCount,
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
    if (id.match(/^[0-9a-fA-F]{24}$/)) repair = await VehicleRepair.findById(id);
    if (!repair) repair = await VehicleRepair.findOne({ repairId: id });
    if (!repair) return res.status(404).json({ error: 'Repair order not found' });
    res.json(repair);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

// @desc Create a new vehicle repair & automatically deduct spare parts stock
exports.createRepair = async (req, res) => {
  try {
    const {
      registrationNumber,
      vehicleId,
      vehicleName,
      customerName,
      customerPhone,
      repairDate,
      repairDescription,
      complaint,
      technicianName = 'Head Workshop Mechanic',
      bayNumber = 'Bay 1',
      sparePartsUsed = [],
      labourCharges = 0,
      otherRepairExpenses = 0,
      repairStatus = 'In Progress',
      repairType = 'Pre-Delivery Refurbishment',
      isWarrantyClaim = false,
      warrantyClaimDetails = {},
      remarks
    } = req.body;

    const regNo = (registrationNumber || '').trim().toUpperCase();
    if (!regNo || !repairDescription) {
      return res.status(400).json({ error: 'Vehicle Registration Number and Repair Description are required' });
    }

    // Link vehicle
    let v = await Vehicle.findOne({
      $or: [
        { registrationNumber: regNo },
        { vehicleId: vehicleId }
      ]
    });

    const isWarranty = Boolean(isWarrantyClaim) || repairType === 'Warranty Claim (After-Sale Complaint)';
    const repairId = await generateRepairId();

    // Format spare parts
    const partsFormatted = (sparePartsUsed || []).map(p => ({
      partId: p.partId,
      sku: p.sku || '',
      partName: p.partName || p.name || 'Spare Part',
      quantity: Number(p.quantity || 1),
      unitCost: Number(p.unitCost || p.purchasePrice || 0),
      sellingPrice: Number(p.sellingPrice || 0),
      totalCost: Number(p.totalCost || (Number(p.quantity || 1) * Number(p.unitCost || 0)))
    }));

    const calculatedPartsCost = partsFormatted.reduce((sum, p) => sum + p.totalCost, 0);
    const calculatedTotalRepairCost = calculatedPartsCost + Number(labourCharges || 0) + Number(otherRepairExpenses || 0);

    const repair = new VehicleRepair({
      repairId,
      repairNumber: repairId,
      vehicleId: v?.vehicleId || vehicleId || '',
      registrationNumber: regNo,
      vehicleName: v ? `${v.make} ${v.model}` : (vehicleName || ''),
      customerName: customerName || (v ? 'Showroom Stock' : 'Walk-In Customer'),
      customerPhone: customerPhone || '',
      repairDate: repairDate ? new Date(repairDate) : new Date(),
      repairDescription: repairDescription.trim(),
      complaint: complaint || repairDescription,
      technicianName,
      bayNumber,
      sparePartsUsed: partsFormatted,
      partsCost: calculatedPartsCost,
      labourCharges: Number(labourCharges || 0),
      otherRepairExpenses: Number(otherRepairExpenses || 0),
      totalRepairCost: calculatedTotalRepairCost,
      repairStatus,
      status: repairStatus,
      repairType: isWarranty ? 'Warranty Claim (After-Sale Complaint)' : repairType,
      isWarrantyClaim: isWarranty,
      warrantyClaimDetails: isWarranty ? {
        saleId: warrantyClaimDetails?.saleId || '',
        invoiceNo: warrantyClaimDetails?.invoiceNo || '',
        saleDate: warrantyClaimDetails?.saleDate ? new Date(warrantyClaimDetails.saleDate) : undefined,
        complaintReportedDate: warrantyClaimDetails?.complaintReportedDate ? new Date(warrantyClaimDetails.complaintReportedDate) : new Date(),
        warrantyCovered: warrantyClaimDetails?.warrantyCovered !== false,
        costBorneBy: warrantyClaimDetails?.costBorneBy || 'Dealership (Full)'
      } : {},
      paymentStatus: isWarranty ? 'Free Under Warranty' : (req.body.paymentStatus || 'Billed to Fleet'),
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
    } else if (v) {
      // Just update vehicle repair cost if not already handled by deductPartsForRepair
      if (isWarranty) {
        v.warrantyCost = (Number(v.warrantyCost) || 0) + calculatedTotalRepairCost;
      } else {
        v.repairCost = (Number(v.repairCost) || 0) + calculatedTotalRepairCost;
      }
      v.totalCost = Number(v.purchaseCost || 0) + Number(v.repairCost || 0) + Number(v.warrantyCost || 0);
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

// @desc Update repair order
exports.updateRepair = async (req, res) => {
  try {
    const { id } = req.params;
    let repair = null;
    if (id.match(/^[0-9a-fA-F]{24}$/)) repair = await VehicleRepair.findById(id);
    if (!repair) repair = await VehicleRepair.findOne({ repairId: id });
    if (!repair) return res.status(404).json({ error: 'Repair order not found' });

    const fields = [
      'repairDescription', 'complaint', 'technicianName', 'bayNumber',
      'labourCharges', 'otherRepairExpenses', 'repairStatus', 'status',
      'repairType', 'isWarrantyClaim', 'paymentStatus',
      'remarks', 'completionDate'
    ];

    fields.forEach(f => {
      if (req.body[f] !== undefined) repair[f] = req.body[f];
    });

    if (repair.repairStatus === 'Completed' && !repair.completionDate) {
      repair.completionDate = new Date();
    }

    await repair.save();

    // If this repair is a warranty claim and status is Completed, sync the claim in VehicleSale
    if (repair.isWarrantyClaim && (repair.repairStatus === 'Completed' || repair.repairStatus === 'Delivered')) {
      const sale = await VehicleSale.findOne({
        $or: [
          { 'warrantyClaims.repairId': repair.repairId },
          { registrationNumber: repair.registrationNumber },
          { registrationNo: repair.registrationNumber }
        ]
      });

      if (sale && Array.isArray(sale.warrantyClaims)) {
        let updated = false;
        sale.warrantyClaims.forEach(claim => {
          if (claim.repairId === repair.repairId || claim.repairJobId === repair.repairId) {
            claim.status = 'Resolved';
            claim.resolvedDate = repair.completionDate || new Date();
            updated = true;
          }
        });
        if (updated) await sale.save();
      }
    }

    // Sync vehicle status if completed
    if (repair.repairStatus === 'Completed' && repair.registrationNumber) {
      const v = await Vehicle.findOne({ registrationNumber: repair.registrationNumber.toUpperCase() });
      if (v && v.status === 'Under Repair') {
        v.status = 'Available';
        v.lifecycle_stage = 'READY_FOR_SALE';
        await v.save();
      }
    }

    res.json(repair);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

// @desc Delete repair order
exports.deleteRepair = async (req, res) => {
  try {
    const { id } = req.params;
    let repair = null;
    if (id.match(/^[0-9a-fA-F]{24}$/)) repair = await VehicleRepair.findById(id);
    if (!repair) repair = await VehicleRepair.findOne({ repairId: id });
    if (!repair) return res.status(404).json({ error: 'Repair order not found' });

    await VehicleRepair.findByIdAndDelete(repair._id);
    res.json({ success: true, message: 'Repair record deleted' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};
