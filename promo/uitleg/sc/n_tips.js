// save: ch4
// handige toetsen
{ const V = V$, L = LION, G = L.G, P = L.P; const DU = (window.DUR || 21) + 1.5; V.n = V.sec(DU); V.label = 'Handig';
  L.start(true); const p = G.player; G.time = 7.4; p.act = null; p.health = 100; p.hunger = 50; p.thirst = 85; p.stamina = 100; P.follow = true; P.cmd = null; L.RL.intrT = 1e6;
  const s = V.spot(P.den.x, P.den.z, 50, 1, false); V.tp(s.x, s.z, 1); V.pride(4); V.keepAuto = true;
  V.camSet(1.2, 0.56, 30, true);
  const b = V.split(V.n - V.sec(1.5), [8.2, 3.6, 4.2, 5.2], 8);
  V.cap(b[0], b[1], '<kbd>V</kbd>geurmodus: zie waar kuddes en roofdieren zijn');
  V.cap(b[1], b[2], '<kbd>U</kbd>automatische piloot');
  V.cap(b[2], b[3], '<kbd>+</kbd><kbd>−</kbd>tijd sneller of trager');
  V.cap(b[3], V.n - 8, '<kbd>I</kbd>hulp met alle toetsen &nbsp;·&nbsp; opslaan gaat vanzelf');
  G.hooks.drive = (inp) => { if (V.f < b[1] && !L.AUTO.on) V.go(inp, p.x + Math.cos(1), p.z + Math.sin(1), 0.7); };
  V.each = (f) => { if (f === 5) V.quiet(); if (f === b[0] + 40) { G.scentMode = true; G.events.push({ type: 'info', text: 'Geurmodus aan: je ziet waar kuddes, aas en roofdieren zijn' }); V.camSet(null, 0.6, 60); }
    if (f === b[1]) { G.scentMode = false; L.AUTO.on = true; L.AUTO.herd = null; V.camSet(null, 0.56, 26); G.events.push({ type: 'info', text: 'Automatische piloot aan: je leeuw zorgt voor zichzelf (U = uit)' }); }
    if (f === b[2]) { G.speedK = 2; } if (f === b[2] + 45) G.speedK = 4;
    if (f === b[3]) { G.speedK = 1; L.AUTO.on = false; L.setOverlay('help'); document.getElementById('vcap').style.bottom = '18px'; } };
}
