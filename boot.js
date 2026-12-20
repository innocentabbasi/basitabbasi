/* boot */
sb.auth.onAuthStateChange((event) => {
  if (event === 'SIGNED_OUT') {
    setTimeout(() => {
      S.user = null; S.profile = null; S.cats = []; S.txns = []; S.rows = []; S.cars = []; S.invest = []; S.invHist = []; S.payments = []; S.carPay = []; S.bin = { cars: [], inv: [], pay: [], cpay: [] }; S.activity = null; DM.rows = null; DM.counts = {}; S.invErr = ''; S.payErr = ''; S.bizErr = '';
      S.admin = { users: null, loading: false, error: '' };
      applyPerms();
      S.ui.f = {}; S.ui.pages = {}; S.ui.summaryStart = '';
      closeModal();
      renderLogin();
    }, 0);
  }
});

(async function boot() {
  applyCfg(CFG);
  applyTheme();
  loadCfg();
  window.matchMedia('(prefers-color-scheme: dark)').addEventListener?.('change', () => { if (S.user && S.profile && !store.get('hk-theme')) renderApp(); });
  const { data: { session } } = await sb.auth.getSession();
  if (!session) return renderLogin();
  S.user = session.user;
  await loadAll();
})();
