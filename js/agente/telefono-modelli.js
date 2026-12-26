// Come si presentano i modelli che il proprietario ha messo sul telefono.

/** "qwen3-4b-abliterated-Q4_0.gguf" → "Qwen 3 4B" */
function nomeLeggibile(file) {
  const base = file.replace(/\.gguf$/i, '');
  const m = /^([a-z]+)[-_ ]?(\d+(?:\.\d+)?)[-_ ].*?\b(e?\d+(?:\.\d+)?b)(?=[-_ .]|$)/i.exec(base);
  if (!m) return base.replace(/[-_]+/g, ' ');
  const marca = m[1].length <= 3 ? m[1].toUpperCase() : m[1][0].toUpperCase() + m[1].slice(1);
  return `${marca} ${m[2]} ${m[3].toUpperCase()}`;
}

/** Quelli provati sull'S23 Ultra si riconoscono dal nome; gli altri si giudicano dal peso. */
function livello({ nome, byte }) {
  if (/gemma-?4-?e4b/i.test(nome)) return 'il più bravo';
  if (/abliterated|uncensored/i.test(nome)) return 'il più libero: dice di no meno spesso';
  return byte < 2e9 ? 'veloce' : byte < 3.5e9 ? 'equilibrato' : 'lento';
}

/** Dalla risposta di motore.stato all'elenco per le opzioni. */
export function elencoModelli({ motore, modelli }) {
  const nomi = modelli.map((m) => nomeLeggibile(m.nome));
  const doppio = (nome) => nomi.filter((n) => n === nome).length > 1;
  const conVersione = (file, nome) => (doppio(nome) ? `${nome} (${/Q\d\w*/i.exec(file)?.[0] ?? file})` : nome);
  return modelli.map((m, i) => ({ id: m.nome, nome: conVersione(m.nome, nomi[i]), livello: livello(m), prezzo: 'gratis', consigliato: m.nome === motore.modello }));
}
