import React, { useEffect, useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { api } from '../lib/api';
import { useToast } from '../context/ToastContext';
import { Badge } from '../components/Badge';
import { Modal } from '../components/Modal';
import type { Employee, Role, User } from '../types';

export function UsersPage() {
  const { showToast } = useToast();
  const [users, setUsers] = useState<User[]>([]);
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState({ name: '', email: '', password: '', role: 'employee' as Role, employee_id: '' });

  const load = async () => {
    const [u, e] = await Promise.all([
      api<User[]>('/api/users'),
      api<Employee[]>('/api/employees'),
    ]);
    setUsers(u);
    setEmployees(e);
  };

  useEffect(() => {
    load();
  }, []);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api('/api/users', {
        method: 'POST',
        body: JSON.stringify({ ...form, employee_id: form.employee_id ? Number(form.employee_id) : null }),
      });
      showToast('User account created');
      setModalOpen(false);
      setForm({ name: '', email: '', password: '', role: 'employee', employee_id: '' });
      load();
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Failed to create user', 'error');
    }
  };

  const toggleActive = async (u: User) => {
    await api(`/api/users/${u.id}`, {
      method: 'PUT',
      body: JSON.stringify({ is_active: u.is_active ? 0 : 1 }),
    });
    showToast('User status updated');
    load();
  };

  const changeRole = async (u: User, role: Role) => {
    await api(`/api/users/${u.id}`, { method: 'PUT', body: JSON.stringify({ role }) });
    showToast('User role updated');
    load();
  };

  const handleDelete = async (id: number) => {
    if (!confirm('Delete this user account?')) return;
    try {
      await api(`/api/users/${id}`, { method: 'DELETE' });
      showToast('User deleted');
      load();
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Delete failed', 'error');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight">User Management</h1>
          <p className="text-sm text-slate-500">Manage system access, roles, and permissions</p>
        </div>
        <button onClick={() => setModalOpen(true)} className="btn-primary">
          <Plus className="w-4 h-4" />
          Add User
        </button>
      </div>

      <div className="card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-slate-50 text-slate-600 text-xs uppercase">
              <tr>
                <th className="px-5 py-3">User</th>
                <th className="px-5 py-3">Role</th>
                <th className="px-5 py-3">Linked Employee</th>
                <th className="px-5 py-3">Status</th>
                <th className="px-5 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {users.map((u) => (
                <tr key={u.id} className="hover:bg-slate-50/70">
                  <td className="px-5 py-3">
                    <div className="font-medium text-slate-900">{u.name}</div>
                    <div className="text-xs text-slate-500">{u.email}</div>
                  </td>
                  <td className="px-5 py-3">
                    <select
                      value={u.role}
                      onChange={(e) => changeRole(u, e.target.value as Role)}
                      className="input py-1 w-36 text-xs"
                    >
                      <option value="super_admin">Super Admin</option>
                      <option value="admin">Admin / HR</option>
                      <option value="employee">Employee</option>
                    </select>
                  </td>
                  <td className="px-5 py-3 text-slate-600">{u.employee_code || '—'}</td>
                  <td className="px-5 py-3">
                    <button onClick={() => toggleActive(u)}>
                      <Badge label={u.is_active ? 'Active' : 'Inactive'} />
                    </button>
                  </td>
                  <td className="px-5 py-3 text-right">
                    <button onClick={() => handleDelete(u.id)} className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-50">
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="Create User Account">
        <form onSubmit={handleCreate} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Full Name *</label>
            <input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="input" />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Email *</label>
            <input type="email" required value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className="input" />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Password *</label>
            <input type="password" required value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} className="input" />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Role *</label>
            <select value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value as Role })} className="input">
              <option value="employee">Employee</option>
              <option value="admin">Admin / HR</option>
              <option value="super_admin">Super Admin</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Link Employee Profile</label>
            <select value={form.employee_id} onChange={(e) => setForm({ ...form, employee_id: e.target.value })} className="input">
              <option value="">None</option>
              {employees.map((emp) => (
                <option key={emp.id} value={emp.id}>{emp.full_name} ({emp.employee_code})</option>
              ))}
            </select>
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setModalOpen(false)} className="btn-secondary">Cancel</button>
            <button type="submit" className="btn-primary">Create User</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
