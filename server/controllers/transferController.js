const OwnershipTransfer = require('../models/OwnershipTransfer');
const Vehicle = require('../models/Vehicle');
const { syncVehicleRtoCost } = require('../services/rtoCostService');
const { pucFileBlock } = require('../services/pucService');

const generateTransferId = async () => {
  const count = await OwnershipTransfer.countDocuments();
  const rand = Math.floor(1000 + Math.random() * 9000);
  return `MDA-TRF-${(count + 1).toString().padStart(4, '0')}-${rand}`;
};

const OTP_CODE = /^\d{4,8}$/;
const partyReady = (status) => status === 'Verified' || status === 'Exempted';

const cleanOtp = (value) => String(value || '').replace(/\D/g, '').slice(0, 8);

// A typed code verifies that party. An empty code cannot stay Verified.
const applyPartyOtp = (record, party, code, requestedStatus) => {
  const otpKey = party === 'seller' ? 'sellerOtp' : 'buyerOtp';
  const statusKey = party === 'seller' ? 'sellerOtpStatus' : 'buyerOtpStatus';
  const dateKey = party === 'seller' ? 'sellerOtpDate' : 'buyerOtpDate';
  const otp = cleanOtp(code);
  const status = requestedStatus || record[statusKey] || 'Pending';

  if (status === 'Exempted') {
    record[otpKey] = '';
    record[statusKey] = 'Exempted';
    record[dateKey] = undefined;
    return null;
  }

  if (status === 'Verified' && !OTP_CODE.test(otp)) {
    return `${party === 'seller' ? 'Seller' : 'Buyer'} OTP must be 4 to 8 digits.`;
  }

  if (!otp) {
    record[otpKey] = '';
    record[statusKey] = 'Pending';
    record[dateKey] = undefined;
    return null;
  }

  if (!OTP_CODE.test(otp)) {
    return `${party === 'seller' ? 'Seller' : 'Buyer'} OTP must be 4 to 8 digits.`;
  }

  record[otpKey] = otp;
  record[statusKey] = 'Verified';
  if (!record[dateKey]) record[dateKey] = new Date();
  return null;
};

const otpGateError = () => null;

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
      .sort({ createdAt: -1, _id: -1 })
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
      sellerOtp = '',
      buyerOtp = '',
      sellerOtpStatus = 'Pending',
      buyerOtpStatus = 'Pending',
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

    const otpDraft = {
      sellerOtp: '',
      buyerOtp: '',
      sellerOtpStatus: 'Pending',
      buyerOtpStatus: 'Pending',
      transferStatus,
      status: transferStatus
    };
    const sellerErr = applyPartyOtp(otpDraft, 'seller', sellerOtp, sellerOtpStatus);
    const buyerErr = applyPartyOtp(otpDraft, 'buyer', buyerOtp, buyerOtpStatus);
    const gateErr = sellerErr || buyerErr || otpGateError(otpDraft);
    const pucErr = gateErr || await pucFileBlock(regNo, transferStatus);
    if (pucErr) return res.status(400).json({ error: pucErr });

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
      sellerOtp: otpDraft.sellerOtp,
      buyerOtp: otpDraft.buyerOtp,
      sellerOtpStatus: otpDraft.sellerOtpStatus,
      buyerOtpStatus: otpDraft.buyerOtpStatus,
      sellerOtpDate: otpDraft.sellerOtpDate,
      buyerOtpDate: otpDraft.buyerOtpDate,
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

    await syncVehicleRtoCost(regNo);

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
      'sellerOtp', 'buyerOtp', 'sellerOtpStatus', 'buyerOtpStatus', 'sellerOtpDate', 'buyerOtpDate',
      'agentName', 'agentFee', 'rtoGovtFee', 'remarks', 'documents'
    ];

    fields.forEach(f => {
      if (req.body[f] !== undefined) transfer[f] = req.body[f];
    });

    const sellerErr = applyPartyOtp(
      transfer,
      'seller',
      req.body.sellerOtp !== undefined ? req.body.sellerOtp : transfer.sellerOtp,
      req.body.sellerOtpStatus || transfer.sellerOtpStatus
    );
    const buyerErr = applyPartyOtp(
      transfer,
      'buyer',
      req.body.buyerOtp !== undefined ? req.body.buyerOtp : transfer.buyerOtp,
      req.body.buyerOtpStatus || transfer.buyerOtpStatus
    );
    const gateErr = sellerErr || buyerErr || otpGateError(transfer);
    const pucErr = gateErr || await pucFileBlock(transfer.registrationNumber, transfer.transferStatus);
    if (pucErr) return res.status(400).json({ error: pucErr });

    if (transfer.transferStatus === 'Completed' && !transfer.completedDate) {
      transfer.completedDate = new Date();
    }
    transfer.status = transfer.transferStatus || transfer.status;

    if ((transfer.transferStatus || transfer.status) === 'Completed' && transfer.registrationNumber) {
      const VehicleDocument = require('../models/VehicleDocument');
      const VehiclePurchase = require('../models/VehiclePurchase');
      const [docCount, purDoc] = await Promise.all([
        VehicleDocument.countDocuments({
          $or: [
            { registrationNumber: transfer.registrationNumber },
            ...(transfer.linkedVehicleId ? [{ vehicleId: transfer.linkedVehicleId }, { vehicle_id: transfer.linkedVehicleId }] : [])
          ]
        }),
        VehiclePurchase.findOne({ registrationNumber: transfer.registrationNumber })
      ]);
      const hasPurchaseDocs = Boolean(
        purDoc && (
          purDoc.rcPhotoUrl ||
          purDoc.rcPhoto ||
          (Array.isArray(purDoc.documentsReceived) && purDoc.documentsReceived.length > 0) ||
          (Array.isArray(purDoc.vehicleImages) && purDoc.vehicleImages.length > 0) ||
          (Array.isArray(purDoc.paperFiles) && purDoc.paperFiles.length > 0) ||
          (Array.isArray(purDoc.documents) && purDoc.documents.length > 0)
        )
      );
      if (docCount === 0 && !hasPurchaseDocs) {
        return res.status(400).json({
          error: 'Upload original vehicle documents (RC / Form 29-30 / Insurance / Aadhaar) in Vehicle Purchases or Vehicle Documents before marking Ownership Transfer Completed.'
        });
      }
      const RtoRecord = require('../models/RtoRecord');
      const taxDone = await RtoRecord.findOne({
        registrationNumber: transfer.registrationNumber,
        serviceType: { $in: ['Tax / Road Tax', 'Tax'] },
        $or: [{ serviceStatus: 'Completed' }, { status: 'Completed' }]
      });
      if (!taxDone) {
        return res.status(400).json({
          error: 'Complete Road Tax (Tax / Road Tax) in RTO Management before marking Ownership Transfer Completed.'
        });
      }
    }

    await transfer.save();
    // Auto-sync Ownership Transfer status into RTO Management
    try {
      const RtoRecord = require('../models/RtoRecord');
      const nextSt = transfer.transferStatus || transfer.status;
      if (transfer.registrationNumber && nextSt) {
        await RtoRecord.updateMany(
          { registrationNumber: transfer.registrationNumber, serviceType: { $in: ['Ownership Transfer', 'Seller to Transfer'] } },
          { $set: { serviceStatus: nextSt, status: nextSt } }
        );
      }
    } catch (_) {}
    await syncVehicleRtoCost(transfer.registrationNumber);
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

    const regNo = transfer.registrationNumber;
    await OwnershipTransfer.findByIdAndDelete(transfer._id);
    await syncVehicleRtoCost(regNo);
    res.json({ success: true, message: 'Transfer record deleted' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

// @desc Quick update Seller or Buyer Parivahan OTP status
exports.updateOtpStatus = async (req, res) => {
  try {
    const { id } = req.params;
    const { party, status, otp } = req.body; // party: 'seller' | 'buyer'
    
    let transfer = null;
    if (id.match(/^[0-9a-fA-F]{24}$/)) {
      transfer = await OwnershipTransfer.findById(id);
    }
    if (!transfer) {
      transfer = await OwnershipTransfer.findOne({ transferId: id });
    }
    if (!transfer) return res.status(404).json({ error: 'Ownership transfer record not found' });

    if (party !== 'seller' && party !== 'buyer') {
      return res.status(400).json({ error: 'Valid party (seller or buyer) required' });
    }

    const code = otp !== undefined ? otp : (party === 'seller' ? transfer.sellerOtp : transfer.buyerOtp);
    const otpErr = applyPartyOtp(transfer, party, code, status || 'Verified');
    if (otpErr) return res.status(400).json({ error: otpErr });

    const gateErr = otpGateError(transfer);
    if (gateErr) return res.status(400).json({ error: gateErr });

    if ((transfer.transferStatus || transfer.status) === 'Completed' && transfer.registrationNumber) {
      const VehicleDocument = require('../models/VehicleDocument');
      const VehiclePurchase = require('../models/VehiclePurchase');
      const [docCount, purDoc] = await Promise.all([
        VehicleDocument.countDocuments({
          $or: [
            { registrationNumber: transfer.registrationNumber },
            ...(transfer.linkedVehicleId ? [{ vehicleId: transfer.linkedVehicleId }, { vehicle_id: transfer.linkedVehicleId }] : [])
          ]
        }),
        VehiclePurchase.findOne({ registrationNumber: transfer.registrationNumber })
      ]);
      const hasPurchaseDocs = Boolean(
        purDoc && (
          purDoc.rcPhotoUrl ||
          purDoc.rcPhoto ||
          (Array.isArray(purDoc.documentsReceived) && purDoc.documentsReceived.length > 0) ||
          (Array.isArray(purDoc.vehicleImages) && purDoc.vehicleImages.length > 0) ||
          (Array.isArray(purDoc.paperFiles) && purDoc.paperFiles.length > 0) ||
          (Array.isArray(purDoc.documents) && purDoc.documents.length > 0)
        )
      );
      if (docCount === 0 && !hasPurchaseDocs) {
        return res.status(400).json({
          error: 'Upload original vehicle documents (RC / Form 29-30 / Insurance / Aadhaar) in Vehicle Purchases or Vehicle Documents before marking Ownership Transfer Completed.'
        });
      }
      const RtoRecord = require('../models/RtoRecord');
      const taxDone = await RtoRecord.findOne({
        registrationNumber: transfer.registrationNumber,
        serviceType: { $in: ['Tax / Road Tax', 'Tax'] },
        $or: [{ serviceStatus: 'Completed' }, { status: 'Completed' }]
      });
      if (!taxDone) {
        return res.status(400).json({
          error: 'Complete Road Tax (Tax / Road Tax) in RTO Management before marking Ownership Transfer Completed.'
        });
      }
    }

    await transfer.save();
    res.json({
      success: true,
      message: `${party.toUpperCase()} Parivahan OTP marked as ${party === 'seller' ? transfer.sellerOtpStatus : transfer.buyerOtpStatus}`,
      data: transfer
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};
