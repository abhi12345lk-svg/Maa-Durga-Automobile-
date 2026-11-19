const Vehicle = require('../models/Vehicle');
const VehiclePurchase = require('../models/VehiclePurchase');
const VehicleSale = require('../models/VehicleSale');
const OwnershipTransfer = require('../models/OwnershipTransfer');
const RtoRecord = require('../models/RtoRecord');
const Part = require('../models/Part');
const Customer = require('../models/Customer');
const Payment = require('../models/Payment');

// @desc Get real-time comprehensive Dashboard KPIs from MongoDB
exports.getDashboardStats = async (req, res) => {
  try {
    // 1. Vehicle Fleet Counts
    const totalVehicles = await Vehicle.countDocuments();
    const readyForSale = await Vehicle.countDocuments({
      status: { $regex: /^available$/i }
    });
    const underRepair = await Vehicle.countDocuments({
      status: { $regex: /repair|workshop/i }
    });
    const soldVehicles = await Vehicle.countDocuments({
      status: { $regex: /^sold$/i }
    });

    // 2. Inventory Valuation (Sum of purchaseCost + repairCost for unsold vehicles)
    const activeFleet = await Vehicle.find({ status: { $ne: 'Sold' } });
    const inventoryCapital = activeFleet.reduce((sum, v) => sum + (Number(v.totalCost || v.purchaseCost || 0)), 0);

    // 3. Purchases Real Stats
    const totalPurchases = await VehiclePurchase.countDocuments();
    const purchaseRecords = await VehiclePurchase.find();
    const totalPurchaseSpent = purchaseRecords.reduce((sum, p) => sum + (Number(p.totalCost || p.purchasePrice || p.purchase_cost || 0)), 0);

    // 4. Sales Real Stats
    const salesRecords = await VehicleSale.find();
    const totalSalesCount = salesRecords.length;
    let grossSales = 0;
    let realizedMargin = 0;
    let totalDiscount = 0;

    salesRecords.forEach(s => {
      grossSales += Number(s.salePrice || s.finalPrice || s.sellingPrice || s.price || 0);
      realizedMargin += Number(s.dealerMargin || s.profit || 0);
      totalDiscount += Number(s.discount || 0);
    });

    // 5. Payments & Receivables
    const payments = await Payment.find();
    const totalCollected = payments.reduce((sum, p) => sum + (Number(p.amount || 0)), 0);
    const pendingReceivables = Math.max(0, grossSales - totalCollected);

    // 6. Ownership Transfers & RTO Pending Alerts
    const pendingTransfers = await OwnershipTransfer.countDocuments({
      transferStatus: { $in: ['Pending', 'In Process'] }
    });
    const activeRtoServices = await RtoRecord.countDocuments({
      serviceStatus: { $in: ['Pending', 'In Process'] }
    });
    const pendingChallans = await RtoRecord.countDocuments({
      serviceType: 'Challan',
      serviceStatus: 'Pending'
    });

    // 7. Auto Parts Inventory Valuation & Low Stock Alert
    const allParts = await Part.find();
    let partsValuation = 0;
    let lowStockPartsCount = 0;
    allParts.forEach(p => {
      const qty = Number(p.quantity !== undefined ? p.quantity : (p.stock || 0));
      const cost = Number(p.purchasePrice || p.unitCost || 0);
      const min = Number(p.minStock || 3);
      partsValuation += qty * cost;
      if (qty <= min) lowStockPartsCount++;
    });

    // 8. Stakeholder Counts
    const customerCount = await Customer.countDocuments({ partyType: { $in: ['CUSTOMER', 'BOTH'] } });
    const sellerCount = await Customer.countDocuments({ partyType: { $in: ['SELLER', 'BOTH'] } });

    // 9. Recent Activity Feeds
    const recentPurchases = await VehiclePurchase.find().sort({ createdAt: -1 }).limit(5);
    const recentSales = await VehicleSale.find().sort({ createdAt: -1 }).limit(5);
    const recentTransfers = await OwnershipTransfer.find().sort({ createdAt: -1 }).limit(5);

    res.json({
      success: true,
      data: {
        fleet: {
          total: totalVehicles,
          readyForSale,
          underRepair,
          sold: soldVehicles,
          capitalValuation: inventoryCapital
        },
        purchases: {
          count: totalPurchases,
          totalSpent: totalPurchaseSpent
        },
        sales: {
          count: totalSalesCount,
          grossRevenue: grossSales,
          realizedMargin,
          totalDiscount
        },
        accounts: {
          totalCollected,
          pendingReceivables
        },
        rtoAndTransfers: {
          pendingTransfers,
          activeRtoServices,
          pendingChallans
        },
        parts: {
          totalSKUs: allParts.length,
          valuation: partsValuation,
          lowStockAlerts: lowStockPartsCount
        },
        stakeholders: {
          customers: customerCount,
          sellers: sellerCount
        },
        recent: {
          purchases: recentPurchases,
          sales: recentSales,
          transfers: recentTransfers
        }
      }
    });
  } catch (err) {
    console.error('Dashboard stats error:', err);
    res.status(500).json({ error: err.message });
  }
};
