/* loans */
const LOAN_SIDES = {
  given: { title: 'Receivable', sub: 'Money I will receive', who: 'Receive from', add: 'Add Receivable', pay: 'Money received', payShort: 'Received', empty: 'Nobody owes you money right now.', amt: 'Receivable Amount', cls: 'in', totalLbl: 'Total given', doneLbl: 'Received so far', doneWord: 'received' },
  taken: { title: 'Returnable', sub: 'Money I have to return', who: 'Return to', add: 'Add Returnable', pay: 'Money returned', payShort: 'Paid back', empty: 'You do not owe anyone right now.', amt: 'Returnable Amount', cls: 'out', totalLbl: 'Total taken', doneLbl: 'Paid back so far', doneWord: 'paid back' },
};

function loanPending(side) {
  const led = L.loanLedger(S.rows, side);
  const open = led.people.filter((p) => Math.abs(p.pending) > 0.004);
  return { led, open, persons: open.length, total: Math.round(open.reduce((s, p) => s + p.pending, 0) * 100) / 100 };
}

const loanKinds = (side) => (side === 'taken' ? ['taken_loan', 'taken_loan_return'] : ['given_loan', 'given_loan_return']);

const loanPct = (p) => (p.principal > 0 ? Math.max(0, Math.min(100, Math.round((p.back / p.principal) * 100))) : (p.back > 0 ? 100 : 0));

const loanKey = (n) => (String(n || '').trim() || '(no name)').toLowerCase();

const personIds = (side, name) => S.rows.filter((r) => loanKinds(side).includes(r.kind) && loanKey(r.party) === loanKey(name)).map((r) => r.id);

function loanSection(side) {
  const m = LOAN_SIDES[side];
  const { led, open } = loanPending(side);
  const list = S.ui.showSettled ? led.people : open;
  const r2 = (n) => Math.round(n * 100) / 100;
  const sum = (k) => r2(list.reduce((t, p) => t + p[k], 0));
  const body = list.map((p) => {
    const settled = Math.abs(p.pending) <= 0.004;
    const extra = p.pending < -0.004; // paid / received more than the loan itself (net the other way)
    const pc = loanPct(p);
    const nm = esc(p.name);
    const note = extra ? `${side === 'given' ? 'Received' : 'Paid'} more than ${side === 'given' ? 'given' : 'taken'}` : `${pc}% ${m.doneWord}`;
    return `<tr>
    <td><b>${nm}</b>${settled ? ' <span class="badge in">Settled</span>' : ''}
      ${extra ? '' : `<div class="pbar" title="${note}"><i style="width:${pc}%"></i></div>`}<div class="hint">${note}</div></td>
    <td class="num">${fmt(p.principal)}</td>
    <td class="num in">${fmt(p.back)}</td>
    <td class="num" style="font-weight:700">${fmt(p.pending)}</td>
    <td class="act"><button class="btn sm" data-act="loan-add" data-side="${side}" data-back="1" data-name="${nm}">${m.payShort}</button> <button class="btn sm" data-act="person" data-side="${side}" data-name="${nm}">${ico('eye')} Ledger</button> <button class="btn sm icon" data-act="person-edit" data-side="${side}" data-name="${nm}" aria-label="Edit name">${ico('edit')}</button> <button class="btn sm icon danger" data-act="person-del" data-side="${side}" data-name="${nm}" aria-label="Delete">${ico('trash')}</button></td></tr>`;
  }).join('');
  return `<section class="card">
    <div class="card-h"><div><h2>${m.title}</h2><div class="hint">${m.sub}</div></div></div>
    <div class="card-b" style="padding-bottom:0"><div class="page-actions" style="margin:0 0 12px">
      <button class="btn primary" data-act="loan-add" data-side="${side}" data-back="0">${ico('plus')} ${m.add}</button>
    </div></div>
    ${list.length ? `<div class="tbl-wrap"><table class="tbl">
      <thead><tr><th>Name</th><th class="num">${m.totalLbl.replace(' so far', '')}</th><th class="num">${m.doneLbl.replace(' so far', '')}</th><th class="num">Remaining</th><th></th></tr></thead>
      <tbody>${body}</tbody>
      <tfoot><tr><td>Total (${list.length} ${list.length === 1 ? 'person' : 'persons'})</td><td class="num">${fmt(sum('principal'))}</td><td class="num in">${fmt(sum('back'))}</td><td class="num ${m.cls}">${fmt(sum('pending'))}</td><td></td></tr></tfoot>
    </table></div>` : emptyBox(m.empty, `Use “${m.add}” to add one.`)}
  </section>`;
}

function loanKpi(side) {
  const m = LOAN_SIDES[side];
  const { led, persons, total } = loanPending(side);
  const sub = side === 'given'
    ? `${persons} ${persons === 1 ? 'person' : 'persons'} will pay you`
    : `You have to return to ${persons} ${persons === 1 ? 'person' : 'persons'}`;
  const cls = side === 'given' ? 'in' : (total > 0 ? 'out' : '');
  return `<div class="card kpi"><div class="l">${m.amt} (remaining)</div><div class="v ${cls}">${money(total)}</div><div class="s">${sub}</div>
    <div class="mini"><div><span>${m.totalLbl}</span><b>${money(led.principal)}</b></div><div><span>${m.doneLbl}</span><b class="in">${money(led.back)}</b></div></div></div>`;
}

function loansPage() {
  return `
  <p class="lead"><b>Receivable</b> = money you will receive from others. <b>Returnable</b> = money you have to return to others.</p>
  <div class="grid g2" style="margin-bottom:18px">
    ${loanKpi('given')}
    ${loanKpi('taken')}
  </div>
  <div class="page-actions">
    <button class="btn" data-act="toggle-settled">${S.ui.showSettled ? 'Hide settled names' : 'Show settled names'}</button>
    <span class="spacer"></span>
    ${feat('xlsx') ? `<button class="btn" data-act="export-page" data-key="loans">${ico('download')} Export Excel</button>` : ''}
  </div>
  <div class="grid" style="align-items:start">${loanSection('given')}${loanSection('taken')}</div>`;
}

function loanModal({ side, back = false, id, name = '' } = {}) {
  let t = null;
  if (id) {
    t = S.rows.find((r) => r.id === id);
    if (!t) return;
    side = t.kind.startsWith('taken') ? 'taken' : 'given';
    back = t.kind.endsWith('_return');
    name = t.party || '';
  }
  const m = LOAN_SIDES[side];
  const title = `${t ? 'Edit' : ''} ${back ? m.pay : m.add}`.trim();
  const names = [...new Set(L.loanLedger(S.rows, side).people.map((p) => p.name))];
  const who = back && !t && name ? L.loanLedger(S.rows, side).people.find((p) => p.name === name) : null;
  const remHint = who && who.pending > 0
    ? `<div class="hint" style="margin:-4px 0 12px">Total ${fmt(who.principal)} · already ${LOAN_SIDES[side].doneWord} ${fmt(who.back)} · <b>Remaining ${fmt(who.pending)}</b> · <button type="button" class="linkbtn" data-act="loan-fill" data-v="${who.pending}">Fill full remaining</button><br>You can enter a smaller amount for a part payment.</div>` : '';
  modal(`<form data-form="loan" data-id="${esc(id || '')}" data-side="${side}" data-back="${back ? 1 : 0}" novalidate autocomplete="off">
    ${modalHead(title)}
    <div class="modal-b">
      <div id="f-err"></div>
      <div class="row2">
        <div class="field"><label for="l-date">Date <span class="req">*</span></label><input class="input" id="l-date" name="date" type="date" required value="${t ? t.txn_date : L.todayStr()}"></div>
        <div class="field"><label for="l-amt">Amount (${CFG.cur}) <span class="req">*</span></label><input class="input" id="l-amt" name="amount" inputmode="decimal" placeholder="e.g. 5000 or 3000+2000" value="${t ? String(t.credit || t.debit) : ''}"></div>
      </div>
      <div class="field"><label for="l-name">${back ? (side === 'given' ? 'Received from' : 'Paid to') : m.who} <span class="req">*</span></label>
        <input class="input" id="l-name" name="party" list="loan-names" value="${esc(name)}" placeholder="Person name"><datalist id="loan-names">${names.map((n) => `<option value="${esc(n)}"></option>`).join('')}</datalist></div>
      ${remHint}
      <div class="field"><label for="l-desc">Description</label><input class="input" id="l-desc" name="desc" value="${esc(t?.description || '')}" placeholder="Optional note"></div>
    </div>
    <div class="modal-f"><button type="button" class="btn" data-act="close-modal">Cancel</button><button class="btn primary" type="submit">Save</button></div>
  </form>`);
}

async function ensureLoanCat(kind) {
  const found = S.cats.find((c) => c.kind === kind);
  if (found) return found;
  const d = L.LOAN_CAT[kind];
  const { data, error } = await sb.from('categories').insert({ user_id: S.user.id, name: d.name, kind, direction: d.direction, is_system: false, sort: d.sort }).select().single();
  if (error) throw error;
  S.cats = [...S.cats, data];
  return data;
}

function personModal(name, side) {
  const led = L.loanLedger(S.rows, side);
  const p = led.people.find((x) => x.name === name);
  if (!p) return;
  const m = LOAN_SIDES[side];
  const rows = p.entries.map((e, i) => `<tr><td class="num muted">${i + 1}</td><td style="white-space:nowrap">${fmtDate(e.txn_date)}</td>
    <td>${e.isPrincipal ? m.add.replace('Add ', '') : m.payShort}</td><td class="num ${e.credit ? 'in' : 'muted'}">${e.credit ? fmt(e.credit) : '–'}</td>
    <td class="num ${e.debit ? 'out' : 'muted'}">${e.debit ? fmt(e.debit) : '–'}</td><td class="desc">${esc(e.description || '')}</td>
    <td class="num" style="font-weight:700">${fmt(e.remaining)}</td>
    <td class="act"><button class="btn sm icon" data-act="edit-txn" data-id="${e.id}" aria-label="Edit">${ico('edit')}</button> <button class="btn sm icon danger" data-act="del-txn" data-id="${e.id}" aria-label="Delete">${ico('trash')}</button></td></tr>`).join('');
  modal(`${modalHead(`${p.name} – ${m.title} ledger`)}
    <div class="modal-b">
      <div class="grid g3" style="margin-bottom:16px">${kpi(side === 'given' ? 'Given' : 'Taken', money(p.principal))}${kpi(side === 'given' ? 'Received back' : 'Paid back', money(p.back), '', 'in')}${kpi(m.amt, money(p.pending), '', p.pending > 0 ? m.cls : '')}</div>
      <div class="tbl-wrap"><table class="tbl"><thead><tr><th class="num">#</th><th>Date</th><th>Type</th><th class="num">Credited (IN)</th><th class="num">Debited (OUT)</th><th>Reason</th><th class="num">Remaining</th><th></th></tr></thead><tbody>${rows}</tbody></table></div>
    </div>`, true);
}

function loansAOA(side) {
  const led = L.loanLedger(S.rows, side);
  const aoa = [['Sr No', 'Name', 'Credited (IN)', 'Reason', 'Debited (OUT)', 'Reason', 'Remaining', 'Date', 'Type']];
  let n = 1;
  for (const p of led.people) for (const e of p.entries) {
    aoa.push([n++, p.name, e.credit || '', e.credit ? e.description || '' : '', e.debit || '', e.debit ? e.description || '' : '', e.remaining, e.txn_date, e.isPrincipal ? LOAN_SIDES[side].add.replace('Add ', '') : LOAN_SIDES[side].payShort]);
  }
  aoa.push([], ['', `${LOAN_SIDES[side].amt} (total remaining)`, '', '', '', '', loanPending(side).total]);
  return aoa;
}

Object.assign(ACTIONS, {
'loan-add'(el) { loanModal({ side: el.dataset.side, back: el.dataset.back === '1', name: el.dataset.name || '' }); },
'toggle-settled'() { S.ui.showSettled = !S.ui.showSettled; renderApp(); },
person(el) { personModal(el.dataset.name, el.dataset.side); },
'loan-fill'(el) { const i = $('#l-amt'); if (i) { i.value = el.dataset.v; i.focus(); } },
'person-edit'(el) {
    const { side, name } = el.dataset;
    modal(`<form data-form="personRename" data-side="${esc(side)}" data-name="${esc(name)}" novalidate autocomplete="off">${modalHead('Edit name')}
      <div class="modal-b"><div id="f-err"></div>
        <div class="field"><label for="pr-name">Person name <span class="req">*</span></label><input class="input" id="pr-name" name="name" value="${esc(name)}"></div>
        <span class="hint">The new name is applied to all ${personIds(side, name).length} entries of this person. If the name already exists, both ledgers are merged.</span></div>
      <div class="modal-f"><button type="button" class="btn" data-act="close-modal">Cancel</button><button class="btn primary" type="submit">Save</button></div></form>`);
  },
'person-del'(el) {
    const { side, name } = el.dataset;
    const n = personIds(side, name).length;
    confirmModal('Delete this person?', `<b>${esc(name)}</b> – all ${n} ${n === 1 ? 'entry' : 'entries'} (loan and payments) will be permanently deleted.<br><span class="muted">This cannot be undone.</span>`, 'confirm-person-del', `data-side="${esc(side)}" data-name="${esc(name)}"`);
  },
async 'confirm-person-del'(el) {
    const ids = personIds(el.dataset.side, el.dataset.name);
    if (!ids.length) return closeModal();
    const { error } = await sb.from('transactions').delete().in('id', ids);
    if (error) return toast(error.message, 'error');
    S.txns = S.txns.filter((t) => !ids.includes(t.id));
    enrich();
    closeModal();
    renderApp();
    toast('Deleted');
  },
});

Object.assign(FORMS, {
async loan(form) {
    const fd = new FormData(form);
    const id = form.dataset.id;
    const side = form.dataset.side;
    const back = form.dataset.back === '1';
    const date = String(fd.get('date') || '');
    const party = String(fd.get('party') || '').trim();
    if (!date) return showErr('f-err', 'Please choose the date.');
    const amount = L.parseAmount(fd.get('amount'));
    if (!(amount > 0)) return showErr('f-err', 'Enter a valid amount greater than 0 (for example 5000 or 3000+2000).');
    if (!party) return showErr('f-err', 'Person name is required.');
    const btn = form.querySelector('button[type=submit]');
    btn.disabled = true;
    try {
      const kind = (side === 'taken' ? 'taken_loan' : 'given_loan') + (back ? '_return' : '');
      const cat = await ensureLoanCat(kind);
      const isCredit = (side === 'taken') !== back;
      const payload = {
        txn_date: date, category_id: cat.id, party, description: String(fd.get('desc') || '').trim() || null,
        credit: isCredit ? amount : 0, debit: isCredit ? 0 : amount,
      };
      const { data, error } = id
        ? await sb.from('transactions').update(payload).eq('id', id).select().single()
        : await sb.from('transactions').insert(payload).select().single();
      if (error) throw error;
      S.txns = id ? S.txns.map((t) => (t.id === id ? data : t)) : [...S.txns, data];
      enrich();
      closeModal();
      renderApp();
      toast('Saved');
    } catch (e) {
      btn.disabled = false;
      showErr('f-err', e.message || String(e));
    }
  },
async personRename(form) {
    const { side, name } = form.dataset;
    const nn = String(new FormData(form).get('name') || '').trim();
    if (!nn) return showErr('f-err', 'Enter the person name.');
    const ids = personIds(side, name);
    if (!ids.length || nn === name) return closeModal();
    const btn = form.querySelector('button[type=submit]');
    btn.disabled = true;
    const { data, error } = await sb.from('transactions').update({ party: nn }).in('id', ids).select();
    if (error) {
      btn.disabled = false;
      return showErr('f-err', error.message);
    }
    S.txns = S.txns.map((t) => data.find((d) => d.id === t.id) || t);
    enrich();
    closeModal();
    renderApp();
    toast('Name updated');
  },
});
