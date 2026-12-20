/* Code editor (fixed part of the app, not editable from inside the app). Admin only. */
function codeErrBox(id, err) {
  const msg = String((err && err.message) || err);
  return `<div class="card"><div class="card-b"><h3 style="margin-top:0">Is page mein error aa gaya</h3>
    <p class="muted">${esc(msg)}</p>
    ${isAdmin() ? `<div style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn primary" data-act="code-edit" data-page="${esc(id)}">Code theek karein</button><button class="btn" data-act="code-reset" data-page="${esc(id)}">Original code par wapas</button></div>` : '<p class="muted">Admin ko batayein.</p>'}</div></div>`;
}
const codeTitle = (id) => { const x = ROUTES.find((r) => r.id === id); return x ? rLabel(x) : id; };
function codeSrcLine(id) {
  const i = (K.CODE.info[id] || {});
  if (i.from === 'db') return `Abhi chal raha code: <b>Supabase version ${i.version}</b>`;
  if (i.bad) return `<span style="color:var(--out)">Saved code (v${i.dbVersion}) chal nahi saka: ${esc(i.bad)}. Abhi original code chal raha hai.</span>`;
  return 'Abhi chal raha code: <b>original</b> (abhi tak koi change save nahi hui)';
}
Object.assign(ACTIONS, {
  async 'code-edit'(el, e) {
    if (e) e.preventDefault();
    if (!isAdmin()) return;
    const id = el.dataset.page;
    modal(`<div class="modal-h"><h2>${esc(codeTitle(id))} – code</h2><button type="button" class="btn icon" data-act="close-modal" aria-label="Close">${ico('x')}</button></div>
      <div class="modal-b">
        <p class="hint" style="margin-top:0">${codeSrcLine(id)}<br>Naya code paste karein aur Save dabayein. Sirf yeh page badlega. Save se pehle code ki ghalti check hoti hai.</p>
        <textarea id="code-ta" class="input" spellcheck="false" style="width:100%;min-height:52vh;font:12px/1.45 ui-monospace,Consolas,monospace;white-space:pre;overflow:auto"></textarea>
        <p id="code-err" style="color:var(--out);margin:8px 0 0"></p>
        <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin-top:10px"><select id="code-hist" class="input" style="max-width:280px"><option value="">Purane versions…</option></select><button type="button" class="btn sm" data-act="code-load-ver">Yeh version lo</button></div>
      </div>
      <div class="modal-f"><button type="button" class="btn" data-act="code-copy">Copy code</button><button type="button" class="btn" data-act="code-reset" data-page="${esc(id)}">Original par wapas</button><button type="button" class="btn primary" data-act="code-save" data-page="${esc(id)}">Save</button></div>`, true);
    $('#code-ta').value = K.CODE.current[id] || '';
    const { data } = await sb.from('page_code_history').select('id,version,saved_at').eq('page_id', id).order('saved_at', { ascending: false }).limit(20);
    const sel = $('#code-hist');
    if (sel) (data || []).forEach((h) => { const o = document.createElement('option'); o.value = h.id; o.textContent = `v${h.version} – ${new Date(h.saved_at).toLocaleString()}`; sel.appendChild(o); });
  },
  async 'code-load-ver'() {
    const v = ($('#code-hist') || {}).value; if (!v) return;
    const { data, error } = await sb.from('page_code_history').select('code').eq('id', v).single();
    if (error) { $('#code-err').textContent = error.message; return; }
    $('#code-ta').value = data.code;
    toast('Version load ho gaya. Pakka karne ke liye Save dabayein.');
  },
  async 'code-copy'() {
    try { await navigator.clipboard.writeText($('#code-ta').value); toast('Code copy ho gaya'); } catch { $('#code-ta').select(); toast('Select ho gaya, Ctrl+C dabayein'); }
  },
  async 'code-save'(el) {
    const id = el.dataset.page, code = $('#code-ta').value, err = $('#code-err');
    err.textContent = '';
    if (!code.trim()) { err.textContent = 'Code khali hai.'; return; }
    try { K.CODE.compile(id, code); } catch (x) { err.textContent = `Code mein ghalti hai, save nahi hua: ${x.message}`; return; }
    el.disabled = true;
    let r = await sb.from('page_code').update({ code }).eq('page_id', id).select('page_id');
    if (!r.error && !(r.data && r.data.length)) r = await sb.from('page_code').insert({ page_id: id, code }).select('page_id');
    if (r.error) { el.disabled = false; err.textContent = r.error.message; return; }
    toast('Save ho gaya. Page reload ho raha hai…');
    setTimeout(() => location.reload(), 700);
  },
  'code-reset'(el, e) {
    if (e) e.preventDefault();
    const id = el.dataset.page;
    modal(`<div class="modal-h"><h2>Original code par wapas?</h2></div><div class="modal-b"><p style="margin:0"><b>${esc(codeTitle(id))}</b> ka saved code hat jayega aur original code chalega. Purane versions history mein mehfooz rahenge.</p></div>
      <div class="modal-f"><button type="button" class="btn" data-act="close-modal">Cancel</button><button type="button" class="btn primary" data-act="code-reset-go" data-page="${esc(id)}">Wapas karein</button></div>`);
  },
  async 'code-reset-go'(el) {
    const { error } = await sb.from('page_code').delete().eq('page_id', el.dataset.page);
    if (error) { toast(error.message, 'error'); return; }
    toast('Original code wapas aa gaya. Reload ho raha hai…');
    setTimeout(() => location.reload(), 700);
  },
});
