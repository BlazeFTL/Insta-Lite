(() => {
  if (window.__ftl) return;
  window.__ftl = 1;
  const parse = JSON.parse, KEY = 'xdt_api__v1__feed__timeline__connection';
  const isAd = n => n && (n.ad || n.media?.injected || n.media?.ad_id);
  const clean = o => {
    if (!o || typeof o !== 'object') return;
    for (const k in o) {
      const v = o[k];
      if (k.startsWith(KEY) && v?.edges) v.edges = v.edges.filter(e => !isAd(e?.node));
      else clean(v);
    }
  };
  JSON.parse = function (t, r) {
    const o = parse.call(this, t, r);
    if (typeof t === 'string' && t.includes(KEY)) clean(o);
    return o;
  };
  const blocked = /\/ajax\/(bz|qm)|logging_client_events/;
  const beacon = navigator.sendBeacon.bind(navigator);
  navigator.sendBeacon = (u, d) => blocked.test(u) || beacon(u, d);
  try { localStorage.setItem('ig_uta_b', 'true'); } catch {}
  window.__ftlSheet = () => {
    for (let e = document.elementFromPoint(innerWidth / 2, innerHeight - 5); e && e !== document.body; e = e.parentElement) {
      const r = e.getBoundingClientRect();
      if (r.top > 24 && r.height > innerHeight * 0.3 && r.width > innerWidth * 0.95 && parseFloat(getComputedStyle(e).borderTopLeftRadius) > 0)
        return r.top / innerHeight;
    }
    const d = [...document.querySelectorAll('[role="dialog"]')].filter(e => e.getClientRects().length).pop();
    const top = d ? d.getBoundingClientRect().top : 0;
    return top > 24 ? top / innerHeight : 0;
  };
  let pending = 0;
  const fit = () => {
    pending = 0;
    for (const img of document.querySelectorAll('article img[style*="object-fit"]')) {
      if (img.offsetWidth < 200) continue;
      const a = img.closest('article'), full = a.offsetWidth;
      let box = img;
      while (box.parentElement !== a && box.parentElement.offsetWidth < full - 8) box = box.parentElement;
      const w = box.offsetWidth;
      if (box.dataset.ftlFit || w < 200 || w >= full - 8 || box.getBoundingClientRect().left - a.getBoundingClientRect().left > 2) continue;
      const k = full / w;
      box.dataset.ftlFit = 1;
      box.style.transformOrigin = '0 0';
      box.style.transform = `scale(${k})`;
      box.style.marginBottom = `${box.offsetHeight * (k - 1)}px`;
    }
  };
  new MutationObserver(() => { pending ||= setTimeout(fit, 300); }).observe(document, { childList: true, subtree: true });
  const css = () => {
    const s = document.createElement('style');
    s.textContent = '*{-webkit-tap-highlight-color:transparent}';
    document.documentElement.appendChild(s);
  };
  document.documentElement ? css() : addEventListener('DOMContentLoaded', css);
})();
