import React, { useState } from 'react';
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
  ShieldCheck,
  ChevronLeft,
  ChevronRight
} from 'lucide-react';

export const Sidebar: React.FC = () => {
  const { user } = useAuthStore();
  const [collapsed, setCollapsed] = useState(true);
  const role = user?.role;

  const isAdmin = role === 'SUPER_ADMIN' || role === 'ADMIN';
  const isOfficer = role === 'DEPARTMENT_OFFICER' || role === 'HOD';
  const isStudent = role === 'STUDENT';

  const deptObj = user?.departmentId as any;
  const officerDeptObj = user?.officerProfile?.departmentIds?.[0] as any;
  const deptLabel =
    officerDeptObj?.name ||
    (typeof deptObj === 'object' ? deptObj?.name : undefined) ||
    (role === 'HOD' ? 'Teaching Dept Desk' : 'Clearance Desk');

  const linkClass = ({ isActive }: { isActive: boolean }) =>
    `nav-item ${isActive ? 'active' : ''}`;

  return (
    <aside className={`sidebar ${collapsed ? 'collapsed' : ''}`}>
      {/* Brand Header */}
      <div className="sb-brand">
        <img src="/mce_logo.png" alt="MCE Logo" className="w-11 h-11 object-contain flex-shrink-0" />
        <div className="brand-text">
          <div className="t1">NDC System</div>
          <div className="t2">Malnad College</div>
        </div>
      </div>

      {/* Navigation */}
      <nav className="sb-nav">
        {/* STUDENT NAVIGATION */}
        {isStudent && (
          <div>
            <div className="sb-section-label">Student Portal</div>
            <NavLink to="/student/dashboard" className={linkClass}>
              <LayoutDashboard className="w-4.5 h-4.5 flex-shrink-0" />
              <span className="label">Clearance Status</span>
            </NavLink>
            <NavLink to="/student/certificates" className={linkClass}>
              <Award className="w-4.5 h-4.5 flex-shrink-0" />
              <span className="label">My Certificates</span>
            </NavLink>
          </div>
        )}

        {/* OFFICER / HOD NAVIGATION */}
        {isOfficer && (
          <div>
            <div className="sb-section-label truncate" title={deptLabel}>
              {deptLabel}
            </div>
            {role === 'HOD' ? (
              <>
                <NavLink to="/teaching-departments" className={linkClass}>
                  <Building2 className="w-4.5 h-4.5 flex-shrink-0 text-blue-600" />
                  <span className="label">Academic Department</span>
                </NavLink>
                <NavLink to="/officer/clearances" className={linkClass}>
                  <FileCheck2 className="w-4.5 h-4.5 flex-shrink-0" />
                  <span className="label">Clearance Queue</span>
                </NavLink>
                <NavLink to="/officer/history" className={linkClass}>
                  <History className="w-4.5 h-4.5 flex-shrink-0" />
                  <span className="label">Clearance History</span>
                </NavLink>
              </>
            ) : (
              <>
                <NavLink to="/officer/dashboard" className={linkClass}>
                  <LayoutDashboard className="w-4.5 h-4.5 flex-shrink-0" />
                  <span className="label">Overview</span>
                </NavLink>
                <NavLink to="/officer/clearances" className={linkClass}>
                  <FileCheck2 className="w-4.5 h-4.5 flex-shrink-0" />
                  <span className="label">Clearance Queue</span>
                </NavLink>
                <NavLink to="/officer/history" className={linkClass}>
                  <History className="w-4.5 h-4.5 flex-shrink-0" />
                  <span className="label">Department History</span>
                </NavLink>
              </>
            )}
          </div>
        )}

        {/* ADMIN NAVIGATION */}
        {isAdmin && (
          <div>
            <div className="sb-section-label">Administration</div>
            <NavLink to="/admin/dashboard" className={linkClass}>
              <LayoutDashboard className="w-4.5 h-4.5 flex-shrink-0" />
              <span className="label">Dashboard</span>
            </NavLink>
            <NavLink to="/admin/students" className={linkClass}>
              <Users className="w-4.5 h-4.5 flex-shrink-0" />
              <span className="label">Student Records</span>
            </NavLink>
            <NavLink to="/admin/import" className={linkClass}>
              <Upload className="w-4.5 h-4.5 flex-shrink-0" />
              <span className="label">Bulk Student Import</span>
            </NavLink>
            <NavLink to="/admin/departments" className={linkClass}>
              <Building2 className="w-4.5 h-4.5 flex-shrink-0" />
              <span className="label">Departments</span>
            </NavLink>
            <NavLink to="/admin/officers" className={linkClass}>
              <UserCheck className="w-4.5 h-4.5 flex-shrink-0" />
              <span className="label">Clearance Officers</span>
            </NavLink>
            <NavLink to="/admin/ndc" className={linkClass}>
              <FileCheck2 className="w-4.5 h-4.5 flex-shrink-0" />
              <span className="label">NDC Request Monitor</span>
            </NavLink>
            <NavLink to="/admin/certificates" className={linkClass}>
              <Award className="w-4.5 h-4.5 flex-shrink-0" />
              <span className="label">Certificates</span>
            </NavLink>
            <NavLink to="/admin/reports" className={linkClass}>
              <BarChart3 className="w-4.5 h-4.5 flex-shrink-0" />
              <span className="label">Reports & Analytics</span>
            </NavLink>
            <NavLink to="/admin/audit-logs" className={linkClass}>
              <FileSpreadsheet className="w-4.5 h-4.5 flex-shrink-0" />
              <span className="label">Audit Logs</span>
            </NavLink>
            {role === 'SUPER_ADMIN' && (
              <NavLink to="/admin/settings" className={linkClass}>
                <Settings className="w-4.5 h-4.5 flex-shrink-0" />
                <span className="label">System Settings</span>
              </NavLink>
            )}
          </div>
        )}
      </nav>

      {/* Collapse Footer */}
      <div className="sb-footer">
        <button className="collapse-btn" onClick={() => setCollapsed(!collapsed)}>
          {collapsed ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
          <span className="label">{collapsed ? 'Expand' : 'Collapse'}</span>
        </button>
      </div>
    </aside>
  );
};
