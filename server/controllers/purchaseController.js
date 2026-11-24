const VehiclePurchase = require('../models/VehiclePurchase');
const Vehicle = require('../models/Vehicle');
const Customer = require('../models/Customer');
const { logActivity } = require('../services/activityLogger');

// Helper to generate unique ID
const generatePurchaseId = async () => {
  const count = await VehiclePurchase.countDocuments();
  const rand = Math.floor(1000 + Math.random() * 9000);
  return `MDA-PUR-${(count + 1).toString().padStart(4, '0')}-${rand}`;
};

const generateVehicleId = async () => {
  const count = await Vehicle.countDocuments();
  const rand = Math.floor(100 + Math.random() * 900);
  return `MDA-VEH-${(count + 1).toString().padStart(4, '0')}-${rand}`;
};

// @desc Get all purchases
exports.getPurchases = async (req, res) => {
  try {
    const { search, status, page = 1, limit = 100 } = req.query;
    const filter = {};

    if (status) {
      filter.status = status;
    }

    if (search) {
      const q = search.trim();
      filter.$or = [
        { purchaseId: new RegExp(q, 'i') },
        { vehicleId: new RegExp(q, 'i') },
        { sellerName: new RegExp(q, 'i') },
        { seller_name: new RegExp(q, 'i') },
        { registrationNumber: new RegExp(q, 'i') },
        { registration_no: new RegExp(q, 'i') },
        { model: new RegExp(q, 'i') }
      ];
    }

    const total = await VehiclePurchase.countDocuments(filter);
    const purchases = await VehiclePurchase.find(filter)
      .sort({ purchaseDate: -1, createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(Number(limit));

    res.json({
      data: purchases,
      total,
      page: Number(page),
      pages: Math.ceil(total / limit)
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

// @desc Get single purchase by ID
exports.getPurchaseById = async (req, res) => {
  try {
    const { id } = req.params;
    let purchase = null;
    if (id.match(/^[0-9a-fA-F]{24}$/)) {
      purchase = await VehiclePurchase.findById(id);
    }
    if (!purchase) {
      purchase = await VehiclePurchase.findOne({ purchaseId: id });
    }
    if (!purchase) return res.status(404).json({ error: 'Purchase record not found' });
    res.json(purchase);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

// @desc Create a new vehicle purchase & auto-sync to Inventory
exports.createPurchase = async (req, res) => {
  try {
    const {
      sellerName,
      sellerPhone,
      sellerAddress,
      vehicleName,
      registrationNumber,
      make,
      model,
      variant,
      year,
      fuel = 'Petrol',
      odometer_km = 0,
      vin,
      chassisNo,
      engineNo,
      purchaseDate,
      purchasePrice,
      amountPaid = 0,
      paymentMode = 'Cash',
      requiredRepairs,
      requiredSpareParts,
      estimatedRepairCost = 0,
      actualRepairCost = 0,
      documentsReceived = 'Original RC, Form 29, Form 30',
      documentsPending = 'None',
      documents = [],
      pendingChallanAmount = 0,
      challanStatus = 'None',
      challanPaidBy = 'Pending',
      challanNumber = '',
      challanReceiptUrl = '',
      rcPhotoUrl = '',
      vehicleImages = [],
      remarks
    } = req.body;

    const regNo = (registrationNumber || req.body.registration_no || '').trim().toUpperCase();
    const finalModel = (model || vehicleName || 'Automobile').trim();
    const finalMake = (make || finalModel.split(' ')[0] || 'Hero').trim();
    const pPrice = Number(purchasePrice || req.body.purchase_cost || 0);
    const estRep = Number(estimatedRepairCost || 0);
    const actRep = Number(actualRepairCost || 0);
    const repCost = actRep > 0 ? actRep : estRep;
    const totalCost = pPrice + repCost;

    if (!sellerName || !regNo) {
      return res.status(400).json({ error: 'Seller Name and Registration Number are required' });
    }

    // 1. Reusable Seller Registration (Auto-create or link in Customer collection)
    if (sellerPhone) {
      const existingSeller = await Customer.findOne({ mobile: sellerPhone.trim() });
      if (!existingSeller) {
        const sellerId = `MDA-SELLER-${Math.floor(1000 + Math.random() * 9000)}`;
        await Customer.create({
          customerId: sellerId,
          name: sellerName.trim(),
          mobile: sellerPhone.trim(),
          address: sellerAddress || 'Raipur',
          partyType: 'SELLER',
          remarks: `Registered from vehicle inward purchase ${regNo}`
        }).catch(() => {});
      } else if (existingSeller.partyType === 'CUSTOMER') {
        existingSeller.partyType = 'BOTH';
        await existingSeller.save().catch(() => {});
      }
    }

    // 2. Check or create Vehicle in Showroom Inventory
    let vehicle = await Vehicle.findOne({ registrationNumber: regNo });
    let vehicleId = vehicle?.vehicleId;

    if (!vehicle) {
      vehicleId = await generateVehicleId();
      vehicle = await Vehicle.create({
        vehicleId,
        registrationNumber: regNo,
        make: finalMake,
        model: finalModel,
        variant: variant || '',
        year: year ? Number(year) : new Date().getFullYear(),
        fuel,
        odometer_km: Number(odometer_km || 0),
        km: Number(odometer_km || 0),
        vin: vin || chassisNo || '',
        status: repCost > 0 ? 'Under Repair' : 'Available',
        lifecycle_stage: repCost > 0 ? 'WORKSHOP_REPAIR' : 'READY_FOR_SALE',
        purchaseCost: pPrice,
        repairCost: repCost,
        totalCost: totalCost,
        sellingPrice: Math.round(totalCost * 1.15), // Default 15% margin
        stock: 1,
        stock_quantity: 1,
        notes: `Purchased from ${sellerName}. ${remarks || ''}`
      });
    } else {
      // Update existing vehicle costing
      vehicle.purchaseCost = pPrice;
      vehicle.repairCost = repCost;
      vehicle.totalCost = totalCost;
      if (repCost > 0 && vehicle.status === 'Available') {
        vehicle.status = 'Under Repair';
      }
      await vehicle.save();
    }

    const purchaseId = await generatePurchaseId();
    const purchase = await VehiclePurchase.create({
      purchaseId,
      vehicleId,
      sellerName: sellerName.trim(),
      seller_name: sellerName.trim(),
      sellerPhone: (sellerPhone || '').trim(),
      seller_phone: (sellerPhone || '').trim(),
      sellerAddress: (sellerAddress || '').trim(),
      vehicleName: (vehicleName || `${finalMake} ${finalModel}`).trim(),
      registrationNumber: regNo,
      registration_no: regNo,
      make: finalMake,
      model: finalModel,
      variant: variant || '',
      year: year ? Number(year) : new Date().getFullYear(),
      fuel,
      odometer_km: Number(odometer_km || 0),
      vin: vin || '',
      chassisNo: chassisNo || '',
      engineNo: engineNo || '',
      purchaseDate: purchaseDate ? new Date(purchaseDate) : new Date(),
      purchase_date: purchaseDate ? new Date(purchaseDate) : new Date(),
      purchasePrice: pPrice,
      purchase_cost: pPrice,
      amountPaid: Number(amountPaid || 0),
      amount_paid: Number(amountPaid || 0),
      paymentMode,
      requiredRepairs: requiredRepairs || '',
      requiredSpareParts: requiredSpareParts || '',
      estimatedRepairCost: estRep,
      actualRepairCost: actRep,
      totalCost,
      pendingChallanAmount: Number(pendingChallanAmount || 0),
      challanStatus: challanStatus || 'None',
      challanPaidBy: challanPaidBy || 'Pending',
      challanNumber: challanNumber || '',
      challanReceiptUrl: challanReceiptUrl || '',
      rcPhotoUrl: rcPhotoUrl || '',
      vehicleImages: Array.isArray(vehicleImages) ? vehicleImages : [],
      documentsReceived,
      documentsPending,
      documents,
      remarks: remarks || '',
      linkedVehicleId: vehicle._id
    });

    if (Array.isArray(vehicleImages) && vehicleImages.length > 0 && vehicle) {
      vehicle.image = vehicleImages[0];
      vehicle.images = vehicleImages;
      await vehicle.save().catch(() => {});
    }

    logActivity({
      action: 'CREATE',
      module: 'PURCHASES',
      description: `Inward purchase agreement recorded for ${purchase.vehicleName || purchase.model} (${purchase.registrationNumber}) from seller ${purchase.sellerName} at ₹${Number(purchase.purchasePrice || 0).toLocaleString('en-IN')}.`,
      entityId: purchase.registrationNumber,
      entityType: 'VehiclePurchase',
      severity: 'SUCCESS',
      metadata: { purchaseId: purchase.purchaseId, purchasePrice: purchase.purchasePrice },
      req
    });

    res.status(201).json({
      success: true,
      data: purchase,
      vehicle
    });
  } catch (err) {
    console.error('Create purchase error:', err);
    res.status(500).json({ error: err.message });
  }
};

// @desc Update purchase record & sync cost changes
exports.updatePurchase = async (req, res) => {
  try {
    const { id } = req.params;
    let purchase = null;
    if (id.match(/^[0-9a-fA-F]{24}$/)) {
      purchase = await VehiclePurchase.findById(id);
    }
    if (!purchase) {
      purchase = await VehiclePurchase.findOne({ purchaseId: id });
    }
    if (!purchase) return res.status(404).json({ error: 'Purchase record not found' });

    const fields = [
      'sellerName', 'sellerPhone', 'sellerAddress', 'vehicleName', 'registrationNumber',
      'make', 'model', 'variant', 'year', 'fuel', 'odometer_km', 'vin', 'chassisNo',
      'engineNo', 'purchaseDate', 'purchasePrice', 'amountPaid', 'paymentMode',
      'requiredRepairs', 'requiredSpareParts', 'estimatedRepairCost', 'actualRepairCost',
      'documentsReceived', 'documentsPending', 'documents', 'remarks', 'status',
      'pendingChallanAmount', 'challanStatus', 'challanPaidBy', 'challanNumber', 'challanReceiptUrl',
      'rcPhotoUrl', 'vehicleImages'
    ];

    fields.forEach(f => {
      if (req.body[f] !== undefined) purchase[f] = req.body[f];
    });

    await purchase.save();

    // Sync to vehicle if linked
    if (purchase.registrationNumber) {
      const v = await Vehicle.findOne({ registrationNumber: purchase.registrationNumber });
      if (v) {
        v.purchaseCost = purchase.purchasePrice;
        v.repairCost = purchase.actualRepairCost || purchase.estimatedRepairCost;
        v.totalCost = purchase.totalCost;
        await v.save();
      }
    }

    res.json(purchase);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

// @desc Delete purchase record
exports.deletePurchase = async (req, res) => {
  try {
    const { id } = req.params;
    let purchase = null;
    if (id.match(/^[0-9a-fA-F]{24}$/)) {
      purchase = await VehiclePurchase.findById(id);
    }
    if (!purchase) {
      purchase = await VehiclePurchase.findOne({ purchaseId: id });
    }
    if (!purchase) return res.status(404).json({ error: 'Purchase record not found' });

    await VehiclePurchase.findByIdAndDelete(purchase._id);

    logActivity({
      action: 'DELETE',
      module: 'PURCHASES',
      description: `Deleted purchase record ${purchase.purchaseId} for ${purchase.registrationNumber} (Seller: ${purchase.sellerName}).`,
      entityId: purchase.registrationNumber,
      entityType: 'VehiclePurchase',
      severity: 'WARNING',
      req
    });

    res.json({ success: true, message: 'Purchase record deleted' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};
