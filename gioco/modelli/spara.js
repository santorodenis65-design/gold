// SPARA: finché il dito è giù il giocatore lo segue e spara; i nemici scendono in formazione e rispondono al fuoco.
GOLD.game(scheda(["drag"]), (g) => {
  figure(g);
  const grossi = COSI("gigante"), meta = largo(P.figure.giocatore) / 2, piano = 156 - alto(P.figure.giocatore) / 2;
  let io, gemello = null, R, attesa = 0.8, carica = 0, fuoco = 2.4, onde = 0;

  function nemico(x, y, passo, ampio, fase) {
    if (g.count("cattivo") >= 30) return;
    const v = (15 + 15 * sforzo(g)) * RAPIDO;
    g.add({ sprite: grossi ? "cattivo2" : "cattivo", tag: "cattivo", x, y, v, asse: x, passo, ampio, fase, forza: grossi ? 3 : 1, edge: "none", w: grossi ? 18 : 10, h: grossi ? 16 : 9 });
  }
  /** Una formazione nuova: riga, punta, serpente o coppie. */
  function formazione(quanti) {
    const n = quanti ?? Math.min(6, 2 + Math.round((1 + 1.6 * pieno(g)) * FITTO + g.rnd(0, 1))), tipo = onde++ % 4, passo = Math.min(grossi ? 22 : 16, 76 / n), x0 = 45 - passo * (n - 1) / 2;
    for (let i = 0; i < n; i++) {
      const c = i - (n - 1) / 2;
      if (tipo === 0) nemico(x0 + i * passo, -8, 1.3, 8, 0);
      else if (tipo === 1) nemico(x0 + i * passo, -26 + Math.abs(c) * -7 + 18, 0.8, 5, 0);
      else if (tipo === 2) nemico(45, -8 - i * (grossi ? 22 : 13), 1.7, 32, 0);
      else nemico(i % 2 ? 72 : 18, -8 - Math.floor(i / 2) * 20, 1.1, 12, i % 2 ? Math.PI : 0);
    }
  }
  function spara(chi) {
    const colpi = R.presi >= 12 ? 3 : R.presi >= 5 ? 2 : 1;   // raccogliendo l'arma migliora
    for (let i = 0; i < colpi; i++) {
      const u = i - (colpi - 1) / 2;
      g.add({ shape: "box", tag: "sparo", w: 2, h: 5, color: i % 2 ? "w" : TINTE.evidenza, x: chi.x + u * 5, y: chi.y - 9, vy: -165, vx: u * 14 + (COSI("rimbalzo") ? g.pick([-70, 70]) : 0) });
    }
  }
  function rispondi() {
    const chi = g.all("cattivo").filter((e) => e.y > 0 && e.y < 105), d = sforzo(g), fermo = R.fermo > 2.5;
    if (chi.length && g.time > 3) {
      const e = fermo ? g.near(io, "cattivo") : g.pick(chi), palla = g.add({ shape: "ball", tag: "cattivo", colpo: true, w: 4, h: 4, color: "r", x: e.x, y: e.y + 6, edge: "die" });
      g.toward(palla, { x: g.clamp(io.x + (fermo ? 0 : g.rnd(-16, 16)), 2, 88), y: io.y }, (42 + 30 * d) * RAPIDO);
      palla.vx0 = palla.vx; palla.v = palla.vy;
    }
    return g.lerp(1.9, 0.6, Math.min(1.3, d)) / FITTO;
  }
  function distrutto(e) {
    g.burst(e.x, e.y, g.pick(["o", "y", "r"]), grossi ? 26 : 14); g.sfx("boom"); R.serie++;
    R.punti(10 * Math.min(5, 1 + Math.floor(R.serie / 6)), e.x, e.y);
    if (g.chance(grossi ? 0.75 : 0.42)) g.add({ sprite: "buono", tag: "buono", x: e.x, y: e.y, vy: 40, v: 40, w: 10, h: 10 });
    g.remove(e);
  }
  return {
    start() {
      scena(g, () => [0, ["stelle", "onde", "vuoto"].includes(P.sfondo) ? g.time * 16 * RAPIDO : 0]);   // i paesaggi con il suolo stanno fermi
      R = regole(g, {
        buoni: (n) => { for (let i = 0; i < n; i++) g.add({ sprite: "buono", tag: "buono", x: g.rnd(8, 82), y: -8 - i * 12, vy: 40, v: 40, w: 10, h: 10 }); },
        cattivi: (n) => formazione(Math.min(6, n)),
      });
      const nave = { sprite: "io", tag: "player", y: piano, z: 2, edge: "stop", w: meta * 1.4, h: alto(P.figure.giocatore) * 0.7 };
      io = g.add({ ...nave, x: 45 });
      if (COSI("specchio")) gemello = g.add({ ...nave, x: 45 });
      g.onHit("sparo", "cattivo", (s, e) => {
        if (e.colpo) return;
        g.remove(s); e.forza--;
        if (e.forza > 0) { g.burst(s.x, s.y, "w", 5); g.sfx("hit"); } else distrutto(e);
      });
      g.onHit("player", "buono", (chi, e) => { g.remove(e); R.preso(e.x, e.y); });
      g.onHit("player", "cattivo", (chi, e) => { g.remove(e); R.colpito(chi.x, chi.y); });
    },
    update(dt) {
      R.passo(dt);
      const ritmo = R.ritmo(), t = g.touch;
      if (t.down) {
        io.x = g.lerp(io.x, g.clamp(t.x, meta, 90 - meta), 0.35);
        carica -= dt;
        if (carica <= 0) { carica = 0.24; spara(io); if (gemello) spara(gemello); g.tone(880, 0.04, "triangle", 420); }
      }
      if (gemello) gemello.x = 90 - io.x;
      attesa -= dt * ritmo * (g.all("cattivo").some((e) => !e.colpo) ? 1 : 3);   // campo libero: arrivano prima
      if (attesa <= 0) { formazione(); attesa = g.lerp(5.6, 2.9, Math.min(1.3, sforzo(g))) / FITTO; }
      fuoco -= dt * ritmo;
      if (fuoco <= 0) fuoco = rispondi();
      for (const e of g.all("cattivo")) {
        e.vy = e.v * ritmo;
        if (e.colpo) { e.vx = (e.vx0 + R.vento * 16) * ritmo; continue; }
        e.fase += dt * e.passo * ritmo * 1.6;
        e.x = g.clamp(e.asse + Math.sin(e.fase) * e.ampio + R.vento * 10, 6, 84);
        if (e.y > 168) { e.y = -10; e.v *= 1.3; R.serie = 0; }   // chi passa torna su più veloce
      }
      for (const s of g.all("sparo")) { s.x += R.vento * 25 * dt; if ((s.x < 2 && s.vx < 0) || (s.x > 88 && s.vx > 0)) { if (COSI("rimbalzo")) s.vx = -s.vx; else g.remove(s); } }
      for (const e of g.all("buono")) { e.vy = e.v * ritmo; attira(g, e, io, dt); }
    },
    draw() {
      if (g.time < 4 && !g.touch.down) g.text("TIENI GIÙ", 45, 108, TINTE.evidenza, 1);
      R.disegna(gemello ? [io, gemello] : [io], meta + 4);
    },
  };
});
