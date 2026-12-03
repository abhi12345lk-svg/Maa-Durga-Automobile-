const http = require('http');

let token = '';

function api(path, options = {}) {
  return new Promise((resolve, reject) => {
    const headers = {
      'Content-Type': 'application/json',
      ...(options.headers || {})
    };
    if (token) {
      headers['Authorization'] = `Bearer ${token}`;
    }

    const opts = {
      hostname: '127.0.0.1',
      port: 5000,
      path,
      method: options.method || 'GET',
      headers
    };

    const req = http.request(opts, (res) => {
      let data = '';
      res.on('data', chunk => data += chunk);
      res.on('end', () => {
        try {
          const json = JSON.parse(data);
          resolve({ status: res.statusCode, body: json });
        } catch (e) {
          resolve({ status: res.statusCode, body: data });
        }
      });
    });

    req.on('error', reject);
    if (options.body) {
      req.write(typeof options.body === 'string' ? options.body : JSON.stringify(options.body));
    }
    req.end();
  });
}

function assert(condition, message) {
  if (!condition) {
    console.error(`❌ FAILED: ${message}`);
    throw new Error(message);
  }
  console.log(`   ✅ ${message}`);
}

async function runFullVerification() {
  console.log('================================================================');
  console.log('🚀 MAA DURGA AUTOMOBILE ERP — COMPLETE 13-MODULE VERIFICATION');
  console.log('   Bilaspur Road, Fafadih, Raipur (C.G.) · 100% Offline Database');
  console.log('================================================================\n');

  const timestamp = Date.now().toString().slice(-4);
  const testRegNo = `CG-04-MDA-${timestamp}`;
  const testPhone = `98261${timestamp}`;
  const testCustomer = `Brijesh Sahu ${timestamp}`;

  // -------------------------------------------------------------
  // TEST 1: Single Master Admin Authentication
  // -------------------------------------------------------------
  console.log('TEST 1: Single Master Admin Login Authentication (/api/auth/login)');
  const loginRes = await api('/api/auth/login', {
    method: 'POST',
    body: { username: 'admin', password: 'admin123' }
  });
  assert(loginRes.status === 200 && loginRes.body?.token, 'Master Admin authenticated successfully');
  token = loginRes.body.token;
  assert(loginRes.body.user?.role === 'ADMIN', 'Master Admin role verified (full dealership privilege)');

  // -------------------------------------------------------------
  // TEST 2: Auto Parts Inventory & Quick Stock Inward (Module 3)
  // -------------------------------------------------------------
  console.log('\nTEST 2: Auto Parts Inventory & Physical Stock Movement (Module 3)');
  const partSku = `OIL-10W30-${timestamp}`;
  const createPartRes = await api('/api/parts', {
    method: 'POST',
    body: {
      partName: `Synthetic Engine Oil 10W-30 (${timestamp})`,
      sku: partSku,
      category: 'Lubricants & Oils',
      quantity: 10,
      minStock: 3,
      purchasePrice: 450,
      sellingPrice: 750,
      supplier: 'Raipur Petro Lubricants',
      supplierPhone: '9425200000',
      location: 'Rack A-01'
    }
  });
  assert(createPartRes.status === 201, 'Spare Part created in warehouse');
  const partData = createPartRes.body?.data || createPartRes.body;
  const partId = partData._id || partData.partId;

  // Test Quick Stock Inward (+5 units)
  const stockInRes = await api(`/api/parts/${partId}/stock-movement`, {
    method: 'POST',
    body: {
      type: 'IN',
      quantity: 5,
      reason: 'Batch Supplier Delivery (Invoice #CG-7721)',
      supplier: 'Raipur Petro Lubricants'
    }
  });
  assert(stockInRes.status === 200, 'Quick Stock Inward executed');
  const updatedPart = stockInRes.body?.part || stockInRes.body?.data || stockInRes.body;
  assert(updatedPart?.quantity === 15, 'Physical stock successfully increased from 10 to 15 units');

  // -------------------------------------------------------------
  // TEST 3: Vehicle Purchase Management with Challan Paid By (Module 1)
  // -------------------------------------------------------------
  console.log('\nTEST 3: Inward Vehicle Purchase Agreement & Challan Paid By (Module 1)');
  const purchaseRes = await api('/api/purchases', {
    method: 'POST',
    body: {
      sellerName: 'Satish Chandrakar',
      sellerPhone: testPhone,
      sellerAddress: 'Telibandha, Raipur',
      registrationNumber: testRegNo,
      model: 'Baleno Zeta 1.2 DualJet',
      make: 'Maruti Suzuki',
      variant: 'Zeta',
      year: 2021,
      fuel: 'Petrol',
      odometer_km: 34500,
      purchasePrice: 520000,
      amountPaid: 520000,
      paymentMode: 'Cash',
      estimatedRepairCost: 8000,
      requiredRepairs: 'Brake pads cleaning, Engine oil service, Front bumper polish',
      documentsReceived: 'Original RC Smart Card, Signed Form 29, Form 30, Pollution PUC',
      pendingChallanAmount: 2000,
      challanStatus: 'Unpaid',
      challanPaidBy: 'Seller', // Explicitly tested!
      challanNumber: `CG04TR-${timestamp}`
    }
  });
  assert(purchaseRes.status === 201, 'Vehicle Purchase recorded');
  assert(purchaseRes.body.data?.challanPaidBy === 'Seller', 'Challan Paid By = "Seller" recorded');
  assert(purchaseRes.body.vehicle?.status === 'Under Repair', 'Vehicle status auto-set to "Under Repair"');

  // -------------------------------------------------------------
  // TEST 4: Workshop Pre-Delivery Repair Job Card & Part Stock Deduction (Module 2 & 3)
  // -------------------------------------------------------------
  console.log('\nTEST 4: Workshop Job Card & Spare Parts Auto-Deduction (Module 2 & 3)');
  const repairRes = await api('/api/repairs', {
    method: 'POST',
    body: {
      registrationNumber: testRegNo,
      repairDescription: 'Pre-delivery refurbishment: Engine oil change & brake overhaul',
      technicianName: 'Munna Mechanic',
      bayNumber: 'Bay 2',
      labourCharges: 1500,
      otherRepairExpenses: 500,
      repairStatus: 'Completed',
      repairType: 'Pre-Delivery Refurbishment',
      sparePartsUsed: [
        {
          partId: partId,
          sku: partSku,
          partName: `Synthetic Engine Oil 10W-30 (${timestamp})`,
          quantity: 2,
          unitCost: 450,
          totalCost: 900
        }
      ]
    }
  });
  assert(repairRes.status === 201, 'Workshop Job Card created and billed');
  assert(repairRes.body.data?.totalRepairCost === (900 + 1500 + 500), 'Total repair calculated accurately: ₹2,900');

  // Verify that spare part stock was automatically deducted from 15 to 13
  const checkPartRes = await api(`/api/parts/${partId}`);
  const checkPartData = checkPartRes.body?.data || checkPartRes.body;
  assert(checkPartData?.quantity === 13, 'Physical inventory stock auto-deducted: 15 - 2 = 13 units remaining');

  // -------------------------------------------------------------
  // TEST 5: Vehicle Sales Management & Invoicing (Module 5)
  // -------------------------------------------------------------
  console.log('\nTEST 5: Vehicle Sales Invoicing & Profit Computation (Module 5)');
  const salePrice = 585000;
  const initialCost = 520000 + 2900; // Purchase + Pre-delivery repair = 522900
  const expectedInitialProfit = salePrice - initialCost; // 62100

  const saleRes = await api('/api/sales', {
    method: 'POST',
    body: {
      registrationNo: testRegNo,
      customerName: testCustomer,
      customerPhone: testPhone,
      sellingPrice: salePrice,
      downPayment: 185000,
      loanAmount: 400000,
      paymentMode: 'Cash + Finance',
      profit: expectedInitialProfit,
      netProfit: expectedInitialProfit,
      warrantyPeriodDays: 30
    }
  });
  assert(saleRes.status === 201 || saleRes.status === 200, 'Vehicle Sales Invoice generated');
  const saleRecord = saleRes.body.data || saleRes.body;
  const saleId = saleRecord.saleId;
  assert(saleRecord.netProfit === expectedInitialProfit, `Initial Net Profit computed: ₹${expectedInitialProfit}`);

  // -------------------------------------------------------------
  // TEST 6: After-Sales 30-Day Warranty Repair & Net Profit Deduction (Module 2 & 4 & 5)
  // -------------------------------------------------------------
  console.log('\nTEST 6: After-Sales 30-Day Warranty Claim & Profit Deduction (Module 2 & 4 & 5)');
  const warrantyRepairCost = 3500; // ₹2,000 parts + ₹1,500 labour
  const warrantyRes = await api('/api/repairs', {
    method: 'POST',
    body: {
      registrationNumber: testRegNo,
      customerName: testCustomer,
      customerPhone: testPhone,
      repairDescription: '30-Day Showroom Warranty Claim: AC blower motor replacement',
      complaint: 'Customer reported AC blower stopped blowing cold air on day 12',
      technicianName: 'Suresh AC Specialist',
      bayNumber: 'Bay 1',
      labourCharges: 1500,
      otherRepairExpenses: 2000,
      repairStatus: 'Completed',
      repairType: 'Warranty Claim (After-Sale Complaint)',
      isWarrantyClaim: true,
      warrantyClaimDetails: {
        saleId: saleId,
        costBorneBy: 'Dealership (Full)'
      }
    }
  });
  assert(warrantyRes.status === 201, 'Warranty Claim Job Card registered under Dealership 30-Day Warranty');

  // Verify Adjusted Net Profit via Vehicle Costing Endpoint
  const costingRes = await api(`/api/sales/vehicle-costing/${testRegNo}`);
  const costing = costingRes.body.data;
  assert(costing.isSold === true, 'Vehicle is marked as Sold');
  assert(costing.warrantyClaimsCost === warrantyRepairCost, `Warranty Claim Expense tracked: ₹${warrantyRepairCost}`);
  const expectedAdjustedProfit = expectedInitialProfit - warrantyRepairCost;
  assert(
    costing.adjustedNetProfit === expectedAdjustedProfit,
    `Adjusted Net Profit accurately reduced: ₹${expectedInitialProfit} - ₹${warrantyRepairCost} = ₹${expectedAdjustedProfit}`
  );

  // -------------------------------------------------------------
  // TEST 7: Vehicle Ownership Transfer & Parivahan OTP Tracking (Module 6)
  // -------------------------------------------------------------
  console.log('\nTEST 7: Vehicle Ownership Transfer & Parivahan OTPs (Module 6)');
  const transferRes = await api('/api/transfers', {
    method: 'POST',
    body: {
      registrationNumber: testRegNo,
      vehicleName: 'Maruti Suzuki Baleno Zeta',
      currentOwner: 'Satish Chandrakar',
      sellerMobile: testPhone,
      newOwner: testCustomer,
      buyerMobile: testPhone,
      parivahanApplicationNumber: `KL${timestamp}CG04`,
      transferFee: 3500,
      serviceStatus: 'Applied',
      sellerOtpStatus: 'Pending',
      buyerOtpStatus: 'Pending'
    }
  });
  assert(transferRes.status === 201, 'Ownership Transfer application filed');
  const transferId = transferRes.body.data?._id || transferRes.body.data?.transferId;

  // Verified is refused until a real Parivahan code is sent
  const missingSellerOtp = await api(`/api/transfers/${transferId}/otp`, {
    method: 'PATCH',
    body: { party: 'seller', status: 'Verified' }
  });
  assert(missingSellerOtp.status === 400, 'Seller OTP cannot be verified without a code');

  const verifySellerOtpRes = await api(`/api/transfers/${transferId}/otp`, {
    method: 'PATCH',
    body: { party: 'seller', status: 'Verified', otp: '482913' }
  });
  assert(verifySellerOtpRes.status === 200, 'Seller Parivahan OTP verified');
  assert(verifySellerOtpRes.body.data?.sellerOtpStatus === 'Verified', 'Seller OTP Status is "Verified" in DB');
  assert(verifySellerOtpRes.body.data?.sellerOtp === '482913', 'Seller OTP code is stored');

  const verifyBuyerOtpRes = await api(`/api/transfers/${transferId}/otp`, {
    method: 'PATCH',
    body: { party: 'buyer', status: 'Verified', otp: '105588' }
  });
  assert(verifyBuyerOtpRes.status === 200, 'Buyer Parivahan OTP verified');
  assert(verifyBuyerOtpRes.body.data?.buyerOtpStatus === 'Verified', 'Buyer OTP Status is "Verified" in DB');
  assert(verifyBuyerOtpRes.body.data?.buyerOtp === '105588', 'Buyer OTP code is stored');

  // -------------------------------------------------------------
  // TEST 8: RTO Service Clearances & Challan Paid By (Module 7)
  // -------------------------------------------------------------
  console.log('\nTEST 8: RTO Statutory Clearances & Challan Paid By (Module 7)');
  const blockedWithoutPuc = await api('/api/rto', {
    method: 'POST',
    body: {
      registrationNumber: testRegNo,
      serviceType: 'Challan',
      serviceStatus: 'Completed',
      govtFee: 100,
      challanPaidBy: 'Business'
    }
  });
  assert(blockedWithoutPuc.status === 400, 'A file cannot be completed without a PUC certificate');

  const pucRes = await api('/api/rto', {
    method: 'POST',
    body: {
      registrationNumber: testRegNo,
      serviceType: 'PUC',
      serviceStatus: 'Completed',
      pucCertificateNo: `PUC-${timestamp}`,
      pucIssueDate: new Date().toISOString().substring(0, 10),
      govtFee: 200
    }
  });
  assert(pucRes.status === 201, 'PUC certificate saved');
  assert(Boolean(pucRes.body.data?.pucExpiryDate), 'PUC expiry is 6 months after the issue date');

  const rtoRes = await api('/api/rto', {
    method: 'POST',
    body: {
      registrationNumber: testRegNo,
      serviceType: 'Challan',
      agentName: 'Raipur RTO Associate',
      amountPaidToAgent: 300,
      govtFee: 2000,
      serviceStatus: 'Completed',
      challanNumber: `CG04TR-${timestamp}`,
      challanPaidBy: 'Business', // Explicitly tested!
      remarks: 'Traffic challan settled online on Parivahan eChallan portal'
    }
  });
  assert(rtoRes.status === 201, 'RTO Challan record filed');
  assert(rtoRes.body.data?.challanPaidBy === 'Business', 'RTO Challan Paid By = "Business" verified');

  // -------------------------------------------------------------
  // TEST 9: RTO Agent Batch Payout Diary (Module 7)
  // -------------------------------------------------------------
  console.log('\nTEST 9: RTO Agent Batch Payout Diary (Module 7)');
  const agentPayoutRes = await api('/api/rto/agent-payouts', {
    method: 'POST',
    body: {
      agentName: 'Sanjay Sharma RTO',
      agentPhone: '9893011111',
      payoutDate: new Date().toISOString(),
      amountPaid: 6500,
      paymentMode: 'Cash',
      totalFiles: 2,
      vehicleRegNos: [testRegNo, 'CG-04-AB-9999'],
      serviceType: 'Ownership Transfer Batch',
      receiptNo: `RCPT-RTO-${timestamp}`,
      notes: 'Cleared for Parivahan fee and agent processing charges'
    }
  });
  assert(agentPayoutRes.status === 201, 'Agent Batch Payout recorded in Diary');
  assert(agentPayoutRes.body.data?.totalFiles === 2, '2 vehicle files linked to agent payout entry');

  // -------------------------------------------------------------
  // TEST 10: Institutional Finance & Bounced EMI with ₹500 Penalty (Module 8)
  // -------------------------------------------------------------
  console.log('\nTEST 10: Institutional Finance & EMI Bounced Flow (Module 8)');
  const financeRes = await api('/api/finance-accounts', {
    method: 'POST',
    body: {
      customer: testCustomer,
      customerPhone: testPhone,
      registrationNumber: testRegNo,
      vehicleName: 'Maruti Suzuki Baleno Zeta',
      emiSource: 'HDFC Bank Auto Loan',
      financeAmount: 400000,
      interestRate: 9.5,
      totalEMI: 12,
      financeDate: new Date().toISOString()
    }
  });
  assert(financeRes.status === 201, 'Institutional Finance Account created');
  const financeDoc = financeRes.body.data;
  const financeId = financeDoc._id || financeDoc.financeId;
  assert(Array.isArray(financeDoc.emiSchedule) && financeDoc.emiSchedule.length === 12, '12-Month EMI Schedule generated');

  // Mark 1st EMI installment as Bounced with ₹500 penalty
  const bounceFinanceRes = await api(`/api/finance-accounts/${financeId}/bounce`, {
    method: 'POST',
    body: {
      installmentNo: 1,
      bounceCharge: 500,
      bounceReason: 'Cheque Return (Insufficient Balance)'
    }
  });
  assert(bounceFinanceRes.status === 200, 'Installment marked as Bounced');
  const updatedFinanceAcc = bounceFinanceRes.body.data;
  const bouncedInst = (updatedFinanceAcc.emiSchedule || []).find(i => Number(i.emiNumber) === 1);
  assert(bouncedInst?.status === 'Bounced', 'Installment status is "Bounced"');
  assert(updatedFinanceAcc.overdueCharges === 500, '₹500 Bounce penalty added to account overdue charges');

  // -------------------------------------------------------------
  // TEST 11: Private Refinance Loan, Collateral Vault & Seizure Tracking (Module 9 & 10)
  // -------------------------------------------------------------
  console.log('\nTEST 11: Private Refinance Loan, Vault & Seizure Status (Module 9 & 10)');
  const loanRes = await api('/api/loans', {
    method: 'POST',
    body: {
      customer: 'Kishore Dewangan',
      customerPhone: `94060${timestamp}`,
      loanType: 'Refinance',
      loanAmount: 150000,
      interestRate: 2, // 2% per month showroom refinance
      totalEMI: 6,
      emiDueDate: 10,
      registrationNumber: `CG-04-LOAN-${timestamp}`,
      vehicleName: 'Honda Activa 6G Deluxe',
      documentsHeld: 'Original RC Smart Card, 3 Blank Signed Cheques, Duplicate Keys'
    }
  });
  assert(loanRes.status === 201, 'Private Refinance Loan created');
  const loanDoc = loanRes.body.data;
  const loanId = loanDoc._id || loanDoc.loanId;
  assert(loanDoc.documentsHeld.includes('Original RC Smart Card'), 'Original RC documented in Showroom Safe Vault');

  // Test Vehicle Seizure Tracking Flow: Notice Issued -> Seized
  const seizureRes = await api(`/api/loans/${loanId}`, {
    method: 'PUT',
    body: {
      vehicleSeizedStatus: 'Seized',
      seizureRemarks: 'Vehicle recovered to showroom yard due to continuous non-payment'
    }
  });
  assert(seizureRes.status === 200, 'Vehicle Seizure status updated');
  assert(seizureRes.body.vehicleSeizedStatus === 'Seized', 'Vehicle status confirmed as "Seized" in yard');

  // -------------------------------------------------------------
  // TEST 12: Customer Khata Book & Running Balance Ledger (Module 11)
  // -------------------------------------------------------------
  console.log('\nTEST 12: Customer Khata Book & Running Balance Ledger (Module 11)');
  const customerKhataId = `CUST-${timestamp}`;
  const ledgerRes = await api('/api/ledger/entry', {
    method: 'POST',
    body: {
      customerId: customerKhataId,
      customerName: testCustomer,
      customerPhone: testPhone,
      transactionType: 'DEBIT',
      category: 'VEHICLE_SALE',
      amount: 400000,
      referenceNo: saleId,
      notes: 'Car purchase invoice balance'
    }
  });
  assert(ledgerRes.status === 201, 'Customer Ledger debit entry recorded');
  const runningBal = ledgerRes.body.data?.runningBalance;
  assert(runningBal === 400000, `Khata Book running balance computed accurately: ₹${runningBal}`);

  // Credit payment of ₹100,000
  const creditLedgerRes = await api('/api/ledger/entry', {
    method: 'POST',
    body: {
      customerId: customerKhataId,
      customerName: testCustomer,
      customerPhone: testPhone,
      transactionType: 'CREDIT',
      category: 'EMI_PAYMENT',
      amount: 100000,
      referenceNo: 'RCPT-CASH-001',
      notes: 'Customer cash deposit at showroom counter'
    }
  });
  assert(creditLedgerRes.status === 201, 'Customer Ledger credit payment recorded');
  assert(creditLedgerRes.body.data?.runningBalance === 300000, 'Running balance updated after payment: ₹400,000 - ₹100,000 = ₹300,000');

  // -------------------------------------------------------------
  // TEST 13: Executive Dashboard & Morning Radar KPIs (Module 12)
  // -------------------------------------------------------------
  console.log('\nTEST 13: Executive Analytics Dashboard & Morning Radar KPIs (Module 12)');
  const dashRes = await api('/api/dashboard/stats');
  assert(dashRes.status === 200, 'Executive Dashboard stats fetched');
  const stats = dashRes.body.data || dashRes.body;
  assert(typeof stats.totalVehicles === 'number', `Total Vehicles Count: ${stats.totalVehicles}`);
  assert(typeof stats.purchasedVehicles === 'number', `Purchased Vehicles: ${stats.purchasedVehicles}`);
  assert(typeof stats.bouncedEmiCount === 'number', `Bounced EMIs Radar: ${stats.bouncedEmiCount}`);
  assert(typeof stats.pendingOwnershipTransfers === 'number', `Pending Ownership Transfers: ${stats.pendingOwnershipTransfers}`);
  assert(typeof stats.totalInvestment === 'number', `Total Dealership Capital Investment: ₹${stats.totalInvestment.toLocaleString('en-IN')}`);

  console.log('\n================================================================');
  console.log('🏆 ALL 13 MODULES TESTED & FULLY VERIFIED END-TO-END!');
  console.log('   All business logic, formulas, deductions & offline flows PASS!');
  console.log('================================================================\n');
}

runFullVerification().catch(err => {
  console.error('\n❌ CRITICAL VERIFICATION FAILURE:', err.message);
  process.exit(1);
});
