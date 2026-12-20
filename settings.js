/* settings */
function buildBackup() {
  return {
    app: 'hisab-kitab', version: 2, exported_at: new Date().toISOString(),
    profile: { full_name: S.profile.full_name, opening_balance: S.profile.opening_balance, login: loginName(S.user.email) },
    categories: S.cats,
    transactions: S.txns,
    car_deals: [...S.cars, ...S.bin.cars],
    car_payments: [...S.carPay, ...S.bin.cpay],
    partner_invest_log: [...S.invHist, ...S.bin.inv],
    partner_profit_paid: [...S.payments, ...S.bin.pay],
    partner_investments_old: S.invest,
  };
}

function backupAge() {
  const last = store.get('hk-backup');
  if (!last) return null;
  return Math.round((new Date(`${L.todayStr()}T00:00:00`) - new Date(`${last}T00:00:00`)) / 86400000);
}

function settingsPage() {
  const p = S.profile;
  return `
  <div class="grid g2">
    <section class="card"><div class="card-h"><h2>Profile</h2></div><div class="card-b">
      <form data-form="profile" novalidate>
        <div id="pf-msg"></div>
        <div class="field"><label for="s-name">Your name</label><input class="input" id="s-name" name="name" value="${esc(p.full_name || '')}"></div>
        <div class="field"><label for="s-open">Opening balance (${CFG.cur})</label><input class="input" id="s-open" name="opening" inputmode="decimal" value="${esc(String(num(p.opening_balance)))}">
          <span class="hint">Money you had before your first entry. Used for the “Remaining” column.</span></div>
        <div class="field"><label>Login</label><input class="input" value="${esc(loginName(S.user.email))}" disabled></div>
        <button class="btn primary" type="submit">Save profile</button>
      </form>
    </div></section>
    <section class="card"><div class="card-h"><h2>Change password</h2></div><div class="card-b">
      <form data-form="password" novalidate autocomplete="off">
        <div id="pw-msg"></div>
        <div class="field"><label for="s-pw">New password</label><input class="input" id="s-pw" name="pw" type="password" autocomplete="new-password" minlength="8"></div>
        <div class="field"><label for="s-pw2">Confirm new password</label><input class="input" id="s-pw2" name="pw2" type="password" autocomplete="new-password"></div>
        <button class="btn primary" type="submit">Update password</button>
      </form>
    </div></section>
    ${feat('install') ? `<section class="card"><div class="card-h"><h2>Mobile app</h2></div><div class="card-b">
      <p class="muted" style="margin-top:0">Install Hisab Kitab on your phone like a normal app (own icon, full screen, no browser bar).</p>
      ${isStandalone() ? '<div class="ok-box" style="margin:0">App is installed on this device.</div>' : `<button class="btn primary" data-act="install-app">${ico('download')} Install app</button>`}
      ${installSteps()}
    </div></section>` : ''}
    ${feat('backup') ? `<section class="card"><div class="card-h"><h2>Backup</h2></div><div class="card-b">
      ${(() => { const age = backupAge(); const old = age === null || age > 30; return `<div class="${old ? 'share-rem warn' : 'ok-box'}" style="margin-top:0">${age === null ? 'Aap ne abhi tak backup nahi liya.' : age > 30 ? `Aakhri backup ${age} din pehle liya tha. Naya backup le lein.` : `Aakhri backup ${age === 0 ? 'aaj' : `${age} din pehle`} liya tha.`}</div>`; })()}
      <p class="muted" style="margin-top:0">Poora data (Exp &amp; Inc, loan, cars, gari ki payments, investment, profit payments aur Recycle bin) ek file mein download hota hai. Isay sambhal kar rakhein.</p>
      <button class="btn primary" data-act="backup">${ico('download')} Backup download</button>
    </div></section>` : ''}
    ${feat('xlsx') ? `<section class="card"><div class="card-h"><h2>Your data</h2></div><div class="card-b">
      <p class="muted" style="margin-top:0">Download everything as one Excel workbook with Summary, Exp &amp; Inc, Receivable, Returnable and Diamond Car Zone sheets.</p>
      ${feat('xlsx') ? `<button class="btn" data-act="export-all">${ico('download')} Download full report (Excel)</button>` : ''}
    </div></section>` : ''}
  </div>`;
}

Object.assign(ACTIONS, {
backup() {
    const blob = new Blob([JSON.stringify(buildBackup(), null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `Hisab-Kitab-Backup-${L.todayStr()}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
    store.set('hk-backup', L.todayStr());
    renderApp();
    toast('Backup downloaded');
  },
});

Object.assign(FORMS, {
async profile(form) {
    const fd = new FormData(form);
    const opening = Number(String(fd.get('opening')).replace(/,/g, ''));
    if (!Number.isFinite(opening)) return showErr('pf-msg', 'Opening balance must be a number.');
    const { data, error } = await sb.from('profiles').update({ full_name: String(fd.get('name')).trim() || null, opening_balance: opening }).eq('id', S.user.id).select().single();
    if (error) return showErr('pf-msg', error.message);
    S.profile = data;
    renderApp();
    toast('Profile saved');
  },
async password(form) {
    const fd = new FormData(form);
    const pw = String(fd.get('pw'));
    if (pw.length < 8) return showErr('pw-msg', 'Password must be at least 8 characters.');
    if (pw !== fd.get('pw2')) return showErr('pw-msg', 'The two passwords do not match.');
    const { error } = await sb.auth.updateUser({ password: pw });
    if (error) return showErr('pw-msg', error.message);
    form.reset();
    showErr('pw-msg', '');
    toast('Password updated');
  },
});
