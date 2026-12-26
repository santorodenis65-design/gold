// Le abbreviazioni dei messaggi scritti di fretta: «un gioko cn un gatto ke salta x mia nonna» diventa una frase intera.
// Si legge la frase intera, ma si conservano e si mostrano sempre le parole scritte dal proprietario.
const LUNGHE = { cn: 'con', col: 'con il', coi: 'con i', ke: 'che', nn: 'non', dv: 'dove', x: 'per' };
/** La x vuol dire «per» solo minuscola, davanti a una parola, non tra due numeri né dove è una lettera: «3 x 4», «la x rossa», «Mister X». */
const ABBREVIATE = /(?<![\p{L}\d'’])(?:[Cc][Nn]|[Cc]o[li]|[Kk][Ee]|[Nn][Nn]|[Dd][Vv]|(?<!\d\s*|\b(?:raggi|la|una|lettera|mister|mr)\s+)x(?=\s*\p{L}))(?![\p{L}\d'’])/gu;
const PIU = /(?<![\p{L}\d+])\+\s*(?=\p{L})/gu;   // «+ veloce», non «2 + 2» né «c++»
/** Il trattino vuol dire «meno» accanto a un «+», oppure da solo davanti a una o due parole: «+ ossa - ragni», «- difficile». Altrove può essere un elenco o un inciso. */
const MENO = /(?<![\p{L}\d-])-\s*(?=\p{L})/gu, SOLO_MENO = /^\s*-\s*(?!(?:più|piu|meno|tropp|metti|togli|aggiungi|cambia|fallo|rendilo)\p{L}*(?!\p{L}))\p{L}+(?:\s+\p{L}+)?\s*$/iu;
const GIOCO = /(?<!\p{L})(?:gioko|giocco|goco|gico|giuoco)(?!\p{L})/giu, FAMMI = /(?<!\p{L})fam+i?(?=\s+(?:un|uno|una|1)\s)/giu, UN_GIOCO = /(?<![\p{L}\d]|[.,]\s*)1(?=\s+(?:altro\s+|nuovo\s+|bel\s+)?(?:video)?gioc(?:o|hino)(?!\p{L}))/giu;

/** La frase scritta per intero. Ciò che non è testo torna com'è. */
export function perIntero(testo) {
  if (typeof testo !== 'string') return testo;
  const segni = testo.search(PIU) >= 0 || SOLO_MENO.test(testo) ? testo.replace(MENO, 'meno ') : testo;
  return segni.replace(ABBREVIATE, (w) => LUNGHE[w.toLowerCase()]).replace(PIU, 'più ').replace(GIOCO, 'gioco').replace(FAMMI, 'fammi').replace(UN_GIOCO, 'un');
}
