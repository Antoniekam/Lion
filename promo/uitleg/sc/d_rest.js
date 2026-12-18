// rusten, middaghitte en nacht
{ const V = V$, L = LION, G = L.G, W = L.W; const D = (window.DUR || 19) + 1.5; V.n = V.sec(D); V.label = 'Rusten';
  L.start(false); const p = G.player; G.time = 9.15; p.stamina = 14; p.thirst = 80; p.hunger = 80; L.H.tips.start = 1; L.H.tips.stalk = 1;
  const tr = W.trees.filter(t => V.land(t.x + 14, t.z + 6) && V.dist(t, W.spawn) < 260 && t.s > 0.9).sort((a, b) => V.dist(a, W.spawn) - V.dist(b, W.spawn))[2];
  V.tp(tr.x + 15, tr.z + 7, 2.5); for (const o of G.herds) if (V.dist(o, p) < 120) V.moveHerd(o, o.x + (o.x - p.x) * 3, o.z + (o.z - p.z) * 3);
  V.camSet(0.9, 0.58, 17, true);
  const b = V.split(V.n - V.sec(1.5), [6, 6.8, 6.4], 8);
  V.cap(b[0], b[1], '<kbd>Z</kbd>rusten: energie komt terug en de tijd gaat sneller');
  V.cap(b[1], b[2], 'Middaghitte: zoek de schaduw van een boom op'); V.hl(b[1] + 20, b[2], 'heat');
  V.cap(b[2], V.n - 8, 'Nacht: prooi ziet je slechter, hyena\'s worden wakker');
  V.dip(b[2], () => { G.time = 17.2; V.camSet(2.2, 0.5, 19); });
  G.hooks.drive = (inp) => { const f = V.f;
    if (f < b[1]) { if (f > b[0] + 25) V.rest(inp, true); return; }
    if (f < b[2]) { if (f < b[1] + 12) { V.rest(inp, false); return; } const d = V.dist(tr, p); if (d > 2.4 && !G.shade || d > 3.2) { V.go(inp, tr.x + 1.2, tr.z + 0.8, 0.9); if (p.act) inp.restToggle = false; } else V.rest(inp, true); if (G.time < 11.3) G.time = 11.3; return; }
    V.rest(inp, true); };
  V.each = (f) => { if (f === b[1]) V.camSet(1.5, 0.66, 22); if (f === 5) V.quiet(); };
}
