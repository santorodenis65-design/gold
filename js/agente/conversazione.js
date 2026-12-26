// Le conversazioni: oggetti JSON immutabili, un file ciascuna.

const VERSIONE = 1;
const RACCOLTA = 'conversazioni';
const AI = Object.freeze(['telefono', 'claude', 'chatgpt']);
const MODI = Object.freeze([...AI, 'fusione']);
const NOMI = Object.freeze({ telefono: 'AI del telefono', claude: 'Claude', chatgpt: 'ChatGPT', fusione: 'Risposta finale', gold: 'GOLD' });
// vale anche come nome della cartella di lavoro, quindi niente trattino basso
const ID = /^[a-z0-9][a-z0-9-]{0,63}$/;
const TITOLO_MASSIMO = 40;
const GOLD_MASSIMO = 300;
const FILE_MASSIMO = 6 * 1024 * 1024;
const TAGLI = [20_000, 4_000, 1_000, 200, 0];

const errore = (codice, messaggio) => Object.assign(new Error(messaggio), { codice });
const eOggetto = (v) => typeof v === 'object' && v !== null && !Array.isArray(v);
const istante = (adesso) => Number(typeof adesso === 'function' ? adesso() : adesso);
const accorcia = (testo, massimo) => (testo.length <= massimo ? testo : `${testo.slice(0, massimo - 1).replace(/[\ud800-\udbff]$/, '')}…`);

const voceValida = (v) => eOggetto(v) && ((v.tipo === 'utente' && typeof v.testo === 'string')
  || (v.tipo === 'risposta' && Object.hasOwn(NOMI, v.da) && Array.isArray(v.parti) && v.parti.every(eOggetto)));

function controllaAi(chi) {
  if (!AI.includes(chi)) throw errore('dati_non_validi', `Non conosco questa AI: ${chi}.`);
}

export function nuova({ id, modo, adesso }) {
  if (typeof id !== 'string' || !ID.test(id)) throw errore('dati_non_validi', 'Nome della conversazione non valido.');
  if (!MODI.includes(modo)) throw errore('dati_non_validi', `Modo sconosciuto: ${modo}.`);
  const ora = istante(adesso);
  const vuoto = () => ({ filo: null, visti: 0 });
  return {
    versione: VERSIONE, id, titolo: '', creata: ora, aggiornata: ora, modo, cauto: false, scena: [],
    fili: { telefono: vuoto(), claude: vuoto(), chatgpt: vuoto() },
  };
}

export function aggiungi(conversazione, voce) {
  if (!voceValida(voce)) throw errore('dati_non_validi', 'Voce della conversazione non valida.');
  return { ...conversazione, scena: [...conversazione.scena, voce], aggiornata: Math.max(conversazione.aggiornata, voce.quando ?? 0) };
}

/** Il testo di una voce, senza ragionamenti, strumenti e fonti. */
export function testoDi(voce) {
  if (voce.tipo === 'utente') return voce.testo;
  return voce.parti.filter((p) => p.tipo === 'testo').map((p) => p.testo).join('\n\n').trim();
}

/** Chi ha scritto davvero una risposta: in Fusione è l'AI del modello indicato nella voce, null se non si capisce. */
function autore(voce) {
  if (voce.da !== 'fusione') return voce.da;
  const modello = String(voce.modello ?? '');
  const bozza = (voce.bozze ?? []).find((b) => b.modello === modello);
  if (bozza) return bozza.da;
  if (modello.startsWith('claude')) return 'claude';
  return /^(gpt|o\d|chatgpt)/.test(modello) ? 'chatgpt' : null;
}

/** Una risposta fermata prima di dire qualcosa: chi risponde dopo deve sapere che cosa è successo, altrimenti «continua» e «riprova» non hanno senso. */
function interrotta({ motivo, parti = [] }) {
  if (motivo !== 'fermata') return '';
  const passi = parti.filter((p) => p.tipo === 'strumento'), fatti = passi.filter((p) => p.stato === 'fatto').map((p) => p.nome);
  const dubbio = passi.find((p) => p.testo?.startsWith('Interrotto: non si sa'));
  return `[Interrotta prima di finire: ${[...(dubbio ? [`non si sa se ${dubbio.nome} è riuscito`] : []), ...(fatti.length ? [`già fatto: ${fatti.join(', ')}`] : [])].join('; ') || 'non è stato fatto niente'}.]`;
}
const dettoDa = (voce) => testoDi(voce) || interrotta(voce);

function comeNuovo(voce, chi) {
  if (voce.tipo === 'utente') return [{ chi: 'utente', testo: voce.testo }];
  const testo = dettoDa(voce);
  // Android può chiudere GOLD mentre un'AI scrive: ciò che si era già letto sta nella scena, ma non nel suo filo
  if (autore(voce) === chi) return voce.motivo === 'fermata' && testoDi(voce) ? [{ chi: 'io', testo }] : [];
  return testo ? [{ chi: 'altri', nome: NOMI[voce.da], testo: voce.da === 'gold' ? accorcia(testo, GOLD_MASSIMO) : testo }] : [];
}

/** Le voci che questa AI non ha ancora nel suo filo, nella forma "nuovi" dei fornitori ("io": una sua risposta rimasta a metà). Il testo degli altri è grezzo: chi lo manda usa citato(). */
export function nonVisti(conversazione, chi) {
  controllaAi(chi);
  return conversazione.scena.slice(conversazione.fili[chi].visti).flatMap((v) => comeNuovo(v, chi));
}

/** Segna che il filo di questa AI contiene le prime `quanti` voci (di norma tutte). Non torna mai indietro. */
export function segnaVisti(conversazione, chi, quanti = conversazione.scena.length) {
  controllaAi(chi);
  const visti = Math.max(conversazione.fili[chi].visti, Math.min(quanti, conversazione.scena.length));
  return { ...conversazione, fili: { ...conversazione.fili, [chi]: { ...conversazione.fili[chi], visti } } };
}

export function cambiaFilo(conversazione, chi, filo) {
  controllaAi(chi);
  return { ...conversazione, fili: { ...conversazione.fili, [chi]: { ...conversazione.fili[chi], filo } } };
}

export function titoloDa(testo) {
  const riga = String(testo).replace(/\s+/gu, ' ').trim();
  if (!riga) return 'Nuova conversazione';
  if (riga.length <= TITOLO_MASSIMO) return riga;
  const taglio = accorcia(riga, TITOLO_MASSIMO);
  const spazio = riga[taglio.length - 1] === ' ' ? taglio.length - 1 : taglio.lastIndexOf(' ');
  return spazio > TITOLO_MASSIMO / 2 ? `${riga.slice(0, spazio).replace(/[\s,;:.-]+$/u, '')}…` : taglio;
}

// ---- file ----

function interpreta(testo, id) {
  const rovinata = () => errore('rovinata', 'Questa conversazione è rovinata e non si può aprire. Puoi eliminarla.');
  let c;
  try {
    c = JSON.parse(testo);
  } catch (e) {
    throw Object.assign(rovinata(), { cause: e });
  }
  if (eOggetto(c) && c.versione > VERSIONE) throw errore('versione', 'Questa conversazione viene da una versione più nuova di GOLD. Aggiorna GOLD per aprirla.');
  const filiBuoni = eOggetto(c) && eOggetto(c.fili) && AI.every((a) => eOggetto(c.fili[a]) && Number.isInteger(c.fili[a].visti));
  if (!filiBuoni || c.versione !== VERSIONE || c.id !== id || !MODI.includes(c.modo) || !Array.isArray(c.scena) || !c.scena.every(voceValida)) throw rovinata();
  return c;
}

/** La conversazione, oppure null se non c'è. Se è illeggibile lancia un errore con codice "rovinata" o "versione". */
export async function leggi(nativo, id) {
  const testo = await nativo.chiama('archivio.leggi', { raccolta: RACCOLTA, nome: id });
  return testo === null || testo === undefined ? null : interpreta(testo, id);
}

function conUsciteCorte(conversazione, massimo) {
  const parte = (p) => {
    if (p.tipo !== 'strumento' || typeof p.testo !== 'string' || p.testo.length <= massimo + 60) return p;
    const inizio = p.testo.slice(0, massimo).replace(/[\ud800-\udbff]$/, '');
    return { ...p, testo: `${inizio}\n[… ${p.testo.length - inizio.length} caratteri tolti per risparmiare spazio]` };
  };
  return { ...conversazione, scena: conversazione.scena.map((v) => (v.tipo === 'risposta' ? { ...v, parti: v.parti.map(parte) } : v)) };
}

const entra = (testo) => testo.length * 3 <= FILE_MASSIMO || new TextEncoder().encode(testo).length <= FILE_MASSIMO;

/** Salva e rende la conversazione come è stata scritta: oltre 6 MB le uscite degli strumenti nella scena sono accorciate. */
export async function salva(nativo, conversazione) {
  let scritta = conversazione;
  let testo = JSON.stringify(scritta);
  for (const massimo of TAGLI) {
    if (entra(testo)) break;
    scritta = conUsciteCorte(conversazione, massimo);
    testo = JSON.stringify(scritta);
  }
  await nativo.chiama('archivio.scrivi', { raccolta: RACCOLTA, nome: conversazione.id, testo });
  return scritta;
}

async function riassunto(nativo, id) {
  try {
    const c = await leggi(nativo, id);
    return c && { id, titolo: c.titolo, modo: c.modo, creata: c.creata, aggiornata: c.aggiornata, rovinata: false };
  } catch (e) {
    return { id, titolo: 'Conversazione non leggibile', modo: null, creata: 0, aggiornata: 0, rovinata: true, motivo: e.message };
  }
}

/** Dalla più recente; quelle illeggibili in fondo, con rovinata:true e il motivo. */
export async function elenca(nativo) {
  const nomi = await nativo.chiama('archivio.elenco', { raccolta: RACCOLTA });
  const tutte = [];
  for (const id of nomi) tutte.push(await riassunto(nativo, id)); // una alla volta: possono essere grandi
  return tutte.filter(Boolean).sort((a, b) => a.rovinata - b.rovinata || b.aggiornata - a.aggiornata);
}

export const elimina = (nativo, id) => nativo.chiama('archivio.elimina', { raccolta: RACCOLTA, nome: id });
