// L'accensione di GOLD su iPhone: due serpenti girano attorno al nucleo e lo caricano, poi ci si tuffano, esplode, e dall'esplosione nasce il nome.
// Il nucleo è quello delle schermate: qui si dice solo dove sta e quanto è acceso. Un tocco la salta.

import { LUNGO, creaPelle, stendi } from './scena/serpente.js';

const CARICA = 1650, TUFFO = 560, SCOPPIO = 480, NOME = 1500; // millisecondi
const ASPETTA = 1500; // le immagini del nucleo: di più non si aspetta, si parte senza
const MAI_PARTITA = 8000; // la prima volta la pagina può arrivare piano
const ORO = '#f5d36b';
const COLORI = ['#ff2d3f', '#ff8a1f', '#ffcf33', '#39ff14', '#22e6ff', '#2f7bff', '#a24bff', '#ff4fc3', '#f4f7ff'];
const dolce = (x) => { const k = Math.min(1, Math.max(0, x)); return k * k * (3 - 2 * k); };
const fuori = (x) => 1 - (1 - Math.min(1, Math.max(0, x))) ** 3;

/** I LED accesi di una parola in caratteri 5×7: [colonna, riga, lettera]. */
const parola = (caratteri, testo) => [...testo].flatMap((segno, n) => (caratteri[segno] ?? []).flatMap((linea, r) => [...linea].flatMap((acceso, c) => (acceso === '1' ? [[n * 6 + c, r, n]] : []))));

/** Un LED acceso, con la sua luce che sfuma: si disegna una volta per colore. */
function luciola(colore) {
  const tela = Object.assign(document.createElement('canvas'), { width: 96, height: 96 }), penna = tela.getContext('2d');
  const tondo = (raggio, da, x, tinte) => {
    const g = penna.createRadialGradient(x, x, da, 48, 48, raggio);
    tinte.forEach(([dove, tinta]) => g.addColorStop(dove, tinta));
    penna.fillStyle = g;
    penna.beginPath(); penna.arc(48, 48, raggio, 0, 7); penna.fill();
  };
  tondo(48, 12, 48, [[0, `${colore}66`], [1, `${colore}00`]]);
  tondo(20, 0, 44, [[0, '#ffffff'], [0.45, colore], [1, colore]]);
  return tela;
}

/** La strada di un serpente: gira attorno al nucleo e, da `tuffo` in poi, ci cade dentro a spirale. */
const orbita = (cx, cy, raggio, da, tuffo) => (s) => {
  const cade = tuffo === null ? 0 : dolce((s - tuffo) / 520);
  const r = (raggio + 6 * Math.sin(s / 16)) * (1 - cade), a = da + s / raggio + cade * 2.4;
  return { x: cx + Math.cos(a) * r, y: cy + Math.sin(a) * r };
};

async function parti() {
  document.body.classList.add('accende');
  const velo = Object.assign(document.createElement('div'), { className: 'accensione' }), tela = document.createElement('canvas');
  velo.append(tela);
  document.body.append(velo);
  let finita = false, inizio = 0, corsa = 0, prima = 0, tuffo = null, scritte = null, scade = 0;
  const nata = performance.now(), luci = new Map(COLORI.concat(ORO, '#fff3c4').map((c) => [c, luciola(c)])), pelli = ['oro', 'verde'].map((t) => creaPelle(t));

  const chiudi = () => {
    if (finita) return;
    finita = true;
    delete globalThis.GOLD_REGIA; // da qui il nucleo va da solo al suo posto
    document.body.classList.remove('accende');
    clearTimeout(scade);
    removeEventListener('keydown', chiudi, true);
    velo.classList.add('via');
    setTimeout(() => {
      velo.remove();
      for (const t of [tela, ...pelli.map((p) => p.tela), ...luci.values()]) t.width = 0; // la memoria serve all'AI
    }, 420);
  };
  velo.addEventListener('click', chiudi);
  addEventListener('keydown', chiudi, { once: true, capture: true });
  const entro = (ms) => { clearTimeout(scade); scade = setTimeout(chiudi, ms); }; // la pagina torna anche se i fotogrammi non arrivano
  entro(MAI_PARTITA);

  const penna = tela.getContext('2d'), punti = Math.min(devicePixelRatio, 2);
  const led = (x, y, raggio, colore, luce) => {
    penna.globalAlpha = luce;
    penna.drawImage(luci.get(colore), x - raggio * 2.4, y - raggio * 2.4, raggio * 4.8, raggio * 4.8);
  };

  /** Ogni LED del nome parte dal centro dell'esplosione e vola al suo posto. */
  function scrivi(ms, w, h) {
    if (!scritte) return;
    const passo = Math.min(w / 29, h / 20), sinistra = w / 2 - 11 * passo, alto = h / 2 - 6 * passo, p = passo * 0.42;
    scritte.nome.forEach(([c, r], i) => {
      const k = fuori((ms - (i % 13) * 14) / 520);
      if (k <= 0) return;
      const curva = (1 - k) * Math.sin(i * 2.4) * w * 0.4;
      led(w / 2 + (sinistra + c * passo - w / 2) * k + curva, h / 2 + (alto + r * passo - h / 2) * k + curva * 0.5, passo * 0.38, k > 0.97 ? ORO : '#fff3c4', Math.min(1, k * 2));
    });
    scritte.ciao.forEach(([c, r, n]) => {
      const k = dolce((ms - 480 - n * 55) / 160);
      if (k > 0) led(w / 2 - 26 * p + c * p, alto + 9 * passo + r * p + (1 - k) * 14, p * 0.38, COLORI[n], k);
    });
  }

  function lampo(quanto, w, h) {
    if (quanto <= 0) return;
    const g = penna.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, Math.max(w, h) * 0.6);
    g.addColorStop(0, `rgba(255,244,205,${0.75 * quanto})`);
    g.addColorStop(0.35, `rgba(245,211,107,${0.22 * quanto})`);
    g.addColorStop(1, 'rgba(245,211,107,0)');
    penna.globalAlpha = 1;
    penna.fillStyle = g;
    penna.fillRect(0, 0, w, h);
  }

  function serpenti(ora, cx, cy, raggio) {
    const spento = tuffo === null ? Infinity : tuffo + 480;
    pelli.forEach((pelle, i) => stendi(penna, pelle, orbita(cx, cy, raggio, i * Math.PI - 1.2, tuffo), corsa, { ora: ora + i * 600, scala: (raggio * 2.7) / LUNGO,
      luce: (s) => (s < 0 || s > spento ? 0 : Math.min(1, s / 60)) }));
  }

  /** Chiamata dalla scena a ogni fotogramma: → dove sta il nucleo e quanto è acceso, null finché non si comincia. */
  globalThis.GOLD_REGIA = ({ ora, pronto }) => {
    if (!inizio && !((pronto && scritte) || ora - nata > ASPETTA)) return null;
    if (!inizio) { inizio = ora; entro(CARICA + TUFFO + SCOPPIO + NOME + 1500); }
    prima ||= ora;
    const t = ora - inizio, w = innerWidth, h = innerHeight, cx = w / 2, cy = h / 2, raggio = Math.min(w, h, 620) * 0.36, v = t - CARICA;
    if (v >= 0) tuffo ??= corsa;
    corsa += Math.min(0.1, (ora - prima) / 1000) * (v >= 0 ? 1500 : 220 + 380 * dolce(t / CARICA));
    prima = ora;
    const [largo, alto] = [Math.round(w * punti), Math.round(h * punti)];
    if (tela.width !== largo || tela.height !== alto) Object.assign(tela, { width: largo, height: alto });
    penna.setTransform(punti, 0, 0, punti, 0, 0);
    penna.globalAlpha = 1;
    penna.clearRect(0, 0, w, h);
    if (v < TUFFO) {
      serpenti(ora, cx, cy, raggio);
      const c = dolce(t / CARICA), stringe = dolce(v / TUFFO);
      return { x: cx, y: cy, r: raggio * (0.5 + 1.1 * c - 0.75 * stringe), vita: 1.15 * c + 0.5 * stringe, forza: c * (0.7 + 0.5 * stringe), luce: Math.min(1, 0.45 + t / 700) /* da qui parte anche l'immagine d'avvio di iOS */, onda: v < 0 ? ((t / 1100) % 1.6) * 0.8 : 0 };
    }
    const s = v - TUFFO;
    if (s > SCOPPIO + NOME) { chiudi(); return null; }
    lampo(1 - s / 300, w, h);
    scrivi(s - 180, w, h);
    const k = fuori(s / SCOPPIO), cala = dolce((s - 350) / 900);
    return { x: cx, y: cy, r: raggio * 0.85 + Math.hypot(w, h) * 0.62 * k, vita: 2 - 0.9 * cala, forza: 1 - 0.8 * cala, luce: 1 - 0.68 * cala, onda: 0.02 + s / 700 };
  };

  const caratteri = await (await fetch('comune/caratteri5x7.json')).json();
  scritte = { nome: parola(caratteri, 'GOLD'), ciao: parola(caratteri, 'BENVENUTO') };
}

if (!sessionStorage.getItem('gold.acceso') && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
  sessionStorage.setItem('gold.acceso', '1');
  parti().catch((errore) => {
    console.error(errore);
    delete globalThis.GOLD_REGIA;
    document.body.classList.remove('accende');
    document.querySelector('.accensione')?.remove();
  });
}
