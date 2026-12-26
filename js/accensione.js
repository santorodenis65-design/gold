// L'accensione di GOLD su iPhone: due serpenti di LED disegnano la cornice, poi il nome e il benvenuto. Un tocco la salta.
(() => {
  'use strict';
  const RIGHE = 44, COLONNE = 58, DURATA = 3600, CODA = 26;
  const VERDE = '#39ff14', ORO = '#f5d36b', SPENTO = '#0a100a';
  const COLORI = ['#ff2d3f', '#ff8a1f', '#ffcf33', '#39ff14', '#22e6ff', '#2f7bff', '#a24bff', '#ff4fc3', '#f4f7ff'];
  if (sessionStorage.getItem('gold.acceso') || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  sessionStorage.setItem('gold.acceso', '1');

  /** Le celle accese di una parola in caratteri 5×7: [colonna, riga, lettera]. */
  function parola(caratteri, testo, grande) {
    const celle = [];
    [...testo].forEach((segno, n) => (caratteri[segno] ?? []).forEach((linea, r) => [...linea].forEach((acceso, c) => {
      if (acceso !== '1') return;
      for (let i = 0; i < grande * grande; i++) celle.push([(n * 6 + c) * grande + (i % grande), r * grande + Math.floor(i / grande), n]);
    })));
    return { celle, larga: (testo.length * 6 - 1) * grande };
  }

  /** Il giro della cornice, cella per cella, dall'angolo in alto a sinistra. */
  function cornice(x, y, w, h) {
    const giro = [];
    for (let i = 0; i < w; i++) giro.push([x + i, y]);
    for (let i = 1; i < h; i++) giro.push([x + w - 1, y + i]);
    for (let i = w - 2; i >= 0; i--) giro.push([x + i, y + h - 1]);
    for (let i = h - 2; i > 0; i--) giro.push([x, y + i]);
    return giro;
  }

  async function parti() {
    const velo = Object.assign(document.createElement('div'), { className: 'accensione' });
    const tela = document.createElement('canvas');
    velo.append(tela);
    document.body.append(velo);
    const caratteri = await (await fetch('comune/caratteri5x7.json')).json();
    const passo = Math.max(3, Math.floor(Math.min(innerHeight / RIGHE, innerWidth / COLONNE) * devicePixelRatio));
    tela.width = innerWidth * devicePixelRatio;
    tela.height = innerHeight * devicePixelRatio;
    const penna = tela.getContext('2d', { alpha: false });
    const colonne = Math.floor(tela.width / passo), righe = Math.floor(tela.height / passo);
    const margine = [(tela.width - colonne * passo) / 2, (tela.height - righe * passo) / 2];
    const led = (x, y, colore, luce = 1) => {
      if (x < 0 || y < 0 || x >= colonne || y >= righe) return;
      penna.globalAlpha = luce;
      penna.fillStyle = colore;
      penna.beginPath();
      penna.arc(margine[0] + (x + 0.5) * passo, margine[1] + (y + 0.5) * passo, passo * 0.4, 0, 7);
      penna.fill();
    };
    const grande = colonne >= 76 ? 3 : colonne >= 52 ? 2 : 1;
    const nome = parola(caratteri, 'GOLD', grande), ciao = parola(caratteri, 'BENVENUTO', 1);
    const mezzo = (larga) => Math.round((colonne - larga) / 2), alto = Math.round((righe - 7 * grande - 10) / 2);
    const w = Math.min(colonne - 2, Math.max(nome.larga, ciao.larga) + 12), giro = cornice(mezzo(w), alto - 5, w, 7 * grande + 20);
    const inizio = performance.now();
    let finita = false;
    penna.fillStyle = '#000';
    penna.fillRect(0, 0, tela.width, tela.height);
    for (let y = 0; y < righe; y++) for (let x = 0; x < colonne; x++) led(x, y, SPENTO);
    const fondo = document.createElement('canvas'); // i LED spenti si disegnano una volta sola
    fondo.width = tela.width;
    fondo.height = tela.height;
    fondo.getContext('2d').drawImage(tela, 0, 0);

    const chiudi = () => {
      if (finita) return;
      finita = true;
      velo.classList.add('via');
      setTimeout(() => velo.remove(), 320);
    };
    velo.addEventListener('click', chiudi);
    addEventListener('keydown', chiudi, { once: true, capture: true });
    setTimeout(chiudi, DURATA + 1500); // anche se i fotogrammi non arrivano

    const disegna = (ora) => {
      const t = ora - inizio;
      if (finita) return;
      if (t > DURATA) return chiudi();
      requestAnimationFrame(disegna);
      penna.globalAlpha = 1;
      penna.drawImage(fondo, 0, 0);
      const testa = (Math.max(0, t) / 1500) * giro.length;
      [[0, VERDE], [giro.length / 2, ORO]].forEach(([da, colore]) => {
        for (let i = 0; i < CODA; i++) {
          if (testa - i < 0) break;
          const [x, y] = giro[Math.floor(da + testa - i) % giro.length];
          led(x, y, colore, 1 - i / CODA);
        }
      });
      const quante = Math.max(0, (t - 500) / 900) * nome.larga;
      for (const [x, y] of nome.celle) if (x < quante) led(mezzo(nome.larga) + x, alto + y, x > quante - 2 ? '#fff' : ORO);
      for (const [x, y, n] of ciao.celle) if (t > 1500 + n * 90) led(mezzo(ciao.larga) + x, alto + 7 * grande + 4 + y, COLORI[n]);
      return undefined;
    };
    requestAnimationFrame(disegna);
  }
  addEventListener('DOMContentLoaded', () => parti().catch((errore) => {
    console.error(errore);
    document.querySelector('.accensione')?.remove();
  }));
})();
