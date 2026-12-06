import React, { useMemo, useState } from 'react';
import {
  CartesianGrid,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { LineChart as LineChartIcon, Table } from 'lucide-react';
import { formatCompactCurrency, formatCurrency, getMonthKey } from '../../lib/formatters';
import type { CurrencyCode, Transaction } from '../../types/finance';

interface MonthlySpendingLineChartProps {
  transactions: Transaction[];
  currency: CurrencyCode | string;
  monthlyBudgetCap: number;
}

interface MonthlySpendPoint {
  monthKey: string;
  label: string;
  spending: number;
  budgetCap: number;
}

interface CustomTooltipProps {
  active?: boolean;
  payload?: Array<{ value?: number; dataKey?: string }>;
  label?: string;
  currency: CurrencyCode | string;
}

const SpendingTooltip: React.FC<CustomTooltipProps> = ({ active, payload, label, currency }) => {
  if (!active || !payload || payload.length === 0) return null;
  const spendValue = payload.find((p) => p.dataKey === 'spending')?.value ?? 0;
  const capValue = payload.find((p) => p.dataKey === 'budgetCap')?.value ?? 0;

  return (
    <div className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3.5 py-2.5 shadow-sm text-xs">
      <p className="font-medium text-slate-900 dark:text-slate-100">{label}</p>
      <div className="mt-1.5 space-y-1 font-mono tabular-nums">
        <p className="text-teal-700 dark:text-teal-400">
          Spent: {formatCurrency(Number(spendValue), currency)}
        </p>
        {capValue > 0 && (
          <p className="text-slate-500 dark:text-slate-400">
            Budget Cap: {formatCurrency(Number(capValue), currency)}
          </p>
        )}
      </div>
    </div>
  );
};

export const MonthlySpendingLineChart: React.FC<MonthlySpendingLineChartProps> = ({
  transactions,
  currency,
  monthlyBudgetCap,
}) => {
  const [tableMode, setTableMode] = useState(false);

  const { points, totalSixMonths, monthlyAverage, momDeltaPct } = useMemo(() => {
    const now = new Date();
    const list: MonthlySpendPoint[] = [];

    for (let i = 5; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const mk = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      let spending = 0;

      for (const tx of transactions) {
        if (tx.type === 'expense' && getMonthKey(tx.date) === mk) {
          spending += tx.amount;
        }
      }

      list.push({
        monthKey: mk,
        label: d.toLocaleDateString('en-US', { month: 'short', year: '2-digit' }),
        spending: Math.round(spending * 100) / 100,
        budgetCap: Math.round(monthlyBudgetCap * 100) / 100,
      });
    }

    const total = list.reduce((sum, p) => sum + p.spending, 0);
    const avg = list.length > 0 ? total / list.length : 0;
    const prev = list.length >= 2 ? list[list.length - 2].spending : 0;
    const curr = list.length >= 1 ? list[list.length - 1].spending : 0;
    const delta = prev > 0 ? Math.round(((curr - prev) / prev) * 1000) / 10 : null;

    return {
      points: list,
      totalSixMonths: total,
      monthlyAverage: avg,
      momDeltaPct: delta,
    };
  }, [transactions, monthlyBudgetCap]);

  const reduceMotion =
    typeof document !== 'undefined' &&
    (document.documentElement.classList.contains('reduce-motion') ||
      window.matchMedia('(prefers-reduced-motion: reduce)').matches);

  return (
    <section
      data-surface="card"
      aria-labelledby="six-month-spend-heading"
      className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6"
    >
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2
            id="six-month-spend-heading"
            className="text-base font-semibold text-slate-900 dark:text-slate-100"
          >
            6-Month Spending Trajectory
          </h2>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
            Long-term monthly expense curve compared with your rolling average
            {monthlyBudgetCap > 0 ? ' and monthly budget cap' : ''}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-4 shrink-0">
          <div className="flex items-center gap-5 text-xs">
            <div>
              <span className="text-slate-500 dark:text-slate-400">6M Total </span>
              <span className="font-mono tabular-nums font-semibold text-slate-900 dark:text-slate-100">
                {formatCurrency(totalSixMonths, currency)}
              </span>
            </div>
            <div>
              <span className="text-slate-500 dark:text-slate-400">Avg/Mo </span>
              <span className="font-mono tabular-nums font-semibold text-slate-900 dark:text-slate-100">
                {formatCurrency(monthlyAverage, currency)}
              </span>
            </div>
            {momDeltaPct !== null && (
              <div>
                <span className="text-slate-500 dark:text-slate-400">MoM </span>
                <span
                  className={`font-mono tabular-nums font-semibold ${
                    momDeltaPct <= 0
                      ? 'text-emerald-700 dark:text-emerald-400'
                      : 'text-amber-700 dark:text-amber-400'
                  }`}
                >
                  {momDeltaPct > 0 ? `+${momDeltaPct}% higher` : `${momDeltaPct}% lower`}
                </span>
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={() => setTableMode((v) => !v)}
            aria-label={
              tableMode ? 'Switch to 6-month line chart' : 'Switch to 6-month spending data table'
            }
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 min-h-[36px]"
          >
            {tableMode ? (
              <LineChartIcon className="w-3.5 h-3.5" aria-hidden="true" />
            ) : (
              <Table className="w-3.5 h-3.5" aria-hidden="true" />
            )}
            <span>{tableMode ? 'Line Chart' : 'Data Table'}</span>
          </button>
        </div>
      </div>

      {tableMode ? (
        <div className="mt-4 overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400">
                <th scope="col" className="py-2.5 font-medium">Month</th>
                <th scope="col" className="py-2.5 font-medium text-right">Monthly Spend</th>
                <th scope="col" className="py-2.5 font-medium text-right">6-Month Average</th>
                {monthlyBudgetCap > 0 && (
                  <th scope="col" className="py-2.5 font-medium text-right">Budget Cap</th>
                )}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {points.map((pt) => (
                <tr key={pt.monthKey} className="h-10">
                  <td className="py-2 font-medium text-slate-900 dark:text-slate-100">{pt.label}</td>
                  <td className="py-2 text-right font-mono tabular-nums text-slate-900 dark:text-slate-100">
                    {formatCurrency(pt.spending, currency)}
                  </td>
                  <td className="py-2 text-right font-mono tabular-nums text-slate-500 dark:text-slate-400">
                    {formatCurrency(monthlyAverage, currency)}
                  </td>
                  {monthlyBudgetCap > 0 && (
                    <td
                      className={`py-2 text-right font-mono tabular-nums ${
                        pt.spending > pt.budgetCap
                          ? 'text-red-700 dark:text-red-400'
                          : 'text-slate-500 dark:text-slate-400'
                      }`}
                    >
                      {formatCurrency(pt.budgetCap, currency)}
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="mt-5 h-64 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={points} margin={{ top: 10, right: 16, left: 4, bottom: 4 }}>
              <CartesianGrid
                strokeDasharray="3 3"
                vertical={false}
                stroke="currentColor"
                className="text-slate-200 dark:text-slate-800"
              />
              <XAxis
                dataKey="label"
                tickLine={false}
                axisLine={false}
                tick={{ fontSize: 12, fill: '#64748B' }}
                dy={6}
              />
              <YAxis
                tickLine={false}
                axisLine={false}
                width={56}
                tick={{ fontSize: 11, fill: '#64748B' }}
                tickFormatter={(val: number) => formatCompactCurrency(val, currency)}
              />
              <Tooltip content={<SpendingTooltip currency={currency} />} />
              {monthlyAverage > 0 && (
                <ReferenceLine
                  y={monthlyAverage}
                  stroke="#94A3B8"
                  strokeDasharray="4 4"
                  label={{
                    value: '6M Avg',
                    position: 'insideTopRight',
                    fill: '#64748B',
                    fontSize: 11,
                  }}
                />
              )}
              {monthlyBudgetCap > 0 && (
                <Line
                  type="monotone"
                  dataKey="budgetCap"
                  name="Monthly Budget Cap"
                  stroke="#D97706"
                  strokeWidth={1.5}
                  strokeDasharray="5 5"
                  dot={false}
                  isAnimationActive={!reduceMotion}
                />
              )}
              <Line
                type="monotone"
                dataKey="spending"
                name="Monthly Spend"
                stroke="#0D9488"
                strokeWidth={2.5}
                dot={{ r: 4, strokeWidth: 2, fill: '#0D9488', stroke: '#FFFFFF' }}
                activeDot={{ r: 6, strokeWidth: 2, fill: '#0D9488', stroke: '#FFFFFF' }}
                isAnimationActive={!reduceMotion}
              />
            </LineChart>
          </ResponsiveContainer>
        </div>
      )}
    </section>
  );
};
