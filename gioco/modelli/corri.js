// CORRI: un tocco fa saltare (tenendo premuto si salta più in alto, un secondo tocco salta ancora in aria).
GOLD.game(scheda(["tap"]), (g) => {
  const indietro = COSI("specchio"), k = COSI("gigante") ? 2 : 1;
  figure(g, indietro ? specchia(P.figure.giocatore) : P.figure.giocatore);
  const SUOLO = 138, A = indietro ? -1 : 1, casa = indietro ? 66 : 24, piedi = SUOLO - alto(P.figure.giocatore) * k / 2;
  let io, R, strada = 0, prossimo = 60, salti = 0, presa = 0, aTerra = true;

  const corsa = () => (44 + 26 * sforzo(g)) * RAPIDO * (1 + 0.28 * R.vento);
  /** Durata del salto: abbastanza lunga da scavalcare un ostacolo a qualunque velocità. */
  const durata = () => g.clamp(46 / corsa(), 0.52, 0.95);
  const lontano = (d) => (indietro ? -14 - d : 104 + d);
  function ostacolo(d, y, vola) {
    const h = alto(P.figure.cattivo);
    g.add({ sprite: "cattivo", tag: "cattivo", x: lontano(d), y: y ?? SUOLO - h / 2, base: y ?? SUOLO - h / 2, w: 6, h: 6, vola, edge: "none", z: 1 });
  }
  function premio(d, y) { g.add({ sprite: "buono", tag: "buono", x: lontano(d), y, w: 9, h: 10, edge: "none", z: 1 }); }
  /** Un tratto di strada nuovo; rende quanto è lungo. */
  function tratto() {
    const d = pieno(g), p = g.rnd(0, 1), arco = [18, 30, 36, 30, 18];
    if (g.time < 2.2) { for (let i = 0; i < 3; i++) premio(i * 13, SUOLO - 8); return 60; }
    if (R.fermo < 3 && p < 0.16) { for (let i = 0; i < 4; i++) premio(i * 13, SUOLO - 8 - 9 * (i % 2)); return 70; }
    if (p < 0.24 + 0.2 * d && R.fermo < 3) { ostacolo(10, SUOLO - 34 - 6 * k, true); for (let i = 0; i < 3; i++) premio(i * 12, SUOLO - 7); return 62; }   // vola: meglio restare a terra
    const doppio = g.chance((0.15 + 0.5 * d) * FITTO);
    ostacolo(24); if (doppio) ostacolo(23 + largo(P.figure.cattivo));
    if (g.chance(0.62)) arco.forEach((y, i) => premio(4 + i * 11 + (doppio ? 4 : 0), SUOLO - y));
    return 24 + (doppio ? 11 : 0) + Math.max(corsa() * durata() * 0.9, 72 * g.lerp(1.1, 0.8, d) / FITTO);   // resta sempre il posto per atterrare
  }
  function salta() {
    const T = durata(), alt = (k > 1 ? 40 : 30) * (salti ? 0.7 : 1);
    if (salti > 1) return;
    presa = 0.16; io.ay = 8 * alt / (T * T); io.vy = -4 * alt / T;
    if (salti) { g.burst(io.x, io.y + 5, "w", 8); g.tone(520, 0.12, "square", 940); } else g.sfx("jump");
    salti++; aTerra = false;
  }
  return {
    start() {
      scena(g, () => [A * strada * 0.4, 0]);
      R = regole(g, { buoni: (n) => { for (let i = 0; i < n; i++) premio(i * 12, SUOLO - 9 - 12 * Math.abs(Math.sin(i * 0.7))); }, cattivi: (n) => { for (let i = 0; i < Math.min(4, n); i++) ostacolo(30 + i * (26 + corsa() * durata())); prossimo += 60; } });
      io = g.add({ sprite: k > 1 ? "io2" : "io", tag: "player", x: casa, y: piedi, w: 7 * k, h: 8 * k, edge: "none", z: 3 });
      g.onHit("player", "buono", (chi, e) => { g.remove(e); R.preso(e.x, e.y); });
      g.onHit("player", "cattivo", (chi, e) => {
        g.remove(e);
        if (P.vite === 1 && g.time < 6.5) { g.burst(e.x, e.y, "w", 10); g.sfx("hit"); g.pop("ATTENTO", 45, 70, "y"); return; }   // con una vita sola il primo inciampo si perdona
        R.colpito(e.x, e.y);
      });
    },
    update(dt) {
      R.passo(dt);
      const v = corsa() * R.ritmo();
      strada += v * dt; prossimo -= v * dt;
      if (prossimo <= 0) prossimo = tratto();
      if (g.touch.pressed) salta();
      if (g.touch.down && presa > 0 && io.vy < 0) { presa -= dt; io.vy -= io.ay * dt * 0.75; }
      if (!aTerra && io.vy > 0 && io.y >= piedi) { aTerra = true; salti = 0; g.sfx("step"); g.burst(io.x, SUOLO, TINTE.fondo, 7); }
      if (aTerra) { io.y = piedi; io.vy = io.ay = 0; }
      for (const e of g.all("cattivo")) {
        e.vx = -A * v * (e.vola ? 1.15 : 1);
        if (COSI("rimbalzo") && !e.vola) e.y = e.base - 9 * Math.abs(Math.sin(g.time * 3.2 + e.w)); else if (e.vola) e.y = e.base + 2 * Math.sin(g.time * 6);
        if (!e.passato && A * (e.x - io.x) < -9) { e.passato = true; R.punti(5, io.x, io.y - 6); }
      }
      for (const e of g.all("buono")) { e.vx = -A * v; attira(g, e, io, dt); }
      for (const tag of ["buono", "cattivo"]) for (const e of g.all(tag)) if (A * (e.x - 45) < -60) { if (tag === "buono") R.serie = 0; g.remove(e); }
    },
    draw() {
      g.rect(0, SUOLO, 90, 22, "k"); g.rect(0, SUOLO, 90, 2, TINTE.bordo);
      for (let i = 0; i < 16; i++) { const x = giro(i * 7.5 + sparso(i) * 6 - A * strada, 120) - 15; g.rect(x, SUOLO + 5 + (i % 4) * 4, 3 + (i % 3) * 3, 1, i % 3 ? TINTE.fondo : TINTE.bordo); }
      R.disegna([io], 6 * k + 3);
    },
  };
});
