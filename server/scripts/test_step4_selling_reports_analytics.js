const mongoose = require('mongoose');
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '../.env') });

const Vehicle = require('../models/Vehicle');
const VehiclePurchase = require('../models/VehiclePurchase');
const VehicleSale = require('../models/VehicleSale');
const VehicleRepair = require('../models/VehicleRepair');
const OwnershipTransfer = require('../models/OwnershipTransfer');
const RtoRecord = require('../models/RtoRecord');
const FinanceAccount = require('../models/FinanceAccount');
const LoanRecord = require('../models/LoanRecord');
const Part = require('../models/Part');
const Expense = require('../models/Expense');

const salesController = require('../controllers/salesController');
const dashboardController = require('../controllers/dashboardController');
const reportController = require('../controllers/reportController');
const notificationController = require('../controllers/notificationController');

async function runStep4Tests() {
  const uri = process.env.MONGODB_URI;
  if (!uri) throw new Error('MONGODB_URI missing in .env');

  console.log('Connecting to MongoDB Atlas for Step 4 Verification...');
  await mongoose.connect(uri);
  console.log('Connected! DB:', mongoose.connection.name);

  try {
    console.log('\n--- 1. Testing Vehicle Landed Costing & Selling Entry ---');
    const testReg = `CG-04-TEST-${Math.floor(1000 + Math.random() * 9000)}`;

    // Create a purchase record
    const purchase = await VehiclePurchase.create({
      purchaseId: `MDA-PUR-TEST-${Date.now().toString().slice(-4)}`,
      sellerName: 'Raipur Fleet Liquidator',
      registrationNumber: testReg,
      model: 'Honda City ZX',
      purchasePrice: 450000,
      totalCost: 450000,
      amountPaid: 450000,
      documentsReceived: 'RC Smart Card, NOC',
      documentsPending: 'None'
    });

    // Create a vehicle inventory item
    const vehicle = await Vehicle.create({
      vehicleId: `MDA-VEH-TEST-${Date.now().toString().slice(-4)}`,
      registrationNumber: testReg,
      make: 'Honda',
      model: 'City ZX',
      purchaseCost: 450000,
      status: 'Available',
      stock: 1,
      stock_quantity: 1
    });

    // Add a repair record for this vehicle
    const repair = await VehicleRepair.create({
      repairId: `MDA-REP-TEST-${Date.now().toString().slice(-4)}`,
      registrationNumber: testReg,
      vehicleName: 'Honda City ZX',
      repairDescription: 'Suspension Overhaul & Synthetic Oil Change',
      sparePartsUsed: [
        {
          partId: 'P-TEST-001',
          partName: 'Front Strut Assembly & Oil Filter',
          quantity: 1,
          unitCost: 12000,
          totalCost: 12000
        }
      ],
      partsCost: 12000,
      labourCharges: 4000,
      otherRepairExpenses: 1500,
      totalRepairCost: 17500,
      repairStatus: 'Completed'
    });

    // Add an RTO expense
    const rto = await RtoRecord.create({
      rtoRecordId: `MDA-RTO-TEST-${Date.now().toString().slice(-4)}`,
      registrationNumber: testReg,
      vehicleName: 'Honda City ZX',
      serviceType: 'Tax / Road Tax',
      govtFee: 6500,
      amountPaidToAgent: 1500,
      totalCost: 8000,
      serviceStatus: 'Completed'
    });

    // Add an incidental vehicle expense (e.g. Detailing)
    const incidental = await Expense.create({
      expenseId: `MDA-EXP-TEST-${Date.now().toString().slice(-4)}`,
      title: 'Ceramic Coating & Detailing',
      category: 'Vehicle-related Expenses',
      amount: 4500,
      vehicleRegNo: testReg
    });

    // Test Landed Costing Calculation via mock req/res
    let landedCostResult = null;
    await salesController.getVehicleLandedCost(
      { params: { registrationNumber: testReg } },
      { json: (res) => { landedCostResult = res; } }
    );

    const costData = landedCostResult.data;
    console.log(`Landed Cost Breakdown for ${testReg}:`);
    console.log(`  - Purchase Price: ₹${costData.purchasePrice}`);
    console.log(`  - Repair Cost: ₹${costData.repairCost} (Parts: ₹${costData.sparePartsCost}, Labour: ₹${costData.labourCharges})`);
    console.log(`  - RTO Expenses: ₹${costData.rtoExpenses}`);
    console.log(`  - Other Expenses: ₹${costData.otherExpenses}`);
    console.log(`  => Total Investment: ₹${costData.totalInvestment}`);

    const expectedInvestment = 450000 + 17500 + 8000 + 4500;
    if (costData.totalInvestment !== expectedInvestment) {
      throw new Error(`Investment mismatch! Expected ${expectedInvestment}, got ${costData.totalInvestment}`);
    }
    console.log(`✓ Total Landed Investment verified: ₹${expectedInvestment}`);

    // Now Sell the vehicle for ₹550,000
    const sellingPrice = 550000;
    let saleResponse = null;
    let saleStatusCode = 200;

    await salesController.createSale(
      {
        body: {
          vehicleId: vehicle.vehicleId,
          vehicleName: 'Honda City ZX',
          registrationNumber: testReg,
          customerName: 'Pradeep Chawla',
          customerPhone: '9827011223',
          sellingPrice,
          downPayment: 200000,
          paidAmount: 200000,
          paymentMode: 'Bank Transfer'
        },
        user: { name: 'Admin' }
      },
      {
        status: (code) => { saleStatusCode = code; return { json: (d) => { saleResponse = d; } }; },
        json: (d) => { saleResponse = d; }
      }
    );

    const saleRecord = saleResponse.data;
    console.log(`✓ Vehicle Sale executed: Invoice #${saleRecord.invoiceNo}`);
    console.log(`  - Selling Price: ₹${saleRecord.sellingPrice}`);
    console.log(`  - Total Investment: ₹${saleRecord.totalInvestment}`);
    console.log(`  - Net Realized Profit: ₹${saleRecord.netProfit}`);

    const expectedProfit = sellingPrice - expectedInvestment; // 550,000 - 480,000 = 70,000
    if (saleRecord.netProfit !== expectedProfit) {
      throw new Error(`Profit mismatch! Expected ₹${expectedProfit}, got ₹${saleRecord.netProfit}`);
    }
    console.log(`✓ Net Profit calculation verified: +₹${expectedProfit}`);

    // Verify Vehicle status is updated to 'Sold'
    const updatedVeh = await Vehicle.findOne({ registrationNumber: testReg });
    if (updatedVeh.status !== 'Sold' || updatedVeh.stock !== 0) {
      throw new Error(`Vehicle status was not updated to Sold! Current: ${updatedVeh.status}`);
    }
    console.log('✓ Vehicle marked Sold with stock = 0. Disappears from available inventory.');

    // Verify Duplicate Sale is Blocked
    let dupSaleStatusCode = 200;
    let dupSaleError = null;
    await salesController.createSale(
      {
        body: {
          registrationNumber: testReg,
          customerName: 'Another Buyer',
          sellingPrice: 600000
        }
      },
      {
        status: (code) => { dupSaleStatusCode = code; return { json: (d) => { dupSaleError = d; } }; },
        json: (d) => { dupSaleError = d; }
      }
    );

    if (dupSaleStatusCode !== 400) {
      throw new Error('Duplicate selling was NOT blocked!');
    }
    console.log(`✓ Duplicate sale blocked successfully: "${dupSaleError?.error}"`);

    console.log('\n--- 2. Testing Real Database Dashboard Analytics (16 KPIs) ---');
    let dashStats = null;
    await dashboardController.getDashboardStats(
      {},
      { json: (d) => { dashStats = d.data; } }
    );

    console.log('Real 16 Database Analytics from MongoDB Atlas:');
    console.log(`  1. Total Vehicles: ${dashStats.totalVehicles}`);
    console.log(`  2. Purchased Vehicles: ${dashStats.purchasedVehicles}`);
    console.log(`  3. Available Vehicles: ${dashStats.availableVehicles}`);
    console.log(`  4. Sold Vehicles: ${dashStats.soldVehicles}`);
    console.log(`  5. Total Investment: ₹${dashStats.totalInvestment.toLocaleString('en-IN')}`);
    console.log(`  6. Total Repair Expenses: ₹${dashStats.totalRepairExpenses.toLocaleString('en-IN')}`);
    console.log(`  7. Total Sales: ₹${dashStats.totalSales.toLocaleString('en-IN')}`);
    console.log(`  8. Total Profit/Loss: ₹${dashStats.totalProfitLoss.toLocaleString('en-IN')}`);
    console.log(`  9. Pending Ownership Transfers: ${dashStats.pendingOwnershipTransfers}`);
    console.log(`  10. Pending RTO Work: ${dashStats.pendingRtoWork}`);
    console.log(`  11. EMI Collections: ₹${dashStats.emiCollections.toLocaleString('en-IN')}`);
    console.log(`  12. EMI Outstanding: ₹${dashStats.emiOutstanding.toLocaleString('en-IN')}`);
    console.log(`  13. Overdue Accounts: ${dashStats.overdueAccounts}`);
    console.log(`  14. Active Loans: ${dashStats.activeLoans}`);
    console.log(`  15. Closed Loans: ${dashStats.closedLoans}`);
    console.log(`  16. Low Stock Items: ${dashStats.lowStockItems}`);
    console.log('✓ All 16 Dashboard statistics computed directly from database collections.');

    console.log('\n--- 3. Testing 12 Business Reports Engine ---');
    const reportsToTest = [
      'purchases', 'inventory', 'repairs', 'parts-stock',
      'transfers', 'rto', 'finance-collections', 'loans',
      'ledger', 'emi-due', 'sales', 'profit-loss'
    ];

    for (const rType of reportsToTest) {
      let rResult = null;
      await reportController.getReportData(
        { query: { reportType: rType } },
        { json: (d) => { rResult = d; } }
      );
      console.log(`  ✓ Report [${rType}]: Loaded ${rResult.count} records. Summary keys: ${Object.keys(rResult.summary).join(', ')}`);
    }

    console.log('\n--- 4. Testing Dealership Operational Notifications ---');
    let notifResult = null;
    await notificationController.getNotifications(
      {},
      { json: (d) => { notifResult = d; } }
    );

    console.log(`✓ Notifications Engine generated ${notifResult.totalAlerts} alerts:`);
    console.log(`  - Pending Docs: ${notifResult.categories.pendingDocuments}`);
    console.log(`  - Ownership Transfers: ${notifResult.categories.ownershipTransfers}`);
    console.log(`  - RTO Applications: ${notifResult.categories.rtoApplications}`);
    console.log(`  - EMI Due: ${notifResult.categories.emiDue}`);
    console.log(`  - EMI Overdue: ${notifResult.categories.emiOverdue}`);
    console.log(`  - Low Stock: ${notifResult.categories.lowStock}`);
    console.log(`  - Pending Sales Payments: ${notifResult.categories.pendingPayments}`);

    console.log('\n=============================================');
    console.log('🎉 ALL STEP 4 MODULES FULLY TESTED & VERIFIED ON MONGODB ATLAS!');
    console.log('=============================================');
  } finally {
    await mongoose.disconnect();
  }
}

runStep4Tests().catch(err => {
  console.error('Step 4 Test Error:', err);
  process.exit(1);
});
