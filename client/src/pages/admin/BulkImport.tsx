import React, { useState } from 'react';
import api from '../../services/api';
import * as xlsx from 'xlsx';
import { Upload, FileSpreadsheet, CheckCircle2, AlertTriangle, XCircle, ArrowRight, Download, RefreshCw } from 'lucide-react';

export const BulkImport: React.FC = () => {
  const [step, setStep] = useState(1);
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<any>(null);
  const [duplicateAction, setDuplicateAction] = useState<'SKIP' | 'UPDATE'>('SKIP');
  const [loading, setLoading] = useState(false);
  const [importResult, setImportResult] = useState<any>(null);
  const [error, setError] = useState('');

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      setFile(e.target.files[0]);
      setError('');
    }
  };

  const handleDownloadTemplate = () => {
    window.location.href = '/api/v1/students/template';
  };

  const handlePreviewUpload = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!file) {
      setError('Please select an Excel (.xlsx, .xls) or CSV (.csv) file.');
      return;
    }

    setLoading(true);
    setError('');

    const formData = new FormData();
    formData.append('file', file);

    try {
      const response = await api.post('/students/import/preview', formData, {
        headers: { 'Content-Type': 'multipart/form-data' }
      });
      setPreview(response.data.data);
      setStep(2);
    } catch (err: any) {
      setError(err.response?.data?.message || 'File parsing and validation failed.');
    } finally {
      setLoading(false);
    }
  };

  const handleConfirmImport = async () => {
    if (!preview || !preview.rows) return;

    setLoading(true);
    setError('');

    try {
      const response = await api.post('/students/import/confirm', {
        rows: preview.rows,
        duplicateAction
      });
      setImportResult(response.data.data);
      setStep(3);
    } catch (err: any) {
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
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-extrabold text-slate-900">Bulk Student Import</h2>
          <p className="text-xs text-slate-500">Import thousands of student records using Excel or CSV templates</p>
        </div>

        <a
          href="/api/v1/students/template"
          download="Students.xlsx"
          target="_blank"
          rel="noopener noreferrer"
          className="px-4 py-2 bg-emerald-50 hover:bg-emerald-100 text-emerald-700 font-semibold border border-emerald-200 text-xs rounded-xl transition-colors flex items-center gap-2"
        >
          <Download className="w-4 h-4" />
          Download Excel Template
        </a>
      </div>

      {/* Multi-Step Wizard Indicator */}
      <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm flex items-center justify-between max-w-2xl mx-auto text-xs font-bold">
        <div className={`flex items-center gap-2 ${step >= 1 ? 'text-blue-600' : 'text-slate-400'}`}>
          <span className={`w-6 h-6 rounded-full flex items-center justify-center font-bold text-xs ${step >= 1 ? 'bg-blue-600 text-white' : 'bg-slate-100 text-slate-500'}`}>1</span>
          Upload File
        </div>
        <div className="h-0.5 w-12 bg-slate-200" />
        <div className={`flex items-center gap-2 ${step >= 2 ? 'text-blue-600' : 'text-slate-400'}`}>
          <span className={`w-6 h-6 rounded-full flex items-center justify-center font-bold text-xs ${step >= 2 ? 'bg-blue-600 text-white' : 'bg-slate-100 text-slate-500'}`}>2</span>
          Validation & Strategy
        </div>
        <div className="h-0.5 w-12 bg-slate-200" />
        <div className={`flex items-center gap-2 ${step >= 3 ? 'text-blue-600' : 'text-slate-400'}`}>
          <span className={`w-6 h-6 rounded-full flex items-center justify-center font-bold text-xs ${step >= 3 ? 'bg-blue-600 text-white' : 'bg-slate-100 text-slate-500'}`}>3</span>
          Import Results
        </div>
      </div>

      {error && (
        <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold max-w-2xl mx-auto">
          {error}
        </div>
      )}

      {/* STEP 1: UPLOAD FILE */}
      {step === 1 && (
        <div className="bg-white rounded-2xl p-8 border border-slate-200 shadow-sm max-w-2xl mx-auto space-y-6">
          <form onSubmit={handlePreviewUpload} className="space-y-6">
            <div className="border-2 border-dashed border-slate-300 rounded-2xl p-8 text-center hover:border-blue-500 transition-colors bg-slate-50/50">
              <FileSpreadsheet className="w-12 h-12 text-slate-400 mx-auto mb-3" />
              <p className="text-sm font-bold text-slate-700">Drag & Drop Student Excel File</p>
              <p className="text-xs text-slate-400 mt-1 mb-4">Supports .xlsx, .xls, or .csv up to 10MB</p>
              <input
                type="file"
                accept=".xlsx, .xls, .csv"
                onChange={handleFileChange}
                className="hidden"
                id="file-upload"
              />
              <label
                htmlFor="file-upload"
                className="inline-flex items-center gap-2 px-5 py-2.5 bg-white hover:bg-slate-100 text-slate-700 font-semibold border border-slate-300 rounded-xl text-xs cursor-pointer shadow-xs transition-colors"
              >
                <Upload className="w-4 h-4" />
                Browse File
              </label>
              {file && (
                <p className="text-xs font-bold text-blue-600 mt-3 font-mono">Selected: {file.name}</p>
              )}
            </div>

            <button
              type="submit"
              disabled={!file || loading}
              className="w-full py-3 bg-blue-600 hover:bg-blue-700 text-white font-bold text-sm rounded-xl shadow-md transition-all flex items-center justify-center gap-2 disabled:opacity-50"
            >
              {loading ? 'Parsing File & Checking Duplicates...' : 'Upload & Proceed to Validation'}
              <ArrowRight className="w-4 h-4" />
            </button>
          </form>
        </div>
      )}

      {/* STEP 2: PREVIEW & DUPLICATE STRATEGY */}
      {step === 2 && preview && (
        <div className="space-y-6">
          {/* Summary Cards */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            <div className="bg-white p-4 rounded-xl border border-slate-200 text-center">
              <span className="text-xs font-semibold text-slate-400">Total Records</span>
              <p className="text-2xl font-bold text-slate-900">{preview.totalRecords}</p>
            </div>
            <div className="bg-white p-4 rounded-xl border border-emerald-200 text-center bg-emerald-50/30">
              <span className="text-xs font-semibold text-emerald-600">Valid Records</span>
              <p className="text-2xl font-bold text-emerald-700">{preview.validRecords}</p>
            </div>
            <div className="bg-white p-4 rounded-xl border border-amber-200 text-center bg-amber-50/30">
              <span className="text-xs font-semibold text-amber-600">Duplicate USNs</span>
              <p className="text-2xl font-bold text-amber-700">{preview.duplicateRecords}</p>
            </div>
            <div className="bg-white p-4 rounded-xl border border-rose-200 text-center bg-rose-50/30">
              <span className="text-xs font-semibold text-rose-600">Invalid Records</span>
              <p className="text-2xl font-bold text-rose-700">{preview.invalidRecords}</p>
            </div>
          </div>

          {/* Duplicate Strategy Selection */}
          <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm space-y-3">
            <h3 className="text-sm font-bold text-slate-900">Select Duplicate USN Strategy</h3>
            <div className="flex gap-4">
              <label className="flex items-center gap-2 cursor-pointer border p-3 rounded-xl flex-1 hover:bg-slate-50 transition-colors">
                <input
                  type="radio"
                  name="duplicateStrategy"
                  value="SKIP"
                  checked={duplicateAction === 'SKIP'}
                  onChange={() => setDuplicateAction('SKIP')}
                  className="text-blue-600 focus:ring-blue-500"
                />
                <div>
                  <p className="text-xs font-bold text-slate-900">SKIP Existing Students (Default)</p>
                  <p className="text-[11px] text-slate-500">Ignore rows with USNs that already exist in database.</p>
                </div>
              </label>

              <label className="flex items-center gap-2 cursor-pointer border p-3 rounded-xl flex-1 hover:bg-slate-50 transition-colors">
                <input
                  type="radio"
                  name="duplicateStrategy"
                  value="UPDATE"
                  checked={duplicateAction === 'UPDATE'}
                  onChange={() => setDuplicateAction('UPDATE')}
                  className="text-blue-600 focus:ring-blue-500"
                />
                <div>
                  <p className="text-xs font-bold text-slate-900">UPDATE Existing Students</p>
                  <p className="text-[11px] text-slate-500">Overwrite student records with newly uploaded file details.</p>
                </div>
              </label>
            </div>
          </div>

          {/* Row-by-Row Preview Table */}
          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden space-y-3 p-4">
            <h3 className="text-sm font-bold text-slate-900 px-2">Line-Item Validation Breakdown</h3>
            <div className="overflow-x-auto max-h-96">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 font-bold uppercase">
                  <tr>
                    <th className="p-3">Row</th>
                    <th className="p-3">USN</th>
                    <th className="p-3">Student Name</th>
                    <th className="p-3">Email</th>
                    <th className="p-3">Detected Department</th>
                    <th className="p-3">Validation Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {preview.rows.map((row: any, idx: number) => (
                    <tr key={idx} className={row.isValid ? 'hover:bg-slate-50' : 'bg-rose-50/40'}>
                      <td className="p-3 font-semibold text-slate-500">{row.rowNumber}</td>
                      <td className="p-3 font-mono font-bold text-slate-900">{row.usn}</td>
                      <td className="p-3 font-medium text-slate-900">{row.fullName}</td>
                      <td className="p-3 text-slate-600">{row.email}</td>
                      <td className="p-3 text-slate-800 font-semibold">
                        {row.detectedDepartmentName || row.departmentCodeOrName}
                        {row.detectedDepartmentCode && (
                          <span className="ml-1 px-1.5 py-0.5 bg-blue-50 text-blue-700 font-mono rounded text-[10px] border border-blue-200">
                            {row.detectedDepartmentCode}
                          </span>
                        )}
                      </td>
                      <td className="p-3">
                        {row.isValid ? (
                          <span className="px-2 py-0.5 bg-emerald-100 text-emerald-800 rounded font-bold text-[10px]">Valid</span>
                        ) : row.isDuplicate ? (
                          <span className="px-2 py-0.5 bg-amber-100 text-amber-800 rounded font-bold text-[10px]">Duplicate USN</span>
                        ) : (
                          <span className="px-2 py-0.5 bg-rose-100 text-rose-800 rounded font-bold text-[10px]">Invalid: {row.errors.join(', ')}</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="flex gap-4">
            <button
              onClick={handleReset}
              className="py-3 px-6 bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold rounded-xl text-xs"
            >
              Cancel & Re-upload
            </button>
            <button
              onClick={handleConfirmImport}
              disabled={loading}
              className="flex-1 py-3 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-xl text-sm shadow-md transition-all disabled:opacity-50"
            >
              {loading ? 'Executing Database Import...' : 'Confirm & Execute Import'}
            </button>
          </div>
        </div>
      )}

      {/* STEP 3: IMPORT SUMMARY */}
      {step === 3 && importResult && (
        <div className="bg-white rounded-2xl p-8 border border-slate-200 shadow-sm max-w-xl mx-auto text-center space-y-6">
          <div className="w-16 h-16 bg-emerald-50 text-emerald-600 rounded-full flex items-center justify-center mx-auto">
            <CheckCircle2 className="w-10 h-10" />
          </div>

          <div>
            <h3 className="text-xl font-bold text-slate-900">Bulk Student Import Complete</h3>
            <p className="text-xs text-slate-500 mt-1">Database synchronization has finished successfully.</p>
          </div>

          <div className="grid grid-cols-4 gap-2 text-center text-xs font-semibold p-4 bg-slate-50 rounded-xl border border-slate-200">
            <div>
              <span className="block text-emerald-600 font-bold text-lg">{importResult.imported}</span>
              <span className="text-slate-500">Imported</span>
            </div>
            <div>
              <span className="block text-blue-600 font-bold text-lg">{importResult.updated}</span>
              <span className="text-slate-500">Updated</span>
            </div>
            <div>
              <span className="block text-amber-600 font-bold text-lg">{importResult.skipped}</span>
              <span className="text-slate-500">Skipped</span>
            </div>
            <div>
              <span className="block text-rose-600 font-bold text-lg">{importResult.failed}</span>
              <span className="text-slate-500">Failed</span>
            </div>
          </div>

          {importResult.errorReport && importResult.errorReport.length > 0 && (
            <button
              onClick={handleDownloadErrorReport}
              className="w-full py-2.5 bg-rose-50 hover:bg-rose-100 text-rose-700 font-bold text-xs rounded-xl border border-rose-200 flex items-center justify-center gap-2 transition-colors"
            >
              <Download className="w-4 h-4" />
              Download Error Report XLSX ({importResult.errorReport.length} Rows)
            </button>
          )}

          <button
            onClick={handleReset}
            className="w-full py-3 bg-blue-600 hover:bg-blue-700 text-white font-bold rounded-xl text-sm shadow-md transition-all flex items-center justify-center gap-2"
          >
            <RefreshCw className="w-4 h-4" />
            Start New Import Operation
          </button>
        </div>
      )}
    </div>
  );
};
