GOLD.game({ title: "TORRE STORTA", how: "Tocca per far cadere il piano sopra la torre", controls: ["tap"], lives: 3 }, g => {
  // ---- figure ----
  g.sprite("stella", [
    ["....y....", "....y....", "...ywy...", "yyyywyyyy", ".yywwwyy.", "..yywyy..", "..yyyyy..", ".yyy.yyy.", ".yo...oy."],
    ["....w....", "....y....", "...yyy...", "wyyyyyyyw", ".yyyyyyy.", "..yyyyy..", "..yyyyy..", ".yyy.yyy.", ".wo...ow."],
  ], 6);
  const casa = (a, b) => ["wwwwwwwwwwwwwwww", a.repeat(16), `${a}yy${a}${a}yy${a}${a}yy${a}${a}yy${a}`, `${a}yy${a}${a}yy${a}${a}yy${a}${a}yy${a}`, a.repeat(16), b.repeat(16)];
  g.sprite("pianoA", casa("c", "b")); g.sprite("pianoB", casa("m", "p")); g.sprite("pianoC", casa("o", "t")); g.sprite("pianoD", casa("l", "g"));

  // ---- misure ----
  const PIANO = 9, MONDO = 2400, TERRA = MONDO - 14, LARGO = 46, PRECISO = 1.8;
  const TINTE = [["c", "b"], ["b", "n"], ["p", "n"], ["m", "p"], ["r", "t"], ["o", "t"], ["y", "o"], ["l", "g"]];
  const NOTE = [523, 587, 659, 784, 880, 1047, 1175, 1319, 1568, 1760, 2093];
  let piani = [], gru = null, stella = null, fila = 0, storta = 0;
  const vista = { y: MONDO };
  const tetto = () => piani[piani.length - 1], cima = () => TERRA - piani.length * PIANO;
  const tinta = n => TINTE[Math.floor(n / 2) % TINTE.length];
  /** La torre ondeggia: il tetto e la gru si spostano insieme, così la mira resta giusta. */
  const dondolo = n => Math.sin(g.time * 1.7) * storta * Math.max(0, 1 - (piani.length - n) / 14) ** 1.5;

  function nuovoPiano() {
    const w = tetto().w, verso = piani.length % 2 ? 1 : -1;
    gru = { x: verso > 0 ? 9 : 81, y: cima() - 20, w, verso, stato: "scorre", giri: 0, n: piani.length };
  }
  function nuovaStella() {
    if (stella || piani.length % 4 !== 3) return;
    const p = tetto(), lato = p.x > 60 ? -1 : p.x < 30 ? 1 : g.pick([-1, 1]);
    stella = { dove: p.x + lato * (p.w / 2 + g.rnd(5, 8)), e: g.add({ sprite: "stella", tag: "stella", x: 45, y: cima() - 5, edge: "none", z: 3 }) };
    g.tone(1319, 0.25, "triangle", 1760);
  }
  function posa() {
    const p = tetto(), d = gru.x - p.x, resta = p.w - Math.abs(d), n = piani.length, colore = tinta(n)[0];
    const presa = stella && Math.abs(stella.dove - gru.x) <= gru.w / 2 + 3;
    if (resta < 2) { manca(d); return; }
    if (Math.abs(d) <= PRECISO) {
      fila++;
      const punti = 10 + 10 * Math.min(fila, 5);
      piani.push({ x: p.x, w: Math.min(LARGO, p.w + (fila > 1 ? 4 : 2)), oro: 1 });
      storta = Math.max(0, storta - 0.5);
      g.score(punti); g.pop(fila > 1 ? "PERFETTO X" + fila : "PERFETTO", 45, cima() - 24, "w");
      g.tone(NOTE[Math.min(fila, NOTE.length) - 1], 0.22, "square"); g.tone(NOTE[Math.min(fila, NOTE.length) - 1] / 2, 0.3, "triangle");
      for (const s of [-1, 1]) g.burst(p.x + s * p.w / 2, cima() + 5, "y", 10);
      g.buzz(20);
    } else {
      fila = 0;
      const s = Math.sign(d);
      piani.push({ x: p.x + d / 2, w: resta, oro: 0 });
      g.add({ shape: "box", tag: "pezzo", w: Math.abs(d), h: PIANO - 1, color: colore, x: gru.x + s * (gru.w - Math.abs(d)) / 2 + dondolo(n), y: cima() + 5, vx: s * 22, vy: -20, ay: 260 });
      storta = Math.min(3.4, storta + Math.abs(d) * 0.08);
      g.score(10); g.pop("+10", 45, cima() - 24, "s"); g.sfx("hit"); g.tone(110, 0.12, "triangle", 70); g.shake(1); g.buzz(8);
      g.burst(p.x + s * resta / 2, cima() + 5, colore, 6);
    }
    if (stella) {
      if (presa) { g.score(100); g.pop("STELLA +100", 45, cima() - 32, "y"); g.sfx("power"); g.flash("o"); g.burst(stella.e.x, stella.e.y, "y", 30); g.buzz(40); } else g.burst(stella.e.x, stella.e.y, "d", 6);
      g.remove(stella.e); stella = null;
    }
    if (piani.length % 10 === 1) { g.pop("PIANO " + (piani.length - 1), 45, cima() - 40, "c"); g.sfx("win"); }
    if (piani.length > 240) { g.win(); return; }
    alza();
  }
  function manca(d) {
    const s = Math.sign(d) || 1;
    fila = 0; storta = Math.max(0, storta - 1);
    g.add({ shape: "box", tag: "pezzo", w: gru.w, h: PIANO - 1, color: tinta(gru.n)[0], x: gru.x + dondolo(gru.n), y: gru.y, vx: s * 14, vy: 60, ay: 260 });
    g.sfx("boom"); g.shake(4); g.buzz(60); g.pop("MANCATO!", 45, cima() - 34, "r");
    if (g.lives > 1) g.flash("r");
    g.loseLife();
    alza();
  }
  function alza() {
    gru = null;
    g.tween(vista, { y: Math.min(MONDO - 80, cima() - 8) }, 0.3, "out");
    g.after(0.25, () => { nuovoPiano(); nuovaStella(); });
  }
  const cade = () => { gru.stato = "cade"; g.sfx("click"); g.tween(gru, { y: cima() - PIANO / 2 }, 0.15, "in", posa); };

  // ---- cielo: tramonto in basso, stelle e pianeti in alto ----
  function nuvola(x, y, r) { for (const [a, b, k] of [[-r, 1, 0.6], [0, -1, 1], [r, 1, 0.7]]) g.circle(x + a, y + b, r * k, "d"); g.rect(x - r * 1.6, y + r * 0.6, r * 3.2, 3, "d"); g.line(x - r * 0.6, y - r, x + r * 0.6, y - r, "s"); }
  function pianeta(x, y, r, c, scuro) { g.circle(x, y, r, scuro); g.circle(x - 2, y - 2, r - 3, c); for (let i = 0; i < 6; i++) g.circle(x + g.rnd(-r, r) * 0.5, y + g.rnd(-r, r) * 0.5, 1, scuro); }
  function cielo() {
    for (let y = TERRA - 900; y < TERRA; y++) {
      const su = TERRA - y, viola = 0.2 * (1 - su / 220), blu = 0.34 * (1 - su / 900);
      for (let x = 0; x < 90; x++) { const q = (x * 0.7548776662 + y * 0.569840291) % 1; if (q < viola * 0.05) g.px(x, y, "p"); else if (q > 1 - blu * 0.07) g.px(x, y, "n"); }
    }
    for (let i = 0; i < 900; i++) { const y = g.rndi(0, TERRA - 180); g.px(g.rndi(0, 89), y, y < 1500 ? g.pick(["w", "s", "d", "b", "d"]) : g.pick(["d", "n", "b"])); }
    for (const [x, y, r] of [[20, 230, 6], [72, 300, 7], [30, 390, 8], [66, 470, 5], [16, 560, 7], [74, 640, 6]]) nuvola(x, TERRA - y, r);
    pianeta(66, TERRA - 820, 15, "s", "d"); pianeta(22, TERRA - 1120, 10, "o", "t"); pianeta(64, TERRA - 1450, 14, "y", "t");
    for (let k = 0; k < 3; k++) g.line(40, TERRA - 1441 + k, 88, TERRA - 1459 + k, k === 1 ? "s" : "o");
    pianeta(24, TERRA - 1800, 12, "c", "b"); pianeta(60, TERRA - 2150, 9, "m", "p");
    for (let x = 0; x < 90; x += 9) { const h = g.rndi(8, 26); g.rect(x, TERRA - h, 8, h, "n"); for (let y = TERRA - h + 2; y < TERRA - 2; y += 4) for (const i of [2, 5]) if (g.chance(0.4)) g.rect(x + i, y, 1, 2, "t"); }
    g.rect(0, TERRA, 90, 14, "n"); g.rect(0, TERRA, 90, 1, "g"); g.rect(0, TERRA + 1, 90, 2, "t");
  }
  function disegnaPiano(x, y, w, n, oro) {
    const [c, scuro] = tinta(n), a = Math.round(x - w / 2), l = Math.max(1, Math.round(x + w / 2) - a), t = Math.round(y - PIANO / 2);
    g.rect(a, t, l, PIANO, scuro); g.rect(a, t, l, PIANO - 2, c); g.rect(a, t, l, 1, oro ? "w" : c);
    const quante = Math.floor((l - 2) / 5), inizio = a + Math.floor((l - quante * 5 + 2) / 2);
    for (let i = 0; i < quante; i++) g.rect(inizio + i * 5, t + 2, 3, 3, (i * 7 + n * 5) % 4 ? "k" : "w");
  }

  return {
    start() {
      g.world(90, MONDO); g.bg(cielo);
      piani.push({ x: 45, w: LARGO, oro: 0 });
      nuovoPiano(); g.cam(45, vista.y);
    },
    update(dt) {
      if (gru?.stato === "scorre") {
        gru.x += gru.verso * g.lerp(34, 84, g.diff) * dt;
        if ((gru.x > 81 && gru.verso > 0) || (gru.x < 9 && gru.verso < 0)) { gru.verso *= -1; gru.giri++; g.sfx("step"); }
        if (g.touch.pressed || gru.giri >= 4) cade();   // la gru non aspetta per sempre
      }
      if (stella) stella.e.x = stella.dove + dondolo(piani.length);
      g.cam(45, vista.y);
    },
    draw() {
      const alto = Math.max(0, Math.min(MONDO - 160, Math.round(vista.y - 80)));
      for (let n = Math.max(0, Math.floor((TERRA - alto - 170) / PIANO)); n < piani.length; n++) disegnaPiano(piani[n].x + dondolo(n), TERRA - n * PIANO - PIANO / 2, piani[n].w, n, piani[n].oro);
      const p = tetto(), t = p.x + dondolo(piani.length - 1);
      if (!gru) return;
      const x = gru.x + dondolo(gru.n), binario = alto + 6, fretta = gru.giri >= 3 && g.time * 10 % 2 < 1;
      g.rect(0, binario, 90, 1, "d"); g.rect(x - 4, binario - 1, 9, 3, "s");
      if (gru.stato === "scorre") { g.line(x, binario + 2, x, gru.y - 9, fretta ? "r" : "d"); g.line(x, gru.y - 9, x - gru.w / 3, gru.y - 5, "s"); g.line(x, gru.y - 9, x + gru.w / 3, gru.y - 5, "s"); }
      disegnaPiano(x, gru.y, gru.w, gru.n, fretta);
      // due tacche mostrano dove finisce la torre
      if (gru.stato === "scorre") for (const s of [-1, 1]) g.rect(t + s * p.w / 2 - (s > 0 ? 0 : 1), cima() - 3, 1, 3, "w");
    },
  };
});
