import React, { useMemo, useState } from 'react';
import { PieChart, Table } from 'lucide-react';
import { formatCurrency } from '../../lib/formatters';
import type { BudgetCategory, CurrencyCode } from '../../types/finance';

interface CategoryBreakdownChartProps {
  categories: BudgetCategory[];
  spendMap: Map<string, number>;
  currency: CurrencyCode | string;
  onSelectCategory?: (categoryId: string) => void;
}

export const CategoryBreakdownChart: React.FC<CategoryBreakdownChartProps> = ({
  categories,
  spendMap,
  currency,
  onSelectCategory,
}) => {
  const [tableMode, setTableMode] = useState(false);

  const items = useMemo(() => {
    const expenseCats = categories.filter((c) => c.kind === 'expense');
    const rows = expenseCats.map((cat) => {
      const spent = spendMap.get(cat.id) ?? 0;
      const pctOfBudget = cat.monthlyLimit > 0 ? Math.round((spent / cat.monthlyLimit) * 100) : 0;
      return {
        category: cat,
        spent,
        pctOfBudget,
      };
    });
    rows.sort((a, b) => b.spent - a.spent);
    const totalSpent = rows.reduce((s, r) => s + r.spent, 0);
    return { rows, totalSpent };
  }, [categories, spendMap]);

  const radius = 56;
  const circumference = 2 * Math.PI * radius;

  const segments = useMemo(() => {
    if (items.totalSpent <= 0) return [];
    let offset = 0;
    return items.rows
      .filter((r) => r.spent > 0)
      .map((r) => {
        const fraction = r.spent / items.totalSpent;
        const dash = fraction * circumference;
        const seg = {
          id: r.category.id,
          name: r.category.name,
          color: r.category.color,
          spent: r.spent,
          sharePct: Math.round(fraction * 100),
          dash,
          offset,
        };
        offset += dash;
        return seg;
      });
  }, [items, circumference]);

  return (
    <section
      data-surface="card"
      aria-labelledby="category-breakdown-heading"
      className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6"
    >
      <div className="flex items-center justify-between gap-4">
        <div>
          <h2 id="category-breakdown-heading" className="text-base font-semibold text-slate-900 dark:text-slate-100">
            Category Allocation
          </h2>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
            Monthly spend against custom budget caps
          </p>
        </div>

        <button
          type="button"
          onClick={() => setTableMode((v) => !v)}
          aria-label={tableMode ? 'Switch to visual allocation breakdown' : 'Switch to accessible table'}
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 min-h-[36px]"
        >
          {tableMode ? <PieChart className="w-3.5 h-3.5" aria-hidden="true" /> : <Table className="w-3.5 h-3.5" aria-hidden="true" />}
          <span>{tableMode ? 'Visual' : 'Data Table'}</span>
        </button>
      </div>

      {items.rows.length === 0 ? (
        <p className="mt-6 text-sm text-slate-500 dark:text-slate-400">
          No expense categories configured yet. Add a custom category to track spending limits.
        </p>
      ) : tableMode ? (
        <div className="mt-4 overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400">
                <th scope="col" className="py-2 font-medium">Category</th>
                <th scope="col" className="py-2 font-medium text-right">Spent</th>
                <th scope="col" className="py-2 font-medium text-right">Monthly Limit</th>
                <th scope="col" className="py-2 font-medium text-right">Utilization</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {items.rows.map(({ category, spent, pctOfBudget }) => (
                <tr key={category.id} className="h-10">
                  <td className="py-2 font-medium text-slate-900 dark:text-slate-100">{category.name}</td>
                  <td className="py-2 text-right font-mono tabular-nums text-slate-800 dark:text-slate-200">
                    {formatCurrency(spent, currency)}
                  </td>
                  <td className="py-2 text-right font-mono tabular-nums text-slate-500 dark:text-slate-400">
                    {formatCurrency(category.monthlyLimit, currency)}
                  </td>
                  <td className="py-2 text-right font-mono tabular-nums text-slate-700 dark:text-slate-300">
                    {category.monthlyLimit > 0 ? `${pctOfBudget}%` : 'Uncapped'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="mt-6 grid grid-cols-1 sm:grid-cols-12 gap-6 items-center">
          <div className="sm:col-span-4 flex items-center justify-center">
            <div className="relative w-36 h-36">
              <svg viewBox="0 0 144 144" className="w-full h-full -rotate-90" role="img" aria-label="Category spending donut chart">
                <circle
                  cx={72}
                  cy={72}
                  r={radius}
                  fill="none"
                  stroke="currentColor"
                  className="text-slate-100 dark:text-slate-800"
                  strokeWidth={16}
                />
                {segments.map((seg) => (
                  <circle
                    key={seg.id}
                    cx={72}
                    cy={72}
                    r={radius}
                    fill="none"
                    stroke={seg.color}
                    strokeWidth={16}
                    strokeDasharray={`${seg.dash} ${circumference}`}
                    strokeDashoffset={-seg.offset}
                  />
                ))}
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center text-center pointer-events-none">
                <span className="text-[11px] text-slate-500 dark:text-slate-400">Spent</span>
                <span className="font-mono tabular-nums text-sm font-semibold text-slate-900 dark:text-slate-100">
                  {formatCurrency(items.totalSpent, currency)}
                </span>
              </div>
            </div>
          </div>

          <div className="sm:col-span-8 space-y-3.5">
            {items.rows.slice(0, 6).map(({ category, spent, pctOfBudget }) => {
              const overBudget = category.monthlyLimit > 0 && spent > category.monthlyLimit;
              const nearBudget = category.monthlyLimit > 0 && pctOfBudget >= 85 && !overBudget;
              const barWidth = category.monthlyLimit > 0 ? Math.min(100, pctOfBudget) : 0;

              return (
                <button
                  key={category.id}
                  type="button"
                  onClick={() => onSelectCategory?.(category.id)}
                  className="w-full text-left group focus-visible:rounded-md"
                >
                  <div className="flex items-center justify-between gap-3 text-xs">
                    <span className="font-medium text-slate-800 dark:text-slate-200 group-hover:text-teal-600 dark:group-hover:text-teal-400 transition-colors truncate">
                      {category.name}
                    </span>
                    <span className="font-mono tabular-nums text-slate-700 dark:text-slate-300 shrink-0">
                      {formatCurrency(spent, currency)}
                      {category.monthlyLimit > 0 ? ` / ${formatCurrency(category.monthlyLimit, currency)}` : ''}
                      {overBudget ? ' · Over limit' : nearBudget ? ' · Near limit' : ''}
                    </span>
                  </div>
                  <div className="mt-1.5 h-2 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all"
                      style={{
                        width: `${barWidth}%`,
                        backgroundColor: overBudget ? '#DC2626' : nearBudget ? '#D97706' : category.color,
                      }}
                    />
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}
    </section>
  );
};
