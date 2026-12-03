const RtoRecord = require('../models/RtoRecord');

const DRC_TYPES = ['DRC', 'DRC (Duplicate RC)'];
const OPEN_HP = ['Pending', 'In Process'];

function isDrc(serviceType) {
  return DRC_TYPES.includes(serviceType);
}

function isCompleted(record) {
  return record?.serviceStatus === 'Completed' || record?.status === 'Completed';
}

async function clearHpOnCompletedDrc(drc) {
  if (!drc || !isDrc(drc.serviceType) || !isCompleted(drc)) return [];

  const regNo = String(drc.registrationNumber || '').trim().toUpperCase();
  if (!regNo) return [];

  const open = await RtoRecord.find({
    registrationNumber: regNo,
    serviceType: 'HP Termination',
    $or: [
      { serviceStatus: { $in: OPEN_HP } },
      { status: { $in: OPEN_HP } }
    ]
  });

  const when = drc.completionDate || new Date();
  const note = `Closed automatically when DRC ${drc.rtoRecordId || ''} was completed.`.replace(/\s+/g, ' ').trim();
  const cleared = [];

  for (const hp of open) {
    const current = hp.serviceStatus || hp.status;
    if (current !== 'Pending' && current !== 'In Process') continue;

    hp.serviceStatus = 'Completed';
    hp.status = 'Completed';
    hp.completionDate = hp.completionDate || when;
    hp.clearedByDrc = drc.rtoRecordId || String(drc._id);
    if (!String(hp.remarks || '').includes('Closed automatically when DRC')) {
      hp.remarks = hp.remarks ? `${hp.remarks} ${note}` : note;
    }
    await hp.save();
    cleared.push(hp.rtoRecordId);
  }

  return cleared;
}

module.exports = { clearHpOnCompletedDrc, isDrc };
