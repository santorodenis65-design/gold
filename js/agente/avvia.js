// Mette insieme l'agente: le tre AI, la regia, i giochi, la memoria, la spesa. Le schermate vedono solo ciò che esce da qui.
import { collauda } from '../giochi/collaudo.js';
import { creaDisegno } from '../giochi/emoji.js';
import * as fabbrica from '../giochi/fabbrica.js';
import { fotografa } from '../giochi/fotografia.js';
import { creaChatgpt } from './chatgpt.js';
import { PREDEFINITO as CHATGPT } from './chatgpt-prezzi.js';
import { creaClaude } from './claude.js';
import { PREDEFINITO as CLAUDE } from './claude-richiesta.js';
import * as conversazioni from './conversazione.js';
import { creaGiochi } from './giochi.js';
import { ISTRUZIONI } from './istruzioni.js';
import { creaMemoria } from './memoria.js';
import { creaAgente } from './regia.js';
import { creaFetch } from './rete.js';
import { clienteChatgpt, clienteClaude } from './sdk.js';
import { creaSpesa } from './spesa.js';
import { perTelefono } from './strumenti.js';
import { creaTelefono } from './telefono.js';

const UFFICIALI = Object.freeze({ claude: clienteClaude, chatgpt: clienteChatgpt });

async function scarica(percorso) {
  const risposta = await fetch(percorso);
  if (!risposta.ok) throw new Error(`${percorso} non si legge (${risposta.status})`);
  return risposta.text();
}

/**
 * preferenze: ciò che rende leggiPreferenze (ui/preferenze.js). Tutto il resto dopo adesso serve alle prove:
 * leggiTesto(percorso) → testo; creaWorker(indirizzo) → Worker; clienti: {claude, chatgpt}, da nativo a creaCliente (sdk.js).
 */
export function creaGold({ nativo, preferenze, nuovoId, adesso, avvisa = console.warn, leggiTesto = scarica, creaWorker = (arena) => window.GOLD_LAVORATORE(arena), clienti = UFFICIALI }) {
  const comuni = { nativo, adesso, avvisa };
  const memoria = creaMemoria(comuni);
  const spesa = creaSpesa(comuni); // una sola: il limite del mese vale per la chat e per i giochi insieme
  const fornitori = Object.freeze({
    telefono: creaTelefono({ nativo, nuovoId, avvisa, fetchLocale: creaFetch(nativo, 'locale', { nuovoId, avvisa }), istruzioni: ISTRUZIONI.telefono, strumenti: perTelefono() }),
    claude: creaClaude({ creaCliente: clienti.claude(nativo), istruzioni: ISTRUZIONI.claude, avvisa }),
    chatgpt: creaChatgpt({ creaCliente: clienti.chatgpt(nativo), adesso, avvisa }),
  });
  const giochi = creaGiochi({
    ...comuni, fornitori, fabbrica, spesa, nuovoId, leggiTesto, modelli: () => preferenze.ora().modelli, disegna: creaDisegno(),
    collauda: (codice, altro) => collauda(codice, { ...altro, creaWorker }), fotografa: (codice, altro) => fotografa(codice, { ...altro, creaWorker }),
  });

  return Object.freeze({
    memoria, spesa, giochi,
    agente: creaAgente({ ...comuni, fornitori, giochi, memoria, spesa, nuovoId }),
    predefiniti: Object.freeze({ claude: CLAUDE, chatgpt: CHATGPT }),
    modelli: (chi) => fornitori[chi].modelli(),
    telefono: Object.freeze({
      /** Mentre il proprietario sta per scrivere: così la risposta non aspetta l'accensione. */
      scalda: () => fornitori.telefono.scalda(preferenze.ora().modelli.telefono),
      accendi: (modello, racconta) => fornitori.telefono.accendi({ modello, racconta }),
    }),
    /** Quelle dei giochi pronti, per nome. Senza, le schermate ne disegnano una con l'iniziale. */
    async copertine() {
      try {
        return JSON.parse(await leggiTesto('gioco/esempi/copertine.json'));
      } catch (e) {
        avvisa(`Copertine dei giochi pronti non lette: ${e.message}`);
        return {};
      }
    },
    conversazioni: Object.freeze({
      nuova: (modo) => conversazioni.nuova({ id: nuovoId(), modo, adesso }),
      leggi: (id) => conversazioni.leggi(nativo, id),
      elenca: () => conversazioni.elenca(nativo),
      elimina: (id) => conversazioni.elimina(nativo, id),
    }),
  });
}
