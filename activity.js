/* activity */
async function loadActivity() {
  S.activityLoading = true;
  const { data, error } = await sb.from('activity_log').select('*').order('created_at', { ascending: false }).limit(300);
  S.activity = error ? [] : (data || []);
  S.activityErr = error ? error.message : '';
  S.activityLoading = false;
  if (S.route === 'activity') renderApp();
}

function activityPage() {
  if (S.activity === null) return '<div class="boot" style="min-height:40vh"><div class="spinner"></div></div>';
  const badge = { add: 'in', edit: 'warn', delete: 'out', restore: 'in', purge: 'out' };
  const word = { add: 'Added', edit: 'Edited', delete: 'Deleted', restore: 'Restored', purge: 'Deleted forever' };
  const pad = (n) => String(n).padStart(2, '0');
  const when = (iso) => { const d = new Date(iso); return `${fmtDate(`${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`)} · ${pad(d.getHours())}:${pad(d.getMinutes())}`; };
  const rows = S.activity.map((a) => `<tr><td style="white-space:nowrap">${when(a.created_at)}</td><td><b>${esc(a.actor_name || '')}</b></td><td><span class="badge ${badge[a.action] || ''}">${esc(word[a.action] || a.action)}</span></td><td>${esc(a.entity)}</td><td class="desc">${esc(a.summary || '')}</td></tr>`).join('');
  return `
  ${S.activityErr ? `<div class="err">${esc(S.activityErr)}</div>` : ''}
  <p class="lead">Diamond Car Zone mein kisne kya kiya: car, investment, profit diya aur gari ki payments. Sirf admin ye page dekh sakta hai. Latest 300 entries.</p>
  <section class="card">${S.activity.length ? `<div class="tbl-wrap"><table class="tbl"><thead><tr><th>When</th><th>Who</th><th>Action</th><th>Type</th><th>Details</th></tr></thead><tbody>${rows}</tbody></table></div>` : emptyBox('Nothing recorded yet', 'Changes you make in Diamond Car Zone from now on will be listed here.')}</section>`;
}
