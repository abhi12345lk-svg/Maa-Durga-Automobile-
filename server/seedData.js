require('dotenv').config();
const mongoose = require('mongoose');

const Expense = require('./models/Expense');
const Vendor = require('./models/Vendor');
const Appointment = require('./models/Appointment');
const Procurement = require('./models/Procurement');
const Staff = require('./models/Staff');
const Payroll = require('./models/Payroll');
const Warranty = require('./models/Warranty');
const TestDrive = require('./models/TestDrive');
const Quotation = require('./models/Quotation');
const VehicleDocument = require('./models/VehicleDocument');
const Feedback = require('./models/Feedback');
const AppSetting = require('./models/AppSetting');
const Lead = require('./models/Lead');
const VehicleSale = require('./models/VehicleSale');
const Vehicle = require('./models/Vehicle');
const Customer = require('./models/Customer');

async function seed() {
  await mongoose.connect(process.env.MONGODB_URI);
  console.log('Connected to MongoDB Atlas for seeding...');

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

  // 2. Vendors
  const vendorCount = await Vendor.countDocuments();
  if (vendorCount === 0) {
    await Vendor.insertMany([
      { vendorId: 'VND-201', companyName: 'Bosch Automotive India Ltd', category: 'OEM Spare Parts', contactPerson: 'Rajesh Nair', phone: '+91 98334 55667', email: 'sales@bosch-auto.in', address: 'Plot 18, MIDC Industrial Area, Pune', gstNumber: '27AABCB1234F1Z8', paymentTerms: 'Net 30', status: 'Active' },
      { vendorId: 'VND-202', companyName: 'Castrol Industrial Lubricants', category: 'Lubricants & Oils', contactPerson: 'Sunil Rao', phone: '+91 98335 66778', email: 'orders@castrol.in', address: 'B-4 Commercial Complex, Mumbai', gstNumber: '27AABCC5678F1Z2', paymentTerms: 'Net 15', status: 'Active' },
      { vendorId: 'VND-203', companyName: 'Exide Industries Ltd', category: 'Batteries & Electricals', contactPerson: 'Anil Gupta', phone: '+91 98336 77889', email: 'support@exidebatteries.com', address: 'GIDC Estate, Vapi, Gujarat', gstNumber: '24AABCD9012F1Z6', paymentTerms: 'Net 30', status: 'Active' },
      { vendorId: 'VND-204', companyName: 'Apollo Tyres Regional Depot', category: 'Tyres & Rubber', contactPerson: 'Deepak Joshi', phone: '+91 98337 88990', email: 'dealers@apollotyres.com', address: 'Transport Nagar, Delhi', gstNumber: '07AABCE3456F1Z1', paymentTerms: 'Net 45', status: 'Active' }
    ]);
    console.log('Seeded Vendors.');
  }

  // 3. Expenses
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

  // 4. Appointments
  const apptCount = await Appointment.countDocuments();
  if (apptCount === 0) {
    await Appointment.insertMany([
      { appointmentId: 'APT-401', customerName: 'Arjun Kapoor', customerPhone: '+91 98111 22334', vehicleModel: 'Hyundai Creta SX (Petrol)', vin: 'VIN-CRE-2024-88', preferredDate: '2026-10-08', timeSlot: '10:00 AM - 11:30 AM', serviceBayNo: 'Bay-1 (Express Maintenance)', serviceType: 'First Periodic Service (1,000 KM)', notes: 'Check brake pedal stiffness', status: 'Confirmed' },
      { appointmentId: 'APT-402', customerName: 'Meera Deshmukh', customerPhone: '+91 98112 33445', vehicleModel: 'Tata Nexon Fearless EV', vin: 'VIN-NEX-2025-12', preferredDate: '2026-10-09', timeSlot: '02:00 PM - 03:30 PM', serviceBayNo: 'Bay-2 (Electrical & Diagnostics)', serviceType: 'Battery Calibration & Health Audit', notes: 'Software firmware update', status: 'Booked' }
    ]);
    console.log('Seeded Appointments.');
  }

  // 5. Procurement
  const procCount = await Procurement.countDocuments();
  if (procCount === 0) {
    await Procurement.insertMany([
      { poNumber: 'PO-501', supplier: 'Maruti Suzuki India Limited', model: 'Swift ZXI+ AMT (Magma Grey)', vin: 'VIN-MS-2026-091', category: 'Vehicle', purchaseCost: 820000, status: 'In Transit', notes: 'Allotted via factory stock dispatch' },
      { poNumber: 'PO-502', supplier: 'Bosch Automotive India Ltd', model: 'Front Brake Disc & Pad Kits (Bulk x50)', vin: 'SKU-BRK-500', category: 'Spare Parts', purchaseCost: 145000, status: 'Ordered', notes: 'Monthly workshop spare part requisition' }
    ]);
    console.log('Seeded Procurement.');
  }

  // 6. Warranties
  const warCount = await Warranty.countDocuments();
  if (warCount === 0) {
    await Warranty.insertMany([
      { warrantyId: 'WAR-601', policyNo: 'POL-2026-8801', vehicleName: 'Mahindra XUV700 AX7L', customerName: 'Rohan Sharma', customerPhone: '+91 98991 22334', warrantyType: 'Comprehensive', provider: 'OEM Factory Warranty', durationMonths: 36, maxCoverageAmount: 1500000, status: 'Active', terms: 'Full mechanical & electrical warranty coverage up to 100,000 KM.' },
      { warrantyId: 'WAR-602', policyNo: 'POL-2026-8802', vehicleName: 'Honda City V (Automatic)', customerName: 'Kavita Singhal', customerPhone: '+91 98992 33445', warrantyType: 'Powertrain', provider: 'Apex Shield Protection', durationMonths: 24, maxCoverageAmount: 750000, status: 'Active', terms: 'Engine and automatic gearbox comprehensive protection.' }
    ]);
    console.log('Seeded Warranties.');
  }

  // 7. Test Drives
  const tdCount = await TestDrive.countDocuments();
  if (tdCount === 0) {
    await TestDrive.insertMany([
      { testDriveId: 'TD-701', customerName: 'Aakash Verma', customerPhone: '+91 97111 88990', vehicleName: 'Skoda Slavia 1.5 TSI Monte Carlo', executiveName: 'Rajesh Sharma', scheduledDate: '2026-10-07', timeSlot: '04:00 PM', drivingLicenseNo: 'DL-0420190012345', status: 'Completed', feedback: 'Extremely impressed with suspension and high-speed stability. Discussing loan terms.', rating: 5 },
      { testDriveId: 'TD-702', customerName: 'Sanjay Rawat', customerPhone: '+91 97112 99001', vehicleName: 'Kia Seltos GTX+ Dark Edition', executiveName: 'Rajesh Sharma', scheduledDate: '2026-10-09', timeSlot: '11:30 AM', drivingLicenseNo: 'MH-0220200054321', status: 'Scheduled', feedback: '', rating: 5 }
    ]);
    console.log('Seeded Test Drives.');
  }

  // 8. Quotations & Estimates
  const quoCount = await Quotation.countDocuments();
  if (quoCount === 0) {
    await Quotation.insertMany([
      { quotationNo: 'QUO-801', customerName: 'Neeraj Saxena', customerPhone: '+91 98222 11223', vehicleName: 'Hyundai Venue SX 1.0 Turbo', exShowroomPrice: 1100000, rtoCharges: 115000, insuranceAmount: 42000, accessoriesAmount: 18000, discountAmount: 25000, onRoadPrice: 1250000, status: 'Accepted', notes: 'Diwali special quotation with fast delivery commit' },
      { quotationNo: 'QUO-802', customerName: 'Deepak Chopra', customerPhone: '+91 98223 22334', vehicleName: 'Toyota Urban Cruiser Hyryder Hybrid', exShowroomPrice: 1650000, rtoCharges: 172000, insuranceAmount: 58000, accessoriesAmount: 22000, discountAmount: 15000, onRoadPrice: 1887000, status: 'Sent', notes: 'Loan pre-approved via HDFC Bank' }
    ]);
    console.log('Seeded Quotations.');
  }

  // 9. Vehicle Documents
  const docCount = await VehicleDocument.countDocuments();
  if (docCount === 0) {
    const sampleVeh = await Vehicle.findOne();
    const vehId = sampleVeh ? sampleVeh.vehicleId : 'VEH-SAMPLE-01';
    const vehName = sampleVeh ? `${sampleVeh.make} ${sampleVeh.model}` : 'Maruti Swift VXI';
    await VehicleDocument.insertMany([
      { docId: 'DOC-901', vehicleId: vehId, vehicleName: vehName, entity_type: 'VEHICLE', title: 'Original RC Smart Card', doc_type: 'RC', docNumber: 'MH02EE8821', issueDate: '2023-04-12', expiryDate: '2038-04-11', status: 'Valid' },
      { docId: 'DOC-902', vehicleId: vehId, vehicleName: vehName, entity_type: 'VEHICLE', title: 'Comprehensive 1-Year Insurance Policy', doc_type: 'INSURANCE', docNumber: 'ICICI-LOMB-2026-99', issueDate: '2026-05-01', expiryDate: '2027-04-30', status: 'Valid' },
      { docId: 'DOC-903', vehicleId: vehId, vehicleName: vehName, entity_type: 'VEHICLE', title: 'Pollution Under Control (PUC)', doc_type: 'PUC', docNumber: 'PUC-MH-2026-44', issueDate: '2026-08-10', expiryDate: '2027-02-09', status: 'Valid' }
    ]);
    console.log('Seeded Vehicle Documents.');
  }

  // 10. Feedback
  const fbCount = await Feedback.countDocuments();
  if (fbCount === 0) {
    await Feedback.insertMany([
      { feedbackId: 'FB-1001', customerName: 'Vikram Mehta', customerPhone: '+91 98765 43210', serviceType: 'Vehicle Purchase', rating: 5, comments: 'Flawless delivery ceremony, vehicle polished to perfection and RC transfer explained clearly.', executiveName: 'Rajesh Sharma' },
      { feedbackId: 'FB-1002', customerName: 'Sunita Roy', customerPhone: '+91 98765 54321', serviceType: 'Periodic Service', rating: 5, comments: 'On-time delivery from workshop and genuine parts fitted without unnecessary billing.', executiveName: 'Suresh Kumar' }
    ]);
    console.log('Seeded Feedback.');
  }

  // 11. Leads (CRM)
  const leadCount = await Lead.countDocuments();
  if (leadCount === 0) {
    await Lead.insertMany([
      { leadId: 'ENQ-201', customerName: 'Gaurav Kulkarni', customerPhone: '+91 98199 11223', vehicleInterest: 'Mahindra Scorpio-N Z8L 4x4', budget: 2400000, priceQuoted: 2380000, status: 'Hot', notes: 'Immediate booking subject to trade-in evaluation of old Brezza', leadSource: 'Walk-in Showroom' },
      { leadId: 'ENQ-202', customerName: 'Tanvi Shah', customerPhone: '+91 98199 22334', vehicleInterest: 'Honda Elevate ZX CVT', budget: 1600000, priceQuoted: 1590000, status: 'Warm', notes: 'Test drive completed, waiting for loan sanction letter', leadSource: 'Google Ad Campaign' },
      { leadId: 'ENQ-203', customerName: 'Rajendra Prasad', customerPhone: '+91 98199 33445', vehicleInterest: 'Toyota Innova Hycross GX', budget: 2200000, priceQuoted: 2175000, status: 'Won', notes: 'Converted to Sale Order SALE-OCT-01', leadSource: 'Referral' }
    ]);
    console.log('Seeded Leads.');
  }

  // 12. Sales Orders & Invoices
  const saleCount = await VehicleSale.countDocuments();
  if (saleCount === 0) {
    const veh = await Vehicle.findOne();
    const vehId = veh ? veh.vehicleId : 'VEH-SALE-01';
    const vehName = veh ? `${veh.make} ${veh.model}` : 'Toyota Innova Hycross GX';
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
        status: 'Pending',
        saleDate: new Date(),
        notes: 'Commercial delivery scheduled with temp registration.'
      }
    ]);
    console.log('Seeded Sales Orders.');
  }

  // 13. Settings
  const settingsCount = await AppSetting.countDocuments();
  if (settingsCount === 0) {
    await AppSetting.create({
      dealershipName: 'Apex Horizon Motors Dealership',
      tagline: 'Authorized Multi-Brand Automobile Dealership & Service Center',
      gstNumber: '27AABCA1234F1Z8',
      contactEmail: 'contact@apexhorizon.com',
      contactPhone: '+91 98200 12345',
      address: 'Plot 42, Automobile Hub, Mumbai, MH - 400001',
      defaultGstRate: 28,
      serviceGstRate: 18,
      currency: 'INR'
    });
    console.log('Seeded App Settings.');
  }

  console.log('All collections verified and seeded successfully!');
  await mongoose.disconnect();
}

seed().catch(err => {
  console.error('Seed Error:', err);
  process.exit(1);
});
