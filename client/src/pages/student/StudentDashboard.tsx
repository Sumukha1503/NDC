import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api from '../../services/api';
import { ProgressRing } from '../../components/ProgressRing';
import { ClearanceStatusBadge } from '../../components/ClearanceStatusBadge';
import { FileCheck2, Award, ArrowRight, User, BookOpen, Building, CheckCircle2, AlertCircle } from 'lucide-react';

export const StudentDashboard: React.FC = () => {
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchStatus();
  }, []);

  const fetchStatus = async () => {
    try {
      const response = await api.get('/ndc/student-status');
      setData(response.data);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return <div className="p-8 text-center text-slate-500 font-semibold">Loading student dashboard...</div>;
  }

  const { student, ndcRequest, clearances, progress, hasActiveRequest } = data || {};

  return (
    <div className="space-y-6">
      {/* Student Welcome Banner */}
      <div className="bg-gradient-to-r from-blue-900 via-blue-800 to-indigo-900 rounded-2xl p-6 text-white shadow-xl flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
        <div className="space-y-2">
          <span className="px-3 py-1 bg-blue-700/60 text-blue-200 rounded-full text-xs font-bold uppercase tracking-wider">
            Student Portal
          </span>
          <h2 className="text-2xl font-extrabold">{student?.fullName}</h2>
          <div className="flex flex-wrap items-center gap-4 text-xs text-blue-200">
            <span className="flex items-center gap-1 font-mono"><BookOpen className="w-3.5 h-3.5" /> USN: {student?.usn}</span>
            <span className="flex items-center gap-1"><Building className="w-3.5 h-3.5" /> {student?.departmentId?.name || 'Department'}</span>
            <span className="bg-blue-800/80 px-2.5 py-0.5 rounded font-semibold">{student?.batch}</span>
          </div>
        </div>

        {hasActiveRequest && ndcRequest?.status === 'APPROVED' && ndcRequest?.certificateId && (
          <a
            href={`/api/v1/certificates/${ndcRequest.certificateId._id || ndcRequest.certificateId}/download?token=${localStorage.getItem('ndc_token') || ''}`}
            download={`NDC_${ndcRequest.certificateId?.certificateNumber || 'Certificate'}.pdf`}
            target="_blank"
            rel="noopener noreferrer"
            className="px-5 py-3 bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold rounded-xl text-xs sm:text-sm shadow-lg transition-all flex items-center gap-2"
          >
            <Award className="w-5 h-5" />
            Download PDF Certificate
          </a>
        )}
      </div>

      {/* NDC Request Overview Card */}
      {!hasActiveRequest ? (
        <div className="bg-white rounded-2xl p-8 border border-slate-200 text-center shadow-sm space-y-4">
          <div className="w-16 h-16 bg-blue-50 text-blue-600 rounded-full flex items-center justify-center mx-auto">
            <FileCheck2 className="w-8 h-8" />
          </div>
          <h3 className="text-xl font-bold text-slate-900">Apply for No Due Certificate</h3>
          <p className="text-sm text-slate-500 max-w-lg mx-auto">
            You currently have no active No Due Certificate requests. Click below to initiate your clearance workflow across all college departments.
          </p>
          <Link
            to="/student/no-due"
            className="inline-flex items-center gap-2 px-6 py-3 bg-blue-600 hover:bg-blue-700 text-white font-semibold text-sm rounded-xl shadow-md transition-all"
          >
            Start Application Now
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Status & Progress Summary */}
          <div className="bg-white rounded-2xl p-6 border border-slate-200 shadow-sm space-y-6 flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between mb-4">
                <span className="text-xs font-bold text-slate-400 uppercase tracking-wider">Active NDC Request</span>
                <ClearanceStatusBadge status={ndcRequest.status} size="lg" />
              </div>

              <div className="space-y-2 text-xs">
                <div className="flex justify-between py-1 border-b border-slate-100">
                  <span className="text-slate-500">Request Number</span>
                  <span className="font-mono font-bold text-slate-900">{ndcRequest.requestNumber}</span>
                </div>
                <div className="flex justify-between py-1 border-b border-slate-100">
                  <span className="text-slate-500">Submitted On</span>
                  <span className="font-semibold text-slate-700">{new Date(ndcRequest.submittedAt).toLocaleDateString()}</span>
                </div>
                {ndcRequest.certificateId && (
                  <div className="flex justify-between py-1 border-b border-slate-100">
                    <span className="text-slate-500">Certificate No</span>
                    <span className="font-mono font-bold text-emerald-600">{ndcRequest.certificateId.certificateNumber}</span>
                  </div>
                )}
              </div>
            </div>

            <div className="text-center pt-4 border-t border-slate-100 flex flex-col items-center">
              <ProgressRing percentage={progress.percentage} size={130} strokeWidth={11} />
              <p className="text-xs font-semibold text-slate-500 mt-3">
                {progress.cleared} of {progress.total} Departments Cleared
              </p>
            </div>

            <Link
              to="/student/no-due"
              className="w-full py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-800 font-semibold text-xs rounded-xl text-center transition-colors block"
            >
              View Full Clearance Details →
            </Link>
          </div>

          {/* Quick Clearance Department Breakdown List */}
          <div className="lg:col-span-2 bg-white rounded-2xl p-6 border border-slate-200 shadow-sm space-y-4">
            <h3 className="text-base font-bold text-slate-900 flex items-center justify-between">
              <span>Departmental Clearances</span>
              <span className="text-xs text-slate-400 font-normal">Real-time status updates</span>
            </h3>

            <div className="space-y-3 custom-scrollbar max-h-96 overflow-y-auto pr-1">
              {clearances?.map((task: any) => (
                <div key={task._id} className="p-4 rounded-xl border border-slate-100 bg-slate-50 flex items-center justify-between">
                  <div>
                    <h4 className="text-sm font-bold text-slate-900">{task.departmentId?.name}</h4>
                    <p className="text-xs text-slate-500">{task.departmentId?.description || 'Departmental clearance requirement'}</p>
                    {task.status === 'DUE' && (
                      <div className="mt-2 p-2 bg-rose-100/80 rounded-lg text-xs text-rose-800 font-medium space-y-0.5">
                        <p><span className="font-bold">Due Amount:</span> ₹{task.dueAmount}</p>
                        <p><span className="font-bold">Reason:</span> {task.dueDetails}</p>
                      </div>
                    )}
                  </div>
                  <ClearanceStatusBadge status={task.status} />
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
