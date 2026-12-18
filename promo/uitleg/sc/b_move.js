// lopen, camera en het scherm
{ const V = V$, L = LION, G = L.G, W = L.W; const D = (window.DUR || 22) + 1.0; V.n = V.sec(D); V.label = 'De basis';
  L.start(false);
  const hole = W.nearestHole(W.spawn.x, W.spawn.z); console.log('hole', JSON.stringify(hole), 'spawn', JSON.stringify(W.spawn), 'd', Math.hypot(hole.x - W.spawn.x, hole.z - W.spawn.z));
  const p = G.player; G.time = 7.2; p.thirst = 34; p.hunger = 52;
  // begin op 75 m van de drinkplaats
  { const a = Math.atan2(W.spawn.z - hole.z, W.spawn.x - hole.x); let best = null; for (let o = 0; o < 6.3; o += 0.3) { const x = hole.x + Math.cos(a + o) * 78, z = hole.z + Math.sin(a + o) * 78; if (W.heightAt(x, z) > 1 && !W.blocked(x, z, 2)) { best = { x, z }; break; } } V.tp(best.x, best.z, Math.atan2(hole.z - best.z, hole.x - best.x)); }
  const yaw0 = Math.atan2(p.z - hole.z, p.x - hole.x) + 0.5; V.camSet(yaw0, 0.62, 19, true);
  const b = V.split(V.n - 20, [5.2, 5.2, 5.6, 5.6], 10);
  V.cap(b[0], b[1], '<kbd>pijltjes</kbd>lopen &nbsp;·&nbsp; <kbd>Shift</kbd>sprinten');
  V.cap(b[1], b[2], '<kbd>A</kbd><kbd>D</kbd>camera draaien &nbsp;·&nbsp; <kbd>W</kbd><kbd>S</kbd>zoomen');
  V.cap(b[2], b[3], 'Gezondheid, voedsel, water, energie en reserve'); V.hl(b[2], b[3], 'stats');
  const m = Math.round((b[3] + b[4]) / 2);
  V.cap(b[3], m, 'Je doelen per hoofdstuk en per dag'); V.hl(b[3], m, 'goals');
  V.cap(m, b[4], 'Tijd, windrichting en de kaart'); V.hl(m, b[4], 'clock'); V.hl(m, b[4], 'mini');
  G.hooks.drive = (inp) => { const f = V.f; const d = V.go(inp, hole.x, hole.z, 1); inp.sprint = f > b[0] + (b[1] - b[0]) * 0.5 && f < b[1] + 10; if (d < 22) { inp.mx *= 0.0; inp.mz *= 0.0; } };
  V.each = (f) => { if (f === 30) V.quiet();
    if (f >= b[1] && f < b[2]) { const k = (f - b[1]) / (b[2] - b[1]); V.camSet(yaw0 + Math.sin(k * Math.PI * 2) * 0.9, 0.62, k < 0.5 ? 19 + 60 * Math.sin(k * 2 * Math.PI) ** 2 * 0 + (k > 0.25 ? 22 : 0) : 19 + (k < 0.75 ? 22 : 0), false); }
    if (f === b[2]) V.camSet(yaw0, 0.62, 21); };
}
