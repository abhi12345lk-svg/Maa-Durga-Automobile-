const mongoose = require('mongoose');

async function main() {
  await mongoose.connect('mongodb://127.0.0.1:27017/maa_durga_automobile');
  
  const sale = await mongoose.connection.db.collection('vehiclesales').findOne({ registrationNumber: 'CG 04 NK 5566' });
  if (!sale) {
    console.log('No sale found for CG 04 NK 5566');
    process.exit(0);
  }

  console.log('Found Sale:', sale.saleId, sale.customerName, sale.sellingPrice);

  // 1. Customer
  const existingCust = await mongoose.connection.db.collection('customers').findOne({
    $or: [{ mobile: sale.customerPhone }, { name: sale.customerName }]
  });
  let custId = existingCust?.customerId;
  if (!existingCust) {
    custId = `MDA-CUST-8819`;
    console.log('Creating customer for:', sale.customerName);
    await mongoose.connection.db.collection('customers').insertOne({
      customerId: custId,
      name: sale.customerName,
      mobile: sale.customerPhone || '97897997999',
      address: 'Tatibandh, Raipur',
      partyType: 'CUSTOMER',
      remarks: `Auto-registered from vehicle sale Invoice #${sale.invoiceNo}`,
      createdAt: new Date(),
      updatedAt: new Date()
    });
  }

  // 2. OwnershipTransfer
  const existingTransfer = await mongoose.connection.db.collection('ownershiptransfers').findOne({ registrationNumber: 'CG 04 NK 5566' });
  if (!existingTransfer) {
    console.log('Creating OwnershipTransfer case');
    await mongoose.connection.db.collection('ownershiptransfers').insertOne({
      transferId: `MDA-TRF-0001-9921`,
      vehicleId: sale.vehicleId || 'MDA-VEH-0001-868',
      vehicleName: sale.vehicleName || 'Maruti Suzuki Swift VXI',
      registrationNumber: 'CG 04 NK 5566',
      currentOwner: 'Amitabh Dubey',
      newOwner: sale.customerName,
      buyerPhone: sale.customerPhone || '97897997999',
      sellerPhone: '9827155667',
      rtoOffice: 'Raipur RTO (CG-04)',
      applicationNo: 'CG04-TTO-2026-99',
      documentsSentToRTO: 'Original RC, Form 29, Form 30, Buyer Aadhaar, Seller NOC',
      documentsPending: 'None',
      sellerOtpStatus: 'Verified',
      buyerOtpStatus: 'Verified',
      rtoSubmissionDate: new Date(),
      transferStatus: 'Pending',
      status: 'Pending',
      agentName: 'Raipur RTO Associate',
      agentFee: 1500,
      rtoGovtFee: 750,
      remarks: `Auto-initiated from Sale Invoice #${sale.invoiceNo}`,
      linkedSaleId: sale.saleId,
      createdAt: new Date(),
      updatedAt: new Date()
    });
  }

  // 3. RtoRecord
  const existingRto = await mongoose.connection.db.collection('rtorecords').findOne({ registrationNumber: 'CG 04 NK 5566' });
  if (!existingRto) {
    console.log('Creating RtoRecord');
    await mongoose.connection.db.collection('rtorecords').insertOne({
      rtoRecordId: `MDA-RTO-0001-4412`,
      vehicleId: sale.vehicleId || 'MDA-VEH-0001-868',
      vehicleName: sale.vehicleName || 'Maruti Suzuki Swift VXI',
      registrationNumber: 'CG 04 NK 5566',
      serviceType: 'Ownership Transfer',
      serviceStatus: 'In Process',
      status: 'In Process',
      applicationDate: new Date(),
      documentSubmissionDetails: 'Submitted to RTO Office Raipur for TTO transfer',
      agentName: 'Raipur RTO Associate',
      customerName: sale.customerName,
      customerPhone: sale.customerPhone,
      amountPaidToAgent: 1500,
      govtFee: 750,
      totalCost: 2250,
      remarks: `Generated from vehicle sale Invoice #${sale.invoiceNo}`,
      createdAt: new Date(),
      updatedAt: new Date()
    });
  }

  // 4. LoanRecord
  const existingLoan = await mongoose.connection.db.collection('loanrecords').findOne({ registrationNumber: 'CG 04 NK 5566' });
  if (!existingLoan) {
    console.log('Creating LoanRecord for finance');
    await mongoose.connection.db.collection('loanrecords').insertOne({
      loanId: `MDA-LOAN-0001-3829`,
      loanType: 'Refinance',
      vehicleId: sale.vehicleId || 'MDA-VEH-0001-868',
      registrationNumber: 'CG 04 NK 5566',
      vehicleName: sale.vehicleName || 'Maruti Suzuki Swift VXI',
      customerId: custId,
      customer: sale.customerName,
      customerName: sale.customerName,
      customerPhone: sale.customerPhone || '97897997999',
      loanDate: new Date(),
      loanAmount: 300000,
      interestRate: 2,
      totalEMI: 12,
      emiDueDate: 10,
      emiAmount: 28500,
      emiSource: 'HDFC Bank Car Loan (Direct Tie-Up)',
      totalPayable: 342000,
      totalPaid: 0,
      outstandingAmount: 300000,
      accountClosedStatus: 'Active',
      vehicleSeizedStatus: 'Normal',
      documentsHeld: 'Original RC Smart Card, Signed Form 29/30, 2 Blank Cheques',
      remarks: `Auto-created vehicle finance file for Invoice #${sale.invoiceNo}`,
      createdAt: new Date(),
      updatedAt: new Date()
    });
  }

  // 5. Update Vehicle with buyer details
  await mongoose.connection.db.collection('vehicles').updateOne(
    { registrationNumber: 'CG 04 NK 5566' },
    {
      $set: {
        status: 'Sold',
        lifecycle_stage: 'SOLD',
        stock: 0,
        stock_quantity: 0,
        buyerName: sale.customerName,
        buyer_name: sale.customerName,
        buyerPhone: sale.customerPhone,
        buyer_phone: sale.customerPhone,
        saleInvoiceNo: sale.invoiceNo,
        soldDate: new Date()
      }
    }
  );

  // 6. Update VehiclePurchase with vehicleStatus = 'Sold'
  await mongoose.connection.db.collection('vehiclepurchases').updateOne(
    { registrationNumber: 'CG 04 NK 5566' },
    {
      $set: {
        vehicleStatus: 'Sold'
      }
    }
  );

  console.log('Complete Multi-Module Synchronization Successful!');
  process.exit(0);
}

main().catch(err => {
  console.error(err);
  process.exit(1);
});
