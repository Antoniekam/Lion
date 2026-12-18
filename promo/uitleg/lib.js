// gedeelde hulpjes voor de opnamescènes van het uitlegfilmpje
(() => {
  const L = LION, G = L.G, P = L.P, W = L.W;
  const st = document.createElement('style');
  st.textContent = `#vcap{position:fixed;left:50%;bottom:128px;transform:translateX(-50%);z-index:40;text-align:center;pointer-events:none;max-width:980px;opacity:0}
  #vcap .l{font:600 13px/1 "Segoe UI",sans-serif;letter-spacing:.26em;text-transform:uppercase;color:#1a1208;background:linear-gradient(#f1d394,#d9aa55);display:inline-block;padding:6px 14px 5px;border-radius:5px 5px 0 0}
  #vcap .t{font:400 27px/1.3 Georgia,serif;color:#fbf0d8;background:rgba(18,12,6,.82);border:1px solid rgba(232,194,122,.6);border-radius:10px;padding:12px 26px 14px;box-shadow:0 8px 30px rgba(0,0,0,.5);white-space:nowrap}
  #vcap kbd{font:700 21px/1.2 "Segoe UI",sans-serif;padding:3px 11px;margin:0 7px 0 4px;border:2px solid #e8c27a;border-radius:7px;color:#f6d58a;background:rgba(232,194,122,.12);vertical-align:2px;min-width:0}
  #vcard{position:fixed;inset:0;z-index:50;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;background:rgba(10,7,4,.0);opacity:0;pointer-events:none}
  #vcard h1{font:400 76px/1.05 Georgia,serif;letter-spacing:.08em;margin:0;color:#fbf0d8;text-shadow:0 4px 30px rgba(0,0,0,.8)}
  #vcard p{font:600 17px/1 "Segoe UI",sans-serif;letter-spacing:.4em;text-transform:uppercase;color:#e8c27a;margin:0 0 18px;text-shadow:0 2px 10px rgba(0,0,0,.9)}
  #vcard small{font:400 22px/1.4 Georgia,serif;color:#f4ead8;margin-top:18px;text-shadow:0 2px 10px rgba(0,0,0,.9)}
  #vfade{position:fixed;inset:0;z-index:60;background:#0b0906;opacity:0;pointer-events:none}`;
  document.head.appendChild(st);
  const cap = document.createElement('div'); cap.id = 'vcap'; cap.innerHTML = '<div class="l"></div><div class="t"></div>'; document.body.appendChild(cap);
  const card = document.createElement('div'); card.id = 'vcard'; card.innerHTML = '<p></p><h1></h1><small></small>'; document.body.appendChild(card);
  const fade = document.createElement('div'); fade.id = 'vfade'; document.body.appendChild(fade);
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const V = window.V$ = { f: 0, caps: [], cards: [], label: '', fadeIn: 12, fadeOut: 12, n: 300 };
  V.sec = (s) => Math.round(s * 30);
  // ondertitel: a..b in frames
  V.cap = (a, b, html, label) => V.caps.push({ a, b, html, label });
  V.card = (a, b, h1, p, small, dim = 0.55) => V.cards.push({ a, b, h1, p, small, dim });
  V.overlay = () => {
    const f = V.f; let c = V.caps.find(c => f >= c.a && f < c.b);
    if (c) { const al = clamp(Math.min((f - c.a) / 8, (c.b - f) / 8), 0, 1); cap.style.opacity = al; cap.children[0].textContent = c.label || V.label; cap.children[0].style.display = (c.label || V.label) ? 'inline-block' : 'none'; if (cap.children[1].innerHTML !== c.html) cap.children[1].innerHTML = c.html; } else cap.style.opacity = 0;
    const d = V.cards.find(c => f >= c.a && f < c.b);
    if (d) { const al = clamp(Math.min((f - d.a) / 12, (d.b - f) / 12), 0, 1); card.style.opacity = al; card.style.background = 'rgba(10,7,4,' + d.dim + ')'; card.children[0].textContent = d.p || ''; card.children[1].textContent = d.h1 || ''; card.children[2].innerHTML = d.small || ''; } else card.style.opacity = 0;
    fade.style.opacity = clamp(Math.max(1 - f / V.fadeIn, 1 - (V.n - 1 - f) / V.fadeOut), 0, 1);
    const w = document.getElementById('who'); if (w && !V.keepAuto && / · automatisch/.test(w.textContent)) w.textContent = w.textContent.replace(/ · automatisch: [^·]*/, '');
  };
  V.clear = (I) => { I.stalkToggle = I.leapPressed = I.actPressed = I.restToggle = I.followToggle = I.roarPressed = I.markPressed = I.dragPressed = false; };
  // logica zonder beeld vooruitspoelen
  V.skip = (sec, fn) => { const n = Math.round(sec * 30); for (let i = 0; i < n; i++) { if (fn) fn(i); if (G.hooks.drive) G.hooks.drive(L.inp, 1 / 30); L.update(1 / 30, L.inp, { x: G.player.x, z: G.player.z }); V.clear(L.inp); L.handleEvents(); } };
  V.tp = (x, z, h) => { const p = G.player; p.x = x; p.z = z; if (h !== undefined) p.h = h; p.vx = p.vz = 0; L.cam.x = x; L.cam.z = z; };
  V.go = (inp, x, z, k = 1) => { const p = G.player, dx = x - p.x, dz = z - p.z, d = Math.hypot(dx, dz) || 1; inp.mx = dx / d * k; inp.mz = dz / d * k; return d; };
  V.camSet = (yaw, pitch, dist, snap) => { const c = L.cam; if (yaw !== null) c.tyaw = yaw; if (pitch !== null) c.tpitch = pitch; if (dist !== null) c.tdist = dist; if (snap) { c.yaw = c.tyaw; c.pitch = c.tpitch; c.dist = c.tdist; } };
  V.time = (h) => { G.time = h; };
  V.quiet = () => { document.getElementById('tip').style.display = 'none'; document.getElementById('banner').style.opacity = 0; };
  V.dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
  V.stalk = (inp, want) => { if (G.player.stalk !== want) inp.stalkToggle = true; };
  V.rest = (inp, want) => { if ((G.player.act === 'rest') !== want) inp.restToggle = true; };
  V.frame = () => { if (V.each) V.each(V.f); L.frame(1 / 30); V.overlay(); V.f++; };
})();
(() => { const V = V$; V.hls = [];
  // gouden kader om een schermonderdeel
  V.hl = (a, b, id) => V.hls.push({ a, b, id });
  const ov = V.overlay; V.overlay = () => { ov(); for (const h of V.hls) { const e = document.getElementById(h.id); if (!e) continue; const on = V.f >= h.a && V.f < h.b; if (on) { e.style.outline = '3px solid #ffd36b'; e.style.outlineOffset = '4px'; e.style.boxShadow = '0 0 28px 6px rgba(255,211,107,.55)'; h.on = true; } else if (h.on) { h.on = false; e.style.outline = ''; e.style.boxShadow = ''; } } };
  // verdeel de duur over onderdelen naar gewicht; geeft de beginframes terug (plus het eind)
  V.split = (total, ws, start = 0) => { const s = ws.reduce((a, b) => a + b, 0); let t = start; const r = [Math.round(t)]; for (const w of ws) { t += total * w / s; r.push(Math.round(t)); } return r; };
})();
(() => { const V = V$, L = LION, G = L.G;
  // snelle voorvertoning: alleen logica, camera springt mee
  V.frameFast = () => { if (V.each) V.each(V.f); if (G.started) { if (G.hooks.drive) G.hooks.drive(L.inp, 1 / 30); L.update(1 / 30, L.inp, { x: G.player.x, z: G.player.z }); V.clear(L.inp); L.handleEvents(); } const c = L.cam, p = G.player; c.x = p.x; c.z = p.z; c.y = p.y + 0.8; c.yaw = c.tyaw; c.pitch = c.tpitch; c.dist = c.tdist; V.f++; };
  V.shot = () => { const d = G.hooks.drive; G.hooks.drive = null; const sk = G.speedK; L.setPaused(true); L.frame(0.001); L.setPaused(false); G.hooks.drive = d; V.overlay(); };
})();
(() => { const V = V$, L = LION, G = L.G, P = L.P, W = L.W;
  V.land = (x, z, r = 2) => W.heightAt(x, z) > 1.1 && !W.blocked(x, z, r) && W.rockAt(x, z) < 0.1 && Math.abs(x) < W.HALF - 60 && Math.abs(z) < W.HALF - 60;
  // vrije plek op afstand r van (cx,cz), te beginnen bij hoek a0; het hele pad ernaartoe moet land zijn
  V.spot = (cx, cz, r, a0 = 0, path = true) => { for (let o = 0; o < 6.3; o += 0.2) for (const s of [1, -1]) { const a = a0 + o * s, x = cx + Math.cos(a) * r, z = cz + Math.sin(a) * r; if (!V.land(x, z)) continue; let ok = true; if (path) for (let k = 0.1; k < 1; k += 0.1) if (W.heightAt(cx + Math.cos(a) * r * k, cz + Math.sin(a) * r * k) < 0.9 || W.blocked(cx + Math.cos(a) * r * k, cz + Math.sin(a) * r * k, 1)) ok = false; if (ok) return { x, z, a }; } return null; };
  V.moveHerd = (hd, x, z) => { hd.x = hd.tx = x; hd.z = hd.tz = z; hd.timer = 1e9; hd.flee = 0; hd.trek = false; if (hd.home) { hd.home = { x, z }; hd.dryHome = { x, z }; } for (const m of hd.members) { m.x = x + m.ox; m.z = z + m.oz; m.state = 'graze'; m.alert = 0; m.speed = 0; m.hide = 0; m.timer = 5 + Math.random() * 6; } };
  V.wind = (dx, dz) => { G.wind.ang = Math.atan2(dz, dx); G.wind.x = Math.cos(G.wind.ang); G.wind.z = Math.sin(G.wind.ang); };
  V.pride = (r = 5) => { const p = G.player; P.lions.forEach((l, i) => { const a = i * 1.1 + 2; l.x = p.x + Math.cos(a) * (r + i); l.z = p.z + Math.sin(a) * (r + i); l.tired = 0; l.trip = null; l.st = 'follow'; l.speed = 0; }); };
  // loop naar (x,z) en kom rond frame f1 op afstand stop aan
  V.pace = (inp, x, z, stop, f1, vmax) => { const p = G.player, d = Math.hypot(x - p.x, z - p.z) - stop, t = Math.max(1, f1 - V.f) / 30; if (d <= 0.3) { inp.mx = inp.mz = 0; return true; } const k = Math.max(0.25, Math.min(1, d / t / vmax)); V.go(inp, x, z, k); return false; };
  V.calm = (hd, cap = 0.7) => { for (const m of hd.members) { if (m.alert > cap) m.alert = cap; if (m.state === 'flee') { m.state = 'graze'; } } hd.flee = 0; };
  V.near = (list) => { const p = G.player; let b = null, bd = 1e9; for (const m of list) { const d = V.dist(m, p); if (d < bd) { bd = d; b = m; } } return b; };
  V.dips = []; V.dip = (f, fn) => V.dips.push({ f, fn });
  const ov = V.overlay; V.overlay = () => { ov(); const fd = document.getElementById('vfade'); for (const d of V.dips) { const k = 1 - Math.abs(V.f - d.f) / 9; if (k > 0) fd.style.opacity = Math.max(+fd.style.opacity, Math.min(1, k * 1.25)); } };
  const fr = V.frame, ff = V.frameFast; const pre = () => { for (const d of V.dips) if (d.f === V.f) { d.fn(); const c = L.cam, p = G.player; c.x = p.x; c.z = p.z; c.yaw = c.tyaw; c.pitch = c.tpitch; c.dist = c.tdist; V.quiet(); } };
  V.frame = () => { pre(); fr(); }; V.frameFast = () => { pre(); ff(); };
  V.key = (id) => { const e = document.querySelector(id); if (e) e.click(); };
})();
