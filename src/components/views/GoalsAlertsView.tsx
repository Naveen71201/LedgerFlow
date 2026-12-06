import React, { useState } from 'react';
import { Bell, Plus, Target, Trash2, Zap, CheckCircle2, AlertTriangle } from 'lucide-react';
import { formatCurrency, formatDateShort } from '../../lib/formatters';
import type {
  AlertRule,
  AlertRuleType,
  BudgetCategory,
  CurrencyCode,
  GoalPriority,
  SavingsAlert,
  SavingsGoal,
} from '../../types/finance';

interface GoalsAlertsViewProps {
  currency: CurrencyCode | string;
  goals: SavingsGoal[];
  alerts: SavingsAlert[];
  alertRules: AlertRule[];
  categories: BudgetCategory[];
  onAddGoal: (input: {
    title: string;
    targetAmount: number;
    currentAmount: number;
    monthlyContribution: number;
    targetDate: string;
    autoAlertThresholdPct: number;
    priority: GoalPriority;
  }) => Promise<string>;
  onContributeGoal: (goal: SavingsGoal, amount: number) => Promise<void>;
  onRemoveGoal: (goalId: string) => Promise<void>;
  onAddAlertRule: (input: {
    name: string;
    ruleType: AlertRuleType;
    thresholdPct: number;
    targetAmount: number;
    categoryId: string;
  }) => Promise<string>;
  onToggleAlertRule: (ruleId: string, enabled: boolean) => Promise<void>;
  onRemoveAlertRule: (ruleId: string) => Promise<void>;
  onAcknowledgeAlert: (alertId: string) => Promise<void>;
  onRunSweep: () => Promise<number>;
}

export const GoalsAlertsView: React.FC<GoalsAlertsViewProps> = ({
  currency,
  goals,
  alerts,
  alertRules,
  categories,
  onAddGoal,
  onContributeGoal,
  onRemoveGoal,
  onAddAlertRule,
  onToggleAlertRule,
  onRemoveAlertRule,
  onAcknowledgeAlert,
  onRunSweep,
}) => {
  // Goal creation form
  const [title, setTitle] = useState('');
  const [targetAmount, setTargetAmount] = useState('15000');
  const [currentAmount, setCurrentAmount] = useState('2500');
  const [monthlyContribution, setMonthlyContribution] = useState('600');
  const [targetDate, setTargetDate] = useState(
    new Date(Date.now() + 365 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10)
  );
  const [priority, setPriority] = useState<GoalPriority>('high');
  const [thresholdPct, setThresholdPct] = useState('75');

  // Automated rule creation form
  const [ruleName, setRuleName] = useState('');
  const [ruleType, setRuleType] = useState<AlertRuleType>('budget_threshold');
  const [ruleThresholdPct, setRuleThresholdPct] = useState('85');
  const [ruleTargetAmount, setRuleTargetAmount] = useState('1000');
  const [ruleCategoryId, setRuleCategoryId] = useState('all');
  const [sweeping, setSweeping] = useState(false);

  const handleCreateGoal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    await onAddGoal({
      title: title.trim(),
      targetAmount: Math.max(1, Number(targetAmount) || 1000),
      currentAmount: Math.max(0, Number(currentAmount) || 0),
      monthlyContribution: Math.max(0, Number(monthlyContribution) || 0),
      targetDate,
      autoAlertThresholdPct: Math.min(100, Math.max(1, Number(thresholdPct) || 75)),
      priority,
    });
    setTitle('');
  };

  const handleCreateRule = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!ruleName.trim()) return;
    await onAddAlertRule({
      name: ruleName.trim(),
      ruleType,
      thresholdPct: Math.min(100, Math.max(1, Number(ruleThresholdPct) || 85)),
      targetAmount: Math.max(0, Number(ruleTargetAmount) || 0),
      categoryId: ruleCategoryId,
    });
    setRuleName('');
  };

  const handleRunSweep = async () => {
    setSweeping(true);
    try {
      await onRunSweep();
    } finally {
      setSweeping(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Savings Goals Section */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        <section
          data-surface="card"
          aria-labelledby="goals-list-heading"
          className="xl:col-span-8 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6"
        >
          <div className="flex items-center justify-between gap-4">
            <div>
              <h2 id="goals-list-heading" className="text-base font-semibold text-slate-900 dark:text-slate-100">
                Savings Goals ({goals.length})
              </h2>
              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                Track progress toward target dates with automated milestone alerts
              </p>
            </div>
          </div>

          {goals.length === 0 ? (
            <p className="mt-6 text-sm text-slate-500 dark:text-slate-400">
              No savings goals configured yet. Create your first target on the right.
            </p>
          ) : (
            <div className="mt-4 divide-y divide-slate-100 dark:divide-slate-800">
              {goals.map((goal) => {
                const pct = Math.min(100, Math.round((goal.currentAmount / goal.targetAmount) * 100));
                const remaining = Math.max(0, goal.targetAmount - goal.currentAmount);
                const monthsToTarget =
                  goal.monthlyContribution > 0 ? Math.ceil(remaining / goal.monthlyContribution) : null;

                return (
                  <div key={goal.id} className="py-5">
                    <div className="flex flex-wrap items-start justify-between gap-4">
                      <div>
                        <div className="flex items-center gap-2">
                          <Target className="w-4 h-4 text-teal-600 dark:text-teal-400" aria-hidden="true" />
                          <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                            {goal.title}
                          </h3>
                        </div>
                        <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                          <span className="capitalize">{goal.priority} priority</span>
                          <span aria-hidden="true"> · </span>
                          <span>Target {formatDateShort(goal.targetDate)}</span>
                          <span aria-hidden="true"> · </span>
                          <span>Alert at {goal.autoAlertThresholdPct}%</span>
                          {monthsToTarget !== null && goal.status !== 'completed' && (
                            <>
                              <span aria-hidden="true"> · </span>
                              <span>Est. {monthsToTarget} mo at {formatCurrency(goal.monthlyContribution, currency)}/mo</span>
                            </>
                          )}
                        </p>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        {goal.status !== 'completed' ? (
                          <button
                            type="button"
                            onClick={() =>
                              onContributeGoal(goal, Math.max(50, goal.monthlyContribution || 250))
                            }
                            className="px-3 py-1.5 rounded-lg bg-teal-600 hover:bg-teal-700 text-xs font-medium text-white transition-colors"
                          >
                            + Contribute {formatCurrency(Math.max(50, goal.monthlyContribution || 250), currency)}
                          </button>
                        ) : (
                          <span className="text-xs font-medium text-emerald-700 dark:text-emerald-400">
                            Completed
                          </span>
                        )}
                        <button
                          type="button"
                          onClick={() => onRemoveGoal(goal.id)}
                          aria-label={`Delete goal ${goal.title}`}
                          className="p-2 rounded-lg text-slate-500 hover:text-red-600 dark:text-slate-400 dark:hover:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 transition-colors"
                        >
                          <Trash2 className="w-4 h-4" aria-hidden="true" />
                        </button>
                      </div>
                    </div>

                    <div className="mt-3 flex items-center justify-between text-xs font-mono tabular-nums">
                      <span className="text-slate-900 dark:text-slate-100 font-medium">
                        {formatCurrency(goal.currentAmount, currency)} saved
                      </span>
                      <span className="text-slate-500 dark:text-slate-400">
                        {pct}% of {formatCurrency(goal.targetAmount, currency)}
                      </span>
                    </div>
                    <div className="mt-1.5 h-2 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                      <div
                        className="h-full rounded-full transition-all"
                        style={{
                          width: `${pct}%`,
                          backgroundColor: goal.status === 'completed' ? '#16A34A' : '#0D9488',
                        }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        <section
          data-surface="card"
          aria-labelledby="create-goal-heading"
          className="xl:col-span-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 h-fit"
        >
          <h2 id="create-goal-heading" className="text-base font-semibold text-slate-900 dark:text-slate-100">
            Create Savings Goal
          </h2>
          <form onSubmit={handleCreateGoal} className="mt-4 space-y-3.5">
            <div>
              <label htmlFor="goal-title" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Goal Title
              </label>
              <input
                id="goal-title"
                type="text"
                required
                maxLength={80}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Home Down Payment, Emergency Fund..."
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="goal-target" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Target Amount
                </label>
                <input
                  id="goal-target"
                  type="number"
                  min="1"
                  required
                  value={targetAmount}
                  onChange={(e) => setTargetAmount(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm font-mono tabular-nums text-slate-900 dark:text-slate-100"
                />
              </div>
              <div>
                <label htmlFor="goal-current" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Starting Balance
                </label>
                <input
                  id="goal-current"
                  type="number"
                  min="0"
                  value={currentAmount}
                  onChange={(e) => setCurrentAmount(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm font-mono tabular-nums text-slate-900 dark:text-slate-100"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="goal-monthly" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Monthly Savings
                </label>
                <input
                  id="goal-monthly"
                  type="number"
                  min="0"
                  value={monthlyContribution}
                  onChange={(e) => setMonthlyContribution(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm font-mono tabular-nums text-slate-900 dark:text-slate-100"
                />
              </div>
              <div>
                <label htmlFor="goal-date" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Target Date
                </label>
                <input
                  id="goal-date"
                  type="date"
                  required
                  value={targetDate}
                  onChange={(e) => setTargetDate(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm font-mono tabular-nums text-slate-900 dark:text-slate-100"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="goal-priority" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Priority
                </label>
                <select
                  id="goal-priority"
                  value={priority}
                  onChange={(e) => setPriority(e.target.value as GoalPriority)}
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
                >
                  <option value="essential">Essential</option>
                  <option value="high">High</option>
                  <option value="standard">Standard</option>
                </select>
              </div>
              <div>
                <label htmlFor="goal-alert-pct" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Milestone Alert (%)
                </label>
                <input
                  id="goal-alert-pct"
                  type="number"
                  min="1"
                  max="100"
                  value={thresholdPct}
                  onChange={(e) => setThresholdPct(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm font-mono tabular-nums text-slate-900 dark:text-slate-100"
                />
              </div>
            </div>

            <button
              type="submit"
              className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-teal-600 hover:bg-teal-700 px-4 py-2.5 text-sm font-medium text-white transition-colors min-h-[40px]"
            >
              <Plus className="w-4 h-4" aria-hidden="true" />
              <span>Add Savings Goal</span>
            </button>
          </form>
        </section>
      </div>

      {/* Automated Alert Rules & Alert History */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        <section
          data-surface="card"
          aria-labelledby="alert-rules-heading"
          className="xl:col-span-6 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6"
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 id="alert-rules-heading" className="text-base font-semibold text-slate-900 dark:text-slate-100">
                Automated Savings Alert Rules ({alertRules.length})
              </h2>
              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                Rules evaluate live spending thresholds and surplus sweep opportunities
              </p>
            </div>
            <button
              type="button"
              onClick={handleRunSweep}
              disabled={sweeping}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            >
              <Zap className="w-3.5 h-3.5 text-teal-600 dark:text-teal-400" aria-hidden="true" />
              <span>{sweeping ? 'Evaluating...' : 'Evaluate Rules Now'}</span>
            </button>
          </div>

          <div className="mt-4 divide-y divide-slate-100 dark:divide-slate-800">
            {alertRules.map((rule) => (
              <div key={rule.id} className="py-3.5 flex items-center justify-between gap-4">
                <div className="min-w-0">
                  <p className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">
                    {rule.name}
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    <span>{rule.ruleType.replace('_', ' ')}</span>
                    <span aria-hidden="true"> · </span>
                    <span className="font-mono tabular-nums">
                      {rule.ruleType === 'surplus_sweep'
                        ? `Trigger above ${formatCurrency(rule.targetAmount, currency)}`
                        : `Trigger at ${rule.thresholdPct}%`}
                    </span>
                  </p>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => onToggleAlertRule(rule.id, !rule.enabled)}
                    aria-pressed={rule.enabled}
                    className={`px-3 py-1 rounded-md text-xs font-medium border transition-colors ${
                      rule.enabled
                        ? 'border-teal-600 bg-teal-50 dark:bg-teal-950/50 text-teal-800 dark:text-teal-300'
                        : 'border-slate-200 dark:border-slate-700 text-slate-500 dark:text-slate-400'
                    }`}
                  >
                    {rule.enabled ? 'Active' : 'Paused'}
                  </button>
                  <button
                    type="button"
                    onClick={() => onRemoveAlertRule(rule.id)}
                    aria-label={`Delete alert rule ${rule.name}`}
                    className="p-1.5 rounded-lg text-slate-500 hover:text-red-600 dark:text-slate-400 dark:hover:text-red-400"
                  >
                    <Trash2 className="w-4 h-4" aria-hidden="true" />
                  </button>
                </div>
              </div>
            ))}
          </div>

          <form onSubmit={handleCreateRule} className="mt-5 pt-5 border-t border-slate-200 dark:border-slate-800 space-y-3">
            <p className="text-xs font-semibold text-slate-800 dark:text-slate-200">
              Add New Alert Rule
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <input
                type="text"
                required
                maxLength={80}
                value={ruleName}
                onChange={(e) => setRuleName(e.target.value)}
                placeholder="Rule name (e.g. Dining Cap Alert)"
                aria-label="Alert rule name"
                className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs text-slate-900 dark:text-slate-100"
              />
              <select
                value={ruleType}
                onChange={(e) => setRuleType(e.target.value as AlertRuleType)}
                aria-label="Alert rule type"
                className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs text-slate-900 dark:text-slate-100"
              >
                <option value="budget_threshold">Category Budget Threshold</option>
                <option value="surplus_sweep">Automated Surplus Sweep</option>
                <option value="goal_milestone">Savings Goal Milestone</option>
              </select>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {ruleType === 'surplus_sweep' ? (
                <input
                  type="number"
                  min="1"
                  value={ruleTargetAmount}
                  onChange={(e) => setRuleTargetAmount(e.target.value)}
                  placeholder="Surplus threshold"
                  aria-label="Surplus sweep target amount"
                  className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs font-mono tabular-nums text-slate-900 dark:text-slate-100"
                />
              ) : (
                <input
                  type="number"
                  min="1"
                  max="100"
                  value={ruleThresholdPct}
                  onChange={(e) => setRuleThresholdPct(e.target.value)}
                  placeholder="Threshold %"
                  aria-label="Threshold percentage"
                  className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs font-mono tabular-nums text-slate-900 dark:text-slate-100"
                />
              )}

              <select
                value={ruleCategoryId}
                onChange={(e) => setRuleCategoryId(e.target.value)}
                aria-label="Apply rule to category"
                className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs text-slate-900 dark:text-slate-100"
              >
                <option value="all">All Categories</option>
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>

              <button
                type="submit"
                className="rounded-lg bg-teal-600 hover:bg-teal-700 px-3 py-2 text-xs font-medium text-white transition-colors"
              >
                Save Rule
              </button>
            </div>
          </form>
        </section>

        <section
          data-surface="card"
          aria-labelledby="alert-feed-heading"
          className="xl:col-span-6 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6"
        >
          <div className="flex items-center gap-2">
            <Bell className="w-4 h-4 text-teal-600 dark:text-teal-400" aria-hidden="true" />
            <h2 id="alert-feed-heading" className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Notification Log ({alerts.length})
            </h2>
          </div>

          {alerts.length === 0 ? (
            <p className="mt-6 text-sm text-slate-500 dark:text-slate-400">
              No alerts recorded yet. Run an automated rule evaluation or log spending near a category cap.
            </p>
          ) : (
            <ul className="mt-4 divide-y divide-slate-100 dark:divide-slate-800" aria-live="polite">
              {alerts.slice(0, 12).map((alert) => {
                const isWarn = alert.severity === 'warning' || alert.severity === 'critical';
                return (
                  <li key={alert.id} className="py-3.5 flex items-start justify-between gap-3">
                    <div className="flex items-start gap-2.5">
                      {isWarn ? (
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
                      <div>
                        <p className="text-sm font-medium text-slate-900 dark:text-slate-100">
                          {alert.title}
                        </p>
                        <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-300">
                          {alert.message}
                        </p>
                      </div>
                    </div>
                    {!alert.acknowledged ? (
                      <button
                        type="button"
                        onClick={() => onAcknowledgeAlert(alert.id)}
                        className="px-2.5 py-1 text-xs font-medium rounded-md border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 whitespace-nowrap shrink-0"
                      >
                        Acknowledge
                      </button>
                    ) : (
                      <span className="text-xs text-slate-400 shrink-0">Read</span>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
};
