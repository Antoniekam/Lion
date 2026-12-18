// save: ch6
// erfgenaam en opvolging
{ const V = V$, L = LION, G = L.G, P = L.P; const DU = (window.DUR || 13) + 3; V.n = V.sec(DU); V.label = 'Dynastie';
  L.start(true); const p = G.player; G.time = 8.2; p.act = null; p.health = 100; p.hunger = 85; p.thirst = 85; p.stamina = 100; P.follow = true; P.cmd = null; L.RL.intrT = 1e6;
  for (const l of P.lions) l.job = 'mee'; L.L.day0 = G.day - 19;
  const s = V.spot(P.den.x, P.den.z, 40, 0.5, false); V.tp(s.x, s.z, s.a + Math.PI); V.pride(4); const heir = P.lions.find(l => l.heir); console.log('heir', heir && heir.name, P.lions.map(l => l.name + (l.child ? 'c' : '') + (l.heir ? 'H' : '')).join(','));
  if (heir) { heir.x = p.x + 2.5; heir.z = p.z + 2; }
  for (const o of G.herds) if (V.dist(o, p) < 110) V.moveHerd(o, o.x + (o.x - p.x) * 3, o.z + (o.z - p.z) * 3);
  V.camSet(s.a + Math.PI + 2.4, 0.5, 15, true);
  const b = V.split(V.n - V.sec(3), [6.6, 3.2, 4.2], 8);
  V.cap(b[0], b[1], 'Een volwassen zoon wordt je erfgenaam', 'Hoofdstuk 5');
  V.cap(b[1], b[2], 'Ook een koning wordt oud…');
  V.cap(b[2], V.n - 8, '…daarna speel je verder als je zoon');
  document.getElementById('vcap').style.bottom = '18px';
  G.hooks.drive = (inp) => { if (V.f < b[1]) V.go(inp, P.den.x, P.den.z, 0.55); };
  V.each = (f) => { if (f === 5) V.quiet(); if (f < b[1]) L.cam.tyaw -= 0.004;
    if (f === b[1]) { L.setPaused(true); L.toggleDen(true, 'dyn'); }
    if (f === b[2] + 25) { V.key('#den button[data-a="abd"]'); L.toggleDen(false); L.setPaused(false); document.getElementById('vcap').style.bottom = '128px'; V.camSet(null, 0.5, 14); } };
}
