const Part = require('../models/Part');
const Vehicle = require('../models/Vehicle');

const generatePartId = async () => {
  const count = await Part.countDocuments();
  const rand = Math.floor(100 + Math.random() * 900);
  return `MDA-PRT-${(count + 1).toString().padStart(4, '0')}-${rand}`;
};

// @desc Get all parts with stock valuation & low-stock stats
exports.getParts = async (req, res) => {
  try {
    const { category, search, lowStock, page = 1, limit = 100 } = req.query;
    const filter = {};

    if (category) filter.category = category;

    if (search) {
      const q = search.trim();
      filter.$or = [
        { partName: new RegExp(q, 'i') },
        { name: new RegExp(q, 'i') },
        { sku: new RegExp(q, 'i') },
        { partNo: new RegExp(q, 'i') },
        { partCode: new RegExp(q, 'i') },
        { supplier: new RegExp(q, 'i') }
      ];
    }

    let parts = await Part.find(filter).sort({ partName: 1 });

    if (lowStock === 'true') {
      parts = parts.filter(p => (p.quantity || p.stock || 0) <= (p.minStock || 3));
    }

    // Calculate aggregated inventory valuation
    const allParts = await Part.find({});
    let totalValuation = 0;
    let totalItems = 0;
    let lowStockCount = 0;

    allParts.forEach(p => {
      const qty = Number(p.quantity !== undefined ? p.quantity : (p.stock || 0));
      const cost = Number(p.purchasePrice || p.unitCost || 0);
      const min = Number(p.minStock || p.minimumStock || 3);
      totalValuation += qty * cost;
      totalItems += qty;
      if (qty <= min) lowStockCount++;
    });

    const paginated = parts.slice((page - 1) * limit, page * limit);

    res.json({
      data: paginated,
      total: parts.length,
      page: Number(page),
      pages: Math.ceil(parts.length / limit),
      summary: {
        totalSKUs: allParts.length,
        totalQuantityOnHand: totalItems,
        totalValuation,
        lowStockAlertCount: lowStockCount
      }
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

// @desc Get single part by ID
exports.getPartById = async (req, res) => {
  try {
    const { id } = req.params;
    let part = null;
    if (id.match(/^[0-9a-fA-F]{24}$/)) part = await Part.findById(id);
    if (!part) part = await Part.findOne({ partId: id });
    if (!part) part = await Part.findOne({ sku: id });
    if (!part) return res.status(404).json({ error: 'Part not found' });
    res.json(part);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

// @desc Create new part
exports.createPart = async (req, res) => {
  try {
    const {
      partName,
      name,
      sku,
      partNo,
      category = 'General Spares',
      compatibleModel = 'Universal',
      quantity = 0,
      stock = 0,
      minStock = 3,
      purchasePrice = 0,
      unitCost = 0,
      sellingPrice = 0,
      supplier = 'Local Raipur Auto Distributor',
      supplierPhone = '',
      location = 'Bay A1',
      notes = ''
    } = req.body;

    const finalName = (partName || name || '').trim();
    if (!finalName) return res.status(400).json({ error: 'Part Name is required' });

    const partId = await generatePartId();
    const finalQty = Number(quantity || stock || 0);
    const finalCost = Number(purchasePrice || unitCost || 0);

    const initialMovement = finalQty > 0 ? [{
      type: 'IN',
      quantity: finalQty,
      reason: 'Initial Opening Stock Entry',
      supplier,
      date: new Date(),
      loggedBy: req.user?.name || 'Admin'
    }] : [];

    const part = await Part.create({
      partId,
      partName: finalName,
      name: finalName,
      sku: (sku || partNo || `SKU-${Math.floor(1000 + Math.random() * 9000)}`).trim(),
      partNo: (sku || partNo || '').trim(),
      category,
      compatibleModel,
      quantity: finalQty,
      stock: finalQty,
      currentStock: finalQty,
      minStock: Number(minStock || 3),
      purchasePrice: finalCost,
      unitCost: finalCost,
      sellingPrice: Number(sellingPrice || Math.round(finalCost * 1.3)),
      supplier,
      supplierPhone,
      location,
      notes,
      stockMovements: initialMovement
    });

    res.status(201).json(part);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

// @desc Record stock movement (Stock In / Stock Out / Vehicle Usage)
exports.recordStockMovement = async (req, res) => {
  try {
    const { id } = req.params;
    const { type, quantity, reason, vehicleId, vehicleRegNo, supplier } = req.body;

    const qty = Number(quantity);
    if (!type || !qty || qty <= 0) {
      return res.status(400).json({ error: 'Valid movement type (IN/OUT) and positive quantity required' });
    }

    let part = null;
    if (id.match(/^[0-9a-fA-F]{24}$/)) part = await Part.findById(id);
    if (!part) part = await Part.findOne({ partId: id });
    if (!part) return res.status(404).json({ error: 'Part not found' });

    const currentQty = Number(part.quantity !== undefined ? part.quantity : (part.stock || 0));

    if (type === 'OUT' && currentQty < qty) {
      return res.status(400).json({
        error: `Insufficient stock! Current stock is ${currentQty}, cannot deduct ${qty}`
      });
    }

    const newQty = type === 'IN' ? currentQty + qty : currentQty - qty;
    part.quantity = newQty;
    part.stock = newQty;
    part.currentStock = newQty;

    // Push movement audit log
    part.stockMovements.unshift({
      type,
      quantity: qty,
      reason: reason || (type === 'IN' ? 'Stock Inward Purchase' : 'Fitted to Vehicle'),
      vehicleId: vehicleId || '',
      vehicleRegNo: vehicleRegNo || '',
      supplier: supplier || part.supplier || '',
      date: new Date(),
      loggedBy: req.user?.name || 'Admin'
    });

    // If used on a vehicle, record vehicle usage
    if (type === 'OUT' && (vehicleId || vehicleRegNo)) {
      part.vehicleUsage.unshift({
        vehicleId: vehicleId || '',
        vehicleRegNo: vehicleRegNo || '',
        quantity: qty,
        usedAt: new Date(),
        jobCardNo: req.body.jobCardNo || ''
      });

      // Also update vehicle repair/parts cost
      if (vehicleRegNo) {
        const v = await Vehicle.findOne({ registrationNumber: vehicleRegNo.toUpperCase() });
        if (v) {
          const costToAdd = qty * Number(part.sellingPrice || part.purchasePrice || 0);
          v.partsCost = (v.partsCost || 0) + costToAdd;
          v.totalCost = (v.purchaseCost || 0) + (v.repairCost || 0) + (v.partsCost || 0);
          await v.save();
        }
      }
    }

    await part.save();

    res.json({
      success: true,
      message: `Stock ${type === 'IN' ? 'added' : 'deducted'} successfully. New stock: ${newQty}`,
      part
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

// @desc Update part info
exports.updatePart = async (req, res) => {
  try {
    const { id } = req.params;
    let part = null;
    if (id.match(/^[0-9a-fA-F]{24}$/)) part = await Part.findById(id);
    if (!part) part = await Part.findOne({ partId: id });
    if (!part) return res.status(404).json({ error: 'Part not found' });

    const fields = [
      'partName', 'name', 'sku', 'partNo', 'category', 'compatibleModel',
      'minStock', 'minimumStock', 'purchasePrice', 'unitCost', 'sellingPrice',
      'supplier', 'supplierPhone', 'location', 'notes'
    ];

    fields.forEach(f => {
      if (req.body[f] !== undefined) part[f] = req.body[f];
    });

    if (req.body.quantity !== undefined) {
      part.quantity = Number(req.body.quantity);
      part.stock = Number(req.body.quantity);
    }

    await part.save();
    res.json(part);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

// @desc Delete part
exports.deletePart = async (req, res) => {
  try {
    const { id } = req.params;
    let part = null;
    if (id.match(/^[0-9a-fA-F]{24}$/)) part = await Part.findById(id);
    if (!part) part = await Part.findOne({ partId: id });
    if (!part) return res.status(404).json({ error: 'Part not found' });

    await Part.findByIdAndDelete(part._id);
    res.json({ success: true, message: 'Part deleted successfully' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};
