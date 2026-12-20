/* cars */
const sortBiz = (list, dateKey) => [...list].sort((a, b) => (a[dateKey] === b[dateKey] ? String(a.created_at || '').localeCompare(String(b.created_at || '')) : a[dateKey] < b[dateKey] ? -1 : 1));

const signCls = (v) => (v < 0 ? 'out' : v > 0 ? 'in' : 'muted');

function bizErrBox() {
  return `<div class="card"><div class="card-b"><h2 style="margin-top:0">One-time database setup needed</h2>
    <p class="muted">The tables for this page are missing in your database. Run <b>supabase-schema.sql</b> in the Supabase SQL Editor, then reload this page.</p>
    <p class="hint">Details: ${esc(S.bizErr)}</p></div></div>`;
}

const carRows = () => sortBiz(S.cars, 'deal_date').map((d, i) => {
  const c = L.carCalc(d);
  return { ...d, expenses: d.expenses || [], shares: d.shares || [], sr: i + 1, c, p: L.carPaySummary(d, S.carPay, c), days: L.stockDays(d) };
});

const bizStats = () => L.partnerStats(S.invHist, S.payments, S.cars, S.carPay);

const partnerNames = () => [...new Set([
  ...S.invHist.map((i) => i.partner_name), ...S.payments.map((i) => i.partner_name), ...S.invest.map((i) => i.partner_name),
  ...S.cars.flatMap((c) => (c.shares || []).map((x) => x.person)),
].map((n) => String(n || '').trim()).filter(Boolean))];

const setupBox = (msg) => `<div class="card-b"><p class="muted" style="margin:0">One-time database setup needed: run <b>supabase-schema-update.sql</b> in the Supabase SQL Editor, then reload.<br><span class="hint">${esc(msg)}</span></p></div>`;

const dueHtml = (n, word) => (n > 0.5 ? `<span style="color:var(--out);font-weight:700">${fmt(n)}</span>` : '<span class="muted">–</span>');

function carsTable() {
  const f = S.ui.f.cars || {};
  const q = (f.q || '').trim().toLowerCase();
  const all = carRows();
  if (!all.length) return emptyBox('No vehicles yet', canEdit() ? 'Use “Add vehicle” to enter your first car.' : 'No vehicles have been added yet.');
  const list = all.filter((r) => !q || `${r.vehicle_name} ${r.vehicle_number || ''} ${r.c.shares.map((s) => s.person).join(' ')}`.toLowerCase().includes(q));
  if (!list.length) return emptyBox('Nothing matches', 'Try clearing the search.');
  const order = (arr) => (S.ui.newest ? [...arr].reverse() : arr);
  const acts = (r) => `<td class="act"><button class="btn sm icon" data-act="car-view" data-id="${r.id}" aria-label="Details">${ico('eye')}</button>${canEdit() ? ` <button class="btn sm icon" data-act="car-edit" data-id="${r.id}" aria-label="Edit">${ico('edit')}</button> <button class="btn sm icon danger" data-act="car-del" data-id="${r.id}" aria-label="Delete">${ico('trash')}</button>` : ''}</td>`;
  const name = (r) => `<td><b>${esc(r.vehicle_name)}</b>${r.vehicle_number ? `<div class="muted hint">${esc(r.vehicle_number)}</div>` : ''}</td>`;

  const unsold = list.filter((r) => !r.c.sold);
  const sold = list.filter((r) => r.c.sold);

  let unsoldHtml;
  if (!unsold.length) unsoldHtml = emptyBox('No unsold cars', 'Every car in this list is sold.');
  else {
    const t = unsold.reduce((a, r) => ({ p: a.p + r.c.purchase, e: a.e + r.c.expense, f: a.f + r.c.final, paid: a.paid + r.p.buyPaid, due: a.due + Math.max(0, r.p.buyDue) }), { p: 0, e: 0, f: 0, paid: 0, due: 0 });
    const body = order(unsold).map((r) => `<tr>
      <td class="num muted">${r.sr}</td><td style="white-space:nowrap">${fmtDate(r.deal_date)}</td>${name(r)}
      <td class="num">${fmt(r.c.purchase)}</td><td class="num">${r.c.expense ? fmt(r.c.expense) : '–'}</td>
      <td class="num" style="font-weight:700">${fmt(r.c.final)}</td>
      <td class="num">${fmt(r.p.buyPaid)}</td><td class="num">${dueHtml(r.p.buyDue)}</td>
      <td class="num" style="white-space:nowrap;${r.days > 60 ? 'color:var(--out);font-weight:700' : ''}">${r.days} din</td>
      <td>${r.c.shares.length ? r.c.shares.map((s) => `<div class="hint">${esc(s.person)}: ${s.percent}%</div>`).join('') : '<span class="muted">–</span>'}</td>${acts(r)}</tr>`).join('');
    unsoldHtml = `<div class="tbl-wrap"><table class="tbl">
      <thead><tr><th class="num">S No</th><th>Date</th><th>Vehicle</th><th class="num">Purchased (PKR)</th><th class="num">Other expense</th><th class="num">Final amount</th><th class="num">Paid</th><th class="num">Baqi dena</th><th class="num">Stock mein</th><th>Share (partners)</th><th></th></tr></thead>
      <tbody>${body}</tbody>
      <tfoot><tr><td colspan="3">Total (${unsold.length})</td><td class="num">${fmt(t.p)}</td><td class="num">${fmt(t.e)}</td><td class="num">${fmt(t.f)}</td><td class="num">${fmt(t.paid)}</td><td class="num">${fmt(t.due)}</td><td></td><td></td><td></td></tr></tfoot></table></div>`;
  }

  let soldHtml;
  if (!sold.length) soldHtml = emptyBox('No sold cars', 'Cars appear here once a sale amount is entered.');
  else {
    const t = sold.reduce((a, r) => ({ p: a.p + r.c.purchase, e: a.e + r.c.expense, f: a.f + r.c.final, s: a.s + r.c.sale, pr: a.pr + r.c.profit, rec: a.rec + r.p.sellReceived, due: a.due + Math.max(0, r.p.sellDue) }), { p: 0, e: 0, f: 0, s: 0, pr: 0, rec: 0, due: 0 });
    const body = order(sold).map((r) => `<tr>
      <td class="num muted">${r.sr}</td><td style="white-space:nowrap">${fmtDate(r.deal_date)}</td>${name(r)}
      <td class="num">${fmt(r.c.purchase)}${r.p.buyDue > 0.5 ? `<div class="hint" style="color:var(--out)">baqi dena ${fmt(r.p.buyDue)}</div>` : ''}</td><td class="num">${r.c.expense ? fmt(r.c.expense) : '–'}</td>
      <td class="num" style="font-weight:700">${fmt(r.c.final)}</td><td class="num">${fmt(r.c.sale)}</td>
      <td class="num">${fmt(r.p.sellReceived)}</td><td class="num">${dueHtml(r.p.sellDue)}</td>
      <td class="num ${signCls(r.c.profit)}" style="font-weight:700">${fmt(r.c.profit)}</td>
      <td>${r.c.shares.length ? r.c.shares.map((s) => `<div class="hint">${esc(s.person)}: ${L.fmt0(s.amount)}</div>`).join('') : '<span class="muted">–</span>'}</td>${acts(r)}</tr>`).join('');
    soldHtml = `<div class="tbl-wrap"><table class="tbl">
      <thead><tr><th class="num">S No</th><th>Date</th><th>Vehicle</th><th class="num">Purchased (PKR)</th><th class="num">Other expense</th><th class="num">Final amount</th><th class="num">Sale amount</th><th class="num">Received</th><th class="num">Baqi lena</th><th class="num">Profit</th><th>Share (partners)</th><th></th></tr></thead>
      <tbody>${body}</tbody>
      <tfoot><tr><td colspan="3">Total (${sold.length})</td><td class="num">${fmt(t.p)}</td><td class="num">${fmt(t.e)}</td><td class="num">${fmt(t.f)}</td><td class="num">${fmt(t.s)}</td><td class="num">${fmt(t.rec)}</td><td class="num">${fmt(t.due)}</td><td class="num ${signCls(t.pr)}">${fmt(t.pr)}</td><td></td><td></td></tr></tfoot></table></div>`;
  }

  return `<section class="card" style="margin-bottom:18px"><div class="card-h"><h2>Unsold cars (in stock) · ${unsold.length}</h2></div>${unsoldHtml}</section>
    <section class="card"><div class="card-h"><h2>Sold cars · ${sold.length}</h2></div>${soldHtml}</section>`;
}

function carsPage() {
  if (S.bizErr) return bizErrBox();
  const rows = carRows();
  const sold = rows.filter((r) => r.c.sold);
  const profit = sold.reduce((s, r) => s + r.c.profit, 0);
  const ps = bizStats();
  const t = ps.total;
  const dueBuy = rows.reduce((s, r) => s + Math.max(0, r.p.buyDue), 0);
  const dueSell = sold.reduce((s, r) => s + Math.max(0, r.p.sellDue), 0);
  const nBuy = rows.filter((r) => r.p.buyDue > 0.5).length;
  const nSell = sold.filter((r) => r.p.sellDue > 0.5).length;
  const f = S.ui.f.cars || {};
  return `
  <p class="lead">Every vehicle: purchase, other expenses, final amount, sale, profit and how the profit is shared between partners.</p>
  ${isViewer() ? '<div class="ok-box">You have view-only access to Diamond Car Zone. You can see everything but cannot add, edit or delete.</div>' : ''}
  <div class="grid g4" style="margin-bottom:18px">
    ${kpi('Vehicles', String(rows.length), `${sold.length} sold · ${rows.length - sold.length} in stock`)}
    ${kpi('Used', money(t.used), 'Paid into cars not yet sold')}
    ${kpi('Cash in hand (Saved)', money(t.saved), 'Total investment − Used', t.saved < 0 ? 'out' : 'in')}
    ${kpi('Total profit', money(profit), 'Sold cars only', profit < 0 ? 'out' : 'in')}
  </div>
  <div class="grid g3" style="margin-bottom:18px">
    ${kpi('Total sale', money(sold.reduce((s, r) => s + r.c.sale, 0)), `${sold.length} cars sold`)}
    ${kpi('Total investment', money(t.invested), 'All partners')}
    ${kpi('Profit still to pay', money(t.remaining), `Earned ${fmt(t.earned)} · Paid ${fmt(t.paid)}`, t.remaining > 0 ? 'out' : '')}
  </div>
  <div class="grid g2" style="margin-bottom:18px">
    ${kpi('Baqi dena (gariyon ka)', money(dueBuy), nBuy ? `${nBuy} gariyon ki khareed ki payment baqi` : 'Koi payment baqi nahi', dueBuy > 0.5 ? 'out' : '')}
    ${kpi('Baqi lena (gariyon se)', money(dueSell), nSell ? `${nSell} gariyon ki sale ki payment baqi` : 'Koi payment baqi nahi', dueSell > 0.5 ? 'in' : '')}
  </div>
  <div class="page-actions">
    ${canEdit() ? `<button class="btn primary" data-act="car-add">${ico('plus')} Add vehicle</button>` : ''}
    <span class="spacer"></span>
    ${feat('xlsx') ? `<button class="btn" data-act="export-page" data-key="cars">${ico('download')} Export Excel</button>` : ''}
  </div>
  <div class="grid g2" style="margin-bottom:18px;align-items:start">${investCard(ps)}${profitCard(ps)}</div>
  <div class="grid g2" style="margin-bottom:18px;align-items:start">${historyCard()}${paymentsCard()}</div>
  <section class="card" style="margin-bottom:18px">
    <div class="filters">
      <input class="input" style="flex:1 1 200px" type="search" placeholder="Search vehicle, number, partner…" value="${esc(f.q || '')}" data-f="cars.q" aria-label="Search">
      <button class="btn" data-act="sort-toggle" data-key="cars">${S.ui.newest ? 'Newest first' : 'Oldest first'}</button>
    </div>
  </section>
  ${registerResults('cars', carsTable)}
  <div style="margin-top:18px">${monthlyBizCard()}</div>`;
}

const stmtBtn = (name) => `<button class="btn sm" data-act="partner-stmt" data-name="${esc(name)}">Statement</button>`;

function investCard(ps) {
  const t = ps.total;
  let body;
  if (S.invErr) body = setupBox(S.invErr);
  else if (!ps.partners.length) body = emptyBox('No investment added yet', canEdit() ? 'Use “Add investment” to enter how much each partner put in.' : 'No investment has been added yet.');
  else {
    const rows = ps.partners.map((p) => `<tr>
      <td><b>${esc(p.name)}</b></td>
      <td class="num">${fmt(p.invested)}</td>
      <td class="num">${fmt(p.used)}</td>
      <td class="num ${signCls(p.saved)}" style="font-weight:700">${fmt(p.saved)}</td>
      <td class="act">${stmtBtn(p.name)}${canEdit() ? ` <button class="btn sm" data-act="inv-add" data-name="${esc(p.name)}">${ico('plus')} Add</button>` : ''}</td></tr>`).join('');
    const un = Math.abs(ps.unassigned) > 0.5 ? `<tr><td class="muted">Not assigned to a partner</td><td class="num muted">–</td><td class="num">${fmt(ps.unassigned)}</td><td class="num muted">${fmt(-ps.unassigned)}</td><td></td></tr>` : '';
    const legacy = !S.invHist.length && S.invest.length ? '<div class="card-b"><div class="hint">Old investment amounts were found but are not moved to the history yet. Run the “move old investment” part of <b>supabase-schema-update.sql</b>.</div></div>' : '';
    body = `${legacy}<div class="tbl-wrap"><table class="tbl">
      <thead><tr><th>Partner</th><th class="num">Total investment</th><th class="num">Used</th><th class="num">Saved</th><th></th></tr></thead>
      <tbody>${rows}${un}</tbody>
      <tfoot><tr><td>Total (${ps.partners.length})</td><td class="num">${fmt(t.invested)}</td><td class="num">${fmt(t.used)}</td><td class="num ${signCls(t.saved)}">${fmt(t.saved)}</td><td></td></tr></tfoot></table></div>
      <div class="card-b"><span class="hint"><b>Used</b> = money of this partner really paid into cars not sold yet. <b>Saved</b> = Total investment − Used (cash you hold). When a car is sold its investment comes back to Saved; the profit is kept separate.</span></div>`;
  }
  return `<section class="card"><div class="card-h"><h2>Partner investment</h2>${S.invErr || !canEdit() ? '' : `<button class="btn sm" data-act="inv-add">${ico('plus')} Add investment</button>`}</div>${body}</section>`;
}

function profitCard(ps) {
  const t = ps.total;
  let body;
  if (S.payErr) body = setupBox(S.payErr);
  else if (!ps.partners.length) body = emptyBox('No partners yet', 'Partners appear here once they have an investment or a car share.');
  else {
    const rows = ps.partners.map((p) => `<tr>
      <td><b>${esc(p.name)}</b></td>
      <td class="num ${signCls(p.earned)}">${fmt(p.earned)}</td>
      <td class="num">${fmt(p.paid)}</td>
      <td class="num" style="font-weight:700;color:${p.remaining > 0 ? 'var(--out)' : 'inherit'}">${fmt(p.remaining)}</td>
      <td class="act">${stmtBtn(p.name)}${canEdit() ? ` <button class="btn sm" data-act="pay-add" data-name="${esc(p.name)}">${ico('plus')} Profit diya</button>` : ''}</td></tr>`).join('');
    body = `<div class="tbl-wrap"><table class="tbl">
      <thead><tr><th>Partner</th><th class="num">Earned</th><th class="num">Paid</th><th class="num">Remaining</th><th></th></tr></thead>
      <tbody>${rows}</tbody>
      <tfoot><tr><td>Total</td><td class="num">${fmt(t.earned)}</td><td class="num">${fmt(t.paid)}</td><td class="num">${fmt(t.remaining)}</td><td></td></tr></tfoot></table></div>`;
  }
  return `<section class="card"><div class="card-h"><h2>Partner profit</h2>${S.payErr || !canEdit() ? '' : `<button class="btn sm" data-act="pay-add">${ico('plus')} Profit diya</button>`}</div>${body}</section>`;
}

function partnerStatement(name) {
  const p = bizStats().partners.find((x) => x.key === L.pKey(name));
  if (!p) return '';
  const r = (n) => `${fmtc(Math.round(n), true)}`;
  return [
    '*Diamond Car Zone – Hisab*',
    `Partner: ${p.name}`,
    `Date: ${fmtDate(L.todayStr())}`,
    '',
    `Total lagaya: ${r(p.invested)}`,
    `Cars mein laga hua: ${r(p.used)}`,
    `Bacha hua (Saved): ${r(p.saved)}`,
    '',
    `Profit bana (Earned): ${r(p.earned)}`,
    `Profit mil chuka (Paid): ${r(p.paid)}`,
    `Profit baqi (Remaining): ${r(p.remaining)}`,
  ].join('\n');
}

function listCard(title, err, list, dateKey, kind) {
  const newest = [...list].sort((a, b) => (a[dateKey] === b[dateKey] ? String(b.created_at || '').localeCompare(String(a.created_at || '')) : a[dateKey] < b[dateKey] ? 1 : -1));
  const total = Math.round(list.reduce((t, x) => t + num(x.amount), 0) * 100) / 100;
  let body;
  if (err) body = setupBox(err);
  else if (!list.length) body = emptyBox('Nothing here yet', kind === 'inv' ? 'Every investment you add is listed here with its date and note.' : 'Every profit payment you make is listed here with its date and note.');
  else {
    const rows = newest.map((x) => `<tr>
      <td style="white-space:nowrap">${fmtDate(x[dateKey])}</td>
      <td><b>${esc(x.partner_name)}</b></td>
      <td class="num" style="font-weight:700">${fmt(x.amount)}</td>
      <td class="desc">${esc(x.note || '')}</td>
      <td class="act">${canEdit() ? `<button class="btn sm icon" data-act="${kind}-edit" data-id="${x.id}" aria-label="Edit">${ico('edit')}</button> <button class="btn sm icon danger" data-act="${kind}-del" data-id="${x.id}" aria-label="Delete">${ico('trash')}</button>` : ''}</td></tr>`).join('');
    body = `<div class="tbl-wrap"><table class="tbl">
      <thead><tr><th>Date</th><th>Partner</th><th class="num">Amount</th><th>Note</th><th></th></tr></thead>
      <tbody>${rows}</tbody>
      <tfoot><tr><td colspan="2">Total (${list.length})</td><td class="num">${fmt(total)}</td><td colspan="2"></td></tr></tfoot></table></div>`;
  }
  return `<section class="card"><div class="card-h"><h2>${title}</h2></div>${body}</section>`;
}

const historyCard = () => listCard('Partner investment history', S.invErr, S.invHist, 'entry_date', 'inv');

const paymentsCard = () => listCard('Profit payments (Profit diya)', S.payErr, S.payments, 'pay_date', 'pay');

function monthlyBizCard() {
  const list = L.monthlyBiz(S.invHist, S.payments, S.cars);
  let body;
  if (!list.length) body = emptyBox('No activity yet', 'Month-wise purchases, sales, profit, investment and profit paid appear here.');
  else {
    const t = list.reduce((a, r) => ({ b: a.b + r.bought, ba: a.ba + r.boughtAmt, s: a.s + r.sold, sa: a.sa + r.saleAmt, p: a.p + r.profit, i: a.i + r.invested, d: a.d + r.paid }), { b: 0, ba: 0, s: 0, sa: 0, p: 0, i: 0, d: 0 });
    const rows = list.map((r) => `<tr><td>${esc(r.label)}</td>
      <td class="num">${r.bought || '–'}</td><td class="num">${r.boughtAmt ? fmt(r.boughtAmt) : '–'}</td>
      <td class="num">${r.sold || '–'}</td><td class="num">${r.saleAmt ? fmt(r.saleAmt) : '–'}</td>
      <td class="num ${r.sold ? signCls(r.profit) : 'muted'}" style="font-weight:700">${r.sold ? fmt(r.profit) : '–'}</td>
      <td class="num">${r.invested ? fmt(r.invested) : '–'}</td><td class="num">${r.paid ? fmt(r.paid) : '–'}</td></tr>`).join('');
    body = `<div class="tbl-wrap"><table class="tbl">
      <thead><tr><th>Month</th><th class="num">Cars bought</th><th class="num">Purchase amount</th><th class="num">Cars sold</th><th class="num">Sale amount</th><th class="num">Profit</th><th class="num">Investment added</th><th class="num">Profit paid</th></tr></thead>
      <tbody>${rows}</tbody>
      <tfoot><tr><td>Total</td><td class="num">${t.b}</td><td class="num">${fmt(t.ba)}</td><td class="num">${t.s}</td><td class="num">${fmt(t.sa)}</td><td class="num ${signCls(t.p)}">${fmt(t.p)}</td><td class="num">${fmt(t.i)}</td><td class="num">${fmt(t.d)}</td></tr></tfoot></table></div>`;
  }
  return `<section class="card"><div class="card-h"><h2>Monthly business report</h2></div>${body}</section>`;
}

function entryFormModal({ kind, id, name = '' }) {
  const isInv = kind === 'inv';
  const list = isInv ? S.invHist : S.payments;
  const x = id ? list.find((v) => v.id === id) : null;
  const dKey = isInv ? 'entry_date' : 'pay_date';
  const nm = x ? x.partner_name : name;
  const rem = !isInv && nm ? bizStats().partners.find((p) => p.key === L.pKey(nm)) : null;
  const names = partnerNames();
  modal(`<form data-form="${isInv ? 'invest' : 'payment'}" data-id="${esc(id || '')}" novalidate autocomplete="off">
    ${modalHead(isInv ? (x ? 'Edit investment' : 'Add investment') : (x ? 'Edit profit payment' : 'Profit diya'))}
    <div class="modal-b">
      <div id="f-err"></div>
      <div class="field"><label for="i-name">Partner name <span class="req">*</span></label><input class="input" id="i-name" name="pname" list="inv-names" value="${esc(nm)}" placeholder="e.g. Wahab"><datalist id="inv-names">${names.map((n) => `<option value="${esc(n)}"></option>`).join('')}</datalist></div>
      <div class="row2">
        <div class="field"><label for="i-date">Date <span class="req">*</span></label><input class="input" id="i-date" name="date" type="date" value="${x ? esc(x[dKey]) : L.todayStr()}"></div>
        <div class="field"><label for="i-amt">Amount (${CFG.cur}) <span class="req">*</span></label><input class="input" id="i-amt" name="amount" inputmode="decimal" value="${x ? esc(String(x.amount)) : ''}" placeholder="e.g. 500000 or 300000+200000"></div>
      </div>
      <div class="field"><label for="i-note">Note</label><input class="input" id="i-note" name="note" value="${esc(x?.note || '')}" placeholder="Optional"></div>
      ${rem ? `<span class="hint">${esc(rem.name)}: earned ${fmt(rem.earned)} · paid ${fmt(rem.paid)} · <b>remaining ${fmt(rem.remaining)}</b></span>` : ''}
      ${isInv ? '<span class="hint">Each investment is a separate entry. Withdrawals are not recorded here.</span>' : ''}
    </div>
    <div class="modal-f"><button type="button" class="btn" data-act="close-modal">Cancel</button><button class="btn primary" type="submit">Save</button></div>
  </form>`);
}

const invModal = (id, name) => entryFormModal({ kind: 'inv', id, name });

const payModal = (id, name) => entryFormModal({ kind: 'pay', id, name });

const carExpRow = (e = {}) => `<div class="xrow" data-row="exp"><input class="input" name="x_cat" list="exp-cats" placeholder="Expense type" value="${esc(e.category || '')}"><input class="input" name="x_amt" inputmode="decimal" placeholder="Amount" value="${e.amount ? esc(String(e.amount)) : ''}"><input class="input" name="x_desc" placeholder="Description (optional)" value="${esc(e.description || '')}"><button type="button" class="btn sm icon danger" data-act="row-del" aria-label="Remove">${ico('trash')}</button></div>`;

const carShareRow = (s = {}) => { const st = s.stake ?? s.percent; return `<div class="xrow share" data-row="share"><input class="input" name="s_person" list="people" placeholder="Partner name" value="${esc(s.person || '')}"><input class="input" name="s_amt" inputmode="decimal" placeholder="Amount (${CFG.cur})" value="${st ? esc(String(st)) : ''}"><span class="pct" data-pct>–</span><button type="button" class="btn sm icon danger" data-act="row-del" aria-label="Remove">${ico('trash')}</button></div>`; };

function carModal(id) {
  const d = id ? S.cars.find((x) => x.id === id) : null;
  const exps = d ? (d.expenses || []) : L.CAR_EXPENSE_DEFAULTS.map((category) => ({ category }));
  const shares = d && (d.shares || []).length ? d.shares : [{}, {}];
  const cats = [...new Set([...L.CAR_EXPENSE_DEFAULTS, ...S.cars.flatMap((c) => (c.expenses || []).map((e) => e.category))].filter(Boolean))];
  const people = [...new Set(S.cars.flatMap((c) => (c.shares || []).map((s) => s.person)).filter(Boolean))];
  modal(`<form data-form="carDeal" data-id="${esc(id || '')}" novalidate autocomplete="off">
    ${modalHead(d ? 'Edit vehicle' : 'Add vehicle')}
    <div class="modal-b">
      <div id="f-err"></div>
      <div class="row2">
        <div class="field"><label for="c-date">Purchase date <span class="req">*</span></label><input class="input" id="c-date" name="date" type="date" required value="${d ? d.deal_date : L.todayStr()}"></div>
        <div class="field"><label for="c-vname">Vehicle name <span class="req">*</span></label><input class="input" id="c-vname" name="vname" value="${esc(d?.vehicle_name || '')}" placeholder="e.g. Toyota Corolla 2018"></div>
      </div>
      <div class="row2">
        <div class="field"><label for="c-vnum">Vehicle number</label><input class="input" id="c-vnum" name="vnumber" value="${esc(d?.vehicle_number || '')}" placeholder="e.g. LEB-1234"></div>
        <div class="field"><label for="c-buy">Purchased amount (PKR) <span class="req">*</span></label><input class="input" id="c-buy" name="purchase" inputmode="decimal" value="${d ? esc(String(d.purchase_amount)) : ''}" placeholder="e.g. 2500000"></div>
      </div>
      <div class="sec-t">Other expenses <span class="spacer"></span><button type="button" class="btn sm" data-act="car-add-exp">${ico('plus')} Add expense</button></div>
      <div id="exp-rows">${exps.map(carExpRow).join('')}</div>
      <datalist id="exp-cats">${cats.map((c) => `<option value="${esc(c)}"></option>`).join('')}</datalist>
      <div class="row2" style="margin-top:12px">
        <div class="field"><label for="c-sale">Sale amount (PKR)</label><input class="input" id="c-sale" name="sale" inputmode="decimal" value="${d && d.sale_amount ? esc(String(d.sale_amount)) : ''}" placeholder="Leave empty until sold"></div>
        <div class="field"><label for="c-sdate">Sale date</label><input class="input" id="c-sdate" name="sale_date" type="date" value="${d?.sale_date || ''}"></div>
      </div>
      <label style="display:flex;gap:8px;align-items:center;margin:10px 0 4px"><input type="checkbox" name="buy_inst" ${d?.buy_installments ? 'checked' : ''}> <span>Khareed ki payment qiston mein hai (advance + baad mein)</span></label>
      <label style="display:flex;gap:8px;align-items:center;margin:4px 0 10px"><input type="checkbox" name="sell_inst" ${d?.sell_installments ? 'checked' : ''}> <span>Sale ki payment qiston mein hogi (advance + baad mein)</span></label>
      <span class="hint">Qiston wali gari ki payments gari ki detail (eye button) mein likhein. Jin gariyon par ye tick nahi, un ki payment poori maani jati hai.</span>
      <div id="car-prev" class="preview"></div>
      <div class="sec-t">Profit share partners <span class="spacer"></span><button type="button" class="btn sm" data-act="car-add-share">${ico('plus')} Add partner</button></div>
      <div id="share-rows">${shares.map(carShareRow).join('')}</div>
      <div id="share-rem"></div>
      <datalist id="people">${people.map((p) => `<option value="${esc(p)}"></option>`).join('')}</datalist>
      <span class="hint">Write the amount each partner put in – the % is worked out automatically and the profit is shared by that %. Leave all amounts empty to split the profit equally.</span>
    </div>
    <div class="modal-f"><button type="button" class="btn" data-act="close-modal">Cancel</button><button class="btn primary" type="submit">Save vehicle</button></div>
  </form>`, true);
  updateCarPreview();
}

function updateCarPreview() {
  const form = $('form[data-form=carDeal]');
  const box = $('#car-prev');
  if (!form || !box) return;
  const a = (el) => { const n = L.parseAmount(el.value); return Number.isFinite(n) ? n : 0; };
  const purchase = a(form.elements.purchase);
  let exp = 0;
  form.querySelectorAll('[name=x_amt]').forEach((el) => { exp += a(el); });
  const sale = a(form.elements.sale);
  const final = purchase + exp;
  const srows = [...form.querySelectorAll('[data-row=share]')];
  const stakes = srows.map((r) => a(r.querySelector('[name=s_amt]')));
  const stotal = stakes.reduce((x, y) => x + y, 0);
  srows.forEach((r, i) => { r.querySelector('[data-pct]').textContent = stotal > 0 && stakes[i] > 0 ? `${Math.round((stakes[i] / stotal) * 10000) / 100}%` : '–'; });
  const remBox = $('#share-rem');
  if (remBox) {
    if (stotal > 0 && final > 0) {
      const diff = Math.round((final - stotal) * 100) / 100;
      const pc = Math.round((Math.abs(diff) / final) * 10000) / 100;
      if (Math.abs(diff) < 0.5) remBox.innerHTML = '<div class="share-rem ok">✓ Fully allocated – partner amounts add up to the final amount of the car.</div>';
      else if (diff > 0) remBox.innerHTML = `<div class="share-rem warn">Remaining: ${money(diff)} (${pc}% of the final amount) – this still has to be added to a partner.</div>`;
      else remBox.innerHTML = `<div class="share-rem over">Over by ${money(-diff)} (${pc}% more than the final amount) – please check the partner amounts.</div>`;
    } else remBox.innerHTML = '';
  }
  box.innerHTML = `<div><div class="l">Final amount of car</div><div class="v">${money(final)}</div></div>
    <div><div class="l">Sale amount</div><div class="v">${sale ? money(sale) : '–'}</div></div>
    <div><div class="l">Profit</div><div class="v ${sale ? signCls(sale - final) : ''}">${sale ? money(sale - final) : '–'}</div></div>`;
}

function readCarForm(form) {
  const v = (n) => String(form.elements[n]?.value ?? '').trim();
  if (!v('date')) return { error: 'Please choose the purchase date – it is required.' };
  if (!v('vname')) return { error: 'Please enter the vehicle name.' };
  const purchase = L.parseAmount(v('purchase'));
  if (!(purchase > 0)) return { error: 'Enter a valid purchased amount (for example 2500000).' };
  const expenses = [];
  for (const row of form.querySelectorAll('[data-row=exp]')) {
    const category = row.querySelector('[name=x_cat]').value.trim().toUpperCase();
    const raw = row.querySelector('[name=x_amt]').value.trim();
    const description = row.querySelector('[name=x_desc]').value.trim();
    if (!raw) continue; // empty default rows are simply skipped
    const amount = L.parseAmount(raw);
    if (!(amount > 0)) return { error: `Expense “${category || 'unnamed'}”: enter a valid amount.` };
    if (!category) return { error: 'Give every expense a name (for example FUEL or REPAIR).' };
    expenses.push({ category, amount, description });
  }
  let sale = null;
  if (v('sale')) {
    sale = L.parseAmount(v('sale'));
    if (!(sale > 0)) return { error: 'Sale amount is not valid. Leave it empty if the car is not sold yet.' };
  }
  const shares = [];
  for (const row of form.querySelectorAll('[data-row=share]')) {
    const person = row.querySelector('[name=s_person]').value.trim();
    const raw = row.querySelector('[name=s_amt]').value.trim();
    if (!person && !raw) continue;
    if (!person) return { error: 'Enter the partner name for every amount you typed.' };
    const stake = raw ? L.parseAmount(raw) : 0;
    if (raw && !(stake > 0)) return { error: `Partner “${person}”: amount is not valid.` };
    shares.push({ person, stake });
  }
  if (shares.some((s) => s.stake > 0) && shares.some((s) => !(s.stake > 0))) return { error: 'Enter an amount for every partner, or leave all amounts empty for an equal split.' };
  return {
    payload: {
      deal_date: v('date'), vehicle_name: v('vname'), vehicle_number: v('vnumber') || null, purchase_amount: purchase,
      expenses, sale_amount: sale, sale_date: v('sale_date') || null, shares,
      buy_installments: !!form.elements.buy_inst?.checked, sell_installments: !!form.elements.sell_inst?.checked,
    },
  };
}

function carPayBlock(d, kind) {
  const isBuy = kind === 'purchase';
  const p = d.p;
  const c = d.c;
  const inst = isBuy ? p.buyInst : p.sellInst;
  if (!isBuy && !c.sold && !inst) return '';
  const total = isBuy ? c.purchase : c.sale;
  const paid = isBuy ? p.buyPaid : p.sellReceived;
  const due = isBuy ? p.buyDue : p.sellDue;
  const title = isBuy ? 'Khareed ki payments (jo aap ne di)' : 'Sale ki payments (jo aap ko mili)';
  const word = isBuy ? 'Paid' : 'Received';
  const dueWord = isBuy ? 'Baqi dena' : 'Baqi lena';
  const list = [...p.mine.filter((x) => x.kind === kind)].sort((a, b) => String(a.pay_date).localeCompare(String(b.pay_date)));
  let body;
  if (!inst) {
    body = `<div class="hint">${isBuy ? 'Poori khareed ki payment ho chuki maani gayi hai.' : 'Poori sale ki payment mil chuki maani gayi hai.'}</div>
      ${canEdit() ? `<div style="margin-top:8px"><button class="btn sm" data-act="cpay-mode" data-id="${d.id}" data-kind="${kind}" data-on="1">Qiston mein karein</button></div>` : ''}`;
  } else {
    const rows = list.map((x) => `<tr><td style="white-space:nowrap">${fmtDate(x.pay_date)}</td><td class="num" style="font-weight:700">${fmt(x.amount)}</td><td class="desc">${esc(x.note || '')}</td>
      <td class="act">${canEdit() ? `<button class="btn sm icon" data-act="cpay-edit" data-id="${x.id}" aria-label="Edit">${ico('edit')}</button> <button class="btn sm icon danger" data-act="cpay-del" data-id="${x.id}" aria-label="Delete">${ico('trash')}</button>` : ''}</td></tr>`).join('');
    body = `<div style="margin-bottom:8px;font-weight:600">${isBuy ? 'Total' : 'Sale'} ${fmt(total)} · ${word} ${fmt(paid)} · <span style="color:${due > 0.5 ? 'var(--out)' : 'var(--in)'}">${dueWord} ${fmt(Math.max(0, due))}</span>${due < -0.5 ? ` <span class="hint">(${fmt(-due)} zyada)</span>` : ''}</div>
      ${list.length ? `<div class="tbl-wrap"><table class="tbl"><thead><tr><th>Date</th><th class="num">Amount</th><th>Note</th><th></th></tr></thead><tbody>${rows}</tbody></table></div>` : '<div class="hint">Abhi koi payment nahi likhi.</div>'}
      ${canEdit() ? `<div style="margin-top:8px;display:flex;gap:8px;flex-wrap:wrap"><button class="btn sm" data-act="cpay-add" data-car="${d.id}" data-kind="${kind}">${ico('plus')} Payment likhein</button><button class="btn sm" data-act="cpay-mode" data-id="${d.id}" data-kind="${kind}" data-on="0">Qiston band karein</button></div>` : ''}`;
  }
  return `<div class="hint" style="margin:16px 0 6px;font-weight:600;text-transform:uppercase">${title}</div>${body}`;
}

function carView(id) {
  const d = carRows().find((x) => x.id === id);
  if (!d) return;
  const c = d.c;
  const exp = d.expenses.map((e) => [esc(e.category + (e.description ? ` – ${e.description}` : '')), fmt(e.amount)]);
  modal(`${modalHead(d.vehicle_name + (d.vehicle_number ? ` · ${d.vehicle_number}` : ''))}
    <div class="modal-b">
      ${kv([
        ['Purchase date', fmtDate(d.deal_date)],
        ['Purchased amount', fmt(c.purchase)],
        ...exp,
        ['Other expenses total', fmt(c.expense)],
        ['Final amount of car', fmt(c.final), 'total'],
        ['Sale amount', c.sold ? fmt(c.sale) : 'Not sold yet'],
        ['Sale date', d.sale_date ? fmtDate(d.sale_date) : '–'],
        ['Profit', c.sold ? fmt(c.profit) : '–', c.sold ? signCls(c.profit) : ''],
        ...(c.sold ? [] : [['Stock mein', `${d.days} din`]]),
      ])}
      ${c.shares.length ? `<div class="hint" style="margin:14px 0 4px;font-weight:600">PROFIT SHARE</div>${kv(c.shares.map((s) => [`${esc(s.person)} (${s.percent}%)`, c.sold ? L.fmt0(s.amount) : '–']))}` : ''}
      ${carPayBlock(d, 'purchase')}
      ${carPayBlock(d, 'sale')}
    </div>
    <div class="modal-f"><button class="btn" data-act="close-modal">Close</button>${canEdit() ? `<button class="btn primary" data-act="car-edit" data-id="${d.id}">Edit</button>` : ''}</div>`, true);
}

function cpayModal({ carId, kind, id }) {
  const x = id ? [...S.carPay].find((v) => v.id === id) : null;
  const car = carRows().find((r) => r.id === (x ? x.car_id : carId));
  if (!car) return;
  const k = x ? x.kind : kind;
  const isBuy = k === 'purchase';
  const due = isBuy ? car.p.buyDue : car.p.sellDue;
  modal(`<form data-form="carpay" data-id="${esc(id || '')}" data-car="${car.id}" data-kind="${k}" novalidate autocomplete="off">
    ${modalHead(`${isBuy ? 'Khareed ki payment' : 'Sale ki payment'} · ${car.vehicle_name}`)}
    <div class="modal-b">
      <div id="f-err"></div>
      <div class="row2">
        <div class="field"><label for="cp-date">Date <span class="req">*</span></label><input class="input" id="cp-date" name="date" type="date" value="${x ? esc(x.pay_date) : L.todayStr()}"></div>
        <div class="field"><label for="cp-amt">Amount (${CFG.cur}) <span class="req">*</span></label><input class="input" id="cp-amt" name="amount" inputmode="decimal" value="${x ? esc(String(x.amount)) : ''}" placeholder="e.g. 500000"></div>
      </div>
      <div class="field"><label for="cp-note">Note</label><input class="input" id="cp-note" name="note" value="${esc(x?.note || '')}" placeholder="e.g. advance / 2 mahine baad"></div>
      <span class="hint">${isBuy ? 'Baqi dena' : 'Baqi lena'} abhi: <b>${fmt(Math.max(0, due))}</b></span>
    </div>
    <div class="modal-f"><button type="button" class="btn" data-act="close-modal">Cancel</button><button class="btn primary" type="submit">Save</button></div>
  </form>`);
}

async function saveEntry(form, kind) {
  const isInv = kind === 'inv';
  const fd = new FormData(form);
  const id = form.dataset.id;
  const name = String(fd.get('pname') || '').trim();
  if (!name) return showErr('f-err', 'Enter the partner name.');
  const date = String(fd.get('date') || '');
  if (!date) return showErr('f-err', 'Choose the date.');
  const amount = L.parseAmount(fd.get('amount'));
  if (!(amount > 0)) return showErr('f-err', 'Enter a valid amount greater than 0.');
  const note = String(fd.get('note') || '').trim();
  const table = isInv ? 'partner_invest_log' : 'partner_profit_paid';
  const payload = { partner_name: name, amount, note: note || null, [isInv ? 'entry_date' : 'pay_date']: date };
  const btn = form.querySelector('button[type=submit]');
  btn.disabled = true;
  const q = id ? sb.from(table).update(payload).eq('id', id).select().single() : sb.from(table).insert(payload).select().single();
  const { data, error } = await q;
  if (error) {
    btn.disabled = false;
    return showErr('f-err', error.message);
  }
  const key = isInv ? 'invHist' : 'payments';
  S[key] = id ? S[key].map((v) => (v.id === id ? data : v)) : [...S[key], data];
  logAct(id ? 'edit' : 'add', isInv ? 'Investment' : 'Profit payment', `${data.partner_name} · ${fmt(data.amount)}`);
  closeModal();
  renderApp();
  toast(isInv ? (id ? 'Investment updated' : 'Investment saved') : (id ? 'Payment updated' : 'Profit payment saved'));
}

function carsAOA() {
  const head = ['S No', 'Date', 'Vehicle Name', 'Vehicle Number', 'Purchased Amount PKR', 'Other Expense', 'Expense Details', 'Final Amount of Car', 'Sale Amount', 'Profit', 'Share Person / Shared Amount'];
  return [head, ...carRows().map((r) => [
    r.sr, r.deal_date, r.vehicle_name, r.vehicle_number || '', r.c.purchase, r.c.expense,
    r.expenses.map((e) => `${e.category}: ${fmt(e.amount)}${e.description ? ` (${e.description})` : ''}`).join('; '),
    r.c.final, r.c.sold ? r.c.sale : '', r.c.sold ? r.c.profit : '',
    r.c.shares.map((s) => `${s.person} (${s.percent}%): ${r.c.sold ? L.fmt0(s.amount) : '-'}`).join('; '),
  ])];
}

function investAOA() {
  const ps = bizStats();
  const rows = ps.partners.map((p) => [p.name, p.invested, p.used, p.saved]);
  if (Math.abs(ps.unassigned) > 0.5) rows.push(['Not assigned to a partner', '', ps.unassigned, -ps.unassigned]);
  return [['Partner', 'Total Investment (PKR)', 'Used (in unsold cars)', 'Saved (Cash in hand)'], ...rows, [], ['Total', ps.total.invested, ps.total.used, ps.total.saved]];
}

const entriesAOA = (list, dKey) => [['Date', 'Partner', 'Amount (PKR)', 'Note'], ...[...list].sort((a, b) => String(a[dKey]).localeCompare(String(b[dKey]))).map((x) => [x[dKey], x.partner_name, num(x.amount), x.note || ''])];

function profitAOA() {
  const ps = bizStats();
  return [['Partner', 'Earned (PKR)', 'Paid (PKR)', 'Remaining (PKR)'], ...ps.partners.map((p) => [p.name, p.earned, p.paid, p.remaining]), [], ['Total', ps.total.earned, ps.total.paid, ps.total.remaining]];
}

function monthlyBizAOA() {
  return [['Month', 'Cars Bought', 'Purchase Amount', 'Cars Sold', 'Sale Amount', 'Profit', 'Investment Added', 'Profit Paid'],
    ...L.monthlyBiz(S.invHist, S.payments, S.cars).map((r) => [r.label, r.bought, r.boughtAmt, r.sold, r.saleAmt, r.profit, r.invested, r.paid])];
}

function carPaymentsAOA() {
  const name = (id) => { const d = S.cars.find((x) => x.id === id); return d ? carLabel(d) : ''; };
  return [['Date', 'Vehicle', 'Type', 'Amount (PKR)', 'Note'],
    ...[...S.carPay].sort((a, b) => String(a.pay_date).localeCompare(String(b.pay_date))).map((x) => [x.pay_date, name(x.car_id), x.kind === 'purchase' ? 'Khareed (paid)' : 'Sale (received)', num(x.amount), x.note || ''])];
}

const bizSheets = () => [
  { name: 'Partner Investment', rows: investAOA(), widths: [26, 22, 22, 22] },
  { name: 'Investment History', rows: entriesAOA(S.invHist, 'entry_date'), widths: [12, 22, 16, 36] },
  { name: 'Partner Profit', rows: profitAOA(), widths: [22, 16, 16, 18] },
  { name: 'Profit Payments', rows: entriesAOA(S.payments, 'pay_date'), widths: [12, 22, 16, 36] },
  { name: 'Car Payments', rows: carPaymentsAOA(), widths: [12, 28, 18, 16, 36] },
  { name: 'Monthly Business', rows: monthlyBizAOA(), widths: [12, 12, 18, 12, 16, 16, 18, 14] },
];

document.addEventListener('input', (e) => { if (e.target.closest && e.target.closest('form[data-form=carDeal]')) updateCarPreview(); });

Object.assign(ACTIONS, {
'car-add'() { carModal(); },
'car-edit'(el) { carModal(el.dataset.id); },
'car-view'(el) { carView(el.dataset.id); },
'car-add-exp'() { $('#exp-rows').insertAdjacentHTML('beforeend', carExpRow()); },
'car-add-share'() { $('#share-rows').insertAdjacentHTML('beforeend', carShareRow()); },
'row-del'(el) { el.closest('.xrow').remove(); updateCarPreview(); },
'car-del'(el) {
    const d = S.cars.find((x) => x.id === el.dataset.id);
    confirmModal('Delete vehicle?', `${esc(d.vehicle_name)}${d.vehicle_number ? ' · ' + esc(d.vehicle_number) : ''} · ${esc(fmtDate(d.deal_date))}<br><span class="muted">It goes to the Recycle bin – you can restore it from there.</span>`, 'confirm-del-car', `data-id="${d.id}"`);
  },
async 'confirm-del-car'(el) {
    const d = S.cars.find((x) => x.id === el.dataset.id);
    const { error } = await sb.from('car_deals').update({ deleted_at: new Date().toISOString() }).eq('id', el.dataset.id);
    if (error) return toast(error.message, 'error');
    logAct('delete', 'Vehicle', d ? carLabel(d) : '');
    await loadBiz();
    closeModal();
    renderApp();
    toast('Vehicle moved to Recycle bin');
  },
'inv-add'(el) { invModal(null, el.dataset.name || ''); },
'inv-edit'(el) { invModal(el.dataset.id); },
'inv-del'(el) {
    const x = S.invHist.find((v) => v.id === el.dataset.id);
    if (!x) return;
    confirmModal('Delete investment?', `${esc(x.partner_name)} · ${fmtDate(x.entry_date)} · ${fmtc(x.amount)}<br><span class="muted">It goes to the Recycle bin – you can restore it from there.</span>`, 'confirm-del-inv', `data-id="${x.id}"`);
  },
async 'confirm-del-inv'(el) {
    const x = S.invHist.find((v) => v.id === el.dataset.id);
    const { error } = await sb.from('partner_invest_log').update({ deleted_at: new Date().toISOString() }).eq('id', el.dataset.id);
    if (error) return toast(error.message, 'error');
    if (x) logAct('delete', 'Investment', `${x.partner_name} · ${fmt(x.amount)}`);
    await loadBiz();
    closeModal();
    renderApp();
    toast('Moved to Recycle bin');
  },
'pay-add'(el) { payModal(null, el.dataset.name || ''); },
'pay-edit'(el) { payModal(el.dataset.id); },
'pay-del'(el) {
    const x = S.payments.find((v) => v.id === el.dataset.id);
    if (!x) return;
    confirmModal('Delete profit payment?', `${esc(x.partner_name)} · ${fmtDate(x.pay_date)} · ${fmtc(x.amount)}<br><span class="muted">It goes to the Recycle bin – you can restore it from there.</span>`, 'confirm-del-pay', `data-id="${x.id}"`);
  },
async 'confirm-del-pay'(el) {
    const x = S.payments.find((v) => v.id === el.dataset.id);
    const { error } = await sb.from('partner_profit_paid').update({ deleted_at: new Date().toISOString() }).eq('id', el.dataset.id);
    if (error) return toast(error.message, 'error');
    if (x) logAct('delete', 'Profit payment', `${x.partner_name} · ${fmt(x.amount)}`);
    await loadBiz();
    closeModal();
    renderApp();
    toast('Moved to Recycle bin');
  },
'cpay-add'(el) { cpayModal({ carId: el.dataset.car, kind: el.dataset.kind }); },
'cpay-edit'(el) { cpayModal({ id: el.dataset.id }); },
async 'cpay-del'(el) {
    const x = S.carPay.find((v) => v.id === el.dataset.id);
    if (!x) return;
    const { error } = await sb.from('car_payments').update({ deleted_at: new Date().toISOString() }).eq('id', x.id);
    if (error) return toast(error.message, 'error');
    const car = S.cars.find((c) => c.id === x.car_id);
    logAct('delete', 'Car payment', `${car ? carLabel(car) : ''} · ${x.kind === 'purchase' ? 'khareed' : 'sale'} · ${fmt(x.amount)}`);
    await loadBiz();
    closeModal();
    renderApp();
    toast('Payment moved to Recycle bin');
    carView(x.car_id);
  },
async 'cpay-mode'(el) {
    const on = el.dataset.on === '1';
    const field = el.dataset.kind === 'purchase' ? 'buy_installments' : 'sell_installments';
    const { data, error } = await sb.from('car_deals').update({ [field]: on }).eq('id', el.dataset.id).select().single();
    if (error) return toast(error.message, 'error');
    S.cars = S.cars.map((c) => (c.id === data.id ? data : c));
    logAct('edit', 'Vehicle', `${carLabel(data)} · ${el.dataset.kind === 'purchase' ? 'khareed' : 'sale'} payment ${on ? 'qiston mein' : 'poori'}`);
    closeModal();
    renderApp();
    carView(data.id);
  },
'partner-stmt'(el) {
    const text = partnerStatement(el.dataset.name);
    modal(`${modalHead('Partner statement')}<div class="modal-b"><div class="cred" id="cred" style="white-space:pre-wrap">${esc(text)}</div>
      <p class="hint">Copy karke seedha WhatsApp mein paste karein.</p></div>
      <div class="modal-f"><button class="btn" data-act="close-modal">Close</button><button class="btn primary" data-act="copy-cred">Copy</button></div>`);
  },
});

Object.assign(FORMS, {
async carDeal(form) {
    const r = readCarForm(form);
    if (r.error) return showErr('f-err', r.error);
    const id = form.dataset.id;
    const btn = form.querySelector('button[type=submit]');
    btn.disabled = true;
    const q = id
      ? sb.from('car_deals').update(r.payload).eq('id', id).select().single()
      : sb.from('car_deals').insert(r.payload).select().single();
    const { data, error } = await q;
    if (error) {
      btn.disabled = false;
      return showErr('f-err', error.message);
    }
    S.cars = id ? S.cars.map((c) => (c.id === id ? data : c)) : [...S.cars, data];
    logAct(id ? 'edit' : 'add', 'Vehicle', `${carLabel(data)} · purchase ${fmt(data.purchase_amount)}`);
    closeModal();
    renderApp();
    toast(id ? 'Vehicle updated' : 'Vehicle saved');
    if (!id && (data.buy_installments || data.sell_installments)) carView(data.id);
  },
async carpay(form) {
    const fd = new FormData(form);
    const id = form.dataset.id;
    const carId = form.dataset.car;
    const date = String(fd.get('date') || '');
    if (!date) return showErr('f-err', 'Choose the date.');
    const amount = L.parseAmount(fd.get('amount'));
    if (!(amount > 0)) return showErr('f-err', 'Enter a valid amount greater than 0.');
    const note = String(fd.get('note') || '').trim();
    const payload = { car_id: carId, kind: form.dataset.kind, pay_date: date, amount, note: note || null };
    const btn = form.querySelector('button[type=submit]');
    btn.disabled = true;
    const { data, error } = id
      ? await sb.from('car_payments').update(payload).eq('id', id).select().single()
      : await sb.from('car_payments').insert(payload).select().single();
    if (error) { btn.disabled = false; return showErr('f-err', error.message); }
    S.carPay = id ? S.carPay.map((v) => (v.id === id ? data : v)) : [...S.carPay, data];
    const car = S.cars.find((x) => x.id === carId);
    logAct(id ? 'edit' : 'add', 'Car payment', `${car ? carLabel(car) : ''} · ${data.kind === 'purchase' ? 'khareed' : 'sale'} · ${fmt(data.amount)}`);
    closeModal();
    renderApp();
    toast(id ? 'Payment updated' : 'Payment saved');
    carView(carId);
  },
async invest(form) { return saveEntry(form, 'inv'); },
async payment(form) { return saveEntry(form, 'pay'); },
});
