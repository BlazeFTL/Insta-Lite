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
  const smallOf = n => {
    const l = n.image_versions2?.candidates || [];
    return (l.filter(c => c.width >= 320).sort((a, b) => a.width - b.width)[0] || l[0])?.url || '';
  };
  const usable = m => nodes(m).every(urlOf);
  const GRID = /user_timeline_graphql|clips__user|discover__web__explore/;
  const slim = o => {
    if (!o || typeof o !== 'object') return;
    const c = o.image_versions2?.candidates;
    if (c) {
      const fit = c.filter(i => i.width <= 750);
      if (fit.some(i => i.width >= 480)) o.image_versions2.candidates = fit;
    }
    for (const k in o) slim(o[k]);
  };
  const thin = o => {
    if (!o || typeof o !== 'object') return;
    for (const k in o) GRID.test(k) ? slim(o[k]) : thin(o[k]);
  };
  const collect = o => {
    if (!o || typeof o !== 'object') return;
    if (typeof o.code === 'string' && (o.image_versions2 || o.video_versions || o.carousel_media)) {
      if (!media.has(o.code) || usable(o)) media.set(o.code, o);
      if (media.size > 400) media.delete(media.keys().next().value);
    }
    for (const k in o) if (!GRID.test(k)) collect(o[k]);
  };
  JSON.parse = function (t, r) {
    const o = parse.call(this, t, r);
    if (typeof t === 'string') {
      if (t.includes(KEY)) clean(o);
      if (t.includes('"image_versions2"')) {
        if (GRID.test(t)) thin(o);
        collect(o);
      }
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
  let sheet;
  const close = () => { sheet?.remove(); sheet = null; };
  const PICK_CSS = `
:host{all:initial}
*{box-sizing:border-box;margin:0;font-family:system-ui,-apple-system,Roboto,sans-serif;-webkit-tap-highlight-color:transparent}
.o{position:fixed;inset:0;z-index:2147483647;display:flex;align-items:center;justify-content:center;padding:22px;background:rgba(15,23,42,.45);touch-action:none;animation:f .15s}
.c{width:100%;max-width:380px;max-height:76vh;display:flex;flex-direction:column;background:#fff;color:#0f172a;border-radius:24px;box-shadow:0 24px 60px -12px rgba(15,23,42,.45);overflow:hidden;animation:u .2s cubic-bezier(.2,.8,.2,1)}
@keyframes f{from{opacity:0}}
@keyframes u{from{transform:translateY(16px) scale(.96)}}
button{border:0;cursor:pointer}
.h{display:flex;align-items:center;padding:16px 16px 0 18px}
.h div{flex:1}
h2{font-size:17px}
small{font-size:12.5px;color:#64748b}
.x{width:32px;height:32px;border-radius:50%;background:#f1f5f9;color:#475569;font-size:20px}
.b{display:flex;align-items:center;gap:8px;padding:12px 18px}
.b button{padding:8px 13px;border-radius:99px;background:#eef2ff;color:#4f46e5;font-size:13px;font-weight:600}
.b small{margin-left:auto}
.g{min-height:0;overflow:auto;overscroll-behavior:contain;touch-action:pan-y;display:grid;grid-template-columns:repeat(3,1fr);gap:8px;padding:2px 18px}
.g.two{grid-template-columns:repeat(2,1fr)}
.t{position:relative;aspect-ratio:1;border-radius:14px;overflow:hidden;background:#e2e8f0;cursor:pointer}
.t img{display:block;width:100%;height:100%;object-fit:cover;opacity:.4;transition:opacity .15s}
.t.on img{opacity:1}
.t.on::after{content:"";position:absolute;inset:0;border-radius:14px;box-shadow:inset 0 0 0 3px #6366f1}
.k{position:absolute;top:6px;right:6px;z-index:1;width:22px;height:22px;border-radius:50%;border:2px solid #fff;background:rgba(15,23,42,.3);color:#fff;font-size:13px;font-weight:700;line-height:18px;text-align:center}
.on .k{background:#6366f1}
.l{position:absolute;left:6px;bottom:6px;z-index:1;padding:3px 7px;border-radius:99px;background:rgba(15,23,42,.72);color:#fff;font-size:10.5px;font-weight:700}
.v{position:absolute;left:6px;top:6px;z-index:1;display:flex;align-items:center;justify-content:center;width:22px;height:22px;border-radius:50%;background:rgba(15,23,42,.72)}
.go{flex:none;margin:12px 18px 18px;height:48px;border-radius:16px;background:linear-gradient(135deg,#6366f1,#8b5cf6);color:#fff;font-size:15px;font-weight:700}
.go:disabled{background:#e2e8f0;color:#94a3b8}`;
  const pick = m => {
    close();
    const all = nodes(m), sel = new Set(all.keys());
    const videos = all.filter(isVid).length;
    const count = (n, w) => n ? `${n} ${w}${n > 1 ? 's' : ''}` : '';
    sheet = el('div');
    const root = sheet.attachShadow({ mode: 'open' });
    const o = el('div', 'o'), c = el('div', 'c'), g = el('div', all.length === 2 || all.length === 4 ? 'g two' : 'g');
    const head = el('div', 'h'), title = el('div'), x = el('button', 'x', '×');
    title.append(el('h2', '', 'Download'), el('small', '', [count(all.length - videos, 'photo'), count(videos, 'video')].filter(Boolean).join(' · ')));
    head.append(title, x);
    const tools = el('div', 'b'), every = el('button', '', 'Select all'), none = el('button', '', 'Clear'), info = el('small');
    tools.append(every, none, info);
    const go = el('button', 'go');
    const draw = () => {
      tiles.forEach((t, i) => {
        const on = sel.has(i);
        t.classList.toggle('on', on);
        t.querySelector('.k').textContent = on ? '✓' : '';
      });
      info.textContent = `${sel.size} of ${all.length} selected`;
      go.disabled = !sel.size;
      go.textContent = sel.size ? `Download ${sel.size}` : 'Select media';
    };
    const tiles = all.map((n, i) => {
      const t = el('div', 't'), img = el('img'), vid = isVid(n);
      img.src = smallOf(n);
      const tag = el('span', vid ? 'v' : 'l', vid ? '' : `Photo ${i + 1}`);
      if (vid) tag.innerHTML = '<svg viewBox="0 0 24 24" width="13" height="13" fill="#fff"><rect x="2" y="6" width="13" height="12" rx="3"/><path d="m16 10.5 6-3.5v10l-6-3.5z"/></svg>';
      t.append(img, el('span', 'k'), tag);
      t.onclick = () => { sel.has(i) ? sel.delete(i) : sel.add(i); draw(); };
      return t;
    });
    g.append(...tiles);
    x.onclick = close;
    every.onclick = () => { all.forEach((n, i) => sel.add(i)); draw(); };
    none.onclick = () => { sel.clear(); draw(); };
    go.onclick = () => { save(m, [...sel].sort((a, b) => a - b)); close(); };
    o.onclick = e => { if (e.target === o) close(); };
    o.addEventListener('touchmove', e => {
      if (g.scrollHeight <= g.clientHeight || !e.composedPath().includes(g)) e.preventDefault();
    }, { passive: false });
    c.append(head, tools, g, go);
    o.append(c);
    root.append(el('style', '', PICK_CSS), o);
    draw();
    document.documentElement.appendChild(sheet);
  };
  const download = m => nodes(m).length > 1 ? pick(m) : save(m, [0]);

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
    const send = o => window.ftlSave.postMessage(JSON.stringify(o));
    if (!window.ftlSave) return;
    if (window.__ftlPage) {
      if (!e.target.closest?.('a,button,[role="button"]')?.querySelector('svg[aria-label="Back"]')) return;
      e.preventDefault();
      e.stopPropagation();
      send({ back: 1 });
      return;
    }
    const a = e.target.closest?.('main a[href]');
    if (!a || a.closest('article') || !/\/(p|reel|tv)\/[\w-]+\/?(\?.*)?$/.test(a.getAttribute('href'))) return;
    e.preventDefault();
    e.stopPropagation();
    send({ open: a.href });
  }, true);

  if (window.__ftlPage) {
    const code = codeOf(location.pathname);
    let n = 0;
    const timer = setInterval(() => {
      if (!document.querySelector(`article a[href*="/${code}/"]`) && ++n < 80) return;
      clearInterval(timer);
      window.ftlSave?.postMessage('{"ready":1}');
    }, 50);
  }

  if (window.__ftlNext) {
    let n = 0;
    const timer = setInterval(() => {
      const img = [...document.querySelectorAll('article img')].find(i => i.offsetWidth > 200);
      if (!img?.complete && ++n < 200) return;
      clearInterval(timer);
      if (img) window.ftlSave?.postMessage('{"ready":1}');
    }, 50);
  }

  if (!window.__ftlPage) {
    const PAGE = /^\/(?!(reels|explore|direct|accounts|stories)\/?$)([\w.]+\/?)?$/;
    let x0, y0 = null, dy = 0, dot;
    const end = () => { y0 = null; dot?.remove(); dot = null; };
    const busy = t => {
      for (; t && t !== document.body; t = t.parentElement)
        if (t.scrollTop > 0 || t.getAttribute('role') === 'dialog' || getComputedStyle(t).position === 'fixed') return true;
      return scrollY > 0;
    };
    addEventListener('touchstart', e => {
      end();
      dy = 0;
      if (e.touches.length === 1 && !sheet && PAGE.test(location.pathname) && !busy(e.target)) ({ clientX: x0, clientY: y0 } = e.touches[0]);
    }, { capture: true, passive: true });
    addEventListener('touchmove', e => {
      if (y0 === null) return;
      const t = e.touches[0];
      dy = t.clientY - y0;
      if (e.touches.length > 1 || dy < -8 || Math.abs(t.clientX - x0) > Math.max(24, dy)) return end();
      if (dy < 24) return;
      if (!dot) {
        dot = el('div', '', '↻');
        dot.style.cssText = 'position:fixed;left:50%;top:0;z-index:2147483647;width:40px;height:40px;margin-left:-20px;border-radius:50%;background:#fff;box-shadow:0 2px 10px #0004;font:24px/40px system-ui;text-align:center;pointer-events:none';
        document.documentElement.appendChild(dot);
      }
      dot.style.transform = `translateY(${Math.min(dy / 2, 90)}px) rotate(${dy * 2}deg)`;
      dot.style.color = dy > 130 ? '#4f46e5' : '#94a3b8';
    }, { capture: true, passive: true });
    addEventListener('touchend', () => {
      if (y0 === null || dy <= 130 || !dot) return end();
      y0 = null;
      dot.animate([{ rotate: '0deg' }, { rotate: '360deg' }], { duration: 700, iterations: Infinity });
      location.reload();
    }, { capture: true, passive: true });
    addEventListener('touchcancel', end, { capture: true, passive: true });
  }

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
.ftl-reel .ftl-dl{margin:-8px;color:#fff}`;
    if (!style.isConnected) document.documentElement?.appendChild(style);
  };
  css();
  addEventListener('resize', css);
  addEventListener('DOMContentLoaded', css);
  addEventListener('loadedmetadata', tall, true);

  let pending = 0;
  new MutationObserver(() => {
    pending ||= requestAnimationFrame(() => {
      pending = 0;
      tall();
      document.querySelectorAll('svg[aria-label="Like"][height="24"],svg[aria-label="Unlike"][height="24"]').forEach(mountReel);
      document.querySelectorAll('svg[aria-label="Save"],svg[aria-label="Remove"]').forEach(mount);
    });
  }).observe(document, { childList: true, subtree: true });
})();
