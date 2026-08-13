import React from 'react';
import { NavLink } from 'react-router-dom';
import { useAuthStore } from '../store/useAuthStore';
import {
  LayoutDashboard,
  Users,
  Upload,
  Building2,
  UserCheck,
  FileCheck2,
  Award,
  BarChart3,
  History,
  Settings,
  FileSpreadsheet,
  ShieldCheck
} from 'lucide-react';

export const Sidebar: React.FC = () => {
  const { user } = useAuthStore();
  const role = user?.role;

  const isAdmin = role === 'SUPER_ADMIN' || role === 'ADMIN';
  const isOfficer = role === 'DEPARTMENT_OFFICER' || role === 'HOD';
  const isStudent = role === 'STUDENT';

  const linkClass = ({ isActive }: { isActive: boolean }) =>
    `flex items-center gap-3 px-3.5 py-2.5 rounded-lg font-medium text-xs sm:text-sm transition-all ${
      isActive
        ? 'bg-blue-600 text-white shadow-sm font-semibold'
        : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
    }`;

  return (
    <aside className="w-64 bg-white border-r border-slate-200 min-h-[calc(100vh-4rem)] p-4 flex flex-col justify-between hidden md:block">
      <div className="space-y-6">
        {/* STUDENT NAVIGATION */}
        {isStudent && (
          <div>
            <p className="px-3 text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-2">Student Portal</p>
            <nav className="space-y-1">
              <NavLink to="/student/dashboard" className={linkClass}>
                <LayoutDashboard className="w-4 h-4" />
                Dashboard
              </NavLink>
              <NavLink to="/student/no-due" className={linkClass}>
                <FileCheck2 className="w-4 h-4" />
                No Due Application
              </NavLink>
              <NavLink to="/student/certificates" className={linkClass}>
                <Award className="w-4 h-4" />
                My Certificates
              </NavLink>
            </nav>
          </div>
        )}

        {/* OFFICER / HOD NAVIGATION */}
        {isOfficer && (
          <div>
            <p className="px-3 text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-2">Clearance Desk</p>
            <nav className="space-y-1">
              <NavLink to="/officer/dashboard" className={linkClass}>
                <LayoutDashboard className="w-4 h-4" />
                Overview
              </NavLink>
              <NavLink to="/officer/clearances" className={linkClass}>
                <FileCheck2 className="w-4 h-4" />
                Clearance Queue
              </NavLink>
              <NavLink to="/officer/history" className={linkClass}>
                <History className="w-4 h-4" />
                Department History
              </NavLink>
              <NavLink to="/verify" className={linkClass}>
                <ShieldCheck className="w-4 h-4" />
                Verify Certificate
              </NavLink>
            </nav>
          </div>
        )}

        {/* ADMIN NAVIGATION */}
        {isAdmin && (
          <div>
            <p className="px-3 text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-2">Administration</p>
            <nav className="space-y-1">
              <NavLink to="/admin/dashboard" className={linkClass}>
                <LayoutDashboard className="w-4 h-4" />
                Dashboard
              </NavLink>
              <NavLink to="/admin/students" className={linkClass}>
                <Users className="w-4 h-4" />
                Student Records
              </NavLink>
              <NavLink to="/admin/import" className={linkClass}>
                <Upload className="w-4 h-4" />
                Bulk Student Import
              </NavLink>
              <NavLink to="/admin/departments" className={linkClass}>
                <Building2 className="w-4 h-4" />
                Departments
              </NavLink>
              <NavLink to="/admin/officers" className={linkClass}>
                <UserCheck className="w-4 h-4" />
                Clearance Officers
              </NavLink>
              <NavLink to="/admin/ndc" className={linkClass}>
                <FileCheck2 className="w-4 h-4" />
                NDC Request Monitor
              </NavLink>
              <NavLink to="/admin/certificates" className={linkClass}>
                <Award className="w-4 h-4" />
                Certificates
              </NavLink>
              <NavLink to="/verify" className={linkClass}>
                <ShieldCheck className="w-4 h-4 text-emerald-500" />
                Verify Certificate
              </NavLink>
              <NavLink to="/admin/reports" className={linkClass}>
                <BarChart3 className="w-4 h-4" />
                Reports & Analytics
              </NavLink>
              <NavLink to="/admin/audit-logs" className={linkClass}>
                <FileSpreadsheet className="w-4 h-4" />
                Audit Logs
              </NavLink>
              {role === 'SUPER_ADMIN' && (
                <NavLink to="/admin/settings" className={linkClass}>
                  <Settings className="w-4 h-4" />
                  System Settings
                </NavLink>
              )}
            </nav>
          </div>
        )}
      </div>

      {/* FOOTER INFO */}
      <div className="pt-4 border-t border-slate-200 text-center">
        <p className="text-[11px] font-semibold text-slate-500">MCE Autonomous Portal</p>
        <p className="text-[10px] text-slate-400">v1.0.0 • Production Ready</p>
      </div>
    </aside>
  );
};
