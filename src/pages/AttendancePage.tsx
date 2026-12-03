import { useEffect, useState } from 'react';
import { BellRing, Check, X } from 'lucide-react';
import { api } from '../lib/api';
import { useToast } from '../context/ToastContext';
import { Badge } from '../components/Badge';
import type { AttendanceRecord, AttendanceStatus, Employee } from '../types';

export function AttendancePage() {
  const { showToast } = useToast();
  const [date, setDate] = useState(new Date().toISOString().split('T')[0]);
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [records, setRecords] = useState<AttendanceRecord[]>([]);
  const [alertMsg, setAlertMsg] = useState<string | null>(null);
  const [sendingAlert, setSendingAlert] = useState(false);

  const load = async () => {
    const [emps, att] = await Promise.all([
      api<Employee[]>('/api/employees?status=Active'),
      api<AttendanceRecord[]>(`/api/attendance?date=${date}`),
    ]);
    setEmployees(emps.filter((e) => (e.salary_rate ?? 0) > 0 || emps.length <= 1));
    setRecords(att);
  };

  useEffect(() => {
    load();
  }, [date]);

  const markStatus = async (emp: Employee, status: AttendanceStatus, units = 1) => {
    try {
      await api('/api/attendance', {
        method: 'POST',
        body: JSON.stringify({
          employee_id: emp.id,
          date,
          check_in: status === 'Present' ? '09:00' : null,
          check_out: status === 'Present' ? '17:30' : null,
          status,
          units_count: status === 'Present' ? units : 0,
          reason: 'Quick mobile mark',
        }),
      });
      showToast(`${emp.full_name} marked ${status}`);
      load();
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Failed to mark attendance', 'error');
    }
  };

  const handleSendAlert = async () => {
    setSendingAlert(true);
    try {
      const res = await api<{ sent: boolean; message: string }>('/api/notifications/check-unmarked', {
        method: 'POST',
      });
      setAlertMsg(res.message);
      showToast(res.message, 'success');
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Failed to send alert', 'error');
    } finally {
      setSendingAlert(false);
    }
  };

  return (
    <div className="space-y-4 max-w-2xl mx-auto">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">Mark Attendance</h1>
          <p className="text-xs sm:text-sm text-slate-500">Tap Present or Not Present for each staff member</p>
        </div>
        <input
          type="date"
          value={date}
          onChange={(e) => setDate(e.target.value)}
          className="input w-full sm:w-44"
        />
      </div>

      <button
        onClick={handleSendAlert}
        disabled={sendingAlert}
        className="w-full btn-primary py-3 text-sm justify-center"
      >
        <BellRing className="w-4 h-4" />
        {sendingAlert ? 'Checking & Sending...' : 'Send Unmarked Phone Alert'}
      </button>

      {alertMsg && (
        <div className="p-3.5 rounded-xl bg-blue-50 border border-blue-200 text-xs sm:text-sm text-blue-900">
          {alertMsg}
        </div>
      )}

      <div className="space-y-3">
        {employees.length === 0 ? (
          <div className="card p-8 text-center text-sm text-slate-400">
            No staff members found. Add them in Employees.
          </div>
        ) : (
          employees.map((emp) => {
            const rec = records.find((r) => r.employee_id === emp.id);
            const isPresent = rec?.status === 'Present';
            const isAbsent = rec?.status === 'Absent';

            return (
              <div key={emp.id} className="card p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-center justify-between sm:block">
                  <div>
                    <div className="font-semibold text-slate-900 text-base">{emp.full_name}</div>
                    <div className="text-xs text-slate-500">{emp.designation}</div>
                  </div>
                  <div className="sm:mt-1.5">
                    {rec ? <Badge label={rec.status} /> : <span className="text-xs text-slate-400">Not marked</span>}
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2 sm:flex sm:items-center">
                  <button
                    onClick={() => markStatus(emp, 'Present', emp.salary_type === 'per_unit' ? 2 : 1)}
                    className={`px-4 py-2.5 rounded-xl text-sm font-semibold flex items-center justify-center gap-1.5 border transition-colors ${
                      isPresent
                        ? 'bg-emerald-600 text-white border-emerald-600'
                        : 'bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100'
                    }`}
                  >
                    <Check className="w-4 h-4" />
                    Present
                  </button>
                  <button
                    onClick={() => markStatus(emp, 'Absent', 0)}
                    className={`px-4 py-2.5 rounded-xl text-sm font-semibold flex items-center justify-center gap-1.5 border transition-colors ${
                      isAbsent
                        ? 'bg-rose-600 text-white border-rose-600'
                        : 'bg-rose-50 text-rose-700 border-rose-200 hover:bg-rose-100'
                    }`}
                  >
                    <X className="w-4 h-4" />
                    Not Present
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
