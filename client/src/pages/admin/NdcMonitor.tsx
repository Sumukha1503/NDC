import React, { useEffect, useState } from 'react';
import api from '../../services/api';
import { ClearanceStatusBadge } from '../../components/ClearanceStatusBadge';
import { useAuthStore } from '../../store/useAuthStore';
import { Search, ShieldAlert, Eye, CheckCircle2, XCircle, RefreshCw } from 'lucide-react';

export const NdcMonitor: React.FC = () => {
  const [requests, setRequests] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [selectedRequest, setSelectedRequest] = useState<any>(null);
  const [clearances, setClearances] = useState<any[]>([]);
  const [loadingClearances, setLoadingClearances] = useState(false);

  // Super Admin Override State
  const [overrideTask, setOverrideTask] = useState<any>(null);
  const [overrideStatus, setOverrideStatus] = useState<'CLEARED' | 'DUE' | 'NOT_APPLICABLE'>('CLEARED');
  const [overrideReason, setOverrideReason] = useState('');
  const [overrideSubmitting, setOverrideSubmitting] = useState(false);
  const [overrideError, setOverrideError] = useState('');

  const currentUser = useAuthStore((state) => state.user);

  useEffect(() => {
    fetchRequests();
  }, [search, statusFilter]);

  const fetchRequests = async () => {
    try {
      const res = await api.get('/ndc/requests', {
        params: { search, status: statusFilter }
      });
      setRequests(res.data.data);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const handleOpenDetailModal = async (reqItem: any) => {
    setSelectedRequest(reqItem);
    setLoadingClearances(true);
    try {
      const res = await api.get(`/ndc/student-status/${reqItem.studentId._id || reqItem.studentId}`);
      setClearances(res.data.clearances);
    } catch (err) {
      console.error(err);
    } finally {
      setLoadingClearances(false);
    }
  };

  const handleOpenOverrideModal = (task: any) => {
    setOverrideTask(task);
    setOverrideStatus('CLEARED');
    setOverrideReason('');
    setOverrideError('');
  };

  const handleExecuteOverride = async (e: React.FormEvent) => {
    e.preventDefault();
    setOverrideError('');

    if (!overrideReason || overrideReason.trim() === '') {
      setOverrideError('Super Admin override reason is mandatory.');
      return;
    }

    setOverrideSubmitting(true);
    try {
      await api.put(`/ndc/clearance/${overrideTask._id}/override`, {
        newStatus: overrideStatus,
        overrideReason
      });

      setOverrideTask(null);
      if (selectedRequest) {
        handleOpenDetailModal(selectedRequest);
      }
      await fetchRequests();
    } catch (err: any) {
      setOverrideError(err.response?.data?.message || 'Override failed.');
    } finally {
      setOverrideSubmitting(false);
    }
  };

  const handleRegenerateCertificateByStudent = async (studentId: string) => {
    try {
      const res = await api.post(`/certificates/student/${studentId}/regenerate`);
      alert(res.data.message || 'Certificate regenerated successfully.');
    } catch (err: any) {
      alert(err.response?.data?.message || 'Failed to regenerate certificate.');
    }
  };

  const handleApproveAllAndIssue = async (reqId: string) => {
    try {
      await api.put(`/ndc/requests/${reqId}/approve-all`, {
        reason: 'Instant Approval by System Administrator'
      });
      setSelectedRequest(null);
      await fetchRequests();
    } catch (err: any) {
      alert(err.response?.data?.message || 'Approval failed.');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-extrabold text-slate-900">NDC Request Monitor</h2>
          <p className="text-xs text-slate-500">Global clearance workflow monitoring and administrative overrides</p>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by request number, student USN, or name..."
            className="w-full pl-10 pr-4 py-2 bg-white border border-slate-200 rounded-xl text-xs font-medium text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600"
          />
        </div>

        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="px-3 py-2 bg-white border border-slate-200 rounded-xl text-xs font-semibold text-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-600"
        >
          <option value="">All Statuses</option>
          <option value="IN_PROGRESS">In Progress</option>
          <option value="APPROVED">Approved</option>
          <option value="BLOCKED">Blocked (Dues Pending)</option>
        </select>
      </div>

      {loading ? (
        <div className="p-8 text-center text-slate-500 font-semibold">Loading NDC requests...</div>
      ) : requests.length === 0 ? (
        <div className="bg-white rounded-2xl p-12 border border-slate-200 text-center shadow-sm">
          <p className="text-sm font-bold text-slate-600">No NDC requests found.</p>
        </div>
      ) : (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 font-bold uppercase tracking-wider">
                <tr>
                  <th className="p-4">Request Ref</th>
                  <th className="p-4">USN</th>
                  <th className="p-4">Student Name</th>
                  <th className="p-4">Department</th>
                  <th className="p-4">Submitted Date</th>
                  <th className="p-4">Overall Status</th>
                  <th className="p-4 text-right">Details</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {requests.map((reqItem) => (
                  <tr key={reqItem._id} className="hover:bg-slate-50/80 transition-colors">
                    <td className="p-4 font-mono font-bold text-blue-700">{reqItem.requestNumber}</td>
                    <td className="p-4 font-mono font-bold text-slate-900">{reqItem.studentId?.usn}</td>
                    <td className="p-4 font-bold text-slate-900">{reqItem.studentId?.fullName}</td>
                    <td className="p-4 text-slate-600">{reqItem.studentId?.departmentId?.name || 'N/A'}</td>
                    <td className="p-4 text-slate-500">{new Date(reqItem.submittedAt).toLocaleDateString()}</td>
                    <td className="p-4">
                      <ClearanceStatusBadge status={reqItem.status} />
                    </td>
                    <td className="p-4 text-right">
                      <button
                        onClick={() => handleOpenDetailModal(reqItem)}
                        className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-800 font-semibold rounded-lg text-xs transition-colors"
                      >
                        <Eye className="w-3.5 h-3.5 inline mr-1" />
                        View Tasks
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Detail Breakdown Modal */}
      {selectedRequest && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-2xl max-w-2xl w-full p-6 shadow-2xl space-y-4 border border-slate-200 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div>
                <h3 className="text-base font-bold text-slate-900">NDC Request Clearance Tasks</h3>
                <p className="text-xs text-slate-500 font-mono">Ref: {selectedRequest.requestNumber}</p>
              </div>
              <div className="flex items-center gap-2">
                {selectedRequest.status === 'APPROVED' && (currentUser?.role === 'SUPER_ADMIN' || currentUser?.role === 'ADMIN') && (
                  <button
                    onClick={() => handleRegenerateCertificateByStudent(selectedRequest.studentId?._id || selectedRequest.studentId)}
                    className="px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs rounded-xl shadow-sm transition-colors flex items-center gap-1.5"
                  >
                    <RefreshCw className="w-4 h-4" />
                    Regenerate PDF
                  </button>
                )}
                {selectedRequest.status !== 'APPROVED' && (currentUser?.role === 'SUPER_ADMIN' || currentUser?.role === 'ADMIN') && (
                  <button
                    onClick={() => handleApproveAllAndIssue(selectedRequest._id)}
                    className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs rounded-xl shadow-sm transition-colors flex items-center gap-1.5"
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    Approve & Issue Certificate
                  </button>
                )}
                <button onClick={() => setSelectedRequest(null)} className="text-slate-400 hover:text-slate-700 text-xl font-bold ml-2">
                  ×
                </button>
              </div>
            </div>

            {loadingClearances ? (
              <div className="p-6 text-center text-slate-500 font-semibold">Fetching clearance tasks...</div>
            ) : (
              <div className="space-y-3">
                {clearances.map((c) => (
                  <div key={c._id} className="p-4 rounded-xl border border-slate-200 bg-slate-50 flex items-center justify-between">
                    <div>
                      <h4 className="text-xs font-bold text-slate-900">{c.departmentId?.name}</h4>
                      {c.remarks && <p className="text-[11px] text-slate-600 mt-0.5"><span className="font-semibold">Remarks:</span> {c.remarks}</p>}
                      {c.dueAmount > 0 && <p className="text-[11px] font-bold text-rose-600 mt-0.5">Due: ₹{c.dueAmount} ({c.dueDetails})</p>}
                    </div>

                    <div className="flex items-center gap-3">
                      <ClearanceStatusBadge status={c.status} size="sm" />
                      {currentUser?.role === 'SUPER_ADMIN' && (
                        <button
                          onClick={() => handleOpenOverrideModal(c)}
                          className="px-2.5 py-1 bg-amber-500 hover:bg-amber-600 text-slate-950 font-extrabold text-[10px] rounded-lg shadow-xs transition-colors flex items-center gap-1"
                        >
                          <ShieldAlert className="w-3 h-3" />
                          Override
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Super Admin Override Modal */}
      {overrideTask && (
        <div className="fixed inset-0 bg-slate-900/70 backdrop-blur-xs flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl space-y-4 border border-slate-200">
            <div className="flex items-center gap-2 text-amber-600">
              <ShieldAlert className="w-6 h-6" />
              <h3 className="text-base font-bold text-slate-900">Super Admin Clearance Override</h3>
            </div>

            {overrideError && (
              <div className="p-3 bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold rounded-lg">
                {overrideError}
              </div>
            )}

            <form onSubmit={handleExecuteOverride} className="space-y-4 text-xs">
              <div>
                <label className="block font-bold text-slate-700 mb-1">Target Status *</label>
                <select
                  value={overrideStatus}
                  onChange={(e: any) => setOverrideStatus(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg font-bold text-slate-900"
                >
                  <option value="CLEARED">CLEARED (Force Clear)</option>
                  <option value="NOT_APPLICABLE">NOT APPLICABLE (Exempt)</option>
                  <option value="DUE">MARK DUE</option>
                </select>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Mandatory Override Reason *</label>
                <textarea
                  value={overrideReason}
                  onChange={(e) => setOverrideReason(e.target.value)}
                  placeholder="Provide explicit justification for this administrative override..."
                  rows={3}
                  required
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg font-medium text-slate-900"
                />
              </div>

              <div className="flex gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setOverrideTask(null)}
                  className="flex-1 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold rounded-xl"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={overrideSubmitting}
                  className="flex-1 py-2.5 bg-amber-500 hover:bg-amber-600 text-slate-950 font-extrabold rounded-xl shadow-md disabled:opacity-50"
                >
                  {overrideSubmitting ? 'Processing...' : 'Confirm Override'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
