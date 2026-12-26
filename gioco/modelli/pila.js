// PILA: un tocco lascia cadere il blocco sulla torre; ciò che sporge si perde. Dal basso sale il pericolo.
GOLD.game(scheda(["tap"]), (g) => {
  figure(g);
  const H = COSI("gigante") ? 13 : 9, CIMA = 104, PIEDI = alto(P.figure.giocatore) / 2, LARGA = 58 - 5 * P.densita + (COSI("gigante") ? 12 : 0);
  const TAGLIO = COSI("calamita") ? 5 : 1.6 + RAPIDO, STRISCE = [TINTE.bordo, "c", "g", TINTE.evidenza, "o", "m", "p", "b"].filter((c, i, v) => v.indexOf(c) === i);
  let io, R, blocco = null, ombra = null, cima, salita = 0, posati = 0, fase = 0, tempo = 0, marea = 62, premio = null, cadono = 0;

  const velocita = () => (36 + 26 * sforzo(g)) * RAPIDO;
  function nuovo() {
    const w = Math.max(9, cima.w), da = posati % 2 ? 1 : -1;
    fase = da > 0 ? 0.5 : 0; tempo = 0;
    blocco = g.add({ tag: "blocco", x: 45, y: CIMA - H, w, h: H - 1, color: STRISCE[(41 + posati) % STRISCE.length], edge: "none", z: 2 });
    if (COSI("specchio")) ombra = g.add({ tag: "ombra", x: 45, y: CIMA - H, w, h: H - 1, color: "d", edge: "none", z: 0 });
    if (!premio && (posati % 2 === 1 || cadono > 0)) { cadono = Math.max(0, cadono - 1); premio = g.add({ sprite: "buono", tag: "buono", x: cima.x + g.pick([-1, 1]) * Math.max(0, cima.w / 2 - 5), y: CIMA - H, edge: "none", z: 1 }); }
    muovi(0);
  }
  /** Avanti e indietro; con il rimbalzo il blocco salta da un lato come una palla. */
  function muovi(dt) {
    const corsa = Math.min(92, blocco.w + 26 + 22 * pieno(g)), v = velocita() * R.ritmo() * (1 + 0.45 * R.vento);
    fase = (fase + v * dt / (2 * corsa)) % 1;
    const u = COSI("rimbalzo") ? 1 - Math.abs(Math.sin(fase * Math.PI * 2)) : fase < 0.5 ? fase * 2 : 2 - fase * 2;
    blocco.x = 45 + (u - 0.5) * corsa;
    if (ombra) ombra.x = 90 - blocco.x;
    io.x = blocco.x; io.y = blocco.y - H / 2 - PIEDI + 1;
  }
  function scarta(x, w, colore, verso) {
    if (w >= 1) g.add({ tag: "scarto", x, y: CIMA - H, w, h: H - 1, color: colore, vx: verso * 24, vy: -20, ay: 260, edge: "none", ttl: 1.4, z: 1 });
  }
  function posa() {
    const b = blocco, dx = b.x - cima.x, resta = b.w - Math.abs(dx);
    if (ombra) { g.remove(ombra); ombra = null; }
    g.remove(b); blocco = null;
    if (resta < 3) {
      scarta(b.x, b.w, b.color, Math.sign(dx) || 1);
      if (g.time > 3) { R.colpito(b.x, CIMA - H); cima.w = Math.max(cima.w, LARGA * 0.75); }   // si riparte con una base più larga
      nuovo(); return;
    }
    const giusto = Math.abs(dx) <= TAGLIO, w = giusto ? Math.min(LARGA, b.w + 2) : resta, x = giusto ? cima.x : cima.x + dx / 2;
    if (!giusto) { scarta(x + Math.sign(dx) * (w / 2 + Math.abs(dx) / 2), Math.abs(dx), b.color, Math.sign(dx)); R.serie = 0; g.sfx("step"); }
    posati++;
    if (premio) {   // si prende coprendolo; se si sbaglia è perso
      if (Math.abs(premio.x - x) < w / 2 + 2) R.preso(premio.x, premio.y - 16); else g.burst(premio.x, premio.y, "d", 8);
      g.remove(premio); premio = null;
    }
    if (giusto) { R.serie++; g.tone(392 * Math.pow(2, Math.min(12, R.serie * 2) / 12), 0.16, "square"); g.burst(x - w / 2, CIMA - H, "w", 7); g.burst(x + w / 2, CIMA - H, "w", 7); g.pop("PERFETTO", 45, CIMA - 46, TINTE.evidenza); }
    if (giusto) R.punti(10 * Math.min(5, 1 + Math.floor(R.serie / 2)), x, CIMA - 28); else g.score(5);
    cima = g.add({ tag: "torre", x, y: CIMA - H, w, h: H - 1, color: b.color, edge: "none" });
    for (const e of g.all("torre")) { e.meta = (e.meta ?? e.y) + H; g.tween(e, { y: e.meta }, 0.16, "out"); }
    salita += H; marea = Math.min(62, marea + H);
    for (const e of g.all("torre")) if (e.y > 190) g.remove(e);
    nuovo();
  }
  return {
    start() {
      let corsa = 0;
      scena(g, () => { corsa += (salita - corsa) * 0.35; return [0, corsa]; });
      R = regole(g, { buoni: (n) => { cadono = n; }, cattivi: () => { marea = Math.max(14, marea - 16); g.shake(2); } });
      for (let i = 6; i >= 0; i--) cima = g.add({ tag: "torre", x: 45, y: CIMA + i * H, w: LARGA + i * 2, h: H - 1, color: STRISCE[(40 - i) % STRISCE.length], edge: "none" });
      io = g.add({ sprite: "io", tag: "player", x: 45, y: 80, edge: "none", z: 3 });
      for (let i = 0; i < 5; i++) g.add({ sprite: "cattivo", tag: "cattivo", x: 9 + i * 18, y: 176, posto: i, edge: "none", z: 4 });
      nuovo();
    },
    update(dt) {
      R.passo(dt);
      tempo += dt; muovi(dt);
      if (tempo > 5 || (g.touch.pressed && tempo > 0.25)) posa();   // chi aspetta troppo perde la presa
      const fermo = R.fermo > 5 ? 4 : 1;
      const d = sforzo(g);
      if (g.time > 3) marea -= (1.7 + 3.2 * d + 1.4 * Math.max(0, d - 1) ** 2) * Math.sqrt(RAPIDO) * FITTO * R.ritmo() * fermo * dt;
      if (marea <= 0) { marea = 46; g.burst(cima.x, CIMA, "r", 20); R.salvo = 0; R.colpito(45, CIMA); }
      for (const e of g.all("cattivo")) { e.y = CIMA + marea + 2 + 2 * Math.sin(g.time * 3 + e.posto * 1.3); e.x = giro(9 + e.posto * 18 + g.time * 5, 90); }
    },
    draw() {
      const y0 = Math.round(CIMA + marea + 7);
      if (y0 < 160) { g.rect(0, y0, 90, 1, "r"); for (let y = y0 + 1; y < 160; y++) for (let x = (y * 3 + Math.floor(g.time * 6)) % 4; x < 90; x += 4) g.px(x, y, y - y0 < 4 ? "r" : "t"); }
      if (blocco && tempo > 3.6 && g.time * 10 % 2 < 1) g.rect(blocco.x - blocco.w / 2, blocco.y - H / 2, blocco.w, 1, "r");
      if (blocco && COSI("calamita") && Math.abs(blocco.x - cima.x) <= TAGLIO) for (const lato of [-1, 1]) g.rect(cima.x + lato * (cima.w / 2 + 2) - 0.5, CIMA - H, 1, H, "w");   // la presa della calamita
      R.disegna(COSI("buio") ? [io, { x: cima.x, y: CIMA }] : [io], 9);
    },
  };
});
