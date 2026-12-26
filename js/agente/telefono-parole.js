// L'AI del telefono è piccola: a volte scrive "Ho acceso la torcia", o scrive la chiamata come testo, senza usare lo strumento.
// Qui si riconosce dalla prima frase; telefono.js butta quella risposta e la obbliga a usarlo davvero.
// Obbligarla fa succedere qualcosa sul telefono: vale solo se il proprietario ha chiesto di fare. Nel dubbio la risposta resta com'è.

const COSE = "(?:torcia|luce|volume|audio|luminosita|schermo|sveglia|timer|gioco|chiamata|numero|promemoria)";
const FATTE = '(?:acces|spent|impostat|regolat|alzat|abbassat|avviat|mess|creat|cambiat|modificat)[oa]';
const INIZIO = "^(?:(?:ok|okay|certo|certamente|va bene|d'accordo|perfetto|subito|ecco fatto)[\\s,.:!]+)*";
const VANTI = [
  'ho (?:appena |gia )?(?:acceso|spento|impostato|regolato|alzato|abbassato|aperto|avviato|chiamato|memorizzato|salvato|segnato|annotato)\\b',
  `ho (?:appena |gia )?(?:messo|creato|cambiato|modificato|preparato|composto) (?:il |lo |la |l'|un |una )(?:nuov[oa] )?${COSE}\\b`,
  '(?:sto )?(?:accendendo|spegnendo|impostando|regolando|alzando|abbassando|aprendo|avviando|chiamando)\\b',
  "(?:accendo|spengo|imposto|regolo|alzo|abbasso|apro|avvio|chiamo) (?:subito |ora |adesso )?(?:il |lo |la |l'|i |le |un |una )",
  '(?:aprir|aper|accender|spegner|imposter|regoler|alzer|abbasser|avvier|chiamer)o\\b',
  '(?:fatto|ricordato|memorizzato|salvato|segnato|annotato|acceso|spento|impostato)(?=[.:!,]|$)',
  '(?:me )?(?:lo |la |ne |li )(?:ricordero|memorizzo|annoto|segno|terro a mente)\\b',
  `(?:il |lo |la |l')${COSE}\\b[^.!?\\n]{0,40} e stat[oa] ${FATTE}\\b`,
  `(?:il |lo |la |l')${COSE} e stat[oa] ${FATTE}\\b`,
].map((v) => new RegExp(INIZIO + v));

// "Ricordo che…" è un vanto solo se il proprietario ha chiesto di ricordare: se ha fatto una domanda può essere la risposta
const DA_RICORDARE = /\b(?:ricorda(?:t[ie]|mi)?|tieni a mente|segnat[ie]|segna|memorizza|non dimenticare)\b/;
const RICORDO = new RegExp(`${INIZIO}(?:ricordo|terro a mente|prendo nota|ne tengo conto)\\b`);

// Chiede un testo: quello che l'AI scrive non parla di lei
const CHIEDE_TESTO = /^(?:(?:mi|puoi|potresti|sai)\s+)*(?:tradu|scriv|riscriv|corregg|riassum|raccont|spieg|descriv)|\b(?:traduci|traduzione|si dice|significa|vuol dire|messaggio|lettera|e-?mail|poesia|frase|racconto|storia)\b|\b(?:al|in) (?:passato|presente|futuro|plurale|singolare|maschile|femminile|inglese|italiano|francese|spagnolo|tedesco|latino|rima)\b/;
const SI_LAMENTA = /\bnon (?:me |ce )?(?:l'|lo |la )?hai\b/;
// "che", "quando", "hai…": vuole sapere, non far fare
const VUOLE_SAPERE = /^(?:(?:e|ma|ok|scusa|allora|senti|no)[\s,]+)*(?:a che|in che|da quando|che|cosa|come|quando|quant[oaie]|qual[ei]?|chi|dove|perche|dimmi|sai se)\b|\b(?:hai|avevi)\b/;
const VERBI = new RegExp(`\\b(?:${[
  '(?:ri)?accend\\w*', 'spegn\\w*', 'mett(?!en)\\w*', 'impost(?:a|i|ami|are|o)', 'regol(?:a|i|ami|are)', 'alz(?:a|i|ami|are)', 'abbass(?:a|i|ami|are)', 'aument(?:a|i|ami|are)', 'diminui\\w*', 'riduci\\w*',
  'apr(?:i|imi|ire)', 'avvia\\w*', 'lancia\\w*', 'chiam(?:a|i|ami|are)', 'telefona\\w*', 'componi', 'comporre', 'crea(?:mi|re)?', 'crei', 'inventa\\w*', 'fa(?:i|mmi|cci|re|llo|lla)', 'cambi(?:a|ami|are)?', 'modifica\\w*',
  'mi svegli', 'svegliami', 'svegliarmi', 'segna(?:ti|mi|re|telo)?', 'annota\\w*', 'salva(?:mi|re|lo|la)?', 'attiva\\w*', 'disattiva\\w*', 'ferma\\w*',
].join('|')})\\b`);
const COSE_DA_FARE = /\b(?:torcia|luce|buio|volume|audio|suoneria|luminosita|schermo|sveglia|timer|gioco|promemoria|voglio|vorrei|mi serve|ho bisogno|dammi|piu|meno)\b/;
const DICE_SI = /^(?:si|ok|okay|certo|va bene|vai|dai|procedi|esatto|confermo|perfetto|volentieri)\b.{0,20}$/;

// Per queste cose non ha uno strumento: obbligarla a usarne uno ne farebbe succedere un'altra, come mettere la sveglia che doveva togliere
const NON_SA = /\b(?:(?:annulla|dimentica|scorda|cancell|elimin|disinstall|install|scaric|colleg|connett|riavvi|blocc|sblocc|chiud|scatt|fotograf|registr|aggiorn|spost|rinomin|inoltr|attiv|disattiv|togli)\w*|mand(?:a|ami|agli|alo|ala|are)|invi(?:a|ami|agli|alo|are)|spedisci\w*)\b/;
const PARTICIPI = '(?:annullat|dimenticat|cancellat|eliminat|disinstallat|installat|scaricat|collegat|conness|riavviat|bloccat|sbloccat|chius|scattat|fotografat|registrat|aggiornat|spostat|rinominat|inoltrat|mandat|inviat|spedit|attivat|disattivat|tolt|rimoss)';
const FINTE = [`ho (?:appena |gia )?${PARTICIPI}[oaie]\\b`, '(?:sto )?(?:annullando|cancellando|eliminando|disinstallando|installando|scaricando|collegando|connettendo|riavviando|bloccando|chiudendo|inviando|mandando|attivando|disattivando)\\b',
  `(?:il |lo |la |l'|i |gli |le |tutt[ei] )?[^.!?\\n]{0,40}(?:e stat[oa]|sono stat[ie]) ${PARTICIPI}[oaie]\\b`, 'fatto(?=[.:!,]|$)'].map((v) => new RegExp(INIZIO + v));

const semplice = (t) => t.toLowerCase().replace(/[’`´]/g, "'").normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim();

/** Il proprietario ha chiesto di fare qualcosa? prima: l'ultima frase dell'AI, perché un "sì" risponde a quella. */
export function chiedeDiFare(domanda, prima = '') {
  const d = semplice(domanda);
  if (DA_RICORDARE.test(d) || SI_LAMENTA.test(d)) return true;
  if (CHIEDE_TESTO.test(d) || VUOLE_SAPERE.test(d)) return false;
  return VERBI.test(d) || (!d.endsWith('?') && COSE_DA_FARE.test(d)) || (DICE_SI.test(d) && prima.trim().endsWith('?'));
}

/** Il proprietario ha chiesto una cosa per cui non c'è uno strumento, e lei dice di averla fatta. Da chiedere solo quando non ne ha usato nessuno. */
export function fingeDiSaperlo(testo, domanda) {
  const d = semplice(domanda), frase = /^[^.!?\n]*[.!?\n]?/.exec(semplice(testo))[0];
  return NON_SA.test(d) && !CHIEDE_TESTO.test(d.replace(/\bmessaggio\b/, '')) && !VUOLE_SAPERE.test(d) && !frase.endsWith('?') && !/\bnon\b/.test(frase) && FINTE.some((v) => v.test(frase));
}

/** nomi: gli strumenti che poteva usare. true se dice di aver agito, o scrive una chiamata come testo. Da chiedere solo quando non ne ha usato nessuno. */
export function parlaSenzaFare(testo, nomi, domanda, prima = '') {
  const t = semplice(testo);
  if (nomi.length && new RegExp(`^(?:<\\s*(?:${nomi.join('|')})\\b|(?:call:\\s*)?(?:${nomi.join('|')})[({])`).test(t)) return true;
  const [, frase, segno] = /^([^.!?\n]*(?:[.!](?=\s*(?:ho|sto)\s)[^.!?\n]*)?)([.!?\n]?)/.exec(t);
  if (segno === '?' || /\bnon\b/.test(frase) || !chiedeDiFare(domanda, prima)) return false;
  return VANTI.some((v) => v.test(frase + segno)) || (RICORDO.test(frase) && DA_RICORDARE.test(semplice(domanda)));
}
