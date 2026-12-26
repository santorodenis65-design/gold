// La scheda di un gioco fatto dai modelli: scelte chiuse più tre cose con il loro emoji. La riempiono l'AI piccola o le parole del proprietario; qui diventa codice.
import { figureDi } from './aspetto.js';
import { leggiCosa, stessaCosa } from './cose.js';
import * as VERE from './figure.js';
import { INSIEME } from './insieme.js';
import { naturale } from './ruoli.js';
import { TITOLO_MASSIMO, istruzioniPer, ripulisci, titoliPer, titoloNostro } from './testi.js';

// ---- le scelte e i loro nomi ----
export const SCELTE = congela({
  meccanica: { nome: 'Che gioco è', voci: { raccogli: 'Raccogli ciò che cade', spara: 'Spara ai nemici', mattoncini: 'Rompi i mattoncini', serpente: 'Serpente che cresce', pila: 'Torre di blocchi', corri: 'Corri e salta', corsie: 'Guida tra le corsie' } },
  tema: { nome: 'Dove', voci: { oro: 'Oro', spazio: 'Spazio', mare: 'Mare', bosco: 'Bosco', fuoco: 'Fuoco', ghiaccio: 'Ghiaccio', citta: 'Città', notte: 'Notte' } },
  giocatore: { nome: 'Chi sei' },
  buono: { nome: 'Che cosa prendi' },
  cattivo: { nome: 'Che cosa eviti' },
  velocita: { nome: 'Velocità', voci: { 1: 'Lentissimo', 2: 'Lento', 3: 'Normale', 4: 'Veloce', 5: 'Frenetico' } },
  densita: { nome: 'Quante cose sullo schermo', voci: { 1: 'Pochissime', 2: 'Poche', 3: 'Normale', 4: 'Tante', 5: 'Tantissime' } },
  crescita: { nome: 'Diventa difficile', voci: { 1: 'Piano piano', 2: 'Normale', 3: 'In fretta' } },
  vite: { nome: 'Vite', voci: { 1: 'Una', 2: 'Due', 3: 'Tre', 4: 'Quattro', 5: 'Cinque' } },
  variante: { nome: 'Sorpresa', voci: { nessuna: 'Nessuna', buio: 'Al buio', vento: 'Con il vento', specchio: 'Allo specchio', calamita: 'Calamita', gigante: 'Tutto più grande', rimbalzo: 'Tutto rimbalza' } },
  quando: { nome: 'Regola speciale: quando', voci: { mai: 'Mai', ogni_5_buoni: 'Ogni 5 cose prese', ogni_10_buoni: 'Ogni 10 cose prese', ogni_15_secondi: 'Ogni 15 secondi', vita_persa: 'Quando perdi una vita' } },
  allora: { nome: 'Regola speciale: che cosa succede', voci: { niente: 'Niente', punti_doppi: 'Punti doppi', scudo: 'Arriva lo scudo', rallenta: 'Tutto rallenta', pioggia_di_buoni: 'Pioggia di cose buone', ondata_di_cattivi: 'Ondata di nemici', vita_extra: 'Una vita in più' } },
  musica: { nome: 'Musica', voci: { allegra: 'Allegra', tesa: 'Tesa', spaziale: 'Spaziale', calma: 'Calma', eroica: 'Eroica', nessuna: 'Nessuna' } },
});
function congela(o) { Object.values(o).forEach((v) => { if (typeof v === 'object') congela(v); }); return Object.freeze(o); }

const CAMPI = Object.keys(SCELTE), NUMERI = new Set(['velocita', 'densita', 'crescita', 'vite']);
export const RUOLI = Object.freeze(CAMPI.filter((k) => !SCELTE[k].voci));
/** I valori di ogni campo a scelta chiusa: VOCI.tema, VOCI.vite… */
export const VOCI = congela(Object.fromEntries(CAMPI.filter((k) => SCELTE[k].voci).map((k) => [k, Object.keys(SCELTE[k].voci).map((v) => (NUMERI.has(k) ? Number(v) : v))])));
/** Il comando usato da ogni modello, come lo chiama il motore. */
export const COMANDI_MODELLI = Object.freeze({ raccogli: 'drag', spara: 'drag', mattoncini: 'drag', serpente: 'swipe', pila: 'tap', corri: 'tap', corsie: 'lr' });

const cosa = (nome, emoji) => Object.freeze({ nome, emoji });
const CARRELLO = {
  meccanica: 'raccogli', tema: 'oro', giocatore: cosa('carrello', '🛒'), buono: cosa('moneta', '🪙'), cattivo: cosa('bomba', '💣'),
  velocita: 3, densita: 3, crescita: 2, vite: 3, variante: 'nessuna', quando: 'mai', allora: 'niente', musica: 'allegra',
};
export const RISERVA = Object.freeze({ titolo: titoliPer(CARRELLO)[0], ...CARRELLO });

// ---- leggere ----
const piano = (t) => t.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').trim().replace(/[^a-z0-9]+/g, '_');
function numero(campo, valore) {
  const n = typeof valore === 'string' && valore.trim() ? Number(valore) : valore, [minimo, massimo] = [VOCI[campo][0], VOCI[campo].at(-1)];
  return typeof n === 'number' && Number.isFinite(n) ? Math.min(massimo, Math.max(minimo, Math.round(n))) : undefined;
}
/** «talpa 🐹», { nome, emoji } oppure solo «gatto», come nelle schede vecchie → { nome, emoji }. */
function leggiRuolo(valore) {
  const testo = typeof valore === 'string' ? valore : typeof valore?.nome === 'string' && typeof valore.emoji === 'string' ? `${valore.nome} ${valore.emoji}` : '', c = leggiCosa(testo);
  return c ? { nome: c.nome, emoji: c.emoji } : undefined;
}
function leggi(campo, valore) {
  if (!SCELTE[campo].voci) return leggiRuolo(valore);
  if (NUMERI.has(campo)) return numero(campo, valore);
  return typeof valore === 'string' ? VOCI[campo].find((v) => v === piano(valore.slice(0, 60))) : undefined;
}
/** Da un oggetto qualunque ai soli campi scritti bene. */
export function leggiCampi(oggetto) {
  const o = oggetto !== null && typeof oggetto === 'object' && !Array.isArray(oggetto) ? oggetto : {};
  return Object.fromEntries(CAMPI.filter((k) => Object.hasOwn(o, k)).map((k) => [k, leggi(k, o[k])]).filter(([, v]) => v !== undefined));
}
/** Da un oggetto qualunque a una scheda valida: ciò che manca o è sbagliato prende il valore di `riserva`. */
export function interpreta(oggetto, riserva = RISERVA) {
  const s = { ...Object.fromEntries(CAMPI.map((k) => [k, riserva[k]])), ...leggiCampi(oggetto) };
  if (s.quando === 'mai' || s.allora === 'niente') { s.quando = 'mai'; s.allora = 'niente'; }
  return { titolo: ripulisci(oggetto?.titolo, TITOLO_MASSIMO) || titoliPer(s)[0], ...s };
}
/** Ciò che si prende non è mai ciò che si evita, né ha la figura di chi gioca: resta la cosa appena chiesta (chiesti), o nel ruolo che ha di solito, e al posto dell'altra ne va una adatta. */
function distinte(s, chiesti) {
  const solo = (a, b) => chiesti[a] && !chiesti[b];
  if (!RUOLI.some((k) => chiesti[k])) return s;
  const via = stessaCosa(s.buono, s.cattivo) ? (solo('buono', 'cattivo') || (!solo('cattivo', 'buono') && naturale(s.buono) !== 'cattivo') ? 'cattivo' : 'buono') : s.buono.emoji !== s.giocatore.emoji ? null : solo('buono', 'giocatore') ? 'giocatore' : 'buono';
  return via ? distinte({ ...s, [via]: INSIEME[s.tema][via].find((c) => RUOLI.every((k) => s[k].emoji !== c.emoji)) }, chiesti) : s;
}
/** La scheda con qualche campo cambiato. Il titolo scelto dal proprietario resta; quello fatto da GOLD cambia solo se non è più adatto. */
export function cambiaScheda(base, campi) {
  const chiesti = leggiCampi(campi), s = distinte(interpreta({ ...base, ...chiesti, titolo: campi.titolo || base.titolo }, base), chiesti);
  return campi.titolo || !titoloNostro(base) || titoloNostro(s) ? s : { ...s, titolo: titoliPer(s)[0] };
}

// ---- dalla scheda al codice ----
const SEGNO = '/*P*/';
/** JSON che si può mettere dentro del codice: niente barre, «<» o a capo speciali che possano chiudere qualcosa. */
const jsonSicuro = (v) => JSON.stringify(v).replace(/[/<\u2028\u2029]/g, (c) => (c === '/' ? '\\/' : `\\u${c.charCodeAt(0).toString(16).padStart(4, '0')}`));

/**
 * sorgenti: { comune, modello }, i testi di giochi/modelli/comune.js e giochi/modelli/<meccanica>.js.
 * disegna: quella di creaDisegno (emoji.js); senza, le cose che GOLD non ha disegnato a mano diventano la figura più adatta al posto.
 */
export function componi(scheda, sorgenti, { disegna = null, figure = VERE } = {}) {
  const s = interpreta(scheda);
  if (typeof sorgenti?.comune !== 'string' || typeof sorgenti.modello !== 'string') throw new Error('Mancano i sorgenti: servono comune e modello.');
  const pezzi = sorgenti.comune.split(SEGNO);
  if (pezzi.length !== 3) throw new Error(`In comune.js i segni ${SEGNO} devono essere due.`);
  const P = {
    titolo: s.titolo, istruzioni: istruzioniPer(s), figure: figureDi(s, { disegna, figure }), colori: figure.TEMI[s.tema].colori, sfondo: figure.TEMI[s.tema].sfondo,
    velocita: s.velocita, densita: s.densita, crescita: s.crescita, vite: s.vite, variante: s.variante, quando: s.quando, allora: s.allora, musica: figure.MUSICHE[s.musica] ?? null,
  };
  return `${pezzi[0]}${SEGNO}${jsonSicuro(P)}${SEGNO}${pezzi[2]}\n${sorgenti.modello}`;
}
