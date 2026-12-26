// Le conversazioni di prima, dalla più recente: aprirne una, eliminarla.

import { el, tasto } from './dom.js';
import { messaggioDi } from './guasti.js';
import { quando } from './nomi.js';

const vuoto = () => el('p.vuoto', {}, 'Qui troverai le conversazioni salvate.');

function rigaDi(voce, { apri, elimina, adesso }) {
  const titolo = voce.titolo || 'Senza titolo';
  const riga = el('div.riga', {},
    el('button.principale', { type: 'button', su: { click: () => apri(voce) } }, el('span', {}, titolo), el('small', {}, voce.rovinata ? voce.motivo : quando(voce.aggiornata, adesso()))),
    tasto('Elimina', () => elimina(voce, riga), { 'aria-label': `Elimina ${titolo}` }));
  return riga;
}

/** archivio: { elenca(), elimina(id) }. aperta(): dopo aver messo sullo schermo la conversazione scelta. */
export const creaStorie = ({ fogli, prova, archivio, sessione, aperta, adesso = Date.now }) => async () => {
  const foglio = fogli.apri('Conversazioni', el('p.vuoto', {}, 'Sto leggendo le conversazioni…'));
  const azioni = {
    adesso,
    apri: (voce) => prova(async () => {
      await sessione.apri(voce.id);
      aperta();
    }),
    elimina: (voce, riga) => prova(async () => {
      if (!await fogli.conferma({ testo: `Elimino la conversazione "${voce.titolo || 'Senza titolo'}"? Non si può recuperare.`, verbo: 'Elimina' })) return;
      await archivio.elimina(voce.id);
      const vicina = riga.nextElementSibling ?? riga.previousElementSibling;
      riga.remove();
      if (vicina) vicina.querySelector('button').focus({ preventScroll: true });
      else foglio.riempi(vuoto());
      if (sessione.stato().conversazione.id === voce.id) sessione.nuova();
    }),
  };
  try {
    const voci = await archivio.elenca();
    foglio.riempi(voci.length ? el('div.lista', {}, voci.map((v) => rigaDi(v, azioni))) : vuoto());
  } catch (errore) {
    console.error(errore);
    foglio.riempi(el('p.nota', {}, messaggioDi(errore)));
  }
};
