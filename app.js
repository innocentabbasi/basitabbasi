// Loader: runs the fixed core, then every page (page code comes from Supabase `page_code` when an
// admin saved a new version, otherwise from the original file in /pages). Nothing here needs editing.
import { SUPABASE_URL, SUPABASE_KEY } from './config.js';
import * as L from './logic.js';

const PAGES = ['summary', 'transactions', 'loans', 'cars', 'categories', 'bin', 'activity', 'admin', 'data', 'site', 'settings'];
const K = Object.create(null); // shared registry: every chunk reads/writes the app's names through it
Object.assign(K, { L, SUPABASE_URL, SUPABASE_KEY });

const getText = async (u) => { const r = await fetch(u, { cache: 'no-cache' }); if (!r.ok) throw new Error(`${u} (${r.status})`); return r.text(); };

async function getRows() {
  const out = {};
  try {
    const ctl = new AbortController(); const t = setTimeout(() => ctl.abort(), 5000);
    const r = await fetch(`${SUPABASE_URL}/rest/v1/page_code?select=page_id,code,version`, { headers: { apikey: SUPABASE_KEY, Authorization: `Bearer ${SUPABASE_KEY}` }, signal: ctl.signal });
    clearTimeout(t);
    if (r.ok) for (const x of await r.json()) out[x.page_id] = x;
  } catch { /* offline or table missing: the original code is used */ }
  return out;
}

const footer = (names) => '\n' + (names || []).map(([n, t]) => (t === 'fn'
  ? `try{K.${n}=${n};}catch(e){}`
  : `Object.defineProperty(K,'${n}',{get:function(){return ${n};},${t === 'let' ? `set:function(v){${n}=v;},` : ''}configurable:true,enumerable:true});`)).join('\n');

// compile = syntax check only (nothing runs); the returned function runs the chunk
const compile = (id, code, names) => new Function('K', `with(K){(function(){\n${code}\n${footer(names)}\n})();}\n//# sourceURL=hk-${id}.js`);

async function start() {
  const [core, boot, editor, manifest, rows, ...defs] = await Promise.all([
    getText('core.js'), getText('boot.js'), getText('editor.js'), getText('code-manifest.json').then(JSON.parse), getRows(),
    ...PAGES.map((p) => getText(`pages/${p}.js`)),
  ]);
  const defaults = {}; PAGES.forEach((p, i) => { defaults[p] = defs[i]; });
  const info = {}, current = {};
  K.CODE = { info, rows, defaults, current, compile: (id, code) => compile(id, code, manifest[id]) };

  compile('core', core, manifest.core)(K);
  compile('editor', editor, [['codeErrBox', 'fn']])(K);
  for (const id of PAGES) {
    const row = rows[id];
    if (row) {
      try { const fn = compile(id, row.code, manifest[id]); fn(K); info[id] = { from: 'db', version: row.version }; current[id] = row.code; continue; } catch (e) {
        console.error(`Page "${id}": saved code failed, original code used.`, e);
        info[id] = { from: 'default', bad: String((e && e.message) || e), dbVersion: row.version };
      }
    } else info[id] = { from: 'default' };
    compile(id, defaults[id], manifest[id])(K); current[id] = defaults[id];
  }
  compile('boot', boot, [])(K);
}

start().catch((e) => {
  console.error(e);
  const app = document.getElementById('app');
  if (app) app.innerHTML = `<div style="padding:32px;font-family:system-ui"><h2>App load nahi ho saki</h2><p>${String((e && e.message) || e).replace(/[<&]/g, ' ')}</p><button onclick="location.reload()">Dobara koshish karein</button></div>`;
});
