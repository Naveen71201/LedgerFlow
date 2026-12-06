import React from 'react';
import { AlertTriangle, CheckCircle2, ArrowUpRight, Plus, RefreshCw } from 'lucide-react';
import { formatCurrency, formatDateShort } from '../../lib/formatters';
import { CashflowChart } from '../charts/CashflowChart';
import { CategoryBreakdownChart } from '../charts/CategoryBreakdownChart';
import { MonthlySpendingLineChart } from '../charts/MonthlySpendingLineChart';
import type {
  AppRoute,
  BankAccount,
  BudgetCategory,
  CurrencyCode,
  SavingsAlert,
  SavingsGoal,
  Transaction,
} from '../../types/finance';

interface OverviewViewProps {
  currency: CurrencyCode | string;
  accounts: BankAccount[];
  categories: BudgetCategory[];
  transactions: Transaction[];
  goals: SavingsGoal[];
  alerts: SavingsAlert[];
  analytics: {
    netWorth: number;
    monthSpend: number;
    monthIncome: number;
    monthlySurplus: number;
    savingsRate: number;
    categorySpendMap: Map<string, number>;
    totalBudgetLimit: number;
  };
  loading: boolean;
  onNavigate: (route: AppRoute) => void;
  onOpenAddTransaction: () => void;
  onAcknowledgeAlert: (id: string) => Promise<void>;
  onLoadStarterPortfolio: () => Promise<void>;
  onSyncAll: () => Promise<unknown>;
  syncing: boolean;
}

export const OverviewView: React.FC<OverviewViewProps> = ({
  currency,
  accounts,
  categories,
  transactions,
  goals,
  alerts,
  analytics,
  loading,
  onNavigate,
  onOpenAddTransaction,
  onAcknowledgeAlert,
  onLoadStarterPortfolio,
  onSyncAll,
  syncing,
}) => {
  const categoryMap = new Map(categories.map((c) => [c.id, c]));
  const accountMap = new Map(accounts.map((a) => [a.id, a]));
  const unreadAlerts = alerts.filter((a) => !a.acknowledged);
  const activeGoals = goals.filter((g) => g.status === 'active');

  if (loading) {
    return (
      <div className="space-y-6" aria-busy="true" aria-label="Loading financial workspace">
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-28 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 animate-pulse" />
          ))}
        </div>
        <div className="h-72 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 animate-pulse" />
      </div>
    );
  }

  if (accounts.length === 0) {
    return (
      <section
        data-surface="card"
        className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-8 max-w-3xl"
      >
        <h2 className="font-display text-2xl font-semibold text-slate-900 dark:text-slate-100">
          Initialize Your Financial Workspace
        </h2>
        <p className="mt-2 text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
          Connect a bank account via OAuth2, import a CSV bank statement, or load a starter
          template with checking, high-yield savings, custom budget categories, and automated
          savings alerts to explore every analytics chart immediately.
        </p>
        <div className="mt-6 flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={onLoadStarterPortfolio}
            className="inline-flex items-center gap-2 rounded-lg bg-teal-600 hover:bg-teal-700 px-5 py-2.5 text-sm font-medium text-white transition-colors min-h-[44px]"
          >
            <Plus className="w-4 h-4" aria-hidden="true" />
            <span>Load Starter Portfolio</span>
          </button>
          <button
            type="button"
            onClick={() => onNavigate('accounts')}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-200 dark:border-slate-700 px-5 py-2.5 text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors min-h-[44px]"
          >
            <span>Connect Bank Account</span>
            <ArrowUpRight className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
      </section>
    );
  }

  const budgetUtilization =
    analytics.totalBudgetLimit > 0
      ? Math.round((analytics.monthSpend / analytics.totalBudgetLimit) * 100)
      : 0;

  return (
    <div className="space-y-6">
      {/* 4-column KPI strip */}
      <section aria-label="Key financial metrics" className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div
          data-surface="card"
          className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5"
        >
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Net Balance</p>
          <p className="mt-2 font-mono tabular-nums text-2xl font-semibold text-slate-900 dark:text-slate-100">
            {formatCurrency(analytics.netWorth, currency)}
          </p>
          <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400">
            Across {accounts.length} {accounts.length === 1 ? 'account' : 'accounts'}
          </p>
        </div>

        <div
          data-surface="card"
          className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5"
        >
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Monthly Spend</p>
          <p className="mt-2 font-mono tabular-nums text-2xl font-semibold text-slate-900 dark:text-slate-100">
            {formatCurrency(analytics.monthSpend, currency)}
          </p>
          <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400">
            {analytics.totalBudgetLimit > 0
              ? `${budgetUtilization}% of ${formatCurrency(analytics.totalBudgetLimit, currency)} cap`
              : 'No monthly cap set'}
          </p>
        </div>

        <div
          data-surface="card"
          className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5"
        >
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Net Savings Rate</p>
          <p
            className={`mt-2 font-mono tabular-nums text-2xl font-semibold ${
              analytics.savingsRate >= 20
                ? 'text-emerald-700 dark:text-emerald-400'
                : analytics.savingsRate >= 0
                ? 'text-amber-700 dark:text-amber-400'
                : 'text-red-700 dark:text-red-400'
            }`}
          >
            {analytics.savingsRate}%
          </p>
          <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400">
            Surplus: {formatCurrency(analytics.monthlySurplus, currency)}
          </p>
        </div>

        <div
          data-surface="card"
          className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5"
        >
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Active Goals &amp; Alerts</p>
          <p className="mt-2 font-mono tabular-nums text-2xl font-semibold text-slate-900 dark:text-slate-100">
            {activeGoals.length} Goals
          </p>
          <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400">
            {unreadAlerts.length} unread {unreadAlerts.length === 1 ? 'alert' : 'alerts'}
          </p>
        </div>
      </section>

      {/* Primary analytics grid */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        <div className="xl:col-span-7">
          <CashflowChart transactions={transactions} currency={currency} />
        </div>
        <div className="xl:col-span-5">
          <CategoryBreakdownChart
            categories={categories}
            spendMap={analytics.categorySpendMap}
            currency={currency}
            onSelectCategory={() => onNavigate('transactions')}
          />
        </div>
      </div>

      {/* 6-Month Spending Trajectory (Recharts) */}
      <MonthlySpendingLineChart
        transactions={transactions}
        currency={currency}
        monthlyBudgetCap={analytics.totalBudgetLimit}
      />

      {/* Recent transactions + Automated alerts */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        <section
          data-surface="card"
          aria-labelledby="recent-tx-heading"
          className="xl:col-span-7 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6"
        >
          <div className="flex items-center justify-between gap-4">
            <div>
              <h2 id="recent-tx-heading" className="text-base font-semibold text-slate-900 dark:text-slate-100">
                Recent Ledger Activity
              </h2>
              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                Live synced and manually logged transactions
              </p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={onOpenAddTransaction}
                className="inline-flex items-center gap-1.5 rounded-lg bg-teal-600 hover:bg-teal-700 px-3 py-1.5 text-xs font-medium text-white transition-colors whitespace-nowrap shrink-0"
              >
                <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Add Entry</span>
              </button>
              <button
                type="button"
                onClick={() => onNavigate('transactions')}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
              >
                <span>View All</span>
              </button>
            </div>
          </div>

          {transactions.length === 0 ? (
            <p className="mt-6 text-sm text-slate-500 dark:text-slate-400">
              No transactions recorded yet. Add an entry or import a bank statement.
            </p>
          ) : (
            <div className="mt-4 overflow-x-auto">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400">
                    <th scope="col" className="py-2.5 font-medium">Merchant</th>
                    <th scope="col" className="py-2.5 font-medium">Details</th>
                    <th scope="col" className="py-2.5 font-medium text-right">Amount</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {transactions.slice(0, 6).map((tx) => {
                    const cat = categoryMap.get(tx.categoryId);
                    const acct = accountMap.get(tx.accountId);
                    return (
                      <tr key={tx.id} className="h-11 hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors">
                        <td className="py-2 pr-3 font-medium text-slate-900 dark:text-slate-100">
                          {tx.merchant}
                        </td>
                        <td className="py-2 pr-3 text-xs text-slate-500 dark:text-slate-400">
                          <span>{cat?.name || 'Uncategorized'}</span>
                          <span aria-hidden="true"> · </span>
                          <span>{acct?.accountName || 'Account'}</span>
                          <span aria-hidden="true"> · </span>
                          <span>{formatDateShort(tx.date)}</span>
                        </td>
                        <td
                          className={`py-2 text-right font-mono tabular-nums font-medium whitespace-nowrap ${
                            tx.type === 'income'
                              ? 'text-emerald-700 dark:text-emerald-400'
                              : 'text-slate-900 dark:text-slate-100'
                          }`}
                        >
                          {tx.type === 'income' ? '+' : tx.type === 'expense' ? '-' : ''}
                          {formatCurrency(tx.amount, currency)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <section
          data-surface="card"
          aria-labelledby="alerts-panel-heading"
          className="xl:col-span-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6"
        >
          <div className="flex items-center justify-between gap-4">
            <div>
              <h2 id="alerts-panel-heading" className="text-base font-semibold text-slate-900 dark:text-slate-100">
                Automated Savings Alerts
              </h2>
              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                Real-time budget warnings and milestone triggers
              </p>
            </div>
            <button
              type="button"
              onClick={() => onSyncAll()}
              disabled={syncing}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${syncing ? 'animate-spin' : ''}`} aria-hidden="true" />
              <span>{syncing ? 'Syncing...' : 'Sync Feed'}</span>
            </button>
          </div>

          {unreadAlerts.length === 0 ? (
            <div className="mt-6 py-6 border-t border-slate-100 dark:border-slate-800 text-sm text-slate-500 dark:text-slate-400">
              All active alerts are acknowledged. Automated rules monitor every incoming transaction.
            </div>
          ) : (
            <ul className="mt-4 divide-y divide-slate-100 dark:divide-slate-800" aria-live="polite">
              {unreadAlerts.slice(0, 4).map((alert) => {
                const isWarning = alert.severity === 'warning' || alert.severity === 'critical';
                return (
                  <li key={alert.id} className="py-3.5 flex items-start justify-between gap-3">
                    <div className="flex items-start gap-2.5 min-w-0">
                      {isWarning ? (
                        <AlertTriangle
                          className={`w-4 h-4 mt-0.5 shrink-0 ${
                            alert.severity === 'critical'
                              ? 'text-red-600 dark:text-red-400'
                              : 'text-amber-600 dark:text-amber-400'
                          }`}
                          aria-hidden="true"
                        />
                      ) : (
                        <CheckCircle2
                          className="w-4 h-4 mt-0.5 shrink-0 text-teal-600 dark:text-teal-400"
                          aria-hidden="true"
                        />
                      )}
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-slate-900 dark:text-slate-100">
                          {alert.title}
                        </p>
                        <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                          {alert.message}
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => onAcknowledgeAlert(alert.id)}
                      className="px-2.5 py-1 text-xs font-medium rounded-md border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
                    >
                      Dismiss
                    </button>
                  </li>
                );
              })}
            </ul>
          )}

          <div className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800">
            <button
              type="button"
              onClick={() => onNavigate('goals')}
              className="text-xs font-medium text-teal-700 dark:text-teal-400 hover:underline"
            >
              Configure automated alert rules &amp; savings goals →
            </button>
          </div>
        </section>
      </div>
    </div>
  );
};
