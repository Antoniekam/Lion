// save: end
// slot
{ const V = V$, L = LION, G = L.G, P = L.P; const DU = (window.DUR || 8) + 5.5; V.n = V.sec(DU); V.fadeOut = 30;
  L.start(true); const p = G.player; G.time = 17.15; p.act = null; p.health = 100; p.hunger = 85; p.thirst = 85; p.stamina = 100; P.follow = true; P.cmd = null; L.RL.intrT = 1e6; for (const l of P.lions) l.job = 'mee';
  const s = V.spot(P.den.x, P.den.z, 70, 0.3, false); V.tp(s.x, s.z, s.a); V.pride(4); for (const o of G.herds) if (V.dist(o, p) < 120) V.moveHerd(o, o.x + (o.x - p.x) * 3, o.z + (o.z - p.z) * 3);
  document.getElementById('hud').classList.add('hide'); V.camSet(s.a + 2.6, 0.5, 20, true);
  V.card(V.n - V.sec(5.2), V.n, 'LION', 'Be a lion, become a king', 'Word koning van de Serengeti<br><span style="font:600 16px Segoe UI,sans-serif;letter-spacing:.12em;color:#e8c27a">lion3d.steep-paper-381c.workers.dev</span>', 0.5);
  G.hooks.drive = (inp) => { V.go(inp, p.x + Math.cos(s.a), p.z + Math.sin(s.a), 0.62); };
  V.each = (f) => { L.cam.tyaw -= 0.0035; L.cam.tdist = 20 + f * 0.03; V.quiet(); };
}
