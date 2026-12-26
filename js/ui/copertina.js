// La copertina di un gioco: una sua schermata vera, ridotta a 45×80 LED e scritta come testo.

export const LARGA = 45;
export const ALTA = 80;
const COLORI = 'kwsdroyglcbnpmft';
const RGB = { k: '#0a100b', w: '#f4f7ff', s: '#a9b4c2', d: '#474e5c', r: '#ff2d3f', o: '#ff8a1f', y: '#ffcf33', g: '#39ff14', l: '#b6ff3c', c: '#22e6ff', b: '#2f7bff', n: '#14246b', p: '#a24bff', m: '#ff4fc3', f: '#ffc49b', t: '#9a5b2c' };
const CAMPO_LARGO = 90;
const PRIMA_RIGA = 12; // sopra c'è la testata con i punti

/** Da un fotogramma del motore (90×193, un byte per LED) al testo della copertina: ogni 2×2 vince il colore più presente. */
export function riduci(fotogramma) {
  let testo = '';
  for (let r = 0; r < ALTA; r++) {
    for (let c = 0; c < LARGA; c++) {
      const conto = new Map();
      for (const [dr, dc] of [[0, 0], [0, 1], [1, 0], [1, 1]]) {
        const indice = fotogramma[(PRIMA_RIGA + r * 2 + dr) * CAMPO_LARGO + c * 2 + dc] & 15;
        // il nero conta meno: una figura sottile non deve sparire
        conto.set(indice, (conto.get(indice) ?? 0) + (indice === 0 ? 0.6 : 1));
      }
      testo += COLORI[[...conto].reduce((a, b) => (b[1] > a[1] ? b : a))[0]];
    }
  }
  return comprimi(testo);
}

/** Per un gioco senza fotografia: la sua iniziale, grande, a LED. */
export function iniziale(caratteri, titolo) {
  const segno = [...String(titolo).toUpperCase().normalize('NFD')].find((l) => caratteri[l]) ?? '?';
  const campo = new Array(LARGA * ALTA).fill('k');
  const lato = 5; // ogni punto della lettera sono quattro LED per quattro, con uno di stacco
  caratteri[segno].forEach((linea, r) => [...linea].forEach((punto, c) => {
    if (punto !== '1') return;
    for (let y = 0; y < lato - 1; y++) for (let x = 0; x < lato - 1; x++) campo[(22 + r * lato + y) * LARGA + 10 + c * lato + x] = 'g';
  }));
  return comprimi(campo.join(''));
}

/** "kkkkg" → "k4g" */
export const comprimi = (testo) => testo.replace(/([a-z])\1+/g, (tutto, lettera) => lettera + tutto.length);
export const espandi = (testo) => testo.replace(/([a-z])(\d+)/g, (_, lettera, volte) => lettera.repeat(Math.min(LARGA * ALTA, Number(volte))));

export const valida = (testo) => typeof testo === 'string' && testo.length < 8000 && /^(?:[kwsdroyglcbnpmft]\d{0,4})+$/.test(testo) && espandi(testo).length === LARGA * ALTA;

/** Quanto è ricca una schermata: serve a scegliere quella da mostrare. */
export function ricchezza(copertina) {
  const testo = espandi(copertina);
  const conto = new Map();
  for (const l of testo) if (l !== 'k') conto.set(l, (conto.get(l) ?? 0) + 1);
  const quanti = [...conto.values()];
  const accesi = quanti.reduce((a, b) => a + b, 0) / testo.length;
  const piuDiffuso = Math.max(0, ...quanti) / testo.length; // un lampo o uno sfondo che copre tutto
  return quanti.filter((n) => n >= 4).length * 0.1 + Math.min(accesi, 0.4) - Math.max(0, piuDiffuso - 0.4) * 3;
}

/** Disegna la copertina a puntini su una tela di `passo` pixel per LED. */
export function disegnaCopertina(tela, copertina, passo = 9) {
  tela.width = LARGA * passo;
  tela.height = ALTA * passo;
  const penna = tela.getContext('2d', { alpha: false });
  penna.fillStyle = '#000';
  penna.fillRect(0, 0, tela.width, tela.height);
  const testo = valida(copertina) ? espandi(copertina) : 'k'.repeat(LARGA * ALTA);
  // un colore alla volta: cambiare pennello è la parte lenta
  for (const lettera of new Set(testo)) {
    penna.fillStyle = RGB[lettera];
    penna.beginPath();
    for (let i = testo.indexOf(lettera); i >= 0; i = testo.indexOf(lettera, i + 1)) {
      const x = (i % LARGA + 0.5) * passo;
      const y = (Math.floor(i / LARGA) + 0.5) * passo;
      penna.moveTo(x + passo * 0.42, y);
      penna.arc(x, y, passo * 0.42, 0, 2 * Math.PI);
    }
    penna.fill();
  }
}
