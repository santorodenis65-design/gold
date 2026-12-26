// MATTONCINI: la racchetta segue il dito, la palla rompe un muro disegnato con le figure del gioco.
GOLD.game(scheda(["drag"]), (g) => {
  figure(g);
  const lato = COSI("gigante") ? 8 : 4, quota = 139, alza = alto(P.figure.giocatore) / 2;
  let io, portatore, gemello = null, R, muro = 0, scende = 0, rilancio = 0, colpi = 0, noia = 0;

  /** Il muro è una figura ingrandita: un LED = un mattone. Più è fitto, più mattoni riempiono i vuoti. */
  function costruisci() {
    const f = primo([P.figure.buono, P.figure.cattivo, P.figure.giocatore][muro % 3]), w = 7, h = 5, x0 = 45 - f[0].length * w / 2 + w / 2;
    f.forEach((riga, r) => [...riga].forEach((c, k) => {
      const pieno2 = c !== "." && c !== "k", posto = P.densita >= 5 || (P.densita === 4 && (r + k) % 3 !== 0) || (P.densita === 3 && (r + k) % 2 === 0);
      if (!pieno2 && !posto) return;
      g.add({ tag: "mattone", x: x0 + k * w, y: 20 + r * h, w: w - 1, h: h - 1, color: pieno2 ? c : TINTE.fondo, forza: 1, edge: "none", z: -1 });
    }));
    muro++; scende = 0;
  }
  function palla(x, y, verso = g.rnd(-0.8, 0.8)) {
    g.add({ shape: "ball", tag: "palla", w: lato, h: lato, color: "w", x, y, vx: Math.sin(verso), vy: -Math.cos(verso), edge: "none", z: 3 });
  }
  function cade(cattivo, x, y) {
    const v = (32 + 22 * sforzo(g)) * Math.sqrt(RAPIDO);
    g.add({ sprite: cattivo ? "cattivo" : "buono", tag: cattivo ? "cattivo" : "buono", x, y, vy: v, v, w: cattivo ? 6 : 10, h: cattivo ? 6 : 10 });
  }
  function rompi(p, m) {
    const dx = (p.x - m.x) / (m.w + p.w), dy = (p.y - m.y) / (m.h + p.h);
    if (Math.abs(dx) > Math.abs(dy)) p.vx = Math.abs(p.vx) * Math.sign(dx || 1); else p.vy = Math.abs(p.vy) * Math.sign(dy || 1);
    if (!g.all("mattone").includes(m)) return;
    g.remove(m); colpi++; g.burst(m.x, m.y, m.color, 7); g.tone(330 + Math.min(12, colpi) * 60, 0.06, "square");
    R.punti(5 * Math.min(5, 1 + Math.floor(colpi / 3)), m.x, m.y);
    if (g.chance(0.2)) cade(false, m.x, m.y); else if (g.time > 3 && g.chance((0.05 + 0.12 * pieno(g)) * FITTO)) cade(true, m.x, m.y);
  }
  function sulla(p, r) {   // più lontano dal centro tocca, più la palla va di lato
    if (p.vy < 0) return;
    const a = g.clamp((p.x - r.x) / (r.w / 2 + 2), -1, 1) * 1.05 + g.rnd(-0.12, 0.12);
    p.vx = Math.sin(a); p.vy = -Math.cos(a); p.y = quota - 2 - lato / 2; colpi = 0; g.sfx("click");
  }
  return {
    start() {
      scena(g); costruisci();
      R = regole(g, {
        buoni: (n) => { for (let i = 0; i < n; i++) cade(false, g.rnd(8, 82), -8 - i * 9); },
        cattivi: (n) => { for (let i = 0; i < Math.min(5, n); i++) cade(true, 9 + g.rndi(0, 5) * 14, -8 - i * 16); },
      });
      io = g.add({ tag: "player", x: 45, y: quota, w: 22, h: 3, color: TINTE.bordo, edge: "none", z: 2 });
      portatore = g.add({ sprite: "io", tag: "portatore", x: 45, y: quota + 3 + alza, edge: "none", z: 2 });
      if (COSI("specchio")) gemello = g.add({ tag: "player", x: 45, y: quota, w: 22, h: 3, color: TINTE.evidenza, edge: "none", z: 1 });
      g.onHit("palla", "mattone", rompi);
      g.onHit("palla", "player", sulla);
      g.onHit("player", "buono", (chi, e) => { g.remove(e); R.preso(e.x, e.y); });
      g.onHit("player", "cattivo", (chi, e) => { g.remove(e); R.colpito(e.x, e.y); });
      rilancio = 0.6;
    },
    update(dt) {
      R.passo(dt);
      const d = sforzo(g), ritmo = R.ritmo(), v = (58 + 34 * d) * RAPIDO * ritmo, palle = g.all("palla");
      io.w = g.lerp(24, 15, pieno(g));
      if (g.touch.down) io.x = g.lerp(io.x, g.touch.x, 0.4);
      io.x = g.clamp(io.x, io.w / 2, 90 - io.w / 2);
      portatore.x = g.clamp(io.x, alza, 90 - alza);
      noia = R.fermo > 4 ? noia + dt * ritmo : 0;   // chi sta fermo viene preso di mira
      if (noia > 2.2) { noia = 0; cade(true, io.x, 60); }
      if (gemello) { gemello.x = 90 - io.x; gemello.w = io.w; }
      if (palle.length === 0) { rilancio -= dt; if (rilancio <= 0) { palla(io.x, quota - 6); if (COSI("rimbalzo")) palla(io.x, quota - 6); } }
      for (const p of palle) {
        p.vx += R.vento * 0.9 * dt; if (COSI("calamita") && p.vy > 0) p.vx += g.clamp((io.x - p.x) / 40, -1, 1) * 1.3 * dt;
        const l = Math.hypot(p.vx, p.vy) || 1; p.vx /= l; p.vy /= l;
        if (Math.abs(p.vy) < 0.3) p.vy = p.vy < 0 ? -0.3 : 0.3;
        p.x += p.vx * v * dt; p.y += p.vy * v * dt;
        if ((p.x < lato / 2 && p.vx < 0) || (p.x > 90 - lato / 2 && p.vx > 0)) { p.vx = -p.vx; g.sfx("step"); }
        if (p.y < lato / 2 && p.vy < 0) { p.vy = -p.vy; g.sfx("step"); }
        if (p.y < 158) continue;
        if (g.time < 7 || R.scudo) { if (g.time >= 7) R.scudo = false; p.vy = -Math.abs(p.vy); p.y = 156; g.sfx("hit"); continue; }   // all'inizio c'è una rete
        g.remove(p);
        if (g.count("palla") === 0) { R.salvo = 0; R.colpito(p.x, 154); rilancio = 0.8; }
      }
      for (const tag of ["buono", "cattivo"]) for (const e of g.all(tag)) { e.vy = e.v * ritmo; e.vx = R.vento * 20; if (tag === "buono") attira(g, e, io, dt); }
      scende += dt * ritmo;
      if (scende > g.lerp(5, 2, Math.min(1.2, d)) / FITTO) {   // il muro scende piano piano
        scende = 0; let basso = 0;
        for (const m of g.all("mattone")) { m.y += 2; basso = Math.max(basso, m.y); }
        if (basso > 126) { for (const m of g.all("mattone")) if (m.y > 100) { g.burst(m.x, m.y, m.color, 4); g.remove(m); } R.salvo = 0; R.colpito(45, 126); }
      }
      if (g.count("mattone") === 0) { g.sfx("win"); R.annuncia("MURO " + (muro + 1)); g.score(100); costruisci(); }
    },
    draw() {
      if (g.time < 7) { if (g.time < 5.5 || g.time * 8 % 2 < 1) for (let x = 0; x < 90; x += 3) g.rect(x, 159, 2, 1, "c"); } else if (R.scudo) g.rect(0, 158, 90, 2, "c");
      for (const p of g.all("palla")) g.px(p.x - 1, p.y - 1, TINTE.evidenza);
      R.disegna([io, ...g.all("palla")], 8);
    },
  };
});
