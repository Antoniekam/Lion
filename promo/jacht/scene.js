// scène voor het jachtfilmpje: besluipen, sprint, sprong, worsteling, keelbeet, eten, slepen
(() => {
  const L = LION, G = L.G, p = G.player, K = L.keys, sec = (s) => Math.round(s * 30);
  const st = document.createElement('style'); st.textContent = '#tip,#banner{display:none!important}#vfade{position:fixed;inset:0;z-index:60;background:#0b0906;opacity:1;pointer-events:none}#vcap{position:fixed;left:50%;top:26px;transform:translateX(-50%);z-index:40;font:400 25px/1.3 Georgia,serif;color:#fbf0d8;background:rgba(18,12,6,.9);border:1px solid rgba(232,194,122,.6);border-radius:10px;padding:9px 24px 11px;opacity:0;white-space:nowrap}';
  document.head.appendChild(st);
  const fade = document.createElement('div'); fade.id = 'vfade'; document.body.appendChild(fade);
  const cap = document.createElement('div'); cap.id = 'vcap'; document.body.appendChild(cap);
  L.start(); G.time = 16.6; L.setCamFix(true);
  const herd = G.herds.filter(h => h.kind === 'zebra').sort((a, b) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z))[0];
  let q = herd.members[0]; for (const m of herd.members) if (Math.hypot(m.x - herd.x, m.z - herd.z) > Math.hypot(q.x - herd.x, q.z - herd.z)) q = m;
  const a0 = Math.atan2(q.z - herd.z, q.x - herd.x);   // nader van buiten de kudde
  p.x = q.x + Math.cos(a0) * 27; p.z = q.z + Math.sin(a0) * 27; p.h = a0 + Math.PI; p.hunger = 30; p.stamina = 100;
  L.cam.x = p.x; L.cam.z = p.z; L.cam.yaw = L.cam.tyaw = p.h + Math.PI; L.cam.pitch = 0.25; L.cam.dist = 8.5;
  const V = window.V$ = { f: 0, n: sec(40), ph: 'stalk', t: 0, caps: [] };
  const caps = { stalk: 'Besluipen: laag door het gras, tegen de wind in', sprint: 'Sprint', drag: 'Klauwen erin: de zebra sleurt je mee', bite: 'Keelbeet: vasthouden tot ze stikt', kill: 'Gedood', eat: 'Eten: de buik gaat open', drag2: 'Prooi wegslepen', free: 'Camera vrij of vast achter je leeuw (Q)' };
  G.hooks.drive = (inp, dt) => {
    const d = Math.hypot(q.x - p.x, q.z - p.z); V.t += dt; V.d = d;
    const to = (k = 1) => { inp.mx = (q.x - p.x) / d * k; inp.mz = (q.z - p.z) / d * k; };
    if (V.ph === 'stalk') { for (const m of herd.members) m.alert = Math.min(m.alert, 0.3); if (!p.stalk) inp.stalkToggle = true; to(); if (d < 20) { V.ph = "sprint"; V.t = 0; } }
    else if (V.ph === 'sprint') { to(); inp.sprint = true; if (d < 11 && q.state !== "flee") for (const m of herd.members) m.alert = 1; if (d < 7.5 && p.cd <= 0) inp.leapPressed = true; if (G.grip) { V.ph = 'grip'; V.t = 0; q = G.grip.q; } }
    else if (V.ph === 'grip') { inp.bite = !(V.t > 4.2 && V.t < 4.75); if (!G.grip) { V.ph = q.state === 'down' ? 'kill' : 'lost'; V.t = 0; } }
    else if (V.ph === 'kill') { if (V.t > 1.2 && V.t < 4.2) L.cam.tyaw += dt * 0.55; if (V.t > 4.4) { inp.actPressed = true; V.ph = 'eat'; V.t = 0; } }
    else if (V.ph === 'eat') { if (p.act === 'eat') { q.meat -= dt * 12; p.hunger = Math.min(p.hunger, 60); } L.cam.tyaw -= dt * 0.22; if (V.t > 9.6) { inp.mx = Math.cos(p.h + 2.6); inp.mz = Math.sin(p.h + 2.6); } if (V.t > 10) { V.ph = 'pre'; V.t = 0; } }
    else if (V.ph === 'pre') { if (V.t > 0.3 && !p.drag && !V.dp) { inp.dragPressed = true; V.dp = 1; } if (V.t > 0.8) { V.ph = 'drag2'; V.t = 0; V.dh = p.h + 2.4; } }
    else if (V.ph === 'drag2') { inp.mx = Math.cos(V.dh); inp.mz = Math.sin(V.dh); if (V.t > 3.2 && L.cam.fix) { L.setCamFix(false); L.cam.tdist = 17; L.cam.tpitch = 0.72; V.ph = 'free'; V.t = 0; } }
    else if (V.ph === 'free') { inp.mx = Math.cos(V.dh); inp.mz = Math.sin(V.dh); L.cam.tyaw += dt * 0.25; }
  };
  V.frame = (render) => {
    L.noRender = !render; const g = G.grip, key = V.ph === 'grip' ? (g && g.ph === 'drag' ? 'drag' : 'bite') : V.ph === 'pre' ? 'eat' : V.ph;
    const txt = caps[key] || ''; if (txt) cap.textContent = txt; cap.style.opacity = txt && V.f > 20 ? 1 : 0;
    fade.style.opacity = Math.max(0, 1 - V.f / 18, 1 - (V.n - 1 - V.f) / 20);
    L.frame(1 / 30); V.f++;
  };
})();
