// save: ch6
// het dorp: vee en speerdragers
{ const V = V$, L = LION, G = L.G, P = L.P, VI = L.V; const DU = (window.DUR || 13) + 2; V.n = V.sec(DU); V.label = 'Het dorp';
  L.start(true); const p = G.player; G.time = 10.2; p.act = null; p.health = 100; p.hunger = 60; p.thirst = 85; p.stamina = 100; P.follow = false; P.cmd = null; L.RL.intrT = 1e6; VI.anger = 0; VI.hunt = null; VI.huntDelay = 0; VI.seen = true;
  const hd = VI.herd; V.moveHerd(hd, VI.pasture.x, VI.pasture.z); hd.timer = 1e9;
  const s = V.spot(VI.pasture.x, VI.pasture.z, 46, Math.atan2(VI.pasture.z - VI.z, VI.pasture.x - VI.x)); V.tp(s.x, s.z, s.a + Math.PI);
  V.camSet(s.a + 0.25, 0.5, 34, true);
  const b = V.split(V.n - V.sec(2), [4.8, 8.2], 8); let kill = null, q = null, sp = false;
  V.cap(b[0], b[1], 'Vee bij het dorp: makkelijke prooi…', 'Hoofdstuk 6');
  V.cap(b[1], V.n - 8, '…maar de speerdragers nemen wraak. Rennen!');
  G.hooks.drive = (inp) => { const f = V.f; if (p.health < 75) p.health = 75;
    if (!kill) { V.calm(hd, 0.6); if (f < b[0] + 40) { V.pace(inp, hd.x, hd.z, 24, b[0] + 40, 4.4); return; } q = (q && hd.members.includes(q)) ? q : V.near(hd.members); G.mod.strike = 5; inp.sprint = true; const d = V.go(inp, q.x, q.z); if (d < 8.5) inp.leapPressed = true; const k = G.carcasses.find(k => k.meat > 0 && V.dist(k, p) < 30); if (k) kill = k; return; }
    if (f < b[1] + 20) return;
    if (!sp) { sp = true; VI.anger = 80; VI.huntDelay = 0.05; return; }
    const hs = VI.men.filter(m => m.st === 'hunt'); if (hs.length && !sp.t) { sp = { t: 1 }; hs.forEach((m, i) => { const a = Math.atan2(VI.z - p.z, VI.x - p.x) + (i - 1) * 0.25; m.x = p.x + Math.cos(a) * 30; m.z = p.z + Math.sin(a) * 30; }); V.camSet(Math.atan2(p.z - VI.z, p.x - VI.x) + 0.5, 0.52, 36); }
    if (hs.length) { const m = V.near(hs), a = Math.atan2(p.z - m.z, p.x - m.x) + Math.sin(f * 0.07) * 0.5; if (f > b[1] + 95) { inp.mx = Math.cos(a); inp.mz = Math.sin(a); inp.sprint = true; } } };
  V.each = (f) => { if (f === 5) V.quiet(); };
}
