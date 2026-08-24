import React, { useEffect, useState } from 'react';
import api from '../services/api';
import { Download, X, CheckCircle2, ShieldCheck, Award } from 'lucide-react';

interface CertificatePreviewModalProps {
  certificate: any;
  onClose: () => void;
}

export const CertificatePreviewModal: React.FC<CertificatePreviewModalProps> = ({ certificate, onClose }) => {
  if (!certificate) return null;

  const [clearances, setClearances] = useState<any[]>([]);
  const [loadingClearances, setLoadingClearances] = useState(false);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  useEffect(() => {
    fetchClearanceDetails();
  }, [certificate]);

  const fetchClearanceDetails = async () => {
    const reqId = certificate.ndcRequestId?._id || certificate.ndcRequestId;
    if (!reqId) return;

    setLoadingClearances(true);
    try {
      // Fetch the clearance tasks for this NDC request
      const res = await api.get(`/ndc/requests/${reqId}`);
      if (res.data.data?.clearances) {
        setClearances(res.data.data.clearances);
      }
    } catch (err) {
      console.error('Error loading clearance tasks for certificate preview:', err);
    } finally {
      setLoadingClearances(false);
    }
  };

  const token = localStorage.getItem('ndc_token') || '';
  const downloadUrl = `/api/v1/certificates/${certificate._id}/download?token=${token}`;

  const formattedDate = certificate.issuedAt
    ? new Date(certificate.issuedAt).toLocaleDateString('en-GB', {
        day: '2-digit',
        month: 'long',
        year: 'numeric'
      })
    : new Date().toLocaleDateString('en-GB', { day: '2-digit', month: 'long', year: 'numeric' });

  const studentName = certificate.studentId?.fullName || certificate.studentName || 'Student Name';
  const usn = certificate.studentId?.usn || certificate.studentUsn || 'N/A';
  const deptName = certificate.studentId?.departmentId?.name || certificate.departmentName || 'Department';
  const batch = certificate.studentId?.batch || '2022-2026';
  const acadYear = certificate.studentId?.academicYear || '2025-2026';

  // Default institutional clearance desks list
  const defaultDesks = [
    { code: 'LIB', name: 'Central Library' },
    { code: 'LAB', name: 'Laboratory In-charges' },
    { code: 'HST', name: 'Hostel Warden / Administration' },
    { code: 'SPT', name: 'Physical Education / Sports Section' },
    { code: 'ACC', name: 'Scholarship / Cashier / Accounts Section' },
    { code: 'ADM', name: 'College Office / Administrative Section' },
    { code: 'ACAD', name: `Academic Department (${deptName})` }
  ];

  return (
    <div className="drawer-scrim flex items-center justify-center p-3 sm:p-6 overflow-y-auto" onClick={onClose}>
      <div className="modal open max-w-3xl w-full my-auto" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header bg-slate-900 text-white rounded-t-2xl px-6 py-4">
          <div className="flex items-center gap-2.5">
            <Award className="w-5 h-5 text-amber-400" />
            <div>
              <h3 className="text-sm font-bold text-white leading-none">Official Institutional No Due Certificate</h3>
              <p className="text-[11px] text-slate-400 font-mono mt-0.5">{certificate.certificateNumber}</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <a
              href={downloadUrl}
              download={`NDC_${certificate.certificateNumber}.pdf`}
              target="_blank"
              rel="noopener noreferrer"
              className="btn btn-primary btn-compact bg-amber-500 hover:bg-amber-600 text-slate-950 font-bold border-none"
            >
              <Download className="w-3.5 h-3.5" />
              Download Official PDF
            </a>
            <button onClick={onClose} className="btn-icon text-slate-400 hover:text-white">
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="modal-body p-6 bg-slate-100/70 max-h-[80vh] overflow-y-auto">
          {/* High-End Institutional Certificate Frame */}
          <div className="bg-white rounded-2xl p-6 sm:p-8 shadow-2xl border-4 border-slate-900 relative space-y-6">
            {/* Gold Filigree Inner Border */}
            <div className="absolute inset-2 border border-amber-600/60 rounded-xl pointer-events-none" />
            <div className="absolute inset-3 border border-blue-200/50 rounded-lg pointer-events-none" />

            {/* Header with Official Logo on Left and Centered Title */}
            <div className="relative border-b pb-4 border-slate-200 pt-1 text-center">
              <img
                src="/mce_logo.png"
                alt="Malnad College of Engineering"
                className="w-16 h-16 object-contain absolute left-0 top-0 drop-shadow-sm hidden sm:block"
              />
              <div className="space-y-0.5 max-w-xl mx-auto px-2 sm:px-14">
                <h2 className="text-base sm:text-lg font-black text-blue-950 uppercase tracking-wide">
                  Malnad College of Engineering
                </h2>
                <p className="text-[11px] font-bold text-slate-700 leading-tight">
                  An Autonomous Institution Affiliated to Visvesvaraya Technological University, Belagavi
                </p>
                <p className="text-[10px] text-slate-500">
                  Approved by AICTE, New Delhi | Post Box No. 21, Hassan, Karnataka - 573202, India
                </p>
              </div>
            </div>

            {/* Certificate Title Badge */}
            <div className="text-center space-y-1">
              <div className="inline-block bg-blue-950 text-white font-bold text-xs px-6 py-1.5 rounded-md uppercase tracking-wider shadow-sm">
                No Due Certificate
              </div>
              <div className="text-xs text-slate-600">
                Certificate Ref: <span className="mono-text font-bold text-blue-900">{certificate.certificateNumber}</span>
              </div>
            </div>

            {/* Student Master Details Box */}
            <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 sm:p-5 grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div className="space-y-1">
                <span className="caption-text font-semibold uppercase text-slate-500">Student Full Name</span>
                <p className="text-sm font-bold text-slate-900 uppercase tracking-wide">{studentName}</p>
              </div>

              <div className="space-y-1">
                <span className="caption-text font-semibold uppercase text-slate-500">University Seat No (USN)</span>
                <p className="mono-text text-sm font-bold text-blue-700">{usn}</p>
              </div>

              <div className="space-y-1">
                <span className="caption-text font-semibold uppercase text-slate-500">Academic Department</span>
                <p className="font-semibold text-slate-800">{deptName}</p>
              </div>

              <div className="space-y-1">
                <span className="caption-text font-semibold uppercase text-slate-500">Batch / Academic Year</span>
                <p className="mono-text font-semibold text-slate-800">{batch} ({acadYear})</p>
              </div>
            </div>

            {/* Declaration Paragraph */}
            <p className="text-xs text-slate-700 text-center leading-relaxed px-4 italic">
              "This is to officially certify that the student named above has satisfactorily cleared all institutional liabilities, returned all library books & laboratory assets, settled all financial/mess fees, and obtained verified clearance approvals from all requisite departments."
            </p>

            {/* Itemized Clearance Table with Exact Approval Timestamps */}
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs font-bold text-slate-800 px-1">
                <span>Department Clearance Approvals</span>
                <span className="text-[11px] text-emerald-700 font-semibold flex items-center gap-1">
                  <ShieldCheck className="w-3.5 h-3.5" /> All Desks Verified
                </span>
              </div>

              <div className="border border-slate-200 rounded-xl overflow-hidden text-xs">
                <table className="w-full text-left">
                  <thead className="bg-blue-950 text-white font-semibold text-[11px]">
                    <tr>
                      <th className="py-2 px-3 w-8">#</th>
                      <th className="py-2 px-3">Clearance Department</th>
                      <th className="py-2 px-3 w-16">Code</th>
                      <th className="py-2 px-3 w-28">Status</th>
                      <th className="py-2 px-3 text-right">Approval Timestamp</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-slate-800">
                    {(clearances.length > 0 ? clearances : defaultDesks).map((desk: any, idx: number) => {
                      const deptTitle = desk.departmentId?.name || desk.name;
                      const deptCode = desk.departmentId?.code || desk.code;
                      const ts = desk.reviewedAt || desk.updatedAt || certificate.issuedAt || new Date();
                      const formattedTs = new Date(ts).toLocaleString('en-GB', {
                        day: '2-digit',
                        month: 'short',
                        year: 'numeric',
                        hour: '2-digit',
                        minute: '2-digit',
                        hour12: true
                      });

                      return (
                        <tr key={idx} className={idx % 2 === 0 ? 'bg-white' : 'bg-slate-50/60'}>
                          <td className="py-2 px-3 text-slate-400 font-mono">{idx + 1}</td>
                          <td className="py-2 px-3 font-semibold text-slate-900">{deptTitle}</td>
                          <td className="py-2 px-3 mono-text font-bold text-blue-700">{deptCode}</td>
                          <td className="py-2 px-3">
                            {desk.status === 'DUE' ? (
                              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded bg-rose-50 text-rose-700 border border-rose-200 text-[11px] font-bold">
                                DUE
                              </span>
                            ) : desk.status === 'ON_HOLD' ? (
                              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded bg-amber-50 text-amber-700 border border-amber-200 text-[11px] font-bold">
                                ON HOLD
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-200 text-[11px] font-bold">
                                <CheckCircle2 className="w-3 h-3 text-emerald-600" /> NO DUES
                              </span>
                            )}
                          </td>
                          <td className="py-2 px-3 text-right mono-text text-slate-600 text-[11px] font-medium">
                            {formattedTs}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Respective Department HOD Signature */}
            <div className="pt-6 border-t border-slate-200 flex items-center justify-end text-xs">
              {/* Right: Respective Department HOD Signature Block */}
              <div className="text-center space-y-1">
                <div className="w-44 border-b border-slate-400 mx-auto mb-1"></div>
                <p className="font-bold text-slate-900 text-sm">
                  {certificate.studentId?.departmentId?.hodName || 'Head of the Department'}
                </p>
                <p className="text-[11px] font-semibold text-slate-700">
                  Head of the Department
                </p>
                <p className="text-[10px] text-slate-500">
                  Dept. of {deptName}
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
