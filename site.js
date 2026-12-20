/* site */
function sitePage() {
  const c = CFG;
  const sel = (n, opts, val) => `<select class="input" name="${n}">${opts.map(([k, t]) => `<option value="${k}" ${String(val) === k ? 'selected' : ''}>${t}</option>`).join('')}</select>`;
  const col = (n, label) => `<div class="field"><label>${label}</label><input type="color" class="input" name="${n}" value="${isHex(c[n]) ? c[n] : COLOR_DEF[n]}" style="padding:4px"></div>`;
  const rng = (n, label, min, max, step) => `<div class="field"><label>${label}: <b id="o-${n}">${c[n]}</b></label><input type="range" name="${n}" min="${min}" max="${max}" step="${step}" value="${c[n]}"></div>`;
  const txt = (n, label, hint = '') => `<div class="field"><label>${label}</label><input class="input" name="${n}" value="${esc(c[n])}">${hint ? `<span class="hint">${hint}</span>` : ''}</div>`;
  const sec = (title, body) => `<section class="card" style="padding:18px;margin-bottom:16px"><h3 style="margin:0 0 14px">${title}</h3>${body}</section>`;
  const menu = orderedRoutes().map((x, i) => { const m = c.menu[x.id] || {}; return `<tr><td>${routeIco(x)}</td>
    <td><input class="input" name="ml_${x.id}" value="${esc(m.label || '')}" placeholder="${esc(x.label)}"></td>
    <td><div style="display:flex;gap:6px"><select class="input" name="mi_${x.id}" style="min-width:104px"><option value="">Original</option>${Object.keys(ICONS).map((k) => `<option value="${k}" ${m.icon === k ? 'selected' : ''}>${k}</option>`).join('')}</select><input class="input" name="me_${x.id}" value="${esc(m.emoji || '')}" placeholder="emoji" maxlength="8" style="width:76px" aria-label="Emoji"></div></td>
    <td><input class="input" type="number" min="1" max="30" name="mo_${x.id}" value="${i + 1}" style="width:76px"></td>
    <td>${KEEP.includes(x.id) ? '<span class="hint">always shown</span>' : `<label class="hint"><input type="checkbox" name="mh_${x.id}" ${m.hidden ? 'checked' : ''}> Hide</label>`}</td></tr>`; }).join('');
  return `<div id="s-err"></div>
  <p class="lead">Site Settings: yahan se site ka design, naam, colors, menu aur CSS badlein. Badlav sab users ko foran nazar aata hai, zip dobara upload karne ki zaroorat nahi. Neeche badalte hi preview nazar aata hai, <b>Save</b> karne par pakka ho jata hai.</p>
  <form data-form="siteSave" novalidate autocomplete="off">
  ${sec('Names &amp; text', `<div class="grid g2">${txt('name', 'App name')}${txt('tag', 'Tagline (under the name)')}${txt('cur', 'Currency label', 'Rs, PKR, $ …')}${txt('login_title', 'Login page heading')}</div>${txt('login_text', 'Login page text')}`)}
  ${sec('Colors', `<div class="grid g3">${col('brand', 'Main color')}${col('brand2', 'Logo / highlight')}${col('side', 'Sidebar')}${col('inc', 'Income (IN)')}${col('exp', 'Expense (OUT)')}</div><span class="hint">Original colors wapis lene ke liye neeche “Reset to default” dabayein.</span>`)}
  ${sec('Look &amp; layout', `<div class="grid g2">
    <div class="field"><label>Font</label>${sel('font', [['system', 'Default (system)'], ['serif', 'Serif (Georgia)'], ['classic', 'Trebuchet'], ['arial', 'Arial'], ['mono', 'Monospace']], c.font)}</div>
    <div class="field"><label>Default theme</label>${sel('theme', [['auto', 'Follow device'], ['light', 'Light'], ['dark', 'Dark']], c.theme)}</div>
    <div class="field"><label>Table spacing</label>${sel('density', [['compact', 'Compact'], ['normal', 'Normal'], ['roomy', 'Roomy']], c.density)}</div>
    <div class="field"><label>Sidebar style (desktop)</label>${sel('side_style', [['left', 'Left (normal)'], ['right', 'Right'], ['slim', 'Patli: sirf icons'], ['top', 'Oopar bar']], c.side_style)}</div>
    <div class="field"><label><input type="checkbox" name="shadow" ${c.shadow ? 'checked' : ''}> Card shadows</label></div>
    <div class="field"><label><input type="checkbox" name="anim_off" ${c.anim_off ? 'checked' : ''}> Animations band karein</label><span class="hint">Slide, fade aur chart animations sab band (tez / purane phone ke liye achha).</span></div>
    ${rng('size', 'Interface size (%)', 85, 125, 5)}${rng('radius', 'Corner roundness (px)', 0, 24, 1)}${rng('side_w', 'Sidebar width (px, desktop)', 200, 320, 4)}</div>`)}
  ${sec('Buttons, cards &amp; background', `<div class="grid g2">
    <div class="field"><label>Button style</label>${sel('btn_style', [['default', 'Normal'], ['pill', 'Gol (pill)'], ['outline', 'Outline (khali andar se)'], ['gradient', 'Gradient']], c.btn_style)}</div>
    <div class="field"><label>Card style</label>${sel('card_style', [['default', 'Normal'], ['flat', 'Saada (bina shadow)'], ['bordered', 'Mota border'], ['raised', 'Ubhra hua (gehri shadow)'], ['accent', 'Oopar rang ki patti']], c.card_style)}</div>
    <div class="field"><label>Background pattern</label>${sel('bg_pattern', [['none', 'Koi nahi'], ['dots', 'Dots'], ['grid', 'Grid'], ['lines', 'Lines'], ['diagonal', 'Tirchhi lines']], c.bg_pattern)}</div></div>`)}
  ${sec('Summary page', `<p class="hint" style="margin-top:0">Har card / graph dikhana ya chhupana aur tarteeb (1 sab se oopar). Table poori chaudai mein hi aati hai. Save ke baad Summary page par nazar aata hai.</p>
    <div class="tbl-wrap"><table class="tbl"><thead><tr><th>Section</th><th>Position</th><th></th></tr></thead><tbody>${sumOrder().map((k, i) => `<tr><td>${esc((SUM_SECTIONS.find(([x]) => x === k) || [k, k])[1])}</td><td><input class="input" type="number" min="1" max="9" name="so_${k}" value="${i + 1}" style="width:76px"></td><td><label class="hint"><input type="checkbox" name="sh_${k}" ${(c.sum_hide || []).includes(k) ? 'checked' : ''}> Hide</label></td></tr>`).join('')}</tbody></table></div>
    <div class="grid g2" style="margin-top:14px">
    <div class="field"><label>Default period: kahan se shuru ho</label>${sel('summary_start', [['first', 'Pehli entry se'], ['month', 'Is mahine se'], ['year', 'Is saal (January) se'], ['fy', 'Mali saal se']], c.summary_start)}</div>
    <div class="field"><label>Mali saal ka pehla mahina</label>${sel('fy', ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'].map((m, i) => [String(i + 1), m]), c.fy)}</div>
    <div class="field"><label>Kitne mahine dikhayein</label>${sel('sum_months', [['6', '6 mahine'], ['12', '12 mahine'], ['13', '13 mahine (normal)'], ['24', '24 mahine']], String(c.sum_months))}</div></div>`)}
  ${sec('Tables', `<div class="grid g2">
    <div class="field"><label>Rows ke rang</label>${sel('tbl_rows', [['none', 'Saade'], ['zebra', 'Ek chhor ek (zebra)'], ['inout', 'IN hara / OUT lal']], c.tbl_rows)}</div>
    <div class="field"><label>Default sort (Exp &amp; Inc)</label>${sel('tbl_sort', [['newest', 'Naya pehle'], ['oldest', 'Purana pehle']], c.tbl_sort)}</div></div>
    <div class="field"><label><input type="checkbox" name="tbl_sticky" ${c.tbl_sticky ? 'checked' : ''}> Header oopar jama rahe (table scroll hone par)</label></div>
    <div class="field"><label>Exp &amp; Inc table ke columns (tick = dikhao)</label><div style="display:flex;gap:16px;flex-wrap:wrap">${TBL_COLS.map(([k, t]) => `<label style="display:flex;gap:6px;align-items:center"><input type="checkbox" name="tc_${k}" ${(c.tbl_cols_off || []).includes(k) ? '' : 'checked'}> ${t}</label>`).join('')}</div><span class="hint">Description, IN, OUT aur edit / delete buttons hamesha dikhte hain.</span></div>`)}
  ${sec('Menu', `<p class="hint" style="margin-top:0">Naam badlein (khali = original), icon ya emoji chunein (emoji likhein to wohi dikhega), tarteeb number se (1 sab se oopar), ya page chhupa dein.</p><div class="tbl-wrap"><table class="tbl"><thead><tr><th></th><th>Name</th><th>Icon / emoji</th><th>Position</th><th></th></tr></thead><tbody>${menu}</tbody></table></div>`)}
  ${sec('Features on / off', `<p class="hint" style="margin-top:0">Tick = on. Band karne par sirf screen se hat-ta hai, data aur balance ka hisab wahi rehta hai. Ye security nahi hai.</p><div class="grid g2">${FEATS.map(([k, t]) => `<label style="display:flex;gap:8px;align-items:center"><input type="checkbox" name="f_${k}" ${feat(k) ? 'checked' : ''}> <span>${t}</span></label>`).join('')}</div>`)}
  ${sec('Themes &amp; dark mode colors', `<div class="page-actions" style="margin:0 0 12px"><select class="input" id="preset-sel" style="width:auto">${Object.entries(PRESETS).map(([k, v]) => `<option value="${k}">${v.name}</option>`).join('')}</select><button type="button" class="btn" data-act="theme-preset">Apply theme</button></div>
    <p class="hint" style="margin-top:0">Dark mode ke liye alag colors (khali/default = light wale hi chalte hain):</p><div class="grid g3">${col('dbrand', 'Dark: main color')}${col('dbrand2', 'Dark: highlight')}${col('dside', 'Dark: sidebar')}</div>`)}
  ${sec('Logo &amp; login page', `<div class="grid g2">
    <div class="field"><label>Logo (100 KB tak)</label><img id="pv-logo" alt="" src="${esc(c.logo)}" style="max-height:48px;display:${c.logo ? 'block' : 'none'};margin-bottom:6px"><input type="hidden" name="logo" value="${esc(c.logo)}"><input type="file" id="logo-file" accept="image/png,image/jpeg,image/webp,image/gif,image/svg+xml"><button type="button" class="btn sm" data-act="img-clear" data-k="logo" style="margin-top:6px">Remove logo</button></div>
    <div class="field"><label>Login page picture (100 KB tak)</label><img id="pv-login_img" alt="" src="${esc(c.login_img)}" style="max-height:48px;display:${c.login_img ? 'block' : 'none'};margin-bottom:6px"><input type="hidden" name="login_img" value="${esc(c.login_img)}"><input type="file" id="login-img-file" accept="image/png,image/jpeg,image/webp,image/gif,image/svg+xml"><button type="button" class="btn sm" data-act="img-clear" data-k="login_img" style="margin-top:6px">Remove picture</button></div>
    ${col('login_bg', 'Login page background colour')}</div>`)}
  ${sec('Words (alfaaz badlein)', `<p class="hint" style="margin-top:0">Screen par ye lafz apne naam se badal jayenge (Urdu ya Roman Urdu bhi chalega). Excel files ke andar ke naam nahi badalte.</p><div class="grid g2">${Object.entries(WORDS_ORIG).map(([k, o]) => `<div class="field"><label>${o}</label><input class="input" name="w_${k}" value="${esc((c.words || {})[k] || '')}" placeholder="${o}"></div>`).join('')}</div>`)}
  ${sec('Defaults &amp; mobile', `<div class="grid g2">
    <div class="field"><label>Login ke baad pehla page</label>${sel('home', [['', 'Automatic'], ...orderedRoutes().map((x) => [x.id, rLabel(x)])], c.home)}</div>
    <div class="field"><label><input type="checkbox" name="bnav" ${c.bnav !== false ? 'checked' : ''}> Phone par neeche menu bar</label></div></div>`)}
  ${sec('Numbers, dates &amp; privacy', `<div class="grid g2">
    <div class="field"><label>Number commas</label>${sel('numfmt', [['intl', '100,000 (aam)'], ['indian', '1,00,000 (lakh / crore)']], c.numfmt)}</div>
    <div class="field"><label>Currency position</label>${sel('curpos', [['before', 'Rs 100 (pehle)'], ['after', '100 Rs (baad mein)']], c.curpos)}</div>
    <div class="field"><label>Decimals</label>${sel('dec', [['auto', 'Auto'], ['0', 'Koi nahi (0)'], ['2', 'Hamesha 2']], c.dec)}</div>
    <div class="field"><label>Date format</label>${sel('datefmt', [['text', '14 Dec 2026'], ['num', '14-12-2026'], ['iso', '2026-12-14']], c.datefmt)}</div>
    <div class="field"><label>Auto logout (minutes, 0 = band)</label><input class="input" type="number" min="0" max="240" name="idle" value="${Number(c.idle) || 0}"></div></div>
    <span class="hint">Oopar bar ka 👁 button sab amounts ✱✱✱ kar deta hai (sirf is device par).</span>`)}
  ${sec('Settings history &amp; file', `<div class="page-actions" style="margin:0 0 10px"><button type="button" class="btn" data-act="site-export">Export settings (file)</button><button type="button" class="btn" data-act="site-import">Import settings (file)</button><input type="file" id="cfg-file" accept="application/json,.json" hidden></div>
    ${(S.siteHist || []).length ? `<div class="field"><label>Purane versions</label><select class="input" id="hist-sel">${S.siteHist.map((h, i) => `<option value="${i}">${esc(new Date(h.at).toLocaleString())} – ${esc(h.by || '')}</option>`).join('')}</select></div><button type="button" class="btn" data-act="hist-restore">Load this version</button> <span class="hint">Load karne ke baad Save dabayein.</span>` : '<span class="hint">Abhi koi purana version nahi. Har Save par purani setting yahan jama hoti hai (aakhri 10).</span>'}`)}
  ${sec('Custom CSS (advanced)', `<textarea class="input" name="css" rows="8" spellcheck="false" placeholder=".card { border-width: 2px; }" style="font-family:ui-monospace,Menlo,Consolas,monospace">${esc(c.css)}</textarea><span class="hint">Ye CSS sab users ko dikhti hai. Koi password ya secret yahan na likhein. Agar site kharab ho jaye to address ke aakhir mein <b>?safe=1</b> laga kar kholein.</span>`)}
  <div class="page-actions"><button class="btn primary" type="submit">Save settings</button><button type="button" class="btn" data-act="site-cancel">Undo preview</button><span class="spacer"></span><button type="button" class="btn danger" data-act="site-reset">Reset to default</button></div>
  </form>`;
}

function siteRead(form) {
  const fd = new FormData(form), g = (n) => String(fd.get(n) ?? '').trim(), c = cfgMerge({});
  c.name = g('name') || CFG_DEF.name; c.tag = g('tag'); c.cur = g('cur') || CFG_DEF.cur;
  c.login_title = g('login_title') || CFG_DEF.login_title; c.login_text = g('login_text') || CFG_DEF.login_text;
  for (const k of Object.keys(COLOR_DEF)) { const x = g(k).toLowerCase(); c[k] = isHex(x) && x !== COLOR_DEF[k] ? x : ''; }
  c.font = Object.prototype.hasOwnProperty.call(FONTS, g('font')) ? g('font') : 'system';
  c.theme = ['light', 'dark'].includes(g('theme')) ? g('theme') : 'auto';
  c.density = ['compact', 'roomy'].includes(g('density')) ? g('density') : 'normal';
  c.shadow = fd.has('shadow');
  c.size = Number(g('size')) || 100; c.radius = Number.isFinite(Number(g('radius'))) ? Number(g('radius')) : 14; c.side_w = Number(g('side_w')) || 248;
  c.css = String(fd.get('css') || '').slice(0, 20000);
  c.numfmt = g('numfmt') === 'indian' ? 'indian' : 'intl'; c.curpos = g('curpos') === 'after' ? 'after' : 'before';
  c.dec = ['0', '2'].includes(g('dec')) ? g('dec') : 'auto'; c.datefmt = ['num', 'iso'].includes(g('datefmt')) ? g('datefmt') : 'text';
  c.idle = Math.min(240, Math.max(0, Math.round(Number(g('idle')) || 0)));
  c.logo = isImg(g('logo')) ? g('logo') : ''; c.login_img = isImg(g('login_img')) ? g('login_img') : '';
  c.words = {}; for (const k of Object.keys(WORDS_ORIG)) { const w = g(`w_${k}`).slice(0, 40); if (w && w !== WORDS_ORIG[k]) c.words[k] = w; }
  c.home = ROUTES.some((x) => x.id === g('home')) ? g('home') : '';
  c.summary_start = ['month', 'year', 'fy'].includes(g('summary_start')) ? g('summary_start') : 'first';
  c.fy = Math.min(12, Math.max(1, Number(g('fy')) || 1)); c.bnav = fd.has('bnav');
  c.side_style = SIDE_STYLES.includes(g('side_style')) ? g('side_style') : 'left';
  c.btn_style = BTN_STYLES.includes(g('btn_style')) ? g('btn_style') : 'default';
  c.card_style = CARD_STYLES.includes(g('card_style')) ? g('card_style') : 'default';
  c.bg_pattern = PATTERNS.includes(g('bg_pattern')) ? g('bg_pattern') : 'none';
  c.tbl_rows = ROW_STYLES.includes(g('tbl_rows')) ? g('tbl_rows') : 'none';
  c.tbl_sort = g('tbl_sort') === 'oldest' ? 'oldest' : 'newest'; c.tbl_sticky = fd.has('tbl_sticky'); c.anim_off = fd.has('anim_off');
  c.sum_months = [6, 12, 13, 24].includes(Number(g('sum_months'))) ? Number(g('sum_months')) : 13;
  if (SUM_SECTIONS.some(([k]) => fd.has(`so_${k}`))) {
    c.sum_order = SUM_SECTIONS.map(([k], i) => [k, Number(g(`so_${k}`)) || 99, i]).sort((a, b) => a[1] - b[1] || a[2] - b[2]).map((x) => x[0]);
    c.sum_hide = SUM_SECTIONS.map(([k]) => k).filter((k) => fd.has(`sh_${k}`));
  }
  c.tbl_cols_off = TBL_COLS.map(([k]) => k).filter((k) => !fd.has(`tc_${k}`));
  c.feat = {}; for (const [k] of FEATS) if (!fd.has(`f_${k}`)) c.feat[k] = false;
  for (const x of ROUTES) {
    const label = g(`ml_${x.id}`), hidden = fd.has(`mh_${x.id}`) && !KEEP.includes(x.id), icon = ICONS[g(`mi_${x.id}`)] ? g(`mi_${x.id}`) : '', emoji = [...g(`me_${x.id}`).replace(/[<>"'&]/g, '')].slice(0, 4).join('');
    if (label || hidden || icon || emoji) c.menu[x.id] = { label, hidden, icon, emoji };
  }
  c.order = [...ROUTES].sort((a, b) => (Number(g(`mo_${a.id}`)) || 99) - (Number(g(`mo_${b.id}`)) || 99) || ROUTES.indexOf(a) - ROUTES.indexOf(b)).map((x) => x.id);
  return c;
}

FORMS.siteSave = async (form) => {
  const c = siteRead(form), btn = form.querySelector('button[type=submit]');
  btn.disabled = true;
  const { error } = await sb.from('app_settings').upsert({ key: 'site', value: c, updated_at: new Date().toISOString() });
  btn.disabled = false;
  if (error) return showErr('s-err', /app_settings/.test(error.message) ? 'Settings table nahi mili: supabase-schema-update.sql ka aakhri hissa Supabase SQL Editor mein run karein.' : error.message);
  try { const list = [{ at: new Date().toISOString(), by: S.profile?.full_name || loginName(S.user?.email), cfg: CFG }, ...(S.siteHist || [])].slice(0, 10); await sb.from('app_settings').upsert({ key: 'site_hist', value: { list }, updated_at: new Date().toISOString() }); S.siteHist = list; } catch { /* history is optional */ }
  CFG = cfgMerge(c);
  store.set('hk-cfg', JSON.stringify(c));
  applyCfg(CFG); applyTheme();
  logAct('edit', 'site settings', 'Admin panel');
  renderApp();
  toast('Settings saved. Sab users ko nazar aayengi.');
};

const sitePreview = (e) => {
  const f = e.target.closest && e.target.closest('form[data-form=siteSave]');
  if (!f) return;
  if (e.target.type === 'range') { const o = $(`#o-${e.target.name}`); if (o) o.textContent = e.target.value; }
  applyCfg(siteRead(f));
};

document.addEventListener('input', sitePreview);

document.addEventListener('change', sitePreview);

async function loadSiteHist() {
  S.siteHist = [];
  try { const { data } = await sb.from('app_settings').select('value').eq('key', 'site_hist').maybeSingle(); S.siteHist = (data && data.value && data.value.list) || []; } catch { /* ignore */ }
  if (S.route === 'site') renderApp();
}

document.addEventListener('change', (e) => {
  const t = e.target;
  if (!t || !/^(logo|login-img)-file$/.test(t.id || '')) return;
  const f = t.files && t.files[0];
  if (!f) return;
  if (!/^image\/(png|jpeg|webp|gif|svg\+xml)$/.test(f.type)) { toast('Sirf PNG, JPG, WEBP, GIF ya SVG image chalegi.', 'error'); t.value = ''; return; }
  if (f.size > 102400) { toast('Image 100 KB se chhoti honi chahiye.', 'error'); t.value = ''; return; }
  const rd = new FileReader();
  rd.onload = () => {
    const form = t.closest('form'), k = t.id === 'logo-file' ? 'logo' : 'login_img', h = form && form.elements[k];
    if (!h) return;
    h.value = String(rd.result);
    const pv = $(`#pv-${k}`); if (pv) { pv.src = h.value; pv.style.display = 'block'; }
    applyCfg(siteRead(form));
  };
  rd.readAsDataURL(f);
});

Object.assign(ACTIONS, {
'site-cancel'() { applyCfg(CFG); renderApp(); },
'site-reset'() {
    modal(`${modalHead('Reset to default design?')}<div class="modal-b"><p style="margin:0">Naam, colors, menu aur CSS sab original par wapis chale jayenge (sab users ke liye). Aap ka data nahi chhuta jata.</p></div>
      <div class="modal-f"><button class="btn" data-act="close-modal">Cancel</button><button class="btn primary" data-act="confirm-site-reset">Reset</button></div>`);
  },
'site-export'() { download(`site-settings-${L.todayStr()}.json`, new Blob([JSON.stringify(CFG, null, 2)], { type: 'application/json' })); },
'site-import'() { const f = $('#cfg-file'); if (f) f.click(); },
'hist-restore'() {
    const h = (S.siteHist || [])[Number(($('#hist-sel') || {}).value)];
    if (!h) return;
    CFG = cfgMerge(h.cfg); applyCfg(CFG); applyTheme(); renderApp();
    toast('Version load ho gaya. Pakka karne ke liye Save dabayein.');
  },
'theme-preset'(el) {
    const form = el.closest('form'), pr = PRESETS[($('#preset-sel') || {}).value];
    if (!form || !pr) return;
    for (const k of ['brand', 'brand2', 'side', 'inc', 'exp', 'dbrand', 'dbrand2', 'dside']) {
      const inp = form.elements[k]; if (inp) inp.value = (pr.l[k] || pr.d[k]) || COLOR_DEF[k];
    }
    applyCfg(siteRead(form));
    toast('Theme laga diya. Pakka karne ke liye Save dabayein.');
  },
'img-clear'(el) {
    const form = el.closest('form'), k = el.dataset.k;
    if (form && form.elements[k]) form.elements[k].value = '';
    const pv = $(`#pv-${k}`); if (pv) { pv.removeAttribute('src'); pv.style.display = 'none'; }
    if (form) applyCfg(siteRead(form));
  },
});
