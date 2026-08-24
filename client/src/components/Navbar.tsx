import React, { useState } from 'react';
import { useAuthStore } from '../store/useAuthStore';
import { LogOut, Search, ChevronDown } from 'lucide-react';
import { useNavigate, useLocation } from 'react-router-dom';

export const Navbar: React.FC = () => {
  const { user, logout } = useAuthStore();
  const navigate = useNavigate();
  const location = useLocation();
  const [userMenuOpen, setUserMenuOpen] = useState(false);

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  // Derive breadcrumb text from current path
  const getBreadcrumb = () => {
    const path = location.pathname;
    if (path.includes('/admin/dashboard')) return 'Dashboard';
    if (path.includes('/admin/students')) return 'Student Records';
    if (path.includes('/admin/import')) return 'Import Students';
    if (path.includes('/admin/departments')) return 'Departments';
    if (path.includes('/admin/officers')) return 'Clearance Officers';
    if (path.includes('/admin/ndc')) return 'NDC Request Monitor';
    if (path.includes('/admin/certificates')) return 'Certificates';
    if (path.includes('/admin/reports')) return 'Reports & Analytics';
    if (path.includes('/admin/audit-logs')) return 'Audit Logs';
    if (path.includes('/admin/settings')) return 'System Settings';
    if (path.includes('/officer/dashboard')) return 'Overview';
    if (path.includes('/officer/clearances')) return 'Clearance Queue';
    if (path.includes('/officer/history')) return 'Department History';
    if (path.includes('/teaching-departments')) return 'Teaching Departments';
    if (path.includes('/student/dashboard')) return 'Clearance Status';
    if (path.includes('/student/certificates')) return 'My Certificates';
    if (path.includes('/verify')) return 'Verify Certificate';
    return 'Portal';
  };

  const userInitials = user?.name
    ? user.name.split(' ').map((n) => n[0]).slice(0, 2).join('').toUpperCase()
    : 'US';

  return (
    <header className="topbar">
      {/* Breadcrumb */}
      <div className="breadcrumb">
        <span>NDC System</span> / <b>{getBreadcrumb()}</b>
      </div>

      {/* Topbar Right */}
      <div className="topbar-right">
        {/* Search box */}
        <div className="search-box hidden sm:flex">
          <Search className="w-4 h-4 text-slate-400" />
          <input
            placeholder="Search students, USN, certificates…"
            className="w-full border-none bg-transparent outline-none text-xs text-slate-900"
          />
          <kbd>⌘K</kbd>
        </div>

        {/* User Chip & Dropdown Menu */}
        {user && (
          <div className="dropdown relative">
            <div
              onClick={() => setUserMenuOpen(!userMenuOpen)}
              className="user-chip flex items-center gap-2 cursor-pointer p-1 rounded-full hover:bg-slate-100 transition-colors"
            >
              <div className="avatar">{userInitials}</div>
              <div className="user-meta hidden md:block text-left">
                <div className="name font-bold text-xs leading-tight">{user.name}</div>
                <div className="role text-[10px] text-slate-500">{user.role.replace('_', ' ')}</div>
              </div>
              <ChevronDown className="w-3.5 h-3.5 text-slate-400 hidden md:block" />
            </div>

            {userMenuOpen && (
              <div className="menu open absolute right-0 top-full mt-2 w-48 bg-white border border-slate-200 rounded-xl shadow-xl p-1 z-50">
                <div className="px-3 py-2 border-b border-slate-100">
                  <p className="text-xs font-bold text-slate-900">{user.name}</p>
                  <p className="text-[10px] text-slate-500 truncate">{user.email}</p>
                </div>
                <button
                  onClick={handleLogout}
                  className="w-full text-left px-3 py-2 text-xs font-semibold text-rose-600 hover:bg-rose-50 rounded-lg flex items-center gap-2 transition-colors mt-1"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  Sign Out
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    </header>
  );
};
