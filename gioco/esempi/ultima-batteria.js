GOLD.game({ title: "ULTIMA BATTERIA", how: "Guida il drone, spara con A, porta le scintille al centro", controls: ["stick", "a"], lives: 1 }, g => {
  // ---- figure ----
  const DRONE = ["..s.....s..", "...scccs...", "..ccwwwcc..", "..cwbbbwc..", "..cwbbbwc..", "..ccwwwcc..", "...scccs...", "..s.....s.."];
  g.sprite("drone", [["wwwww.wwwww", ...DRONE, "wwwww.wwwww"], [".sws...sws.", ...DRONE, ".sws...sws."]], 20);
  g.sprite("scarabeo", [
    ["r.......r", ".r.rrr.r.", "..rrrrr..", "rrrwrwrrr", "..rrrrr..", "rrrotorrr", "..rotor..", "r..rrr..r", "r.......r"],
    [".r.....r.", ".r.rrr.r.", "r.rrrrr.r", ".rrwrwrr.", "..rrrrr..", "..rotor..", "rrrotorrr", ".r.rrr.r.", "r.......r"],
  ], 8);
  g.sprite("vespa", [
    ["ss...ss", ".ss.ss.", "..ooo..", ".owowo.", "..ooo..", "..ttt..", "...o..."],
    [".......", "..s.s..", ".sooos.", "sowowos", "..ooo..", "..ttt..", "...o..."],
  ], 16);
  g.sprite("corazzato", [
    ["m...........m", ".m..mmmmm..m.", "..mmmmmmmmm..", ".mmwwmmmwwmm.", "mmmwkmmmwkmmm", "..mmmmmmmmm..", "mmmppmpmppmmm", "..mppmpmppm..", "mmmppmpmppmmm", "..mmppmppmm..", ".m.mmmmmmm.m.", "m...mmmmm...m"],
    [".m.........m.", ".m..mmmmm..m.", "m.mmmmmmmmm.m", ".mmwwmmmwwmm.", "..mwkmmmwkm..", "mmmmmmmmmmmmm", "..mppmpmppm..", "mmmppmpmppmmm", "..mppmpmppm..", "m.mmppmppmm.m", ".m.mmmmmmm.m.", ".m..mmmmm..m."],
  ], 6);
  g.sprite("scintilla", [["..l..", ".lwl.", "lwwwl", ".lwl.", "..l.."], [".....", "..l..", ".lwl.", "..l..", "....."]], 6);
  g.sprite("involucro", [".....ssss.....", ".....swws.....", "ssssssssssssss", ...Array(17).fill("s............s"), "ssssssssssssss", "dddddddddddddd"]);
  g.sprite("chip", [["d.d.d.d.d.d", "yyyyyyyyyyy", "y.........y", "y.........y", "y.........y", "y.........y", "y.........y", "y.........y", "y.........y", "yyyyyyyyyyy", "d.d.d.d.d.d"], ["d.d.d.d.d.d", "wwwwwwwwwww", "w.........w", "w.........w", "w.........w", "w.........w", "w.........w", "w.........w", "w.........w", "wwwwwwwwwww", "d.d.d.d.d.d"]], 3);

  // ---- potenziamenti: nome, disegno 7x7, effetto ----
  const forza = { raffica: 0, ventaglio: 0, calamita: 0, motore: 0, scudo: 0 };
  const DONI = {
    RAFFICA: { segno: ["..l....", "..l.l..", "..l.l.l", "..l.l.l", "l.l.l.l", "l.l.l..", "l......"], prendi: () => forza.raffica++ },
    VENTAGLIO: { segno: ["l..l..l", "l..l..l", ".l.l.l.", ".l.l.l.", "..lll..", "..lll..", "...l..."], prendi: () => forza.ventaglio++ },
    CALAMITA: { segno: ["rr...rr", "ww...ww", "rr...rr", "rr...rr", "rrr.rrr", ".rrrrr.", "..rrr.."], prendi: () => forza.calamita++ },
    MOTORE: { segno: ["...w...", "..www..", ".cwwwc.", ".cc.cc.", "..ccc..", "...o...", "..o.o.."], prendi: () => forza.motore++ },
    SCUDO: { segno: ["ccccccc", "cbbwbbc", "cbwwwbc", "cbbwbbc", ".cbbbc.", "..cbc..", "...c..."], prendi: () => { forza.scudo += 3; } },
    CARICA: { segno: ["..yyy..", "..yy...", ".yy....", ".yyyyy.", "...yy..", "..yy...", "..y...."], prendi: () => { carica = Math.min(100, carica + 40); } },
  };

  // ---- stato ----
  const CX = 45, CY = 80;
  let drone, cuore, carica = 100, ondata = 0, daMandare = 0, scelta = 0, ricarica = 0, stordito = 0, botta = 0, coda = [], mira = { x: 0, y: -1 };
  const NEMICI = { scarabeo: { v: 13, vita: 2, danno: 9, punti: 10, c: "r" }, vespa: { v: 27, vita: 1, danno: 6, punti: 15, c: "o" }, corazzato: { v: 8, vita: 9, danno: 22, punti: 60, c: "m" } };

  const tardi = () => g.clamp((ondata - 4) / 10, 0, 1);   // dalla quinta ondata i nemici si fanno più duri

  function mandaOndata() {
    ondata++; scelta = 0; daMandare = 4 + ondata * 2;
    g.tone(196, 0.3, "saw", 392); g.pop("ONDATA " + ondata, 45, 46, "w");
    manda();
  }
  function manda() {
    if (daMandare <= 0) return;
    daMandare--;
    const tipo = ondata >= 3 && daMandare % 7 === 3 ? "corazzato" : ondata >= 2 && g.chance(0.35) ? "vespa" : "scarabeo";
    const lato = g.rndi(0, 3), n = NEMICI[tipo], x = lato === 0 ? -5 : lato === 1 ? 95 : g.rnd(5, 85), y = lato === 2 ? -5 : lato === 3 ? 165 : g.rnd(20, 140);
    g.add({ sprite: tipo, tag: "nemico", tipo, x, y, v: n.v * (1 + 0.5 * g.diff + 0.6 * tardi()), vita: Math.floor(n.vita * (1 + tardi())), edge: "none", z: 1, fase: g.rnd(0, 6) });
    g.after(g.lerp(1.5, 0.6, g.diff) - 0.35 * tardi(), manda);
  }
  function offri() {
    scelta = 9;
    const nomi = Object.keys(DONI), posti = [[17, 38], [73, 38], [45, 132]];
    for (const [x, y] of posti) { const nome = nomi.splice(g.rndi(0, nomi.length - 1), 1)[0]; g.add({ sprite: "chip", tag: "dono", nome, x, y, w: 13, h: 13, z: -1 }); }
    g.sfx("power");
  }
  function esplode(n) {
    const d = NEMICI[n.tipo];
    g.remove(n); g.score(d.punti); g.burst(n.x, n.y, d.c, n.tipo === "corazzato" ? 36 : 14); g.burst(n.x, n.y, "y", 6);
    g.sfx(n.tipo === "corazzato" ? "boom" : "hit"); g.shake(n.tipo === "corazzato" ? 3 : 1); g.buzz(12);
    for (let i = 0; i < (n.tipo === "corazzato" ? 4 : 1); i++) semina(n.x, n.y);
  }
  const semina = (x, y) => g.add({ sprite: "scintilla", tag: "scintilla", x: g.clamp(x, 6, 84), y: g.clamp(y, 6, 154), vx: g.rnd(-18, 18), vy: g.rnd(-18, 18), ttl: 9, edge: "bounce" });
  function spara() {
    const n = g.near(drone, "nemico");
    if (n) { const d = Math.max(1, g.dist(n, drone)); mira = { x: (n.x - drone.x) / d, y: (n.y - drone.y) / d }; }
    const a = Math.atan2(mira.y, mira.x), quanti = 1 + Math.min(2, forza.ventaglio);
    for (let i = 0; i < quanti; i++) {
      const b = a + (i - (quanti - 1) / 2) * 0.22;
      g.add({ shape: "ball", tag: "colpo", w: 3, h: 3, color: "y", x: drone.x + Math.cos(b) * 5, y: drone.y + Math.sin(b) * 5, vx: Math.cos(b) * 135, vy: Math.sin(b) * 135, ttl: 0.75 });
    }
    ricarica = 0.3 * 0.78 ** forza.raffica;
    g.tone(900, 0.07, "square", 300);
  }
  function consegna() {
    const n = coda.length, punti = 5 * n * (n + 1);   // portarne tante insieme vale molto di più, ma se ti colpiscono le perdi
    coda = []; carica = Math.min(100, carica + n * 4);
    g.score(punti); g.pop("+" + punti, CX, CY - 18, "l"); g.burst(CX, CY, "l", 8 + n * 4); g.buzz(20);
    for (let i = 0; i < Math.min(n, 5); i++) g.after(i * 0.06, () => g.tone(523 * 2 ** (i * 4 / 12), 0.12, "square"));
    if (n >= 5) { g.flash("g"); g.sfx("power"); }
  }

  return {
    start() {
      g.bg(() => {   // piste di un circuito che portano al centro
        for (let x = 5; x < 90; x += 10) for (let y = 5; y < 160; y += 10) g.px(x, y, "n");
        for (const [x, y] of [[0, 20], [0, 60], [0, 110], [0, 150], [89, 10], [89, 50], [89, 95], [89, 140], [30, 0], [62, 0], [25, 159], [66, 159]]) {
          const k = 0.55, a = Math.round(g.lerp(x, CX, k)), b = Math.round(g.lerp(y, CY, k));
          if (x === 0 || x === 89) { g.line(x, y, a, y, "n"); g.line(a, y, a, b, "n"); } else { g.line(x, y, x, b, "n"); g.line(x, b, a, b, "n"); }
          g.ring(a, b, 1, "n");
        }
        g.ring(CX, CY, 20, "n"); g.ring(CX, CY, 21, "n");
      });
      cuore = g.add({ sprite: "involucro", tag: "batteria", x: CX, y: CY, z: 0 });
      drone = g.add({ sprite: "drone", tag: "player", x: CX, y: CY + 32, z: 3, edge: "stop" });
      g.onHit("colpo", "nemico", (c, n) => {
        g.remove(c); n.vita--; g.burst(c.x, c.y, "y", 3);
        if (n.vita <= 0) esplode(n); else { n.x += c.vx * 0.012; n.y += c.vy * 0.012; g.sfx("click"); }
      });
      g.onHit("nemico", "batteria", n => {
        g.remove(n); g.burst(n.x, n.y, "r", 20);
        if (forza.scudo > 0) { forza.scudo--; g.pop("SCUDO", CX, CY - 18, "c"); g.sfx("click"); g.burst(CX, CY, "c", 20); return; }
        carica -= NEMICI[n.tipo].danno; botta = 0.4;
        g.pop("-" + NEMICI[n.tipo].danno, CX, CY - 18, "r"); g.sfx("boom"); g.shake(4); g.buzz(50);
        if (carica > 0) g.flash("r");
      });
      g.onHit("player", "scintilla", (p, s) => { if (coda.length >= 12 || stordito > 0) return; g.remove(s); coda.push({ x: s.x, y: s.y }); g.tone(700 + coda.length * 70, 0.08, "triangle"); g.burst(s.x, s.y, "l", 4); g.buzz(6); });
      g.onHit("player", "batteria", () => { if (coda.length) consegna(); });
      g.onHit("player", "nemico", (p, n) => {
        if (stordito > 0) return;
        stordito = 1.3; esplode(n); g.sfx("lose"); g.shake(3); g.buzz(40);
        if (coda.length) g.pop("PERSE!", p.x, p.y - 9, "r");
        for (const s of coda) semina(s.x, s.y);
        coda = [];
      });
      g.onHit("player", "dono", (p, d) => {
        const dono = DONI[d.nome]; dono.prendi();
        g.pop(d.nome, 45, 56, "y"); g.sfx("power"); g.flash("o"); g.burst(d.x, d.y, "y", 24); g.buzz(30);
        for (const e of g.all("dono")) g.remove(e);
        scelta = -1; g.after(1, mandaOndata);
      });
      g.after(1, mandaOndata);
      g.music("a2 - e3 - a2 - g3 - f2 - c3 - e2 - b2 -", { bpm: 120, wave: "triangle" });
    },

    update(dt) {
      const v = (56 + 14 * forza.motore) * (stordito > 0.8 ? 0.2 : g.btn.a ? 0.7 : 1);
      drone.vx = g.lerp(drone.vx, g.stick.x * v, 0.25); drone.vy = g.lerp(drone.vy, g.stick.y * v, 0.25);
      if (Math.abs(g.stick.x) + Math.abs(g.stick.y) > 0.4) { const d = Math.hypot(g.stick.x, g.stick.y); mira = { x: g.stick.x / d, y: g.stick.y / d }; }
      ricarica -= dt; stordito = Math.max(0, stordito - dt); botta = Math.max(0, botta - dt);
      if (g.btn.a && ricarica <= 0 && stordito < 0.8) spara();
      for (const n of g.all("nemico")) {
        g.toward(n, cuore, n.v * (n.tipo === "vespa" ? 1 + 0.5 * Math.sin(g.time * 5 + n.fase) : 1));
        if (n.tipo === "vespa") { const k = Math.cos(g.time * 4 + n.fase) * 0.9, a = n.vx; n.vx -= n.vy * k; n.vy += a * k; }
      }
      const raggio = 14 + 14 * forza.calamita;
      for (const s of g.all("scintilla")) { s.vx *= 0.97; s.vy *= 0.97; if (stordito <= 0 && coda.length < 12 && g.dist(s, drone) < raggio) g.toward(s, drone, 75); }
      let prima = drone;
      for (const s of coda) { const d = g.dist(s, prima), k = d > 5 ? 1 - 5 / d : 0; s.x += (prima.x - s.x) * k * 0.5; s.y += (prima.y - s.y) * k * 0.5; prima = s; }
      // tra un'ondata e l'altra la batteria riposa
      if (scelta > 0) {
        scelta -= dt;
        if (scelta <= 0) { for (const e of g.all("dono")) g.remove(e); mandaOndata(); }
      } else {
        carica -= (0.9 + 1.1 * g.diff) * dt;
        if (ondata > 0 && daMandare <= 0 && g.count("nemico") === 0 && g.count("dono") === 0 && scelta === 0) { scelta = -1; g.after(1.2, offri); g.score(50); g.pop("ONDATA FINITA +50", 45, 46, "g"); g.sfx("win"); }
      }
      if (carica <= 0) { g.burst(CX, CY, "r", 60); g.burst(CX, CY, "o", 60); g.shake(5); g.lose(); }
    },

    draw() {
      // la batteria: colore e altezza dicono quanta carica resta
      const pieno = Math.max(0, Math.round(17 * carica / 100)), c = carica > 55 ? "g" : carica > 25 ? "y" : "r", batte = carica < 25 && g.time * 6 % 2 < 1;
      g.rect(CX - 6, CY - 8, 12, 17, botta > 0 ? "r" : "k");
      if (botta <= 0 && !batte) for (let i = 0; i < pieno; i++) g.rect(CX - 5, CY + 8 - i, 10, 1, i === pieno - 1 ? "w" : i % 4 === 3 ? "k" : c);
      g.text(String(Math.max(0, Math.ceil(carica))), CX, CY + 15, c, 0);
      if (forza.scudo > 0) for (let i = 0; i < forza.scudo && i < 3; i++) g.ring(CX, CY, 17 + i * 2, g.time * 6 % 3 < 1 ? "w" : "c");
      for (const s of coda) { g.circle(s.x, s.y, 1, "l"); g.px(s.x, s.y, "w"); }
      for (const s of g.all("scintilla")) if (s.ttl < 2.5 && g.time * 10 % 2 < 1) g.circle(s.x, s.y, 2, "k");
      if (coda.length > 1) { const p = 5 * coda.length * (coda.length + 1); g.text("+" + p, g.clamp(drone.x, 10, 80), Math.max(4, drone.y - 9), coda.length >= 5 ? "y" : "l", 0); }
      if (stordito <= 0) g.rect(drone.x + mira.x * 6 - 1, drone.y + mira.y * 6 - 1, 2, 2, "y");
      else for (let i = 0; i < 3; i++) g.px(drone.x + Math.cos(g.time * 9 + i * 2.1) * 7, drone.y - 6 + Math.sin(g.time * 9 + i * 2.1) * 2, "y");
      for (const d of g.all("dono")) {
        DONI[d.nome].segno.forEach((r, j) => { for (let i = 0; i < 7; i++) if (r[i] !== ".") g.px(d.x - 4 + i, d.y - 4 + j, r[i]); });
        g.text(d.nome, g.clamp(d.x, 19, 71), d.y + 11, "w", 0);
      }
      if (g.count("dono")) { g.text("PRENDINE UNO", 45, 14, g.time * 3 % 2 < 1.4 ? "y" : "o", 1); g.rect(45 - scelta * 4, 21, scelta * 8, 1, "y"); }
    },
  };
});
