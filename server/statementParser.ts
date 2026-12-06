import type { ParsedStatementRow } from './types.ts';

const CATEGORY_KEYWORD_MAP: Array<{ pattern: RegExp; category: string }> = [
  { pattern: /(whole foods|trader joe|kroger|aldi|safeway|grocery|market|costco)/i, category: 'Groceries' },
  { pattern: /(uber eats|doordash|starbucks|blue bottle|chipotle|sweetgreen|restaurant|cafe|bistro|dining)/i, category: 'Dining & Coffee' },
  { pattern: /(uber|lyft|metro|transit|shell|chevron|exxon|airline|delta|united|parking)/i, category: 'Transport' },
  { pattern: /(coned|pg&e|electric|water|comcast|verizon|at&t|t-mobile|internet|utility|rent|mortgage)/i, category: 'Housing & Utilities' },
  { pattern: /(netflix|spotify|apple\.com|steam|hulu|cinema|theater|nyt|substack)/i, category: 'Subscriptions & Media' },
  { pattern: /(cvs|walgreens|pharmacy|clinic|dental|hospital|health|gym|equinox)/i, category: 'Health & Wellness' },
  { pattern: /(payroll|direct deposit|salary|stripe payout|gusto|adp|dividend|interest)/i, category: 'Salary & Income' },
  { pattern: /(vanguard|fidelity|schwab|wealthfront|high yield|savings transfer|treasury)/i, category: 'Savings & Investments' },
];

export function suggestCategory(merchant: string, description: string, type: 'expense' | 'income' | 'transfer'): string {
  if (type === 'income') return 'Salary & Income';
  if (type === 'transfer') return 'Savings & Investments';
  const combined = `${merchant} ${description}`;
  for (const rule of CATEGORY_KEYWORD_MAP) {
    if (rule.pattern.test(combined)) {
      return rule.category;
    }
  }
  return 'General Spending';
}

function splitCsvLine(line: string): string[] {
  const result: string[] = [];
  let current = '';
  let inQuotes = false;

  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i += 1;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === ',' && !inQuotes) {
      result.push(current.trim());
      current = '';
    } else {
      current += ch;
    }
  }
  result.push(current.trim());
  return result;
}

function normalizeDate(raw: string): string | null {
  const trimmed = raw.trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
    return trimmed;
  }
  const slashMatch = /^(\d{1,2})\/(\d{1,2})\/(\d{2,4})$/.exec(trimmed);
  if (slashMatch) {
    const month = slashMatch[1].padStart(2, '0');
    const day = slashMatch[2].padStart(2, '0');
    const year = slashMatch[3].length === 2 ? `20${slashMatch[3]}` : slashMatch[3];
    return `${year}-${month}-${day}`;
  }
  const parsed = new Date(trimmed);
  if (!Number.isNaN(parsed.getTime())) {
    return parsed.toISOString().slice(0, 10);
  }
  return null;
}

export function parseBankStatementCsv(csvText: string): ParsedStatementRow[] {
  const lines = csvText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0);

  if (lines.length < 2) {
    return [];
  }

  const headerCells = splitCsvLine(lines[0]).map((h) => h.toLowerCase());
  const dateIdx = headerCells.findIndex((h) => h.includes('date'));
  const merchantIdx = headerCells.findIndex((h) => h.includes('merchant') || h.includes('name') || h.includes('payee') || h.includes('description'));
  const descIdx = headerCells.findIndex((h) => h.includes('memo') || h.includes('note') || h.includes('description'));
  const amountIdx = headerCells.findIndex((h) => h.includes('amount') || h.includes('value') || h.includes('debit'));
  const typeIdx = headerCells.findIndex((h) => h.includes('type'));

  if (dateIdx === -1 || amountIdx === -1) {
    throw new Error('CSV must include Date and Amount columns.');
  }

  const rows: ParsedStatementRow[] = [];
  for (let i = 1; i < Math.min(lines.length, 501); i++) {
    const cells = splitCsvLine(lines[i]);
    const rawDate = cells[dateIdx] || '';
    const date = normalizeDate(rawDate);
    if (!date) continue;

    const rawAmount = (cells[amountIdx] || '').replace(/[$,\s]/g, '');
    const numericAmount = Number(rawAmount);
    if (!Number.isFinite(numericAmount) || numericAmount === 0) continue;

    const merchant = (cells[merchantIdx !== -1 ? merchantIdx : 1] || 'Bank Transaction').slice(0, 100);
    const description = (descIdx !== -1 ? cells[descIdx] || '' : '').slice(0, 240);

    let txType: 'expense' | 'income' | 'transfer' = numericAmount < 0 ? 'expense' : 'income';
    if (typeIdx !== -1) {
      const tVal = (cells[typeIdx] || '').toLowerCase();
      if (tVal.includes('debit') || tVal.includes('expense')) txType = 'expense';
      else if (tVal.includes('credit') || tVal.includes('income') || tVal.includes('deposit')) txType = 'income';
      else if (tVal.includes('transfer')) txType = 'transfer';
    }

    const absAmount = Math.round(Math.abs(numericAmount) * 100) / 100;
    rows.push({
      date,
      merchant,
      description,
      amount: absAmount,
      type: txType,
      suggestedCategory: suggestCategory(merchant, description, txType),
    });
  }

  return rows;
}
