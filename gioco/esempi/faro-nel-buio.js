GOLD.game({ title: "FARO NEL BUIO", how: "Trascina il dito o inclina. Cerca le pile e l'uscita verde", controls: ["drag", "tilt"], lives: 3, levels: 5 }, g => {
  // ---- figure: il faro cammina, ha gli stivali e una lampada in testa ----
  const TESTA = ["...yy...", "..ywwy..", "..ywwy..", ".rrrrrr.", ".wwwwww.", ".wkwwkw.", ".rrrrrr.", ".wwwwww."];
  g.sprite("faro", [[...TESTA, ".oo..oo."], [...TESTA, "..oo.oo."], [...TESTA, ".oo..oo."], [...TESTA, ".oo.oo.."]], 8);
  g.sprite("occhi", [["rrr..rrr", "rwwrrwwr", "rwkrrwkr", "rrr..rrr"], ["rrr..rrr", "rwwrrwwr", "rkwrrkwr", "rrr..rrr"]], 4);
  g.sprite("pila", [["..ss..", "yyyyyy", "ywyyyo", "ykkyyo", "yykkyo", "ykkyyo", "yyyyyo", "tttttt"], ["..ww..", "wwwwww", "wwyyyy", "ykkyyo", "yykkyo", "ykkyyo", "yyyyyo", "tttttt"]], 3);
  g.sprite("uscita", [["ggggggggg", "g.......g", "g...l...g", "g...ll..g", "g.lllll.g", "g...ll..g", "g...l...g", "g.......g", "ggggggggg"], ["lllllllll", "l.......l", "l....w..l", "l....ww.l", "l..wwwwwl", "l....ww.l", "l....w..l", "l.......l", "lllllllll"]], 3);
  g.sprite("gemma", [["..ccc..", ".cwwcb.", "cwcccbb", ".ccccb.", "..ccb..", "...b..."], ["..ccc..", ".cccwb.", "cccwwbb", ".ccccb.", "..ccb..", "...b..."]], 4);
  g.sprite("dorme", ["dd....dd", "........", "ddd..ddd"]);

  // ---- mappe: P faro, E uscita, p pila, x gemma, o occhi ----
  const CASA = 12;
  const MAPPE = [
    [
      "#########", "#.E.....#", "#.###.#.#", "#...#...#", "#.#.#.#p#", "#.x...#.#",
      "#.###.#.#", "#.#x....#", "#.###.#.#", "#.....#.#", "####x##.#", "#......p#",
      "#.#######", "#P......#", "#########",
    ],
    [
      "###########", "#x..#....E#", "###.#.#x###", "#.........#", "#.####.##.#", "#..o......#",
      "###.###.#.#", "#.....#...#", "#.###p#.###", "#.....#...#", "#x#.###p#.#", "#.#..x....#",
      "#.#######.#", "#...#...#.#", "#.#.#.#.#p#", "#P#...#...#", "###########",
    ],
    [
      "#############", "#E#....x#...#", "#.#.#.###.#.#", "#.#......x#.#", "#.#.####.##.#",
      "#.x....p....#", "###.#.###x#.#", "#x#...#...#.#", "#.#####.###.#", "#...#......p#",
      "###.#.#.#####", "#...........#", "#.###.##.##.#", "#.......o...#", "#.#.#######.#",
      "#...#.p...#.#", "#.###.#.#.#.#", "#P......#...#", "#############",
    ],
    [
      "###############", "#.#p........#E#", "#.###.#.###.#.#", "#.......p...#.#", "#.#.###.###.#.#",
      "#.#...........#", "#.###.###.###.#", "#....o#.#p....#", "###.#.#.#.#####", "#.....#...#p..#",
      "#.###...###.#.#", "#..x#.#..o....#", "#.###.#.#.###.#", "#.........#...#", "#.###.#####.###",
      "#........x#.#x#", "#.#.###p###.#.#", "#...#x..#...#.#", "#.#.#####.###.#", "#P......x.....#",
      "###############",
    ],
    [
      "#################", "#.p.#.......#...#", "###.#.###.#.#.#.#", "#x#.x.#...#E....#", "#.#.#.#.#.#####.#",
      "#...#.#.....#x..#", "#.#.#.#.###.###.#", "#...#....x#...#.#", "###.#######.#.#.#", "#.#...p.....#.p.#",
      "#.#.#.###.#.###.#", "#o....#..o......#", "#.##.##.###.#.#.#", "#...p.......#.p.#", "#.#########.#.#.#",
      "#......p..#...#.#", "#x#.###.#.#.#.#.#", "#.#...#.....#...#", "#...#.#######.#.#", "#.#.........o...#",
      "#.#######.##.##.#", "#...#.....#.....#", "###.#.#.###.#####", "#P....#........x#", "#################",
    ],
  ];
  const MURI = ["b", "p", "c", "b", "p"];

  // ---- stato ----
  const PIENA = 30;
  let faro, uscita, carica = 28, dito = 0, passi = 0, avviso = 0, sonar = 2;
  const raggio = () => g.lerp(13, 36, g.clamp(carica / PIENA, 0, 1)) + (carica < 6 ? Math.sin(g.time * 22) * 1.5 : Math.sin(g.time * 3) * 0.6);

  /** Il dito comanda; l'inclinazione vale solo se il dito non si usa da un po'. */
  function direzione() {
    if (g.touch.down) {
      dito = 4;
      const dx = g.touch.x - faro.x, dy = g.touch.y - faro.y, l = Math.hypot(dx, dy);
      return l < 3 ? [0, 0] : [dx / l * Math.min(1, l / 12), dy / l * Math.min(1, l / 12)];
    }
    const l = Math.hypot(g.tilt.x, g.tilt.y);
    if (dito > 0 || l < 0.18) return [0, 0];
    const k = Math.min(1, l / 0.55) / l;
    return [g.tilt.x * k, g.tilt.y * k];
  }

  // gli occhi dormono, si accendono, poi corrono dritti fino al muro
  const VERSI = [[1, 0], [-1, 0], [0, 1], [0, -1]];
  let campo;
  const libera = (x, y) => { const p = campo.at(x, y); return campo.get(p.c, p.r) !== "#"; };
  function sveglia(o) {
    const vie = VERSI.filter(([a, b]) => libera(o.x + a * CASA, o.y + b * CASA));
    const meta = ([a, b]) => Math.hypot(o.x + a * 24 - faro.x, o.y + b * 24 - faro.y);
    o.verso = g.chance(0.75) ? [...vie].sort((a, b) => meta(a) - meta(b))[0] : g.pick(vie);
    o.stato = "avvisa"; o.t = g.lerp(0.75, 0.45, g.diff); o.sprite = "occhi";
    if (g.dist(o, faro) < 80) g.tone(180, 0.35, "saw", 420);
  }
  function guida(o, dt) {
    o.t -= dt;
    if (o.stato === "dorme") { o.vx = o.vy = 0; if (o.t <= 0 && g.dist(o, faro) < 110) sveglia(o); return; }
    if (o.stato === "avvisa") { if (o.t <= 0) { o.stato = "corre"; o.t = 1.8; const v = g.lerp(44, 68, g.diff); o.vx = o.verso[0] * v; o.vy = o.verso[1] * v; } return; }
    if (o.t <= 0 || (o.vx === 0 && o.vy === 0)) riposa(o, g.lerp(1.8, 0.7, g.diff));
  }
  function riposa(o, t) {
    const p = campo.at(o.x, o.y);
    o.x = campo.x(p.c); o.y = campo.y(p.r); o.vx = o.vy = 0; o.stato = "dorme"; o.sprite = "dorme"; o.t = t;
  }
  function perde(scritta) {
    g.pop(scritta, faro.x, faro.y - 10, "r"); g.sfx("boom"); g.shake(4);
    if (g.lives > 1) g.flash("r");
    g.buzz(60); g.burst(faro.x, faro.y, "y", 24);
    g.loseLife();
  }

  return {
    start(level) {
      const nasce = (tag, z, altro) => (x, y) => g.add({ sprite: tag, tag, x, y, z, edge: "none", ...altro });
      g.map(MAPPE[level - 1], CASA, {
        "#": MURI[level - 1], P: (x, y) => { faro = g.add({ sprite: "faro", tag: "player", x, y, z: 4, body: true, edge: "stop" }); },
        E: (x, y) => { uscita = nasce("uscita", 1)(x, y); }, p: nasce("pila", 1), x: nasce("gemma", 1),
        o: (x, y) => g.add({ sprite: "dorme", tag: "occhi", x, y, z: 3, body: true, edge: "none", stato: "dorme", t: g.rnd(3, 5), casaX: x, casaY: y, verso: [1, 0], w: 8, h: 6 }),
      });
      const righe = MAPPE[level - 1];
      campo = { at: (x, y) => ({ c: Math.floor(x / CASA), r: Math.floor(y / CASA) }), get: (c, r) => righe[r]?.[c] ?? "#", x: c => (c + 0.5) * CASA, y: r => (r + 0.5) * CASA };
      g.bg(() => {   // pavimento di lastre
        for (let r = 0; r < righe.length; r++) for (let c = 0; c < righe[0].length; c++) if (righe[r][c] !== "#") {
          const x = c * CASA, y = r * CASA;
          for (const [a, b] of [[1, 1], [10, 1], [1, 10], [10, 10]]) g.px(x + a, y + b, "d");
          if ((c * 7 + r * 5) % 4 === 0) g.rect(x + 4, y + 5, 3, 1, "n");
          if ((c * 3 + r * 11) % 5 === 0) g.px(x + 7, y + 8, "n");
        }
      });
      g.onHit("player", "pila", (p, e) => { g.remove(e); carica = Math.min(PIENA, carica + 12); g.score(20); g.pop("+20 LUCE", e.x, e.y - 9, "y"); g.sfx("power"); g.burst(e.x, e.y, "y", 18); g.flash("o"); g.buzz(20); });
      g.onHit("player", "gemma", (p, e) => { g.remove(e); g.score(50); g.pop("+50", e.x, e.y - 8, "c"); g.sfx("coin"); g.burst(e.x, e.y, "c", 14); g.buzz(12); });
      g.onHit("player", "uscita", (p, e) => {
        const premio = 100 + Math.ceil(carica) * 5;   // chi arriva con tanta luce guadagna di più
        g.score(premio); g.pop("+" + premio, e.x, e.y - 10, "g"); g.burst(e.x, e.y, "g", 40); g.buzz(40);
        if (g.level === 5) g.win(); else g.nextLevel();
      });
      g.follow(faro);
      g.music("a2 - - e3 - - c3 - - b2 - - f2 - - c3 - - e2 - - g#2 - -", { bpm: 96, wave: "triangle" });
    },

    update(dt) {
      dito = Math.max(0, dito - dt); avviso = Math.max(0, avviso - dt);
      const [dx, dy] = direzione(), v = 46;
      faro.vx = g.lerp(faro.vx, dx * v, 0.4); faro.vy = g.lerp(faro.vy, dy * v, 0.4);
      passi += Math.hypot(faro.vx, faro.vy) * dt;
      if (passi > 14) { passi = 0; g.sfx("step"); }
      for (const o of g.all("occhi")) {
        guida(o, dt);
        if (o.stato !== "dorme" && avviso <= 0 && g.hit(faro, "occhi") === o) { avviso = 1.2; carica = Math.max(4, carica - 4); perde("PRESO!"); g.burst(o.x, o.y, "r", 10); o.x = o.casaX; o.y = o.casaY; riposa(o, 4); }   // dopo un morso torna nella sua tana
      }
      carica -= dt * (0.8 + 0.3 * g.diff);
      if (carica < 6 && carica > 0 && Math.floor(carica * 1.5) !== Math.floor((carica + dt) * 1.5)) g.tone(880, 0.05, "square");
      if (carica <= 0) { carica = 11; perde("BUIO!"); }
      sonar -= dt;
      if (sonar <= 0) { sonar = 3.5; g.tone(660, 0.25, "triangle", 880); }
    },

    draw() {
      const r = raggio(), a = Math.atan2(uscita.y - faro.y, uscita.x - faro.x), d = g.dist(uscita, faro);
      if (d > r) for (const s of [-1, 0, 1]) {   // la freccia verde indica l'uscita
        const px = faro.x + Math.cos(a) * (r - 3), py = faro.y + Math.sin(a) * (r - 3), k = a + s * 0.7, l = s ? 5 : 8;
        g.line(px, py, px - Math.cos(k) * l, py - Math.sin(k) * l, sonar > 2.8 ? "w" : "g");
      }
      for (const o of g.all("occhi")) if (o.stato === "avvisa" && g.time * 14 % 2 < 1) g.ring(o.x, o.y, 6, "o");
      g.light(faro.x, faro.y, r);
      g.light(uscita.x, uscita.y, sonar > 2.6 ? 12 : 9);
      for (const p of g.all("pila")) if (g.dist(p, faro) < 100) g.light(p.x, p.y, 7);
      for (const o of g.all("occhi")) if (o.stato !== "dorme") g.light(o.x, o.y, 8);
      // la pila del faro, sempre visibile accanto a lui
      const l = Math.ceil(10 * carica / PIENA);
      g.rect(faro.x - 5, faro.y + 6, 10, 1, "d"); g.rect(faro.x - 5, faro.y + 6, l, 1, carica < 8 ? "r" : "y");
    },
  };
});
