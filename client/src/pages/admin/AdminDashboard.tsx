import React, { useEffect, useState } from 'react';
import api from '../../services/api';
import { Users, CheckCircle2, Clock, AlertTriangle, RefreshCw } from 'lucide-react';

export const AdminDashboard: React.FC = () => {
  const [stats, setStats] = useState<any>(null);
  const [activities, setActivities] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchStats();
  }, []);

  const fetchStats = async () => {
    try {
      const [statsRes, auditRes] = await Promise.all([
        api.get('/reports/dashboard'),
        api.get('/audit-logs?limit=5')
      ]);
      setStats(statsRes.data.stats);
      setActivities(auditRes.data.logs || auditRes.data.data || []);
    } catch (err) {
      console.error('Error fetching admin dashboard:', err);
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return <div className="p-8 text-center text-slate-500 font-semibold">Loading dashboard metrics...</div>;
  }

  const { students, requests, departmentStats } = stats || {};

  return (
    <div className="space-y-6">
      {/* Section Header */}
      <div className="section-head">
        <div>
          <h1 className="page-title">Dashboard</h1>
          <p className="caption-text mt-1">Institution-wide clearance status, updated live</p>
        </div>
        <button className="btn btn-secondary" onClick={fetchStats}>
          <RefreshCw className="w-3.5 h-3.5" />
          Refresh
        </button>
      </div>

      {/* 4 Fraunces Display Stat Cards */}
      <div className="stat-row">
        <div className="stat-card">
          <div className="stat-top">
            <div className="stat-icon" style={{ background: 'var(--cobalt-50)', color: 'var(--cobalt-600)' }}>
              <Users className="w-4 h-4" />
            </div>
          </div>
          <div className="display-lg">{students?.total || 0}</div>
          <div className="caption-text mt-1">Total students</div>
        </div>

        <div className="stat-card">
          <div className="stat-top">
            <div className="stat-icon" style={{ background: 'var(--success-50)', color: 'var(--success-600)' }}>
              <CheckCircle2 className="w-4 h-4" />
            </div>
          </div>
          <div className="display-lg">{requests?.approved || 0}</div>
          <div className="caption-text mt-1">Fully cleared</div>
        </div>

        <div className="stat-card">
          <div className="stat-top">
            <div className="stat-icon" style={{ background: 'var(--warning-50)', color: 'var(--warning-600)' }}>
              <Clock className="w-4 h-4" />
            </div>
          </div>
          <div className="display-lg">{requests?.inProgress || 0}</div>
          <div className="caption-text mt-1">Pending in ≥1 dept.</div>
        </div>

        <div className="stat-card">
          <div className="stat-top">
            <div className="stat-icon" style={{ background: 'var(--danger-50)', color: 'var(--danger-600)' }}>
              <AlertTriangle className="w-4 h-4" />
            </div>
          </div>
          <div className="display-lg">{requests?.blocked || 0}</div>
          <div className="caption-text mt-1">With outstanding dues</div>
        </div>
      </div>

      {/* Two Column Section: Department Bars & Live Activity */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
        {/* Clearance by Department */}
        <div className="lg:col-span-2 card card-pad space-y-4">
          <h2 className="h2-title">Clearance by department</h2>
          <div className="space-y-3.5">
            {departmentStats?.map((dept: any) => {
              const pct = dept.completionPercentage || 0;
              const tone = pct >= 80 ? 'success' : pct >= 50 ? 'warning' : 'danger';
              return (
                <div key={dept.departmentId} className="space-y-1">
                  <div className="flex justify-between text-xs font-semibold">
                    <span className="text-slate-900">{dept.name}</span>
                    <span className="mono-text text-slate-500">{pct}%</span>
                  </div>
                  <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all duration-300"
                      style={{
                        width: `${pct}%`,
                        backgroundColor: `var(--${tone}-600)`
                      }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Recent Activity Stream */}
        <div className="card card-pad space-y-4">
          <h2 className="h2-title">Recent activity</h2>
          <div className="space-y-3.5">
            {activities.length === 0 ? (
              <p className="caption-text">No recent activity logs.</p>
            ) : (
              activities.map((act: any) => (
                <div key={act._id} className="flex gap-2.5 items-start text-xs">
                  <div
                    className="w-2 h-2 rounded-full mt-1.5 shrink-0"
                    style={{ background: 'var(--cobalt-600)' }}
                  />
                  <div>
                    <div className="font-semibold text-slate-900 leading-tight">
                      {act.action || act.details}
                    </div>
                    <div className="caption-text text-slate-400">
                      {act.createdAt ? new Date(act.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : 'Just now'}
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
