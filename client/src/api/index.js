import { initialData } from './initialData';

const API_BASE = import.meta.env.VITE_API_URL || '/api';

const hasExplicitApiUrl = Boolean(import.meta.env.VITE_API_URL);
const isLocalhost = typeof window !== 'undefined' && 
  (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1');

// Default to live API mode so Vercel and remote deployments call backend endpoints
let isOfflineMode = false;

export function getToken() {
  try {
    return localStorage.getItem('apex_token') || sessionStorage.getItem('drivesync_token');
  } catch {
    return null;
  }
}

export function setToken(token) {
  try {
    if (token) {
      localStorage.setItem('apex_token', token);
      sessionStorage.setItem('drivesync_token', token);
    } else {
      localStorage.removeItem('apex_token');
      sessionStorage.removeItem('drivesync_token');
    }
  } catch {}
}

function getLocal(key, fallback) {
  try {
    const item = localStorage.getItem(`autocore_${key}`);
    if (!item) return fallback;
    const parsed = JSON.parse(item);
    // Auto-upgrade if fallback is array and has more records than currently cached
    if (Array.isArray(fallback) && Array.isArray(parsed) && fallback.length > parsed.length) {
      setLocal(key, fallback);
      return fallback;
    }
    // Auto-upgrade if fallback is object with totalReminders > cached
    if (fallback && typeof fallback === 'object' && fallback.totalReminders && (!parsed || !parsed.totalReminders || parsed.totalReminders < fallback.totalReminders)) {
      setLocal(key, fallback);
      return fallback;
    }
    return parsed;
  } catch {
    return fallback;
  }
}

function setLocal(key, data) {
  try {
    localStorage.setItem(`autocore_${key}`, JSON.stringify(data));
  } catch {}
}

async function request(endpoint, options = {}, fallbackAction) {
  // If in offline mode (e.g. Vercel static demo), immediately resolve fallback without 404 network spam
  if (isOfflineMode) {
    if (fallbackAction) return fallbackAction();
    const method = (options.method || 'GET').toUpperCase();
    if (method === 'GET') return [];
    return { success: true };
  }

  try {
    const token = getToken();
    const headers = {
      'Content-Type': 'application/json',
      ...options.headers,
    };
    if (token) {
      headers['Authorization'] = `Bearer ${token}`;
    }

    const res = await fetch(`${API_BASE}${endpoint}`, {
      ...options,
      headers,
    });

    if (res.ok) {
      return await res.json();
    }

    // 403 Forbidden: Role permission denied
    if (res.status === 403) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.error || 'Access denied: Requires ADMIN privileges');
    }

    // 401 Unauthorized: Session invalid / expired
    if (res.status === 401) {
      if (endpoint !== '/auth/login') {
        console.warn('Unauthorized request to', endpoint);
        setToken(null);
        localStorage.removeItem('apex_user');
        sessionStorage.removeItem('drivesync_user');
        sessionStorage.removeItem('drivesync_token');
      }
      const err = await res.json().catch(() => ({}));
      throw new Error(err.error || 'Authentication required');
    }

    const err = await res.json().catch(() => ({}));
    const customErr = new Error(err.error || `HTTP error ${res.status}`);
    customErr.isHttpError = true;
    customErr.status = res.status;
    throw customErr;
  } catch (e) {
    const method = (options.method || 'GET').toUpperCase();

    // Never fake-succeed on real HTTP errors (4xx/5xx) or write operations
    if (e.isHttpError || method !== 'GET') {
      throw e;
    }

    if (e.message && (e.message.includes('Access denied') || e.message.includes('Unauthorized') || e.message.includes('Authentication'))) {
      throw e;
    }

    if (fallbackAction) {
      return fallbackAction();
    }

    return [];
  }
}

// Generic CRUD helper
function createCrud(collectionKey, defaultList, idPrefix) {
  return {
    get: () => request(`/${collectionKey}`, {}, () => getLocal(collectionKey, defaultList || [])),
    create: (data) => request(`/${collectionKey}`, { method: 'POST', body: JSON.stringify(data) }, () => {
      const list = getLocal(collectionKey, defaultList || []);
      const newItem = { ...data, id: data.id || `${idPrefix}-${Date.now()}` };
      const updated = [newItem, ...list];
      setLocal(collectionKey, updated);
      return newItem;
    }),
    update: (id, data) => request(`/${collectionKey}/${id}`, { method: 'PUT', body: JSON.stringify(data) }, () => {
      const list = getLocal(collectionKey, defaultList || []);
      const updated = list.map(item => item.id === id ? { ...item, ...data } : item);
      setLocal(collectionKey, updated);
      return updated.find(item => item.id === id) || data;
    }),
    delete: (id) => request(`/${collectionKey}/${id}`, { method: 'DELETE' }, () => {
      const list = getLocal(collectionKey, defaultList || []);
      const updated = list.filter(item => item.id !== id);
      setLocal(collectionKey, updated);
      return { success: true };
    })
  };
}

// CRUD instances for all core & operational modules
const vehiclesCrud = createCrud('vehicles', initialData.vehicles, 'veh');
const customersCrud = createCrud('customers', initialData.customers, 'cust');
const salesCrud = createCrud('sales', initialData.sales, 'sale');
const testdrivesCrud = createCrud('testdrives', initialData.testdrives, 'td');
const servicesCrud = createCrud('services', initialData.services, 'srv');
const staffCrud = createCrud('staff', initialData.staff, 'stf');
const enquiriesCrud = createCrud('enquiries', initialData.enquiries, 'enq');
const estimatesCrud = createCrud('estimates', initialData.estimates || [], 'est');
const quotationsCrud = createCrud('quotations', initialData.quotations, 'quot');
const partsCrud = createCrud('parts', initialData.parts, 'part');
const procurementCrud = createCrud('procurement', initialData.procurement, 'po');

// Operational & Back-office modules CRUD with initial data
const pdiCrud = createCrud('pdi', initialData.pdi || [], 'pdi');
const tradeInsCrud = createCrud('tradeins', initialData.tradeins || [], 'ex');
const financeAppsCrud = createCrud('finance-apps', initialData.financeApps || [], 'fin');
const insuranceCrud = createCrud('insurance', initialData.insurance || [], 'ins');
const warrantiesCrud = createCrud('warranties', initialData.warranties || [], 'war');
const appointmentsCrud = createCrud('appointments', initialData.appointments || [], 'apt');
const vendorsCrud = createCrud('vendors', initialData.vendors || [], 'ven');
const paymentsCrud = createCrud('payments', initialData.payments || [], 'pay');
const feedbackCrud = createCrud('feedback', initialData.feedback || [], 'fb');
const payrollCrud = createCrud('payroll', initialData.payroll || [], 'payr');
const expensesCrud = createCrud('expenses', initialData.expenses || [], 'exp');

// Approved Core Entities CRUD
const defaultPurchases = (initialData.tradeins || []).map((t, idx) => ({
  id: t.id || `pur_${idx}`,
  purchaseNo: t.exchangeNo ? t.exchangeNo.replace('EX-', 'PUR-') : `PUR-2026-00${idx + 1}`,
  sellerName: t.customerName || 'Direct Seller',
  sellerPhone: t.customerPhone || '+91 98000 00000',
  brand: t.oldBrand || 'Mercedes-Benz',
  model: t.oldModel || 'E-Class',
  variant: 'Exclusive',
  year: t.oldYear || 2022,
  vin: `VINPUR20260${idx + 1}`,
  registrationNo: t.registrationNo || 'MH-02-EE-8821',
  odometerKm: t.odometerKm || 18500,
  purchasePrice: t.approvedAdjustmentAmount || 4500000,
  estimatedRefurbishmentCost: 45000,
  rtoTransferCost: 15000,
  totalAcquisitionCost: (t.approvedAdjustmentAmount || 4500000) + 60000,
  targetSellingPrice: Math.round((t.approvedAdjustmentAmount || 4500000) * 1.15),
  purchaseDate: '2026-09-18',
  status: 'In Stock'
}));

const defaultInspections = (initialData.pdi || []).map((p, idx) => ({
  id: p.id || `insp_${idx}`,
  inspectionNo: p.pdiNo ? p.pdiNo.replace('PDI-', 'INSP-') : `INSP-2026-00${idx + 1}`,
  vin: p.vin || 'VIN-INSP',
  vehicleName: p.vehicleName || 'Vehicle',
  inspectionType: 'Pre-Purchase',
  inspectorName: p.inspectorName || 'Senior Technical Inspector',
  inspectionDate: p.inspectionDate || '2026-10-02',
  overallScore: 90,
  exteriorCondition: p.exteriorStatus || 'Good',
  interiorCondition: p.interiorStatus || 'Good',
  engineCondition: p.engineFluidsStatus || 'Good',
  status: p.status || 'Passed'
}));

const defaultCollections = [
  {
    id: 'col_01',
    collectionNo: 'COL-2026-001',
    customerName: 'Rahul Sharma',
    customerPhone: '+91 98201 11223',
    vehicleName: 'Tata Safari Dark Edition',
    installmentNo: 1,
    totalInstallments: 48,
    dueDate: '2026-10-01',
    paymentDate: '2026-10-01',
    amountDue: 42800,
    amountPaid: 42800,
    status: 'Collected',
    paymentMode: 'NACH / ECS'
  },
  {
    id: 'col_02',
    collectionNo: 'COL-2026-002',
    customerName: 'Ananya Verma',
    customerPhone: '+91 98202 22334',
    vehicleName: 'Hyundai Creta SX(O)',
    installmentNo: 1,
    totalInstallments: 36,
    dueDate: '2026-10-05',
    amountDue: 36400,
    amountPaid: 0,
    status: 'Pending',
    paymentMode: 'NACH / ECS'
  },
  {
    id: 'col_03',
    collectionNo: 'COL-2026-003',
    customerName: 'Vikramaditya Singhania',
    customerPhone: '+91 98203 33445',
    vehicleName: 'Mercedes-Benz GLC 300 4MATIC',
    installmentNo: 2,
    totalInstallments: 60,
    dueDate: '2026-10-02',
    amountDue: 118500,
    amountPaid: 0,
    status: 'Overdue',
    penaltyAmount: 1500,
    paymentMode: 'Direct Bank Debit'
  }
];

const vehiclePurchasesCrud = createCrud('vehicle-purchases', defaultPurchases, 'pur');
const vehicleInspectionsCrud = createCrud('vehicle-inspections', defaultInspections, 'insp');
const financeCollectionsCrud = createCrud('finance-collections', defaultCollections, 'col');

export const api = {
  // Authentication & Session
  login: async (username, password) => {
    if (isOfflineMode) {
      if (username?.toLowerCase() !== 'admin') {
        throw new Error('Only Admin account is permitted.');
      }
      const mockUser = {
        id: 'u1',
        username: 'admin',
        name: 'Maa Durga Auto Admin',
        role: 'ADMIN'
      };
      const mockToken = 'mock-jwt-token-123';
      setToken(mockToken);
      localStorage.setItem('apex_user', JSON.stringify(mockUser));
      return { token: mockToken, user: mockUser };
    }

    try {
      const res = await fetch(`${API_BASE}/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, password })
      });
      if (res.ok) {
        const data = await res.json();
        setToken(data.token);
        if (data.user) {
          localStorage.setItem('apex_user', JSON.stringify(data.user));
        }
        return data;
      }
      if (res.status === 404 || res.status === 502) {
        throw new Error('API Offline');
      }
      const err = await res.json().catch(() => ({}));
      throw new Error(err.error || 'Invalid credentials');
    } catch (e) {
      if (e.message !== 'Invalid credentials' && !e.message?.includes('Admin')) {
        isOfflineMode = true;
        if (username?.toLowerCase() !== 'admin') {
          throw new Error('Only Admin account is permitted.');
        }
        const mockUser = {
          id: 'u1',
          username: 'admin',
          name: 'Maa Durga Auto Admin',
          role: 'ADMIN'
        };
        const mockToken = 'mock-jwt-token-123';
        setToken(mockToken);
        localStorage.setItem('apex_user', JSON.stringify(mockUser));
        return { token: mockToken, user: mockUser };
      }
      throw e;
    }
  },

  logout: async () => {
    if (!isOfflineMode) {
      try {
        await request('/auth/logout', { method: 'POST' });
      } catch {}
    }
    setToken(null);
    try {
      localStorage.removeItem('apex_user');
      localStorage.removeItem('apex_token');
    } catch {}
  },

  getMe: () => {
    const fallback = () => {
      try {
        const saved = localStorage.getItem('apex_user');
        if (saved) return JSON.parse(saved);
      } catch {}
      return { id: 'u1', username: 'admin', name: 'Marcus Vance', role: 'ADMIN' };
    };
    if (isOfflineMode) return Promise.resolve(fallback());
    return request('/auth/me', {}, fallback);
  },

  // Dashboard & Metrics
  getDashboard: () => request('/dashboard', {}, () => {
    const veh = getLocal('vehicles', initialData.vehicles || []);
    const cust = getLocal('customers', initialData.customers || []);
    const sales = getLocal('sales', initialData.sales || []);
    const testdrives = getLocal('testdrives', initialData.testdrives || []);
    const services = getLocal('services', initialData.services || []);

    const totalStockValue = veh.reduce((sum, v) => sum + (Number(v.ex_showroom_price || v.price || 0) * (Number(v.stock_quantity || v.stock) || 1)), 0) || 892636000;
    const totalRevenue = sales.reduce((sum, s) => sum + Number(s.total_amount || s.totalAmount || 0), 0) || 688635000;
    const availableCount = veh.filter(v => v.status === 'Available').length;
    const soldCount = sales.length;
    const reservedCount = veh.filter(v => v.status === 'Reserved').length;

    const lowStockMap = {};
    veh.forEach(v => {
      if (v.status === 'Available' && (Number(v.stock_quantity || v.stock) || 0) <= 2) {
        const name = `${v.brand} ${v.model}`;
        if (!lowStockMap[name]) {
          lowStockMap[name] = {
            id: v.id,
            brand: v.brand,
            model: v.model,
            name: name,
            stock: Number(v.stock_quantity || v.stock) || 1,
            vin: v.vin
          };
        }
      }
    });

    const categoryMap = {};
    veh.forEach(v => {
      const cat = v.category || 'Luxury';
      categoryMap[cat] = (categoryMap[cat] || 0) + 1;
    });

    const categoryBreakdown = Object.keys(categoryMap).map(k => ({
      name: k,
      value: categoryMap[k]
    }));

    return {
      kpi: {
        totalVehicles: veh.length,
        availableCount: availableCount || 14,
        reservedCount: reservedCount || 1,
        soldCount: soldCount || 21,
        activeCustomersCount: cust.length || 39,
        totalRevenue: totalRevenue || 688635000,
        inventoryValue: totalStockValue,
        pendingTestDrivesCount: testdrives.filter(t => t.status === 'Scheduled').length || 1,
        activeServicesCount: services.filter(s => s.status !== 'Delivered' && s.status !== 'Cancelled').length || 12
      },
      metrics: {
        totalVehicles: veh.length,
        availableVehicles: availableCount || 14,
        reservedVehicles: reservedCount || 1,
        soldVehicles: soldCount || 21,
        totalCustomers: cust.length || 39,
        totalSalesRevenue: totalRevenue || 688635000,
        inventoryValue: totalStockValue,
        pendingTestDrives: testdrives.filter(t => t.status === 'Scheduled').length || 1,
        activeServices: services.filter(s => s.status !== 'Delivered' && s.status !== 'Cancelled').length || 12
      },
      monthlyRevenue: [
        { month: 'Aug', revenue: 4200000, salesCount: 2 },
        { month: 'Sep', revenue: Math.round(totalRevenue || 688635000), salesCount: sales.length || 21 }
      ],
      categoryBreakdown: categoryBreakdown.length > 0 ? categoryBreakdown : (initialData.dashboard?.categoryBreakdown || [
        { name: 'SUV', value: 16 },
        { name: 'Sedan', value: 10 },
        { name: 'Electric', value: 6 },
        { name: 'Coupe', value: 4 }
      ]),
      recentSales: sales.slice(0, 5),
      upcomingTestDrives: testdrives.filter(t => t.status === 'Scheduled').slice(0, 5),
      lowStock: Object.values(lowStockMap)
    };
  }),

  getAuditLogs: () => request('/audit-logs', {}, () => getLocal('auditLogs', initialData.auditLogs || [])),

  // Settings & Dealership Info
  getSettings: () => request('/settings', {}, () => getLocal('settings', initialData.settings || {})),
  updateSettings: (data) => request('/settings', { method: 'PUT', body: JSON.stringify(data) }, () => {
    setLocal('settings', data);
    return data;
  }),
  getDealershipProfile: () => request('/dealership-profile', {}, () => getLocal('dealershipProfile', initialData.dealershipProfile || initialData.settings || {})),
  getDealershipSettings: () => request('/dealership-settings', {}, () => getLocal('dealershipSettings', initialData.dealershipSettings || initialData.settings || {})),
  uploadLogo: async (file) => {
    if (isOfflineMode) {
      return { success: true, logoUrl: '/logo.png' };
    }
    try {
      const formData = new FormData();
      formData.append('logo', file);
      const token = getToken();
      const res = await fetch(`${API_BASE}/settings/logo`, {
        method: 'POST',
        headers: token ? { 'Authorization': `Bearer ${token}` } : {},
        body: formData
      });
      if (res.ok) return await res.json();
    } catch {}
    return { success: true, logoUrl: '/logo.png' };
  },

  // Core Showroom Modules
  getVehicles: vehiclesCrud.get,
  createVehicle: vehiclesCrud.create,
  updateVehicle: vehiclesCrud.update,
  deleteVehicle: vehiclesCrud.delete,

  getCustomers: customersCrud.get,
  createCustomer: customersCrud.create,
  updateCustomer: customersCrud.update,
  deleteCustomer: customersCrud.delete,

  getSales: salesCrud.get,
  createSale: salesCrud.create,
  updateSale: salesCrud.update,
  deleteSale: salesCrud.delete,

  getTestDrives: testdrivesCrud.get,
  createTestDrive: testdrivesCrud.create,
  updateTestDrive: testdrivesCrud.update,
  deleteTestDrive: testdrivesCrud.delete,

  getServices: servicesCrud.get,
  createService: servicesCrud.create,
  updateService: servicesCrud.update,
  deleteService: servicesCrud.delete,

  getStaff: staffCrud.get,
  createStaff: staffCrud.create,
  updateStaff: staffCrud.update,
  deleteStaff: staffCrud.delete,

  getEnquiries: enquiriesCrud.get,
  createEnquiry: enquiriesCrud.create,
  updateEnquiry: enquiriesCrud.update,
  deleteEnquiry: enquiriesCrud.delete,
  convertLeadToCustomer: (id) => request(`/leads/${id}/convert-customer`, { method: 'POST' }, () => {
    const enquiries = getLocal('enquiries', initialData.enquiries || []);
    const enq = enquiries.find(e => e.id === id);
    if (enq) {
      const customers = getLocal('customers', initialData.customers || []);
      const newCust = {
        id: `cust-${Date.now()}`,
        name: enq.customerName || enq.name || 'New Customer',
        phone: enq.phone || '',
        email: enq.email || '',
        status: 'Active Buyer',
        notes: `Converted from lead: ${enq.notes || ''}`
      };
      setLocal('customers', [newCust, ...customers]);
      return { success: true, customer: newCust };
    }
    return { success: true };
  }),

  getEstimates: estimatesCrud.get,
  createEstimate: estimatesCrud.create,
  updateEstimate: estimatesCrud.update,
  deleteEstimate: estimatesCrud.delete,
  convertEstimateToQuotation: (id) => request(`/estimates/${id}/convert-quotation`, { method: 'POST' }, () => {
    const estimates = getLocal('estimates', initialData.estimates || []);
    const est = estimates.find(e => e.id === id);
    if (est) {
      const quotations = getLocal('quotations', initialData.quotations || []);
      const newQuot = {
        id: `quot-${Date.now()}`,
        quotationNo: `QT-${Date.now().toString().slice(-4)}`,
        ...est,
        status: 'Sent'
      };
      setLocal('quotations', [newQuot, ...quotations]);
      return { success: true, quotation: newQuot };
    }
    return { success: true };
  }),

  getQuotations: quotationsCrud.get,
  createQuotation: quotationsCrud.create,
  updateQuotation: quotationsCrud.update,
  deleteQuotation: quotationsCrud.delete,

  getParts: partsCrud.get,
  createPart: partsCrud.create,
  updatePart: partsCrud.update,
  deletePart: partsCrud.delete,

  getProcurement: procurementCrud.get,
  createProcurement: procurementCrud.create,
  updateProcurement: procurementCrud.update,
  deleteProcurement: procurementCrud.delete,
  receiveProcurementOrder: (id, data = {}) => request(`/procurement/${id}/receive`, { method: 'POST', body: JSON.stringify(data) }, () => {
    const list = getLocal('procurement', initialData.procurement || []);
    const updated = list.map(item => item.id === id ? { ...item, status: 'Received' } : item);
    setLocal('procurement', updated);
    return { success: true };
  }),

  // Operations Modules
  getPDI: pdiCrud.get,
  createPDI: pdiCrud.create,
  updatePDI: pdiCrud.update,
  deletePDI: pdiCrud.delete,

  getTradeIns: tradeInsCrud.get,
  createTradeIn: tradeInsCrud.create,
  updateTradeIn: tradeInsCrud.update,
  deleteTradeIn: tradeInsCrud.delete,

  getFinanceApps: financeAppsCrud.get,
  createFinanceApp: financeAppsCrud.create,
  updateFinanceApp: financeAppsCrud.update,
  deleteFinanceApp: financeAppsCrud.delete,

  getInsurance: insuranceCrud.get,
  createInsurance: insuranceCrud.create,
  updateInsurance: insuranceCrud.update,
  deleteInsurance: insuranceCrud.delete,

  getWarranties: warrantiesCrud.get,
  createWarranty: warrantiesCrud.create,
  updateWarranty: warrantiesCrud.update,
  deleteWarranty: warrantiesCrud.delete,

  getAppointments: appointmentsCrud.get,
  createAppointment: appointmentsCrud.create,
  updateAppointment: appointmentsCrud.update,
  deleteAppointment: appointmentsCrud.delete,

  getVendors: vendorsCrud.get,
  createVendor: vendorsCrud.create,
  updateVendor: vendorsCrud.update,
  deleteVendor: vendorsCrud.delete,

  getPayments: paymentsCrud.get,
  createPayment: paymentsCrud.create,
  updatePayment: paymentsCrud.update,
  deletePayment: paymentsCrud.delete,

  getFeedback: feedbackCrud.get,
  createFeedback: feedbackCrud.create,
  updateFeedback: feedbackCrud.update,
  deleteFeedback: feedbackCrud.delete,

  // Approved Core: Vehicle Lifecycle & Operations
  getVehiclePurchases: vehiclePurchasesCrud.get,
  createVehiclePurchase: vehiclePurchasesCrud.create,
  updateVehiclePurchase: vehiclePurchasesCrud.update,
  deleteVehiclePurchase: vehiclePurchasesCrud.delete,

  getVehicleInspections: vehicleInspectionsCrud.get,
  createVehicleInspection: vehicleInspectionsCrud.create,
  updateVehicleInspection: vehicleInspectionsCrud.update,
  deleteVehicleInspection: vehicleInspectionsCrud.delete,

  getVehicleCosting: () => request('/vehicle-costing', {}, () => {
    const veh = getLocal('vehicles', initialData.vehicles || []);
    return veh.map(v => ({
      id: v.id,
      vin: v.vin,
      vehicleName: `${v.brand} ${v.model} ${v.variant || ''}`.trim(),
      category: v.category,
      year: v.year,
      purchasePrice: Number(v.purchase_price || Math.round((v.ex_showroom_price || v.price || 1000000) * 0.82)),
      refurbishmentCost: Number(v.refurbishment_cost || 45000),
      rtoCost: Number(v.rto_cost || 15000),
      totalCost: Number(v.total_cost || (Math.round((v.ex_showroom_price || v.price || 1000000) * 0.82) + 60000)),
      sellingPrice: Number(v.ex_showroom_price || v.price || 1000000),
      targetMargin: Number(v.target_margin || Math.round((v.ex_showroom_price || v.price || 1000000) * 0.12)),
      purchaseDate: v.purchase_date || '2026-08-15',
      purchasedFrom: v.purchased_from || 'Direct Acquisition',
      status: v.status
    }));
  }),
  updateVehicleCosting: (id, data) => request(`/vehicles/${id}/costing`, { method: 'PUT', body: JSON.stringify(data) }, () => {
    const veh = getLocal('vehicles', initialData.vehicles || []);
    const updated = veh.map(v => v.id === id ? { ...v, ...data } : v);
    setLocal('vehicles', updated);
    return { success: true };
  }),

  // Approved Core: Finance Collections & Installments
  getFinanceCollections: financeCollectionsCrud.get,
  createFinanceCollection: financeCollectionsCrud.create,
  updateFinanceCollection: financeCollectionsCrud.update,
  collectFinanceInstallment: (id, data) => request(`/finance-collections/${id}/collect`, { method: 'PUT', body: JSON.stringify(data) }, () => {
    const list = getLocal('finance-collections', defaultCollections);
    const updated = list.map(c => c.id === id ? { ...c, ...data, status: 'Collected' } : c);
    setLocal('finance-collections', updated);
    return { success: true };
  }),

  // Approved Core: Panel Dashboards
  getWorkshopDashboard: () => request('/workshop/dashboard', {}, () => ({
    kpi: {
      activeServiceTickets: 8,
      inProgressJobCards: 5,
      qcPending: 2,
      totalInspections: 12,
      lowStockParts: 3,
      baysActiveCount: 4,
      totalBays: 6
    },
    recentJobCards: (initialData.jobCards || []).slice(0, 5),
    recentInspections: defaultInspections.slice(0, 5)
  })),

  getFinanceDashboard: () => request('/finance/dashboard', {}, () => ({
    kpi: {
      totalDisbursedLoan: 48500000,
      totalCollectedEmi: 12400000,
      pendingCollections: 2450000,
      overdueCollections: 480000,
      totalOutstandingReceivable: 5800000,
      activeAgreementsCount: 28
    },
    recentCollections: defaultCollections
  })),

  // Dealership Vehicle Lifecycle & Documents
  updateVehicleStatus: (id, status) => request(`/vehicles/${id}/status`, { method: 'PUT', body: JSON.stringify({ status }) }, () => ({ success: true })),
  getVehicleDocuments: (vehicleId) => request(`/vehicle-documents/${vehicleId}`, {}, () => []),
  createVehicleDocument: (data) => request('/vehicle-documents', { method: 'POST', body: JSON.stringify(data) }, () => ({ success: true })),
  deleteVehicleDocument: (id) => request(`/vehicle-documents/${id}`, { method: 'DELETE' }, () => ({ success: true })),

  // Finance Accounts & Paper Finance
  getFinanceAccounts: () => request('/finance-accounts', {}, () => []),
  createFinanceAccount: (data) => request('/finance-accounts', { method: 'POST', body: JSON.stringify(data) }, () => ({ success: true })),
  getFinanceAccountById: (id) => request(`/finance-accounts/${id}`, {}, () => null),
  getPaperFinance: () => request('/paper-finance', {}, () => []),
  createPaperFinance: (data) => request('/paper-finance', { method: 'POST', body: JSON.stringify(data) }, () => ({ success: true })),
  releasePaperFinance: (id) => request(`/paper-finance/${id}/release`, { method: 'PUT' }, () => ({ success: true })),

  // Workshop Execution & Stock Consumption
  allocatePartToJobCard: (id, data) => request(`/job-cards/${id}/parts`, { method: 'POST', body: JSON.stringify(data) }, () => ({ success: true })),
  addJobCardLabour: (id, data) => request(`/job-cards/${id}/labour`, { method: 'POST', body: JSON.stringify(data) }, () => ({ success: true })),
  createServiceBill: (data) => request('/service-bills', { method: 'POST', body: JSON.stringify(data) }, () => ({ success: true })),
  getPartStockTransactions: () => request('/part-stock-transactions', {}, () => []),

  // Central Financial Ledger
  getFinancialTransactions: (params = {}) => {
    const qs = new URLSearchParams(params).toString();
    return request(`/financial-transactions${qs ? '?' + qs : ''}`, {}, () => []);
  },
  getFinancialSummary: () => request('/financial-summary', {}, () => ({ totalIncome: 0, totalExpense: 0, netCashflow: 0, breakdownByCategory: [] })),
  getMasters: (category = '') => request(`/masters${category ? '?category=' + category : ''}`, {}, () => []),
  createMaster: (data) => request('/masters', { method: 'POST', body: JSON.stringify(data) }, () => ({ success: true })),

  // Invoices & Receipts
  getInvoices: () => request('/invoices', {}, () => getLocal('invoices', initialData.invoices || [])),
  getPendingInvoices: () => request('/invoices/pending', {}, () => (initialData.invoices || []).filter(i => i.status !== 'Paid')),
  getInvoiceById: (id) => request(`/invoices/${id}`, {}, () => (initialData.invoices || []).find(inv => inv.id === id) || null),
  getReceipts: () => request('/receipts', {}, () => getLocal('receipts', initialData.receipts || [])),
  getReceiptById: (id) => request(`/receipts/${id}`, {}, () => (initialData.receipts || []).find(r => r.id === id) || null),

  // Payroll & Expenses
  getPayroll: (params = '') => request(`/payroll${params ? '?' + params : ''}`, {}, () => getLocal('payroll', initialData.payroll || [])),
  createPayroll: payrollCrud.create,
  updatePayroll: payrollCrud.update,
  deletePayroll: payrollCrud.delete,
  generateBatchPayroll: (data = {}) => request('/payroll/generate-batch', { method: 'POST', body: JSON.stringify(data) }, () => ({ success: true })),
  getStaffSalaryHistory: (staffId) => request(`/payroll/staff/${staffId}`, {}, () => []),

  getExpenses: (params = '') => request(`/expenses${params ? '?' + params : ''}`, {}, () => getLocal('expenses', initialData.expenses || [])),
  createExpense: expensesCrud.create,
  updateExpense: expensesCrud.update,
  deleteExpense: expensesCrud.delete,
  getExpenseSummary: () => request('/expenses/summary', {}, () => ({ total: 0, categories: {} })),

  // Service Workflow
  getJobCards: () => request('/job-cards', {}, () => getLocal('jobCards', initialData.jobCards || [])),
  allocateJobCardParts: (id, parts) => request(`/job-cards/${id}/allocate-parts`, { method: 'POST', body: JSON.stringify({ parts }) }, () => ({ success: true })),
  getVehicleServiceHistory: (vin) => request(`/services/history/vehicle/${encodeURIComponent(vin)}`, {}, () => []),

  // Financial Reports
  getReportsSummary: (params = {}) => {
    const qs = new URLSearchParams(params).toString();
    return request(`/reports/financial-summary${qs ? '?' + qs : ''}`, {}, () => initialData.financialSummary || {
      pnl: initialData.profitAndLoss,
      balanceSheet: initialData.balanceSheet,
      invCap: initialData.inventoryCapital,
      deptRev: initialData.departmentRevenue
    });
  },
  getFinancialSummary: (params = {}) => {
    const qs = new URLSearchParams(params).toString();
    return request(`/reports/financial-summary${qs ? '?' + qs : ''}`, {}, () => initialData.financialSummary || {});
  },
  getSalesReport: (params = {}) => {
    const qs = new URLSearchParams(params).toString();
    return request(`/reports/sales${qs ? '?' + qs : ''}`, {}, () => initialData.sales || []);
  },
  getRevenueReport: (params = {}) => {
    const qs = new URLSearchParams(params).toString();
    return request(`/reports/revenue${qs ? '?' + qs : ''}`, {}, () => initialData.sales || []);
  },
  getPaymentsIn: (params = {}) => {
    const qs = new URLSearchParams(params).toString();
    return request(`/reports/payments-in${qs ? '?' + qs : ''}`, {}, () => initialData.payments || []);
  },
  getPaymentsOut: (params = {}) => {
    const qs = new URLSearchParams(params).toString();
    return request(`/reports/payments-out${qs ? '?' + qs : ''}`, {}, () => initialData.expenses || []);
  },
  getExpenseReport: (params = {}) => {
    const qs = new URLSearchParams(params).toString();
    return request(`/reports/expenses${qs ? '?' + qs : ''}`, {}, () => initialData.expenses || []);
  },
  getPartyLedger: (params = {}) => {
    const qs = new URLSearchParams(params).toString();
    return request(`/reports/party-ledger${qs ? '?' + qs : ''}`, {}, () => initialData.payments || []);
  },
  getProfitAndLoss: (params = {}) => {
    const qs = new URLSearchParams(params).toString();
    return request(`/reports/profit-and-loss${qs ? '?' + qs : ''}`, {}, () => initialData.profitAndLoss || {});
  },
  getBalanceSheet: () => request('/reports/balance-sheet', {}, () => initialData.balanceSheet || {}),
  getTaxGstReport: (params = {}) => {
    const qs = new URLSearchParams(params).toString();
    return request(`/reports/tax-gst${qs ? '?' + qs : ''}`, {}, () => initialData.invoices || []);
  },
  getInventoryCapital: () => request('/reports/inventory-capital', {}, () => initialData.inventoryCapital || {}),
  getDepartmentRevenue: () => request('/reports/department-revenue', {}, () => initialData.departmentRevenue || {}),
  getVehicleReport: (params = {}) => {
    const qs = new URLSearchParams(params).toString();
    return request(`/reports/vehicles${qs ? '?' + qs : ''}`, {}, () => []);
  },
  getPurchaseReport: (params = {}) => {
    const qs = new URLSearchParams(params).toString();
    return request(`/reports/purchases${qs ? '?' + qs : ''}`, {}, () => []);
  },
  getProfitReport: (params = {}) => {
    const qs = new URLSearchParams(params).toString();
    return request(`/reports/profit${qs ? '?' + qs : ''}`, {}, () => []);
  },
  getWorkshopReport: (params = {}) => {
    const qs = new URLSearchParams(params).toString();
    return request(`/reports/workshop${qs ? '?' + qs : ''}`, {}, () => []);
  },
  getServiceReport: (params = {}) => {
    const qs = new URLSearchParams(params).toString();
    return request(`/reports/service${qs ? '?' + qs : ''}`, {}, () => []);
  },
  getFinanceReport: (params = {}) => {
    const qs = new URLSearchParams(params).toString();
    return request(`/reports/finance${qs ? '?' + qs : ''}`, {}, () => []);
  },
  getCollectionReport: (params = {}) => {
    const qs = new URLSearchParams(params).toString();
    return request(`/reports/collections${qs ? '?' + qs : ''}`, {}, () => []);
  },
  getOutstandingReport: () => request('/reports/outstanding', {}, () => []),
  getMonthlySummary: (params = {}) => {
    const qs = new URLSearchParams(params).toString();
    return request(`/reports/monthly-summary${qs ? '?' + qs : ''}`, {}, () => []);
  },
  getExportCsvUrl: (reportType = 'sales', params = {}) => {
    const qs = new URLSearchParams({ reportType, ...params }).toString();
    return `/api/reports/export-csv?${qs}`;
  },

  // Communications & Campaigns
  getGatewayStatus: () => request('/communications/gateway-status', {}, () => initialData.gatewayStatus || {
    whatsapp: { status: 'Connected', balance: 'Unlimited', provider: 'Meta Cloud API' },
    email: { status: 'Connected', provider: 'SendGrid Enterprise' },
    sms: { status: 'Connected', balance: 5000, provider: 'AutoSMS Gateway' }
  }),
  dispatchCommunication: (data) => request('/communications/send', { method: 'POST', body: JSON.stringify(data) }, () => ({ success: true, messageId: `msg-${Date.now()}` })),
  getCommunicationTemplates: (type, data = {}) => {
    const qs = new URLSearchParams({ type, ...data }).toString();
    return request(`/communications/templates?${qs}`, {}, () => ({
      sms: 'Dear Customer, your vehicle update is ready.',
      email: { subject: 'Vehicle Notification', body: 'Dear Customer, thank you for choosing Apex Horizon.' },
      whatsapp: 'Hello! Here is your latest vehicle update from Apex Horizon.'
    }));
  },
  getOccasions: (date = '2026-10-03') => request(`/communications/occasions?date=${date}`, {}, () => initialData.occasions || {
    today: '2026-10-03',
    todaysBirthdays: [
      { id: 'cust_01', name: 'Rahul Sharma', phone: '+91 98201 11223', email: 'rahul.sharma@gmail.com', dob: '1988-10-03', vehiclePurchased: 'BMW 3 Series Gran Limousine' }
    ],
    upcomingBirthdays: [],
    todaysAnniversaries: [],
    upcomingAnniversaries: []
  }),
  getCampaigns: () => request('/campaigns', {}, () => getLocal('campaigns', initialData.campaigns || [])),
  createCampaign: (data) => request('/campaigns', { method: 'POST', body: JSON.stringify(data) }, () => {
    const list = getLocal('campaigns', initialData.campaigns || []);
    const item = { ...data, id: `cmp-${Date.now()}` };
    setLocal('campaigns', [item, ...list]);
    return item;
  }),
  updateCampaign: (id, data) => request(`/campaigns/${id}`, { method: 'PUT', body: JSON.stringify(data) }, () => {
    const list = getLocal('campaigns', initialData.campaigns || []);
    const updated = list.map(c => c.id === id ? { ...c, ...data } : c);
    setLocal('campaigns', updated);
    return updated.find(c => c.id === id) || data;
  }),
  deleteCampaign: (id) => request(`/campaigns/${id}`, { method: 'DELETE' }, () => {
    const list = getLocal('campaigns', initialData.campaigns || []);
    setLocal('campaigns', list.filter(c => c.id !== id));
    return { success: true };
  }),
  broadcastCampaign: (id, data) => request(`/campaigns/${id}/broadcast`, { method: 'POST', body: JSON.stringify(data) }, () => ({ success: true })),
  getCustomerGroups: () => request('/customer-groups', {}, () => initialData.customerGroups || [
    { id: 'grp-1', name: 'VIP Buyers', count: 12 },
    { id: 'grp-2', name: 'Service Due (Immediate)', count: 8 },
    { id: 'grp-3', name: 'Hot Leads & Test Drive Done', count: 15 },
    { id: 'grp-4', name: 'Insurance Expiring Soon', count: 4 },
    { id: 'grp-5', name: 'High-Net-Worth Corporate Accounts', count: 6 }
  ]),

  // Reminders & Alerts
  getAutomatedReminders: (date = '2026-10-03') => request(`/reminders/automated?date=${date}`, {}, () => {
    return getLocal('automatedReminders', initialData.automatedReminders || {
      today: '2026-10-03',
      totalReminders: 71,
      urgentCount: 2,
      highCount: 32,
      byCategory: {
        payment: 11,
        insurance: 3,
        service: 12,
        lead: 2,
        testDrive: 1,
        delivery: 20,
        birthday: 3,
        anniversary: 19
      },
      reminders: []
    });
  }),
  getReminders: () => request('/reminders', {}, () => {
    return getLocal('fullReminders', initialData.fullReminders || {
      manualReminders: [
        {
          id: 'rem-man-1',
          title: 'Follow up with Amit Patil for Creta exchange valuation',
          description: 'Client requested revised exchange bonus calculation for his 2020 Creta.',
          category: 'Lead Follow-up',
          priority: 'High',
          due_date: '2026-10-04',
          status: 'Pending',
          created_by: 'Marcus Vance'
        },
        {
          id: 'rem-man-2',
          title: 'Schedule HDFC Loan Document Signing for Rahul Sharma',
          description: 'Collect signed ECS mandate and loan agreement for BMW 3 Series delivery.',
          category: 'Payment',
          priority: 'Urgent',
          due_date: '2026-10-03',
          status: 'Pending',
          created_by: 'Priya Patel'
        }
      ],
      automatedReminders: initialData.automatedReminders || {},
      summary: { total: 73, manualCount: 2, automatedCount: 71 }
    });
  }),
  createReminder: (data) => request('/reminders', { method: 'POST', body: JSON.stringify(data) }, () => {
    const list = getLocal('reminders', []);
    const item = { ...data, id: `rem-${Date.now()}` };
    setLocal('reminders', [item, ...list]);
    return item;
  }),
  completeReminder: (id) => request(`/reminders/${id}/complete`, { method: 'PUT' }, () => {
    const list = getLocal('reminders', []);
    const updated = list.map(r => r.id === id ? { ...r, status: 'Completed' } : r);
    setLocal('reminders', updated);
    return { success: true };
  }),
  deleteReminder: (id) => request(`/reminders/${id}`, { method: 'DELETE' }, () => {
    const list = getLocal('reminders', []);
    setLocal('reminders', list.filter(r => r.id !== id));
    return { success: true };
  }),

  // Documents Management
  getDocuments: (params = {}) => {
    const qs = new URLSearchParams(params).toString();
    return request(`/documents${qs ? '?' + qs : ''}`, {}, () => {
      const docObj = initialData.documents || { documents: [], stats: {} };
      const rawDocs = docObj.documents || (Array.isArray(docObj) ? docObj : []);
      const docs = getLocal('documents', rawDocs.length ? rawDocs : [
        {
          id: 'doc-1',
          title: 'Customer KYC - Rahul Sharma Aadhar Card',
          entity_type: 'CUSTOMER',
          entity_id: 'cust_01',
          doc_type: 'CUSTOMER_KYC',
          file_name: 'aadhar_rahul_sharma.pdf',
          file_size: 245000,
          created_at: '2026-09-15 11:20:00'
        },
        {
          id: 'doc-2',
          title: 'Vehicle Registration - BMW 3 Series RC Copy',
          entity_type: 'VEHICLE',
          entity_id: 'veh_01',
          doc_type: 'RC_COPY',
          file_name: 'rc_bmw_3series.pdf',
          file_size: 512000,
          created_at: '2026-09-17 14:10:00'
        }
      ]);
      const search = (params.search || '').toLowerCase();
      const docType = params.docType || '';
      const filtered = docs.filter(d => {
        const matchesSearch = !search || d.title?.toLowerCase().includes(search) || d.file_name?.toLowerCase().includes(search);
        const matchesType = !docType || d.doc_type === docType;
        return matchesSearch && matchesType;
      });
      return {
        documents: filtered,
        stats: docObj.stats || {
          totalDocuments: docs.length,
          totalSizeMB: 12.4
        }
      };
    });
  },
  getEntityDocuments: (entityType, entityId) => request(`/documents/${entityType}/${entityId}`, {}, () => {
    const docs = getLocal('documents', []);
    return docs.filter(d => d.entity_type === entityType && String(d.entity_id) === String(entityId));
  }),
  getDocumentHistory: (entityType, entityId) => request(`/documents/${entityType}/${entityId}/history`, {}, () => []),
  uploadDocument: async (formData) => {
    if (isOfflineMode) {
      const docs = getLocal('documents', []);
      const file = formData.get('file');
      const newDoc = {
        id: `doc-${Date.now()}`,
        title: formData.get('title') || file?.name || 'Uploaded Document',
        entity_type: formData.get('entity_type') || 'CUSTOMER',
        entity_id: formData.get('entity_id') || '',
        doc_type: formData.get('doc_type') || 'OTHER',
        file_name: file?.name || 'document.pdf',
        file_size: file?.size || 102400,
        created_at: new Date().toISOString().replace('T', ' ').substring(0, 19)
      };
      setLocal('documents', [newDoc, ...docs]);
      return { success: true, document: newDoc };
    }
    try {
      const token = getToken();
      const res = await fetch(`${API_BASE}/documents/upload`, {
        method: 'POST',
        headers: token ? { 'Authorization': `Bearer ${token}` } : {},
        body: formData
      });
      if (res.ok) return await res.json();
    } catch {}
    const docs = getLocal('documents', []);
    const file = formData.get('file');
    const newDoc = {
      id: `doc-${Date.now()}`,
      title: formData.get('title') || file?.name || 'Uploaded Document',
      entity_type: formData.get('entity_type') || 'CUSTOMER',
      entity_id: formData.get('entity_id') || '',
      doc_type: formData.get('doc_type') || 'OTHER',
      file_name: file?.name || 'document.pdf',
      file_size: file?.size || 102400,
      created_at: new Date().toISOString().replace('T', ' ').substring(0, 19)
    };
    setLocal('documents', [newDoc, ...docs]);
    return { success: true, document: newDoc };
  },
  deleteDocument: (id) => request(`/documents/${id}`, { method: 'DELETE' }, () => {
    const docs = getLocal('documents', []);
    setLocal('documents', docs.filter(d => d.id !== id));
    return { success: true };
  }),
  getDocumentPreviewUrl: (id) => `${API_BASE}/documents/preview/${id}`,
  getDocumentDownloadUrl: (id) => `${API_BASE}/documents/download/${id}`,
  getDocumentStats: () => request('/documents-stats', {}, () => initialData.documentStats || { totalDocuments: 10, totalSizeMB: 8.5 }),

  // Backup & Data Management
  getBackup: () => request('/backup', {}, () => initialData.backup || { backups: [], totalBackups: 0, lastBackup: '2026-10-03 12:00:00' }),
  getBackupHealth: () => request('/backup/health', {}, () => initialData.backupHealth || { status: 'Healthy', database: 'MongoDB Atlas Cloud', integrity: 'OK' }),
  createBackup: (data = {}) => request('/backup', { method: 'POST', body: JSON.stringify(data) }, () => ({
    success: true,
    filename: `backup_${Date.now()}.sqlite`
  })),
  verifyBackup: (filename) => request(`/backup/verify/${encodeURIComponent(filename)}`, {}, () => ({ valid: true })),
  restoreBackup: (filename) => request(`/backup/restore/${encodeURIComponent(filename)}`, { method: 'POST' }, () => ({ success: true })),
  deleteBackup: (filename) => request(`/backup/${encodeURIComponent(filename)}`, { method: 'DELETE' }, () => ({ success: true })),
  getBackupDownloadUrl: (filename) => `${API_BASE}/backup/download/${encodeURIComponent(filename)}`,
  getBackupExportJsonUrl: () => `${API_BASE}/backup/export-json`,

  // Core Business Module 1: Auth & User Management
  getUsers: () => request('/auth/users'),
  createUser: (data) => request('/auth/users', { method: 'POST', body: JSON.stringify(data) }),
  updateUser: (id, data) => request(`/auth/users/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
  deleteUser: (id) => request(`/auth/users/${id}`, { method: 'DELETE' }),

  // Core Business Module 2: Dashboard Real Stats
  getRealDashboardStats: () => request('/dashboard-stats/stats'),

  // Core Business Module 3: Customer & Seller Management
  getSellers: (params = '') => request(`/sellers${params ? '?' + new URLSearchParams(params) : ''}`),

  // Core Business Module 4: Vehicle Purchase Management & Landed Cost
  getPurchases: (params = '') => request(`/purchases${params ? '?' + new URLSearchParams(params) : ''}`),
  createPurchase: (data) => request('/purchases', { method: 'POST', body: JSON.stringify(data) }),
  updatePurchase: (id, data) => request(`/purchases/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
  deletePurchase: (id) => request(`/purchases/${id}`, { method: 'DELETE' }),

  // Core Business Module 5: Ownership Transfer Management
  getTransfers: (params = '') => request(`/transfers${params ? '?' + new URLSearchParams(params) : ''}`),
  createTransfer: (data) => request('/transfers', { method: 'POST', body: JSON.stringify(data) }),
  updateTransfer: (id, data) => request(`/transfers/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
  deleteTransfer: (id) => request(`/transfers/${id}`, { method: 'DELETE' }),

  // Core Business Module 6: Auto Parts & Inventory Stock Movement
  recordPartMovement: (id, data) => request(`/parts/${id}/stock-movement`, { method: 'POST', body: JSON.stringify(data) }),

  // Core Business Module 7: RTO Management
  getRtoRecords: (params = '') => request(`/rto${params ? '?' + new URLSearchParams(params) : ''}`),
  createRtoRecord: (data) => request('/rto', { method: 'POST', body: JSON.stringify(data) }),
  updateRtoRecord: (id, data) => request(`/rto/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
  deleteRtoRecord: (id) => request(`/rto/${id}`, { method: 'DELETE' }),

  // Step 3 Module 1: Vehicle Repair Management
  getRepairs: (params = '') => request(`/repairs${params ? '?' + new URLSearchParams(params) : ''}`),
  createRepair: (data) => request('/repairs', { method: 'POST', body: JSON.stringify(data) }),
  updateRepair: (id, data) => request(`/repairs/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
  deleteRepair: (id) => request(`/repairs/${id}`, { method: 'DELETE' }),

  // Step 3 Module 2: Institutional & Showroom Finance
  getFinanceAccounts: (params = '') => request(`/finance-accounts${params ? '?' + new URLSearchParams(params) : ''}`),
  createFinanceAccount: (data) => request('/finance-accounts', { method: 'POST', body: JSON.stringify(data) }),
  collectFinanceEmi: (id, data) => request(`/finance-accounts/${id}/collect-emi`, { method: 'POST', body: JSON.stringify(data) }),
  updateFinanceStatus: (id, data) => request(`/finance-accounts/${id}/status`, { method: 'PUT', body: JSON.stringify(data) }),

  // Step 3 Module 3: Refinance & Cash Loan Management
  getLoans: (params = '') => request(`/loans${params ? '?' + new URLSearchParams(params) : ''}`),
  createLoan: (data) => request('/loans', { method: 'POST', body: JSON.stringify(data) }),
  collectLoanEmi: (id, data) => request(`/loans/${id}/collect-emi`, { method: 'POST', body: JSON.stringify(data) }),
  releaseLoanDocuments: (id, data) => request(`/loans/${id}/release-documents`, { method: 'PUT', body: JSON.stringify(data) }),

  // Step 3 Module 4: Customer Ledger
  getAllLedgerEntries: (params = '') => request(`/ledger${params ? '?' + new URLSearchParams(params) : ''}`),
  getCustomerLedger: (customerId, params = '') => request(`/ledger/customer/${customerId}${params ? '?' + new URLSearchParams(params) : ''}`),
  createLedgerEntry: (data) => request('/ledger/entry', { method: 'POST', body: JSON.stringify(data) }),

  // Step 3 Module 5: Centralized Payment & Cashbook
  getCashbookPayments: (params = '') => request(`/payments${params ? '?' + new URLSearchParams(params) : ''}`),
  createCentralPayment: (data) => request('/payments', { method: 'POST', body: JSON.stringify(data) }),
  getExpensesList: (params = '') => request(`/payments/expenses${params ? '?' + new URLSearchParams(params) : ''}`),
  createCentralExpense: (data) => request('/payments/expenses', { method: 'POST', body: JSON.stringify(data) }),
  deleteCentralExpense: (id) => request(`/payments/expenses/${id}`, { method: 'DELETE' }),

  // Step 4 Module 1: Vehicle Selling & Costing
  getVehicleLandedCost: (regNo) => request(`/sales/vehicle-costing/${encodeURIComponent(regNo)}`),
  createVehicleSale: (data) => request('/sales', { method: 'POST', body: JSON.stringify(data) }),
  deleteVehicleSale: (id) => request(`/sales/${id}`, { method: 'DELETE' }),

  // Step 4 Module 4: 12 Business Reports Engine
  getUnifiedReport: (params = {}) => request(`/reports/all-reports?${new URLSearchParams(params)}`),

  // Step 4 Module 6: Dealership Operational Notifications
  getDealershipNotifications: () => request('/notifications'),

  // Generic Request Handlers
  get: (endpoint) => request(endpoint, {}),
  post: (endpoint, body) => request(endpoint, { method: 'POST', body: JSON.stringify(body) }),
  put: (endpoint, body) => request(endpoint, { method: 'PUT', body: JSON.stringify(body) }),
  delete: (endpoint) => request(endpoint, { method: 'DELETE' })
};
