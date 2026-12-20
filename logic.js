// Pure calculation helpers (no DOM, no network) so they can be tested in Node.

export const LOAN_KINDS = ['taken_loan', 'taken_loan_return', 'given_loan', 'given_loan_return'];
export const KIND_LABEL = {
  general: 'General',
  taken_loan: 'Returnable (loan taken)',
  taken_loan_return: 'Returnable (paid back)',
  given_loan: 'Receivable (loan given)',
  given_loan_return: 'Receivable (received back)',
};
// Hidden, automatic categories used by the Loan Received & Return page.
export const LOAN_CAT = {
  taken_loan: { name: 'RETURNABLE - LOAN TAKEN', direction: 'in', sort: 30 },
  taken_loan_return: { name: 'RETURNABLE - PAID BACK', direction: 'out', sort: 31 },
  given_loan: { name: 'RECEIVABLE - LOAN GIVEN', direction: 'out', sort: 32 },
  given_loan_return: { name: 'RECEIVABLE - RECEIVED BACK', direction: 'in', sort: 33 },
};
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const pad = (n) => String(n).padStart(2, '0');

export const num = (v) => {
  const n = Number(v);
  return Number.isFinite(n) ? n : 0;
};

export function esc(s) {
  return String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

export function fmt(n) {
  const v = Math.round(num(n) * 100) / 100;
  return v.toLocaleString('en-US', { minimumFractionDigits: Number.isInteger(v) ? 0 : 2, maximumFractionDigits: 2 });
}

// Whole-number display (used for partner profit shares: no digits after the point).
export function fmt0(n) {
  return Math.round(num(n)).toLocaleString('en-US', { maximumFractionDigits: 0 });
}

export function todayStr() {
  const d = new Date();
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function fmtDate(s) {
  if (!s) return '';
  const [y, m, d] = s.split('-').map(Number);
  return `${pad(d)} ${MON[m - 1]} ${y}`;
}

export function monthLabel(ym) {
  const [y, m] = ym.split('-').map(Number);
  return `${MON[m - 1]} ${y}`;
}

export function currentYM() {
  return todayStr().slice(0, 7);
}

export function addMonths(ym, delta) {
  const [y, m] = ym.split('-').map(Number);
  const d = new Date(y, m - 1 + delta, 1);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}`;
}

// Accepts "1500", "1,500", "170+100" (simple sums like the old Excel cells). Returns NaN if invalid.
export function parseAmount(str) {
  const s = String(str ?? '').replace(/,/g, '').replace(/\s+/g, '');
  if (!s || !/^[0-9.+]+$/.test(s)) return NaN;
  const parts = s.split('+');
  let total = 0;
  for (const p of parts) {
    if (p === '' || !/^\d*\.?\d+$|^\d+\.?$/.test(p)) return NaN;
    total += parseFloat(p);
  }
  return Math.round(total * 100) / 100;
}

export function sortTxns(list) {
  return [...list].sort((a, b) => {
    if (a.txn_date !== b.txn_date) return a.txn_date < b.txn_date ? -1 : 1;
    const ac = a.created_at || '';
    const bc = b.created_at || '';
    return ac < bc ? -1 : ac > bc ? 1 : 0;
  });
}

// Chronological rows with Sr No and running "Remaining" balance (starting from `opening`).
export function withBalance(txns, opening = 0) {
  let bal = num(opening);
  return sortTxns(txns).map((t, i) => {
    bal = Math.round((bal + num(t.credit) - num(t.debit)) * 100) / 100;
    return { ...t, sr: i + 1, balance: bal };
  });
}

export function totals(txns) {
  let credit = 0;
  let debit = 0;
  for (const t of txns) {
    credit += num(t.credit);
    debit += num(t.debit);
  }
  credit = Math.round(credit * 100) / 100;
  debit = Math.round(debit * 100) / 100;
  return { credit, debit, net: Math.round((credit - debit) * 100) / 100 };
}

export function monthRange(startYM, count) {
  const out = [];
  for (let i = 0; i < count; i++) {
    const key = addMonths(startYM, i);
    const [y, m] = key.split('-').map(Number);
    const last = new Date(y, m, 0).getDate();
    out.push({ key, label: monthLabel(key), start: `${key}-01`, end: `${key}-${pad(last)}` });
  }
  return out;
}

export function monthly(txns, startYM, count = 13) {
  const rows = monthRange(startYM, count).map((r) => ({ ...r, income: 0, expense: 0, net: 0 }));
  const idx = new Map(rows.map((r, i) => [r.key, i]));
  for (const t of txns) {
    const i = idx.get(String(t.txn_date).slice(0, 7));
    if (i === undefined) continue;
    rows[i].income += num(t.credit);
    rows[i].expense += num(t.debit);
  }
  for (const r of rows) {
    r.income = Math.round(r.income * 100) / 100;
    r.expense = Math.round(r.expense * 100) / 100;
    r.net = Math.round((r.income - r.expense) * 100) / 100;
  }
  return rows;
}

// Person-wise loan ledger. side = 'taken' (money I borrowed) or 'given' (money I lent).
// taken: principal = Credited on TAKEN LOAN, back = Debited on TAKEN LOAN RETURN  -> pending = I still owe
// given: principal = Debited on GIVEN LOAN,  back = Credited on GIVEN LOAN RETURN -> pending = still to receive
export function loanLedger(rows, side) {
  const loanKind = side === 'taken' ? 'taken_loan' : 'given_loan';
  const backKind = `${loanKind}_return`;
  const map = new Map();
  for (const t of sortTxns(rows)) {
    if (t.kind !== loanKind && t.kind !== backKind) continue;
    const name = String(t.party || '').trim() || '(no name)';
    const key = name.toLowerCase();
    if (!map.has(key)) map.set(key, { name, principal: 0, back: 0, pending: 0, entries: [], last: '' });
    const p = map.get(key);
    const isPrincipal = t.kind === loanKind;
    const amount = isPrincipal ? (side === 'taken' ? num(t.credit) : num(t.debit)) : side === 'taken' ? num(t.debit) : num(t.credit);
    if (isPrincipal) p.principal += amount;
    else p.back += amount;
    p.pending = Math.round((p.principal - p.back) * 100) / 100;
    p.entries.push({ ...t, isPrincipal, amount, remaining: p.pending });
    p.last = t.txn_date;
  }
  const people = [...map.values()].map((p) => ({
    ...p,
    principal: Math.round(p.principal * 100) / 100,
    back: Math.round(p.back * 100) / 100,
  }));
  people.sort((a, b) => b.pending - a.pending || a.name.localeCompare(b.name));
  const sum = (k) => Math.round(people.reduce((s, p) => s + p[k], 0) * 100) / 100;
  return { people, persons: people.length, principal: sum('principal'), back: sum('back'), pending: sum('pending') };
}

export function daysBetween(a, b) {
  const [y1, m1, d1] = a.split('-').map(Number);
  const [y2, m2, d2] = b.split('-').map(Number);
  return Math.round((Date.UTC(y2, m2 - 1, d2) - Date.UTC(y1, m1 - 1, d1)) / 86400000);
}

export function byCategory(rows, field = 'debit') {
  const m = new Map();
  for (const t of rows) {
    const v = num(t[field]);
    if (v > 0) m.set(t.cat, (m.get(t.cat) || 0) + v);
  }
  return [...m.entries()].map(([name, value]) => ({ name, value })).sort((a, b) => b.value - a.value);
}

/* ---------- Diamond Car Zone (from Book1.xlsx) ---------- */
export const CAR_EXPENSE_DEFAULTS = ['TRANSFER FEE', 'FUEL', 'COMMISSION (WHEN PURCHASED)', 'COMMISSION (WHEN SOLD)', 'REPAIR'];
const r2 = (n) => Math.round(n * 100) / 100;
const hasAmount = (v) => v !== null && v !== undefined && v !== '' && num(v) > 0;

// Final amount = purchase + other expenses. Profit = sale - final (only once sold).
// Partners share the profit in proportion to the amount each one put in.
export function carCalc(d) {
  const purchase = num(d.purchase_amount);
  const exps = Array.isArray(d.expenses) ? d.expenses : [];
  const expense = r2(exps.reduce((s, e) => s + num(e.amount), 0));
  const final = r2(purchase + expense);
  const sold = hasAmount(d.sale_amount);
  const sale = sold ? num(d.sale_amount) : 0;
  const profit = sold ? r2(sale - final) : 0;
  const people = (Array.isArray(d.shares) ? d.shares : []).filter((s) => String(s.person || '').trim());
  // Partners are entered with the amount they put in (stake); % = stake / total stake.
  // Older records may carry a plain percent instead; with neither, profit is split equally.
  const stakeTotal = people.reduce((x, s) => x + num(s.stake), 0);
  const usePct = !stakeTotal && people.some((s) => num(s.percent) > 0);
  const shares = people.map((s) => {
    const percent = stakeTotal ? r2((num(s.stake) / stakeTotal) * 100) : usePct ? num(s.percent) : r2(100 / people.length);
    const amount = !sold ? 0 : stakeTotal ? r2((profit * num(s.stake)) / stakeTotal) : r2((profit * percent) / 100);
    return { person: String(s.person).trim(), stake: num(s.stake), percent, amount };
  });
  return { purchase, expense, final, sold, sale, profit, shares };
}

/* ---------- Partner investment, profit paid, car report, monthly business ---------- */
export const pKey = (n) => String(n || '').trim().toLowerCase();

// Payments of one car (purchase side = money I give, sale side = money I get).
// A car without the "installments" switch counts as fully paid / fully received, so older records do not change.
export function carPaySummary(d, pays = [], c = carCalc(d)) {
  const mine = pays.filter((p) => p.car_id === d.id);
  const sum = (kind) => r2(mine.filter((p) => p.kind === kind).reduce((t, p) => t + num(p.amount), 0));
  const buyInst = !!d.buy_installments;
  const sellInst = !!d.sell_installments;
  const buyPaid = buyInst ? sum('purchase') : c.purchase;
  const sellReceived = c.sold ? (sellInst ? sum('sale') : c.sale) : sellInst ? sum('sale') : 0;
  return {
    buyInst, sellInst, mine,
    buyPaid, buyDue: r2(c.purchase - buyPaid),
    sellReceived, sellDue: c.sold ? r2(c.sale - sellReceived) : 0,
  };
}

// Days a car has been in stock (from the purchase date, or until the sale date once sold).
export function stockDays(d, today = todayStr()) {
  const from = new Date(String(d.deal_date).slice(0, 10) + 'T00:00:00');
  const to = new Date(String((hasAmount(d.sale_amount) && d.sale_date) || today).slice(0, 10) + 'T00:00:00');
  return Math.max(0, Math.round((to - from) / 86400000));
}

// Per partner: Total investment (history), Used (capital still out in cars), Saved (invested - used),
// Earned (profit share of sold cars, whole rupees), Paid (profit payments, whole rupees), Remaining (earned - paid).
// "Used" counts the money really paid for a car: with installments only what was paid so far.
// A sold car gives its capital back as the sale money comes in; profit is kept separate.
export function partnerStats(history = [], payments = [], cars = [], carPays = []) {
  const map = new Map();
  const get = (name) => {
    const k = pKey(name);
    if (!k) return null;
    if (!map.has(k)) map.set(k, { key: k, name: String(name).trim(), invested: 0, used: 0, earned: 0, paid: 0 });
    return map.get(k);
  };
  for (const h of history) { const p = get(h.partner_name); if (p) p.invested += num(h.amount); }
  for (const x of payments) { const p = get(x.partner_name); if (p) p.paid += num(x.amount); }
  let usedAll = 0;
  let assigned = 0;
  for (const d of cars) {
    const c = carCalc(d);
    const ps = carPaySummary(d, carPays, c);
    const paidOut = Math.max(0, ps.buyPaid + c.expense);
    let cap;
    if (c.sold) {
      for (const s of c.shares) { const p = get(s.person); if (p) p.earned += s.amount; }
      cap = ps.sellInst ? Math.min(paidOut, Math.max(0, c.sale - ps.sellReceived)) : 0;
    } else cap = paidOut;
    if (!(cap > 0)) continue;
    usedAll += cap;
    const stakeSum = c.shares.reduce((t, s) => t + num(s.stake), 0);
    for (const s of c.shares) {
      const p = get(s.person);
      if (!p) continue;
      const frac = stakeSum > 0 ? num(s.stake) / stakeSum : 1 / c.shares.length;
      p.used += cap * frac;
      assigned += cap * frac;
    }
  }
  const partners = [...map.values()].map((p) => {
    const earned = Math.round(p.earned);
    const paid = Math.round(p.paid);
    return { ...p, invested: r2(p.invested), used: Math.round(p.used), earned, paid, remaining: earned - paid };
  }).sort((a, b) => a.name.localeCompare(b.name));
  usedAll = Math.round(usedAll);
  // Whole-rupee rounding can leave a rupee or two over; fold that crumb into the biggest partner so totals add up exactly.
  let leftover = usedAll - partners.reduce((t, p) => t + p.used, 0);
  if (partners.length && Math.abs(leftover) <= partners.length) {
    const big = partners.reduce((m, p) => (p.used > m.used ? p : m), partners[0]);
    big.used += leftover;
    leftover = 0;
  }
  for (const p of partners) p.saved = r2(p.invested - p.used);
  const sum = (k) => r2(partners.reduce((t, p) => t + p[k], 0));
  const invested = sum('invested');
  return {
    partners,
    unassigned: leftover, // money out in cars that is not tied to any partner
    total: { invested, used: usedAll, saved: r2(invested - usedAll), earned: sum('earned'), paid: sum('paid'), remaining: sum('remaining') },
  };
}

// One row per sold car (Car-wise Profit Report).
export function carReport(cars = []) {
  const rows = [...cars]
    .map((d) => ({ d, c: carCalc(d) }))
    .filter((x) => x.c.sold)
    .sort((a, b) => String(a.d.sale_date || a.d.deal_date).localeCompare(String(b.d.sale_date || b.d.deal_date)));
  return rows.map((x, i) => ({ sr: i + 1, ...x.d, c: x.c, sold_on: x.d.sale_date || x.d.deal_date }));
}

// Monthly Business Report: only months that have some activity.
export function monthlyBiz(history = [], payments = [], cars = []) {
  const m = new Map();
  const row = (ym) => {
    if (!m.has(ym)) m.set(ym, { key: ym, label: monthLabel(ym), bought: 0, boughtAmt: 0, sold: 0, saleAmt: 0, profit: 0, invested: 0, paid: 0 });
    return m.get(ym);
  };
  for (const d of cars) {
    const c = carCalc(d);
    const b = row(String(d.deal_date).slice(0, 7));
    b.bought += 1; b.boughtAmt += c.purchase;
    if (c.sold) {
      const s = row(String(d.sale_date || d.deal_date).slice(0, 7));
      s.sold += 1; s.saleAmt += c.sale; s.profit += c.profit;
    }
  }
  for (const h of history) if (h.entry_date) row(String(h.entry_date).slice(0, 7)).invested += num(h.amount);
  for (const x of payments) if (x.pay_date) row(String(x.pay_date).slice(0, 7)).paid += num(x.amount);
  const rows = [...m.values()].sort((a, b) => (a.key < b.key ? 1 : -1));
  for (const r of rows) for (const k of ['boughtAmt', 'saleAmt', 'profit', 'invested', 'paid']) r[k] = r2(r[k]);
  return rows;
}

// Username -> login name (same rule the admin function uses).
export const slugify = (s) => String(s || '').trim().toLowerCase().replace(/\s+/g, '.').replace(/[^a-z0-9._-]/g, '').replace(/^[._-]+|[._-]+$/g, '');
