// SERPENTE: scorri il dito per girare, mangia, allungati. Dai bordi si rientra dall'altra parte.
GOLD.game(scheda(["swipe"]), (g) => {
  figure(g);
  const L = 9, COL = 10, RIG = 17, Y0 = 3.5;
  const COLORE_A = TINTE.bordo, COLORE_B = TINTE.evidenza === TINTE.bordo ? "o" : TINTE.evidenza;
  const VERSI = { left: [-1, 0], right: [1, 0], up: [0, -1], down: [0, 1] };
  let io, gemello, R, celle = [], anelli = [], coda = [], verso = [0, -1], t = 0, cresce = 0, lungo = 0, arrivo = 1.6, soffio = 3, pasto = 0;

  const cx = (c) => c * L + L / 2, cy = (r) => Y0 + r * L + L / 2;
  /** La casella dopo, girando attorno allo schermo. */
  function avanti(da, [dx, dy]) {
    let c = da.c + dx, r = da.r + dy;
    if (c < 0 || c >= COL) c = (c + COL) % COL;
    if (r < 0 || r >= RIG) r = (r + RIG) % RIG;
    return { c, r, dx, dy };
  }
  const occupata = (c, r) => celle.some((q) => q.c === c && q.r === r) || ["buono", "cattivo"].some((tag) => g.all(tag).some((e) => Math.abs(e.x - cx(c)) < L - 1 && Math.abs(e.y - cy(r)) < L - 1));
  function libera(lontano) {
    for (let k = 0; k < 40; k++) {
      const c = g.rndi(0, COL - 1), r = g.rndi(1, RIG - 1);
      if (!occupata(c, r) && Math.abs(c - celle[0].c) + Math.abs(r - celle[0].r) >= lontano) return { c, r };
    }
    return null;
  }
  function cibo(q = libera(2)) {
    const grande = COSI("gigante");
    if (q) g.add({ sprite: grande ? "buono2" : "buono", tag: "buono", x: cx(q.c), y: cy(q.r), w: grande ? 13 : 5, h: grande ? 13 : 5, edge: "none", z: 1 });
  }
  /** Un pericolo nuovo lampeggia per un secondo prima di far male. */
  function pericolo(q) {
    if (!q || g.count("cattivo") > 60) return;
    const corre = COSI("rimbalzo") ? 15 * RAPIDO : 0;
    g.add({ sprite: "cattivo", tag: "cattivo", x: cx(q.c), y: cy(q.r), w: 5, h: 5, vx: corre * g.pick([-1, 1]), vy: corre * g.pick([-1, 1]), corre: true, edge: corre ? "bounce" : "none", ttl: g.rnd(14, 22) + 14 * sforzo(g), pronto: g.time + 1, z: 1 });
  }
  function davanti() {   // sulla strada di chi non gira mai
    let q = celle[0];
    for (let k = 0; k < 6; k++) q = avanti(q, verso);
    return occupata(q.c, q.r) ? null : q;
  }
  const passiAlSecondo = () => (3.6 + 2.6 * sforzo(g)) * RAPIDO;
  function morso(quanto) {   // colpito: il serpente si accorcia
    R.colpito(io.x, io.y);
    if (celle.length > quanto) celle.length = Math.max(3, quanto);
    cresce = 0;
  }
  function passo() {
    while (coda.length) {
      const v = coda.shift();
      if (v[0] !== -verso[0] || v[1] !== -verso[1]) { if (v[0] !== verso[0]) g.sfx("step"); verso = v; break; }
    }
    const q = avanti(celle[0], verso), k = celle.findIndex((x, i) => i > 0 && i < celle.length - 1 && x.c === q.c && x.r === q.r);
    celle.unshift(q);
    lungo += 0.15 * Math.max(0, sforzo(g) - 1);   // dopo il primo minuto si allunga anche da solo: prima o poi lo schermo è pieno, e nessuna partita è eterna
    if (lungo >= 1) { lungo--; cresce++; }
    if (cresce > 0) cresce--; else celle.pop();
    if (k > 0 && g.time >= R.salvo) morso(k);
  }
  return {
    start() {
      scena(g);
      R = regole(g, { buoni: (n) => { for (let i = 0; i < Math.min(6, n); i++) cibo(); }, cattivi: (n) => { for (let i = 0; i < n; i++) pericolo(libera(5)); } });
      for (let i = 0; i < 4; i++) celle.push({ c: 4, r: 11 + i, dx: 0, dy: -1 });
      io = g.add({ sprite: "io", tag: "player", x: cx(4), y: cy(11), w: 5, h: 5, edge: "none", z: 5 });
      if (COSI("specchio")) gemello = g.add({ sprite: "io", tag: "player", x: 90 - cx(4), y: cy(11), w: 5, h: 5, edge: "none", z: 4 });   // un riflesso che mangia anche lui e non si fa male
      cibo({ c: 4, r: 6 });   // il primo boccone è già sulla strada
      for (let i = 0; i < Math.round(FITTO); i++) cibo();
      g.onHit("player", "buono", (chi, e) => {
        g.remove(e); R.preso(e.x, e.y); cresce += e.w > 6 ? 2 : 1; pasto = 1;
        if (g.count("buono") < 1 + Math.round(FITTO)) cibo();
      });
      g.onHit("player", "cattivo", (chi, e) => {
        if (chi === gemello || g.time < e.pronto || g.time < R.salvo) return;
        g.remove(e); morso(Math.ceil(celle.length / 2));
      });
    },
    update(dt) {
      R.passo(dt);
      const ritmo = R.ritmo();
      if (g.swipe && coda.length < 3) coda.push(VERSI[g.swipe]);
      t += passiAlSecondo() * ritmo * dt;
      if (t >= 1) { t -= 1; passo(); }
      arrivo -= dt * ritmo;
      if (arrivo <= 0) {
        const d = sforzo(g), fermo = R.fermo > 3.5;
        if (g.time > 2 && (fermo || g.count("cattivo") < (2 + 9 * d + 14 * Math.max(0, d - 1)) * FITTO)) pericolo(fermo ? davanti() ?? libera(4) : libera(4));
        arrivo = (fermo ? 1.6 : g.lerp(2.6, 1, Math.min(1.3, d))) / FITTO;
      }
      if (COSI("vento") && Math.abs(R.vento) > 0.4 && (soffio -= dt) <= 0) {   // il vento sposta il cibo
        soffio = 1.2;
        for (const e of g.all("buono")) { const c = giro(Math.floor(e.x / L) + Math.sign(R.vento), COL); if (!occupata(c, Math.round((e.y - cy(0)) / L))) g.tween(e, { x: cx(c) }, 0.3); }
      }
      for (const e of g.all("buono")) attira(g, e, io, dt * 0.5);
      pasto = Math.max(0, pasto - dt * 2);
      while (anelli.length > celle.length - 1) g.remove(anelli.pop());
      while (anelli.length < celle.length - 1) anelli.push(g.add({ shape: "ball", tag: "coda", color: anelli.length % 2 ? COLORE_A : COLORE_B, edge: "none" }));
      anelli.forEach((e, i) => {
        const q = celle[i + 1], resto = celle.length - 2 - i;
        e.x = cx(q.c) - (1 - t) * q.dx * L; e.y = cy(q.r) - (1 - t) * q.dy * L;
        e.w = e.h = resto < 1 ? 5 : resto < 3 ? 6 : pasto > 0 && Math.abs(i - (1 - pasto) * celle.length) < 1 ? 11 : 8;   // il boccone scorre lungo il corpo
      });
      io.x = cx(celle[0].c) - (1 - t) * verso[0] * L; io.y = cy(celle[0].r) - (1 - t) * verso[1] * L;
      if (gemello) { gemello.x = 90 - io.x; gemello.y = io.y; }
      for (const e of g.all("cattivo")) e.z = g.time < e.pronto && g.time * 10 % 2 < 1 ? -9 : 1;
    },
    draw() {
      for (const e of g.all("cattivo")) if (g.time < e.pronto) g.ring(e.x, e.y, 4 + (e.pronto - g.time) * 8, "r");
      R.disegna([io], 8);
    },
  };
});
