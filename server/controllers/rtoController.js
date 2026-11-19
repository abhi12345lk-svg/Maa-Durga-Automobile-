const RtoRecord = require('../models/RtoRecord');
const Vehicle = require('../models/Vehicle');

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
      'amountPaidToAgent', 'govtFee', 'serviceStatus', 'status', 'challanNumber',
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
