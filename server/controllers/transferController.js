const OwnershipTransfer = require('../models/OwnershipTransfer');
const Vehicle = require('../models/Vehicle');

const generateTransferId = async () => {
  const count = await OwnershipTransfer.countDocuments();
  const rand = Math.floor(1000 + Math.random() * 9000);
  return `MDA-TRF-${(count + 1).toString().padStart(4, '0')}-${rand}`;
};

// @desc Get all ownership transfers
exports.getTransfers = async (req, res) => {
  try {
    const { status, search, page = 1, limit = 100 } = req.query;
    const filter = {};

    if (status) {
      filter.transferStatus = status;
    }

    if (search) {
      const q = search.trim();
      filter.$or = [
        { transferId: new RegExp(q, 'i') },
        { registrationNumber: new RegExp(q, 'i') },
        { currentOwner: new RegExp(q, 'i') },
        { newOwner: new RegExp(q, 'i') },
        { applicationNo: new RegExp(q, 'i') },
        { rtoOffice: new RegExp(q, 'i') }
      ];
    }

    const total = await OwnershipTransfer.countDocuments(filter);
    const transfers = await OwnershipTransfer.find(filter)
      .sort({ rtoSubmissionDate: -1, createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(Number(limit));

    // Stats for pending transfer alerts
    const pendingCount = await OwnershipTransfer.countDocuments({ transferStatus: { $in: ['Pending', 'In Process'] } });

    res.json({
      data: transfers,
      total,
      pendingCount,
      page: Number(page),
      pages: Math.ceil(total / limit)
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

// @desc Get single transfer by ID or Reg No
exports.getTransferById = async (req, res) => {
  try {
    const { id } = req.params;
    let transfer = null;
    if (id.match(/^[0-9a-fA-F]{24}$/)) {
      transfer = await OwnershipTransfer.findById(id);
    }
    if (!transfer) {
      transfer = await OwnershipTransfer.findOne({ transferId: id });
    }
    if (!transfer) {
      transfer = await OwnershipTransfer.findOne({ registrationNumber: id.toUpperCase() });
    }
    if (!transfer) return res.status(404).json({ error: 'Ownership transfer record not found' });
    res.json(transfer);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

// @desc Create a new ownership transfer record
exports.createTransfer = async (req, res) => {
  try {
    const {
      registrationNumber,
      vehicleId,
      vehicleName,
      currentOwner,
      newOwner,
      buyerPhone,
      sellerPhone,
      rtoOffice = 'Raipur RTO (CG-04)',
      applicationNo,
      documentsSentToRTO = 'Original RC, Form 29, Form 30, Buyer Aadhaar, Seller NOC',
      documentsPending = 'None',
      sellerOtpStatus = 'Pending',
      buyerOtpStatus = 'Pending',
      sellerOtpDate,
      buyerOtpDate,
      rtoSubmissionDate,
      expectedCompletionDate,
      transferStatus = 'Pending',
      agentName,
      agentFee = 0,
      rtoGovtFee = 0,
      remarks,
      documents = [],
      linkedSaleId
    } = req.body;

    const regNo = (registrationNumber || '').trim().toUpperCase();
    if (!regNo || !currentOwner || !newOwner) {
      return res.status(400).json({ error: 'Registration Number, Current Owner, and New Owner are required' });
    }

    // Link vehicle if exists
    let linkedVehicle = await Vehicle.findOne({
      $or: [
        { registrationNumber: regNo },
        { vehicleId: vehicleId }
      ]
    });

    const transferId = await generateTransferId();
    const transfer = await OwnershipTransfer.create({
      transferId,
      vehicleId: linkedVehicle?.vehicleId || vehicleId || '',
      vehicleName: linkedVehicle ? `${linkedVehicle.make} ${linkedVehicle.model}` : (vehicleName || ''),
      registrationNumber: regNo,
      currentOwner: currentOwner.trim(),
      newOwner: newOwner.trim(),
      buyerPhone: (buyerPhone || '').trim(),
      sellerPhone: (sellerPhone || '').trim(),
      rtoOffice,
      applicationNo: (applicationNo || '').trim(),
      documentsSentToRTO,
      documentsPending,
      sellerOtpStatus,
      buyerOtpStatus,
      sellerOtpDate: sellerOtpStatus === 'Verified' ? (sellerOtpDate ? new Date(sellerOtpDate) : new Date()) : undefined,
      buyerOtpDate: buyerOtpStatus === 'Verified' ? (buyerOtpDate ? new Date(buyerOtpDate) : new Date()) : undefined,
      rtoSubmissionDate: rtoSubmissionDate ? new Date(rtoSubmissionDate) : new Date(),
      expectedCompletionDate: expectedCompletionDate ? new Date(expectedCompletionDate) : undefined,
      transferStatus,
      status: transferStatus,
      agentName: (agentName || '').trim(),
      agentFee: Number(agentFee || 0),
      rtoGovtFee: Number(rtoGovtFee || 0),
      remarks: remarks || '',
      documents,
      linkedVehicleId: linkedVehicle?._id,
      linkedSaleId: linkedSaleId || ''
    });

    res.status(201).json({
      success: true,
      data: transfer
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

// @desc Update ownership transfer
exports.updateTransfer = async (req, res) => {
  try {
    const { id } = req.params;
    let transfer = null;
    if (id.match(/^[0-9a-fA-F]{24}$/)) {
      transfer = await OwnershipTransfer.findById(id);
    }
    if (!transfer) {
      transfer = await OwnershipTransfer.findOne({ transferId: id });
    }
    if (!transfer) return res.status(404).json({ error: 'Ownership transfer record not found' });

    const fields = [
      'currentOwner', 'newOwner', 'buyerPhone', 'sellerPhone', 'rtoOffice',
      'applicationNo', 'documentsSentToRTO', 'documentsPending', 'rtoSubmissionDate',
      'expectedCompletionDate', 'completedDate', 'transferStatus', 'status',
      'sellerOtpStatus', 'buyerOtpStatus', 'sellerOtpDate', 'buyerOtpDate',
      'agentName', 'agentFee', 'rtoGovtFee', 'remarks', 'documents'
    ];

    fields.forEach(f => {
      if (req.body[f] !== undefined) transfer[f] = req.body[f];
    });

    if (transfer.sellerOtpStatus === 'Verified' && !transfer.sellerOtpDate) {
      transfer.sellerOtpDate = new Date();
    }
    if (transfer.buyerOtpStatus === 'Verified' && !transfer.buyerOtpDate) {
      transfer.buyerOtpDate = new Date();
    }

    if (transfer.transferStatus === 'Completed' && !transfer.completedDate) {
      transfer.completedDate = new Date();
    }

    await transfer.save();
    res.json(transfer);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

// @desc Delete transfer record
exports.deleteTransfer = async (req, res) => {
  try {
    const { id } = req.params;
    let transfer = null;
    if (id.match(/^[0-9a-fA-F]{24}$/)) {
      transfer = await OwnershipTransfer.findById(id);
    }
    if (!transfer) {
      transfer = await OwnershipTransfer.findOne({ transferId: id });
    }
    if (!transfer) return res.status(404).json({ error: 'Record not found' });

    await OwnershipTransfer.findByIdAndDelete(transfer._id);
    res.json({ success: true, message: 'Transfer record deleted' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

// @desc Quick update Seller or Buyer Parivahan OTP status
exports.updateOtpStatus = async (req, res) => {
  try {
    const { id } = req.params;
    const { party, status } = req.body; // party: 'seller' | 'buyer', status: 'Pending' | 'Verified' | 'Exempted'
    
    let transfer = null;
    if (id.match(/^[0-9a-fA-F]{24}$/)) {
      transfer = await OwnershipTransfer.findById(id);
    }
    if (!transfer) {
      transfer = await OwnershipTransfer.findOne({ transferId: id });
    }
    if (!transfer) return res.status(404).json({ error: 'Ownership transfer record not found' });

    const newStatus = status || 'Verified';
    if (party === 'seller') {
      transfer.sellerOtpStatus = newStatus;
      transfer.sellerOtpDate = newStatus === 'Verified' ? new Date() : undefined;
    } else if (party === 'buyer') {
      transfer.buyerOtpStatus = newStatus;
      transfer.buyerOtpDate = newStatus === 'Verified' ? new Date() : undefined;
    } else {
      return res.status(400).json({ error: 'Valid party (seller or buyer) required' });
    }

    await transfer.save();
    res.json({
      success: true,
      message: `${party.toUpperCase()} Parivahan OTP marked as ${newStatus}`,
      data: transfer
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};
