const Customer = require('../models/Customer');
const VehicleSale = require('../models/VehicleSale');
const VehiclePurchase = require('../models/VehiclePurchase');
const Vehicle = require('../models/Vehicle');
const FinanceAccount = require('../models/FinanceAccount');
const LoanRecord = require('../models/LoanRecord');
const OwnershipTransfer = require('../models/OwnershipTransfer');

const cleanText = (v) => String(v || '').trim();
const cleanUpper = (v) => cleanText(v).toUpperCase();
const cleanPhone = (v) => cleanText(v).replace(/\D/g, '').slice(-10);

const partyMatchesRecord = (party, nameVal, phoneVal, idVal) => {
  const pId = cleanText(party.customerId);
  const pMob = cleanPhone(party.mobile || party.phone);
  const pAlt = cleanPhone(party.alternateNumber);
  const pName = cleanText(party.name).toLowerCase();

  if (pId && cleanText(idVal) && pId === cleanText(idVal)) return true;
  const recMob = cleanPhone(phoneVal);
  if (recMob && ((pMob && recMob === pMob) || (pAlt && recMob === pAlt))) return true;
  const recName = cleanText(nameVal).toLowerCase();
  if (pName && recName && pName === recName) return true;
  return false;
};

const loadShowroomDealContext = async () => {
  const [purchases, sales, vehicles, finances, loans, transfers] = await Promise.all([
    VehiclePurchase.find({ status: { $ne: 'Cancelled' } }).sort({ purchaseDate: -1, createdAt: -1 }).lean(),
    VehicleSale.find({ status: { $ne: 'Cancelled' } }).sort({ saleDate: -1, createdAt: -1 }).lean(),
    Vehicle.find().lean(),
    FinanceAccount.find().sort({ financeDate: -1, createdAt: -1 }).lean(),
    LoanRecord.find().sort({ loanDate: -1, createdAt: -1 }).lean(),
    OwnershipTransfer.find().sort({ rtoSubmissionDate: -1, createdAt: -1 }).lean()
  ]);

  const byReg = (arr, regKey = 'registrationNumber', altKey = 'registration_no') => {
    const map = new Map();
    arr.forEach((doc) => {
      const reg = cleanUpper(doc[regKey] || doc[altKey] || doc.registrationNo);
      if (reg && !map.has(reg)) map.set(reg, doc);
    });
    return map;
  };

  return {
    purchases,
    sales,
    loans,
    finances,
    transfers,
    purchaseByReg: byReg(purchases),
    saleByReg: byReg(sales, 'registrationNumber', 'registrationNo'),
    vehicleByReg: byReg(vehicles),
    financeByReg: byReg(finances),
    transferByReg: byReg(transfers)
  };
};

const buildPartyHistoryData = (party, ctx) => {
  const soldToDealership = ctx.purchases
    .filter((pur) => partyMatchesRecord(party, pur.sellerName || pur.seller_name, pur.sellerPhone || pur.seller_phone, pur.sellerId))
    .map((pur) => {
      const reg = cleanUpper(pur.registrationNumber || pur.registration_no);
      const veh = reg ? ctx.vehicleByReg.get(reg) : null;
      const downstreamSale = reg ? ctx.saleByReg.get(reg) : null;
      const transfer = reg ? ctx.transferByReg.get(reg) : null;
      const fin = reg ? ctx.financeByReg.get(reg) : null;

      return {
        ...pur,
        registrationNumber: reg,
        vehicleDisplayName: (pur.make && pur.model ? `${pur.make} ${pur.model}` : pur.vehicleName || pur.model || veh?.model || 'Vehicle').trim(),
        purchaseDate: pur.purchaseDate || pur.purchase_date || pur.createdAt,
        purchasePrice: Number(pur.purchasePrice || pur.purchase_cost || 0),
        vehicleStatus: veh?.lifecycle_stage || veh?.status || (downstreamSale ? 'SOLD' : 'READY_FOR_SALE'),
        downstreamSale: downstreamSale ? {
          saleId: downstreamSale.saleId,
          invoiceNo: downstreamSale.invoiceNo,
          buyerName: downstreamSale.customerName || downstreamSale.customer_name || '',
          buyerPhone: downstreamSale.customerPhone || '',
          saleDate: downstreamSale.saleDate || downstreamSale.deliveryDate || downstreamSale.createdAt,
          sellingPrice: Number(downstreamSale.sellingPrice || downstreamSale.totalAmount || 0),
          paidAmount: Number(downstreamSale.paidAmount || 0),
          balanceDue: Number(downstreamSale.balanceDue || 0),
          financeType: downstreamSale.financeType || 'Self-Funded'
        } : null,
        financeAccount: fin ? {
          financeId: fin.financeId,
          outstandingAmount: Number(fin.outstandingAmount || 0),
          accountClosedStatus: fin.accountClosedStatus || 'Active'
        } : null,
        ownershipTransfer: transfer ? {
          transferId: transfer.transferId,
          currentOwner: transfer.currentOwner,
          newOwner: transfer.newOwner,
          transferStatus: transfer.transferStatus || transfer.status || 'Pending',
          rtoSubmissionDate: transfer.rtoSubmissionDate,
          completedDate: transfer.completedDate,
          agentName: transfer.agentName || '',
          applicationNo: transfer.applicationNo || ''
        } : null
      };
    });

  const purchasedFromDealership = ctx.sales
    .filter((sale) => partyMatchesRecord(party, sale.customerName || sale.customer_name, sale.customerPhone, sale.customerId))
    .map((sale) => {
      const reg = cleanUpper(sale.registrationNumber || sale.registrationNo || sale.registration_no);
      const originPurchase = reg ? ctx.purchaseByReg.get(reg) : null;
      const veh = reg ? ctx.vehicleByReg.get(reg) : null;
      const transfer = reg ? ctx.transferByReg.get(reg) : null;
      const fin = (reg ? ctx.financeByReg.get(reg) : null) || ctx.finances.find((f) => partyMatchesRecord(party, f.customer || f.customerName, f.customerPhone, f.customerId) && cleanUpper(f.registrationNumber) === reg);

      const salePrice = Number(sale.sellingPrice || sale.totalAmount || sale.salePrice || sale.finalPrice || 0);
      const salePaid = Number(sale.paidAmount || sale.downPayment || 0);
      const saleDateObj = new Date(sale.saleDate || sale.deliveryDate || sale.createdAt || Date.now());
      const warrantyDays = Number(sale.warrantyPeriodDays || 30);
      const warrantyExpiry = new Date(saleDateObj.getTime() + warrantyDays * 86400000);
      const warrantyDaysRemaining = Math.max(0, Math.ceil((warrantyExpiry.getTime() - Date.now()) / 86400000));

      return {
        ...sale,
        registrationNumber: reg,
        vehicleDisplayName: (sale.vehicleName || (veh ? `${veh.make || veh.brand || ''} ${veh.model || ''}` : '') || 'Vehicle').trim(),
        saleDate: sale.saleDate || sale.deliveryDate || sale.createdAt,
        sellingPrice: salePrice,
        paidAmount: salePaid,
        balanceDue: Number(sale.balanceDue !== undefined ? sale.balanceDue : Math.max(0, salePrice - salePaid)),
        warrantyDaysRemaining,
        warrantyClaimsCost: Number(sale.warrantyClaimsCost || 0),
        originPurchase: originPurchase ? {
          purchaseId: originPurchase.purchaseId,
          sellerName: originPurchase.sellerName || originPurchase.seller_name || veh?.sellerName || '',
          sellerPhone: originPurchase.sellerPhone || originPurchase.seller_phone || veh?.sellerPhone || '',
          purchaseDate: originPurchase.purchaseDate || originPurchase.purchase_date || originPurchase.createdAt,
          purchasePrice: Number(originPurchase.purchasePrice || originPurchase.purchase_cost || 0),
          documentsPending: originPurchase.documentsPending || 'None'
        } : (veh?.sellerName ? {
          sellerName: veh.sellerName,
          sellerPhone: veh.sellerPhone || '',
          purchaseDate: veh.purchaseDate || veh.createdAt
        } : null),
        financeAccount: fin ? {
          financeId: fin.financeId,
          financeAmount: Number(fin.financeAmount || 0),
          totalPayable: Number(fin.totalPayable || 0),
          totalPaid: Number(fin.totalPaid || 0),
          emiAmount: Number(fin.emiAmount || 0),
          totalEMI: Number(fin.totalEMI || 0),
          paidEmis: (fin.emiSchedule || []).filter((e) => e.status === 'Paid').length,
          overdueCharges: Number(fin.overdueCharges || 0),
          outstandingAmount: Number(fin.outstandingAmount || 0),
          accountClosedStatus: fin.accountClosedStatus || 'Active'
        } : null,
        ownershipTransfer: transfer ? {
          transferId: transfer.transferId,
          currentOwner: transfer.currentOwner,
          newOwner: transfer.newOwner,
          transferStatus: transfer.transferStatus || transfer.status || 'Pending',
          rtoSubmissionDate: transfer.rtoSubmissionDate,
          completedDate: transfer.completedDate,
          agentName: transfer.agentName || '',
          sellerOtpStatus: transfer.sellerOtpStatus || 'Pending',
          buyerOtpStatus: transfer.buyerOtpStatus || 'Pending'
        } : null
      };
    });

  const loansAndRefinance = ctx.loans
    .filter((ln) => partyMatchesRecord(party, ln.customer || ln.customerName, ln.customerPhone, ln.customerId))
    .map((ln) => ({
      loanId: ln.loanId,
      loanType: ln.loanType || 'Cash Loan',
      registrationNumber: cleanUpper(ln.registrationNumber),
      vehicleName: ln.vehicleName || '',
      loanDate: ln.loanDate || ln.createdAt,
      loanAmount: Number(ln.loanAmount || 0),
      totalPayable: Number(ln.totalPayable || 0),
      totalPaid: Number(ln.totalPaid || 0),
      emiAmount: Number(ln.emiAmount || 0),
      totalEMI: Number(ln.totalEMI || 0),
      paidEmis: (ln.emiSchedule || []).filter((e) => e.status === 'Paid').length,
      overdueCharges: Number(ln.overdueCharges || 0),
      outstandingAmount: Number(ln.outstandingAmount || 0),
      documentsHeld: ln.documentsHeld || '',
      releaseDate: ln.releaseDate || null,
      accountClosedStatus: ln.accountClosedStatus || 'Active'
    }));

  const timelineItems = [];
  soldToDealership.forEach((p) => {
    timelineItems.push({
      direction: 'SELLER_TO_SHOWROOM',
      registrationNumber: p.registrationNumber,
      vehicleName: p.vehicleDisplayName,
      sellerName: party.name,
      buyerName: p.downstreamSale?.buyerName || 'Showroom Stock',
      purchaseDate: p.purchaseDate,
      saleDate: p.downstreamSale?.saleDate || null,
      amount: p.purchasePrice,
      downstreamAmount: p.downstreamSale?.sellingPrice || 0,
      balanceDue: p.downstreamSale?.balanceDue || 0,
      transferStatus: p.ownershipTransfer?.transferStatus || null,
      financeStatus: p.financeAccount?.accountClosedStatus || null,
      pendingDocs: p.documentsPending && !['none', 'nil', ''].includes(String(p.documentsPending).trim().toLowerCase()) ? p.documentsPending : ''
    });
  });

  purchasedFromDealership.forEach((s) => {
    timelineItems.push({
      direction: 'SHOWROOM_TO_BUYER',
      registrationNumber: s.registrationNumber,
      vehicleName: s.vehicleDisplayName,
      sellerName: s.originPurchase?.sellerName || 'Showroom Stock',
      buyerName: party.name,
      purchaseDate: s.originPurchase?.purchaseDate || null,
      saleDate: s.saleDate,
      amount: s.sellingPrice,
      balanceDue: s.financeAccount
        ? (s.financeAccount.accountClosedStatus === 'Closed' || s.financeAccount.accountClosedStatus === 'Settled' ? 0 : s.financeAccount.outstandingAmount)
        : s.balanceDue,
      transferStatus: s.ownershipTransfer?.transferStatus || null,
      financeStatus: s.financeAccount ? `${s.financeAccount.paidEmis}/${s.financeAccount.totalEMI} EMI · ${s.financeAccount.accountClosedStatus}` : null
    });
  });

  loansAndRefinance.forEach((l) => {
    timelineItems.push({
      direction: 'LOAN',
      registrationNumber: l.registrationNumber,
      vehicleName: l.vehicleName || l.loanType,
      sellerName: l.loanType,
      buyerName: party.name,
      purchaseDate: null,
      saleDate: l.loanDate,
      amount: l.loanAmount,
      balanceDue: l.accountClosedStatus === 'Closed' || l.accountClosedStatus === 'Settled' ? 0 : l.outstandingAmount,
      financeStatus: `${l.paidEmis}/${l.totalEMI} EMI · ${l.accountClosedStatus}`
    });
  });

  timelineItems.sort((a, b) => new Date(b.saleDate || b.purchaseDate || 0) - new Date(a.saleDate || a.purchaseDate || 0));

  const totalPurchaseValue = soldToDealership.reduce((s, p) => s + p.purchasePrice, 0);
  const totalSaleValue = purchasedFromDealership.reduce((s, sl) => s + sl.sellingPrice, 0);
  const totalLoanValue = loansAndRefinance.reduce((s, l) => s + l.loanAmount, 0);
  const totalPendingBalance =
    purchasedFromDealership.reduce((s, sl) => s + (sl.financeAccount ? (['Closed', 'Settled'].includes(sl.financeAccount.accountClosedStatus) ? 0 : sl.financeAccount.outstandingAmount) : sl.balanceDue), 0) +
    loansAndRefinance.reduce((s, l) => s + (['Closed', 'Settled'].includes(l.accountClosedStatus) ? 0 : l.outstandingAmount), 0);

  return {
    vehicleHistory: {
      purchasedFromDealership,
      soldToDealership,
      loansAndRefinance
    },
    dealSummary: {
      purchasesCount: soldToDealership.length,
      salesCount: purchasedFromDealership.length,
      loansCount: loansAndRefinance.length,
      totalDeals: soldToDealership.length + purchasedFromDealership.length + loansAndRefinance.length,
      totalPurchaseValue,
      totalSaleValue,
      totalLoanValue,
      totalPendingBalance,
      pendingTransfersCount: timelineItems.filter((t) => t.transferStatus && t.transferStatus !== 'Completed').length,
      completedTransfersCount: timelineItems.filter((t) => t.transferStatus === 'Completed').length,
      latestDate: timelineItems[0]?.saleDate || timelineItems[0]?.purchaseDate || party.createdAt,
      dealsPreview: timelineItems
    }
  };
};

// Helper to generate next unique customer ID
const generatePartyId = async (prefix = 'MDA-CUST') => {
  const count = await Customer.countDocuments();
  const rand = Math.floor(1000 + Math.random() * 9000);
  return `${prefix}-${(count + 1).toString().padStart(4, '0')}-${rand}`;
};

// @desc Get customers (Buyers) or all parties with full deal-chain summary
exports.getCustomers = async (req, res) => {
  try {
    const { search, partyType, city, page = 1, limit = 100 } = req.query;
    const filter = {};

    if (partyType) {
      if (partyType === 'CUSTOMER') {
        filter.partyType = { $in: ['CUSTOMER', 'BOTH'] };
      } else if (partyType === 'SELLER') {
        filter.partyType = { $in: ['SELLER', 'BOTH'] };
      } else {
        filter.partyType = partyType;
      }
    }

    if (city) {
      filter.city = new RegExp(city, 'i');
    }

    if (search) {
      const q = search.trim();
      filter.$or = [
        { name: new RegExp(q, 'i') },
        { mobile: new RegExp(q, 'i') },
        { alternateNumber: new RegExp(q, 'i') },
        { customerId: new RegExp(q, 'i') },
        { city: new RegExp(q, 'i') }
      ];
    }

    const total = await Customer.countDocuments(filter);
    const [customers, dealCtx] = await Promise.all([
      Customer.find(filter)
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(Number(limit))
        .lean(),
      loadShowroomDealContext()
    ]);

    const enrichedCustomers = customers.map((cust) => {
      const { dealSummary } = buildPartyHistoryData(cust, dealCtx);
      return {
        ...cust,
        dealSummary
      };
    });

    res.json({
      data: enrichedCustomers,
      total,
      page: Number(page),
      pages: Math.ceil(total / limit)
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

// @desc Get sellers specifically
exports.getSellers = async (req, res) => {
  req.query.partyType = 'SELLER';
  return exports.getCustomers(req, res);
};

// @desc Get single party profile with full Seller -> Showroom -> Buyer chain history
exports.getCustomerById = async (req, res) => {
  try {
    const { id } = req.params;
    let customer = null;
    if (id.match(/^[0-9a-fA-F]{24}$/)) {
      customer = await Customer.findById(id).lean();
    }
    if (!customer) {
      customer = await Customer.findOne({ customerId: id }).lean();
    }
    if (!customer) {
      customer = await Customer.findOne({ mobile: id }).lean();
    }

    if (!customer) return res.status(404).json({ error: 'Customer / Seller not found' });

    const dealCtx = await loadShowroomDealContext();
    const { vehicleHistory, dealSummary } = buildPartyHistoryData(customer, dealCtx);

    res.json({
      ...customer,
      vehicleHistory,
      dealSummary
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

// @desc Create customer or seller
exports.createCustomer = async (req, res) => {
  try {
    const {
      name,
      mobile,
      alternateNumber,
      email,
      address,
      city,
      state,
      pincode,
      partyType = 'CUSTOMER',
      panNo,
      aadharNo,
      remarks,
      documents = []
    } = req.body;

    if (!name || !mobile) {
      return res.status(400).json({ error: 'Name and mobile number are required' });
    }

    // Check duplicate by mobile
    const existing = await Customer.findOne({ mobile: mobile.trim() });
    if (existing) {
      // If party exists as CUSTOMER and we are adding as SELLER, upgrade to BOTH!
      if (existing.partyType !== partyType && existing.partyType !== 'BOTH') {
        existing.partyType = 'BOTH';
        if (address) existing.address = address;
        if (remarks) existing.remarks = (existing.remarks ? existing.remarks + ' | ' : '') + remarks;
        await existing.save();
        return res.json(existing);
      }
      return res.status(409).json({
        error: `Party with mobile ${mobile} already exists: ${existing.name} (${existing.customerId})`,
        existing
      });
    }

    const prefix = partyType === 'SELLER' ? 'MDA-SELLER' : 'MDA-CUST';
    const customerId = await generatePartyId(prefix);

    const newCustomer = await Customer.create({
      customerId,
      name: name.trim(),
      mobile: mobile.trim(),
      alternateNumber: (alternateNumber || '').trim(),
      email: (email || '').trim(),
      address: (address || '').trim(),
      city: (city || 'Raipur').trim(),
      state: (state || 'Chhattisgarh').trim(),
      pincode: (pincode || '492001').trim(),
      partyType,
      panNo: (panNo || '').trim(),
      aadharNo: (aadharNo || '').trim(),
      remarks: (remarks || '').trim(),
      documents
    });

    res.status(201).json(newCustomer);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

// @desc Update customer or seller
exports.updateCustomer = async (req, res) => {
  try {
    const { id } = req.params;
    let customer = null;
    if (id.match(/^[0-9a-fA-F]{24}$/)) {
      customer = await Customer.findById(id);
    }
    if (!customer) {
      customer = await Customer.findOne({ customerId: id });
    }

    if (!customer) return res.status(404).json({ error: 'Party not found' });

    const oldName = customer.name;
    const oldMobile = customer.mobile;

    const updateFields = [
      'name', 'mobile', 'alternateNumber', 'email', 'address', 'city', 'state',
      'pincode', 'partyType', 'panNo', 'aadharNo', 'remarks', 'notes', 'documents'
    ];

    updateFields.forEach(f => {
      if (req.body[f] !== undefined) customer[f] = req.body[f];
    });

    await customer.save();

    // Two-way sync: If party is a SELLER, sync to Vehicle and VehiclePurchase
    if (customer.partyType === 'SELLER' || customer.partyType === 'BOTH') {
      const sellerFilter = {
        $or: [
          ...(oldMobile ? [{ sellerPhone: oldMobile }] : []),
          ...(oldName ? [{ sellerName: oldName }] : []),
          ...(customer.mobile ? [{ sellerPhone: customer.mobile }] : [])
        ]
      };
      await VehiclePurchase.updateMany(sellerFilter, {
        $set: {
          sellerName: customer.name,
          seller_name: customer.name,
          sellerPhone: customer.mobile,
          seller_phone: customer.mobile,
          sellerAddress: customer.address || 'Raipur'
        }
      }).catch(() => {});

      await Vehicle.updateMany(sellerFilter, {
        $set: {
          sellerName: customer.name,
          seller_name: customer.name,
          sellerPhone: customer.mobile,
          seller_phone: customer.mobile
        }
      }).catch(() => {});
    }

    // Two-way sync: If party is a CUSTOMER (buyer), sync to VehicleSale
    if (customer.partyType === 'CUSTOMER' || customer.partyType === 'BOTH') {
      const buyerFilter = {
        $or: [
          ...(oldMobile ? [{ customerPhone: oldMobile }] : []),
          ...(oldName ? [{ customerName: oldName }] : [])
        ]
      };
      await VehicleSale.updateMany(buyerFilter, {
        $set: {
          customerName: customer.name,
          customerPhone: customer.mobile,
          customerAddress: customer.address || 'Raipur'
        }
      }).catch(() => {});
    }

    res.json(customer);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

// @desc Delete customer or seller
exports.deleteCustomer = async (req, res) => {
  try {
    const { id } = req.params;
    let customer = null;
    if (id.match(/^[0-9a-fA-F]{24}$/)) {
      customer = await Customer.findById(id);
    }
    if (!customer) {
      customer = await Customer.findOne({ customerId: id });
    }

    if (!customer) return res.status(404).json({ error: 'Party not found' });

    await Customer.findByIdAndDelete(customer._id);
    res.json({ success: true, message: 'Record deleted successfully' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};
