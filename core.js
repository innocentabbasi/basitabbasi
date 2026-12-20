/* core */
const { esc, num } = L;

let HIDE = false;

try { HIDE = localStorage.getItem('hk-hide') === '1'; } catch { /* ignore */ }

const MASK = '✱✱✱';

function fmt(n, force) {
  if (HIDE && !force) return MASK;
  const raw = num(n), v = Math.round(raw * 100) / 100, loc = CFG.numfmt === 'indian' ? 'en-IN' : 'en-US';
  if (CFG.dec === '0') return Math.round(raw).toLocaleString(loc, { maximumFractionDigits: 0 });
  const d = CFG.dec === '2' ? 2 : (Number.isInteger(v) ? 0 : 2);
  return v.toLocaleString(loc, { minimumFractionDigits: d, maximumFractionDigits: 2 });
}

const fmtc = (n, force) => (CFG.curpos === 'after' ? `${fmt(n, force)} ${CFG.cur}` : `${CFG.cur} ${fmt(n, force)}`);

function fmtDate(s) {
  if (!s) return '';
  if (CFG.datefmt === 'num' || CFG.datefmt === 'iso') {
    const [y, m, d] = String(s).slice(0, 10).split('-');
    return CFG.datefmt === 'iso' ? `${y}-${m}-${d}` : `${d}-${m}-${y}`;
  }
  return L.fmtDate(s);
}

const sb = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY, {
  auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: false },
});

const S = {
  user: null,
  profile: null,
  cats: [],
  txns: [],
  rows: [], // enriched transactions
  cars: [],
  invest: [], // old single-amount list (only used to detect data that still has to be moved)
  invHist: [], // partner investment history (date, amount, note)
  payments: [], // profit paid to partners (date, amount, note)
  carPay: [], // payments of cars (purchase / sale installments)
  bin: { cars: [], inv: [], pay: [], cpay: [] }, // recycle bin
  activity: null,
  activityErr: '',
  activityLoading: false,
  invErr: '',
  payErr: '',
  bizErr: '',
  install: null,
  route: 'summary',
  admin: { users: null, loading: false, error: '' },
  ui: { navOpen: false, showSettled: false, summaryStart: '', newest: true, pages: {}, f: {} },
  builders: {},
  pendingCharts: [],
  charts: {},
};

const store = {
  get(k) { try { return localStorage.getItem(k); } catch { return null; } },
  set(k, v) { try { localStorage.setItem(k, v); } catch { /* ignore */ } },
};

const $ = (s, el = document) => el.querySelector(s);

const ICONS = {
  grid: '<rect x="3" y="3" width="7" height="9" rx="1"/><rect x="14" y="3" width="7" height="5" rx="1"/><rect x="14" y="12" width="7" height="9" rx="1"/><rect x="3" y="16" width="7" height="5" rx="1"/>',
  ledger: '<path d="M5 3h14v18H5z"/><path d="M9 8h6M9 12h6M9 16h4"/>',
  bike: '<circle cx="5.5" cy="17" r="3.5"/><circle cx="18.5" cy="17" r="3.5"/><path d="M5.5 17l3.5-7h6l3.5 7M9 10L7.5 7H5M14 6h3"/>',
  car: '<path d="M3 15v-3l2-5h14l2 5v3zM3 15v3h3v-3M18 15v3h3v-3"/><circle cx="7.5" cy="12.5" r=".8"/><circle cx="16.5" cy="12.5" r=".8"/>',
  globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18"/>',
  users: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c0-3.6 2.9-6 6.5-6s6.5 2.4 6.5 6"/><circle cx="17.5" cy="9" r="2.5"/><path d="M17 14c2.8 0 4.5 2 4.5 5"/>',
  swap: '<path d="M7 7h13l-3-3M17 17H4l3 3"/>',
  tag: '<path d="M3 12V4h8l10 10-8 8z"/><circle cx="7.5" cy="8.5" r="1"/>',
  shield: '<path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z"/>',
  settings: '<path d="M4 7h10M18 7h2M4 17h2M10 17h10"/><circle cx="16" cy="7" r="2"/><circle cx="8" cy="17" r="2"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  download: '<path d="M12 4v11M7 11l5 5 5-5M4 20h16"/>',
  logout: '<path d="M9 4H5v16h4M16 8l4 4-4 4M20 12H9"/>',
  moon: '<path d="M20 14.5A8 8 0 1 1 9.5 4 6.5 6.5 0 0 0 20 14.5z"/>',
  edit: '<path d="M4 20h4L19 9l-4-4L4 16z"/>',
  trash: '<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/>',
  menu: '<path d="M4 6h16M4 12h16M4 18h16"/>',
  x: '<path d="M6 6l12 12M18 6L6 18"/>',
  key: '<circle cx="8" cy="15" r="4"/><path d="M11 12l9-9M16 7l3 3"/>',
  eye: '<path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
};

const ico = (n) => `<svg class="ico" viewBox="0 0 24 24" aria-hidden="true">${ICONS[n] || ''}</svg>`;

const ROUTES = [
  { id: 'summary', label: 'Summary', icon: 'grid', title: 'Financial Summary Dashboard' },
  { id: 'transactions', label: 'Exp & Inc', icon: 'ledger', title: 'Total Expenditure / Income' },
  { id: 'loans', label: 'Loan Received & Return', icon: 'swap', title: 'Loan Received & Return' },
  { id: 'cars', label: 'Diamond Car Zone', icon: 'car', title: 'Diamond Car Zone' },
  { id: 'categories', label: 'Categories', icon: 'tag', title: 'Categories' },
  { id: 'bin', label: 'Recycle bin', icon: 'trash', title: 'Recycle bin' },
  { id: 'activity', label: 'Activity', icon: 'ledger', title: 'Activity log', admin: true },
  { id: 'admin', label: 'Admin', icon: 'shield', title: 'Admin – Users', admin: true },
  { id: 'data', label: 'Data Manager', icon: 'ledger', title: 'Admin – Data Manager', admin: true },
  { id: 'site', label: 'Site Settings', icon: 'settings', title: 'Admin – Site Settings', admin: true },
  { id: 'settings', label: 'Settings', icon: 'settings', title: 'Settings' },
];

function toast(msg, type = '') {
  const el = document.createElement('div');
  el.className = `toast ${type}`;
  el.textContent = friendlyErr(msg);
  $('#toasts').appendChild(el);
  setTimeout(() => el.remove(), type === 'error' ? 6000 : 3200);
}

function modal(html, wide = false) {
  $('#modal-root').innerHTML = `<div class="backdrop" data-act="modal-bg"><div class="modal ${wide ? 'wide' : ''}" role="dialog" aria-modal="true">${html}</div></div>`;
  document.body.classList.add('noscroll');
  const first = $('#modal-root input:not([type=hidden]):not([disabled]), #modal-root select');
  if (first && !('ontouchstart' in window)) first.focus();
}

function closeModal() {
  $('#modal-root').innerHTML = '';
  document.body.classList.remove('noscroll');
}

function cssVar(n) {
  return getComputedStyle(document.documentElement).getPropertyValue(n).trim();
}

function applyTheme() {
  const t = (feat('theme') ? store.get('hk-theme') : null) || (CFG.theme !== 'auto' ? CFG.theme : null);
  if (t === 'light' || t === 'dark') document.documentElement.dataset.theme = t;
  else delete document.documentElement.dataset.theme;
}

function isDark() {
  const t = document.documentElement.dataset.theme;
  return t ? t === 'dark' : window.matchMedia('(prefers-color-scheme: dark)').matches;
}

function summaryStartYM() {
  if (S.ui.summaryStart) return S.ui.summaryStart;
  { const cur = L.currentYM(), [y, m] = cur.split('-').map(Number), p2 = (n) => String(n).padStart(2, '0'), f = Number(CFG.fy) || 1;
    if (CFG.summary_start === 'month') return cur;
    if (CFG.summary_start === 'year') return `${y}-01`;
    if (CFG.summary_start === 'fy') return `${m >= f ? y : y - 1}-${p2(f)}`; }
  const base = expIncRows();
  return base.length ? L.sortTxns(base)[0].txn_date.slice(0, 7) : L.currentYM();
}

const visibleCats = () => S.cats.filter((c) => !L.LOAN_KINDS.includes(c.kind));

const catMap = () => new Map(S.cats.map((c) => [c.id, c]));

function enrich() {
  const m = catMap();
  S.rows = S.txns.map((t) => {
    const c = m.get(t.category_id);
    return { ...t, credit: num(t.credit), debit: num(t.debit), cat: c ? c.name : '—', kind: c ? c.kind : 'general' };
  });
}

function expIncRows() {
  return S.rows.filter((r) => !L.LOAN_KINDS.includes(r.kind));
}

function kindRows(kinds) {
  return S.rows.filter((r) => kinds.includes(r.kind));
}

const isAdmin = () => S.profile && S.profile.role === 'admin' && S.profile.approved;

const isViewer = () => !!S.profile && S.profile.access === 'cars_view';

const canEdit = () => !isViewer();

const PERM_KEYS = ['add', 'edit', 'delete', 'export'];

const userPerms = () => (S.profile && S.profile.perms && typeof S.profile.perms === 'object' ? S.profile.perms : {});

const can = (k) => isAdmin() || userPerms()[k] !== false;

const permHidden = (id) => !isAdmin() && Array.isArray(userPerms().hide) && userPerms().hide.includes(id);

const PERM_ACTS = {
  add: /^(add-entry|car-add|loan-add|inv-add|pay-add|cpay-add|cat-add)$/,
  edit: /^(edit-txn|car-edit|person-edit|inv-edit|pay-edit|cpay-edit|cpay-mode|cat-edit|bin-restore)$/,
  delete: /^(del-txn|car-del|person-del|inv-del|pay-del|cpay-del|cat-del|bin-purge|confirm-del-|confirm-person-del|confirm-bin-purge)/,
  export: /^(export-all|export-page|backup|partner-stmt)$/,
};

const PERM_MSG = { add: 'Aap ko nayi entry add karne ki ijazat nahi hai.', edit: 'Aap ko entry edit karne ki ijazat nahi hai.', delete: 'Aap ko delete karne ki ijazat nahi hai.', export: 'Aap ko export / backup ki ijazat nahi hai.' };

const blockedPerm = (act) => (isAdmin() ? '' : PERM_KEYS.find((k) => !can(k) && PERM_ACTS[k].test(act)) || '');

function applyPerms() {
  const r = document.documentElement.classList;
  for (const k of PERM_KEYS) r.toggle(`np-${k}`, !!S.profile && !can(k));
}

const friendlyErr = (m) => (/row-level security|permission denied/i.test(String(m || '')) ? 'Aap ko is kaam ki ijazat nahi hai (admin ne band ki hui hai).' : m);

const KEEP = ['settings', 'admin', 'site'];

const visibleRoutes = () => (isViewer() ? ROUTES.filter((x) => x.id === 'cars')
  : orderedRoutes().filter((x) => (!x.admin || isAdmin()) && !(CFG.menu[x.id] && CFG.menu[x.id].hidden && !KEEP.includes(x.id)) && !(permHidden(x.id) && !KEEP.includes(x.id)) && (!ROUTE_FEAT[x.id] || feat(ROUTE_FEAT[x.id]))));

const rLabel = (x) => (CFG.menu[x.id] && CFG.menu[x.id].label) || x.label;

const LOGIN_DOMAIN = '@hisabkitab.app';

const loginName = (email) => { const e = String(email || ''); return e.endsWith(LOGIN_DOMAIN) ? e.slice(0, -LOGIN_DOMAIN.length) : e; };

const money = (n) => `${fmtc(n)}`;

function download(filename, blob) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500);
}

function saveSheets(filename, sheets) {
  if (!window.XLSX) {
    // CSV fallback (first sheet only)
    const [first] = sheets;
    const csv = first.rows.map((r) => r.map((c) => `"${String(c ?? '').replace(/"/g, '""')}"`).join(',')).join('\n');
    download(filename.replace(/\.xlsx$/, '.csv'), new Blob([csv], { type: 'text/csv' }));
    return;
  }
  const wb = window.XLSX.utils.book_new();
  for (const s of sheets) {
    const ws = window.XLSX.utils.aoa_to_sheet(s.rows);
    ws['!cols'] = (s.widths || []).map((w) => ({ wch: w }));
    window.XLSX.utils.book_append_sheet(wb, ws, s.name.slice(0, 31));
  }
  window.XLSX.writeFile(wb, filename);
}

async function fetchAllTxns() {
  const out = [];
  for (let from = 0; ; from += 1000) {
    const { data, error } = await sb.from('transactions').select('*')
      .order('txn_date', { ascending: true }).order('created_at', { ascending: true }).range(from, from + 999);
    if (error) throw error;
    out.push(...data);
    if (data.length < 1000) break;
  }
  return out;
}

async function loadBiz() {
  const all = (table, orderBy) => { let q = sb.from(table).select('*'); for (const o of orderBy) q = q.order(o, { ascending: true }); return q.limit(5000); };
  const live = (list) => list.filter((x) => !x.deleted_at);
  const gone = (list) => list.filter((x) => x.deleted_at);
  const c = await all('car_deals', ['deal_date', 'created_at']);
  S.bizErr = c.error ? (c.error.message || 'Tables not found') : '';
  S.cars = live(c.data || []);
  S.bin.cars = gone(c.data || []);
  const iv = await all('partner_invest_log', ['entry_date', 'created_at']);
  S.invErr = iv.error ? (iv.error.message || 'Investment history table not found') : '';
  S.invHist = live(iv.data || []);
  S.bin.inv = gone(iv.data || []);
  const pp = await all('partner_profit_paid', ['pay_date', 'created_at']);
  S.payErr = pp.error ? (pp.error.message || 'Profit payments table not found') : '';
  S.payments = live(pp.data || []);
  S.bin.pay = gone(pp.data || []);
  const cp = await all('car_payments', ['pay_date', 'created_at']);
  const cpAll = cp.error ? [] : (cp.data || []);
  const carIds = new Set(S.cars.map((x) => x.id));
  S.carPay = live(cpAll).filter((x) => carIds.has(x.car_id));
  S.bin.cpay = gone(cpAll);
  const old = await sb.from('partner_investments').select('*').limit(1000);
  S.invest = old.error ? [] : (old.data || []);
}

async function loadAll() {
  $('#app').innerHTML = '<div class="boot"><div class="spinner"></div></div>';
  try {
    const [p, c, t] = await Promise.all([
      sb.from('profiles').select('*').eq('id', S.user.id).maybeSingle(),
      sb.from('categories').select('*').order('sort').order('name'),
      fetchAllTxns(),
    ]);
    if (p.error) throw p.error;
    if (c.error) throw c.error;
    S.profile = p.data;
    S.cats = c.data || [];
    S.txns = t;
    enrich();
    await loadBiz();
    if (!S.ui.summaryStart) S.ui.summaryStart = store.get('hk-start') || '';
    routeFromHash();
    renderApp();
  } catch (e) {
    $('#app').innerHTML = `<div class="boot"><div class="card" style="padding:28px;max-width:420px;text-align:center">
      <h2>Could not load your data</h2><p class="muted">${esc(e.message || e)}</p>
      <button class="btn primary" data-act="retry">Try again</button> <button class="btn" data-act="logout">Sign out</button></div></div>`;
  }
}

function renderLogin(msg = '') {
  S.user = null;
  $('#app').innerHTML = `
  <div class="login">
    <div class="login-art">
      <div class="brand">${brandMark()}<span>${esc(CFG.name)}<small>${esc(CFG.tag)}</small></span></div>
      <div>
        <h2>${esc(CFG.login_title)}</h2>
        <p>${esc(CFG.login_text)}</p>
      </div>
      <ul><li>Private data – only you can see your entries</li><li>Automatic loan (receivable / returnable) and car reports</li><li>Works on phone and computer</li></ul>
    </div>
    <div class="login-form">
      <form class="login-card" data-form="login" novalidate>
        <h1>Sign in</h1>
        <p class="muted" style="margin:0 0 22px">Use the username (or email) and password given by your admin.</p>
        ${msg ? `<div class="err">${esc(msg)}</div>` : '<div id="login-err"></div>'}
        <div class="field"><label for="l-email">Username or email</label><input class="input" id="l-email" name="email" type="text" autocapitalize="none" autocorrect="off" spellcheck="false" autocomplete="username" required></div>
        <div class="field"><label for="l-pass">Password</label><input class="input" id="l-pass" name="password" type="password" autocomplete="current-password" required></div>
        <button class="btn primary" style="width:100%;margin-top:6px" type="submit">Sign in</button>
        <p class="hint" style="margin-top:16px">Forgot your password? Ask the admin to reset it for you.</p>
      </form>
    </div>
  </div>`;
}

function renderBlocked() {
  $('#app').innerHTML = `<div class="boot"><div class="card" style="padding:28px;max-width:440px;text-align:center">
    <h2>Account not active</h2>
    <p class="muted">This account has not been activated (or was deactivated) by the admin. Please contact the admin.</p>
    <button class="btn primary" data-act="logout">Sign out</button></div></div>`;
}

function routeFromHash() {
  const routes = visibleRoutes();
  const myHome = !isAdmin() && userPerms().home;
  const id = (location.hash || '').replace(/^#\/?/, '') || (myHome && routes.some((x) => x.id === myHome) ? myHome : routes.some((x) => x.id === CFG.home) ? CFG.home : routes[0].id);
  const r = routes.find((x) => x.id === id);
  S.route = r ? r.id : routes[0].id;
}

function shell(content) {
  const r = ROUTES.find((x) => x.id === S.route);
  const nav = visibleRoutes()
    .map((x) => `<a href="#/${x.id}" class="${x.id === S.route ? 'active' : ''}" data-act="nav" title="${esc(rLabel(x))}">${routeIco(x)}<span>${esc(rLabel(x))}</span>${isAdmin() ? `<span class="codebtn" role="button" data-act="code-edit" data-page="${x.id}" title="Is page ka code">&lt;/&gt;</span>` : ''}</a>`).join('');
  const name = S.profile?.full_name || S.user?.email || '';
  const bn = CFG.bnav !== false, qr = visibleRoutes().slice(0, 3);
  const bnav = bn ? `<nav class="bnav" aria-label="Quick">${qr.map((x) => `<a href="#/${x.id}" class="${x.id === S.route ? 'active' : ''}" data-act="nav">${routeIco(x)}<span>${esc(rLabel(x))}</span></a>`).join('')}<button type="button" data-act="toggle-nav">${ico('menu')}<span>More</span></button></nav>` : '';
  return `
  <div class="shell ${S.ui.navOpen ? 'nav-open' : ''} ${bn ? 'has-bnav' : ''}">
    <aside class="side">
      <div class="brand">${brandMark()}<span>${esc(CFG.name)}<small>${esc(CFG.tag)}</small></span></div>
      <nav class="nav" aria-label="Main">
        <div class="nav-label">Reports</div>
        ${nav}
      </nav>
      <div class="side-foot"><b>${esc(name)}</b><span>${esc(loginName(S.user?.email))}</span></div>
    </aside>
    <div class="scrim" data-act="toggle-nav"></div>
    <div class="main">
      <header class="top">
        <button class="btn icon menu-btn" data-act="toggle-nav" aria-label="Menu">${ico('menu')}</button>
        <h1>${esc((CFG.menu[r.id] && CFG.menu[r.id].label) || r.title)}</h1>
        ${isStandalone() || !feat('install') ? '' : `<button class="btn" data-act="install-app" title="Install on your phone">${ico('download')}<span class="hide-sm">Install app</span></button>`}
        <button class="btn icon" data-act="hide-amt" title="Amounts chhupayein / dikhayein" aria-label="Hide amounts">${HIDE ? '🙈' : '👁'}</button>
        ${feat('theme') ? `<button class="btn icon" data-act="theme" title="Dark / light" aria-label="Toggle theme">${ico('moon')}</button>` : ''}
        <button class="btn" data-act="logout">${ico('logout')}<span class="hide-sm">Sign out</span></button>
      </header>
      <main id="view">${content}</main>
      ${bnav}
    </div>
  </div>`;
}

function renderApp() {
  if (!S.user) return renderLogin();
  if (!S.profile || !S.profile.approved) return renderBlocked();
  applyPerms();
  S.pendingCharts = [];
  S.builders = {};
  const views = {
    summary: summaryPage, transactions: transactionsPage,
    cars: carsPage, loans: loansPage, categories: categoriesPage, admin: adminPage, data: dmPage, site: sitePage, settings: settingsPage,
    bin: binPage, activity: activityPage,
  };
  const scrollY = window.scrollY;
  let body;
  try { body = views[S.route](); } catch (err) { console.error(err); body = codeErrBox(S.route, err); }
  $('#app').innerHTML = shell(body);
  drawCharts();
  if (S.route === 'admin' && S.admin.users === null && !S.admin.loading) loadAdmin();
  if (S.route === 'data' && DM.rows === null && !DM.loading) dmLoad();
  if (S.route === 'activity' && S.activity === null && !S.activityLoading) loadActivity();
  if (S.route === 'site' && S.siteHist === undefined) loadSiteHist();
  window.scrollTo(0, scrollY);
}

function queueChart(id, type, data, options = {}) {
  if (!feat('charts')) return;
  S.pendingCharts.push({ id, type, data, options });
}

function drawCharts() {
  for (const k of Object.keys(S.charts)) { try { S.charts[k].destroy(); } catch { /* ignore */ } }
  S.charts = {};
  if (!window.Chart) return;
  const text = cssVar('--muted');
  const grid = cssVar('--line');
  window.Chart.defaults.color = text;
  window.Chart.defaults.font.family = getComputedStyle(document.body).fontFamily;
  for (const c of S.pendingCharts) {
    const canvas = document.getElementById(c.id);
    if (!canvas) continue;
    const scales = c.type === 'doughnut' ? {} : {
      x: { grid: { display: false }, ticks: { color: text } },
      y: { beginAtZero: true, grid: { color: grid }, ticks: { color: text, callback: (v) => fmt(v) } },
    };
    S.charts[c.id] = new window.Chart(canvas.getContext('2d'), {
      type: c.type,
      data: c.data,
      options: {
        responsive: true, maintainAspectRatio: false, animation: { duration: document.documentElement.dataset.anim === 'off' ? 0 : 350 },
        plugins: {
          legend: { position: 'bottom', labels: { boxWidth: 12, color: text } },
          tooltip: { callbacks: { label: (ctx) => ` ${ctx.dataset.label ? ctx.dataset.label + ': ' : ''}${fmtc(ctx.parsed.y ?? ctx.parsed)}` } },
        },
        scales,
        ...c.options,
      },
    });
  }
}

function monthlyChartHTML(id, rows, labels = ['Credited (IN)', 'Debited (OUT)']) {
  queueChart(id, 'bar', {
    labels: rows.map((r) => r.label),
    datasets: [
      { label: labels[0], data: rows.map((r) => r.income), backgroundColor: cssVar('--in'), borderRadius: 5, maxBarThickness: 26 },
      { label: labels[1], data: rows.map((r) => r.expense), backgroundColor: cssVar('--out'), borderRadius: 5, maxBarThickness: 26 },
    ],
  });
  return `<div class="chart-box"><canvas id="${id}" role="img" aria-label="Monthly chart"></canvas></div>`;
}

const kv = (rows) => `<table class="kv">${rows.map(([k, v, cls]) => `<tr class="${cls === 'total' ? 'total' : ''}"><th>${k}</th><td class="num ${cls && cls !== 'total' ? cls : ''}">${v}</td></tr>`).join('')}</table>`;

const kpi = (label, value, sub = '', cls = '') => `<div class="card kpi"><div class="l">${esc(label)}</div><div class="v ${cls}">${value}</div>${sub ? `<div class="s">${sub}</div>` : ''}</div>`;

const emptyBox = (title, sub) => `<div class="empty"><b>${esc(title)}</b>${esc(sub)}</div>`;

function filterBar(key, { cat = false, type = true } = {}) {
  const f = S.ui.f[key] || {};
  const catOpts = visibleCats().sort((a, b) => a.sort - b.sort).map((c) => `<option value="${c.id}" ${f.cat === c.id ? 'selected' : ''}>${esc(c.name)}</option>`).join('');
  return `<div class="filters">
    <input class="input" style="flex:1 1 200px" type="search" placeholder="Search description, name, category…" value="${esc(f.q || '')}" data-f="${key}.q" aria-label="Search">
    ${cat ? `<select class="input" style="flex:0 1 220px" data-f="${key}.cat" aria-label="Category"><option value="">All categories</option>${catOpts}</select>` : ''}
    ${type ? `<select class="input" style="flex:0 1 150px" data-f="${key}.type" aria-label="Type"><option value="">In &amp; Out</option><option value="in" ${f.type === 'in' ? 'selected' : ''}>Credited (IN)</option><option value="out" ${f.type === 'out' ? 'selected' : ''}>Debited (OUT)</option></select>` : ''}
    <input class="input" style="flex:0 1 160px" type="month" value="${esc(f.month || '')}" data-f="${key}.month" aria-label="Month">
    <button class="btn" data-act="sort-toggle" data-key="${key}">${S.ui.newest ? 'Newest first' : 'Oldest first'}</button>
  </div>`;
}

function filterRows(rows, f = {}) {
  const q = (f.q || '').trim().toLowerCase();
  return rows.filter((t) =>
    (!f.cat || t.category_id === f.cat)
    && (!f.type || (f.type === 'in' ? t.credit > 0 : t.debit > 0))
    && (!f.month || t.txn_date.startsWith(f.month))
    && (!q || `${t.description || ''} ${t.party || ''} ${t.cat}`.toLowerCase().includes(q)));
}

function tableBlock(key, rows, o = {}) {
  const f = S.ui.f[key] || {};
  const list = filterRows(rows, f);
  const ordered = S.ui.newest ? [...list].reverse() : list;
  const size = 50;
  const pages = Math.max(1, Math.ceil(ordered.length / size));
  const page = Math.min(S.ui.pages[key] || 1, pages);
  S.ui.pages[key] = page;
  const slice = ordered.slice((page - 1) * size, page * size);
  const t = L.totals(list);
  const inL = o.inLabel || 'Credited (IN)';
  const outL = o.outLabel || 'Debited (OUT)';
  const showCat = o.showCat !== false;
  const cx = key === 'transactions' ? (CFG.tbl_cols_off || []) : [];
  const cSr = !cx.includes('sr'), cDate = !cx.includes('date'), cCat = showCat && !cx.includes('cat'), cBal = !!o.balance && !cx.includes('bal');
  const span = (cSr ? 1 : 0) + (cDate ? 1 : 0) + (cCat ? 1 : 0) + 1;
  if (!rows.length) return emptyBox('No entries yet', o.emptyMsg || 'Add your first entry with the button above.');
  if (!list.length) return emptyBox('Nothing matches', 'Try clearing the search or filters.');
  const body = slice.map((r) => `<tr class="${r.credit ? 'r-in' : r.debit ? 'r-out' : ''}">
      ${cSr ? `<td class="num muted">${r.sr}</td>` : ''}
      ${cDate ? `<td style="white-space:nowrap">${fmtDate(r.txn_date)}</td>` : ''}
      ${cCat ? `<td>${esc(r.cat)}</td>` : ''}
      <td class="desc">${r.party ? `<span class="badge party">${esc(r.party)}</span>` : ''}${esc(r.description || '')}</td>
      <td class="num ${r.credit ? 'in' : 'muted'}">${r.credit ? fmt(r.credit) : '–'}</td>
      <td class="num ${r.debit ? 'out' : 'muted'}">${r.debit ? fmt(r.debit) : '–'}</td>
      ${cBal ? `<td class="num" style="font-weight:600">${fmt(r.balance)}</td>` : ''}
      <td class="act"><button class="btn sm icon" data-act="edit-txn" data-id="${r.id}" aria-label="Edit">${ico('edit')}</button> <button class="btn sm icon danger" data-act="del-txn" data-id="${r.id}" aria-label="Delete">${ico('trash')}</button></td>
    </tr>`).join('');
  return `<div class="tbl-wrap"><table class="tbl">
    <thead><tr>${cSr ? '<th class="num">Sr No</th>' : ''}${cDate ? '<th>Date</th>' : ''}${cCat ? '<th>Category</th>' : ''}<th>Description</th><th class="num">${esc(inL)}</th><th class="num">${esc(outL)}</th>${cBal ? '<th class="num">Remaining</th>' : ''}<th></th></tr></thead>
    <tbody>${body}</tbody>
    <tfoot><tr><td colspan="${span}">Total (${list.length} ${list.length === 1 ? 'entry' : 'entries'})</td><td class="num in">${fmt(t.credit)}</td><td class="num out">${fmt(t.debit)}</td>${cBal ? `<td class="num">${fmt(t.net)}</td>` : ''}<td></td></tr></tfoot>
  </table></div>
  <div class="pager"><span>Page ${page} of ${pages}</span><span class="spacer"></span>
    <button class="btn sm" data-act="page" data-key="${key}" data-d="-1" ${page <= 1 ? 'disabled' : ''}>Previous</button>
    <button class="btn sm" data-act="page" data-key="${key}" data-d="1" ${page >= pages ? 'disabled' : ''}>Next</button></div>`;
}

function registerResults(key, builder) {
  S.builders[key] = builder;
  return `<div id="res-${key}">${builder()}</div>`;
}

function refreshResults(key) {
  const el = document.getElementById(`res-${key}`);
  if (el && S.builders[key]) el.innerHTML = S.builders[key]();
}

function isStandalone() {
  return window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true;
}

function installSteps() {
  return `<ol class="install-steps">
    <li><b>Android (Chrome):</b> tap “Install app”, or the ⋮ menu → “Install app” / “Add to Home screen”.</li>
    <li><b>iPhone (Safari):</b> tap the Share button → “Add to Home Screen”.</li>
    <li>Open the site on its https:// link in the phone browser first. The app needs internet to load your data.</li></ol>`;
}

function logAct(action, entity, summary) {
  sb.from('activity_log').insert({ actor_name: S.profile?.full_name || S.user?.email || '', action, entity, summary }).then(() => {}, () => {});
}

const carLabel = (d) => `${d.vehicle_name}${d.vehicle_number ? ` (${d.vehicle_number})` : ''}`;

const modalHead = (title) => `<div class="modal-h"><h2>${esc(title)}</h2><button type="button" class="btn icon" data-act="close-modal" aria-label="Close">${ico('x')}</button></div>`;

function confirmModal(title, text, act, attrs = '') {
  modal(`${modalHead(title)}<div class="modal-b"><p style="margin:0">${text}</p></div>
    <div class="modal-f"><button class="btn" data-act="close-modal">Cancel</button><button class="btn primary" style="background:var(--out);border-color:var(--out);color:#fff" data-act="${act}" ${attrs}>Delete</button></div>`);
}

function showErr(id, msg) {
  const el = document.getElementById(id);
  if (el) el.innerHTML = msg ? `<div class="err">${esc(friendlyErr(msg))}</div>` : '';
}

const FORMS = {};

function ledgerAOA(rows, { balance = true, cat = true, inL = 'Credited (IN)', outL = 'Debited (OUT)' } = {}) {
  const head = ['Sr No', 'Date', ...(cat ? ['Category'] : []), 'Name', 'Description', inL, outL, ...(balance ? ['Remaining'] : [])];
  return [head, ...rows.map((r) => [r.sr, r.txn_date, ...(cat ? [r.cat] : []), r.party || '', r.description || '', r.credit || '', r.debit || '', ...(balance ? [r.balance] : [])])];
}

function exportAll() {
  const opening = num(S.profile.opening_balance);
  saveSheets(`Hisab-Kitab-${L.todayStr()}.xlsx`, [
    { name: 'Summary', rows: summaryAOA(), widths: [34, 18, 20, 14] },
    { name: 'Exp & Inc', rows: ledgerAOA(L.withBalance(expIncRows(), opening)), widths: [8, 12, 28, 18, 30, 16, 16, 14] },
    { name: 'Receivable', rows: loansAOA('given'), widths: [8, 20, 14, 24, 14, 24, 12, 12, 20] },
    { name: 'Returnable', rows: loansAOA('taken'), widths: [8, 20, 14, 24, 14, 24, 12, 12, 20] },
    { name: 'Diamond Car Zone', rows: carsAOA(), widths: [6, 12, 20, 16, 16, 18, 40, 16, 16, 16, 34] },
    ...bizSheets(),
  ]);
}

function exportPage(key) {
  if (key === 'transactions') {
    saveSheets(`Exp-and-Inc-${L.todayStr()}.xlsx`, [{ name: 'Exp & Inc', rows: ledgerAOA(L.withBalance(expIncRows(), num(S.profile.opening_balance))), widths: [8, 12, 28, 18, 30, 16, 16, 14] }]);
  } else if (key === 'loans') {
    saveSheets(`Loan-Received-and-Return-${L.todayStr()}.xlsx`, [
      { name: 'Receivable', rows: loansAOA('given'), widths: [8, 20, 14, 24, 14, 24, 12, 12, 20] },
      { name: 'Returnable', rows: loansAOA('taken'), widths: [8, 20, 14, 24, 14, 24, 12, 12, 20] },
    ]);
  } else if (key === 'cars') {
    saveSheets(`Diamond-Car-Zone-${L.todayStr()}.xlsx`, [
      { name: 'Diamond Car Zone', rows: carsAOA(), widths: [6, 12, 20, 16, 16, 18, 40, 16, 16, 16, 34] },
      ...bizSheets(),
    ]);
  }
}

const ACTIONS = {};

const CFG_DEF = { name: 'Hisab Kitab', tag: 'Money Tracker', cur: 'Rs', login_title: 'Your income, expenses & loans in one place.', login_text: 'Every rupee categorised, every month summarised, every loan tracked person by person.', brand: '', brand2: '', side: '', inc: '', exp: '', font: 'system', size: 100, radius: 14, side_w: 248, density: 'normal', shadow: true, theme: 'auto', menu: {}, order: [], css: '', feat: {}, numfmt: 'intl', curpos: 'before', dec: 'auto', datefmt: 'text', idle: 0, logo: '', login_img: '', login_bg: '', words: {}, home: '', summary_start: 'first', fy: 1, bnav: true, side_style: 'left', sum_order: ['totals', 'loans', 'monthly', 'chart_month', 'chart_cat'], sum_hide: [], sum_months: 13, btn_style: 'default', card_style: 'default', bg_pattern: 'none', tbl_cols_off: [], tbl_rows: 'none', tbl_sticky: false, tbl_sort: 'newest', anim_off: false };

const COLOR_DEF = { brand: '#0b6b5f', brand2: '#0f8a79', side: '#0b2a2e', inc: '#0b7a4f', exp: '#c8372d', dbrand: '#2bb5a1', dbrand2: '#4cc9b6', dside: '#08181b', login_bg: '#0b6b5f' };

const FONTS = { system: '', serif: 'Georgia, "Times New Roman", serif', classic: '"Trebuchet MS", Verdana, sans-serif', arial: 'Arial, Helvetica, sans-serif', mono: 'ui-monospace, Menlo, Consolas, monospace' };

const isHex = (h) => /^#[0-9a-f]{6}$/i.test(h);

function cfgMerge(o) { o = o || {}; return { ...CFG_DEF, ...o, menu: { ...(o.menu || {}) }, order: [...(o.order || [])], feat: { ...(o.feat || {}) }, words: { ...(o.words || {}) }, sum_order: [...(Array.isArray(o.sum_order) ? o.sum_order : CFG_DEF.sum_order)], sum_hide: [...(Array.isArray(o.sum_hide) ? o.sum_hide : [])], tbl_cols_off: [...(Array.isArray(o.tbl_cols_off) ? o.tbl_cols_off : [])] }; }

const SIDE_STYLES = ['left', 'right', 'slim', 'top'], BTN_STYLES = ['default', 'pill', 'outline', 'gradient'], CARD_STYLES = ['default', 'flat', 'bordered', 'raised', 'accent'], PATTERNS = ['none', 'dots', 'grid', 'lines', 'diagonal'], ROW_STYLES = ['none', 'zebra', 'inout'];

const SUM_SECTIONS = [['totals', 'Exp & Inc totals (card)'], ['loans', 'Receivable & Returnable (card)'], ['monthly', 'Monthly breakdown (table)'], ['chart_month', 'Income vs expense chart'], ['chart_cat', 'Where the money went (chart)']];

const TBL_COLS = [['sr', 'Sr No'], ['date', 'Date'], ['cat', 'Category'], ['bal', 'Remaining (balance)']];

const sumOrder = () => { const o = (CFG.sum_order || []).filter((k) => SUM_SECTIONS.some(([x]) => x === k)); for (const [k] of SUM_SECTIONS) if (!o.includes(k)) o.push(k); return o; };

const routeIco = (x) => { const m = CFG.menu[x.id] || {}; return m.emoji ? `<span class="ico emo" aria-hidden="true">${esc(m.emoji)}</span>` : ico(ICONS[m.icon] ? m.icon : x.icon); };

const isImg = (u) => /^data:image\/(png|jpeg|webp|gif|svg\+xml);base64,[A-Za-z0-9+/=]+$/.test(u || '');

const brandMark = () => (isImg(CFG.logo) ? `<span class="logo has-img"><img src="${CFG.logo}" alt="" style="width:100%;height:100%;object-fit:contain;border-radius:9px"></span>` : `<span class="logo">${ico('grid').replace('class="ico"', 'class="ico" style="stroke:#fff"')}</span>`);

const WORDS_ORIG = { car: 'Diamond Car Zone', recv: 'Receivable', ret: 'Returnable', inv: 'Investment' };

const PRESETS = {
  green: { name: 'Green (original)', l: {}, d: {} },
  blue: { name: 'Blue', l: { brand: '#1d4ed8', brand2: '#3b82f6', side: '#0f1f3d' }, d: { dbrand: '#60a5fa', dbrand2: '#93c5fd', dside: '#0a1426' } },
  purple: { name: 'Purple', l: { brand: '#6d28d9', brand2: '#8b5cf6', side: '#1e1038' }, d: { dbrand: '#a78bfa', dbrand2: '#c4b5fd', dside: '#150b28' } },
  gold: { name: 'Black-Gold', l: { brand: '#9a6b00', brand2: '#d4a017', side: '#111111' }, d: { dbrand: '#e0b341', dbrand2: '#f1cd6b', dside: '#0a0a0a' } },
};

const FEATS = [['loans', 'Loans (page + Summary loan card)'], ['cars', 'Diamond Car Zone (page, payments, partners)'], ['bin', 'Recycle bin'], ['activity', 'Activity log'], ['xlsx', 'Excel export buttons'], ['backup', 'Backup (Settings)'], ['install', 'Install app button'], ['theme', 'Dark / light button'], ['cats', 'Categories page'], ['charts', 'Summary charts']];

const feat = (k) => !(CFG.feat && CFG.feat[k] === false);

const ROUTE_FEAT = { loans: 'loans', cars: 'cars', bin: 'bin', activity: 'activity', categories: 'cats' };

let CFG = cfgMerge((() => { try { return JSON.parse(store.get('hk-cfg') || '{}'); } catch { return {}; } })());

S.ui.newest = CFG.tbl_sort !== 'oldest';

const hx = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) || 0);

const mixHex = (a, b, t) => { const x = hx(a), y = hx(b); return `#${x.map((v, i) => Math.round(v + (y[i] - v) * t).toString(16).padStart(2, '0')).join('')}`; };

const lum = (h) => { const [r, g, b] = hx(h); return (0.299 * r + 0.587 * g + 0.114 * b) / 255; };

function cfgCss(c) {
  const v = [];
  if (isHex(c.brand)) v.push(`--brand:${c.brand}`, `--brand-2:${isHex(c.brand2) ? c.brand2 : c.brand}`, `--brand-ink:${lum(c.brand) > 0.6 ? '#06201c' : '#ffffff'}`);
  else if (isHex(c.brand2)) v.push(`--brand-2:${c.brand2}`);
  if (isHex(c.side)) v.push(`--side:${c.side}`, `--side-active:${mixHex(c.side, '#ffffff', 0.1)}`);
  if (isHex(c.inc)) v.push(`--in:${c.inc}`, `--in-bg:color-mix(in srgb, ${c.inc} 14%, transparent)`);
  if (isHex(c.exp)) v.push(`--out:${c.exp}`, `--out-bg:color-mix(in srgb, ${c.exp} 14%, transparent)`);
  let s = v.length ? `:root:root:root{${v.join(';')}}` : '';
  const dv = [];
  if (isHex(c.dbrand)) dv.push(`--brand:${c.dbrand}`, `--brand-2:${isHex(c.dbrand2) ? c.dbrand2 : c.dbrand}`, `--brand-ink:${lum(c.dbrand) > 0.6 ? '#06201c' : '#ffffff'}`);
  else if (isHex(c.dbrand2)) dv.push(`--brand-2:${c.dbrand2}`);
  if (isHex(c.dside)) dv.push(`--side:${c.dside}`, `--side-active:${mixHex(c.dside, '#ffffff', 0.1)}`);
  if (dv.length) s += `:root:root:root[data-theme="dark"]{${dv.join(';')}}@media (prefers-color-scheme:dark){:root:root:root:not([data-theme="light"]){${dv.join(';')}}}`;
  if (isHex(c.login_bg)) s += `.login-art{background:${c.login_bg}}`;
  if (isImg(c.login_img)) s += `.login-art{background-image:url("${c.login_img}");background-size:cover;background-position:center}`;
  if (isImg(c.logo)) s += '.brand .logo.has-img{background:transparent}';
  if (FONTS[c.font]) s += `body,button,input,select,textarea{font-family:${FONTS[c.font]}}`;
  const r = Number(c.radius);
  if (Number.isFinite(r) && r !== 14) s += `.card{border-radius:${r}px}.modal{border-radius:${r + 2}px}.btn,.input,.seg,.err,.ok-box,.cred{border-radius:${Math.round(r * 0.7)}px}.btn.sm{border-radius:${Math.round(r * 0.55)}px}`;
  if (c.density === 'compact') s += '.tbl th,.tbl td{padding:6px 10px}';
  if (c.density === 'roomy') s += '.tbl th,.tbl td{padding:15px 16px}';
  if (!c.shadow) s += '.card{box-shadow:none}';
  if (c.feat && c.feat.charts === false) s += '.chart-box{display:none}';
  if (HIDE) s += '.chart-box{visibility:hidden}';
  if (Number(c.size) && Number(c.size) !== 100) s += `html{zoom:${Number(c.size) / 100}}`;
  if (Number(c.side_w) && Number(c.side_w) !== 248) s += `:root{--side-w:${Number(c.side_w)}px}`;
  return s + (c.css || '');
}

function applyCfg(c = CFG) {
  if (/[?&]safe\b/.test(location.search)) c = cfgMerge({}); // emergency: open the site with ?safe=1 to ignore all custom settings
  let el = document.getElementById('hk-cfg');
  if (!el) { el = document.createElement('style'); el.id = 'hk-cfg'; document.head.appendChild(el); }
  el.textContent = cfgCss(c);
  const m = document.querySelector('meta[name=theme-color]');
  if (m) m.content = isHex(c.brand) ? c.brand : COLOR_DEF.brand;
  document.title = `${c.name}${c.tag ? ` – ${c.tag}` : ''}`;
  const de = document.documentElement.dataset, pick = (v, list, d) => (list.includes(v) ? v : d);
  de.side = pick(c.side_style, SIDE_STYLES, 'left'); de.btn = pick(c.btn_style, BTN_STYLES, 'default'); de.card = pick(c.card_style, CARD_STYLES, 'default');
  de.pat = pick(c.bg_pattern, PATTERNS, 'none'); de.rows = pick(c.tbl_rows, ROW_STYLES, 'none'); de.sticky = c.tbl_sticky ? '1' : '0'; de.anim = c.anim_off ? 'off' : 'on';
}

async function loadCfg() {
  try {
    const { data } = await sb.from('app_settings').select('value').eq('key', 'site').maybeSingle();
    if (!data || !data.value) return;
    const n = cfgMerge(data.value), changed = JSON.stringify(n) !== JSON.stringify(CFG);
    CFG = n;
    if (!S.ui.sortSet) S.ui.newest = CFG.tbl_sort !== 'oldest';
    store.set('hk-cfg', JSON.stringify(data.value));
    applyCfg(CFG);
    applyTheme();
    if (changed) { if (S.user && S.profile) renderApp(); else if ($('.login')) renderLogin(); }
  } catch { /* settings table not available: keep defaults */ }
}

const orderedRoutes = (ids = CFG.order) => [...ROUTES].sort((a, b) => { const i = ids.indexOf(a.id), j = ids.indexOf(b.id); return (i < 0 ? 99 : i) - (j < 0 ? 99 : j) || ROUTES.indexOf(a) - ROUTES.indexOf(b); });

document.addEventListener('click', (e) => {
  const el = e.target.closest('[data-act]');
  if (!el) return;
  const act = el.dataset.act;
  if (act === 'modal-bg') {
    if (e.target === el) closeModal();
    return;
  }
  if (isViewer() && /^(car-add|car-edit|car-del|inv-|pay-|cpay-|bin-|confirm-|adm-|backup)/.test(act)) { toast('You have view-only access.', 'error'); return; }
  { const bp = blockedPerm(act); if (bp) { e.preventDefault(); toast(PERM_MSG[bp], 'error'); return; } }
  const fn = ACTIONS[act];
  if (fn) {
    if (el.tagName === 'BUTTON' && act !== 'nav') e.preventDefault();
    Promise.resolve(fn(el, e)).catch((err) => toast(err.message || String(err), 'error'));
  }
});

document.addEventListener('submit', (e) => {
  const form = e.target.closest('form[data-form]');
  if (!form) return;
  e.preventDefault();
  const h = FORMS[form.dataset.form];
  if (isViewer() && form.dataset.form !== 'login') { toast('You have view-only access.', 'error'); return; }
  if (h) Promise.resolve(h(form)).catch((err) => toast(err.message || String(err), 'error'));
});

function onFilter(e) {
  const el = e.target;
  if (el.id === 'f-cat') return syncEntry(true);
  if (el.dataset && el.dataset.set) {
    S.ui[el.dataset.set] = el.value;
    if (el.dataset.set === 'summaryStart') {
      if (!el.value) return;
      store.set('hk-start', el.value);
    }
    return renderApp();
  }
  if (el.dataset && el.dataset.f) {
    const [key, field] = el.dataset.f.split('.');
    S.ui.f[key] = { ...(S.ui.f[key] || {}), [field]: el.value };
    S.ui.pages[key] = 1;
    refreshResults(key);
  }
}

document.addEventListener('input', (e) => { if (e.target.dataset && e.target.dataset.f && e.target.tagName === 'INPUT' && e.target.type === 'search') onFilter(e); });

document.addEventListener('change', onFilter);

window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); S.install = e; });

window.addEventListener('appinstalled', () => { S.install = null; toast('App installed'); if (S.user && S.profile) renderApp(); });

if ('serviceWorker' in navigator) window.addEventListener('load', () => { navigator.serviceWorker.register('sw.js').catch(() => {}); });

document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && $('#modal-root').firstChild) closeModal();
});

window.addEventListener('hashchange', () => {
  if (!S.user || !S.profile) return;
  routeFromHash();
  S.ui.navOpen = false;
  renderApp();
  window.scrollTo(0, 0);
});

document.addEventListener('change', async (e) => {
  if (!e.target || e.target.id !== 'cfg-file') return;
  const f = e.target.files && e.target.files[0];
  if (!f) return;
  try {
    const o = JSON.parse(await f.text());
    if (!o || typeof o !== 'object' || Array.isArray(o)) throw new Error('bad');
    CFG = cfgMerge(o); applyCfg(CFG); applyTheme(); renderApp();
    toast('Settings file load ho gayi. Pakka karne ke liye Save dabayein.');
  } catch { toast('File sahi nahi hai.', 'error'); }
});

let lastAct = Date.now();

['mousemove', 'keydown', 'click', 'touchstart', 'scroll'].forEach((ev) => window.addEventListener(ev, () => { lastAct = Date.now(); }, { passive: true }));

setInterval(() => {
  const m = Number(CFG.idle) || 0;
  if (m > 0 && S.user && Date.now() - lastAct > m * 60000) {
    lastAct = Date.now();
    sb.auth.signOut().then(() => toast('Kaafi der kaam na hone ki wajah se auto logout ho gaye.'));
  }
}, 15000);

function applyWords() {
  const w = CFG.words || {}, pairs = Object.keys(WORDS_ORIG).filter((k) => w[k] && w[k] !== WORDS_ORIG[k]).map((k) => [WORDS_ORIG[k], w[k]]);
  if (!pairs.length) return;
  const tw = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  for (let n = tw.nextNode(); n; n = tw.nextNode()) {
    const tag = n.parentElement ? n.parentElement.tagName : '';
    if (/^(SCRIPT|STYLE|TEXTAREA)$/.test(tag)) continue;
    const o = n.nodeValue; let t = o;
    for (const [a, b] of pairs) {
      if (t.includes(a) && !t.includes(b)) t = t.split(a).join(b);
      const A = a.toUpperCase(), B = b.toUpperCase();
      if (t.includes(A) && !t.includes(B)) t = t.split(A).join(B);
    }
    if (t !== o) n.nodeValue = t;
  }
}

const wordsObs = new MutationObserver(() => {
  if (wordsObs.p) return;
  wordsObs.p = requestAnimationFrame(() => { wordsObs.p = 0; wordsObs.disconnect(); try { applyWords(); } finally { wordsObs.observe(document.body, { childList: true, subtree: true }); } });
});

wordsObs.observe(document.body, { childList: true, subtree: true });

Object.assign(ACTIONS, {
nav() { S.ui.navOpen = false; },
'toggle-nav'() { S.ui.navOpen = !S.ui.navOpen; renderApp(); },
theme() {
    store.set('hk-theme', isDark() ? 'light' : 'dark');
    applyTheme();
    renderApp();
  },
async logout() { await sb.auth.signOut(); },
retry() { loadAll(); },
'close-modal'() { closeModal(); },
'modal-bg'() { /* handled in click listener */ },
'sort-toggle'() { S.ui.newest = !S.ui.newest; S.ui.sortSet = true; renderApp(); },
page(el) {
    const k = el.dataset.key;
    S.ui.pages[k] = (S.ui.pages[k] || 1) + Number(el.dataset.d);
    refreshResults(k);
  },
'export-all'() { exportAll(); },
'export-page'(el) { exportPage(el.dataset.key); },
async 'install-app'() {
    if (S.install) {
      const ev = S.install;
      S.install = null;
      ev.prompt();
      try { await ev.userChoice; } catch { /* ignore */ }
      return;
    }
    modal(`${modalHead('Install Hisab Kitab on your phone')}<div class="modal-b">${installSteps()}</div><div class="modal-f"><button class="btn primary" data-act="close-modal">Got it</button></div>`);
  },
async 'confirm-dm-del'(el) {
    const q = sb.from(DM.t);
    const { error } = el.dataset.soft === '1' ? await q.update({ deleted_at: new Date().toISOString() }).eq('id', el.dataset.id) : await q.delete().eq('id', el.dataset.id);
    if (error) return toast(error.message, 'error');
    logAct('delete', DM.t, 'Admin panel');
    closeModal();
    toast('Done');
    await dmSync();
  },
async 'confirm-site-reset'() {
    const { error } = await sb.from('app_settings').delete().eq('key', 'site');
    if (error) return toast(error.message, 'error');
    CFG = cfgMerge({});
    store.set('hk-cfg', '{}');
    applyCfg(CFG); applyTheme(); closeModal(); renderApp();
    toast('Default design restored');
  },
'hide-amt'() { HIDE = !HIDE; try { localStorage.setItem('hk-hide', HIDE ? '1' : '0'); } catch { /* ignore */ } applyCfg(CFG); renderApp(); },
});

Object.assign(FORMS, {
async login(form) {
    const fd = new FormData(form);
    const btn = form.querySelector('button[type=submit]');
    btn.disabled = true;
    const raw = String(fd.get('email')).trim();
    const email = raw.includes('@') ? raw : `${L.slugify(raw)}${LOGIN_DOMAIN}`;
    const { data, error } = await sb.auth.signInWithPassword({ email, password: String(fd.get('password')) });
    if (error) {
      btn.disabled = false;
      const msg = /invalid/i.test(error.message) ? 'Wrong username or password.' : error.message;
      showErr('login-err', msg);
      return;
    }
    S.user = data.user;
    await loadAll();
  },
});
