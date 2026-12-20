/* admin */
async function adminCall(body) {
  const { data, error } = await sb.functions.invoke('admin-users', { body });
  if (error) {
    let msg = error.message;
    try { const j = await error.context.json(); if (j && j.error) msg = j.error; } catch { /* ignore */ }
    throw new Error(msg);
  }
  if (data && data.error) throw new Error(data.error);
  return data;
}

async function loadAdmin() {
  S.admin.loading = true;
  try {
    const d = await adminCall({ action: 'list' });
    S.admin.users = d.users;
    S.admin.error = '';
  } catch (e) {
    S.admin.users = [];
    S.admin.error = e.message;
  }
  S.admin.loading = false;
  if (S.route === 'admin') renderApp();
}

const PERM_LABEL = { add: 'Add', edit: 'Edit', delete: 'Delete', export: 'Export / backup' };

const permPages = () => ROUTES.filter((x) => !x.admin && !KEEP.includes(x.id));

const routeName = (id) => { const x = ROUTES.find((r) => r.id === id); return x ? rLabel(x) : id; };

function permSummary(u) {
  if (u.role === 'admin') return '';
  if (u.access === 'cars_view') return '<div class="hint" style="margin-top:4px">Diamond Car Zone – sirf dekhna</div>';
  const p = u.perms || {}, off = PERM_KEYS.filter((k) => p[k] === false), hide = Array.isArray(p.hide) ? p.hide : [];
  const line = (t) => `<div class="hint" style="margin-top:4px">${t}</div>`;
  let h = line(off.length ? `Band: ${off.map((k) => PERM_LABEL[k]).join(', ')}` : 'Poora access (add / edit / delete / export)');
  if (hide.length) h += line(`Chhupe pages: ${hide.map((id) => esc(routeName(id))).join(', ')}`);
  if (p.home) h += line(`Pehla page: ${esc(routeName(p.home))}`);
  return h;
}

function permFields(u = {}) {
  const p = u.perms || {}, hide = Array.isArray(p.hide) ? p.hide : [], pages = permPages();
  const ck = (k) => `<label class="perm-row"><input type="checkbox" name="p_${k}" ${p[k] === false ? '' : 'checked'}> <span><b>${PERM_LABEL[k]}</b><small>${{ add: 'Nayi entries / cars / payments / categories add karna', edit: 'Maujooda entries badalna aur recycle bin se wapis lana', delete: 'Entries delete karna (iske liye Edit bhi on hona chahiye)', export: 'Excel export, backup aur partner statement' }[k]}</small></span></label>`;
  return `<div class="field"><label for="a-access">Access type</label>
    <select class="input" id="a-access" name="access"><option value="full" ${u.access === 'cars_view' ? '' : 'selected'}>Full access (apna alag data)</option><option value="cars_view" ${u.access === 'cars_view' ? 'selected' : ''}>Diamond Car Zone – sirf dekhna (aap ka data)</option></select>
    <span class="hint">“Sirf dekhna” wala user aap ka poora Diamond Car Zone dekh sakta hai, lekin kuch badal nahi sakta aur baqi pages nahi dekh sakta.</span></div>
  <div id="perm-box">
    <div class="page-actions" style="margin:0 0 10px"><span class="hint">Jaldi set karein:</span>
      <button type="button" class="btn sm" data-act="perm-preset" data-p="full">Poora access</button>
      <button type="button" class="btn sm" data-act="perm-preset" data-p="entry">Sirf entry daalna</button>
      <button type="button" class="btn sm" data-act="perm-preset" data-p="view">Sirf apna data dekhna</button></div>
    <div class="sec-t">Kya kar sakta hai</div>${PERM_KEYS.map(ck).join('')}
    <div class="sec-t" style="margin-top:14px">Kaun se pages dikhein</div>
    <div class="perm-pages">${pages.map((x) => `<label class="perm-pg"><input type="checkbox" name="pg_${x.id}" ${hide.includes(x.id) ? '' : 'checked'}> ${esc(rLabel(x))}</label>`).join('')}</div>
    <span class="hint">Settings page har user ko hamesha milta hai (apna naam / password ke liye).</span>
    <div class="field" style="margin-top:12px"><label for="a-home">Login ke baad pehla page</label>
      <select class="input" id="a-home" name="home"><option value="">Automatic</option>${pages.map((x) => `<option value="${x.id}" ${p.home === x.id ? 'selected' : ''}>${esc(rLabel(x))}</option>`).join('')}</select></div>
    <span class="hint">Yeh rukawatein database bhi enforce karta hai (add / edit / delete). Export aur chhupe pages sirf screen se hat-te hain.</span>
  </div>`;
}

function syncPermBox(form) {
  if (!form) return;
  const box = form.querySelector('#perm-box'), acc = form.elements.access;
  if (box && acc) box.hidden = acc.value === 'cars_view';
  const ed = form.elements.p_edit, del = form.elements.p_delete;
  if (ed && del) { if (!ed.checked) del.checked = false; del.disabled = !ed.checked; }
}

function readPerms(form) {
  const fd = new FormData(form), perms = {};
  for (const k of PERM_KEYS) if (!fd.has(`p_${k}`)) perms[k] = false;
  if (perms.edit === false) perms.delete = false;
  perms.hide = permPages().filter((x) => !fd.has(`pg_${x.id}`)).map((x) => x.id);
  const home = String(fd.get('home') || '');
  if (home && !perms.hide.includes(home) && permPages().some((x) => x.id === home)) perms.home = home;
  return perms;
}

function adminPage() {
  if (S.admin.users === null) return '<div class="boot" style="min-height:40vh"><div class="spinner"></div></div>';
  const us = S.admin.users;
  const active = us.filter((u) => u.approved).length;
  const rows = us.map((u) => `<tr>
    <td><b>${esc(u.full_name || '')}</b><div class="muted hint">${u.login_kind === 'username' ? `Username: ${esc(u.login)}` : esc(u.email || '')}</div></td>
    <td>${u.role === 'admin' ? '<span class="badge warn">Admin</span>' : '<span class="badge">Member</span>'}${permSummary(u)}</td>
    <td>${u.approved ? '<span class="badge in">Active</span>' : '<span class="badge out">Deactivated</span>'}</td>
    <td class="num">${u.entries}</td>
    <td class="muted hide-sm">${u.last_sign_in_at ? fmtDate(u.last_sign_in_at.slice(0, 10)) : 'Never'}</td>
    <td class="act">${u.id === S.user.id ? '<span class="muted hint">you</span>' : `
      <button class="btn sm" data-act="adm-reset" data-id="${u.id}" data-name="${esc(u.full_name || u.email)}">${ico('key')} Change password</button>
      <button class="btn sm" data-act="adm-access" data-id="${u.id}" data-name="${esc(u.full_name || u.email)}">Access</button>
      <button class="btn sm" data-act="adm-toggle" data-id="${u.id}" data-active="${u.approved ? 0 : 1}">${u.approved ? 'Deactivate' : 'Activate'}</button>
      <button class="btn sm icon danger" data-act="adm-del" data-id="${u.id}" data-name="${esc(u.full_name || u.email)}" aria-label="Delete user">${ico('trash')}</button>`}</td></tr>`).join('');
  return `
  ${S.admin.error ? `<div class="err">${esc(S.admin.error)}</div>` : ''}
  <div class="grid g3" style="margin-bottom:18px">
    ${kpi('Users', String(us.length))}${kpi('Active', String(active), '', 'in')}${kpi('Total entries (all users)', String(us.reduce((s, u) => s + u.entries, 0)))}
  </div>
  <p class="lead">Har dost ka alag login hota hai. <b>Access</b> button se aap tay karte hain ke kis ko kya kya milega: add / edit / delete / export, kaun se pages dikhen, aur login ke baad kaunsa page khule. “Full access” user sirf apna data dekhta hai; “Diamond Car Zone – sirf dekhna” user aap ka Diamond Car Zone dekhta hai. Koi khud sign up nahi kar sakta, account aap yahan banate hain.</p>
  <div class="page-actions"><button class="btn primary" data-act="adm-create">${ico('plus')} Create user</button></div>
  <section class="card"><div class="tbl-wrap"><table class="tbl">
    <thead><tr><th>User</th><th>Role</th><th>Status</th><th class="num">Entries</th><th class="hide-sm">Last sign-in</th><th></th></tr></thead>
    <tbody>${rows}</tbody></table></div></section>`;
}

function genPassword() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789';
  const a = new Uint32Array(10);
  crypto.getRandomValues(a);
  return [...a].map((n) => chars[n % chars.length]).join('') + '#' + String(a[0] % 90 + 10);
}

document.addEventListener('change', (e) => { const f = e.target.closest && e.target.closest('form[data-form=adminAccess], form[data-form=adminCreate]'); if (f) syncPermBox(f); });

Object.assign(ACTIONS, {
'adm-create'() {
    modal(`<form data-form="adminCreate" novalidate autocomplete="off">${modalHead('Create user')}<div class="modal-b"><div id="a-err"></div>
      <div class="field"><label for="a-user">Username <span class="req">*</span></label><input class="input" id="a-user" name="username" autocapitalize="none" spellcheck="false" placeholder="e.g. Wahab"><span class="hint">Koi bhi naam ho sakta hai. Login ke waqt capital ya small letters ka farq nahi, aur space ki jagah dot (.) lagta hai.</span></div>
      <div class="field"><label for="a-pass">Password <span class="req">*</span></label>
        <div style="display:flex;gap:8px"><input class="input" id="a-pass" name="password" value="${esc(genPassword())}"><button type="button" class="btn" data-act="gen-pass">Generate</button></div>
        <span class="hint">At least 6 characters. You will share it with your friend.</span></div>
      ${permFields()}
      <div class="field"><label for="a-open">Opening balance (${CFG.cur})</label><input class="input" id="a-open" name="opening" inputmode="decimal" value="0"></div></div>
      <div class="modal-f"><button type="button" class="btn" data-act="close-modal">Cancel</button><button class="btn primary" type="submit">Create user</button></div></form>`);
    syncPermBox($('#modal-root form'));
  },
'perm-preset'(el) {
    const f = el.closest('form'); if (!f) return;
    const v = { full: { add: 1, edit: 1, delete: 1, export: 1 }, entry: { add: 1, edit: 0, delete: 0, export: 0 }, view: { add: 0, edit: 0, delete: 0, export: 1 } }[el.dataset.p];
    if (!v) return;
    for (const k of PERM_KEYS) if (f.elements[`p_${k}`]) f.elements[`p_${k}`].checked = !!v[k];
    syncPermBox(f);
  },
'adm-access'(el) {
    const u = (S.admin.users || []).find((x) => x.id === el.dataset.id) || { id: el.dataset.id, access: 'full', perms: {} };
    modal(`<form data-form="adminAccess" data-id="${esc(u.id)}" novalidate>${modalHead('Access')}<div class="modal-b"><div id="a-err"></div>
      <p style="margin-top:0">Access for <b>${esc(el.dataset.name)}</b>:</p>${permFields(u)}</div>
      <div class="modal-f"><button type="button" class="btn" data-act="close-modal">Cancel</button><button class="btn primary" type="submit">Save</button></div></form>`);
    syncPermBox($('#modal-root form'));
  },
'gen-pass'() { $('#a-pass').value = genPassword(); },
'adm-reset'(el) {
    modal(`<form data-form="adminReset" data-id="${el.dataset.id}" data-name="${esc(el.dataset.name)}" novalidate autocomplete="off">${modalHead('Change password')}<div class="modal-b"><div id="a-err"></div>
      <p style="margin-top:0">Set a new password for <b>${esc(el.dataset.name)}</b>.</p>
      <div class="field"><label for="a-pass">New password <span class="hint">(at least 6 characters)</span></label><div style="display:flex;gap:8px"><input class="input" id="a-pass" name="password" value="${esc(genPassword())}"><button type="button" class="btn" data-act="gen-pass">Generate</button></div></div></div>
      <div class="modal-f"><button type="button" class="btn" data-act="close-modal">Cancel</button><button class="btn primary" type="submit">Save password</button></div></form>`);
  },
async 'adm-toggle'(el) {
    try {
      await adminCall({ action: 'set_active', id: el.dataset.id, active: el.dataset.active === '1' });
      S.admin.users = null;
      renderApp();
      toast('User updated');
    } catch (e) { toast(e.message, 'error'); }
  },
'adm-del'(el) {
    confirmModal('Delete user?', `<b>${esc(el.dataset.name)}</b> and ALL of their entries will be permanently deleted. Consider “Deactivate” instead.`, 'confirm-adm-del', `data-id="${el.dataset.id}"`);
  },
async 'confirm-adm-del'(el) {
    try {
      await adminCall({ action: 'delete', id: el.dataset.id });
      closeModal();
      S.admin.users = null;
      renderApp();
      toast('User deleted');
    } catch (e) { toast(e.message, 'error'); }
  },
async 'copy-cred'() {
    try { await navigator.clipboard.writeText($('#cred').textContent); toast('Copied'); } catch { toast('Select the text and copy it manually', 'error'); }
  },
});

Object.assign(FORMS, {
async adminCreate(form) {
    const fd = new FormData(form);
    const body = {
      action: 'create', username: String(fd.get('username')).trim(),
      password: String(fd.get('password')), access: String(fd.get('access')) === 'cars_view' ? 'cars_view' : 'full',
      opening_balance: Number(fd.get('opening') || 0) || 0,
    };
    const btn = form.querySelector('button[type=submit]');
    btn.disabled = true;
    try {
      const res = await adminCall(body);
      if (body.access === 'full' && res.id) { const pr = readPerms(form); if (pr.hide.length || PERM_KEYS.some((k) => pr[k] === false) || pr.home) await adminCall({ action: 'set_perms', id: res.id, perms: pr }); }
      const url = location.origin;
      modal(`${modalHead('User created')}<div class="modal-b">
        <div class="ok-box">Account is ready${body.access === 'cars_view' ? ' (Diamond Car Zone – view only)' : ''}. Share these details with your friend:</div>
        <div class="cred" id="cred">Website: ${esc(url)}\nUsername: ${esc(res.login || body.username)}\nPassword: ${esc(body.password)}</div>
        <p class="hint">${res.login && res.login !== body.username ? `Login username is “${esc(res.login)}” (capital letters do not matter, spaces become dots). ` : ''}This password is not shown again. You can change it any time from Admin.</p></div>
        <div class="modal-f"><button class="btn" data-act="copy-cred">Copy</button><button class="btn primary" data-act="close-modal">Done</button></div>`);
      S.admin.users = null;
      renderApp();
    } catch (e) {
      btn.disabled = false;
      showErr('a-err', e.message);
    }
  },
async adminAccess(form) {
    const access = String(new FormData(form).get('access')) === 'cars_view' ? 'cars_view' : 'full';
    try {
      await adminCall({ action: 'set_access', id: form.dataset.id, access });
      await adminCall({ action: 'set_perms', id: form.dataset.id, perms: access === 'full' ? readPerms(form) : {} });
      closeModal();
      S.admin.users = null;
      renderApp();
      toast('Access updated');
    } catch (e) { showErr('a-err', e.message); }
  },
async adminReset(form) {
    const fd = new FormData(form);
    const password = String(fd.get('password'));
    try {
      await adminCall({ action: 'reset_password', id: form.dataset.id, password });
      modal(`${modalHead('Password changed')}<div class="modal-b"><div class="ok-box">New password set for ${esc(form.dataset.name)}.</div>
        <div class="cred" id="cred">Password: ${esc(password)}</div></div>
        <div class="modal-f"><button class="btn" data-act="copy-cred">Copy</button><button class="btn primary" data-act="close-modal">Done</button></div>`);
    } catch (e) { showErr('a-err', e.message); }
  },
});
