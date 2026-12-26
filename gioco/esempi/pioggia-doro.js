GOLD.game({ title: "PIOGGIA D'ORO", how: "Trascina il carrello: prendi l'oro, evita le bombe", controls: ["drag"], lives: 3 }, g => {
  // ---- figure ----
  const PIENA = ["...yyyy...", ".yyyyyyyy.", ".ywwyyyyo.", "ywwyooyyyo", "ywyyoyyyyo", "yyyyoyyyyo", "yyyyooyyyo", ".yyyyyyyo.", ".yyyyyyoo.", "...oooo..."];
  g.sprite("moneta", [
    PIENA, PIENA,
    ["...yyy....", "..yyyyy...", "..ywyyyo..", ".ywwyoyo..", ".ywyyoyo..", ".yyyyoyo..", ".yyyyoyo..", "..yyyyyo..", "..yyyyoo..", "...ooo...."].map(r => "." + r.slice(0, 9)),
    ["....yy....", "....yo....", "....wo....", "....wo....", "....wo....", "....yo....", "....yo....", "....yo....", "....yo....", "....yo...."],
    ["....yyy...", "...yyyyy..", "..yyyywo..", "..yyoywwo.", "..yyoyywo.", "..yyoyyyo.", "..yyoyyyo.", "..yyyyyo..", "...yyyoo..", "....ooo..."],
  ], 9);
  // il carrello si riempie d'oro: il mucchio dice quanto vale la serie
  const MUCCHI = [
    ["", "", "", "", ""],
    ["", "", "", "", ".....yy.yy...."],
    ["", "", "", ".....yyyyo....", "...yywyyyyyo.."],
    ["", "", ".....yyyo.....", "...yywyyyyyo..", "..yyyyyyywyyo."],
    [".....yyyo.....", "....yywyyyo...", "...yyyyyyyyo..", "..ywyyyyywyyo.", ".yyyyywyyyyyyo"],
  ].map(m => m.map(r => r.padEnd(14, ".")));
  const CASSA = ["wssssssssssssd", ".cccccccccccb.", ".cbccbccbccbb.", ".cbccbccbccbb.", "..bbbbbbbbbb.."];
  const RUOTE = [["..sws....sws..", "..wdw....wdw..", "..sws....sws.."], ["..wsw....wsw..", "..sds....sds..", "..wsw....wsw.."]];
  const carrello = (m, r) => g.sprite("carro" + m + r, [...MUCCHI[m], ...CASSA, ...RUOTE[r]]);
  carrello(4, 0);

  g.sprite("bomba", [
    [".....w...", "....y....", "....s....", "..rrrrr..", ".rrwrrrr.", "rrwrrrrrr", "rrrrrrrrr", "rrrrrrrrt", ".rrrrrrt.", "..rrttt.."],
    ["...o.y...", "....w....", "....s....", "..rrrrr..", ".rrwrrrr.", "rrwrrrrrr", "rrrrrrrrr", "rrrrrrrrt", ".rrrrrrt.", "..rrttt.."],
  ], 8);
  g.sprite("diamante", [
    ["..ccccc..", ".cwwcccb.", "cwwccccbb", ".ccccccb.", "..ccccb..", "...ccb...", "....b...."],
    ["..ccccc..", ".ccccwwb.", "ccccwwcbb", ".cccccwb.", "..ccccb..", "...ccb...", "....b...."],
  ], 5);
  g.sprite("cuore", [".mm...mm.", "mwmm.mmmm", "mmmmmmmmm", "mmmmmmmmm", ".mmmmmmm.", "..mmmmm..", "...mmm...", "....m...."]);
  for (let m = 0; m < 5; m++) { carrello(m, 0); carrello(m, 1); }

  // ---- stato ----
  const TERRA = 152, SCALA = [523, 587, 659, 784, 880, 1047, 1175, 1319, 1568, 1760];
  const CALMA = "c3 - g3 - e3 - g3 - a2 - e3 - c3 - e3 - f2 - c3 - a2 - c3 - g2 - d3 - b2 - d3 -";
  const FESTA = "c4 e4 g4 c5 g4 e4 a3 c4 e4 a4 e4 c4 f3 a3 c4 f4 c4 a3 g3 b3 d4 g4 d4 b3";
  let carro, serie = 0, febbre = 0, vento = 0, soffio = 0, prossimoVento = 18;
  const tardi = () => g.clamp((g.time - 75) / 150, 0, 1);   // dopo un minuto e un quarto si continua a salire
  const molti = () => Math.min(5, 1 + Math.floor(serie / 5));

  // ---- cose che cadono ----
  const cade = (tipo, x, vy) => g.add({ sprite: tipo, tag: tipo, x: g.clamp(x, 6, 84), y: -6, vy, giu: 0 });
  function lancia() {
    const v = 44 + 46 * g.diff + 30 * tardi() + g.rnd(0, 12);
    if (febbre > 0) {
      cade("moneta", g.rnd(8, 82), v + 15);
      g.after(0.16, lancia);
      return;
    }
    if (g.time > 3 && g.chance(0.12 + 0.28 * g.diff + 0.25 * tardi())) cade("bomba", g.chance(0.45) ? carro.x + g.rnd(-6, 6) : g.rnd(8, 82), v);
    else cade("moneta", g.rnd(8, 82), v);
    g.after(g.lerp(0.72, 0.32, g.diff) - 0.12 * tardi(), lancia);
  }
  // il diamante vale tanto, ma scende in mezzo a due bombe
  function diamante() {
    if (febbre <= 0) {
      const x = g.rnd(24, 66), v = 52 + 30 * g.diff;
      cade("diamante", x, v); cade("bomba", x - 17, v); cade("bomba", x + 17, v);
      g.tone(1568, 0.25, "triangle", 2093);
    }
    if (g.lives < 3 && g.chance(0.6)) g.after(4, () => cade("cuore", g.rnd(10, 80), 48));
    g.after(g.rnd(9, 13), diamante);
  }
  function presa(c, punti, colore) {
    serie++;
    g.remove(c);
    g.score(punti * molti());
    g.tone(SCALA[(serie - 1) % SCALA.length], 0.12, "square");
    g.burst(c.x, c.y, colore, 8);
    if (serie % 25 === 0) {
      febbre = 5 - 2 * tardi(); soffio = 0;
      for (const b of g.all("bomba")) { g.burst(b.x, b.y, "y", 10); g.remove(b); }
      g.sfx("power"); g.flash("o"); g.buzz(40); g.music(FESTA, { bpm: 200, wave: "square" });
    } else if (serie % 5 === 0 && serie <= 20) { g.sfx("power"); g.pop("VALE X" + molti(), carro.x, carro.y - 14, "w"); } else g.pop("+" + punti * molti(), c.x, c.y - 9, colore);
  }

  return {
    start() {
      g.bg(() => {
        for (let i = 0; i < 46; i++) g.px(g.rndi(0, 89), g.rndi(0, 112), g.pick(["n", "n", "d", "b"]));
        g.circle(17, 62, 9, "s"); g.circle(14, 60, 8, "k");
        for (let x = 0; x < 90;) {
          const w = g.rndi(8, 14), h = g.rndi(12, 34);
          g.rect(x, TERRA + 4 - h, w - 1, h, "n");
          for (let y = TERRA + 7 - h; y < TERRA - 1; y += 4) for (let i = 2; i < w - 3; i += 3) if (g.chance(0.3)) g.rect(x + i, y, 1, 2, g.chance(0.7) ? "t" : "o");
          x += w;
        }
        g.rect(0, TERRA + 4, 90, 1, "s"); g.rect(0, TERRA + 5, 90, 1, "d");
        for (let x = 1; x < 90; x += 6) g.rect(x, TERRA + 6, 3, 2, "t");
      });
      carro = g.add({ sprite: "carro00", tag: "player", x: 45, y: TERRA - 3, z: 2, edge: "stop" });
      g.onHit("player", "moneta", (p, c) => { presa(c, 10, "y"); g.buzz(6); });
      g.onHit("player", "diamante", (p, c) => { g.sfx("coin"); g.buzz(25); presa(c, 50, "c"); });
      g.onHit("player", "cuore", (p, c) => { g.remove(c); g.lives++; g.sfx("power"); g.burst(c.x, c.y, "m", 20); g.pop("VITA", c.x, c.y - 9, "m"); });
      g.onHit("player", "bomba", (p, b) => {
        g.remove(b); g.burst(b.x, b.y, "r", 24); g.burst(b.x, b.y, "o", 16);
        if (serie > 4) g.burst(carro.x, carro.y - 6, "y", 30);
        serie = 0; g.sfx("boom"); g.shake(4); g.buzz(60);
        if (g.lives > 1) g.flash("r");
        g.loseLife();
      });
      g.music(CALMA, { bpm: 104, wave: "triangle" });
      g.after(0.3, () => cade("moneta", 45, 60));
      g.after(1, lancia); g.after(8, diamante);
    },

    update(dt) {
      if (g.touch.down) carro.x = g.clamp(g.lerp(carro.x, g.touch.x, 0.35), 7, 83);
      carro.sprite = "carro" + (molti() - 1) + (Math.floor(carro.x / 2) & 1);
      if (febbre > 0) {
        febbre -= dt;
        if (g.chance(0.3)) g.burst(carro.x + g.rnd(-6, 6), carro.y - 6, "y", 1);
        if (febbre <= 0) g.music(CALMA, { bpm: 104, wave: "triangle" });
      }
      // vento: si annuncia, poi piega tutto da un lato
      if (g.time > prossimoVento && febbre <= 0) {
        prossimoVento = g.time + 20; soffio = 6; vento = g.pick([-1, 1]);
        g.tone(300, 0.9, "noise", 1200);
      }
      soffio = Math.max(0, soffio - dt);
      const spinta = soffio > 0 && soffio < 5 ? vento * (14 + 12 * g.diff) : 0;
      for (const tipo of ["moneta", "bomba", "diamante", "cuore"]) for (const e of g.all(tipo)) {
        if (!e.giu) e.vx = g.lerp(e.vx, spinta, 0.05);
        if (e.x < 5 || e.x > 85) e.x = g.clamp(e.x, 5, 85);
        if (e.y < TERRA || e.vy < 0) continue;
        if (tipo === "bomba") { g.remove(e); g.burst(e.x, TERRA, "o", 12); g.burst(e.x, TERRA, "r", 8); g.tone(160, 0.15, "noise", 60); }
        else if (e.giu) { g.remove(e); g.burst(e.x, TERRA, "o", 3); }
        else { e.giu = 1; e.y = TERRA; e.vy = -62; e.ay = 150; e.vx = g.rnd(-14, 14); g.tone(1800, 0.03, "triangle"); }   // un rimbalzo: seconda occasione
      }
    },

    draw() {
      if (soffio > 0) for (let i = 0; i < 12; i++) {
        const x = ((i * 37 + vento * g.time * (60 + i * 7)) % 110 + 110) % 110 - 10, y = 14 + i * 11;
        g.line(x, y, x + 5 + i % 3 * 2, y, i % 3 ? "n" : "b");
      }
      if (soffio > 4.6) g.text(vento > 0 ? "VENTO >>" : "<< VENTO", 45, 40, "c", 1);
      if (febbre > 0) {
        for (let i = 0; i < 20; i++) { const y = (i * 53 + g.time * 130) % 170 - 8; g.rect(i * 29 % 90, y, 1, 5, i % 4 ? "t" : "o"); }
        g.text("FEBBRE", 45, 34, g.time * 8 % 2 < 1 ? "y" : "w", 2); g.text("D'ORO!", 45, 51, "o", 2);
      }
      const m = molti();
      if (m > 1) { g.text("X" + m, 82, 7, m === 5 ? "y" : "w", 1); }
      for (let i = 0; i < 5; i++) g.rect(75 + i * 3, 13, 2, 2, i < serie % 5 || febbre > 0 ? "y" : "d");
    },
  };
});
