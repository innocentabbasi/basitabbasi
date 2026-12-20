/* transactions */
function transactionsPage() {
  const opening = num(S.profile.opening_balance);
  const base = expIncRows();
  const all = L.withBalance(base, opening);
  const tot = L.totals(base);
  return `
  <div class="grid g4" style="margin-bottom:18px">
    ${kpi('Opening Balance', money(opening))}
    ${kpi('Total Credited (IN)', money(tot.credit), '', 'in')}
    ${kpi('Total Debited (OUT)', money(tot.debit), '', 'out')}
    ${kpi('Current Balance', money(opening + tot.net), 'Opening + credited − debited')}
  </div>
  <div class="page-actions">
    <button class="btn primary" data-act="add-entry">${ico('plus')} Add entry</button>
    <span class="spacer"></span>
    ${feat('xlsx') ? `<button class="btn" data-act="export-page" data-key="transactions">${ico('download')} Export Excel</button>` : ''}
  </div>
  <section class="card">
    ${filterBar('transactions', { cat: true })}
    ${registerResults('transactions', () => tableBlock('transactions', all, { balance: true }))}
  </section>`;
}

function entryModal({ id, kinds, catId } = {}) {
  const t = id ? S.rows.find((r) => r.id === id) : null;
  const cats = visibleCats().filter((c) => !kinds || kinds.includes(c.kind)).sort((a, b) => a.sort - b.sort || a.name.localeCompare(b.name));
  const sel = t ? t.category_id : catId || (cats.length === 1 ? cats[0].id : '');
  const opts = cats.map((c) => `<option value="${c.id}" data-kind="${c.kind}" data-dir="${c.direction}" ${c.id === sel ? 'selected' : ''}>${esc(c.name)}</option>`).join('');
  const parties = [...new Set(S.rows.map((r) => r.party).filter(Boolean))].map((p) => `<option value="${esc(p)}"></option>`).join('');
  const dir = t ? (t.credit > 0 ? 'in' : 'out') : '';
  modal(`<form data-form="entry" data-id="${esc(id || '')}" novalidate autocomplete="off">
    ${modalHead(t ? 'Edit entry' : 'Add entry')}
    <div class="modal-b">
      <div id="f-err"></div>
      <div class="row2">
        <div class="field"><label for="f-date">Date <span class="req">*</span></label><input class="input" id="f-date" name="date" type="date" required value="${t ? t.txn_date : L.todayStr()}"></div>
        <div class="field"><label for="f-amt">Amount (${CFG.cur}) <span class="req">*</span></label><input class="input" id="f-amt" name="amount" inputmode="decimal" placeholder="e.g. 1500 or 170+100" value="${t ? String(t.credit || t.debit) : ''}"></div>
      </div>
      <div class="field"><label for="f-cat">Category <span class="req">*</span></label>
        <select class="input" id="f-cat" name="category" required><option value="">Select category…</option>${opts}</select></div>
      <div class="field" id="f-dir-wrap" data-dir0="${dir}"><span class="lab">Type</span>
        <div class="seg"><label><input type="radio" name="dir" value="in">Credited (IN)</label><label><input type="radio" name="dir" value="out">Debited (OUT)</label></div></div>
      <div class="field" id="f-party-wrap" hidden><label for="f-party">Person name <span class="req">*</span></label>
        <input class="input" id="f-party" name="party" list="parties" value="${esc(t?.party || '')}" placeholder="Who gave / received the money?"><datalist id="parties">${parties}</datalist></div>
      <div class="field"><label for="f-desc">Description</label><input class="input" id="f-desc" name="desc" value="${esc(t?.description || '')}" placeholder="Optional note"></div>
    </div>
    <div class="modal-f"><button type="button" class="btn" data-act="close-modal">Cancel</button><button class="btn primary" type="submit">Save entry</button></div>
  </form>`);
  syncEntry();
}

function syncEntry(fromChange = false) {
  const sel = $('#f-cat');
  if (!sel) return;
  const o = sel.selectedOptions[0];
  const has = !!(o && o.value);
  const dir = has ? o.dataset.dir : '';
  const kind = has ? o.dataset.kind : '';
  $('#f-party-wrap').hidden = !L.LOAN_KINDS.includes(kind);
  const wrap = $('#f-dir-wrap');
  const radios = [...wrap.querySelectorAll('input[name=dir]')];
  // Credited / Debited is never locked: the category only suggests a default, the user can always change it.
  radios.forEach((r) => { r.disabled = false; });
  const current = radios.find((r) => r.checked)?.value || '';
  let pick = current;
  if (!fromChange && !current && wrap.dataset.dir0) pick = wrap.dataset.dir0; // editing: keep the entry's own type
  else if (has && (dir === 'in' || dir === 'out') && (fromChange || !pick)) pick = dir; // auto-select the category default
  else if (has && !pick) pick = 'out';
  radios.forEach((r) => { r.checked = r.value === pick; });
}

Object.assign(ACTIONS, {
'add-entry'(el) { entryModal({ kinds: el.dataset.kinds ? el.dataset.kinds.split(',') : null }); },
'edit-txn'(el) {
    const r = S.rows.find((x) => x.id === el.dataset.id);
    if (r && L.LOAN_KINDS.includes(r.kind)) loanModal({ id: r.id });
    else entryModal({ id: el.dataset.id });
  },
'del-txn'(el) {
    const t = S.rows.find((r) => r.id === el.dataset.id);
    confirmModal('Delete entry?', `${esc(fmtDate(t.txn_date))} · ${esc(t.cat)} · ${fmtc(t.credit || t.debit)}${t.description ? ' · ' + esc(t.description) : ''}<br><span class="muted">This cannot be undone.</span>`, 'confirm-del-txn', `data-id="${t.id}"`);
  },
async 'confirm-del-txn'(el) {
    const { error } = await sb.from('transactions').delete().eq('id', el.dataset.id);
    if (error) return toast(error.message, 'error');
    S.txns = S.txns.filter((t) => t.id !== el.dataset.id);
    enrich();
    closeModal();
    renderApp();
    toast('Entry deleted');
  },
});

Object.assign(FORMS, {
async entry(form) {
    const fd = new FormData(form);
    const id = form.dataset.id;
    const catId = fd.get('category');
    if (!catId) return showErr('f-err', 'Please select a category – it is required for every entry.');
    const cat = S.cats.find((c) => c.id === catId);
    const date = fd.get('date');
    if (!date) return showErr('f-err', 'Please choose a date.');
    const amount = L.parseAmount(fd.get('amount'));
    if (!(amount > 0)) return showErr('f-err', 'Enter a valid amount greater than 0 (for example 1500 or 170+100).');
    const dir = form.querySelector('input[name=dir]:checked')?.value;
    if (!dir) return showErr('f-err', 'Choose Credited (IN) or Debited (OUT).');
    const party = String(fd.get('party') || '').trim();
    if (L.LOAN_KINDS.includes(cat.kind) && !party) return showErr('f-err', 'Person name is required for loan entries.');
    const payload = {
      txn_date: date, category_id: catId, description: String(fd.get('desc') || '').trim() || null,
      party: L.LOAN_KINDS.includes(cat.kind) ? party : null,
      credit: dir === 'in' ? amount : 0, debit: dir === 'out' ? amount : 0,
    };
    const btn = form.querySelector('button[type=submit]');
    btn.disabled = true;
    const q = id
      ? sb.from('transactions').update(payload).eq('id', id).select().single()
      : sb.from('transactions').insert(payload).select().single();
    const { data, error } = await q;
    if (error) {
      btn.disabled = false;
      return showErr('f-err', error.message);
    }
    S.txns = id ? S.txns.map((t) => (t.id === id ? data : t)) : [...S.txns, data];
    enrich();
    closeModal();
    renderApp();
    toast(id ? 'Entry updated' : 'Entry saved');
  },
});
