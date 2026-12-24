const RtoRecord = require('../models/RtoRecord');
const Vehicle = require('../models/Vehicle');
const { syncMany } = require('./rtoCostService');

const PAYMENT_STATUSES = ['Paid', 'Pending', 'In Process', 'Rejected', 'Refunded'];

const cleanReg = (value) => String(value || '').trim().toUpperCase();

const dayBounds = (value) => {
  if (!value) return null;
  const raw = String(value);
  const match = raw.match(/^(\d{4})-(\d{2})-(\d{2})/);
  const date = match
    ? new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])))
    : new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  const start = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
  const end = new Date(start);
  end.setUTCHours(23, 59, 59, 999);
  return { start, end };
};

const nextRtoId = async () => {
  const count = await RtoRecord.countDocuments();
  const rand = Math.floor(1000 + Math.random() * 9000);
  return `MDA-RTO-${(count + 1).toString().padStart(4, '0')}-${rand}`;
};

// One row per plate + service. Older PUC/Tax/Other rows stay as a single legacy line.
const normalizeBreakdowns = (vehicleBreakdowns = []) => {
  if (!Array.isArray(vehicleBreakdowns)) return [];
  const seen = new Set();
  const list = [];
  for (const item of vehicleBreakdowns) {
    const reg = cleanReg(item?.registrationNumber);
    if (!reg) continue;
    const serviceType = String(item?.serviceType || '').trim();
    if (serviceType) {
      const key = `${reg}|${serviceType}`;
      if (seen.has(key)) continue;
      seen.add(key);
      const amount = Math.max(0, Number(item.amount || 0));
      const photo = String(item.challanPhoto || '');
      if (photo.length > 900000) {
        const error = new Error(`Receipt photo for ${reg} is too large. Use a photo under 700 KB.`);
        error.status = 400;
        throw error;
      }
      list.push({
        registrationNumber: reg,
        serviceType,
        amount,
        pucFee: 0,
        taxFee: 0,
        otherFee: 0,
        total: amount,
        agentPaidRtoOn: item.agentPaidRtoOn || null,
        challanNumber: String(item.challanNumber || '').trim(),
        challanPhoto: photo
      });
      continue;
    }
    const key = `${reg}|legacy`;
    if (seen.has(key)) continue;
    seen.add(key);
    const pucFee = Math.max(0, Number(item.pucFee || 0));
    const taxFee = Math.max(0, Number(item.taxFee || 0));
    const otherFee = Math.max(0, Number(item.otherFee || 0));
    list.push({
      registrationNumber: reg,
      serviceType: '',
      amount: pucFee + taxFee + otherFee,
      pucFee,
      taxFee,
      otherFee,
      total: pucFee + taxFee + otherFee,
      agentPaidRtoOn: null,
      challanNumber: '',
      challanPhoto: ''
    });
  }
  return list;
};

const findDuplicatePayments = async (lines, payoutDate, excludePayoutId = '') => {
  const bounds = dayBounds(payoutDate);
  if (!bounds) return [];
  const named = (lines || []).filter((line) => line.serviceType && Number(line.amount) > 0);
  const hits = [];
  for (const line of named) {
    const filter = {
      registrationNumber: line.registrationNumber,
      serviceType: line.serviceType,
      amountPaidToAgent: line.amount,
      dealerPaidAgentOn: { $gte: bounds.start, $lte: bounds.end },
      paymentStatus: { $nin: ['Rejected', 'Refunded'] }
    };
    if (excludePayoutId) filter.payoutId = { $ne: excludePayoutId };
    const existing = await RtoRecord.findOne(filter).select('registrationNumber serviceType amountPaidToAgent dealerPaidAgentOn rtoRecordId');
    if (existing) hits.push(existing);
  }
  return hits;
};

const duplicateMessage = (hits) => {
  const lines = hits.slice(0, 5).map((hit) => {
    const when = hit.dealerPaidAgentOn ? new Date(hit.dealerPaidAgentOn).toLocaleDateString('en-IN') : '';
    return `${hit.registrationNumber} ${hit.serviceType} ₹${Number(hit.amountPaidToAgent || 0).toLocaleString('en-IN')}${when ? ` on ${when}` : ''}`;
  });
  return `Same payment is already saved: ${lines.join('; ')}. Save again only if this is a second payment.`;
};

const writePayoutServiceRecords = async (payout, lines) => {
  const named = (lines || []).filter((line) => line.serviceType);
  const previous = await RtoRecord.find({ payoutId: payout.payoutId }).select('registrationNumber');
  const previousRegs = previous.map((row) => row.registrationNumber);
  if (!named.length) {
    if (previous.length) {
      await RtoRecord.deleteMany({ payoutId: payout.payoutId });
      await syncMany(previousRegs);
    }
    return [];
  }

  await RtoRecord.deleteMany({ payoutId: payout.payoutId });
  const created = [];
  for (const line of named) {
    const vehicle = await Vehicle.findOne({
      $or: [
        { registrationNumber: line.registrationNumber },
        { registration_no: line.registrationNumber }
      ]
    });
    const paymentStatus = Number(line.amount) > 0 ? 'Paid' : 'Pending';
    const documents = line.challanPhoto
      ? [{ title: 'RTO receipt', docType: 'Challan', docUrl: line.challanPhoto }]
      : [];
    const record = await RtoRecord.create({
      rtoRecordId: await nextRtoId(),
      vehicleId: vehicle?.vehicleId || '',
      vehicleName: vehicle ? `${vehicle.make || ''} ${vehicle.model || ''}`.trim() : '',
      registrationNumber: line.registrationNumber,
      serviceType: line.serviceType,
      applicationDate: payout.payoutDate || new Date(),
      documentSubmissionDetails: `Paid to agent ${payout.agentName} under ${payout.payoutId}`,
      agentName: payout.agentName,
      amountPaidToAgent: Number(line.amount || 0),
      govtFee: 0,
      totalCost: Number(line.amount || 0),
      serviceStatus: 'Pending',
      status: 'Pending',
      paymentStatus,
      dealerPaidAgentOn: payout.payoutDate || new Date(),
      agentPaidRtoOn: line.agentPaidRtoOn ? new Date(line.agentPaidRtoOn) : undefined,
      paymentMode: payout.paymentMode || '',
      transactionRef: payout.receiptNo || payout.payoutId,
      payoutId: payout.payoutId,
      challanNumber: line.challanNumber || '',
      remarks: payout.notes || '',
      documents,
      linkedVehicleId: vehicle?._id
    });
    created.push(record);
  }

  await syncMany([...previousRegs, ...named.map((line) => line.registrationNumber)]);
  return created;
};

const removePayoutRecords = async (payoutId) => {
  if (!payoutId) return;
  const rows = await RtoRecord.find({ payoutId }).select('registrationNumber');
  await RtoRecord.deleteMany({ payoutId });
  await syncMany(rows.map((row) => row.registrationNumber));
};

const TRACKED_SERVICES = [
  'Tax / Road Tax',
  'Horse Power Addition',
  'HP Termination',
  'PUC',
  'Address Correction',
  'Aadhaar / Name Correction',
  'Challan',
  'DRC (Duplicate RC)'
];

const serviceLabel = (serviceType) => {
  if (serviceType === 'Aadhaar / Name Correction') return 'Name Correction';
  if (serviceType === 'DRC (Duplicate RC)') return 'DRC';
  if (serviceType === 'Tax / Road Tax') return 'Road Tax';
  return serviceType;
};

const sameService = (recordType, tracked) => {
  if (recordType === tracked) return true;
  if (tracked === 'Horse Power Addition' && (recordType === 'Horse Power' || recordType === 'Horse Power Addition')) return true;
  if (tracked === 'Aadhaar / Name Correction' && recordType === 'Name Correction') return true;
  if (tracked === 'DRC (Duplicate RC)' && (recordType === 'DRC' || recordType === 'DRC (Duplicate RC)')) return true;
  return false;
};

const displayPayment = (record) => {
  if (record.paymentStatus) return record.paymentStatus;
  if (record.serviceStatus === 'Rejected' || record.status === 'Rejected') return 'Rejected';
  const amount = Number(record.amountPaidToAgent || 0) + Number(record.govtFee || 0);
  if (amount > 0 || record.serviceStatus === 'Completed' || record.status === 'Completed') return 'Paid';
  if (record.serviceStatus === 'In Process' || record.status === 'In Process') return 'In Process';
  return 'Pending';
};

const moneyOf = (record) => {
  if (record.paymentStatus === 'Rejected' || record.paymentStatus === 'Refunded') return 0;
  return Number(record.amountPaidToAgent || 0) + Number(record.govtFee || 0);
};

const serviceBlock = (label, history) => {
  const amount = history.reduce((sum, record) => sum + moneyOf(record), 0);
  const latest = history[0] || null;
  return {
    serviceType: label,
    paymentStatus: latest ? displayPayment(latest) : 'Pending',
    amount,
    agentName: latest?.agentName || '',
    dealerPaidAgentOn: latest?.dealerPaidAgentOn || null,
    agentPaidRtoOn: latest?.agentPaidRtoOn || null,
    paymentMode: latest?.paymentMode || '',
    transactionRef: latest?.transactionRef || latest?.challanNumber || '',
    challanNumber: latest?.challanNumber || '',
    receiptUrl: latest?.documents?.find((doc) => doc.docUrl)?.docUrl || '',
    payoutId: latest?.payoutId || '',
    history
  };
};

const buildVehicleRegister = (registrationNumber, records, payouts, transfers = []) => {
  const reg = cleanReg(registrationNumber);
  const mine = records.filter((record) => cleanReg(record.registrationNumber) === reg);
  const services = TRACKED_SERVICES.map((serviceType) => (
    serviceBlock(serviceLabel(serviceType), mine.filter((record) => sameService(record.serviceType, serviceType)))
  ));

  const ownershipFiles = mine.filter((record) => record.serviceType === 'Ownership Transfer');
  const ownershipHistory = [
    ...transfers.map((transfer) => ({
      _id: transfer._id,
      rtoRecordId: transfer.transferId,
      paymentStatus: transfer.transferStatus || transfer.status || 'Pending',
      amountPaidToAgent: Number(transfer.agentFee || 0),
      govtFee: Number(transfer.rtoGovtFee || 0),
      agentName: transfer.agentName || '',
      dealerPaidAgentOn: transfer.rtoSubmissionDate,
      agentPaidRtoOn: transfer.completedDate,
      challanNumber: transfer.applicationNo || '',
      documents: transfer.documents || [],
      note: [transfer.currentOwner, transfer.newOwner].filter(Boolean).join(' → '),
      extra: `Seller OTP ${transfer.sellerOtpStatus || 'Pending'} · Buyer OTP ${transfer.buyerOtpStatus || 'Pending'}`
    })),
    ...ownershipFiles
  ];
  services.push(serviceBlock('Ownership Transfer', ownershipHistory));

  const covered = (record) => TRACKED_SERVICES.some((type) => sameService(record.serviceType, type)) || record.serviceType === 'Ownership Transfer';
  const extra = mine.filter((record) => !covered(record));
  extra.forEach((record) => {
    const label = record.serviceType || 'Other';
    const existing = services.find((row) => row.serviceType === label);
    if (existing) existing.history.push(record);
    else services.push(serviceBlock(label, [record]));
  });

  const paid = services.reduce((sum, row) => sum + row.history.reduce((inner, record) => inner + moneyOf(record), 0), 0);
  const found = services.some((row) => row.history.length > 0) || payouts.length > 0;

  return {
    registrationNumber: reg,
    found,
    services,
    otherRecords: extra,
    payouts,
    totalPaid: paid
  };
};

const lineValue = (line) => {
  if (!line) return 0;
  if (line.serviceType) return Math.max(0, Number(line.amount || 0));
  const parts = Number(line.pucFee || 0) + Number(line.taxFee || 0) + Number(line.otherFee || 0);
  return Math.max(0, Number(line.total || parts || 0));
};

const lineSettled = (line, payout, records) => {
  if (line?.agentPaidRtoOn) return true;
  const reg = cleanReg(line?.registrationNumber);
  const match = (records || []).find((record) => (
    record.payoutId === payout.payoutId &&
    cleanReg(record.registrationNumber) === reg &&
    (!line?.serviceType || record.serviceType === line.serviceType)
  ));
  if (match?.agentPaidRtoOn) return true;
  if (match && (match.paymentStatus === 'Refunded' || match.paymentStatus === 'Rejected')) return true;
  if (!line?.serviceType && payout.status === 'Completed') return true;
  return false;
};

const emptyAgent = (agentName) => ({
  agentName,
  given: 0,
  allocated: 0,
  deposited: 0,
  withAgent: 0,
  stillToPay: 0,
  openLines: []
});

// Money handed to the agent, minus what has reached the RTO.
// The gap is the advance still sitting with the agent. Work with no RTO date stays open.
const buildAgentStatement = (payouts = [], records = []) => {
  const byAgent = new Map();
  payouts.forEach((payout) => {
    const name = String(payout.agentName || '').trim() || 'Unknown agent';
    if (!byAgent.has(name)) byAgent.set(name, emptyAgent(name));
    const row = byAgent.get(name);
    const given = Number(payout.amountPaid || 0);
    const lines = Array.isArray(payout.vehicleBreakdowns) ? payout.vehicleBreakdowns : [];
    let allocated = 0;
    let deposited = 0;
    lines.forEach((line) => {
      const amount = lineValue(line);
      allocated += amount;
      const settled = lineSettled(line, payout, records);
      if (settled) deposited += amount;
      else if (amount > 0 || line?.registrationNumber) {
        row.openLines.push({
          payoutId: payout.payoutId,
          payoutDate: payout.payoutDate,
          registrationNumber: cleanReg(line.registrationNumber),
          serviceType: line.serviceType
            ? (line.serviceType === 'Aadhaar / Name Correction' ? 'Name Correction' : line.serviceType === 'DRC (Duplicate RC)' ? 'DRC' : line.serviceType === 'Tax / Road Tax' ? 'Road Tax' : line.serviceType)
            : 'PUC / Tax / Other',
          amount,
          reason: amount > 0 ? 'Not yet deposited by agent at RTO' : 'Amount pending'
        });
      }
    });
    const unallocated = Math.max(0, given - allocated);
    if (unallocated > 0) {
      row.openLines.push({
        payoutId: payout.payoutId,
        payoutDate: payout.payoutDate,
        registrationNumber: '',
        serviceType: 'Advance',
        amount: unallocated,
        reason: 'Unallocated advance held by agent'
      });
    }
    row.given += given;
    row.allocated += allocated;
    row.deposited += deposited;
  });

  const agents = [...byAgent.values()].map((row) => {
    row.withAgent = Math.max(0, row.given - row.deposited);
    row.stillToPay = Math.max(0, row.allocated - row.given);
    row.openLines.sort((a, b) => new Date(b.payoutDate || 0) - new Date(a.payoutDate || 0));
    return row;
  }).sort((a, b) => b.withAgent - a.withAgent || b.stillToPay - a.stillToPay || a.agentName.localeCompare(b.agentName));

  const totals = agents.reduce((sum, row) => {
    sum.given += row.given;
    sum.allocated += row.allocated;
    sum.deposited += row.deposited;
    sum.withAgent += row.withAgent;
    sum.stillToPay += row.stillToPay;
    return sum;
  }, { given: 0, allocated: 0, deposited: 0, withAgent: 0, stillToPay: 0 });

  return { agents, totals };
};

const STATUS_RANK = { Rejected: 5, 'Not started': 4, Pending: 3, 'In Process': 2, Completed: 1 };

const chooseStatus = (statuses) => {
  const list = (statuses || []).filter(Boolean);
  if (!list.length) return 'Not started';
  const open = list.filter((status) => status !== 'Completed');
  if (!open.length) return 'Completed';
  return open.sort((a, b) => (STATUS_RANK[b] || 0) - (STATUS_RANK[a] || 0))[0];
};

const buildColourBoard = ({ vehicles = [], hpRecords = [], transfers = [], ownershipFiles = [] } = {}) => {
  const plates = new Map();
  const ensure = (reg, name = '') => {
    const key = cleanReg(reg);
    if (!key) return null;
    if (!plates.has(key)) {
      plates.set(key, { registrationNumber: key, vehicleName: name || '', hp: [], ownership: [], ownerLine: '' });
    }
    const row = plates.get(key);
    if (name && !row.vehicleName) row.vehicleName = name;
    return row;
  };

  vehicles.forEach((vehicle) => {
    const sold = vehicle.status === 'Sold' || vehicle.status === 'Delivered' || vehicle.lifecycle_stage === 'SOLD' || vehicle.lifecycle_stage === 'DELIVERED';
    if (sold) return;
    const name = vehicle.vehicleName || `${vehicle.make || ''} ${vehicle.model || ''}`.trim();
    ensure(vehicle.registrationNumber || vehicle.registration_no, name);
  });

  hpRecords.forEach((record) => {
    const row = ensure(record.registrationNumber, record.vehicleName);
    if (row) row.hp.push(record.serviceStatus || record.status || 'Pending');
  });

  transfers.forEach((transfer) => {
    const row = ensure(transfer.registrationNumber, transfer.vehicleName);
    if (!row) return;
    row.ownership.push(transfer.transferStatus || transfer.status || 'Pending');
    const line = [transfer.currentOwner, transfer.newOwner].filter(Boolean).join(' → ');
    if (line) row.ownerLine = line;
  });

  ownershipFiles.forEach((record) => {
    const row = ensure(record.registrationNumber, record.vehicleName);
    if (!row) return;
    if (!row.ownership.length) row.ownership.push(record.serviceStatus || record.status || 'Pending');
  });

  const rows = [...plates.values()].map((row) => {
    const hp = chooseStatus(row.hp);
    const ownership = chooseStatus(row.ownership);
    return {
      registrationNumber: row.registrationNumber,
      vehicleName: row.vehicleName,
      hp,
      ownership,
      ownerLine: row.ownerLine,
      bothDone: hp === 'Completed' && ownership === 'Completed'
    };
  }).sort((a, b) => Number(a.bothDone) - Number(b.bothDone) || a.registrationNumber.localeCompare(b.registrationNumber));

  return {
    rows,
    counts: {
      total: rows.length,
      hpOpen: rows.filter((row) => row.hp !== 'Completed').length,
      ownershipOpen: rows.filter((row) => row.ownership !== 'Completed').length,
      bothDone: rows.filter((row) => row.bothDone).length
    }
  };
};

module.exports = {
  PAYMENT_STATUSES,
  normalizeBreakdowns,
  findDuplicatePayments,
  duplicateMessage,
  writePayoutServiceRecords,
  removePayoutRecords,
  buildVehicleRegister,
  buildAgentStatement,
  buildColourBoard,
  dayBounds
};
