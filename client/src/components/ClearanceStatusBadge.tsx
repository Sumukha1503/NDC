import React from 'react';
import { CheckCircle2, AlertTriangle, Clock, XCircle, Ban, HelpCircle } from 'lucide-react';
import { NdcStatus, ClearanceStatus, CertificateStatus } from '../types';

interface Props {
  status: NdcStatus | ClearanceStatus | CertificateStatus | string;
  size?: 'sm' | 'md' | 'lg';
}

export const ClearanceStatusBadge: React.FC<Props> = ({ status, size = 'md' }) => {
  const normalized = String(status).toUpperCase();

  const getStyle = () => {
    switch (normalized) {
      case 'APPROVED':
      case 'CLEARED':
      case 'VALID':
        return {
          bg: 'bg-emerald-50 text-emerald-700 border-emerald-200',
          icon: <CheckCircle2 className="w-4 h-4 text-emerald-600" />,
          label: normalized === 'APPROVED' ? 'Approved' : normalized === 'CLEARED' ? 'Cleared' : 'Valid'
        };
      case 'BLOCKED':
      case 'DUE':
        return {
          bg: 'bg-rose-50 text-rose-700 border-rose-200',
          icon: <XCircle className="w-4 h-4 text-rose-600" />,
          label: normalized === 'BLOCKED' ? 'Blocked (Dues Pending)' : 'Dues Pending'
        };
      case 'IN_PROGRESS':
      case 'PENDING':
        return {
          bg: 'bg-amber-50 text-amber-700 border-amber-200',
          icon: <Clock className="w-4 h-4 text-amber-600" />,
          label: normalized === 'IN_PROGRESS' ? 'In Progress' : 'Pending Review'
        };
      case 'ON_HOLD':
        return {
          bg: 'bg-indigo-50 text-indigo-700 border-indigo-200',
          icon: <AlertTriangle className="w-4 h-4 text-indigo-600" />,
          label: 'On Hold'
        };
      case 'NOT_APPLICABLE':
        return {
          bg: 'bg-slate-100 text-slate-600 border-slate-200',
          icon: <Ban className="w-4 h-4 text-slate-500" />,
          label: 'Not Applicable'
        };
      case 'REVOKED':
      case 'REJECTED':
        return {
          bg: 'bg-red-100 text-red-800 border-red-300 font-bold',
          icon: <XCircle className="w-4 h-4 text-red-600" />,
          label: normalized === 'REVOKED' ? 'Revoked' : 'Rejected'
        };
      default:
        return {
          bg: 'bg-slate-50 text-slate-700 border-slate-200',
          icon: <HelpCircle className="w-4 h-4 text-slate-500" />,
          label: normalized
        };
    }
  };

  const style = getStyle();
  const sizeClasses = size === 'sm' ? 'px-2 py-0.5 text-xs' : size === 'lg' ? 'px-3 py-1.5 text-sm' : 'px-2.5 py-1 text-xs';

  return (
    <span className={`inline-flex items-center gap-1.5 font-medium border rounded-full ${style.bg} ${sizeClasses}`}>
      {style.icon}
      <span>{style.label}</span>
    </span>
  );
};
