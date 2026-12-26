// Collaudo di una cartuccia: lettura del codice, poi partite dei robot in un Worker sorvegliato da fuori.
import { controlla, spezza } from './controllo.js';

const SILENZIO = 1200, AVVIO = 4000, GIRO = 100, DOPO = 30;
const MASSIMO = 1600, FINE = 'Fix the causes, keep title, controls and idea. Reply with the complete file in one js block.';

/** Che cosa è successo, detto al proprietario. */
export const ERRORI = Object.freeze({
  E_SIZE: 'Il gioco è troppo lungo.',
  E_SYNTAX: 'Il codice del gioco è scritto male e non parte.',
  E_CONTRACT: 'Il codice non ha la forma di un gioco di GOLD.',
  E_FORBIDDEN: 'Il gioco usa qualcosa che nei giochi non è permesso.',
  E_API: 'Il gioco chiede al motore qualcosa che non esiste.',
  E_UNDEF: 'Il gioco usa un nome che non ha mai definito.',
  E_RUNTIME: 'Il gioco si ferma per un errore mentre si gioca.',
  E_NAN: 'Il gioco fa un conto sbagliato e perde la posizione degli oggetti.',
  E_LOOP: 'Il gioco si è bloccato e l’ho fermato.',
  E_LEAK: 'Il gioco riempie lo schermo di troppi oggetti.',
  E_BLANK: 'Lo schermo del gioco resta quasi vuoto.',
  E_FROZEN: 'Nel gioco non si muove niente.',
  E_INPUT: 'Il gioco non risponde ai comandi.',
  E_INSTANT: 'Si perde subito, senza il tempo di giocare.',
  E_NOLOSE: 'Non si perde mai, nemmeno stando fermi.',
  E_NOSCORE: 'Nel gioco non si riesce a fare punti.',
  E_RESTART: 'Dopo una partita il gioco non riparte pulito.',
  E_SLOW: 'Il gioco è troppo lento per il telefono.',
  W_SKILL: 'Giocare bene non dà molti più punti che giocare a caso.',
  W_EASY: 'Il gioco è un po’ facile.',
  W_HARD: 'Il gioco è piuttosto difficile.',
  W_FLAT: 'Il gioco ha pochi suoni ed effetti.',
  W_META: 'La presentazione del gioco non è completa.',
  W_ROWS: 'Una figura del gioco ha le righe di lunghezza diversa.',
  W_UNITS: 'Qualcosa nel gioco si muove a una velocità strana.',
  W_TIME: 'Il gioco è pesante: i robot non hanno finito tutte le partite.',
  W_LOOP: 'Nel gioco c’è un ciclo che potrebbe bloccarlo.',
});
export const spiega = ({ codice, riga }) => `${ERRORI[codice] ?? 'Il gioco non funziona come dovrebbe.'}${Number.isInteger(riga) && codice !== 'E_SIZE' ? ` Il punto è alla riga ${riga}.` : ''}`;

const breve = (t, n) => { const s = String(t ?? ''); return s.length > n ? `${s.slice(0, n - 1).toWellFormed()}…` : s; };
const intero = (v) => (Number.isInteger(v) && v > 0 ? v : null);
const elenco = (v) => (Array.isArray(v) ? v.filter((x) => x !== null && typeof x === 'object') : []);

/** Dal difetto grezzo (messaggio in inglese) a quello da mostrare: 'messaggio' per il proprietario, 'dettaglio' per l'AI. */
function traduci(d) {
  const riga = intero(d.riga), codice = String(d.codice ?? 'E_RUNTIME');
  return { codice, messaggio: spiega({ codice, riga }), riga, colonna: riga ? intero(d.colonna) : null, contesto: breve(d.contesto, 200), dettaglio: breve(d.messaggio, 400) };
}
function senzaDoppioni(difetti) {
  const visti = new Set();
  return difetti.filter((d) => { const k = `${d.codice} ${d.riga ?? d.messaggio}`; return !visti.has(k) && visti.add(k); });
}

const orologioVero = {
  adesso: () => performance.now(),
  ogni(ms, fn) { const t = setInterval(fn, ms); return () => clearInterval(t); },
};
const annullato = (segnale) => segnale.reason ?? new DOMException('Annullato', 'AbortError');

/** Accende il Worker e aspetta il rapporto. Rende { rapporto } oppure { guasto }. */
function faiGiocare({ indirizzo, righe }, { creaWorker, ms, seme, orologio, avvio, segnale, su }) {
  return new Promise((risolvi, rifiuta) => {
    let w = null, robot = '', finito = false, tardi = null, sentito = false, ultimo = orologio.adesso(), giro = ultimo, vissuto = 0;
    const chiudi = (fine, valore) => {
      if (finito) return;
      finito = true;
      ferma(); clearTimeout(tardi); segnale?.removeEventListener('abort', annulla);
      if (w) { w.onmessage = null; w.onerror = null; w.terminate(); }
      fine(valore);
    };
    const annulla = () => chiudi(rifiuta, annullato(segnale));
    const ferma = orologio.ogni(GIRO, () => {
      const ora = orologio.adesso();
      if (ora - giro > GIRO * 6) ultimo = ora;   // la pagina dormiva: il silenzio non è colpa del gioco
      else vissuto += ora - giro;
      giro = ora;
      if (tardi !== null) return;
      if (ora - ultimo > (sentito ? SILENZIO : avvio)) chiudi(risolvi, { guasto: { codice: 'E_LOOP', messaggio: 'no answer for more than 1.2 s: endless or huge loop', contesto: sentito ? robot : 'load' } });
      else if (vissuto > ms * 4 + 10000) chiudi(risolvi, { guasto: { codice: 'E_SLOW', messaggio: 'the robots could not finish in time: the game is too heavy', contesto: robot } });
    });
    segnale?.addEventListener('abort', annulla, { once: true });
    try { w = creaWorker(indirizzo); } catch (e) { chiudi(rifiuta, e); return; }

    let rapporto = null, guasto = null;
    w.onmessage = ({ data: m }) => {
      if (m === null || typeof m !== 'object') return;
      sentito = true; ultimo = orologio.adesso();
      if (m.t === 'prova') { robot = `robot ${breve(m.robot, 20)}`; if (Number.isFinite(m.fatto)) su?.(Math.min(1, Math.max(0, m.fatto))); }
      if (m.t === 'guasto') guasto = m;
      if (m.t !== 'rapporto') return;
      rapporto = m;
      // una promessa finita male dentro il gioco si fa sentire subito dopo il rapporto
      tardi ??= setTimeout(() => chiudi(risolvi, { rapporto, guasto }), DOPO);
    };
    w.onerror = (e) => {
      e.preventDefault?.();
      if (!intero(e.lineno)) { chiudi(rifiuta, Object.assign(new Error('Non riesco ad accendere i robot che provano i giochi. Chiudi GOLD, riaprilo e riprova.'), { codice: 'interno' })); return; }
      const messaggio = String(e.message ?? 'SyntaxError').replace(/^Uncaught /, '');
      chiudi(risolvi, { guasto: { codice: /SyntaxError/.test(messaggio) ? 'E_SYNTAX' : 'E_RUNTIME', messaggio, riga: e.lineno - righe, colonna: e.colno, contesto: 'load' } });
    };
    w.postMessage({ t: 'collauda', ms, seed: seme });
  });
}

/** Le righe con un ciclo: da fuori non si vede quale non finisce. */
function cicli(codice) {
  const righe = spezza(codice).filter((p) => p.t === 'nome' && (p.v === 'while' || p.v === 'for' || p.v === 'do')).map((p) => codice.slice(0, p.i).split('\n').length);
  return [...new Set(righe)].slice(0, 12);
}
function completaCiclo(d, codice, sospetti) {
  if (d.codice !== 'E_LOOP') return d;
  const righe = cicli(codice);
  return { ...d, riga: sospetti[0]?.riga ?? (righe.length === 1 ? righe[0] : null),
    messaggio: `${d.messaggio}. Hint: give every loop a fixed bound${righe.length ? `; loops are at line ${righe.join(', ')}` : '; check functions that call each other'}` };
}

/**
 * Prova un gioco. Rende { ok, errori, avvisi, misure, taratura, meta, rapporto }.
 * preparaArena(codice) → { indirizzo, righe }; creaWorker(indirizzo) → Worker; su(0..1) avanzamento; segnale per annullare.
 * Rifiuta solo se è GOLD a non poter fare la prova, o se è stata annullata.
 */
export async function collauda(codice, { preparaArena, creaWorker = (indirizzo) => new Worker(indirizzo), ms = 4000, seme = 1, orologio = orologioVero, avvio = AVVIO, segnale, su } = {}) {
  segnale?.throwIfAborted();
  const testo = typeof codice === 'string' ? codice : '', letto = controlla(testo);
  if (letto.errori.some((e) => e.codice === 'E_SIZE' || e.codice === 'E_CONTRACT')) return componi(testo, { errori: letto.errori, avvisi: letto.avvisi });
  const arena = await preparaArena(testo);
  segnale?.throwIfAborted();
  const { rapporto, guasto } = await faiGiocare(arena, { creaWorker, ms, seme, orologio, avvio, segnale, su });
  const visti = elenco(rapporto?.errori);
  if (guasto && !visti.length) visti.push(completaCiclo(guasto, testo, letto.avvisi.filter((a) => a.codice === 'W_LOOP')));
  if (rapporto && rapporto.ok !== true && !visti.length && !letto.errori.length) visti.push({ codice: 'E_RUNTIME', messaggio: 'the robots could not play this game' });
  return componi(testo, { ...rapporto, errori: [...letto.errori, ...visti], avvisi: [...letto.avvisi, ...elenco(rapporto?.avvisi)] });
}

function componi(codice, { errori: grezzi, avvisi: grezziAvvisi, misure, taratura, meta }) {
  const errori = senzaDoppioni(grezzi.map(traduci)).sort((a, b) => (a.riga ?? 1e9) - (b.riga ?? 1e9)), avvisi = senzaDoppioni(grezziAvvisi.map(traduci));
  const base = { ok: errori.length === 0, errori, avvisi, misure: misure ?? {}, taratura: taratura ?? null, meta: meta ?? null };
  return { ...base, rapporto: scriviRapporto(codice, base) };
}

// ---- il testo per l'AI ----
function brano(codice, riga, colonna) {
  const righe = codice.split('\n'), largo = String(Math.min(righe.length, riga + 1)).length;
  if (riga > righe.length) return [];
  // di una riga lunghissima serve il pezzo attorno all'errore
  const taglia = (r) => { const t = righe[r - 1].trimEnd().replaceAll('\t', '  '); return t.length <= 110 ? t : r === riga && colonna > 80 ? `…${breve(t.slice(colonna - 50), 100)}` : breve(t, 100); };
  return [riga - 1, riga, riga + 1].filter((r) => r >= 1 && r <= righe.length).map((r) => `${r === riga ? ' > ' : '   '}${String(r).padStart(largo)} | ${taglia(r)}`);
}
function voce(d, n, codice, lungo) {
  const [corpo, ...consigli] = d.dettaglio.split(/\.? Hint: /), posto = d.riga ? ` line ${d.riga}${d.colonna ? ` col ${d.colonna}` : ''}` : '';
  return [
    `${n}) ${d.codice}${posto}: ${breve(corpo, lungo ? 260 : 110)}`,
    ...(lungo && d.contesto ? [`   ${breve(d.contesto, 160)}`] : []),
    ...(lungo && d.riga ? brano(codice, d.riga, d.colonna) : []),
    ...(consigli.length ? [`   hint: ${breve(consigli.join(' '), lungo ? 220 : 90)}`] : []),
  ].join('\n');
}
function fotogramma(immagine) {
  if (!Array.isArray(immagine) || !immagine.length) return '';
  const righe = [];
  let vuote = 0;
  const scrivi = () => { if (vuote) righe.push(`(${vuote} empty row${vuote > 1 ? 's' : ''})`); vuote = 0; };
  for (const r of immagine.slice(0, 32).map((x) => breve(x, 30))) if (/^\.*$/.test(r)) vuote++; else { scrivi(); righe.push(r); }
  scrivi();
  return `FRAME, 1 character = 3x5 LEDs, letters are colours\n${righe.join('\n')}`;
}
const quanti = (n, nome) => `${n} ${nome}${n === 1 ? '' : 's'}`;

function scriviRapporto(codice, { ok, errori, avvisi, misure }) {
  const testa = `RESULT: ${ok ? 'PASS' : 'FAIL'}, ${quanti(errori.length, 'error')}, ${quanti(avvisi.length, 'warning')}.${misure.partite ? ` Bots played ${quanti(misure.partite, 'game')}, ${misure.secondi ?? 0} s of game time.` : ''}`;
  const stato = misure.stato ? `STATE ${breve(misure.stato, 220)}` : '', chiusa = ok ? '' : FINE;
  let testo = testa;
  const resta = () => MASSIMO - testo.length - (chiusa ? chiusa.length + 1 : 0);
  const aggiungi = (pezzo, riserva = 0) => { if (!pezzo || pezzo.length + 1 + riserva > resta()) return false; testo += `\n${pezzo}`; return true; };
  // la forma breve prende il posto di quella lunga quando lo spazio finisce
  errori.forEach((d, k) => { const dopo = Math.min(errori.length - k - 1, 5) * 90; if (!(k < 3 && aggiungi(voce(d, k + 1, codice, true), dopo))) aggiungi(voce(d, k + 1, codice, false)); });
  avvisi.slice(0, 4).forEach((d, k) => aggiungi(voce(d, errori.length + k + 1, codice, false), stato.length));
  aggiungi(stato);
  if (!ok) aggiungi(fotogramma(misure.immagine));
  return chiusa ? `${testo}\n${chiusa}` : testo;
}
