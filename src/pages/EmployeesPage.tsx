import React, { useEffect, useState } from 'react';
import { Plus, Search, Pencil, Trash2, Eye } from 'lucide-react';
import { api } from '../lib/api';
import { useToast } from '../context/ToastContext';
import { Badge } from '../components/Badge';
import { Modal } from '../components/Modal';
import type { Department, Employee } from '../types';

const EMPTY_FORM = {
  employee_code: '',
  full_name: '',
  email: '',
  phone: '',
  department_id: '',
  designation: '',
  joining_date: new Date().toISOString().split('T')[0],
  shift_start: '09:00',
  shift_end: '17:30',
  working_hours_per_day: 8.5,
  status: 'Active' as 'Active' | 'Inactive',
};

export function EmployeesPage() {
  const { showToast } = useToast();
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [search, setSearch] = useState('');
  const [deptFilter, setDeptFilter] = useState('');
  const [loading, setLoading] = useState(true);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [viewEmp, setViewEmp] = useState<Employee | null>(null);

  const load = async () => {
    setLoading(true);
    const params = new URLSearchParams();
    if (search) params.set('search', search);
    if (deptFilter) params.set('department_id', deptFilter);
    const [emps, depts] = await Promise.all([
      api<Employee[]>(`/api/employees?${params.toString()}`),
      api<Department[]>('/api/departments'),
    ]);
    setEmployees(emps);
    setDepartments(depts);
    setLoading(false);
  };

  useEffect(() => {
    load();
  }, [search, deptFilter]);

  const openAdd = () => {
    setEditingId(null);
    setForm({ ...EMPTY_FORM, employee_code: `EMP-${Math.floor(1000 + Math.random() * 9000)}` });
    setModalOpen(true);
  };

  const openEdit = (emp: Employee) => {
    setEditingId(emp.id);
    setForm({
      employee_code: emp.employee_code,
      full_name: emp.full_name,
      email: emp.email,
      phone: emp.phone,
      department_id: emp.department_id ? String(emp.department_id) : '',
      designation: emp.designation,
      joining_date: emp.joining_date,
      shift_start: emp.shift_start,
      shift_end: emp.shift_end,
      working_hours_per_day: emp.working_hours_per_day,
      status: emp.status,
    });
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const payload = { ...form, department_id: form.department_id ? Number(form.department_id) : null };
      if (editingId) {
        await api(`/api/employees/${editingId}`, { method: 'PUT', body: JSON.stringify(payload) });
        showToast('Employee updated successfully');
      } else {
        await api('/api/employees', { method: 'POST', body: JSON.stringify(payload) });
        showToast('Employee added successfully');
      }
      setModalOpen(false);
      load();
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Failed to save employee', 'error');
    }
  };

  const handleDelete = async (id: number) => {
    if (!confirm('Are you sure you want to delete this employee?')) return;
    try {
      await api(`/api/employees/${id}`, { method: 'DELETE' });
      showToast('Employee deleted');
      load();
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Delete failed', 'error');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight">Employee Management</h1>
          <p className="text-sm text-slate-500">Manage staff profiles, departments, shifts, and status</p>
        </div>
        <button onClick={openAdd} className="btn-primary">
          <Plus className="w-4 h-4" />
          Add Employee
        </button>
      </div>

      {/* Filters */}
      <div className="card p-4 flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Search by name, ID, email, or designation..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="input !pl-10"
          />
        </div>
        <select
          value={deptFilter}
          onChange={(e) => setDeptFilter(e.target.value)}
          className="input sm:w-56"
        >
          <option value="">All Departments</option>
          {departments.map((d) => (
            <option key={d.id} value={d.id}>{d.name}</option>
          ))}
        </select>
      </div>

      {/* Table */}
      <div className="card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-slate-50 text-slate-600 text-xs uppercase">
              <tr>
                <th className="px-5 py-3">Employee</th>
                <th className="px-5 py-3">Department</th>
                <th className="px-5 py-3">Designation</th>
                <th className="px-5 py-3">Shift</th>
                <th className="px-5 py-3">Status</th>
                <th className="px-5 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr><td colSpan={6} className="px-5 py-8 text-center text-slate-400">Loading employees...</td></tr>
              ) : employees.length === 0 ? (
                <tr><td colSpan={6} className="px-5 py-8 text-center text-slate-400">No employees found.</td></tr>
              ) : (
                employees.map((emp) => (
                  <tr key={emp.id} className="hover:bg-slate-50/70">
                    <td className="px-5 py-3">
                      <div className="font-medium text-slate-900">{emp.full_name}</div>
                      <div className="text-xs text-slate-500">{emp.employee_code} • {emp.email}</div>
                    </td>
                    <td className="px-5 py-3 text-slate-600">{emp.department_name || '—'}</td>
                    <td className="px-5 py-3 text-slate-700">{emp.designation}</td>
                    <td className="px-5 py-3 text-slate-600">{emp.shift_start} - {emp.shift_end}</td>
                    <td className="px-5 py-3"><Badge label={emp.status} /></td>
                    <td className="px-5 py-3 text-right">
                      <div className="inline-flex items-center gap-1">
                        <button onClick={() => setViewEmp(emp)} className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100" title="View">
                          <Eye className="w-4 h-4" />
                        </button>
                        <button onClick={() => openEdit(emp)} className="p-1.5 rounded-lg text-blue-600 hover:bg-blue-50" title="Edit">
                          <Pencil className="w-4 h-4" />
                        </button>
                        <button onClick={() => handleDelete(emp.id)} className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-50" title="Delete">
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add/Edit Modal */}
      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title={editingId ? 'Edit Employee' : 'Add New Employee'} maxWidth="max-w-2xl">
        <form onSubmit={handleSave} className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Employee ID *</label>
            <input required value={form.employee_code} onChange={(e) => setForm({ ...form, employee_code: e.target.value })} className="input" />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Full Name *</label>
            <input required value={form.full_name} onChange={(e) => setForm({ ...form, full_name: e.target.value })} className="input" />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Email *</label>
            <input type="email" required value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className="input" />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Phone</label>
            <input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} className="input" />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Department</label>
            <select value={form.department_id} onChange={(e) => setForm({ ...form, department_id: e.target.value })} className="input">
              <option value="">Select Department</option>
              {departments.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Designation *</label>
            <input required value={form.designation} onChange={(e) => setForm({ ...form, designation: e.target.value })} className="input" />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Joining Date *</label>
            <input type="date" required value={form.joining_date} onChange={(e) => setForm({ ...form, joining_date: e.target.value })} className="input" />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Status</label>
            <select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value as 'Active' | 'Inactive' })} className="input">
              <option value="Active">Active</option>
              <option value="Inactive">Inactive</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Shift Start</label>
            <input type="time" value={form.shift_start} onChange={(e) => setForm({ ...form, shift_start: e.target.value })} className="input" />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Shift End</label>
            <input type="time" value={form.shift_end} onChange={(e) => setForm({ ...form, shift_end: e.target.value })} className="input" />
          </div>
          <div className="sm:col-span-2 flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setModalOpen(false)} className="btn-secondary">Cancel</button>
            <button type="submit" className="btn-primary">{editingId ? 'Save Changes' : 'Create Employee'}</button>
          </div>
        </form>
      </Modal>

      {/* View Profile Modal */}
      <Modal open={!!viewEmp} onClose={() => setViewEmp(null)} title="Employee Profile">
        {viewEmp && (
          <div className="space-y-3 text-sm">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div>
                <div className="text-lg font-bold text-slate-900">{viewEmp.full_name}</div>
                <div className="text-slate-500">{viewEmp.designation} • {viewEmp.employee_code}</div>
              </div>
              <Badge label={viewEmp.status} />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div><span className="text-slate-400 block text-xs">Email</span>{viewEmp.email}</div>
              <div><span className="text-slate-400 block text-xs">Phone</span>{viewEmp.phone || '—'}</div>
              <div><span className="text-slate-400 block text-xs">Department</span>{viewEmp.department_name || '—'}</div>
              <div><span className="text-slate-400 block text-xs">Joining Date</span>{viewEmp.joining_date}</div>
              <div><span className="text-slate-400 block text-xs">Shift</span>{viewEmp.shift_start} - {viewEmp.shift_end}</div>
              <div><span className="text-slate-400 block text-xs">Working Hours</span>{viewEmp.working_hours_per_day}h / day</div>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
