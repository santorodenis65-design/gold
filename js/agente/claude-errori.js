// Che cosa è andato storto, in italiano per il proprietario, e che cosa si può fare da soli.

export const AVVISI = Object.freeze({
  fermata: 'Fermato.',
  tagliata: 'La risposta era molto lunga e si è fermata qui. Vuoi che continui?',
  rifiutata: 'Un controllo di sicurezza automatico ha fermato questa risposta. Prova a scrivere la richiesta in un altro modo, oppure usa un’altra AI.',
  troppi_passi: 'Ho già fatto molti passaggi. Vuoi che continui?',
  pause: 'La ricerca sul web è durata troppo. Vuoi che riprovi?',
  spesa: 'Questa richiesta ha già raggiunto la spesa massima. Vuoi che continui?',
  vuota: 'Non è arrivata nessuna risposta. Riprova.',
  incompleta: 'La risposta non è arrivata intera. Riprova.',
  avvio: 'Non riesco a preparare il collegamento con Claude. Chiudi e riapri GOLD.',
});

const messaggio = (e) => String(e?.message ?? '');
/** Se nell'SDK manca una classe si guarda solo il resto. */
const creaE = (e, Errori) => (nome) => typeof Errori?.[nome] === 'function' && e instanceof Errori[nome];

export const eFermata = (e, Errori) => creaE(e, Errori)('APIUserAbortError');

const eLunga = (e) => e?.status === 413 || /prompt is too long|request_too_large/i.test(messaggio(e));
const eLimite = (e) => e?.errorCode === 'enforced_spend_limit_reached' || /specified API usage limits/i.test(messaggio(e));
const eCredito = (e) => e?.status === 402 || /credit balance is too low/i.test(messaggio(e));
const eConservazione = (e) => /data retention/i.test(messaggio(e));
/** La chiave vale per tutta l'organizzazione: ogni richiesta fallirebbe, qualunque sia la domanda. */
const eSenzaWorkspace = (e) => /anthropic-workspace-id/i.test(messaggio(e));

function linea(e, e_) {
  if (e_('APIConnectionTimeoutError')) return 'Claude non risponde da troppo tempo. Riprova.';
  const { codice, italiano } = e.cause ?? {};
  if (codice === 'dati_non_validi' && italiano) return `${italiano} Accorcia il testo, oppure apri una conversazione nuova.`;
  return italiano && codice === 'rete' ? `${italiano} Riprova; intanto puoi usare l’AI del telefono.` : 'Internet non va. Controlla il Wi-Fi o i dati mobili; intanto puoi usare l’AI del telefono.';
}

/** L'ordine conta: prima i casi particolari. */
export function spiega(e, Errori) {
  const e_ = creaE(e, Errori);
  if (e_('APIUserAbortError')) return AVVISI.fermata;
  if (eLimite(e)) return 'Hai raggiunto il limite di spesa di Claude. Puoi alzarlo dal sito di Anthropic, oppure usare l’AI del telefono.';
  if (eCredito(e)) return 'Il credito di Claude è finito. Ricaricalo dal sito di Anthropic e riprova.';
  if (e?.status === 429) return 'Troppe richieste in poco tempo. Aspetta un momento, poi riprova.';
  if (e?.status === 401) return 'La chiave di Claude manca, non è valida o è scaduta. Mettine una nuova nelle opzioni.';
  if (eSenzaWorkspace(e)) return 'Questa chiave di Claude vale per tutta l’organizzazione, e così GOLD non la può usare. Creane una sul sito di Anthropic scegliendo un solo workspace, poi mettila nelle opzioni.';
  if (eConservazione(e)) return 'Questo modello funziona solo se il tuo account Anthropic conserva i dati per 30 giorni. Scegli Sonnet, oppure cambia l’impostazione sul sito.';
  if (e?.status === 403 || e?.status === 404) return 'Il modello scelto non è disponibile con questa chiave. Scegline un altro nelle opzioni.';
  if (eLunga(e)) return 'Il testo è troppo lungo per Claude. Accorcialo, oppure apri una conversazione nuova.';
  if (e?.status >= 500 || ['overloaded_error', 'api_error'].includes(e?.type)) return 'I server di Claude sono sovraccarichi. Riprova tra qualche minuto, oppure usa l’AI del telefono.';
  if (e?.status >= 400) return 'C’è un errore dentro GOLD: non hai sbagliato tu. Riprova, o apri una conversazione nuova.';
  if (e_('APIConnectionError')) return linea(e, e_);
  return 'La risposta si è interrotta. Riprova.';
}

/** Una risposta interrotta a metà: prima dell'inizio riprova già l'SDK. */
export const eCaduta = (e, Errori) => creaE(e, Errori)('APIConnectionError') || ['overloaded_error', 'api_error'].includes(e?.type)
  || (typeof Errori?.AnthropicError === 'function' && e?.constructor === Errori.AnthropicError);

/** La richiesta non andrà mai bene così com'è: l'ultima domanda non deve restare nella storia a rovinare le prossime. */
export const eColpaDellaDomanda = (e) => eLunga(e) || e?.cause?.codice === 'dati_non_validi' || (e?.status === 400 && !eLimite(e) && !eCredito(e) && !eConservazione(e) && !eSenzaWorkspace(e));

const senzaPaese = (s) => {
  if (!s.user_location?.country) return s;
  const { country, ...posto } = s.user_location;
  return { ...s, user_location: posto };
};

/** Il filo con l'impostazione rifiutata spenta, oppure null se non c'è niente da spegnere (o è già spenta). */
export function adatta(filo, e) {
  if (e?.status !== 400) return null;
  const testo = messaggio(e);
  if (/bound to a different conversation/i.test(testo)) return filo.togliRagionamenti ? null : { ...filo, togliRagionamenti: true };
  if (/tool_removal|tool_addition|tool_reference|inline-tools/i.test(testo)) return filo.senza.includes('cambi') ? null : { ...filo, senza: [...filo.senza, 'cambi'] };
  if (/user_location|country/i.test(testo)) {
    const strumenti = filo.strumenti.map(senzaPaese);
    const nata = filo.messaggi.every((m) => m.role === 'user'); // finché Claude non ha risposto gli strumenti si possono ancora cambiare
    return nata && strumenti.some((s, i) => s !== filo.strumenti[i]) ? { ...filo, strumenti } : null;
  }
  const colpevole = /display/i.test(testo) ? 'display' : /beta|fallback/i.test(testo) && 'ripiego';
  return colpevole && !filo.senza.includes(colpevole) ? { ...filo, senza: [...filo.senza, colpevole] } : null;
}

/** Per il registro dei guasti: mai il testo delle conversazioni. */
export const perRegistro = (e) => `Claude: ${[e?.status, e?.type, e?.requestID, e?.apiMessage ?? messaggio(e)].filter(Boolean).join(' · ').slice(0, 400)}`;
