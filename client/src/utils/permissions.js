/**
 * Role-Based Access Control (RBAC) Engine
 * Supported Roles:
 * - ADMIN: Full access to all modules, actions, settings, backups, user management, and deletion.
 * - OWNER: Full dealership authority.
 * - MANAGER: Full operational access (Vehicles, Sales, Purchases, Transfers, RTO, Workshop, Finance, Reports). Restricted from legal settings, database restores, user deletion.
 * - ACCOUNTANT: Financial Management (Finance, Loans, Customer Ledger, Cashbook & Payments, Sales Invoices, Reports, Purchases view). Delete buttons restricted.
 * - WORKSHOP / MECHANIC: Workshop Operations (Repairs & Job Cards, Auto Parts & Stock, Fleet Stock view). Financial books and settings restricted.
 * - SALES_EXECUTIVE / STAFF: Sales & Front-desk (Fleet Stock, Vehicle Sales, Customers, Ownership Transfers, RTO). Delete actions, financial ledger and system settings restricted.
 */

export const ROLES = {
  ADMIN: 'ADMIN',
  OWNER: 'OWNER',
  MANAGER: 'MANAGER',
  ACCOUNTANT: 'ACCOUNTANT',
  WORKSHOP: 'WORKSHOP',
  SALES: 'SALES_EXECUTIVE',
  STAFF: 'STAFF'
};

// Normalize role string (case-insensitive)
export const normalizeRole = (role) => {
  if (!role) return 'STAFF';
  const r = String(role).trim().toUpperCase();
  if (r === 'ADMIN' || r === 'OWNER') return 'ADMIN';
  if (r === 'MANAGER') return 'MANAGER';
  if (r === 'ACCOUNTANT' || r === 'ACCOUNTS' || r === 'FINANCE') return 'ACCOUNTANT';
  if (r === 'WORKSHOP' || r === 'MECHANIC') return 'WORKSHOP';
  if (r === 'SALES' || r === 'SALES_EXECUTIVE') return 'SALES_EXECUTIVE';
  return 'STAFF';
};

// Module access matrix per role
const MODULE_ACCESS = {
  ADMIN: ['*'],
  OWNER: ['*'],
  MANAGER: [
    'dashboard', 'purchases', 'inventory', 'repairs', 'service', 'parts', 
    'transfers', 'rto', 'sales', 'customers', 'finance-accounts', 
    'paper-finance', 'loans', 'customer-ledger', 'collections', 'payments', 
    'reports', 'activity-logs', 'audit-logs'
  ],
  ACCOUNTANT: [
    'dashboard', 'sales', 'customers', 'finance-accounts', 
    'paper-finance', 'loans', 'customer-ledger', 'collections', 'payments', 
    'reports', 'purchases', 'inventory', 'activity-logs', 'audit-logs'
  ],
  WORKSHOP: [
    'dashboard', 'inventory', 'repairs', 'service', 'parts'
  ],
  SALES_EXECUTIVE: [
    'dashboard', 'inventory', 'sales', 'customers', 'transfers', 'rto', 'purchases'
  ],
  STAFF: [
    'dashboard', 'inventory', 'sales', 'customers', 'transfers', 'rto', 'repairs', 'service', 'purchases'
  ]
};

/**
 * Check if a role can access a specific tab/module
 */
export const canAccessTab = (role, tabId) => {
  const norm = normalizeRole(role);
  if (norm === 'ADMIN') return true;
  const allowed = MODULE_ACCESS[norm] || MODULE_ACCESS.STAFF;
  if (allowed.includes('*')) return true;
  return allowed.includes(tabId);
};

/**
 * Button-Level Permission Checks
 */

// Only Admin / Owner can permanently delete records from database
export const canDeleteRecord = (role) => {
  const norm = normalizeRole(role);
  return norm === 'ADMIN';
};

// Only Admin / Owner can modify Showroom Profile & Legal Config
export const canEditSettings = (role) => {
  const norm = normalizeRole(role);
  return norm === 'ADMIN';
};

// Only Admin / Owner can add, edit, or delete staff credentials
export const canManageStaff = (role) => {
  const norm = normalizeRole(role);
  return norm === 'ADMIN';
};

// Only Admin / Owner can create or restore database backups
export const canManageBackups = (role) => {
  const norm = normalizeRole(role);
  return norm === 'ADMIN';
};

// Only Admin / Owner can clear activity audit logs
export const canClearAuditLogs = (role) => {
  const norm = normalizeRole(role);
  return norm === 'ADMIN';
};

// Workshop & Ops permissions
export const canManageRepairs = (role) => {
  const norm = normalizeRole(role);
  return ['ADMIN', 'MANAGER', 'WORKSHOP', 'STAFF'].includes(norm);
};

export const canManagePartsStock = (role) => {
  const norm = normalizeRole(role);
  return ['ADMIN', 'MANAGER', 'WORKSHOP', 'STAFF'].includes(norm);
};

// Finance & Disbursal permissions
export const canDisburseFinance = (role) => {
  const norm = normalizeRole(role);
  return ['ADMIN', 'MANAGER', 'ACCOUNTANT'].includes(norm);
};

// Sales deal creation
export const canCreateSale = (role) => {
  const norm = normalizeRole(role);
  return ['ADMIN', 'MANAGER', 'SALES_EXECUTIVE', 'STAFF', 'ACCOUNTANT'].includes(norm);
};
