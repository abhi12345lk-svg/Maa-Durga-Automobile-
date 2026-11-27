const Part = require('../models/Part');
const Vehicle = require('../models/Vehicle');
const VehicleRepair = require('../models/VehicleRepair');
const VehicleSale = require('../models/VehicleSale');
const financialService = require('../services/financialService');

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

    // By default, filter out archived/inactive parts unless explicitly requested
    if (req.query.includeArchived !== 'true') {
      filter.isActive = { $ne: false };
    }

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

    // Calculate aggregated inventory valuation for active parts
    const allParts = await Part.find(req.query.includeArchived === 'true' ? {} : { isActive: { $ne: false } });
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
      currentStock,
      minStock = 3,
      minimumStock,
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

    // Validate non-negative inputs
    const qtyToCheck = quantity !== undefined ? quantity : (stock !== undefined ? stock : currentStock);
    if (qtyToCheck !== undefined) {
      if (qtyToCheck === null || qtyToCheck === '' || typeof qtyToCheck === 'boolean' || isNaN(Number(qtyToCheck))) {
        return res.status(400).json({ error: 'Quantity must be a valid non-negative number' });
      }
      const parsedQ = Number(qtyToCheck);
      if (!Number.isFinite(parsedQ) || parsedQ < 0) {
        return res.status(400).json({ error: 'Initial quantity cannot be negative' });
      }
    }

    if (purchasePrice !== undefined && (isNaN(Number(purchasePrice)) || Number(purchasePrice) < 0)) {
      return res.status(400).json({ error: 'Purchase price cannot be negative' });
    }
    if (unitCost !== undefined && (isNaN(Number(unitCost)) || Number(unitCost) < 0)) {
      return res.status(400).json({ error: 'Unit cost cannot be negative' });
    }
    if (sellingPrice !== undefined && (isNaN(Number(sellingPrice)) || Number(sellingPrice) < 0)) {
      return res.status(400).json({ error: 'Selling price cannot be negative' });
    }
    if (minStock !== undefined && (isNaN(Number(minStock)) || Number(minStock) < 0)) {
      return res.status(400).json({ error: 'Minimum stock cannot be negative' });
    }
    if (minimumStock !== undefined && (isNaN(Number(minimumStock)) || Number(minimumStock) < 0)) {
      return res.status(400).json({ error: 'Minimum stock cannot be negative' });
    }

    const partId = await generatePartId();
    const finalQty = Number(qtyToCheck !== undefined ? qtyToCheck : 0);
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
      minStock: Number(minStock || minimumStock || 3),
      minimumStock: Number(minStock || minimumStock || 3),
      purchasePrice: finalCost,
      unitCost: finalCost,
      sellingPrice: Number(sellingPrice || Math.round(finalCost * 1.3)),
      supplier,
      supplierPhone,
      location,
      notes,
      isActive: true,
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

    if (part.isActive === false) {
      return res.status(400).json({ error: 'Cannot record stock movements for an inactive/archived part' });
    }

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

      // Update vehicle landed repair/parts cost using dealer acquisition cost
      if (vehicleRegNo || vehicleId) {
        const regNoClean = (vehicleRegNo || '').trim().toUpperCase();
        const v = await Vehicle.findOne({
          $or: [
            ...(regNoClean ? [
              { registrationNumber: regNoClean },
              { registration_no: regNoClean }
            ] : []),
            ...(vehicleId ? [{ vehicleId: String(vehicleId).trim() }] : [])
          ]
        });

        if (v) {
          const isSoldOrDelivered = Boolean(
            v.status === 'Sold' ||
            v.status === 'Delivered' ||
            v.lifecycle_stage === 'SOLD' ||
            v.lifecycle_stage === 'DELIVERED'
          );

          // VER-3C-P1-07: Use dealer acquisition cost (purchasePrice / unitCost), NEVER retail sellingPrice!
          const unitDealerCost = Number(part.purchasePrice || part.unitCost || 0);
          const costToAdd = qty * unitDealerCost;

          // Only mutate vehicle inventory landed cost for unsold dealership stock
          if (!isSoldOrDelivered) {
            v.partsCost = (Number(v.partsCost) || 0) + costToAdd;

            // Phase 3C.1 Landed Cost Aggregation: strictly preserve all acquisition cost components
            const pCost = Number(v.purchaseCost || v.purchase_price || v.purchase_cost || 0);
            const rCost = Number(v.repairCost || 0);
            const partsCost = Number(v.partsCost || 0);
            const chCost = Number(v.challanCost || 0);
            const docCost = Number(v.documentationCost || 0);
            const transCost = Number(v.transportationCost || 0);
            const labCost = Number(v.labourCost || 0);
            const othCost = Number(v.otherCost || 0);

            v.totalCost = pCost + rCost + partsCost + chCost + docCost + transCost + labCost + othCost;
            v.total_cost = v.totalCost;

            const currentSellingPrice = Number(v.sellingPrice || v.price || v.selling_price || 0);
            if (currentSellingPrice > 0) {
              v.expected_profit = currentSellingPrice - v.totalCost;
              v.profit = v.expected_profit;
            }
            await v.save();
          }
        }
      }
    }

    const movementEntry = part.stockMovements[0];
    await part.save();

    // VER-3C-P1-06: Synchronize inward procurement expense to Central Cashbook
    let procurementPayment = null;
    if (type === 'IN') {
      procurementPayment = await financialService.syncSparePartsProcurementPayment(
        part,
        movementEntry,
        req.body,
        req.user
      );
    }

    res.json({
      success: true,
      message: `Stock ${type === 'IN' ? 'added' : 'deducted'} successfully. New stock: ${newQty}`,
      part,
      payment: procurementPayment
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
      'supplier', 'supplierPhone', 'location', 'notes'
    ];

    fields.forEach(f => {
      if (req.body[f] !== undefined) part[f] = req.body[f];
    });

    // VER-3C-P3-03: Validate non-negative quantities
    const incomingQty = req.body.quantity !== undefined 
      ? req.body.quantity 
      : (req.body.stock !== undefined ? req.body.stock : req.body.currentStock);

    if (incomingQty !== undefined) {
      if (incomingQty === null || incomingQty === '' || typeof incomingQty === 'boolean' || isNaN(Number(incomingQty))) {
        return res.status(400).json({ error: 'Quantity must be a valid non-negative number' });
      }
      const parsedQty = Number(incomingQty);
      if (!Number.isFinite(parsedQty) || parsedQty < 0) {
        return res.status(400).json({ error: 'Quantity cannot be negative' });
      }
      part.quantity = parsedQty;
      part.stock = parsedQty;
      part.currentStock = parsedQty;
    }

    if (req.body.purchasePrice !== undefined) {
      const p = Number(req.body.purchasePrice);
      if (isNaN(p) || p < 0) return res.status(400).json({ error: 'Purchase price cannot be negative' });
      part.purchasePrice = p;
      part.unitCost = p;
    }
    if (req.body.unitCost !== undefined && req.body.purchasePrice === undefined) {
      const u = Number(req.body.unitCost);
      if (isNaN(u) || u < 0) return res.status(400).json({ error: 'Unit cost cannot be negative' });
      part.purchasePrice = u;
      part.unitCost = u;
    }
    if (req.body.sellingPrice !== undefined) {
      const s = Number(req.body.sellingPrice);
      if (isNaN(s) || s < 0) return res.status(400).json({ error: 'Selling price cannot be negative' });
      part.sellingPrice = s;
    }
    if (req.body.minStock !== undefined || req.body.minimumStock !== undefined) {
      const m = Number(req.body.minStock !== undefined ? req.body.minStock : req.body.minimumStock);
      if (isNaN(m) || m < 0) return res.status(400).json({ error: 'Minimum stock cannot be negative' });
      part.minStock = m;
      part.minimumStock = m;
    }
    if (req.body.isActive !== undefined) {
      part.isActive = Boolean(req.body.isActive);
      if (part.isActive) {
        part.archivedAt = undefined;
        part.archivedBy = '';
      }
    }

    await part.save();
    res.json(part);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

// @desc Delete part (safe voiding / archival if historical references exist)
exports.deletePart = async (req, res) => {
  try {
    const { id } = req.params;
    let part = null;
    if (id.match(/^[0-9a-fA-F]{24}$/)) part = await Part.findById(id);
    if (!part) part = await Part.findOne({ partId: id });
    if (!part) return res.status(404).json({ error: 'Part not found' });

    // VER-3C-ARCH-02: Check whether the part has historical references
    const hasVehicleUsage = Array.isArray(part.vehicleUsage) && part.vehicleUsage.length > 0;
    const hasMovements = Array.isArray(part.stockMovements) && (
      part.stockMovements.length > 1 || 
      part.stockMovements.some(m => m.type === 'OUT' || m.reason !== 'Initial Opening Stock Entry')
    );
    const repairUsage = await VehicleRepair.findOne({
      'sparePartsUsed.partId': { $in: [part.partId, String(part._id)] }
    });
    const saleUsage = await VehicleSale.findOne({
      $or: [
        { 'warrantyClaims.partsReplaced': new RegExp(part.partName, 'i') },
        { 'warrantyClaims.partsReplaced': new RegExp(part.partId, 'i') }
      ]
    });

    const hasHistory = Boolean(hasVehicleUsage || hasMovements || repairUsage || saleUsage);

    if (hasHistory) {
      part.isActive = false;
      part.archivedAt = new Date();
      part.archivedBy = req.user?.name || 'Admin';
      await part.save();

      return res.json({
        success: true,
        archived: true,
        message: 'Part has historical usage / dependencies: safely archived as Inactive to preserve audit history and past invoices.',
        part
      });
    }

    // Zero historical dependencies: safe to permanently delete
    await Part.findByIdAndDelete(part._id);
    res.json({ success: true, archived: false, message: 'Part deleted successfully' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};
