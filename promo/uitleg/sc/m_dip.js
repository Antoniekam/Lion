// save: ch7
// diplomatie met andere troepen
{ const V = V$, L = LION, G = L.G, P = L.P, TR = L.TR; const DU = (window.DUR || 16) + 2; V.n = V.sec(DU); V.label = 'Diplomatie';
  L.start(true); const p = G.player; G.time = 16.3; p.act = null; p.health = 100; p.hunger = 85; p.thirst = 85; p.stamina = 100; P.follow = true; P.cmd = null; L.RL.intrT = 1e6;
  const t = TR.list.find(o => !o.down && !o.peace) || TR.list[0]; t.rel = 34; t.st = 'home'; L.RU.known[t.id] = true; console.log('tribe', t.name, t.rel, t.st);
  const k = t.king; const s = V.spot(k.x, k.z, 36, Math.atan2(P.den.z - k.z, P.den.x - k.x)); V.tp(s.x, s.z, s.a + Math.PI); V.pride(4);
  V.camSet(s.a + 0.5, 0.52, 26, true);
  const b = V.split(V.n - V.sec(2), [9.2, 7], 8), m = b[0] + Math.round((b[1] - b[0]) * 0.42); let done = false;
  V.cap(b[0], m, 'Er wonen meer troepen op de savanne', 'Hoofdstuk 7');
  V.cap(m, b[1], 'Geef een prooi als geschenk en sluit vrede met <kbd>E</kbd>');
  V.cap(b[1], V.n - 8, '…of daag hun koning uit met <kbd>R</kbd>. Jij kiest');
  G.hooks.drive = (inp) => { const f = V.f; if (f < b[1] - 50) { V.pace(inp, k.x, k.z, 10, b[1] - 80, 4.4); return; } if (!done && G.hint && G.hint[1].includes('Sluit vrede')) { inp.actPressed = true; done = true; } };
  V.each = (f) => { if (f === 5) V.quiet(); if (f === b[1] + 50) { L.setPaused(true); L.toggleDen(true, 'dip'); document.getElementById('vcap').style.bottom = '18px'; } };
}
