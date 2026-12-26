// Come si chiamano le cose per il proprietario.

/** Chi può rispondere, nell'ordine in cui compare sopra la riga in cui si scrive. */
export const CHI = Object.freeze([
  { chi: 'python', nome: 'Python', colore: 'verde' },
  { chi: 'telefono', nome: 'iPhone', colore: 'bianco' },
  { chi: 'claude', nome: 'Claude', colore: 'oro' },
  { chi: 'chatgpt', nome: 'ChatGPT', colore: 'verde' },
  { chi: 'fusione', nome: 'Fusione', colore: 'due' },
]);

const NOMI = Object.freeze({ telefono: 'AI dell’iPhone', claude: 'Claude', chatgpt: 'ChatGPT', fusione: 'Fusione', gold: 'GOLD' });
export const LUCI = Object.freeze({ telefono: ['bianco'], claude: ['oro'], chatgpt: ['verde'], fusione: ['verde', 'oro'], gold: ['verde'] });

export const maiuscola = (t) => (t ? t[0].toUpperCase() + t.slice(1) : t);

/** "claude-opus-5-6" → "Claude Opus 5.6"; "gpt-6.2-sol" → "ChatGPT 6.2 Sol"; un file .gguf → il suo nome breve. */
export function nomeModello(modello) {
  if (!modello) return '';
  const nome = String(modello).split('/').at(-1).replace(/\.gguf$/i, '');
  const claude = /^claude-([a-z]+)-(\d+)(?:-(\d+))?/.exec(nome);
  if (claude) return `Claude ${maiuscola(claude[1])} ${claude[2]}${claude[3] ? `.${claude[3]}` : ''}`;
  const gpt = /^gpt-([\d.]+)(?:-([a-z]+))?/.exec(nome);
  if (gpt) return `ChatGPT ${gpt[1]}${gpt[2] ? ` ${maiuscola(gpt[2])}` : ''}`;
  const locale = /^(gemma|qwen|llama|mistral)[-_]?(\d(?:\.\d)?)?.*?(\d+(?:\.\d+)?b|e\d+b)?(?=-|$)/i.exec(nome);
  if (locale) {
    const taglia = /(?:^|-)(e?\d+(?:\.\d)?b)(?:-|$)/i.exec(nome)?.[1]?.toUpperCase();
    return [maiuscola(locale[1].toLowerCase()), locale[2], taglia].filter(Boolean).join(' ');
  }
  return nome;
}

export function chiRisponde(da, modello) {
  if (da === 'fusione') return 'Claude e ChatGPT insieme';
  const nome = nomeModello(modello);
  if (da === 'telefono') return nome ? `${NOMI.telefono}, ${nome}` : NOMI.telefono;
  return nome || NOMI[da] || da;
}

export const nomeAi = (da) => NOMI[da] ?? da;

const DOLLARI = new Intl.NumberFormat('it-IT', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

/** Il costo di una risposta; nulla quando non costa. */
export function costo(usd) {
  if (!(usd > 0)) return '';
  return usd < 0.01 ? 'meno di 1 centesimo' : `${DOLLARI.format(usd)} dollari`;
}

const GIORNO = 86_400_000;
const inizioGiorno = (ms) => new Date(ms).setHours(0, 0, 0, 0);

/** "oggi alle 19:09", "ieri", "lunedì", "3 novembre" */
export function quando(ms, adesso) {
  const giorni = Math.round((inizioGiorno(adesso) - inizioGiorno(ms)) / GIORNO);
  const data = new Date(ms);
  if (giorni === 0) return `oggi alle ${data.toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit' })}`;
  if (giorni === 1) return 'ieri';
  if (giorni > 1 && giorni < 7) return data.toLocaleDateString('it-IT', { weekday: 'long' });
  const stessoAnno = data.getFullYear() === new Date(adesso).getFullYear();
  return data.toLocaleDateString('it-IT', { day: 'numeric', month: 'long', ...(stessoAnno ? {} : { year: 'numeric' }) });
}
