import React, { useEffect, useState } from 'react';
import api from '../services/api';
import { Download, X, ShieldCheck, CheckCircle2, Award } from 'lucide-react';

interface CertificatePreviewModalProps {
  certificate: any;
  onClose: () => void;
}

export const CertificatePreviewModal: React.FC<CertificatePreviewModalProps> = ({ certificate, onClose }) => {
  if (!certificate) return null;

  const [settings, setSettings] = useState<any>(null);

  useEffect(() => {
    fetchSettings();

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  const fetchSettings = async () => {
    try {
      const res = await api.get('/settings');
      if (res.data.data) {
        setSettings(res.data.data);
      }
    } catch (err) {
      console.error(err);
    }
  };

  const token = localStorage.getItem('ndc_token') || '';
  const downloadUrl = `/api/v1/certificates/${certificate._id}/download?token=${token}`;

  const formattedDate = certificate.issuedAt
    ? new Date(certificate.issuedAt).toLocaleDateString('en-US', {
        year: 'numeric',
        month: 'long',
        day: 'numeric'
      })
    : new Date().toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' });

  const studentName = certificate.studentId?.fullName || certificate.studentName || 'Student Name';
  const usn = certificate.studentId?.usn || certificate.studentUsn || 'N/A';
  const deptName = certificate.studentId?.departmentId?.name || certificate.departmentName || 'Department';
  const batch = certificate.studentId?.batch || '2022-2026';
  const acadYear = certificate.studentId?.academicYear || '2025-2026';
  const signatoryName = settings?.signatoryName || 'Dean & Administrative Officer';
  const signatoryDesignation = settings?.signatoryDesignation || 'Dean & Administrative Officer';

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 backdrop-blur-md p-4 overflow-y-auto"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="bg-white rounded-3xl shadow-2xl max-w-3xl w-full border border-slate-200 overflow-hidden animate-in fade-in zoom-in duration-200 my-8"
      >
        {/* Modal Header */}
        <div className="bg-slate-900 px-6 py-4 flex items-center justify-between text-white border-b border-slate-800">
          <div className="flex items-center gap-2.5">
            <Award className="w-5 h-5 text-emerald-400" />
            <h3 className="font-extrabold text-sm sm:text-base tracking-wide">Official Institutional Certificate</h3>
          </div>
          <div className="flex items-center gap-3">
            <a
              href={downloadUrl}
              download={`NDC_${certificate.certificateNumber}.pdf`}
              target="_blank"
              rel="noopener noreferrer"
              className="px-4 py-2 bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold rounded-xl text-xs transition-colors shadow-md flex items-center gap-1.5"
            >
              <Download className="w-3.5 h-3.5" />
              Download PDF
            </a>
            <button
              onClick={onClose}
              className="px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-200 hover:text-white font-bold rounded-xl text-xs transition-colors flex items-center gap-1.5 border border-slate-700"
              title="Close Certificate Preview"
            >
              <X className="w-4 h-4" />
              Close
            </button>
          </div>
        </div>

        {/* Certificate Rendering Area */}
        <div className="p-8 bg-slate-50 overflow-x-auto flex justify-center">
          <div className="bg-white w-[680px] p-10 border-8 border-double border-blue-900 rounded-lg shadow-xl relative text-slate-800 font-serif">
            {/* Watermark Emblem */}
            <div className="absolute inset-0 flex items-center justify-center opacity-5 pointer-events-none">
              <ShieldCheck className="w-96 h-96 text-blue-900" />
            </div>

            {/* Certificate Outer Border Frame */}
            <div className="border border-blue-400 p-8 rounded-lg relative bg-white">
              {/* Header */}
              <div className="text-center space-y-1 pb-4 border-b border-slate-200">
                <h1 className="text-2xl font-black text-blue-950 tracking-wider font-sans uppercase">
                  MALNAD COLLEGE OF ENGINEERING
                </h1>
                <p className="text-[11px] font-sans font-medium text-slate-600">
                  Autonomous Institution Affiliated to VTU, Belagavi | Hassan, Karnataka - 573202
                </p>
              </div>

              {/* Certificate Title Badge */}
              <div className="text-center my-5 space-y-2">
                <span className="inline-block px-5 py-1 bg-emerald-50 text-emerald-700 border border-emerald-400 rounded-full font-sans text-xs font-extrabold uppercase tracking-widest">
                  NO DUE CERTIFICATE
                </span>
                <div className="font-mono text-xs text-slate-700 pt-1">
                  Certificate No: <span className="text-blue-950 font-bold">{certificate.certificateNumber}</span>
                </div>
              </div>

              {/* Declaration Statement Opening */}
              <div className="text-center my-5 space-y-3 leading-relaxed">
                <p className="text-xs font-sans text-slate-500 italic">This is to certify that</p>
                <div className="inline-block relative">
                  <h2 className="text-2xl font-black font-sans text-slate-950 uppercase tracking-wide px-2">
                    {studentName}
                  </h2>
                  <div className="h-0.5 bg-blue-600 w-full mt-0.5"></div>
                </div>

                {/* Metadata Box */}
                <div className="bg-slate-50/90 p-4 rounded-2xl border border-slate-200 font-sans text-xs max-w-lg mx-auto grid grid-cols-2 gap-y-3 gap-x-6 text-left shadow-xs">
                  <div>
                    <span className="font-bold text-slate-500 block text-[9px] uppercase tracking-wider">UNIVERSITY SEAT NO (USN)</span>
                    <span className="font-mono font-bold text-slate-950 text-sm">{usn}</span>
                  </div>
                  <div>
                    <span className="font-bold text-slate-500 block text-[9px] uppercase tracking-wider">DEPARTMENT</span>
                    <span className="font-bold text-slate-950 text-xs">{deptName}</span>
                  </div>
                  <div>
                    <span className="font-bold text-slate-500 block text-[9px] uppercase tracking-wider">ACADEMIC BATCH</span>
                    <span className="font-bold text-slate-950 text-xs">{batch} ({acadYear})</span>
                  </div>
                  <div>
                    <span className="font-bold text-slate-500 block text-[9px] uppercase tracking-wider">DATE OF ISSUE</span>
                    <span className="font-bold text-slate-950 text-xs">{formattedDate}</span>
                  </div>
                </div>

                <p className="text-xs font-sans text-slate-600 leading-relaxed max-w-lg mx-auto pt-2">
                  has cleared all outstanding financial dues, library books, laboratory equipment, hostel fees, and departmental obligations with the institution.
                </p>
              </div>

              {/* Clearance Department Seals */}
              <div className="my-5 pt-4 border-t border-slate-200 font-sans">
                <p className="text-[9px] font-bold text-slate-400 uppercase tracking-wider text-center mb-3">
                  INSTITUTIONAL DEPARTMENT CLEARANCES RECORDED
                </p>
                <div className="grid grid-cols-3 gap-2.5 text-[11px] font-bold text-emerald-800 text-center">
                  <div className="py-1.5 px-3 bg-emerald-50 rounded-lg border border-emerald-300 flex items-center justify-center gap-1.5 shadow-xs">
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" /> Library
                  </div>
                  <div className="py-1.5 px-3 bg-emerald-50 rounded-lg border border-emerald-300 flex items-center justify-center gap-1.5 shadow-xs">
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" /> Finance
                  </div>
                  <div className="py-1.5 px-3 bg-emerald-50 rounded-lg border border-emerald-300 flex items-center justify-center gap-1.5 shadow-xs">
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" /> HOD / Branch Dept
                  </div>
                  <div className="py-1.5 px-3 bg-emerald-50 rounded-lg border border-emerald-300 flex items-center justify-center gap-1.5 shadow-xs">
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" /> Hostel
                  </div>
                  <div className="py-1.5 px-3 bg-emerald-50 rounded-lg border border-emerald-300 flex items-center justify-center gap-1.5 shadow-xs">
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" /> Stores
                  </div>
                  <div className="py-1.5 px-3 bg-emerald-50 rounded-lg border border-emerald-300 flex items-center justify-center gap-1.5 shadow-xs">
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" /> Transport
                  </div>
                </div>
              </div>

              {/* Signatory Footer */}
              <div className="mt-8 pt-4 flex items-end justify-between font-sans text-xs">
                <div>
                  <p className="font-bold text-slate-900">Place: Hassan, Karnataka</p>
                  <p className="text-[11px] text-slate-500">Date: {formattedDate}</p>
                </div>
                <div className="text-center">
                  <div className="w-48 border-b border-slate-700 mb-1"></div>
                  <p className="font-bold text-slate-950">{signatoryName}</p>
                  <p className="text-[10px] text-slate-500 font-medium">{signatoryDesignation}</p>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Modal Bottom Footer with Close Button */}
        <div className="bg-slate-100 px-6 py-3 border-t border-slate-200 flex items-center justify-end">
          <button
            onClick={onClose}
            className="px-5 py-2 bg-slate-800 hover:bg-slate-900 text-white font-bold rounded-xl text-xs transition-colors shadow-sm flex items-center gap-1.5"
          >
            <X className="w-4 h-4" />
            Close Preview
          </button>
        </div>
      </div>
    </div>
  );
};
