import React, { useEffect, useState } from 'react';
import { Link2, RefreshCw, Trash2, Upload, Plus, Check, Copy } from 'lucide-react';
import { formatCurrency } from '../../lib/formatters';
import type { AccountType, BankAccount, BudgetCategory, CurrencyCode, TransactionType } from '../../types/finance';

interface AccountsSyncViewProps {
  uid: string;
  currency: CurrencyCode | string;
  accounts: BankAccount[];
  categories: BudgetCategory[];
  wsConnected: boolean;
  syncing: boolean;
  lastSyncAt: string | null;
  onTriggerSync: (accountId?: string) => Promise<unknown>;
  onAddAccount: (input: {
    institutionName: string;
    accountName: string;
    accountType: AccountType;
    mask: string;
    balance: number;
    currency: string;
    syncProvider: 'oauth2' | 'manual' | 'csv';
  }) => Promise<string>;
  onRemoveAccount: (accountId: string) => Promise<void>;
  onImportTransactions: (
    accountId: string,
    rows: Array<{
      date: string;
      merchant: string;
      description: string;
      amount: number;
      type: TransactionType;
      categoryId: string;
    }>
  ) => Promise<number>;
}

export const AccountsSyncView: React.FC<AccountsSyncViewProps> = ({
  uid,
  currency,
  accounts,
  categories,
  wsConnected,
  syncing,
  lastSyncAt,
  onTriggerSync,
  onAddAccount,
  onRemoveAccount,
  onImportTransactions,
}) => {
  const [oauthStatus, setOauthStatus] = useState<{
    configured: boolean;
    redirectUri: string;
    scope: string;
  } | null>(null);
  const [institutionInput, setInstitutionInput] = useState('');
  const [accountNameInput, setAccountNameInput] = useState('');
  const [accountTypeInput, setAccountTypeInput] = useState<AccountType>('checking');
  const [maskInput, setMaskInput] = useState('');
  const [balanceInput, setBalanceInput] = useState('');
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [copiedUri, setCopiedUri] = useState(false);

  // CSV statement upload state
  const [targetAccountId, setTargetAccountId] = useState(accounts[0]?.id || '');
  const [importing, setImporting] = useState(false);

  useEffect(() => {
    fetch(`/api/oauth/bank/status?uid=${encodeURIComponent(uid)}`)
      .then((res) => res.json())
      .then((json) => setOauthStatus(json))
      .catch(() => {});
  }, [uid]);

  const handleOAuthConnect = async () => {
    setErrorMessage(null);
    setStatusMessage(null);
    try {
      const institution = institutionInput.trim() || 'Open Banking';
      const res = await fetch(
        `/api/oauth/bank/url?uid=${encodeURIComponent(uid)}&institution=${encodeURIComponent(institution)}`
      );
      const json = (await res.json()) as {
        configured: boolean;
        url: string | null;
        redirectUri: string;
      };

      if (!json.configured || !json.url) {
        setErrorMessage(
          `External OAuth2 provider variables (BANK_OAUTH_CLIENT_ID, BANK_OAUTH_CLIENT_SECRET, BANK_OAUTH_AUTHORIZE_URL, BANK_OAUTH_TOKEN_URL) are not configured in server Secrets yet. Register redirect URI ${json.redirectUri} with your Open Banking provider.`
        );
        return;
      }

      const popup = window.open(json.url, 'bank_oauth_popup', 'width=600,height=720');
      if (!popup) {
        setErrorMessage('Popup window was blocked by the browser. Allow popups for this site and retry.');
      } else {
        setStatusMessage('OAuth2 authorization window opened. Complete sign-in in the popup.');
      }
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Unable to initiate OAuth2 flow.');
    }
  };

  const handleManualAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    setStatusMessage(null);
    if (!institutionInput.trim() || !accountNameInput.trim()) {
      setErrorMessage('Institution name and account name are required.');
      return;
    }
    try {
      await onAddAccount({
        institutionName: institutionInput.trim(),
        accountName: accountNameInput.trim(),
        accountType: accountTypeInput,
        mask: maskInput.trim() || '0000',
        balance: Number(balanceInput) || 0,
        currency: String(currency),
        syncProvider: 'manual',
      });
      setInstitutionInput('');
      setAccountNameInput('');
      setMaskInput('');
      setBalanceInput('');
      setStatusMessage('Account linked to your ledger.');
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Failed to create account.');
    }
  };

  const handleCsvUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setErrorMessage(null);
    setStatusMessage(null);

    const destAccountId = targetAccountId || accounts[0]?.id;
    if (!destAccountId) {
      setErrorMessage('Add an account first before importing a CSV statement.');
      return;
    }

    setImporting(true);
    try {
      const csvContent = await file.text();
      const parseRes = await fetch('/api/bank/parse-statement', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ csvContent }),
      });
      const parseJson = (await parseRes.json()) as {
        rows?: Array<{
          date: string;
          merchant: string;
          description: string;
          amount: number;
          type: TransactionType;
          suggestedCategory: string;
        }>;
        error?: string;
      };
      if (!parseRes.ok || !parseJson.rows) {
        throw new Error(parseJson.error || 'CSV parsing failed.');
      }
      if (parseJson.rows.length === 0) {
        setErrorMessage('No valid transaction rows were found in the uploaded CSV.');
        return;
      }

      const defaultCatId = categories[0]?.id || 'uncategorized';
      const mapped = parseJson.rows.map((r) => {
        const matched = categories.find(
          (c) => c.name.toLowerCase() === r.suggestedCategory.toLowerCase()
        );
        return {
          date: r.date,
          merchant: r.merchant,
          description: r.description,
          amount: r.amount,
          type: r.type,
          categoryId: matched?.id || defaultCatId,
        };
      });

      const importedCount = await onImportTransactions(destAccountId, mapped);
      setStatusMessage(`Imported and categorized ${importedCount} transactions from ${file.name}.`);
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Statement import failed.');
    } finally {
      setImporting(false);
      e.target.value = '';
    }
  };

  const displayRedirectUri =
    oauthStatus?.redirectUri || `${window.location.origin}/auth/bank/callback`;

  const copyRedirectUri = () => {
    navigator.clipboard?.writeText(displayRedirectUri);
    setCopiedUri(true);
    window.setTimeout(() => setCopiedUri(false), 2000);
  };

  return (
    <div className="space-y-6">
      {/* Real-time OAuth2 Bank Connection Card */}
      <section
        data-surface="card"
        aria-labelledby="oauth-sync-heading"
        className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6"
      >
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 id="oauth-sync-heading" className="text-base font-semibold text-slate-900 dark:text-slate-100">
              OAuth2 Bank Account Syncing
            </h2>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Real-time WebSocket stream: {wsConnected ? 'Connected' : 'Reconnecting'}
              {lastSyncAt ? ` · Last synced ${new Date(lastSyncAt).toLocaleTimeString()}` : ''}
            </p>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => onTriggerSync()}
              disabled={syncing}
              className="inline-flex items-center gap-2 rounded-lg border border-slate-200 dark:border-slate-700 px-4 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors min-h-[40px]"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${syncing ? 'animate-spin' : ''}`} aria-hidden="true" />
              <span>{syncing ? 'Syncing Accounts...' : 'Sync All Accounts'}</span>
            </button>
            <button
              type="button"
              onClick={handleOAuthConnect}
              className="inline-flex items-center gap-2 rounded-lg bg-teal-600 hover:bg-teal-700 px-4 py-2 text-xs font-medium text-white transition-colors min-h-[40px]"
            >
              <Link2 className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Connect via OAuth2</span>
            </button>
          </div>
        </div>

        <div className="mt-4 pt-4 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="text-slate-600 dark:text-slate-300">
            <span>OAuth2 Callback URI: </span>
            <code className="font-mono text-slate-900 dark:text-slate-100 break-all">
              {displayRedirectUri}
            </code>
          </div>
          <button
            type="button"
            onClick={copyRedirectUri}
            className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 dark:border-slate-700 px-2.5 py-1 text-xs text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          >
            {copiedUri ? <Check className="w-3.5 h-3.5 text-emerald-600" aria-hidden="true" /> : <Copy className="w-3.5 h-3.5" aria-hidden="true" />}
            <span>{copiedUri ? 'Copied' : 'Copy URI'}</span>
          </button>
        </div>

        {statusMessage && (
          <div role="status" aria-live="polite" className="mt-4 rounded-lg border border-teal-300 dark:border-teal-800 bg-teal-50 dark:bg-teal-950/50 px-4 py-3 text-xs text-teal-900 dark:text-teal-200">
            {statusMessage}
          </div>
        )}
        {errorMessage && (
          <div role="alert" className="mt-4 rounded-lg border border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/50 px-4 py-3 text-xs text-amber-900 dark:text-amber-200">
            {errorMessage}
          </div>
        )}
      </section>

      {/* Connected Accounts List + Manual Link + CSV Import */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        <section
          data-surface="card"
          aria-labelledby="linked-accounts-heading"
          className="xl:col-span-7 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6"
        >
          <h2 id="linked-accounts-heading" className="text-base font-semibold text-slate-900 dark:text-slate-100">
            Connected Accounts ({accounts.length})
          </h2>
          {accounts.length === 0 ? (
            <p className="mt-4 text-sm text-slate-500 dark:text-slate-400">
              No accounts added yet. Connect an OAuth2 institution or add an account on the right.
            </p>
          ) : (
            <div className="mt-4 divide-y divide-slate-100 dark:divide-slate-800">
              {accounts.map((acct) => (
                <div key={acct.id} className="py-4 flex items-center justify-between gap-4">
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                      {acct.accountName}
                    </p>
                    <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                      <span>{acct.institutionName}</span>
                      <span aria-hidden="true"> · </span>
                      <span className="capitalize">{acct.accountType}</span>
                      <span aria-hidden="true"> · </span>
                      <span className="font-mono">···{acct.mask}</span>
                      <span aria-hidden="true"> · </span>
                      <span className="uppercase">{acct.syncProvider}</span>
                    </p>
                  </div>

                  <div className="flex items-center gap-3 shrink-0">
                    <span className="font-mono tabular-nums text-sm font-semibold text-slate-900 dark:text-slate-100">
                      {formatCurrency(acct.balance, acct.currency)}
                    </span>
                    <button
                      type="button"
                      onClick={() => onTriggerSync(acct.id)}
                      aria-label={`Sync ${acct.accountName}`}
                      className="p-2 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                    >
                      <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onRemoveAccount(acct.id)}
                      aria-label={`Remove ${acct.accountName}`}
                      className="p-2 rounded-lg border border-slate-200 dark:border-slate-700 text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 transition-colors"
                    >
                      <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        <div className="xl:col-span-5 space-y-6">
          {/* Add Account Form */}
          <section
            data-surface="card"
            aria-labelledby="add-account-heading"
            className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6"
          >
            <h2 id="add-account-heading" className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Add Bank or Card Account
            </h2>
            <form onSubmit={handleManualAdd} className="mt-4 space-y-3.5">
              <div>
                <label htmlFor="acct-inst" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Institution Name
                </label>
                <input
                  id="acct-inst"
                  type="text"
                  required
                  maxLength={80}
                  value={institutionInput}
                  onChange={(e) => setInstitutionInput(e.target.value)}
                  placeholder="Mercury, Chase, Ally..."
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="acct-name" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Account Label
                  </label>
                  <input
                    id="acct-name"
                    type="text"
                    required
                    maxLength={80}
                    value={accountNameInput}
                    onChange={(e) => setAccountNameInput(e.target.value)}
                    placeholder="Primary Checking"
                    className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
                  />
                </div>
                <div>
                  <label htmlFor="acct-type" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Account Type
                  </label>
                  <select
                    id="acct-type"
                    value={accountTypeInput}
                    onChange={(e) => setAccountTypeInput(e.target.value as AccountType)}
                    className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
                  >
                    <option value="checking">Checking</option>
                    <option value="savings">Savings</option>
                    <option value="credit">Credit Card</option>
                    <option value="investment">Investment</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="acct-mask" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Last 4 Digits
                  </label>
                  <input
                    id="acct-mask"
                    type="text"
                    maxLength={4}
                    value={maskInput}
                    onChange={(e) => setMaskInput(e.target.value)}
                    placeholder="4821"
                    className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm font-mono text-slate-900 dark:text-slate-100"
                  />
                </div>
                <div>
                  <label htmlFor="acct-balance" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Current Balance
                  </label>
                  <input
                    id="acct-balance"
                    type="number"
                    step="0.01"
                    required
                    value={balanceInput}
                    onChange={(e) => setBalanceInput(e.target.value)}
                    placeholder="0.00"
                    className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm font-mono tabular-nums text-slate-900 dark:text-slate-100"
                  />
                </div>
              </div>

              <button
                type="submit"
                className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-teal-600 hover:bg-teal-700 px-4 py-2.5 text-sm font-medium text-white transition-colors min-h-[40px]"
              >
                <Plus className="w-4 h-4" aria-hidden="true" />
                <span>Add Account</span>
              </button>
            </form>
          </section>

          {/* CSV Statement Import */}
          <section
            data-surface="card"
            aria-labelledby="csv-import-heading"
            className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6"
          >
            <h2 id="csv-import-heading" className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Import CSV Bank Statement
            </h2>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Upload a CSV export (Date, Merchant, Amount) to auto-categorize and sync entries.
            </p>

            <div className="mt-4 space-y-3">
              <div>
                <label htmlFor="csv-target-acct" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Target Account
                </label>
                <select
                  id="csv-target-acct"
                  value={targetAccountId || accounts[0]?.id || ''}
                  onChange={(e) => setTargetAccountId(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
                >
                  {accounts.length === 0 && <option value="">Add an account first</option>}
                  {accounts.map((acct) => (
                    <option key={acct.id} value={acct.id}>
                      {acct.accountName} (···{acct.mask})
                    </option>
                  ))}
                </select>
              </div>

              <label className="w-full inline-flex items-center justify-center gap-2 rounded-lg border border-dashed border-slate-300 dark:border-slate-700 px-4 py-3 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer transition-colors">
                <Upload className="w-4 h-4 text-teal-600 dark:text-teal-400" aria-hidden="true" />
                <span>{importing ? 'Parsing & Importing...' : 'Choose CSV Statement File'}</span>
                <input
                  type="file"
                  accept=".csv,text/csv"
                  onChange={handleCsvUpload}
                  disabled={importing || accounts.length === 0}
                  className="sr-only"
                />
              </label>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
};
