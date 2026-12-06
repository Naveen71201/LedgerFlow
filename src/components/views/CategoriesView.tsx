import React, { useState } from 'react';
import { Plus, Trash2, Edit3, Check, X } from 'lucide-react';
import { formatCurrency } from '../../lib/formatters';
import type { BudgetCategory, CategoryKind, CurrencyCode } from '../../types/finance';

interface CategoriesViewProps {
  currency: CurrencyCode | string;
  categories: BudgetCategory[];
  spendMap: Map<string, number>;
  onAddCategory: (input: { name: string; color: string; monthlyLimit: number; kind: CategoryKind }) => Promise<string>;
  onUpdateCategory: (
    categoryId: string,
    input: { name: string; color: string; monthlyLimit: number; kind: CategoryKind }
  ) => Promise<void>;
  onRemoveCategory: (categoryId: string) => Promise<void>;
}

const PRESET_COLORS = ['#0D9488', '#2563EB', '#D97706', '#16A34A', '#6366F1', '#DC2626', '#475569'];

export const CategoriesView: React.FC<CategoriesViewProps> = ({
  currency,
  categories,
  spendMap,
  onAddCategory,
  onUpdateCategory,
  onRemoveCategory,
}) => {
  const [name, setName] = useState('');
  const [color, setColor] = useState('#0D9488');
  const [monthlyLimit, setMonthlyLimit] = useState('500');
  const [kind, setKind] = useState<CategoryKind>('expense');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editLimit, setEditLimit] = useState('');
  const [editName, setEditName] = useState('');

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    await onAddCategory({
      name: name.trim(),
      color,
      monthlyLimit: kind === 'expense' ? Math.max(0, Number(monthlyLimit) || 0) : 0,
      kind,
    });
    setName('');
    setMonthlyLimit('500');
  };

  const startEdit = (cat: BudgetCategory) => {
    setEditingId(cat.id);
    setEditName(cat.name);
    setEditLimit(String(cat.monthlyLimit));
  };

  const saveEdit = async (cat: BudgetCategory) => {
    await onUpdateCategory(cat.id, {
      name: editName.trim() || cat.name,
      color: cat.color,
      monthlyLimit: Math.max(0, Number(editLimit) || 0),
      kind: cat.kind,
    });
    setEditingId(null);
  };

  return (
    <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
      <section
        data-surface="card"
        aria-labelledby="categories-list-heading"
        className="xl:col-span-8 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6"
      >
        <h2 id="categories-list-heading" className="text-base font-semibold text-slate-900 dark:text-slate-100">
          Custom Categories &amp; Monthly Budgets ({categories.length})
        </h2>
        <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
          Define custom spending caps to power real-time allocation charts and automated threshold alerts
        </p>

        {categories.length === 0 ? (
          <p className="mt-6 text-sm text-slate-500 dark:text-slate-400">
            No custom categories created yet. Add one using the form.
          </p>
        ) : (
          <div className="mt-4 divide-y divide-slate-100 dark:divide-slate-800">
            {categories.map((cat) => {
              const spent = spendMap.get(cat.id) ?? 0;
              const pct = cat.monthlyLimit > 0 ? Math.round((spent / cat.monthlyLimit) * 100) : 0;
              const isEditing = editingId === cat.id;

              return (
                <div key={cat.id} className="py-4">
                  <div className="flex flex-wrap items-center justify-between gap-4">
                    <div className="flex items-center gap-3 min-w-0">
                      <span
                        className="w-3 h-3 rounded-xs shrink-0"
                        style={{ backgroundColor: cat.color }}
                        aria-hidden="true"
                      />
                      {isEditing ? (
                        <div className="flex flex-wrap items-center gap-2">
                          <input
                            type="text"
                            value={editName}
                            onChange={(e) => setEditName(e.target.value)}
                            aria-label="Edit category name"
                            className="rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 py-1 text-sm text-slate-900 dark:text-slate-100"
                          />
                          <input
                            type="number"
                            min="0"
                            value={editLimit}
                            onChange={(e) => setEditLimit(e.target.value)}
                            aria-label="Edit monthly budget limit"
                            className="w-28 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 py-1 text-sm font-mono tabular-nums text-slate-900 dark:text-slate-100"
                          />
                        </div>
                      ) : (
                        <div className="min-w-0">
                          <p className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">
                            {cat.name}
                          </p>
                          <p className="text-xs text-slate-500 dark:text-slate-400">
                            <span className="capitalize">{cat.kind}</span>
                            {cat.kind === 'expense' && (
                              <>
                                <span aria-hidden="true"> · </span>
                                <span className="font-mono tabular-nums">
                                  {formatCurrency(spent, currency)} spent
                                  {cat.monthlyLimit > 0
                                    ? ` of ${formatCurrency(cat.monthlyLimit, currency)} (${pct}%)`
                                    : ' · No cap'}
                                </span>
                              </>
                            )}
                          </p>
                        </div>
                      )}
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      {isEditing ? (
                        <>
                          <button
                            type="button"
                            onClick={() => saveEdit(cat)}
                            aria-label="Save category changes"
                            className="p-2 rounded-lg text-emerald-700 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-950/40"
                          >
                            <Check className="w-4 h-4" aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setEditingId(null)}
                            aria-label="Cancel category edit"
                            className="p-2 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
                          >
                            <X className="w-4 h-4" aria-hidden="true" />
                          </button>
                        </>
                      ) : (
                        <>
                          <button
                            type="button"
                            onClick={() => startEdit(cat)}
                            aria-label={`Edit ${cat.name}`}
                            className="p-2 rounded-lg text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                          >
                            <Edit3 className="w-4 h-4" aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onRemoveCategory(cat.id)}
                            aria-label={`Delete ${cat.name}`}
                            className="p-2 rounded-lg text-slate-500 hover:text-red-600 dark:text-slate-400 dark:hover:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 transition-colors"
                          >
                            <Trash2 className="w-4 h-4" aria-hidden="true" />
                          </button>
                        </>
                      )}
                    </div>
                  </div>

                  {cat.kind === 'expense' && cat.monthlyLimit > 0 && (
                    <div className="mt-2.5 h-1.5 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                      <div
                        className="h-full rounded-full transition-all"
                        style={{
                          width: `${Math.min(100, pct)}%`,
                          backgroundColor: pct >= 100 ? '#DC2626' : pct >= 85 ? '#D97706' : cat.color,
                        }}
                      />
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>

      <section
        data-surface="card"
        aria-labelledby="create-category-heading"
        className="xl:col-span-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 h-fit"
      >
        <h2 id="create-category-heading" className="text-base font-semibold text-slate-900 dark:text-slate-100">
          New Custom Category
        </h2>
        <form onSubmit={handleCreate} className="mt-4 space-y-4">
          <div>
            <label htmlFor="cat-name" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
              Category Name
            </label>
            <input
              id="cat-name"
              type="text"
              required
              maxLength={48}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Travel, Cloud Hosting, Childcare..."
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
            />
          </div>

          <div>
            <label htmlFor="cat-kind" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
              Classification
            </label>
            <select
              id="cat-kind"
              value={kind}
              onChange={(e) => setKind(e.target.value as CategoryKind)}
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
            >
              <option value="expense">Expense Budget</option>
              <option value="income">Income Stream</option>
              <option value="savings">Savings Allocation</option>
            </select>
          </div>

          {kind === 'expense' && (
            <div>
              <label htmlFor="cat-limit" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Monthly Budget Limit
              </label>
              <input
                id="cat-limit"
                type="number"
                min="0"
                step="10"
                value={monthlyLimit}
                onChange={(e) => setMonthlyLimit(e.target.value)}
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm font-mono tabular-nums text-slate-900 dark:text-slate-100"
              />
            </div>
          )}

          <div>
            <span className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-2">
              Chart Color Marker
            </span>
            <div className="flex flex-wrap items-center gap-2">
              {PRESET_COLORS.map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setColor(c)}
                  aria-label={`Select color ${c}`}
                  aria-pressed={color === c}
                  className={`w-7 h-7 rounded-md border-2 transition-transform ${
                    color === c ? 'border-slate-900 dark:border-white scale-110' : 'border-transparent'
                  }`}
                  style={{ backgroundColor: c }}
                />
              ))}
            </div>
          </div>

          <button
            type="submit"
            className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-teal-600 hover:bg-teal-700 px-4 py-2.5 text-sm font-medium text-white transition-colors min-h-[40px]"
          >
            <Plus className="w-4 h-4" aria-hidden="true" />
            <span>Create Category</span>
          </button>
        </form>
      </section>
    </div>
  );
};
