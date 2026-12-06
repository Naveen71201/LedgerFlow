import React, { useState } from 'react';
import { X } from 'lucide-react';
import { getTodayIso } from '../../lib/formatters';
import type { BankAccount, BudgetCategory, TransactionType } from '../../types/finance';

interface AddTransactionModalProps {
  open: boolean;
  onClose: () => void;
  accounts: BankAccount[];
  categories: BudgetCategory[];
  onSubmit: (input: {
    accountId: string;
    categoryId: string;
    merchant: string;
    description: string;
    amount: number;
    type: TransactionType;
    date: string;
    status: 'posted' | 'pending';
    source: 'manual';
  }) => Promise<unknown>;
}

export const AddTransactionModal: React.FC<AddTransactionModalProps> = ({
  open,
  onClose,
  accounts,
  categories,
  onSubmit,
}) => {
  const [accountId, setAccountId] = useState(accounts[0]?.id || '');
  const [categoryId, setCategoryId] = useState(categories[0]?.id || '');
  const [merchant, setMerchant] = useState('');
  const [description, setDescription] = useState('');
  const [amount, setAmount] = useState('');
  const [type, setType] = useState<TransactionType>('expense');
  const [date, setDate] = useState(getTodayIso());
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!open) return null;

  const effectiveAccountId = accountId || accounts[0]?.id || '';
  const effectiveCategoryId = categoryId || categories[0]?.id || '';

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!effectiveAccountId) {
      setError('Add a bank or cash account first before recording a transaction.');
      return;
    }
    if (!effectiveCategoryId) {
      setError('Create a category first before recording a transaction.');
      return;
    }
    const parsedAmount = Number(amount);
    if (!Number.isFinite(parsedAmount) || parsedAmount <= 0) {
      setError('Enter a valid amount greater than 0.');
      return;
    }

    setSaving(true);
    try {
      await onSubmit({
        accountId: effectiveAccountId,
        categoryId: effectiveCategoryId,
        merchant: merchant.trim() || 'Manual Entry',
        description: description.trim(),
        amount: parsedAmount,
        type,
        date,
        status: 'posted',
        source: 'manual',
      });
      setMerchant('');
      setDescription('');
      setAmount('');
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save transaction.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="add-tx-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4"
    >
      <div className="w-full max-w-lg rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6">
        <div className="flex items-center justify-between gap-4">
          <h2 id="add-tx-modal-title" className="text-lg font-semibold text-slate-900 dark:text-slate-100">
            Record Transaction
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close transaction dialog"
            className="p-2 rounded-lg text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          {error && (
            <div role="alert" className="rounded-lg border border-red-300 dark:border-red-800 bg-red-50 dark:bg-red-950/60 px-3 py-2 text-xs text-red-800 dark:text-red-200">
              {error}
            </div>
          )}

          <div className="grid grid-cols-3 gap-2">
            {(['expense', 'income', 'transfer'] as TransactionType[]).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setType(t)}
                aria-pressed={type === t}
                className={`py-2 px-3 rounded-lg text-xs font-medium border transition-colors capitalize ${
                  type === t
                    ? 'border-teal-600 bg-teal-50 dark:bg-teal-950/50 text-teal-800 dark:text-teal-300'
                    : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
                }`}
              >
                {t}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="tx-merchant" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Merchant or Payee
              </label>
              <input
                id="tx-merchant"
                type="text"
                required
                maxLength={100}
                value={merchant}
                onChange={(e) => setMerchant(e.target.value)}
                placeholder="Whole Foods Market"
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
              />
            </div>

            <div>
              <label htmlFor="tx-amount" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Amount
              </label>
              <input
                id="tx-amount"
                type="number"
                step="0.01"
                min="0.01"
                required
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder="0.00"
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm font-mono tabular-nums text-slate-900 dark:text-slate-100"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label htmlFor="tx-account" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Account
              </label>
              <select
                id="tx-account"
                value={effectiveAccountId}
                onChange={(e) => setAccountId(e.target.value)}
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
              >
                {accounts.length === 0 && <option value="">No accounts</option>}
                {accounts.map((acct) => (
                  <option key={acct.id} value={acct.id}>
                    {acct.accountName} (···{acct.mask})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="tx-category" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Category
              </label>
              <select
                id="tx-category"
                value={effectiveCategoryId}
                onChange={(e) => setCategoryId(e.target.value)}
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
              >
                {categories.length === 0 && <option value="">No categories</option>}
                {categories.map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {cat.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="tx-date" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Date
              </label>
              <input
                id="tx-date"
                type="date"
                required
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm font-mono tabular-nums text-slate-900 dark:text-slate-100"
              />
            </div>
          </div>

          <div>
            <label htmlFor="tx-notes" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
              Memo / Note (Optional)
            </label>
            <input
              id="tx-notes"
              type="text"
              maxLength={240}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Weekly groceries or invoice reference"
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
            />
          </div>

          <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-200 dark:border-slate-800">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2 rounded-lg bg-teal-600 hover:bg-teal-700 disabled:opacity-60 text-sm font-medium text-white transition-colors"
            >
              {saving ? 'Saving...' : 'Save Transaction'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
