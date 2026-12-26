// I programmi ufficiali di Anthropic e OpenAI. Si caricano la prima volta che servono; la chiave vera non passa mai di qui.
import { OPZIONI_CLIENTE as PER_CLAUDE } from './claude.js';
import { OPZIONI_CLIENTE as PER_CHATGPT } from './chatgpt.js';
import { creaFetch } from './rete.js';

/** Prepara una volta sola; se non riesce, la prossima volta ci riprova. */
function unaVolta(nome, prepara) {
  let pronto = null;
  return () => {
    pronto ??= prepara().catch((e) => {
      pronto = null;
      throw new Error(`Il programma di ${nome} non si carica: ${e.message}`, { cause: e });
    });
    return pronto;
  };
}

export const clienteClaude = (nativo, { carica = () => import('../../lib/anthropic.js') } = {}) => unaVolta('Claude', async () => {
  const Errori = await carica();
  return { cliente: new Errori.Anthropic({ ...PER_CLAUDE, fetch: creaFetch(nativo, 'claude') }), Errori };
});

export const clienteChatgpt = (nativo, { carica = () => import('../../lib/openai.js') } = {}) => unaVolta('ChatGPT', async () => {
  const Errori = await carica();
  return { cliente: new Errori.OpenAI({ ...PER_CHATGPT, fetch: creaFetch(nativo, 'openai') }), Errori, aiuti: { toResponseInputItems: Errori.toResponseInputItems } };
});
