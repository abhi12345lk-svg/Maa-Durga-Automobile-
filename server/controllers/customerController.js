const Customer = require('../models/Customer');
const VehicleSale = require('../models/VehicleSale');
const VehiclePurchase = require('../models/VehiclePurchase');
const Vehicle = require('../models/Vehicle');

// Helper to generate next unique customer ID
const generatePartyId = async (prefix = 'MDA-CUST') => {
  const count = await Customer.countDocuments();
  const rand = Math.floor(1000 + Math.random() * 9000);
  return `${prefix}-${(count + 1).toString().padStart(4, '0')}-${rand}`;
};

// @desc Get customers (Buyers) or all parties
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
    const customers = await Customer.find(filter)
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(Number(limit));

    res.json({
      data: customers,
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

// @desc Get single party profile with vehicle history
exports.getCustomerById = async (req, res) => {
  try {
    const { id } = req.params;
    let customer = null;
    if (id.match(/^[0-9a-fA-F]{24}$/)) {
      customer = await Customer.findById(id);
    }
    if (!customer) {
      customer = await Customer.findOne({ customerId: id });
    }
    if (!customer) {
      customer = await Customer.findOne({ mobile: id });
    }

    if (!customer) return res.status(404).json({ error: 'Customer / Seller not found' });

    // Fetch related vehicle history
    const sales = await VehicleSale.find({
      $or: [
        { customerId: customer.customerId },
        { customerName: customer.name },
        { customerPhone: customer.mobile }
      ]
    });

    const purchases = await VehiclePurchase.find({
      $or: [
        { sellerId: customer.customerId },
        { sellerName: customer.name },
        { seller_name: customer.name },
        { sellerPhone: customer.mobile }
      ]
    });

    res.json({
      ...customer.toObject(),
      vehicleHistory: {
        purchasedFromDealership: sales,
        soldToDealership: purchases
      }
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
