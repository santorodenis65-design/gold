// I promemoria: «ricordami domani alle 9 di chiamare il dentista». Capiti senza AI; all'ora detta li mostra il telefono, anche con GOLD chiuso.
import { minuscola, ritrova, semplice } from './frase-semplice.js';
import { RIPETE, leggiMomento, momentiIn, quandoScritto } from './quando.js';

const LUNGO = 200;
const PRIMA = /^\s*(?:(?:(?:ehi|hey|ok|ciao),?\s+)?gold|per favore|per piacere|per cortesia|puoi|potresti),?\s+/i;
const DOPO = /[,\s]+(?:per favore|per piacere|per cortesia|grazie(?: mille)?|gold)\s*[.!?]*\s*$/i;
const VERBO = /^(?:ricordami|(?:mi )?ricordarmi|mi ricordi|avvisami|avvisarmi|mi avvisi|avvertimi|avvertirmi|mi avverti|(?:(?:mi )?(?:metti|mettimi|mettere|crea|creami|creare|imposta|aggiungi|fai|fammi|segna|segnami|salva) )?(?:un |il |nuovo |un nuovo )?(?:promemoria|memo))$/;
const LEGA = /^(?:di|che|per|del|dello|della|dei|degli|delle|a)$/;
/** «ricordami cosa devo fare domani» è una domanda. */
const DOMANDA = /^(?:chi|cosa|quando|dove|come|perche|quant[oaie]|qual[ei]?|se)$/;
/** «oggi alle 5 di mattina» detto a mezzogiorno: l'ora è passata, e «mattina» non è la cosa da ricordare. */
const AVANZO = /^(?:mattin[ao]|pomeriggio|sera|notte)\b/i;
/** Un pezzo di tempo non capito rimasto nel testo («entro», «tranne domenica», «per una settimana», «le 9 anzi le 10»): l'ora sarebbe sbagliata, e decide l'AI. */
const TEMPO_PERSO = new RegExp([
  "^(?:prima|dopo|entro|e|ed|o|oppure|anzi|nel|nella|in|verso|sul|sulla|alle|dalle|tranne|eccetto|fino|da|dal|presto|tardi|circa|tra|fra|venturo|ventura)\\b",
  '^(?:gennaio|febbraio|marzo|aprile|maggio|giugno|luglio|agosto|settembre|ottobre|novembre|dicembre)\\b',
  '^(?:un|una|due|tre|quattro|\\d+) (?:settiman|mes[ei]\\b|giorn|volt[ae]\\b|or[ae]\\b)', '^\\d[\\d:.]* (?:di|del|dello|della|dei|delle|che|e|o|anzi)\\b',
  '\\banzi\\b', '\\b(?:prima|dopo|entro|verso|circa|fino|tranne|o|e|che \\S+)$'].join('|'));
const PAROLE_MASSIME = 40;
/** «devo prendere la pastiglia alle 10, avvisami tu»: la richiesta è in fondo. Solo con «devo»: lì l'ora detta è quella giusta per avvisare, con «ho il dentista alle 9» no. */
const IN_FONDO = /^(.+?)[\s,;.:]+(?:e\s+)?(?:(?:mi\s+)?(?:puoi|potresti)\s+)?(?:me\s+l[oaie]\s+ricordi|ricorda(?:mi|mel[oaie])|ricordarmel[oaie]|fammel[oaie]\s+ricordare|avvisami|avvertimi)(?:\s+(?:tu|te))?\s*[.!?]*$/iu;
const DEVO = /^(?:(.*?\S)[\s,]+)?(?:devo|dovrei|dobbiamo|bisogna)\s+(.+)$/iu;

const pulita = (parola) => minuscola(parola).replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}']+$/gu, '');
const togli = (r, t) => (r.test(t) ? togli(r, t.replace(r, '')) : t);

/** Le parole del promemoria come le ha scritte lui, senza «di», «che» ai bordi. */
function soggetto(parole) {
  let [a, b] = [0, parole.length];
  while (a < b && (LEGA.test(parole[a].corta) || !parole[a].corta)) a += 1;
  while (b > a && (LEGA.test(parole[b - 1].corta) || !parole[b - 1].corta)) b -= 1;
  const t = parole.slice(a, b).map((p) => p.scritta).join(' ').replace(/^dell['’]/i, '').replace(/[\s,;:.!?-]+$/, '');
  return t && t[0].toLocaleUpperCase('it') + t.slice(1);
}

/** «stasera devo chiamare Marco alle 8, ricordamelo» → «ricordami stasera chiamare Marco alle 8» */
function conLaRichiestaDavanti(t) {
  const devo = DEVO.exec(IN_FONDO.exec(t)?.[1] ?? '');
  return !devo || /\bnon$/i.test(devo[1] ?? '') ? t : `ricordami ${devo[1] ?? ''} ${devo[2]}`;
}

/** → { quando, testo } con le parole del proprietario, oppure null: manca il quando, manca che cosa, o non è un promemoria. */
export function promemoriaDetto(testo, adesso) {
  const parole = conLaRichiestaDavanti(togli(DOPO, togli(PRIMA, testo)).trim()).split(/\s+/).map((scritta) => ({ scritta, corta: pulita(scritta) }));
  if (parole.length > PAROLE_MASSIME) return null;
  const verbo = [5, 4, 3, 2, 1].find((n) => VERBO.test(parole.slice(0, n).map((p) => p.corta).join(' ')));
  if (!verbo) return null;
  const incerto = (che, dopoChe) => AVANZO.test(che) || TEMPO_PERSO.test(semplice(che.replace(/^(?:è|e['’]) /iu, ''))) || momentiIn(semplice(che), adesso).length > 0
    || (dopoChe > 0 && /^(?:di|del|dello|della|dei|degli|delle)$/.test(resto[dopoChe - 1].corta)); // «annullare l'appuntamento di lunedì»: lunedì è dell'appuntamento
  const da = verbo + (LEGA.test(parole[verbo]?.corta) ? 1 : 0), resto = parole.slice(da);
  if (!resto.length || DOMANDA.test(resto[0].corta)) return null;
  // il quando sta all'inizio, alla fine o metà e metà: «domani di chiamare Marco alle 10». Vale la divisione che lascia meno parole al resto
  for (let dentro = 1; dentro < resto.length; dentro += 1) {
    for (let a = 0; a + dentro <= resto.length; a += 1) {
      const quando = [...resto.slice(0, a), ...resto.slice(a + dentro)].map((p) => p.corta).join(' '), che = soggetto(resto.slice(a, a + dentro));
      const momento = che ? leggiMomento(quando, adesso) : null;
      // «le medicine ogni due giorni alle 8»: una volta sola non è ciò che ha chiesto
      if (momento) return (!momento.ogni && RIPETE.test(resto.map((p) => p.corta).join(' '))) || incerto(che, a + dentro < resto.length ? a + dentro : 0) ? null : { quando, testo: che.slice(0, LUNGO) };
    }
  }
  return null;
}

/** Dette subito dopo che GOLD ha messo un promemoria, parlano di quello. */
const RINNEGA = /^(?:(?:no|ok|scusa|aspetta|anzi|ho sbagliato) )*(?:annulla(?:lo|re)?|cancella(?:lo)?|toglilo|togli|eliminalo|elimina|rimuovilo)$/;
export const rinnegaPromemoria = (scritto) => RINNEGA.test(semplice(scritto));
/** «togli l'ultimo promemoria» */
const ULTIMO = /^(?:quest[oi]|quell[oi]|(?:l')?ultimo(?: che (?:ti )?ho (?:messo|detto))?|appena messo)$/;
const inRiga = (testo) => testo.replace(/\s+/gu, ' ').trim();

const LUNGO_DETTO = 600; // caratteri: oltre, il messaggio non è una richiesta di promemoria
const MEZZA_GIORNATA = 12 * 3_600_000;
/** L'AI del telefono scrive «ogni giorno alle 10» per «tutte le sere alle 10»: tra mattina e sera ha ragione il proprietario. */
function comeDetto(momento, detto, ora) {
  if (!momento || detto.length > LUNGO_DETTO) return momento;
  const detti = momentiIn(semplice(detto), ora).filter((m) => m.ogni === momento.ogni);
  if (detti.some((m) => m.ms === momento.ms)) return momento;
  const opposto = (m) => (momento.ogni ? Math.abs(m.ms - momento.ms) % (2 * MEZZA_GIORNATA) : Math.abs(m.ms - momento.ms)) === MEZZA_GIORNATA;
  return detti.find(opposto) ?? momento;
}

const no = (testo, codice = 'dati_non_validi') => ({ ok: false, testo, codice });

/** detto: il messaggio del proprietario, se a chiedere è un'AI. */
export function creaPromemoria({ nativo, adesso = Date.now, detto = '' }) {
  const comeMessi = () => nativo.chiama('promemoria.elenco', {}); // l'ultimo messo è in fondo
  const elenco = async () => (await comeMessi()).toSorted((a, b) => a.quando - b.quando);
  const riga = (p) => `${quandoScritto(p.quando, adesso(), p.ogni)}: ${p.testo}`;
  const via = async (quali) => {
    for (const p of quali) await nativo.chiama('promemoria.togli', { id: p.id });
    return { ok: true, testo: `${quali.length > 1 ? 'Promemoria tolti:\n' : 'Promemoria tolto: '}${quali.map(riga).join('\n')}` };
  };

  return Object.freeze({
    elenco,
    /** chiedi(argomenti): lo mette il telefono, che prima chiede il permesso quando serve. */
    async metti({ quando, testo }, chiedi) {
      const ora = adesso(), momento = comeDetto(leggiMomento(semplice(quando), ora), detto, ora), che = inRiga(testo);
      if (!che) return no('Manca che cosa ricordare.');
      if (!momento) return no('Non ho capito quando, oppure è un’ora già passata. Vanno bene «domani alle 9», «lunedì alle 18:30», «tra 2 ore», «ogni giorno alle 8», «ogni lunedì alle 9».');
      const esito = await chiedi({ quando: momento.ms, ogni: momento.ogni, testo: che });
      return esito.ok ? { ...esito, testo: `Fatto: ${quandoScritto(momento.ms, ora, momento.ogni)} ti ricordo «${che}». Suona solo se GOLD è aperto sullo schermo; altrimenti lo trovi appena lo riapri.` } : esito;
    },
    async racconta() {
      const tutti = await elenco();
      return { ok: true, testo: tutti.length ? tutti.map(riga).join('\n') : 'Non hai promemoria.' };
    },
    /** «annulla» subito dopo averlo messo: toglie quello, che nel frattempo può aver già suonato. */
    async annulla(testo) {
      const messo = (await comeMessi()).findLast((p) => p.testo === inRiga(testo));
      return messo ? via([messo]) : no('Quel promemoria non c’è, quindi non ho tolto niente.', 'non_disponibile');
    },
    /** quale: con le parole del proprietario; «tutti», «l'ultimo», oppure vuoto se ne ha uno solo. */
    async togli(quale) {
      const tutti = await elenco();
      if (!tutti.length) return no('Non hai promemoria da togliere.', 'non_disponibile');
      if (/^tutt[ie]$/.test(semplice(quale))) return via(tutti);
      if (/^tutt[ie] /.test(semplice(quale))) return no(`Solo alcuni insieme non li so togliere: dimmene uno alla volta, oppure «togli tutti i promemoria». Ecco quelli che hai:\n${tutti.map(riga).join('\n')}`);
      if (ULTIMO.test(semplice(quale))) return via([(await comeMessi()).at(-1)]);
      const { una, tante } = quale ? ritrova(tutti.map((p) => ({ testo: riga(p), vero: p })), quale) : tutti.length === 1 ? { una: { vero: tutti[0] } } : { tante: tutti };
      if (una) return via([una.vero]);
      return no(`${tante ? 'Ne hai più di uno' : 'Non trovo questo promemoria'}. Ecco quelli che hai:\n${tutti.map(riga).join('\n')}`);
    },
  });
}
