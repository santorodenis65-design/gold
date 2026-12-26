// Controllo degli argomenti scelti dalle AI. Rende "" se vanno bene, altrimenti una frase che dice come correggere.

const TIPI = {
  object: ['un oggetto', (v) => typeof v === 'object' && v !== null && !Array.isArray(v)],
  string: ['testo', (v) => typeof v === 'string'],
  boolean: ['true o false', (v) => typeof v === 'boolean'],
  integer: ['un numero intero', (v) => Number.isInteger(v)],
  number: ['un numero', (v) => Number.isFinite(v)],
  null: ['null', (v) => v === null],
};

const breve = (testo, massimo = 60) => (testo.length > massimo ? `${testo.slice(0, massimo).toWellFormed()}…` : testo);

function ricevuto(valore) {
  if (typeof valore === 'string') return `testo ${breve(JSON.stringify(valore), 30)}`;
  if (valore === undefined) return 'niente';
  if (Array.isArray(valore)) return 'una lista';
  return typeof valore === 'object' && valore !== null ? 'un oggetto' : String(valore);
}

const lista = (nomi) => (nomi.length ? nomi.join(', ') : 'nessuno');

function controllaOggetto(schema, valore, dove) {
  const proprieta = schema.properties ?? {};
  const prefisso = dove ? `${dove}: ` : '';
  const manca = (schema.required ?? []).find((n) => !Object.hasOwn(valore, n));
  if (manca !== undefined) return `${prefisso}Manca "${manca}". Servono: ${lista(schema.required)}.`;
  const estraneo = schema.additionalProperties === false && Object.keys(valore).find((n) => !Object.hasOwn(proprieta, n));
  if (typeof estraneo === 'string') return `${prefisso}Togli "${breve(estraneo, 30)}": non esiste. Nomi ammessi: ${lista(Object.keys(proprieta))}.`;
  for (const [nome, sotto] of Object.entries(proprieta)) {
    const problema = Object.hasOwn(valore, nome) ? esamina(sotto, valore[nome], dove ? `${dove}.${nome}` : nome) : '';
    if (problema) return problema;
  }
  return '';
}

function controllaMisure(schema, valore) {
  if (typeof valore === 'number') {
    if (valore < schema.minimum) return `deve essere al minimo ${schema.minimum}, hai mandato ${valore}`;
    if (valore > schema.maximum) return `deve essere al massimo ${schema.maximum}, hai mandato ${valore}`;
  }
  if (typeof valore === 'string') {
    if (valore.length < schema.minLength) return `servono almeno ${schema.minLength} caratteri`;
    if (valore.length > schema.maxLength) return `massimo ${schema.maxLength} caratteri, ne hai mandati ${valore.length}`;
    // mezzi caratteri e caratteri nulli si vedono in un modo e si eseguono in un altro
    if (!valore.isWellFormed() || valore.includes('\0')) return 'contiene caratteri rovinati: riscrivilo per intero';
  }
  return '';
}

function esamina(schema, valore, dove) {
  const nome = dove || 'Gli argomenti';
  const tipi = [schema.type ?? []].flat();
  if (tipi.length && !tipi.some((t) => TIPI[t][1](valore))) return `${nome}: serve ${tipi.map((t) => TIPI[t][0]).join(' o ')}, non ${ricevuto(valore)}.`;
  if (schema.enum && !schema.enum.includes(valore)) {
    return `${nome}: scegli tra ${breve(schema.enum.map((v) => JSON.stringify(v)).join(', '), 120)}, non ${ricevuto(valore)}.`;
  }
  const misura = controllaMisure(schema, valore);
  if (misura) return `${nome}: ${misura}.`;
  return TIPI.object[1](valore) ? controllaOggetto(schema, valore, dove) : '';
}

/** Capisce: type (anche in lista), properties, required, additionalProperties, enum, minimum, maximum, minLength, maxLength. */
export const controlla = (schema, valore) => esamina(schema, valore, '');
