// RACCOGLI: trascini il giocatore in basso, prendi ciò che è buono e scansi ciò che è cattivo.
GOLD.game(scheda(["drag"]), (g) => {
  figure(g);
  const grande = COSI("gigante"), nome = grande ? "io2" : "io", k = grande ? 2 : 1;
  const meta = largo(P.figure.giocatore) * k / 2, piano = 154 - alto(P.figure.giocatore) * k / 2;
  let io, gemello = null, R, corsia = 0;

  /** Fa cadere qualcosa. Le cose buone rare sono doppie, più veloci e valgono 50. */
  function cade(cattivo, x, y = -8) {
    const raro = !cattivo && g.time > 6 && g.chance(0.07), v = (40 + 42 * sforzo(g)) * RAPIDO * (raro ? 1.35 : g.rnd(0.9, 1.1));
    g.add({ sprite: cattivo ? "cattivo" : raro ? "buono2" : "buono", tag: cattivo ? "cattivo" : "buono", x, y, vy: v, v, raro, w: cattivo ? 6 : raro ? 14 : 9, h: cattivo ? 6 : raro ? 14 : 9,
      lato: COSI("rimbalzo") ? g.rnd(-34, 34) * RAPIDO : 0, salti: COSI("rimbalzo") ? 1 : 0, edge: "none" });
  }
  /** Di quanto il vento sposta qualcosa mentre cade. */
  function deriva() {
    const passo = 155 / ((40 + 42 * sforzo(g)) * RAPIDO) / 12;
    let s = 0;
    for (let i = 0; i < 12; i++) s += R.aria(g.time + (i + 0.5) * passo) * 26 * passo;
    return s;
  }
  function pioggia() {
    const d = sforzo(g), fermo = R.fermo > 3, cattivo = g.time > 3 && g.chance(fermo ? 0.6 : 0.26 + 0.3 * Math.min(1.3, d));
    const mira = cattivo && (fermo || g.chance(0.35 + 0.2 * d));
    corsia = g.clamp(corsia + g.rnd(-30, 30), 6, 84);   // le cose buone fanno una scia da seguire
    if (corsia < 8 || corsia > 82) corsia = g.rnd(20, 70);
    cade(cattivo, mira ? g.clamp(io.x + (fermo ? -deriva() : g.rnd(-5, 5)), 5, 85) : cattivo ? g.rnd(6, 84) : corsia);
    g.after(g.lerp(0.85, 0.34, Math.min(1.25, d)) / FITTO, pioggia);
  }
  function perTerra(e) {
    if (e.salti > 0) { e.salti--; e.v = -e.v * 0.75; e.rimbalza = 90; g.sfx("step"); return; }
    g.burst(e.x, 156, e.tag === "buono" ? TINTE.fondo : "o", 6);
    if (e.tag === "buono") R.serie = 0;
    g.remove(e);
  }
  return {
    start() {
      scena(g);
      R = regole(g, {
        buoni: (n) => { for (let i = 0; i < n; i++) cade(false, g.rnd(8, 82), -8 - i * 11); },
        cattivi: (n) => {   // resta sempre un varco, e allo specchio uno anche per il gemello
          const via = g.rndi(0, 5), varco = (c) => c >= via && c <= via + 1;
          for (let i = 0; i < n; i++) { const c = i % 8; if (!varco(c) && !(gemello && varco(7 - c))) cade(true, 6 + c * 11.2, -10 - Math.floor(i / 8) * 40); }
        },
      });
      corsia = g.rnd(20, 70);
      io = g.add({ sprite: nome, tag: "player", x: 45, y: piano, z: 2, edge: "stop", w: meta * 2, h: alto(P.figure.giocatore) * k - 2 });
      if (COSI("specchio")) gemello = g.add({ sprite: nome, tag: "player", x: 45, y: piano, z: 1, edge: "stop", w: meta * 2, h: alto(P.figure.giocatore) * k - 2 });
      g.onHit("player", "buono", (chi, e) => { g.remove(e); R.preso(e.x, e.y, e.raro ? 50 : 10); });
      g.onHit("player", "cattivo", (chi, e) => { g.remove(e); R.colpito(e.x, e.y); });
      g.after(0.4, pioggia);
    },
    update(dt) {
      R.passo(dt);
      if (g.touch.down) io.x = g.lerp(io.x, g.clamp(g.touch.x, meta, 90 - meta), 0.35);
      if (gemello) gemello.x = 90 - io.x;
      const ritmo = R.ritmo();
      for (const tag of ["buono", "cattivo"]) for (const e of g.all(tag)) {
        if (e.rimbalza) e.v += e.rimbalza * dt * ritmo;
        if ((e.x < 5 && e.lato < 0) || (e.x > 85 && e.lato > 0)) e.lato = -e.lato;
        e.vy = e.v * ritmo; e.vx = (e.lato + R.vento * 26) * ritmo;
        e.x = g.clamp(e.x, 4, 86);
        if (tag === "buono") attira(g, e, io, dt);
        if (e.y > 151 && e.v > 0) perTerra(e);
      }
    },
    draw() {
      g.rect(0, 157, 90, 1, TINTE.bordo);
      for (let x = 0; x < 90; x += 6) g.rect(x, 159, 3, 1, TINTE.fondo);
      R.disegna(gemello ? [io, gemello] : [io], meta + 4);
    },
  };
});
