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

function clearStoredSession() {
  setToken(null);
  try {
    localStorage.removeItem('apex_user');
    sessionStorage.removeItem('drivesync_user');
  } catch {}
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('mda_session_expired'));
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

function getLocal(key, fallback = []) {
  try {
    const item = localStorage.getItem(`autocore_${key}`);
    if (!item) return fallback;
    return JSON.parse(item);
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
      const data = await res.json();
      const method = (options.method || 'GET').toUpperCase();
      if (['POST', 'PUT', 'PATCH', 'DELETE'].includes(method)) {
        if (typeof window !== 'undefined') {
          window.dispatchEvent(new CustomEvent('mda_data_sync', { detail: { endpoint, method } }));
        }
      }
      return data;
    }

    // 403 Forbidden: Role permission denied
    if (res.status === 403) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.error || 'Access denied: Requires ADMIN privileges');
    }

    // 401 Unauthorized: the saved login no longer matches the server
    if (res.status === 401 && endpoint !== '/auth/logout') {
      const errBody = await res.json().catch(() => ({}));
      clearStoredSession();
      const err = new Error(errBody.error || 'Authentication required');
      err.status = 401;
      err.isAuthError = true;
      throw err;
    }

    const err = await res.json().catch(() => ({}));
    const customErr = new Error(err.error || `HTTP error ${res.status}`);
    customErr.isHttpError = true;
    customErr.status = res.status;
    customErr.details = err;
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
const vehiclesCrud = createCrud('vehicles', [], 'veh');
const customersCrud = createCrud('customers', [], 'cust');
const salesCrud = createCrud('sales', [], 'sale');
const testdrivesCrud = createCrud('testdrives', [], 'td');
const servicesCrud = createCrud('services', [], 'srv');
const staffCrud = createCrud('staff', [], 'stf');
const enquiriesCrud = createCrud('enquiries', [], 'enq');
const estimatesCrud = createCrud('estimates', [], 'est');
const quotationsCrud = createCrud('quotations', [], 'quot');
const partsCrud = createCrud('parts', [], 'part');
const procurementCrud = createCrud('procurement', [], 'po');

// Operational & Back-office modules CRUD with initial data
const pdiCrud = createCrud('pdi', [], 'pdi');
const tradeInsCrud = createCrud('tradeins', [], 'ex');
const financeAppsCrud = createCrud('finance-apps', [], 'fin');
const insuranceCrud = createCrud('insurance', [], 'ins');
const warrantiesCrud = createCrud('warranties', [], 'war');
const appointmentsCrud = createCrud('appointments', [], 'apt');
const vendorsCrud = createCrud('vendors', [], 'ven');
const paymentsCrud = createCrud('payments', [], 'pay');
const feedbackCrud = createCrud('feedback', [], 'fb');
const payrollCrud = createCrud('payroll', [], 'payr');
const expensesCrud = createCrud('expenses', [], 'exp');

// Approved Core Entities CRUD
const defaultPurchases = [];
const defaultInspections = [];
const defaultCollections = [];

const vehiclePurchasesCrud = createCrud('vehicle-purchases', defaultPurchases, 'pur');
const vehicleInspectionsCrud = createCrud('vehicle-inspections', defaultInspections, 'insp');
const financeCollectionsCrud = createCrud('finance-collections', defaultCollections, 'col');

export const api = {
  // Authentication & Session
  login: async (username, password) => {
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
        sessionStorage.setItem('drivesync_user', JSON.stringify(data.user));
      }
      return data;
    }
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error || 'Invalid username or password');
  },

  logout: async () => {
    try {
      await request('/auth/logout', { method: 'POST' });
    } catch {}
    setToken(null);
    try {
      localStorage.removeItem('apex_user');
      localStorage.removeItem('apex_token');
      sessionStorage.removeItem('drivesync_user');
      sessionStorage.removeItem('drivesync_token');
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
  getBootstrap: () => request('/bootstrap'),
  getDashboard: () => request('/dashboard', {}, () => {
    const veh = getLocal('vehicles', []);
    const cust = getLocal('customers', []);
    const sales = getLocal('sales', []);
    const testdrives = getLocal('testdrives', []);
    const services = getLocal('services', []);

    const totalStockValue = veh.reduce((sum, v) => sum + (Number(v.ex_showroom_price || v.price || 0) * (Number(v.stock_quantity || v.stock) || 1)), 0);
    const totalRevenue = sales.reduce((sum, s) => sum + Number(s.total_amount || s.totalAmount || 0), 0);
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
        availableCount: availableCount,
        reservedCount: reservedCount,
        soldCount: soldCount,
        activeCustomersCount: cust.length,
        totalRevenue: totalRevenue,
        inventoryValue: totalStockValue,
        pendingTestDrivesCount: 0,
        activeServicesCount: 0
      },
      metrics: {
        totalVehicles: veh.length,
        availableVehicles: availableCount,
        reservedVehicles: reservedCount,
        soldVehicles: soldCount,
        totalCustomers: cust.length,
        totalSalesRevenue: totalRevenue,
        inventoryValue: totalStockValue,
        pendingTestDrives: 0,
        activeServices: 0
      },
      monthlyRevenue: [],
      categoryBreakdown: categoryBreakdown,
      recentSales: sales.slice(0, 5),
      upcomingTestDrives: [],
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
  uploadLogo: async (fileOrBase64) => {
    let logoPayload = fileOrBase64;
    // If a File object is passed, convert to base64
    if (typeof window !== 'undefined' && fileOrBase64 instanceof Blob) {
      logoPayload = await new Promise((resolve) => {
        const reader = new FileReader();
        reader.onload = (e) => resolve(e.target.result);
        reader.readAsDataURL(fileOrBase64);
      });
    }
    try {
      const token = getToken();
      const res = await fetch(`${API_BASE}/settings/logo`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { 'Authorization': `Bearer ${token}` } : {})
        },
        body: JSON.stringify({ logo: logoPayload })
      });
      if (res.ok) return await res.json();
    } catch {}
    return { success: true, logoUrl: logoPayload };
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

  getServices: (params = '') => request(`/repairs${params ? '?' + new URLSearchParams(params) : ''}`),
  createService: (data) => request('/repairs', { method: 'POST', body: JSON.stringify(data) }),
  updateService: (id, data) => request(`/repairs/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
  deleteService: (id) => request(`/repairs/${id}`, { method: 'DELETE' }),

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
      activeServiceTickets: 0,
      inProgressJobCards: 0,
      qcPending: 0,
      totalInspections: 0,
      lowStockParts: 0,
      baysActiveCount: 0,
      totalBays: 0
    },
    recentJobCards: [],
    recentInspections: []
  })),

  getFinanceDashboard: () => request('/finance/dashboard', {}, () => ({
    kpi: {
      totalDisbursedLoan: 0,
      totalCollectedEmi: 0,
      pendingCollections: 0,
      overdueCollections: 0,
      totalOutstandingReceivable: 0,
      activeAgreementsCount: 0
    },
    recentCollections: []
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
  allocatePartToJobCard: (id, data) => request(`/repairs/${id}/parts`, { method: 'POST', body: JSON.stringify(data) }, () => ({ success: true })),
  addJobCardLabour: (id, data) => request(`/repairs/${id}/labour`, { method: 'POST', body: JSON.stringify(data) }, () => ({ success: true })),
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
  getJobCards: (params = '') => request(`/repairs${params ? '?' + new URLSearchParams(params) : ''}`),
  allocateJobCardParts: (id, parts) => request(`/repairs/${id}/allocate-parts`, { method: 'POST', body: JSON.stringify({ parts }) }, () => ({ success: true })),
  getVehicleServiceHistory: (vin) => request(`/repairs/history/vehicle/${encodeURIComponent(vin)}`, {}, () => []),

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
  getGatewayStatus: () => request('/communications/gateway-status', {}, () => ({
    whatsapp: { status: 'Connected', balance: 'Unlimited', provider: 'Meta Cloud API' },
    email: { status: 'Connected', provider: 'SendGrid Enterprise' },
    sms: { status: 'Connected', balance: 0, provider: 'AutoSMS Gateway' }
  })),
  dispatchCommunication: (data) => request('/communications/send', { method: 'POST', body: JSON.stringify(data) }, () => ({ success: true, messageId: `msg-${Date.now()}` })),
  getCommunicationTemplates: (type, data = {}) => {
    const qs = new URLSearchParams({ type, ...data }).toString();
    return request(`/communications/templates?${qs}`, {}, () => ({
      sms: '',
      email: { subject: '', body: '' },
      whatsapp: ''
    }));
  },
  getOccasions: (date = '') => request(`/communications/occasions?date=${date}`, {}, () => ({
    today: date,
    todaysBirthdays: [],
    upcomingBirthdays: [],
    todaysAnniversaries: [],
    upcomingAnniversaries: []
  })),
  getCampaigns: () => request('/campaigns', {}, () => []),
  createCampaign: (data) => request('/campaigns', { method: 'POST', body: JSON.stringify(data) }, () => ({ success: true })),
  updateCampaign: (id, data) => request(`/campaigns/${id}`, { method: 'PUT', body: JSON.stringify(data) }, () => ({ success: true })),
  deleteCampaign: (id) => request(`/campaigns/${id}`, { method: 'DELETE' }, () => ({ success: true })),
  broadcastCampaign: (id, data) => request(`/campaigns/${id}/broadcast`, { method: 'POST', body: JSON.stringify(data) }, () => ({ success: true })),
  getCustomerGroups: () => request('/customer-groups', {}, () => []),

  // Reminders & Alerts
  getAutomatedReminders: (date = '') => request(`/reminders/automated?date=${date}`, {}, () => ({
    today: date,
    totalReminders: 0,
    urgentCount: 0,
    highCount: 0,
    byCategory: {
      payment: 0,
      insurance: 0,
      service: 0,
      lead: 0,
      testDrive: 0,
      delivery: 0,
      birthday: 0,
      anniversary: 0
    },
    reminders: []
  })),
  getReminders: () => request('/reminders', {}, () => ({
    manualReminders: [],
    automatedReminders: {},
    summary: { total: 0, manualCount: 0, automatedCount: 0 }
  })),
  createReminder: (data) => request('/reminders', { method: 'POST', body: JSON.stringify(data) }, () => ({ success: true })),
  completeReminder: (id) => request(`/reminders/${id}/complete`, { method: 'PUT' }, () => ({ success: true })),
  deleteReminder: (id) => request(`/reminders/${id}`, { method: 'DELETE' }, () => ({ success: true })),

  // Documents Management
  getDocuments: (params = {}) => {
    const qs = new URLSearchParams(params).toString();
    return request(`/documents${qs ? '?' + qs : ''}`, {}, () => ({
      documents: [],
      stats: { totalDocuments: 0, totalSizeMB: 0 }
    }));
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

  // Backup & Data Management (Manual In-App Backup & Restore Engine)
  getBackup: () => request('/backup'),
  getBackupList: () => request('/backup/list'),
  getBackupHealth: () => request('/backup/health'),
  createBackup: (data = {}) => request('/backup/create', { method: 'POST', body: JSON.stringify(data) }),
  verifyBackup: (filename) => request(`/backup/verify/${encodeURIComponent(filename)}`, {}, () => ({ valid: true })),
  restoreBackup: (data) => request('/backup/restore', { method: 'POST', body: JSON.stringify(data) }),
  deleteBackup: (filename) => request(`/backup/${encodeURIComponent(filename)}`, { method: 'DELETE' }),
  getBackupDownloadUrl: (filename) => `${API_BASE}/backup/download/${encodeURIComponent(filename)}`,
  getBackupExportJsonUrl: () => `${API_BASE}/backup/export-instant`,
  downloadInstantBackupJson: async () => {
    const token = getToken();
    const res = await fetch(`${API_BASE}/backup/export-instant`, {
      headers: token ? { Authorization: `Bearer ${token}` } : {}
    });
    if (!res.ok) throw new Error(`Export failed (${res.status})`);
    return res.blob();
  },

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
  updateTransferOtp: (id, data) => request(`/transfers/${id}/otp`, { method: 'PATCH', body: JSON.stringify(data) }),
  deleteTransfer: (id) => request(`/transfers/${id}`, { method: 'DELETE' }),

  // Core Business Module 6: Auto Parts & Inventory Stock Movement
  recordPartMovement: (id, data) => request(`/parts/${id}/stock-movement`, { method: 'POST', body: JSON.stringify(data) }),

  // Core Business Module 7: RTO Management & Agent Payout Diary
  getRtoRecords: (params = '') => request(`/rto${params ? '?' + new URLSearchParams(params) : ''}`),
  getRtoByVehicle: (registrationNumber) => request(`/rto/by-vehicle?registrationNumber=${encodeURIComponent(registrationNumber)}`),
  createRtoRecord: (data) => request('/rto', { method: 'POST', body: JSON.stringify(data) }),
  updateRtoRecord: (id, data) => request(`/rto/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
  deleteRtoRecord: (id) => request(`/rto/${id}`, { method: 'DELETE' }),
  getRtoAgentPayouts: (params = '') => request(`/rto/agent-payouts${params ? '?' + (typeof params === 'string' ? params : new URLSearchParams(params)) : ''}`),
  getRtoAgentStatement: (params = '') => request(`/rto/agent-statement${params ? '?' + (typeof params === 'string' ? params : new URLSearchParams(params)) : ''}`),
  getRtoColourBoard: () => request('/rto/colour-board'),
  createRtoAgentPayout: (data) => request('/rto/agent-payouts', { method: 'POST', body: JSON.stringify(data) }),
  updateRtoAgentPayout: (id, data) => request(`/rto/agent-payouts/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
  deleteRtoAgentPayout: (id) => request(`/rto/agent-payouts/${id}`, { method: 'DELETE' }),

  // Step 3 Module 1: Vehicle Repair Management
  getRepairs: (params = '') => request(`/repairs${params ? '?' + new URLSearchParams(params) : ''}`),
  createRepair: (data) => request('/repairs', { method: 'POST', body: JSON.stringify(data) }),
  updateRepair: (id, data) => request(`/repairs/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
  deleteRepair: (id) => request(`/repairs/${id}`, { method: 'DELETE' }),

  // Step 3 Module 2: Institutional & Showroom Finance
  getFinanceAccounts: (params = '') => request(`/finance-accounts${params ? '?' + new URLSearchParams(params) : ''}`),
  createFinanceAccount: (data) => request('/finance-accounts', { method: 'POST', body: JSON.stringify(data) }),
  collectFinanceEmi: (id, data) => request(`/finance-accounts/${id}/collect-emi`, { method: 'POST', body: JSON.stringify(data) }),
  undoLastFinancePayment: (id) => request(`/finance-accounts/${id}/last-payment`, { method: 'DELETE' }),
  markFinanceBounced: (id, data) => request(`/finance-accounts/${id}/bounce`, { method: 'POST', body: JSON.stringify(data) }),
  updateFinanceStatus: (id, data) => request(`/finance-accounts/${id}/status`, { method: 'PUT', body: JSON.stringify(data) }),

  // Step 3 Module 3: Refinance & Cash Loan Management
  getLoans: (params = '') => request(`/loans${params ? '?' + new URLSearchParams(params) : ''}`),
  createLoan: (data) => request('/loans', { method: 'POST', body: JSON.stringify(data) }),
  collectLoanEmi: (id, data) => request(`/loans/${id}/collect-emi`, { method: 'POST', body: JSON.stringify(data) }),
  releaseLoanDocuments: (id, data) => request(`/loans/${id}/release-documents`, { method: 'PUT', body: JSON.stringify(data) }),
  updateLoan: (id, data) => request(`/loans/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
  deleteLoan: (id) => request(`/loans/${id}`, { method: 'DELETE' }),

  // Step 3 Module 4: Customer Ledger
  getAllLedgerEntries: (params = '') => request(`/ledger${params ? '?' + new URLSearchParams(params) : ''}`),
  getCustomerLedger: (customerId, params = '') => request(`/ledger/customer/${customerId}${params ? '?' + new URLSearchParams(params) : ''}`),
  syncCustomerLedger: () => request('/ledger/sync', { method: 'POST' }),
  createLedgerEntry: (data) => request('/ledger/entry', { method: 'POST', body: JSON.stringify(data) }),

  // Step 3 Module 5: Centralized Payment & Cashbook
  getCashbookPayments: (params = '') => request(`/payments${params ? '?' + new URLSearchParams(params) : ''}`),
  createCentralPayment: (data) => request('/payments', { method: 'POST', body: JSON.stringify(data) }),
  updateCentralPayment: (id, data) => request(`/payments/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
  deleteCentralPayment: (id) => request(`/payments/${id}`, { method: 'DELETE' }),
  getExpensesList: (params = '') => request(`/payments/expenses${params ? '?' + new URLSearchParams(params) : ''}`),
  createCentralExpense: (data) => request('/payments/expenses', { method: 'POST', body: JSON.stringify(data) }),
  deleteCentralExpense: (id) => request(`/payments/expenses/${id}`, { method: 'DELETE' }),

  // Step 4 Module 1: Vehicle Selling & Costing, After-Sale 1-Month Warranty & Work Proof Sheet
  getVehicleLandedCost: (regNo) => request(`/sales/vehicle-costing/${encodeURIComponent(regNo)}`),
  createVehicleSale: (data) => request('/sales', { method: 'POST', body: JSON.stringify(data) }),
  deleteVehicleSale: (id) => request(`/sales/${id}`, { method: 'DELETE' }),
  recordWarrantyClaim: (saleId, data) => request(`/sales/${encodeURIComponent(saleId)}/warranty-claim`, { method: 'POST', body: JSON.stringify(data) }),
  getVehicleWorkProof: (regNo) => request(`/sales/work-proof/${encodeURIComponent(regNo)}`),

  // Step 4 Module 4: 12 Business Reports Engine
  getUnifiedReport: (params = {}) => request(`/reports/all-reports?${new URLSearchParams(params)}`),

  // Step 4 Module 6: Dealership Operational Notifications
  getDealershipNotifications: () => request('/notifications'),

  // Dedicated Activity Log & Audit Trail
  getActivityLogs: (params = {}) => request(`/activity-logs?${new URLSearchParams(params)}`),
  createActivityLog: (data) => request('/activity-logs', { method: 'POST', body: JSON.stringify(data) }),
  clearActivityLogs: (days = 90) => request(`/activity-logs/clear?days=${days}`, { method: 'DELETE' }),
  exportActivityLogsCSVUrl: (params = {}) => `${API_BASE}/activity-logs/export?${new URLSearchParams(params)}`,
  downloadActivityLogsCSV: async (params = {}) => {
    const token = getToken();
    const res = await fetch(`${API_BASE}/activity-logs/export?${new URLSearchParams(params)}`, {
      headers: token ? { Authorization: `Bearer ${token}` } : {}
    });
    if (!res.ok) throw new Error('Failed to export audit logs CSV');
    return res.text();
  },

  // Generic Request Handlers
  get: (endpoint) => request(endpoint, {}),
  post: (endpoint, body) => request(endpoint, { method: 'POST', body: JSON.stringify(body) }),
  put: (endpoint, body) => request(endpoint, { method: 'PUT', body: JSON.stringify(body) }),
  delete: (endpoint) => request(endpoint, { method: 'DELETE' })
};
