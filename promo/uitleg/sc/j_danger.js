// save: ch4
// gevaarlijke dieren en concurrenten
{ const V = V$, L = LION, G = L.G, P = L.P, F = L.F, W = L.W; const DU = (window.DUR || 24) + 2; V.n = V.sec(DU); V.label = 'Gevaar';
  L.start(true); const p = G.player; G.time = 9.5; p.act = null; p.health = 100; p.hunger = 85; p.thirst = 85; p.stamina = 100; P.follow = false; P.cmd = null; L.RL.intrT = 1e6;
  const el = F.brutes.find(b => b.kind === 'olifant' && !b.calf); el.st = 'roam'; el.cd = 0;
  const s = V.spot(el.x, el.z, 50, 0.8); V.tp(s.x, s.z, s.a + Math.PI); V.camSet(s.a + 0.35, 0.5, 30, true);
  const b = V.split(V.n - V.sec(2), [10.2, 4.2, 9.4], 8); const m = b[0] + Math.round((b[1] - b[0]) * 0.36);
  V.cap(b[0], m, 'Je bent niet alleen op de savanne');
  V.cap(m, b[1], 'Olifant, neushoorn, nijlpaard: eerst een waarschuwing, dan de aanval');
  V.cap(b[1], b[2], 'In de rivier liggen krokodillen');
  V.cap(b[2], V.n - 8, 'Hyena\'s en wilde honden willen je prooi: <kbd>R</kbd>brul ze weg');
  let croc = null, pk = null, roar = false, cs = null, ps = null;
  V.dip(b[1], () => { croc = F.crocs.slice().sort((a, c) => V.dist(a, P.den) - V.dist(c, P.den))[0]; for (let d = 8; d < 60 && !cs; d += 2) for (const sg of [1, -1]) { const x = croc.x + 14, z = croc.z + sg * d; if (!cs && W.heightAt(x, z) > 0.6 && !W.blocked(x, z, 1)) cs = { x, z, sg }; } V.tp(cs.x, cs.z, -cs.sg * 1.57); V.camSet(cs.sg > 0 ? 1.2 : -1.2, 0.5, 24); });
  V.dip(b[2], () => { pk = F.packs.find(k => k.kind === 'hyena'); pk.st = 'den'; pk.fear = 0; pk.deadUntil = 0; pk.told = -1; ps = V.spot(pk.den.x, pk.den.z, 44, 1); V.tp(ps.x, ps.z, ps.a + Math.PI); V.camSet(ps.a + 0.3, 0.5, 30); });
  G.hooks.drive = (inp) => { const f = V.f;
    if (f < b[1]) { const d = V.dist(el, p); if (p.health < 70) p.health = 70; if (el.st === 'charge' || f > b[1] - 75) { const a = Math.atan2(p.z - el.z, p.x - el.x) + 0.9; inp.mx = Math.cos(a); inp.mz = Math.sin(a); inp.sprint = true; } else if (el.st !== 'warn' || d > 15) V.pace(inp, el.x, el.z, 13, b[1] - 110, 4.4); return; }
    if (f < b[2]) { if (croc) V.go(inp, croc.x - 4, croc.z + cs.sg * 5, 0.7); if (p.health < 70) p.health = 70; return; }
    if (pk) { const d = V.dist(pk.den, p), h = V.near(pk.list); if (p.health < 70) p.health = 70; if (!roar) { if (d > 17) V.go(inp, pk.den.x, pk.den.z, 0.95); if (pk.st === 'harass' && f > b[2] + 170) { roar = true; G.mod.roar = 4; inp.roarPressed = true; G.shake = 0.3; } } else if (pk.st === 'harass' && f % 20 === 0) { inp.roarPressed = true; G.mod.roar = 4; } } };
  V.each = (f) => { if (f === 5) V.quiet(); };
}
