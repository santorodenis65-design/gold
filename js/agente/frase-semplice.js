// Una frase come la legge GOLD: senza maiuscole, accenti, punteggiatura e cortesie. E, tra le cose del proprietario, quella di cui parla.

const PRIMA = /^(?:(?:(?:ehi|hey|ok|ciao),?\s+)?gold|per favore|per piacere|per cortesia|puoi|potresti),?\s+/;
const DOPO = /,?\s+(?:per favore|per piacere|per cortesia|grazie(?: mille)?|gold|subito|adesso)$/;

/** «puoi…», «per favore», «grazie» */
export function senzaCortesie(t) {
  const corta = t.replace(PRIMA, '').replace(DOPO, '').trim();
  return corta === t ? t : senzaCortesie(corta);
}

export const minuscola = (t) => t.toLowerCase().replace(/[’`´]/g, "'").normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/\s+/g, ' ').trim();

/** Senza maiuscole, accenti, punteggiatura (tranne quella tra due cifre) e cortesie. */
export const semplice = (t) => senzaCortesie(minuscola(t).replace(/[!?;…"«»“”]/g, ' ').replace(/(?<!\d)[.,:]|[.,:](?!\d)/g, ' ')
  .replace(/\be'(?=\s|$)/g, 'e').replace(/'\s+/g, "'").replace(/\s+/g, ' ').trim());

const VUOTE = new Set(("il lo la l i gli le un uno una di d a ad da in con su per tra fra del dello della dell dei degli delle al allo alla all ai agli alle dal dallo dalla dall nel nello nella nell sul sullo sulla sull "
  + "che e ed o ma mi ti si ci vi ho hai ha sono sei siamo mio mia miei mie tuo tua tuoi tue suo sua questo questa quello quella io tu lui lei non piu come cosa nome").split(' '));
/** Le parole che dicono qualcosa, senza articoli e simili. */
export const contano = (t) => semplice(t).split(/[^\p{L}\p{N}]+/u).filter((w) => w && !VUOTE.has(w)).map((w) => w.replace(/^0+(?=\d)/, ''));
/** «allergico» e «allergica», «bolletta» e «bollette» */
export const stessa = (a, b) => a === b || (a.length > 4 && b.length > 4 && a.slice(0, -1) === b.slice(0, -1));

/** elenco: [{ testo, … }]. → { una } se è chiaro quale, { tante } se più voci vanno bene uguale, {} se nessuna ha tutte le parole dette: con «la mamma» non si tocca il dentista. */
export function ritrova(elenco, detto) {
  const cerco = contano(detto);
  const punti = elenco.map((voce) => { const sue = contano(voce.testo); return { voce, quante: cerco.filter((w) => sue.some((s) => stessa(w, s))).length }; });
  const massimo = Math.max(0, ...punti.map((p) => p.quante));
  if (!massimo || massimo < cerco.length) return {};
  const migliori = punti.filter((p) => p.quante === massimo).map((p) => p.voce);
  return migliori.length === 1 ? { una: migliori[0] } : { tante: migliori };
}
