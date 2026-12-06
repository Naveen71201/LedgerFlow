import type { Timestamp } from 'firebase/firestore';

export type CurrencyCode = 'USD' | 'EUR' | 'GBP' | 'CAD' | 'AUD' | 'JPY' | 'INR';
export type AccountType = 'checking' | 'savings' | 'credit' | 'investment';
export type SyncProvider = 'oauth2' | 'manual' | 'csv';
export type SyncStatus = 'synced' | 'syncing' | 'attention' | 'manual';
export type CategoryKind = 'expense' | 'income' | 'savings';
export type TransactionType = 'expense' | 'income' | 'transfer';
export type TransactionStatus = 'posted' | 'pending';
export type TransactionSource = 'oauth2' | 'webhook' | 'csv' | 'manual';
export type GoalPriority = 'essential' | 'high' | 'standard';
export type GoalStatus = 'active' | 'completed' | 'paused';
export type AlertSeverity = 'info' | 'warning' | 'critical' | 'success';
export type AlertRuleType = 'budget_threshold' | 'goal_milestone' | 'surplus_sweep';

export const VALID_CURRENCIES: CurrencyCode[] = ['USD', 'EUR', 'GBP', 'CAD', 'AUD', 'JPY', 'INR'];

// Synchronized verbatim with firebase-blueprint.json constraints
export const FIELD_LIMITS = {
  idPattern: /^[a-zA-Z0-9_\-]+$/,
  datePattern: /^\d{4}-\d{2}-\d{2}$/,
  hexColorPattern: /^#[0-9A-Fa-f]{6}$/,
  displayNameMax: 120,
  institutionMax: 80,
  accountNameMax: 80,
  maskMax: 8,
  categoryNameMax: 48,
  merchantMax: 100,
  descriptionMax: 240,
  goalTitleMax: 80,
  alertTitleMax: 100,
  alertMessageMax: 320,
  ruleNameMax: 80,
} as const;

export interface UserProfile {
  uid: string;
  email: string;
  displayName: string;
  currency: CurrencyCode;
  monthlyIncome: number;
  autoSavingsTargetPct: number;
  darkMode: boolean;
  highContrast: boolean;
  reducedMotion: boolean;
  largeText: boolean;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface BankAccount {
  id: string;
  ownerId: string;
  institutionName: string;
  accountName: string;
  accountType: AccountType;
  mask: string;
  balance: number;
  currency: string;
  syncProvider: SyncProvider;
  syncStatus: SyncStatus;
  lastSyncedAt?: Timestamp;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface BudgetCategory {
  id: string;
  ownerId: string;
  name: string;
  color: string;
  monthlyLimit: number;
  kind: CategoryKind;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface Transaction {
  id: string;
  ownerId: string;
  accountId: string;
  categoryId: string;
  merchant: string;
  description: string;
  amount: number;
  type: TransactionType;
  date: string;
  status: TransactionStatus;
  source: TransactionSource;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface SavingsGoal {
  id: string;
  ownerId: string;
  title: string;
  targetAmount: number;
  currentAmount: number;
  monthlyContribution: number;
  targetDate: string;
  autoAlertThresholdPct: number;
  priority: GoalPriority;
  status: GoalStatus;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface SavingsAlert {
  id: string;
  ownerId: string;
  title: string;
  message: string;
  severity: AlertSeverity;
  ruleType: AlertRuleType | 'sync_event';
  acknowledged: boolean;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface AlertRule {
  id: string;
  ownerId: string;
  name: string;
  ruleType: AlertRuleType;
  thresholdPct: number;
  targetAmount: number;
  categoryId: string;
  enabled: boolean;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export type AppRoute =
  | 'overview'
  | 'accounts'
  | 'transactions'
  | 'categories'
  | 'goals'
  | 'settings';
