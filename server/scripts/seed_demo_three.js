/**
 * Three linked demo cars for a local walkthrough.
 * Safe to run again: it replaces only CG04MD1001, CG04MD1002 and CG04MD1003.
 */
require('dotenv').config({ path: require('path').join(__dirname, '..', '.env') });
const mongoose = require('mongoose');
const dns = require('dns');
try { dns.setDefaultResultOrder('ipv4first'); } catch {}

const Vehicle = require('../models/Vehicle');
const VehiclePurchase = require('../models/VehiclePurchase');
const VehicleRepair = require('../models/VehicleRepair');
const VehicleSale = require('../models/VehicleSale');
const Customer = require('../models/Customer');
const Part = require('../models/Part');
const FinanceAccount = require('../models/FinanceAccount');
const LoanRecord = require('../models/LoanRecord');
const OwnershipTransfer = require('../models/OwnershipTransfer');
const RtoRecord = require('../models/RtoRecord');
const RtoAgentPayout = require('../models/RtoAgentPayout');
const Payment = require('../models/Payment');
const Staff = require('../models/Staff');
const Expense = require('../models/Expense');
const LedgerEntry = require('../models/LedgerEntry');
const ActivityLog = require('../models/ActivityLog');
const User = require('../models/User');

const PLATES = ['CG04MD1001', 'CG04MD1002', 'CG04MD1003'];
const day = (iso) => new Date(iso);

async function clearDemo() {
  const plateQuery = { registrationNumber: { $in: PLATES } };
  await Promise.all([
    Vehicle.deleteMany({ $or: [plateQuery, { registration_no: { $in: PLATES } }] }),
    VehiclePurchase.deleteMany(plateQuery),
    VehicleRepair.deleteMany(plateQuery),
    VehicleSale.deleteMany({ $or: [{ registrationNumber: { $in: PLATES } }, { registrationNo: { $in: PLATES } }] }),
    FinanceAccount.deleteMany(plateQuery),
    LoanRecord.deleteMany(plateQuery),
    OwnershipTransfer.deleteMany(plateQuery),
    RtoRecord.deleteMany(plateQuery),
    RtoAgentPayout.deleteMany({ payoutId: 'DEMO-AP-1001' }),
    Payment.deleteMany({ paymentId: { $in: ['DEMO-PAY-1001', 'DEMO-PAY-1002', 'DEMO-PAY-1003'] } }),
    Part.deleteMany({ partId: { $in: ['DEMO-PART-PAD', 'DEMO-PART-BUMPER'] } }),
    Customer.deleteMany({ customerId: { $in: ['DEMO-CUST-1', 'DEMO-CUST-2', 'DEMO-CUST-3', 'DEMO-SELL-1', 'DEMO-SELL-2'] } }),
    Staff.deleteMany({ staffId: { $in: ['DEMO-STF-1', 'DEMO-STF-2'] } }),
    Expense.deleteMany({ expenseId: { $in: ['DEMO-EXP-1', 'DEMO-EXP-2'] } }),
    LedgerEntry.deleteMany({ ledgerId: { $in: ['DEMO-LED-1', 'DEMO-LED-2', 'DEMO-LED-3', 'DEMO-LED-4'] } }),
    ActivityLog.deleteMany({ logId: /^DEMO-LOG-/ }),
    LoanRecord.deleteMany({ loanId: 'DEMO-LOAN-CASH' }),
    Payment.deleteMany({ paymentId: { $in: ['DEMO-PAY-1004', 'DEMO-PAY-1005'] } })
  ]);
}

async function main() {
  if (!process.env.MONGODB_URI) throw new Error('MONGODB_URI missing');
  if (!/127\.0\.0\.1|localhost/i.test(process.env.MONGODB_URI)) {
    throw new Error('Refusing to seed: MONGODB_URI is not a local database.');
  }
  await mongoose.connect(process.env.MONGODB_URI);
  if (!/127\.0\.0\.1|localhost/i.test(mongoose.connection.host || '')) {
    throw new Error('Refusing to seed: connected host is not local.');
  }
  await clearDemo();

  await Customer.create([
    { customerId: 'DEMO-SELL-1', name: 'Ramesh Sahu', mobile: '9826100101', phone: '9826100101', partyType: 'SELLER', address: 'Pandri, Raipur', city: 'Raipur' },
    { customerId: 'DEMO-SELL-2', name: 'Geeta Patel', mobile: '9826100102', phone: '9826100102', partyType: 'SELLER', address: 'Dhamtari Road', city: 'Raipur' },
    { customerId: 'DEMO-CUST-1', name: 'Priya Verma', mobile: '9826100201', phone: '9826100201', partyType: 'CUSTOMER', address: 'Shankar Nagar, Raipur', city: 'Raipur' },
    { customerId: 'DEMO-CUST-2', name: 'Suresh Yadav', mobile: '9826100202', phone: '9826100202', partyType: 'CUSTOMER', address: 'Fafadih, Raipur', city: 'Raipur' },
    { customerId: 'DEMO-CUST-3', name: 'Amit Tiwari', mobile: '9826100203', phone: '9826100203', partyType: 'CUSTOMER', address: 'Telibandha, Raipur', city: 'Raipur', remarks: 'Cash loan only. No showroom car.' }
  ]);

  await Part.create([
    {
      partId: 'DEMO-PART-PAD', partName: 'Front Brake Pad Set', name: 'Front Brake Pad Set', sku: 'PAD-SWIFT',
      category: 'Brakes', quantity: 6, stock: 6, currentStock: 6, minStock: 2,
      purchasePrice: 900, unitCost: 900, sellingPrice: 1400,
      stockMovements: [{ type: 'IN', quantity: 8, reason: 'Opening stock for demo', vehicleRegNo: '', date: day('2026-11-10') }, { type: 'OUT', quantity: 2, reason: 'Used on CG04MD1001 pre-delivery', vehicleRegNo: 'CG04MD1001', date: day('2026-11-18') }]
    },
    {
      partId: 'DEMO-PART-BUMPER', partName: 'Rear Bumper Cover', name: 'Rear Bumper Cover', sku: 'BMP-CRETA',
      category: 'Body', quantity: 3, stock: 3, currentStock: 3, minStock: 1,
      purchasePrice: 2800, unitCost: 2800, sellingPrice: 4200,
      stockMovements: [{ type: 'IN', quantity: 4, reason: 'Opening stock for demo', date: day('2026-11-10') }, { type: 'OUT', quantity: 1, reason: 'Used on CG04MD1002 pre-delivery', vehicleRegNo: 'CG04MD1002', date: day('2026-11-20') }]
    }
  ]);

  const swift = await Vehicle.create({
    vehicleId: 'DEMO-VEH-1001', registrationNumber: 'CG04MD1001', registration_no: 'CG04MD1001',
    make: 'Maruti', brand: 'Maruti', model: 'Swift VXI', year: 2019, fuel: 'Petrol', color: 'White', km: 42000,
    purchaseCost: 420000, repairCost: 8500, challanCost: 0, rtoCost: 6500, warrantyCost: 0,
    totalCost: 435000, total_cost: 435000, sellingPrice: 485000, price: 485000,
    expected_profit: 50000, profit: 50000, status: 'Available', lifecycle_stage: 'READY_FOR_SALE',
    sellerName: 'Ramesh Sahu', sellerPhone: '9826100101'
  });
  const creta = await Vehicle.create({
    vehicleId: 'DEMO-VEH-1002', registrationNumber: 'CG04MD1002', registration_no: 'CG04MD1002',
    make: 'Hyundai', brand: 'Hyundai', model: 'Creta SX', year: 2021, fuel: 'Diesel', color: 'White', km: 38000,
    purchaseCost: 680000, repairCost: 12000, rtoCost: 500, warrantyCost: 3500,
    totalCost: 695500, total_cost: 695500, sellingPrice: 760000, price: 760000,
    expected_profit: 64500, profit: 64500, status: 'Sold', lifecycle_stage: 'SOLD',
    sellerName: 'Geeta Patel', sellerPhone: '9826100102'
  });
  const wagon = await Vehicle.create({
    vehicleId: 'DEMO-VEH-1003', registrationNumber: 'CG04MD1003', registration_no: 'CG04MD1003',
    make: 'Maruti', brand: 'Maruti', model: 'WagonR VXI', year: 2018, fuel: 'Petrol', color: 'Grey', km: 61000,
    purchaseCost: 0, repairCost: 0, totalCost: 0, status: 'Available', lifecycle_stage: 'READY_FOR_SALE',
    notes: 'Customer car on refinance. Not showroom stock.'
  });

  await VehiclePurchase.create([
    {
      purchaseId: 'DEMO-PUR-1001', vehicleId: 'DEMO-VEH-1001', linkedVehicleId: swift._id,
      sellerName: 'Ramesh Sahu', sellerPhone: '9826100101', sellerAddress: 'Pandri, Raipur',
      vehicleName: 'Maruti Swift VXI', registrationNumber: 'CG04MD1001', make: 'Maruti', model: 'Swift VXI', year: 2019, fuel: 'Petrol', odometer_km: 42000,
      purchaseDate: day('2026-11-12'), purchasePrice: 420000, amountPaid: 420000, paymentMode: 'Cash',
      requiredRepairs: 'Front brake pads and general service', requiredSpareParts: 'Front Brake Pad Set x2',
      estimatedRepairCost: 8000, actualRepairCost: 8500, totalCost: 428500,
      pendingChallanAmount: 1200, challanStatus: 'Paid', challanPaidBy: 'Seller', challanNumber: 'CG-CH-1001',
      documentsReceived: 'RC Smart Card, Form 29', documentsPending: 'Insurance copy',
      paperFiles: [
        { key: 'rc', label: 'RC', status: 'Received', note: 'Original smart card' },
        { key: 'insurance', label: 'Insurance', status: 'Pending', note: 'Seller will send photo' }
      ],
      status: 'Completed', remarks: 'Demo purchase. Challan already paid by seller.'
    },
    {
      purchaseId: 'DEMO-PUR-1002', vehicleId: 'DEMO-VEH-1002', linkedVehicleId: creta._id,
      sellerName: 'Geeta Patel', sellerPhone: '9826100102', sellerAddress: 'Dhamtari Road',
      vehicleName: 'Hyundai Creta SX', registrationNumber: 'CG04MD1002', make: 'Hyundai', model: 'Creta SX', year: 2021, fuel: 'Diesel', odometer_km: 38000,
      purchaseDate: day('2026-11-15'), purchasePrice: 680000, amountPaid: 680000, paymentMode: 'Bank Transfer',
      requiredRepairs: 'Rear bumper cover', actualRepairCost: 12000, totalCost: 692000,
      pendingChallanAmount: 0, challanStatus: 'None', challanPaidBy: 'Pending',
      documentsReceived: 'RC, Form 29, Form 30', documentsPending: 'None',
      status: 'Completed', remarks: 'Demo purchase, later sold to Priya Verma.'
    }
  ]);

  await VehicleRepair.create([
    {
      repairId: 'DEMO-REP-1001', vehicleId: 'DEMO-VEH-1001', registrationNumber: 'CG04MD1001', vehicleName: 'Maruti Swift VXI',
      customerName: 'Showroom Stock', repairDate: day('2026-11-18'), completionDate: day('2026-11-19'),
      repairDescription: 'Pre-delivery: front brake pads and general service', complaint: 'Pads worn',
      technicianName: 'Suresh Workshop', bayNumber: 'Bay 1',
      workflowType: 'PRE_DELIVERY_REFURBISHMENT', repairType: 'Pre-Delivery Refurbishment', repairStatus: 'Completed', status: 'Completed',
      sparePartsUsed: [{ partId: 'DEMO-PART-PAD', sku: 'PAD-SWIFT', partName: 'Front Brake Pad Set', quantity: 2, unitCost: 900, totalCost: 1800 }],
      partsCost: 1800, labourCharges: 6700, totalRepairCost: 8500, stockDeducted: true
    },
    {
      repairId: 'DEMO-REP-1002', vehicleId: 'DEMO-VEH-1002', registrationNumber: 'CG04MD1002', vehicleName: 'Hyundai Creta SX',
      customerName: 'Showroom Stock', repairDate: day('2026-11-20'), completionDate: day('2026-11-21'),
      repairDescription: 'Pre-delivery: rear bumper cover', technicianName: 'Suresh Workshop', bayNumber: 'Bay 2',
      workflowType: 'PRE_DELIVERY_REFURBISHMENT', repairType: 'Pre-Delivery Refurbishment', repairStatus: 'Completed', status: 'Completed',
      sparePartsUsed: [{ partId: 'DEMO-PART-BUMPER', sku: 'BMP-CRETA', partName: 'Rear Bumper Cover', quantity: 1, unitCost: 2800, totalCost: 2800 }],
      partsCost: 2800, labourCharges: 9200, totalRepairCost: 12000, stockDeducted: true
    },
    {
      repairId: 'DEMO-REP-1003', vehicleId: 'DEMO-VEH-1002', registrationNumber: 'CG04MD1002', vehicleName: 'Hyundai Creta SX',
      customerName: 'Priya Verma', customerPhone: '9826100201', repairDate: day('2026-12-02'), completionDate: day('2026-12-02'),
      repairDescription: 'Warranty claim: AC blower stopped on day 8', complaint: 'AC not blowing cold',
      technicianName: 'Suresh Workshop', bayNumber: 'Bay 1',
      workflowType: 'WARRANTY_CLAIM', repairType: 'Warranty Claim (After-Sale Complaint)', isWarrantyClaim: true,
      repairStatus: 'Completed', status: 'Completed', paymentStatus: 'Free Under Warranty',
      labourCharges: 1500, otherRepairExpenses: 2000, totalRepairCost: 3500,
      warrantyClaimDetails: { saleId: 'DEMO-SALE-1002', costBorneBy: 'Dealership (Full)' }
    }
  ]);

  await VehicleSale.create({
    saleId: 'DEMO-SALE-1002', invoiceNo: 'INV-DEMO-1002', vehicleId: 'DEMO-VEH-1002',
    vehicleName: 'Hyundai Creta SX', registrationNumber: 'CG04MD1002', registrationNo: 'CG04MD1002',
    customerId: 'DEMO-CUST-1', customerName: 'Priya Verma', customerPhone: '9826100201',
    saleDate: '2026-11-28', deliveryDate: '2026-11-28',
    purchasePrice: 680000, repairCost: 12000, totalInvestment: 692000, totalCost: 692000,
    sellingPrice: 760000, totalAmount: 760000, paidAmount: 200000, downPayment: 200000, balanceDue: 0,
    netProfit: 68000, profit: 68000, warrantyPeriodDays: 30, warrantyClaimsCost: 3500, adjustedNetProfit: 64500,
    warrantyClaims: [{
      claimId: 'CLM-DEMO-REP-1003', repairId: 'DEMO-REP-1003', complaintDate: day('2026-12-02'),
      customerComplaint: 'AC blower stopped', totalClaimCost: 3500, costBorne: 3500, status: 'Resolved',
      technicianName: 'Suresh Workshop', costBorneBy: 'Dealership (Full)'
    }],
    paymentMode: 'Cash + Finance', financeType: 'In-House Finance', loanAmount: 560000, status: 'Confirmed', paymentStatus: 'Paid'
  });

  await FinanceAccount.create({
    financeId: 'DEMO-FIN-1002', vehicleId: 'DEMO-VEH-1002', registrationNumber: 'CG04MD1002', vehicleName: 'Hyundai Creta SX',
    customer: 'Priya Verma', customerName: 'Priya Verma', customerPhone: '9826100201',
    financeDate: day('2026-11-28'), financeAmount: 560000, interestRate: 12,
    totalEMI: 3, emiDueDate: 5, emiAmount: 18000, emiSource: 'Maa Durga In-House Finance',
    totalPayable: 54000, graceDays: 30, latePenalty: 500, overdueCharges: 500,
    accountClosedStatus: 'Active', vehicleSeizedStatus: 'Normal',
    emiSchedule: [
      { emiNumber: 1, dueDate: day('2026-10-05'), amount: 18000, paidAmount: 18000, status: 'Paid', paymentDate: day('2026-10-05'), receiptNo: 'MDA-REC-DEMO1' },
      { emiNumber: 2, dueDate: day('2026-11-05'), amount: 18000, paidAmount: 0, status: 'Bounced', bounceDate: day('2026-11-06'), bounceCharge: 500, bounceReason: 'Cheque Return (Insufficient Balance)' },
      { emiNumber: 3, dueDate: day('2026-12-05'), amount: 18000, paidAmount: 0, status: 'Pending' }
    ],
    paymentHistory: [{ paymentId: 'MDA-REC-DEMO1', receiptNo: 'MDA-REC-DEMO1', amount: 18000, date: day('2026-10-05'), paymentMode: 'Cash', note: 'EMI 1 received' }]
  });

  await LoanRecord.create({
    loanId: 'DEMO-LOAN-1003', loanType: 'Refinance', vehicleId: 'DEMO-VEH-1003',
    registrationNumber: 'CG04MD1003', vehicleName: 'Maruti WagonR VXI',
    customer: 'Suresh Yadav', customerName: 'Suresh Yadav', customerPhone: '9826100202',
    loanDate: day('2026-09-01'), loanAmount: 80000, interestRate: 2,
    totalEMI: 3, emiDueDate: 10, emiAmount: 8000, totalPayable: 24000,
    graceDays: 50, latePenalty: 500, overdueCharges: 0,
    accountClosedStatus: 'Active', vehicleSeizedStatus: 'Notice Issued',
    documentsHeld: 'Original RC, Form 29, 2 blank cheques',
    emiSchedule: [
      { emiNumber: 1, dueDate: day('2026-10-01'), amount: 8000, paidAmount: 0, status: 'Overdue' },
      { emiNumber: 2, dueDate: day('2026-11-10'), amount: 8000, paidAmount: 0, status: 'Pending' },
      { emiNumber: 3, dueDate: day('2026-12-10'), amount: 8000, paidAmount: 0, status: 'Pending' }
    ],
    remarks: 'Demo refinance. 50 din grace. Charge tab lagega jab bounce mark karoge. Notice issued.'
  });

  await LoanRecord.create({
    loanId: 'DEMO-LOAN-CASH', loanType: 'Cash Loan', vehicleId: '',
    registrationNumber: 'CASH-AMIT', vehicleName: 'Cash loan — no vehicle pledged as stock',
    customer: 'Amit Tiwari', customerName: 'Amit Tiwari', customerPhone: '9826100203', customerId: 'DEMO-CUST-3',
    loanDate: day('2026-11-01'), loanAmount: 25000, interestRate: 2,
    totalEMI: 2, emiDueDate: 1, emiAmount: 5000, totalPayable: 10000,
    graceDays: 30, accountClosedStatus: 'Active', vehicleSeizedStatus: 'Normal',
    documentsHeld: 'Aadhaar copy, 1 blank cheque',
    emiSchedule: [
      { emiNumber: 1, dueDate: day('2026-12-01'), amount: 5000, paidAmount: 5000, status: 'Paid', paymentDate: day('2026-12-01'), receiptNo: 'CASH-EMI-1' },
      { emiNumber: 2, dueDate: day('2027-01-01'), amount: 5000, paidAmount: 0, status: 'Pending' }
    ],
    remarks: 'Cash loan type. Showroom stock mein yeh gaadi nahi hai.'
  });

  await OwnershipTransfer.create({
    transferId: 'DEMO-TR-1002', vehicleId: 'DEMO-VEH-1002', vehicleName: 'Hyundai Creta SX',
    registrationNumber: 'CG04MD1002', currentOwner: 'Geeta Patel', newOwner: 'Priya Verma',
    sellerPhone: '9826100102', buyerPhone: '9826100201',
    sellerOtp: '4812', buyerOtp: '', sellerOtpStatus: 'Verified', buyerOtpStatus: 'Pending',
    sellerOtpDate: day('2026-11-29'),
    transferStatus: 'In Process', status: 'In Process',
    rtoOffice: 'Raipur RTO (CG-04)', applicationNo: 'CG04-TR-1002',
    agentName: 'Raju Verma', remarks: 'Seller OTP done. Buyer OTP still pending, so file is not complete.'
  });

  const paidAgent = day('2026-12-02');
  const paidRto = day('2026-12-02');
  await RtoAgentPayout.create({
    payoutId: 'DEMO-AP-1001', agentName: 'Raju Verma', agentPhone: '9826100301',
    payoutDate: paidAgent, amountPaid: 10000, paymentMode: 'Cash', totalFiles: 2,
    vehicleRegNos: ['CG04MD1001', 'CG04MD1002'],
    vehicleBreakdowns: [
      { registrationNumber: 'CG04MD1001', serviceType: 'Tax / Road Tax', amount: 4500, total: 4500, agentPaidRtoOn: paidRto, challanNumber: 'RT-1001' },
      { registrationNumber: 'CG04MD1001', serviceType: 'HP Termination', amount: 2000, total: 2000 },
      { registrationNumber: 'CG04MD1002', serviceType: 'Aadhaar / Name Correction', amount: 500, total: 500, agentPaidRtoOn: paidRto, challanNumber: 'NM-1002' }
    ],
    breakdownTotal: 7000, serviceType: 'Road Tax, HP, Name Correction',
    receiptNo: 'AGT-1001', notes: 'Demo. 10000 diye, 7000 gaadiyon par lage, 3000 advance agent ke paas.',
    status: 'Completed', createdBy: 'Maa Durga Auto Admin'
  });

  await RtoRecord.create([
    { rtoRecordId: 'DEMO-RTO-1', vehicleId: 'DEMO-VEH-1001', vehicleName: 'Maruti Swift VXI', registrationNumber: 'CG04MD1001', serviceType: 'PUC', serviceStatus: 'Completed', status: 'Completed', paymentStatus: 'Paid', amountPaidToAgent: 80, totalCost: 80, agentName: 'Raju Verma', pucCertificateNo: 'PUC-CG-1001', pucIssueDate: day('2026-11-20'), applicationDate: day('2026-11-20'), dealerPaidAgentOn: day('2026-11-20'), agentPaidRtoOn: day('2026-11-20') },
    { rtoRecordId: 'DEMO-RTO-2', vehicleId: 'DEMO-VEH-1001', vehicleName: 'Maruti Swift VXI', registrationNumber: 'CG04MD1001', serviceType: 'Tax / Road Tax', serviceStatus: 'Completed', status: 'Completed', paymentStatus: 'Paid', amountPaidToAgent: 4500, totalCost: 4500, agentName: 'Raju Verma', payoutId: 'DEMO-AP-1001', dealerPaidAgentOn: paidAgent, agentPaidRtoOn: paidRto, challanNumber: 'RT-1001', paymentMode: 'Cash' },
    { rtoRecordId: 'DEMO-RTO-3', vehicleId: 'DEMO-VEH-1001', vehicleName: 'Maruti Swift VXI', registrationNumber: 'CG04MD1001', serviceType: 'HP Termination', serviceStatus: 'In Process', status: 'In Process', paymentStatus: 'Paid', amountPaidToAgent: 2000, totalCost: 2000, agentName: 'Raju Verma', payoutId: 'DEMO-AP-1001', dealerPaidAgentOn: paidAgent, paymentMode: 'Cash', remarks: 'Agent ke paas pada hai. RTO date khali.' },
    { rtoRecordId: 'DEMO-RTO-4', vehicleId: 'DEMO-VEH-1001', vehicleName: 'Maruti Swift VXI', registrationNumber: 'CG04MD1001', serviceType: 'Challan', serviceStatus: 'Completed', status: 'Completed', paymentStatus: 'Paid', challanPaidBy: 'Seller', challanNumber: 'CG-CH-1001', amountPaidToAgent: 1200, totalCost: 1200, remarks: 'Seller ne challan pehle hi bhar diya.' },
    { rtoRecordId: 'DEMO-RTO-5', vehicleId: 'DEMO-VEH-1002', vehicleName: 'Hyundai Creta SX', registrationNumber: 'CG04MD1002', serviceType: 'HP Termination', serviceStatus: 'Completed', status: 'Completed', paymentStatus: 'Paid', amountPaidToAgent: 1800, totalCost: 1800, agentName: 'Raju Verma', completionDate: day('2026-11-25') },
    { rtoRecordId: 'DEMO-RTO-6', vehicleId: 'DEMO-VEH-1002', vehicleName: 'Hyundai Creta SX', registrationNumber: 'CG04MD1002', serviceType: 'Aadhaar / Name Correction', serviceStatus: 'Completed', status: 'Completed', paymentStatus: 'Paid', amountPaidToAgent: 500, totalCost: 500, agentName: 'Raju Verma', payoutId: 'DEMO-AP-1001', dealerPaidAgentOn: paidAgent, agentPaidRtoOn: paidRto, challanNumber: 'NM-1002' },
    { rtoRecordId: 'DEMO-RTO-7', vehicleId: 'DEMO-VEH-1002', vehicleName: 'Hyundai Creta SX', registrationNumber: 'CG04MD1002', serviceType: 'PUC', serviceStatus: 'Completed', status: 'Completed', paymentStatus: 'Paid', pucCertificateNo: 'PUC-CG-1002', pucIssueDate: day('2026-11-22'), amountPaidToAgent: 90, totalCost: 90 },
    { rtoRecordId: 'DEMO-RTO-8', vehicleId: 'DEMO-VEH-1003', vehicleName: 'Maruti WagonR VXI', registrationNumber: 'CG04MD1003', serviceType: 'HP Termination', serviceStatus: 'Pending', status: 'Pending', paymentStatus: 'Pending', remarks: 'Abhi shuru nahi hui.' },
    { rtoRecordId: 'DEMO-RTO-9', vehicleId: 'DEMO-VEH-1003', vehicleName: 'Maruti WagonR VXI', registrationNumber: 'CG04MD1003', serviceType: 'DRC (Duplicate RC)', serviceStatus: 'In Process', status: 'In Process', paymentStatus: 'Pending', remarks: 'DRC complete hote hi is number ki khuli HP band ho jayegi.' }
  ]);

  await Payment.create([
    {
      paymentId: 'DEMO-PAY-1001', receiptNo: 'AGT-1001', direction: 'OUT', paymentType: 'RTO Agent Payment',
      category: 'RTO_AGENT_FEE', amount: 10000, paymentMode: 'Cash', partyName: 'Raju Verma', partyType: 'Agent',
      referenceId: 'DEMO-AP-1001', transactionRef: 'DEMO-AP-1001', paymentDate: paidAgent, status: 'Cleared',
      notes: 'Agent Raju Verma ko ₹10,000 diye. CG04MD1001 road tax aur HP, CG04MD1002 name correction.',
      recordedBy: 'Maa Durga Auto Admin'
    },
    {
      paymentId: 'DEMO-PAY-1002', receiptNo: 'PUR-1001', direction: 'OUT', paymentType: 'Payment Out',
      category: 'VEHICLE_PURCHASE', amount: 420000, paymentMode: 'Cash', partyName: 'Ramesh Sahu', partyType: 'Seller',
      vehicleRegNo: 'CG04MD1001', referenceId: 'DEMO-PUR-1001', paymentDate: day('2026-11-12'), status: 'Cleared',
      notes: 'Swift purchase', recordedBy: 'Maa Durga Auto Admin'
    },
    {
      paymentId: 'DEMO-PAY-1003', receiptNo: 'MDA-REC-DEMO1', direction: 'IN', paymentType: 'Payment In',
      category: 'FINANCE_EMI', amount: 18000, paymentMode: 'Cash', partyName: 'Priya Verma', partyType: 'Customer',
      vehicleRegNo: 'CG04MD1002', referenceId: 'DEMO-FIN-1002', paymentDate: day('2026-10-05'), status: 'Cleared',
      notes: 'Creta EMI 1 receipt', recordedBy: 'Maa Durga Auto Admin'
    },
    {
      paymentId: 'DEMO-PAY-1004', receiptNo: 'SALE-1002', direction: 'IN', paymentType: 'Payment In',
      category: 'VEHICLE_SALE', amount: 200000, paymentMode: 'Cash', partyName: 'Priya Verma', partyType: 'Customer',
      vehicleRegNo: 'CG04MD1002', referenceId: 'DEMO-SALE-1002', paymentDate: day('2026-11-28'), status: 'Cleared',
      notes: 'Creta down payment', recordedBy: 'Maa Durga Auto Admin'
    },
    {
      paymentId: 'DEMO-PAY-1005', receiptNo: 'CASH-EMI-1', direction: 'IN', paymentType: 'Payment In',
      category: 'LOAN_EMI', amount: 5000, paymentMode: 'UPI', partyName: 'Amit Tiwari', partyType: 'Customer',
      referenceId: 'DEMO-LOAN-CASH', paymentDate: day('2026-12-01'), status: 'Cleared',
      notes: 'Cash loan EMI 1', recordedBy: 'Maa Durga Auto Admin'
    }
  ]);

  await Staff.create([
    { staffId: 'DEMO-STF-1', name: 'Neha Sahu', role: 'SALES_EXECUTIVE', department: 'Sales', phone: '9826100401', salesClosed: 1, revenueGenerated: 760000, salary: 22000, joiningDate: '2026-04-01', status: 'Active' },
    { staffId: 'DEMO-STF-2', name: 'Suresh Workshop', role: 'WORKSHOP', department: 'Workshop', phone: '9826100402', salary: 18000, joiningDate: '2025-08-15', status: 'Active' }
  ]);

  await Expense.create([
    { expenseId: 'DEMO-EXP-1', title: 'Showroom rent — November', category: 'Showroom Operational', amount: 35000, date: day('2026-11-01'), payment_mode: 'Bank', vendor_or_payee: 'Pandri Landlord', status: 'Approved', notes: 'Monthly rent' },
    { expenseId: 'DEMO-EXP-2', title: 'Workshop electricity', category: 'Workshop', amount: 4200, date: day('2026-11-30'), payment_mode: 'UPI', vendor_or_payee: 'CSPDCL', vehicleRegNo: '', status: 'Approved', notes: 'Bay 1 and Bay 2' }
  ]);

  await LedgerEntry.create([
    { ledgerId: 'DEMO-LED-1', customerId: 'DEMO-CUST-1', customerName: 'Priya Verma', customerPhone: '9826100201', date: day('2026-11-28'), transactionType: 'DEBIT', category: 'VEHICLE_SALE', referenceNo: 'INV-DEMO-1002', debitAmount: 760000, creditAmount: 0, runningBalance: 760000, vehicleRegNo: 'CG04MD1002', notes: 'Creta invoice' },
    { ledgerId: 'DEMO-LED-2', customerId: 'DEMO-CUST-1', customerName: 'Priya Verma', customerPhone: '9826100201', date: day('2026-11-28'), transactionType: 'CREDIT', category: 'DOWN_PAYMENT', referenceNo: 'SALE-1002', debitAmount: 0, creditAmount: 200000, runningBalance: 560000, vehicleRegNo: 'CG04MD1002', paymentMode: 'Cash', notes: 'Down payment. Balance moved to in-house finance.' },
    { ledgerId: 'DEMO-LED-3', customerId: 'DEMO-CUST-1', customerName: 'Priya Verma', customerPhone: '9826100201', date: day('2026-10-05'), transactionType: 'CREDIT', category: 'EMI_PAYMENT', referenceNo: 'MDA-REC-DEMO1', debitAmount: 0, creditAmount: 18000, runningBalance: 542000, vehicleRegNo: 'CG04MD1002', paymentMode: 'Cash', notes: 'EMI 1' },
    { ledgerId: 'DEMO-LED-4', customerId: 'DEMO-CUST-2', customerName: 'Suresh Yadav', customerPhone: '9826100202', date: day('2026-09-01'), transactionType: 'DEBIT', category: 'LOAN_ADVANCE', referenceNo: 'DEMO-LOAN-1003', debitAmount: 80000, creditAmount: 0, runningBalance: 80000, vehicleRegNo: 'CG04MD1003', notes: 'Refinance principal given' }
  ]);

  await ActivityLog.create([
    { logId: 'DEMO-LOG-1', action: 'CREATE', module: 'PURCHASES', description: 'Purchased Maruti Swift VXI CG04MD1001 from Ramesh Sahu', entityId: 'DEMO-PUR-1001', entityType: 'VehiclePurchase', severity: 'SUCCESS', timestamp: day('2026-11-12') },
    { logId: 'DEMO-LOG-2', action: 'CREATE', module: 'REPAIRS', description: 'Pre-delivery job card on CG04MD1001 — brake pads', entityId: 'DEMO-REP-1001', entityType: 'VehicleRepair', severity: 'INFO', timestamp: day('2026-11-18') },
    { logId: 'DEMO-LOG-3', action: 'CREATE', module: 'SALES', description: 'Sold Hyundai Creta SX CG04MD1002 to Priya Verma', entityId: 'DEMO-SALE-1002', entityType: 'VehicleSale', severity: 'SUCCESS', timestamp: day('2026-11-28') },
    { logId: 'DEMO-LOG-4', action: 'PAYMENT', module: 'FINANCE', description: 'Priya Verma EMI 1 received ₹18,000. EMI 2 bounced.', entityId: 'DEMO-FIN-1002', entityType: 'FinanceAccount', severity: 'WARNING', timestamp: day('2026-11-06') },
    { logId: 'DEMO-LOG-5', action: 'STATUS_CHANGE', module: 'TRANSFERS', description: 'CG04MD1002 transfer in process. Buyer OTP still pending.', entityId: 'DEMO-TR-1002', entityType: 'OwnershipTransfer', severity: 'WARNING', timestamp: day('2026-11-29') },
    { logId: 'DEMO-LOG-6', action: 'PAYMENT', module: 'RTO', description: 'Paid Raju Verma ₹10,000 for Swift tax/HP and Creta name correction', entityId: 'DEMO-AP-1001', entityType: 'RtoAgentPayout', severity: 'INFO', timestamp: day('2026-12-02') },
    { logId: 'DEMO-LOG-7', action: 'CREATE', module: 'LOANS', description: 'Refinance notice issued on WagonR CG04MD1003 for Suresh Yadav', entityId: 'DEMO-LOAN-1003', entityType: 'LoanRecord', severity: 'WARNING', timestamp: day('2026-11-15') }
  ]);

  const admin = await User.findOne({ username: 'admin' });
  if (!admin) {
    await User.create({ username: 'admin', passwordHash: 'admin123', name: 'Maa Durga Auto Admin', role: 'ADMIN' });
  }

  console.log('Demo ready: CG04MD1001 Swift, CG04MD1002 Creta, CG04MD1003 WagonR');
  await mongoose.disconnect();
}

main().catch((err) => {
  console.error(String(err.message || err).replace(/mongodb(\+srv)?:\/\/[^@\s]+@/gi, 'mongodb://'));
  process.exit(1);
});
