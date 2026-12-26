// Un serpente visto dall'alto: testa, squame, corpo che si assottiglia. Ogni punto del corpo passa dove è passata la testa, come quelli veri.

export const LUNGO = 560;
const LARGO = 24; // altezza della pelle disegnata
const FINE = 2; // pixel della pelle per ogni punto dello schermo
const PASSO = 2.5; // distanza tra una fetta di corpo e la successiva

const PELLI = Object.freeze({
  oro: { chiaro: '#ffe9a6', base: '#d9a92f', scuro: '#4a3003', disegno: '#2a1a00', occhio: '#39ff14' },
  verde: { chiaro: '#b9ff9e', base: '#2fae1c', scuro: '#063306', disegno: '#021a02', occhio: '#ffcf33' },
  avorio: { chiaro: '#fffdf2', base: '#cfc7ab', scuro: '#4c4431', disegno: '#8a6a1c', occhio: '#ffcf33' },
  diamante: { chiaro: '#ffffff', base: '#d2effc', scuro: '#2b6388', disegno: '#6db9e2', occhio: '#ffcf33', luccica: '#ffffff' },
  rubino: { chiaro: '#ffc2c8', base: '#d3142f', scuro: '#3d0008', disegno: '#5c0010', occhio: '#ffcf33', luccica: '#ffb0ba' },
  smeraldo: { chiaro: '#c9ffe6', base: '#0aa86b', scuro: '#00301d', disegno: '#ffd766', occhio: '#ffcf33', luccica: '#c0ffe2' },
  galassia: { chiaro: '#e6ccff', base: '#4b2aa8', scuro: '#0b0430', disegno: '#120640', occhio: '#ffcf33', luccica: '#ffffff', stelle: ['#ffffff', '#ff9df0', '#7fe9ff', '#ffe9a6'] },
});
const OCCHI = Object.freeze({ telefono: ['#ffcf33'], claude: ['#ff8a3c'], chatgpt: ['#39ff14'], fusione: ['#ff8a3c', '#39ff14'] });

/** Il corpo dice quanto sa GOLD, gli occhi quale AI risponde: ecco i loro colori. Nella Fusione i serpenti sono due. */
export const occhiDi = (chi) => OCCHI[chi] ?? OCCHI.chatgpt;

const tra = (a, b, x) => { const k = Math.min(1, Math.max(0, (x - a) / (b - a))); return k * k * (3 - 2 * k); };

/** Mezza larghezza del corpo a `u` punti dal muso. */
export function sagoma(u) {
  if (u < 0 || u > LUNGO) return 0;
  if (u < 14) return 9.6 * Math.sqrt(1 - ((14 - u) / 14) ** 2) ** 0.8; // muso tondo
  if (u < 40) return 9.6 - 4 * tra(16, 36, u); // guance, poi collo
  if (u < 150) return 5.6 + 2.9 * tra(40, 150, u);
  return 8.5 * (1 - tra(250, LUNGO + 25, u)) + 0.35 * (1 - u / LUNGO);
}

/** Il giro attorno allo schermo, sul bordo e con gli angoli tondi: dice dove si è dopo `s` punti di strada. */
export function giroSchermo(larga, alta, { bordo = 15, raggio = 46, onda = 5, passo = 118 } = {}) {
  const w = larga - 2 * bordo, h = alta - 2 * bordo, r = Math.min(raggio, w / 2, h / 2), arco = (Math.PI / 2) * r;
  const lati = [w - 2 * r, h - 2 * r, w - 2 * r, h - 2 * r];
  const strada = lati.reduce((a, b) => a + b, 0) + 4 * arco;
  const onde = Math.max(1, Math.round(strada / passo)); // un numero intero: a fine giro il corpo si ricongiunge
  const angoli = [[larga - bordo - r, bordo + r], [larga - bordo - r, alta - bordo - r], [bordo + r, alta - bordo - r], [bordo + r, bordo + r]];
  const partenze = [[bordo + r, bordo], [larga - bordo, bordo + r], [larga - bordo - r, alta - bordo], [bordo, alta - bordo - r]];
  const dove = (s) => {
    const giro = ((s % strada) + strada) % strada;
    let resto = giro;
    const sposta = onda * Math.sin((giro / strada) * onde * 2 * Math.PI);
    for (let i = 0; i < 4; i++) {
      const a = (i * Math.PI) / 2;
      if (resto <= lati[i]) return { x: partenze[i][0] + Math.cos(a) * resto - Math.sin(a) * sposta, y: partenze[i][1] + Math.sin(a) * resto + Math.cos(a) * sposta };
      resto -= lati[i];
      if (resto <= arco || i === 3) {
        const v = a - Math.PI / 2 + resto / r;
        return { x: angoli[i][0] + Math.cos(v) * (r - sposta), y: angoli[i][1] + Math.sin(v) * (r - sposta) };
      }
      resto -= arco;
    }
    return partenze[0];
  };
  return Object.freeze({ strada, dove });
}

function contorno(penna) {
  penna.beginPath();
  penna.moveTo(0, LARGO / 2);
  for (let u = 0; u <= LUNGO; u += 1) penna.lineTo(u, LARGO / 2 - sagoma(u));
  for (let u = LUNGO; u >= 0; u -= 1) penna.lineTo(u, LARGO / 2 + sagoma(u));
  penna.closePath();
}

function squame(penna, c) {
  const m = LARGO / 2;
  // il disegno della schiena: rombi scuri, sempre più piccoli verso la coda
  for (let u = 44; u < LUNGO - 20; u += 25) {
    const l = sagoma(u);
    penna.fillStyle = c.disegno;
    penna.globalAlpha = 0.72;
    penna.beginPath();
    penna.moveTo(u - 10, m); penna.lineTo(u, m - l * 0.74); penna.lineTo(u + 10, m); penna.lineTo(u, m + l * 0.74);
    penna.fill();
  }
  // squame sfalsate, ciascuna con il suo bordo in ombra e il suo riflesso
  for (let fila = 0, u = 32; u < LUNGO; u += 2.6, fila++) {
    const l = sagoma(u);
    for (let v = -l + (fila % 2) * 1.7; v < l; v += 3.4) {
      const luce = 1 - (v / l) ** 2;
      penna.globalAlpha = 0.5;
      penna.strokeStyle = c.scuro;
      penna.lineWidth = 0.55;
      penna.beginPath(); penna.ellipse(u, m + v, 2.1, 1.65, 0, 0, 7); penna.stroke();
      penna.globalAlpha = 0.34 * luce;
      penna.fillStyle = c.chiaro;
      penna.beginPath(); penna.ellipse(u - 0.6, m + v - 0.4, 1.1, 0.75, 0, 0, 7); penna.fill();
    }
  }
}

/** La galassia ha le stelle sotto le squame, sempre negli stessi punti. */
function stelle(penna, c) {
  for (let i = 0; i < 150; i++) {
    const u = 34 + ((i * 137.5) % (LUNGO - 60)), v = Math.sin(i * 12.99) * sagoma(u) * 0.8;
    penna.globalAlpha = 0.45 + 0.55 * Math.abs(Math.sin(i * 7.7));
    penna.fillStyle = c.stelle[i % c.stelle.length];
    penna.beginPath(); penna.arc(u, LARGO / 2 + v, i % 9 === 0 ? 1.05 : 0.5, 0, 7); penna.fill();
  }
}

function testa(penna, c) {
  const m = LARGO / 2;
  penna.globalAlpha = 0.6;
  penna.strokeStyle = c.scuro;
  penna.lineWidth = 0.8;
  penna.beginPath(); // le placche della testa
  penna.moveTo(6, m); penna.lineTo(27, m);
  for (const v of [-1, 1]) {
    penna.moveTo(8, m + v * 3); penna.quadraticCurveTo(17, m + v * 5, 27, m + v * 3.4);
    penna.moveTo(12, m); penna.lineTo(14, m + v * 4.2);
    penna.moveTo(20, m); penna.lineTo(21, m + v * 4.6);
  }
  penna.stroke();
  for (const v of [-1, 1]) {
    penna.globalAlpha = 1;
    penna.fillStyle = '#050805';
    penna.beginPath(); penna.ellipse(12.5, m + v * 6.3, 3.1, 2, v * 0.3, 0, 7); penna.fill();
    penna.fillStyle = c.occhio;
    penna.beginPath(); penna.ellipse(12.5, m + v * 6.3, 2.5, 1.6, v * 0.3, 0, 7); penna.fill();
    penna.fillStyle = '#000';
    penna.fillRect(12.1, m + v * 6.3 - 1.3, 0.8, 2.6); // pupilla verticale
    penna.beginPath(); penna.arc(3.2, m + v * 2.4, 0.6, 0, 7); penna.fill(); // narici
  }
}

/** La pelle distesa, muso a sinistra: si disegna una volta sola, poi a ogni fotogramma si stende sul percorso. */
export function creaPelle(tinta, occhio = PELLI[tinta].occhio, documento = document) {
  const c = { ...PELLI[tinta], occhio };
  const tela = documento.createElement('canvas');
  tela.width = LUNGO * FINE;
  tela.height = LARGO * FINE;
  const penna = tela.getContext('2d');
  penna.scale(FINE, FINE);
  contorno(penna);
  penna.fillStyle = c.base;
  penna.fill();
  penna.globalCompositeOperation = 'source-atop';
  squame(penna, c);
  // il corpo è tondo: luce sul dorso, ombra ai fianchi. Si segue la larghezza di ogni punto
  for (let u = 0; u < LUNGO; u += 1) {
    const l = Math.max(0.5, sagoma(u)), ombra = penna.createLinearGradient(0, LARGO / 2 - l, 0, LARGO / 2 + l);
    [[0, 'rgba(0,0,0,.85)'], [0.22, 'rgba(0,0,0,.18)'], [0.4, 'rgba(255,255,255,.26)'], [0.56, 'rgba(0,0,0,0)'], [0.8, 'rgba(0,0,0,.3)'], [1, 'rgba(0,0,0,.9)']].forEach(([p, k]) => ombra.addColorStop(p, k));
    penna.globalAlpha = 1;
    penna.fillStyle = ombra;
    penna.fillRect(u, 0, 1.05, LARGO);
  }
  if (c.stelle) stelle(penna, c);
  testa(penna, c);
  return Object.freeze({ tela, luccica: () => c.luccica });
}

/** Fin dove arrivano le squame nuove, in punti dal muso. */
export const confine = (fatte, su) => (LUNGO * fatte) / su;

/** Il serpente di adesso: il materiale nuovo dalla testa in giù, quello di prima sul resto. */
export function creaVestito({ sotto, sopra, fatte, su }, occhio, documento = document) {
  const prima = creaPelle(sotto, occhio, documento);
  if (fatte === 0 || sotto === sopra) return prima;
  const nuova = creaPelle(sopra, occhio, documento), penna = prima.tela.getContext('2d'), fino = confine(fatte, su);
  penna.setTransform(FINE, 0, 0, FINE, 0, 0);
  penna.globalCompositeOperation = 'source-over';
  penna.globalAlpha = 1;
  penna.beginPath(); // il confine segue le squame, non un taglio dritto
  penna.moveTo(0, 0);
  for (let v = 0, i = 0; v <= LARGO; v += 1.7, i++) penna.lineTo(fino + (i % 2 ? 2.6 : -1.2), v);
  penna.lineTo(0, LARGO);
  penna.clip();
  penna.clearRect(0, 0, LUNGO, LARGO);
  penna.drawImage(nuova.tela, 0, 0, LUNGO, LARGO);
  return Object.freeze({ tela: prima.tela, luccica: (u) => (u < fino ? nuova : prima).luccica(u) });
}

/** Un riflesso che si accende e si spegne sul dorso, come su una pietra tagliata. */
function riflesso(penna, colore, u, ora) {
  const i = Math.round(u / PASSO);
  const k = Math.sin(ora / 420 + i * 2.4) ** 9;
  if (k < 0.08) return;
  const v = Math.sin(i * 5.1) * sagoma(u) * 0.45, l = 4.6 * k;
  penna.globalAlpha *= k;
  penna.fillStyle = colore;
  penna.beginPath();
  for (let p = 0; p < 8; p++) { const a = (p * Math.PI) / 4, r = p % 2 ? l * 0.16 : l; penna.lineTo(Math.cos(a) * r, v + Math.sin(a) * r); }
  penna.fill();
}

function lingua(penna, ora) {
  const t = (ora / 1000) % 1.9;
  const fuori = t < 0.42 ? Math.sin((t / 0.42) * Math.PI) : 0;
  if (fuori <= 0) return;
  const l = 12 * fuori, guizzo = Math.sin(ora / 28) * 1.6;
  penna.strokeStyle = '#ff3b4e';
  penna.lineWidth = 1.1;
  penna.beginPath();
  penna.moveTo(-1, 0); penna.lineTo(-l * 0.6, guizzo * 0.4);
  penna.lineTo(-l, guizzo - 2.6 * fuori); penna.moveTo(-l * 0.6, guizzo * 0.4); penna.lineTo(-l, guizzo + 2.6 * fuori);
  penna.stroke();
}

/** Stende il serpente su `dove(s)`, con il muso a `testa` punti di strada. `luce(s)` da 0 a 1 lo fa comparire a tratti, `lampo(u)` da 0 a 1 lo accende in quel punto del corpo. */
export function stendi(penna, pelle, dove, testaA, { ora = 0, scala = 1, luce = () => 1, lampo = () => 0 } = {}) {
  const riflessi = []; // sopra a tutto, se no la fetta dopo li taglia a metà
  for (let u = LUNGO - PASSO; u >= 0; u -= PASSO) {
    const s = testaA - u * scala, forza = luce(s);
    if (forza <= 0.01) continue;
    const a = dove(s + 1.5), b = dove(s - 1.5), qui = dove(s);
    penna.save();
    penna.translate(qui.x, qui.y);
    penna.rotate(Math.atan2(b.y - a.y, b.x - a.x));
    penna.scale(scala, scala);
    penna.globalAlpha = forza;
    if (u < PASSO) lingua(penna, ora);
    const fetta = () => penna.drawImage(pelle.tela, u * FINE, 0, (PASSO + 0.9) * FINE, LARGO * FINE, 0, -LARGO / 2, PASSO + 0.9, LARGO);
    fetta();
    const acceso = lampo(u);
    if (acceso > 0.02) {
      penna.globalCompositeOperation = 'lighter';
      penna.globalAlpha = forza * acceso;
      fetta(); fetta();
      penna.globalCompositeOperation = 'source-over';
      penna.globalAlpha = forza;
    }
    const brilla = pelle.luccica(u);
    if (brilla && Math.round(u / PASSO) % 14 === 5) riflessi.push({ brilla, u, forza, posto: penna.getTransform() });
    penna.restore();
  }
  for (const { brilla, u, forza, posto } of riflessi) {
    penna.save();
    penna.setTransform(posto);
    penna.globalAlpha = forza;
    riflesso(penna, brilla, u, ora);
    penna.restore();
  }
}
