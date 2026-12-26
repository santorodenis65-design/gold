// Le frasi che cambiano il gioco appena fatto: «più veloce», «metti un cane al posto della talpa», «troppi topi».
// Valgono solo se parlano del gioco e se GOLD ne conosce tutte le parole: nel dubbio null, e decide l'AI.
import { aScelta, chiunque } from '../giochi/a-scelta.js';
import { leggiFrase } from '../giochi/frase.js';
import { misureDette } from '../giochi/misure-dette.js';
import { nomeDetto, senzaNome } from '../giochi/nome-detto.js';
import { SENZA_PESO, paroleEstranee, parlaDiGioco, ruoloDetto } from '../giochi/parole.js';
import { generici } from '../giochi/quanto.js';
import { perIntero } from '../giochi/sms.js';
import { nel, parteDelGioco, valoreDi } from '../giochi/vocabolario.js';
import { diceComE } from './cambio-come.js';
import { A_TE, COMANDO, DUE_COSE, chiedeGioco } from './giochi-detti.js';
import { semplice } from './scorciatoie.js';

const LUNGA = 300;
const PRIMA = /^(?:(?:ok|okay|bello|bella|bellissimo|carino|bene|grazie|perfetto|ora|adesso|pero|ma|e|poi|anche|dai|(?:non )?mi piace(?= (?:fallo|rendilo|mettilo|metti|cambia|togli|aggiungi)\b)|mi|me|puoi|potresti|riesci a|riusciresti a|per favore|ancora|un po|un poco|molto|tanto|decisamente) )+/;

// ---- i modi di chiedere un cambio; il testo arriva da semplice() ----
const TANTO = '(?:piu|meno|tropp[oiae]) (?:veloc[ei]|rapid[oi]|lent[oi]|piano|facil[ei]|difficil[ei]|dur[oi]|grand[ei]|gross[oiae]|piccol[oiae]|nemic[oi]|cattiv[oi]|ostacoli|vit[ae]|premi|cose)\\b(?! di\\b(?! cosi$))';   // «più veloce di mia nonna» è un paragone
const FALLO = /^(?:fallo|farlo|rendilo|renderlo|trasformalo|trasformarlo|fammelo|cambialo|cambiarlo|modificalo|modificarlo|mettilo|ambientalo|lo (?:vorrei|voglio|fai|rendi|metti|puoi (?:fare|rendere))) (?=\S)/;
const CHIAMALO = /^(?:chiamalo|chiamarlo|intitolalo|intitolarlo|rinominalo|rinominarlo) \S/, TELEFONA = /[Cc]hiama(?:lo|rlo)\s+(?:in\s+)?(?:quando|se|prima|tra|fra|e|stasera|stamattina|oggi|domani|ufficio|di nuovo|col)\b/;   // «chiamalo quando puoi»: solo in minuscolo, «Quando Piove» è un nome
const QUANTO = new RegExp(`^${TANTO}`), RENDI = new RegExp(`^(?:fai|rendi|fammi|metti) (?:che )?(?:il|lo|la|l|i|gli|le) .*\\b${TANTO}`);
const SONO_TROPPI = /^(?:il|lo|la|l|i|gli|le) \S+(?: \S+)? (?:sono|e|va|vanno) (?:tropp[ie]$|poch[ie]$|troppo \S+$)/, SVELTO = /^(?:rallentalo|velocizzalo|acceleralo|(?:rallenta|velocizza|accelera)(?: (?:il gioco|tutto|un po))*)$/;
const VITE = /^(?:dammi|dacci|voglio|vorrei) (?:(?:un|una|solo|ancora|altr[ae]|un altra|piu|meno|\d|due|tre|quattro|cinque) )+vit[ae](?: (?:in piu|in meno|extra|sola))?$/;
const VORREI = new RegExp(`^(?:vorrei|voglio) (?:(?:che (?:il gioco )?(?:sia|fosse|diventi|diventasse|vada|andasse) )?(?:un po |ancora )?${TANTO}|.*\\b(?:al posto d|invece d|come (?:nemic|cattiv|protagonist))|(?:che )?(?:il|lo|la|l|i|gli|le) .*(?:${TANTO}|\\b(?:cattiv\\w|protagonist\\w|sia|siano|fosse|fossero)\\b))`);
const FARE_ALTRO = /^(?:vorrei|voglio) (?!mettere|metterci|aggiungere|togliere|cambiare|sostituire|avere)\w+(?:are|ere|ire)\b/;   // «vorrei mangiare pesce invece della carne»
const CON_LE_COSE = /^(?:metti(?:ci)?|mettere|metterci|aggiungi(?:ci)?|aggiungere|togli|togliere|leva|levare|sostituisci|sostituire|cambia|cambiare|modifica|modificare|invece d\S+|al posto d\S+|nel gioco) \S/;
const SCAMBIO = /^(?:un|uno|una|il|lo|la|l|i|gli|le|dei|degli|delle) \S+(?: \S+)? (?:al posto|invece) d\S+(?: \S+)?$/;   // «le mele al posto delle ossa»
const DEVE = /^(?:il|lo|la|l|i|gli|le)\b.* dev(?:e|ono) \S/, NEL_GIOCO = /\b(?:nel|del) gioco\b/;   // da sola «il cane deve prendere le pillole» parla di un cane vero
const OGNI = /^(?:ogni|dopo|quando (?:ne )?(?:prendo|raccolgo|mangio)) (?:\d{1,4}|due|tre|quattro|cinque|sei|sette|otto|nove|dieci|quindici|venti) |^ogni tanto /;

// ---- ciò che lascia la parola all'AI ----
const COMMENTO = /(?:^|[^\p{L}])(?:è|e['’`´])\s+(?!(?:\S+\s+){0,2}troppo(?!\p{L}))/iu, SENZA_ACCENTO = /\b(?:ora|adesso|cosi|si|no|pero|ma|che|gioco) e (?:piu|meno)\b/;   // «ora è più facile» è un commento, «è troppo facile» una richiesta
const NON_E_GIOCO = /\b(?:sveglia|timer|promemoria|calendario|appuntamento|impegno|volume|luminosita|torcia|suoneria|wi ?fi|bluetooth|messaggio|e?mail|sms|telefonata|foto|app|file|cartella|python|conversazione|memoria|chiave|password|lista|note?|telefono|tablet|computer|pc|internet|batteria|schermo|tastiera|argomento|lingua|sapere|storia)\b|\b(?:\d+|in) (?:euro|dollari|sterline)\b/;
const SOLO_MUSICA = /^(?:metti|mettere|aggiungi|aggiungere) (?:la |una |un po di |della )?(?:musica|canzon[ei])$/, CON_CALMA = /\bcon calma\b/;   // può voler dire la musica del telefono
const DA_UN_POSTO = /^(?:togli|togliere|leva|levare)\b.*\b(?:dal|dallo|dalla|dai|dagli|dalle|dall)\b(?! gioco)/;   // «togli il cane dal letto»
const DA_CAMBIARE = /^(?:cambia|cambiare|sostituisci|sostituire|modifica|modificare)\b/, CON_CHE_COSA = /\b(?:con|in|al posto|invece)\b/;

/** true se GOLD conosce tutte le parole. In uno scambio può mancargliene una, dopo un articolo: «metti un armadillo al posto della talpa». */
function capito(t) {
  if (/ (?:fai|rendi)$/.test(t)) return false;   // «metti il cuore in quello che fai»
  const ignote = paroleEstranee(t).filter((w) => !SENZA_PESO.has(w));
  return !ignote.length || (ignote.length === 1 && /\b(?:al posto|invece) d/.test(t) && new RegExp(`\\b(?:un|uno|una|il|lo|la|l|i|gli|le) ${ignote[0]}\\b`).test(t));
}
function conLeCose(t) {
  if (!CON_LE_COSE.test(t) || SOLO_MUSICA.test(t) || DA_UN_POSTO.test(t)) return false;
  return !DA_CAMBIARE.test(t) || CON_CHE_COSA.test(t) || !leggiFrase(t).some((p) => p.cosa);   // «cambia la talpa»: con che cosa?
}

// ---- solo quantità di cose: «più topi e meno carote», «ci sono troppi ragni» ----
const QUANTI = /^(?:piu|meno|tropp[oiae]|altr[ie]|(?:tant|poch|molt)issim[ie]|raddoppia|dimezza|abbastanza)$/, IN_FRASE = /^(?:tant|molt|poch)[ie]$/, CHIEDE = /\b(?:voglio|vorrei|dammi|aggiungi|metti|servono)\b/;
const LEGGERE = new Set('il lo la l i gli le un po di d dei degli delle del dello della e ed ci sono vogliono servono mancano voglio vorrei dammi non in'.split(' '));
function soloQuantita(t) {
  const frase = leggiFrase(t), dentro = new Set(frase.flatMap((p, i) => (p.cosa || generici(p) ? Array.from({ length: p.quante }, (_, k) => i + k) : [])));
  const quanti = (p, i) => QUANTI.test(p.w) || (IN_FRASE.test(p.w) && (/^poch/.test(p.w) ? frase[i - 1]?.w === 'sono' : CHIEDE.test(t)));   // «ci sono tanti ragni» è un commento, «ci sono pochi ragni» no
  return dentro.size > 0 && frase.some(quanti) && frase.every((p, i) => dentro.has(i) || quanti(p, i) || LEGGERE.has(p.w));
}
/** «ogni 10 secondi piovono ossa», «quando prendo 5 ossa arriva lo scudo»: dopo quanto, e che cosa succede. */
const conRegola = (t) => OGNI.test(t) && leggiFrase(t).some((p) => valoreDi('allora', p.w) !== undefined || nel('arriva', p) || nel('vita', p));

const CAMBIA = /^(?:cambia(?:re|mi)?|modifica(?:re)?|sostituisci|sostituire)\b/, INTORNO = new Set('voglio vorrei metti mettici mettilo ambientalo spostalo dammi fai usa in con il lo la l i gli le un uno una dei degli delle e'.split(' '));
/** «cambia i nemici», «cambia il cane», «un altro posto», «nemici diversi»: qualcosa di questo gioco, senza dire con che cosa. «cambia la lampadina» solo se nel gioco c'è una lampadina. */
function cambiaEBasta(t, scelte) {
  const frase = leggiFrase(t), { campi, parole } = aScelta(frase, scelte ? ruoloDetto(scelte) : scelte === null ? (p) => (p.cosa ? undefined : chiunque(p)) : chiunque);
  return campi.size > 0 && (CAMBIA.test(t) || frase.every((p, i) => parole.has(i) || INTORNO.has(p.w)));
}
const quanteOCome = (t) => QUANTO.test(t) || RENDI.test(t) || SONO_TROPPI.test(t) || soloQuantita(t);
const chiaro = (t, scelte) => cambiaEBasta(t, scelte) || quanteOCome(t) || VITE.test(t) || (VORREI.test(t) && !FARE_ALTRO.test(t)) || conLeCose(t) || SCAMBIO.test(t) || SVELTO.test(t) || conRegola(t) || (DEVE.test(t) && NEL_GIOCO.test(t) && leggiFrase(t).filter((p) => p.cosa).length > 1);

// ---- parla di questo gioco, o di un'altra cosa? scelte: la scheda del gioco, null se non si conosce ----
const nelGioco = (scelte, c) => ['giocatore', 'buono', 'cattivo'].some((k) => scelte[k]?.emoji === c.emoji);
const DESCRIVE = new RegExp(`^(?:vorrei|voglio) (?:che )?(?:il|lo|la|l|i|gli|le) .*(?:${TANTO}|\\b(?:sia|siano|fosse|fossero)\\b)`), SCAMBIA = /\b(?:al posto|invece) d/;
const CHI = '(?:il|lo|la|l|i|gli|le) (?:(?:mi[oa]|miei|mie|tu[oa]|tuoi|tue|nostr[oaie]) )?(\\S+)';
const SOGGETTO = new RegExp(`^(?:(?:fai|rendi|fammi|metti|vorrei|voglio) (?:che )?)?${CHI}`), AL_CONTRARIO = new RegExp(`^${TANTO} ${CHI}`), NEL_SUO = /^(?:gioco|giochino|videogioco|livell[oi]|partita|velocita|difficolta|vite|premi|nemic[oi]|cattiv[oi]|ostacol[oi]|pericol[oi]|protagonist\w|personaggi\w*|sfondo)$/;
/** «la scuola è troppo difficile», «rendi la vita più facile», «troppo difficile la vita»: si dice com'è una cosa che nel gioco non c'è. «i ragni sono troppo veloci» parla del gioco. */
function soggettoFuori(t, scelte) {
  const contrario = AL_CONTRARIO.exec(t);
  if (SCAMBIA.test(t) || !(contrario || RENDI.test(t) || SONO_TROPPI.test(t) || DESCRIVE.test(t))) return false;
  const chi = (contrario ?? SOGGETTO.exec(t))?.[1] ?? '', cosa = leggiFrase(chi)[0]?.cosa;
  if (NEL_SUO.test(chi) || parteDelGioco(scelte?.meccanica ?? null, chi)) return false;
  return !cosa || Boolean(scelte && !nelGioco(scelte, cosa));
}
/** Chi vuole togliere una cosa che nel gioco non c'è, o ne dice quante o com'è, non parla del gioco: «vorrei una pizza invece del sushi», «ogni tanto arriva un gatto». */
function parlaDAltro(t, scelte) {
  if (soggettoFuori(t, scelte)) return true;
  if (!scelte) return false;
  const dopo = /\b(?:al posto|invece) d(?:i |el |ello |ella |ei |egli |elle |ell'|')(.+)$/.exec(t)?.[1];
  if (dopo) { const cosa = leggiFrase(dopo)[0]?.cosa; return Boolean(cosa) && !nelGioco(scelte, cosa); }
  if (!quanteOCome(t) && !/^ogni tanto /.test(t)) return false;
  const frase = leggiFrase(t), nuova = frase.findIndex((p) => nel('metti', p)), detta = (p, i) => p.cosa && !p.altrove && (!generici(p) || p.w === 'traffico') && !parteDelGioco(scelte.meccanica, p.w) && (nuova < 0 || i < nuova);   // «più veloce e metti un gatto»: il gatto è nuovo
  const cose = frase.filter(detta);
  return cose.length > 0 ? cose.every((p) => !nelGioco(scelte, p.cosa)) : /^ogni tanto /.test(t) && !frase.some(generici);
}
const semplicissimo = (testo) => testo.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '');

// ---- tornare alla versione di prima: «annulla», «torna com'era», «era meglio prima» ----
const COME_PRIMA = "(?:come (?:era )?prima|com'era(?: prima)?|a (?:come (?:era )?|com'era )?prima|(?:(?:al|alla|il|la|quello|quella) )?(?:gioco |versione )?(?:di prima|precedente)|indietro)";
const RITORNO = new RegExp(`^(?:${[
  "annulla(?:re|lo|la)?(?: (?:tutto|(?:(?:il|la|quest[oa]) |l')?(?:ultim[oa] )?(?:modifica|cambio|cambiamento)|quello che hai (?:fatto|cambiato)))?",
  `(?:torna(?:re)?|ritorna|rimettilo|rimetterlo|rimetti(?: il gioco| tutto)?|rifallo|fallo(?: tornare)?|riportalo|ripristina(?:lo)?|ridammi|rivoglio|rivorrei|voglio|vorrei) ${COME_PRIMA}`,
  'ripristina(?:lo)?(?: il gioco)?',
  "(?:era|mi piaceva|lo preferivo|preferivo)(?: (?:molto|di piu|piu|bello|meglio))* (?:prima|quell[oa] di prima|com'era(?: prima)?)",
  'prima (?:era|mi piaceva) (?:molto )?(?:meglio|di piu|piu bello)',
].join('|')})$`);
const SCONTENTO = /^(?:(?:no+|ok|ma|e|dai|scusa|aspetta|(?:e )?peggio|cosi|allora|non mi piace(?: (?:cosi|piu|affatto|per niente))?|puoi|potresti|per favore|ti prego) )+/, CORTESIA = / (?:per favore|grazie|dai|ti prego)$/;

/** Il proprietario rivuole il gioco com'era prima dell'ultimo cambio? Vale solo se si sta parlando di un gioco. */
export function chiedeRitorno(scritto) {
  if (typeof scritto !== 'string' || scritto.trim().length > LUNGA) return false;
  return RITORNO.test(semplice(perIntero(scritto)).replace(SCONTENTO, '').replace(CORTESIA, ''));
}

const PEZZI = /[,;:.!?\n]+|\s(?:e|ed|poi|dopo|intanto|infine|ma|però|pero|anche|oppure|o)(?=\s)/iu;
const delGioco = (pezzo) => chiedeCambio(pezzo) !== null || !paroleEstranee(semplice(pezzo)).length;
/** true se tutto il messaggio parla del gioco: cambiato quello, non resta altro da fare né da dire. Nel dubbio false. */
export function soloIlGioco(scritto) {
  const pezzi = scritto.split(PEZZI).map((p) => p.trim()).filter(Boolean);
  const t = semplice(scritto);
  return !COMANDO.test(t) && !/\b(?:telefono|cellulare|schermo|app)\b/.test(t) && (pezzi.length < 2 || pezzi.every(delGioco));
}

/** Le parole del proprietario, come le ha scritte, se chiedono di cambiare il gioco appena fatto; altrimenti null. scelte: la scheda di quel gioco; null se non ne ha una; niente se non la si è ancora letta, e allora passa anche ciò che dipende dalla scheda. */
export function chiedeCambio(scritto, scelte) {
  if (typeof scritto !== 'string' || scritto.trim().length > LUNGA || chiedeGioco(scritto)) return null;
  const testo = misureDette(perIntero(scritto)), intero = semplice(testo).replace(/\bpo'/g, 'po '), t = intero.replace(PRIMA, '');
  if (DUE_COSE.test(t) || NON_E_GIOCO.test(t) || CON_CALMA.test(t) || COMMENTO.test(testo.normalize('NFC')) || SENZA_ACCENTO.test(intero)) return null;
  if (diceComE(t, FALLO)) return scritto.trim();
  const nome = nomeDetto(testo), resto = nome ? semplice(senzaNome(testo)).replace(PRIMA, '') : t, sulGioco = Boolean(nome) || parlaDiGioco(resto);
  if (!sulGioco || !capito(resto) || parlaDAltro(resto, scelte ?? null)) return null;
  if (CHIAMALO.test(t)) return nome && !TELEFONA.test(testo) ? scritto.trim() : null;
  return FALLO.test(t) || ((!testo.includes('?') || A_TE.test(semplicissimo(testo))) && chiaro(t, scelte)) ? scritto.trim() : null;
}
