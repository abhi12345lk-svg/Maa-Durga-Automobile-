import React, { useState } from 'react';
import { 
  UserCheck, 
  Plus, 
  Search, 
  Mail, 
  Phone, 
  Trash2, 
  Edit2,
  ShieldCheck
} from 'lucide-react';
import { canManageStaff, canDeleteRecord } from '../utils/permissions';

export default function Staff({ 
  staff = [], 
  onAddStaff, 
  onEditStaff, 
  onDeleteStaff,
  currentUser
}) {
  const [search, setSearch] = useState('');
  const [deptFilter, setDeptFilter] = useState('All');

  const departments = ['All', ...new Set(staff.map(s => s.department).filter(Boolean))];

  const filtered = staff.filter(s => {
    const matchSearch = 
      `${s.name} ${s.role} ${s.department} ${s.email}`
        .toLowerCase()
        .includes(search.toLowerCase());
    const matchDept = deptFilter === 'All' || s.department === deptFilter;
    return matchSearch && matchDept;
  });

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
      {/* Control Bar */}
      <div className="bg-white p-4 md:p-6 rounded-xl md:rounded-2xl shadow-sm border border-slate-200 w-full overflow-hidden" style={{ padding: '16px 20px' }}>
        <div style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: '12px'
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap', flex: 1, minWidth: 0 }}>
            <div style={{ position: 'relative', flex: '1 1 200px', minWidth: '150px' }}>
              <Search size={15} color="#94a3b8" style={{ position: 'absolute', left: '10px', top: '50%', transform: 'translateY(-50%)' }} />
              <input
                type="text"
                placeholder="Search staff by name, role..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="form-input"
                style={{ paddingLeft: '32px', height: '36px', fontSize: '0.85rem' }}
              />
            </div>

            <select
              value={deptFilter}
              onChange={(e) => setDeptFilter(e.target.value)}
              className="form-select"
              style={{ flex: '1 1 150px', minWidth: '130px', height: '36px', fontSize: '0.85rem' }}
            >
              {departments.map(d => (
                <option key={d} value={d}>{d === 'All' ? 'All Departments' : d}</option>
              ))}
            </select>
          </div>

          {canManageStaff(currentUser?.role) && (
            <button onClick={onAddStaff} className="flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-blue-600 text-white font-bold text-sm shadow-md hover:bg-blue-700 w-full sm:w-auto transition-all cursor-pointer" style={{ height: '36px', fontSize: '0.85rem', flexShrink: 0 }}>
              <Plus size={15} />
              <span>Add Staff Member</span>
            </button>
          )}
        </div>
      </div>

      {/* SECTION BANNER: Staff & Operations Team */}
      <div className="flex items-center justify-between px-4 py-3 bg-blue-50/70 dark:bg-blue-950/40 border border-blue-200/70 dark:border-blue-900/40 rounded-xl shadow-2xs">
        <div className="flex items-center gap-2.5">
          <span className="w-2.5 h-2.5 rounded-full bg-[#2563eb]"></span>
          <h2 className="text-[0.82rem] font-bold text-blue-950 dark:text-blue-200 uppercase tracking-wider">
            Dealership Staff &amp; Team Directory
          </h2>
          <span className="text-xs font-semibold px-2 py-0.5 rounded-md bg-blue-100/80 dark:bg-blue-900/60 text-blue-800 dark:text-blue-300">
            {filtered.length} Members
          </span>
        </div>
        <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
          Roles, Performance &amp; Commission Tracking
        </div>
      </div>

      {/* Staff Cards Grid */}
      <div className="responsive-card-grid">
        {filtered.map((member) => (
          <div 
            key={member.id}
            className="settings-card panel-card p-6 rounded-2xl shadow-xs hover:shadow-md transition-all border w-full overflow-hidden flex flex-col"
          >
            {/* Header: Avatar & Name */}
            <div style={{ display: 'flex', alignItems: 'center', gap: '14px', marginBottom: '14px' }}>
              <img
                src={member.avatar || 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?auto=format&fit=crop&w=150&q=80'}
                alt={member.name}
                className="w-12 h-12 rounded-full object-cover border border-slate-200 dark:border-slate-700"
              />
              <div>
                <h3 className="text-base font-bold text-slate-900 dark:text-white">
                  {member.name}
                </h3>
                <div className="text-xs font-semibold text-blue-600 dark:text-blue-400 mt-0.5">
                  {member.role}
                </div>
              </div>
            </div>

            {/* Department Pill */}
            <div style={{ marginBottom: '14px' }}>
              <span className="text-xs font-semibold text-slate-700 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 px-2.5 py-1 rounded-md border border-slate-200 dark:border-slate-700">
                {member.department}
              </span>
            </div>

            {/* Performance */}
            {member.revenueGenerated > 0 && (
              <div className="bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/80 rounded-lg p-2.5 mb-3.5 grid grid-cols-2 gap-2">
                <div>
                  <div className="text-[0.68rem] text-slate-500 dark:text-slate-400 uppercase font-bold tracking-wider">
                    Deals Closed
                  </div>
                  <div className="text-xl font-black text-slate-900 dark:text-white num-tabular mt-0.5">
                    {member.salesClosed}
                  </div>
                </div>
                <div>
                  <div className="text-[0.68rem] text-slate-500 dark:text-slate-400 uppercase font-bold tracking-wider">
                    Revenue
                  </div>
                  <div className="text-xl font-black text-emerald-600 dark:text-emerald-400 num-tabular mt-0.5">
                    ₹{(member.revenueGenerated / 100000).toFixed(1)}L
                  </div>
                </div>
              </div>
            )}

            {/* Contact */}
            <div className="flex flex-col gap-1.5 text-xs text-slate-600 dark:text-slate-300 mb-3.5">
              <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                <Mail size={13} className="text-slate-400 dark:text-slate-500" />
                <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                  {member.email}
                </span>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                <Phone size={13} className="text-slate-400 dark:text-slate-500" />
                <span className="font-semibold">{member.phone}</span>
              </div>
            </div>

            {/* Action buttons */}
            <div style={{
              marginTop: 'auto',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'flex-end',
              gap: '6px',
              paddingTop: '10px',
              borderTop: '1px solid #f1f5f9'
            }}>
              {canManageStaff(currentUser?.role) && (
                <button 
                  onClick={() => onEditStaff(member)} 
                  className="btn btn-secondary btn-icon"
                  style={{ width: '28px', height: '28px' }}
                  title="Edit Staff Permissions"
                >
                  <Edit2 size={12} />
                </button>
              )}
              {canDeleteRecord(currentUser?.role) && (
                <button 
                  onClick={() => onDeleteStaff(member.id)} 
                  className="btn btn-danger btn-icon"
                  style={{ width: '28px', height: '28px' }}
                  title="Remove Staff (Admin Only)"
                >
                  <Trash2 size={12} />
                </button>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
