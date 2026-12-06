import React, { useMemo, useState } from 'react';
import { Table, BarChart3 } from 'lucide-react';
import { formatCompactCurrency, formatCurrency, getMonthKey } from '../../lib/formatters';
import type { CurrencyCode, Transaction } from '../../types/finance';

interface CashflowChartProps {
  transactions: Transaction[];
  currency: CurrencyCode | string;
}

type RangeOption = '30d' | '3m' | '6m';

interface BucketPoint {
  key: string;
  label: string;
  income: number;
  expense: number;
  net: number;
}

export const CashflowChart: React.FC<CashflowChartProps> = ({ transactions, currency }) => {
  const [range, setRange] = useState<RangeOption>('6m');
  const [tableMode, setTableMode] = useState(false);
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);

  const buckets = useMemo<BucketPoint[]>(() => {
    const now = new Date();
    if (range === '30d') {
      // 4 weekly buckets over the last 28-30 days
      const weeks: BucketPoint[] = [];
      for (let w = 3; w >= 0; w--) {
        const end = new Date(now.getTime() - w * 7 * 86400000);
        const start = new Date(end.getTime() - 6 * 86400000);
        const startIso = start.toISOString().slice(0, 10);
        const endIso = end.toISOString().slice(0, 10);
        let income = 0;
        let expense = 0;
        for (const tx of transactions) {
          if (tx.date >= startIso && tx.date <= endIso) {
            if (tx.type === 'income') income += tx.amount;
            else if (tx.type === 'expense') expense += tx.amount;
          }
        }
        weeks.push({
          key: `${startIso}`,
          label: `${start.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}`,
          income,
          expense,
          net: income - expense,
        });
      }
      return weeks;
    }

    const monthCount = range === '3m' ? 3 : 6;
    const months: BucketPoint[] = [];
    for (let i = monthCount - 1; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const mk = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      let income = 0;
      let expense = 0;
      for (const tx of transactions) {
        if (getMonthKey(tx.date) === mk) {
          if (tx.type === 'income') income += tx.amount;
          else if (tx.type === 'expense') expense += tx.amount;
        }
      }
      months.push({
        key: mk,
        label: d.toLocaleDateString('en-US', { month: 'short', year: '2-digit' }),
        income,
        expense,
        net: income - expense,
      });
    }
    return months;
  }, [transactions, range]);

  const maxVal = useMemo(() => {
    let peak = 100;
    for (const b of buckets) {
      if (b.income > peak) peak = b.income;
      if (b.expense > peak) peak = b.expense;
    }
    return peak * 1.15;
  }, [buckets]);

  const chartWidth = 640;
  const chartHeight = 230;
  const padLeft = 56;
  const padRight = 16;
  const padTop = 16;
  const padBottom = 32;
  const plotW = chartWidth - padLeft - padRight;
  const plotH = chartHeight - padTop - padBottom;

  const activePoint = hoverIdx !== null ? buckets[hoverIdx] : null;

  return (
    <section
      data-surface="card"
      aria-labelledby="cashflow-chart-heading"
      className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6"
    >
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 id="cashflow-chart-heading" className="text-base font-semibold text-slate-900 dark:text-slate-100">
            Cashflow &amp; Spending Trend
          </h2>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
            Income inflows compared against categorized outflows
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <div
            role="group"
            aria-label="Select cashflow timeframe"
            className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg"
          >
            {(['30d', '3m', '6m'] as RangeOption[]).map((opt) => (
              <button
                key={opt}
                type="button"
                onClick={() => setRange(opt)}
                aria-pressed={range === opt}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  range === opt
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {opt.toUpperCase()}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => setTableMode((v) => !v)}
            aria-label={tableMode ? 'Switch to chart view' : 'Switch to accessible data table view'}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 min-h-[36px]"
          >
            {tableMode ? <BarChart3 className="w-3.5 h-3.5" aria-hidden="true" /> : <Table className="w-3.5 h-3.5" aria-hidden="true" />}
            <span>{tableMode ? 'Chart' : 'Data Table'}</span>
          </button>
        </div>
      </div>

      {/* Legend & live hovered summary */}
      <div className="mt-4 flex flex-wrap items-center justify-between gap-4 text-xs text-slate-600 dark:text-slate-300">
        <div className="flex items-center gap-5">
          <span className="inline-flex items-center gap-2">
            <span className="w-2.5 h-2.5 rounded-xs bg-teal-600 dark:bg-teal-400" aria-hidden="true" />
            <span>Income</span>
          </span>
          <span className="inline-flex items-center gap-2">
            <span className="w-2.5 h-2.5 rounded-xs bg-slate-400 dark:bg-slate-500" aria-hidden="true" />
            <span>Expenses</span>
          </span>
        </div>

        {activePoint && (
          <div className="font-mono tabular-nums text-xs text-slate-800 dark:text-slate-200">
            {activePoint.label} · In: {formatCurrency(activePoint.income, currency)} · Out:{' '}
            {formatCurrency(activePoint.expense, currency)} · Net: {formatCurrency(activePoint.net, currency)}
          </div>
        )}
      </div>

      {tableMode ? (
        <div className="mt-4 overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400">
                <th scope="col" className="py-2.5 font-medium">Period</th>
                <th scope="col" className="py-2.5 font-medium text-right">Income</th>
                <th scope="col" className="py-2.5 font-medium text-right">Expenses</th>
                <th scope="col" className="py-2.5 font-medium text-right">Net Cashflow</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {buckets.map((b) => (
                <tr key={b.key} className="h-10">
                  <td className="py-2 font-medium text-slate-900 dark:text-slate-100">{b.label}</td>
                  <td className="py-2 text-right font-mono tabular-nums text-emerald-700 dark:text-emerald-400">
                    {formatCurrency(b.income, currency)}
                  </td>
                  <td className="py-2 text-right font-mono tabular-nums text-slate-700 dark:text-slate-300">
                    {formatCurrency(b.expense, currency)}
                  </td>
                  <td
                    className={`py-2 text-right font-mono tabular-nums font-medium ${
                      b.net >= 0 ? 'text-emerald-700 dark:text-emerald-400' : 'text-red-700 dark:text-red-400'
                    }`}
                  >
                    {formatCurrency(b.net, currency)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="mt-4">
          <svg
            viewBox={`0 0 ${chartWidth} ${chartHeight}`}
            role="img"
            aria-label="Bar chart comparing income and expenses across recent periods"
            className="w-full h-auto overflow-visible"
          >
            {[0, 0.25, 0.5, 0.75, 1].map((tick) => {
              const y = padTop + plotH * (1 - tick);
              const val = maxVal * tick;
              return (
                <g key={tick}>
                  <line
                    x1={padLeft}
                    x2={chartWidth - padRight}
                    y1={y}
                    y2={y}
                    stroke="currentColor"
                    className="text-slate-200 dark:text-slate-800"
                    strokeWidth={1}
                  />
                  <text
                    x={padLeft - 8}
                    y={y + 4}
                    textAnchor="end"
                    className="fill-slate-500 dark:fill-slate-400 text-[10px] font-mono tabular-nums"
                  >
                    {formatCompactCurrency(val, currency)}
                  </text>
                </g>
              );
            })}

            {buckets.map((b, idx) => {
              const groupW = plotW / buckets.length;
              const barW = Math.min(24, groupW * 0.28);
              const cx = padLeft + groupW * idx + groupW / 2;
              const incH = Math.max(2, (b.income / maxVal) * plotH);
              const expH = Math.max(2, (b.expense / maxVal) * plotH);
              const isHovered = hoverIdx === idx;

              return (
                <g
                  key={b.key}
                  onMouseEnter={() => setHoverIdx(idx)}
                  onMouseLeave={() => setHoverIdx(null)}
                  className="cursor-pointer"
                >
                  <rect
                    x={padLeft + groupW * idx + 4}
                    y={padTop}
                    width={groupW - 8}
                    height={plotH}
                    fill={isHovered ? 'rgba(13, 148, 136, 0.06)' : 'transparent'}
                    rx={6}
                  />
                  <rect
                    x={cx - barW - 2}
                    y={padTop + plotH - incH}
                    width={barW}
                    height={incH}
                    rx={4}
                    className="fill-teal-600 dark:fill-teal-400 transition-opacity"
                  />
                  <rect
                    x={cx + 2}
                    y={padTop + plotH - expH}
                    width={barW}
                    height={expH}
                    rx={4}
                    className="fill-slate-400 dark:fill-slate-500 transition-opacity"
                  />
                  <text
                    x={cx}
                    y={chartHeight - 8}
                    textAnchor="middle"
                    className="fill-slate-600 dark:fill-slate-400 text-[11px]"
                  >
                    {b.label}
                  </text>
                </g>
              );
            })}
          </svg>
        </div>
      )}
    </section>
  );
};
