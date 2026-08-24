import React, { useEffect, useState } from 'react';
import api from '../../services/api';
import { useAuthStore } from '../../store/useAuthStore';
import { ClearanceStatusBadge } from '../../components/ClearanceStatusBadge';
import {
  Search,
  CheckCircle2,
  AlertTriangle,
  Ban,
  Users,
  Clock,
  X
} from 'lucide-react';

export const OfficerClearanceQueue: React.FC = () => {
  const { user } = useAuthStore();
  const [clearances, setClearances] = useState<any[]>([]);
  const [allClearances, setAllClearances] = useState<any[]>([]);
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

  // Resolve Department Name dynamically from user profile or clearance data
  const deptObj = user?.departmentId as any;
  const officerDeptObj = user?.officerProfile?.departmentIds?.[0] as any;
  const fetchedDeptName = (allClearances.find((c) => c.departmentId?.name) as any)?.departmentId?.name;

  const departmentName =
    officerDeptObj?.name ||
    (typeof deptObj === 'object' ? deptObj?.name : undefined) ||
    fetchedDeptName ||
    (user?.role === 'HOD' ? 'Academic Department' : 'Central Clearance Desk');

  useEffect(() => {
    fetchStats();
  }, []);

  useEffect(() => {
    fetchClearances();
  }, [activeTab, search]);

  const fetchStats = async () => {
    try {
      const response = await api.get('/ndc/officer/clearances', { params: { status: '' } });
      setAllClearances(response.data.data || []);
    } catch (err) {
      console.error('Error fetching officer department stats:', err);
    }
  };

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
      await fetchStats();
      await fetchClearances();
    } catch (err: any) {
      setModalError(err.response?.data?.message || 'Failed to update clearance status.');
    } finally {
      setSubmitting(false);
    }
  };

  // Compute live department statistics
  const totalQueue = allClearances.length;
  const pendingCount = allClearances.filter((c) => c.status === 'PENDING').length;
  const dueCount = allClearances.filter((c) => c.status === 'DUE').length;
  const clearedCount = allClearances.filter((c) => c.status === 'CLEARED' || c.status === 'NOT_APPLICABLE').length;
  const onHoldCount = allClearances.filter((c) => c.status === 'ON_HOLD').length;

  return (
    <div className="space-y-6">
      {/* Section Header */}
      <div className="section-head">
        <div>
          <h1 className="page-title">{departmentName} — Clearance Queue</h1>
          <p className="caption-text mt-1">Review student records, verify clearances, and update departmental status</p>
        </div>
      </div>

      {/* 5 Fraunces Display Stat Cards in Single Line */}
      <div className="stat-row-5">
        <div className="stat-card">
          <div className="stat-top">
            <div className="stat-icon" style={{ background: 'var(--cobalt-50)', color: 'var(--cobalt-600)' }}>
              <Users className="w-4 h-4" />
            </div>
          </div>
          <div className="display-lg">{totalQueue}</div>
          <div className="caption-text mt-1">Total queue</div>
        </div>

        <div className="stat-card">
          <div className="stat-top">
            <div className="stat-icon" style={{ background: 'var(--warning-50)', color: 'var(--warning-600)' }}>
              <Clock className="w-4 h-4" />
            </div>
          </div>
          <div className="display-lg">{pendingCount}</div>
          <div className="caption-text mt-1">Pending review</div>
        </div>

        <div className="stat-card">
          <div className="stat-top">
            <div className="stat-icon" style={{ background: 'var(--danger-50)', color: 'var(--danger-600)' }}>
              <AlertTriangle className="w-4 h-4" />
            </div>
          </div>
          <div className="display-lg">{dueCount}</div>
          <div className="caption-text mt-1">Marked due</div>
        </div>

        <div className="stat-card">
          <div className="stat-top">
            <div className="stat-icon" style={{ background: 'var(--success-50)', color: 'var(--success-600)' }}>
              <CheckCircle2 className="w-4 h-4" />
            </div>
          </div>
          <div className="display-lg">{clearedCount}</div>
          <div className="caption-text mt-1">Cleared</div>
        </div>

        <div className="stat-card">
          <div className="stat-top">
            <div className="stat-icon" style={{ background: 'var(--surface-3)', color: 'var(--ink-500)' }}>
              <Ban className="w-4 h-4" />
            </div>
          </div>
          <div className="display-lg">{onHoldCount}</div>
          <div className="caption-text mt-1">On hold</div>
        </div>
      </div>

      {/* Table Container with Pill Filters */}
      <div className="table-wrap">
        <div className="filter-bar">
          {[
            { id: 'PENDING', label: 'Pending', count: pendingCount },
            { id: 'DUE', label: 'Due', count: dueCount },
            { id: 'ON_HOLD', label: 'On Hold', count: onHoldCount },
            { id: 'CLEARED', label: 'Cleared', count: clearedCount },
            { id: 'NOT_APPLICABLE', label: 'Not Applicable', count: 0 }
          ].map((tab) => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`pill-filter ${activeTab === tab.id ? 'active' : ''}`}
            >
              {tab.label}
            </button>
          ))}

          <div className="filter-spacer"></div>

          <div className="relative max-w-xs">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search USN or student name…"
              className="input pl-9 text-xs"
            />
          </div>
        </div>

        {loading ? (
          <div className="p-12 text-center text-slate-500 font-semibold">Loading clearance queue...</div>
        ) : clearances.length === 0 ? (
          <div className="p-12 text-center text-slate-500 font-semibold">
            No student clearance tasks found matching "{activeTab.replace('_', ' ')}".
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table>
              <thead>
                <tr>
                  <th>Student</th>
                  <th>USN</th>
                  <th>Academic Branch</th>
                  <th>Clearance Status</th>
                  <th>Due Details / Remarks</th>
                  <th className="text-right">Action</th>
                </tr>
              </thead>
              <tbody>
                {clearances.map((task) => {
                  const studentName = task.studentId?.fullName || 'Student';
                  const initials = studentName.split(' ').map((n: string) => n[0]).slice(0, 2).join('').toUpperCase();
                  const isDue = task.status === 'DUE';
                  return (
                    <tr key={task._id} className={isDue ? 'due-row-accent' : ''}>
                      <td>
                        <div className="name-cell">
                          <div className="avatar-sm">{initials}</div>
                          <span className="cell-primary">{studentName}</span>
                        </div>
                      </td>
                      <td className="mono-text font-bold text-blue-700">{task.studentId?.usn}</td>
                      <td>{task.studentId?.departmentId?.name || task.studentId?.batch || 'N/A'}</td>
                      <td>
                        <ClearanceStatusBadge status={task.status} />
                      </td>
                      <td className="max-w-xs">
                        {task.status === 'DUE' && (
                          <div>
                            <span className="font-bold text-rose-700 block">{task.dueDetails || 'Pending Dues'}</span>
                            {task.dueAmount > 0 && <span className="mono-text font-bold text-rose-800">₹{task.dueAmount.toLocaleString()}</span>}
                          </div>
                        )}
                        {task.status === 'ON_HOLD' && <span className="text-amber-700 font-medium">{task.remarks || 'On hold'}</span>}
                        {task.status === 'CLEARED' && <span className="text-emerald-700 font-medium">{task.remarks || 'No dues'}</span>}
                        {task.status === 'PENDING' && <span className="caption-text">Awaiting review</span>}
                      </td>
                      <td className="text-right">
                        <button
                          onClick={() => handleOpenReviewModal(task)}
                          className="btn btn-secondary btn-compact"
                        >
                          Review
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Review Clearance Modal */}
      {selectedTask && (
        <>
          <div className="drawer-scrim" onClick={() => setSelectedTask(null)} />
          <div className="modal open">
            <div className="modal-header">
              <h3 className="h2-title">Process Clearance Status</h3>
              <button onClick={() => setSelectedTask(null)} className="btn-icon">
                <X className="w-4 h-4" />
              </button>
            </div>

            {modalError && (
              <div className="px-5 pt-3">
                <div className="p-3 bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold rounded-xl">
                  {modalError}
                </div>
              </div>
            )}

            <form onSubmit={handleProcessClearance}>
              <div className="modal-body space-y-4">
                <div>
                  <label className="field-label">Clearance Action *</label>
                  <div className="grid grid-cols-2 gap-2 text-xs font-bold">
                    <button
                      type="button"
                      onClick={() => setActionStatus('CLEARED')}
                      className={`p-3 rounded-xl border transition-all ${
                        actionStatus === 'CLEARED'
                          ? 'bg-emerald-600 text-white border-emerald-600'
                          : 'bg-slate-50 border-slate-200 text-slate-700'
                      }`}
                    >
                      Clear Student
                    </button>

                    <button
                      type="button"
                      onClick={() => setActionStatus('DUE')}
                      className={`p-3 rounded-xl border transition-all ${
                        actionStatus === 'DUE'
                          ? 'bg-rose-600 text-white border-rose-600'
                          : 'bg-slate-50 border-slate-200 text-slate-700'
                      }`}
                    >
                      Mark Due
                    </button>

                    <button
                      type="button"
                      onClick={() => setActionStatus('ON_HOLD')}
                      className={`p-3 rounded-xl border transition-all ${
                        actionStatus === 'ON_HOLD'
                          ? 'bg-amber-600 text-white border-amber-600'
                          : 'bg-slate-50 border-slate-200 text-slate-700'
                      }`}
                    >
                      On Hold
                    </button>

                    <button
                      type="button"
                      onClick={() => setActionStatus('NOT_APPLICABLE')}
                      className={`p-3 rounded-xl border transition-all ${
                        actionStatus === 'NOT_APPLICABLE'
                          ? 'bg-slate-700 text-white border-slate-700'
                          : 'bg-slate-50 border-slate-200 text-slate-700'
                      }`}
                    >
                      Not Applicable
                    </button>
                  </div>
                </div>

                {actionStatus === 'DUE' && (
                  <>
                    <div>
                      <label className="field-label">Due Reason / Details *</label>
                      <textarea
                        value={dueDetails}
                        onChange={(e) => setDueDetails(e.target.value)}
                        placeholder="Specify reason for pending due (e.g. 2 unreturned reference books)..."
                        required
                        rows={3}
                        className="input"
                      />
                    </div>

                    <div>
                      <label className="field-label">Due Amount (₹)</label>
                      <input
                        type="number"
                        min="0"
                        step="1"
                        value={dueAmount}
                        onChange={(e) => setDueAmount(e.target.value)}
                        placeholder="0"
                        className="input mono-text font-bold"
                      />
                    </div>
                  </>
                )}

                <div>
                  <label className="field-label">General Remarks</label>
                  <input
                    type="text"
                    value={remarks}
                    onChange={(e) => setRemarks(e.target.value)}
                    placeholder="Optional remarks..."
                    className="input"
                  />
                </div>
              </div>

              <div className="modal-footer">
                <button type="button" onClick={() => setSelectedTask(null)} className="btn btn-secondary">
                  Cancel
                </button>
                <button type="submit" disabled={submitting} className="btn btn-primary">
                  {submitting ? 'Saving...' : 'Save Decision'}
                </button>
              </div>
            </form>
          </div>
        </>
      )}
    </div>
  );
};
