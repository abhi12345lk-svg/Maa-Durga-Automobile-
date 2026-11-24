const RtoRecord = require('../models/RtoRecord');
const RtoAgentPayout = require('../models/RtoAgentPayout');
const Vehicle = require('../models/Vehicle');
const Payment = require('../models/Payment');
const { logActivity } = require('../services/activityLogger');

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
      .sort({ applicationDate: -1, createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(Number(limit));

    // Stats
    const pendingCount = await RtoRecord.countDocuments({ serviceStatus: { $in: ['Pending', 'In Process'] } });
    const challansCount = await RtoRecord.countDocuments({ serviceType: 'Challan', serviceStatus: 'Pending' });

    res.json({
      data: records,
      total,
      pendingCount,
      challansCount,
      page: Number(page),
      pages: Math.ceil(total / limit)
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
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
    res.status(500).json({ error: err.message });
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
      remarks: remarks || '',
      documents,
      linkedVehicleId: v?._id
    });

    res.status(201).json({
      success: true,
      data: newRecord
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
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

    const fields = [
      'serviceType', 'applicationDate', 'documentSubmissionDetails', 'agentName',
      'amountPaidToAgent', 'govtFee', 'serviceStatus', 'status', 'challanPaidBy', 'challanNumber',
      'applicationNumber', 'completionDate', 'remarks', 'documents'
    ];

    fields.forEach(f => {
      if (req.body[f] !== undefined) record[f] = req.body[f];
    });

    if (record.serviceStatus === 'Completed' && !record.completionDate) {
      record.completionDate = new Date();
    }

    record.totalCost = Number(record.amountPaidToAgent || 0) + Number(record.govtFee || 0);
    await record.save();
    res.json(record);
  } catch (err) {
    res.status(500).json({ error: err.message });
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

    await RtoRecord.findByIdAndDelete(record._id);
    res.json({ success: true, message: 'RTO record deleted' });
  } catch (err) {
    res.status(500).json({ error: err.message });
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
      .sort({ payoutDate: -1, createdAt: -1 })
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

    res.json({
      data: payouts,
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
    res.status(500).json({ error: err.message });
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
      serviceType = 'Ownership Transfer & RTO Works',
      receiptNo = '',
      notes = '',
      status = 'Completed'
    } = req.body;

    if (!agentName || !amountPaid) {
      return res.status(400).json({ error: 'Agent Name and Amount Paid are required' });
    }

    const count = await RtoAgentPayout.countDocuments();
    const payoutId = `MDA-AP-${(count + 1).toString().padStart(4, '0')}-${Date.now().toString().slice(-4)}`;

    // Clean vehicle registration numbers array
    const regList = Array.isArray(vehicleRegNos)
      ? vehicleRegNos.map(v => (typeof v === 'string' ? v.trim().toUpperCase() : '')).filter(Boolean)
      : (typeof vehicleRegNos === 'string' ? vehicleRegNos.split(',').map(s => s.trim().toUpperCase()).filter(Boolean) : []);

    const newPayout = await RtoAgentPayout.create({
      payoutId,
      agentName: agentName.trim(),
      agentPhone: agentPhone.trim(),
      payoutDate: new Date(payoutDate),
      amountPaid: Number(amountPaid),
      paymentMode,
      totalFiles: Number(totalFiles || regList.length || 1),
      vehicleRegNos: regList,
      serviceType,
      receiptNo: receiptNo.trim(),
      notes: notes.trim(),
      status,
      createdBy: req.user?.name || 'Admin'
    });

    // Record OUT transaction in Cashbook Payment model
    try {
      await Payment.create({
        paymentId: `MDA-PAY-${Date.now().toString().slice(-6)}`,
        receiptNo: receiptNo || `RCP-AP-${payoutId}`,
        direction: 'OUT',
        paymentType: 'RTO Agent Batch Payout',
        category: 'RTO_SERVICE',
        amount: Number(amountPaid),
        paymentMode: ['Cash', 'UPI', 'Bank', 'Cheque'].includes(paymentMode) ? paymentMode : 'Cash',
        partyName: agentName.trim(),
        partyType: 'Vendor',
        referenceId: payoutId,
        transactionRef: payoutId,
        paymentDate: new Date(payoutDate),
        status: 'Cleared',
        notes: `Batch RTO payment to agent ${agentName.trim()} for ${newPayout.totalFiles} files: ${regList.join(', ')}`,
        recordedBy: req.user?.name || 'Admin'
      });
    } catch (e) {
      console.warn('Could not post to Cashbook Payment (non-fatal):', e.message);
    }

    logActivity({
      action: 'PAYMENT',
      module: 'RTO',
      description: `Recorded RTO Agent Payout #${payoutId} of ₹${Number(amountPaid).toLocaleString('en-IN')} to agent "${agentName.trim()}" for ${newPayout.totalFiles} vehicle files (${regList.slice(0, 3).join(', ')}${regList.length > 3 ? '...' : ''}).`,
      entityId: payoutId,
      entityType: 'RtoAgentPayout',
      severity: 'INFO',
      metadata: { payoutId, agentName, amountPaid, totalFiles: newPayout.totalFiles, vehicleRegNos: regList },
      req
    });

    res.status(201).json({
      success: true,
      message: `RTO Agent payout of ₹${Number(amountPaid).toLocaleString('en-IN')} recorded successfully!`,
      data: newPayout
    });
  } catch (err) {
    console.error('createAgentPayout error:', err);
    res.status(500).json({ error: err.message });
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

    await RtoAgentPayout.deleteOne({ _id: payout._id });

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
    res.status(500).json({ error: err.message });
  }
};
