require('dotenv').config();
const mongoose = require('mongoose');

const Expense = require('./models/Expense');
const Staff = require('./models/Staff');
const VehicleDocument = require('./models/VehicleDocument');
const AppSetting = require('./models/AppSetting');
const VehicleSale = require('./models/VehicleSale');
const Vehicle = require('./models/Vehicle');
const Customer = require('./models/Customer');

async function seed() {
  const uri = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/dealership';
  await mongoose.connect(uri);
  console.log('Connected to MongoDB Atlas for seeding core collections...');

  // 1. Staff
  const staffCount = await Staff.countDocuments();
  if (staffCount === 0) {
    await Staff.insertMany([
      { staffId: 'STF-101', name: 'Rajesh Sharma', role: 'Sales General Manager', department: 'Sales & Client Advisory', email: 'rajesh@maadurgaauto.in', phone: '+91 98201 11223', salesClosed: 14, revenueGenerated: 18500000, salary: 85000 },
      { staffId: 'STF-102', name: 'Vikram Malhotra', role: 'Lead Technical Inspector', department: 'Quality & Inspection', email: 'vikram@maadurgaauto.in', phone: '+91 98202 22334', salesClosed: 0, revenueGenerated: 0, salary: 55000 },
      { staffId: 'STF-103', name: 'Suresh Kumar', role: 'Chief Service Advisor', department: 'Workshop & Repairs', email: 'suresh@maadurgaauto.in', phone: '+91 98203 33445', salesClosed: 0, revenueGenerated: 450000, salary: 60000 },
      { staffId: 'STF-104', name: 'Priya Sharma', role: 'Senior Accounts Officer', department: 'Finance & Accounts', email: 'priya@maadurgaauto.in', phone: '+91 98204 44556', salesClosed: 0, revenueGenerated: 0, salary: 50000 }
    ]);
    console.log('Seeded Staff members.');
  }

  // 2. Expenses (Cashbook payouts)
  const expCount = await Expense.countDocuments();
  if (expCount === 0) {
    await Expense.insertMany([
      { expenseId: 'EXP-301', title: 'Main Showroom Rent (October)', category: 'Showroom Rent', amount: 125000, payment_mode: 'Bank Transfer', vendor_or_payee: 'City Centre Realty', status: 'Approved', notes: 'Prime showroom floor lease' },
      { expenseId: 'EXP-302', title: 'Commercial Electricity Bill', category: 'Electricity & Utilities', amount: 34500, payment_mode: 'Net Banking', vendor_or_payee: 'Adani Electricity', status: 'Approved', notes: 'HVAC and floodlights consumption' },
      { expenseId: 'EXP-303', title: 'Festive Digital Campaign Ads', category: 'Marketing & Ads', amount: 48000, payment_mode: 'Credit Card', vendor_or_payee: 'Meta & Google Ads', status: 'Approved', notes: 'Diwali promotional discount push' },
      { expenseId: 'EXP-304', title: 'Workshop Detailing Compounds & Wax', category: 'Workshop Consumables', amount: 16500, payment_mode: 'UPI', vendor_or_payee: '3M Car Care Supplies', status: 'Approved', notes: 'PDI ceramic polish stock replenishment' }
    ]);
    console.log('Seeded Expenses.');
  }

  // 3. Vehicle Documents
  const docCount = await VehicleDocument.countDocuments();
  if (docCount === 0) {
    const sampleVeh = await Vehicle.findOne();
    const vehId = sampleVeh ? sampleVeh.vehicleId : 'VEH-SAMPLE-01';
    const vehName = sampleVeh ? `${sampleVeh.make || sampleVeh.brand} ${sampleVeh.model}` : 'Maruti Swift VXI';
    await VehicleDocument.insertMany([
      { docId: 'DOC-901', vehicleId: vehId, vehicleName: vehName, entity_type: 'VEHICLE', title: 'Original RC Smart Card', doc_type: 'RC', docNumber: 'CG04EE8821', issueDate: '2023-04-12', expiryDate: '2038-04-11', status: 'Valid' },
      { docId: 'DOC-902', vehicleId: vehId, vehicleName: vehName, entity_type: 'VEHICLE', title: 'Comprehensive 1-Year Insurance Policy', doc_type: 'INSURANCE', docNumber: 'ICICI-LOMB-2026-99', issueDate: '2026-05-01', expiryDate: '2027-04-30', status: 'Valid' },
      { docId: 'DOC-903', vehicleId: vehId, vehicleName: vehName, entity_type: 'VEHICLE', title: 'Pollution Under Control (PUC)', doc_type: 'PUC', docNumber: 'PUC-CG-2026-44', issueDate: '2026-08-10', expiryDate: '2027-02-09', status: 'Valid' }
    ]);
    console.log('Seeded Vehicle Documents.');
  }

  // 4. Sales Orders & Invoices
  const saleCount = await VehicleSale.countDocuments();
  if (saleCount === 0) {
    const veh = await Vehicle.findOne();
    const vehId = veh ? veh.vehicleId : 'VEH-SALE-01';
    const vehName = veh ? `${veh.make || veh.brand} ${veh.model}` : 'Toyota Innova Hycross GX';
    await VehicleSale.insertMany([
      {
        saleId: 'SALE-OCT-01',
        invoiceNo: 'INV-2026-1001',
        customerName: 'Rajendra Prasad',
        customerPhone: '+91 98199 33445',
        vehicleId: vehId,
        vehicleName: vehName,
        salePrice: 2175000,
        totalAmount: 2175000,
        downPayment: 500000,
        paidAmount: 500000,
        balanceDue: 1675000,
        paymentMode: 'Bank Transfer / RTGS',
        status: 'Completed',
        saleDate: new Date(),
        notes: 'Commercial delivery scheduled with temp registration.'
      }
    ]);
    console.log('Seeded Sales Orders.');
  }

  // 5. Settings
  const settingsCount = await AppSetting.countDocuments();
  if (settingsCount === 0) {
    await AppSetting.create({
      dealershipName: 'Maa Durga Automobile',
      tagline: 'Authorized Multi-Brand Dealership & Refurbishment Center',
      gstNumber: '22AABCM1234F1Z8',
      contactEmail: 'contact@maadurgaauto.in',
      contactPhone: '+91 98200 12345',
      address: 'Bilaspur Road, Fafadih, Raipur, CG - 492001',
      defaultGstRate: 28,
      serviceGstRate: 18,
      currency: 'INR'
    });
    console.log('Seeded App Settings.');
  }

  console.log('All core collections verified and seeded successfully!');
  await mongoose.disconnect();
}

seed().catch(err => {
  console.error('Seed Error:', err);
  process.exit(1);
});
