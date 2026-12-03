import React, { useEffect, useState } from 'react';
import { Plus, Pencil, Trash2, Building2, Users } from 'lucide-react';
import { api } from '../lib/api';
import { useToast } from '../context/ToastContext';
import { Modal } from '../components/Modal';
import type { Department } from '../types';

export function DepartmentsPage() {
  const { showToast } = useToast();
  const [departments, setDepartments] = useState<Department[]>([]);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Department | null>(null);
  const [form, setForm] = useState({ name: '', code: '', description: '', manager_name: '' });

  const load = () => {
    api<Department[]>('/api/departments').then(setDepartments);
  };

  useEffect(() => {
    load();
  }, []);

  const openAdd = () => {
    setEditing(null);
    setForm({ name: '', code: '', description: '', manager_name: '' });
    setModalOpen(true);
  };

  const openEdit = (d: Department) => {
    setEditing(d);
    setForm({ name: d.name, code: d.code, description: d.description, manager_name: d.manager_name });
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      if (editing) {
        await api(`/api/departments/${editing.id}`, { method: 'PUT', body: JSON.stringify(form) });
        showToast('Department updated');
      } else {
        await api('/api/departments', { method: 'POST', body: JSON.stringify(form) });
        showToast('Department created');
      }
      setModalOpen(false);
      load();
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Failed to save department', 'error');
    }
  };

  const handleDelete = async (id: number) => {
    if (!confirm('Delete this department?')) return;
    await api(`/api/departments/${id}`, { method: 'DELETE' });
    showToast('Department deleted');
    load();
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight">Department Management</h1>
          <p className="text-sm text-slate-500">Organize company departments and track headcount</p>
        </div>
        <button onClick={openAdd} className="btn-primary">
          <Plus className="w-4 h-4" />
          Add Department
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {departments.map((d) => (
          <div key={d.id} className="card p-5 flex flex-col justify-between">
            <div>
              <div className="flex items-start justify-between gap-2 mb-3">
                <div className="w-10 h-10 rounded-xl bg-navy-50 text-navy-900 flex items-center justify-center">
                  <Building2 className="w-5 h-5" />
                </div>
                <div className="flex gap-1">
                  <button onClick={() => openEdit(d)} className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100">
                    <Pencil className="w-4 h-4" />
                  </button>
                  <button onClick={() => handleDelete(d.id)} className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-50">
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <h3 className="font-semibold text-slate-900">{d.name}</h3>
                <span className="text-xs px-2 py-0.5 rounded bg-slate-100 text-slate-600 font-mono">{d.code}</span>
              </div>
              <p className="text-xs text-slate-500 mt-1.5 line-clamp-2">{d.description || 'No description'}</p>
            </div>
            <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between text-xs text-slate-600">
              <span>Lead: {d.manager_name || 'Unassigned'}</span>
              <span className="inline-flex items-center gap-1 font-medium text-navy-900">
                <Users className="w-3.5 h-3.5" />
                {d.employee_count ?? 0} staff
              </span>
            </div>
          </div>
        ))}
      </div>

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title={editing ? 'Edit Department' : 'Create Department'}>
        <form onSubmit={handleSave} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Department Name *</label>
            <input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="input" />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Department Code *</label>
            <input required value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value })} className="input" placeholder="e.g. ENG" />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Department Manager</label>
            <input value={form.manager_name} onChange={(e) => setForm({ ...form, manager_name: e.target.value })} className="input" />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Description</label>
            <textarea rows={3} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} className="input" />
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setModalOpen(false)} className="btn-secondary">Cancel</button>
            <button type="submit" className="btn-primary">{editing ? 'Save' : 'Create'}</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
