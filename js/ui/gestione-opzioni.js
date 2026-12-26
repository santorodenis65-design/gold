// Che cosa succede quando si tocca una voce delle opzioni.

import { creaPromemoria } from '../agente/promemoria.js';
import { elencoModelli } from '../agente/telefono-modelli.js';
import { el } from './dom.js';
import { messaggioDi } from './guasti.js';
import { creaVistaOpzioni, elencoRegistro, elencoScelte, gigabyte } from './opzioni.js';
import { maiuscola, nomeAi, nomeModello } from './nomi.js';

const LIMITI = [5, 10, 20, 50, 100];
const PAZIENZA = 4000; // millisecondi: oltre, il servizio si considera muto e il resto delle opzioni si vede lo stesso
const SGUARDO = 1500;

const entro = (promessa) => Promise.race([promessa, new Promise((_, male) => {
  setTimeout(() => male(new Error('Il servizio di GOLD non risponde.')), PAZIENZA);
})]);

/** Se una parte non si legge, le altre opzioni restano usabili. */
const oppure = (promessa, riserva) => promessa.catch((errore) => {
  console.error(errore);
  return typeof riserva === 'function' ? riserva(errore) : riserva;
});

export function collegaOpzioni({ nativo, fogli, avvisa, prova, preferenze, gold, info, mettiChiave, togliChiave }) {
  let accensione = null; // ciò che si legge mentre l'AI del telefono si accende
  let segue = false;
  const aggiorna = () => prova(() => vista.aggiorna());

  /** Un foglio con un elenco: si apre subito, si riempie quando è pronto, si chiude con la scelta. `leggi()` rende il contenuto. */
  const mostra = (titolo, leggi) => prova(async () => {
    const foglio = fogli.apri(titolo, el('p.vuoto', {}, 'Un attimo…'));
    try {
      foglio.riempi(await leggi(foglio));
    } catch (errore) {
      console.error(errore);
      foglio.riempi(el('p.nota', {}, messaggioDi(errore)));
    }
  });
  const scegli = (titolo, leggi, fatto) => mostra(titolo, async (foglio) => {
    const { voci, scelto } = await leggi();
    if (!voci.length) return el('p.vuoto', {}, 'Qui non c’è ancora niente da scegliere.');
    return elencoScelte(voci, scelto, (voce) => prova(async () => {
      foglio.chiudi();
      await fatto(voce.id);
      await vista.aggiorna();
    }));
  });

  async function accendi(modello) {
    const dici = (testo) => {
      accensione = testo;
      vista.accensione(testo);
    };
    dici('Si sta accendendo: serve una decina di secondi.');
    try {
      await gold().telefono.accendi(modello, dici);
      avvisa('L’AI dell’iPhone è accesa.');
    } catch (errore) {
      if (errore.codice !== 'annullato') throw errore; // l'ha spenta il proprietario mentre partiva
    } finally {
      accensione = null;
      await aggiorna();
    }
  }

  /** Si sta accendendo da sola, perché il proprietario stava per scrivere: la riga cambia appena è pronta, senza uscire e rientrare. */
  async function segui() {
    if (segue) return;
    segue = true;
    try {
      const siVede = () => accensione === null && vista.nodo.getClientRects().length > 0;
      let stato = 'avvio';
      while (stato === 'avvio' && siVede()) {
        await new Promise((bene) => { setTimeout(bene, SGUARDO); });
        stato = (await nativo.chiama('motore.stato')).motore?.stato;
      }
      if (siVede()) await vista.aggiorna();
    } catch (errore) {
      console.error(errore); // la riga resta com'era: rientrando nelle opzioni si rilegge
    } finally {
      segue = false;
    }
  }

  const vista = creaVistaOpzioni({
    async dati() {
      const [chiavi, motore, spesa, promemoria, fatti, squame] = await Promise.all([
        oppure(nativo.chiama('chiavi.stato'), null),
        oppure(entro(nativo.chiama('motore.stato')), (errore) => ({ errore: messaggioDi(errore), modelli: [] })),
        oppure(gold().spesa.stato(), { testo: 'Non riesco a leggere quanto hai speso' }),
        oppure(creaPromemoria({ nativo }).elenco(), null),
        oppure(gold().memoria.elenco(), null),
        oppure(Promise.resolve(gold().memoria.squame?.()), null),
      ]);
      if (motore.motore?.stato === 'avvio') segui();
      return { chiavi, motore, accensione, spesa, promemoria, fatti, squame, predefiniti: gold().predefiniti, preferenze: preferenze().ora(), versione: info().versione };
    },
    azioni: {
      rileggi: aggiorna,
      metti: async (servizio) => {
        await mettiChiave(servizio);
        await aggiorna();
      },
      togli: (servizio, nome) => prova(async () => {
        if (!await fogli.conferma({ testo: `Tolgo la chiave di ${nome} da questo telefono? Per usarlo di nuovo dovrai rimetterla.`, verbo: 'Togli' })) return;
        await togliChiave(servizio);
        await vista.aggiorna();
      }),
      modello: (chi) => {
        let consigliato;
        return scegli(`Modello di ${nomeAi(chi)}`, async () => {
          const modelli = await gold().modelli(chi);
          consigliato = modelli.find((m) => m.consigliato)?.id;
          const voci = modelli.map((m) => ({ id: m.id, nome: m.nome || nomeModello(m.id), spiegazione: [m.livello, m.prezzo, m.consigliato ? 'consigliato' : ''].filter(Boolean).join(', ') }));
          return { voci, scelto: preferenze().ora().modelli[chi] ?? consigliato };
        }, (id) => preferenze().cambia({ modelli: { [chi]: id === consigliato ? null : id } }));
      },
      modelloTelefono: () => scegli('AI del telefono', async () => {
        const stato = await nativo.chiama('motore.stato');
        const motore = stato.motore ?? {};
        const voci = elencoModelli({ motore, modelli: stato.modelli }).map((m, i) => ({ id: m.id, nome: m.nome, spiegazione: `${maiuscola(m.livello)}, ${gigabyte(stato.modelli[i].byte)}` }));
        return { voci, scelto: preferenze().ora().modelli.telefono ?? motore.modello };
      }, async (nome) => {
        await preferenze().cambia({ modelli: { telefono: nome } });
        const { motore } = await nativo.chiama('motore.stato'); // mentre si sceglieva può essersi accesa
        if (['pronto', 'avvio'].includes(motore.stato) && motore.modello !== nome) prova(() => accendi(nome)); // può durare minuti: intanto le opzioni restano usabili
      }),
      scarica: (m) => prova(async () => {
        if (!await fogli.conferma({ testo: `Scarico l’AI, ${gigabyte(m.byte)}? Usa il Wi-Fi e tieni GOLD aperto fino alla fine.`, verbo: 'Scarica' })) return;
        const dici = (testo) => { accensione = testo; vista.accensione(testo); };
        const togli = nativo.su('motore', (e) => { if (e.tipo === 'avanzamento') dici(e.testo); });
        try {
          dici('Comincio a scaricare…');
          await nativo.chiama('motore.scarica', { nome: m.nome });
          await preferenze().cambia({ modelli: { telefono: m.nome } });
        } catch (errore) {
          if (errore.codice === 'annullato') return;
          throw errore;
        } finally {
          togli();
          accensione = null;
          await aggiorna();
        }
        await accendi(m.nome);
      }),
      smetti: () => prova(() => nativo.chiama('motore.smetti')),
      elimina: (m) => prova(async () => {
        if (!await fogli.conferma({ testo: 'Elimino questa AI dall’iPhone? Per usarla di nuovo andrà riscaricata.', verbo: 'Elimina' })) return;
        await nativo.chiama('motore.elimina', { nome: m.nome });
        if (preferenze().ora().modelli.telefono === m.nome) await preferenze().cambia({ modelli: { telefono: null } });
        await vista.aggiorna();
      }),
      accendi: () => prova(() => accendi(preferenze().ora().modelli.telefono)),
      spegni: () => prova(async () => {
        await nativo.chiama('motore.ferma');
        await vista.aggiorna();
      }),
      web: (si) => prova(() => preferenze().cambia({ web: si })),
      limite: () => scegli('Limite di spesa al mese', async () => {
        const { limite } = await gold().spesa.stato();
        const voci = [...new Set([...LIMITI, limite])].sort((a, b) => a - b).map((n) => ({ id: n, nome: `${n} dollari` }));
        return { voci, scelto: limite };
      }, (n) => gold().spesa.cambiaLimite(n)),
      togliPromemoria: (p) => prova(async () => {
        if (!await fogli.conferma({ testo: `Tolgo questo promemoria? "${p.testo}"`, verbo: 'Togli' })) return;
        await nativo.chiama('promemoria.togli', { id: p.id });
        await vista.aggiorna();
      }),
      dimentica: (fatto) => prova(async () => {
        if (!await fogli.conferma({ testo: `Dimentico questo? "${fatto.testo}"`, verbo: 'Dimentica' })) return;
        await gold().memoria.togli(fatto.id);
        await vista.aggiorna();
      }),
      registro: () => mostra('Che cosa ha fatto GOLD', async () => elencoRegistro(await nativo.chiama('registro.leggi', { quante: 200 }), Date.now())),
      impostazioni: (pagina) => prova(() => nativo.chiama('programmi.impostazioni', { pagina })),
    },
  });

  return Object.freeze({ nodo: vista.nodo, aggiorna: () => vista.aggiorna() });
}
