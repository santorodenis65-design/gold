const P = /*P*/{
  "titolo": "PIOGGIA D'ORO",
  "istruzioni": "Trascina il dito: prendi le monete, evita le bombe",
  "figure": {
    "giocatore": [
      ["...yy.yyy...", ".yyyoyyyoyy.", "ssssssssssss", "sbbbbbbbbbbs", ".sbbybbybbs.", ".sbbbbbbbbs.", "..ssssssss..", "..oo....oo..", ".owwo..owwo.", ".owwo..owwo.", "..oo....oo.."],
      ["...yy.ywy...", ".ywyoyyyoyy.", "ssssssssssss", "sbbbbbbbbbbs", ".sbbybbybbs.", ".sbbbbbbbbs.", "..ssssssss..", "..oo....oo..", ".okwo..okwo.", ".owko..owko.", "..oo....oo.."]
    ],
    "buono": [
      ["..yyyy..", ".yooooy.", "yowyyooy", "yoyyyyoy", "yoyyyyoy", "yooyyooy", ".yooooy.", "..yyyy.."],
      ["...yy...", "..yooy..", ".ywyooy.", ".yoyyoy.", ".yoyyoy.", ".yoyooy.", "..yooy..", "...yy..."],
      ["...yy...", "...yy...", "...wy...", "...yy...", "...yy...", "...yy...", "...yy...", "...yy..."]
    ],
    "cattivo": [
      [".....t..w.", "....t.oyo.", "....t..w..", "..dddddd..", ".ddwwdddd.", "ddwwdddddd", "ddwddddddd", "dddddddddd", ".dddddddd.", "..dddddd.."],
      [".....t....", "....t.wyw.", "....t..o..", "..dddddd..", ".ddwwdddd.", "ddwwdddddd", "ddwddddddd", "dddddddddd", ".dddddddd.", "..dddddd.."]
    ]
  },
  "colori": { "fondo": "t", "stelle": "o", "bordo": "y", "evidenza": "y" },
  "sfondo": "griglia",
  "velocita": 3, "densita": 3, "crescita": 2, "vite": 3,
  "variante": "nessuna", "quando": "ogni_10_buoni", "allora": "pioggia_di_buoni",
  "musica": { "note": "c5 e5 g5 e5 f5 a5 g5 - e5 g5 e5 c5 d5 e5 d5 - c5 e5 g5 e5 f5 a5 c6 - b5 g5 a5 b5 c6 - c5 -", "bpm": 132, "onda": "square" }
}/*P*/;
// Parti comuni dei modelli. Qui niente cambia da una partita all'altra: lo stato vive dentro la fabbrica del modello.
const TINTE = P.colori;
const RAPIDO = [0.66, 0.82, 1, 1.22, 1.48][P.velocita - 1];
const FITTO = [0.62, 0.8, 1, 1.25, 1.55][P.densita - 1];
const CRESCE = [0.6, 1, 1.4][P.crescita - 1];
const COSI = (nome) => P.variante === nome;

const scheda = (comandi) => ({ title: P.titolo, how: P.istruzioni, controls: comandi, lives: P.vite });
/** Quanto è difficile adesso: da 0 a 1 con la crescita del motore, poi continua piano, così nessuna partita è eterna. */
const sforzo = (g) => Math.min(1, g.diff * CRESCE) + Math.max(0, g.time - 60) / 75;
const pieno = (g) => Math.min(1, sforzo(g));
/** Numero «sparso» tra 0 e 1, sempre lo stesso per lo stesso indice. */
const sparso = (i) => { const v = Math.sin(i * 127.1 + 11.7) * 43758.5453; return v - Math.floor(v); };
const giro = (v, n) => ((v % n) + n) % n;

// ---- figure ----
const raddoppia = (f) => (Array.isArray(f[0]) ? f.map(raddoppia) : f.flatMap((r) => { const d = [...r].map((c) => c + c).join(""); return [d, d]; }));
const specchia = (f) => (Array.isArray(f[0]) ? f.map(specchia) : f.map((r) => [...r].reverse().join("")));
const primo = (f) => (Array.isArray(f[0]) ? f[0] : f);
const largo = (f) => primo(f)[0].length;
const alto = (f) => primo(f).length;
/** Prepara le tre figure: "io", "buono", "cattivo"; con 2 in fondo quelle grandi il doppio. */
function figure(g, giocatore = P.figure.giocatore) {
  g.sprite("io", giocatore, 5); g.sprite("buono", P.figure.buono, 5); g.sprite("cattivo", P.figure.cattivo, 4);
  g.sprite("io2", raddoppia(giocatore), 5); g.sprite("buono2", raddoppia(P.figure.buono), 5); g.sprite("cattivo2", raddoppia(P.figure.cattivo), 4);
}

// ---- sfondi: dx fa scorrere il paesaggio verso sinistra, dy lo fa scendere ----
/** Una collina o un'onda piena: colonne larghe un LED e sopra una cresta che segue la curva. */
function dorso(g, y, pieno, cresta) {
  for (let x = 0; x < 90; x++) { const a = y(x + 0.5) + 0.4; g.rect(x, a, 1.05, 164 - a, pieno); }
  for (let x = 0; x < 90; x += 2) g.line(x + 0.01, y(x), x + 2.01, y(x + 2), cresta);
}
const SFONDI = {
  vuoto(g, dx, dy) {
    for (let i = 0; i < 16; i++) g.px(giro(sparso(i) * 90 - dx * 0.4, 90), giro(sparso(i + 60) * 160 + dy * 0.4, 160), TINTE.fondo);
  },
  stelle(g, dx, dy, t) {
    const px = giro(68 - dx * 0.12, 130) - 20, py = giro(36 + dy * 0.12, 240) - 20;
    g.circle(px, py, 9, TINTE.fondo); g.ring(px - 3, py - 4, 2, "k"); g.circle(px + 4, py + 5, 1, "k");
    g.line(px - 15, py + 5, px + 15, py - 5, TINTE.stelle); g.line(px - 14, py + 6, px + 16, py - 4, "k");
    for (let i = 0; i < 48; i++) {
      const lontano = 0.25 + 0.75 * sparso(i), x = giro(sparso(i + 50) * 90 - dx * lontano, 90), y = giro(sparso(i + 100) * 160 + (dy + t * 3) * lontano, 160);
      g.px(x, y, lontano > 0.86 && Math.sin(t * 3 + i) > 0 ? "w" : lontano > 0.6 ? TINTE.stelle : TINTE.fondo);
    }
  },
  onde(g, dx, dy, t) {
    for (let r = 0; r < 8; r++) {
      const base = giro(r * 22 + 10 + dy * 0.5, 176) - 8, onda = (x) => { const a = (x + dx * 0.5) * 0.16 + t * (r % 2 ? 1 : -0.8) + r * 2; return Math.sin(a) + 0.4 * Math.sin(a * 0.43 + r); };
      for (let x = 0; x < 90; x += 2) { const s = onda(x), z = onda(x + 2); g.line(x + 0.01, base - 2.4 * s, x + 2.01, base - 2.4 * z, s > 1.05 ? TINTE.stelle : TINTE.fondo); }
    }
    for (let i = 0; i < 9; i++) g.ring(giro(sparso(i) * 90 - dx * 0.5 + 2 * Math.sin(t + i), 90), giro(sparso(i + 20) * 170 - t * (6 + i) + dy * 0.5, 170) - 5, 1 + (i % 2), TINTE.fondo);
  },
  alberi(g, dx, dy, t) {
    const suolo = 160 + dy * 0.5;
    for (let i = 0; i < 9; i++) {   // prima quelli lontani, solo ombre; poi quelli vicini
      const vicino = i > 4, x = (vicino ? giro((i - 5) * 31 + 14 - dx * 0.5, 124) - 17 : giro(i * 23 - dx * 0.25, 115) - 12) + 0.01, h = vicino ? 34 + Math.round(20 * sparso(i)) : 62 + Math.round(26 * sparso(i));
      if (suolo - h > 164) continue;
      const c = vicino ? TINTE.stelle : "n", piano = (h - 8) / 3;
      if (vicino) g.rect(x - 1, suolo - 9, 3, 9, TINTE.fondo);
      for (let k = 0; k < 3; k++) {   // tre cappelli di rami, pieni di nero
        const alto = suolo - h + k * piano + 0.01, basso = alto + piano, da = k ? 1 + k * 2 : 0, a = 8 + k * 2;
        for (let j = 0; j < piano; j += 0.5) { const l = da + (a - da) * j / piano; g.rect(x - l, alto + j, l * 2, 0.6, "k"); }
        g.line(x - da, alto, x - a, basso, c); g.line(x + da, alto, x + a, basso, c); g.line(x - a, basso, x + a, basso, c);
      }
    }
    for (let i = 0; i < 12; i++) if (Math.sin(t * 2 + i * 1.9) > 0.1) g.px(giro(sparso(i + 7) * 90 + 5 * Math.sin(t * 0.7 + i) - dx * 0.3, 90), giro(sparso(i + 31) * 120 + dy * 0.4, 160), TINTE.evidenza);
  },
  lava(g, dx, dy, t) {
    const suolo = 160 + dy * 0.6;
    for (let i = 0; i < 3; i++) { const x = giro(i * 52 + 20 - dx * 0.2, 156) - 30, h = 46 + 26 * sparso(i + 3); g.line(x - 4, suolo - h, x - 30, suolo - 8, TINTE.fondo); g.line(x + 4, suolo - h, x + 30, suolo - 8, TINTE.fondo); g.line(x - 4, suolo - h, x + 4, suolo - h, TINTE.stelle); }
    const onda = (x) => suolo - 7 - 2 * Math.sin((x + dx) * 0.13 + t * 1.6) - 1.5 * Math.sin((x + dx) * 0.31 - t * 2.1);
    dorso(g, onda, TINTE.fondo, TINTE.stelle);
    for (let i = 0; i < 26; i++) { const y = giro(sparso(i) * 160 - t * (10 + 14 * sparso(i + 9)) + dy * 0.5, 160); g.px(giro(sparso(i + 40) * 90 + 4 * Math.sin(t * 1.5 + i) - dx * 0.4, 90), y, y > 90 ? TINTE.stelle : TINTE.fondo); }
  },
  neve(g, dx, dy, t) {
    const suolo = 160 + dy * 0.5;
    dorso(g, (x) => { const u = x + dx * 0.4; return suolo - 26 - 9 * Math.sin(u * 0.07) - 5 * Math.sin(u * 0.15 + 1); }, "n", TINTE.stelle);
    dorso(g, (x) => suolo - 9 - 4 * Math.sin((x + dx * 0.7) * 0.09 + 2), TINTE.stelle, "w");
    for (let i = 0; i < 46; i++) { const v = 6 + 14 * sparso(i); g.px(giro(sparso(i + 70) * 90 + 3 * Math.sin(t + i) - dx * 0.5, 90), giro(sparso(i + 140) * 160 + t * v + dy * 0.6, 160), v > 15 ? "w" : v > 10 ? TINTE.stelle : "d"); }
  },
  palazzi(g, dx, dy, t) {
    const suolo = 160 + dy * 0.6;
    for (let i = 0; i < 9; i++) {
      const w = 13, x = Math.round(giro(i * 14 - dx * 0.35, 126) - 18), h = Math.round(38 + 62 * sparso(i + 2)), y = Math.round(suolo - h);
      if (y > 164) continue;
      g.rect(x, y, w, 1, TINTE.fondo); g.rect(x, y, 1, h, TINTE.fondo); g.rect(x + w - 1, y, 1, h, TINTE.fondo);
      if (i % 3 === 0) { g.rect(x + 6, y - 6, 1, 6, TINTE.fondo); if (Math.sin(t * 3 + i) > 0) g.px(x + 6, y - 7, "r"); }
      for (let r = 0; r < h / 5 - 1; r++) for (let c = 0; c < 4; c++) {
        const k = sparso(i * 97 + r * 13 + c + Math.floor(t * 0.12 + sparso(i + r) * 9) * 7);
        if (k < 0.5) g.rect(x + 2 + c * 3 - (c > 1 ? 1 : 0), y + 3 + r * 5, 1, 2, k < 0.22 ? TINTE.stelle : TINTE.fondo);
      }
    }
    for (let i = 0; i < 14; i++) g.px(giro(sparso(i) * 90 - dx * 0.05, 90), giro(sparso(i + 5) * 60 + dy * 0.2, 160), "d");
  },
  griglia(g, dx, dy, t) {
    const cielo = 112 + dy * 0.4, x0 = giro(-dx * 0.2, 10), y0 = giro(dy * 0.5, 10), onda = giro(t * 30, 260);
    for (let y = y0; y < Math.min(160, cielo - 3); y += 10) for (let x = x0; x < 90; x += 10) {
      const acceso = Math.abs(y + x * 0.4 - onda) < 6;
      g.px(x, y, acceso ? TINTE.stelle : TINTE.fondo);
      if (acceso) { g.px(x + 1, y, TINTE.fondo); g.px(x - 1, y, TINTE.fondo); g.px(x, y + 1, TINTE.fondo); g.px(x, y - 1, TINTE.fondo); }
    }
    if (cielo > 160) return;   // sotto, un pavimento in prospettiva che viene incontro
    g.rect(0, cielo, 90, 1, TINTE.stelle);
    for (let k = -9; k <= 9; k++) { const u = (k + giro(-dx * 0.04, 1)); g.line(45 + u * 7, cielo + 1, 45 + u * 24, 162, TINTE.fondo); }
    for (let k = 0; k < 5; k++) { const z = (k + giro(t * 0.7, 1)) / 5; g.rect(0, cielo + 48 * z * z, 90, 1, TINTE.fondo); }
  },
};
/** Accende musica e sfondo. `scorre()` dice di quanti LED si è spostato il paesaggio: [dx, dy]. */
function scena(g, scorre = () => [0, 0]) {
  const dipingi = () => { const [dx, dy] = scorre(); SFONDI[P.sfondo](g, dx, dy, g.time); };
  g.bg(dipingi);
  g.every(0.1, () => g.bg(dipingi));
  suona(g);
}
function suona(g) {
  g.music(P.musica ? P.musica.note : null, P.musica ? { bpm: P.musica.bpm, wave: P.musica.onda } : undefined);
}

// ---- regole: quando → allora, varianti, punti e colpi ----
const ANNUNCI = { punti_doppi: "PUNTI DOPPI", scudo: "SCUDO", rallenta: "TUTTO LENTO", pioggia_di_buoni: "PIOGGIA!", ondata_di_cattivi: "ATTENTO!", vita_extra: "VITA IN PIÙ" };
/** Le regole di una partita. gioco = { buoni(n), cattivi(n) }: come il modello fa arrivare qualcosa di buono o di cattivo. */
function regole(g, gioco) {
  const ogni = { ogni_5_buoni: 5, ogni_10_buoni: 10 }[P.quando] ?? 0;
  const R = { presi: 0, serie: 0, doppi: 0, lento: 0, scudo: false, regali: 3, salvo: 0, fermo: 0, vento: 0, soffio: 0, annuncio: "", fino: 0, conto: 0, festa: 0 };
  R.annuncia = (testo) => { R.annuncio = testo; R.fino = g.time + 1.3; };
  R.aria = (t) => (COSI("vento") ? g.clamp(1.5 * Math.sin(t * 0.55) + 0.5 * Math.sin(t * 1.7), -1, 1) : 0);
  R.ritmo = () => (g.time < R.lento ? 0.55 : 1);
  const effetti = {
    punti_doppi: () => { R.doppi = g.time + 8; }, scudo: () => { R.scudo = true; }, rallenta: () => { R.lento = g.time + 5; },
    pioggia_di_buoni: () => { R.festa = g.time + 6; gioco.buoni(8); }, ondata_di_cattivi: () => { if (g.time > 3) gioco.cattivi(4 + Math.round(FITTO * 2)); },
    vita_extra: () => { if (R.regali > 0 && g.lives < 9) { R.regali--; g.lives++; } else g.score(50); },   // tre vite al massimo, poi punti
  };
  function scatta() {
    if (!effetti[P.allora] || (R.fermo > 20 && ["scudo", "vita_extra"].includes(P.allora))) return;   // chi non gioca non riceve aiuti
    effetti[P.allora](); R.annuncia(ANNUNCI[P.allora]); g.sfx(P.allora === "ondata_di_cattivi" ? "lose" : "power");
  }
  if (P.quando === "ogni_15_secondi") g.every(15, scatta);
  R.punti = (n, x, y) => { const v = n * (g.time < R.doppi ? 2 : 1); g.score(v); g.pop("+" + v, x, y - 7, g.time < R.doppi ? "m" : TINTE.evidenza); };
  /** Preso qualcosa di buono: in serie vale fino a cinque volte tanto. */
  R.preso = (x, y, valore = 10) => {
    R.presi++; R.serie++;
    const per = Math.min(5, 1 + Math.floor(R.serie / 4));
    R.punti(valore * per, x, y); g.sfx("coin"); g.burst(x, y, TINTE.evidenza, 8 + per * 2);
    if (R.serie % 4 === 0 && per <= 5 && R.serie <= 16) R.annuncia("SERIE X" + per);
    if (ogni && g.time >= R.festa && ++R.conto % ogni === 0) scatta();   // una pioggia non ne chiama subito un'altra
  };
  /** Colpito: rende vero se si è persa una vita. */
  R.colpito = (x, y) => {
    if (g.time < R.salvo) return false;
    R.salvo = g.time + 1.05; R.serie = 0;
    if (R.scudo) { R.scudo = false; g.sfx("hit"); g.burst(x, y, "c", 18); R.annuncia("SALVO!"); return false; }
    g.loseLife(); g.sfx("boom"); g.burst(x, y, "r", 24); g.flash("r"); g.shake(3); g.buzz(45);
    if (P.quando === "vita_persa" && g.lives > 0) scatta();
    return true;
  };
  /** Da chiamare all'inizio di ogni passo. */
  R.passo = (dt) => {
    const t = g.touch;
    R.fermo = t.pressed || g.swipe || Math.abs(t.dx) + Math.abs(t.dy) > 0.4 ? 0 : R.fermo + dt;
    R.vento = R.aria(g.time); R.soffio += R.vento * 70 * dt;
  };
  /** Scudo, scritte, vento e buio. io = chi si vede nel buio; luci = altri tag che si accendono appena. */
  R.disegna = (io, raggio = 9) => {
    if (R.scudo) for (const e of io) { g.ring(e.x, e.y, raggio + (g.time * 4 % 2 < 1 ? 0 : 1), "c"); }
    if (g.time < R.doppi) { g.text("×2", 6, 4, "m", 0); g.rect(12, 3, (R.doppi - g.time) * 3, 2, "m"); }
    if (g.time < R.lento) { g.text("LENTO", 11, 11, "c", 0); g.rect(23, 10, (R.lento - g.time) * 3, 2, "c"); }
    if (COSI("vento")) for (let i = 0; i < 9; i++) { const x = giro(sparso(i) * 110 + R.soffio * (0.7 + 0.6 * sparso(i + 5)), 110) - 10, y = 8 + i * 15; g.line(x, y, x + R.vento * 7, y, "d"); }
    if (g.time < R.fino) { const y = 34 - 4 * Math.max(0, R.fino - g.time - 1.1) * 10; g.rect(0, y - 6, 90, 13, "k"); g.text(R.annuncio, 45, y, g.time * 8 % 2 < 1 ? "w" : TINTE.evidenza, 1); }
    if (COSI("buio")) {
      for (const e of io) g.light(e.x, e.y, raggio + 21 + 1.5 * Math.sin(g.time * 5));
      let n = 12;
      for (const tag of ["cattivo", "buono"]) for (const e of g.all(tag)) if (n-- > 0) g.light(e.x, e.y, 8);
      if (g.time < R.fino) g.light(45, 34, 40);
    }
  };
  return R;
}
/** Calamita: ciò che è buono e vicino viene verso il giocatore. */
function attira(g, e, io, dt) {
  if (!COSI("calamita") || g.dist(e, io) > 48) return;
  e.x += g.clamp(io.x - e.x, -1, 1) * 70 * dt; e.y += g.clamp(io.y - e.y, -1, 1) * 40 * dt;
}
