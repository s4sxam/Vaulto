import { Expense, SplitRecord } from '../types/models';
import { addAmounts } from '../domain/money';
import { formatRupees } from './formatters';

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/**
 * Generates a clean PDF-ready monthly statement inside a hidden iframe and
 * triggers the browser print dialog (supports Save as PDF without window.open).
 */
export function printMonthlyStatement(input: {
  spaceLabel: string;
  monthLabel: string;
  budget: number;
  totalSpent: number;
  totalIncome: number;
  remaining: number;
  expenses: readonly Expense[];
  splits?: readonly SplitRecord[];
}): void {
  const {
    spaceLabel,
    monthLabel,
    budget,
    totalSpent,
    totalIncome,
    remaining,
    expenses,
    splits = [],
  } = input;

  const catTotals = new Map<string, number>();
  for (const e of expenses) {
    catTotals.set(e.categoryName, addAmounts(catTotals.get(e.categoryName) ?? 0, e.amount));
  }
  const catRows = Array.from(catTotals.entries())
    .sort((a, b) => b[1] - a[1])
    .map(
      ([name, amt]) => `
        <tr>
          <td>${escapeHtml(name)}</td>
          <td style="text-align:right;font-variant-numeric:tabular-nums;">${escapeHtml(formatRupees(amt))}</td>
          <td style="text-align:right;color:#64748b;font-variant-numeric:tabular-nums;">${
            totalSpent > 0 ? Math.round((amt / totalSpent) * 100) : 0
          }%</td>
        </tr>`
    )
    .join('');

  const topExpenses = [...expenses]
    .sort((a, b) => b.amount - a.amount)
    .slice(0, 15)
    .map((e) => {
      const dateStr = new Date(e.date).toLocaleDateString('en-IN', {
        day: '2-digit',
        month: 'short',
      });
      return `
        <tr>
          <td style="white-space:nowrap;color:#64748b;">${escapeHtml(dateStr)}</td>
          <td>${escapeHtml(e.note || e.categoryName)}</td>
          <td style="color:#64748b;">${escapeHtml(e.categoryName)}</td>
          <td style="color:#64748b;">${escapeHtml(e.paymentMethod || 'UPI')}</td>
          <td style="text-align:right;font-weight:700;font-variant-numeric:tabular-nums;">${escapeHtml(
            formatRupees(e.amount)
          )}</td>
        </tr>`;
    })
    .join('');

  const splitRows = splits
    .slice(0, 8)
    .map((s) => {
      const pending = s.participants.filter((p) => !p.settled).length;
      return `
        <tr>
          <td>${escapeHtml(s.title)}</td>
          <td style="color:#64748b;">Paid by ${escapeHtml(s.paidBy)}</td>
          <td style="color:#64748b;">${pending === 0 ? 'All settled' : `${pending} pending`}</td>
          <td style="text-align:right;font-weight:700;font-variant-numeric:tabular-nums;">${escapeHtml(
            formatRupees(s.totalAmount)
          )}</td>
        </tr>`;
    })
    .join('');

  const savingsRate =
    totalIncome > 0
      ? `${Math.round(((totalIncome - totalSpent) / totalIncome) * 100)}%`
      : '—';

  const html = `<!doctype html>
<html>
<head>
  <meta charset="utf-8" />
  <title>Vaulto Statement - ${escapeHtml(monthLabel)}</title>
  <style>
    @page { margin: 16mm; size: A4; }
    * { box-sizing: border-box; }
    body {
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
      color: #0f172a;
      margin: 0;
      padding: 8px;
      line-height: 1.45;
    }
    .header {
      display: flex;
      justify-content: space-between;
      align-items: flex-end;
      border-bottom: 2px solid #FF6B00;
      padding-bottom: 12px;
      margin-bottom: 20px;
    }
    .brand { font-size: 22px; font-weight: 800; color: #0f172a; margin: 0; }
    .sub { font-size: 12px; color: #64748b; margin: 2px 0 0; }
    .kpis {
      display: grid;
      grid-template-columns: repeat(4, 1fr);
      gap: 10px;
      margin-bottom: 22px;
    }
    .kpi {
      border: 1px solid #e2e8f0;
      border-radius: 10px;
      padding: 10px 12px;
      background: #f8fafc;
    }
    .kpi-label { font-size: 10px; font-weight: 700; text-transform: uppercase; color: #64748b; }
    .kpi-val { font-size: 16px; font-weight: 800; margin-top: 3px; font-variant-numeric: tabular-nums; }
    h2 { font-size: 13px; text-transform: uppercase; letter-spacing: .04em; color: #475569; margin: 18px 0 8px; }
    table { width: 100%; border-collapse: collapse; font-size: 12px; }
    th, td { padding: 7px 6px; border-bottom: 1px solid #e2e8f0; text-align: left; }
    th { font-size: 10px; text-transform: uppercase; color: #64748b; font-weight: 700; }
    .footer { margin-top: 24px; font-size: 10px; color: #94a3b8; text-align: center; }
  </style>
</head>
<body>
  <div class="header">
    <div>
      <p class="brand">Vaulto Monthly Statement</p>
      <p class="sub">${escapeHtml(spaceLabel)} · ${escapeHtml(monthLabel)}</p>
    </div>
    <p class="sub">Generated ${escapeHtml(
      new Date().toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })
    )}</p>
  </div>

  <div class="kpis">
    <div class="kpi">
      <div class="kpi-label">Budget</div>
      <div class="kpi-val">${escapeHtml(formatRupees(budget))}</div>
    </div>
    <div class="kpi">
      <div class="kpi-label">Total Spent</div>
      <div class="kpi-val" style="color:#dc2626;">${escapeHtml(formatRupees(totalSpent))}</div>
    </div>
    <div class="kpi">
      <div class="kpi-label">${remaining >= 0 ? 'Remaining' : 'Over Budget'}</div>
      <div class="kpi-val" style="color:${remaining >= 0 ? '#15803d' : '#dc2626'};">${escapeHtml(
        formatRupees(Math.abs(remaining))
      )}</div>
    </div>
    <div class="kpi">
      <div class="kpi-label">Savings Rate</div>
      <div class="kpi-val">${escapeHtml(savingsRate)}</div>
    </div>
  </div>

  <h2>Category Breakdown</h2>
  <table>
    <thead><tr><th>Category</th><th style="text-align:right;">Spent</th><th style="text-align:right;">Share</th></tr></thead>
    <tbody>${catRows || '<tr><td colspan="3" style="color:#94a3b8;">No expenses recorded.</td></tr>'}</tbody>
  </table>

  <h2>Top Expenses (${Math.min(expenses.length, 15)} of ${expenses.length})</h2>
  <table>
    <thead><tr><th>Date</th><th>Description</th><th>Category</th><th>Method</th><th style="text-align:right;">Amount</th></tr></thead>
    <tbody>${topExpenses || '<tr><td colspan="5" style="color:#94a3b8;">No expenses recorded.</td></tr>'}</tbody>
  </table>

  ${
    splitRows
      ? `<h2>Split Bills</h2>
  <table>
    <thead><tr><th>Title</th><th>Payer</th><th>Status</th><th style="text-align:right;">Total</th></tr></thead>
    <tbody>${splitRows}</tbody>
  </table>`
      : ''
  }

  <p class="footer">Vaulto · Generated privately on your device</p>
</body>
</html>`;

  const iframe = document.createElement('iframe');
  iframe.style.position = 'fixed';
  iframe.style.right = '0';
  iframe.style.bottom = '0';
  iframe.style.width = '0';
  iframe.style.height = '0';
  iframe.style.border = '0';
  iframe.setAttribute('aria-hidden', 'true');
  document.body.appendChild(iframe);

  const doc = iframe.contentWindow?.document;
  if (!doc) {
    iframe.remove();
    return;
  }
  doc.open();
  doc.write(html);
  doc.close();

  window.setTimeout(() => {
    try {
      iframe.contentWindow?.focus();
      iframe.contentWindow?.print();
    } finally {
      window.setTimeout(() => iframe.remove(), 1500);
    }
  }, 150);
}
