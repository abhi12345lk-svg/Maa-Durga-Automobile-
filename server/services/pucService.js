const RtoRecord = require('../models/RtoRecord');
const Vehicle = require('../models/Vehicle');

const MOVING = new Set(['In Process', 'Completed']);

const parseDate = (value) => {
  if (!value) return null;
  const match = String(value).match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (match) return new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : new Date(date.getFullYear(), date.getMonth(), date.getDate());
};

const startOfDay = (date) => new Date(date.getFullYear(), date.getMonth(), date.getDate());

const addMonths = (date, months) => new Date(date.getFullYear(), date.getMonth() + months, date.getDate());

const formatIn = (date) => date.toLocaleDateString('en-IN');

const stampCertificate = (record, body = {}) => {
  if (body.pucCertificateNo !== undefined) record.pucCertificateNo = String(body.pucCertificateNo || '').trim();
  if (body.pucIssueDate !== undefined) record.pucIssueDate = body.pucIssueDate ? parseDate(body.pucIssueDate) : undefined;
  if (record.pucIssueDate) record.pucExpiryDate = addMonths(parseDate(record.pucIssueDate), 6);
};

// A PUC file itself cannot leave Pending without a certificate dated within 6 months.
const pucCertificateError = (record) => {
  if (record.serviceType !== 'PUC') return null;
  const step = record.serviceStatus || record.status;
  if (!MOVING.has(step)) return null;
  if (!String(record.pucCertificateNo || '').trim()) {
    return 'Enter the PUC certificate number before this file can move ahead.';
  }
  const issued = parseDate(record.pucIssueDate);
  if (!issued) return 'Enter the PUC issue date. The certificate expires 6 months later.';
  const expiry = addMonths(issued, 6);
  record.pucIssueDate = issued;
  record.pucExpiryDate = expiry;
  if (startOfDay(expiry) < startOfDay(new Date())) {
    return 'This PUC certificate is already older than 6 months. Save a new certificate before the file can move ahead.';
  }
  return null;
};

const latestCertificate = (records) => {
  let best = null;
  records.forEach((record) => {
    const number = String(record.pucCertificateNo || '').trim();
    const issued = parseDate(record.pucIssueDate);
    if (!number || !issued) return;
    if (best && issued <= best.issued) return;
    const expiry = addMonths(issued, 6);
    best = { certificateNo: number, issued, expiry };
  });
  if (!best) return { state: 'missing' };
  const expired = startOfDay(best.expiry) < startOfDay(new Date());
  return { ...best, state: expired ? 'expired' : 'valid' };
};

const certificatesFor = async (registrationNumbers) => {
  const regs = [...new Set((registrationNumbers || []).map((reg) => String(reg || '').trim().toUpperCase()).filter(Boolean))];
  const map = {};
  regs.forEach((reg) => { map[reg] = { state: 'missing' }; });
  if (!regs.length) return map;
  const records = await RtoRecord.find({ registrationNumber: { $in: regs }, serviceType: 'PUC' });
  const grouped = {};
  records.forEach((record) => {
    const reg = record.registrationNumber;
    grouped[reg] = grouped[reg] || [];
    grouped[reg].push(record);
  });
  regs.forEach((reg) => { map[reg] = latestCertificate(grouped[reg] || []); });
  return map;
};

const pucFileBlock = async (registrationNumber, nextStatus, serviceType = '') => {
  if (!MOVING.has(nextStatus) || serviceType === 'PUC') return null;
  const reg = String(registrationNumber || '').trim().toUpperCase();
  const found = (await certificatesFor([reg]))[reg] || { state: 'missing' };
  if (found.state === 'valid') return null;
  if (found.state === 'expired') {
    return `PUC ${found.certificateNo} expired on ${formatIn(found.expiry)}. Renew it before this file can move ahead.`;
  }
  return 'This file cannot move ahead until a PUC certificate is saved. A certificate lasts 6 months.';
};

const fleetPucAlerts = async () => {
  const vehicles = await Vehicle.find({ status: { $nin: ['Sold', 'Delivered'] } }).select('registrationNumber vehicleName make model status');
  const regs = vehicles.map((vehicle) => vehicle.registrationNumber);
  const certs = await certificatesFor(regs);
  const alerts = [];
  vehicles.forEach((vehicle) => {
    const cert = certs[String(vehicle.registrationNumber || '').toUpperCase()] || { state: 'missing' };
    if (cert.state === 'valid') return;
    const name = vehicle.vehicleName || `${vehicle.make || ''} ${vehicle.model || ''}`.trim();
    alerts.push({
      kind: cert.state,
      serviceType: cert.state === 'expired' ? 'PUC expired' : 'PUC missing',
      registrationNumber: vehicle.registrationNumber,
      vehicleName: name,
      agentName: cert.certificateNo || 'No certificate',
      detail: cert.state === 'expired'
        ? `Certificate ${cert.certificateNo} ended on ${formatIn(cert.expiry)}`
        : 'No PUC certificate on this car',
      daysPending: cert.expiry ? Math.max(1, Math.ceil((Date.now() - cert.expiry.getTime()) / 86400000)) : 0,
      serviceStatus: cert.state === 'expired' ? 'Expired' : 'Missing'
    });
  });
  return alerts.slice(0, 20);
};

module.exports = {
  stampCertificate,
  pucCertificateError,
  certificatesFor,
  pucFileBlock,
  fleetPucAlerts
};
