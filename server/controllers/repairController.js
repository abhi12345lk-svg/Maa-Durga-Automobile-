const VehicleRepair = require('../models/VehicleRepair');
const Vehicle = require('../models/Vehicle');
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
      labourCharges: Number(labourCharges || 0),
      otherRepairExpenses: Number(otherRepairExpenses || 0),
      repairStatus,
      status: repairStatus,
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
      // Just update vehicle repair cost
      v.repairCost = (v.repairCost || 0) + repair.totalRepairCost;
      v.totalCost = (v.purchaseCost || 0) + v.repairCost;
      await v.save();
    }

    logActivity({
      action: 'CREATE',
      module: 'REPAIRS',
      description: `Created Workshop Job Card #${repair.repairId} for ${repair.registrationNumber}: "${repair.repairDescription}". Total Billed: ₹${Number(repair.totalRepairCost || 0).toLocaleString('en-IN')}.`,
      entityId: repair.repairId,
      entityType: 'VehicleRepair',
      severity: 'INFO',
      metadata: { repairId: repair.repairId, partsCost: repair.partsCost, labourCharges: repair.labourCharges },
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
      'remarks', 'completionDate'
    ];

    fields.forEach(f => {
      if (req.body[f] !== undefined) repair[f] = req.body[f];
    });

    if (repair.repairStatus === 'Completed' && !repair.completionDate) {
      repair.completionDate = new Date();
    }

    await repair.save();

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
