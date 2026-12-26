// I giochi scritti da un'AI girano in un angolo chiuso: una cornice senza origine, che non vede chat, chiavi e ricordi.

/** Lo stesso uso di un Worker, ma dentro una cornice isolata. `arena`: il testo da far girare. */
export function creaLavoratore(arena, cornicePronta) {
  const nodo = document.createElement('iframe');
  nodo.setAttribute('sandbox', 'allow-scripts');
  nodo.setAttribute('aria-hidden', 'true');
  nodo.tabIndex = -1;
  nodo.className = 'nascosta';
  let coda = [], pronto = false;
  const manda = (dati) => nodo.contentWindow?.postMessage({ gold: 'dati', dati }, '*', dati?.buf instanceof ArrayBuffer ? [dati.buf] : []);
  const lavoratore = {
    onmessage: null,
    onerror: null,
    postMessage(dati) { if (pronto) manda(dati); else coda.push(dati); },
    terminate() {
      removeEventListener('message', ascolta);
      nodo.remove();
      coda = [];
    },
  };
  function ascolta(e) {
    if (e.source !== nodo.contentWindow) return;
    const { gold, dati } = e.data ?? {};
    if (gold === 'aperta') nodo.contentWindow.postMessage({ gold: 'parti', arena }, '*');
    else if (gold === 'partito') {
      pronto = true;
      coda.forEach(manda);
      coda = [];
    } else if (gold === 'dati') lavoratore.onmessage?.({ data: dati });
    else if (gold === 'errore') lavoratore.onerror?.({ message: String(dati?.message ?? ''), lineno: dati?.lineno, colno: dati?.colno, preventDefault() {} });
  }
  addEventListener('message', ascolta);
  nodo.srcdoc = cornicePronta;
  document.body.append(nodo);
  return lavoratore;
}
