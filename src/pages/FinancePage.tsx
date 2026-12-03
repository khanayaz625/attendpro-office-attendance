import React, { useEffect, useState } from 'react';
import { Plus, Trash2, Wallet, TrendingDown, Award, IndianRupee } from 'lucide-react';
import { api } from '../lib/api';
import { useToast } from '../context/ToastContext';
import { Modal } from '../components/Modal';

interface Transaction {
  id: number;
  date: string;
  type: 'fee_collected' | 'expense';
  title: string;
  amount: number;
  notes: string;
}

interface FinanceData {
  month: string;
  summary: {
    totalFeeCollected: number;
    totalExpenses: number;
    cashInHand: number;
    incentive10Percent: number;
  };
  transactions: Transaction[];
}

export function FinancePage() {
  const { showToast } = useToast();
  const [month, setMonth] = useState(new Date().toISOString().slice(0, 7));
  const [data, setData] = useState<FinanceData | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState({
    date: new Date().toISOString().split('T')[0],
    type: 'fee_collected' as 'fee_collected' | 'expense',
    title: '',
    amount: '',
    notes: '',
  });

  const load = () => {
    api<FinanceData>(`/api/finance?month=${month}`).then(setData);
  };

  useEffect(() => {
    load();
  }, [month]);

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api('/api/finance', {
        method: 'POST',
        body: JSON.stringify({ ...form, amount: Number(form.amount) }),
      });
      showToast(form.type === 'fee_collected' ? 'Fee collected added' : 'Office expense added');
      setModalOpen(false);
      setForm({ ...form, title: '', amount: '', notes: '' });
      load();
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Failed to save', 'error');
    }
  };

  const handleDelete = async (id: number) => {
    await api(`/api/finance/${id}`, { method: 'DELETE' });
    showToast('Entry deleted');
    load();
  };

  const s = data?.summary || { totalFeeCollected: 0, totalExpenses: 0, cashInHand: 0, incentive10Percent: 0 };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">Expenses & 10% Incentive</h1>
          <p className="text-xs sm:text-sm text-slate-500">Track student fee cash in hand, office expenses, and your 10% monthly incentive</p>
        </div>
        <div className="flex items-center gap-2">
          <input type="month" value={month} onChange={(e) => setMonth(e.target.value)} className="input w-40" />
          <button onClick={() => setModalOpen(true)} className="btn-primary shrink-0">
            <Plus className="w-4 h-4" />
            Add Entry
          </button>
        </div>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <div className="card p-4">
          <div className="flex items-center justify-between text-xs text-slate-500 mb-2">
            <span>Fee Collected</span>
            <IndianRupee className="w-4 h-4 text-emerald-600" />
          </div>
          <div className="text-xl sm:text-2xl font-bold text-emerald-700">₹{s.totalFeeCollected.toLocaleString('en-IN')}</div>
        </div>

        <div className="card p-4">
          <div className="flex items-center justify-between text-xs text-slate-500 mb-2">
            <span>Office Expenses</span>
            <TrendingDown className="w-4 h-4 text-rose-600" />
          </div>
          <div className="text-xl sm:text-2xl font-bold text-rose-600">₹{s.totalExpenses.toLocaleString('en-IN')}</div>
        </div>

        <div className="card p-4">
          <div className="flex items-center justify-between text-xs text-slate-500 mb-2">
            <span>Cash in Hand</span>
            <Wallet className="w-4 h-4 text-blue-600" />
          </div>
          <div className="text-xl sm:text-2xl font-bold text-navy-900">₹{s.cashInHand.toLocaleString('en-IN')}</div>
        </div>

        <div className="rounded-xl shadow-sm p-4 bg-navy-900 text-white">
          <div className="flex items-center justify-between text-xs text-navy-200 mb-2">
            <span>My 10% Incentive</span>
            <Award className="w-4 h-4 text-amber-400" />
          </div>
          <div className="text-xl sm:text-2xl font-bold">₹{s.incentive10Percent.toLocaleString('en-IN')}</div>
        </div>
      </div>

      {/* Transactions List */}
      <div className="card overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-100 font-semibold text-sm text-slate-900">
          Monthly Cash & Expense Log
        </div>
        <div className="divide-y divide-slate-100">
          {!data || data.transactions.length === 0 ? (
            <div className="p-8 text-center text-sm text-slate-400">
              No fee or expense entries for {month}. Tap "Add Entry" to log one.
            </div>
          ) : (
            data.transactions.map((t) => (
              <div key={t.id} className="px-5 py-3.5 flex items-center justify-between gap-3">
                <div>
                  <div className="font-medium text-slate-900 text-sm">{t.title}</div>
                  <div className="text-xs text-slate-500">
                    {t.date} • {t.type === 'fee_collected' ? 'Fee Collected (Cash)' : 'Office Expense'}
                    {t.notes ? ` • ${t.notes}` : ''}
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <span className={`font-semibold text-sm ${t.type === 'fee_collected' ? 'text-emerald-700' : 'text-rose-600'}`}>
                    {t.type === 'fee_collected' ? '+' : '-'}₹{t.amount.toLocaleString('en-IN')}
                  </span>
                  <button onClick={() => handleDelete(t.id)} className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50">
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      </div>

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="Add Fee or Office Expense">
        <form onSubmit={handleAdd} className="space-y-4">
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => setForm({ ...form, type: 'fee_collected' })}
              className={`py-2.5 rounded-xl text-sm font-medium border ${
                form.type === 'fee_collected'
                  ? 'bg-emerald-600 text-white border-emerald-600'
                  : 'bg-white text-slate-700 border-slate-200'
              }`}
            >
              Fee Collected (Cash)
            </button>
            <button
              type="button"
              onClick={() => setForm({ ...form, type: 'expense' })}
              className={`py-2.5 rounded-xl text-sm font-medium border ${
                form.type === 'expense'
                  ? 'bg-rose-600 text-white border-rose-600'
                  : 'bg-white text-slate-700 border-slate-200'
              }`}
            >
              Office Expense
            </button>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Date *</label>
            <input type="date" required value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} className="input" />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">
              {form.type === 'fee_collected' ? 'Student / Batch Name *' : 'Expense Title *'}
            </label>
            <input
              required
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              className="input"
              placeholder={form.type === 'fee_collected' ? 'e.g. Rahul Sharma - Monthly Fee' : 'e.g. Tea, Stationery, Electricity'}
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Amount (₹) *</label>
            <input type="number" min={1} required value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} className="input" />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Notes</label>
            <input value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} className="input" placeholder="Optional note" />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setModalOpen(false)} className="btn-secondary">Cancel</button>
            <button type="submit" className="btn-primary">Save Entry</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
