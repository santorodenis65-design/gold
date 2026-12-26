// CORSIE: una strada a quattro corsie vista dall'alto. Un tocco a sinistra o a destra cambia corsia; il traffico lascia sempre un varco che si fa in tempo a raggiungere.
GOLD.game(scheda(["lr"]), (g) => {
  figure(g);
  const k = COSI("gigante") ? 2 : 1, due = COSI("specchio"), TUTTE = [0, 1, 2, 3];
  const POSTI = due ? [0, 1] : TUTTE;   // allo specchio si sta nella metà sinistra e il gemello nella destra: ogni tocco si vede
  const LARGA = 17, centro = (c) => 19.5 + LARGA * c, casa = 150 - alto(P.figure.giocatore) * k / 2, LATO = 170;   // LATO: LED al secondo di lato
  const LUNGO = 9 * k + 9;   // quanto due veicoli restano affiancati
  let io, gemello = null, R, corsia = 1, tocco = null, strada = 0, cima = -10, file = 0, libere = POSTI, passate = { punti: 0, resta: 0 };

  const corsa = (s = sforzo(g)) => (54 + 38 * s) * RAPIDO;
  /** Le corsie da cui si passa; con lo specchio devono essere libere per tutti e due. */
  const varchi = (chiuse) => POSTI.filter((c) => !chiuse.includes(c) && !(due && chiuse.includes(3 - c)));
  /** Quante corsie deve cambiare, al peggio, chi arriva da un varco qualunque della fila di prima. */
  const salto = (da, a) => Math.max(...da.map((x) => Math.min(...a.map((y) => Math.abs(x - y)))));
  const premio = (x, y) => g.add({ sprite: "buono", tag: "buono", x, y, w: 9, h: 10, lato: COSI("rimbalzo") ? g.pick([-26, 26]) * RAPIDO : 0, edge: "none" });

  /** Una fila di traffico in cima alla strada, abbastanza lontana da quella di prima. */
  function fila(quanti) {
    const d = pieno(g), chiuse = [], resto = [...TUTTE], mira = !file || R.fermo > 3 || g.chance(0.05 + 0.35 * d);
    while (resto.length) {
      const c = mira && resto.length === 4 ? resto.splice(corsia, 1)[0] : resto.splice(g.rndi(0, resto.length - 1), 1)[0];
      if (chiuse.length < quanti && varchi([...chiuse, c]).length) chiuse.push(c);
    }
    const via = varchi(chiuse), massima = corsa(sforzo(g) + 0.35) * (COSI("vento") ? 1.28 : 1);
    const equa = massima * (0.16 * salto(libere, via) + g.lerp(0.36, 0.14, d)), vuoto = g.rnd(0.6, 1.4) * g.lerp(88, 12, d) / FITTO ** 1.5;
    const entro = file < 2 ? cima - casa + corsa() * (7 + 3 * file - g.time) : Infinity;   // le prime due file arrivano entro 7 e 10 secondi anche a chi va piano
    cima -= Math.max(LUNGO + (file ? equa : 0), Math.min(LUNGO + equa + vuoto, entro));   // davanti alla prima non c'è nessuno: basta che nasca fuori dallo schermo
    file++; libere = via;
    const base = cima, scelto = g.pick(due ? via.flatMap((c) => [c, 3 - c]) : via);
    for (const c of chiuse) {
      const y = base - g.rnd(0, 8);
      cima = Math.min(cima, y);
      g.add({ sprite: "cattivo", tag: "cattivo", x: centro(c), y, c, fase: g.rnd(0, 6), w: 7, h: 9, edge: "none", z: 1 });
      if (g.chance(0.12)) premio(centro(c), y - 14);   // in scia: si prende rientrando subito dopo il sorpasso
    }
    if (g.chance(0.58 * FITTO)) for (let i = 1; i > -2; i--) premio(centro(scelto), base + i * 12);
  }
  function tratto() {
    if (g.time < 2) { for (let i = 0; i < 3; i++) premio(centro(1 + (g.time > 1 ? 1 : 0)), cima - 12 * i); cima -= 60 * Math.min(1, RAPIDO); return; }
    const d = pieno(g);
    fila(1 + (g.chance((0.1 + 0.6 * d) * FITTO) ? 1 : 0) + (g.chance((0.02 + 0.5 * d) * FITTO) ? 1 : 0));
  }
  function vai(dove) {
    const c = g.clamp(dove, 0, POSTI.length - 1);
    if (c === corsia) return;
    corsia = c; g.tone(260, 0.07, "triangle", 420);
  }
  const meta = (x) => (x < 45 ? -1 : 1);
  /** Un altro dito, mentre il primo è giù: lo dicono solo i tasti, che scattano però anche quando il primo passa da una metà all'altra. */
  function altroDito(t) {
    const passato = meta(t.x - t.dx) === meta(t.x) ? 0 : meta(t.x);
    return (g.btnp.right && passato !== 1 ? 1 : 0) - (g.btnp.left && passato !== -1 ? 1 : 0);
  }
  const concludi = () => { if (tocco && !tocco.fatto) vai(tocco.da + tocco.verso); tocco = null; };
  /** Metà dello schermo o scorrimento. Per 18 passi il tocco si può ancora correggere: se il dito va dall'altra parte la macchina torna e aspetta. */
  function guida() {
    const t = g.touch, scorre = { left: -1, right: 1 }[g.swipe], altro = t.pressed ? 0 : altroDito(t);
    if (t.pressed) { concludi(); tocco = { verso: meta(t.x), x: t.x, da: corsia, passi: 0, fatto: false }; }
    if (altro) { concludi(); vai(corsia + altro); }
    if (scorre) vai((tocco ? tocco.da : corsia) + scorre);
    if (g.swipe) tocco = null;
    if (!tocco) return;
    const contro = (tocco.x - t.x) * tocco.verso, fine = t.released || tocco.passi === 18;
    if (fine && contro > 4) {   // scorrimento troppo corto o troppo lento per il motore
      vai(tocco.da - tocco.verso);
      tocco = t.released ? null : { ...tocco, verso: -tocco.verso, x: t.x, passi: 0, fatto: true };
      return;
    }
    if (contro > 1.5 && !fine) { vai(tocco.da); tocco.fatto = false; } else if (!tocco.fatto && (tocco.passi >= 2 || fine)) { vai(tocco.da + tocco.verso); tocco.fatto = true; }
    if (fine) tocco = null; else tocco.passi++;
  }
  /** Le auto di una fila passano sfalsate di 8 LED al massimo: i punti si sommano e si scrivono una volta sola. */
  function sorpassi(v, dt) {
    let sfiorati = 0;
    for (const e of g.all("cattivo")) {
      const y = io.y - e.y;
      if (y > 0 && y < 12 * k + v * 0.24 && (corsia === e.c || (due && corsia === 3 - e.c))) e.rischio = true;
      if (e.passato || y >= -5 * k - 5) continue;
      e.passato = true;
      if (!passate.punti) passate.resta = 9;
      passate.punti += e.rischio ? 15 : 5;
      if (e.rischio) sfiorati++;
    }
    if (sfiorati) { g.burst(io.x, io.y + 6 * k, "w", 10); g.tone(620, 0.16, "saw", 240); }
    passate.resta -= v * dt;
    if (passate.punti && passate.resta <= 0) { R.punti(passate.punti, io.x, io.y - 8 * k); passate.punti = 0; }
  }
  return {
    start() {
      suona(g);
      R = regole(g, {
        buoni: (n) => { for (let i = 0; i < n; i++) { cima -= 12; premio(centro([0, 1, 2, 3, 2, 1][Math.floor(i / 2) % 6]), cima); } },
        cattivi: (n) => { for (let i = 0; i < Math.min(3, n / 2) && cima > -260; i++) fila(3); },   // le ondate non si accodano all'infinito
      });
      const nuovo = (x, z) => g.add({ sprite: k > 1 ? "io2" : "io", tag: "player", x, y: casa, w: 7 * k, h: 9 * k, edge: "none", z });
      io = nuovo(centro(corsia), 3);
      if (due) gemello = nuovo(90 - io.x, 2);
      g.onHit("player", "buono", (chi, e) => { g.remove(e); R.preso(e.x, e.y); });
      g.onHit("player", "cattivo", (chi, e) => {
        g.remove(e);
        if (P.vite === 1 && g.time < 6.5) { g.burst(e.x, e.y, "w", 10); g.sfx("hit"); g.pop("ATTENTO", 45, 70, "y"); return; }   // con una vita sola il primo tamponamento si perdona
        R.colpito(e.x, e.y);
      });
    },
    update(dt) {
      R.passo(dt);
      if (g.btnp.left || g.btnp.right) R.fermo = 0;
      guida();
      const v = corsa() * (1 + 0.28 * R.vento) * R.ritmo();
      strada += v * 1.5 * dt; cima += v * dt;
      for (let i = 0; i < 4 && cima > -12; i++) tratto();
      io.x += g.clamp(centro(corsia) + 3 * R.vento - io.x, -LATO * dt, LATO * dt);
      if (gemello) gemello.x = 90 - io.x;
      for (const e of g.all("cattivo")) { e.vy = v; if (COSI("rimbalzo")) e.x = centro(e.c) + 3 * Math.sin(g.time * 5 + e.fase); }
      for (const e of g.all("buono")) {
        if ((e.x < 17 && e.lato < 0) || (e.x > 73 && e.lato > 0)) e.lato = -e.lato;
        e.vy = v; e.vx = e.lato; attira(g, e, io, dt);
      }
      sorpassi(v, dt);
      for (const tag of ["buono", "cattivo"]) for (const e of g.all(tag)) if (e.y > 172) { if (tag === "buono") R.serie = 0; g.remove(e); }
    },
    draw() {
      g.bg(() => asfalto(g, strada, 3 + corsa() / 14));
      if (COSI("buio")) for (const lontano of [24, 44]) g.light(io.x, io.y - lontano, 8 + lontano / 5);   // i fari
      R.disegna(gemello ? [io, gemello] : [io], 6 * k + 3);
    },
  };
});
/** Ciò che si vede ai lati, dall'alto: x è l'inizio della striscia larga nove LED, y l'alto, n il numero della cosa. */
const CIGLIO = {
  vuoto(g, x, y, n) { g.rect(x + 3, y + 8, 3, 3, n % 2 ? TINTE.bordo : TINTE.stelle); },
  stelle(g, x, y, n) { if (n % 3 === 0) { g.circle(x + 4, y + 8, 3, TINTE.fondo); g.line(x, y + 10, x + 8, y + 6, TINTE.stelle); } else for (let i = 0; i < 4; i++) g.px(x + 9 * sparso(n * 9 + i), y + 24 * sparso(n * 7 + i), i ? TINTE.stelle : "w"); },
  onde(g, x, y, n) { for (let i = 0; i < 4; i++) { const da = x + Math.round(4 * sparso(n * 5 + i)); g.rect(da, y + i * 6, 5, 1, i % 2 ? TINTE.stelle : TINTE.fondo); g.rect(da + 1, y + i * 6 - 1, 3, 1, i % 2 ? TINTE.stelle : TINTE.fondo); } },
  alberi(g, x, y, n) { const r = 3 + (n % 2); g.circle(x + 4, y + 8, r, TINTE.stelle); g.circle(x + 4, y + 8, r - 2, TINTE.fondo); g.px(x + 3, y + 6, TINTE.bordo); g.px(x + 1 + n % 5, y + 19, TINTE.bordo); },
  lava(g, x, y, n) { g.circle(x + 4, y + 8, 4, TINTE.fondo); g.circle(x + 4, y + 8, 2 + Math.round(Math.sin(g.time * 4 + n)), TINTE.stelle); g.px(x + 4, y + 8, TINTE.evidenza); g.px(x + 1 + n % 6, y + 18, TINTE.bordo); },
  neve(g, x, y, n) { const r = 3 + (n % 2); g.circle(x + 4, y + 8, r, TINTE.stelle); g.circle(x + 4, y + 7, r - 2, "w"); g.px(x + n % 7, y + 17, "w"); g.px(x + 7 - n % 5, y + 21, TINTE.stelle); },
  palazzi(g, x, y, n) {
    g.rect(x, y, 9, 21, TINTE.fondo);
    for (let r = 0; r < 4; r++) for (let c = 0; c < 3; c++) if (sparso(n * 31 + r * 3 + c) < 0.5) g.rect(x + 1 + c * 3, y + 2 + r * 5, 1, 3, sparso(n + r + c) < 0.7 ? TINTE.stelle : TINTE.evidenza);
  },
  griglia(g, x, y, n) { for (let i = 0; i < 4; i++) { g.px(x + 1 + i, y + 10 - i, TINTE.bordo); g.px(x + 7 - i, y + 10 - i, TINTE.bordo); } g.rect(x + 1, y + 16, 7, 3, TINTE.fondo); g.rect(x + 2, y + 16, 4, 1, TINTE.stelle); },
};
/** La strada: s è quanta ne è passata, lungo quanto sono allungati i segni sull'asfalto (con la velocità). */
function asfalto(g, s, lungo) {
  for (let i = 0; i < 9; i++) for (const lato of [0, 1]) CIGLIO[P.sfondo](g, lato * 81, Math.floor(giro(i * 24 + lato * 11 + s, 216)) - 28, i + lato * 9);
  for (const x of [9, 79]) { g.rect(x, 0, 2, 160, "w"); for (let y = Math.floor(giro(s, 12)) - 12; y < 160; y += 12) g.rect(x, y, 2, 6, TINTE.bordo); }
  for (let y = Math.floor(giro(s, 18)) - 18; y < 160; y += 18) for (const x of [27, 44, 61]) g.rect(x, y, 2, 8, "s");
  for (let i = 0; i < 14; i++) g.rect(12 + 66 * sparso(i), giro(sparso(i + 30) * 190 + s, 190) - 20, 1, lungo, "d");
}
