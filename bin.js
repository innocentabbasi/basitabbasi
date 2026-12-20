/* bin */
const BIN_TABLES = { car: 'car_deals', inv: 'partner_invest_log', pay: 'partner_profit_paid', cpay: 'car_payments' };

const BIN_LABEL = { car: 'Vehicle', inv: 'Investment', pay: 'Profit payment', cpay: 'Car payment' };

function binItems() {
  const carName = (id) => { const d = [...S.cars, ...S.bin.cars].find((x) => x.id === id); return d ? carLabel(d) : 'deleted car'; };
  const items = [
    ...S.bin.cars.map((d) => ({ kind: 'car', id: d.id, at: d.deleted_at, text: `${carLabel(d)} · ${fmtDate(d.deal_date)} · purchase ${fmt(d.purchase_amount)}` })),
    ...S.bin.inv.map((x) => ({ kind: 'inv', id: x.id, at: x.deleted_at, text: `${x.partner_name} · ${fmt(x.amount)} · ${fmtDate(x.entry_date)}` })),
    ...S.bin.pay.map((x) => ({ kind: 'pay', id: x.id, at: x.deleted_at, text: `${x.partner_name} · ${fmt(x.amount)} · ${fmtDate(x.pay_date)}` })),
    ...S.bin.cpay.map((x) => ({ kind: 'cpay', id: x.id, at: x.deleted_at, text: `${carName(x.car_id)} · ${x.kind === 'purchase' ? 'khareed' : 'sale'} payment · ${fmt(x.amount)} · ${fmtDate(x.pay_date)}` })),
  ];
  return items.sort((a, b) => String(b.at).localeCompare(String(a.at)));
}

function binPage() {
  const items = binItems();
  const rows = items.map((i) => `<tr><td><span class="badge">${BIN_LABEL[i.kind]}</span></td><td>${esc(i.text)}</td><td class="muted" style="white-space:nowrap">${fmtDate(String(i.at).slice(0, 10))}</td>
    <td class="act"><button class="btn sm" data-act="bin-restore" data-kind="${i.kind}" data-id="${i.id}">Restore</button> <button class="btn sm icon danger" data-act="bin-purge" data-kind="${i.kind}" data-id="${i.id}" aria-label="Delete forever">${ico('trash')}</button></td></tr>`).join('');
  return `
  <p class="lead">Diamond Car Zone mein jo cheez delete hoti hai wo pehle yahan aati hai. “Restore” se wapas aa jati hai, aur “Delete forever” se hamesha ke liye mit jati hai.</p>
  <section class="card">${items.length ? `<div class="tbl-wrap"><table class="tbl"><thead><tr><th>Type</th><th>Details</th><th>Deleted on</th><th></th></tr></thead><tbody>${rows}</tbody></table></div>` : emptyBox('Recycle bin is empty', 'Deleted vehicles, investments and payments will show up here.')}</section>`;
}

Object.assign(ACTIONS, {
async 'bin-restore'(el) {
    const table = BIN_TABLES[el.dataset.kind];
    const { error } = await sb.from(table).update({ deleted_at: null }).eq('id', el.dataset.id);
    if (error) return toast(error.message, 'error');
    const item = binItems().find((i) => i.kind === el.dataset.kind && i.id === el.dataset.id);
    logAct('restore', BIN_LABEL[el.dataset.kind], item ? item.text : '');
    await loadBiz();
    renderApp();
    toast('Restored');
  },
'bin-purge'(el) {
    const item = binItems().find((i) => i.kind === el.dataset.kind && i.id === el.dataset.id);
    confirmModal('Delete forever?', `${esc(item ? item.text : '')}<br><span class="muted">This cannot be undone.</span>`, 'confirm-bin-purge', `data-kind="${el.dataset.kind}" data-id="${el.dataset.id}"`);
  },
async 'confirm-bin-purge'(el) {
    const item = binItems().find((i) => i.kind === el.dataset.kind && i.id === el.dataset.id);
    const { error } = await sb.from(BIN_TABLES[el.dataset.kind]).delete().eq('id', el.dataset.id);
    if (error) return toast(error.message, 'error');
    logAct('purge', BIN_LABEL[el.dataset.kind], item ? item.text : '');
    await loadBiz();
    closeModal();
    renderApp();
    toast('Deleted forever');
  },
});
