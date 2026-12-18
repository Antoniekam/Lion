// save: ch3
// samen jagen met de troep
{ const V = V$, L = LION, G = L.G, P = L.P, W = L.W; const D = (window.DUR || 26) + 2; V.n = V.sec(D); V.label = 'Je troep';
  L.start(true); const p = G.player; G.time = 7.9; p.thirst = 90; p.hunger = 45; p.health = 100; p.stamina = 100; p.act = null; p.stalk = false; P.follow = true; P.cmd = null; P.food = 48; P.band = 38;
  for (const l of P.lions) l.job = 'mee';
  const hd = G.herds.filter(h => (h.kind === 'zebra' || h.kind === 'gnoe') && h.members.length >= 6).sort((a, b) => V.dist(a, P.den) - V.dist(b, P.den))[0];
  // open plek op 100-160 m van het hol
  let c = null; for (let r = 110; r < 240 && !c; r += 20) { const s = V.spot(P.den.x, P.den.z, r, 1.0, false); if (s && V.spot(s.x, s.z, 88, s.a + Math.PI)) c = s; }
  const st = V.spot(c.x, c.z, 88, c.a + Math.PI); V.moveHerd(hd, c.x, c.z); V.tp(st.x, st.z, st.a + Math.PI); V.wind(st.x - c.x, st.z - c.z); V.pride(4);
  for (const o of G.herds) if (o !== hd && V.dist(o, c) < 170) V.moveHerd(o, o.x + (o.x - c.x) * 3, o.z + (o.z - c.z) * 3);
  const yaw0 = st.a - 0.5; V.camSet(yaw0, 0.6, 24, true);
  const b = V.split(V.n - V.sec(2), [6.3, 5.2, 7.2, 6.6], 8); let kill = null, q = null, drag = 0;
  V.cap(b[0], b[1], '<kbd>F</kbd>de troep loopt mee of blijft thuis', 'Hoofdstuk 3');
  V.cap(b[1], b[2], 'Sluip jij <kbd>C</kbd> dan omsingelen ze de kudde');
  V.cap(b[2], b[3], 'Samen jagen en rusten maakt de troepband sterker'); V.hl(b[2] + 45, b[3], 'info');
  V.cap(b[3], V.n - 8, '<kbd>X</kbd>prooi slepen &nbsp;·&nbsp; <kbd>G</kbd>roep de troep');
  G.hooks.drive = (inp) => { const f = V.f; G.wind.ang = Math.atan2(st.z - c.z, st.x - c.x);
    if (!kill) V.calm(hd, 0.7);
    if (f < b[1]) { V.pace(inp, hd.x, hd.z, 46, b[1], 4.4); return; }
    if (f < b[2] - 6) { V.stalk(inp, true); q = V.near(hd.members); V.pace(inp, q.x, q.z, 13, b[2] - 8, 1.75); return; }
    if (!kill) { q = (q && hd.members.includes(q)) ? q : V.near(hd.members); G.mod.strike = 5; inp.sprint = true; const d = V.go(inp, q.x + Math.cos(q.h) * q.speed * 0.3, q.z + Math.sin(q.h) * q.speed * 0.3); if (d < 8.5) inp.leapPressed = true; const k = G.carcasses.find(k => k.meat > 0 && V.dist(k, p) < 30); if (k) kill = k; return; }
    if (f < b[3]) { if (p.act === 'eat') return; if (G.hint && G.hint[1].startsWith('Eten')) { inp.actPressed = true; return; } if (V.dist(kill, p) > 1.5) V.go(inp, kill.x, kill.z, 0.8); return; }
    if (!p.drag) { if (drag++ === 0 || drag % 20 === 0) inp.dragPressed = true; if (V.dist(kill, p) > 1.8) V.go(inp, kill.x, kill.z, 0.6); return; }
    V.go(inp, P.den.x, P.den.z, 1); };
  V.each = (f) => { if (f === b[1]) V.camSet(yaw0 + 0.2, 0.62, 52); if (f === b[2]) V.camSet(yaw0, 0.6, 34); if (f === b[2] + 80) V.camSet(yaw0 - 0.4, 0.58, 20); if (f === b[3] + 100) L.command('call'); if (f === 5) V.quiet(); };
}
