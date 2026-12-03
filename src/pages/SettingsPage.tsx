import React, { useEffect, useState } from 'react';
import { Save, BellRing } from 'lucide-react';
import { api } from '../lib/api';
import { useToast } from '../context/ToastContext';
import type { Settings } from '../types';

export function SettingsPage() {
  const { showToast } = useToast();
  const [form, setForm] = useState<Settings | null>(null);

  useEffect(() => {
    api<Settings>('/api/settings').then(setForm);
  }, []);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form) return;
    await api('/api/settings', { method: 'PUT', body: JSON.stringify(form) });
    showToast('System settings saved');
  };

  if (!form) return <div className="py-12 text-center text-sm text-slate-500">Loading settings...</div>;

  return (
    <div className="space-y-6 max-w-3xl">
      <div>
        <h1 className="text-2xl font-bold text-slate-900 tracking-tight">System Settings</h1>
        <p className="text-sm text-slate-500">Configure company details, office hours, and attendance rules</p>
      </div>

      <form onSubmit={handleSave} className="card p-6 space-y-5">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Company Name</label>
            <input value={form.company_name} onChange={(e) => setForm({ ...form, company_name: e.target.value })} className="input" />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Company Email</label>
            <input value={form.company_email} onChange={(e) => setForm({ ...form, company_email: e.target.value })} className="input" />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Company Phone</label>
            <input value={form.company_phone} onChange={(e) => setForm({ ...form, company_phone: e.target.value })} className="input" />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Working Days</label>
            <input value={form.working_days} onChange={(e) => setForm({ ...form, working_days: e.target.value })} className="input" />
          </div>
          <div className="sm:col-span-2">
            <label className="block text-xs font-medium text-slate-600 mb-1">Office Address</label>
            <input value={form.company_address} onChange={(e) => setForm({ ...form, company_address: e.target.value })} className="input" />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Office Start Time</label>
            <input type="time" value={form.office_start_time} onChange={(e) => setForm({ ...form, office_start_time: e.target.value })} className="input" />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Office End Time</label>
            <input type="time" value={form.office_end_time} onChange={(e) => setForm({ ...form, office_end_time: e.target.value })} className="input" />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Late Grace Period (mins)</label>
            <input type="number" value={form.late_grace_minutes} onChange={(e) => setForm({ ...form, late_grace_minutes: Number(e.target.value) })} className="input" />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Half-Day Threshold (hrs)</label>
            <input type="number" step="0.5" value={form.half_day_hours} onChange={(e) => setForm({ ...form, half_day_hours: Number(e.target.value) })} className="input" />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Overtime Threshold (hrs)</label>
            <input type="number" step="0.5" value={form.overtime_threshold_hours} onChange={(e) => setForm({ ...form, overtime_threshold_hours: Number(e.target.value) })} className="input" />
          </div>
          <div className="sm:col-span-2 pt-3 border-t border-slate-100">
            <h3 className="text-sm font-semibold text-slate-900 mb-2">Free Phone Notifications (ntfy.sh)</h3>
            <p className="text-xs text-slate-500 mb-3">
              Install the free <strong>ntfy</strong> app on Android/iOS and subscribe to your topic below to receive instant alerts when attendance is not marked.
            </p>
            <div className="flex flex-col sm:flex-row gap-3 items-start sm:items-end">
              <div className="flex-1 w-full">
                <label className="block text-xs font-medium text-slate-600 mb-1">ntfy.sh Topic Name</label>
                <input
                  value={form.ntfy_topic || ''}
                  onChange={(e) => setForm({ ...form, ntfy_topic: e.target.value })}
                  className="input"
                  placeholder="attendpro-office-alerts"
                />
              </div>
              <button
                type="button"
                onClick={async () => {
                  try {
                    const res = await api<{ message: string }>('/api/notifications/test', {
                      method: 'POST',
                      body: JSON.stringify({ topic: form.ntfy_topic }),
                    });
                    showToast(res.message);
                  } catch (err: unknown) {
                    showToast(err instanceof Error ? err.message : 'Test failed', 'error');
                  }
                }}
                className="btn-secondary shrink-0"
              >
                <BellRing className="w-4 h-4" />
                Send Test Alert
              </button>
            </div>
          </div>
        </div>

        <div className="flex justify-end pt-2">
          <button type="submit" className="btn-primary">
            <Save className="w-4 h-4" />
            Save Settings
          </button>
        </div>
      </form>
    </div>
  );
}
