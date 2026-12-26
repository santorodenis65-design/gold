// Da un emoji a una figura di LED: il telefono lo disegna in grande, qui ogni quadretto diventa un LED del colore più diffuso.
// Una figura è un elenco di righe, un carattere per LED, come nel motore dei giochi; il punto è trasparente.

// Gli emoji hanno colori più spenti dei LED: per ogni lettera, come appare di solito quel colore in un emoji.
const CAMPIONI = `k 000000 1c1c1c 2b2b2b | w ffffff eeeeee f5f5f5 e0e8ee | s b0bec5 9e9e9e bdbdbd 90a4ae 82aec0 | d 424242 546e7a 616161 37474f 5e6a70
  r f44336 e53935 c62828 d32f2f b71c1c dd2c00 | o ff9800 f57c00 ef6c00 ff7043 ed6c30 e67225 | y ffca28 fdd835 ffeb3b fcc21b ffd54f f9a825
  g 4caf50 388e3c 2e7d32 689f38 1b5e20 558b2f 33691e | l 9ccc65 8bc34a c0ca33 aed581 d4e157 cddc39 | c 4dd0e1 81d4fa 80deea 00bcd4 b3e5fc 4fc3f7
  b 2196f3 1976d2 1e88e5 0288d1 1565c0 42a5f5 | n 0d47a1 1a237e 283593 01579b | p 9c27b0 7b1fa2 673ab7 ab47bc 6a1b9a 5e35b1
  m ec407a f06292 e91e63 f48fb1 ff80ab f8bbd0 f8a5b8 | f ffcc80 ffe0b2 ffccbc fcd7b0 ffb74d ffe0bd e8c39e | t 795548 6d4c41 8d6e63 a1887f 5d4037 a56a43 bf8b5e 4e342e 855c52`;
const PESO = { k: 1.7, w: 1.15 };   // occhi e contorni sono sottili: senza un aiuto sparirebbero
const PIENO = 0.42, NERI_MASSIMI = 0.4, BLU_MASSIMI = 0.2, OPACO = 128, VISIBILE = 60, SEGNO = [255, 0, 254];

function lab(r, g, b) {
  const lineare = (v) => { const u = v / 255; return u > 0.04045 ? ((u + 0.055) / 1.055) ** 2.4 : u / 12.92; };
  const curva = (t) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116), [R, G, B] = [r, g, b].map(lineare);
  const x = curva((0.4124 * R + 0.3576 * G + 0.1805 * B) / 0.95047), y = curva(0.2126 * R + 0.7152 * G + 0.0722 * B), z = curva((0.0193 * R + 0.1192 * G + 0.9505 * B) / 1.08883);
  return [116 * y - 16, 500 * (x - y), 200 * (y - z)];
}
const PUNTI = CAMPIONI.split(/\s*[|\n]\s*/).flatMap((voce) => {
  const [lettera, ...colori] = voce.trim().split(' ');
  return colori.map((c) => [lettera, ...lab(...[0, 2, 4].map((i) => parseInt(c.slice(i, i + 2), 16)))]);
});
const gia = new Map();
/** La lettera del motore più vicina a un colore. */
function lettera(r, g, b) {
  const chiave = ((r >> 3) << 10) | ((g >> 3) << 5) | (b >> 3);
  if (!gia.has(chiave)) {
    const [L, A, B] = lab(r, g, b);
    const distanza = ([, l, a, q]) => 0.7 * (L - l) ** 2 + (A - a) ** 2 + (B - q) ** 2;
    gia.set(chiave, PUNTI.reduce((m, p) => (distanza(p) < distanza(m) ? p : m))[0]);
  }
  return gia.get(chiave);
}

/** Il rettangolo che contiene il disegno; null se non c'è o se è fatto col colore di prova: vuol dire che il telefono non ha quell'emoji. */
function riquadro({ data, width, height }) {
  let x0 = width, y0 = height, x1 = -1, y1 = -1, segnati = 0, visti = 0;
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    const i = (y * width + x) * 4;
    if (data[i + 3] <= VISIBILE) continue;
    x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = y; visti++;
    if (SEGNO.every((v, k) => Math.abs(data[i + k] - v) < 12)) segnati++;
  }
  return visti && segnati < visti * 0.2 ? { x: x0, y: y0, w: x1 - x0 + 1, h: y1 - y0 + 1 } : null;
}
/** Il LED di un quadretto: il punto se è quasi vuoto, altrimenti il colore che copre di più. */
function led({ data, width }, x, y, w, h) {
  const conta = new Map(), N = 8;
  let pieni = 0;
  for (let v = 0.5; v < N; v++) for (let u = 0.5; u < N; u++) {
    const i = (Math.floor(y + (v / N) * h) * width + Math.floor(x + (u / N) * w)) * 4;
    if (data[i + 3] < OPACO) continue;
    const c = lettera(data[i], data[i + 1], data[i + 2]);
    pieni++; conta.set(c, (conta.get(c) ?? 0) + (PESO[c] ?? 1));
  }
  return pieni < N * N * PIENO ? '.' : [...conta].reduce((m, c) => (c[1] > m[1] ? c : m))[0];
}
/** Spegne i LED rimasti soli. */
const senzaBriciole = (righe) => righe.map((riga, r) => [...riga].map((c, k) => {
  if (c === '.') return c;
  for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) if ((dr || dc) && (righe[r + dr]?.[k + dc] ?? '.') !== '.') return c;
  return '.';
}).join(''));
/** Sullo schermo nero una figura quasi tutta nera, o blu notte, non si vedrebbe: diventa grigia, o blu. */
function visibile(righe) {
  const accesi = [...righe.join('')].filter((c) => c !== '.'), parte = (l) => accesi.filter((c) => c === l).length / accesi.length;
  const chiare = parte('k') > NERI_MASSIMI ? righe.map((r) => r.replaceAll('d', 's').replaceAll('k', 'd')) : righe;
  return parte('n') > BLU_MASSIMI ? chiare.map((r) => r.replaceAll('n', 'b')) : chiare;
}
/** Da un'immagine { data, width, height } a una figura larga e alta al massimo `lato` LED; null se non c'è niente da disegnare. */
export function figuraDa(immagine, lato) {
  const q = riquadro(immagine);
  if (!q) return null;
  const passo = Math.max(q.w, q.h) / lato, colonne = Math.max(1, Math.round(q.w / passo)), righe = Math.max(1, Math.round(q.h / passo)), w = q.w / colonne, h = q.h / righe;
  const figura = Array.from({ length: righe }, (_, r) => Array.from({ length: colonne }, (__, c) => led(immagine, q.x + c * w, q.y + r * h, w, h)).join(''));
  return visibile(senzaBriciole(figura));
}

// ---- disegnare ----
const LATO_TELA = 220, CARATTERE = 150;
/** Rende disegna(emoji, lato) → righe oppure null. faiTela(lato) → un canvas; senza canvas non disegna niente. */
export function creaDisegno({ faiTela = (l) => new OffscreenCanvas(l, l) } = {}) {
  let penna;
  const fatti = new Map();
  /** Un emoji composto («persona + razzo») che il telefono non conosce esce come due emoji affiancati. */
  const inDue = (emoji, f) => emoji.includes('\u200D') && f[0].length > f.length * 1.6;
  function immagine(emoji) {
    penna ??= faiTela(LATO_TELA).getContext('2d', { willReadFrequently: true });
    penna.clearRect(0, 0, LATO_TELA, LATO_TELA);
    Object.assign(penna, { font: `${CARATTERE}px "Noto Color Emoji", "Segoe UI Emoji", sans-serif`, textAlign: 'center', textBaseline: 'middle', fillStyle: `rgb(${SEGNO.join(' ')})` });
    penna.fillText(emoji, LATO_TELA / 2, LATO_TELA / 2 + 6);
    return penna.getImageData(0, 0, LATO_TELA, LATO_TELA);
  }
  return (emoji, lato) => {
    const chiave = `${lato} ${emoji}`;
    if (!fatti.has(chiave)) {
      let figura = null;
      try { figura = figuraDa(immagine(emoji), lato); if (figura && inDue(emoji, figura)) figura = null; } catch { /* senza canvas o senza caratteri: resta la figura disegnata a mano */ }
      fatti.set(chiave, figura);
    }
    return fatti.get(chiave);
  };
}

// ---- nei giochi ----
const LATI = { giocatore: 12, buono: 10, cattivo: 11 };
const specchia = (figura) => figura.map((r) => [...r].reverse().join(''));
/** La stessa figura accovacciata: manca una riga a metà, e tutto ciò che sta sopra scende di un LED. */
const giu = (figura) => { const m = Math.floor(figura.length / 2); return ['.'.repeat(figura[0].length), ...figura.slice(0, m), ...figura.slice(m + 1)]; };
/**
 * La figura di un ruolo: 'giocatore' | 'buono' | 'cattivo'. Chi gioca e i nemici respirano; ciò che si prende sta fermo.
 * Gli emoji guardano a sinistra: chi gioca si gira, perché corre verso destra. null se non si può disegnare.
 */
export function figuraPer(ruolo, emoji, disegna) {
  const f = disegna?.(emoji, LATI[ruolo]);
  if (!f || f.length < 4 || f[0].length < 4) return null;
  if (ruolo === 'buono') return f;
  const dritta = ruolo === 'giocatore' ? specchia(f) : f;
  return [dritta, dritta, dritta, giu(dritta)];
}
