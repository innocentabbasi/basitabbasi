/* summary */
function summaryPage() {
  const rows = expIncRows();
  const tot = L.totals(rows);
  const opening = num(S.profile.opening_balance);
  const rec = loanPending('given');
  const ret = loanPending('taken');
  const months = L.monthly(rows, summaryStartYM(), Math.min(36, Math.max(3, Number(CFG.sum_months) || 13)));
  const mt = months.reduce((a, m) => ({ i: a.i + m.income, e: a.e + m.expense }), { i: 0, e: 0 });
  const today = L.fmtDate(L.todayStr());

  const monthRows = months.map((m) => `<tr>
    <td>${esc(m.label)}</td>
    <td class="num in">${fmt(m.income)}</td><td class="num out">${fmt(m.expense)}</td><td class="num" style="font-weight:700;color:${m.net < 0 ? 'var(--out)' : 'inherit'}">${fmt(m.net)}</td></tr>`).join('');

  const cats = L.byCategory(rows, 'debit');
  const top = cats.slice(0, 7);
  const rest = cats.slice(7).reduce((s, c) => s + c.value, 0);
  if (rest > 0) top.push({ name: 'Others', value: rest });
  let pie = emptyBox('No expenses yet', 'Your spending split will appear here.');
  if (top.length) {
    queueChart('ch-cat', 'doughnut', {
      labels: top.map((c) => c.name),
      datasets: [{ data: top.map((c) => c.value), backgroundColor: top.map((_, i) => cssVar(`--c${(i % 8) + 1}`)), borderColor: cssVar('--card'), borderWidth: 2 }],
    }, { cutout: '62%' });
    pie = '<div class="chart-box tall"><canvas id="ch-cat" role="img" aria-label="Expenses by category"></canvas></div>';
  }

  const parts = {
    totals: () => `<section class="card"><div class="card-h"><h2>Exp &amp; Inc totals (till ${today})</h2><a class="btn sm" href="#/transactions">Open</a></div><div class="card-b">
      ${kv([
        ['Total Income (Credited)', fmt(tot.credit), 'in'],
        ['Total Expense (Debited)', fmt(tot.debit), 'out'],
        ['Net Balance / Savings', fmt(tot.net), 'total'],
        ['Opening Balance', fmt(opening)],
        ['Current Balance (Opening + Net)', fmt(opening + tot.net), 'total'],
      ])}
    </div></section>`,
    loans: () => (feat('loans') ? `<section class="card"><div class="card-h"><h2>Receivable &amp; Returnable</h2><a class="btn sm" href="#/loans">Open</a></div><div class="card-b">
      <div class="hint" style="margin:0 0 4px;font-weight:600">RECEIVABLE (money I will receive)</div>
      ${kv([
        ['Total Persons', String(rec.persons)],
        ['Receivable Amount', fmt(rec.total), 'in'],
      ])}
      <div class="hint" style="margin:14px 0 4px;font-weight:600">RETURNABLE (money I have to return)</div>
      ${kv([
        ['Total Persons', String(ret.persons)],
        ['Returnable Amount', fmt(ret.total), ret.total > 0 ? 'out' : ''],
      ])}
    </div></section>` : ''),
    monthly: () => `<section class="card" style="grid-column:1/-1"><div class="card-h"><h2>Monthly breakdown</h2>
    <label class="hint" for="start-month">Start month</label>
    <input class="input" style="width:auto;min-height:36px" id="start-month" type="month" value="${esc(summaryStartYM())}" data-set="summaryStart"></div>
    <div class="tbl-wrap"><table class="tbl">
      <thead><tr><th>Month</th><th class="num">Total Income (IN)</th><th class="num">Total Expense (OUT)</th><th class="num">Net Savings</th></tr></thead>
      <tbody>${monthRows}</tbody>
      <tfoot><tr><td>TOTAL</td><td class="num in">${fmt(mt.i)}</td><td class="num out">${fmt(mt.e)}</td><td class="num">${fmt(mt.i - mt.e)}</td></tr></tfoot>
    </table></div></section>`,
    chart_month: () => (feat('charts') ? `<section class="card"><div class="card-h"><h2>Income vs expense by month</h2></div><div class="card-b">${monthlyChartHTML('ch-month', months, ['Income', 'Expense'])}</div></section>` : ''),
    chart_cat: () => (feat('charts') ? `<section class="card"><div class="card-h"><h2>Where the money went</h2></div><div class="card-b">${pie}</div></section>` : ''),
  };
  const hidden = CFG.sum_hide || [];
  const body = sumOrder().filter((k) => !hidden.includes(k)).map((k) => parts[k]()).join('');

  return `
  <div class="page-actions">
    <button class="btn primary" data-act="add-entry">${ico('plus')} Add entry</button>
    <span class="spacer"></span>
    ${feat('xlsx') ? `<button class="btn" data-act="export-all">${ico('download')} Download full report (Excel)</button>` : ''}
  </div>
  <div class="grid g2">${body}</div>
`;
}

function summaryAOA() {
  const rows = expIncRows();
  const tot = L.totals(rows);
  const rec = loanPending('given');
  const ret = loanPending('taken');
  const months = L.monthly(rows, summaryStartYM(), 13);
  return [
    ['FINANCIAL SUMMARY DASHBOARD'], [],
    ['EXP & INC TOTALS'], ['Metric', 'Amount (PKR)'],
    ['Total Income (Credited)', tot.credit], ['Total Expense (Debited)', tot.debit], ['Net Balance / Savings', tot.net],
    ['Opening Balance', num(S.profile.opening_balance)], ['Current Balance', num(S.profile.opening_balance) + tot.net], [],
    ['RECEIVABLE (money I will receive)'], ['Total Persons', rec.persons], ['Receivable Amount', rec.total], [],
    ['RETURNABLE (money I have to return)'], ['Total Persons', ret.persons], ['Returnable Amount', ret.total], [],
    ['MONTHLY BREAKDOWN'], ['Month', 'Total Income (IN)', 'Total Expense (OUT)', 'Net Savings'],
    ...months.map((m) => [m.label, m.income, m.expense, m.net]),
    ['TOTAL', months.reduce((s, m) => s + m.income, 0), months.reduce((s, m) => s + m.expense, 0), months.reduce((s, m) => s + m.net, 0)],
  ];
}
