/* categories */
function categoriesPage() {
  const counts = new Map();
  for (const r of S.rows) counts.set(r.category_id, (counts.get(r.category_id) || 0) + 1);
  const dirBadge = (d) => d === 'in' ? '<span class="badge in">Credited (IN)</span>' : d === 'out' ? '<span class="badge out">Debited (OUT)</span>' : '<span class="badge">Either</span>';
  const rows = visibleCats().sort((a, b) => a.sort - b.sort || a.name.localeCompare(b.name)).map((c) => `<tr>
    <td><b>${esc(c.name)}</b></td>
    <td>${dirBadge(c.direction)}</td>
    <td class="num">${counts.get(c.id) || 0}</td>
    <td class="act"><button class="btn sm icon" data-act="cat-edit" data-id="${c.id}" aria-label="Rename">${ico('edit')}</button> <button class="btn sm icon danger" data-act="cat-del" data-id="${c.id}" aria-label="Delete">${ico('trash')}</button></td></tr>`).join('');
  return `
  <p class="lead">Every entry must have a category. You can add, rename or delete any category here. (Loans are handled automatically on the Loan Received &amp; Return page.)</p>
  <div class="page-actions"><button class="btn primary" data-act="cat-add">${ico('plus')} Add category</button></div>
  <section class="card"><div class="tbl-wrap"><table class="tbl">
    <thead><tr><th>Category</th><th>Default type</th><th class="num">Entries</th><th></th></tr></thead>
    <tbody>${rows}</tbody></table></div></section>`;
}

Object.assign(ACTIONS, {
'cat-add'() {
    modal(`<form data-form="category" data-id="" novalidate>${modalHead('Add category')}<div class="modal-b"><div id="c-err"></div>
      <div class="field"><label for="c-name">Name <span class="req">*</span></label><input class="input" id="c-name" name="name" placeholder="e.g. MOBILE RECHARGE"></div>
      <div class="field"><span class="lab">Type</span><div class="seg"><label><input type="radio" name="direction" value="out" checked>Expense (OUT)</label><label><input type="radio" name="direction" value="in">Income (IN)</label></div></div></div>
      <div class="modal-f"><button type="button" class="btn" data-act="close-modal">Cancel</button><button class="btn primary" type="submit">Add category</button></div></form>`);
  },
'cat-edit'(el) {
    const c = S.cats.find((x) => x.id === el.dataset.id);
    modal(`<form data-form="category" data-id="${c.id}" novalidate>${modalHead('Rename category')}<div class="modal-b"><div id="c-err"></div>
      <div class="field"><label for="c-name">Name</label><input class="input" id="c-name" name="name" value="${esc(c.name)}"></div></div>
      <div class="modal-f"><button type="button" class="btn" data-act="close-modal">Cancel</button><button class="btn primary" type="submit">Save</button></div></form>`);
  },
'cat-del'(el) {
    const c = S.cats.find((x) => x.id === el.dataset.id);
    confirmModal('Delete category?', `“${esc(c.name)}” will be removed. Categories that already have entries cannot be deleted.`, 'confirm-del-cat', `data-id="${c.id}"`);
  },
async 'confirm-del-cat'(el) {
    const { error } = await sb.from('categories').delete().eq('id', el.dataset.id);
    if (error) return toast(/foreign|violates/i.test(error.message) ? 'This category has entries – move or delete them first.' : error.message, 'error');
    S.cats = S.cats.filter((c) => c.id !== el.dataset.id);
    enrich();
    closeModal();
    renderApp();
    toast('Category deleted');
  },
});

Object.assign(FORMS, {
async category(form) {
    const fd = new FormData(form);
    const id = form.dataset.id;
    const name = String(fd.get('name') || '').trim();
    if (!name) return showErr('c-err', 'Enter a category name.');
    let res;
    if (id) res = await sb.from('categories').update({ name: name.toUpperCase() }).eq('id', id).select().single();
    else res = await sb.from('categories').insert({ user_id: S.user.id, name: name.toUpperCase(), kind: 'general', direction: fd.get('direction'), is_system: false, sort: 200 }).select().single();
    if (res.error) return showErr('c-err', /duplicate|unique/i.test(res.error.message) ? 'A category with this name already exists.' : res.error.message);
    S.cats = id ? S.cats.map((c) => (c.id === id ? res.data : c)) : [...S.cats, res.data];
    enrich();
    closeModal();
    renderApp();
    toast('Category saved');
  },
});
