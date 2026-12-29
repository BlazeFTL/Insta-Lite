(() => {
  if (window.__ftl) return;
  window.__ftl = 1;
  const parse = JSON.parse, KEY = 'xdt_api__v1__feed__timeline__connection';
  const media = new Map();
  const isAd = n => n && (n.ad || n.media?.injected || n.media?.ad_id);
  const clean = o => {
    if (!o || typeof o !== 'object') return;
    for (const k in o) {
      const v = o[k];
      if (k.startsWith(KEY) && v?.edges) v.edges = v.edges.filter(e => !isAd(e?.node));
      else clean(v);
    }
  };
  const nodes = m => m.carousel_media?.length ? m.carousel_media : [m];
  const best = l => l?.length ? l.reduce((a, b) => b.width * b.height > a.width * a.height ? b : a) : null;
  const isVid = n => n.media_type === 2 || !!n.video_versions?.length;
  const urlOf = n => (isVid(n) ? best(n.video_versions) : best(n.image_versions2?.candidates))?.url;
  const thumbOf = n => best(n.image_versions2?.candidates)?.url || '';
  const usable = m => nodes(m).every(urlOf);
  const collect = o => {
    if (!o || typeof o !== 'object') return;
    if (typeof o.code === 'string' && (o.image_versions2 || o.video_versions || o.carousel_media)) {
      if (!media.has(o.code) || usable(o)) media.set(o.code, o);
    }
    for (const k in o) collect(o[k]);
  };
  JSON.parse = function (t, r) {
    const o = parse.call(this, t, r);
    if (typeof t === 'string') {
      if (t.includes(KEY)) clean(o);
      if (t.includes('"image_versions2"')) collect(o);
    }
    return o;
  };
  const blocked = /\/ajax\/(bz|qm)|logging_client_events/;
  const beacon = navigator.sendBeacon.bind(navigator);
  navigator.sendBeacon = (u, d) => blocked.test(u) || beacon(u, d);
  try { localStorage.setItem('ig_uta_b', 'true'); } catch {}

  const ABC = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
  const codeOf = h => h?.match(/\/(?:p|reels?|tv)\/(?!audio\/)([\w-]{5,})/)?.[1];
  const toId = c => [...(c.length > 28 ? c.slice(0, -28) : c)].reduce((n, ch) => n * 64n + BigInt(ABC.indexOf(ch)), 0n).toString();
  const toCode = id => { let n = BigInt(id), s = ''; while (n) { s = ABC[Number(n % 64n)] + s; n /= 64n; } return s; };
  const get = async code => {
    let m = media.get(code);
    if (m && usable(m)) return m;
    const r = await fetch(`/api/v1/media/${toId(code)}/info/`, { credentials: 'include', headers: {
      'X-IG-App-ID': '936619743392459',
      'X-Requested-With': 'XMLHttpRequest',
      'X-CSRFToken': document.cookie.match(/csrftoken=([^;]+)/)?.[1] || ''
    } });
    m = (await r.json()).items[0];
    media.set(code, m);
    return m;
  };

  const save = (m, list) => {
    const all = nodes(m), user = (m.user || m.owner)?.username || 'instagram';
    const d = new Date();
    const date = `${String(d.getDate()).padStart(2, '0')}${d.toLocaleString('en', { month: 'short' })}-${d.getFullYear()}`;
    for (const i of list) {
      const n = all[i], url = urlOf(n), vid = isVid(n);
      if (!url) continue;
      const type = vid ? (m.product_type === 'clips' ? 'Reel' : 'Video') : 'Photo';
      const ext = url.split('?')[0].match(/\.(\w{3,4})$/)?.[1] || (vid ? 'mp4' : 'jpg');
      const name = `${user}_${type}_${date}_${m.code}${all.length > 1 ? `_${i + 1}` : ''}.${ext}`;
      window.ftlSave?.postMessage(JSON.stringify({ url, user, name }));
    }
  };

  const el = (tag, cls, text) => {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text) e.textContent = text;
    return e;
  };
  let sheet, pass;
  const close = () => { sheet?.remove(); sheet = null; };
  const open = () => {
    close();
    sheet = el('div', 'ftl-o');
    document.documentElement.appendChild(sheet);
    return sheet;
  };
  const bar = (...items) => {
    const b = el('div', 'ftl-b');
    for (const [text, fn] of items) {
      const x = el('button', '', text);
      x.onclick = fn;
      b.append(x);
    }
    return b;
  };
  const pick = m => {
    const all = nodes(m), sel = new Set(all.keys()), o = open(), g = el('div', 'ftl-g');
    const b = bar(['Cancel', close], ['', () => { save(m, [...sel].sort((x, y) => x - y)); close(); }]);
    const label = () => { b.lastChild.textContent = `Download ${sel.size}`; };
    all.forEach((n, i) => {
      const img = el('img');
      img.src = thumbOf(n);
      img.onclick = () => {
        sel.has(i) ? sel.delete(i) : sel.add(i);
        img.classList.toggle('off', !sel.has(i));
        label();
      };
      g.append(img);
    });
    label();
    o.append(g, b);
  };
  const download = m => nodes(m).length > 1 ? pick(m) : save(m, [0]);

  const view = async (a, code) => {
    const o = open(), thumb = el('img');
    thumb.src = a.querySelector('img').src;
    o.append(thumb);
    const go = () => { close(); pass = true; a.click(); pass = false; };
    const m = await get(code).catch(() => null);
    if (o !== sheet) return;
    if (!m || !usable(m)) return go();
    const strip = el('div', 'ftl-s');
    for (const n of nodes(m)) {
      const vid = isVid(n), e = el(vid ? 'video' : 'img');
      if (vid) { e.controls = e.loop = e.playsInline = true; e.poster = thumbOf(n); }
      e.src = urlOf(n);
      strip.append(e);
    }
    const play = () => {
      const i = Math.round(strip.scrollLeft / (strip.clientWidth || 1));
      [...strip.children].forEach((e, k) => { if (e.play) k === i ? e.play().catch(() => {}) : e.pause(); });
    };
    strip.onscroll = play;
    const user = (m.user || m.owner)?.username || '';
    const cap = el('div', 'ftl-c', `${user} ${m.caption?.text || ''}`);
    o.replaceChildren(strip, cap, bar(['Back', close], ['Open post', go], ['Download', () => download(m)]));
    play();
  };

  const postCode = start => {
    const id = start.closest('[id^="clipsoverlay"]')?.id.match(/\d+/)?.[0];
    if (id) return toCode(id);
    const path = codeOf(location.pathname);
    for (let n = start.parentElement, i = 0; n && n !== document.body && i < 14; n = n.parentElement, i++) {
      const found = [...n.querySelectorAll('a[href]')].map(a => codeOf(a.getAttribute('href'))).filter(Boolean);
      if (found.length) return found.includes(path) ? path : found[0];
    }
    return path;
  };

  ['pointerdown', 'mousedown', 'touchstart', 'pointerup', 'mouseup', 'touchend'].forEach(t =>
    addEventListener(t, e => { if (e.target.closest?.('.ftl-dl')) e.stopPropagation(); }, { capture: true, passive: true }));

  addEventListener('click', e => {
    const b = e.target.closest?.('.ftl-dl');
    if (b) {
      e.preventDefault();
      e.stopPropagation();
      get(postCode(b)).then(download).catch(x => alert(`Download failed: ${x.message}`));
      return;
    }
    if (pass) return;
    const a = e.target.closest?.('main a[href]');
    if (!a || a.closest('article') || !a.querySelector('img')) return;
    const code = codeOf(a.getAttribute('href'));
    if (!code) return;
    e.preventDefault();
    e.stopPropagation();
    view(a, code);
  }, true);

  const ICON = '<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2.5V16M6.5 10.5 12 16l5.5-5.5M2.5 16v2.5a3 3 0 0 0 3 3h13a3 3 0 0 0 3-3V16"/></svg>';
  const OTHER = 'svg[aria-label="Like"],svg[aria-label="Unlike"],svg[aria-label="Comment"],svg[aria-label="Share"],svg[aria-label="Repost"]';
  const button = () => {
    const b = el('button', 'ftl-dl');
    b.type = 'button';
    b.innerHTML = ICON;
    return b;
  };
  const mountReel = svg => {
    let like = svg;
    for (let i = 0; i < 10 && like.parentElement && like.parentElement !== document.body; i++, like = like.parentElement) {
      const col = like.parentElement;
      if (!col.querySelector('svg[aria-label="Comment"]')) continue;
      const cs = getComputedStyle(col);
      if (cs.flexDirection !== 'column' || !cs.display.includes('flex') || col.querySelector(':scope > .ftl-reel')) return;
      const wrap = el('div', `${like.getAttribute('class') || ''} ftl-reel`);
      wrap.append(button());
      col.insertBefore(wrap, like);
      return;
    }
  };
  const mount = svg => {
    const bound = svg.closest('article,main,[role="dialog"]');
    let host = svg.closest('[role="button"]') || svg.parentElement;
    if (!bound || !host || host === bound) return;
    for (let i = 0; i < 6 && host.parentElement !== bound && !host.parentElement.querySelector(OTHER) && host.parentElement.querySelectorAll('svg').length < 3; i++) host = host.parentElement;
    if (host.querySelector(':scope > .ftl-dl') || host.parentElement.querySelector(':scope > .ftl-reel')) return;
    host.style.display = 'flex';
    host.style.flexDirection = 'row';
    host.style.alignItems = 'center';
    host.prepend(button());
  };

  const tall = () => {
    for (const v of document.querySelectorAll('article video')) {
      const a = v.closest('article'), box = v.closest('[style*="padding-bottom"]');
      if (!box || !a.contains(box) || !box.style.paddingBottom.endsWith('%') || v.closest('ul')) continue;
      const m = media.get(codeOf(location.pathname) || codeOf(a.querySelector('a[href*="/p/"],a[href*="/reel/"]')?.getAttribute('href')));
      const r = m?.original_height / m?.original_width || v.videoHeight / v.videoWidth;
      if (r > parseFloat(box.style.paddingBottom) / 100 + 0.01) box.style.paddingBottom = `${r * 100}%`;
    }
  };

  window.__ftlSheet = () => {
    if (sheet) { close(); return -1; }
    for (let e = document.elementFromPoint(innerWidth / 2, innerHeight - 5); e && e !== document.body; e = e.parentElement) {
      const r = e.getBoundingClientRect();
      if (r.top > 24 && r.height > innerHeight * 0.3 && r.width > innerWidth * 0.95 && parseFloat(getComputedStyle(e).borderTopLeftRadius) > 0)
        return r.top / innerHeight;
    }
    const d = [...document.querySelectorAll('[role="dialog"]')].filter(e => e.getClientRects().length).pop();
    const top = d ? d.getBoundingClientRect().top : 0;
    return top > 24 ? top / innerHeight : 0;
  };

  const style = el('style');
  const css = () => {
    const base = Math.min(470, innerWidth || 470);
    const z = Math.max(1, Math.min((innerWidth || base) / base, screen.height * 0.85 / (base * 1.25))).toFixed(4);
    style.textContent = `
*{-webkit-tap-highlight-color:transparent}
article div[style*="min(470px"]:not(div[style*="min(470px"] *){zoom:${z}!important;margin-left:auto!important;margin-right:auto!important}
.ftl-dl{display:flex;align-items:center;justify-content:center;flex:none;width:40px;height:40px;padding:0;border:0;background:none;color:inherit}
.ftl-reel{display:flex;flex-direction:column;align-items:center;margin-bottom:32px!important}
.ftl-reel .ftl-dl{margin:-8px;color:#fff}
.ftl-o{position:fixed;inset:0;z-index:2147483647;display:flex;flex-direction:column;background:#000;color:#fff;font:14px system-ui;touch-action:none}
.ftl-o>img{flex:1;min-height:0;width:100%;object-fit:contain}
.ftl-s{flex:1;min-height:0;display:flex;overflow-x:auto;scroll-snap-type:x mandatory;touch-action:pan-x;overscroll-behavior:contain}
.ftl-s>*{flex:0 0 100%;width:100%;height:100%;object-fit:contain;scroll-snap-align:center}
.ftl-g{flex:1;min-height:0;overflow:auto;display:grid;grid-template-columns:repeat(3,1fr);gap:4px;align-content:start;touch-action:pan-y;overscroll-behavior:contain}
.ftl-g img{width:100%;aspect-ratio:1;object-fit:cover}
.ftl-g img.off{opacity:.3}
.ftl-c{padding:8px 12px;max-height:12vh;overflow:auto;touch-action:pan-y}
.ftl-b{display:flex;gap:8px;padding:12px}
.ftl-b button{flex:1;padding:12px;border:0;border-radius:12px;background:#262626;color:#fff;font-weight:600}`;
    if (!style.isConnected) document.documentElement?.appendChild(style);
  };
  css();
  addEventListener('resize', css);
  addEventListener('DOMContentLoaded', css);
  addEventListener('loadedmetadata', tall, true);

  let pending = 0;
  new MutationObserver(() => {
    tall();
    pending ||= requestAnimationFrame(() => {
      pending = 0;
      document.querySelectorAll('svg[aria-label="Like"][height="24"],svg[aria-label="Unlike"][height="24"]').forEach(mountReel);
      document.querySelectorAll('svg[aria-label="Save"],svg[aria-label="Remove"]').forEach(mount);
    });
  }).observe(document, { childList: true, subtree: true });
})();
