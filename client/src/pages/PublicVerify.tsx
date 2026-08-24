import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import api from '../services/api';
import { ShieldCheck, Search, CheckCircle2, XCircle, ArrowLeft, Building, Calendar, User, BookOpen, Hash, Zap } from 'lucide-react';

export const PublicVerify: React.FC = () => {
  const [searchMode, setSearchMode] = useState<'SHORT' | 'FULL'>('SHORT');

  // Short Mode State (Faculty / HOD Quick Entry)
  const [branchCode, setBranchCode] = useState('IS');
  const [year, setYear] = useState(new Date().getFullYear().toString());
  const [shortCode, setShortCode] = useState('');

  // Full Mode State
  const [certNumber, setCertNumber] = useState('');

  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<any>(null);
  const [error, setError] = useState('');

  const handleVerify = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setResult(null);

    let payload: any = {};

    if (searchMode === 'SHORT') {
      if (!shortCode.trim()) {
        setError('Please enter the sequence number (e.g. 001, 002, 112).');
        return;
      }
      payload = {
        branchCode: branchCode.trim().toUpperCase(),
        year: year.trim(),
        shortCode: shortCode.trim()
      };
    } else {
      if (!certNumber.trim()) {
        setError('Please enter a certificate number or USN.');
        return;
      }
      payload = { certificateNumber: certNumber.trim() };
    }

    setLoading(true);
    try {
      const response = await api.post('/verify', payload);
      setResult(response.data);
    } catch (err: any) {
      setError(err.response?.data?.message || 'Verification search failed. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const formattedPreviewSeq = shortCode.trim().replace(/\D/g, '').padStart(6, '0') || '000001';
  const liveTargetString = `NDC/MCE/${branchCode}/${year}/${formattedPreviewSeq}`;

  return (
    <div className="login-wrap">
      <div className="card card-pad" style={{ width: '520px', maxWidth: '100%' }}>
        <div className="text-center mb-6">
          <img src="/mce_logo.png" alt="MCE Logo" className="w-16 h-16 object-contain mx-auto mb-3" />
          <h1 className="text-xl font-bold text-slate-900 mb-1">Certificate Verification</h1>
          <p className="caption-text">Confirm the authenticity of a No Due Certificate issued by MCE</p>
        </div>

        {/* Mode Selector Tabs */}
        <div className="grid grid-cols-2 p-1 bg-slate-100 rounded-xl mb-5 text-xs font-semibold">
          <button
            type="button"
            onClick={() => { setSearchMode('SHORT'); setResult(null); setError(''); }}
            className={`py-2 rounded-lg transition-all flex items-center justify-center gap-1.5 ${
              searchMode === 'SHORT' ? 'bg-white text-slate-900 shadow-xs font-bold' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Zap className="w-3.5 h-3.5" />
            Quick Entry
          </button>
          <button
            type="button"
            onClick={() => { setSearchMode('FULL'); setResult(null); setError(''); }}
            className={`py-2 rounded-lg transition-all flex items-center justify-center gap-1.5 ${
              searchMode === 'FULL' ? 'bg-white text-slate-900 shadow-xs font-bold' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Search className="w-3.5 h-3.5" />
            Full Cert No. / USN
          </button>
        </div>

        <form onSubmit={handleVerify} className="space-y-4">
          {searchMode === 'SHORT' ? (
            <div className="space-y-3">
              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label className="field-label">Branch</label>
                  <select
                    value={branchCode}
                    onChange={(e) => setBranchCode(e.target.value)}
                    className="input font-semibold"
                  >
                    <option value="IS">IS (ISE)</option>
                    <option value="CS">CS (CSE)</option>
                    <option value="EC">EC (ECE)</option>
                    <option value="ME">ME (Mech)</option>
                    <option value="CV">CV (Civil)</option>
                    <option value="EE">EE (EEE)</option>
                    <option value="AI">AI (AIML)</option>
                  </select>
                </div>

                <div>
                  <label className="field-label">Year</label>
                  <input
                    type="text"
                    value={year}
                    onChange={(e) => setYear(e.target.value)}
                    className="input mono-text font-bold"
                  />
                </div>

                <div>
                  <label className="field-label">Seq No.</label>
                  <input
                    type="text"
                    value={shortCode}
                    onChange={(e) => setShortCode(e.target.value)}
                    placeholder="001"
                    className="input mono-text font-bold text-blue-700"
                  />
                </div>
              </div>

              <div className="p-2 bg-slate-50 rounded-lg text-center mono-text text-[11px] text-slate-500 border border-slate-200">
                Target: <span className="font-bold text-blue-600">{liveTargetString}</span>
              </div>
            </div>
          ) : (
            <div>
              <label className="field-label">Certificate Number or USN</label>
              <input
                type="text"
                value={certNumber}
                onChange={(e) => setCertNumber(e.target.value)}
                placeholder="NDC-2026-004821 or USN"
                className="input mono-text font-bold"
              />
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="btn btn-primary btn-lg w-full justify-center disabled:opacity-50"
          >
            {loading ? 'Verifying Registry...' : 'Verify Certificate'}
          </button>
        </form>

        {error && (
          <div className="mt-4 p-3 bg-rose-50 border border-rose-200 text-rose-700 rounded-xl text-xs font-semibold text-center">
            {error}
          </div>
        )}

        {result && (
          <div className="mt-5 pt-4 border-t border-slate-100">
            {result.status === 'VALID' && (
              <div className="space-y-3">
                <div className="flex items-center gap-2 p-3 bg-emerald-50 text-emerald-800 rounded-xl font-bold text-xs">
                  <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
                  <span>Certificate is Valid</span>
                </div>
                <div className="bg-slate-50 p-4 rounded-xl border border-slate-200 text-xs space-y-2">
                  <div className="kv-row"><span className="muted">Student Name:</span><span className="font-bold text-slate-900">{result.certificate.studentName}</span></div>
                  <div className="kv-row"><span className="muted">USN:</span><span className="mono-text font-bold text-blue-700">{result.certificate.usn}</span></div>
                  <div className="kv-row"><span className="muted">Department:</span><span className="font-medium text-slate-800">{result.certificate.departmentName}</span></div>
                  <div className="kv-row"><span className="muted">Issued Date:</span><span className="mono-text">{new Date(result.certificate.issuedAt).toLocaleDateString()}</span></div>
                  <div className="kv-row"><span className="muted">Certificate Ref:</span><span className="mono-text font-bold">{result.certificate.certificateNumber}</span></div>
                </div>
              </div>
            )}

            {result.status === 'REVOKED' && (
              <div className="p-4 bg-rose-50 border border-rose-200 rounded-xl text-rose-800 space-y-2 text-xs">
                <div className="flex items-center gap-2 font-bold text-sm text-rose-900">
                  <XCircle className="w-5 h-5 text-rose-600" /> Certificate Revoked
                </div>
                <p><strong>Student:</strong> {result.certificate.studentName} ({result.certificate.usn})</p>
                <p><strong>Reason:</strong> {result.certificate.revocationReason}</p>
              </div>
            )}

            {result.status === 'NOT_FOUND' && (
              <div className="p-4 bg-amber-50 border border-amber-200 rounded-xl text-amber-900 text-center text-xs font-bold">
                No matching certificate found in institutional registry.
              </div>
            )}
          </div>
        )}

        <div className="text-center mt-6">
          <Link to="/login" className="link-quiet caption-text">
            ← Back to sign in
          </Link>
        </div>
      </div>
    </div>
  );
};
