// save: ch5
// welpen en hyena's
{ const V = V$, L = LION, G = L.G, P = L.P, D = L.D; const DU = (window.DUR || 11) + 2; V.n = V.sec(DU); V.label = 'Dynastie';
  L.start(true); const p = G.player; G.time = 16.6; p.act = null; p.health = 100; p.hunger = 85; p.thirst = 85; p.stamina = 100; P.follow = false; P.cmd = null; P.food = 80; L.RL.intrT = 1e6;
  for (const l of P.lions) { l.job = 'mee'; } L.DN.auto = false; L.DN.n = { jager: 0, wachter: 0, oppas: 0 };
  V.tp(P.den.x + 2.5, P.den.z + 2, 4); V.pride(5); D.litterT = 0; D.raid = false; for (const h of D.hy) h.st = 'off';
  V.skip(1.5); for (const c of D.cubs) c.age = 0.22; V.skip(1); V.quiet();
  V.camSet(1.1, 0.55, 12, true); P.lions.forEach((l, i) => { l.x = P.den.x + Math.cos(i * 1.3) * (7 + i); l.z = P.den.z + Math.sin(i * 1.3) * (7 + i); });
  const b = V.split(V.n - V.sec(2), [3.4, 8], 8); let far = null, sp = false, roar = false;
  V.cap(b[0], b[1], 'Welpen! Ze spelen rond het hol', 'Hoofdstuk 5');
  V.cap(b[1], V.n - 8, '\'s Nachts komen de hyena\'s: zet een oppas neer of blijf in de buurt');
  V.dip(b[1], () => { G.time = 18.9; const a = 0.6; far = { x: P.den.x + Math.cos(a) * 85, z: P.den.z + Math.sin(a) * 85 }; P.lions.forEach((l, i) => { l.x = far.x + i * 3; l.z = far.z + (i % 2) * 4; }); P.cmd = { type: 'wait', t: 1e9 }; const s = V.spot(P.den.x, P.den.z, 26, 2.6, false); V.tp(s.x, s.z, s.a + Math.PI); V.camSet(s.a + 0.5, 0.52, 25); });
  G.hooks.drive = (inp) => { const f = V.f; if (f < b[1]) { for (const c of D.cubs) { if (c.st !== 'play' && c.timer > 1) c.timer = 0.5; } return; }
    if (!sp && G.night) { const hy = D.hy; if (hy[0].st !== 'off' || f > b[1] + 40) { sp = true; const a = 4.2; hy.forEach((h, i) => { h.x = P.den.x + Math.cos(a) * 44 + i * 3; h.z = P.den.z + Math.sin(a) * 44 + (i % 2) * 3; h.st = 'come'; h.fear = 0; h.t = 70; h.vis = true; h.h = a + Math.PI; }); D.raid = true; if (hy[0].st === 'come') G.events.push({ type: 'hyenas', text: "Hyena's sluipen naar je welpen" }); } return; }
    if (sp) { const h = V.near(D.hy.filter(h => h.st !== 'off' && h.st !== 'flee')); for (const c of D.cubs) if (c.hp < 60) c.hp = 60; if (!h) return; const d = V.dist(h, p); if (f < b[1] + 130) { for (const o of D.hy) o.fear = Math.min(o.fear, 0.2); return; } inp.sprint = true; V.go(inp, h.x, h.z); if (d < 16 && !roar) { roar = true; inp.roarPressed = true; G.shake = 0.3; } if (d < 8) inp.leapPressed = true; } };
}
