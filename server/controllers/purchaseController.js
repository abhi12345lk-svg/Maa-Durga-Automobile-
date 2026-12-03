const VehiclePurchase = require('../models/VehiclePurchase');
const Vehicle = require('../models/Vehicle');
const Customer = require('../models/Customer');
const OwnershipTransfer = require('../models/OwnershipTransfer');
const VehicleRepair = require('../models/VehicleRepair');
const Payment = require('../models/Payment');
const { logActivity } = require('../services/activityLogger');

// Helper to determine if traffic challan is paid by the dealership out of pocket
const isDealershipPaidChallan = (challanPaidBy) => {
  if (!challanPaidBy) return false;
  const s = String(challanPaidBy).trim().toLowerCase();
  return s === 'dealership (extra out of pocket)' ||
         s === 'business' ||
         s === 'dealership' ||
         s === 'business paid' ||
         s === 'dealership paid';
};

// Keep each paper as its own row, and mirror the old text fields so alerts still work.
const normalizePaperFiles = (input) => {
  if (!Array.isArray(input)) return null;
  const files = input.map((p, i) => {
    const label = String(p?.label || '').trim().slice(0, 80);
    if (!label) return null;
    let photo = typeof p?.photo === 'string' ? p.photo : '';
    const isImage = photo.startsWith('data:image/') || /^https?:\/\//i.test(photo);
    if (!isImage || photo.length > 1800000) photo = '';
    return {
      key: String(p?.key || `paper-${i + 1}`).slice(0, 40),
      label,
      status: p?.status === 'Received' ? 'Received' : 'Pending',
      photo,
      note: String(p?.note || '').trim().slice(0, 200)
    };
  }).filter(Boolean);

  const received = files.filter(p => p.status === 'Received').map(p => p.label);
  const pending = files.filter(p => p.status === 'Pending').map(p => p.label);
  const rc = files.find(p => p.key === 'rc' && p.photo);
  return {
    paperFiles: files,
    documentsReceived: received.length ? received.join(', ') : 'None',
    documentsPending: pending.length ? pending.join(', ') : 'None',
    rcPhotoUrl: rc?.photo || ''
  };
};

// Helper to synchronize vehicle purchase payment to the Centralized Cashbook
const syncPurchasePayment = async (purchase, performedBy = 'Admin') => {
  const paidAmt = (purchase.amountPaid !== undefined && purchase.amountPaid !== null)
    ? Number(purchase.amountPaid)
    : Number(purchase.amount_paid || 0);
  const purchaseId = purchase.purchaseId;

  let payment = await Payment.findOne({
    referenceId: purchaseId,
    category: 'VEHICLE_PURCHASE'
  });

  if (paidAmt > 0) {
    if (payment) {
      payment.amount = paidAmt;
      payment.paymentMode = purchase.paymentMode || payment.paymentMode || 'Cash';
      payment.partyName = purchase.sellerName;
      payment.partyId = purchase.sellerId || payment.partyId || '';
      payment.vehicleRegNo = purchase.registrationNumber;
      payment.vehicleName = purchase.vehicleName || `${purchase.make} ${purchase.model}`;
      payment.paymentDate = purchase.purchaseDate || payment.paymentDate;
      payment.status = 'Cleared';
      payment.notes = `Vehicle procurement payout for ${purchase.registrationNumber} from ${purchase.sellerName}`;
      await payment.save();
      return payment;
    } else {
      const count = await Payment.countDocuments();
      const rand = Math.floor(1000 + Math.random() * 9000);
      const paymentId = `MDA-OUT-${(count + 1).toString().padStart(4, '0')}-${rand}`;

      payment = await Payment.create({
        paymentId,
        receiptNo: paymentId,
        direction: 'OUT',
        paymentType: 'Payment Out',
        category: 'VEHICLE_PURCHASE',
        amount: paidAmt,
        paymentMode: purchase.paymentMode || 'Cash',
        partyId: purchase.sellerId || '',
        partyName: purchase.sellerName,
        partyType: 'Seller',
        vehicleId: purchase.vehicleId || '',
        vehicleRegNo: purchase.registrationNumber,
        vehicleName: purchase.vehicleName || `${purchase.make} ${purchase.model}`,
        referenceId: purchaseId,
        paymentDate: purchase.purchaseDate || new Date(),
        status: 'Cleared',
        notes: `Procurement purchase payout for vehicle ${purchase.registrationNumber} from seller ${purchase.sellerName}`,
        recordedBy: performedBy
      });
      return payment;
    }
  } else {
    // If paid amount is 0, remove any existing payment so cashbook reflects 0 outflow
    if (payment) {
      await Payment.findByIdAndDelete(payment._id);
    }
    return null;
  }
};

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
      .sort({ createdAt: -1, _id: -1 })
      .skip((page - 1) * limit)
      .limit(Number(limit));

    const regNos = purchases.map(p => p.registrationNumber || p.registration_no).filter(Boolean);
    const liveVehicles = await Vehicle.find({
      $or: [
        { registrationNumber: { $in: regNos } },
        { registration_no: { $in: regNos } }
      ]
    });
    const vehMap = new Map();
    liveVehicles.forEach(v => {
      const r = (v.registrationNumber || v.registration_no || '').toUpperCase().trim();
      if (r) vehMap.set(r, v);
    });

    const enrichedPurchases = purchases.map(p => {
      const obj = p.toObject();
      const r = (p.registrationNumber || p.registration_no || '').toUpperCase().trim();
      const liveV = vehMap.get(r);
      obj.fleetStatus = liveV ? (liveV.lifecycle_stage || liveV.status) : (obj.vehicleStatus || 'IN_STOCK');
      return obj;
    });

    res.json({
      data: enrichedPurchases,
      total,
      page: Number(page),
      pages: Math.ceil(total / limit)
    });
  } catch (err) {
    console.error('Update purchase error:', err);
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
    console.error('Update purchase error:', err);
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
    const finalVehicleName = `${finalMake} ${finalModel}`.trim();
    const pPrice = Number(purchasePrice || req.body.purchase_cost || 0);
    const estRep = Number(estimatedRepairCost || 0);
    const actRep = Number(actualRepairCost || 0);
    const repCost = actRep > 0 ? actRep : estRep;
    const challanCost = (isDealershipPaidChallan(challanPaidBy) && Number(pendingChallanAmount) > 0)
      ? Number(pendingChallanAmount)
      : 0;
    const totalCost = pPrice + repCost + challanCost;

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
    const firstImage = (Array.isArray(vehicleImages) && vehicleImages.length > 0) ? vehicleImages[0] : (rcPhotoUrl || '');
    let vehicle = await Vehicle.findOne({ registrationNumber: regNo });
    let vehicleId = vehicle?.vehicleId;

    if (!vehicle) {
      vehicleId = await generateVehicleId();
      vehicle = await Vehicle.create({
        vehicleId,
        registrationNumber: regNo,
        registration_no: regNo,
        make: finalMake,
        brand: finalMake,
        model: finalModel,
        variant: variant || '',
        year: year ? Number(year) : new Date().getFullYear(),
        fuel,
        odometer_km: Number(odometer_km || 0),
        km: Number(odometer_km || 0),
        vin: vin || chassisNo || '',
        status: repCost > 0 ? 'Under Repair' : 'Available',
        lifecycle_stage: repCost > 0 ? 'UNDER_REPAIR' : 'READY_FOR_SALE',
        purchaseCost: pPrice,
        repairCost: repCost,
        challanCost: challanCost,
        totalCost: totalCost,
        sellingPrice: Math.round(totalCost * 1.15), // Default 15% margin
        price: Math.round(totalCost * 1.15),
        stock: 1,
        stock_quantity: 1,
        sellerName: sellerName.trim(),
        seller_name: sellerName.trim(),
        sellerPhone: (sellerPhone || '').trim(),
        image_url: firstImage,
        image: firstImage,
        images: Array.isArray(vehicleImages) ? vehicleImages : [],
        rcPhotoUrl: rcPhotoUrl || '',
        notes: `Purchased from ${sellerName.trim()}. ${remarks || ''}`
      });
    } else {
      // Update existing vehicle costing
      vehicle.purchaseCost = pPrice;
      vehicle.purchase_price = pPrice;
      vehicle.repairCost = repCost;
      vehicle.refurbishment_cost = repCost;
      vehicle.challanCost = challanCost;
      const otherCosts = (Number(vehicle.documentationCost) || 0) + (Number(vehicle.transportationCost) || 0) + (Number(vehicle.otherCost) || 0) + (Number(vehicle.rtoCost) || 0);
      vehicle.totalCost = totalCost + otherCosts + Number(vehicle.warrantyCost || 0);
      vehicle.total_cost = vehicle.totalCost;
      
      const currentPrice = Number(vehicle.sellingPrice || vehicle.price || vehicle.selling_price || 0);
      const marginPct = (Number(vehicle.targetMargin) > 0 ? Number(vehicle.targetMargin) : 15) / 100;
      if (!currentPrice || currentPrice <= 0 || currentPrice < vehicle.totalCost) {
        vehicle.sellingPrice = Math.round(vehicle.totalCost * (1 + marginPct));
        vehicle.price = vehicle.sellingPrice;
        vehicle.selling_price = vehicle.sellingPrice;
      }
      vehicle.expected_profit = (vehicle.sellingPrice || 0) - vehicle.totalCost;
      vehicle.profit = vehicle.expected_profit;
      vehicle.sellerName = sellerName.trim();
      vehicle.seller_name = sellerName.trim();
      if (firstImage) {
        vehicle.image_url = firstImage;
        vehicle.image = firstImage;
        vehicle.images = Array.isArray(vehicleImages) ? vehicleImages : [];
      }
      if (repCost > 0 && vehicle.status !== 'Sold' && vehicle.status !== 'Delivered') {
        vehicle.status = 'Under Repair';
        vehicle.lifecycle_stage = 'UNDER_REPAIR';
      }
      await vehicle.save();
    }

    const paperPack = normalizePaperFiles(req.body.paperFiles);
    const docRec = paperPack
      ? paperPack.documentsReceived
      : (Array.isArray(documentsReceived) ? documentsReceived.join(', ') : (documentsReceived || 'None'));
    const docPend = paperPack
      ? paperPack.documentsPending
      : (Array.isArray(documentsPending) ? documentsPending.join(', ') : (documentsPending || 'None'));
    const finalRcPhoto = paperPack?.rcPhotoUrl || rcPhotoUrl || '';

    const purchaseId = await generatePurchaseId();
    const purchase = await VehiclePurchase.create({
      purchaseId,
      vehicleId,
      sellerName: sellerName.trim(),
      seller_name: sellerName.trim(),
      sellerPhone: (sellerPhone || '').trim(),
      seller_phone: (sellerPhone || '').trim(),
      sellerAddress: (sellerAddress || '').trim(),
      vehicleName: finalVehicleName,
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
      rcPhotoUrl: finalRcPhoto,
      vehicleImages: Array.isArray(vehicleImages) ? vehicleImages : [],
      documentsReceived: docRec,
      documentsPending: docPend,
      paperFiles: paperPack ? paperPack.paperFiles : [],
      documents,
      remarks: remarks || '',
      linkedVehicleId: vehicle._id
    });

    // Synchronize payment and cashbook entry
    await syncPurchasePayment(purchase, req.user?.name || 'Admin');

    if (vehicle && (finalRcPhoto || (Array.isArray(vehicleImages) && vehicleImages.length > 0))) {
      if (finalRcPhoto) vehicle.rcPhotoUrl = finalRcPhoto;
      if (Array.isArray(vehicleImages) && vehicleImages.length > 0) {
        vehicle.image = vehicleImages[0];
        vehicle.images = vehicleImages;
      }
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
    if (!purchase) {
      purchase = await VehiclePurchase.findOne({
        $or: [{ registrationNumber: id }, { registration_no: id }]
      });
    }
    if (!purchase) return res.status(404).json({ error: 'Purchase record not found' });

    const oldSellerName = purchase.sellerName;
    const oldSellerPhone = purchase.sellerPhone;
    const oldRegNo = purchase.registrationNumber || purchase.registration_no;

    const fields = [
      'sellerName', 'sellerPhone', 'sellerAddress', 'vehicleName', 'registrationNumber',
      'make', 'model', 'variant', 'year', 'fuel', 'odometer_km', 'vin', 'chassisNo',
      'engineNo', 'purchaseDate', 'purchasePrice', 'amountPaid', 'paymentMode',
      'requiredRepairs', 'requiredSpareParts', 'estimatedRepairCost',
      'documentsReceived', 'documentsPending', 'documents', 'paperFiles', 'remarks', 'status',
      'pendingChallanAmount', 'challanStatus', 'challanPaidBy', 'challanNumber', 'challanReceiptUrl',
      'rcPhotoUrl', 'vehicleImages'
    ];

    fields.forEach(f => {
      if (req.body[f] !== undefined) purchase[f] = req.body[f];
    });

    if (req.body.registration_no && !req.body.registrationNumber) {
      purchase.registrationNumber = req.body.registration_no;
    }
    if (purchase.registrationNumber) {
      purchase.registrationNumber = purchase.registrationNumber.trim().toUpperCase();
      purchase.registration_no = purchase.registrationNumber;
    }
    if (purchase.sellerName) purchase.seller_name = purchase.sellerName.trim();
    if (purchase.sellerPhone) purchase.seller_phone = purchase.sellerPhone.trim();
    if (req.body.amountPaid !== undefined) {
      purchase.amountPaid = Number(req.body.amountPaid);
      purchase.amount_paid = Number(req.body.amountPaid);
    }

    const paperPack = normalizePaperFiles(req.body.paperFiles);
    if (paperPack) {
      purchase.paperFiles = paperPack.paperFiles;
      purchase.documentsReceived = paperPack.documentsReceived;
      purchase.documentsPending = paperPack.documentsPending;
      if (paperPack.rcPhotoUrl) purchase.rcPhotoUrl = paperPack.rcPhotoUrl;
    } else {
      if (req.body.documentsReceived !== undefined) {
        purchase.documentsReceived = Array.isArray(req.body.documentsReceived)
          ? req.body.documentsReceived.join(', ')
          : req.body.documentsReceived;
      }
      if (req.body.documentsPending !== undefined) {
        purchase.documentsPending = Array.isArray(req.body.documentsPending)
          ? req.body.documentsPending.join(', ')
          : req.body.documentsPending;
      }
    }

    // Always synchronize vehicleName with make & model so old names don't persist
    if (purchase.make || purchase.model) {
      purchase.vehicleName = `${purchase.make || ''} ${purchase.model || ''}`.trim();
    }

    // Resolve vehicle early using vehicleId as primary key and normalized registrationNumber
    let v = null;
    if (purchase.vehicleId) {
      v = await Vehicle.findOne({ vehicleId: purchase.vehicleId });
    }
    if (!v && (oldRegNo || purchase.registrationNumber)) {
      const regToLookup = (purchase.registrationNumber || oldRegNo).trim().toUpperCase();
      v = await Vehicle.findOne({
        $or: [{ registrationNumber: regToLookup }, { registration_no: regToLookup }]
      });
    }

    // Authoritative Workshop Job Card Reconciliation (Rules A, B, C, D)
    const regNoUpper = (purchase.registrationNumber || v?.registrationNumber || oldRegNo || '').trim().toUpperCase();
    const targetVehicleId = v?.vehicleId || purchase.vehicleId;

    const workshopRepairs = await VehicleRepair.find({
      $or: [
        ...(regNoUpper ? [{ registrationNumber: regNoUpper }] : []),
        ...(targetVehicleId ? [{ vehicleId: targetVehicleId }] : [])
      ],
      isWarrantyClaim: { $ne: true },
      repairType: { $ne: 'Warranty Claim (After-Sale Complaint)' }
    });

    const hasJobCardHistory = Array.isArray(workshopRepairs) && workshopRepairs.length > 0;
    let effectiveRepairCost = 0;

    if (hasJobCardHistory) {
      // Rule B & C: Job Cards exist
      const activeRepairs = workshopRepairs.filter(r => 
        r.repairStatus !== 'Cancelled' && r.status !== 'Cancelled'
      );
      if (activeRepairs.length > 0) {
        // Rule B: Sum of eligible active non-warranty Workshop Job Cards
        effectiveRepairCost = activeRepairs.reduce((sum, r) => sum + Number(r.totalRepairCost || 0), 0);
      } else {
        // Rule C: All Job Cards cancelled -> actual repair cost must be 0 (provisional estimate never restored)
        effectiveRepairCost = 0;
      }
    } else {
      // Rule A: No Job Card ever created -> retain provisional purchase estimate
      effectiveRepairCost = Number(purchase.estimatedRepairCost || 0);
    }

    const pPrice = Number(purchase.purchasePrice || purchase.purchase_cost || 0);
    const challanCost = (isDealershipPaidChallan(purchase.challanPaidBy) && Number(purchase.pendingChallanAmount) > 0)
      ? Number(purchase.pendingChallanAmount)
      : 0;

    purchase.actualRepairCost = effectiveRepairCost;
    purchase.totalCost = pPrice + effectiveRepairCost + challanCost;
    const paid = (purchase.amountPaid !== undefined && purchase.amountPaid !== null)
      ? Number(purchase.amountPaid)
      : Number(purchase.amount_paid || 0);
    purchase.dueAmount = Math.max(0, pPrice - paid);
    purchase.due_amount = purchase.dueAmount;

    await purchase.save();

    // 1. Full Sync to Vehicle in Showroom Fleet Stock
    if (v) {
      v.registrationNumber = purchase.registrationNumber;
      v.registration_no = purchase.registrationNumber;
      v.make = purchase.make || v.make;
      v.brand = purchase.make || v.brand;
      v.model = purchase.model || v.model;
      v.name = `${v.make} ${v.model}`.trim();
      v.variant = purchase.variant || '';
      v.year = purchase.year ? Number(purchase.year) : v.year;
      v.odometer_km = Number(purchase.odometer_km || 0);
      v.mileage = v.odometer_km;
      v.km = v.odometer_km;
      v.chassisNo = purchase.chassisNo || purchase.vin || '';
      v.chassisNumber = v.chassisNo;
      v.vin = purchase.vin || purchase.chassisNo || '';
      v.engineNo = purchase.engineNo || '';
      v.engineNumber = v.engineNo;

      v.sellerName = purchase.sellerName.trim();
      v.seller_name = purchase.sellerName.trim();
      v.sellerPhone = (purchase.sellerPhone || '').trim();
      v.seller_phone = (purchase.sellerPhone || '').trim();
      v.notes = `Purchased from ${purchase.sellerName.trim()}. ${purchase.remarks || ''}`;
      v.rcPhotoUrl = purchase.rcPhotoUrl || '';
      if (Array.isArray(purchase.vehicleImages) && purchase.vehicleImages.length > 0) {
        v.image_url = purchase.vehicleImages[0];
        v.image = purchase.vehicleImages[0];
        v.images = purchase.vehicleImages;
      }

      // Rule E: Sold / Delivered Vehicle Protection
      const isSoldOrDelivered = Boolean(
        v.status === 'Sold' ||
        v.status === 'Delivered' ||
        v.lifecycle_stage === 'SOLD' ||
        v.lifecycle_stage === 'DELIVERED'
      );

      if (!isSoldOrDelivered) {
        // Recalculate vehicle landed costing & preserve other expenses
        v.purchaseCost = pPrice;
        v.purchase_price = pPrice;
        v.repairCost = effectiveRepairCost;
        v.challanCost = challanCost;

        if (req.body.transportationCost !== undefined || req.body.transportationCharges !== undefined) {
          v.transportationCost = Number(req.body.transportationCost ?? req.body.transportationCharges ?? 0);
        }
        if (req.body.documentationCost !== undefined || req.body.documentationCharges !== undefined) {
          v.documentationCost = Number(req.body.documentationCost ?? req.body.documentationCharges ?? 0);
        }
        if (req.body.otherCost !== undefined || req.body.otherCharges !== undefined) {
          v.otherCost = Number(req.body.otherCost ?? req.body.otherCharges ?? 0);
        }

        const otherVehicleCosts = (Number(v.documentationCost) || 0) +
                                  (Number(v.transportationCost) || 0) +
                                  (Number(v.labourCost) || 0) +
                                  (Number(v.otherCost) || 0) +
                                  (Number(v.rtoCost) || 0);
        v.totalCost = pPrice + effectiveRepairCost + challanCost + otherVehicleCosts;
        v.total_cost = v.totalCost;

        // Rule G: Synchronize selling price to new landed cost with target margin
        const marginPct = (Number(v.targetMargin) > 0 ? Number(v.targetMargin) : 10) / 100;
        const autoSellingPrice = Math.round(v.totalCost * (1 + marginPct));
        v.sellingPrice = autoSellingPrice;
        v.price = autoSellingPrice;
        v.selling_price = autoSellingPrice;
        v.expected_profit = autoSellingPrice - v.totalCost;
        v.profit = v.expected_profit;

        // Auto-set status to UNDER_REPAIR if repairs exist and vehicle is in showroom
        if (effectiveRepairCost > 0 || (purchase.requiredRepairs && purchase.requiredRepairs.trim())) {
          v.status = 'Under Repair';
          v.lifecycle_stage = 'UNDER_REPAIR';
        }
      }

      await v.save();
    }

    // 2. Full Sync to Seller Profile in Customer Database
    const newPhone = (purchase.sellerPhone || '').trim();
    const newName = (purchase.sellerName || '').trim();
    const newAddress = (purchase.sellerAddress || '').trim();

    if (newPhone || newName) {
      let sellerCustomer = null;
      if (oldSellerPhone) {
        sellerCustomer = await Customer.findOne({ $or: [{ mobile: oldSellerPhone.trim() }, { phone: oldSellerPhone.trim() }] });
      }
      if (!sellerCustomer && oldSellerName) {
        sellerCustomer = await Customer.findOne({ name: oldSellerName.trim() });
      }
      if (!sellerCustomer && newPhone) {
        sellerCustomer = await Customer.findOne({ $or: [{ mobile: newPhone }, { phone: newPhone }] });
      }

      if (sellerCustomer) {
        if (newName) sellerCustomer.name = newName;
        if (newPhone) {
          sellerCustomer.mobile = newPhone;
          sellerCustomer.phone = newPhone;
        }
        if (newAddress) sellerCustomer.address = newAddress;
        sellerCustomer.remarks = `Updated from vehicle inward purchase ${purchase.registrationNumber}`;
        await sellerCustomer.save();
      } else if (newPhone && newName) {
        await Customer.create({
          customerId: `MDA-SELLER-${Math.floor(1000 + Math.random() * 9000)}`,
          name: newName,
          mobile: newPhone,
          phone: newPhone,
          address: newAddress || 'Raipur',
          partyType: 'SELLER',
          remarks: `Registered from vehicle inward purchase ${purchase.registrationNumber}`
        }).catch(() => {});
      }
    }

    // 3. Full Sync to OwnershipTransfer and VehicleRepair if any exist
    const regFilter = {
      $or: [
        ...(oldRegNo ? [{ registrationNumber: oldRegNo }] : []),
        ...(purchase.registrationNumber ? [{ registrationNumber: purchase.registrationNumber }] : []),
        ...(purchase.vehicleId ? [{ vehicleId: purchase.vehicleId }] : [])
      ]
    };

    await OwnershipTransfer.updateMany(regFilter, {
      $set: {
        registrationNumber: purchase.registrationNumber,
        currentOwner: purchase.sellerName,
        previousOwner: purchase.sellerName,
        sellerPhone: purchase.sellerPhone,
        previousOwnerPhone: purchase.sellerPhone,
        vehicleName: `${purchase.make} ${purchase.model}`
      }
    }).catch(() => {});

    await VehicleRepair.updateMany(regFilter, {
      $set: {
        registrationNumber: purchase.registrationNumber,
        vehicleName: `${purchase.make} ${purchase.model}`
      }
    }).catch(() => {});

    // 4. Synchronize payment and cashbook entry
    await syncPurchasePayment(purchase, req.user?.name || 'Admin');

    logActivity({
      action: 'UPDATE',
      module: 'PURCHASES',
      description: `Updated purchase record ${purchase.purchaseId} for ${purchase.registrationNumber} (Seller: ${purchase.sellerName}, Phone: ${purchase.sellerPhone}). All linked records synced.`,
      entityId: purchase.registrationNumber,
      entityType: 'VehiclePurchase',
      severity: 'INFO',
      req
    });

    res.json(purchase);
  } catch (err) {
    console.error('Update purchase error:', err);
    res.status(500).json({ error: err.message });
  }
};

// @desc Cancel/Void purchase record and archive vehicle safely from active showroom inventory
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

    // Guard against repeated cancellation
    if (purchase.status === 'Cancelled') {
      return res.status(400).json({
        success: false,
        error: `Purchase agreement ${purchase.purchaseId} is already cancelled.`
      });
    }

    const regNo = purchase.registrationNumber || purchase.registration_no;
    const vId = purchase.vehicleId;

    // Check if vehicle is already sold
    const v = await Vehicle.findOne({
      $or: [
        ...(vId ? [{ vehicleId: vId }] : []),
        ...(regNo ? [{ registrationNumber: regNo }, { registration_no: regNo }] : [])
      ]
    });

    if (v && (v.status === 'Sold' || v.lifecycle_stage === 'SOLD')) {
      return res.status(400).json({
        success: false,
        error: 'Cannot cancel purchase: this vehicle has already been sold.'
      });
    }

    // Safely remove vehicle from active inventory by archiving its status
    if (v) {
      v.status = 'Archived';
      v.lifecycle_stage = 'PURCHASE_CANCELLED';
      v.stock = 0;
      v.stock_quantity = 0;
      v.notes = `${v.notes || ''} [Purchase agreement ${purchase.purchaseId} cancelled on ${new Date().toISOString().slice(0, 10)}]`.trim();
      await v.save();
    }

    // Mark purchase as Cancelled (Preserves full purchase agreement, amountPaid, dates & seller details)
    purchase.status = 'Cancelled';
    purchase.cancellationDate = new Date();
    purchase.cancelledBy = req.user?.name || 'Admin';
    purchase.remarks = `${purchase.remarks || ''} [Cancelled by ${req.user?.name || 'Admin'} on ${new Date().toISOString().slice(0, 10)}]`.trim();
    await purchase.save();

    // CRITICAL (VER-3B-01): NEVER delete financial payment records.
    // The historical disbursement voucher (if amountPaid > 0) is permanently preserved in Payment collection and Cashbook history.
    // Zero automated false refund entries are generated.
    const existingPayment = await Payment.findOne({
      referenceId: purchase.purchaseId,
      category: 'VEHICLE_PURCHASE'
    });

    logActivity({
      action: 'UPDATE',
      module: 'PURCHASES',
      description: `Purchase agreement ${purchase.purchaseId} for ${purchase.registrationNumber} (Seller: ${purchase.sellerName}) marked as Cancelled. Vehicle archived from active stock. Financial history preserved.`,
      entityId: purchase.registrationNumber,
      entityType: 'VehiclePurchase',
      severity: 'WARNING',
      metadata: {
        purchaseId: purchase.purchaseId,
        amountPaid: purchase.amountPaid,
        paymentPreserved: existingPayment ? existingPayment.paymentId : null
      },
      req
    });

    res.json({
      success: true,
      message: `Purchase agreement ${purchase.purchaseId} cancelled successfully. Vehicle archived from active inventory. Financial history preserved.`,
      purchase,
      vehicleStatus: v ? v.status : null,
      paymentVoucherPreserved: existingPayment ? existingPayment.paymentId : null
    });
  } catch (err) {
    console.error('Cancel purchase error:', err);
    res.status(500).json({ error: err.message });
  }
};
