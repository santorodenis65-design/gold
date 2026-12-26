GOLD.game({ title: "QUATTRO CORSIE", how: "Tocca la corsia quando la luce arriva sulla riga", controls: ["lr", "ab"], lives: 1, levels: 4 }, g => {
  // ---- figure: servono alla schermata del titolo ----
  const nota = (a, b) => [".............", ".aaaaaaaaaaa.", "aawwwwwwwwwaa", "aaaaaaaaaaaaa", ".bbbbbbbbbbb."].map(r => r.replaceAll("a", a).replaceAll("b", b));
  g.sprite("nota0", nota("c", "b")); g.sprite("nota1", nota("m", "p")); g.sprite("nota2", nota("o", "t")); g.sprite("nota3", nota("g", "n"));

  // ---- canzoni: "nota/durata" in ottavi; il basso cambia ogni 4 (o 6) ottavi ----
  const CANZONI = [
    { nome: "FRA MARTINO", passo: 0.29, viaggio: 1.9, basso: 4, giro: "c3 g2",
      note: "c4/2 d4/2 e4/2 c4/2 c4/2 d4/2 e4/2 c4/2 e4/2 f4/2 g4/4 e4/2 f4/2 g4/4 g4/1 a4/1 g4/1 f4/1 e4/2 c4/2 g4/1 a4/1 g4/1 f4/1 e4/2 c4/2 c4/2 g3/2 c4/4 c4/2 g3/2 c4/4" },
    { nome: "INNO ALLA GIOIA", passo: 0.235, viaggio: 1.7, basso: 4, giro: "c3 c3 g2 g2 c3 c3 g2 c3 c3 c3 g2 g2 c3 c3 g2 c3 g2 g2 g2 g2 g2 e3 d3 g2 c3 c3 g2 g2 c3 c3 g2 c3",
      note: "e4/2 e4/2 f4/2 g4/2 g4/2 f4/2 e4/2 d4/2 c4/2 c4/2 d4/2 e4/2 e4/3 d4/1 d4/4 e4/2 e4/2 f4/2 g4/2 g4/2 f4/2 e4/2 d4/2 c4/2 c4/2 d4/2 e4/2 d4/3 c4/1 c4/4 d4/2 d4/2 e4/2 c4/2 d4/2 e4/1 f4/1 e4/2 c4/2 d4/2 e4/1 f4/1 e4/2 d4/2 c4/2 d4/2 g3/4 e4/2 e4/2 f4/2 g4/2 g4/2 f4/2 e4/2 d4/2 c4/2 c4/2 d4/2 e4/2 d4/3 c4/1 c4/4" },
    { nome: "PER ELISA", passo: 0.21, viaggio: 1.5, basso: 6, giro: "a2 a2 e3 a2 a2 a2 e3 a2 c3 g2 a2 e3 a2 a2 e3 a2",
      note: "e5/1 d#5/1 e5/1 d#5/1 e5/1 b4/1 d5/1 c5/1 a4/3 c4/1 e4/1 a4/1 b4/3 e4/1 g#4/1 b4/1 c5/3 e4/1 e5/1 d#5/1 e5/1 d#5/1 e5/1 b4/1 d5/1 c5/1 a4/3 c4/1 e4/1 a4/1 b4/3 e4/1 c5/1 b4/1 a4/3 b4/1 c5/1 d5/1 e5/3 g4/1 f5/1 e5/1 d5/3 f4/1 e5/1 d5/1 c5/3 e4/1 d5/1 c5/1 b4/4 e5/1 d#5/1 e5/1 d#5/1 e5/1 b4/1 d5/1 c5/1 a4/3 c4/1 e4/1 a4/1 b4/3 e4/1 c5/1 b4/1 a4/4" },
    { nome: "TARANTELLA", passo: 0.175, viaggio: 1.35, basso: 6, giro: "a2 a2 d3 a2 e3 a2 e3 a2",
      note: "e5/2 e5/1 e5/1 f5/1 e5/1 d5/2 c5/1 b4/1 c5/1 d5/1 d5/2 d5/1 d5/1 e5/1 d5/1 c5/2 b4/1 a4/1 b4/1 c5/1 b4/2 e4/1 g#4/1 b4/1 d5/1 c5/2 a4/1 c5/1 e5/1 c5/1 b4/2 e4/1 g#4/1 b4/1 g#4/1 a4/4 e4/2 a4/1 b4/1 c5/1 c5/1 b4/1 a4/1 b4/1 c5/1 d5/1 d5/1 c5/1 b4/1 c5/1 d5/1 e5/1 f5/1 e5/1 d5/1 c5/1 b4/1 a4/1 e5/2 e5/1 e5/1 f5/1 e5/1 d5/2 c5/1 b4/1 c5/1 d5/1 b4/2 e4/1 g#4/1 b4/1 g#4/1 a4/3 c5/3 a4/4" },
  ];
  const SEMI = { c: 0, d: 2, e: 4, f: 5, g: 7, a: 9, b: 11 };
  const altezza = n => SEMI[n[0]] + (n[1] === "#" ? 1 : 0) + 12 * Number(n[n.length - 1]);
  const hz = n => 440 * 2 ** ((altezza(n) - 57) / 12);

  // ---- stato ----
  const RIGA = 128, LARGA = 21, TINTE = ["c", "m", "o", "g"], SCURE = ["b", "p", "t", "n"], TASTI = ["left", "right", "b", "a"], MASSIMA = 14;
  const PRECISO = 0.075, BUONO = 0.17;
  let canzone, spartito = [], bassi = [], attive = [], energia = MASSIMA, fila = 0, lampi = [0, 0, 0, 0], tinteLampo = ["w", "w", "w", "w"], giudizio = null, fine = 0, battuto = 0, perfette = 0;
  const moltiplica = () => (fila < 8 ? 1 : fila < 20 ? 2 : fila < 40 ? 3 : 4);
  const centro = k => 3 + k * LARGA + 10;

  function componi(livello) {
    canzone = CANZONI[livello - 1];
    const pezzi = canzone.note.split(" ").map(p => p.split("/")), scala = [...new Set(pezzi.map(p => p[0]))].sort((a, b) => altezza(a) - altezza(b));
    // dal suono più basso a sinistra al più alto a destra; due note svelte di fila non cadono mai nella stessa corsia
    const corsie = [];
    pezzi.forEach(([n], i) => {
      const base = Math.floor(scala.indexOf(n) * 4 / scala.length), prima = corsie[i - 1], svelta = i > 0 && pezzi[i - 1][1] * canzone.passo < 0.4;
      const sale = i > 0 && altezza(n) > altezza(pezzi[i - 1][0]);
      corsie.push(base !== prima || !svelta ? base : base === 0 ? 1 : base === 3 || !sale ? base - 1 : base + 1);
    });
    let t = canzone.viaggio + 1.1;
    pezzi.forEach(([n, d], i) => {
      const corsia = corsie[i], durata = d * canzone.passo;
      spartito.push({ t, corsia, hz: hz(n), durata, oro: false });
      // nota d'oro: non serve alla melodia. Presa bene vale 100, presa male fa perdere energia, lasciata passare non costa niente
      if (d >= 2 && (i + 1) % (8 - livello) === 0) spartito.push({ t: t + durata / 2, corsia: [2, 1, 3].map(k => (corsia + k) % 4).find(k => k !== corsie[i + 1]), hz: hz(n) * 1.5, durata: 0.15, oro: true });
      t += durata;
    });
    fine = t + 1;
    const giro = canzone.giro.split(" "), ogni = canzone.basso * canzone.passo;
    for (let i = 0; canzone.viaggio + 1.1 + i * ogni < t - 0.1; i++) bassi.push({ t: canzone.viaggio + 1.1 + i * ogni, hz: hz(giro[i % giro.length]) });
  }
  function dici(testo, colore, corsia) { giudizio = { testo, colore, t: 0.5 }; g.burst(centro(corsia), RIGA, colore, 4); }
  function perdi(quanta, corsia) {
    energia -= quanta; fila = 0; g.shake(2); g.buzz(30);
    g.burst(1, 150 - energia * 10, "r", 6); g.burst(88, 150 - energia * 10, "r", 6);
    if (energia <= 0) { g.sfx("boom"); g.burst(centro(corsia), RIGA, "r", 40); g.lose(); }
  }
  function tocca(k) {
    let n = null;
    for (const v of attive) if (v.corsia === k && !v.fatta && !v.persa && Math.abs(v.t - g.time) < Math.min(0.42, n ? Math.abs(n.t - g.time) : 1)) n = v;
    lampi[k] = 0.12; tinteLampo[k] = SCURE[k];
    if (!n) { g.sfx("click"); return; }
    const scarto = Math.abs(n.t - g.time);
    if (scarto > BUONO) { if (n.oro) return; g.sfx("click"); dici("PRESTO", "s", k); perdi(1, k); return; }
    n.fatta = true;
    const perfetta = scarto <= PRECISO;
    if (n.oro && !perfetta) { g.tone(180, 0.2, "saw", 90); dici("QUASI", "r", k); perdi(1, k); return; }
    fila++;
    g.tone(n.hz, Math.min(0.5, n.durata * 0.95), "square");
    if (perfetta) { perfette++; g.tone(n.hz * 2, 0.12, "triangle"); }
    g.score((n.oro ? 100 : perfetta ? 20 : 10) * moltiplica());
    lampi[k] = perfetta ? 0.28 : 0.16; tinteLampo[k] = n.oro ? "y" : TINTE[k];
    dici(n.oro ? "ORO!" : perfetta ? "PERFETTO" : "BENE", n.oro ? "y" : perfetta ? "w" : "s", k);
    g.burst(centro(k), RIGA, n.oro ? "y" : TINTE[k], perfetta ? 16 : 7); g.buzz(perfetta ? 14 : 7);
    if (fila % 10 === 0) { energia = Math.min(MASSIMA, energia + 1); g.pop("FILA " + fila, 45, 60, "y"); }
    if (n.oro) g.flash("o");
  }

  return {
    start(livello) {
      componi(livello);
      g.bg(() => {
        for (let k = 0; k < 4; k++) for (let y = 0; y < 160; y += 2) if (y > 40 || y % 4 === 0) g.px(centro(k), y, "n");
        for (let k = 0; k <= 4; k++) for (let y = 0; y < 160; y++) if (y > 60 || y % 2 === 0) g.px(2 + k * LARGA + (k === 4 ? 1 : 0), y, "n");
      });
    },

    update(dt) {
      while (spartito.length && spartito[0].t - canzone.viaggio <= g.time) attive.push(spartito.shift());
      while (bassi.length && bassi[0].t <= g.time) { g.tone(bassi.shift().hz, 0.28, "triangle"); battuto = 0.2; }
      TASTI.forEach((tasto, k) => { if (g.btnp[tasto]) tocca(k); });
      for (const n of attive) if (!n.fatta && !n.persa && g.time - n.t > BUONO) { n.persa = true; if (!n.oro) { dici("PERSA", "r", n.corsia); g.tone(130, 0.12, "saw", 80); perdi(1, n.corsia); } }
      attive = attive.filter(n => !n.fatta && g.time - n.t < 0.5);
      lampi = lampi.map(l => Math.max(0, l - dt)); battuto = Math.max(0, battuto - dt);
      if (giudizio && (giudizio.t -= dt) <= 0) giudizio = null;
      if (g.time > fine && energia > 0) { g.score(energia * 20); if (g.level === 4) g.win(); else g.nextLevel(); }
    },

    draw() {
      // corsie accese dal tocco
      for (let k = 0; k < 4; k++) if (lampi[k] > 0) {
        const x = 3 + k * LARGA, alta = lampi[k] > 0.12 ? RIGA : 40;
        for (let y = RIGA - alta; y < RIGA; y++) { const q = (y - RIGA + alta) / alta; if (q > 0.75) g.rect(x + 1, y, LARGA - 2, 1, y % 2 ? tinteLampo[k] : SCURE[k]); else if (y % (q > 0.4 ? 2 : 4) === 0) g.rect(x + 1, y, LARGA - 2, 1, SCURE[k]); }
      }
      if (fila >= 5) { g.text(String(fila), 45, 46, "d", 3); if (moltiplica() > 1) g.text("X" + moltiplica(), 45, 66, "y", 1); }
      if (g.time < canzone.viaggio + 0.9) { g.text(canzone.nome, 45, 34, "w", 1); for (let i = 0; i < 3; i++) if (g.time > 0.5 + i * 0.5) g.rect(33 + i * 9, 44, 6, 3, i === 2 ? "g" : "y"); }
      // tasti sotto la riga
      for (let k = 0; k < 4; k++) {
        const x = 3 + k * LARGA, su = lampi[k] > 0;
        g.rect(x + 1, RIGA + 5, LARGA - 2, 26, su ? TINTE[k] : SCURE[k]); g.rect(x + 2, RIGA + 6, LARGA - 4, 24, su ? "w" : "k");
        g.ring(centro(k), RIGA + 17, 6, su ? "k" : TINTE[k]); if (!su) g.circle(centro(k), RIGA + 17, battuto > 0 ? 3 : 2, SCURE[k]);
      }
      g.rect(3, RIGA - 1, 84, 3, battuto > 0 ? "w" : "s");
      for (const n of attive) {
        const y = RIGA - (n.t - g.time) * (RIGA + 8) / canzone.viaggio, x = 3 + n.corsia * LARGA, c = n.persa ? "d" : n.oro ? "y" : TINTE[n.corsia], s = n.persa ? "k" : n.oro ? "o" : SCURE[n.corsia];
        if (n.oro) { const l = 5 + Math.round(Math.sin(g.time * 12)); g.circle(centro(n.corsia), y, l, "o"); g.circle(centro(n.corsia), y, l - 2, "y"); g.circle(centro(n.corsia), y, 1, "w"); continue; }
        for (let i = 1; i < 5; i++) g.rect(x + 4 + i, y - 4 - i * 2, LARGA - 8 - i * 2, 1, s);
        g.rect(x + 2, y - 3, LARGA - 4, 7, c); g.rect(x + 1, y - 2, LARGA - 2, 5, c); g.rect(x + 3, y + 2, LARGA - 6, 1, s);
        g.rect(x + 4, y - 1, LARGA - 8, 2, n.persa ? "s" : "w");
      }
      if (giudizio) g.text(giudizio.testo, 45, 88 - (0.5 - giudizio.t) * 10, giudizio.colore, 1);
      for (let i = 0; i < MASSIMA; i++) for (const x of [0, 88]) g.rect(x, 150 - i * 10, 2, 8, i < energia ? (energia <= 4 ? "r" : i > 9 ? "g" : "l") : "d");
      g.rect(3, 0, 84 * g.clamp(g.time / fine, 0, 1), 1, "c");
    },
  };
});
