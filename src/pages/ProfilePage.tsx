import React, { useState } from 'react';
import { Save } from 'lucide-react';
import { api } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';

export function ProfilePage() {
  const { user, refreshUser } = useAuth();
  const { showToast } = useToast();
  const emp = user?.employee;

  const [fullName, setFullName] = useState(emp?.full_name || user?.name || '');
  const [phone, setPhone] = useState(emp?.phone || '');
  const [address, setAddress] = useState(emp?.address || '');
  const [emergencyContact, setEmergencyContact] = useState(emp?.emergency_contact || '');

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!emp) return;
    await api(`/api/employees/${emp.id}`, {
      method: 'PUT',
      body: JSON.stringify({
        full_name: fullName,
        phone,
        address,
        emergency_contact: emergencyContact,
      }),
    });
    await refreshUser();
    showToast('Profile updated');
  };

  return (
    <div className="space-y-6 max-w-2xl">
      <div>
        <h1 className="text-2xl font-bold text-slate-900 tracking-tight">My Profile</h1>
        <p className="text-sm text-slate-500">View and update your personal contact information</p>
      </div>

      <form onSubmit={handleSave} className="card p-6 space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Full Name</label>
            <input value={fullName} onChange={(e) => setFullName(e.target.value)} className="input" />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Email</label>
            <input disabled value={user?.email || ''} className="input bg-slate-50 text-slate-500" />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Phone</label>
            <input value={phone} onChange={(e) => setPhone(e.target.value)} className="input" />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Department</label>
            <input disabled value={emp?.department_name || '—'} className="input bg-slate-50 text-slate-500" />
          </div>
          <div className="sm:col-span-2">
            <label className="block text-xs font-medium text-slate-600 mb-1">Address</label>
            <input value={address} onChange={(e) => setAddress(e.target.value)} className="input" />
          </div>
          <div className="sm:col-span-2">
            <label className="block text-xs font-medium text-slate-600 mb-1">Emergency Contact</label>
            <input value={emergencyContact} onChange={(e) => setEmergencyContact(e.target.value)} className="input" />
          </div>
        </div>

        {emp && (
          <div className="flex justify-end pt-2">
            <button type="submit" className="btn-primary">
              <Save className="w-4 h-4" />
              Save Profile
            </button>
          </div>
        )}
      </form>
    </div>
  );
}
