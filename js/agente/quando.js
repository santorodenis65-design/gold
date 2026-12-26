// Il tempo detto a parole: «domani alle 9 e mezza», «tra due ore», «lunedì sera», «il 3 gennaio». Nel dubbio null: decide chi chiama.

const GIORNO_S = 86_400;

// ---- numeri a parole, da 0 a 100 ----

const UNITA = 'zero uno due tre quattro cinque sei sette otto nove dieci undici dodici tredici quattordici quindici sedici diciassette diciotto diciannove'.split(' ');
const DECINE = 'venti trenta quaranta cinquanta sessanta settanta ottanta novanta'.split(' ');
const PAROLE = new Map([...UNITA.map((p, i) => [p, i]), ['un', 1], ['una', 1], ['cento', 100],
  ...DECINE.flatMap((d, i) => UNITA.slice(0, 10).map((u, n) => [n === 0 ? d : (n === 1 || n === 8 ? d.slice(0, -1) : d) + u, (i + 2) * 10 + n]))]);
export const intero = (t) => (/^\d{1,5}$/.test(t) ? Number(t) : PAROLE.get(t) ?? null);

// ---- ore e durate ----

export const PARTI = { 'di mattina': 'mattina', 'del mattino': 'mattina', 'della mattina': 'mattina', 'del pomeriggio': 'pomeriggio', 'di pomeriggio': 'pomeriggio', 'di sera': 'sera', 'della sera': 'sera', 'di notte': 'notte' };


/** "7", "7:30", "sette e mezza", "8 meno un quarto" → minuti dalla mezzanotte, o null. */
export function minutiDelGiorno(t) {
  const cifre = /^(\d{1,2})[:.,](\d{2})$/.exec(t);
  if (cifre) return Number(cifre[1]) < 24 && Number(cifre[2]) < 60 ? Number(cifre[1]) * 60 + Number(cifre[2]) : null;
  const m = /^(\S+)(?: (e|meno) (.+))?$/.exec(t);
  const ora = m && ({ mezzanotte: 0, mezzogiorno: 12 }[m[1]] ?? intero(m[1]));
  if (!m || ora === null || ora > 23) return null;
  if (!m[2]) return ora * 60;
  const minuti = { mezza: 30, mezzo: 30, 'un quarto': 15, 'tre quarti': 45 }[m[3]] ?? intero(m[3].replace(/ minuti$/, ''));
  if (minuti === null || minuti < 1 || minuti > 59 || (m[2] === 'meno' && minuti > 30)) return null;
  return (ora * 60 + (m[2] === 'e' ? minuti : 1440 - minuti)) % 1440;
}

/** Sposta "le 8 di sera" alle 20; null se le parole non stanno insieme ("le 12 di sera"). */
export function nellaParte(minuti, parte) {
  const ora = Math.floor(minuti / 60);
  const tra = (a, b) => ora >= a && ora <= b;
  const piu12 = minuti + 720;
  if (parte === 'mattina') return tra(1, 11) ? minuti : null;
  if (parte === 'pomeriggio') return tra(1, 7) ? piu12 : tra(12, 19) ? minuti : null;
  if (parte === 'sera') return tra(5, 11) ? piu12 : tra(17, 23) ? minuti : null;
  if (parte === 'notte') return tra(0, 5) || tra(22, 23) ? minuti : tra(10, 11) ? piu12 : ora === 12 ? minuti - 720 : null;
  return minuti;
}

export const doppia = (n) => String(n).padStart(2, '0');

const UNITA_TEMPO = [[/^or[ae]$/, 3600], [/^(?:minut[oi]|min)$/, 60], [/^(?:second[oi]|sec)$/, 1]];

export function secondiDi(t) {
  const intere = { "mezz'ora": 1800, mezzora: 1800, "quarto d'ora": 900, "un quarto d'ora": 900, "tre quarti d'ora": 2700 }[t];
  if (intere) return intere;
  const pezzi = t.replace(/^un'ora/, '1 ora').replace(/\b(or[ae]|minut[oi]) (?=\S+ (?:min|sec))/g, '$1 e ').split(' e ');
  let totale = 0; let ultima = Infinity;
  for (const pezzo of pezzi) {
    if (/^mezz[oa]$/.test(pezzo) && (ultima === 3600 || ultima === 60)) { totale += ultima / 2; ultima = 1; continue; }
    if (ultima === 3600 && (pezzo === 'un quarto' || pezzo === 'tre quarti')) { totale += pezzo === 'un quarto' ? 900 : 2700; ultima = 1; continue; }
    const [quanti, nome, ...altro] = pezzo.split(' ');
    const unita = UNITA_TEMPO.find(([r]) => r.test(nome ?? ''))?.[1];
    const n = intero(quanti);
    if (altro.length || !unita || n === null || unita >= ultima) return null;
    totale += n * unita; ultima = unita;
  }
  return totale >= 1 && totale <= GIORNO_S ? totale : null;
}

export function durataScritta(secondi) {
  const parti = [[Math.floor(secondi / 3600), 'ora', 'ore'], [Math.floor((secondi % 3600) / 60), 'minuto', 'minuti'], [secondi % 60, 'secondo', 'secondi']]
    .filter(([n]) => n > 0).map(([n, uno, tanti]) => `${n} ${n === 1 ? uno : tanti}`);
  return parti.length < 2 ? parti.join('') : `${parti.slice(0, -1).join(', ')} e ${parti.at(-1)}`;
}

// ---- giorno e ora insieme ----

const SETTIMANA = ['domenica', 'lunedi', 'martedi', 'mercoledi', 'giovedi', 'venerdi', 'sabato'];
const MESI = ['gennaio', 'febbraio', 'marzo', 'aprile', 'maggio', 'giugno', 'luglio', 'agosto', 'settembre', 'ottobre', 'novembre', 'dicembre'];
const VICINI = { oggi: [0], domani: [1], dopodomani: [2], stamattina: [0, 'mattina'], stamani: [0, 'mattina'], stasera: [0, 'sera'], stanotte: [0, 'notte'], domattina: [1, 'mattina'] };
/** L'ora di chi dice solo «domani» o «lunedì sera»: la risposta la dice sempre, e si può correggere. */
const ORA_DI = { mattina: 9 * 60, pomeriggio: 15 * 60, sera: 20 * 60, notte: 22 * 60 };
const ANNI_MASSIMI = 5;
const A_PAROLE = '(mattina|pomeriggio|sera|notte)';

const mezzanotte = (d, giorni = 0) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + giorni);
/** Un giorno che esiste davvero: il 31 aprile no. */
function giornoVero(anno, mese, giorno) {
  const d = new Date(anno, mese, giorno);
  return d.getMonth() === mese && d.getDate() === giorno ? d : null;
}

/** «il 3», «3 gennaio», «3/1», «3/1/2027»: senza anno è il prossimo che viene. */
function dataDetta(t, oggi) {
  const iso = /^(\d{4})-(\d{2})-(\d{2})$/.exec(t);
  if (iso) return giornoVero(Number(iso[1]), Number(iso[2]) - 1, Number(iso[3]));
  const m = new RegExp(`^(?:(?:il|l'|per il) ?)?(primo|\\d{1,2})(?:(?: di)? (${MESI.join('|')})|[/-](\\d{1,2}))(?:(?: del)? (\\d{4})|[/-](\\d{4}))?$`).exec(t);
  const solo = m ? null : /^(?:il|per il) (primo|\d{1,2})$/.exec(t);
  if (!m && !solo) return null;
  const giorno = (m ?? solo)[1] === 'primo' ? 1 : Number((m ?? solo)[1]);
  if (solo) return [0, 1, 2].map((n) => giornoVero(oggi.getFullYear(), oggi.getMonth() + n, giorno) ?? giornoVero(oggi.getFullYear() + 1, (oggi.getMonth() + n) % 12, giorno)).find((d) => d && d > oggi) ?? null;
  const mese = m[2] ? MESI.indexOf(m[2]) : Number(m[3]) - 1, anno = m[4] ?? m[5];
  if (mese < 0 || mese > 11) return null;
  if (anno) return giornoVero(Number(anno), mese, giorno);
  return [0, 1, 2, 3, 4].map((n) => giornoVero(oggi.getFullYear() + n, mese, giorno)).find((d) => d && d >= oggi) ?? null;
}

/** → { data, parte } oppure null */
function giornoDetto(t, oggi) {
  const [, nome, parte = null] = new RegExp(`^(.*?)(?: (?:di |in |nel |nella )?${A_PAROLE})?$`).exec(t);
  if (Object.hasOwn(VICINI, nome)) return VICINI[nome][1] && parte ? null : { data: mezzanotte(oggi, VICINI[nome][0]), parte: VICINI[nome][1] ?? parte };
  // «il lunedì» da solo vuol dire tutti i lunedì: non è un giorno preciso
  const s = /^(?:(?:per|quest[oa]|(?:il|la)(?= prossim)|(?:il|la)(?= [a-z]+ prossim)) )?(?:prossim[oa] )?([a-z]+)(?: prossim[oa])?$/.exec(nome), quale = s ? SETTIMANA.indexOf(s[1]) : -1;
  if (quale >= 0) return { data: mezzanotte(oggi, (quale - oggi.getDay() + 6) % 7 + 1), parte };
  const tra = /^(?:tra|fra) (\S+) (giorn[oi]|settiman[ae]|mes[ei])$/.exec(nome), n = tra && intero(tra[1]);
  if (n) return { data: tra[2].startsWith('mes') ? new Date(oggi.getFullYear(), oggi.getMonth() + n, oggi.getDate()) : mezzanotte(oggi, n * (tra[2].startsWith('sett') ? 7 : 1)), parte };
  const data = dataDetta(nome, oggi);
  return data && { data, parte };
}

/** «alle 9», «all'una», «alle 8 di sera», «a mezzogiorno», «21:30» → { minuti, parte, scritta: detta con lo zero o fino alle 24 } oppure null */
function oraDetta(t) {
  const m = /^(?:(?:(?:verso |per |dalle |intorno )?(?:alle ore|le ore|alle|le)|ore|h) |all'|a (?=mezz))?(.+?)(?: in punto)?(?: ((?:di|del|della) \w+))?$/.exec(t);
  if (!m || (!/^(?:verso|per|dalle|intorno|alle|le|ore|h|all'|a mezz)/.test(t) && !/^\d{1,2}:\d{2}$/.test(t)) || (m[2] && !PARTI[m[2]])) return null;
  const minuti = minutiDelGiorno(m[1]);
  return minuti === null ? null : { minuti, parte: PARTI[m[2]] ?? null, scritta: /^(?:0|mezz)/.test(m[1]) };
}

/** Le 3 di un giorno sono le 15, le 8 restano le 8; oggi e quando il giorno non è detto vale la prima volta che deve ancora venire, ma non in piena notte. */
function minutiGiusti({ minuti, parte, scritta }, parteGiorno, passati) {
  if (parte && parteGiorno && parte !== parteGiorno) return null;
  if (parte ?? parteGiorno) return nellaParte(minuti, parte ?? parteGiorno);
  if (scritta || minuti >= 780) return minuti;
  if (passati === null) return minuti < 420 ? minuti + 720 : minuti;
  return [minuti, minuti + 720].find((m) => m > passati && m >= 360 && m < 1440) ?? (minuti < 360 ? minuti + 720 : minuti);
}

/** t: già semplice, cioè senza maiuscole né accenti. → i millisecondi, oppure null se non è un tempo, è già passato o è troppo lontano. */
export function leggiQuando(t, adesso) {
  const ora = new Date(adesso), fine = new Date(ora.getFullYear() + ANNI_MASSIMI, ora.getMonth(), ora.getDate()), passati = ora.getHours() * 60 + ora.getMinutes();
  const giusto = (ms) => (ms > ora.getTime() && ms <= fine.getTime() ? ms : null);
  const tra = /^(?:tra|fra) (.+)$/.exec(t), secondi = tra && secondiDi(tra[1]);
  if (secondi) return giusto(ora.getTime() + secondi * 1000);
  const parole = t.split(' '), oggi = mezzanotte(ora);
  const insieme = (g, o) => {
    if (!g && !o) return null;
    const eOggi = !g || g.data.getTime() === oggi.getTime(), minuti = o ? minutiGiusti(o, g?.parte ?? null, eOggi ? passati : null) : ORA_DI[g.parte] ?? (eOggi ? null : ORA_DI.mattina);
    if (minuti === null || minuti === undefined) return null;
    const data = g?.data ?? mezzanotte(oggi, minuti > passati ? 0 : 1);
    return giusto(new Date(data.getFullYear(), data.getMonth(), data.getDate(), 0, minuti).getTime());
  };
  for (let i = 0; i <= parole.length; i += 1) {
    const [a, b] = [parole.slice(0, i).join(' '), parole.slice(i).join(' ')];
    const prove = !a || !b ? [[giornoDetto(t, oggi), null], [null, oraDetta(t)]] : [[giornoDetto(a, oggi), oraDetta(b)], [giornoDetto(b, oggi), oraDetta(a)]];
    for (const [g, o] of prove) {
      if (a && b && (!g || !o)) continue;
      const ms = insieme(g, o);
      if (ms !== null) return ms;
    }
  }
  return null;
}

/** Le parole di una cosa che si ripete. */
export const RIPETE = /\b(?:ogni|sempre|tutt[ei] (?:i|le))\b/;
const PARTI_AL_PLURALE = { mattine: 'mattina', pomeriggi: 'pomeriggio', sere: 'sera', notti: 'notte' };

/** «ogni giorno alle 8», «tutte le sere», «ogni lunedì mattina alle 9». Il resto («ogni due ore», «ogni mese») no: null. */
function leggiRipetuto(t, adesso) {
  const m = new RegExp(`^(.*?) ?\\b(?:ogni|tutt[ei] (?:i|le)) (\\S+)(?: ${A_PAROLE}\\b)? ?(.*)$`).exec(t);
  if (!m) return null;
  const [, prima, nome, parteDopo, dopo] = m, giorno = SETTIMANA.indexOf(nome === 'domeniche' ? 'domenica' : nome === 'sabati' ? 'sabato' : nome);
  const parteNome = PARTI_AL_PLURALE[nome] ?? (Object.hasOwn(ORA_DI, nome) ? nome : null), parte = parteNome ?? parteDopo ?? null;
  if (giorno < 0 && !parteNome && !/^giorn[oi]$/.test(nome)) return null;
  const resto = `${prima} ${dopo}`.trim(), o = resto ? oraDetta(resto) : null;
  if (resto && !o) return null;
  const minuti = o ? minutiGiusti(o, parte, null) : ORA_DI[parte ?? 'mattina'], ora = new Date(adesso);
  if (minuti === null) return null;
  const passata = minuti <= ora.getHours() * 60 + ora.getMinutes(), tra = giorno < 0 ? 0 : (giorno - ora.getDay() + 7) % 7;
  const giorni = tra === 0 && passata ? (giorno < 0 ? 1 : 7) : tra;
  return { ms: new Date(ora.getFullYear(), ora.getMonth(), ora.getDate() + giorni, 0, minuti).getTime(), ogni: giorno < 0 ? 1 : 7 };
}

/** t: già semplice. → { ms: la prima volta, ogni: 0 una volta sola, 1 ogni giorno, 7 ogni settimana } oppure null */
export function leggiMomento(t, adesso) {
  if (RIPETE.test(t)) return leggiRipetuto(t, adesso);
  const ms = leggiQuando(t, adesso);
  return ms === null ? null : { ms, ogni: 0 };
}

const FINESTRA = 9; // parole: «il prossimo lunedì alle 6 e mezza di sera»
/** Tutti i momenti detti dentro una frase, anche quelli più corti compresi in uno più lungo. t: già semplice. */
export function momentiIn(t, adesso) {
  const parole = t.split(' ');
  return parole.flatMap((_, da) => parole.slice(da, da + FINESTRA).map((__, n) => leggiMomento(parole.slice(da, da + n + 1).join(' '), adesso)).filter(Boolean));
}

/** «oggi alle 18:00», «domani alle 09:00», «lunedì 28 dicembre alle 09:00», «ogni lunedì alle 09:00» */
export function quandoScritto(ms, adesso, ogni = 0) {
  const d = new Date(ms), oggi = mezzanotte(new Date(adesso)), giorni = Math.round((mezzanotte(d) - oggi) / (GIORNO_S * 1000));
  const nome = ogni === 1 ? 'ogni giorno' : ogni === 7 ? `ogni ${d.toLocaleDateString('it-IT', { weekday: 'long' })}`
    : ['oggi', 'domani'][giorni] ?? d.toLocaleDateString('it-IT', { weekday: 'long', day: 'numeric', month: 'long', ...(d.getFullYear() === oggi.getFullYear() ? {} : { year: 'numeric' }) });
  return `${nome} alle ${doppia(d.getHours())}:${doppia(d.getMinutes())}`;
}
