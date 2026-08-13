import React, { useEffect, useState } from 'react';
import api from '../../services/api';
import { ClearanceStatusBadge } from '../../components/ClearanceStatusBadge';
import { Search, Filter, CheckCircle2, XCircle, AlertTriangle, Ban, User, BookOpen, Building } from 'lucide-react';

export const OfficerClearanceQueue: React.FC = () => {
  const [clearances, setClearances] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('PENDING');
  const [search, setSearch] = useState('');
  const [selectedTask, setSelectedTask] = useState<any>(null);

  // Review Modal State
  const [actionStatus, setActionStatus] = useState<'CLEARED' | 'DUE' | 'ON_HOLD' | 'NOT_APPLICABLE'>('CLEARED');
  const [remarks, setRemarks] = useState('');
  const [dueAmount, setDueAmount] = useState('0');
  const [dueDetails, setDueDetails] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [modalError, setModalError] = useState('');

  useEffect(() => {
    fetchClearances();
  }, [activeTab, search]);

  const fetchClearances = async () => {
    try {
      const response = await api.get('/ndc/officer/clearances', {
        params: { status: activeTab, search }
      });
      setClearances(response.data.data);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const handleOpenReviewModal = (task: any) => {
    setSelectedTask(task);
    setActionStatus(task.status === 'PENDING' ? 'CLEARED' : task.status);
    setRemarks(task.remarks || '');
    setDueAmount(task.dueAmount ? String(task.dueAmount) : '0');
    setDueDetails(task.dueDetails || '');
    setModalError('');
  };

  const handleProcessClearance = async (e: React.FormEvent) => {
    e.preventDefault();
    setModalError('');

    if (actionStatus === 'DUE' && (!dueDetails || dueDetails.trim() === '')) {
      setModalError('Due details explaining the reason for pending dues are mandatory.');
      return;
    }

    if (actionStatus === 'ON_HOLD' && (!remarks || remarks.trim() === '')) {
      setModalError('Remarks explaining the hold reason are mandatory.');
      return;
    }

    setSubmitting(true);
    try {
      await api.put(`/ndc/clearance/${selectedTask._id}`, {
        status: actionStatus,
        remarks,
        dueAmount: actionStatus === 'DUE' ? parseFloat(dueAmount) : 0,
        dueDetails: actionStatus === 'DUE' ? dueDetails : ''
      });

      setSelectedTask(null);
      await fetchClearances();
    } catch (err: any) {
      setModalError(err.response?.data?.message || 'Failed to update clearance status.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-extrabold text-slate-900">Department Clearance Queue</h2>
          <p className="text-xs text-slate-500">Review student records and update clearance status</p>
        </div>

        {/* Filter Tabs */}
        <div className="flex items-center gap-1 bg-slate-200/80 p-1 rounded-xl text-xs font-semibold">
          {['PENDING', 'DUE', 'ON_HOLD', 'CLEARED', 'NOT_APPLICABLE'].map((status) => (
            <button
              key={status}
              onClick={() => setActiveTab(status)}
              className={`px-3 py-1.5 rounded-lg transition-all ${
                activeTab === status ? 'bg-white text-slate-900 shadow-sm font-bold' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {status.replace('_', ' ')}
            </button>
          ))}
        </div>
      </div>

      {/* Search Input */}
      <div className="relative max-w-md">
        <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5" />
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search by student USN, name, or request number..."
          className="w-full pl-10 pr-4 py-2.5 bg-white border border-slate-200 rounded-xl text-xs font-medium text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600"
        />
      </div>

      {/* Clearance Table */}
      {loading ? (
        <div className="p-8 text-center text-slate-500 font-semibold">Loading clearance tasks...</div>
      ) : clearances.length === 0 ? (
        <div className="bg-white rounded-2xl p-12 border border-slate-200 text-center shadow-sm">
          <p className="text-sm font-bold text-slate-600">No clearance requests found for tab [{activeTab}].</p>
        </div>
      ) : (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 font-bold uppercase tracking-wider">
                <tr>
                  <th className="p-4">Student Info</th>
                  <th className="p-4">USN</th>
                  <th className="p-4">Department</th>
                  <th className="p-4">Request Ref</th>
                  <th className="p-4">Status</th>
                  <th className="p-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {clearances.map((task) => (
                  <tr key={task._id} className="hover:bg-slate-50/80 transition-colors">
                    <td className="p-4 font-bold text-slate-900">
                      <div>{task.studentId?.fullName}</div>
                      <div className="text-[10px] text-slate-400 font-normal">{task.studentId?.email}</div>
                    </td>
                    <td className="p-4 font-mono font-bold text-blue-700">{task.studentId?.usn}</td>
                    <td className="p-4 font-medium text-slate-700">{task.departmentId?.name}</td>
                    <td className="p-4 font-mono text-slate-500">{task.ndcRequestId?.requestNumber}</td>
                    <td className="p-4">
                      <ClearanceStatusBadge status={task.status} />
                    </td>
                    <td className="p-4 text-right">
                      <button
                        onClick={() => handleOpenReviewModal(task)}
                        className="px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white font-semibold text-xs rounded-lg transition-colors shadow-xs"
                      >
                        Review Clearance
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Review Modal */}
      {selectedTask && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 shadow-2xl space-y-5 border border-slate-200">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h3 className="text-base font-bold text-slate-900">Review Student Clearance</h3>
              <button onClick={() => setSelectedTask(null)} className="text-slate-400 hover:text-slate-700 text-xl font-bold">
                ×
              </button>
            </div>

            {/* Student Details Summary Box */}
            <div className="bg-slate-50 p-4 rounded-xl border border-slate-200 text-xs space-y-1.5">
              <div className="flex justify-between">
                <span className="text-slate-500 font-semibold">Student Name:</span>
                <span className="font-bold text-slate-900">{selectedTask.studentId?.fullName}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500 font-semibold">USN:</span>
                <span className="font-mono font-bold text-blue-600">{selectedTask.studentId?.usn}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500 font-semibold">Department:</span>
                <span className="font-semibold text-slate-700">{selectedTask.departmentId?.name}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500 font-semibold">Academic Batch:</span>
                <span className="font-semibold text-slate-700">{selectedTask.studentId?.batch}</span>
              </div>
            </div>

            {modalError && (
              <div className="p-3 bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold rounded-lg">
                {modalError}
              </div>
            )}

            <form onSubmit={handleProcessClearance} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-2">
                  Clearance Action
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setActionStatus('CLEARED')}
                    className={`p-2.5 rounded-xl border text-xs font-bold flex items-center justify-center gap-1.5 transition-all ${
                      actionStatus === 'CLEARED' ? 'bg-emerald-600 text-white border-emerald-600 shadow-sm' : 'bg-slate-50 text-slate-700 border-slate-200'
                    }`}
                  >
                    <CheckCircle2 className="w-4 h-4" /> Clear Student
                  </button>

                  <button
                    type="button"
                    onClick={() => setActionStatus('DUE')}
                    className={`p-2.5 rounded-xl border text-xs font-bold flex items-center justify-center gap-1.5 transition-all ${
                      actionStatus === 'DUE' ? 'bg-rose-600 text-white border-rose-600 shadow-sm' : 'bg-slate-50 text-slate-700 border-slate-200'
                    }`}
                  >
                    <XCircle className="w-4 h-4" /> Mark Due
                  </button>

                  <button
                    type="button"
                    onClick={() => setActionStatus('ON_HOLD')}
                    className={`p-2.5 rounded-xl border text-xs font-bold flex items-center justify-center gap-1.5 transition-all ${
                      actionStatus === 'ON_HOLD' ? 'bg-indigo-600 text-white border-indigo-600 shadow-sm' : 'bg-slate-50 text-slate-700 border-slate-200'
                    }`}
                  >
                    <AlertTriangle className="w-4 h-4" /> Put On Hold
                  </button>

                  <button
                    type="button"
                    onClick={() => setActionStatus('NOT_APPLICABLE')}
                    className={`p-2.5 rounded-xl border text-xs font-bold flex items-center justify-center gap-1.5 transition-all ${
                      actionStatus === 'NOT_APPLICABLE' ? 'bg-slate-700 text-white border-slate-700 shadow-sm' : 'bg-slate-50 text-slate-700 border-slate-200'
                    }`}
                  >
                    <Ban className="w-4 h-4" /> Not Applicable
                  </button>
                </div>
              </div>

              {actionStatus === 'DUE' && (
                <div className="space-y-3 p-3.5 bg-rose-50 rounded-xl border border-rose-200">
                  <div>
                    <label className="block text-xs font-bold text-rose-900 mb-1">Due Details / Reason *</label>
                    <input
                      type="text"
                      value={dueDetails}
                      onChange={(e) => setDueDetails(e.target.value)}
                      placeholder="e.g. Unreturned Library book: Data Communications (ID: 44102)"
                      required
                      className="w-full px-3 py-2 bg-white border border-rose-300 rounded-lg text-xs font-medium text-slate-900"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-rose-900 mb-1">Due Amount (₹)</label>
                    <input
                      type="number"
                      value={dueAmount}
                      onChange={(e) => setDueAmount(e.target.value)}
                      placeholder="0"
                      min="0"
                      className="w-full px-3 py-2 bg-white border border-rose-300 rounded-lg text-xs font-medium text-slate-900"
                    />
                  </div>
                </div>
              )}

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Official Remarks {actionStatus === 'ON_HOLD' ? '*' : '(Optional)'}
                </label>
                <textarea
                  value={remarks}
                  onChange={(e) => setRemarks(e.target.value)}
                  placeholder="Enter remarks or clearance notes..."
                  rows={2}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg text-xs font-medium text-slate-900"
                />
              </div>

              <div className="flex gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setSelectedTask(null)}
                  className="flex-1 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold text-xs rounded-xl"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="flex-1 py-2.5 bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs rounded-xl shadow-md disabled:opacity-50"
                >
                  {submitting ? 'Saving...' : 'Submit Decision'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
