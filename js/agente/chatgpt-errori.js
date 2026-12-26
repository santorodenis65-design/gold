// Dagli errori di OpenAI a una frase per il proprietario, e quando vale la pena riprovare da soli.

const CREDITO = 'Il credito OpenAI è finito. Ricaricalo sul sito di OpenAI, poi riprova.';
/** Codici che hanno una frase loro. Nessuno di questi si riprova da solo. */
const NOTI = Object.freeze({
  credit_balance_exhausted: CREDITO,
  billing_not_active: 'I pagamenti del tuo account OpenAI non sono attivi. Attivali sul sito di OpenAI.',
  api_key_spend_limit_exceeded: 'Questa chiave OpenAI ha raggiunto il tetto di spesa del mese. Puoi alzarlo sul sito di OpenAI.',
  project_spend_limit_exceeded: 'Il progetto OpenAI ha raggiunto il tetto di spesa del mese. Puoi alzarlo sul sito di OpenAI.',
  organization_spend_limit_exceeded: 'Il tuo account OpenAI ha raggiunto il tetto di spesa del mese. Puoi alzarlo sul sito di OpenAI.',
  organization_usage_limit_exceeded: 'Hai raggiunto il limite mensile che OpenAI assegna al tuo account. Intanto puoi usare un’altra AI.',
  misalignment_policy_violation: 'OpenAI ha fermato questa conversazione per un controllo di sicurezza. Non ripeto nulla: controlla le ultime azioni fatte e apri una nuova conversazione.',
  model_not_found: 'Questo modello non è disponibile per la tua chiave. Scegline un altro nelle opzioni.',
  context_length_exceeded: 'La conversazione è troppo lunga per ChatGPT. Aprine una nuova per continuare.',
  compaction_model_incompatible: 'Questa conversazione è stata riassunta da un altro modello, e quello scelto non riesce a leggerla. Torna al modello di prima nelle opzioni, oppure apri una conversazione nuova.',
  invalid_prompt: 'OpenAI ha rifiutato questa richiesta. Prova a scriverla in un altro modo.',
  voce_sconosciuta: 'ChatGPT ha mandato qualcosa che questa versione di GOLD non conosce, quindi mi sono fermato. Aggiorna GOLD, oppure usa un’altra AI.',
  non_salvata: 'Non riesco a salvare la conversazione, quindi non ho eseguito l’azione. Libera un po’ di spazio e riprova.',
  altra_versione: 'Questa conversazione viene da un’altra versione di GOLD. Aprine una nuova per continuare con ChatGPT.',
});
const INTERNO = 'Qualcosa non ha funzionato dentro GOLD. Non dipende da te: riprova, oppure apri una conversazione nuova.';
const RIFIUTI = new Set(['misalignment_policy_violation', 'invalid_prompt']);
/** Guasti passeggeri: arrivano come codice anche dentro il flusso, dove lo stato HTTP non c'è. */
const PASSEGGERI = Object.freeze({
  rate_limit_exceeded: 'Troppe richieste in poco tempo.',
  slow_down: 'Troppe richieste in poco tempo.',
  server_is_overloaded: 'ChatGPT adesso è molto occupato.',
  server_error: 'ChatGPT ha un problema temporaneo.',
});

export const INTERROTTA = 'La risposta si è interrotta a metà: il testo è incompleto. Riprova.';
export const FERMATA = 'Operazione interrotta.';
const ATTESA_MASSIMA = 60_000;

/** Un errore nostro, con un codice come quelli di OpenAI. */
export const erroreChatgpt = (code, message = code, altro = {}) => Object.assign(new Error(message, { cause: altro.cause }), { code });

const di = (motivo, breve, riprova = false) => ({ motivo, breve, testo: riprova ? `${breve} Aspetta un momento e riprova.` : breve, riprova });
const guasto = (breve, riprova) => di('guasto', breve, riprova);

function perStato(errore) {
  const { status } = errore;
  const messaggio = String(errore.message ?? '');
  if (status === 401) {
    return guasto(/no key saved/.test(messaggio) ? 'Manca la chiave di ChatGPT. Aggiungila nelle opzioni.'
      : 'La chiave di ChatGPT non è valida o è stata revocata. Inseriscila di nuovo nelle opzioni.');
  }
  if (status === 403 && /country|region|territory/i.test(messaggio)) return guasto('ChatGPT non è disponibile dal Paese o dalla rete che stai usando. Se hai una VPN, spegnila.');
  if (status === 403) return guasto('La tua chiave non ha il permesso per questa funzione. Controllala sul sito di OpenAI.');
  if (status === 429) return guasto(PASSEGGERI.rate_limit_exceeded, true);
  if (status === 503) return guasto(PASSEGGERI.server_is_overloaded, true);
  if (status >= 500) return guasto(PASSEGGERI.server_error, true);
  if (status >= 400) return guasto(`Errore interno di GOLD (codice ${status}). Non dipende da te: prova con una conversazione nuova.`);
  return null;
}

/** La causa vera della linea caduta: prima della testa l'SDK la avvolge, dopo arriva nuda. */
function perLinea(errore, Errori) {
  const causa = [errore, errore?.cause].find((e) => e?.italiano);
  if (causa) return guasto(causa.italiano, causa.codice === 'rete');
  // non si ritenta da soli: per l'SDK è un tempo scaduto anche la richiesta fermata dall'avviso di Android
  if (errore instanceof Errori.APIConnectionTimeoutError) return guasto('ChatGPT non ha risposto in tempo. Riprova.');
  if (errore instanceof Errori.APIConnectionError) return guasto('Non riesco a collegarmi. Controlla il Wi-Fi o i dati mobili.', true);
  return null;
}

/** → {motivo, breve, testo, riprova, blocca?}: `testo` è l'avviso finale, `breve` serve mentre si riprova, `blocca` chiude la conversazione. */
export function spiega(errore, Errori = {}) {
  const chiave = [errore?.code, errore?.type].find((c) => Object.hasOwn(NOTI, c ?? ''));
  if (chiave) return { ...di(RIFIUTI.has(chiave) ? 'rifiutata' : 'guasto', NOTI[chiave]), blocca: chiave === 'misalignment_policy_violation' };
  if (errore?.name === 'AbortError' || (Errori.APIUserAbortError && errore instanceof Errori.APIUserAbortError)) return di('fermata', FERMATA);
  const passeggero = [errore?.code, errore?.type].find((c) => Object.hasOwn(PASSEGGERI, c ?? ''));
  if (passeggero) return guasto(PASSEGGERI[passeggero], true);
  const spiegato = (Errori.APIConnectionError ? perLinea(errore, Errori) : null) ?? perStato(errore ?? {});
  if (spiegato) return spiegato;
  const delServizio = errore?.code === 'stream_interrupted' || (Errori.APIError && errore instanceof Errori.APIError);
  return guasto(delServizio ? INTERROTTA : INTERNO);
}

/** La richiesta non andrà mai bene così com'è: l'ultima domanda non deve restare nella storia a rovinare le prossime. */
export function eColpaDellaDomanda(errore) {
  if ([errore?.codice, errore?.cause?.codice].includes('dati_non_validi')) return true;
  const chiave = [errore?.code, errore?.type].find((c) => Object.hasOwn(NOTI, c ?? ''));
  return chiave ? ['invalid_prompt', 'context_length_exceeded'].includes(chiave) : [400, 413, 422].includes(errore?.status);
}

/** L'API può rifiutare i riassunti del ragionamento se l'account non è verificato: allora se ne fa a meno. */
export const eIlRiassunto = (errore) => [400, 403].includes(errore?.status) && /summar(?:y|ies)/i.test(errore.message ?? '');

/** Quanto aspettare prima di riprovare; null = non riprovare (vietato dal servizio, o attesa troppo lunga). */
export function attesaPrimaDiRiprovare(intestazioni, tentativo, adesso = Date.now(), caso = Math.random) {
  const leggi = (nome) => intestazioni?.get?.(nome) ?? '';
  if (leggi('x-should-retry') === 'false') return null;
  const ms = Number(leggi('retry-after-ms') || NaN);
  const dopo = leggi('retry-after');
  const secondi = Number(dopo || NaN);
  const data = Date.parse(dopo);
  let attesa = Math.min(30_000, 1000 * 2 ** tentativo) * (1 + caso() * 0.25);
  if (ms >= 0) attesa = ms;
  else if (secondi >= 0) attesa = secondi * 1000;
  else if (Number.isFinite(data)) attesa = Math.max(0, data - adesso);
  return attesa > ATTESA_MASSIMA ? null : attesa;
}
