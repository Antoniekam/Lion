// save: ch4
// gebied markeren, grote kaart, indringer
{ const V = V$, L = LION, G = L.G, P = L.P, RL = L.RL, W = L.W; const D = (window.DUR || 21) + 2; V.n = V.sec(D); V.label = 'Je rijk';
  L.start(true); const p = G.player; G.time = 15.2; p.act = null; p.health = 100; p.hunger = 85; p.thirst = 85; p.stamina = 100; P.follow = true; P.cmd = null; RL.intrT = 1e6; RL.markCd = 0;
  for (const r of RL.reg) if (r.own === 1 && r !== RL.home) { r.own = 0; r.claim = 0; }
  const adj = RL.reg.filter(r => r.land && r.own === 0 && Math.abs(r.i - RL.home.i) + Math.abs(r.j - RL.home.j) === 1 && V.land(r.x, r.z) ).sort((a, b) => V.dist(a, P.den) - V.dist(b, P.den))[0];
  const a = Math.atan2(adj.z - RL.home.z, adj.x - RL.home.x); let s0 = null; for (let k = -60; k <= 60 && !s0; k += 15) { const x = adj.x - Math.cos(a) * 55 + Math.sin(a) * k, z = adj.z - Math.sin(a) * 55 - Math.cos(a) * k; if (V.land(x, z) && V.land(x + Math.cos(a) * 20, z + Math.sin(a) * 20) && V.land(x + Math.cos(a) * 45, z + Math.sin(a) * 45)) s0 = { x, z }; }
  V.tp(s0.x, s0.z, a); V.pride(4); for (const o of G.herds) if (V.dist(o, p) < 110) V.moveHerd(o, o.x + (o.x - p.x) * 3, o.z + (o.z - p.z) * 3);
  V.camSet(a + Math.PI + 0.6, 0.62, 24, true);
  const b = V.split(V.n - V.sec(2), [9.2, 5, 6.6], 8); let m1 = -1, m2 = -1, sp = false, roar = -1; const I = RL.intr;
  V.cap(b[0], b[1], '<kbd>T</kbd>zet twee geurvlaggen in een gebied naast je rijk', 'Hoofdstuk 4');
  V.cap(b[1], b[2], '<kbd>Y</kbd>de grote kaart: jouw rijk is goud');
  V.cap(b[2], V.n - 8, 'Indringer? <kbd>R</kbd>brul hem weg, of vecht');
  G.hooks.drive = (inp) => { const f = V.f;
    if (f < b[1]) { if (m1 < 0) { if (f > b[0] + 50) { inp.markPressed = true; if (adj.claim > 0) m1 = f; } return; }
      if (m2 < 0) { const d = Math.hypot(p.x - s0.x, p.z - s0.z); if (d < 36) { V.go(inp, s0.x + Math.cos(a) * 60, s0.z + Math.sin(a) * 60); inp.sprint = d > 4 && d < 30; } else if (RL.markCd <= 0) { inp.markPressed = true; if (adj.own === 1) m2 = f; } } return; }
    if (f >= b[2]) { if (!sp) { sp = true; const e = I.e, an = a + 0.4; e.x = p.x + Math.cos(an) * 52; e.z = p.z + Math.sin(an) * 52; e.h = an + Math.PI; I.st = 'come'; I.roared = false; I.t = 0; L.handleEvents(); G.events.push({ type: 'intruder', text: 'Een zwervende leeuw nadert je hol' }); }
      const d = V.dist(I.e, p); if (I.st === 'come' || I.st === 'face') { if (roar < 0 && d > 19) { V.go(inp, I.e.x, I.e.z, 1); I.st = 'come'; I.t = 9; } else if (roar < 0) { roar = f; G.mod.roar = 6; inp.roarPressed = true; G.shake = 0.3; } } } };
  V.each = (f) => { if (f === 5) V.quiet(); if (f === b[1]) { L.setOverlay('map'); } if (f === b[2]) { L.setOverlay(null); V.camSet(a + Math.PI + 0.4, 0.5, 34); } };
}
