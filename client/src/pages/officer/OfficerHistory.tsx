import React, { useEffect, useState } from 'react';
import api from '../../services/api';
import { ClearanceStatusBadge } from '../../components/ClearanceStatusBadge';

export const OfficerHistory: React.FC = () => {
  const [history, setHistory] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchHistory();
  }, []);

  const fetchHistory = async () => {
    try {
      const response = await api.get('/ndc/officer/clearances');
      setHistory(response.data.data);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return <div className="p-8 text-center text-slate-500 font-semibold">Loading department clearance history...</div>;
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-extrabold text-slate-900">Department Clearance History</h2>
        <p className="text-xs text-slate-500">Complete audit log of clearances reviewed by your department</p>
      </div>

      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 font-bold uppercase tracking-wider">
              <tr>
                <th className="p-4">Student</th>
                <th className="p-4">USN</th>
                <th className="p-4">Department</th>
                <th className="p-4">Status</th>
                <th className="p-4">Remarks</th>
                <th className="p-4">Reviewed Date</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {history.map((c) => (
                <tr key={c._id} className="hover:bg-slate-50/80 transition-colors">
                  <td className="p-4 font-bold text-slate-900">{c.studentId?.fullName}</td>
                  <td className="p-4 font-mono font-bold text-blue-700">{c.studentId?.usn}</td>
                  <td className="p-4 font-medium text-slate-700">{c.departmentId?.name}</td>
                  <td className="p-4">
                    <ClearanceStatusBadge status={c.status} />
                  </td>
                  <td className="p-4 text-slate-600">
                    {c.remarks || c.dueDetails || 'No remarks recorded.'}
                    {c.dueAmount > 0 && <span className="font-bold text-rose-600 block">Due: ₹{c.dueAmount}</span>}
                  </td>
                  <td className="p-4 text-slate-500 font-medium">
                    {c.reviewedAt ? new Date(c.reviewedAt).toLocaleString() : 'N/A'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
