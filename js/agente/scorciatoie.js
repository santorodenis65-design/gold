// Le richieste semplici capite senza AI. Vale solo la frase intera: nel dubbio null, e risponde l'AI.
import { minuscola, semplice, senzaCortesie } from './frase-semplice.js';
import { fattoDetto } from './memoria.js';
import { paginaChiesta } from './pagine-impostazioni.js';
import { promemoriaDetto } from './promemoria.js';
import { PARTI, doppia, durataScritta, intero, minutiDelGiorno, nellaParte, secondiDi } from './quando.js';
import { compatto } from './strumenti.js';

const LUNGA = 160;
/** «vorrei accendere la torcia» */
const VOGLIO = /^(?:io )?(?:voglio|vorrei) (?=(?:accendere|spegnere|attivare|disattivare|mettere|impostare|creare|regolare|portare|aprire|avviare) )/;
export { semplice };

// ---- torcia, volume, luminosità ----

const azione = (nome, argomenti, fatto) => ({ nome, argomenti, fatto });

function torcia(t) {
  const m = /^(?:mi )?(accend(?:i|ere|imi|ermi)|attiv(?:a|are|i)|spegn(?:i|ere|imi|ermi)|disattiv(?:a|are|i)) (?:la )?torcia(?: del telefono)?$/.exec(t);
  if (!m) return null;
  return { risposta: "Da qui non posso comandare la torcia: la trovi nel Centro di Controllo, scorrendo giù dall’angolo in alto a destra." };
}

function percento(t, minimo) {
  if (/^(?:al )?massimo$/.test(t)) return 100;
  if (/^(?:al )?minimo$/.test(t)) return minimo;
  if (/^a meta$/.test(t)) return 50;
  const m = /^(?:all'|(?:a|al|allo) )?([a-z]+|\d{1,3}) ?(?:%|percento|per cento)?$/.exec(t);
  const n = m && intero(m[1]);
  return n !== null && n <= 100 ? n : null;
}

function livello(t) {
  if (/^(?:muto|metti (?:il )?muto|azzera(?:re)? il volume)$/.test(t)) return { risposta: "Da qui non posso cambiare il volume: usa i tasti sul lato dell’iPhone." };
  const m = /^(?:(?:metti|mettere|imposta|impostare|porta|portare|regola|regolare|alza|alzare|abbassa|abbassare|aumenta|aumentare) )?(?:il |la )?(volume|luminosita)(?: (?:del telefono|dello schermo))? (.+)$/.exec(t);
  if (!m) return null;
  // "volume al minimo" può voler dire muto oppure appena udibile: lo chiarisce l'AI
  const n = percento(m[2], m[1] === 'volume' ? null : 0);
  if (n === null) return null;
  if (m[1] === 'luminosita') return { risposta: "Da qui non posso cambiare la luminosità: la trovi nel Centro di Controllo, scorrendo giù dall’angolo in alto a destra." };
  return { risposta: "Da qui non posso cambiare il volume: usa i tasti sul lato dell’iPhone." };
}

// ---- sveglia ----

const GIORNI = { 'domani mattina': ['domani', 'mattina'], domattina: ['domani', 'mattina'], 'domani pomeriggio': ['domani', 'pomeriggio'], 'domani sera': ['domani', 'sera'],
  domani: ['domani', null], 'oggi pomeriggio': ['oggi', 'pomeriggio'], oggi: ['oggi', null], stasera: ['oggi', 'sera'] };
const NOMI_GIORNI = Object.keys(GIORNI).join('|');
function separaGiorno(t) {
  const m = new RegExp(`^(${NOMI_GIORNI}) (.+)$`).exec(t);
  if (m) return { giorno: GIORNI[m[1]], resto: m[2] };
  const d = new RegExp(`^(.+?) (${NOMI_GIORNI})$`).exec(t);
  return d ? { giorno: GIORNI[d[2]], resto: d[1] } : { giorno: [null, null], resto: t };
}

function sveglia(t, ora) {
  const m = /^(?:(?:(?:mi )?(?:metti|mettimi|mettere|mettermi|imposta|impostare|imposti|crea|creare|punta|puntare|fissa|fissare) )?(?:la |una )?sveglia|svegliami|svegliarmi|mi svegli) (?:per (?!le ))?(.+)$/.exec(t);
  if (!m) return null;
  const { giorno: [quando, parteGiorno], resto } = separaGiorno(m[1]);
  const o = /^(?:(?:alle|per le) (?:ore )?|all'|a (?=mezz))(.+?)(?: in punto)?(?: (d(?:i|el|ella) \w+))?$/.exec(resto);
  const parte = o?.[2] ? PARTI[o[2]] : parteGiorno;
  if (!o || (o[2] && (!parte || (parteGiorno && parteGiorno !== parte)))) return null;
  const detti = minutiDelGiorno(o[1]);
  const minuti = detti === null ? null : nellaParte(detti, parte);
  if (minuti === null) return null;
  // l'orologio suona alla prossima volta che arriva quell'ora: se non è il giorno detto, meglio chiedere
  const adesso = ora.getHours() * 60 + ora.getMinutes();
  if ((quando === 'domani' && minuti > adesso) || (quando === 'oggi' && minuti <= adesso)) return null;
  const alle3 = !parte && !quando && detti >= 60 && detti < 300 && !o[1].startsWith('0');
  if (alle3 && adesso >= 480 && adesso < detti + 720) return null; // di giorno "alle 3" può essere il pomeriggio
  return { risposta: "Una sveglia da qui non suonerebbe con GOLD chiuso, quindi non la metto. Usa l’app Orologio dell’iPhone." };
}

// ---- timer ----

function timer(t) {
  const m = /^(?:(?:(?:mi )?(?:metti|mettimi|mettere|imposta|impostare|avvia|avviare|crea|creare|fai|fai partire|far partire) )?(?:un |il )?(?:timer|conto alla rovescia)(?: di| da| per)?|(?:avvisami|avvertimi) (?:tra|fra)) (.+)$/.exec(t);
  const secondi = m && secondiDi(m[1]);
  return secondi ? azione('timer', { secondi, etichetta: '' }, `È partito il timer di ${durataScritta(secondi)}. Suona solo se GOLD resta aperto sullo schermo.`) : null;
}

// ---- promemoria, ricordi, impostazioni ----

const ELENCO = /^(?:(?:che|quali) promemoria (?:ho|ci sono|hai)|ho (?:dei |qualche )?promemoria|(?:(?:fammi vedere|mostrami|leggimi|dimmi|elenca|elencami|vedi) )?(?:(?:l'|la )?(?:elenco|lista) (?:dei )?(?:miei )?|(?:tutti )?i (?:miei )?|miei )?promemoria)$/;
const TOGLI = /^(?:togli|cancella|elimina|rimuovi|annulla) (?:(tutti) )?(?:il |i |quel |l')?(?:mio |miei )?promemoria(?: (?:di |del |dello |della |dell'|dei |delle |per )?(.+))?$/;
const DIMENTICA = /^(?:dimentica(?:ti)?|scorda(?:ti)?|non ricordare(?: piu)?|(?:togli|cancella) dalla memoria) (.+)$/;
/** «dimentica il gatto, metti un cane» subito dopo un gioco parla del gioco. */
const DI_LUI = /^(?:dimentica(?:ti)?|scorda(?:ti)?) (?:che|quello che|di) |ricordare|memoria/;
const daRaccontare = (nome, argomenti) => ({ nome, argomenti, leggi: 'esito' });

function ricordi(testo, t, ora, gioco) {
  if (ELENCO.test(t)) return daRaccontare('elenca_promemoria', {});
  const via = TOGLI.exec(t), dimentica = DIMENTICA.exec(t), nuovo = promemoriaDetto(testo, ora);
  // «tutti i promemoria di domani» non sono tutti
  if (via) return daRaccontare('togli_promemoria', { quale: [via[1], via[2]].filter(Boolean).join(' ') });
  if (dimentica && (!gioco || DI_LUI.test(t))) return daRaccontare('dimentica', { fatto: dimentica[1] });
  if (nuovo) return daRaccontare('promemoria', nuovo);
  const fatto = gioco ? null : fattoDetto(testo, ora); // «ricordati che il gatto è nero» subito dopo un gioco può parlare del gioco
  return fatto && daRaccontare('ricorda', { fatto });
}

function impostazioni(t, gioco) {
  const pagina = paginaChiesta(t, gioco);
  return pagina && { risposta: "Da qui non posso aprire le altre app o le impostazioni dell’iPhone." };
}

// ---- app, ora, giorno, batteria ----

function apri(t, programmi) {
  const m = /^(?:mi )?(?:apri|aprimi|aprire|aprirmi|avvia|avviare|avviami|lancia|lanciare) (.+)$/.exec(t);
  if (!m) return null;
  const senzaApp = m[1].replace(/^(?:l')?app(?:licazione)? /, '');
  for (const nome of [m[1], senzaApp, senzaApp.replace(/^(?:l'|(?:il|lo|la|i|gli|le) )/, '')]) {
    const cercato = compatto(nome);
    const trovate = cercato ? programmi.filter((p) => compatto(p.nome) === cercato) : [];
    if (trovate.length > 1) return null;
    if (trovate.length) return azione('apri_app', { pacchetto: trovate[0].pacchetto }, `Ho aperto ${trovate[0].nome}.`);
  }
  return null;
}

const CHIEDI = '(?:(?:mi dici|dimmi|dirmi|sai|sai dirmi|mi sai dire) )?';
const CHE_ORE = new RegExp(`^${CHIEDI}(?:che ore sono|che ora e)(?: ora)?$|^dimmi l'ora$`);
const CHE_GIORNO = new RegExp(`^${CHIEDI}(?:che giorno e|che data e|quanti ne abbiamo)(?: oggi)?$`);
const BATTERIA = new RegExp(`^${CHIEDI}(?:quanta batteria (?:ho|ho ancora|c'e|resta|rimane|mi resta|mi rimane|e rimasta)|(?:il )?livello (?:della )?batteria|a quanto (?:sta|e) la batteria)(?: del telefono)?$|^batteria$`);

function oraEGiorno(t, ora) {
  if (CHE_ORE.test(t)) {
    const [h, min] = [ora.getHours(), doppia(ora.getMinutes())];
    return { risposta: h === 1 ? `È l’1:${min}.` : `Sono le ${doppia(h)}:${min}.` };
  }
  if (!CHE_GIORNO.test(t)) return null;
  return { risposta: `Oggi è ${ora.toLocaleDateString('it-IT', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}.` };
}

const fraseBatteria = (s) => (Number.isFinite(s?.batteria) ? `La batteria è al ${s.batteria}%${s.in_carica ? ', in carica' : ''}.` : null);

function batteria(t, telefono) {
  if (!BATTERIA.test(t)) return null;
  const subito = fraseBatteria(telefono);
  return subito ? { risposta: subito } : { risposta: "Safari non mi fa leggere la batteria: la vedi in alto a destra sullo schermo." };
}

// ---- conti ----

const OPERATORI = { '+': '+', '-': '-', '−': '-', '–': '-', '*': '×', '×': '×', x: '×', '/': '÷', '÷': '÷', '^': '^' };
const TROPPO = 1e15;
const nonValido = () => Object.assign(new Error('conto non valido'), { conto: true });
const inItaliano = (n, decimali = 10) => n.toLocaleString('it-IT', { maximumFractionDigits: decimali, useGrouping: 'always' });

/** "1.234,5", "12,5", "12.5" → numero. "1.500" da solo è ambiguo (mille e cinquecento o uno e mezzo): null. */
function numeroScritto(t) {
  if (t.length > 20 || /^[1-9]\d{0,2}\.\d{3}$/.test(t)) return null;
  if (/^\d+(?:[.,]\d+)?$/.test(t)) return Number(t.replace(',', '.'));
  return /^\d{1,3}(?:\.\d{3})+(?:,\d+)?$/.test(t) ? Number(t.replaceAll('.', '').replace(',', '.')) : null;
}

function spezza(t) {
  const segni = [];
  for (const [pezzo] of t.matchAll(/\d[\d.,]*|\S/g)) {
    const n = /^\d/.test(pezzo) ? numeroScritto(pezzo) : null;
    if (n !== null) segni.push(n);
    else if (pezzo === '(' || pezzo === ')') segni.push(pezzo);
    else if (Object.hasOwn(OPERATORI, pezzo)) segni.push(OPERATORI[pezzo]);
    else throw nonValido();
  }
  return segni;
}

const riscrivi = (segni) => segni.map((s, i) => {
  if (typeof s === 'number') return inItaliano(s);
  if (s === '(' || s === ')') return s;
  const daSolo = i === 0 || (typeof segni[i - 1] === 'string' && segni[i - 1] !== ')');
  return daSolo ? s : ` ${s} `;
}).join('');

/** Somme, prodotti, segno meno, potenze (da destra), parentesi. */
function analizza(segni) {
  let i = 0;
  let scala = 0; // la grandezza dei numeri sommati: serve a riconoscere gli errori di arrotondamento
  const misura = (v) => { if (!Number.isFinite(v) || Math.abs(v) > TROPPO) throw nonValido(); return v; };
  const somma = () => {
    let v = prodotto();
    while (segni[i] === '+' || segni[i] === '-') {
      const segno = segni[i++] === '+' ? 1 : -1;
      const altro = prodotto();
      scala = Math.max(scala, Math.abs(v), Math.abs(altro));
      v = misura(v + segno * altro);
    }
    return v;
  };
  const prodotto = () => {
    let v = conSegno();
    while (segni[i] === '×' || segni[i] === '÷') {
      const diviso = segni[i++] === '÷';
      const altro = conSegno();
      if (diviso && altro === 0) throw Object.assign(nonValido(), { zero: true });
      v = misura(diviso ? v / altro : v * altro);
    }
    return v;
  };
  const conSegno = () => { if (segni[i] !== '-') return potenza(); i += 1; return -conSegno(); };
  const potenza = () => {
    const base = primo();
    if (segni[i] !== '^') return base;
    i += 1;
    const esponente = conSegno();
    if (base === 0 && esponente <= 0) throw nonValido();
    return misura(base ** esponente);
  };
  const primo = () => {
    const s = segni[i++];
    if (typeof s === 'number') return s;
    if (s !== '(') throw nonValido();
    const v = somma();
    if (segni[i++] !== ')') throw nonValido();
    return v;
  };
  const valore = somma();
  if (i !== segni.length) throw nonValido();
  return { valore, scala };
}

/** Al massimo 6 decimali; se il numero vero è un altro lo dice con "circa". null se si perderebbe tutto. */
function risultatoScritto({ valore, scala }) {
  const cifre = Math.trunc(Math.abs(valore)).toString().length;
  const tondo = Number(valore.toFixed(Math.max(0, Math.min(6, 15 - cifre))));
  const esatto = Math.abs(valore - tondo) <= 16 * Number.EPSILON * Math.max(scala, Math.abs(valore));
  if (tondo === 0 && !esatto) return null;
  return `${esatto ? '' : 'circa '}${inItaliano(tondo === 0 ? 0 : tondo, 6)}`;
}

/** Solo numeri, + - * / × ÷ ^ e parentesi. → {espressione, risultato} (con zero:true se si divide per zero) oppure null. */
export function calcola(testo) {
  if (typeof testo !== 'string' || testo.length > LUNGA || /\b0x/i.test(testo)) return null; // 0x10 è esadecimale, non 0 × 10
  try {
    const segni = spezza(testo);
    if (segni.filter((s) => typeof s === 'number').length < 2) return null;
    const risultato = risultatoScritto(analizza(segni));
    return risultato === null ? null : { espressione: riscrivi(segni), risultato };
  } catch (e) {
    if (!e.conto) throw e;
    return e.zero ? { espressione: testo, risultato: null, zero: true } : null;
  }
}

const QUANTO = /^(?:(?:mi dici|dimmi|dirmi|sai) )?(?:quanto fa(?:nno)?|quanto e'?|quant'e'?|calcola(?:mi|re)?) /;
const PERCENTUALE = /^(?:il |lo |l')?(\d[\d.,]*) ?(?:%|percento|per cento) di (\d[\d.,]*)$/;
const articolo = (n) => (/^(?:8|1$|11$|1,|11,)/.test(n) ? 'L’' : /^0/.test(n) ? 'Lo ' : 'Il ');

function percentuale(t) {
  const m = PERCENTUALE.exec(t);
  const [quota, intera] = m ? [numeroScritto(m[1]), numeroScritto(m[2])] : [null, null];
  if (quota === null || intera === null) return null;
  const risultato = calcola(`${m[1]} * ${m[2]} / 100`)?.risultato;
  return risultato ? { risposta: `${articolo(inItaliano(quota))}${inItaliano(quota)}% di ${inItaliano(intera)} è ${risultato}.` } : null;
}

/** Senza "quanto fa" restano fuori date, intervalli, numeri di telefono, 24/7 e 4x4. */
const sembraConto = (t) => !/\d\/\d+\/\d/.test(t)
  && (/[+*×÷^]/.test(t) || (/ [-−–/x] /.test(t) && !/\S[-−–/x]|[-−–/x]\S/.test(t)));

function conto(testo) {
  const t = senzaCortesie(minuscola(testo).replace(/[?.\s]+$/, ''));
  const chiesto = QUANTO.test(t);
  const corpo = t.replace(QUANTO, '').replace(/ ?=$/, '');
  const diretta = percentuale(corpo);
  if (diretta) return diretta;
  if (!chiesto && !sembraConto(corpo)) return null;
  const aParole = [[' diviso per ', '/'], [' diviso ', '/'], [' per ', '*'], [' piu ', '+'], [' meno ', '-']];
  const esito = calcola(chiesto ? aParole.reduce((x, [parola, segno]) => x.replaceAll(parola, ` ${segno} `), corpo) : corpo);
  if (!esito) return null;
  return { risposta: esito.zero ? 'Per zero non si può dividere.' : `${esito.espressione} = ${esito.risultato}` };
}

// ---- ingresso ----

/** contesto: {programmi, adesso, telefono?, gioco: si sta parlando di un gioco appena fatto}. → null | {nome, argomenti, fatto, leggi?} | {risposta} */
export function capisci(testo, { programmi = [], adesso = Date.now, telefono, gioco = false } = {}) {
  if (typeof testo !== 'string' || testo.length > LUNGA || /[\r\n]/.test(testo.trim())) return null;
  const t = semplice(testo);
  if (!t) return null;
  const ora = new Date(typeof adesso === 'function' ? adesso() : adesso);
  const fai = t.replace(VOGLIO, '');
  return torcia(fai) ?? livello(fai) ?? sveglia(fai, ora) ?? timer(fai) ?? oraEGiorno(t, ora) ?? batteria(t, telefono) ?? conto(testo) ?? ricordi(testo, t, ora, gioco) ?? apri(fai, programmi) ?? impostazioni(t, gioco);
}

/** La frase da mostrare dopo aver eseguito la scorciatoia; esito è quello di usa(). */
export function frasePer(scorciatoia, esito) {
  if (scorciatoia.risposta) return scorciatoia.risposta;
  if (!esito.ok) return esito.testo;
  if (scorciatoia.leggi === 'esito') return esito.testo;
  if (scorciatoia.leggi !== 'batteria') return scorciatoia.fatto;
  try {
    return fraseBatteria(JSON.parse(esito.testo)) ?? 'Non riesco a leggere la batteria.';
  } catch {
    return 'Non riesco a leggere la batteria.'; // l'esito non era JSON
  }
}
