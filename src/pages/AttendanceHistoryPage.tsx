import { useEffect, useState } from 'react';
import { api } from '../lib/api';
import { Badge } from '../components/Badge';
import type { AttendanceRecord } from '../types';

export function AttendanceHistoryPage() {
  const [records, setRecords] = useState<AttendanceRecord[]>([]);
  const [statusFilter, setStatusFilter] = useState('');
  const [page, setPage] = useState(1);
  const pageSize = 15;

  useEffect(() => {
    const params = new URLSearchParams();
    if (statusFilter) params.set('status', statusFilter);
    api<AttendanceRecord[]>(`/api/attendance?${params.toString()}`).then((data) => {
      setRecords(data);
      setPage(1);
    });
  }, [statusFilter]);

  const totalPages = Math.max(1, Math.ceil(records.length / pageSize));
  const paginated = records.slice((page - 1) * pageSize, page * pageSize);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight">Attendance History</h1>
          <p className="text-sm text-slate-500">Complete log of daily check-ins, check-outs, and working hours</p>
        </div>
        <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="input sm:w-48">
          <option value="">All Statuses</option>
          <option value="Present">Present</option>
          <option value="Late">Late</option>
          <option value="Half Day">Half Day</option>
          <option value="Absent">Absent</option>
          <option value="On Leave">On Leave</option>
        </select>
      </div>

      <div className="card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-slate-50 text-slate-600 text-xs uppercase">
              <tr>
                <th className="px-5 py-3">Date</th>
                <th className="px-5 py-3">Employee</th>
                <th className="px-5 py-3">Check In</th>
                <th className="px-5 py-3">Check Out</th>
                <th className="px-5 py-3">Hours</th>
                <th className="px-5 py-3">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {paginated.map((r) => (
                <tr key={r.id} className="hover:bg-slate-50/70">
                  <td className="px-5 py-3 font-medium text-slate-900">{r.date}</td>
                  <td className="px-5 py-3 text-slate-700">{r.full_name}</td>
                  <td className="px-5 py-3">{r.check_in || '—'}</td>
                  <td className="px-5 py-3">{r.check_out || '—'}</td>
                  <td className="px-5 py-3">{r.working_hours ? `${r.working_hours}h` : '—'}</td>
                  <td className="px-5 py-3"><Badge label={r.status} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="px-5 py-3 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
          <span>Page {page} of {totalPages} ({records.length} records)</span>
          <div className="flex gap-2">
            <button disabled={page <= 1} onClick={() => setPage(page - 1)} className="btn-secondary py-1 px-3 text-xs">Prev</button>
            <button disabled={page >= totalPages} onClick={() => setPage(page + 1)} className="btn-secondary py-1 px-3 text-xs">Next</button>
          </div>
        </div>
      </div>
    </div>
  );
}
