import React, { useState } from 'react';
import api from '../../services/api';
import * as xlsx from 'xlsx';
import { Upload, Download, CheckCircle2, RefreshCw, Loader2 } from 'lucide-react';

export const BulkImport: React.FC = () => {
  const [step, setStep] = useState(1);
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<any>(null);
  const [duplicateAction, setDuplicateAction] = useState<'SKIP' | 'UPDATE'>('SKIP');
  const [loading, setLoading] = useState(false);
  const [progressPercent, setProgressPercent] = useState(0);
  const [progressStatusText, setProgressStatusText] = useState('');
  const [importResult, setImportResult] = useState<any>(null);
  const [error, setError] = useState('');

  const simulateProgress = (startText: string, targetPercent = 95, durationMs = 1500) => {
    setProgressPercent(0);
    setProgressStatusText(startText);

    const stepTime = 50;
    const totalSteps = durationMs / stepTime;
    const increment = targetPercent / totalSteps;

    let current = 0;
    const timer = setInterval(() => {
      current += increment;
      if (current >= targetPercent) {
        current = targetPercent;
        clearInterval(timer);
      }
      setProgressPercent(Math.floor(current));
    }, stepTime);

    return timer;
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const selected = e.target.files[0];
      setFile(selected);
      setError('');
      processFilePreview(selected);
    }
  };

  const processFilePreview = async (selectedFile: File) => {
    setLoading(true);
    setError('');
    setStep(2); // Stage 2: Validating & progress state

    const timer = simulateProgress('Reading Excel spreadsheet & validating rows...', 90, 1800);

    const formData = new FormData();
    formData.append('file', selectedFile);

    try {
      const response = await api.post('/students/import/preview', formData, {
        headers: { 'Content-Type': 'multipart/form-data' }
      });
      clearInterval(timer);
      setProgressPercent(100);
      setProgressStatusText('Validation complete 100%');
      setPreview(response.data.data);

      setTimeout(() => {
        setStep(3); // Stage 3: Summary & Preview
      }, 400);
    } catch (err: any) {
      clearInterval(timer);
      setError(err.response?.data?.message || 'File parsing and validation failed.');
      setStep(1);
    } finally {
      setLoading(false);
    }
  };

  const handleConfirmImport = async () => {
    if (!preview || !preview.rows) return;

    setLoading(true);
    setError('');

    const timer = simulateProgress('Synchronizing student profiles & updating department clearance desks...', 92, 2200);

    try {
      const response = await api.post('/students/import/confirm', {
        rows: preview.rows,
        duplicateAction
      });
      clearInterval(timer);
      setProgressPercent(100);
      setProgressStatusText('Database synchronization complete 100%');
      setImportResult(response.data.data);

      setTimeout(() => {
        setStep(4); // Stage 4: Complete
      }, 500);
    } catch (err: any) {
      clearInterval(timer);
      setError(err.response?.data?.message || 'Import execution failed.');
    } finally {
      setLoading(false);
    }
  };

  const handleDownloadErrorReport = () => {
    if (!importResult || !importResult.errorReport) return;

    const worksheet = xlsx.utils.json_to_sheet(importResult.errorReport);
    const workbook = xlsx.utils.book_new();
    xlsx.utils.book_append_sheet(workbook, worksheet, 'ImportErrors');
    xlsx.writeFile(workbook, `Student_Import_Error_Report_${Date.now()}.xlsx`);
  };

  const handleReset = () => {
    setStep(1);
    setFile(null);
    setPreview(null);
    setImportResult(null);
    setError('');
    setProgressPercent(0);
  };

  return (
    <div className="space-y-6">
      {/* Section Header */}
      <div className="section-head">
        <div>
          <h1 className="page-title">Import Students</h1>
          <p className="caption-text mt-1">Upload a CSV or XLSX roster to add or update student records</p>
        </div>

        <a
          href="/api/v1/students/template"
          download="Students.xlsx"
          target="_blank"
          rel="noopener noreferrer"
          className="btn btn-secondary text-xs"
        >
          <Download className="w-3.5 h-3.5" />
          Download Sample Template
        </a>
      </div>

      <div className="card card-pad max-w-2xl">
        {error && (
          <div className="p-3 bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold rounded-xl mb-4">
            {error}
          </div>
        )}

        {/* Stage 1: Dropzone Upload */}
        {step === 1 && (
          <div>
            <input
              type="file"
              accept=".xlsx, .xls, .csv"
              onChange={handleFileChange}
              className="hidden"
              id="file-upload"
            />
            <label htmlFor="file-upload" className="dropzone block">
              <Upload className="w-8 h-8 text-slate-400 mx-auto mb-2" />
              <div className="font-bold text-sm text-slate-900 mb-1">Drag a file here, or click to browse</div>
              <div className="caption-text">CSV or XLSX · USN, Name, Department, Batch columns required</div>
            </label>
          </div>
        )}

        {/* Stage 2: Real-time 0% to 100% Progress Bar */}
        {step === 2 && (
          <div className="space-y-4 py-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <Loader2 className="w-5 h-5 text-blue-600 animate-spin" />
                <div>
                  <div className="font-bold text-xs text-slate-900">{file?.name}</div>
                  <div className="caption-text">{progressStatusText}</div>
                </div>
              </div>
              <span className="mono-text font-black text-sm text-blue-600">{progressPercent}%</span>
            </div>

            {/* Dynamic 0-100% Progress Bar Container */}
            <div className="h-3.5 w-full bg-slate-100 rounded-full overflow-hidden border border-slate-200">
              <div
                className="h-full bg-blue-600 rounded-full transition-all duration-150 ease-out"
                style={{ width: `${progressPercent}%` }}
              />
            </div>
          </div>
        )}

        {/* Stage 3: Summary Validation & Duplicate Options */}
        {step === 3 && preview && (
          <div className="space-y-4">
            <div className="flex items-center gap-2 text-xs font-bold text-slate-900">
              <CheckCircle2 className="w-5 h-5 text-emerald-600" />
              <span>{preview.validRecords} records ready · {preview.invalidRecords} need attention</span>
            </div>

            <div className="hairline"></div>

            <div className="space-y-1 text-xs">
              <div className="kv-row"><span className="muted">Total Roster Records</span><span className="mono-text font-bold">{preview.totalRecords}</span></div>
              <div className="kv-row"><span className="muted">Valid Student Profiles</span><span className="mono-text font-bold text-emerald-600">{preview.validRecords}</span></div>
              <div className="kv-row"><span className="muted">Duplicate USNs</span><span className="mono-text font-bold text-amber-600">{preview.duplicateRecords}</span></div>
              <div className="kv-row"><span className="muted">Rows with Errors</span><span className="mono-text font-bold text-rose-600">{preview.invalidRecords}</span></div>
            </div>

            <div className="hairline"></div>

            <div>
              <label className="field-label">Duplicate USN Strategy</label>
              <div className="grid grid-cols-2 gap-2 text-xs">
                <label className={`p-3 rounded-xl border cursor-pointer font-medium transition-all ${duplicateAction === 'SKIP' ? 'bg-blue-50 border-blue-600 font-bold' : 'bg-slate-50 border-slate-200'}`}>
                  <input
                    type="radio"
                    name="strategy"
                    checked={duplicateAction === 'SKIP'}
                    onChange={() => setDuplicateAction('SKIP')}
                    className="mr-2"
                  />
                  Skip Existing
                </label>

                <label className={`p-3 rounded-xl border cursor-pointer font-medium transition-all ${duplicateAction === 'UPDATE' ? 'bg-blue-50 border-blue-600 font-bold' : 'bg-slate-50 border-slate-200'}`}>
                  <input
                    type="radio"
                    name="strategy"
                    checked={duplicateAction === 'UPDATE'}
                    onChange={() => setDuplicateAction('UPDATE')}
                    className="mr-2"
                  />
                  Update Existing
                </label>
              </div>
            </div>

            {loading ? (
              <div className="space-y-3 pt-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2 text-xs font-semibold text-slate-800">
                    <Loader2 className="w-4 h-4 text-blue-600 animate-spin" />
                    <span>{progressStatusText}</span>
                  </div>
                  <span className="mono-text font-black text-xs text-blue-600">{progressPercent}%</span>
                </div>
                <div className="h-2.5 w-full bg-slate-100 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-blue-600 rounded-full transition-all duration-150 ease-out"
                    style={{ width: `${progressPercent}%` }}
                  />
                </div>
              </div>
            ) : (
              <div className="flex gap-2 pt-3">
                <button onClick={handleConfirmImport} disabled={loading} className="btn btn-primary">
                  Confirm Import
                </button>
                <button onClick={handleReset} className="btn btn-secondary">
                  Cancel
                </button>
              </div>
            )}
          </div>
        )}

        {/* Stage 4: Import Complete */}
        {step === 4 && importResult && (
          <div className="text-center space-y-4 py-4">
            <div className="w-12 h-12 rounded-full bg-emerald-50 text-emerald-600 flex items-center justify-center mx-auto">
              <CheckCircle2 className="w-8 h-8" />
            </div>
            <h3 className="h2-title">{importResult.imported + importResult.updated} student records imported (100% Complete)</h3>
            <p className="caption-text max-w-xs mx-auto">
              The imported roster is now live across every central clearance department's queue.
            </p>

            {importResult.errorReport && importResult.errorReport.length > 0 && (
              <button onClick={handleDownloadErrorReport} className="btn btn-secondary text-xs text-rose-600 border-rose-200">
                <Download className="w-3.5 h-3.5" />
                Download Error Report XLSX ({importResult.errorReport.length} Rows)
              </button>
            )}

            <div>
              <button onClick={handleReset} className="btn btn-secondary text-xs mt-2">
                <RefreshCw className="w-3.5 h-3.5" />
                Import Another File
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
