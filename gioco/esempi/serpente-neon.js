GOLD.game({ title: "SERPENTE NEON", how: "Scorri il dito per girare. Mangia le gemme, evita i muri", controls: ["swipe"], lives: 3, levels: 6 }, g => {
  // ---- figure ----
  g.sprite("gemma", [
    ["...ll...", "..lwll..", ".lwllgg.", "llllgggg", "gggggggg", ".gggggg.", "..gggg..", "...gg..."],
    ["...ll...", "..llwl..", ".lllwlg.", "lllllwgg", "gggggggg", ".gggggg.", "..gggg..", "...gg..."],
  ], 5);
  g.sprite("stella", [
    ["....y....", "....y....", "...ywy...", "yyyywyyyy", ".yywwwyy.", "..yywyy..", "..yyyyy..", ".yyy.yyy.", ".yo...oy."],
    ["....w....", "....y....", "...yyy...", "wyyyyyyyw", ".yyyyyyy.", "..yyyyy..", "..yyyyy..", ".yyy.yyy.", ".wo...ow."],
  ], 6);
  g.sprite("portaleA", [["..mmmm..", ".m....m.", "m..pp..m", "m.p..p.m", "m.p..p.m", "m..pp..m", ".m....m.", "..mmmm.."], ["..pppp..", ".p....p.", "p..mm..p", "p.m..m.p", "p.m..m.p", "p..mm..p", ".p....p.", "..pppp.."]], 4);

  // ---- piante: 13x12 caselle; la metà di sotto è la stessa girata di mezzo giro. "1" è un portale: esce dal suo gemello ----
  const VUOTA = ".............";
  const PIANTE = [
    [VUOTA, VUOTA, VUOTA, VUOTA, VUOTA, VUOTA, VUOTA, VUOTA, VUOTA, VUOTA, VUOTA, VUOTA],
    [VUOTA, VUOTA, "..1..........", VUOTA, VUOTA, "...#.........", "...#.........", "...#.........", "...#.........", "...#.........", VUOTA, VUOTA],
    [VUOTA, VUOTA, "..###...###..", "..#.......#..", "..#.......#..", VUOTA, "....1........", VUOTA, "..#.......#..", "..#.......#..", "..###...###..", VUOTA],
    [VUOTA, VUOTA, VUOTA, "#####........", VUOTA, "..........1..", VUOTA, "........#####", VUOTA, VUOTA, VUOTA, "#####........"],
    [VUOTA, "..#..#.#..#..", VUOTA, VUOTA, "..#..#.#..#..", VUOTA, "1............", VUOTA, "..#..#.#..#..", VUOTA, VUOTA, "..#..#.#..#.."],
    [VUOTA, ".#####.#####.", ".#.........#.", ".#..##.##..#.", VUOTA, VUOTA, ".#..##.##..#.", ".#.........#.", ".#####.#####.", VUOTA, "..1..........", VUOTA],
  ];
  const COLORI = ["b", "p", "m", "c", "o", "r"];
  const VERSI = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };
  const LIBERA = 0, MURO = 1, CORPO = 2, PORTALE = 3, GEMME = 8;

  // ---- stato ----
  let campo, neon = "b", corpo = [], verso = "up", coda = [], attesa = 0, avanza = 0, cresce = 0, mangiate = 0, gemma = null, stella = null, onde = [], portali = [];

  function rinasci(pausa) {
    for (const s of corpo) if (campo.get(s.c, s.r) === CORPO) campo.set(s.c, s.r, LIBERA);
    corpo = [21, 22, 23, 24, 24].map(r => ({ c: 7, r }));
    verso = "up"; coda = []; avanza = 0; cresce = 0; onde = []; attesa = pausa;
  }
  /** Caselle libere e lontane dalla testa; vicinoMuro sceglie quelle scomode. */
  function posto(vicinoMuro) {
    const buone = [], testa = corpo[0];
    campo.each((v, c, r) => {
      if (v !== LIBERA || Math.abs(c - testa.c) + Math.abs(r - testa.r) < 5 || (c === 7 && r > 17)) return;
      if ((gemma && gemma.c === c && gemma.r === r) || corpo.some(s => s.c === c && s.r === r)) return;
      const muri = Object.values(VERSI).filter(([x, y]) => campo.get(c + x, r + y) === MURO).length;
      if (muri < 2 && (!vicinoMuro || muri === 1)) buone.push({ c, r });
    });
    return g.pick(buone);
  }
  const metti = (figura, tag, p, altro) => g.add({ sprite: figura, tag, x: campo.x(p.c), y: campo.y(p.r), c: p.c, r: p.r, edge: "none", ...altro });
  function nuovaGemma() { gemma = null; gemma = metti("gemma", "gemma", posto(false), { nata: g.time }); }
  const valore = () => Math.round(g.lerp(50, 10, g.clamp((g.time - gemma.nata - 1) / 6, 0, 1)) / 10) * 10;

  function mangia() {
    const v = valore();
    mangiate++; cresce += 2; onde.push(0);
    g.score(v); g.pop("+" + v, gemma.x, gemma.y - 8, v >= 40 ? "w" : "l");
    g.burst(gemma.x, gemma.y, "l", 14); g.tone(440 * 2 ** ([0, 3, 5, 7, 10, 12, 15, 17][mangiate - 1] / 12), 0.14, "square"); g.buzz(12);
    g.remove(gemma);
    if (mangiate >= GEMME) {
      g.score(100);
      if (g.level === 6) g.win(); else g.nextLevel();
      return;
    }
    nuovaGemma();
    if (mangiate % 3 === 0 && !stella) { stella = metti("stella", "stella", posto(true), { ttl: 7 }); g.tone(1319, 0.3, "triangle", 1760); }
  }
  function scontro() {
    corpo.forEach((s, i) => { if (i % 2 === 0) g.burst(campo.x(s.c), campo.y(s.r), i ? "c" : "w", 5); });
    g.sfx("boom"); g.shake(4); g.buzz(60);
    if (g.lives > 1) g.flash("r");
    g.loseLife();
    rinasci(1.2);
  }
  function passo() {
    if (coda.length) verso = coda.shift();
    const [dx, dy] = VERSI[verso], t = corpo[0];
    let c = t.c + dx, r = t.r + dy;
    if (campo.get(c, r) === PORTALE) {
      const uscita = portali.find(p => p.c !== c || p.r !== r);
      g.burst(campo.x(c), campo.y(r), "m", 10); g.tone(400, 0.2, "triangle", 1200);
      c = uscita.c; r = uscita.r;
      g.burst(campo.x(c), campo.y(r), "m", 10);
    }
    if (cresce > 0) cresce--; else {
      const via = corpo.pop(), ultima = corpo[corpo.length - 1];
      if (campo.get(via.c, via.r) === CORPO && !(ultima.c === via.c && ultima.r === via.r)) campo.set(via.c, via.r, LIBERA);
    }
    const fine = corpo[corpo.length - 1];
    if (campo.get(c, r) === MURO || corpo.some((s, i) => i < corpo.length - 1 && s.c === c && s.r === r)) { scontro(); return; }
    corpo.unshift({ c, r });
    if (campo.get(c, r) === LIBERA) campo.set(c, r, CORPO);
    if (campo.get(fine.c, fine.r) === LIBERA) campo.set(fine.c, fine.r, CORPO);
    onde = onde.map(o => o + 1).filter(o => o < corpo.length);
    if (gemma.c === c && gemma.r === r) mangia();
    else if (stella && stella.c === c && stella.r === r) {
      g.score(150); g.pop("+150 CORTO!", stella.x, stella.y - 8, "y"); g.sfx("power"); g.burst(stella.x, stella.y, "y", 26); g.flash("y"); g.buzz(30);
      g.remove(stella); stella = null;
      for (let k = 0; k < 5 && corpo.length > 5; k++) { const s = corpo.pop(); if (campo.get(s.c, s.r) === CORPO) campo.set(s.c, s.r, LIBERA); g.burst(campo.x(s.c), campo.y(s.r), "y", 4); }
    }
  }

  return {
    start(level) {
      neon = COLORI[level - 1];
      const sopra = PIANTE[level - 1], sotto = [...sopra].reverse().map(r => [...r].reverse().join("")), righe = [...sopra, ...sotto];
      campo = g.grid(15, 26, 6, (c, r) => {
        const ch = c === 0 || r === 0 || c === 14 || r === 25 ? "#" : righe[r - 1][c - 1];
        if (ch === "1") portali.push({ c, r });
        return ch === "#" ? MURO : ch === "1" ? PORTALE : LIBERA;
      });
      for (const p of portali) metti("portaleA", "portale", p, { z: -1 });
      g.bg(() => campo.each((v, c, r) => {
        const x = campo.x(c) - 3, y = campo.y(r) - 3;
        if (v !== MURO) { g.px(x + 2, y + 2, "n"); return; }
        g.rect(x, y, 6, 6, "n");   // tubo al neon: interno scuro, bordo acceso dove c'è spazio
        const vuoto = (a, b) => { const k = campo.get(c + a, r + b); return k !== null && k !== MURO; };
        if (vuoto(0, -1)) g.rect(x, y, 6, 1, neon);
        if (vuoto(0, 1)) g.rect(x, y + 5, 6, 1, neon);
        if (vuoto(-1, 0)) g.rect(x, y, 1, 6, neon);
        if (vuoto(1, 0)) g.rect(x + 5, y, 1, 6, neon);
        for (const [a, b, i, j] of [[-1, -1, 0, 0], [1, -1, 5, 0], [-1, 1, 0, 5], [1, 1, 5, 5]]) if (vuoto(a, b)) g.px(x + i, y + j, neon);
      }));
      rinasci(1);
      nuovaGemma();
      g.music("a2 - a2 c3 - a2 d3 - a2 - e3 d3 c3 - g2 -", { bpm: 104 + level * 10, wave: "triangle" });
    },

    update(dt) {
      if (g.swipe) {
        const [x, y] = VERSI[g.swipe], [a, b] = VERSI[coda[coda.length - 1] ?? verso];
        if (coda.length < 2 && x * a + y * b === 0) { coda.push(g.swipe); g.sfx("step"); attesa = Math.min(attesa, 0.1); }
      }
      if (stella && stella.ttl <= dt * 1.5) { g.burst(stella.x, stella.y, "o", 6); stella = null; }
      if (attesa > 0) { attesa -= dt; return; }
      avanza += dt / g.lerp(0.19, 0.095, g.diff);
      if (avanza >= 1) { avanza -= 1; passo(); }
    },

    draw() {
      // il corpo scivola da una casella all'altra e sfuma dal bianco al blu
      const f = attesa > 0 ? 0 : g.clamp(avanza, 0, 1), n = corpo.length - 1;
      if (attesa > 0 && g.time * 8 % 2 < 0.7 && g.time > 1.2) return;
      for (let i = n - 1; i >= 0; i--) {
        const a = corpo[i + 1], b = corpo[i], vicini = Math.abs(a.c - b.c) + Math.abs(a.r - b.r) <= 1;
        const x = campo.x(vicini ? g.lerp(a.c, b.c, f) : b.c), y = campo.y(vicini ? g.lerp(a.r, b.r, f) : b.r);
        const q = i / n, colore = i === 0 ? "w" : q < 0.45 ? "c" : q < 0.8 ? "b" : "p", l = onde.includes(i) || i === 0 ? 7 : i === n - 1 ? 3 : 5;
        if (vicini && i > 0) g.rect(Math.round((x + campo.x(b.c)) / 2) - 2, Math.round((y + campo.y(b.r)) / 2) - 2, 4, 4, colore);
        if (i > 0) g.rect(Math.round(x) - (l >> 1), Math.round(y) - (l >> 1), l, l, onde.includes(i) ? "l" : colore);
        if (i === 0) {
          const [dx, dy] = VERSI[verso], X = Math.round(x), Y = Math.round(y);   // testa tonda, due occhi, la lingua che guizza
          g.rect(X - 3, Y - 2, 7, 5, "w"); g.rect(X - 2, Y - 3, 5, 7, "w");
          for (const s of [-2, 1]) g.rect(dy ? X + s : X + (dx > 0 ? 0 : -1), dx ? Y + s : Y + (dy > 0 ? 0 : -1), 2, 2, "k");
          if (g.time * 3 % 2 < 0.5) g.rect(X + dx * 4 - (dx < 0 ? 1 : 0), Y + dy * 4 - (dy < 0 ? 1 : 0), dx ? 2 : 1, dy ? 2 : 1, "r");
        }
      }
      if (gemma) g.ring(gemma.x, gemma.y, 5 + valore() / 25, valore() >= 40 ? "l" : valore() >= 20 ? "g" : "n");
      if (stella && stella.ttl < 7) g.ring(stella.x, stella.y, 5 + stella.ttl / 2, stella.ttl < 2.5 && g.time * 8 % 2 < 1 ? "r" : "o");
      for (let i = 0; i < GEMME; i++) g.rect(1 + i * 11, 158, 10, 2, i < mangiate ? "l" : "n");
    },
  };
});
