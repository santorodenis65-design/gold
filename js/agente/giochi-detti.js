// I giochi chiesti in modo chiaro: GOLD li crea subito, senza far prima capire la frase all'AI del telefono.
// Vale la stessa regola delle altre scorciatoie: nel dubbio null, e decide l'AI. Per cambiare un gioco c'è cambio-detto.js.
import { paroleEstranee } from '../giochi/parole.js';
import { perIntero } from '../giochi/sms.js';
import { semplice } from './scorciatoie.js';

const LUNGA = 1500;
const conPunto = (t) => (/[.!?…]$/.test(t) ? t : `${t}.`);
export const TOLTO = 'Versione di prima', RIMESSO = 'Cambio rimesso'; // così comincia l'esito di un «annulla», e quello di un secondo «annulla»
const alternative = (t) => `(?:${t.trim().split(/\s*\|\s*/).join('|')})`;

// ---- pezzi di frase; il testo arriva da semplice(): minuscolo, senza accenti né punteggiatura ----
const INIZIO = /^(?:(?:dai|allora|ora|adesso|senti|ehi|hey|ciao|salve|ok|okay|va bene|bene|e|su|poi|intanto|gold|per favore|mi|puoi|potresti|riesci a|ti prego|prova a|anche) )+/;
const SALUTI = /^(?:(?:dai|allora|ora|adesso|senti|ehi|hey|ciao|salve|ok|okay|va bene|bene|gold|per favore) )+/;   // non «e», «su», «anche»: «è un gioco di carte» non chiede niente
/** La frase comincia chiedendo a GOLD: «mi fai…», «puoi…». Vuole il testo minuscolo e senza accenti, ma con le cortesie. */
export const A_TE = /^[^a-z]*(?:(?:ok|okay|ciao|salve|ehi|hey|dai|allora|ora|adesso|senti|bene|gold|e|ma|poi|per favore)[^a-z]+)*(?:mi|ci|puoi|potresti|riesci|riusciresti|sapresti|prova a|ti prego)\b/;
const minuscolo = (t) => t.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '');
const GIOCO = '(?:gioco|giochino|giochetto|videogioco|videogame)';
const UN = '(?:un|uno|una) (?:(?:altro|nuovo|bel|bello|piccolo|semplice|vero|mini|breve) )*';
const FAI = alternative(`crea(?:mi|re|rmi|ci|rci)? | crei | creeresti | fai | fammi | fare | farmi | facci | farci | faresti | inventa(?:mi|re|rmi|ci|rci)? | inventi | inventeresti
  | genera(?:mi|re|rmi)? | generi | costruisci(?:mi)? | costruir(?:e|mi) | prepara(?:mi|re|rmi|ci)? | prepari | realizza(?:mi|re|rmi)? | realizzi | programma(?:mi|re|rmi)? | sviluppa(?:mi|re|rmi)?
  | disegna(?:mi|re|rmi)? | monta(?:mi|re|rmi)? | fabbrica(?:mi|re|rmi)? | dammi | regalami`);
const VOGLIO = '(?:io )?(?:voglio|vorrei|avrei voglia di|ho voglia di|mi piacerebbe|desidero|serve|servirebbe|ho bisogno di)';
const CHE_TU = ` che (?:tu )?(?:mi )?${alternative('crei | creassi | faccia | facessi | inventi | inventassi | generi | generassi | costruisca | preparassi')}`;
const PER_ME = new RegExp(`^${VOGLIO}`), INFINITO = /^\w+(?:are|ere|ire) /, PAROLE_GIOCO = /^(?:giochetto|videogioco|videogame|mini|breve|vero|divertente|crea\w*|gener\w+|invent\w+|costrui\w+|prepara\w*|realizza\w*|programma\w*|sviluppa\w*|disegna\w*|monta\w*|fabbrica\w*|fare|mai|muor[ei]|morire)$/;
const AFFERMA = /(?:^|[^\p{L}])(?:è|e['’`´])(?!\p{L})/iu;   // «un gioco di squadra è meglio»
const LEGA = alternative('con | di | dove | in cui | nel quale | tipo | stile | su | sul | sullo | sulla | sui | sugli | sulle | nel | nello | nella | nei | negli | nelle');
const NUOVO = [
  new RegExp(`^(?:${FAI}|${VOGLIO}(?:${CHE_TU}| avere| creare| fare| provare)?|${VOGLIO} giocare (?:a|con)) ${UN}${GIOCO}\\b`),
  new RegExp(`^(?:crea|genera|inventa)\\w* ${GIOCO} ${LEGA} `),
  new RegExp(`^(?:${VOGLIO}|fammi|facci) giocare a qualcosa ${alternative(`${LEGA.slice(3, -1)} | che | per`)} \\S`),
];
const SOLO_COSA = new RegExp(`^${UN}${GIOCO} (?:(?:nuovo|semplice|facile|difficile|veloce|divertente) )*${LEGA} \\S`);

// ---- ciò che lascia la parola all'AI ----
const ALTRO_COMANDO = alternative(`accendi | spegni | apri | dimmi | raccontami | spiega(?:mi)? | scrivi(?:mi)? | ricordati | ricordami | svegliami | traduci(?:mi)? | calcola | leggi(?:mi)? | installa | cancella
  | manda (?:un|una) | cerca (?:su|online|in rete) | (?:metti|imposta|punta) (?:(?:la|una|un|il) )?(?:sveglia|timer|volume|luminosita) | un altro | una altra`);
export const DUE_COSE = new RegExp(`\\b(?:e|poi|dopo|intanto|infine|anche) ${ALTRO_COMANDO}\\b|\\boppure\\b`);
export const COMANDO = new RegExp(`\\b${ALTRO_COMANDO}\\b`);
const NON_QUI = [
  DUE_COSE,
  new RegExp(`${GIOCO} e (?:un|una|uno) `),
  /\b(?:python|javascript|html|css|codice|script|unity|godot|pygame|scratch|excel)\b|\bc\+\+/, // vuole il testo del programma
  /\b(?:di|da) (?:parole|societa|tavolo|prestigio|magia|ruolo|fare)\b|\bindovinell|\bindovinare\b|\b(?:gioco|dove|io|e|tu) indovin[aoi]\b|\b(?:con te|insieme a te|io e te|tra noi|in chat|a voce|all'aperto|con (?:gli|le|i miei) amic\w+)\b/, // si gioca parlando o tra persone
  /\bper (?:la |una |il |un |mia |mio )*(?:festa|serata|cena|compleanno|matrimonio|viaggio|classe|lezione|vigilia|natale|capodanno)\b|\b(?:stasera|stanotte|oratorio|ombrellone|campo estivo|colleghi|parenti|alcolic\w|seduzione|quando piove|a cui giocare)\b/,
  /\bper (?:far|imparare|volta|\d+ \w+|(?:il |la |i |gli |le )?(?:mio |mia |miei |mie )?(?:can[ei]|gatt[oi]|alunn[ei]|student[ei]))\b|\bfarne\b/, // «per i miei alunni», «per il cane quando piove»: non è un gioco del telefono
  new RegExp(`^${VOGLIO} (?:fare|provare) .*\\bcon (?:il |la |i |le )?(?:mio|mia|miei|mie)\\b`), // «vorrei fare un gioco con mio figlio»
  /\b(?:quiz|domande|risposte|tabelline|matematic\w|barzellett\w+|cruciverba|impiccato)\b|\bcon (?:le parole|i numeri)\b/, // questi li fa l'AI, scrivendo
  /\bdi (?:luci|ombre|pentole|chiavi|squadra|sguardi|mani|potere|fortuna|pazienza|logica|coppia|gruppo)\b|\bmentale\b/,
  /\b(?:come si fa|da dove|non so|che programma|che linguaggio)\b/, // chiede come si fanno i giochi
  new RegExp(`${GIOCO} (?:\\w+ )?che (?:(?:mi|ci|ti) )?(?:ha|hai|ho|hanno|abbiamo|avevo|avevamo|piace|piaceva)\\b`), // ne ha già uno in mente
  /\bdi (?:prima|ieri|quando)\b|\b(?:come|uguale a|simile a|tipo) (?:quell|l'ultimo)|\b(?:hai|avevi|ho|avevo|abbiamo) (?:gia )?(?:fatto|creato|inventato)\b/, // parla di un gioco che c'è già
  /\bnon (?:crearlo|farlo|iniziare|cominciare)\b|\bprima (?:dimmi|chiedimi|fammi|proponimi|spiegami)\b|\bchiedimi\b/,
];
// vuole comprarlo o scaricarlo: conta solo ciò che viene prima della descrizione, «un gioco dove devo comprare le mele» si crea
const DESCRIZIONE = / (?:dove|con|che|in cui|nel quale|su|sul|sullo|sulla|sui|sugli|sulle)\b/, NEGOZI = /\b(?:steam|play ?store|app store|tiktok)\b/;
const DA_COMPRARE = /\b(?:ps ?[1-5]|play ?station|play [1-5]|xbox|switch|nintendo|internet|gratis|usato|scatola|regalar\w+|compra\w*|vend\w+|pubblicar\w*|scaric\w+|cost[aio]|consigli\w*|quale)\b|\bper (?:il |la |lo |l')?(?:pc|computer|tablet|telefono|android|iphone)\b/;
const PARLA_DI = /\b(?:era|erano|parte|partono|esiste|piaceva|piacevano|giocavo|giocavamo|ricordo|ricordi|conosco|conosci|pensi|significa|costa|scaricat[oa]|si puo|posso)\b/;

/** I giochi che i modelli pronti non sanno fare: meglio dirlo che far finta di niente. */
const NON_SO = [
  [/\bscacchi(?:era)?\b/, 'gli scacchi'], [/\b(?:di|a|la) dama\b/, 'la dama'], [/\b(?:tris|filetto)\b/, 'il tris'], [/\bsudoku\b/, 'il sudoku'], [/\b(?:memory|di memoria)\b/, 'il memory'], [/\b(?:puzzle|rompicapo)\b/, 'i puzzle'],
  [/\btetris\b/, 'Tetris'], [/\bpac ?man\b/, 'Pac-Man'], [/\b(?:di carte|carte da gioco|briscola|poker|solitario|blackjack|tressette|burraco)\b/, 'i giochi di carte'],
  [/\b(?:di|a) (?:calcio|rigori)\b/, 'il calcio'], [/\b(?:di|a) (?:basket|pallacanestro)\b/, 'il basket'], [/\b(?:di|a) (?:tennis|ping pong|pallavolo)\b/, 'il tennis e la pallavolo'], [/\b(?:di|a) golf\b/, 'il golf'], [/\b(?:di|a) bowling\b/, 'il bowling'], [/\bbiliardo\b/, 'il biliardo'], [/\bflipper\b/, 'il flipper'],
  [/\b(?:picchiaduro|wrestling|di lotta|di boxe)\b/, 'i giochi di lotta'], [/\blabirint[oi]\b/, 'i labirinti'], [/\b(?:di strategia|gestionale|tower defense)\b/, 'i giochi di strategia'],
  [/\b(?:due giocatori|multigiocatore|multiplayer|per due persone|online)\b/, 'i giochi per più persone'], [/\b(?:3d|tre dimensioni|in prima persona)\b/, 'i giochi in 3D'], [/\b(?:super mario|platform|piattaforme)\b/, 'i giochi a piattaforme'],
  [/\b(?:minecraft|fortnite|gta|call of duty|roblox|fifa|pokemon)\b/, 'giochi grandi come quello'],
];

/** «un gioco con una talpa», «creare un gioco con un gatto»: senza un verbo che chiede, vale solo se GOLD ne conosce le parole. Ne può mancare una, dopo un articolo: «un gioco con un armadillo». */
function capito(t) {
  const ignote = paroleEstranee(t).filter((w) => !PAROLE_GIOCO.test(w));
  return !ignote.length || NON_SO.some(([r]) => r.test(t)) || (ignote.length === 1 && new RegExp(`\\b(?:un|uno|una|il|lo|la|l|i|gli|le) ${ignote[0]}\\b`).test(t));
}
function chiaro(testo, t) {
  const domanda = testo.includes('?'), aTe = A_TE.test(minuscolo(testo)), infinito = INFINITO.test(t) && !aTe;
  if (NUOVO.some((r) => r.test(t))) return infinito ? !domanda && !AFFERMA.test(testo) && capito(t) : !domanda || !PER_ME.test(t);
  const sola = semplice(testo).replace(SALUTI, '');
  return SOLO_COSA.test(sola) && !domanda && !PARLA_DI.test(sola) && !AFFERMA.test(testo) && capito(sola);
}

/** → { idea: le parole del proprietario, manca: il tipo di gioco che i modelli pronti non sanno fare, o null } oppure null se non chiede chiaramente un gioco nuovo. */
export function chiedeGioco(scritto) {
  if (typeof scritto !== 'string' || scritto.trim().length > LUNGA) return null;
  const testo = perIntero(scritto);
  const t = semplice(testo).replace(INIZIO, '');
  if (!chiaro(testo, t) || NON_QUI.some((r) => r.test(t)) || DA_COMPRARE.test(t.split(DESCRIZIONE)[0]) || NEGOZI.test(t)) return null;
  return { idea: scritto.trim(), manca: NON_SO.find(([r]) => r.test(t))?.[1] ?? null };
}

// ---- che cosa si dice dopo ----
const elenca = (parti) => (parti.length < 2 ? parti.join('') : `${parti.slice(0, -1).join(', ')} ${/^[eèé]/i.test(parti.at(-1)) ? 'ed' : 'e'} ${parti.at(-1)}`);   // «va più piano ed è notte»
const ESEMPI = 'Per cambiarlo scrivimi che cosa vuoi, per esempio «più veloce» o «metti un cane».';

/** esito: quello di crea_gioco o modifica_gioco, con `racconto`. primo: è il primo gioco della conversazione. manca: da chiedeGioco. */
export function fraseGioco({ ok, testo, racconto }, { primo = false, manca = null } = {}) {
  if (!ok || !racconto) return testo;
  const { titolo, descrizione, comandi, novita, modo } = racconto;
  const dito = comandi && ['piccola', 'senza'].includes(modo) ? comandi.split(':')[0] : comandi, come = dito ? ` ${conPunto(dito)}` : '';   // che cosa si prende l’ha già detto la descrizione
  if (novita) return novita.length ? `Fatto. Adesso ${conPunto(elenca(novita))}` : 'Fatto.';
  if (modo === 'riserva') return `Non sono riuscito a fare quello che hai chiesto. Ti lascio un gioco già pronto: ${titolo}.${come}`;
  const dopo = manca ? `Con l’AI del telefono non so ancora fare ${manca}: ho usato le tue parole in un gioco dei miei. Claude e ChatGPT possono scriverlo da zero.` : primo ? ESEMPI : '';
  return `${titolo} è pronto. ${conPunto(descrizione)}${come}${dopo ? `\n\n${dopo}` : ''}`;
}
