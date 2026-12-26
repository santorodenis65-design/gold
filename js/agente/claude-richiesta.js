// La forma esatta delle richieste a Claude. Niente data, batteria o numeri casuali qui: cambierebbero ciò che è già stato mandato.

export const PREDEFINITO = 'claude-opus-5-6';
export const SPAZIO = 64_000;
export const SPAZIO_MASSIMO = 128_000;

/** Per chi costruisce il cliente dell'SDK: new Anthropic({ ...OPZIONI_CLIENTE, fetch: creaFetch(nativo, 'claude', …) }). */
export const OPZIONI_CLIENTE = Object.freeze({
  apiKey: 'la-mette-il-telefono', // segnaposto: la chiave vera la conosce solo la parte Android
  dangerouslyAllowBrowser: true, // qui va bene: la pagina non vede mai la chiave
  maxRetries: 2,
  timeout: 120_000, // per ogni tentativo; con le risposte a pezzi vale solo fino all'inizio
  streamIdleTimeout: 300_000, // un ragionamento lungo può stare zitto per minuti; la parte Android aspetta un po' di più
  logLevel: 'warn',
  openTelemetry: false,
});

/** Eseguiti dai computer di Anthropic. I link stampati dai nostri strumenti non si possono aprire: da lì uscirebbero dati del telefono. */
export const WEB = Object.freeze([
  { type: 'web_fetch_20260318', name: 'web_fetch', max_uses: 5, max_content_tokens: 20_000, citations: { enabled: true }, url_sources: { client_tool_results: { type: 'none' } } },
  { type: 'web_search_20260318', name: 'web_search', max_uses: 5, response_inclusion: 'excluded', user_location: { type: 'approximate', country: 'IT', timezone: 'Europe/Rome' } },
]);

const NORMALE = Object.freeze({ impegno: 'medium', ripiego: false, riassumiA: 150_000 });
const PROFILI = Object.freeze({
  'claude-opus-5-6': { ...NORMALE, ripiego: true },
  'claude-sonnet-5-6': { ...NORMALE, ripiego: true },
  'claude-fable-5-2': { ...NORMALE, impegno: 'high', ripiego: true },
  'claude-haiku-5-5': { ...NORMALE, riassumiA: 80_000 }, // oltre 100.000 gettoni costa cinque volte
});
const profilo = (modello) => PROFILI[modello] ?? NORMALE;
const IMPEGNI = new Set(['low', 'medium', 'high', 'xhigh', 'max']);
const EFFIMERA = Object.freeze({ type: 'ephemeral' });

export const troppoLungo = (filo) => filo.contesto > Math.max(profilo(filo.modello).riassumiA, filo.riassumiDa);

const contiene = (messaggi, ...tipi) => messaggi.some((m) => Array.isArray(m.content) && m.content.some((b) => tipi.includes(b.type)));

/** Un riassunto con dentro gli strumenti tolti vale solo con la stessa intestazione. */
const ricordaCambi = (messaggi) => messaggi.some((m) => Array.isArray(m.content) && m.content.some((b) => b.type === 'compaction' && 'tool_changes' in b));

/** opzioni: { messaggi, massimo, formato, soloTesto, riassunto } */
export function costruisci(filo, { messaggi: tutti = filo.messaggi, massimo = SPAZIO, formato, soloTesto = false, riassunto } = {}) {
  const messaggi = filo.senza.includes('cambi') ? tutti.filter((m) => m.role !== 'system') : tutti;
  const { impegno, ripiego } = profilo(filo.modello);
  const conRipiego = ripiego && !riassunto && !filo.senza.includes('ripiego');
  const betas = [
    ...(filo.togliRagionamenti ? ['thinking-binding-controls-2026-08-01'] : []),
    ...(conRipiego || contiene(messaggi, 'fallback') ? ['server-side-fallback-2026-07-01'] : []),
    ...(riassunto || contiene(messaggi, 'compaction') ? ['compact-2026-09-04'] : []),
    ...(contiene(messaggi, 'tool_removal', 'tool_addition') || ricordaCambi(messaggi) ? ['inline-tools-2026-09-15'] : []),
  ];
  return {
    model: filo.modello,
    max_tokens: massimo,
    ...(filo.istruzioni && { system: [{ type: 'text', text: filo.istruzioni, cache_control: EFFIMERA }] }),
    ...(filo.strumenti.length && { tools: filo.strumenti }),
    ...(filo.strumenti.length && soloTesto && { tool_choice: { type: 'none' } }),
    messages: messaggi,
    cache_control: EFFIMERA,
    thinking: {
      type: 'adaptive',
      ...(!filo.senza.includes('display') && { display: 'summarized' }),
      ...(filo.togliRagionamenti && { block_binding: { prefix_mismatch_behavior: 'drop_block' } }),
    },
    output_config: { effort: IMPEGNI.has(filo.impegno) ? filo.impegno : impegno, ...(formato && { format: formato }) },
    ...(conRipiego && { fallbacks: 'default' }),
    ...(filo.contenitore && !riassunto && { container: filo.contenitore }),
    ...(riassunto && { compaction: riassunto }),
    ...(betas.length && { betas }),
  };
}

const LIMITI = new Set(['minimum', 'maximum', 'multipleOf', 'minLength', 'maxLength', 'minItems', 'maxItems']);

/** Le risposte in JSON non accettano limiti di misura e vogliono ogni oggetto chiuso. */
export function comeFormato(schema) {
  const pulisci = (s) => {
    if (Array.isArray(s)) return s.map(pulisci);
    if (typeof s !== 'object' || s === null) return s;
    const resto = Object.fromEntries(Object.entries(s).filter(([k]) => !LIMITI.has(k)).map(([k, v]) => [k, k === 'properties' || k === '$defs' ? mappa(v) : pulisci(v)]));
    return s.type === 'object' ? { ...resto, additionalProperties: false } : resto;
  };
  const mappa = (o) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, pulisci(v)]));
  return { type: 'json_schema', schema: pulisci(schema) };
}
