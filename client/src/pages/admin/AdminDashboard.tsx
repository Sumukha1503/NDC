import React, { useEffect, useState } from 'react';
import api from '../../services/api';
import { StatCard } from '../../components/StatCard';
import { Users, FileCheck2, Award, Building2, CheckCircle2, Clock, AlertTriangle, XCircle } from 'lucide-react';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, PieChart, Pie, Cell } from 'recharts';

export const AdminDashboard: React.FC = () => {
  const [stats, setStats] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchStats();
  }, []);

  const fetchStats = async () => {
    try {
      const response = await api.get('/reports/dashboard');
      setStats(response.data.stats);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return <div className="p-8 text-center text-slate-500 font-semibold">Loading admin dashboard metrics...</div>;
  }

  const { students, requests, certificates, departmentStats } = stats || {};

  const pieData = [
    { name: 'Approved', value: requests?.approved || 0, color: '#10b981' },
    { name: 'In Progress', value: requests?.inProgress || 0, color: '#f59e0b' },
    { name: 'Blocked (Dues)', value: requests?.blocked || 0, color: '#f43f5e' }
  ];

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-extrabold text-slate-900">Institutional Dashboard</h2>
        <p className="text-xs text-slate-500">Real-time overview of student clearances, NDC approvals, and department metrics</p>
      </div>

      {/* Top Metric Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          title="Total Students"
          value={students?.total || 0}
          subtitle={`${students?.active || 0} active accounts`}
          icon={<Users className="w-6 h-6" />}
          color="blue"
        />
        <StatCard
          title="NDC Requests"
          value={requests?.total || 0}
          subtitle={`${requests?.approved || 0} cleared`}
          icon={<FileCheck2 className="w-6 h-6" />}
          color="amber"
        />
        <StatCard
          title="Issued Certificates"
          value={certificates?.valid || 0}
          subtitle={`${certificates?.revoked || 0} revoked`}
          icon={<Award className="w-6 h-6" />}
          color="emerald"
        />
        <StatCard
          title="Blocked Requests"
          value={requests?.blocked || 0}
          subtitle="Dues pending clearance"
          icon={<XCircle className="w-6 h-6" />}
          color="rose"
        />
      </div>

      {/* Recharts Analytics Section */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Department Completion Bar Chart */}
        <div className="lg:col-span-2 bg-white p-6 rounded-2xl border border-slate-200 shadow-sm space-y-4">
          <h3 className="text-base font-bold text-slate-900">Department Clearance Completion Rate</h3>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={departmentStats}>
                <XAxis dataKey="code" stroke="#64748b" fontSize={12} />
                <YAxis stroke="#64748b" fontSize={12} domain={[0, 100]} unit="%" />
                <Tooltip
                  formatter={(value: any) => [`${value}%`, 'Completion Rate']}
                  contentStyle={{ backgroundColor: '#0f172a', borderRadius: '8px', color: '#fff', fontSize: '12px' }}
                />
                <Bar dataKey="completionPercentage" fill="#3b82f6" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Request Status Distribution Pie Chart */}
        <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm space-y-4 flex flex-col justify-between">
          <h3 className="text-base font-bold text-slate-900">NDC Request Breakdown</h3>
          <div className="h-48 relative flex items-center justify-center">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie data={pieData} dataKey="value" nameKey="name" cx="50%" cy="50%" innerRadius={50} outerRadius={70} paddingAngle={4}>
                  {pieData.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={entry.color} />
                  ))}
                </Pie>
                <Tooltip />
              </PieChart>
            </ResponsiveContainer>
          </div>
          <div className="grid grid-cols-3 gap-2 text-center text-xs font-semibold pt-2 border-t border-slate-100">
            {pieData.map((item) => (
              <div key={item.name}>
                <span className="block text-[10px] text-slate-400 font-bold uppercase">{item.name}</span>
                <span className="text-sm font-extrabold" style={{ color: item.color }}>{item.value}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Department Breakdown Table */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="p-5 border-b border-slate-100">
          <h3 className="text-base font-bold text-slate-900">Departmental Clearance Bottlenecks</h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 font-bold uppercase tracking-wider">
              <tr>
                <th className="p-4">Department</th>
                <th className="p-4">Code</th>
                <th className="p-4">Total Assigned</th>
                <th className="p-4">Cleared</th>
                <th className="p-4">Dues Pending</th>
                <th className="p-4">On Hold</th>
                <th className="p-4">Completion %</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {departmentStats?.map((dept: any) => (
                <tr key={dept.departmentId} className="hover:bg-slate-50/80 transition-colors">
                  <td className="p-4 font-bold text-slate-900">{dept.name}</td>
                  <td className="p-4 font-mono font-bold text-blue-600">{dept.code}</td>
                  <td className="p-4 font-semibold text-slate-700">{dept.total}</td>
                  <td className="p-4 font-bold text-emerald-600">{dept.cleared}</td>
                  <td className="p-4 font-bold text-rose-600">{dept.due}</td>
                  <td className="p-4 font-bold text-indigo-600">{dept.onHold}</td>
                  <td className="p-4">
                    <div className="flex items-center gap-2">
                      <div className="flex-1 h-2 bg-slate-100 rounded-full overflow-hidden">
                        <div className="h-full bg-blue-600 rounded-full" style={{ width: `${dept.completionPercentage}%` }} />
                      </div>
                      <span className="font-bold text-slate-800">{dept.completionPercentage}%</span>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
