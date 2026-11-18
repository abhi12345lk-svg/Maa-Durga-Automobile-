require('dotenv').config();
const mongoose = require('mongoose');
const fs = require('fs');
const path = require('path');

const Part = require('./models/Part');
const JobCard = require('./models/JobCard');
const Payroll = require('./models/Payroll');
const ServiceBill = require('./models/ServiceBill');
const FinanceAccount = require('./models/FinanceAccount');
const PaperFinance = require('./models/PaperFinance');
const Payment = require('./models/Payment');
const VehicleSale = require('./models/VehicleSale');

async function seedMissing() {
  const uri = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/dealership';
  await mongoose.connect(uri);
  console.log('Connected to MongoDB for syncing missing modules...');

  // Read initialData.js
  const clientDataPath = path.resolve(__dirname, '../client/src/api/initialData.js');
  let data = {};
  if (fs.existsSync(clientDataPath)) {
    const raw = fs.readFileSync(clientDataPath, 'utf8');
    const jsonStr = raw.replace(/^export const initialData =\s*/, '').replace(/;\s*$/, '');
    try {
      data = JSON.parse(jsonStr);
      console.log('Successfully loaded initialData.js');
    } catch (e) {
      console.error('Error parsing initialData:', e.message);
    }
  }

  // 1. Parts
  const partsCount = await Part.countDocuments();
  if (partsCount < 5 && data.parts && data.parts.length > 0) {
    console.log(`Seeding ${data.parts.length} Spare Parts...`);
    for (const p of data.parts) {
      await Part.findOneAndUpdate(
        { partId: p.id || p.part_number },
        {
          partId: p.id || p.part_number,
          partNo: p.part_number || p.partNo,
          name: p.name || p.partName,
          category: p.category,
          compatibleModel: p.compatible_models || p.compatibleModel,
          stock: p.stock_quantity !== undefined ? p.stock_quantity : (p.stock || 5),
          currentStock: p.stock_quantity !== undefined ? p.stock_quantity : (p.stock || 5),
          unitCost: p.unit_cost || p.unitCost || 0,
          sellingPrice: p.selling_price || p.sellingPrice || 0,
          supplier: p.supplier_name || p.supplier || 'OEM Parts',
          location: p.shelf_location || p.location || 'Bay-A1'
        },
        { upsert: true }
      );
    }
  }

  // 2. Job Cards
  const jcCount = await JobCard.countDocuments();
  if (jcCount === 0 && data.jobCards && data.jobCards.length > 0) {
    console.log(`Seeding ${data.jobCards.length} Workshop Job Cards...`);
    for (const j of data.jobCards) {
      await JobCard.create({
        jobCardId: j.id || j.job_card_number,
        jobCardNumber: j.job_card_number || j.ticket_number || `JC-${Date.now()}`,
        vehicleName: j.vehicle_model || 'Vehicle',
        vin: j.vin || '',
        customerName: j.customer_name || 'Customer',
        technicianName: j.technician_name || 'Master Technician',
        jobType: 'General Maintenance',
        complaint: 'Scheduled 10,000 KM Periodic Service & Inspection',
        bayNumber: j.bay_number || 'Bay-1',
        labourCost: j.labor_charges || 2500,
        totalPartsCost: j.parts_total_cost || 0,
        totalBill: j.total_service_cost || (j.labor_charges || 2500),
        status: j.status || 'In Progress'
      });
    }
  }

  // 3. Payroll
  const payCount = await Payroll.countDocuments();
  if (payCount === 0 && data.payroll && data.payroll.length > 0) {
    console.log(`Seeding ${data.payroll.length} Payroll Records...`);
    for (const py of data.payroll) {
      await Payroll.create({
        payrollId: py.id || `PAY-${Date.now()}`,
        staff_id: py.staff_id || 'STF-101',
        staff_name: py.staff_name || 'Staff Member',
        payroll_period: py.month || py.payroll_period || '2026-10',
        base_salary: py.base_salary || 50000,
        sales_incentive: py.incentive || py.sales_incentive || 0,
        allowances: py.bonus || py.allowances || 0,
        deductions: py.deductions || 0,
        net_salary: py.net_pay || py.net_salary || 50000,
        payment_mode: py.payment_method || 'Direct Bank Transfer',
        status: py.status || 'Paid',
        payment_date: py.payment_date || '2026-10-01'
      });
    }
  }

  // 4. Sales Orders if only 1 exists
  const salesCount = await VehicleSale.countDocuments();
  if (salesCount <= 1 && data.sales && data.sales.length > 0) {
    console.log(`Seeding additional Sales Orders from data...`);
    for (const s of data.sales.slice(0, 10)) {
      await VehicleSale.findOneAndUpdate(
        { saleId: s.id || s.sale_order_number },
        {
          saleId: s.id || s.sale_order_number,
          invoiceNo: s.invoice_number || `INV-${s.sale_order_number}`,
          customerName: s.customer_name || 'Customer',
          customerPhone: s.customer_phone || '+91 98000 00000',
          vehicleName: s.vehicle_name || 'Vehicle',
          salePrice: s.base_price || 1500000,
          totalAmount: s.total_amount || 1770000,
          paidAmount: s.paid_amount || 1770000,
          balanceDue: s.balance_due || 0,
          paymentMode: s.payment_method || 'Bank Transfer',
          status: s.status || 'Completed',
          saleDate: s.booking_date ? new Date(s.booking_date) : new Date()
        },
        { upsert: true }
      );
    }
  }

  // 5. Payments if only 1 exists
  const paymCount = await Payment.countDocuments();
  if (paymCount <= 1 && data.payments && data.payments.length > 0) {
    console.log(`Seeding Payments from data...`);
    for (const p of data.payments.slice(0, 10)) {
      await Payment.create({
        paymentId: p.id || `PAYM-${Date.now()}`,
        receiptNo: p.receipt_number || `REC-${Date.now()}`,
        customerName: p.customer_name || 'Customer',
        amount: p.amount || 250000,
        paymentMode: p.payment_method || 'NEFT / RTGS',
        paymentDate: p.payment_date ? new Date(p.payment_date) : new Date(),
        status: 'Success'
      });
    }
  }

  console.log('Module sync completed successfully!');
  await mongoose.disconnect();
}

seedMissing().catch(e => {
  console.error('Seed error:', e);
  process.exit(1);
});
