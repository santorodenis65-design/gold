// Le chiamate agli strumenti decise da ChatGPT: controllo, esecuzione, esito. Una alla volta, mai due volte.
import { controlla } from './validatore.js';
import { STRUMENTI } from './strumenti.js';

const neutri = new Map(STRUMENTI.map((s) => [s.nome, s.schema]));
const STATI = Object.freeze({ rifiutato: 'rifiutato', troppi_rifiuti: 'rifiutato' });
const STESSO_ERRORE = 3;
const no = (codice, testo) => ({ ok: false, testo, codice });

export const NON_ESEGUITA = no('annullato', 'Non eseguita: il proprietario ha fermato tutto prima. Non rifarla se non la chiede di nuovo.');
export const NON_SALVATA = no('interno', 'Non eseguita: il telefono non riesce a salvare la conversazione.');

function leggiArgomenti(chiamata, strumenti) {
  const strumento = strumenti.find((s) => s.name === chiamata.name);
  if (!strumento) return { argomenti: {}, problema: `Non conosco lo strumento "${chiamata.name}".` };
  let argomenti;
  try {
    argomenti = JSON.parse(chiamata.arguments);
  } catch {
    return { argomenti: {}, problema: 'Gli argomenti non sono JSON valido. Riscrivili per intero.' };
  }
  // lo schema neutro ha anche i limiti di lunghezza, che la forma per OpenAI non può dire
  return { argomenti, problema: controlla(neutri.get(chiamata.name) ?? strumento.parameters, argomenti) };
}

/** Esegue una chiamata; usa() non dovrebbe lanciare, ma se succede l'esito è ignoto e non si ripete. */
export async function eseguiChiamata(chiamata, { strumenti, usa, su }) {
  const { argomenti, problema } = leggiArgomenti(chiamata, strumenti);
  const evento = (stato, testo) => su({ tipo: 'strumento', chiamata: chiamata.call_id, nome: chiamata.name, argomenti, stato, testo });
  evento('in_corso', '');
  let esito;
  try {
    const dato = problema ? no('dati_non_validi', `${problema} Non ho eseguito niente.`) : await usa({ id: chiamata.call_id, nome: chiamata.name, argomenti });
    esito = { ok: dato.ok === true, testo: String(dato.testo ?? ''), ...(dato.codice ? { codice: dato.codice } : {}) };
  } catch (e) {
    esito = no('esito_sconosciuto', `Non si sa se l’azione è riuscita (${e.message}). Non ripeterla: controlla, oppure chiedi al proprietario.`);
  }
  evento(esito.ok ? 'fatto' : STATI[esito.codice] ?? 'errore', esito.testo);
  return esito;
}

/** Lo stesso errore tre volte nello stesso turno: insistere non serve. */
export function creaContaErrori() {
  const visti = new Map();
  return (nome, esito) => {
    if (esito.ok || STATI[esito.codice]) return false;
    const chiave = `${nome}\n${esito.testo}`;
    visti.set(chiave, (visti.get(chiave) ?? 0) + 1);
    return visti.get(chiave) >= STESSO_ERRORE;
  };
}
