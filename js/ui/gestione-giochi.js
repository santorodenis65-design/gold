// Creare, cambiare, giocare: ciò che succede quando si toccano i giochi.

import { iniziale, valida } from './copertina.js';
import { creaVistaGiochi, dopoPasso } from './giochi.js';
import { messaggioDi } from './guasti.js';

export function collegaGiochi({ nativo, caratteri, fogli, avvisa, prova, pannello, gold, ai, aggiorna, vai, guarda, riposa }) {
  let lavoro = null; // { mio, chi, idea, passi } mentre nasce un gioco
  let ferma = () => {};
  let copertine = {}; // quelle dei giochi pronti, per nome

  const vista = creaVistaGiochi({
    fogli,
    aggiorna: () => prova(carica),
    copertinaPronta: (gioco) => [gioco.copertina, copertine[gioco.nome]].find(valida) ?? iniziale(caratteri, gioco.titolo || gioco.nome),
    gioca: (gioco) => prova(() => nativo.chiama('giochi.gioca', { nome: gioco.nome, esempio: Boolean(gioco.esempio) })),
    modifica: (gioco, richiesta) => avvia(richiesta, (dati) => gold().giochi.modifica({ nome: gioco.nome, richiesta, ...dati })),
    ripara: (gioco) => avvia(`Riparo ${gioco.titolo || gioco.nome}`, (dati) => gold().giochi.ripara({ nome: gioco.nome, ...dati })),
    ripristina: (gioco) => prova(async () => {
      await nativo.chiama('giochi.ripristina', { nome: gioco.nome });
      fogli.chiudiTutti();
      await carica();
      avvisa('È tornata la versione di prima.');
    }),
    elimina: (gioco) => prova(async () => {
      if (!await fogli.conferma({ testo: `Elimino "${gioco.titolo || gioco.nome}"? Il gioco e il suo record non si possono recuperare.`, verbo: 'Elimina' })) return;
      await nativo.chiama('giochi.elimina', { nome: gioco.nome });
      fogli.chiudiTutti();
      await carica();
    }),
  });

  /** Mostra lo scaffale e rende i giochi del proprietario. Se un elenco non si legge, l'altro resta. */
  async function carica() {
    const guasti = [];
    const oppure = (riserva) => (errore) => {
      console.error(errore);
      guasti.push(messaggioDi(errore));
      return riserva;
    };
    const [miei, pronti, fatte] = await Promise.all([
      nativo.chiama('giochi.elenco').catch(oppure([])), nativo.chiama('giochi.esempi').catch(oppure([])), gold().copertine().catch((e) => { console.error(e); return {}; }),
    ]);
    copertine = { ...copertine, ...fatte };
    vista.mostra({ miei, pronti, guasto: guasti[0] ?? null });
    return miei;
  }

  /** Una creazione o una modifica: i passi si vedono in cima allo scaffale. `esegui(dati)` rende { ok, nome, testo }. */
  function avvia(idea, esegui) {
    if (lavoro) {
      avvisa('Sto già creando un gioco: aspetta che finisca.');
      return false;
    }
    const fermo = new AbortController();
    const chi = ai();
    const mio = Symbol(idea);
    lavoro = { mio, chi, idea, passi: [] };
    ferma = () => fermo.abort();
    vai('giochi');
    vista.nascita(lavoro);
    pannello.pensa(chi);
    nativo.chiama('turno', { id: 'gioco', attivo: true }).catch(console.error);
    pannello.giro?.();
    const avviso = (passo) => {
      if (lavoro?.mio !== mio) return; // un passo arrivato tardi non riapre un lavoro finito
      lavoro = { ...lavoro, passi: dopoPasso(lavoro.passi, passo) };
      vista.nascita(lavoro);
    };
    prova(async () => concludi(await prendi(esegui({ chi, segnale: fermo.signal, avviso })), idea, esegui));
    return true;
  }

  const prendi = (promessa) => promessa.catch((errore) => {
    console.error(errore);
    return { ok: false, testo: messaggioDi(errore) };
  });

  async function concludi(esito, idea, esegui) {
    const { passi } = lavoro;
    lavoro = null;
    nativo.chiama('turno', { id: 'gioco', attivo: false }).catch(console.error);
    riposa();
    aggiorna();
    if (!esito.ok) {
      vista.nascita({ idea, passi: passi.map((p) => ({ ...p, fatto: true })), errore: esito.testo, rifai: () => avvia(idea, esegui), chiudi: () => vista.nascita(null) });
      if (!guarda('giochi')) avvisa('Il gioco non è riuscito: in Giochi trovi il motivo.');
      return;
    }
    vista.nascita(null);
    const nuovo = (await carica()).find((g) => g.nome === esito.nome);
    pannello.messaggio('PRONTO');
    if (!nuovo) return;
    const qui = guarda('giochi'); // altrove la scheda, aperta da sola, si prenderebbe ciò che si sta scrivendo
    if (qui) vista.dettagli(nuovo);
    const detti = [
      ...(qui ? [] : [`${nuovo.titolo || nuovo.nome} è pronto: lo trovi in Giochi.`]),
      ...(esito.racconto?.modo === 'riserva' ? ['Non sono riuscito a fare quello che hai chiesto: questo è un gioco già pronto.'] : []), ...(esito.avvisi ?? []),
    ];
    if (detti.length) avvisa(detti.join(' '));
  }

  nativo.su('giochi', () => prova(carica));

  return Object.freeze({
    nodo: vista.nodo,
    aggiorna: carica,
    occupata: () => lavoro !== null,
    chi: () => lavoro?.chi ?? null,
    ferma: () => ferma(),
    crea: (idea) => avvia(idea.trim(), (dati) => gold().giochi.crea({ idea: idea.trim(), ...dati })),
  });
}
