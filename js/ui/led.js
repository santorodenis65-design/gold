// La matrice di LED: stesse misure, stessi colori e stessa luce dell'accensione (avvio/led.py),
// così l'ultimo fotogramma dell'avvio e la prima schermata di GOLD sono lo stesso disegno.

export const COLONNE = 39;
const LIVELLI = 24;
const PASSO_ACCENSIONE = 36; // pixel tra un LED e l'altro sullo schermo dell'S23 Ultra
const SFUMA_IN = 0.22; // secondi che un LED impiega a spegnersi

export const TINTE = Object.freeze({
  verde: [57, 255, 20],
  oro: [245, 211, 107],
  bianco: [255, 255, 255],
  rosso: [255, 72, 84],
  spento: [46, 74, 46],
});

/**
 * Quali LED sono accesi e quanto. Ogni scena riscrive le mete; `avanza` porta la luce verso la meta:
 * si accende subito, si spegne con una breve scia. `dipingi(colonna, riga, tinta, livello)` riceve solo i cambiamenti.
 */
export function creaMatrice(righe, dipingi) {
  const quante = COLONNE * righe;
  const mete = new Float32Array(quante);
  const luci = new Float32Array(quante);
  const tinteMeta = new Array(quante).fill('verde');
  const tinte = new Array(quante).fill('verde');
  const livelli = new Uint8Array(quante);
  const dipinte = new Array(quante).fill('verde');

  const metti = (colonna, riga, tinta, forza) => {
    if (!(colonna >= 0 && colonna < COLONNE && riga >= 0 && riga < righe) || !(forza > 0)) return;
    const i = riga * COLONNE + colonna;
    if (forza < mete[i]) return; // vince la luce più forte
    mete[i] = Math.min(1, forza);
    tinteMeta[i] = tinta;
  };

  const passa = (i, secondi) => {
    if (mete[i] >= luci[i]) {
      luci[i] = mete[i];
      tinte[i] = tinteMeta[i];
    } else {
      luci[i] = Math.max(mete[i], luci[i] - secondi / SFUMA_IN);
      if (luci[i] === mete[i] && mete[i] > 0) tinte[i] = tinteMeta[i];
    }
    const livello = Math.round(luci[i] * (LIVELLI - 1));
    if (livello !== livelli[i] || (livello > 0 && tinte[i] !== dipinte[i])) {
      livelli[i] = livello;
      dipinte[i] = tinte[i];
      dipingi(i % COLONNE, Math.floor(i / COLONNE), tinte[i], livello);
    }
    return luci[i] !== mete[i];
  };

  return Object.freeze({
    righe,
    pulisci: () => mete.fill(0),
    metti,
    /** Rende true finché qualche LED sta ancora cambiando. */
    avanza(secondi) {
      let vivo = false;
      for (let i = 0; i < quante; i++) vivo = passa(i, secondi) || vivo;
      return vivo;
    },
    /** Dopo un cambio di misura della tela va ridipinto tutto. */
    dimentica: () => livelli.fill(0),
    luce: (colonna, riga) => ({ tinta: tinte[riga * COLONNE + colonna], forza: luci[riga * COLONNE + colonna] }),
  });
}

/** Luminosità di un LED in base alla distanza dal suo centro, in pixel dell'accensione. */
function profilo(d) {
  if (d <= 5.5) return 1;
  if (d <= 12.5) return 1 - (0.34 * (d - 5.5)) / 7;
  if (d <= 14) return 0.66 - (0.4 * (d - 12.5)) / 1.5;
  if (d <= 18) return 0.26 * (1 - (d - 14) / 4) ** 1.6;
  return 0;
}

/** Dal nero al colore pieno, poi verso un cuore più chiaro. */
export function colore(tinta, luce) {
  const base = TINTE[tinta];
  if (tinta === 'spento') return base.map((c) => c * luce);
  if (luce <= 0.72) return base.map((c) => c * (luce / 0.72) ** 1.25);
  return base.map((c) => c + (255 - c) * ((luce - 0.72) / 0.28) * 0.72);
}

function tassello(documento, tinta, livello, passo) {
  const tela = documento.createElement('canvas');
  tela.width = passo;
  tela.height = passo;
  const penna = tela.getContext('2d');
  const immagine = penna.createImageData(passo, passo);
  const centro = (passo - 1) / 2;
  const scala = PASSO_ACCENSIONE / passo;
  const forza = livello / (LIVELLI - 1);
  for (let y = 0; y < passo; y++) {
    for (let x = 0; x < passo; x++) {
      const luce = profilo(Math.hypot(x - centro, y - centro) * scala) * forza;
      const [r, g, b] = colore(tinta, luce);
      const piena = Math.max(r, g, b); // il buio attorno alla luce è trasparente: sul nero è identico, e lascia vedere ciò che sta dietro
      if (piena > 0) immagine.data.set([(r * 255) / piena, (g * 255) / piena, (b * 255) / piena, piena], (y * passo + x) * 4);
    }
  }
  penna.putImageData(immagine, 0, 0);
  return tela;
}

/** Disegna i LED su una tela larga quanto lo schermo: 39 LED più mezzo passo di margine per lato. */
export function creaPennello(tela, righe) {
  const penna = tela.getContext('2d');
  const pronti = new Map();
  let passo = 0;

  const misura = (larghezzaPixel) => {
    const nuovo = Math.max(4, Math.round(larghezzaPixel / (COLONNE + 1)));
    if (nuovo === passo) return false;
    passo = nuovo;
    pronti.clear();
    tela.width = passo * (COLONNE + 1);
    tela.height = passo * righe;
    return true;
  };

  const dipingi = (colonna, riga, tinta, livello) => {
    const x = passo / 2 + colonna * passo;
    const y = riga * passo;
    penna.clearRect(x, y, passo, passo);
    if (livello === 0) return;
    const chiave = `${tinta}${livello}`;
    if (!pronti.has(chiave)) pronti.set(chiave, tassello(tela.ownerDocument, tinta, livello, passo));
    penna.drawImage(pronti.get(chiave), x, y);
  };

  return Object.freeze({ misura, dipingi });
}
