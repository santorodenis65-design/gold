// Tiene GOLD dentro l'iPhone: dopo la prima apertura funziona anche senza internet. Una versione nuova entra quando GOLD si chiude e si riapre.
const VERSIONE = 'd186fa060b', FILE = ["./", "comune/caratteri5x7.json", "css/base.css", "css/icone.css", "css/ios.css", "css/iphone.css", "css/scena.css", "css/sessione.css", "css/viste.css", "gioco/cornice.html", "gioco/esempi/copertine.json", "gioco/esempi/elenco.json", "gioco/esempi/faro-nel-buio.js", "gioco/esempi/pioggia-doro.js", "gioco/esempi/quattro-corsie.js", "gioco/esempi/serpente-neon.js", "gioco/esempi/torre-storta.js", "gioco/esempi/ultima-batteria.js", "gioco/modelli/comune.js", "gioco/modelli/corri.js", "gioco/modelli/corsie.js", "gioco/modelli/mattoncini.js", "gioco/modelli/pila.js", "gioco/modelli/raccogli.js", "gioco/modelli/serpente.js", "gioco/modelli/spara.js", "gioco/modelli/taratura.json", "gioco/motore/API.md", "gioco/motore/nucleo.js", "gioco/prova.html", "gioco/python.html", "img/cursore.svg", "img/forma-giochi.jpg", "img/forma-memoria.jpg", "img/forma-programmi.jpg", "img/giochi/faro-nel-buio.jpg", "img/giochi/pioggia-doro.jpg", "img/giochi/quattro-corsie.jpg", "img/giochi/serpente-neon.jpg", "img/giochi/torre-storta.jpg", "img/giochi/ultima-batteria.jpg", "img/icona-180.png", "img/icona-192.png", "img/icona-512.png", "img/nucleo-attesa.jpg", "img/nucleo-scoppio.jpg", "img/nucleo-vivo.jpg", "img/prompt-spento.svg", "img/prompt.svg", "js/accensione.js", "js/agente/avvia.js", "js/agente/cambio-come.js", "js/agente/cambio-detto.js", "js/agente/chatgpt-azioni.js", "js/agente/chatgpt-errori.js", "js/agente/chatgpt-flusso.js", "js/agente/chatgpt-prezzi.js", "js/agente/chatgpt-storia.js", "js/agente/chatgpt.js", "js/agente/claude-errori.js", "js/agente/claude-flusso.js", "js/agente/claude-fonti.js", "js/agente/claude-modelli.js", "js/agente/claude-prezzi.js", "js/agente/claude-richiesta.js", "js/agente/claude-storia.js", "js/agente/claude-strumenti.js", "js/agente/claude-turno.js", "js/agente/claude.js", "js/agente/conversazione.js", "js/agente/frase-semplice.js", "js/agente/freno-giochi.js", "js/agente/fusione.js", "js/agente/giochi-detti.js", "js/agente/giochi-voci.js", "js/agente/giochi.js", "js/agente/istruzioni.js", "js/agente/letture.js", "js/agente/memoria.js", "js/agente/pagine-impostazioni.js", "js/agente/promemoria.js", "js/agente/quando.js", "js/agente/regia.js", "js/agente/rete.js", "js/agente/ricordi-utili.js", "js/agente/scorciatoie.js", "js/agente/sdk.js", "js/agente/spesa.js", "js/agente/strumenti.js", "js/agente/telefono-flusso.js", "js/agente/telefono-modelli.js", "js/agente/telefono-motore.js", "js/agente/telefono-parole.js", "js/agente/telefono-storia.js", "js/agente/telefono.js", "js/agente/validatore.js", "js/giochi/a-scelta.js", "js/giochi/aspetto.js", "js/giochi/cambi.js", "js/giochi/collaudo.js", "js/giochi/controllo.js", "js/giochi/cose.js", "js/giochi/dubbi.js", "js/giochi/emoji.js", "js/giochi/fabbrica.js", "js/giochi/figure.js", "js/giochi/fotografia.js", "js/giochi/frase.js", "js/giochi/insieme.js", "js/giochi/italiano.js", "js/giochi/misure-dette.js", "js/giochi/nome-detto.js", "js/giochi/novita.js", "js/giochi/parole.js", "js/giochi/quanto.js", "js/giochi/richiesta.js", "js/giochi/righe.js", "js/giochi/ruoli.js", "js/giochi/scheda.js", "js/giochi/sms.js", "js/giochi/testi.js", "js/giochi/vocabolario.js", "js/iphone/archivio.js", "js/iphone/cabina.js", "js/iphone/chiavi.js", "js/iphone/comune.js", "js/iphone/dialoghi.js", "js/iphone/gesti.js", "js/iphone/lavoratore.js", "js/iphone/motore.js", "js/iphone/ponte.js", "js/iphone/promemoria.js", "js/iphone/python.js", "js/iphone/raccolta-giochi.js", "js/iphone/rete.js", "js/iphone/schermo.js", "js/iphone/strumenti.js", "js/nativo.js", "js/principale.js", "js/scena/biscia.js", "js/scena/livelli.js", "js/scena/nucleo.js", "js/scena/serpente.js", "js/scena/telefono.js", "js/ui/app.js", "js/ui/benvenuto.js", "js/ui/console.js", "js/ui/copertina.js", "js/ui/dom.js", "js/ui/foglio.js", "js/ui/gestione-giochi.js", "js/ui/gestione-opzioni.js", "js/ui/giochi.js", "js/ui/guasti.js", "js/ui/led.js", "js/ui/lettere.js", "js/ui/nomi.js", "js/ui/opzioni.js", "js/ui/pannello.js", "js/ui/parla.js", "js/ui/parti.js", "js/ui/preferenze.js", "js/ui/programmi.js", "js/ui/prova.js", "js/ui/risposta.js", "js/ui/scrivi.js", "js/ui/sessione.js", "js/ui/storia.js", "js/ui/testo-dom.js", "js/ui/testo.js", "js/ui/tocchi.js", "js/ui/visibile.js", "js/ui/volto.js", "lib/anthropic.js", "lib/openai.js", "manifest.webmanifest"];
// il motore dell'AI e Python pesano: si prendono dopo, con calma, e non si riscaricano se non cambiano
const PESI = 'gold-pesi-a7efb689cd', PESANTI = ["lib/ai/wllama.js", "lib/ai/wllama.wasm", "lib/python/dentro.py", "lib/python/pyodide-lock.json", "lib/python/pyodide.asm.js", "lib/python/pyodide.asm.wasm", "lib/python/pyodide.js", "lib/python/python_stdlib.zip", "lib/python/racconto_dentro.py"];
const SCAFFALE = `gold-${VERSIONE}`;
self.addEventListener('install', (e) => {
  e.waitUntil((async () => {
    await (await caches.open(SCAFFALE)).addAll(FILE.map((f) => new Request(f, { cache: 'reload' })));
    // chi aveva già i pesi vecchi riceve prima i nuovi: finché non ci sono tutti resta in uso la versione di prima
    if ((await caches.keys()).some((n) => n.startsWith('gold-pesi-') && n !== PESI)) await tuttiIPesi();
  })());
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((nomi) => Promise.all(nomi.filter((n) => /^gold-/.test(n) && n !== SCAFFALE && n !== PESI).map((n) => caches.delete(n)))).then(() => self.clients.claim()));
});
const pesante = (u) => PESANTI.some((f) => u.pathname.endsWith(`/${f}`));
async function prendi(richiesta) {
  const c = await caches.open(PESI), c_e = await c.match(richiesta, { ignoreSearch: true });
  if (c_e) return c_e;
  const r = await fetch(new Request(richiesta, { cache: 'reload' }));
  if (r.ok) await c.put(richiesta, r.clone());
  return r;
}
async function tuttiIPesi() {
  for (const f of PESANTI) if (!(await prendi(new URL(f, self.registration.scope).href)).ok) throw new Error(`manca ${f}`);
}
self.addEventListener('message', (e) => {
  if (e.data === 'prendi i pesi') e.waitUntil(tuttiIPesi().catch(() => {})); // riprova alla prossima apertura
});
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin || !u.href.startsWith(self.registration.scope)) return;
  if (pesante(u)) { e.respondWith(prendi(e.request.url)); return; }
  e.respondWith((async () => {
    const c = await caches.open(SCAFFALE);
    const preso = e.request.mode === 'navigate' ? await c.match('./') : await c.match(e.request, { ignoreSearch: true });
    return preso ?? fetch(e.request);
  })());
});
