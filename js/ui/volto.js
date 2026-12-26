// Il volto di GOLD: che cosa mostra il pannello LED in ogni momento.
// Ogni AI è un serpente del suo colore; nella Fusione i due serpenti si intrecciano.

import { COLONNE } from './led.js';
import { FRECCE, oraGrande, scritta } from './lettere.js';

export const RIGHE = 17;
export const RIGHE_BASSE = 9;
const FLUIDO = 33; // millisecondi tra due fotogrammi quando qualcosa si muove
const MEZZO_SECONDO = 500;
const SERPENTI = Object.freeze({
  telefono: ['bianco'], claude: ['oro'], chatgpt: ['verde'], fusione: ['verde', 'oro'], python: ['verde', 'oro'], gold: ['verde'],
});

const CORPO = 24;
const GIRO = COLONNE + 9; // colonne tra un passaggio e l'altro: qualcosa si vede sempre
const VELOCITA = 21; // colonne al secondo
const ONDA = (2 * Math.PI) / 25;
const FINEZZA = 3; // punti per colonna, così il corpo non ha buchi
const LETTERE_AL_SECONDO = 26; // colonne al secondo di una scritta che scorre
const PIENA = 70; // caratteri al secondo che danno la voce più forte

const mezzo = (righe) => (righe - 1) / 2;

function serpentePassa(m, t, righe, tinta, fase) {
  const testa = t * VELOCITA;
  const alto = mezzo(righe) - 1.6;
  for (let i = 0; i < CORPO * FINEZZA; i++) {
    const s = testa - i / FINEZZA;
    if (s < 0) break;
    const riga = Math.round(mezzo(righe) + alto * Math.sin(s * ONDA + fase));
    m.metti(Math.round(s % GIRO), riga, i < FINEZZA ? 'bianco' : tinta, (1 - i / (CORPO * FINEZZA)) ** 0.9);
  }
}

function serpenteParla(m, t, righe, tinta, fase, forzaA) {
  const alto = mezzo(righe) - 1.2;
  for (let i = 0; i <= (COLONNE - 1) * FINEZZA; i++) {
    const colonna = COLONNE - 1 - i / FINEZZA;
    const ampiezza = alto * (0.16 + 0.84 * forzaA(i / FINEZZA));
    const riga = Math.round(mezzo(righe) + ampiezza * Math.sin(colonna * ONDA * 1.5 - t * 7 + fase));
    m.metti(Math.round(colonna), riga, i < FINEZZA ? 'bianco' : tinta, 1 - 0.72 * (i / FINEZZA / COLONNE));
  }
}

const cursore = (m, colonna, riga) => {
  for (let r = 0; r < 7; r++) for (let c = 0; c < 4; c++) m.metti(colonna + c, riga + r, 'oro', 0.8);
};

/** Il prompt nello stesso punto in cui lo lascia l'accensione. */
function prompt({ m, t, righe }) {
  const riga = righe === RIGHE ? 6 : 2;
  FRECCE.forEach(([c, r]) => m.metti(1 + c, riga + r, 'verde', 0.95));
  if (t % 1.2 < 0.75) cursore(m, 15, riga - 1);
  return MEZZO_SECONDO / 2;
}

function batteria({ m, t, riga, carica, inCarica }) {
  if (carica === null) return;
  const accese = Math.max(1, Math.round((carica / 100) * 35));
  const tinta = carica <= 15 && !inCarica ? 'rosso' : 'verde';
  for (let c = 0; c < 35; c++) m.metti(2 + c, riga, c < accese ? tinta : 'spento', c < accese ? 0.62 : 0.4);
  // mentre si carica lampeggia il prossimo LED da riempire
  if (inCarica && accese < 35 && t % 1 < 0.5) m.metti(2 + accese, riga, 'oro', 0.8);
}

function riposo({ m, t, righe, adesso, caratteri, carica, inCarica }) {
  const ora = adesso();
  const battito = t % 2 < 1 ? 0.84 : 0.3;
  if (righe === RIGHE) {
    const { celle, punti } = oraGrande(ora.getHours(), ora.getMinutes());
    celle.forEach(([c, r]) => m.metti(2 + c, 2 + r, 'oro', 0.84));
    punti.forEach(([c, r]) => m.metti(2 + c, 2 + r, 'oro', battito));
    batteria({ m, t, riga: 15, carica, inCarica });
  } else {
    const [ore, minuti] = [ora.getHours(), ora.getMinutes()].map((n) => scritta(caratteri, String(n).padStart(2, '0')));
    const inizio = Math.floor((COLONNE - ore.larghezza - minuti.larghezza - 5) / 2);
    const dopo = inizio + ore.larghezza + 5; // due LED vuoti, i due punti, altri due vuoti
    ore.celle.forEach(([c, r]) => m.metti(inizio + c, r, 'oro', 0.84));
    minuti.celle.forEach(([c, r]) => m.metti(dopo + c, r, 'oro', 0.84));
    [2, 4].forEach((r) => m.metti(dopo - 3, r, 'oro', battito));
    batteria({ m, t, riga: 8, carica, inCarica });
  }
  return MEZZO_SECONDO;
}

function pensa({ m, t, righe, chi }) {
  const tinte = SERPENTI[chi] ?? SERPENTI.gold;
  tinte.forEach((tinta, i) => serpentePassa(m, t, righe, tinta, i * Math.PI));
  return FLUIDO;
}

function parla({ m, t, righe, chi, forzaA }) {
  const tinte = SERPENTI[chi] ?? SERPENTI.gold;
  tinte.forEach((tinta, i) => serpenteParla(m, t, righe, tinta, i * Math.PI, forzaA));
  return FLUIDO;
}

/** Una parola corta resta ferma al centro, una lunga scorre. Rende null quando ha finito. */
function messaggio({ m, t, righe, caratteri, testo, tinta, ripeti }) {
  const { celle, larghezza } = scritta(caratteri, testo);
  const alto = Math.floor((righe - 7) / 2);
  const ferma = larghezza <= COLONNE - 2;
  const strada = larghezza + COLONNE;
  const passi = t * LETTERE_AL_SECONDO;
  if (!ripeti && (ferma ? t > 2.2 : passi > strada)) return null;
  const inizio = ferma ? Math.floor((COLONNE - larghezza) / 2) : COLONNE - Math.floor(passi % strada);
  celle.forEach(([c, r]) => m.metti(inizio + c, alto + r, tinta, 0.92));
  return ferma ? MEZZO_SECONDO : FLUIDO;
}

const SCENE = Object.freeze({ prompt, riposo, pensa: (d) => (d.conOra ? riposo(d) : pensa(d)), parla, messaggio });

/**
 * `mostra(nome, dati)` cambia scena; `fotogramma(ms)` la disegna e rende i millisecondi da aspettare prima del prossimo.
 * `fermo: true` (animazioni ridotte) lascia le scene che si muovono su un'immagine sola.
 */
export function creaVolto({ matrice, caratteri, adesso = () => new Date(), fermo = false }) {
  let scena = { nome: 'prompt', dati: {}, da: null };
  let sotto = scena; // dove si torna quando un messaggio finisce
  let prima = null;
  let immobile = fermo;
  let righe = RIGHE;
  let energia = { carica: null, inCarica: false };
  let voce = []; // [istante, caratteri] arrivati da poco

  const forzaA = (ms) => (colonneFa) => {
    const allora = ms - colonneFa * 45;
    const caratteri1s = voce.reduce((somma, [quando, quanti]) => (quando <= allora && quando > allora - 400 ? somma + quanti : somma), 0) / 0.4;
    return Math.min(1, caratteri1s / PIENA);
  };

  return Object.freeze({
    mostra(nome, dati = {}) {
      if (!SCENE[nome]) throw new Error(`scena sconosciuta: ${nome}`);
      if (nome === scena.nome && JSON.stringify(dati) === JSON.stringify(scena.dati)) return;
      scena = { nome, dati, da: null };
      if (nome !== 'messaggio' || dati.ripeti) sotto = scena;
    },
    scena: () => scena.nome,
    batteria(carica, inCarica) {
      energia = { carica, inCarica };
    },
    basso(si) {
      righe = si ? RIGHE_BASSE : RIGHE;
    },
    righe: () => righe,
    /** Animazioni ridotte: si può chiederlo anche mentre GOLD è aperto. */
    fermo(si) {
      immobile = si;
    },
    /** È arrivato del testo: la voce si alza. */
    sente(quanti, ms) {
      voce = [...voce.filter(([quando]) => quando > ms - 2600), [ms, quanti]];
    },
    fotogramma(ms) {
      const secondi = prima === null ? 0 : Math.min(0.5, (ms - prima) / 1000);
      prima = ms;
      if (scena.da === null) scena = { ...scena, da: ms };
      const t = immobile && scena.nome !== 'messaggio' ? 0.7 : (ms - scena.da) / 1000;
      matrice.pulisci();
      const attesa = SCENE[scena.nome]({ m: matrice, t, righe, adesso, caratteri, ...energia, ...scena.dati, forzaA: forzaA(ms) });
      if (attesa === null) {
        scena = { ...sotto, da: null };
        return 0;
      }
      const vivo = matrice.avanza(secondi);
      return vivo ? FLUIDO : immobile ? MEZZO_SECONDO : attesa;
    },
  });
}

/** Fa girare il volto: disegna solo quando serve e si ferma quando la schermata non si vede. */
export function creaCiclo({ volto, chiedi, aspetta, annulla }) {
  let attesa = null;
  let chiesto = false;
  let visibile = true;
  const passo = (ms) => {
    chiesto = false;
    if (!visibile) return;
    const tra = volto.fotogramma(ms);
    if (tra <= 0) prossimo();
    else attesa = aspetta(prossimo, Math.max(0, tra - 8));
  };
  function prossimo() {
    attesa = null;
    if (chiesto || !visibile) return;
    chiesto = true;
    chiedi(passo);
  }
  const subito = () => {
    if (attesa !== null) annulla(attesa);
    prossimo();
  };
  return Object.freeze({
    subito,
    visibile(si) {
      visibile = si;
      if (si) subito();
      else if (attesa !== null) {
        annulla(attesa);
        attesa = null;
      }
    },
  });
}
