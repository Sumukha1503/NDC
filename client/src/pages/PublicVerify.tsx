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
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col justify-between p-4 sm:p-8">
      <header className="max-w-4xl mx-auto w-full flex items-center justify-between py-4 border-b border-slate-800 mb-6">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-blue-600 flex items-center justify-center text-white font-bold shadow-lg">
            <ShieldCheck className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-lg font-bold text-white">Institutional Certificate Registry</h1>
            <p className="text-xs text-slate-400">Faculty & HOD Verification Portal</p>
          </div>
        </div>
        <Link
          to="/login"
          className="inline-flex items-center gap-2 text-xs font-semibold bg-slate-800 hover:bg-slate-700 text-slate-200 px-4 py-2 rounded-xl transition-colors border border-slate-700"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to Login
        </Link>
      </header>

      <main className="max-w-2xl mx-auto w-full my-auto">
        <div className="bg-slate-900/90 border border-slate-800 backdrop-blur-md rounded-3xl p-6 sm:p-8 shadow-2xl space-y-6">
          <div className="text-center space-y-2">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 bg-blue-950 text-blue-400 border border-blue-800 rounded-full text-xs font-extrabold uppercase tracking-wider">
              <ShieldCheck className="w-3.5 h-3.5" /> Official Verification
            </span>
            <h2 className="text-2xl font-black text-white">Verify No Due Certificate</h2>
            <p className="text-xs text-slate-400 max-w-md mx-auto">
              Faculty / HODs can quickly check certificates by selecting branch & typing the last sequence digits.
            </p>
          </div>

          {/* Mode Selector Tabs */}
          <div className="grid grid-cols-2 p-1 bg-slate-950 rounded-2xl border border-slate-800 text-xs font-bold">
            <button
              type="button"
              onClick={() => { setSearchMode('SHORT'); setResult(null); setError(''); }}
              className={`py-2.5 rounded-xl transition-all flex items-center justify-center gap-2 ${
                searchMode === 'SHORT'
                  ? 'bg-blue-600 text-white shadow-md'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <Zap className="w-4 h-4" />
              Faculty Quick Entry (Short Code)
            </button>
            <button
              type="button"
              onClick={() => { setSearchMode('FULL'); setResult(null); setError(''); }}
              className={`py-2.5 rounded-xl transition-all flex items-center justify-center gap-2 ${
                searchMode === 'FULL'
                  ? 'bg-blue-600 text-white shadow-md'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <Search className="w-4 h-4" />
              Full Cert No. / USN Search
            </button>
          </div>

          {/* Verification Forms */}
          <form onSubmit={handleVerify} className="space-y-4">
            {searchMode === 'SHORT' ? (
              <div className="space-y-4">
                <div className="grid grid-cols-3 gap-3">
                  {/* Branch Code Select */}
                  <div>
                    <label className="block text-[11px] font-bold text-slate-400 mb-1 uppercase tracking-wider">
                      Branch / Dept
                    </label>
                    <select
                      value={branchCode}
                      onChange={(e) => setBranchCode(e.target.value)}
                      className="w-full px-3 py-3 bg-slate-950 border border-slate-700 rounded-xl text-xs font-bold text-white focus:ring-2 focus:ring-blue-500 focus:outline-none"
                    >
                      <option value="IS">IS (Information Science)</option>
                      <option value="CS">CS (Computer Science)</option>
                      <option value="EC">EC (Electronics & Comm)</option>
                      <option value="ME">ME (Mechanical Engg)</option>
                      <option value="CV">CV (Civil Engg)</option>
                      <option value="EE">EE (Electrical Engg)</option>
                      <option value="AI">AI (AI & Machine Learning)</option>
                    </select>
                  </div>

                  {/* Year Input */}
                  <div>
                    <label className="block text-[11px] font-bold text-slate-400 mb-1 uppercase tracking-wider">
                      Year
                    </label>
                    <input
                      type="text"
                      value={year}
                      onChange={(e) => setYear(e.target.value)}
                      placeholder="2026"
                      className="w-full px-3 py-3 bg-slate-950 border border-slate-700 rounded-xl text-xs font-bold text-white font-mono focus:ring-2 focus:ring-blue-500 focus:outline-none"
                    />
                  </div>

                  {/* Short 3-digit Sequence Input */}
                  <div>
                    <label className="block text-[11px] font-bold text-emerald-400 mb-1 uppercase tracking-wider">
                      Seq No. (e.g. 001, 002) *
                    </label>
                    <div className="relative">
                      <Hash className="w-4 h-4 text-emerald-400 absolute left-3 top-3.5" />
                      <input
                        type="text"
                        value={shortCode}
                        onChange={(e) => setShortCode(e.target.value)}
                        placeholder="001"
                        autoFocus
                        className="w-full pl-9 pr-3 py-3 bg-slate-950 border-2 border-emerald-500 rounded-xl text-sm font-black text-emerald-300 font-mono focus:ring-2 focus:ring-emerald-400 focus:outline-none"
                      />
                    </div>
                  </div>
                </div>

                {/* Target Number Live Preview */}
                <div className="p-3 bg-slate-950/80 rounded-xl border border-slate-800 text-center font-mono text-xs text-slate-400">
                  Target Verification Pattern: <span className="font-bold text-blue-400">{liveTargetString}</span>
                </div>
              </div>
            ) : (
              <div className="relative">
                <Search className="w-5 h-5 text-slate-400 absolute left-3.5 top-3.5" />
                <input
                  type="text"
                  value={certNumber}
                  onChange={(e) => setCertNumber(e.target.value)}
                  placeholder="Enter full cert no (e.g. NDC/MCE/IS/2026/000001) or USN"
                  className="w-full pl-11 pr-4 py-3 bg-slate-950 border border-slate-700 rounded-xl text-sm text-white focus:outline-none focus:ring-2 focus:ring-blue-500 uppercase tracking-wider font-mono"
                />
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full py-3.5 bg-blue-600 hover:bg-blue-500 text-white font-extrabold text-sm rounded-xl transition-all shadow-lg flex items-center justify-center gap-2 disabled:opacity-50"
            >
              <ShieldCheck className="w-5 h-5 text-blue-200" />
              {loading ? 'Verifying Registry...' : 'Execute Official Certificate Verification'}
            </button>
          </form>

          {error && (
            <div className="p-4 rounded-xl bg-rose-950/60 border border-rose-800 text-rose-300 text-xs font-semibold text-center">
              {error}
            </div>
          )}

          {result && (
            <div className="mt-6 transition-all">
              {result.status === 'VALID' && (
                <div className="bg-emerald-950/40 border border-emerald-500/40 rounded-2xl p-6 text-emerald-100 space-y-4">
                  <div className="flex items-center gap-3 pb-4 border-b border-emerald-500/20">
                    <CheckCircle2 className="w-8 h-8 text-emerald-400 shrink-0" />
                    <div>
                      <h3 className="text-lg font-extrabold text-emerald-300">CERTIFICATE VALID</h3>
                      <p className="text-xs text-emerald-400/80">{result.message}</p>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs font-medium">
                    <div className="flex items-center gap-2.5 bg-slate-950/80 p-3 rounded-xl border border-slate-800">
                      <User className="w-4 h-4 text-emerald-400" />
                      <div>
                        <p className="text-[10px] text-slate-400 uppercase font-semibold">Student Name</p>
                        <p className="text-sm font-bold text-white">{result.certificate.studentName}</p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2.5 bg-slate-950/80 p-3 rounded-xl border border-slate-800">
                      <BookOpen className="w-4 h-4 text-emerald-400" />
                      <div>
                        <p className="text-[10px] text-slate-400 uppercase font-semibold">USN</p>
                        <p className="text-sm font-bold font-mono text-emerald-300">{result.certificate.usn}</p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2.5 bg-slate-950/80 p-3 rounded-xl border border-slate-800">
                      <Building className="w-4 h-4 text-emerald-400" />
                      <div>
                        <p className="text-[10px] text-slate-400 uppercase font-semibold">Department</p>
                        <p className="text-xs font-semibold text-slate-200">{result.certificate.departmentName}</p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2.5 bg-slate-950/80 p-3 rounded-xl border border-slate-800">
                      <Calendar className="w-4 h-4 text-emerald-400" />
                      <div>
                        <p className="text-[10px] text-slate-400 uppercase font-semibold">Issue Date</p>
                        <p className="text-xs font-semibold text-slate-200">
                          {new Date(result.certificate.issuedAt).toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' })}
                        </p>
                      </div>
                    </div>
                  </div>

                  <div className="p-3 bg-emerald-900/30 rounded-xl border border-emerald-500/30 text-center font-mono text-xs font-bold text-emerald-300">
                    Ref No: {result.certificate.certificateNumber}
                  </div>
                </div>
              )}

              {result.status === 'REVOKED' && (
                <div className="bg-rose-950/40 border border-rose-500/40 rounded-2xl p-6 text-rose-100 space-y-4">
                  <div className="flex items-center gap-3 pb-4 border-b border-rose-500/20">
                    <XCircle className="w-8 h-8 text-rose-400 shrink-0" />
                    <div>
                      <h3 className="text-lg font-bold text-rose-300">CERTIFICATE REVOKED</h3>
                      <p className="text-xs text-rose-400/80">{result.message}</p>
                    </div>
                  </div>

                  <div className="space-y-2 text-xs">
                    <p><span className="font-bold text-slate-400">Student:</span> {result.certificate.studentName} ({result.certificate.usn})</p>
                    <p><span className="font-bold text-slate-400">Revocation Reason:</span> {result.certificate.revocationReason}</p>
                  </div>
                </div>
              )}

              {result.status === 'NOT_FOUND' && (
                <div className="bg-amber-950/40 border border-amber-500/40 rounded-2xl p-6 text-amber-100 text-center space-y-2">
                  <h3 className="text-base font-bold text-amber-300">NO MATCHING CERTIFICATE FOUND</h3>
                  <p className="text-xs text-amber-400/80">{result.message}</p>
                </div>
              )}
            </div>
          )}
        </div>
      </main>
    </div>
  );
};
