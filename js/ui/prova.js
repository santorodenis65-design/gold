// «Prova» sotto un blocco di Python: lo esegue nella stanza chiusa e mostra ciò che stampa.

import { el, tastoCopia } from './dom.js';
import { messaggioDi } from './guasti.js';

/** L'esito di Python nella stanza chiusa: solo ciò che ha stampato, con una riga se qualcosa è andato storto. */
export function leggiUscita({ ok, testo }) {
  try {
    const { uscita, codice_uscita: codice, scaduto } = JSON.parse(testo);
    if (typeof uscita !== 'string') return testo;
    if (scaduto) return `${uscita}\nFermato: ci metteva troppo.`;
    return codice === 0 || uscita.trim() ? uscita : `Python si è fermato con codice ${codice}.`;
  } catch {
    return ok ? testo : testo || 'Non ha funzionato.';
  }
}

export const creaProva = ({ nativo, fogli, nuovoId, copia, guasto }) => async (codice) => {
  const chiamata = `prova.${nuovoId()}`;
  const attesa = el('p.quieto', {}, 'Sto eseguendo…');
  const uscita = el('div.uscita', { role: 'log' });
  let finito = false;
  const togli = nativo.su('strumento', (m) => { if (m.chiamata === chiamata) uscita.append(m.testo); });
  const foglio = fogli.apri('Prova', [attesa, uscita], { alChiudere: () => {
    togli();
    if (!finito) nativo.chiama('ferma', { filo: chiamata }).catch(guasto);
  } });
  try {
    const testo = leggiUscita(await nativo.chiama('strumento.usa', { chiamata, nome: 'python', argomenti: JSON.stringify({ codice }), lavoro: 'prove', cauto: false }));
    foglio.riempi(el('div.uscita', {}, testo || 'Finito, senza stampare niente.'), testo ? tastoCopia(() => copia(testo)) : null);
  } catch (errore) {
    console.error(errore);
    foglio.riempi(el('p.nota', {}, messaggioDi(errore)));
  } finally {
    finito = true;
  }
};
