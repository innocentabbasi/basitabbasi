/* data */
const DM_T = {
  transactions: { label: 'Transactions', order: 'txn_date', cols: [['txn_date', 'date'], ['category_id', 'cat'], ['party', 'text', 'n'], ['description', 'text', 'n'], ['credit', 'num'], ['debit', 'num']] },
  categories: { label: 'Categories', order: 'sort', asc: true, cols: [['name', 'text'], ['kind', 'sel:general|taken_loan|taken_loan_return|given_loan|given_loan_return'], ['direction', 'sel:in|out|any'], ['sort', 'num'], ['is_system', 'bool']] },
  car_deals: { label: 'Car deals', order: 'deal_date', soft: true, cols: [['deal_date', 'date'], ['vehicle_name', 'text'], ['vehicle_number', 'text', 'n'], ['purchase_amount', 'num'], ['sale_amount', 'num', 'n'], ['sale_date', 'date', 'n'], ['buy_installments', 'bool'], ['sell_installments', 'bool'], ['expenses', 'json'], ['shares', 'json']] },
  car_payments: { label: 'Car payments', order: 'pay_date', soft: true, cols: [['car_id', 'car'], ['kind', 'sel:purchase|sale'], ['pay_date', 'date'], ['amount', 'num'], ['note', 'text', 'n']] },
  partner_invest_log: { label: 'Investment log', order: 'entry_date', soft: true, cols: [['partner_name', 'text'], ['entry_date', 'date'], ['amount', 'num'], ['note', 'text', 'n']] },
  partner_profit_paid: { label: 'Profit paid', order: 'pay_date', soft: true, cols: [['partner_name', 'text'], ['pay_date', 'date'], ['amount', 'num'], ['note', 'text', 'n']] },
  partner_investments: { label: 'Partners (old)', order: 'created_at', cols: [['partner_name', 'text'], ['amount', 'num']] },
  partner_profit_payments: { label: 'Profit (old)', order: 'payment_date', cols: [['partner_name', 'text'], ['payment_date', 'date'], ['amount', 'num'], ['note', 'text', 'n']] },
  activity_log: { label: 'Activity log', order: 'created_at', ro: true, cols: [['actor_name', 'text', 'n'], ['action', 'text'], ['entity', 'text'], ['summary', 'text', 'n']] },
};

const DM = { t: 'transactions', rows: null, counts: {}, q: '', page: 0, del: false, loading: false, err: '' };

const dmCars = () => [...S.cars, ...S.bin.cars];

function dmText(ty, v) {
  if (v === null || v === undefined || v === '') return '';
  if (ty === 'bool') return v ? 'Yes' : 'No';
  if (ty === 'num') return fmt(v);
  if (ty === 'date') return fmtDate(String(v).slice(0, 10));
  if (ty === 'cat') return (catMap().get(v) || {}).name || v;
  if (ty === 'car') { const c = dmCars().find((x) => x.id === v); return c ? carLabel(c) : v; }
  if (ty === 'json') return `${Array.isArray(v) ? v.length : Object.keys(v).length} item(s)`;
  return String(v);
}

async function dmLoad() {
  DM.loading = true;
  const T = DM_T[DM.t], keys = Object.keys(DM_T);
  const [r, ...c] = await Promise.all([
    sb.from(DM.t).select('*').order(T.order, { ascending: !!T.asc }).limit(2000),
    ...keys.map((k) => sb.from(k).select('*', { count: 'exact', head: true })),
  ]);
  keys.forEach((k, i) => { DM.counts[k] = c[i].count ?? 0; });
  DM.rows = r.error ? [] : r.data;
  DM.err = r.error ? r.error.message : '';
  DM.loading = false;
  if (S.route === 'data') renderApp();
}

async function dmSync() {
  const [c, t] = await Promise.all([sb.from('categories').select('*').order('sort').order('name'), fetchAllTxns()]);
  if (!c.error) S.cats = c.data || [];
  S.txns = t;
  enrich();
  await loadBiz();
  await dmLoad();
}

function dmShown() {
  const T = DM_T[DM.t], q = DM.q.trim().toLowerCase();
  return (DM.rows || []).filter((r) => (DM.del || !r.deleted_at)
    && (!q || T.cols.map(([n, ty]) => dmText(ty, r[n])).join(' ').toLowerCase().includes(q)));
}

function dmRes() {
  const T = DM_T[DM.t], all = dmShown(), pages = Math.max(1, Math.ceil(all.length / 50));
  DM.page = Math.min(DM.page, pages - 1);
  const rows = all.slice(DM.page * 50, DM.page * 50 + 50);
  const head = T.cols.map(([n]) => `<th>${esc(n.replace(/_/g, ' '))}</th>`).join('');
  const body = rows.map((r) => `<tr class="${r.deleted_at ? 'muted' : ''}">${T.cols.map(([n, ty]) => {
    const s = dmText(ty, r[n]);
    return `<td>${s ? esc(s.length > 60 ? `${s.slice(0, 60)}…` : s) : '<span class="muted">—</span>'}</td>`;
  }).join('')}<td class="act">${r.deleted_at
    ? `<span class="badge out">Deleted</span> <button class="btn sm" data-act="dm-restore" data-id="${r.id}">Restore</button> `
    : (T.ro ? '' : `<button class="btn sm" data-act="dm-edit" data-id="${r.id}">Edit</button> `)}<button class="btn sm icon danger" data-act="dm-del" data-id="${r.id}" aria-label="Delete">${ico('trash')}</button></td></tr>`).join('');
  return `<table class="tbl"><thead><tr>${head}<th></th></tr></thead><tbody>${body || `<tr><td colspan="${T.cols.length + 1}" class="muted">No rows.</td></tr>`}</tbody></table>
    <div class="page-actions" style="padding:10px 14px;margin:0"><span class="hint">${all.length} rows</span><span class="spacer"></span>
    <button class="btn sm" data-act="dm-page" data-d="-1" ${DM.page <= 0 ? 'disabled' : ''}>Prev</button><span class="hint">${DM.page + 1} / ${pages}</span>
    <button class="btn sm" data-act="dm-page" data-d="1" ${DM.page >= pages - 1 ? 'disabled' : ''}>Next</button></div>`;
}

function dmPage() {
  if (DM.rows === null) return '<div class="boot" style="min-height:40vh"><div class="spinner"></div></div>';
  const T = DM_T[DM.t];
  const chips = Object.entries(DM_T).map(([k, v]) => `<button class="btn sm ${k === DM.t ? 'primary' : ''}" data-act="dm-table" data-t="${k}">${esc(v.label)} <b>${DM.counts[k] ?? ''}</b></button>`).join('');
  return `${DM.err ? `<div class="err">${esc(DM.err)}</div>` : ''}
  <p class="lead">Data Manager: har table ki entries yahan se dekhein, add, edit, delete ya restore karein. Badlav foran poori app (Summary, Cars, Loans) mein nazar aata hai. Users ko Admin page se manage karein.</p>
  <div class="page-actions">${chips}</div>
  <div class="page-actions"><input class="input" type="search" data-dm="q" placeholder="Search…" value="${esc(DM.q)}" style="max-width:260px">
    <label class="hint"><input type="checkbox" data-dm="del" ${DM.del ? 'checked' : ''}> Show deleted</label><span class="spacer"></span>
    ${T.ro ? '' : `<button class="btn primary" data-act="dm-add">${ico('plus')} Add row</button>`}</div>
  <section class="card"><div class="tbl-wrap" id="dm-res">${dmRes()}</div></section>`;
}

function dmField(n, ty, v) {
  const id = `dm-${n}`, name = n.replace(/_/g, ' '), lab = `<label for="${id}">${esc(name)}</label>`, val = v ?? '';
  if (ty === 'bool') return `<div class="field"><label><input type="checkbox" name="${n}" ${v ? 'checked' : ''}> ${esc(name)}</label></div>`;
  if (ty === 'json') return `<div class="field">${lab}<textarea class="input" id="${id}" name="${n}" rows="5" spellcheck="false">${esc(JSON.stringify(v ?? [], null, 1))}</textarea></div>`;
  let opts = null;
  if (ty === 'cat') opts = S.cats.map((c) => [c.id, c.name]);
  else if (ty === 'car') opts = dmCars().map((c) => [c.id, carLabel(c)]);
  else if (ty.startsWith('sel:')) opts = ty.slice(4).split('|').map((x) => [x, x]);
  if (opts) return `<div class="field">${lab}<select class="input" id="${id}" name="${n}">${opts.map(([k, t]) => `<option value="${esc(k)}" ${k === val ? 'selected' : ''}>${esc(t)}</option>`).join('')}</select></div>`;
  return `<div class="field">${lab}<input class="input" id="${id}" name="${n}" type="${ty === 'date' ? 'date' : 'text'}" ${ty === 'num' ? 'inputmode="decimal"' : ''} value="${esc(val)}"></div>`;
}

function dmModal(r) {
  const T = DM_T[DM.t];
  const row = r || Object.fromEntries(T.cols.map(([n, ty]) => [n, ty === 'date' ? L.todayStr() : null]));
  modal(`<form data-form="dmSave" data-t="${DM.t}" data-id="${r ? r.id : ''}" novalidate autocomplete="off">${modalHead(`${r ? 'Edit' : 'Add'} – ${T.label}`)}<div class="modal-b"><div id="dm-err"></div>${T.cols.map(([n, ty]) => dmField(n, ty, row[n])).join('')}</div>
    <div class="modal-f"><button type="button" class="btn" data-act="close-modal">Cancel</button><button class="btn primary" type="submit">Save</button></div></form>`, true);
}

FORMS.dmSave = async (form) => {
  const t = form.dataset.t, id = form.dataset.id, fd = new FormData(form), p = {};
  try {
    for (const [n, ty, nl] of DM_T[t].cols) {
      const raw = fd.get(n), s = String(raw ?? '').trim();
      if (ty === 'bool') p[n] = fd.has(n);
      else if (ty === 'json') p[n] = JSON.parse(s || '[]');
      else if (ty === 'num') {
        if (!s) p[n] = nl ? null : 0;
        else { const x = Number(s); if (!Number.isFinite(x)) throw new Error(`${n}: enter a number`); p[n] = x; }
      } else p[n] = s || (nl ? null : s);
    }
  } catch (e) { return showErr('dm-err', e.message); }
  const btn = form.querySelector('button[type=submit]');
  btn.disabled = true;
  const { error } = id ? await sb.from(t).update(p).eq('id', id) : await sb.from(t).insert(p);
  if (error) { btn.disabled = false; return showErr('dm-err', error.message); }
  logAct(id ? 'edit' : 'add', t, 'Admin panel');
  closeModal();
  toast('Saved');
  await dmSync();
};

document.addEventListener('input', (e) => { if (e.target.dataset && e.target.dataset.dm === 'q') { DM.q = e.target.value; DM.page = 0; $('#dm-res').innerHTML = dmRes(); } });

document.addEventListener('change', (e) => { if (e.target.dataset && e.target.dataset.dm === 'del') { DM.del = e.target.checked; DM.page = 0; $('#dm-res').innerHTML = dmRes(); } });

Object.assign(ACTIONS, {
'dm-table'(el) { DM.t = el.dataset.t; DM.rows = null; DM.q = ''; DM.page = 0; renderApp(); },
'dm-page'(el) { DM.page += Number(el.dataset.d); $('#dm-res').innerHTML = dmRes(); },
'dm-add'() { dmModal(null); },
'dm-edit'(el) { dmModal(DM.rows.find((r) => r.id === el.dataset.id)); },
'dm-del'(el) {
    const r = DM.rows.find((x) => x.id === el.dataset.id), soft = DM_T[DM.t].soft && !r.deleted_at;
    confirmModal(soft ? 'Move to recycle bin?' : 'Delete permanently?', soft ? 'You can restore it from here later.' : 'This cannot be undone.', 'confirm-dm-del', `data-id="${r.id}" data-soft="${soft ? 1 : 0}"`);
  },
async 'dm-restore'(el) {
    const { error } = await sb.from(DM.t).update({ deleted_at: null }).eq('id', el.dataset.id);
    if (error) return toast(error.message, 'error');
    logAct('restore', DM.t, 'Admin panel');
    toast('Restored');
    await dmSync();
  },
});
