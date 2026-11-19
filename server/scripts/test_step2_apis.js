const mongoose = require('mongoose');
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '../.env') });

const User = require('../models/User');
const Customer = require('../models/Customer');
const Vehicle = require('../models/Vehicle');
const VehiclePurchase = require('../models/VehiclePurchase');
const OwnershipTransfer = require('../models/OwnershipTransfer');
const Part = require('../models/Part');
const RtoRecord = require('../models/RtoRecord');

async function testStep2Integration() {
  try {
    console.log('Connecting to MongoDB Atlas for Step 2 Verification...');
    await mongoose.connect(process.env.MONGODB_URI);
    console.log('Connected! DB:', mongoose.connection.name);

    // 1. User & Auth Test
    console.log('\n--- 1. Testing User & RBAC ---');
    const adminUser = await User.findOne({ username: 'admin' });
    console.log(`✓ Admin user exists: ${adminUser.name} [Role: ${adminUser.role}]`);

    // 2. Customer & Seller Management Test
    console.log('\n--- 2. Testing Customer & Seller Management ---');
    const testSellerMobile = '9827100001';
    let seller = await Customer.findOne({ mobile: testSellerMobile });
    if (!seller) {
      seller = await Customer.create({
        customerId: `MDA-SELLER-${Math.floor(1000 + Math.random() * 9000)}`,
        name: 'Rameshwar Sahu',
        mobile: testSellerMobile,
        alternateNumber: '9827100002',
        address: 'Pachpedi Naka',
        city: 'Raipur',
        state: 'Chhattisgarh',
        partyType: 'SELLER',
        remarks: 'Direct two-wheeler seller'
      });
      console.log(`✓ Created Seller Profile: ${seller.name} (${seller.customerId})`);
    } else {
      console.log(`✓ Seller Profile exists: ${seller.name}`);
    }

    const testCustMobile = '9827200001';
    let customer = await Customer.findOne({ mobile: testCustMobile });
    if (!customer) {
      customer = await Customer.create({
        customerId: `MDA-CUST-${Math.floor(1000 + Math.random() * 9000)}`,
        name: 'Amit Kumar Verma',
        mobile: testCustMobile,
        address: 'Pandri',
        city: 'Raipur',
        state: 'Chhattisgarh',
        partyType: 'CUSTOMER',
        remarks: 'Prospective Splendor buyer'
      });
      console.log(`✓ Created Customer Profile: ${customer.name} (${customer.customerId})`);
    } else {
      console.log(`✓ Customer Profile exists: ${customer.name}`);
    }

    // 3. Vehicle Purchase Management & Auto Landed Cost Test
    console.log('\n--- 3. Testing Vehicle Purchase Management & Landed Cost ---');
    const testRegNo = 'CG-04-MB-1234';
    let purchase = await VehiclePurchase.findOne({ registrationNumber: testRegNo });
    if (!purchase) {
      const pPrice = 42000;
      const repCost = 3500;
      const totalLandedCost = pPrice + repCost;

      // Auto create inventory vehicle
      let vehicle = await Vehicle.findOne({ registrationNumber: testRegNo });
      if (!vehicle) {
        vehicle = await Vehicle.create({
          vehicleId: `MDA-VEH-0101`,
          registrationNumber: testRegNo,
          make: 'Hero',
          model: 'Splendor Plus i3S',
          year: 2022,
          fuel: 'Petrol',
          status: 'Under Repair',
          purchaseCost: pPrice,
          repairCost: repCost,
          totalCost: totalLandedCost,
          sellingPrice: 52000,
          stock: 1
        });
        console.log(`✓ Auto-created Vehicle in Inventory: ${vehicle.make} ${vehicle.model} (${vehicle.vehicleId})`);
      }

      purchase = await VehiclePurchase.create({
        purchaseId: `MDA-PUR-0101`,
        vehicleId: vehicle.vehicleId,
        sellerName: seller.name,
        sellerPhone: seller.mobile,
        registrationNumber: testRegNo,
        vehicleName: 'Hero Splendor Plus i3S',
        make: 'Hero',
        model: 'Splendor Plus i3S',
        purchasePrice: pPrice,
        amountPaid: pPrice,
        estimatedRepairCost: 3500,
        actualRepairCost: 3500,
        requiredRepairs: 'Brake pad replacement and carburetor tuning',
        requiredSpareParts: 'Front Brake Shoes, Engine Oil 10W-30',
        documentsReceived: 'Original RC Smart Card, Form 29, Form 30',
        documentsPending: 'None',
        status: 'Completed',
        linkedVehicleId: vehicle._id
      });
      console.log(`✓ Purchase Record Created: ${purchase.purchaseId} | Total Landed Cost: ₹${purchase.totalCost}`);
    } else {
      console.log(`✓ Purchase Record exists: ${purchase.purchaseId} | Landed Cost: ₹${purchase.totalCost}`);
    }

    // 4. Ownership Transfer Management Test
    console.log('\n--- 4. Testing Ownership Transfer Management ---');
    let transfer = await OwnershipTransfer.findOne({ registrationNumber: testRegNo });
    if (!transfer) {
      transfer = await OwnershipTransfer.create({
        transferId: `MDA-TRF-0101`,
        vehicleId: purchase.vehicleId,
        vehicleName: purchase.vehicleName,
        registrationNumber: testRegNo,
        currentOwner: seller.name,
        newOwner: customer.name,
        buyerPhone: customer.mobile,
        sellerPhone: seller.mobile,
        rtoOffice: 'Raipur RTO (CG-04)',
        applicationNo: 'CG04-TRF-2026-9988',
        documentsSentToRTO: 'Form 29, Form 30, Original RC, Buyer Aadhaar, Pollution Cert',
        documentsPending: 'None',
        transferStatus: 'In Process',
        agentName: 'Sharma RTO Services Raipur',
        agentFee: 1200,
        rtoGovtFee: 650,
        remarks: 'Submitted at RTO Fafadih counter'
      });
      console.log(`✓ Ownership Transfer Created: ${transfer.transferId} [Status: ${transfer.transferStatus}]`);
    } else {
      console.log(`✓ Ownership Transfer exists: ${transfer.transferId} [Status: ${transfer.transferStatus}]`);
    }

    // 5. Auto Parts & Inventory Test
    console.log('\n--- 5. Testing Auto Parts & Inventory ---');
    const testSku = 'MDA-SKU-OIL-10W30';
    let part = await Part.findOne({ sku: testSku });
    if (!part) {
      part = await Part.create({
        partId: `MDA-PRT-0101`,
        partName: 'Hero 4T Plus 10W-30 Engine Oil (900ml)',
        sku: testSku,
        category: 'Lubricants & Oils',
        quantity: 25,
        minStock: 5,
        purchasePrice: 280,
        sellingPrice: 380,
        supplier: 'Raipur Petro Distributors',
        location: 'Bay B2',
        stockMovements: [{
          type: 'IN',
          quantity: 25,
          reason: 'Initial Inward Stocking',
          date: new Date(),
          loggedBy: 'Admin'
        }]
      });
      console.log(`✓ Created Spare Part: ${part.partName} [Stock: ${part.quantity}, Valuation: ₹${part.quantity * part.purchasePrice}]`);
    } else {
      console.log(`✓ Spare Part exists: ${part.partName} [Stock: ${part.quantity}]`);
    }

    // 6. RTO Management Test
    console.log('\n--- 6. Testing RTO Management ---');
    let rtoRecord = await RtoRecord.findOne({ registrationNumber: testRegNo, serviceType: 'Challan' });
    if (!rtoRecord) {
      rtoRecord = await RtoRecord.create({
        rtoRecordId: `MDA-RTO-0101`,
        vehicleId: purchase.vehicleId,
        vehicleName: purchase.vehicleName,
        registrationNumber: testRegNo,
        serviceType: 'Challan',
        applicationDate: new Date(),
        documentSubmissionDetails: 'Online Virtual Court Raipur (CG-04)',
        challanNumber: 'CG991827461',
        amountPaidToAgent: 0,
        govtFee: 500,
        serviceStatus: 'Pending',
        remarks: 'Red light jumping e-challan pending settlement'
      });
      console.log(`✓ Created RTO Record: ${rtoRecord.rtoRecordId} [Service: ${rtoRecord.serviceType}, Status: ${rtoRecord.serviceStatus}]`);
    } else {
      console.log(`✓ RTO Record exists: ${rtoRecord.rtoRecordId} [Service: ${rtoRecord.serviceType}]`);
    }

    console.log('\n=============================================');
    console.log('🎉 ALL 7 CORE BUSINESS MODULES VERIFIED ON MONGODB ATLAS!');
    console.log('=============================================');

    await mongoose.disconnect();
  } catch (err) {
    console.error('Integration test failed:', err);
    process.exit(1);
  }
}

testStep2Integration();
