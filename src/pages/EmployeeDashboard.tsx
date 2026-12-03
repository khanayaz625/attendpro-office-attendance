import { useEffect, useState } from 'react';
import { LogIn, LogOut, Clock, CalendarCheck, AlertTriangle, CalendarOff } from 'lucide-react';
import { api } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { Badge } from '../components/Badge';
import type { AttendanceRecord, LeaveRequest } from '../types';

interface EmployeeDashboardData {
  today: AttendanceRecord | null;
  summary: {
    present: number;
    late: number;
    halfDay: number;
    absent: number;
    onLeave: number;
    totalHours: number;
    overtimeHours: number;
  };
  recentAttendance: AttendanceRecord[];
  recentLeaves: LeaveRequest[];
}

export function EmployeeDashboard() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const [data, setData] = useState<EmployeeDashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [acting, setActing] = useState(false);

  const load = () => {
    api<EmployeeDashboardData>('/api/dashboard/employee')
      .then(setData)
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    load();
  }, []);

  const handleCheckIn = async () => {
    setActing(true);
    try {
      await api('/api/attendance/check-in', { method: 'POST' });
      showToast('Checked in successfully');
      load();
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Check-in failed', 'error');
    } finally {
      setActing(false);
    }
  };

  const handleCheckOut = async () => {
    setActing(true);
    try {
      await api('/api/attendance/check-out', { method: 'POST' });
      showToast('Checked out successfully');
      load();
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Check-out failed', 'error');
    } finally {
      setActing(false);
    }
  };

  if (loading || !data) {
    return <div className="py-16 text-center text-sm text-slate-500">Loading your dashboard...</div>;
  }

  const { today, summary, recentAttendance, recentLeaves } = data;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900 tracking-tight">Welcome, {user?.name}</h1>
        <p className="text-sm text-slate-500">
          {user?.employee?.designation} • {user?.employee?.department_name} ({user?.employee?.employee_code})
        </p>
      </div>

      {/* Today's Check-in / Check-out Card */}
      <div className="card p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-gradient-to-r from-navy-900 to-navy-800 text-white border-0">
        <div>
          <div className="text-xs uppercase tracking-wider text-navy-200 font-medium">Today's Attendance</div>
          <div className="text-xl font-bold mt-1 flex items-center gap-3">
            {today ? (
              <>
                <span>Status: {today.status}</span>
                {today.check_in && <span className="text-sm font-normal text-navy-200">In: {today.check_in}</span>}
                {today.check_out && <span className="text-sm font-normal text-navy-200">Out: {today.check_out}</span>}
              </>
            ) : (
              'Not Checked In Yet'
            )}
          </div>
        </div>
        <div className="flex gap-3">
          {!today?.check_in && (
            <button
              onClick={handleCheckIn}
              disabled={acting}
              className="px-4 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-600 text-white text-sm font-semibold flex items-center gap-2 transition-colors"
            >
              <LogIn className="w-4 h-4" />
              Check In
            </button>
          )}
          {today?.check_in && !today?.check_out && (
            <button
              onClick={handleCheckOut}
              disabled={acting}
              className="px-4 py-2.5 rounded-xl bg-rose-500 hover:bg-rose-600 text-white text-sm font-semibold flex items-center gap-2 transition-colors"
            >
              <LogOut className="w-4 h-4" />
              Check Out
            </button>
          )}
        </div>
      </div>

      {/* Monthly Summary */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="card p-4">
          <div className="flex items-center justify-between text-xs text-slate-500 mb-2">
            <span>Present Days (Month)</span>
            <CalendarCheck className="w-4 h-4 text-emerald-600" />
          </div>
          <div className="text-2xl font-bold text-slate-900">{summary.present}</div>
        </div>
        <div className="card p-4">
          <div className="flex items-center justify-between text-xs text-slate-500 mb-2">
            <span>Total Working Hours</span>
            <Clock className="w-4 h-4 text-blue-600" />
          </div>
          <div className="text-2xl font-bold text-slate-900">{summary.totalHours}h</div>
        </div>
        <div className="card p-4">
          <div className="flex items-center justify-between text-xs text-slate-500 mb-2">
            <span>Late Arrivals</span>
            <AlertTriangle className="w-4 h-4 text-amber-600" />
          </div>
          <div className="text-2xl font-bold text-slate-900">{summary.late}</div>
        </div>
        <div className="card p-4">
          <div className="flex items-center justify-between text-xs text-slate-500 mb-2">
            <span>Overtime Hours</span>
            <CalendarOff className="w-4 h-4 text-indigo-600" />
          </div>
          <div className="text-2xl font-bold text-slate-900">{summary.overtimeHours}h</div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="card p-5">
          <h2 className="text-base font-semibold text-slate-900 mb-4">Recent Attendance</h2>
          <div className="divide-y divide-slate-100">
            {recentAttendance.map((r) => (
              <div key={r.id} className="py-2.5 flex items-center justify-between text-sm">
                <div>
                  <div className="font-medium text-slate-900">{r.date}</div>
                  <div className="text-xs text-slate-500">
                    In: {r.check_in || '—'} • Out: {r.check_out || '—'} • {r.working_hours || 0}h
                  </div>
                </div>
                <Badge label={r.status} />
              </div>
            ))}
          </div>
        </div>

        <div className="card p-5">
          <h2 className="text-base font-semibold text-slate-900 mb-4">My Leave Applications</h2>
          <div className="divide-y divide-slate-100">
            {recentLeaves.length === 0 ? (
              <div className="py-8 text-center text-sm text-slate-400">No leave requests submitted.</div>
            ) : (
              recentLeaves.map((l) => (
                <div key={l.id} className="py-2.5 flex items-center justify-between text-sm">
                  <div>
                    <div className="font-medium text-slate-900">{l.leave_type} ({l.days_count}d)</div>
                    <div className="text-xs text-slate-500">{l.start_date} to {l.end_date}</div>
                  </div>
                  <Badge label={l.status} />
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
