// save: ch4
// seizoenen, grote trek en bosbrand
{ const V = V$, L = LION, G = L.G, P = L.P, SE = L.SE, W = L.W; const DU = (window.DUR || 20) + 2; V.n = V.sec(DU); V.label = 'Seizoenen';
  L.start(true); const p = G.player; p.act = null; p.health = 100; p.hunger = 85; p.thirst = 85; p.stamina = 100; P.follow = true; P.cmd = null; L.RL.intrT = 1e6; L.X.fireDay = 1e6;
  // een dag en uur waarop het regent
  const sh = (yd) => yd < 2.9 && Math.sin(yd * 6.2832 * 1.7 + 4.2) + 0.55 * Math.sin(yd * 6.2832 * 4.3 + 1) > 0.9; let yd = 0; for (let y = 0.3; y < 2.8; y += 0.01) { const h = ((y - 1 + 6) % 1) * 24; if (sh(y) && sh(y + 0.03) && h > 8 && h < 15) { yd = y; break; } }
  const setYd = (y, year = 0) => { const t = y - 1 + 6 * (year + 1); G.day = Math.floor(t) + 1; G.time = (t - Math.floor(t)) * 24; L.RL.day = G.day; L.V.day = G.day; P.day = G.day; L.TR.day = G.day; L.DN.day = G.day; L.H.dday = G.day; };
  setYd(yd); console.log('yd', yd, G.day, G.time);
  const s0 = V.spot(P.den.x, P.den.z, 60, 2, false); V.tp(s0.x, s0.z, 2); V.pride(4); SE.was = false; SE.rain = 0.9; SE.wet = 0.8; V.skip(1.5); V.quiet();
  V.camSet(0.5, 0.5, 26, true);
  const b = V.split(V.n - V.sec(2), [7, 5, 8.4], 8); let hd = null, fire = null;
  V.cap(b[0], b[1], 'Een jaar duurt zes dagen. Regentijd: alles is groen');
  V.cap(b[1], b[2], 'Droge tijd: de kuddes trekken naar de rivier');
  V.cap(b[2], V.n - 8, 'Bosbrand! Ga opzij of het water in');
  V.dip(b[1], () => { setYd(4.4); SE.rain = 0; SE.wet = 0; SE.was = false; hd = G.herds.filter(h => h.dryHome && h.kind === 'gnoe' && h.members.length > 5)[0] || G.herds.filter(h => h.dryHome && h.members.length > 5)[0]; const d = hd.dryHome; const a = Math.atan2(d.z - W.riverZ(d.x), 1); V.moveHerd(hd, d.x - 50, d.z + 4); hd.dryHome = d; hd.tx = d.x + 40; hd.tz = d.z; hd.trek = true; for (const m of hd.members) { m.state = 'walk'; } const s = V.spot(d.x - 40, d.z, 30, 1.57 * Math.sign(d.z - W.riverZ(d.x)), false) || { x: d.x - 40, z: d.z + 30, a: 1.57 }; V.tp(s.x, s.z, s.a + Math.PI); P.follow = false; P.lions.forEach(l => { l.x = P.den.x; l.z = P.den.z; }); V.camSet(s.a - 0.35, 0.5, 46); });
  V.dip(b[2], () => { let s = null; for (let r = 80; r < 300 && !s; r += 30) s = V.spot(P.den.x, P.den.z, r, 3.5, false); V.tp(s.x, s.z, 0); V.pride(4); V.wind(1, 0.2); G.time = 15.5; fire = true; L.startFire(p.x - 52, p.z - 10); L.X.fire.go = 8; V.camSet(0.3, 0.52, 40); });
  G.hooks.drive = (inp) => { const f = V.f;
    if (f < b[1]) { SE.rain = Math.max(SE.rain, 0.85); V.go(inp, p.x + Math.cos(0.5 + Math.PI), p.z + Math.sin(0.5 + Math.PI), 0.6); return; }
    if (f < b[2]) { if (hd) { hd.timer = 1e9; hd.trek = true; for (const m of hd.members) { m.alert = 0; if (m.state === 'flee') m.state = 'walk'; } hd.flee = 0; } return; }
    if (fire) { G.wind.ang = Math.atan2(0.2, 1); if (p.health < 70) p.health = 70; if (f > b[2] + 60) { inp.mx = 0.35; inp.mz = 1; inp.sprint = f > b[2] + 110; } } };
  V.each = (f) => { if (f === 5) V.quiet(); };
}
