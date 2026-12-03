import { useEffect, useState } from 'react';
import { BellRing, Calendar, IndianRupee } from 'lucide-react';
import { api } from '../lib/api';
import { useToast } from '../context/ToastContext';
import type { PayoutSummary } from '../types';

export function PayoutsPage() {
  const { showToast } = useToast();
  const [month, setMonth] = useState(new Date().toISOString().slice(0, 7));
  const [payouts, setPayouts] = useState<PayoutSummary[]>([]);
  const [checking, setChecking] = useState(false);

  useEffect(() => {
    api<PayoutSummary[]>(`/api/payouts?month=${month}`).then(setPayouts);
  }, [month]);

  const handleCheckUnmarked = async () => {
    setChecking(true);
    try {
      const res = await api<{ sent: boolean; message: string }>('/api/notifications/check-unmarked', {
        method: 'POST',
      });
      showToast(res.message, 'success');
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Failed to check unmarked attendance', 'error');
    } finally {
      setChecking(false);
    }
  };

  const totalPayout = payouts.reduce((sum, p) => sum + p.earned_amount, 0);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight">Salary & Payouts</h1>
          <p className="text-sm text-slate-500">
            Office Maid (1st), Bathroom Maid (14th), and Water Camper (1st) payout schedule
          </p>
        </div>
        <div className="flex items-center gap-3">
          <input
            type="month"
            value={month}
            onChange={(e) => setMonth(e.target.value)}
            className="input w-44"
          />
          <button onClick={handleCheckUnmarked} disabled={checking} className="btn-primary">
            <BellRing className="w-4 h-4" />
            {checking ? 'Checking...' : 'Check Unmarked & Alert'}
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {payouts.map((p) => (
          <div key={p.employee_id} className="card p-5 space-y-3">
            <div className="flex items-start justify-between">
              <div>
                <h3 className="font-semibold text-slate-900">{p.full_name}</h3>
                <p className="text-xs text-slate-500">{p.designation}</p>
              </div>
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-medium bg-blue-50 text-blue-700 border border-blue-200">
                <Calendar className="w-3 h-3" />
                Payout: {p.payout_day === 1 ? '1st' : `${p.payout_day}th`}
              </span>
            </div>

            <div className="pt-2 border-t border-slate-100 flex items-baseline justify-between">
              <span className="text-xs text-slate-500">Earned ({month})</span>
              <span className="text-2xl font-bold text-navy-900 flex items-center">
                <IndianRupee className="w-5 h-5" />
                {p.earned_amount.toLocaleString('en-IN')}
              </span>
            </div>

            <div className="text-xs text-slate-600 space-y-1.5 bg-slate-50 p-3 rounded-lg">
              <div className="flex justify-between">
                <span>Days Worked (Present):</span>
                <span className="font-semibold text-emerald-700">{p.days_present} days</span>
              </div>
              <div className="flex justify-between">
                <span>Days Absent:</span>
                <span className="font-semibold text-rose-600">{p.days_absent} days</span>
              </div>
              {p.cut_amount > 0 && (
                <div className="flex justify-between">
                  <span>Absent Deduction (Cut):</span>
                  <span className="font-semibold text-rose-600">-₹{p.cut_amount.toLocaleString('en-IN')}</span>
                </div>
              )}
              <div className="pt-1 border-t border-slate-200/70 flex justify-between">
                <span>Rate:</span>
                <span className="font-medium">
                  ₹{p.salary_rate} / {p.salary_type === 'monthly' ? 'month' : p.salary_type === 'per_wash' ? 'wash' : 'camper'}
                </span>
              </div>
              {p.salary_type !== 'monthly' && (
                <div className="flex justify-between">
                  <span>Total {p.salary_type === 'per_wash' ? 'Washes' : 'Campers'}:</span>
                  <span className="font-medium">{p.total_units}</span>
                </div>
              )}
            </div>
          </div>
        ))}
      </div>

      <div className="card p-5 flex items-center justify-between bg-navy-900 text-white border-0">
        <div>
          <div className="text-xs uppercase tracking-wider text-navy-200">Total Monthly Payout ({month})</div>
          <div className="text-sm text-navy-200 mt-0.5">Combined Office Maid, Bathroom Maid & Water Camper</div>
        </div>
        <div className="text-3xl font-bold flex items-center">
          <IndianRupee className="w-6 h-6" />
          {totalPayout.toLocaleString('en-IN')}
        </div>
      </div>
    </div>
  );
}
