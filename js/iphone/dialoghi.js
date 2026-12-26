// Le domande di GOLD: il permesso prima di un'azione, e la finestra in cui si scrive una chiave.
const crea = (tag, classe = '', testo = '') => Object.assign(document.createElement(tag), { className: classe, textContent: testo });
const bottone = (classe, testo) => Object.assign(crea('button', classe, testo), { type: 'button' });

function apri(titolo, corpo, verbo) {
  const finestra = crea('dialog', 'domanda-gold'), no = bottone('voce', 'No'), si = bottone('pieno', verbo), tasti = crea('div', 'due-tasti');
  const nome = crea('h2', 'titolo-foglio', titolo);
  nome.id = 'domanda-gold-titolo';
  finestra.setAttribute('aria-labelledby', nome.id);
  tasti.append(no, si);
  finestra.append(nome, ...corpo, tasti);
  document.body.append(finestra);
  finestra.showModal();
  return { finestra, no, si, via() { finestra.close(); finestra.remove(); } };
}

/** → Promise<true|false>. fai() gira dentro il tocco sul sì: serve per aprire una pagina, che Safari permette solo lì. */
export function chiediPermesso({ titolo, spiegazione, contenuto, verbo = 'Sì', fai = () => {}, segnale }) {
  return new Promise((bene) => {
    const testo = crea('pre', 'contenuto', contenuto);
    testo.tabIndex = 0;
    const d = apri(titolo, [crea('p', '', spiegazione), testo], verbo);
    const fine = (esito) => {
      segnale?.removeEventListener('abort', basta);
      d.via();
      bene(esito);
    };
    const basta = () => fine(false);
    segnale?.addEventListener('abort', basta, { once: true });
    d.no.addEventListener('click', basta);
    d.finestra.addEventListener('cancel', (e) => { e.preventDefault(); basta(); });
    d.si.addEventListener('click', () => { fai(); fine(true); });
    d.no.focus();
  });
}

/** Chiede una chiave. controlla(valore) → '' oppure che cosa non va. → Promise<valore|null> */
export function chiediChiave(nome, dove, controlla) {
  return new Promise((bene) => {
    const campo = Object.assign(crea('input', 'campo-chiave'), { type: 'password', autocomplete: 'off', autocapitalize: 'off', spellcheck: false, placeholder: 'Incolla qui la chiave' });
    campo.setAttribute('aria-label', `Chiave di ${nome}`);
    const sbaglio = crea('p', 'pericolo');
    sbaglio.setAttribute('role', 'alert');
    const d = apri(`La chiave di ${nome}`, [crea('p', '', `La trovi nel tuo account, su ${dove}. Resta cifrata su questo iPhone e va solo a ${nome}. Ogni domanda la paghi tu a ${nome}.`), campo, sbaglio], 'Salva');
    const fine = (esito) => { campo.value = ''; d.via(); bene(esito); };
    const salva = () => {
      const valore = campo.value.trim();
      sbaglio.textContent = controlla(valore);
      if (!sbaglio.textContent) fine(valore);
    };
    d.no.textContent = 'Annulla';
    d.no.addEventListener('click', () => fine(null));
    d.finestra.addEventListener('cancel', (e) => { e.preventDefault(); fine(null); });
    d.si.addEventListener('click', salva);
    campo.addEventListener('keydown', (e) => { if (e.key === 'Enter') salva(); });
    campo.focus();
  });
}

/** Un promemoria arrivato alla sua ora. */
export function mostraAvviso(titolo, testo) {
  return new Promise((bene) => {
    const d = apri(titolo, [crea('p', 'avviso-grande', testo)], 'Va bene');
    d.no.textContent = 'Tra 10 minuti';
    const fine = (ancora) => { d.via(); bene(ancora); };
    d.no.addEventListener('click', () => fine(true));
    d.si.addEventListener('click', () => fine(false));
    d.finestra.addEventListener('cancel', (e) => { e.preventDefault(); fine(false); });
    d.si.focus();
  });
}
