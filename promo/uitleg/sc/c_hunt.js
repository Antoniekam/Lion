// drinken en de eerste jacht
{ const V = V$, L = LION, G = L.G, W = L.W; const D = (window.DUR || 29) + 2.5; V.n = V.sec(D); V.label = 'Jagen';
  L.start(false); const p = G.player; G.time = 7.6; p.thirst = 44; p.hunger = 38; G.hooks.hero && 0;
  const hole = W.nearestHole(W.spawn.x, W.spawn.z);
  // punt aan de waterkant
  let edge = null, a0 = Math.atan2(W.spawn.z - hole.z, W.spawn.x - hole.x); for (let r = hole.r + 12; r > 0 && !edge; r -= 0.4) { const x = hole.x + Math.cos(a0) * r, z = hole.z + Math.sin(a0) * r, h = W.heightAt(x, z); if (W.waterDist(x, z) < 1.3 && h < 0.4 && h > -0.4) edge = { x, z }; }
  V.tp(edge.x + Math.cos(a0) * 13, edge.z + Math.sin(a0) * 13, a0 + Math.PI);
  const hd = G.herds.filter(h => h.kind === 'gazelle' || h.kind === 'impala').sort((a, b) => V.dist(a, p) - V.dist(b, p))[0];
  const sp = V.spot(edge.x, edge.z, 86, a0); V.moveHerd(hd, sp.x, sp.z); V.wind(edge.x - sp.x, edge.z - sp.z);
  for (const o of G.herds) if (o !== hd && V.dist(o, sp) < 150) V.moveHerd(o, o.x + (o.x - sp.x) * 2, o.z + (o.z - sp.z) * 2);
  const yaw0 = sp.a + Math.PI - 0.55; V.camSet(a0 - 0.5, 0.6, 17, true);
  const b = V.split(V.n - V.sec(2.5), [4.2, 5.5, 10.5, 5, 3.6], 8); let ph = 0, q = null, kill = null;
  V.cap(b[0], b[1], 'Dorst? <kbd>E</kbd>drinken bij het water', 'De basis');
  V.cap(b[1], b[2], 'De geurwijzer wijst naar de dichtstbijzijnde kudde');
  const m2 = b[2] + Math.round((b[3] - b[2]) * 0.62);
  V.cap(b[2], m2, '<kbd>C</kbd>sluipen: door hoog gras en tegen de wind in'); V.cap(m2, b[3], 'De balk laat zien of de prooi je doorheeft'); V.hl(m2, b[3], 'stance');
  V.cap(b[3], b[4], '<kbd>Shift</kbd>sprint &nbsp;en&nbsp; <kbd>Spatie</kbd>spring');
  V.cap(b[4], V.n - 8, '<kbd>E</kbd>eten tot je buik vol is');
  G.hooks.drive = (inp) => { const f = V.f; G.wind.ang = Math.atan2(edge.z - sp.z, edge.x - sp.x);
    if (f < b[1]) { if (p.act === 'drink') return; if (G.hint && G.hint[1] === 'Drinken') { if (f > b[0] + 30) inp.actPressed = true; } else V.go(inp, hole.x, hole.z, 0.8); return; }
    if (!kill) V.calm(hd, f < b[3] ? 0.72 : 0.9);
    if (f < b[2]) { V.pace(inp, hd.x, hd.z, 40, b[2], 4.4); return; }
    if (f < b[3] + 22) { V.stalk(inp, true); q = V.near(hd.members); V.pace(inp, q.x, q.z, 12, b[3] + 10, 1.75); return; }
    if (!kill) { q = (q && q.state !== 'down' && hd.members.includes(q)) ? q : V.near(hd.members); G.mod.strike = 5; inp.sprint = true; const d = V.go(inp, q.x + Math.cos(q.h) * q.speed * 0.3, q.z + Math.sin(q.h) * q.speed * 0.3); if (d < 8.5) inp.leapPressed = true; const c = G.carcasses.find(c => c.meat > 0); if (c) kill = c; return; }
    if (p.act === 'eat') return; if (G.hint && G.hint[1].startsWith('Eten')) { inp.actPressed = true; return; } if (V.dist(kill, p) > 1.5) V.go(inp, kill.x, kill.z, 0.8); };
  V.each = (f) => { if (f === b[1]) V.camSet(yaw0, 0.55, 26); if (f === b[2]) V.camSet(yaw0 + 0.3, 0.5, 33); if (f === m2) V.camSet(yaw0 + 0.1, 0.5, 26); if (f === b[3]) V.camSet(yaw0, 0.56, 27); if (f === b[4]) V.camSet(yaw0 - 0.5, 0.55, 14); if (f === 20) V.quiet(); };
}
