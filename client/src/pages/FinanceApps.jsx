import React, { useState, useEffect } from 'react';
import { 
  Building2, 
  Search, 
  Plus, 
  CheckCircle2, 
  Clock, 
  FileCheck, 
  DollarSign, 
  Calculator,
  Percent,
  Calendar,
  ShieldCheck,
  FileText,
  Unlock,
  CreditCard,
  Layers
} from 'lucide-react';
import Modal from '../components/Modal';
import { api } from '../api';
import { calculateFinanceOutstanding } from '../utils/costingCalculator';

export default function FinanceApps({ 
  activeTab,
  financeApps = [], 
  customers = [], 
  vehicles = [], 
  onAddFinanceApp, 
  onUpdateFinanceApp 
}) {
  const [activeSubTab, setActiveSubTab] = useState('paper'); // 'paper' | 'accounts'
  const [search, setSearch] = useState('');
  const [filterStatus, setFilterStatus] = useState('ALL');

  // Paper Finance State
  const [paperAgreements, setPaperAgreements] = useState([]);
  const [loadingPaper, setLoadingPaper] = useState(false);
  const [isPaperModalOpen, setIsPaperModalOpen] = useState(false);
  const [paperForm, setPaperForm] = useState({
    customerId: '',
    customerName: '',
    vehicleId: '',
    vehicleName: '',
    registrationNo: '',
    amountGiven: 500000,
    interestAmount: 45000,
    agreementDate: new Date().toISOString().split('T')[0],
    dueDate: new Date(Date.now() + 180 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
    documentsHeld: 'Original RC Smart Card, 3 Signed Blank Cheques, Form 29 & 30',
    notes: 'Short term collateralized vehicle finance'
  });

  // Standard Finance Accounts State
  const [financeAccounts, setFinanceAccounts] = useState([]);
  const [loadingAccounts, setLoadingAccounts] = useState(false);
  const [isAccountModalOpen, setIsAccountModalOpen] = useState(false);

  useEffect(() => {
    if (activeTab === 'paper-finance' || activeTab === 'finance-apps') {
      setActiveSubTab('paper');
    } else if (activeTab === 'finance-accounts' || activeTab === 'finance') {
      setActiveSubTab('accounts');
    }
  }, [activeTab]);

  const [accountForm, setAccountForm] = useState({
    customerId: '',
    vehicleId: '',
    financeType: 'In-House Hire Purchase',
    principal: 800000,
    interestRate: 9.5,
    tenureMonths: 36,
    firstDueDate: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString().split('T')[0]
  });

  // Collection Modal State
  const [isCollectModalOpen, setIsCollectModalOpen] = useState(false);
  const [selectedAccountForCollect, setSelectedAccountForCollect] = useState(null);
  const [collectAmount, setCollectAmount] = useState(0);
  const [collectMode, setCollectMode] = useState('UPI / Net Banking');
  const [collectRef, setCollectRef] = useState('');

  // Load Paper Finance and Standard Accounts
  const loadFinanceData = async () => {
    try {
      setLoadingPaper(true);
      const paperRes = await api.get('/paper-finance');
      setPaperAgreements(paperRes || []);
    } catch {
      setPaperAgreements([
        {
          id: 1,
          agreement_no: 'PF-2026-001',
          customer_name: 'Amit Patel',
          vehicle_name: 'Toyota Fortuner',
          registration_no: 'MH-02-EE-8821',
          amount_given: 600000,
          interest_amount: 54000,
          agreement_date: '2026-08-10',
          due_date: '2027-02-10',
          documents_held: 'Original RC Smart Card, 2 Cheques, Form 29/30',
          outstanding_amount: 327000,
          release_status: 'Held',
          notes: 'Active collateralized agreement'
        }
      ]);
    } finally {
      setLoadingPaper(false);
    }

    try {
      setLoadingAccounts(true);
      const accRes = await api.get('/finance-accounts');
      setFinanceAccounts(accRes || []);
    } catch {
      setFinanceAccounts([
        {
          id: 1,
          account_no: 'FIN-2026-101',
          customer_name: 'Priya Sharma',
          vehicle_name: 'Hyundai Creta SX(O)',
          finance_type: 'In-House Hire Purchase',
          principal: 900000,
          interest_rate: 9.25,
          total_payable: 1033200,
          tenure_months: 36,
          monthly_installment: 28700,
          paid_amount: 258300,
          outstanding_amount: 774900,
          next_due_date: '2026-11-05',
          status: 'Active'
        }
      ]);
    } finally {
      setLoadingAccounts(false);
    }
  };

  useEffect(() => {
    loadFinanceData();
  }, []);

  // Release Paper Finance Documents
  const handleReleaseDocuments = async (agreementId) => {
    if (!window.confirm('Confirm release of original vehicle documents? Verify that all dues are cleared.')) return;
    try {
      await api.put(`/paper-finance/${agreementId}/release`, { release_notes: 'All dues settled in full' });
      setPaperAgreements(prev => prev.map(a => a.id === agreementId ? { ...a, release_status: 'Released', outstanding_amount: 0 } : a));
      alert('Documents successfully released back to vehicle owner!');
    } catch (err) {
      alert(err.message || 'Failed to release documents.');
    }
  };

  // Create Paper Finance Agreement
  const handleCreatePaperFinance = async (e) => {
    e.preventDefault();
    try {
      const selectedCust = customers.find(c => c.id === paperForm.customerId);
      const selectedVeh = vehicles.find(v => v.id === paperForm.vehicleId);

      const totalGiven = Number(paperForm.amountGiven);
      const interest = Number(paperForm.interestAmount);
      const totalDue = totalGiven + interest;

      const payload = {
        customer_id: paperForm.customerId || null,
        vehicle_id: paperForm.vehicleId || null,
        customer_name: selectedCust ? selectedCust.name : paperForm.customerName,
        vehicle_name: selectedVeh ? `${selectedVeh.brand} ${selectedVeh.model}` : paperForm.vehicleName,
        registration_no: paperForm.registrationNo,
        amount_given: totalGiven,
        interest_amount: interest,
        outstanding_amount: totalDue,
        agreement_date: paperForm.agreementDate,
        due_date: paperForm.dueDate,
        documents_held: paperForm.documentsHeld,
        notes: paperForm.notes
      };

      const res = await api.post('/paper-finance', payload);
      setPaperAgreements(prev => [res, ...prev]);
      setIsPaperModalOpen(false);
      loadFinanceData();
    } catch (err) {
      alert(err.message || 'Failed to create Paper Finance agreement.');
    }
  };

  // Open Collection Modal
  const handleOpenCollection = (acc) => {
    setSelectedAccountForCollect(acc);
    setCollectAmount(acc.monthly_installment || 25000);
    setCollectRef(`COL-${Date.now().toString().slice(-6)}`);
    setIsCollectModalOpen(true);
  };

  // Submit Collection
  const handleSubmitCollection = async (e) => {
    e.preventDefault();
    if (!selectedAccountForCollect) return;

    try {
      await api.post('/finance-collections', {
        finance_account_id: selectedAccountForCollect.id,
        amount_collected: Number(collectAmount),
        payment_mode: collectMode,
        reference_no: collectRef
      });

      // Update local state
      const amt = Number(collectAmount);
      setFinanceAccounts(prev => prev.map(a => {
        if (a.id === selectedAccountForCollect.id) {
          const newPaid = Number(a.paid_amount || 0) + amt;
          const newOutstanding = Math.max(0, Number(a.total_payable || 0) - newPaid);
          return {
            ...a,
            paid_amount: newPaid,
            outstanding_amount: newOutstanding,
            status: newOutstanding <= 0 ? 'Closed' : 'Active'
          };
        }
        return a;
      }));

      setIsCollectModalOpen(false);
      alert('Installment collection successfully recorded & ledger balance updated!');
      loadFinanceData();
    } catch (err) {
      alert(err.message || 'Failed to record finance collection.');
    }
  };

  // Filtered lists
  const filteredPaper = paperAgreements.filter(p => {
    const s = search.toLowerCase();
    return (
      (p.agreement_no || '').toLowerCase().includes(s) ||
      (p.customer_name || '').toLowerCase().includes(s) ||
      (p.vehicle_name || '').toLowerCase().includes(s) ||
      (p.registration_no || '').toLowerCase().includes(s)
    );
  });

  const filteredAccounts = financeAccounts.filter(a => {
    const s = search.toLowerCase();
    return (
      (a.account_no || '').toLowerCase().includes(s) ||
      (a.customer_name || '').toLowerCase().includes(s) ||
      (a.vehicle_name || '').toLowerCase().includes(s)
    );
  });

  const totalPaperOutstanding = paperAgreements.reduce((sum, p) => sum + Number(p.outstanding_amount || 0), 0);
  const totalStandardOutstanding = financeAccounts.reduce((sum, a) => sum + Number(a.outstanding_amount || 0), 0);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
      {/* Top Banner */}
      <div className="bg-white p-4 md:p-6 rounded-xl md:rounded-2xl shadow-sm border border-slate-200 w-full overflow-hidden" style={{
        padding: '18px 24px',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        flexWrap: 'wrap',
        gap: '12px'
      }}>
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <span style={{ fontSize: '0.72rem', background: '#16a34a', color: '#fff', padding: '2px 8px', borderRadius: '4px', fontWeight: 700, textTransform: 'uppercase' }}>
              Financing Desk
            </span>
            <h2 style={{ fontSize: '1.25rem', fontWeight: 700, color: '#0f172a' }}>
              Vehicle Finance & Paper Finance Portfolio
            </h2>
          </div>
          <p style={{ fontSize: '0.82rem', color: '#64748b', marginTop: '2px' }}>
            Collateralized paper finance with document custody, and structured installment accounts with dynamic balance formulas.
          </p>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          {/* Sub-tab Switcher */}
          <div style={{ background: '#f1f5f9', padding: '3px', borderRadius: '8px', display: 'flex', gap: '4px' }}>
            <button
              onClick={() => setActiveSubTab('paper')}
              style={{
                padding: '6px 14px',
                borderRadius: '6px',
                border: 'none',
                fontSize: '0.82rem',
                fontWeight: 600,
                cursor: 'pointer',
                background: activeSubTab === 'paper' ? '#ffffff' : 'transparent',
                color: activeSubTab === 'paper' ? '#0f172a' : '#64748b',
                boxShadow: activeSubTab === 'paper' ? '0 1px 3px rgba(0,0,0,0.1)' : 'none',
                display: 'flex',
                alignItems: 'center',
                gap: '6px'
              }}
            >
              <FileText size={14} />
              <span>Paper Finance ({paperAgreements.length})</span>
            </button>

            <button
              onClick={() => setActiveSubTab('accounts')}
              style={{
                padding: '6px 14px',
                borderRadius: '6px',
                border: 'none',
                fontSize: '0.82rem',
                fontWeight: 600,
                cursor: 'pointer',
                background: activeSubTab === 'accounts' ? '#ffffff' : 'transparent',
                color: activeSubTab === 'accounts' ? '#0f172a' : '#64748b',
                boxShadow: activeSubTab === 'accounts' ? '0 1px 3px rgba(0,0,0,0.1)' : 'none',
                display: 'flex',
                alignItems: 'center',
                gap: '6px'
              }}
            >
              <Building2 size={14} />
              <span>Dealership Finance Accounts ({financeAccounts.length})</span>
            </button>
          </div>

          {activeSubTab === 'paper' ? (
            <button onClick={() => setIsPaperModalOpen(true)} className="flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-blue-600 text-white font-bold text-sm shadow-md hover:bg-blue-700 w-full sm:w-auto transition-all" style={{ height: '36px', fontSize: '0.82rem' }}>
              <Plus size={15} />
              <span>New Paper Agreement</span>
            </button>
          ) : (
            <button onClick={() => alert('Standard finance accounts are created automatically upon Sale or Loan approval.')} className="flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-white border border-slate-200 text-slate-700 font-bold text-sm shadow-sm hover:bg-slate-50 w-full sm:w-auto transition-all" style={{ height: '36px', fontSize: '0.82rem' }}>
              <span>Auto-Linked Accounts</span>
            </button>
          )}
        </div>
      </div>

      {/* KPI Cards */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '16px' }}>
        <div className="glass-card stat-card" style={{ padding: '18px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ fontSize: '0.82rem', color: '#64748b' }}>Paper Finance Active</span>
            <div style={{ padding: '6px', borderRadius: '6px', background: '#eff6ff', color: '#2563eb' }}>
              <FileText size={18} />
            </div>
          </div>
          <div style={{ fontSize: '1.6rem', fontWeight: 800, color: '#0f172a', marginTop: '6px' }}>
            {paperAgreements.filter(p => p.release_status === 'Held').length} Agreements
          </div>
          <div style={{ fontSize: '0.75rem', color: '#2563eb', marginTop: '2px' }}>
            Documents physically in safe custody
          </div>
        </div>

        <div className="glass-card stat-card" style={{ padding: '18px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ fontSize: '0.82rem', color: '#64748b' }}>Paper Finance Outstanding</span>
            <div style={{ padding: '6px', borderRadius: '6px', background: '#fef2f2', color: '#dc2626' }}>
              <DollarSign size={18} />
            </div>
          </div>
          <div style={{ fontSize: '1.6rem', fontWeight: 800, color: '#dc2626', marginTop: '6px' }}>
            ₹{(totalPaperOutstanding / 100000).toFixed(1)} Lakhs
          </div>
          <div style={{ fontSize: '0.75rem', color: '#64748b', marginTop: '2px' }}>
            Unrecovered principal & interest
          </div>
        </div>

        <div className="glass-card stat-card" style={{ padding: '18px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ fontSize: '0.82rem', color: '#64748b' }}>Standard Finance Accounts</span>
            <div style={{ padding: '6px', borderRadius: '6px', background: '#f0fdf4', color: '#16a34a' }}>
              <Building2 size={18} />
            </div>
          </div>
          <div style={{ fontSize: '1.6rem', fontWeight: 800, color: '#0f172a', marginTop: '6px' }}>
            {financeAccounts.length} Files
          </div>
          <div style={{ fontSize: '0.75rem', color: '#16a34a', marginTop: '2px' }}>
            Installment schedule active
          </div>
        </div>

        <div className="glass-card stat-card" style={{ padding: '18px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ fontSize: '0.82rem', color: '#64748b' }}>Installments Portfolio Due</span>
            <div style={{ padding: '6px', borderRadius: '6px', background: '#fff7ed', color: '#ea580c' }}>
              <Clock size={18} />
            </div>
          </div>
          <div style={{ fontSize: '1.6rem', fontWeight: 800, color: '#ea580c', marginTop: '6px' }}>
            ₹{(totalStandardOutstanding / 100000).toFixed(1)} Lakhs
          </div>
          <div style={{ fontSize: '0.75rem', color: '#64748b', marginTop: '2px' }}>
            Outstanding = Total - Received
          </div>
        </div>
      </div>

      {/* Control Bar */}
      <div className="bg-white p-4 md:p-6 rounded-xl md:rounded-2xl shadow-sm border border-slate-200 w-full overflow-hidden" style={{ padding: '14px 20px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '10px' }}>
        <div style={{ position: 'relative', flex: '1 1 240px', minWidth: '180px' }}>
          <Search size={15} style={{ position: 'absolute', left: '10px', top: '50%', transform: 'translateY(-50%)', color: '#64748b' }} />
          <input
            type="text"
            placeholder={activeSubTab === 'paper' ? "Search paper agreements, customer, reg no..." : "Search finance accounts, customer, vehicle..."}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="form-input"
            style={{ paddingLeft: '32px', height: '36px', fontSize: '0.82rem' }}
          />
        </div>
      </div>

      {/* Main Content */}
      {activeSubTab === 'paper' ? (
        /* PAPER FINANCE TABLE */
        <div className="bg-white p-4 md:p-6 rounded-xl md:rounded-2xl shadow-sm border border-slate-200 w-full overflow-hidden" style={{ padding: '0', overflowX: 'auto', maxWidth: '100%' }}>
          <div className="w-full overflow-x-auto bg-white rounded-xl" style={{ border: 'none' }}>
            <table className="w-full text-left border-collapse whitespace-nowrap min-w-[600px]">
              <thead>
                <tr>
                  <th>Agreement No</th>
                  <th>Customer</th>
                  <th>Vehicle & Reg No</th>
                  <th>Amount Given</th>
                  <th>Interest</th>
                  <th>Outstanding</th>
                  <th>Agreement & Due Date</th>
                  <th>Documents Held</th>
                  <th>Release Status</th>
                  <th style={{ textAlign: 'right' }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredPaper.length === 0 ? (
                  <tr>
                    <td colSpan="10" style={{ textAlign: 'center', padding: '40px', color: '#64748b' }}>
                      No Paper Finance records found. Click "New Paper Agreement" to issue.
                    </td>
                  </tr>
                ) : (
                  filteredPaper.map(p => {
                    const isHeld = p.release_status === 'Held';

                    return (
                      <tr key={p.id}>
                        <td>
                          <div style={{ fontWeight: 700, color: '#2563eb', fontFamily: 'monospace' }}>
                            {p.agreement_no || `PF-${p.id}`}
                          </div>
                        </td>
                        <td>
                          <div style={{ fontWeight: 600, color: '#0f172a' }}>{p.customer_name}</div>
                        </td>
                        <td>
                          <div style={{ fontWeight: 600, color: '#0f172a' }}>{p.vehicle_name}</div>
                          <div style={{ fontSize: '0.72rem', color: '#2563eb', fontFamily: 'monospace', fontWeight: 600 }}>
                            {p.registration_no}
                          </div>
                        </td>
                        <td style={{ fontWeight: 700, color: '#0f172a' }}>
                          ₹{Number(p.amount_given || 0).toLocaleString('en-IN')}
                        </td>
                        <td style={{ color: '#16a34a', fontWeight: 600 }}>
                          +₹{Number(p.interest_amount || 0).toLocaleString('en-IN')}
                        </td>
                        <td style={{ fontWeight: 800, color: '#dc2626' }}>
                          ₹{Number(p.outstanding_amount || 0).toLocaleString('en-IN')}
                        </td>
                        <td>
                          <div style={{ fontSize: '0.75rem', color: '#64748b' }}>Agreed: {p.agreement_date}</div>
                          <div style={{ fontSize: '0.75rem', color: '#ea580c', fontWeight: 600 }}>Due: {p.due_date}</div>
                        </td>
                        <td>
                          <div style={{ fontSize: '0.72rem', color: '#475569', maxWidth: '140px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }} title={p.documents_held}>
                            {p.documents_held || 'RC, Form 29/30'}
                          </div>
                        </td>
                        <td>
                          <span style={{
                            fontSize: '0.72rem',
                            fontWeight: 700,
                            padding: '3px 8px',
                            borderRadius: '4px',
                            background: isHeld ? '#fef3c7' : '#dcfce7',
                            color: isHeld ? '#b45309' : '#16a34a'
                          }}>
                            {isHeld ? 'Documents Held' : 'Released'}
                          </span>
                        </td>
                        <td style={{ textAlign: 'right' }}>
                          {isHeld && (
                            <button
                              onClick={() => handleReleaseDocuments(p.id)}
                              className="btn btn-secondary btn-sm"
                              style={{ fontSize: '0.75rem', padding: '3px 8px' }}
                              title="Release Original Documents"
                            >
                              <Unlock size={12} />
                              <span>Release</span>
                            </button>
                          )}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        /* STANDARD DEALERSHIP FINANCE ACCOUNTS TABLE */
        <div className="bg-white p-4 md:p-6 rounded-xl md:rounded-2xl shadow-sm border border-slate-200 w-full overflow-hidden" style={{ padding: '0', overflowX: 'auto', maxWidth: '100%' }}>
          <div className="w-full overflow-x-auto bg-white rounded-xl" style={{ border: 'none' }}>
            <table className="w-full text-left border-collapse whitespace-nowrap min-w-[600px]">
              <thead>
                <tr>
                  <th>Account No</th>
                  <th>Customer</th>
                  <th>Vehicle</th>
                  <th>Finance Type</th>
                  <th>Principal & Rate</th>
                  <th>Total Payable</th>
                  <th>Monthly EMI</th>
                  <th>Paid & Outstanding</th>
                  <th>Next Due</th>
                  <th>Status</th>
                  <th style={{ textAlign: 'right' }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredAccounts.length === 0 ? (
                  <tr>
                    <td colSpan="11" style={{ textAlign: 'center', padding: '40px', color: '#64748b' }}>
                      No active finance accounts found.
                    </td>
                  </tr>
                ) : (
                  filteredAccounts.map(acc => {
                    const payable = Number(acc.total_payable || 0);
                    const paid = Number(acc.paid_amount || 0);
                    const outstanding = Number(acc.outstanding_amount ?? (payable - paid));

                    return (
                      <tr key={acc.id}>
                        <td>
                          <div style={{ fontWeight: 700, color: '#2563eb', fontFamily: 'monospace' }}>
                            {acc.account_no || `ACC-${acc.id}`}
                          </div>
                        </td>
                        <td>
                          <div style={{ fontWeight: 600, color: '#0f172a' }}>{acc.customer_name}</div>
                        </td>
                        <td>
                          <div style={{ fontWeight: 600, color: '#0f172a' }}>{acc.vehicle_name}</div>
                        </td>
                        <td>
                          <div style={{ fontSize: '0.75rem', color: '#64748b' }}>{acc.finance_type}</div>
                        </td>
                        <td>
                          <div style={{ fontWeight: 600, color: '#0f172a' }}>
                            ₹{Number(acc.principal || 0).toLocaleString('en-IN')}
                          </div>
                          <div style={{ fontSize: '0.72rem', color: '#16a34a' }}>
                            {acc.interest_rate}% p.a. • {acc.tenure_months}M
                          </div>
                        </td>
                        <td style={{ fontWeight: 700, color: '#0f172a' }}>
                          ₹{payable.toLocaleString('en-IN')}
                        </td>
                        <td style={{ fontWeight: 700, color: '#2563eb' }}>
                          ₹{Number(acc.monthly_installment || 0).toLocaleString('en-IN')}
                        </td>
                        <td>
                          <div style={{ fontSize: '0.75rem', color: '#16a34a', fontWeight: 600 }}>
                            Paid: ₹{paid.toLocaleString('en-IN')}
                          </div>
                          <div style={{ fontSize: '0.75rem', color: '#dc2626', fontWeight: 700 }}>
                            Due: ₹{outstanding.toLocaleString('en-IN')}
                          </div>
                        </td>
                        <td>
                          <div style={{ fontSize: '0.75rem', color: '#ea580c', fontWeight: 600 }}>
                            {acc.next_due_date || 'N/A'}
                          </div>
                        </td>
                        <td>
                          <span style={{
                            fontSize: '0.72rem',
                            fontWeight: 700,
                            padding: '3px 8px',
                            borderRadius: '4px',
                            background: acc.status === 'Closed' ? '#f1f5f9' : '#dcfce7',
                            color: acc.status === 'Closed' ? '#64748b' : '#16a34a'
                          }}>
                            {acc.status || 'Active'}
                          </span>
                        </td>
                        <td style={{ textAlign: 'right' }}>
                          {outstanding > 0 && (
                            <button
                              onClick={() => handleOpenCollection(acc)}
                              className="btn btn-primary btn-sm"
                              style={{ fontSize: '0.75rem', padding: '4px 8px' }}
                            >
                              <CreditCard size={12} />
                              <span>Collect</span>
                            </button>
                          )}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* New Paper Finance Agreement Modal */}
      <Modal
        isOpen={isPaperModalOpen}
        onClose={() => setIsPaperModalOpen(false)}
        title="Execute Paper Finance Agreement"
        subtitle="Issue collateral-backed vehicle financing and place original registration papers in custody"
        maxWidth="740px"
      >
        <form onSubmit={handleCreatePaperFinance} style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '14px' }}>
            <div className="form-group">
              <label className="form-label">Borrower / Customer *</label>
              <select
                className="form-select"
                value={paperForm.customerId}
                onChange={(e) => {
                  const c = customers.find(item => item.id === e.target.value);
                  setPaperForm({
                    ...paperForm,
                    customerId: e.target.value,
                    customerName: c ? c.name : ''
                  });
                }}
                required
              >
                <option value="">Select Existing Customer</option>
                {customers.map(c => (
                  <option key={c.id} value={c.id}>{c.name} ({c.phone})</option>
                ))}
              </select>
            </div>

            <div className="form-group">
              <label className="form-label">Collateral Vehicle *</label>
              <select
                className="form-select"
                value={paperForm.vehicleId}
                onChange={(e) => {
                  const v = vehicles.find(item => item.id === e.target.value);
                  setPaperForm({
                    ...paperForm,
                    vehicleId: e.target.value,
                    vehicleName: v ? `${v.brand} ${v.model}` : '',
                    registrationNo: v ? (v.registration_no || v.vin?.slice(0, 10)) : ''
                  });
                }}
                required
              >
                <option value="">Select Collateral Vehicle</option>
                {vehicles.map(v => (
                  <option key={v.id} value={v.id}>{v.brand} {v.model} [{v.registration_no || v.vin}]</option>
                ))}
              </select>
            </div>

            <div className="form-group">
              <label className="form-label">Vehicle Registration Number *</label>
              <input
                type="text"
                placeholder="e.g. MH-02-CB-1020"
                className="form-input"
                value={paperForm.registrationNo}
                onChange={(e) => setPaperForm({ ...paperForm, registrationNo: e.target.value.toUpperCase() })}
                required
              />
            </div>

            <div className="form-group">
              <label className="form-label">Principal Amount Given (₹) *</label>
              <input
                type="number"
                className="form-input"
                value={paperForm.amountGiven}
                onChange={(e) => setPaperForm({ ...paperForm, amountGiven: e.target.value })}
                required
              />
            </div>

            <div className="form-group">
              <label className="form-label">Agreed Interest Amount (₹) *</label>
              <input
                type="number"
                className="form-input"
                value={paperForm.interestAmount}
                onChange={(e) => setPaperForm({ ...paperForm, interestAmount: e.target.value })}
                required
              />
            </div>

            <div className="form-group">
              <label className="form-label">Agreement Date</label>
              <input
                type="date"
                className="form-input"
                value={paperForm.agreementDate}
                onChange={(e) => setPaperForm({ ...paperForm, agreementDate: e.target.value })}
                required
              />
            </div>

            <div className="form-group">
              <label className="form-label">Settlement Due Date *</label>
              <input
                type="date"
                className="form-input"
                value={paperForm.dueDate}
                onChange={(e) => setPaperForm({ ...paperForm, dueDate: e.target.value })}
                required
              />
            </div>

            <div className="form-group" style={{ gridColumn: 'span 2' }}>
              <label className="form-label">Physical Documents Held in Custody *</label>
              <input
                type="text"
                className="form-input"
                value={paperForm.documentsHeld}
                onChange={(e) => setPaperForm({ ...paperForm, documentsHeld: e.target.value })}
                required
              />
            </div>

            <div className="form-group" style={{ gridColumn: 'span 2' }}>
              <label className="form-label">Internal Agreement Remarks</label>
              <input
                type="text"
                className="form-input"
                value={paperForm.notes}
                onChange={(e) => setPaperForm({ ...paperForm, notes: e.target.value })}
              />
            </div>
          </div>

          <div style={{
            background: '#f8fafc',
            border: '1px solid #e2e8f0',
            borderRadius: '6px',
            padding: '12px 16px',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            fontSize: '0.85rem'
          }}>
            <span>Total Repayment Payable (Principal + Interest):</span>
            <span style={{ fontWeight: 800, color: '#dc2626', fontSize: '1.05rem' }}>
              ₹{(Number(paperForm.amountGiven || 0) + Number(paperForm.interestAmount || 0)).toLocaleString('en-IN')}
            </span>
          </div>

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px' }}>
            <button type="button" onClick={() => setIsPaperModalOpen(false)} className="flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-white border border-slate-200 text-slate-700 font-bold text-sm shadow-sm hover:bg-slate-50 w-full sm:w-auto transition-all">
              Cancel
            </button>
            <button type="submit" className="flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-blue-600 text-white font-bold text-sm shadow-md hover:bg-blue-700 w-full sm:w-auto transition-all">
              Execute Paper Finance & Hold Papers
            </button>
          </div>
        </form>
      </Modal>

      {/* Collect Installment Modal */}
      {selectedAccountForCollect && (
        <Modal
          isOpen={isCollectModalOpen}
          onClose={() => setIsCollectModalOpen(false)}
          title={`Collect Installment — Account #${selectedAccountForCollect.account_no || selectedAccountForCollect.id}`}
          subtitle={`Borrower: ${selectedAccountForCollect.customer_name} | Vehicle: ${selectedAccountForCollect.vehicle_name}`}
          maxWidth="550px"
        >
          <form onSubmit={handleSubmitCollection} style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
            <div style={{
              background: '#f8fafc',
              border: '1px solid #e2e8f0',
              borderRadius: '8px',
              padding: '12px 16px',
              display: 'grid',
              gridTemplateColumns: '1fr 1fr',
              gap: '8px',
              fontSize: '0.82rem'
            }}>
              <div>Total Payable: <strong>₹{Number(selectedAccountForCollect.total_payable || 0).toLocaleString('en-IN')}</strong></div>
              <div>Current Paid: <strong style={{ color: '#16a34a' }}>₹{Number(selectedAccountForCollect.paid_amount || 0).toLocaleString('en-IN')}</strong></div>
              <div>Current Outstanding: <strong style={{ color: '#dc2626' }}>₹{Number(selectedAccountForCollect.outstanding_amount || 0).toLocaleString('en-IN')}</strong></div>
              <div>Scheduled EMI: <strong>₹{Number(selectedAccountForCollect.monthly_installment || 0).toLocaleString('en-IN')}</strong></div>
            </div>

            <div className="form-group">
              <label className="form-label">Collection Amount (₹ INR) *</label>
              <input
                type="number"
                className="form-input"
                value={collectAmount}
                onChange={(e) => setCollectAmount(e.target.value)}
                required
              />
            </div>

            <div className="form-group">
              <label className="form-label">Payment Mode</label>
              <select
                className="form-select"
                value={collectMode}
                onChange={(e) => setCollectMode(e.target.value)}
              >
                <option value="UPI / Net Banking">UPI / Immediate Net Banking</option>
                <option value="Cheque / DD">Bank Demand Draft / Cheque</option>
                <option value="Debit / Credit Card">POS Debit / Credit Card</option>
                <option value="Cash">Cash at Dealership Cashier</option>
              </select>
            </div>

            <div className="form-group">
              <label className="form-label">Receipt / Transaction Reference Number</label>
              <input
                type="text"
                className="form-input"
                value={collectRef}
                onChange={(e) => setCollectRef(e.target.value)}
                required
              />
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', marginTop: '10px' }}>
              <button type="button" onClick={() => setIsCollectModalOpen(false)} className="flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-white border border-slate-200 text-slate-700 font-bold text-sm shadow-sm hover:bg-slate-50 w-full sm:w-auto transition-all">
                Cancel
              </button>
              <button type="submit" className="flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-blue-600 text-white font-bold text-sm shadow-md hover:bg-blue-700 w-full sm:w-auto transition-all">
                Record Collection & Update Balance
              </button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}
