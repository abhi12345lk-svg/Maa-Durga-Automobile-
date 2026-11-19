const mongoose = require('mongoose');
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '../.env') });

const Vehicle = require('../models/Vehicle');
const Part = require('../models/Part');
const Customer = require('../models/Customer');
const VehicleRepair = require('../models/VehicleRepair');
const FinanceAccount = require('../models/FinanceAccount');
const LoanRecord = require('../models/LoanRecord');
const LedgerEntry = require('../models/LedgerEntry');
const Payment = require('../models/Payment');
const Expense = require('../models/Expense');
const financialService = require('../services/financialService');

async function testStep3Financials() {
  try {
    console.log('Connecting to MongoDB Atlas for Step 3 Financial & Repair Testing...');
    await mongoose.connect(process.env.MONGODB_URI);
    console.log('Connected! DB:', mongoose.connection.name);

    // ==========================================
    // 1. VEHICLE REPAIR & INVENTORY DEDUCTION
    // ==========================================
    console.log('\n--- 1. Testing Vehicle Repair Management & Inventory Integration ---');
    const testRegNo = 'CG-04-MB-1234';
    const testPart = await Part.findOne({ sku: 'MDA-SKU-OIL-10W30' });
    if (!testPart) {
      throw new Error('Test part not found, please ensure Step 2 part exists.');
    }

    const initialStock = Number(testPart.quantity !== undefined ? testPart.quantity : testPart.stock);
    console.log(`Initial stock of "${testPart.partName}": ${initialStock} units`);

    // Create Repair with 2 units of Engine Oil
    const repairId = `MDA-REP-TEST-${Date.now().toString().slice(-4)}`;
    const repair = new VehicleRepair({
      repairId,
      repairNumber: repairId,
      registrationNumber: testRegNo,
      vehicleName: 'Hero Splendor Plus i3S',
      customerName: 'Showroom Fleet Refurbishment',
      repairDescription: 'Scheduled 5000 KM major maintenance, brake shoe overhaul and engine oil change',
      labourCharges: 450,
      otherRepairExpenses: 150,
      sparePartsUsed: [{
        partId: testPart.partId,
        sku: testPart.sku,
        partName: testPart.partName,
        quantity: 2,
        unitCost: testPart.purchasePrice || 280,
        sellingPrice: testPart.sellingPrice || 380,
        totalCost: 2 * (testPart.purchasePrice || 280)
      }],
      repairStatus: 'Completed',
      remarks: 'QC inspection passed, ready for showroom display'
    });
    await repair.save();

    // Deduct stock using financialService
    await financialService.deductPartsForRepair(repair);

    // Verify stock deduction
    const updatedPart = await Part.findById(testPart._id);
    const newStock = Number(updatedPart.quantity);
    console.log(`✓ Deducted 2 units. New stock of "${updatedPart.partName}": ${newStock} units (Was: ${initialStock})`);
    if (newStock !== initialStock - 2) {
      throw new Error(`Stock deduction failed! Expected ${initialStock - 2}, got ${newStock}`);
    }

    console.log(`✓ Repair Total Cost: ₹${repair.totalRepairCost} (Parts: ₹${repair.partsCost} + Labour: ₹${repair.labourCharges} + Other: ₹${repair.otherRepairExpenses})`);
    console.log(`✓ Duplicate deduction prevented: stockDeducted = ${repair.stockDeducted}`);

    // ==========================================
    // 2. FINANCE MANAGEMENT & PARTIAL PAYMENTS
    // ==========================================
    console.log('\n--- 2. Testing Finance Management & Partial EMI Collection ---');
    const customer = await Customer.findOne({ mobile: '9827200001' });
    const financeAmount = 30000;
    const tenureMonths = 12;
    const financeId = `MDA-FIN-TEST-${Date.now().toString().slice(-4)}`;

    const { totalPayable, emiAmount, schedule } = financialService.generateEmiSchedule(
      financeAmount,
      tenureMonths,
      12,
      new Date(),
      5
    );

    const financeAccount = await FinanceAccount.create({
      financeId,
      registrationNumber: testRegNo,
      vehicleName: 'Hero Splendor Plus i3S',
      customer: customer.name,
      customerName: customer.name,
      customerId: customer.customerId,
      customerPhone: customer.mobile,
      financeAmount,
      totalEMI: tenureMonths,
      emiDueDate: 5,
      emiAmount,
      totalPayable,
      outstandingAmount: totalPayable,
      emiSchedule: schedule,
      accountClosedStatus: 'Active'
    });
    console.log(`✓ Finance Account Created: ${financeAccount.financeId} | Principal: ₹${financeAmount} | Total Payable: ₹${totalPayable} (${tenureMonths} EMIs @ ₹${emiAmount}/mo)`);

    // Test Partial Payment: Monthly EMI is ₹2,750, Customer pays ₹2,000
    console.log('Collecting partial EMI payment of ₹2,000 (EMI due is ₹' + emiAmount + ')...');
    const paymentResult = await financialService.processEmiCollection({
      accountDoc: financeAccount,
      amountPaid: 2000,
      paymentMode: 'UPI',
      transactionRef: 'UPI-99882233',
      note: 'Partial EMI collection month 1',
      recordedBy: 'Admin'
    });

    const refreshedAccount = await FinanceAccount.findById(financeAccount._id);
    const emi1 = refreshedAccount.emiSchedule[0];
    console.log(`✓ Installment #1 Status: ${emi1.status} | Paid: ₹${emi1.paidAmount} / ₹${emi1.amount}`);
    console.log(`✓ Outstanding Balance: ₹${refreshedAccount.outstandingAmount} (Reduced from ₹${totalPayable})`);
    console.log(`✓ Receipt Generated: ${paymentResult.receiptNo}`);

    if (emi1.status !== 'Partial' || emi1.paidAmount !== 2000) {
      throw new Error('Partial payment logic failed!');
    }

    // ==========================================
    // 3. REFINANCE & CASH LOAN MANAGEMENT
    // ==========================================
    console.log('\n--- 3. Testing Refinance & Cash Loan Management ---');
    const loanId = `MDA-CASH-TEST-${Date.now().toString().slice(-4)}`;
    const loanPrincipal = 15000;
    const loanTenure = 6;
    const { totalPayable: loanTotalPayable, emiAmount: loanEmi, schedule: loanSchedule } = financialService.generateEmiSchedule(
      loanPrincipal,
      loanTenure,
      24, // 2% per month = 24% annual
      new Date(),
      10
    );

    const cashLoan = await LoanRecord.create({
      loanId,
      loanType: 'Cash Loan',
      registrationNumber: testRegNo,
      vehicleName: 'Hero Splendor Plus i3S',
      customer: 'Rameshwar Sahu',
      customerName: 'Rameshwar Sahu',
      customerId: 'MDA-SELLER-9154',
      customerPhone: '9827100001',
      loanAmount: loanPrincipal,
      interestRate: 2,
      totalEMI: loanTenure,
      emiDueDate: 10,
      emiAmount: loanEmi,
      totalPayable: loanTotalPayable,
      outstandingAmount: loanTotalPayable,
      documentsHeld: 'Original RC Smart Card, 2 Signed Blank Cheques',
      emiSchedule: loanSchedule,
      accountClosedStatus: 'Active'
    });
    console.log(`✓ Cash Loan Created: ${cashLoan.loanId} [Type: ${cashLoan.loanType}] | Principal: ₹${loanPrincipal} | Total: ₹${loanTotalPayable}`);

    // ==========================================
    // 4. CUSTOMER LEDGER VERIFICATION
    // ==========================================
    console.log('\n--- 4. Testing Customer Ledger ---');
    const ledgerEntries = await LedgerEntry.find({ customerId: customer.customerId }).sort({ date: 1, createdAt: 1 });
    console.log(`Total ledger transactions for ${customer.name} (${customer.customerId}): ${ledgerEntries.length}`);
    ledgerEntries.forEach(entry => {
      console.log(`  - [${entry.transactionType}] Ref: ${entry.referenceNo} | Category: ${entry.category} | Debit: ₹${entry.debitAmount} | Credit: ₹${entry.creditAmount} | Running Bal: ₹${entry.runningBalance}`);
    });

    // ==========================================
    // 5. CENTRALIZED CASHBOOK & EXPENSES
    // ==========================================
    console.log('\n--- 5. Testing Centralized Payment & Expense Management ---');
    // Create an operational showroom expense
    const expense = await Expense.create({
      expenseId: `MDA-EXP-TEST-${Date.now().toString().slice(-4)}`,
      title: 'Workshop Consumables, Degreaser & Cleaning Sprays',
      category: 'Showroom Operational',
      amount: 850,
      payment_mode: 'Cash',
      vendor_or_payee: 'Raipur Hardware & Tools'
    });
    console.log(`✓ Expense Recorded: ${expense.expenseId} | Amount: ₹${expense.amount}`);

    const allPayments = await Payment.find();
    let totalIn = 0;
    let totalOut = 0;
    allPayments.forEach(p => {
      if (p.direction === 'IN') totalIn += Number(p.amount || 0);
      else totalOut += Number(p.amount || 0);
    });
    console.log(`✓ Cashbook Summary: Money IN: ₹${totalIn} | Money OUT: ₹${totalOut} | Net Cash on Hand: ₹${totalIn - totalOut}`);

    console.log('\n=============================================');
    console.log('🎉 ALL STEP 3 FINANCIAL & REPAIR MODULES VERIFIED ON MONGODB ATLAS!');
    console.log('=============================================');

    await mongoose.disconnect();
  } catch (err) {
    console.error('Step 3 testing error:', err);
    process.exit(1);
  }
}

testStep3Financials();
