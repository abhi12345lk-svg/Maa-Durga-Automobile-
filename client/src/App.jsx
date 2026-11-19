import React, { useState, useEffect, useCallback, useMemo } from 'react';
import Sidebar from './components/Sidebar';
import Header from './components/Header';
import Dashboard from './pages/Dashboard';
import Inventory from './pages/Inventory';
import Customers from './pages/Customers';
import Sales from './pages/Sales';
import Service from './pages/Service';
import Staff from './pages/Staff';
import Reports from './pages/Reports';
import Settings from './pages/Settings';
import Finance from './pages/Finance';
import Parts from './pages/Parts';
import Login from './pages/Login';

import PDI from './pages/PDI';
import TradeIns from './pages/TradeIns';
import Purchases from './pages/Purchases';
import OwnershipTransfer from './pages/OwnershipTransfer';
import RTOManagement from './pages/RTOManagement';
import RepairManagement from './pages/RepairManagement';
import FinanceManagement from './pages/FinanceManagement';
import LoanManagement from './pages/LoanManagement';
import CustomerLedger from './pages/CustomerLedger';
import BusinessReports from './pages/BusinessReports';
import FinanceApps from './pages/FinanceApps';
import Appointments from './pages/Appointments';
import Vendors from './pages/Vendors';
import Payments from './pages/Payments';
import Payroll from './pages/Payroll';
import Expenses from './pages/Expenses';
import Leads from './pages/Leads';
import Documents from './pages/Documents';

import InvoiceModal from './components/InvoiceModal';
import VehicleModal from './components/modals/VehicleModal';
import VehicleHistoryModal from './components/modals/VehicleHistoryModal';
import CustomerModal from './components/modals/CustomerModal';
import CustomerHistoryModal from './components/modals/CustomerHistoryModal';
import SaleModal from './components/modals/SaleModal';
import ServiceModal from './components/modals/ServiceModal';
import StaffModal from './components/modals/StaffModal';
import PartModal from './components/modals/PartModal';
import LeadModal from './components/modals/LeadModal';
import ProcurementModal from './components/modals/ProcurementModal';
import ReceiptModal from './components/ReceiptModal';

import { api } from './api';
import { CheckCircle2, AlertCircle } from 'lucide-react';

export default function App() {
  // Authentication state (ADMIN or SALES_EXECUTIVE)
  // Ensure visiting the URL always lands on the Login page first as requested
  const [currentUser, setCurrentUser] = useState(() => {
    try {
      // Use sessionStorage so opening the URL in a new window/link requires logging in
      const saved = sessionStorage.getItem('drivesync_user');
      return saved ? JSON.parse(saved) : null;
    } catch {
      return null;
    }
  });

  const [activeTab, setActiveTab] = useState('dashboard');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [toast, setToast] = useState(null);

  // Existing Data states
  const [dashboardData, setDashboardData] = useState(null);
  const [vehicles, setVehicles] = useState([]);
  const [customers, setCustomers] = useState([]);
  const [sales, setSales] = useState([]);
  const [testdrives, setTestdrives] = useState([]);
  const [services, setServices] = useState([]);
  const [staff, setStaff] = useState([]);
  const [settings, setSettings] = useState({});
  const [enquiries, setEnquiries] = useState([]);
  const [estimates, setEstimates] = useState([]);
  const [quotations, setQuotations] = useState([]);
  const [parts, setParts] = useState([]);
  const [procurement, setProcurement] = useState([]);

  // 9 New Module Data states
  const [pdiList, setPdiList] = useState([]);
  const [tradeIns, setTradeIns] = useState([]);
  const [financeApps, setFinanceApps] = useState([]);
  const [insurance, setInsurance] = useState([]);
  const [warranties, setWarranties] = useState([]);
  const [appointments, setAppointments] = useState([]);
  const [vendors, setVendors] = useState([]);
  const [payments, setPayments] = useState([]);
  const [feedback, setFeedback] = useState([]);
  const [auditLogs, setAuditLogs] = useState([]);
  const [payroll, setPayroll] = useState([]);
  const [expenses, setExpenses] = useState([]);
  const [remindersCount, setRemindersCount] = useState(0);
  const [campaignsCount, setCampaignsCount] = useState(0);
  const [notificationsList, setNotificationsList] = useState([]);

  const [loading, setLoading] = useState(true);

  // Modals state
  const [isInvoiceOpen, setIsInvoiceOpen] = useState(false);
  const [selectedInvoiceSale, setSelectedInvoiceSale] = useState(null);
  const [initialPaymentData, setInitialPaymentData] = useState(null);
  const [isReceiptModalOpen, setIsReceiptModalOpen] = useState(false);
  const [selectedReceipt, setSelectedReceipt] = useState(null);

  const [isVehicleModalOpen, setIsVehicleModalOpen] = useState(false);
  const [editingVehicle, setEditingVehicle] = useState(null);
  const [isVehicleHistoryOpen, setIsVehicleHistoryOpen] = useState(false);
  const [selectedVehicleForHistory, setSelectedVehicleForHistory] = useState(null);

  const [isCustomerModalOpen, setIsCustomerModalOpen] = useState(false);
  const [editingCustomer, setEditingCustomer] = useState(null);
  const [isCustomerHistoryOpen, setIsCustomerHistoryOpen] = useState(false);
  const [selectedCustomerForHistory, setSelectedCustomerForHistory] = useState(null);

  const [isLeadModalOpen, setIsLeadModalOpen] = useState(false);
  const [editingLead, setEditingLead] = useState(null);

  const [isSaleModalOpen, setIsSaleModalOpen] = useState(false);
  const [preselectedVehicleForSale, setPreselectedVehicleForSale] = useState(null);

  const [isTestDriveModalOpen, setIsTestDriveModalOpen] = useState(false);
  const [testDriveInitialData, setTestDriveInitialData] = useState(null);

  const [isEstimateModalOpen, setIsEstimateModalOpen] = useState(false);
  const [editingEstimate, setEditingEstimate] = useState(null);
  const [estimateInitialData, setEstimateInitialData] = useState(null);
  const [isEstimateViewOpen, setIsEstimateViewOpen] = useState(false);
  const [selectedEstimateForView, setSelectedEstimateForView] = useState(null);

  const [financeInitialData, setFinanceInitialData] = useState(null);

  const [isServiceModalOpen, setIsServiceModalOpen] = useState(false);

  const [isStaffModalOpen, setIsStaffModalOpen] = useState(false);
  const [editingStaff, setEditingStaff] = useState(null);

  const [isEnquiryModalOpen, setIsEnquiryModalOpen] = useState(false);
  const [editingEnquiry, setEditingEnquiry] = useState(null);

  const [isQuotationModalOpen, setIsQuotationModalOpen] = useState(false);
  const [editingQuotation, setEditingQuotation] = useState(null);
  const [isQuotationViewOpen, setIsQuotationViewOpen] = useState(false);
  const [selectedQuotation, setSelectedQuotation] = useState(null);

  const [isPartModalOpen, setIsPartModalOpen] = useState(false);
  const [editingPart, setEditingPart] = useState(null);

  const [isProcurementModalOpen, setIsProcurementModalOpen] = useState(false);
  const [editingProcurement, setEditingProcurement] = useState(null);

  // Keep user credentials on mount so page refreshes don't log the user out
  useEffect(() => {
    // Intentionally left blank to preserve localStorage
  }, []);

  const showToast = (message, type = 'success') => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 3500);
  };

  const userRole = (currentUser?.role || 'ADMIN').toUpperCase();
  const isAdmin = userRole === 'ADMIN';

  const handleLogin = (user) => {
    setCurrentUser(user);
    try {
      sessionStorage.setItem('drivesync_user', JSON.stringify(user));
    } catch {}
    const role = (user.role || '').toUpperCase();
    if (role !== 'ADMIN' && ['staff', 'settings', 'reports', 'parts', 'procurement', 'vendors', 'auditlogs', 'payroll', 'expenses'].includes(activeTab)) {
      setActiveTab('dashboard');
    }
    showToast(`Signed in as ${user.name} (${role === 'ADMIN' ? 'Administrator' : 'Sales Floor Executive'})`);
  };

  const handleLogout = async () => {
    try {
      await api.logout();
    } catch {}
    setCurrentUser(null);
    try {
      sessionStorage.removeItem('drivesync_user');
      sessionStorage.removeItem('drivesync_token');
      localStorage.removeItem('apex_user');
      localStorage.removeItem('apex_token');
    } catch {}
    setActiveTab('dashboard');
    showToast('Logged out of dealership session.');
  };

  // Fetch live datasets for active dealership modules (Admin Panel)
  const loadAllData = useCallback(async () => {
    if (!currentUser) return;
    try {
      setLoading(true);
      const [
        dash, vehs, custs, sls, enqs,
        pdis, trades, finApps, apts, pays,
        srvs, stf, stgs, prts, vends, payr, exps, notifs
      ] = await Promise.all([
        api.getDashboard().catch(() => null),
        api.getVehicles().catch(() => []),
        api.getCustomers().catch(() => []),
        api.getSales().catch(() => []),
        api.getEnquiries().catch(() => []),
        api.getPDI().catch(() => []),
        api.getTradeIns().catch(() => []),
        api.getFinanceApps().catch(() => []),
        api.getAppointments().catch(() => []),
        api.getPayments().catch(() => []),
        api.getServices().catch(() => []),
        api.getStaff().catch(() => []),
        api.getSettings().catch(() => ({})),
        api.getParts().catch(() => []),
        api.getVendors().catch(() => []),
        api.getPayroll().catch(() => []),
        api.getExpenses().catch(() => []),
        api.getDealershipNotifications().catch(() => ({ alerts: [] }))
      ]);

      const toArr = (val) => Array.isArray(val) ? val : (Array.isArray(val?.data) ? val.data : []);

      if (dash) setDashboardData(dash?.data || dash);
      setVehicles(toArr(vehs));
      setCustomers(toArr(custs));
      setSales(toArr(sls));
      setEnquiries(toArr(enqs));
      setPdiList(toArr(pdis));
      setTradeIns(toArr(trades));
      setFinanceApps(toArr(finApps));
      setAppointments(toArr(apts));
      setPayments(toArr(pays));
      setServices(toArr(srvs));
      setStaff(toArr(stf));
      setSettings(stgs?.data || stgs || {});
      setParts(toArr(prts));
      setVendors(toArr(vends));
      setPayroll(toArr(payr));
      setExpenses(toArr(exps));
      if (notifs?.alerts || notifs?.data?.alerts) setNotificationsList(notifs?.alerts || notifs?.data?.alerts || []);
    } catch (err) {
      console.error('Failed to load showroom datasets:', err);
    } finally {
      setLoading(false);
    }
  }, [currentUser]);

  useEffect(() => {
    loadAllData();
  }, [loadAllData]);

  const handleTriggerPayment = (data) => {
    setInitialPaymentData(data);
    setActiveTab('payments');
  };

  // ================= CRUD HANDLERS =================

  // Vehicles
  const handleSaveVehicle = async (data) => {
    try {
      if (editingVehicle) {
        const updated = await api.updateVehicle(editingVehicle.id, data);
        setVehicles(prev => prev.map(v => v.id === editingVehicle.id ? updated : v));
        showToast(`Vehicle ${data.brand} ${data.model} updated successfully.`);
      } else {
        const created = await api.createVehicle(data);
        setVehicles(prev => [created, ...prev]);
        showToast(`New vehicle ${data.brand} ${data.model} added to stock.`);
      }
      setIsVehicleModalOpen(false);
      loadAllData();
    } catch {
      showToast('Failed to save vehicle.', 'error');
    }
  };

  const handleDeleteVehicle = async (id) => {
    if (!window.confirm('Are you sure you want to remove this vehicle from inventory?')) return;
    try {
      await api.deleteVehicle(id);
      setVehicles(prev => prev.filter(v => v.id !== id));
      showToast('Vehicle removed from inventory.');
      loadAllData();
    } catch (err) {
      showToast(err.message || 'Failed to delete vehicle.', 'error');
    }
  };

  // Customers
  const handleSaveCustomer = async (data) => {
    try {
      if (editingCustomer) {
        const updated = await api.updateCustomer(editingCustomer.id, data);
        setCustomers(prev => prev.map(c => c.id === editingCustomer.id ? updated : c));
        showToast(`Customer ${data.name} updated.`);
      } else {
        const created = await api.createCustomer(data);
        setCustomers(prev => [created, ...prev]);
        showToast(`Customer ${data.name} registered.`);
      }
      setIsCustomerModalOpen(false);
      loadAllData();
    } catch {
      showToast('Failed to save customer.', 'error');
    }
  };

  // Leads
  const handleSaveLead = async (data) => {
    try {
      if (editingLead) {
        const updated = await api.updateEnquiry(editingLead.id, data);
        setEnquiries(prev => prev.map(l => l.id === editingLead.id ? updated : l));
        showToast('Lead updated.');
      } else {
        const created = await api.createEnquiry(data);
        setEnquiries(prev => [created, ...prev]);
        showToast('New lead / enquiry created.');
      }
      setIsLeadModalOpen(false);
      loadAllData();
    } catch {
      showToast('Failed to save lead.', 'error');
    }
  };

  const handleDeleteCustomer = async (id) => {
    if (!window.confirm('Are you sure you want to delete this customer record?')) return;
    try {
      await api.deleteCustomer(id);
      setCustomers(prev => prev.filter(c => c.id !== id));
      showToast('Customer record deleted.');
      loadAllData();
    } catch {
      showToast('Failed to delete customer.', 'error');
    }
  };

  // Sales (Connected Workflow)
  const handleSaveSale = async (data) => {
    try {
      const res = await api.createSale(data);
      const created = res?.data || res;
      setSales(prev => [created, ...(Array.isArray(prev) ? prev : [])]);
      showToast(`Sale Order #${created.saleOrderNumber || created.invoiceNo || 'Recorded'} executed! Vehicle marked SOLD.`);
      setIsSaleModalOpen(false);
      await loadAllData();
      setSelectedInvoiceSale(created);
      setIsInvoiceOpen(true);
    } catch (err) {
      showToast(err.message || 'Failed to process sale order.', 'error');
    }
  };

  const handleDeleteSale = async (id) => {
    if (!window.confirm('Delete this sales invoice record?')) return;
    try {
      await api.deleteSale(id);
      setSales(prev => prev.filter(s => s.id !== id));
      showToast('Sale record deleted.');
      loadAllData();
    } catch {
      showToast('Failed to delete sale record.', 'error');
    }
  };

  // Enquiries
  const handleSaveEnquiry = async (data) => {
    try {
      if (editingEnquiry) {
        const updated = await api.updateEnquiry(editingEnquiry.id, data);
        setEnquiries(prev => prev.map(e => e.id === editingEnquiry.id ? updated : e));
        showToast('Enquiry updated.');
      } else {
        const created = await api.createEnquiry(data);
        setEnquiries(prev => [created, ...prev]);
        showToast('New lead added to sales pipeline.');
      }
      setIsEnquiryModalOpen(false);
      loadAllData();
    } catch {
      showToast('Failed to save enquiry.', 'error');
    }
  };

  const handleDeleteEnquiry = async (id) => {
    if (!window.confirm('Delete this enquiry lead?')) return;
    try {
      await api.deleteEnquiry(id);
      setEnquiries(prev => prev.filter(e => e.id !== id));
      showToast('Enquiry lead deleted.');
      loadAllData();
    } catch {
      showToast('Failed to delete enquiry.', 'error');
    }
  };

  // Workflow Conversion: Lead -> Customer
  const handleConvertLeadToCustomer = async (lead) => {
    try {
      await api.convertLeadToCustomer(lead.id);
      showToast(`Lead ${lead.contact_name || lead.customerName} successfully converted to registered customer!`);
      await loadAllData();
      setActiveTab('customers');
    } catch (err) {
      showToast(err.message || 'Failed to convert lead to customer.', 'error');
    }
  };

  // Estimates (Workflow Step: Test Drive -> Estimate -> Quotation)
  const handleSaveEstimate = async (data) => {
    try {
      if (editingEstimate) {
        const updated = await api.updateEstimate(editingEstimate.id, data);
        setEstimates(prev => prev.map(e => e.id === editingEstimate.id ? updated : e));
        showToast(`Estimate #${updated.estimateNo || updated.estimate_number || updated.id} updated.`);
      } else {
        const created = await api.createEstimate(data);
        setEstimates(prev => [created, ...prev]);
        showToast(`Estimate #${created.estimateNo || created.estimate_number || created.id} generated!`);
      }
      setIsEstimateModalOpen(false);
      loadAllData();
    } catch (err) {
      showToast(err.message || 'Failed to save vehicle estimate.', 'error');
    }
  };

  const handleDeleteEstimate = async (id) => {
    if (!window.confirm('Delete this price estimate?')) return;
    try {
      await api.deleteEstimate(id);
      setEstimates(prev => prev.filter(e => e.id !== id));
      showToast('Estimate record removed.');
      loadAllData();
    } catch {
      showToast('Failed to delete estimate.', 'error');
    }
  };

  const handleConvertEstimateToQuotation = async (est) => {
    try {
      const res = await api.convertEstimateToQuotation(est.id);
      showToast(`Estimate converted into official Quotation #${res.quotation?.quotation_number || 'New'}!`);
      await loadAllData();
      setActiveTab('quotations');
    } catch (err) {
      showToast(err.message || 'Failed to convert estimate to quotation.', 'error');
    }
  };

  // Workflow Conversion: Quotation -> EMI / Finance
  const handleApplyFinanceFromQuotation = (quot) => {
    const matchedVehicle = vehicles.find(v => v.id === (quot.vehicleId || quot.vehicle_id));
    const price = Number(quot.totalAmount || quot.total || quot.exShowroomPrice || 1500000);
    setFinanceInitialData({
      quotationNo: quot.quotationNo || quot.quotation_number,
      vehicleId: quot.vehicleId || quot.vehicle_id || matchedVehicle?.id,
      vehicleName: quot.vehicleName || quot.vehicle_name,
      customerId: quot.customerId || quot.customer_id,
      customerName: quot.customerName || quot.customer_name,
      totalAmount: price,
      vehiclePrice: price
    });
    setActiveTab('finance');
    showToast(`Transferred Quotation #${quot.quotationNo || quot.quotation_number} to EMI & Loan Calculator.`);
  };

  const handleApplyLoanFromCalculator = async (loanData) => {
    try {
      await handleAddFinanceApp(loanData);
      setActiveTab('finance-apps');
    } catch {
      showToast('Failed to submit loan application.', 'error');
    }
  };

  // Quotations
  const handleSaveQuotation = async (data) => {
    try {
      if (editingQuotation) {
        const updated = await api.updateQuotation(editingQuotation.id, data);
        setQuotations(prev => prev.map(q => q.id === editingQuotation.id ? updated : q));
        showToast('Quotation updated.');
      } else {
        const created = await api.createQuotation(data);
        setQuotations(prev => [created, ...prev]);
        showToast(`Quotation #${created.quotationNo} generated.`);
      }
      setIsQuotationModalOpen(false);
      loadAllData();
    } catch {
      showToast('Failed to save quotation.', 'error');
    }
  };

  const handleDeleteQuotation = async (id) => {
    if (!window.confirm('Delete this quotation?')) return;
    try {
      await api.deleteQuotation(id);
      setQuotations(prev => prev.filter(q => q.id !== id));
      showToast('Quotation deleted.');
      loadAllData();
    } catch {
      showToast('Failed to delete quotation.', 'error');
    }
  };

  const handleConvertToSale = (quot) => {
    setIsQuotationViewOpen(false);
    const matchedVehicle = vehicles.find(v => v.id === (quot.vehicleId || quot.vehicle_id));
    setPreselectedVehicleForSale({
      quotationId: quot.id,
      id: quot.vehicleId || quot.vehicle_id || matchedVehicle?.id,
      brand: quot.vehicleName ? quot.vehicleName.split(' ')[0] : (matchedVehicle?.brand || 'Vehicle'),
      model: quot.vehicleName ? quot.vehicleName.slice(quot.vehicleName.indexOf(' ') + 1) : (matchedVehicle?.model || ''),
      price: quot.exShowroomPrice || quot.ex_showroom_price || matchedVehicle?.price,
      customerName: quot.customerName || quot.customer_name,
      customerId: quot.customerId || quot.customer_id
    });
    setIsSaleModalOpen(true);
    showToast(`Quotation #${quot.quotationNo || quot.quotation_number} ready for vehicle sale agreement.`);
  };

  // Test Drives
  const handleSaveTestDrive = async (data) => {
    try {
      const created = await api.createTestDrive(data);
      setTestdrives(prev => [created, ...prev]);
      showToast(`Test drive confirmed for ${created.customerName}.`);
      setIsTestDriveModalOpen(false);
      loadAllData();
    } catch {
      showToast('Failed to schedule test drive.', 'error');
    }
  };

  const handleUpdateTestDriveStatus = async (id, status) => {
    try {
      const updated = await api.updateTestDrive(id, { status });
      setTestdrives(prev => prev.map(td => td.id === id ? updated : td));
      showToast(`Test drive status updated to ${status}.`);
      loadAllData();
    } catch {
      showToast('Failed to update test drive.', 'error');
    }
  };

  const handleDeleteTestDrive = async (id) => {
    if (!window.confirm('Delete this test drive booking?')) return;
    try {
      await api.deleteTestDrive(id);
      setTestdrives(prev => prev.filter(t => t.id !== id));
      showToast('Test drive record removed.');
      loadAllData();
    } catch {
      showToast('Failed to delete test drive.', 'error');
    }
  };

  // PDI Handover (NEW)
  const handleAddPDI = async (data) => {
    try {
      const created = await api.createPDI(data);
      setPdiList(prev => [created, ...prev]);
      showToast(`PDI Inspection ${created.pdiNo} recorded.`);
      loadAllData();
    } catch {
      showToast('Failed to create PDI inspection.', 'error');
    }
  };

  const handleUpdatePDI = async (id, data) => {
    try {
      const updated = await api.updatePDI(id, data);
      setPdiList(prev => prev.map(p => p.id === id ? updated : p));
      showToast(`PDI Certificate ${updated.pdiNo} updated.`);
      loadAllData();
    } catch {
      showToast('Failed to update PDI inspection.', 'error');
    }
  };

  // Trade-Ins (NEW)
  const handleAddTradeIn = async (data) => {
    try {
      const created = await api.createTradeIn(data);
      setTradeIns(prev => [created, ...prev]);
      showToast(`Exchange Assessment ${created.exchangeNo} logged.`);
      loadAllData();
    } catch {
      showToast('Failed to record trade-in.', 'error');
    }
  };

  const handleUpdateTradeIn = async (id, data) => {
    try {
      const updated = await api.updateTradeIn(id, data);
      setTradeIns(prev => prev.map(t => t.id === id ? updated : t));
      showToast(`Exchange Assessment ${updated.exchangeNo} updated.`);
      loadAllData();
    } catch {
      showToast('Failed to update trade-in.', 'error');
    }
  };

  // Finance Applications (NEW)
  const handleAddFinanceApp = async (data) => {
    try {
      const created = await api.createFinanceApp(data);
      setFinanceApps(prev => [created, ...prev]);
      showToast(`Bank loan application ${created.applicationNo} submitted.`);
      loadAllData();
    } catch {
      showToast('Failed to submit finance application.', 'error');
    }
  };

  const handleUpdateFinanceApp = async (id, data) => {
    try {
      const updated = await api.updateFinanceApp(id, data);
      setFinanceApps(prev => prev.map(f => f.id === id ? updated : f));
      showToast(`Loan application ${updated.applicationNo} updated.`);
      loadAllData();
    } catch {
      showToast('Failed to update finance file.', 'error');
    }
  };

  // Insurance (NEW)
  const handleAddInsurance = async (data) => {
    try {
      const created = await api.createInsurance(data);
      setInsurance(prev => [created, ...prev]);
      showToast(`Insurance policy ${created.policyNo} registered.`);
      loadAllData();
    } catch {
      showToast('Failed to register insurance policy.', 'error');
    }
  };

  const handleUpdateInsurance = async (id, data) => {
    try {
      const updated = await api.updateInsurance(id, data);
      setInsurance(prev => prev.map(i => i.id === id ? updated : i));
      showToast(`Insurance policy ${updated.policyNo} updated.`);
      loadAllData();
    } catch {
      showToast('Failed to update insurance policy.', 'error');
    }
  };

  // Warranties (NEW)
  const handleAddWarranty = async (data) => {
    try {
      const created = await api.createWarranty(data);
      setWarranties(prev => [created, ...prev]);
      showToast(`Warranty plan ${created.warrantyNo} enrolled.`);
      loadAllData();
    } catch {
      showToast('Failed to enroll warranty.', 'error');
    }
  };

  const handleUpdateWarranty = async (id, data) => {
    try {
      const updated = await api.updateWarranty(id, data);
      setWarranties(prev => prev.map(w => w.id === id ? updated : w));
      showToast(`Warranty plan ${updated.warrantyNo} updated.`);
      loadAllData();
    } catch {
      showToast('Failed to update warranty plan.', 'error');
    }
  };

  // Service Bay Appointments (NEW)
  const handleAddAppointment = async (data) => {
    try {
      const created = await api.createAppointment(data);
      setAppointments(prev => [created, ...prev]);
      showToast(`Workshop appointment ${created.appointmentNo} booked.`);
      loadAllData();
    } catch {
      showToast('Failed to book appointment.', 'error');
    }
  };

  const handleUpdateAppointment = async (id, data) => {
    try {
      const updated = await api.updateAppointment(id, data);
      setAppointments(prev => prev.map(a => a.id === id ? updated : a));
      showToast(`Appointment ${updated.appointmentNo} updated.`);
      loadAllData();
    } catch {
      showToast('Failed to update appointment.', 'error');
    }
  };

  const handleConvertToService = (appt) => {
    setIsServiceModalOpen(true);
  };

  // Service Job Cards
  const handleSaveService = async (data) => {
    try {
      const created = await api.createService(data);
      setServices(prev => [created, ...prev]);
      showToast(`Job Card #${created.ticketNo} generated.`);
      setIsServiceModalOpen(false);
      loadAllData();
    } catch {
      showToast('Failed to open job card.', 'error');
    }
  };

  const handleUpdateServiceStatus = async (id, status) => {
    try {
      const updated = await api.updateService(id, { status });
      setServices(prev => prev.map(s => s.id === id ? updated : s));
      showToast(`Service ticket status updated to ${status}.`);
      loadAllData();
    } catch {
      showToast('Failed to update service ticket.', 'error');
    }
  };

  const handleDeleteService = async (id) => {
    if (!window.confirm('Delete this service job card?')) return;
    try {
      await api.deleteService(id);
      setServices(prev => prev.filter(s => s.id !== id));
      showToast('Service ticket deleted.');
      loadAllData();
    } catch {
      showToast('Failed to delete service ticket.', 'error');
    }
  };

  const handleAllocateServiceParts = async (jobCardId, partsList) => {
    try {
      const res = await api.allocateJobCardParts(jobCardId, partsList);
      showToast(res.message || `Allocated genuine components to Job Card ${res.jobCardNumber || ''}. Stock deducted!`);
      await loadAllData();
      return res;
    } catch (err) {
      showToast(err.message || 'Failed to allocate spare parts.', 'error');
      throw err;
    }
  };

  // Spare Parts
  const handleSavePart = async (data) => {
    try {
      if (editingPart) {
        const updated = await api.updatePart(editingPart.id, data);
        setParts(prev => prev.map(p => p.id === editingPart.id ? updated : p));
        showToast(`Spare part ${data.name} updated.`);
      } else {
        const created = await api.createPart(data);
        setParts(prev => [created, ...prev]);
        showToast(`Spare part ${data.name} added to stock.`);
      }
      setIsPartModalOpen(false);
      loadAllData();
    } catch {
      showToast('Failed to save part.', 'error');
    }
  };

  const handleUpdatePartStock = async (id, newStock) => {
    try {
      const updated = await api.updatePart(id, { stock: newStock });
      setParts(prev => prev.map(p => p.id === id ? updated : p));
      showToast('Part stock quantity updated.');
      loadAllData();
    } catch {
      showToast('Failed to update stock.', 'error');
    }
  };

  const handleDeletePart = async (id) => {
    if (!window.confirm('Delete this spare part entry?')) return;
    try {
      await api.deletePart(id);
      setParts(prev => prev.filter(p => p.id !== id));
      showToast('Spare part deleted.');
      loadAllData();
    } catch {
      showToast('Failed to delete part.', 'error');
    }
  };

  // Procurement (Connected Workflow)
  const handleSaveProcurement = async (data) => {
    try {
      if (editingProcurement) {
        const updated = await api.updateProcurement(editingProcurement.id, data);
        setProcurement(prev => prev.map(p => p.id === editingProcurement.id ? updated : p));
        showToast('Factory order updated.');
      } else {
        const created = await api.createProcurement(data);
        setProcurement(prev => [created, ...prev]);
        showToast(`Factory Purchase Order #${created.poNumber} placed.`);
      }
      setIsProcurementModalOpen(false);
      loadAllData();
    } catch {
      showToast('Failed to save procurement order.', 'error');
    }
  };

  const handleUpdateProcurementStatus = async (id, status) => {
    try {
      const updated = await api.updateProcurement(id, { status });
      setProcurement(prev => prev.map(p => p.id === id ? updated : p));
      showToast(`Order status updated to ${status}. Auto-inventory synchronized.`);
      loadAllData();
    } catch {
      showToast('Failed to update PO status.', 'error');
    }
  };

  const handleProcurementAddToInventory = async (order) => {
    try {
      const res = await api.receiveProcurementOrder(order.id, {
        suggestedRetailPrice: order.suggestedRetailPrice || order.suggested_retail_price
      });
      showToast(res.message || `Vehicle ${order.brand} ${order.model} intake complete! Added to live inventory.`);
      await loadAllData();
    } catch (err) {
      showToast(err.message || 'Failed to receive vehicle into inventory.', 'error');
    }
  };

  const handleDeleteProcurement = async (id) => {
    if (!window.confirm('Delete this purchase order?')) return;
    try {
      await api.deleteProcurement(id);
      setProcurement(prev => prev.filter(p => p.id !== id));
      showToast('Order record deleted.');
      loadAllData();
    } catch {
      showToast('Failed to delete procurement order.', 'error');
    }
  };

  // Vendors (NEW)
  const handleAddVendor = async (data) => {
    try {
      const created = await api.createVendor(data);
      setVendors(prev => [created, ...prev]);
      showToast(`Vendor ${created.companyName} onboarded.`);
      loadAllData();
    } catch {
      showToast('Failed to onboard vendor.', 'error');
    }
  };

  const handleUpdateVendor = async (id, data) => {
    try {
      const updated = await api.updateVendor(id, data);
      setVendors(prev => prev.map(v => v.id === id ? updated : v));
      showToast(`Vendor ${updated.companyName} updated.`);
      loadAllData();
    } catch {
      showToast('Failed to update vendor.', 'error');
    }
  };

  // Payments (NEW)
  const handleAddPayment = async (data) => {
    try {
      const created = await api.createPayment(data);
      setPayments(prev => [created, ...prev]);
      showToast(`Payment receipt ${created.receiptNo || created.receipt_number} of ₹${Number(created.amount).toLocaleString('en-IN')} issued!`);
      await loadAllData();
      return created;
    } catch (err) {
      showToast(err.message || 'Failed to issue payment receipt.', 'error');
      throw err;
    }
  };

  const handleUpdatePayment = async (id, data) => {
    try {
      const updated = await api.updatePayment(id, data);
      setPayments(prev => prev.map(p => p.id === id ? updated : p));
      showToast(`Payment receipt ${updated.receiptNo} updated.`);
      loadAllData();
    } catch {
      showToast('Failed to update payment record.', 'error');
    }
  };

  // Feedback (NEW)
  const handleAddFeedback = async (data) => {
    try {
      const created = await api.createFeedback(data);
      setFeedback(prev => [created, ...prev]);
      showToast(`Customer review (${created.ratingScore} Stars) recorded.`);
      loadAllData();
    } catch {
      showToast('Failed to record feedback.', 'error');
    }
  };

  const handleUpdateFeedback = async (id, data) => {
    try {
      const updated = await api.updateFeedback(id, data);
      setFeedback(prev => prev.map(f => f.id === id ? updated : f));
      showToast('Feedback survey updated.');
      loadAllData();
    } catch {
      showToast('Failed to update feedback.', 'error');
    }
  };

  // Staff
  const handleSaveStaff = async (data) => {
    try {
      if (editingStaff) {
        const updated = await api.updateStaff(editingStaff.id, data);
        setStaff(prev => prev.map(s => s.id === editingStaff.id ? updated : s));
        showToast(`Staff member ${data.name} updated.`);
      } else {
        const created = await api.createStaff(data);
        setStaff(prev => [created, ...prev]);
        showToast(`Staff member ${data.name} added.`);
      }
      setIsStaffModalOpen(false);
      loadAllData();
    } catch {
      showToast('Failed to save staff.', 'error');
    }
  };

  const handleDeleteStaff = async (id) => {
    if (!window.confirm('Remove this staff member?')) return;
    try {
      await api.deleteStaff(id);
      setStaff(prev => prev.filter(s => s.id !== id));
      showToast('Staff member removed.');
      loadAllData();
    } catch {
      showToast('Failed to delete staff member.', 'error');
    }
  };

  // Payroll (Admin Only)
  const handleAddPayroll = async (data) => {
    try {
      const created = await api.createPayroll(data);
      setPayroll(prev => [created, ...prev]);
      showToast(`Processed payroll for ${created.staff_name || 'staff'} (Net: ₹${Number(created.net_salary).toLocaleString('en-IN')})`);
      await loadAllData();
    } catch (err) {
      showToast(err.message || 'Failed to create payroll record.', 'error');
    }
  };

  const handleUpdatePayroll = async (id, data) => {
    try {
      const updated = await api.updatePayroll(id, data);
      setPayroll(prev => prev.map(p => p.id === id ? updated : p));
      showToast(`Payroll record ${updated.payroll_period} updated.`);
      await loadAllData();
    } catch (err) {
      showToast(err.message || 'Failed to update payroll.', 'error');
    }
  };

  const handleDeletePayroll = async (id) => {
    try {
      await api.deletePayroll(id);
      setPayroll(prev => prev.filter(p => p.id !== id));
      showToast('Payroll record deleted.');
      await loadAllData();
    } catch (err) {
      showToast(err.message || 'Failed to delete payroll record.', 'error');
    }
  };

  const handleGenerateBatchPayroll = async (data) => {
    try {
      const res = await api.generateBatchPayroll(data);
      showToast(res.message || `Generated ${res.count || 0} batch payroll records.`);
      await loadAllData();
    } catch (err) {
      showToast(err.message || 'Failed to generate batch payroll.', 'error');
    }
  };

  // Expenses (Admin Only)
  const handleAddExpense = async (data) => {
    try {
      const created = await api.createExpense(data);
      setExpenses(prev => [created, ...prev]);
      showToast(`Expense voucher ${created.expense_code} recorded (₹${Number(created.amount).toLocaleString('en-IN')})`);
      await loadAllData();
    } catch (err) {
      showToast(err.message || 'Failed to record expense.', 'error');
    }
  };

  const handleUpdateExpense = async (id, data) => {
    try {
      const updated = await api.updateExpense(id, data);
      setExpenses(prev => prev.map(e => e.id === id ? updated : e));
      showToast(`Expense voucher ${updated.expense_code} updated.`);
      await loadAllData();
    } catch (err) {
      showToast(err.message || 'Failed to update expense.', 'error');
    }
  };

  const handleDeleteExpense = async (id) => {
    try {
      await api.deleteExpense(id);
      setExpenses(prev => prev.filter(e => e.id !== id));
      showToast('Expense voucher deleted.');
      await loadAllData();
    } catch (err) {
      showToast(err.message || 'Failed to delete expense.', 'error');
    }
  };

  // Settings
  const handleSaveSettings = async (data) => {
    try {
      const updated = await api.updateSettings(data);
      setSettings(updated);
      showToast('Showroom settings updated successfully.');
      loadAllData();
    } catch {
      showToast('Failed to save settings.', 'error');
    }
  };

  // Sidebar Counts
  const counts = useMemo(() => ({
    vehicles: vehicles.length,
    customers: customers.length,
    sales: sales.length,
    testdrives: testdrives.length,
    services: services.length,
    staff: staff.length,
    enquiries: enquiries.length,
    estimates: estimates.length,
    quotations: quotations.length,
    parts: parts.length,
    procurement: procurement.length,
    pdi: pdiList.length,
    tradeins: tradeIns.length,
    financeApps: financeApps.length,
    insurance: insurance.length,
    warranties: warranties.length,
    appointments: appointments.length,
    vendors: vendors.length,
    payments: payments.length,
    feedback: feedback.length,
    reminders: remindersCount,
    communications: campaignsCount || 2
  }), [vehicles, customers, sales, testdrives, services, staff, enquiries, estimates, quotations, parts, procurement, pdiList, tradeIns, financeApps, insurance, warranties, appointments, vendors, payments, feedback, remindersCount, campaignsCount]);

  // If not logged in, show Login page
  if (!currentUser) {
    return <Login onLogin={handleLogin} />;
  }

  return (
    <div className="flex h-full w-full bg-[#f6f6f4] overflow-hidden font-sans text-[#171716]">
      {/* Toast Notification (Positioned cleanly at bottom-right so it never covers header controls) */}
      {toast && (
        <div className={`fixed bottom-5 right-5 z-[2000] flex items-center gap-2.5 px-4 py-2.5 rounded-lg shadow-lg text-[0.83rem] font-medium text-white border transition-all ${toast.type === 'success' ? 'bg-[#171716] border-[#2e2d2a]' : 'bg-[#991b1b] border-[#b91c1c]'}`}>
          {toast.type === 'success' ? <CheckCircle2 size={16} className="text-emerald-400 shrink-0" /> : <AlertCircle size={16} className="text-red-200 shrink-0" />}
          <span>{toast.message}</span>
        </div>
      )}

      {/* Sidebar with 23 Modules & Strict RBAC */}
      <Sidebar 
        activeTab={activeTab} 
        setActiveTab={setActiveTab}
        counts={counts}
        currentUser={currentUser}
        onLogout={handleLogout}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
      />

      <div className="flex-1 flex flex-col min-w-0 h-full max-w-full overflow-hidden bg-[#f6f6f4] relative">
        <Header 
          activeTab={activeTab}
          onNavigate={setActiveTab}
          searchQuery={searchQuery}
          setSearchQuery={setSearchQuery}
          currentUser={currentUser}
          onLogout={handleLogout}
          onOpenMobileMenu={() => setMobileMenuOpen(true)}
          vehicles={vehicles}
          customers={customers}
          sales={sales}
          alerts={notificationsList.length > 0 ? notificationsList : [
            ...vehicles.filter(v => Number(v.stock_quantity ?? v.stock ?? 1) <= 1 && v.status !== 'Sold').slice(0, 3).map(v => ({
              title: `Low Stock: ${v.brand || v.make || ''} ${v.model || ''}`.trim(),
              desc: `Only ${v.stock_quantity ?? v.stock ?? 0} unit(s) remaining in showroom.`,
              tab: 'inventory'
            })),
            ...services.filter(s => s.status !== 'Completed' && s.status !== 'Delivered').slice(0, 3).map(s => ({
              title: `Open Service: ${s.vehicleName || s.vehicle_model || 'Workshop Ticket'}`,
              desc: `${s.customerName || s.customer_name || 'Customer'} · ${s.status || 'In Progress'}`,
              tab: 'service'
            }))
          ]}
        />

        <main className="flex-1 overflow-y-auto w-full p-3 sm:p-4 md:p-6 lg:p-8 custom-scrollbar">
          {loading && !dashboardData && vehicles.length === 0 ? (
            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', minHeight: '50vh', gap: '14px' }}>
              <div className="spinner" />
              <p style={{ color: '#94a3b8', fontSize: '0.9rem' }}>Connecting to Maa Durga Automobile Cloud Engine...</p>
            </div>
          ) : (
            <>
              {/* 1. Dashboard */}
              {(activeTab === 'dashboard' || activeTab === 'workshop-dashboard' || activeTab === 'finance-dashboard') && (
                <Dashboard 
                  dashboardData={dashboardData}
                  vehicles={vehicles}
                  sales={sales}
                  services={services}
                  customers={customers}
                  enquiries={enquiries}
                  expenses={expenses}
                  onNavigate={setActiveTab}
                  onViewInvoice={(sale) => { setSelectedInvoiceSale(sale); setIsInvoiceOpen(true); }}
                  onOpenAddSale={() => { setPreselectedVehicleForSale(null); setIsSaleModalOpen(true); }}
                  onOpenAddVehicle={() => { setEditingVehicle(null); setIsVehicleModalOpen(true); }}
                  onOpenAddService={() => setIsServiceModalOpen(true)}
                  onOpenAddLead={() => { setEditingLead(null); setIsLeadModalOpen(true); }}
                />
              )}

              {/* 2. Leads & Enquiries */}
              {activeTab === 'leads' && (
                <Leads 
                  enquiries={enquiries} 
                  onAddLead={() => { setEditingLead(null); setIsLeadModalOpen(true); }} 
                  onEditLead={(lead) => { setEditingLead(lead); setIsLeadModalOpen(true); }}
                />
              )}

              {/* 3. Vehicle Inventory */}
              {activeTab === 'inventory' && (
                <Inventory 
                  currentUser={currentUser}
                  vehicles={vehicles}
                  onAddVehicle={() => { setEditingVehicle(null); setIsVehicleModalOpen(true); }}
                  onEditVehicle={(v) => { setEditingVehicle(v); setIsVehicleModalOpen(true); }}
                  onDeleteVehicle={handleDeleteVehicle}
                  onSellVehicle={(v) => { setPreselectedVehicleForSale(v); setIsSaleModalOpen(true); }}
                  onBookTestDrive={(v) => { setTestDriveInitialData({ vehicleName: `${v.brand} ${v.model}`, vehicleId: v.id }); setIsTestDriveModalOpen(true); }}
                  onViewHistory={(v) => { setSelectedVehicleForHistory(v); setIsVehicleHistoryOpen(true); }}
                />
              )}

              {/* 4. Customers Directory */}
              {activeTab === 'customers' && (
                <Customers 
                  customers={customers}
                  onAddCustomer={() => { setEditingCustomer(null); setIsCustomerModalOpen(true); }}
                  onEditCustomer={(c) => { setEditingCustomer(c); setIsCustomerModalOpen(true); }}
                  onDeleteCustomer={handleDeleteCustomer}
                  onBookTestDrive={(data) => { setTestDriveInitialData(data); setIsTestDriveModalOpen(true); }}
                  onViewHistory={(c) => { setSelectedCustomerForHistory(c); setIsCustomerHistoryOpen(true); }}
                  onNewEstimate={(cust) => {
                    setEstimateInitialData({
                      customerId: cust.customerId || cust.id,
                      customerName: cust.customerName || cust.name,
                      customerPhone: cust.customerPhone || cust.phone,
                      vehicleInterest: cust.vehicleInterest
                    });
                    setIsEstimateModalOpen(true);
                  }}
                />
              )}

              {/* 5. Sales & GST Invoices */}
              {activeTab === 'sales' && (
                <Sales 
                  activeTab={activeTab}
                  sales={sales}
                  onAddSale={() => { setPreselectedVehicleForSale(null); setIsSaleModalOpen(true); }}
                  onDeleteSale={handleDeleteSale}
                  onViewInvoice={(sale) => { setSelectedInvoiceSale(sale); setIsInvoiceOpen(true); }}
                  onRecordPayment={handleTriggerPayment}
                />
              )}

              {/* 6. Vehicle Inspection (PDI) */}
              {(activeTab === 'pdi' || activeTab === 'vehicle-inspection') && (
                <PDI 
                  pdiList={pdiList}
                  sales={sales}
                  vehicles={vehicles}
                  onAddPDI={handleAddPDI}
                  onUpdatePDI={handleUpdatePDI}
                />
              )}

              {/* 7. Vehicle Purchases & Inward */}
              {(activeTab === 'purchases' || activeTab === 'tradeins' || activeTab === 'vehicle-purchase') && (
                <Purchases 
                  onSelectVehicleForSale={handleSelectVehicleForSale}
                  onOpenInvoice={handleOpenInvoice}
                />
              )}

              {/* Ownership Transfer Management */}
              {(activeTab === 'transfers' || activeTab === 'ownership-transfers') && (
                <OwnershipTransfer />
              )}

              {/* RTO Management */}
              {(activeTab === 'rto' || activeTab === 'rto-management') && (
                <RTOManagement />
              )}

              {/* 8. EMI Calculator */}
              {activeTab === 'emi-calculator' && (
                <Finance 
                  initialData={financeInitialData}
                  onApplyLoan={handleApplyLoanFromCalculator}
                />
              )}

              {/* Step 3 Module 2: Institutional & Showroom Finance */}
              {(activeTab === 'finance-accounts' || activeTab === 'finance-management') && (
                <FinanceManagement />
              )}

              {/* Step 3 Module 3: Refinance & Cash Loans */}
              {(activeTab === 'paper-finance' || activeTab === 'loans' || activeTab === 'loan-management' || activeTab === 'finance-apps') && (
                <LoanManagement />
              )}

              {/* Step 3 Module 4: Customer Ledger */}
              {(activeTab === 'customer-ledger' || activeTab === 'ledger') && (
                <CustomerLedger />
              )}

              {/* Step 3 Module 5: Centralized Payments & Cashbook */}
              {(activeTab === 'collections' || activeTab === 'payments') && (
                <Payments 
                  activeTab={activeTab}
                  sales={sales}
                  settings={settings}
                  initialPaymentData={initialPaymentData}
                  onClearInitialPaymentData={() => setInitialPaymentData(null)}
                />
              )}

              {/* Step 3 Module 1: Vehicle Repair Management & Job Cards */}
              {(activeTab === 'service' || activeTab === 'repairs') && (
                <RepairManagement />
              )}

              {/* 12. Service Appointments */}
              {activeTab === 'appointments' && (
                <Appointments 
                  appointments={appointments}
                  onAddAppointment={handleAddAppointment}
                  onUpdateAppointment={handleUpdateAppointment}
                  onConvertToService={handleConvertToService}
                />
              )}

              {/* 13. Spare Parts */}
              {activeTab === 'parts' && (
                <Parts
                  parts={parts}
                  onAddPart={() => { setEditingPart(null); setIsPartModalOpen(true); }}
                  onEditPart={(p) => { setEditingPart(p); setIsPartModalOpen(true); }}
                  onDeletePart={handleDeletePart}
                  onUpdateStock={handleUpdatePartStock}
                />
              )}

              {/* 14. Vendors & Suppliers */}
              {activeTab === 'vendors' && (
                <Vendors 
                  vendors={vendors}
                  onAddVendor={handleAddVendor}
                  onUpdateVendor={handleUpdateVendor}
                />
              )}

              {/* 15. Staff Directory */}
              {activeTab === 'staff' && (
                <Staff 
                  staff={staff}
                  onAddStaff={() => { setEditingStaff(null); setIsStaffModalOpen(true); }}
                  onEditStaff={(member) => { setEditingStaff(member); setIsStaffModalOpen(true); }}
                  onDeleteStaff={handleDeleteStaff}
                />
              )}

              {/* 16. Staff Payroll */}
              {activeTab === 'payroll' && (
                <Payroll 
                  payroll={payroll}
                  staff={staff}
                  settings={settings}
                  onAddPayroll={handleAddPayroll}
                  onUpdatePayroll={handleUpdatePayroll}
                  onDeletePayroll={handleDeletePayroll}
                  onGenerateBatch={handleGenerateBatchPayroll}
                />
              )}

              {/* 17. Expenses */}
              {activeTab === 'expenses' && (
                <Expenses 
                  expenses={expenses}
                  onAddExpense={handleAddExpense}
                  onUpdateExpense={handleUpdateExpense}
                  onDeleteExpense={handleDeleteExpense}
                  onNavigateToReports={() => setActiveTab('reports')}
                />
              )}

              {/* 18. Reports & Ledger */}
              {activeTab === 'reports' && (
                <BusinessReports 
                  settings={settings}
                />
              )}

              {/* Document Management Vault */}
              {activeTab === 'documents' && (
                <Documents 
                  customers={customers}
                  vehicles={vehicles}
                  sales={sales}
                />
              )}

              {/* 19. Showroom Settings */}
              {activeTab === 'settings' && (
                <Settings 
                  settings={settings}
                  onSaveSettings={handleSaveSettings}
                />
              )}
            </>
          )}

          {/* Dealership Application Footer */}
          <footer className="mt-auto px-6 py-3.5 bg-white border-t border-[#e6e5e1]">
            <div className="flex flex-col md:flex-row items-center justify-between gap-3 text-[0.75rem] font-medium text-[#7a7872]">
              <div className="flex items-center gap-2.5">
                <span className="text-[#171716] font-semibold tracking-wide uppercase">{settings.showroom_name || settings.showroomName || 'MAA DURGA AUTO'}</span>
                <span className="hidden sm:inline text-[#d9d7d0]">|</span>
                <span>Bilaspur Road, Fafadih, Raipur, Chhattisgarh</span>
              </div>
              <div className="flex items-center gap-2.5 flex-wrap justify-center">
                <span>{settings.gstin ? `GSTIN: ${settings.gstin}` : 'CG State Code 22'}</span>
                <span className="hidden sm:inline text-[#d9d7d0]">|</span>
                <span>© {new Date().getFullYear()} Maa Durga Auto</span>
              </div>
            </div>
          </footer>
        </main>
      </div>

      {/* ================= MODALS ================= */}
      <InvoiceModal 
        isOpen={isInvoiceOpen}
        onClose={() => setIsInvoiceOpen(false)}
        sale={selectedInvoiceSale}
        settings={settings}
        onRecordPayment={handleTriggerPayment}
      />

      {selectedReceipt && (
        <ReceiptModal
          isOpen={isReceiptModalOpen}
          onClose={() => { setIsReceiptModalOpen(false); setSelectedReceipt(null); }}
          receipt={selectedReceipt}
          settings={settings}
        />
      )}

      <VehicleModal 
        isOpen={isVehicleModalOpen}
        onClose={() => setIsVehicleModalOpen(false)}
        onSave={handleSaveVehicle}
        vehicle={editingVehicle}
      />

      <VehicleHistoryModal 
        isOpen={isVehicleHistoryOpen}
        onClose={() => setIsVehicleHistoryOpen(false)}
        vehicle={selectedVehicleForHistory}
        sales={sales}
        services={services}
        testdrives={testdrives}
        pdiList={pdiList}
        financeApps={financeApps}
      />

      <CustomerModal 
        isOpen={isCustomerModalOpen}
        onClose={() => setIsCustomerModalOpen(false)}
        onSave={handleSaveCustomer}
        customer={editingCustomer}
      />

      <CustomerHistoryModal 
        isOpen={isCustomerHistoryOpen}
        onClose={() => setIsCustomerHistoryOpen(false)}
        customer={selectedCustomerForHistory}
        sales={sales}
        services={services}
        testdrives={testdrives}
        enquiries={enquiries}
        financeApps={financeApps}
      />

      <LeadModal 
        isOpen={isLeadModalOpen}
        onClose={() => setIsLeadModalOpen(false)}
        onSave={handleSaveLead}
        lead={editingLead}
      />

      <SaleModal 
        isOpen={isSaleModalOpen}
        onClose={() => setIsSaleModalOpen(false)}
        onSave={handleSaveSale}
        vehicles={vehicles}
        customers={customers}
        staff={staff}
        settings={settings}
        preselectedVehicle={preselectedVehicleForSale}
      />

      <ServiceModal 
        isOpen={isServiceModalOpen}
        onClose={() => setIsServiceModalOpen(false)}
        onSave={handleSaveService}
        staff={staff}
        customers={customers}
        vehicles={vehicles}
      />

      <StaffModal 
        isOpen={isStaffModalOpen}
        onClose={() => setIsStaffModalOpen(false)}
        onSave={handleSaveStaff}
        staffMember={editingStaff}
      />



      <PartModal 
        isOpen={isPartModalOpen}
        onClose={() => setIsPartModalOpen(false)}
        onSave={handleSavePart}
        part={editingPart}
      />

      <ProcurementModal 
        isOpen={isProcurementModalOpen}
        onClose={() => setIsProcurementModalOpen(false)}
        onSave={handleSaveProcurement}
        order={editingProcurement}
      />
    </div>
  );
}

