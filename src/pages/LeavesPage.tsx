import React, { useEffect, useState } from 'react';
import { Plus, Check, X } from 'lucide-react';
import { api } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { Badge } from '../components/Badge';
import { Modal } from '../components/Modal';
import type { LeaveRequest } from '../types';

export function LeavesPage() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const [leaves, setLeaves] = useState<LeaveRequest[]>([]);
  const [statusFilter, setStatusFilter] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState({
    leave_type: 'Annual Leave',
    start_date: new Date().toISOString().split('T')[0],
    end_date: new Date().toISOString().split('T')[0],
    reason: '',
  });

  const isAdmin = user?.role === 'super_admin' || user?.role === 'admin';

  const load = () => {
    const params = statusFilter ? `?status=${statusFilter}` : '';
    api<LeaveRequest[]>(`/api/leaves${params}`).then(setLeaves);
  };

  useEffect(() => {
    load();
  }, [statusFilter]);

  const handleApply = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api('/api/leaves', { method: 'POST', body: JSON.stringify(form) });
      showToast('Leave application submitted');
      setModalOpen(false);
      setForm({ ...form, reason: '' });
      load();
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Failed to apply', 'error');
    }
  };

  const handleReview = async (id: number, status: 'Approved' | 'Rejected') => {
    await api(`/api/leaves/${id}`, {
      method: 'PUT',
      body: JSON.stringify({ status, review_notes: `${status} by ${user?.name}` }),
    });
    showToast(`Leave ${status.toLowerCase()}`);
    load();
  };

  const stats = {
    pending: leaves.filter((l) => l.status === 'Pending').length,
    approved: leaves.filter((l) => l.status === 'Approved').length,
    rejected: leaves.filter((l) => l.status === 'Rejected').length,
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight">Leave Management</h1>
          <p className="text-sm text-slate-500">Apply for leave, track approvals, and manage time off</p>
        </div>
        <button onClick={() => setModalOpen(true)} className="btn-primary">
          <Plus className="w-4 h-4" />
          Apply for Leave
        </button>
      </div>

      <div className="grid grid-cols-3 gap-4">
        <div className="card p-4">
          <div className="text-xs text-slate-500">Pending Requests</div>
          <div className="text-2xl font-bold text-amber-600 mt-1">{stats.pending}</div>
        </div>
        <div className="card p-4">
          <div className="text-xs text-slate-500">Approved</div>
          <div className="text-2xl font-bold text-emerald-600 mt-1">{stats.approved}</div>
        </div>
        <div className="card p-4">
          <div className="text-xs text-slate-500">Rejected</div>
          <div className="text-2xl font-bold text-rose-600 mt-1">{stats.rejected}</div>
        </div>
      </div>

      <div className="flex justify-end">
        <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="input sm:w-48">
          <option value="">All Requests</option>
          <option value="Pending">Pending</option>
          <option value="Approved">Approved</option>
          <option value="Rejected">Rejected</option>
        </select>
      </div>

      <div className="card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-slate-50 text-slate-600 text-xs uppercase">
              <tr>
                <th className="px-5 py-3">Employee</th>
                <th className="px-5 py-3">Leave Type</th>
                <th className="px-5 py-3">Dates</th>
                <th className="px-5 py-3">Days</th>
                <th className="px-5 py-3">Reason</th>
                <th className="px-5 py-3">Status</th>
                {isAdmin && <th className="px-5 py-3 text-right">Actions</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {leaves.length === 0 ? (
                <tr><td colSpan={7} className="px-5 py-8 text-center text-slate-400">No leave requests found.</td></tr>
              ) : (
                leaves.map((l) => (
                  <tr key={l.id} className="hover:bg-slate-50/70">
                    <td className="px-5 py-3">
                      <div className="font-medium text-slate-900">{l.full_name}</div>
                      <div className="text-xs text-slate-500">{l.department_name}</div>
                    </td>
                    <td className="px-5 py-3 text-slate-700">{l.leave_type}</td>
                    <td className="px-5 py-3 text-slate-600">{l.start_date} → {l.end_date}</td>
                    <td className="px-5 py-3">{l.days_count}d</td>
                    <td className="px-5 py-3 text-slate-600 max-w-xs truncate">{l.reason}</td>
                    <td className="px-5 py-3"><Badge label={l.status} /></td>
                    {isAdmin && (
                      <td className="px-5 py-3 text-right">
                        {l.status === 'Pending' && (
                          <div className="inline-flex gap-1">
                            <button onClick={() => handleReview(l.id, 'Approved')} className="p-1.5 rounded-lg text-emerald-600 hover:bg-emerald-50" title="Approve">
                              <Check className="w-4 h-4" />
                            </button>
                            <button onClick={() => handleReview(l.id, 'Rejected')} className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-50" title="Reject">
                              <X className="w-4 h-4" />
                            </button>
                          </div>
                        )}
                      </td>
                    )}
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="Apply for Leave">
        <form onSubmit={handleApply} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Leave Type</label>
            <select value={form.leave_type} onChange={(e) => setForm({ ...form, leave_type: e.target.value })} className="input">
              <option value="Annual Leave">Annual Leave</option>
              <option value="Sick Leave">Sick Leave</option>
              <option value="Personal Leave">Personal Leave</option>
              <option value="Unpaid Leave">Unpaid Leave</option>
            </select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Start Date</label>
              <input type="date" required value={form.start_date} onChange={(e) => setForm({ ...form, start_date: e.target.value })} className="input" />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">End Date</label>
              <input type="date" required value={form.end_date} onChange={(e) => setForm({ ...form, end_date: e.target.value })} className="input" />
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Reason *</label>
            <textarea required rows={3} value={form.reason} onChange={(e) => setForm({ ...form, reason: e.target.value })} className="input" placeholder="Brief reason for leave..." />
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setModalOpen(false)} className="btn-secondary">Cancel</button>
            <button type="submit" className="btn-primary">Submit Request</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
