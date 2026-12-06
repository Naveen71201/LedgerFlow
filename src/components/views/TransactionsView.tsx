import React, { useMemo, useState } from 'react';
import { Download, Plus, Search, Trash2 } from 'lucide-react';
import { formatCurrency, formatDateShort } from '../../lib/formatters';
import type { BankAccount, BudgetCategory, CurrencyCode, Transaction, TransactionType } from '../../types/finance';

interface TransactionsViewProps {
  currency: CurrencyCode | string;
  transactions: Transaction[];
  accounts: BankAccount[];
  categories: BudgetCategory[];
  onOpenAddTransaction: () => void;
  onRecategorize: (txId: string, categoryId: string) => Promise<void>;
  onRemoveTransaction: (txId: string) => Promise<void>;
}

export const TransactionsView: React.FC<TransactionsViewProps> = ({
  currency,
  transactions,
  accounts,
  categories,
  onOpenAddTransaction,
  onRecategorize,
  onRemoveTransaction,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [typeFilter, setTypeFilter] = useState<'all' | TransactionType>('all');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [accountFilter, setAccountFilter] = useState<string>('all');

  const accountMap = useMemo(() => new Map(accounts.map((a) => [a.id, a])), [accounts]);
  const categoryMap = useMemo(() => new Map(categories.map((c) => [c.id, c])), [categories]);

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return transactions.filter((tx) => {
      if (typeFilter !== 'all' && tx.type !== typeFilter) return false;
      if (categoryFilter !== 'all' && tx.categoryId !== categoryFilter) return false;
      if (accountFilter !== 'all' && tx.accountId !== accountFilter) return false;
      if (q) {
        const catName = categoryMap.get(tx.categoryId)?.name.toLowerCase() || '';
        const acctName = accountMap.get(tx.accountId)?.accountName.toLowerCase() || '';
        const match =
          tx.merchant.toLowerCase().includes(q) ||
          tx.description.toLowerCase().includes(q) ||
          catName.includes(q) ||
          acctName.includes(q);
        if (!match) return false;
      }
      return true;
    });
  }, [transactions, searchQuery, typeFilter, categoryFilter, accountFilter, categoryMap, accountMap]);

  const handleExportCsv = () => {
    const header = ['Date', 'Merchant', 'Type', 'Category', 'Account', 'Amount', 'Status', 'Description'];
    const lines = filtered.map((tx) => {
      const cat = categoryMap.get(tx.categoryId)?.name || 'Uncategorized';
      const acct = accountMap.get(tx.accountId)?.accountName || 'Account';
      const signed = tx.type === 'expense' ? -tx.amount : tx.amount;
      return [
        tx.date,
        `"${tx.merchant.replace(/"/g, '""')}"`,
        tx.type,
        `"${cat.replace(/"/g, '""')}"`,
        `"${acct.replace(/"/g, '""')}"`,
        signed.toFixed(2),
        tx.status,
        `"${tx.description.replace(/"/g, '""')}"`,
      ].join(',');
    });

    const blob = new Blob([[header.join(','), ...lines].join('\n')], {
      type: 'text/csv;charset=utf-8;',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `ledgerflow-transactions-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <section
      data-surface="card"
      aria-labelledby="ledger-heading"
      className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6"
    >
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 id="ledger-heading" className="text-base font-semibold text-slate-900 dark:text-slate-100">
            Transaction Ledger ({filtered.length})
          </h2>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
            Search, filter, recategorize, or export your synced financial history
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handleExportCsv}
            disabled={filtered.length === 0}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 px-3.5 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-50 transition-colors min-h-[40px]"
          >
            <Download className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Download CSV</span>
          </button>
          <button
            type="button"
            onClick={onOpenAddTransaction}
            className="inline-flex items-center gap-1.5 rounded-lg bg-teal-600 hover:bg-teal-700 px-4 py-2 text-xs font-medium text-white transition-colors min-h-[40px]"
          >
            <Plus className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Add Transaction</span>
          </button>
        </div>
      </div>

      {/* Filter Toolbar */}
      <div className="mt-5 grid grid-cols-1 md:grid-cols-12 gap-3 pb-5 border-b border-slate-200 dark:border-slate-800">
        <div className="md:col-span-4 relative">
          <label htmlFor="tx-search" className="sr-only">
            Search transactions
          </label>
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" aria-hidden="true" />
          <input
            id="tx-search"
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search merchant, note, category..."
            className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 pl-9 pr-3 py-2 text-sm text-slate-900 dark:text-slate-100 min-h-[40px]"
          />
        </div>

        <div className="md:col-span-4 flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg overflow-x-auto">
          {(['all', 'expense', 'income', 'transfer'] as const).map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setTypeFilter(t)}
              aria-pressed={typeFilter === t}
              className={`flex-1 px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors capitalize whitespace-nowrap shrink-0 ${
                typeFilter === t
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              {t}
            </button>
          ))}
        </div>

        <div className="md:col-span-2">
          <label htmlFor="tx-filter-cat" className="sr-only">
            Filter by category
          </label>
          <select
            id="tx-filter-cat"
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs text-slate-900 dark:text-slate-100 min-h-[40px]"
          >
            <option value="all">All Categories</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </div>

        <div className="md:col-span-2">
          <label htmlFor="tx-filter-acct" className="sr-only">
            Filter by account
          </label>
          <select
            id="tx-filter-acct"
            value={accountFilter}
            onChange={(e) => setAccountFilter(e.target.value)}
            className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs text-slate-900 dark:text-slate-100 min-h-[40px]"
          >
            <option value="all">All Accounts</option>
            {accounts.map((a) => (
              <option key={a.id} value={a.id}>
                {a.accountName}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Table */}
      {filtered.length === 0 ? (
        <div className="py-10 text-center text-sm text-slate-500 dark:text-slate-400">
          No matching transactions found. Adjust filters or add a new entry.
        </div>
      ) : (
        <div className="mt-2 overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400">
                <th scope="col" className="py-3 pr-3 font-medium">Date</th>
                <th scope="col" className="py-3 pr-3 font-medium">Merchant &amp; Account</th>
                <th scope="col" className="py-3 pr-3 font-medium">Category</th>
                <th scope="col" className="py-3 pr-3 font-medium text-right">Amount</th>
                <th scope="col" className="py-3 pl-2 font-medium text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {filtered.map((tx) => {
                const acct = accountMap.get(tx.accountId);
                return (
                  <tr key={tx.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors">
                    <td className="py-3 pr-3 font-mono tabular-nums text-xs text-slate-500 dark:text-slate-400 whitespace-nowrap">
                      {formatDateShort(tx.date)}
                    </td>
                    <td className="py-3 pr-3">
                      <p className="font-medium text-slate-900 dark:text-slate-100">{tx.merchant}</p>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        <span>{acct?.accountName || 'Account'}</span>
                        <span aria-hidden="true"> · </span>
                        <span className="capitalize">{tx.source}</span>
                        {tx.description ? (
                          <>
                            <span aria-hidden="true"> · </span>
                            <span>{tx.description}</span>
                          </>
                        ) : null}
                      </p>
                    </td>
                    <td className="py-3 pr-3">
                      <label htmlFor={`cat-${tx.id}`} className="sr-only">
                        Category for {tx.merchant}
                      </label>
                      <select
                        id={`cat-${tx.id}`}
                        value={tx.categoryId}
                        onChange={(e) => onRecategorize(tx.id, e.target.value)}
                        className="rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 py-1.5 text-xs text-slate-800 dark:text-slate-200"
                      >
                        {categories.map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.name}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td
                      className={`py-3 pr-3 text-right font-mono tabular-nums font-medium whitespace-nowrap ${
                        tx.type === 'income'
                          ? 'text-emerald-700 dark:text-emerald-400'
                          : 'text-slate-900 dark:text-slate-100'
                      }`}
                    >
                      {tx.type === 'income' ? '+' : tx.type === 'expense' ? '-' : ''}
                      {formatCurrency(tx.amount, currency)}
                    </td>
                    <td className="py-3 pl-2 text-right">
                      <button
                        type="button"
                        onClick={() => onRemoveTransaction(tx.id)}
                        aria-label={`Delete transaction ${tx.merchant}`}
                        className="p-2 rounded-lg text-slate-500 hover:text-red-600 dark:text-slate-400 dark:hover:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 transition-colors"
                      >
                        <Trash2 className="w-4 h-4" aria-hidden="true" />
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
};
