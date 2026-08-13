import React, { useEffect, useState } from 'react';
import api from '../../services/api';
import { ClearanceStatusBadge } from '../../components/ClearanceStatusBadge';
import { Search, Award, Download, XCircle, RefreshCw, Eye } from 'lucide-react';
import { CertificatePreviewModal } from '../../components/CertificatePreviewModal';

export const CertificateManagement: React.FC = () => {
  const [certificates, setCertificates] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [previewCert, setPreviewCert] = useState<any>(null);

  // Revoke Modal State
  const [revokingCert, setRevokingCert] = useState<any>(null);
  const [revocationReason, setRevocationReason] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [modalError, setModalError] = useState('');

  useEffect(() => {
    fetchCertificates();
  }, [search, statusFilter]);

  const fetchCertificates = async () => {
    try {
      const res = await api.get('/certificates', {
        params: { search, status: statusFilter }
      });
      setCertificates(res.data.data);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const handleRegenerateCertificate = async (cert: any) => {
    try {
      const res = await api.post(`/certificates/${cert._id}/regenerate`);
      await fetchCertificates();
      setPreviewCert(res.data.data);
      alert(`Certificate [${cert.certificateNumber}] regenerated successfully.`);
    } catch (err: any) {
      alert(err.response?.data?.message || 'Failed to regenerate certificate.');
    }
  };

  const handleOpenRevokeModal = (cert: any) => {
    setRevokingCert(cert);
    setRevocationReason('');
    setModalError('');
  };

  const handleExecuteRevocation = async (e: React.FormEvent) => {
    e.preventDefault();
    setModalError('');

    if (!revocationReason || revocationReason.trim() === '') {
      setModalError('Revocation reason is mandatory.');
      return;
    }

    setSubmitting(true);
    try {
      await api.post(`/certificates/${revokingCert._id}/revoke`, {
        revocationReason
      });

      setRevokingCert(null);
      await fetchCertificates();
    } catch (err: any) {
      setModalError(err.response?.data?.message || 'Revocation failed.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-extrabold text-slate-900">Certificate Registry</h2>
          <p className="text-xs text-slate-500">Search issued certificates, download PDF copies, and process revocations</p>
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
            placeholder="Search by certificate number (NDC/MCE/2026/000001), USN, or student name..."
            className="w-full pl-10 pr-4 py-2 bg-white border border-slate-200 rounded-xl text-xs font-medium text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600"
          />
        </div>

        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="px-3 py-2 bg-white border border-slate-200 rounded-xl text-xs font-semibold text-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-600"
        >
          <option value="">All Statuses</option>
          <option value="VALID">Valid</option>
          <option value="REVOKED">Revoked</option>
        </select>
      </div>

      {loading ? (
        <div className="p-8 text-center text-slate-500 font-semibold">Loading certificate records...</div>
      ) : certificates.length === 0 ? (
        <div className="bg-white rounded-2xl p-12 border border-slate-200 text-center shadow-sm">
          <p className="text-sm font-bold text-slate-600">No certificates found.</p>
        </div>
      ) : (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 font-bold uppercase tracking-wider">
                <tr>
                  <th className="p-4">Certificate Number</th>
                  <th className="p-4">USN</th>
                  <th className="p-4">Student Name</th>
                  <th className="p-4">Department</th>
                  <th className="p-4">Issued Date</th>
                  <th className="p-4">Status</th>
                  <th className="p-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {certificates.map((cert) => (
                  <tr key={cert._id} className="hover:bg-slate-50/80 transition-colors">
                    <td className="p-4 font-mono font-bold text-blue-700">{cert.certificateNumber}</td>
                    <td className="p-4 font-mono font-bold text-slate-900">{cert.studentId?.usn}</td>
                    <td className="p-4 font-bold text-slate-900">{cert.studentId?.fullName}</td>
                    <td className="p-4 text-slate-600">{cert.studentId?.departmentId?.name || 'N/A'}</td>
                    <td className="p-4 text-slate-500">{new Date(cert.issuedAt).toLocaleDateString()}</td>
                    <td className="p-4">
                      <ClearanceStatusBadge status={cert.status} />
                    </td>
                    <td className="p-4 text-right">
                      <div className="flex items-center justify-end gap-2">
                        {cert.status === 'VALID' ? (
                          <>
                            <button
                              onClick={() => setPreviewCert(cert)}
                              className="p-1.5 text-slate-600 hover:bg-slate-100 rounded-lg transition-colors"
                              title="View Certificate Preview"
                            >
                              <Eye className="w-4 h-4" />
                            </button>
                            <a
                              href={`/api/v1/certificates/${cert._id}/download?token=${localStorage.getItem('ndc_token') || ''}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="p-1.5 text-blue-600 hover:bg-blue-50 rounded-lg transition-colors"
                              title="Download PDF"
                            >
                              <Download className="w-4 h-4" />
                            </a>
                            <button
                              onClick={() => handleRegenerateCertificate(cert)}
                              className="p-1.5 text-emerald-600 hover:bg-emerald-50 rounded-lg transition-colors"
                              title="Regenerate Certificate PDF"
                            >
                              <RefreshCw className="w-4 h-4" />
                            </button>
                            <button
                              onClick={() => handleOpenRevokeModal(cert)}
                              className="p-1.5 text-rose-600 hover:bg-rose-50 rounded-lg transition-colors"
                              title="Revoke Certificate"
                            >
                              <XCircle className="w-4 h-4" />
                            </button>
                          </>
                        ) : (
                          <span className="text-[10px] text-rose-600 font-bold italic">Revoked</span>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Preview Modal */}
      {previewCert && (
        <CertificatePreviewModal certificate={previewCert} onClose={() => setPreviewCert(null)} />
      )}

      {/* Revoke Modal */}
      {revokingCert && (
        <div className="fixed inset-0 bg-slate-900/70 backdrop-blur-xs flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl space-y-4 border border-slate-200">
            <div className="flex items-center gap-2 text-rose-600">
              <XCircle className="w-6 h-6" />
              <h3 className="text-base font-bold text-slate-900">Revoke Certificate</h3>
            </div>

            <p className="text-xs text-slate-600">
              You are about to revoke certificate <span className="font-mono font-bold text-slate-900">[{revokingCert.certificateNumber}]</span>. This action is permanent and the certificate number will be retired.
            </p>

            {modalError && (
              <div className="p-3 bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold rounded-lg">
                {modalError}
              </div>
            )}

            <form onSubmit={handleExecuteRevocation} className="space-y-4 text-xs">
              <div>
                <label className="block font-bold text-slate-700 mb-1">Revocation Reason *</label>
                <textarea
                  value={revocationReason}
                  onChange={(e) => setRevocationReason(e.target.value)}
                  placeholder="e.g. Certificate issued in error due to unrecorded library fine."
                  rows={3}
                  required
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg font-medium text-slate-900"
                />
              </div>

              <div className="flex gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setRevokingCert(null)}
                  className="flex-1 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold rounded-xl"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="flex-1 py-2.5 bg-rose-600 hover:bg-rose-700 text-white font-bold rounded-xl shadow-md disabled:opacity-50"
                >
                  {submitting ? 'Revoking...' : 'Confirm Revocation'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
