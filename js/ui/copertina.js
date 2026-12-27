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

const CARATTERE = 'Testo, "Exo 2", sans-serif';
const TINTE = { giocatore: '255 207 51', buono: '34 230 255', cattivo: '255 45 63' };

function alone(penna, x, y, raggio, colore, forza) {
  const g = penna.createRadialGradient(x, y, 0, x, y, raggio);
  g.addColorStop(0, `rgb(${colore} / ${forza})`); g.addColorStop(1, `rgb(${colore} / 0)`);
  penna.fillStyle = g; penna.fillRect(0, 0, 360, 640);
}
function cielo(penna) {
  const g = penna.createLinearGradient(0, 0, 0, 640);
  g.addColorStop(0, '#000'); g.addColorStop(0.6, '#04081c'); g.addColorStop(1, '#12205c');
  penna.fillStyle = g; penna.fillRect(0, 0, 360, 640);
  penna.fillStyle = '#9fc4ff';
  for (let i = 0; i < 34; i++) { penna.globalAlpha = 0.25 + (i % 5) * 0.12; penna.beginPath(); penna.arc((i * 137.5) % 360, (i * 211.7) % 560, 1 + (i % 3) * 0.7, 0, 7); penna.fill(); }
  penna.globalAlpha = 1;
}
const figura = (penna, emoji, x, y, lato, giro = 0) => { penna.save(); penna.translate(x, y); penna.rotate(giro); penna.font = `${lato}px "Noto Color Emoji", "Segoe UI Emoji", sans-serif`; penna.fillStyle = '#fff'; penna.fillText(emoji, 0, 0); penna.restore(); };
const emojiDi = (scelte, ruolo) => { const e = scelte?.[ruolo]?.emoji; return typeof e === 'string' && e.length <= 24 ? e : ''; };

/** Il manifesto di un gioco fatto con i modelli: chi gioca, grande, e attorno ciò che si prende e ciò che si evita. */
function manifesto(penna, scelte) {
  const [io, buono, cattivo] = ['giocatore', 'buono', 'cattivo'].map((r) => emojiDi(scelte, r));
  cielo(penna);
  alone(penna, 180, 420, 260, TINTE.giocatore, 0.3); alone(penna, 90, 150, 130, TINTE.buono, 0.25); alone(penna, 270, 210, 130, TINTE.cattivo, 0.3);
  figura(penna, cattivo, 268, 205, 104, 0.12); figura(penna, buono, 92, 150, 92, -0.15); figura(penna, buono, 196, 78, 54, 0.2);
  figura(penna, io, 180, 435, 220);
}

/** Per un gioco scritto da Claude o ChatGPT: i colori della sua fotografia, sfumati, e l'iniziale. */
function sfumata(penna, copertina, titolo) {
  cielo(penna);
  const testo = valida(copertina) ? espandi(copertina) : '', conto = new Map();
  for (const l of testo) if (!'kdn'.includes(l)) conto.set(l, (conto.get(l) ?? 0) + 1);
  const vivi = [...conto].sort((a, b) => b[1] - a[1]).slice(0, 3).map(([l]) => l), colori = vivi.length ? vivi : ['g'];
  colori.forEach((l, i) => { const v = parseInt(RGB[l].slice(1), 16); alone(penna, [180, 70, 300][i], [330, 120, 540][i], [300, 220, 220][i], `${v >> 16} ${v >> 8 & 255} ${v & 255}`, 0.5); });
  penna.font = `700 250px ${CARATTERE}`; penna.fillStyle = '#f4f7ff';
  penna.fillText([...String(titolo || '?').trim()][0]?.toUpperCase() ?? '?', 180, 330);
}

/** Disegna la copertina, liscia. I giochi già pronti hanno la loro fotografia, che arriva appena caricata; se manca resta il disegno. */
export function disegnaCopertina(tela, { nome, titolo, scelte, esempio, copertina }, creaImmagine = () => new Image()) {
  tela.width = 360; tela.height = 640;
  const penna = tela.getContext('2d', { alpha: false });
  Object.assign(penna, { textAlign: 'center', textBaseline: 'middle' });
  if (emojiDi(scelte, 'giocatore')) manifesto(penna, scelte); else sfumata(penna, copertina, titolo || nome);
  if (!esempio || !/^[a-z0-9-]+$/.test(nome)) return;
  const foto = creaImmagine();
  foto.onload = () => penna.drawImage(foto, 0, 0, 360, 640);
  foto.src = `img/giochi/${nome}.jpg`;
}
