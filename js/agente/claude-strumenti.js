// Fa eseguire le chiamate di una risposta e prepara gli esiti nella forma dell'API.
import { controlla } from './validatore.js';

const esito = (chiamata, content, is_error) => ({ type: 'tool_result', tool_use_id: chiamata.id, ...(is_error && { is_error: true }), content: content.toWellFormed() });
const statoDi = ({ ok, codice }) => {
  if (ok) return 'fatto';
  return codice === 'rifiutato' || codice === 'troppi_rifiuti' ? 'rifiutato' : 'errore';
};

function problema(strumento, chiamata, strumenti) {
  if (!strumento) return `Non conosco lo strumento "${chiamata.name}". Ci sono: ${strumenti.map((s) => s.nome).join(', ')}.`;
  const sbaglio = controlla(strumento.schema, chiamata.input);
  return sbaglio && `Argomenti non validi. ${sbaglio} Esempio: ${JSON.stringify(strumento.esempio)}`;
}

/** → {esiti, basta, annullato}: gli esiti nell'ordine delle chiamate; basta = il proprietario ha detto troppi no; annullato = ha premuto Ferma. Non lancia. */
export async function eseguiChiamate({ chiamate, strumenti, usa, segnale, mostra }) {
  const perNome = new Map(strumenti.map((s) => [s.nome, s]));
  const soloLettura = (c) => perNome.get(c.name)?.sola_lettura === true;
  let basta = false;
  let annullato = false; // lo stop può arrivare anche dall'avviso di Android, senza passare dal segnale

  async function una(chiamata) {
    const { id, name: nome, input: argomenti } = chiamata;
    const segna = (stato, testo) => mostra({ tipo: 'strumento', chiamata: id, nome, argomenti, stato, testo });
    if (segnale?.aborted || annullato) return esito(chiamata, 'Il proprietario ha premuto Ferma: questa azione non è partita.', true);
    const sbaglio = problema(perNome.get(nome), chiamata, strumenti);
    if (sbaglio) {
      segna('errore', sbaglio);
      return esito(chiamata, sbaglio, true);
    }
    segna('in_corso', '');
    let r;
    try {
      r = await usa({ id, nome, argomenti });
    } catch (e) {
      r = { ok: false, testo: `Lo strumento non ha funzionato: ${e?.message ?? e}` };
    }
    basta ||= r?.codice === 'troppi_rifiuti';
    annullato ||= r?.codice === 'annullato';
    const testo = String(r?.testo ?? '');
    segna(statoDi(r ?? {}), testo);
    return esito(chiamata, testo.trim() ? testo : (r?.ok ? 'Fatto, senza niente da mostrare.' : 'Non riuscito, senza spiegazioni.'), !r?.ok);
  }

  const esiti = [];
  for (let i = 0; i < chiamate.length;) {
    let j = i;
    while (j < chiamate.length && soloLettura(chiamate[j])) j += 1;
    const gruppo = chiamate.slice(i, Math.max(j, i + 1)); // le letture vicine insieme, le azioni una alla volta
    esiti.push(...await Promise.all(gruppo.map(una)));
    i += gruppo.length;
  }
  return { esiti, basta, annullato };
}
