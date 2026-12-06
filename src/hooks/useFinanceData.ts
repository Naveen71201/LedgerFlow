import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import type { User } from 'firebase/auth';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import { getMonthKey, getTodayIso, sanitizeId } from '../lib/formatters';
import {
  FIELD_LIMITS,
  type AccountType,
  type AlertRule,
  type AlertRuleType,
  type BankAccount,
  type BudgetCategory,
  type CategoryKind,
  type CurrencyCode,
  type GoalPriority,
  type GoalStatus,
  type SavingsAlert,
  type SavingsGoal,
  type Transaction,
  type TransactionSource,
  type TransactionStatus,
  type TransactionType,
  type UserProfile,
} from '../types/finance';

export function useFinanceData(user: User | null, authReady: boolean) {
  const uid = user?.uid;

  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [accounts, setAccounts] = useState<BankAccount[]>([]);
  const [categories, setCategories] = useState<BudgetCategory[]>([]);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [goals, setGoals] = useState<SavingsGoal[]>([]);
  const [alerts, setAlerts] = useState<SavingsAlert[]>([]);
  const [alertRules, setAlertRules] = useState<AlertRule[]>([]);
  const [loading, setLoading] = useState(true);
  const [dataError, setDataError] = useState<string | null>(null);

  // Ensure user profile exists on sign-in
  useEffect(() => {
    if (!authReady || !user || !uid) {
      setProfile(null);
      setAccounts([]);
      setCategories([]);
      setTransactions([]);
      setGoals([]);
      setAlerts([]);
      setAlertRules([]);
      setLoading(false);
      return;
    }

    let cancelled = false;
    const profileRef = doc(db, 'users', uid);

    const ensureProfile = async () => {
      try {
        const snap = await getDoc(profileRef);
        if (!snap.exists() && !cancelled) {
          const prefersDark =
            typeof window !== 'undefined' &&
            window.matchMedia('(prefers-color-scheme: dark)').matches;
          const newProfile = {
            uid,
            email: (user.email || 'user@example.com').slice(0, 254),
            displayName: (user.displayName || user.email?.split('@')[0] || 'Account Holder').slice(
              0,
              FIELD_LIMITS.displayNameMax
            ),
            currency: 'USD' as CurrencyCode,
            monthlyIncome: 6500,
            autoSavingsTargetPct: 20,
            darkMode: prefersDark,
            highContrast: false,
            reducedMotion: false,
            largeText: false,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          };
          await setDoc(profileRef, newProfile);
        }
      } catch (err) {
        if (!cancelled) {
          setDataError(err instanceof Error ? err.message : 'Unable to initialize profile.');
        }
      }
    };

    ensureProfile();

    const unsubProfile = onSnapshot(
      profileRef,
      (snap) => {
        if (snap.exists()) {
          setProfile(snap.data() as UserProfile);
        }
        setLoading(false);
      },
      (err) => {
        handleFirestoreError(err, OperationType.GET, `users/${uid}`);
      }
    );

    const accountsQuery = query(
      collection(db, 'users', uid, 'accounts'),
      where('ownerId', '==', uid),
      limit(25)
    );
    const unsubAccounts = onSnapshot(
      accountsQuery,
      (snap) => {
        setAccounts(
          snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<BankAccount, 'id'>) }))
        );
      },
      (err) => handleFirestoreError(err, OperationType.LIST, `users/${uid}/accounts`)
    );

    const categoriesQuery = query(
      collection(db, 'users', uid, 'categories'),
      where('ownerId', '==', uid),
      limit(40)
    );
    const unsubCategories = onSnapshot(
      categoriesQuery,
      (snap) => {
        setCategories(
          snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<BudgetCategory, 'id'>) }))
        );
      },
      (err) => handleFirestoreError(err, OperationType.LIST, `users/${uid}/categories`)
    );

    const transactionsQuery = query(
      collection(db, 'users', uid, 'transactions'),
      where('ownerId', '==', uid),
      orderBy('date', 'desc'),
      limit(200)
    );
    const unsubTransactions = onSnapshot(
      transactionsQuery,
      (snap) => {
        setTransactions(
          snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Transaction, 'id'>) }))
        );
      },
      (err) => handleFirestoreError(err, OperationType.LIST, `users/${uid}/transactions`)
    );

    const goalsQuery = query(
      collection(db, 'users', uid, 'goals'),
      where('ownerId', '==', uid),
      limit(25)
    );
    const unsubGoals = onSnapshot(
      goalsQuery,
      (snap) => {
        setGoals(
          snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<SavingsGoal, 'id'>) }))
        );
      },
      (err) => handleFirestoreError(err, OperationType.LIST, `users/${uid}/goals`)
    );

    const alertsQuery = query(
      collection(db, 'users', uid, 'alerts'),
      where('ownerId', '==', uid),
      limit(50)
    );
    const unsubAlerts = onSnapshot(
      alertsQuery,
      (snap) => {
        const list = snap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<SavingsAlert, 'id'>),
        }));
        list.sort((a, b) => {
          const at = a.createdAt?.toMillis?.() ?? 0;
          const bt = b.createdAt?.toMillis?.() ?? 0;
          return bt - at;
        });
        setAlerts(list);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, `users/${uid}/alerts`)
    );

    const rulesQuery = query(
      collection(db, 'users', uid, 'alertRules'),
      where('ownerId', '==', uid),
      limit(25)
    );
    const unsubRules = onSnapshot(
      rulesQuery,
      (snap) => {
        setAlertRules(
          snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<AlertRule, 'id'>) }))
        );
      },
      (err) => handleFirestoreError(err, OperationType.LIST, `users/${uid}/alertRules`)
    );

    return () => {
      cancelled = true;
      unsubProfile();
      unsubAccounts();
      unsubCategories();
      unsubTransactions();
      unsubGoals();
      unsubAlerts();
      unsubRules();
    };
  }, [authReady, user, uid]);

  // Derived analytics
  const analytics = useMemo(() => {
    const currentMonth = getMonthKey(getTodayIso());
    const netWorth = accounts.reduce((sum, acct) => {
      if (acct.accountType === 'credit') return sum - Math.abs(acct.balance);
      return sum + acct.balance;
    }, 0);

    const monthTxs = transactions.filter((t) => getMonthKey(t.date) === currentMonth);
    const monthSpend = monthTxs
      .filter((t) => t.type === 'expense')
      .reduce((sum, t) => sum + t.amount, 0);
    const monthIncome = monthTxs
      .filter((t) => t.type === 'income')
      .reduce((sum, t) => sum + t.amount, 0);

    const effectiveIncome = monthIncome > 0 ? monthIncome : profile?.monthlyIncome || 0;
    const savingsRate =
      effectiveIncome > 0
        ? Math.max(-100, Math.round(((effectiveIncome - monthSpend) / effectiveIncome) * 1000) / 10)
        : 0;

    const categorySpendMap = new Map<string, number>();
    for (const tx of monthTxs) {
      if (tx.type === 'expense') {
        categorySpendMap.set(tx.categoryId, (categorySpendMap.get(tx.categoryId) ?? 0) + tx.amount);
      }
    }

    const totalBudgetLimit = categories
      .filter((c) => c.kind === 'expense')
      .reduce((sum, c) => sum + c.monthlyLimit, 0);

    return {
      currentMonth,
      netWorth,
      monthSpend,
      monthIncome: effectiveIncome,
      recordedMonthIncome: monthIncome,
      monthlySurplus: effectiveIncome - monthSpend,
      savingsRate,
      categorySpendMap,
      totalBudgetLimit,
    };
  }, [accounts, categories, transactions, profile]);

  // Mutations
  const updateProfilePrefs = useCallback(
    async (
      updates: Partial<
        Pick<
          UserProfile,
          | 'displayName'
          | 'currency'
          | 'monthlyIncome'
          | 'autoSavingsTargetPct'
          | 'darkMode'
          | 'highContrast'
          | 'reducedMotion'
          | 'largeText'
        >
      >
    ) => {
      if (!uid) return;
      const ref = doc(db, 'users', uid);
      try {
        await updateDoc(ref, {
          ...updates,
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `users/${uid}`);
      }
    },
    [uid]
  );

  const addAccount = useCallback(
    async (input: {
      institutionName: string;
      accountName: string;
      accountType: AccountType;
      mask: string;
      balance: number;
      currency: string;
      syncProvider: 'oauth2' | 'manual' | 'csv';
      syncStatus?: 'synced' | 'syncing' | 'attention' | 'manual';
    }) => {
      if (!uid) return '';
      const id = sanitizeId('acct');
      const ref = doc(db, 'users', uid, 'accounts', id);
      try {
        await setDoc(ref, {
          ownerId: uid,
          institutionName: input.institutionName.trim().slice(0, FIELD_LIMITS.institutionMax),
          accountName: input.accountName.trim().slice(0, FIELD_LIMITS.accountNameMax),
          accountType: input.accountType,
          mask: input.mask.trim().slice(0, FIELD_LIMITS.maskMax) || '0000',
          balance: Number(input.balance) || 0,
          currency: (input.currency || 'USD').slice(0, 8),
          syncProvider: input.syncProvider,
          syncStatus: input.syncStatus || (input.syncProvider === 'oauth2' ? 'synced' : 'manual'),
          lastSyncedAt: serverTimestamp(),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        return id;
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, `users/${uid}/accounts/${id}`);
      }
    },
    [uid]
  );

  const updateAccountBalance = useCallback(
    async (accountId: string, balance: number, syncStatus: 'synced' | 'syncing' | 'attention' | 'manual' = 'synced') => {
      if (!uid) return;
      const ref = doc(db, 'users', uid, 'accounts', accountId);
      try {
        await updateDoc(ref, {
          balance,
          syncStatus,
          lastSyncedAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `users/${uid}/accounts/${accountId}`);
      }
    },
    [uid]
  );

  const removeAccount = useCallback(
    async (accountId: string) => {
      if (!uid) return;
      try {
        await deleteDoc(doc(db, 'users', uid, 'accounts', accountId));
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, `users/${uid}/accounts/${accountId}`);
      }
    },
    [uid]
  );

  const addCategory = useCallback(
    async (input: { name: string; color: string; monthlyLimit: number; kind: CategoryKind }) => {
      if (!uid) return '';
      const id = sanitizeId('cat');
      const safeColor = FIELD_LIMITS.hexColorPattern.test(input.color) ? input.color : '#0D9488';
      try {
        await setDoc(doc(db, 'users', uid, 'categories', id), {
          ownerId: uid,
          name: input.name.trim().slice(0, FIELD_LIMITS.categoryNameMax),
          color: safeColor,
          monthlyLimit: Math.max(0, Number(input.monthlyLimit) || 0),
          kind: input.kind,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        return id;
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, `users/${uid}/categories/${id}`);
      }
    },
    [uid]
  );

  const updateCategory = useCallback(
    async (
      categoryId: string,
      input: { name: string; color: string; monthlyLimit: number; kind: CategoryKind }
    ) => {
      if (!uid) return;
      const safeColor = FIELD_LIMITS.hexColorPattern.test(input.color) ? input.color : '#0D9488';
      try {
        await updateDoc(doc(db, 'users', uid, 'categories', categoryId), {
          name: input.name.trim().slice(0, FIELD_LIMITS.categoryNameMax),
          color: safeColor,
          monthlyLimit: Math.max(0, Number(input.monthlyLimit) || 0),
          kind: input.kind,
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `users/${uid}/categories/${categoryId}`);
      }
    },
    [uid]
  );

  const removeCategory = useCallback(
    async (categoryId: string) => {
      if (!uid) return;
      try {
        await deleteDoc(doc(db, 'users', uid, 'categories', categoryId));
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, `users/${uid}/categories/${categoryId}`);
      }
    },
    [uid]
  );

  const createAlert = useCallback(
    async (input: {
      title: string;
      message: string;
      severity: 'info' | 'warning' | 'critical' | 'success';
      ruleType: AlertRuleType | 'sync_event';
    }) => {
      if (!uid) return;
      const id = sanitizeId('alert');
      try {
        await setDoc(doc(db, 'users', uid, 'alerts', id), {
          ownerId: uid,
          title: input.title.trim().slice(0, FIELD_LIMITS.alertTitleMax),
          message: input.message.trim().slice(0, FIELD_LIMITS.alertMessageMax),
          severity: input.severity,
          ruleType: input.ruleType,
          acknowledged: false,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, `users/${uid}/alerts/${id}`);
      }
    },
    [uid]
  );

  const acknowledgeAlert = useCallback(
    async (alertId: string) => {
      if (!uid) return;
      try {
        await updateDoc(doc(db, 'users', uid, 'alerts', alertId), {
          acknowledged: true,
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `users/${uid}/alerts/${alertId}`);
      }
    },
    [uid]
  );

  const addTransaction = useCallback(
    async (input: {
      accountId: string;
      categoryId: string;
      merchant: string;
      description: string;
      amount: number;
      type: TransactionType;
      date: string;
      status: TransactionStatus;
      source: TransactionSource;
    }) => {
      if (!uid) return '';
      const id = sanitizeId('tx');
      const amountVal = Math.max(0.01, Math.round(Math.abs(Number(input.amount)) * 100) / 100);
      const safeDate = FIELD_LIMITS.datePattern.test(input.date) ? input.date : getTodayIso();

      try {
        await setDoc(doc(db, 'users', uid, 'transactions', id), {
          ownerId: uid,
          accountId: input.accountId,
          categoryId: input.categoryId,
          merchant: input.merchant.trim().slice(0, FIELD_LIMITS.merchantMax) || 'Merchant',
          description: input.description.trim().slice(0, FIELD_LIMITS.descriptionMax),
          amount: amountVal,
          type: input.type,
          date: safeDate,
          status: input.status,
          source: input.source,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });

        // Update linked account balance
        const acct = accounts.find((a) => a.id === input.accountId);
        if (acct) {
          const delta = input.type === 'income' ? amountVal : input.type === 'expense' ? -amountVal : 0;
          if (delta !== 0) {
            await updateAccountBalance(acct.id, Math.round((acct.balance + delta) * 100) / 100, acct.syncStatus);
          }
        }

        // Evaluate category budget threshold for automated alert
        if (input.type === 'expense') {
          const cat = categories.find((c) => c.id === input.categoryId);
          if (cat && cat.monthlyLimit > 0 && getMonthKey(safeDate) === getMonthKey(getTodayIso())) {
            const currentSpend = (analytics.categorySpendMap.get(cat.id) ?? 0) + amountVal;
            const pct = Math.round((currentSpend / cat.monthlyLimit) * 100);
            if (pct >= 85) {
              await createAlert({
                title: pct >= 100 ? `${cat.name} budget exceeded` : `${cat.name} at ${pct}% of budget`,
                message: `Spending in ${cat.name} reached ${currentSpend.toFixed(2)} of your ${cat.monthlyLimit.toFixed(2)} monthly limit.`,
                severity: pct >= 100 ? 'critical' : 'warning',
                ruleType: 'budget_threshold',
              });
            }
          }
        }

        return id;
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, `users/${uid}/transactions/${id}`);
      }
    },
    [uid, accounts, categories, analytics.categorySpendMap, updateAccountBalance, createAlert]
  );

  const importParsedTransactions = useCallback(
    async (
      accountId: string,
      rows: Array<{
        date: string;
        merchant: string;
        description: string;
        amount: number;
        type: TransactionType;
        categoryId: string;
      }>
    ) => {
      if (!uid || rows.length === 0) return 0;
      const chunk = rows.slice(0, 100);
      const batch = writeBatch(db);
      let balanceDelta = 0;

      for (const row of chunk) {
        const id = sanitizeId('tx');
        const amt = Math.max(0.01, Math.round(Math.abs(row.amount) * 100) / 100);
        batch.set(doc(db, 'users', uid, 'transactions', id), {
          ownerId: uid,
          accountId,
          categoryId: row.categoryId,
          merchant: row.merchant.trim().slice(0, FIELD_LIMITS.merchantMax) || 'Imported Entry',
          description: row.description.trim().slice(0, FIELD_LIMITS.descriptionMax),
          amount: amt,
          type: row.type,
          date: FIELD_LIMITS.datePattern.test(row.date) ? row.date : getTodayIso(),
          status: 'posted',
          source: 'csv',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        if (row.type === 'income') balanceDelta += amt;
        if (row.type === 'expense') balanceDelta -= amt;
      }

      try {
        await batch.commit();
        const acct = accounts.find((a) => a.id === accountId);
        if (acct && balanceDelta !== 0) {
          await updateAccountBalance(acct.id, Math.round((acct.balance + balanceDelta) * 100) / 100, 'synced');
        }
        await createAlert({
          title: `Imported ${chunk.length} transactions`,
          message: `Statement rows normalized, categorized, and persisted to ${acct?.accountName || 'account'}.`,
          severity: 'success',
          ruleType: 'sync_event',
        });
        return chunk.length;
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, `users/${uid}/transactions`);
      }
    },
    [uid, accounts, updateAccountBalance, createAlert]
  );

  const recategorizeTransaction = useCallback(
    async (transactionId: string, categoryId: string) => {
      if (!uid) return;
      try {
        await updateDoc(doc(db, 'users', uid, 'transactions', transactionId), {
          categoryId,
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `users/${uid}/transactions/${transactionId}`);
      }
    },
    [uid]
  );

  const removeTransaction = useCallback(
    async (transactionId: string) => {
      if (!uid) return;
      try {
        await deleteDoc(doc(db, 'users', uid, 'transactions', transactionId));
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, `users/${uid}/transactions/${transactionId}`);
      }
    },
    [uid]
  );

  const addGoal = useCallback(
    async (input: {
      title: string;
      targetAmount: number;
      currentAmount: number;
      monthlyContribution: number;
      targetDate: string;
      autoAlertThresholdPct: number;
      priority: GoalPriority;
    }) => {
      if (!uid) return '';
      const id = sanitizeId('goal');
      const target = Math.max(1, Number(input.targetAmount) || 1000);
      const current = Math.max(0, Number(input.currentAmount) || 0);
      const status: GoalStatus = current >= target ? 'completed' : 'active';
      try {
        await setDoc(doc(db, 'users', uid, 'goals', id), {
          ownerId: uid,
          title: input.title.trim().slice(0, FIELD_LIMITS.goalTitleMax),
          targetAmount: target,
          currentAmount: current,
          monthlyContribution: Math.max(0, Number(input.monthlyContribution) || 0),
          targetDate: FIELD_LIMITS.datePattern.test(input.targetDate) ? input.targetDate : getTodayIso(),
          autoAlertThresholdPct: Math.min(100, Math.max(1, Number(input.autoAlertThresholdPct) || 75)),
          priority: input.priority,
          status,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        return id;
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, `users/${uid}/goals/${id}`);
      }
    },
    [uid]
  );

  const contributeToGoal = useCallback(
    async (goal: SavingsGoal, amount: number) => {
      if (!uid || goal.status === 'completed') return;
      const nextAmount = Math.round((goal.currentAmount + amount) * 100) / 100;
      const nextStatus: GoalStatus = nextAmount >= goal.targetAmount ? 'completed' : goal.status;
      try {
        await updateDoc(doc(db, 'users', uid, 'goals', goal.id), {
          currentAmount: nextAmount,
          status: nextStatus,
          updatedAt: serverTimestamp(),
        });
        const pct = Math.round((nextAmount / goal.targetAmount) * 100);
        if (nextStatus === 'completed') {
          await createAlert({
            title: `Goal completed: ${goal.title}`,
            message: `You reached 100% of your ${goal.targetAmount.toFixed(2)} target for ${goal.title}.`,
            severity: 'success',
            ruleType: 'goal_milestone',
          });
        } else if (pct >= goal.autoAlertThresholdPct) {
          await createAlert({
            title: `Milestone reached: ${goal.title} (${pct}%)`,
            message: `Your savings goal crossed the ${goal.autoAlertThresholdPct}% alert threshold.`,
            severity: 'info',
            ruleType: 'goal_milestone',
          });
        }
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `users/${uid}/goals/${goal.id}`);
      }
    },
    [uid, createAlert]
  );

  const removeGoal = useCallback(
    async (goalId: string) => {
      if (!uid) return;
      try {
        await deleteDoc(doc(db, 'users', uid, 'goals', goalId));
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, `users/${uid}/goals/${goalId}`);
      }
    },
    [uid]
  );

  const addAlertRule = useCallback(
    async (input: {
      name: string;
      ruleType: AlertRuleType;
      thresholdPct: number;
      targetAmount: number;
      categoryId: string;
    }) => {
      if (!uid) return '';
      const id = sanitizeId('rule');
      try {
        await setDoc(doc(db, 'users', uid, 'alertRules', id), {
          ownerId: uid,
          name: input.name.trim().slice(0, FIELD_LIMITS.ruleNameMax),
          ruleType: input.ruleType,
          thresholdPct: Math.min(100, Math.max(1, Number(input.thresholdPct) || 85)),
          targetAmount: Math.max(0, Number(input.targetAmount) || 0),
          categoryId: input.categoryId || 'all',
          enabled: true,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        return id;
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, `users/${uid}/alertRules/${id}`);
      }
    },
    [uid]
  );

  const toggleAlertRule = useCallback(
    async (ruleId: string, enabled: boolean) => {
      if (!uid) return;
      try {
        await updateDoc(doc(db, 'users', uid, 'alertRules', ruleId), {
          enabled,
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `users/${uid}/alertRules/${ruleId}`);
      }
    },
    [uid]
  );

  const removeAlertRule = useCallback(
    async (ruleId: string) => {
      if (!uid) return;
      try {
        await deleteDoc(doc(db, 'users', uid, 'alertRules', ruleId));
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, `users/${uid}/alertRules/${ruleId}`);
      }
    },
    [uid]
  );

  // Evaluate all enabled automated rules against live portfolio state
  const runAutomatedAlertSweep = useCallback(async () => {
    if (!uid) return 0;
    let triggered = 0;

    for (const rule of alertRules) {
      if (!rule.enabled) continue;
      if (rule.ruleType === 'budget_threshold') {
        const targetCats =
          rule.categoryId && rule.categoryId !== 'all'
            ? categories.filter((c) => c.id === rule.categoryId)
            : categories.filter((c) => c.kind === 'expense');
        for (const cat of targetCats) {
          if (cat.monthlyLimit <= 0) continue;
          const spent = analytics.categorySpendMap.get(cat.id) ?? 0;
          const pct = Math.round((spent / cat.monthlyLimit) * 100);
          if (pct >= rule.thresholdPct) {
            await createAlert({
              title: `${rule.name}: ${cat.name} at ${pct}%`,
              message: `${cat.name} reached ${spent.toFixed(2)} of ${cat.monthlyLimit.toFixed(2)} monthly cap.`,
              severity: pct >= 100 ? 'critical' : 'warning',
              ruleType: 'budget_threshold',
            });
            triggered += 1;
          }
        }
      } else if (rule.ruleType === 'surplus_sweep') {
        if (analytics.monthlySurplus >= rule.targetAmount && rule.targetAmount > 0) {
          const topGoal = goals.find((g) => g.status === 'active');
          await createAlert({
            title: `Automated Savings Sweep Ready`,
            message: `Monthly surplus of ${analytics.monthlySurplus.toFixed(2)} exceeds ${rule.targetAmount.toFixed(2)}. Recommended transfer to ${topGoal ? topGoal.title : 'High-Yield Savings'}.`,
            severity: 'success',
            ruleType: 'surplus_sweep',
          });
          triggered += 1;
        }
      } else if (rule.ruleType === 'goal_milestone') {
        for (const goal of goals) {
          if (goal.status !== 'active') continue;
          const pct = Math.round((goal.currentAmount / goal.targetAmount) * 100);
          if (pct >= rule.thresholdPct) {
            await createAlert({
              title: `Goal milestone: ${goal.title} (${pct}%)`,
              message: `${goal.title} crossed ${rule.thresholdPct}% funding.`,
              severity: 'info',
              ruleType: 'goal_milestone',
            });
            triggered += 1;
          }
        }
      }
    }

    if (triggered === 0) {
      await createAlert({
        title: 'Automated Sweep Completed',
        message: 'All active budgets and savings milestones are within configured thresholds.',
        severity: 'info',
        ruleType: 'surplus_sweep',
      });
    }
    return triggered;
  }, [uid, alertRules, categories, analytics, goals, createAlert]);

  // User-triggered starter template setup (only runs on explicit button click)
  const loadStarterPortfolio = useCallback(async () => {
    if (!uid || accounts.length > 0) return;

    const acctCheckingId = sanitizeId('acct');
    const acctSavingsId = sanitizeId('acct');
    const catHousingId = sanitizeId('cat');
    const catGroceriesId = sanitizeId('cat');
    const catDiningId = sanitizeId('cat');
    const catSalaryId = sanitizeId('cat');
    const goalId = sanitizeId('goal');
    const ruleId1 = sanitizeId('rule');
    const ruleId2 = sanitizeId('rule');

    const batch1 = writeBatch(db);
    batch1.set(doc(db, 'users', uid, 'accounts', acctCheckingId), {
      ownerId: uid,
      institutionName: 'Mercury Bank',
      accountName: 'Primary Checking',
      accountType: 'checking',
      mask: '4821',
      balance: 6420.5,
      currency: profile?.currency || 'USD',
      syncProvider: 'manual',
      syncStatus: 'manual',
      lastSyncedAt: serverTimestamp(),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    batch1.set(doc(db, 'users', uid, 'accounts', acctSavingsId), {
      ownerId: uid,
      institutionName: 'Ally High-Yield',
      accountName: 'Reserve Vault',
      accountType: 'savings',
      mask: '9104',
      balance: 18500.0,
      currency: profile?.currency || 'USD',
      syncProvider: 'manual',
      syncStatus: 'manual',
      lastSyncedAt: serverTimestamp(),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    batch1.set(doc(db, 'users', uid, 'categories', catHousingId), {
      ownerId: uid,
      name: 'Housing & Utilities',
      color: '#0D9488',
      monthlyLimit: 2200,
      kind: 'expense',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    batch1.set(doc(db, 'users', uid, 'categories', catGroceriesId), {
      ownerId: uid,
      name: 'Groceries',
      color: '#2563EB',
      monthlyLimit: 650,
      kind: 'expense',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    batch1.set(doc(db, 'users', uid, 'categories', catDiningId), {
      ownerId: uid,
      name: 'Dining & Coffee',
      color: '#D97706',
      monthlyLimit: 380,
      kind: 'expense',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    batch1.set(doc(db, 'users', uid, 'categories', catSalaryId), {
      ownerId: uid,
      name: 'Salary & Income',
      color: '#16A34A',
      monthlyLimit: 0,
      kind: 'income',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    const targetDate = new Date(Date.now() + 180 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
    batch1.set(doc(db, 'users', uid, 'goals', goalId), {
      ownerId: uid,
      title: '6-Month Emergency Reserve',
      targetAmount: 24000,
      currentAmount: 18500,
      monthlyContribution: 900,
      targetDate,
      autoAlertThresholdPct: 75,
      priority: 'essential',
      status: 'active',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    batch1.set(doc(db, 'users', uid, 'alertRules', ruleId1), {
      ownerId: uid,
      name: 'Category Budget 85% Warning',
      ruleType: 'budget_threshold',
      thresholdPct: 85,
      targetAmount: 0,
      categoryId: 'all',
      enabled: true,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    batch1.set(doc(db, 'users', uid, 'alertRules', ruleId2), {
      ownerId: uid,
      name: 'Monthly Surplus Sweep',
      ruleType: 'surplus_sweep',
      thresholdPct: 100,
      targetAmount: 1000,
      categoryId: 'all',
      enabled: true,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    try {
      await batch1.commit();

      // Commit transactions in batch2 AFTER accounts exist to satisfy Firestore exists() invariant
      const today = getTodayIso();
      const monthPrefix = today.slice(0, 7);
      const batch2 = writeBatch(db);

      const sampleTxs = [
        {
          accountId: acctCheckingId,
          categoryId: catSalaryId,
          merchant: 'Direct Deposit Payroll',
          description: 'Bi-weekly salary deposit',
          amount: 3450,
          type: 'income',
          date: `${monthPrefix}-01`,
        },
        {
          accountId: acctCheckingId,
          categoryId: catHousingId,
          merchant: 'Avalon Residential',
          description: 'Monthly lease & municipal water',
          amount: 1850,
          type: 'expense',
          date: `${monthPrefix}-02`,
        },
        {
          accountId: acctCheckingId,
          categoryId: catGroceriesId,
          merchant: 'Whole Foods Market',
          description: 'Weekly produce and pantry',
          amount: 142.8,
          type: 'expense',
          date: `${monthPrefix}-04`,
        },
        {
          accountId: acctCheckingId,
          categoryId: catDiningId,
          merchant: 'Blue Bottle Coffee',
          description: 'Team espresso & lunch',
          amount: 38.4,
          type: 'expense',
          date: today,
        },
      ];

      for (const tx of sampleTxs) {
        batch2.set(doc(db, 'users', uid, 'transactions', sanitizeId('tx')), {
          ownerId: uid,
          ...tx,
          status: 'posted',
          source: 'manual',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }

      await batch2.commit();
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `users/${uid}`);
    }
  }, [uid, accounts.length, profile?.currency]);

  return {
    profile,
    accounts,
    categories,
    transactions,
    goals,
    alerts,
    alertRules,
    analytics,
    loading,
    dataError,
    updateProfilePrefs,
    addAccount,
    updateAccountBalance,
    removeAccount,
    addCategory,
    updateCategory,
    removeCategory,
    addTransaction,
    importParsedTransactions,
    recategorizeTransaction,
    removeTransaction,
    addGoal,
    contributeToGoal,
    removeGoal,
    createAlert,
    acknowledgeAlert,
    addAlertRule,
    toggleAlertRule,
    removeAlertRule,
    runAutomatedAlertSweep,
    loadStarterPortfolio,
  };
}
