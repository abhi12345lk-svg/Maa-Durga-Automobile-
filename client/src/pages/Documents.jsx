import React, { useState, useEffect } from 'react';
import { 
  FileText, Upload, Trash2, Download, Eye, Search, Filter,
  RefreshCw, FolderOpen, History, X, User, Shield, FileCheck
} from 'lucide-react';
import { api } from '../api';

export default function Documents({ customers = [], vehicles = [], sales = [] }) {
  const [documents, setDocuments] = useState([]);
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [filterType, setFilterType] = useState('');

  // History state
  const [historyModalOpen, setHistoryModalOpen] = useState(false);
  const [historyEntity, setHistoryEntity] = useState(null);
  const [historyRecords, setHistoryRecords] = useState([]);
  const [loadingHistory, setLoadingHistory] = useState(false);

  // Upload state
  const [isUploading, setIsUploading] = useState(false);
  const [uploadData, setUploadData] = useState({
    entity_type: 'CUSTOMER',
    entity_id: '',
    title: '',
    doc_type: 'CUSTOMER_KYC',
    file: null
  });

  const loadDocuments = async () => {
    try {
      setLoading(true);
      const res = await api.getDocuments({ search: searchQuery, docType: filterType });
      setDocuments(res.documents || []);
      setStats(res.stats || null);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDocuments();
  }, [searchQuery, filterType]);

  const handleUpload = async (e) => {
    e.preventDefault();
    if (!uploadData.file) return alert('Please select a file');

    try {
      setIsUploading(true);
      const formData = new FormData();
      formData.append('entity_type', uploadData.entity_type);
      formData.append('entity_id', uploadData.entity_id);
      formData.append('title', uploadData.title);
      formData.append('doc_type', uploadData.doc_type);
      formData.append('file', uploadData.file);

      await api.uploadDocument(formData);
      setUploadData({ ...uploadData, title: '', file: null });
      alert('Document uploaded successfully');
      loadDocuments();
    } catch (err) {
      alert(err.message);
    } finally {
      setIsUploading(false);
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm('Delete this document permanently?')) return;
    try {
      await api.deleteDocument(id);
      loadDocuments();
    } catch (err) {
      alert(err.message);
    }
  };

  const resolveEntityName = (type, id) => {
    if (type === 'CUSTOMER') {
      const c = customers.find(x => x.id === id);
      return c ? c.name : id;
    }
    if (type === 'VEHICLE') {
      const v = vehicles.find(x => x.id === id);
      return v ? `${v.brand} ${v.model}` : id;
    }
    if (type === 'SALE') {
      const s = sales.find(x => x.id === id);
      return s ? `Sale #${s.invoiceNo || s.invoice_number}` : id;
    }
    return id;
  };

  const handleOpenHistory = async (entityType, entityId) => {
    try {
      setHistoryEntity({ type: entityType, id: entityId, name: resolveEntityName(entityType, entityId) });
      setLoadingHistory(true);
      setHistoryModalOpen(true);
      const records = await api.getDocumentHistory(entityType, entityId);
      setHistoryRecords(records || []);
    } catch (err) {
      alert('Failed to load entity document history: ' + err.message);
    } finally {
      setLoadingHistory(false);
    }
  };

  return (
    <div className="p-4 md:p-6 lg:p-8 max-w-[1600px] mx-auto flex flex-col gap-6 animate-fade-in">
      
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-6 rounded-2xl shadow-sm border border-slate-200">
        <div>
          <h1 className="text-2xl font-black text-slate-800 tracking-tight mb-1">Document Vault</h1>
          <p className="text-sm font-medium text-slate-500">Secure storage for KYC, Vehicle Docs, and Invoices</p>
        </div>
      </div>

      {/* Stats Row */}
      {stats && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="bg-white p-6 rounded-2xl shadow-sm border border-slate-200 flex items-center gap-5">
            <div className="w-14 h-14 rounded-2xl bg-blue-50 flex items-center justify-center text-blue-600">
              <FileText size={28} />
            </div>
            <div>
              <p className="text-sm font-bold text-slate-500 uppercase tracking-wider">Total Documents</p>
              <h3 className="text-2xl font-black text-slate-800 mt-1">{stats.totalDocuments || 0}</h3>
            </div>
          </div>
          <div className="bg-white p-6 rounded-2xl shadow-sm border border-slate-200 flex items-center gap-5">
            <div className="w-14 h-14 rounded-2xl bg-emerald-50 flex items-center justify-center text-emerald-600">
              <FolderOpen size={28} />
            </div>
            <div>
              <p className="text-sm font-bold text-slate-500 uppercase tracking-wider">Storage Used</p>
              <h3 className="text-2xl font-black text-slate-800 mt-1">{stats.totalSizeMB || 0} MB</h3>
            </div>
          </div>
        </div>
      )}

      {/* Main Grid Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        
        {/* Upload Form (Left Column) */}
        <div className="lg:col-span-4 bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden sticky top-24">
          <div className="p-5 border-b border-slate-100 bg-slate-50/50">
            <h3 className="text-base font-bold text-slate-800 flex items-center gap-2">
              <Upload size={18} className="text-indigo-600" />
              Upload New Document
            </h3>
          </div>
          <form onSubmit={handleUpload} className="p-5 flex flex-col gap-4">
            <div>
              <label className="block text-xs font-bold text-slate-600 uppercase tracking-wide mb-2">Link to Entity Type</label>
              <select 
                className="w-full px-4 py-2.5 rounded-xl border border-slate-200 bg-slate-50 text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 focus:bg-white transition-all"
                value={uploadData.entity_type}
                onChange={e => setUploadData({...uploadData, entity_type: e.target.value, entity_id: ''})}
              >
                <option value="CUSTOMER">Customer</option>
                <option value="VEHICLE">Vehicle</option>
                <option value="SALE">Sale / Invoice</option>
                <option value="GENERAL">General / Other</option>
              </select>
            </div>

            {uploadData.entity_type !== 'GENERAL' && (
              <div>
                <label className="block text-xs font-bold text-slate-600 uppercase tracking-wide mb-2">Select Entity</label>
                <select 
                  className="w-full px-4 py-2.5 rounded-xl border border-slate-200 bg-slate-50 text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 focus:bg-white transition-all"
                  value={uploadData.entity_id}
                  onChange={e => setUploadData({...uploadData, entity_id: e.target.value})}
                  required
                >
                  <option value="">-- Select --</option>
                  {uploadData.entity_type === 'CUSTOMER' && customers.map(c => (
                    <option key={c.id} value={c.id}>{c.name} - {c.phone}</option>
                  ))}
                  {uploadData.entity_type === 'VEHICLE' && vehicles.map(v => (
                    <option key={v.id} value={v.id}>{v.brand} {v.model} ({v.vin || v.registrationNumber})</option>
                  ))}
                  {uploadData.entity_type === 'SALE' && sales.map(s => (
                    <option key={s.id} value={s.id}>{s.invoiceNo || s.invoice_number || s.id} - {s.customerName}</option>
                  ))}
                </select>
              </div>
            )}

            <div>
              <label className="block text-xs font-bold text-slate-600 uppercase tracking-wide mb-2">Document Type</label>
              <select 
                className="w-full px-4 py-2.5 rounded-xl border border-slate-200 bg-slate-50 text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 focus:bg-white transition-all"
                value={uploadData.doc_type}
                onChange={e => setUploadData({...uploadData, doc_type: e.target.value})}
              >
                <option value="CUSTOMER_KYC">Customer KYC (Aadhar / PAN)</option>
                <option value="DRIVING_LICENSE">Driving License</option>
                <option value="ADDRESS_PROOF">Address Proof</option>
                <option value="VEHICLE_DOCS">Vehicle Documents (RC/Permit)</option>
                <option value="INSURANCE">Insurance Policy</option>
                <option value="REGISTRATION">RC / Registration Certificate</option>
                <option value="AGREEMENT">Sales Agreement / Contract</option>
                <option value="OTHER">Other Supporting Document</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-600 uppercase tracking-wide mb-2">Document Title</label>
              <input
                type="text"
                className="w-full px-4 py-2.5 rounded-xl border border-slate-200 bg-slate-50 text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 focus:bg-white transition-all"
                placeholder="e.g. John Doe Aadhar Card"
                value={uploadData.title}
                onChange={e => setUploadData({...uploadData, title: e.target.value})}
                required
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-600 uppercase tracking-wide mb-2">Upload File</label>
              <div className="relative">
                <input
                  type="file"
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 text-sm font-medium file:mr-4 file:py-1.5 file:px-4 file:rounded-lg file:border-0 file:text-sm file:font-semibold file:bg-indigo-50 file:text-indigo-600 hover:file:bg-indigo-100 transition-all cursor-pointer"
                  onChange={e => setUploadData({...uploadData, file: e.target.files[0]})}
                  required
                />
              </div>
            </div>

            <button 
              type="submit" 
              className="mt-2 w-full flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-indigo-600 text-white font-bold text-sm shadow-md hover:bg-indigo-700 hover:shadow-lg hover:-translate-y-0.5 transition-all disabled:opacity-70 disabled:cursor-not-allowed"
              disabled={isUploading}
            >
              {isUploading ? (
                <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
              ) : (
                <Upload size={18} />
              )}
              <span>{isUploading ? 'Uploading securely...' : 'Upload Document'}</span>
            </button>
          </form>
        </div>

        {/* Document List (Right Column) */}
        <div className="lg:col-span-8 bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden flex flex-col min-h-[500px]">
          {/* List Controls */}
          <div className="p-4 border-b border-slate-100 bg-slate-50/50 flex flex-col sm:flex-row gap-3">
            <div className="relative flex-1 group">
              <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 group-focus-within:text-indigo-500 transition-colors" />
              <input 
                type="text" 
                placeholder="Search documents by title..." 
                value={searchQuery}
                onChange={e => setSearchQuery(e.target.value)}
                className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 bg-white text-sm font-medium text-slate-700 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-all"
              />
            </div>
            
            <div className="flex items-center gap-2">
              <div className="relative flex-1 sm:flex-none sm:w-48">
                <Filter size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                <select 
                  className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 bg-white text-sm font-semibold text-slate-700 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 appearance-none transition-all"
                  value={filterType}
                  onChange={e => setFilterType(e.target.value)}
                >
                  <option value="">All Types</option>
                  <option value="CUSTOMER_KYC">KYC</option>
                  <option value="DRIVING_LICENSE">License</option>
                  <option value="ADDRESS_PROOF">Address</option>
                  <option value="VEHICLE_DOCS">Vehicle Docs</option>
                  <option value="INSURANCE">Insurance</option>
                  <option value="REGISTRATION">RC</option>
                  <option value="AGREEMENT">Agreements</option>
                </select>
              </div>
              <button 
                onClick={loadDocuments} 
                className="p-2.5 rounded-xl border border-slate-200 bg-white text-slate-500 hover:text-indigo-600 hover:bg-indigo-50 transition-colors"
                title="Refresh"
              >
                <RefreshCw size={18} />
              </button>
            </div>
          </div>

          {/* Table Area */}
          <div className="flex-1 overflow-x-auto">
            {loading ? (
              <div className="flex justify-center items-center h-48">
                <div className="w-8 h-8 border-4 border-indigo-200 border-t-indigo-600 rounded-full animate-spin"></div>
              </div>
            ) : documents.length === 0 ? (
              <div className="flex flex-col items-center justify-center h-64 text-center px-4">
                <div className="w-16 h-16 bg-slate-100 rounded-full flex items-center justify-center text-slate-400 mb-4">
                  <FileText size={32} />
                </div>
                <h3 className="text-base font-bold text-slate-700">No documents found</h3>
                <p className="text-sm font-medium text-slate-500 mt-1 max-w-sm">
                  We couldn't find any documents matching your criteria. Try uploading a new one.
                </p>
              </div>
            ) : (
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-slate-50/50 border-b border-slate-200">
                    <th className="px-5 py-3.5 text-xs font-bold text-slate-500 uppercase tracking-wider">Document Info</th>
                    <th className="px-5 py-3.5 text-xs font-bold text-slate-500 uppercase tracking-wider">Linked To</th>
                    <th className="px-5 py-3.5 text-xs font-bold text-slate-500 uppercase tracking-wider">Size</th>
                    <th className="px-5 py-3.5 text-xs font-bold text-slate-500 uppercase tracking-wider">Date</th>
                    <th className="px-5 py-3.5 text-xs font-bold text-slate-500 uppercase tracking-wider text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {documents.map(d => (
                    <tr key={d.id} className="hover:bg-slate-50/80 transition-colors">
                      <td className="px-5 py-4 whitespace-nowrap">
                        <div className="flex items-start gap-3">
                          <div className="mt-0.5 text-indigo-500 bg-indigo-50 p-2 rounded-lg">
                            <FileText size={18} />
                          </div>
                          <div>
                            <div className="text-sm font-bold text-slate-800">{d.title}</div>
                            <div className="text-[0.7rem] font-bold text-indigo-600 bg-indigo-50 inline-block px-2 py-0.5 rounded mt-1">
                              {d.doc_type}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="px-5 py-4 whitespace-nowrap">
                        <div className="flex flex-col">
                          <span className="text-[0.65rem] font-bold text-slate-400 uppercase tracking-wider">{d.entity_type}</span>
                          <span className="text-sm font-semibold text-slate-700 mt-0.5 truncate max-w-[180px]">
                            {resolveEntityName(d.entity_type, d.entity_id)}
                          </span>
                        </div>
                      </td>
                      <td className="px-5 py-4 whitespace-nowrap text-sm font-semibold text-slate-600">
                        {d.file_size_kb} KB
                      </td>
                      <td className="px-5 py-4 whitespace-nowrap text-sm font-semibold text-slate-600">
                        {new Date(d.created_at).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' })}
                      </td>
                      <td className="px-5 py-4 whitespace-nowrap text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          <button 
                            onClick={() => handleOpenHistory(d.entity_type, d.entity_id)} 
                            className="p-1.5 rounded-lg text-slate-400 hover:text-indigo-600 hover:bg-indigo-50 transition-colors"
                            title="View History"
                          >
                            <History size={16} />
                          </button>
                          <a 
                            href={api.getDocumentPreviewUrl(d.id)} 
                            target="_blank" 
                            rel="noreferrer" 
                            className="p-1.5 rounded-lg text-slate-400 hover:text-blue-600 hover:bg-blue-50 transition-colors"
                            title="Preview"
                          >
                            <Eye size={16} />
                          </a>
                          <a 
                            href={api.getDocumentDownloadUrl(d.id)} 
                            className="p-1.5 rounded-lg text-slate-400 hover:text-emerald-600 hover:bg-emerald-50 transition-colors"
                            title="Download"
                          >
                            <Download size={16} />
                          </a>
                          <button 
                            onClick={() => handleDelete(d.id)} 
                            className="p-1.5 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 transition-colors ml-1"
                            title="Delete"
                          >
                            <Trash2 size={16} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>
      </div>

      {/* History Modal */}
      {historyModalOpen && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-fade-in">
          <div className="w-full max-w-3xl max-h-[85vh] bg-white rounded-2xl shadow-2xl flex flex-col overflow-hidden animate-slide-up">
            {/* Modal Header */}
            <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between bg-slate-50/50">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-indigo-100 text-indigo-600 flex items-center justify-center">
                  <History size={20} />
                </div>
                <div>
                  <h3 className="text-base font-bold text-slate-800">Document Audit History</h3>
                  <p className="text-xs font-semibold text-slate-500 mt-0.5">
                    {historyEntity?.type}: <span className="text-slate-700">{historyEntity?.name}</span>
                  </p>
                </div>
              </div>
              <button 
                onClick={() => setHistoryModalOpen(false)} 
                className="p-2 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-200 transition-colors"
              >
                <X size={20} />
              </button>
            </div>

            {/* Modal Body */}
            <div className="p-6 overflow-y-auto flex-1 bg-slate-50">
              {loadingHistory ? (
                <div className="flex justify-center items-center h-32">
                  <div className="w-8 h-8 border-4 border-indigo-200 border-t-indigo-600 rounded-full animate-spin"></div>
                </div>
              ) : historyRecords.length === 0 ? (
                <div className="flex flex-col items-center justify-center h-48 text-center bg-white rounded-xl border border-slate-200 border-dashed">
                  <FileText size={32} className="text-slate-300 mb-3" />
                  <p className="text-sm font-bold text-slate-500">No document history found.</p>
                </div>
              ) : (
                <div className="flex flex-col gap-3">
                  {historyRecords.map((item, idx) => (
                    <div 
                      key={item.id || idx}
                      className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-sm hover:shadow transition-shadow"
                    >
                      <div className="flex items-start gap-4">
                        <div className="w-10 h-10 rounded-lg bg-indigo-50 text-indigo-600 flex items-center justify-center shrink-0">
                          <FileCheck size={18} />
                        </div>
                        <div>
                          <div className="text-sm font-bold text-slate-800">{item.title}</div>
                          <div className="flex flex-wrap items-center gap-2 mt-1.5 text-xs">
                            <span className="px-2 py-0.5 rounded-md bg-slate-100 font-bold text-slate-600">
                              {item.doc_type}
                            </span>
                            <span className="text-slate-400">•</span>
                            <span className="font-semibold text-slate-500">{item.file_size_kb} KB</span>
                            <span className="text-slate-400">•</span>
                            <span className="font-semibold text-slate-500">
                              {new Date(item.created_at).toLocaleString()}
                            </span>
                          </div>
                          {item.uploader_name && (
                            <div className="text-[0.7rem] font-semibold text-slate-400 mt-1.5 flex items-center gap-1">
                              <User size={12} /> Uploaded by: {item.uploader_name}
                            </div>
                          )}
                        </div>
                      </div>

                      <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">
                        <a 
                          href={api.getDocumentPreviewUrl(item.id)} 
                          target="_blank" 
                          rel="noreferrer" 
                          className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border border-slate-200 text-xs font-bold text-slate-600 hover:text-blue-600 hover:bg-blue-50 hover:border-blue-200 transition-colors"
                        >
                          <Eye size={14} /> Preview
                        </a>
                        <a 
                          href={api.getDocumentDownloadUrl(item.id)} 
                          className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-indigo-600 text-white text-xs font-bold hover:bg-indigo-700 shadow-sm transition-colors"
                        >
                          <Download size={14} /> Download
                        </a>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Modal Footer */}
            <div className="px-6 py-4 border-t border-slate-100 bg-white flex justify-end">
              <button 
                onClick={() => setHistoryModalOpen(false)} 
                className="px-5 py-2.5 rounded-xl bg-slate-100 text-slate-700 text-sm font-bold hover:bg-slate-200 transition-colors"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
