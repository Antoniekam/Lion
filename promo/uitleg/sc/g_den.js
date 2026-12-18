// save: ch5
// het hol: taken, beleid en vaardigheden
{ const V = V$, L = LION, G = L.G, P = L.P; const D = (window.DUR || 20) + 1.5; V.n = V.sec(D); V.label = 'Het hol';
  L.start(true); const p = G.player; G.time = 9; p.act = null; p.health = 100; p.hunger = 80; p.thirst = 80; L.H.pts = Math.max(L.H.pts, 2);
  V.tp(P.den.x + 8, P.den.z + 6, 1); V.pride(4); P.follow = false; L.DN.auto = false; L.DN.n = { jager: 0, wachter: 0, oppas: 0 };
  V.camSet(0.8, 0.62, 22, true);
  document.getElementById('vcap').style.bottom = '18px';
  const b = V.split(V.n - V.sec(1.5), [10.5, 4.6, 4.8], 8), o = b[0] + 40, w = (b[1] - o) / 6;
  V.cap(b[0], o + w, '<kbd>H</kbd>het hol: hier bestuur je je troep');
  V.cap(o + w, b[1], 'Jagers halen voedsel · wachters bewaken de grens · een oppas past op de welpen');
  V.cap(b[1], b[2], 'Beleid: hoeveel risico neemt je troep?');
  V.cap(b[2], V.n - 8, 'Vaardigheden: elk nieuw niveau levert een punt op');
  const cl = (j) => V.key('#den button[data-a="cnt"][data-j="' + j + '"][data-d="1"]');
  V.each = (f) => { if (f === 5) V.quiet();
    if (f === o) { L.setPaused(true); L.toggleDen(true, 'taken'); }
    if (f === Math.round(o + w * 1.6) || f === Math.round(o + w * 2.3)) cl('jager'); if (f === Math.round(o + w * 3.4)) cl('wachter'); if (f === Math.round(o + w * 4.6)) cl('oppas');
    if (f === b[1]) V.key('#den button[data-v="pol"]'); if (f === b[2]) V.key('#den button[data-v="skills"]');
    if (f === b[2] + 60) { const s = document.querySelector('#den button[data-a="sk"]:not(:disabled):not(.on)'); if (s) s.click(); } };
}
