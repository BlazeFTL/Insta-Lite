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
  const urlOf = n => (isVid(n) ? best(n.video_versions) : best(n.ftlFull || n.image_versions2?.candidates))?.url;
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
      if (fit.some(i => i.width >= 480)) { o.ftlFull = c; o.image_versions2 = { ...o.image_versions2, candidates: fit }; }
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
    for (const k in o) collect(o[k]);
  };
  JSON.parse = function (t, r) {
    const o = parse.call(this, t, r);
    if (typeof t === 'string') {
      if (t.includes(KEY)) clean(o);
      if (t.includes('"image_versions2"')) {
        collect(o);
        if (GRID.test(t)) thin(o);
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
  const api = async (url, body, extra) => {
    const r = await fetch(url, { method: body === undefined ? 'GET' : 'POST', body, credentials: 'include', headers: {
      ...extra,
      'X-IG-App-ID': '936619743392459',
      'X-Requested-With': 'XMLHttpRequest',
      'X-CSRFToken': document.cookie.match(/csrftoken=([^;]+)/)?.[1] || ''
    } });
    if (!r.ok) throw Error(`HTTP ${r.status}`);
    return r.json();
  };
  const token = key => {
    for (const x of document.scripts) {
      const m = x.textContent.match(new RegExp(`"${key}",\\[\\],\\{"token":"([^"]+)"`));
      if (m) return m[1];
    }
    return '';
  };
  const gql = async (name, id, variables) => {
    try { id = require(`${name}_instagramRelayOperation`); } catch {}
    const dtsg = token('DTSGInitialData'), lsd = token('LSD');
    const j = await api('/graphql/query', new URLSearchParams({
      fb_dtsg: dtsg, jazoest: '2' + [...dtsg].reduce((n, c) => n + c.charCodeAt(0), 0), lsd,
      fb_api_caller_class: 'RelayModern', fb_api_req_friendly_name: name, variables: JSON.stringify(variables), doc_id: id
    }), { 'X-FB-Friendly-Name': name, 'X-FB-LSD': lsd });
    if (j.errors || !j.data) throw Error(j.errors?.[0]?.message || j.errorSummary || 'Request rejected');
  };
  const get = async code => {
    let m = media.get(code);
    if (m && usable(m) && m.user && 'caption' in m && 'has_liked' in m) return m;
    m = (await api(`/api/v1/media/${toId(code)}/info/`)).items[0];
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
  let sheet, view;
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
    const a = e.target.closest?.('main a[href]');
    if (!a || a.closest('article') || !codeOf(a.getAttribute('href'))) return;
    e.preventDefault();
    e.stopPropagation();
    openView(a);
  }, true);

  if (window.__ftlNext) {
    let n = 0;
    const timer = setInterval(() => {
      const img = [...document.querySelectorAll('article img')].find(i => i.offsetWidth > 200);
      if (!img?.complete && ++n < 200) return;
      clearInterval(timer);
      if (img) window.ftlSave?.postMessage('{"ready":1}');
    }, 50);
  }

  {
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
      if (e.touches.length === 1 && !sheet && !view && PAGE.test(location.pathname) && !busy(e.target)) ({ clientX: x0, clientY: y0 } = e.touches[0]);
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

  const svg = d => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="${d}"/></svg>`;
  const HEART = 'M12 20.500C7 17 3 13.500 3 8.800 3 6 5 4 7.600 4c1.900 0 3.500 1 4.400 2.700C12.900 5 14.500 4 16.400 4 19 4 21 6 21 8.800c0 4.700-4 8.200-9 11.700Z';
  const CHAT = 'M20.500 17A9.500 9.500 0 1 0 17 20.500l4 .5Z', SHARE = 'M22 3 9.500 10.500M22 3l-7 18-3.500-10.500L2 7Z';
  const SAVE = 'M12 3v12m-5-5 5 5 5-5M4 20h16', BACK = 'M20 12H4m7-7-7 7 7 7';
  const VIEW_CSS = `
:host{all:initial}
*{box-sizing:border-box;margin:0;padding:0;font-family:system-ui,Roboto,sans-serif;-webkit-tap-highlight-color:transparent}
.v{position:fixed;inset:0;z-index:2147483646;background:#000;color:#fff;font-size:14px}
button{background:none;border:0;color:inherit;font:inherit}
svg{width:28px;height:28px;display:block}
.top{position:absolute;left:0;right:0;top:0;height:52px;display:flex;align-items:center;gap:16px;padding:0 12px;font-size:19px;font-weight:700;text-shadow:0 1px 3px #000}
.s,.m{height:100%;scrollbar-width:none}
.s{overflow-y:auto;scroll-snap-type:y mandatory;overscroll-behavior:contain}
.p{position:relative;height:100%;overflow:hidden;scroll-snap-align:start;scroll-snap-stop:always}
.m{display:flex;overflow-x:auto;overflow-y:hidden;overscroll-behavior-x:contain;scroll-snap-type:x mandatory}
.m>*,.th{flex:0 0 100%;width:100%;height:100%;object-fit:contain;scroll-snap-align:start;scroll-snap-stop:always}
.n{position:absolute;right:10px;top:60px;padding:5px 10px;border-radius:99px;background:#0008}
.a{position:absolute;right:8px;bottom:20px;display:flex;flex-direction:column;gap:18px;filter:drop-shadow(0 1px 3px #000a)}
.a button{display:flex;flex-direction:column;align-items:center;gap:4px;font-size:12px}
.liked svg{fill:#ff3040;color:#ff3040}
.i{position:absolute;left:12px;right:60px;bottom:18px;text-shadow:0 1px 3px #000}
.u{display:flex;align-items:center;gap:8px;font-weight:700}
.u img{width:36px;height:36px;border-radius:50%}
.c{margin-top:8px;white-space:pre-wrap;display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:1;overflow:hidden}
.c.open{-webkit-line-clamp:unset;max-height:40vh;overflow:auto;background:#000a}
.sub{margin-top:6px;font-size:12px}
.bar{position:absolute;left:0;bottom:0;height:3px;width:0;background:#fff}
.sh{position:absolute;left:0;right:0;bottom:0;height:68%;display:flex;flex-direction:column;background:#262629;border-radius:20px 20px 0 0}
.grip{flex:none;height:24px;display:flex;align-items:center;justify-content:center}
.grip::after{content:"";width:36px;height:4px;border-radius:4px;background:#666}
.l{flex:1;overflow:auto;padding:4px 14px;overscroll-behavior:contain}
.cm{display:flex;align-items:flex-start;gap:10px;margin-bottom:18px}
.cm>img{width:34px;height:34px;border-radius:50%}
.tx{flex:1;min-width:0;line-height:1.35;white-space:pre-wrap;overflow-wrap:anywhere}
.ago,.rep,.more,.lk{color:#a8a8a8;font-size:12px}
.rep,.more{display:block;margin-top:4px;font-weight:600}
.more{margin:8px 0}
.lk{display:flex;flex-direction:column;align-items:center;gap:2px;min-width:24px}
.lk svg{width:16px;height:16px}
.emo{display:flex;justify-content:space-between;padding:8px 14px;border-top:1px solid #ffffff1a}
.emo button{font-size:24px}
.f{display:flex;gap:10px;padding:0 10px 10px}
.f input{flex:1;min-width:0;background:#3a3a3e;border:0;border-radius:99px;padding:10px 14px;color:#fff;font-size:14px}
.f button{color:#4f8ef7;font-weight:600}
.pop{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;pointer-events:none}
.pop svg{width:110px;height:110px;fill:#ff3040;color:#ff3040}`;
  const short = n => n > 0 ? new Intl.NumberFormat('en', { notation: 'compact' }).format(n) : '';
  const shot = n => {
    const r = n.original_height / n.original_width, l = n.ftlFull || n.image_versions2?.candidates || [];
    return l.filter(c => c.width >= 1000 && !(Math.abs(c.height / c.width - r) > 0.02)).sort((a, b) => a.width - b.width)[0]?.url || best(l)?.url || '';
  };
  const closeView = () => {
    if (!view) return;
    scrollTo(0, view.y);
    view.host.remove();
    view = null;
  };
  const closeComments = () => {
    view.sheet?.remove();
    if (view.shrunk) view.shrunk.style.cssText = '';
    view.sheet = view.shrunk = null;
  };
  const ago = t => {
    const s = Date.now() / 1000 - t;
    const [d, u] = [[604800, 'w'], [86400, 'd'], [3600, 'h'], [60, 'm']].find(x => s >= x[0]) || [1, 's'];
    return `${Math.max(0, Math.floor(s / d))}${u}`;
  };

  const comments = async (pk, page) => {
    if (view.sheet) return;
    const box = el('div', 'sh'), grip = el('div', 'grip'), list = el('div', 'l', 'Loading…'), emo = el('div', 'emo');
    const form = el('form', 'f'), input = el('input');
    let reply;
    input.placeholder = 'Add a comment…';
    for (const c of ['❤️', '🙌', '🔥', '👏', '😢', '😍', '😮', '😂']) {
      const b = el('button', '', c);
      b.type = 'button';
      b.onclick = () => { input.value += c; };
      emo.append(b);
    }
    form.append(input, el('button', '', 'Post'));
    box.append(grip, list, emo, form);
    grip.onclick = closeComments;
    view.root.querySelector('.v').append(box);
    view.sheet = box;
    view.shrunk = page.querySelector('.m');
    view.shrunk.style.cssText = 'height:calc(32% - 52px);margin-top:52px';

    const row = c => {
      const r = el('div', 'cm'), pic = el('img'), body = el('div', 'tx'), head = el('div'), rep = el('button', 'rep', 'Reply');
      const like = el('button', 'lk'), n = el('span');
      let on = !!c.has_liked_comment, total = c.comment_like_count || 0;
      pic.src = c.user?.profile_pic_url || '';
      head.append(el('b', '', c.user?.username || ''), el('span', 'ago', ` ${ago(c.created_at)}`));
      rep.onclick = () => { reply = c; input.value = `@${c.user.username} `; input.focus(); };
      const paint = () => { like.classList.toggle('liked', on); n.textContent = short(total); };
      const flip = () => { on = !on; total += on ? 1 : -1; paint(); };
      like.innerHTML = svg(HEART);
      like.append(n);
      like.onclick = async () => {
        flip();
        try {
          await gql(on ? 'usePolarisCommentLikeMutation' : 'usePolarisCommentUnlikeMutation',
            on ? '25746541371686622' : '26466515576331833', { input: { comment_id: String(c.pk) } });
        } catch (x) { flip(); alert(`Like failed: ${x.message}`); }
      };
      paint();
      body.append(head, el('div', '', c.text || ''), rep);
      if (c.child_comment_count) {
        const more = el('button', 'more', `—— View ${c.child_comment_count} replies`);
        more.onclick = async () => {
          try {
            const j = await api(`/api/v1/media/${pk}/comments/${c.pk}/child_comments/`);
            const wrap = el('div');
            wrap.style.marginTop = '12px';
            wrap.append(...(j.child_comments || []).map(row));
            more.replaceWith(wrap);
          } catch (x) { more.textContent = x.message; }
        };
        body.append(more);
      }
      r.append(pic, body, like);
      return r;
    };
    const load = async (cursor = '') => {
      try {
        const j = await api(`/api/v1/media/${pk}/comments/?can_support_threading=true&permalink_enabled=false${cursor}`);
        if (!cursor) list.replaceChildren();
        list.append(...(j.comments || []).map(row));
        const next = j.next_min_id ? `&min_id=${encodeURIComponent(j.next_min_id)}` : j.next_max_id ? `&max_id=${encodeURIComponent(j.next_max_id)}` : '';
        if (next) {
          const b = el('button', 'more', 'Load more comments');
          b.onclick = () => { b.remove(); load(next); };
          list.append(b);
        }
      } catch (x) { list.textContent = x.message; }
    };
    form.onsubmit = async e => {
      e.preventDefault();
      const text = input.value.trim();
      if (!text) return;
      const parent = reply && text.startsWith(`@${reply.user.username}`) ? String(reply.pk) : undefined;
      try {
        await gql('PolarisPostCommentInputRevampedMutation', '29086430320952860',
          { data: { comment_text: text, media_id: pk, replied_to_comment_id: parent }, root_connections: [] });
        input.value = '';
        reply = null;
        load();
      } catch (x) { alert(`Comment failed: ${x.message}`); }
    };
    load();
  };

  const fill = async (page, code, thumb, play) => {
    if (page.dataset.on) return;
    const token = page.dataset.on = String(Math.random());
    if (thumb) { const t = el('img', 'th'); t.src = thumb; page.replaceChildren(t); }
    let m;
    try { m = await get(code); } catch (x) { delete page.dataset.on; page.append(el('div', 'n', x.message)); return; }
    if (page.dataset.on !== token) return;
    const all = nodes(m), user = m.user || m.owner || {}, pk = toId(code);
    const track = el('div', 'm'), bar = el('div', 'bar'), count = el('div', 'n', `1/${all.length}`);
    for (const n of all) {
      const node = el(isVid(n) ? 'video' : 'img');
      if (isVid(n)) {
        Object.assign(node, { src: urlOf(n), poster: shot(n), loop: true, playsInline: true, preload: 'metadata' });
        node.ontimeupdate = () => { bar.style.width = `${node.currentTime / node.duration * 100}%`; };
      } else node.src = shot(n);
      track.append(node);
    }
    track.onscroll = () => { count.textContent = `${Math.round(track.scrollLeft / track.clientWidth) + 1}/${all.length}`; play(); };
    const act = (icon, label, fn) => {
      const b = el('button'), t = el('span', '', label);
      b.innerHTML = svg(icon);
      b.append(t);
      b.onclick = () => fn(b, t);
      return b;
    };
    const actions = el('div', 'a');
    const like = act(HEART, short(m.like_count), async (b, t) => {
      const on = !m.has_liked;
      const flip = v => { m.has_liked = v; m.like_count += v ? 1 : -1; b.classList.toggle('liked', v); t.textContent = short(m.like_count); };
      flip(on);
      try {
        await gql(on ? 'usePolarisLikeMediaXIGLikeMutation' : 'usePolarisLikeMediaXIGUnlikeMutation',
          on ? '29239450962377927' : '29985658267787028', { input: { media_id: pk }, include_hidden_likes_string_variant: false });
      } catch (x) { flip(!on); alert(`Like failed: ${x.message}`); }
    });
    like.classList.toggle('liked', !!m.has_liked);
    actions.append(like,
      act(CHAT, short(m.comment_count), () => comments(pk, page)),
      act(SHARE, '', () => window.ftlSave?.postMessage(JSON.stringify({ share: `https://www.instagram.com/p/${code}/` }))),
      act(SAVE, '', () => download(m)));
    let last = 0, timer;
    track.onclick = e => {
      const now = Date.now(), v = e.target;
      clearTimeout(timer);
      if (now - last < 300) {
        const pop = el('div', 'pop');
        pop.innerHTML = svg(HEART);
        page.append(pop);
        pop.animate([{ opacity: 0, scale: 0.5 }, { opacity: 1, scale: 1.2 }, { opacity: 0, scale: 1 }], 700).onfinish = () => pop.remove();
        if (!m.has_liked) like.click();
      } else if (v.tagName === 'VIDEO') timer = setTimeout(() => v.paused ? v.play() : v.pause(), 300);
      last = now;
    };
    const info = el('div', 'i'), who = el('div', 'u'), pic = el('img'), cap = el('div', 'c', m.caption?.text || '');
    pic.src = user.profile_pic_url || '';
    who.append(pic, el('span', '', `${user.username || ''}${user.is_verified ? ' ✓' : ''}`));
    who.onclick = () => location.assign(`/${user.username}/`);
    cap.onclick = () => cap.classList.toggle('open');
    info.append(who, cap);
    const sub = m.location?.name || m.clips_metadata?.music_info?.music_asset_info?.title;
    if (sub) info.append(el('div', 'sub', sub));
    page.replaceChildren(track, actions, info, bar, ...(all.length > 1 ? [count] : []));
    play();
  };

  const openView = a => {
    closeView();
    const host = el('div'), root = host.attachShadow({ mode: 'open' }), box = el('div', 'v'), scroller = el('div', 's');
    const top = el('div', 'top'), back = el('button');
    back.innerHTML = svg(BACK);
    back.onclick = closeView;
    top.append(back, 'Posts');
    const items = [], pages = [];
    const grab = () => {
      for (const x of document.querySelectorAll('main a[href]')) {
        const code = codeOf(x.getAttribute('href'));
        if (!code || x.closest('article') || items.some(i => i.code === code)) continue;
        items.push({ code, thumb: x.querySelector('img')?.src });
        pages.push(el('div', 'p'));
        scroller.append(pages[pages.length - 1]);
      }
    };
    grab();
    box.append(scroller, top);
    root.append(el('style', '', VIEW_CSS), box);
    document.documentElement.append(host);
    view = { host, root, sheet: null, shrunk: null, y: scrollY };
    let cur;
    const play = () => pages.forEach((p, i) => p.querySelectorAll('video').forEach(v => {
      const t = v.parentElement;
      if (i === cur && Math.round(t.scrollLeft / t.clientWidth) === [...t.children].indexOf(v)) v.play().catch(() => {});
      else v.pause();
    }));
    const show = i => {
      cur = i;
      pages.forEach((p, j) => {
        if (Math.abs(j - i) <= 1) fill(p, items[j].code, items[j].thumb, play);
        else if (Math.abs(j - i) > 2 && p.dataset.on) { delete p.dataset.on; p.replaceChildren(); }
      });
      play();
      if (i >= items.length - 3) {
        scrollTo(0, document.documentElement.scrollHeight);
        setTimeout(() => {
          if (view?.host !== host) return;
          const n = items.length;
          grab();
          if (items.length > n) show(cur);
        }, 1500);
      }
    };
    scroller.onscroll = () => { const i = Math.round(scroller.scrollTop / scroller.clientHeight); if (i !== cur && pages[i]) show(i); };
    const at = Math.max(0, items.findIndex(i => i.code === codeOf(a.getAttribute('href'))));
    scroller.scrollTop = at * scroller.clientHeight;
    show(at);
  };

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
    if (view) {
      if (view.sheet) closeComments(); else closeView();
      return -1;
    }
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
