// Il nome che il proprietario dà a un gioco: «chiamalo Notte Nera», «un gioco che si chiama Luna Storta con un gatto».
import { TITOLO_MASSIMO, ripulisci } from './testi.js';

// ---- tra virgolette ----
const TRA_VIRGOLETTE = /["“«]([^"”»]{2,60})["”»]/g;
const ALTRO = /(?:(?<!\p{L})(?:tipo|come|stile|simile a|scritt[ae]|parol[ae]|frase|verso|(?:dic|url|grid|scriv|cant|ripet|rispond)\p{L}*))\s*:?\s*$/iu;   // «tipo "snake"», «un gatto che dice "miao"»
const NOMINA = /(?:chiam|intitol|rinomin|titolo|nome)[^.,;!?"”»]{0,24}$/i;
/** Le virgolette servono anche per altro: un nome viene dopo «chiamalo» o «gioco», oppure ha la maiuscola. */
function virgolettato(testo) {
  for (const m of testo.matchAll(TRA_VIRGOLETTE)) {
    const prima = testo.slice(0, m.index), nome = m[1].trim(), maiuscola = /^\P{L}*\p{Lu}/u.test(nome);
    if (!ALTRO.test(prima) && (maiuscola || NOMINA.test(prima) || (/(?:^|\bgioco)\s*:?\s*$/i.test(prima) && nome.includes(' ')))) return nome;
  }
  return '';
}

// ---- senza virgolette ----
const DOPO = '\\s*:?\\s+([^,.;:!?\\n]{2,60})';
const CHIAMALO = '(?:chiama|chiamar|rinomina|rinominar|intitola|intitolar)l[oa](?:\\s+in)?', CAMBIA_NOME = 'cambia\\S*\\s+(?:il\\s+)?(?:titolo|nome)(?:\\s+(?:al|del|di questo)\\s+gioco)?(?:\\s+(?:in|a|con))?';
const COMANDI = [CHIAMALO, CAMBIA_NOME].map((c) => new RegExp(`${c}${DOPO}`, 'i')), SI_CHIAMA = '(?:(?:che\\s+)?si\\s+chiam[ai]|chiamat[oa]|intitolat[oa]|(?:(?:dal|di|con\\s+il|metti\\s+(?:come|il)|il)\\s+)?(?:titolo|nome)(?:\\s+(?:in|a|è|sia|deve\\s+essere|diventa))?)';
const FINO_AL_NOME = new RegExp(`(?:${CHIAMALO}|${CAMBIA_NOME}|${SI_CHIAMA})\\s*:?\\s*["“«]?$`, 'i');
const NOMINATO = new RegExp(`(?:si\\s+chiam[ai]|gioco\\s+di\\s+nome|chiamat[oa]|intitolat[oa]|titolo(?:\\s+(?:in|a|è|sia|deve\\s+essere|diventa))?)${DOPO}`, 'i');
// ---- dove il nome finisce e la frase ricomincia ----
const E_POI = 'e (?:fallo|rendilo|mettilo|metti|mettici|aggiungi|togli|cambia|fai|poi|più|piu|meno|che)', E_VERBO = 'e (?:prend|raccogl|evit|salt|spar|mangi|corr|dev|scapp|vol|cerc|rub|insegu|cattur|combatt|schiv|nuot|guid|v(?:a|uole)(?=\\s))\\p{L}*';
const finoA = (parole) => new RegExp(`\\s+(?:${parole})(?=\\s|['’]|$).*$`, 'iu');
const FINE_COMANDO = finoA(`ma|${E_POI}`);
const RICOMINCIA = `con (?:un|una|uno|il|lo|la|i|gli|le|l['’]|tre|due|più|piu|meno)|che|dove|in cui|nel quale|ma|${E_POI}|e con|${E_VERBO}`, FINE = finoA(RICOMINCIA), FINE_PERSONAGGIO = finoA(`${RICOMINCIA}|contro`);
/** «un gioco che si chiama Gatti contro Cani» è il titolo; «una fata chiamata Lilli contro i draghi» è il nome della fata. */
const delGioco = (m, testo) => /^(?:intitol|titolo|gioco)/i.test(m[0]) || /\bgioco(?:\s+\S+)?(?:\s+che)?\s*$/i.test(testo.slice(0, m.index));
const CORTESIE = /\s*\b(?:per favore|per piacere|per cortesia|grazie(?: mille)?|adesso|subito)\s*$/i;
const NON_E_UN_NOME = /^(?:(?:tu|adesso|ora|subito|dopo|pure|domani|così|cosi|bene|meglio)\b|come (?:vuoi|ti pare|preferisci|quello)|(?:in )?un altr[oa]\b|per |al (?:telefono|cellulare|lavoro)|a casa|decidi|sceglil|scegli|deciso da te|più |piu |meno |simpatic|deve |con |che |(?:al|del|di questo) gioco )/i;
const PARLA_D_ALTRO = /^(?:quando (?:puoi|vuoi|hai|riesci|è|sei|arriv|torn|finisc|esc)|se (?:puoi|vuoi|riesci|hai|ti)\b|prima (?:che|di|possibile)\b|(?:tra|fra) (?:un|una|due|tre|cinque|dieci|\d+|poco|qualche)\b|e (?:dig|dil|chied|fagl|dic)|(?:stasera|stamattina|oggi|ufficio|di nuovo|col)\b)/;   // «chiamalo quando puoi»: solo in minuscolo. «Quando Piove» e «tra le stelle» sono nomi
const GIUDIZIO = /^(?:tropp|molto |un po|non |brutt|bell|lung|cort|sbagliat|stran|noios|banal|scem|stupid|orribil|orrend)/;   // «il titolo è troppo lungo»: solo in minuscolo, «Bello e Brutto» è un nome
const SUBITO_DOPO = /(?:titolo|nome|gioco)\s+$/i, LEGA = /^(?:ed?|o|ma|poi|che|se|per|perch[eé]|non|senza|quando|(?:al|del)(?:l[oae]|l['’])?|a[ig]|agli|de[ig]|degli)(?!\p{L})/u;   // «cambia il titolo e metti più ragni», «cambia nome al contatto»: senza «in» il nome non c’è. Solo in minuscolo, «Al Capone» è un nome

/** Solo il nome, com'è scritto nella frase, oppure ''. Chi rinomina dice il nome fino in fondo: «chiamalo il gatto con gli stivali». */
export function nomeDetto(testo) {
  if (typeof testo !== 'string') return '';
  const virgolette = virgolettato(testo);
  if (virgolette) return virgolette;
  const comando = COMANDI[0].exec(testo) ?? COMANDI[1].exec(testo), trovato = comando ?? NOMINATO.exec(testo), detto = trovato?.[1].trim() ?? '', gioco = Boolean(comando) || !trovato || delGioco(trovato, testo);
  if (comando && LEGA.test(detto) && SUBITO_DOPO.test(comando[0].slice(0, -comando[1].length))) return '';
  const corto = detto.replace(comando ? FINE_COMANDO : gioco ? FINE : FINE_PERSONAGGIO, ''), resto = detto.slice(corto.length);
  const nome = (!comando && (gioco || !/^\s+contro\b/i.test(resto)) && /^\p{Lu}/u.test(detto) && /\p{Lu}\p{Ll}/u.test(resto) && !new RegExp(`^\\s+(?:${E_VERBO}|${E_POI})`, 'iu').test(resto) ? detto : corto).replace(CORTESIE, '');   // «Il Gatto e la Luna»: le maiuscole dicono che continua
  return NON_E_UN_NOME.test(`${nome} `) || (comando ? PARLA_D_ALTRO : GIUDIZIO).test(nome) ? '' : nome;
}
const SOSPESE = / (?:IL|LO|LA|I|GLI|LE|UN|UNO|UNA|E|A|DI|DA|IN|CON|SU|PER|TRA|FRA|(?:DE|NE|SU|DA|A)(?:L|I|GLI|LLO|LLA|LLE))$/;
/** Un titolo tagliato non finisce con «con gli». */
const senzaCoda = (t) => (SOSPESE.test(t) ? senzaCoda(t.replace(SOSPESE, '')) : t);
/** Il nome in maiuscolo, corto quanto serve ai LED, oppure ''. */
export function titoloDetto(testo) {
  const nome = nomeDetto(testo), titolo = ripulisci(nome, TITOLO_MASSIMO);
  return titolo.length < ripulisci(nome, 99).length ? senzaCoda(titolo) : titolo;
}
/** La richiesta senza il nome e senza il «chiamalo» che lo dà: «mettilo di notte e chiamalo Talpa Matta» non chiede una talpa. */
export function senzaNome(testo) {
  const nome = nomeDetto(testo), dove = nome ? testo.indexOf(nome) : -1;
  return dove < 0 ? testo : `${testo.slice(0, dove).replace(FINO_AL_NOME, ' ')} ${testo.slice(dove + nome.length).replace(/^\s*["”»]/, '')}`;
}
