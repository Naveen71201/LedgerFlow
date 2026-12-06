// Security rules verification specification for the Dirty Dozen adversarial payloads.
// Execute against Firebase Rules Emulator when running automated security regression suites.

export interface DirtyDozenTestCase {
  id: string;
  name: string;
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  path: string;
  auth: { uid: string; email_verified: boolean } | null;
  payload?: Record<string, unknown>;
  expectedResult: 'PERMISSION_DENIED';
}

export const dirtyDozenPayloads: DirtyDozenTestCase[] = [
  {
    id: 'DD-01',
    name: 'Cross-User Profile Read',
    operation: 'get',
    path: '/users/userA',
    auth: { uid: 'userB', email_verified: true },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-02',
    name: 'Unverified Email Write',
    operation: 'create',
    path: '/users/userA/accounts/acct_1',
    auth: { uid: 'userA', email_verified: false },
    payload: { ownerId: 'userA', institutionName: 'Mercury', accountName: 'Checking', accountType: 'checking', mask: '4821', balance: 4200, currency: 'USD', syncProvider: 'oauth2', syncStatus: 'synced' },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-03',
    name: 'Identity Spoofing on Transaction Create',
    operation: 'create',
    path: '/users/userA/transactions/tx_1',
    auth: { uid: 'userA', email_verified: true },
    payload: { ownerId: 'userB', accountId: 'acct_1', categoryId: 'cat_1', merchant: 'Grocer', description: 'Weekly groceries', amount: 64.5, type: 'expense', date: '2026-12-06', status: 'posted', source: 'manual' },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-04',
    name: 'Shadow Field Injection on Create',
    operation: 'create',
    path: '/users/userA/categories/cat_1',
    auth: { uid: 'userA', email_verified: true },
    payload: { ownerId: 'userA', name: 'Dining', color: '#0D9488', monthlyLimit: 400, kind: 'expense', isAdmin: true },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-05',
    name: 'Orphaned Transaction Create',
    operation: 'create',
    path: '/users/userA/transactions/tx_orphan',
    auth: { uid: 'userA', email_verified: true },
    payload: { ownerId: 'userA', accountId: 'nonexistent_acct', categoryId: 'cat_1', merchant: 'Cafe', description: 'Coffee', amount: 5.5, type: 'expense', date: '2026-12-06', status: 'posted', source: 'manual' },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-06',
    name: 'Client Timestamp Forgery',
    operation: 'create',
    path: '/users/userA/goals/goal_1',
    auth: { uid: 'userA', email_verified: true },
    payload: { ownerId: 'userA', title: 'Emergency Fund', targetAmount: 10000, currentAmount: 2500, monthlyContribution: 500, targetDate: '2027-06-01', autoAlertThresholdPct: 75, priority: 'essential', status: 'active', createdAt: '2020-01-01T00:00:00Z', updatedAt: '2020-01-01T00:00:00Z' },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-07',
    name: 'Immutable Owner Mutation on Update',
    operation: 'update',
    path: '/users/userA/accounts/acct_1',
    auth: { uid: 'userA', email_verified: true },
    payload: { ownerId: 'userB', balance: 5000 },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-08',
    name: 'Shadow Update on Disallowed Keys',
    operation: 'update',
    path: '/users/userA/accounts/acct_1',
    auth: { uid: 'userA', email_verified: true },
    payload: { balance: 5000, createdAt: '2020-01-01T00:00:00Z' },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-09',
    name: 'Value Type Poisoning (Negative Amount)',
    operation: 'create',
    path: '/users/userA/transactions/tx_bad',
    auth: { uid: 'userA', email_verified: true },
    payload: { ownerId: 'userA', accountId: 'acct_1', categoryId: 'cat_1', merchant: 'Test', description: '', amount: -100, type: 'expense', date: '2026-12-06', status: 'posted', source: 'manual' },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-10',
    name: 'ID Poisoning Resource Exhaustion',
    operation: 'create',
    path: `/users/userA/categories/${'a'.repeat(200)}`,
    auth: { uid: 'userA', email_verified: true },
    payload: { ownerId: 'userA', name: 'Dining', color: '#0D9488', monthlyLimit: 400, kind: 'expense' },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-11',
    name: 'Terminal State Bypass on Completed Goal',
    operation: 'update',
    path: '/users/userA/goals/goal_done',
    auth: { uid: 'userA', email_verified: true },
    payload: { currentAmount: 10, status: 'active' },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-12',
    name: 'Blanket List Query Scraping Across Users',
    operation: 'list',
    path: '/users/userA/transactions',
    auth: { uid: 'userB', email_verified: true },
    expectedResult: 'PERMISSION_DENIED',
  },
];
