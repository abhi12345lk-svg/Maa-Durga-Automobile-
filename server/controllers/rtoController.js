const RtoRecord = require('../models/RtoRecord');
const OwnershipTransfer = require('../models/OwnershipTransfer');
const RtoAgentPayout = require('../models/RtoAgentPayout');
const Vehicle = require('../models/Vehicle');
const Payment = require('../models/Payment');
const { logActivity } = require('../services/activityLogger');
const { sumRtoSpend, syncMany } = require('../services/rtoCostService');
const { stampCertificate, pucCertificateError, pucFileBlock, certificatesFor } = require('../services/pucService');
const { clearHpOnCompletedDrc } = require('../services/hpClearService');
const {
  PAYMENT_STATUSES,
  normalizeBreakdowns,
  findDuplicatePayments,
  duplicateMessage,
  writePayoutServiceRecords,
  removePayoutRecords,
  buildVehicleRegister,
  buildAgentStatement,
  buildColourBoard
} = require('../services/rtoPaymentSync');

const syncPayoutCashbook = async (payout, regList = []) => {
  const plates = (regList.length ? regList : (payout.vehicleRegNos || [])).filter(Boolean);
  const payload = {
    direction: 'OUT',
    paymentType: 'RTO Agent Payment',
    category: 'RTO_AGENT_FEE',
    amount: Number(payout.amountPaid),
    paymentMode: payout.paymentMode || 'Cash',
    partyName: payout.agentName,
    partyType: 'Agent',
    referenceId: payout.payoutId,
    transactionRef: payout.payoutId,
    paymentDate: payout.payoutDate || new Date(),
    status: 'Cleared',
    receiptNo: payout.receiptNo || `RCP-AP-${payout.payoutId}`,
    notes: `Paid ₹${Number(payout.amountPaid).toLocaleString('en-IN')} to Agent ${payout.agentName}. ${plates.length} vehicle(s): ${plates.join(', ')}`,
    recordedBy: payout.createdBy || 'Admin'
  };
  const existing = await Payment.findOne({ referenceId: payout.payoutId, direction: 'OUT' });
  if (existing) {
    Object.assign(existing, payload);
    return existing.save();
  }
  return Payment.create({
    paymentId: `MDA-PAY-${Date.now().toString().slice(-6)}`,
    ...payload
  });
};

const generateRtoId = async () => {
  const count = await RtoRecord.countDocuments();
  const rand = Math.floor(1000 + Math.random() * 9000);
  return `MDA-RTO-${(count + 1).toString().padStart(4, '0')}-${rand}`;
};

// @desc Get all RTO records with service type & status filters
exports.getRtoRecords = async (req, res) => {
  try {
    const { serviceType, status, search, vehicleId, page = 1, limit = 100 } = req.query;
    const filter = {};

    if (serviceType) filter.serviceType = serviceType;
    if (status) filter.serviceStatus = status;
    if (vehicleId) filter.vehicleId = vehicleId;

    if (search) {
      const q = search.trim();
      filter.$or = [
        { rtoRecordId: new RegExp(q, 'i') },
        { registrationNumber: new RegExp(q, 'i') },
        { challanNumber: new RegExp(q, 'i') },
        { applicationNumber: new RegExp(q, 'i') },
        { agentName: new RegExp(q, 'i') }
      ];
    }

    const total = await RtoRecord.countDocuments(filter);
    const records = await RtoRecord.find(filter)
      .sort({ createdAt: -1, _id: -1 })
      .skip((page - 1) * limit)
      .limit(Number(limit));

    const carTotals = await syncMany(records.map((record) => record.registrationNumber));
    const pucByReg = await certificatesFor(records.map((record) => record.registrationNumber));
    const withCarCost = records.map((record) => {
      const row = record.toObject();
      row.carRtoCost = carTotals[row.registrationNumber] || 0;
      row.puc = pucByReg[row.registrationNumber] || { state: 'missing' };
      return row;
    });

    // Stats
    const pendingCount = await RtoRecord.countDocuments({ serviceStatus: { $in: ['Pending', 'In Process'] } });
    const challansCount = await RtoRecord.countDocuments({ serviceType: 'Challan', serviceStatus: 'Pending' });

    res.json({
      data: withCarCost,
      total,
      pendingCount,
      challansCount,
      page: Number(page),
      pages: Math.ceil(total / limit)
    });
  } catch (err) {
    res.status(err.status || 500).json({ error: err.message });
  }
};

// @desc Get single RTO record
exports.getRtoRecordById = async (req, res) => {
  try {
    const { id } = req.params;
    let record = null;
    if (id.match(/^[0-9a-fA-F]{24}$/)) record = await RtoRecord.findById(id);
    if (!record) record = await RtoRecord.findOne({ rtoRecordId: id });
    if (!record) return res.status(404).json({ error: 'RTO record not found' });
    res.json(record);
  } catch (err) {
    res.status(err.status || 500).json({ error: err.message });
  }
};

// @desc Create new RTO service record
exports.createRtoRecord = async (req, res) => {
  try {
    const {
      registrationNumber,
      vehicleId,
      vehicleName,
      serviceType,
      applicationDate,
      documentSubmissionDetails = 'Submitted to RTO Office Raipur (CG-04)',
      agentName = 'Raipur RTO Associate',
      amountPaidToAgent = 0,
      govtFee = 0,
      serviceStatus = 'Pending',
      challanPaidBy = 'Business',
      challanNumber = '',
      applicationNumber = '',
      remarks = '',
      documents = []
    } = req.body;

    const regNo = (registrationNumber || '').trim().toUpperCase();
    if (!regNo || !serviceType) {
      return res.status(400).json({ error: 'Registration Number and Service Type are required' });
    }

    const paymentAmount = Number(amountPaidToAgent || 0);
    const paymentStatus = PAYMENT_STATUSES.includes(req.body.paymentStatus) ? req.body.paymentStatus : 'Pending';
    if (!req.body.confirmDuplicate && paymentAmount > 0 && paymentStatus === 'Paid') {
      const hits = await findDuplicatePayments([{
        registrationNumber: regNo,
        serviceType,
        amount: paymentAmount
      }], req.body.dealerPaidAgentOn || applicationDate || new Date());
      if (hits.length) {
        return res.status(409).json({ error: duplicateMessage(hits), code: 'DUPLICATE_RTO_PAYMENT', duplicates: hits });
      }
    }

    // Link vehicle if exists
    let v = await Vehicle.findOne({
      $or: [
        { registrationNumber: regNo },
        { vehicleId: vehicleId }
      ]
    });

    const rtoRecordId = await generateRtoId();
    const newRecord = await RtoRecord.create({
      rtoRecordId,
      vehicleId: v?.vehicleId || vehicleId || '',
      vehicleName: v ? `${v.make} ${v.model}` : (vehicleName || ''),
      registrationNumber: regNo,
      serviceType,
      applicationDate: applicationDate ? new Date(applicationDate) : new Date(),
      documentSubmissionDetails,
      agentName: (agentName || '').trim(),
      amountPaidToAgent: Number(amountPaidToAgent || 0),
      govtFee: Number(govtFee || 0),
      totalCost: Number(amountPaidToAgent || 0) + Number(govtFee || 0),
      serviceStatus,
      status: serviceStatus,
      challanPaidBy: challanPaidBy || 'Business',
      challanNumber: (challanNumber || '').trim(),
      applicationNumber: (applicationNumber || '').trim(),
      pucCertificateNo: String(req.body.pucCertificateNo || '').trim(),
      pucIssueDate: req.body.pucIssueDate || undefined,
      remarks: remarks || '',
      documents,
      linkedVehicleId: v?._id,
      paymentStatus: PAYMENT_STATUSES.includes(req.body.paymentStatus) ? req.body.paymentStatus : 'Pending',
      dealerPaidAgentOn: req.body.dealerPaidAgentOn || undefined,
      agentPaidRtoOn: req.body.agentPaidRtoOn || undefined,
      paymentMode: req.body.paymentMode || '',
      transactionRef: req.body.transactionRef || '',
      payoutId: ''
    });

    stampCertificate(newRecord, req.body);
    const pucErr = pucCertificateError(newRecord) || await pucFileBlock(regNo, serviceStatus, serviceType);
    if (pucErr) {
      await RtoRecord.findByIdAndDelete(newRecord._id);
      return res.status(400).json({ error: pucErr });
    }
    if (newRecord.serviceStatus === 'Completed' && !newRecord.completionDate) {
      newRecord.completionDate = new Date();
    }
    await newRecord.save();

    const hpCleared = await clearHpOnCompletedDrc(newRecord);
    const spend = await sumRtoSpend(regNo);
    await syncMany([regNo]);
    const data = newRecord.toObject();
    data.carRtoCost = spend.total;
    data.hpCleared = hpCleared.length;

    res.status(201).json({
      success: true,
      data
    });
  } catch (err) {
    res.status(err.status || 500).json({ error: err.message });
  }
};

// @desc Update RTO record
exports.updateRtoRecord = async (req, res) => {
  try {
    const { id } = req.params;
    let record = null;
    if (id.match(/^[0-9a-fA-F]{24}$/)) record = await RtoRecord.findById(id);
    if (!record) record = await RtoRecord.findOne({ rtoRecordId: id });
    if (!record) return res.status(404).json({ error: 'RTO record not found' });

    const alreadyCompleted = record.serviceStatus === 'Completed' || record.status === 'Completed';
    const fields = [
      'serviceType', 'applicationDate', 'documentSubmissionDetails', 'agentName',
      'amountPaidToAgent', 'govtFee', 'serviceStatus', 'status', 'challanPaidBy', 'challanNumber',
      'applicationNumber', 'pucCertificateNo', 'pucIssueDate', 'completionDate', 'remarks', 'documents',
      'paymentStatus', 'dealerPaidAgentOn', 'agentPaidRtoOn', 'paymentMode', 'transactionRef'
    ];

    fields.forEach(f => {
      if (req.body[f] !== undefined) record[f] = req.body[f];
    });

    if (record.serviceStatus === 'Completed' && !record.completionDate) {
      record.completionDate = new Date();
    }

    stampCertificate(record, req.body);
    const pucErr = pucCertificateError(record) || await pucFileBlock(record.registrationNumber, record.serviceStatus, record.serviceType);
    if (pucErr) return res.status(400).json({ error: pucErr });

    record.totalCost = Number(record.amountPaidToAgent || 0) + Number(record.govtFee || 0);
    await record.save();
    const hpCleared = alreadyCompleted ? [] : await clearHpOnCompletedDrc(record);
    const spend = await sumRtoSpend(record.registrationNumber);
    await syncMany([record.registrationNumber]);
    const saved = record.toObject();
    saved.carRtoCost = spend.total;
    saved.hpCleared = hpCleared.length;
    res.json(saved);
  } catch (err) {
    res.status(err.status || 500).json({ error: err.message });
  }
};

// @desc Delete RTO record
exports.deleteRtoRecord = async (req, res) => {
  try {
    const { id } = req.params;
    let record = null;
    if (id.match(/^[0-9a-fA-F]{24}$/)) record = await RtoRecord.findById(id);
    if (!record) record = await RtoRecord.findOne({ rtoRecordId: id });
    if (!record) return res.status(404).json({ error: 'RTO record not found' });

    const regNo = record.registrationNumber;
    await RtoRecord.findByIdAndDelete(record._id);
    await syncMany([regNo]);
    res.json({ success: true, message: 'RTO record deleted' });
  } catch (err) {
    res.status(err.status || 500).json({ error: err.message });
  }
};

// ==========================================
// RTO AGENT PAYOUT DIARY CONTROLLERS
// ==========================================

// @desc Get all RTO agent payouts with summary totals
exports.getAgentPayouts = async (req, res) => {
  try {
    const { agentName, status, search, fromDate, toDate, page = 1, limit = 100 } = req.query;
    const filter = {};

    if (agentName && agentName !== 'ALL') filter.agentName = agentName;
    if (status && status !== 'ALL') filter.status = status;

    if (fromDate || toDate) {
      filter.payoutDate = {};
      if (fromDate) filter.payoutDate.$gte = new Date(fromDate);
      if (toDate) {
        const end = new Date(toDate);
        end.setHours(23, 59, 59, 999);
        filter.payoutDate.$lte = end;
      }
    }

    if (search) {
      const q = search.trim();
      filter.$or = [
        { payoutId: new RegExp(q, 'i') },
        { agentName: new RegExp(q, 'i') },
        { receiptNo: new RegExp(q, 'i') },
        { vehicleRegNos: new RegExp(q, 'i') },
        { notes: new RegExp(q, 'i') }
      ];
    }

    const total = await RtoAgentPayout.countDocuments(filter);
    const payouts = await RtoAgentPayout.find(filter)
      .sort({ createdAt: -1, _id: -1 })
      .skip((page - 1) * limit)
      .limit(Number(limit));

    // Summary calculations across all payouts
    const allPayouts = await RtoAgentPayout.find();
    let totalAmountPaid = 0;
    let totalFilesCount = 0;
    const agentBreakdown = {};

    allPayouts.forEach(p => {
      const amt = Number(p.amountPaid || 0);
      const files = Number(p.totalFiles || 1);
      totalAmountPaid += amt;
      totalFilesCount += files;

      if (!agentBreakdown[p.agentName]) {
        agentBreakdown[p.agentName] = { agentName: p.agentName, totalPaid: 0, filesCount: 0, payoutsCount: 0 };
      }
      agentBreakdown[p.agentName].totalPaid += amt;
      agentBreakdown[p.agentName].filesCount += files;
      agentBreakdown[p.agentName].payoutsCount += 1;
    });

    const payoutRegs = payouts.flatMap((payout) => (payout.vehicleBreakdowns || []).map((line) => line.registrationNumber));
    const carTotals = await syncMany(payoutRegs);
    const withCarCost = payouts.map((payout) => {
      const row = payout.toObject();
      row.vehicleBreakdowns = (row.vehicleBreakdowns || []).map((line) => ({
        ...line,
        carRtoCost: carTotals[String(line.registrationNumber || '').trim().toUpperCase()] || 0
      }));
      return row;
    });

    res.json({
      data: withCarCost,
      total,
      summary: {
        totalPayoutsCount: allPayouts.length,
        totalAmountPaid,
        totalFilesCount,
        agentBreakdown: Object.values(agentBreakdown)
      },
      page: Number(page),
      pages: Math.ceil(total / limit)
    });
  } catch (err) {
    console.error('getAgentPayouts error:', err);
    res.status(err.status || 500).json({ error: err.message });
  }
};

// @desc One colour row per vehicle: HP termination and ownership, side by side
exports.getColourBoard = async (req, res) => {
  try {
    const [vehicles, hpRecords, transfers, ownershipFiles] = await Promise.all([
      Vehicle.find().select('registrationNumber registration_no make model vehicleName status lifecycle_stage'),
      RtoRecord.find({ serviceType: 'HP Termination' }).select('registrationNumber vehicleName serviceStatus status'),
      OwnershipTransfer.find().select('registrationNumber vehicleName transferStatus status currentOwner newOwner'),
      RtoRecord.find({ serviceType: 'Ownership Transfer' }).select('registrationNumber vehicleName serviceStatus status')
    ]);
    res.json(buildColourBoard({ vehicles, hpRecords, transfers, ownershipFiles }));
  } catch (err) {
    res.status(err.status || 500).json({ error: err.message });
  }
};

// @desc What was given to each agent, what reached the RTO, and what is still with the agent
exports.getAgentStatement = async (req, res) => {
  try {
    const { agentName, fromDate, toDate } = req.query;
    const filter = {};
    if (agentName && agentName !== 'ALL') filter.agentName = agentName;
    if (fromDate || toDate) {
      filter.payoutDate = {};
      if (fromDate) filter.payoutDate.$gte = new Date(fromDate);
      if (toDate) {
        const end = new Date(toDate);
        end.setHours(23, 59, 59, 999);
        filter.payoutDate.$lte = end;
      }
    }
    const payouts = await RtoAgentPayout.find(filter).sort({ payoutDate: -1 });
    const payoutIds = payouts.map((payout) => payout.payoutId).filter(Boolean);
    const records = payoutIds.length
      ? await RtoRecord.find({ payoutId: { $in: payoutIds } })
      : [];
    res.json(buildAgentStatement(payouts, records));
  } catch (err) {
    res.status(err.status || 500).json({ error: err.message });
  }
};

// @desc Vehicle-number payment register: each RTO service and the agent payment behind it
exports.getRtoByVehicle = async (req, res) => {
  try {
    const reg = String(req.query.registrationNumber || '').trim().toUpperCase();
    if (!reg) return res.status(400).json({ error: 'Vehicle number is required' });

    const [records, payouts, transfers] = await Promise.all([
      RtoRecord.find({ registrationNumber: reg }).sort({ dealerPaidAgentOn: -1, createdAt: -1 }),
      RtoAgentPayout.find({
        $or: [
          { vehicleRegNos: reg },
          { 'vehicleBreakdowns.registrationNumber': reg }
        ]
      }).sort({ payoutDate: -1 }),
      OwnershipTransfer.find({ registrationNumber: reg }).sort({ rtoSubmissionDate: -1, createdAt: -1 })
    ]);

    res.json(buildVehicleRegister(reg, records, payouts, transfers));
  } catch (err) {
    res.status(err.status || 500).json({ error: err.message });
  }
};

// @desc Record batch payment to RTO Agent
exports.createAgentPayout = async (req, res) => {
  try {
    const {
      agentName,
      agentPhone = '',
      payoutDate = new Date(),
      amountPaid,
      paymentMode = 'Cash',
      totalFiles = 1,
      vehicleRegNos = [],
      vehicleBreakdowns = [],
      serviceType = 'Ownership Transfer & RTO Works',
      receiptNo = '',
      notes = '',
      status = 'Completed'
    } = req.body;

    const cleanBreakdowns = normalizeBreakdowns(vehicleBreakdowns);
    const breakdownTotal = cleanBreakdowns.reduce((sum, b) => sum + b.total, 0);
    const finalAmount = (amountPaid !== undefined && amountPaid !== null && Number(amountPaid) > 0)
      ? Number(amountPaid)
      : breakdownTotal;

    if (!agentName || finalAmount <= 0) {
      return res.status(400).json({ error: 'Agent Name and valid Amount Paid (or vehicle breakdown) are required' });
    }

    if (!req.body.confirmDuplicate) {
      const hits = await findDuplicatePayments(cleanBreakdowns, payoutDate);
      if (hits.length) {
        return res.status(409).json({
          error: duplicateMessage(hits),
          code: 'DUPLICATE_RTO_PAYMENT',
          duplicates: hits
        });
      }
    }

    const count = await RtoAgentPayout.countDocuments();
    const payoutId = `MDA-AP-${(count + 1).toString().padStart(4, '0')}-${Date.now().toString().slice(-4)}`;

    // Clean & deduplicate vehicle registration numbers array
    const rawRegList = Array.isArray(vehicleRegNos)
      ? vehicleRegNos.map(v => (typeof v === 'string' ? v.trim().toUpperCase() : '')).filter(Boolean)
      : (typeof vehicleRegNos === 'string' ? vehicleRegNos.split(',').map(s => s.trim().toUpperCase()).filter(Boolean) : []);
    const regList = Array.from(new Set([...rawRegList, ...cleanBreakdowns.map(b => b.registrationNumber)]));

    const newPayout = await RtoAgentPayout.create({
      payoutId,
      agentName: agentName.trim(),
      agentPhone: agentPhone.trim(),
      payoutDate: new Date(payoutDate),
      amountPaid: finalAmount,
      paymentMode,
      totalFiles: Number(totalFiles || regList.length || 1),
      vehicleRegNos: regList,
      vehicleBreakdowns: cleanBreakdowns,
      breakdownTotal,
      serviceType,
      receiptNo: receiptNo.trim(),
      notes: notes.trim(),
      status,
      createdBy: req.user?.name || 'Admin'
    });

    await writePayoutServiceRecords(newPayout, cleanBreakdowns);
    if (!cleanBreakdowns.some((line) => line.serviceType)) await syncMany(regList);

    await syncPayoutCashbook(newPayout, regList);

    logActivity({
      action: 'PAYMENT',
      module: 'RTO',
      description: `Recorded RTO Agent Payout #${payoutId} of ₹${finalAmount.toLocaleString('en-IN')} to agent "${agentName.trim()}" for ${newPayout.totalFiles} vehicle files (${regList.slice(0, 3).join(', ')}${regList.length > 3 ? '...' : ''}).`,
      entityId: payoutId,
      entityType: 'RtoAgentPayout',
      severity: 'INFO',
      metadata: { payoutId, agentName, amountPaid: finalAmount, totalFiles: newPayout.totalFiles, vehicleRegNos: regList },
      req
    });

    res.status(201).json({
      success: true,
      message: `RTO Agent payout of ₹${finalAmount.toLocaleString('en-IN')} recorded successfully!`,
      data: newPayout
    });
  } catch (err) {
    console.error('createAgentPayout error:', err);
    res.status(err.status || 500).json({ error: err.message });
  }
};

// @desc Update RTO Agent batch payout & per-vehicle breakdown
exports.updateAgentPayout = async (req, res) => {
  try {
    const { id } = req.params;
    let payout = null;
    if (id.match(/^[0-9a-fA-F]{24}$/)) payout = await RtoAgentPayout.findById(id);
    if (!payout) payout = await RtoAgentPayout.findOne({ payoutId: id });
    if (!payout) return res.status(404).json({ error: 'Payout record not found' });

    const previousRegs = [
      ...(payout.vehicleRegNos || []),
      ...(payout.vehicleBreakdowns || []).map((line) => line.registrationNumber)
    ];

    if (req.body.agentName !== undefined) payout.agentName = req.body.agentName.trim();
    if (req.body.agentPhone !== undefined) payout.agentPhone = req.body.agentPhone.trim();
    if (req.body.paymentMode !== undefined) payout.paymentMode = req.body.paymentMode;
    if (req.body.serviceType !== undefined) payout.serviceType = req.body.serviceType;
    if (req.body.receiptNo !== undefined) payout.receiptNo = req.body.receiptNo.trim();
    if (req.body.notes !== undefined) payout.notes = req.body.notes.trim();
    if (req.body.status !== undefined) payout.status = req.body.status;
    if (req.body.payoutDate !== undefined) payout.payoutDate = new Date(req.body.payoutDate);

    if (Array.isArray(req.body.vehicleBreakdowns)) {
      const cleanBreakdowns = normalizeBreakdowns(req.body.vehicleBreakdowns);
      if (!req.body.confirmDuplicate) {
        const hits = await findDuplicatePayments(cleanBreakdowns, req.body.payoutDate || payout.payoutDate, payout.payoutId);
        if (hits.length) {
          return res.status(409).json({
            error: duplicateMessage(hits),
            code: 'DUPLICATE_RTO_PAYMENT',
            duplicates: hits
          });
        }
      }
      const breakdownTotal = cleanBreakdowns.reduce((sum, b) => sum + b.total, 0);
      payout.vehicleBreakdowns = cleanBreakdowns;
      payout.breakdownTotal = breakdownTotal;
      if (cleanBreakdowns.length > 0) {
        payout.vehicleRegNos = Array.from(new Set(cleanBreakdowns.map(b => b.registrationNumber)));
        payout.totalFiles = Math.max(1, payout.vehicleRegNos.length);
      }
      if (req.body.amountPaid !== undefined) {
        payout.amountPaid = Number(req.body.amountPaid);
      } else if (breakdownTotal > 0) {
        payout.amountPaid = breakdownTotal;
      }
    } else if (req.body.amountPaid !== undefined) {
      payout.amountPaid = Number(req.body.amountPaid);
    }

    await payout.save();
    if (Array.isArray(req.body.vehicleBreakdowns)) {
      await writePayoutServiceRecords(payout, payout.vehicleBreakdowns);
    }
    await syncMany([
      ...previousRegs,
      ...(payout.vehicleRegNos || []),
      ...(payout.vehicleBreakdowns || []).map((line) => line.registrationNumber)
    ]);
    await syncPayoutCashbook(payout);
    res.json({ success: true, data: payout });
  } catch (err) {
    console.error('updateAgentPayout error:', err);
    res.status(err.status || 500).json({ error: err.message });
  }
};

// @desc Delete an RTO Agent payout
exports.deleteAgentPayout = async (req, res) => {
  try {
    const { id } = req.params;
    let payout = null;
    if (id.match(/^[0-9a-fA-F]{24}$/)) payout = await RtoAgentPayout.findById(id);
    if (!payout) payout = await RtoAgentPayout.findOne({ payoutId: id });

    if (!payout) return res.status(404).json({ error: 'Payout record not found' });

    const payoutRegs = [
      ...(payout.vehicleRegNos || []),
      ...(payout.vehicleBreakdowns || []).map((line) => line.registrationNumber)
    ];
    await RtoAgentPayout.deleteOne({ _id: payout._id });
    await Payment.deleteMany({ referenceId: payout.payoutId, direction: 'OUT', category: 'RTO_AGENT_FEE' });
    await removePayoutRecords(payout.payoutId);
    await syncMany(payoutRegs);

    logActivity({
      action: 'DELETE',
      module: 'RTO',
      description: `Deleted RTO Agent Payout record #${payout.payoutId} (Agent: ${payout.agentName}, Amount: ₹${payout.amountPaid}).`,
      entityId: payout.payoutId,
      entityType: 'RtoAgentPayout',
      severity: 'WARNING',
      req
    });

    res.json({ success: true, message: 'Agent payout record deleted successfully' });
  } catch (err) {
    res.status(err.status || 500).json({ error: err.message });
  }
};
