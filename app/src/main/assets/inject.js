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
  let last, at = 0;
  window.__ftlBack = () => {
    const d = [...document.querySelectorAll('[role="dialog"]')]
      .filter(e => e.getClientRects().length && getComputedStyle(e).visibility !== 'hidden').pop();
    if (!d || (d === last && Date.now() - at < 3000)) return false;
    last = d;
    at = Date.now();
    const close = d.querySelector('[aria-label="Close"]')?.closest('button,[role="button"]');
    if (close) {
      close.click();
      return true;
    }
    let t = d.contains(document.activeElement) ? document.activeElement : d;
    while (t !== document.activeElement && t.firstElementChild) t = t.firstElementChild;
    t.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', code: 'Escape', keyCode: 27, which: 27, bubbles: true }));
    setTimeout(() => {
      const top = last.getBoundingClientRect().top;
      if (!last.isConnected || top < 20) return;
      const x = innerWidth / 2, y = top / 2, m = document.elementFromPoint(x, y);
      for (const n of ['pointerdown', 'mousedown', 'pointerup', 'mouseup', 'click'])
        m?.dispatchEvent(new (n[0] === 'p' ? PointerEvent : MouseEvent)(n, { bubbles: true, clientX: x, clientY: y }));
    }, 300);
    return true;
  };
  const css = () => {
    const s = document.createElement('style');
    s.textContent = '*{-webkit-tap-highlight-color:transparent}';
    document.documentElement.appendChild(s);
  };
  document.documentElement ? css() : addEventListener('DOMContentLoaded', css);
})();
