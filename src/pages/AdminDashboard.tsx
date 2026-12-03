import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Users,
  UserCheck,
  UserX,
  Clock,
  CalendarOff,
  TrendingUp,
  Plus,
  FileBarChart2,
  CalendarCheck,
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  PieChart,
  Pie,
  Cell,
  Legend,
} from 'recharts';
import { api } from '../lib/api';
import { Badge } from '../components/Badge';
import type { AttendanceRecord } from '../types';

interface AdminDashboardData {
  kpis: {
    totalEmployees: number;
    presentToday: number;
    absentToday: number;
    lateToday: number;
    onLeaveToday: number;
    attendancePercentage: number;
    pendingLeaves: number;
  };
  weeklyOverview: { date: string; present: number; absent: number; late: number }[];
  departmentStats: { department: string; total: number; present: number }[];
  recentActivity: AttendanceRecord[];
  todayList: AttendanceRecord[];
}

export function AdminDashboard() {
  const [data, setData] = useState<AdminDashboardData | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api<AdminDashboardData>('/api/dashboard/admin')
      .then(setData)
      .finally(() => setLoading(false));
  }, []);

  if (loading || !data) {
    return <div className="py-16 text-center text-sm text-slate-500">Loading dashboard analytics...</div>;
  }

  const { kpis, weeklyOverview, departmentStats, recentActivity, todayList } = data;

  const pieData = [
    { name: 'Present', value: Math.max(0, kpis.presentToday - kpis.lateToday), color: '#10b981' },
    { name: 'Late', value: kpis.lateToday, color: '#f59e0b' },
    { name: 'On Leave', value: kpis.onLeaveToday, color: '#6366f1' },
    { name: 'Absent', value: kpis.absentToday, color: '#f43f5e' },
  ].filter((d) => d.value > 0);

  const statCards = [
    { label: 'Total Employees', value: kpis.totalEmployees, icon: Users, color: 'text-navy-900 bg-navy-50' },
    { label: 'Present Today', value: kpis.presentToday, icon: UserCheck, color: 'text-emerald-700 bg-emerald-50' },
    { label: 'Absent Today', value: kpis.absentToday, icon: UserX, color: 'text-rose-700 bg-rose-50' },
    { label: 'Late Arrivals', value: kpis.lateToday, icon: Clock, color: 'text-amber-700 bg-amber-50' },
    { label: 'On Leave', value: kpis.onLeaveToday, icon: CalendarOff, color: 'text-indigo-700 bg-indigo-50' },
    { label: 'Attendance Rate', value: `${kpis.attendancePercentage}%`, icon: TrendingUp, color: 'text-blue-700 bg-blue-50' },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight">Admin Dashboard</h1>
          <p className="text-sm text-slate-500">Real-time workforce attendance overview & analytics</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link to="/employees" className="btn-secondary">
            <Plus className="w-4 h-4" />
            Add Employee
          </Link>
          <Link to="/attendance" className="btn-secondary">
            <CalendarCheck className="w-4 h-4" />
            Mark Attendance
          </Link>
          <Link to="/reports" className="btn-primary">
            <FileBarChart2 className="w-4 h-4" />
            Reports
          </Link>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
        {statCards.map((c) => {
          const Icon = c.icon;
          return (
            <div key={c.label} className="card p-4">
              <div className="flex items-center justify-between mb-3">
                <span className="text-xs font-medium text-slate-500">{c.label}</span>
                <div className={`w-8 h-8 rounded-lg flex items-center justify-center ${c.color}`}>
                  <Icon className="w-4 h-4" />
                </div>
              </div>
              <div className="text-2xl font-bold text-slate-900">{c.value}</div>
            </div>
          );
        })}
      </div>

      {/* Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="card p-5 lg:col-span-2">
          <h2 className="text-base font-semibold text-slate-900 mb-4">Weekly Attendance Overview</h2>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={weeklyOverview}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                <XAxis dataKey="date" tick={{ fontSize: 12, fill: '#64748b' }} />
                <YAxis tick={{ fontSize: 12, fill: '#64748b' }} />
                <Tooltip />
                <Legend />
                <Bar dataKey="present" name="Present" fill="#102a43" radius={[4, 4, 0, 0]} />
                <Bar dataKey="late" name="Late" fill="#f59e0b" radius={[4, 4, 0, 0]} />
                <Bar dataKey="absent" name="Absent" fill="#f43f5e" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="card p-5">
          <h2 className="text-base font-semibold text-slate-900 mb-4">Today's Breakdown</h2>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie data={pieData} dataKey="value" nameKey="name" innerRadius={52} outerRadius={80} paddingAngle={3}>
                  {pieData.map((entry) => (
                    <Cell key={entry.name} fill={entry.color} />
                  ))}
                </Pie>
                <Tooltip />
                <Legend />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Department Chart & Recent Activity */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="card p-5">
          <h2 className="text-base font-semibold text-slate-900 mb-4">Department-wise Attendance</h2>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={departmentStats} layout="vertical">
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" horizontal={false} />
                <XAxis type="number" tick={{ fontSize: 12, fill: '#64748b' }} />
                <YAxis dataKey="department" type="category" width={120} tick={{ fontSize: 12, fill: '#475569' }} />
                <Tooltip />
                <Bar dataKey="present" name="Present Today" fill="#2563eb" radius={[0, 4, 4, 0]} />
                <Bar dataKey="total" name="Total Staff" fill="#cbd5e1" radius={[0, 4, 4, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="card p-5">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-base font-semibold text-slate-900">Recent Attendance Activity</h2>
            <Link to="/attendance-history" className="text-xs font-medium text-blue-600 hover:underline">
              View all
            </Link>
          </div>
          <div className="divide-y divide-slate-100">
            {recentActivity.slice(0, 6).map((item) => (
              <div key={item.id} className="py-2.5 flex items-center justify-between gap-3">
                <div>
                  <div className="text-sm font-medium text-slate-900">{item.full_name}</div>
                  <div className="text-xs text-slate-500">
                    {item.department_name} • {item.date} {item.check_in ? `• In: ${item.check_in}` : ''}
                  </div>
                </div>
                <Badge label={item.status} />
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Today's Attendance Table */}
      <div className="card overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
          <h2 className="text-base font-semibold text-slate-900">Today's Employee Attendance</h2>
          <span className="text-xs text-slate-500">{todayList.length} records</span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-slate-50 text-slate-600 text-xs uppercase">
              <tr>
                <th className="px-5 py-3">Employee</th>
                <th className="px-5 py-3">Department</th>
                <th className="px-5 py-3">Check In</th>
                <th className="px-5 py-3">Check Out</th>
                <th className="px-5 py-3">Hours</th>
                <th className="px-5 py-3">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {todayList.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-5 py-8 text-center text-slate-400">
                    No attendance records logged yet for today.
                  </td>
                </tr>
              ) : (
                todayList.map((row) => (
                  <tr key={row.id} className="hover:bg-slate-50/70">
                    <td className="px-5 py-3 font-medium text-slate-900">
                      {row.full_name}
                      <span className="block text-xs text-slate-400 font-normal">{row.employee_code}</span>
                    </td>
                    <td className="px-5 py-3 text-slate-600">{row.department_name}</td>
                    <td className="px-5 py-3 text-slate-700">{row.check_in || '—'}</td>
                    <td className="px-5 py-3 text-slate-700">{row.check_out || '—'}</td>
                    <td className="px-5 py-3 text-slate-700">{row.working_hours ? `${row.working_hours}h` : '—'}</td>
                    <td className="px-5 py-3">
                      <Badge label={row.status} />
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
