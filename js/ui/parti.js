// Dagli eventi che arrivano mentre un'AI risponde alle parti da mostrare. Funzioni pure.

import { riaccendiLink } from '../agente/istruzioni.js';
import { nomeAi } from './nomi.js';

const AGGIUNTE = new Set(['testo', 'pensiero']);
const SEGNO = 'https[:]/'.length; // quanto di un indirizzo spento può essere arrivato con i pezzi di prima

/** Le AI ricevono spenti gli indirizzi delle altre e a volte li ricopiano così: chi legge li rivede normali, anche se arrivano a pezzi. */
function attacca(prima, nuovo) {
  if (!nuovo.includes('/')) return prima + nuovo;
  return prima.slice(0, -SEGNO) + riaccendiLink(prima.slice(-SEGNO) + nuovo);
}

function allunga(parti, tipo, testo) {
  // le fonti arrivano a metà frase: il testo continua quello di prima
  const i = parti.findLastIndex((p) => p.tipo !== 'fonte');
  if (parti[i]?.tipo !== tipo) return [...parti, { tipo, testo: riaccendiLink(testo) }];
  return parti.with(i, { ...parti[i], testo: attacca(parti[i].testo, testo) });
}

function strumento(parti, { chiamata, nome, argomenti, stato, testo }) {
  const i = parti.findIndex((p) => p.tipo === 'strumento' && p.chiamata === chiamata);
  const dati = Object.fromEntries(Object.entries({ nome, argomenti, stato, testo }).filter(([, v]) => v !== undefined));
  if (i < 0) return [...parti, { tipo: 'strumento', chiamata, nome: '', argomenti: {}, stato: 'in_corso', testo: '', ...dati }];
  return parti.with(i, { ...parti[i], ...dati });
}

/** Una nuova lista di parti dopo l'evento; quella ricevuta non cambia. */
export function applica(parti, evento) {
  if (AGGIUNTE.has(evento.tipo)) return evento.testo ? allunga(parti, evento.tipo, evento.testo) : parti;
  switch (evento.tipo) {
    case 'strumento': return strumento(parti, evento);
    case 'fonte': {
      const { titolo, url, citato } = evento;
      return parti.some((p) => p.tipo === 'fonte' && p.url === url) ? parti : [...parti, { tipo: 'fonte', titolo, url, citato }];
    }
    case 'avviso': return [...parti, { tipo: 'avviso', testo: evento.testo }];
    case 'butta': return parti.slice(0, parti.findLastIndex((p) => !AGGIUNTE.has(p.tipo)) + 1);
    default: return parti;
  }
}

const comePython = (valore) => {
  if (valore === true) return 'True';
  if (valore === false) return 'False';
  if (valore === null || valore === undefined) return 'None';
  if (typeof valore === 'number') return String(valore);
  if (typeof valore === 'string') {
    const breve = valore.replace(/\s+/g, ' ').trim();
    return `"${(breve.length > 60 ? `${breve.slice(0, 59)}…` : breve).replaceAll('"', '\\"')}"`;
  }
  const testo = JSON.stringify(valore);
  return testo.length > 60 ? `${testo.slice(0, 59)}…` : testo;
};

const oggetto = (argomenti) => {
  if (typeof argomenti !== 'string') return argomenti ?? {};
  try {
    return JSON.parse(argomenti) ?? {};
  } catch {
    return {}; // ancora a metà: si vedrà quando è completo
  }
};

/** Lo strumento scritto come una riga di Python: torcia(accesa=True). */
export function comeChiamata(nome, argomenti) {
  return `${nome}(${Object.entries(oggetto(argomenti)).map(([k, v]) => `${k}=${comePython(v)}`).join(', ')})`;
}

const LUNGHI = Object.freeze({ python: 'codice', termux: 'comando', root: 'comando' });

/** Per gli strumenti che eseguono testo: il testo intero, da mostrare aprendo la riga. */
export function testoIntero(nome, argomenti) {
  const chiave = LUNGHI[nome];
  const testo = chiave ? oggetto(argomenti)[chiave] : null;
  return typeof testo === 'string' ? testo : null;
}

/** Il testo della risposta senza passaggi e ragionamenti: quello da copiare. */
export const testoDi = (parti) => parti.filter((p) => p.tipo === 'testo').map((p) => p.testo.trim()).filter(Boolean).join('\n\n');

/** I giochi creati o cambiati in questa risposta, per poterli giocare subito: [{ nome, titolo }] */
export function giochiDi(parti) {
  const trovati = new Map();
  for (const p of parti) {
    if (p.tipo !== 'strumento' || p.stato !== 'fatto' || !/^(crea|modifica)_gioco$/.test(p.nome)) continue;
    const nome = /\[gioco:([a-z0-9-]+)\]/.exec(p.testo ?? '')?.[1];
    if (nome) trovati.set(nome, { nome, titolo: /^[^:\n]+: (.+?)\.?$/m.exec(p.testo)?.[1] ?? nome });
  }
  return [...trovati.values()];
}

const DETTO = 160; // caratteri letti a voce: il resto si trova sullo schermo

/** Che cosa annuncia TalkBack quando la risposta è finita. */
export function annuncioDi(voce) {
  if (voce?.tipo !== 'risposta') return '';
  const chi = nomeAi(voce.da);
  if (voce.avviso) return `${chi}: ${voce.avviso}`;
  const testo = testoDi(voce.parti).replace(/\s+/g, ' ');
  return `${chi} ha risposto. ${testo.length > DETTO ? `${testo.slice(0, DETTO)}…` : testo}`.trim();
}
