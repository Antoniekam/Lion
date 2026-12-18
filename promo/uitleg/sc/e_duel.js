// de troep vinden en het duel met de koning
{ const V = V$, L = LION, G = L.G, P = L.P; const D = (window.DUR || 21) + 3.2; V.n = V.sec(D); V.label = 'Het duel';
  L.start(false); const p = G.player; G.time = 16.4; p.thirst = 85; p.hunger = 85; G.kills = 3; L.setChapter(2, true); L.H.tips.start = 1; L.H.tips.stalk = 1; L.H.xp = 40;
  const k = P.king; k.x = P.den.x + 7; k.z = P.den.z + 5; const sp = V.spot(k.x, k.z, 34, Math.atan2(k.z - P.den.z, k.x - P.den.x)); V.tp(sp.x, sp.z, sp.a + Math.PI);
  for (const o of G.herds) if (V.dist(o, p) < 130) V.moveHerd(o, o.x + (o.x - p.x) * 3, o.z + (o.z - p.z) * 3);
  V.camSet(sp.a + 0.6, 0.6, 20, true);
  const b = V.split(V.n - V.sec(3.2), [6.2, 6.6, 5.2, 3.4], 8); let won = false;
  V.cap(b[0], b[1], 'Bij de rotsen: <kbd>E</kbd>daag de koning uit', 'Hoofdstuk 2');
  V.cap(b[1], b[2], 'Zie je een <b style="color:#ff6b4a">!</b> &nbsp;boven hem? Ren opzij');
  V.cap(b[2], b[3], 'Herstelt hij? <kbd>Spatie</kbd>sla toe');
  V.cap(b[3], V.n - 8, 'Win je, dan is de troep van jou');
  G.hooks.drive = (inp, dt) => { const f = V.f;
    if (!P.duel && !P.owned) { P.near = 0; if (f < b[1] - 12) V.pace(inp, k.x, k.z, 10.5, b[1] - 30, 4.4); else if (G.hint && G.hint[1].startsWith('Daag')) inp.actPressed = true; else V.go(inp, k.x, k.z, 0.6); return; }
    if (P.duel) { P.duel.dmg = 9; if (p.health < 55) p.health = 55; G.mod.dmgOut = f >= b[3] - 45 ? 60 : 0.45; L.autoStep(inp, dt); return; }
    if (P.owned && !won) { won = true; V.camSet(null, 0.55, 16); } };
  V.each = (f) => { if (f === b[1]) V.camSet(null, 0.72, 24); if (f === 5) V.quiet(); if (P.duel) L.cam.tyaw += 0.004; };
}
