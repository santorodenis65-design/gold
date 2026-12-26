// Dalle citazioni di Claude alle fonti da mostrare al proprietario.

const documenti = (messaggi) => messaggi.flatMap((m) => (Array.isArray(m.content) ? m.content : []))
  .filter((b) => b.type === 'web_fetch_tool_result' && b.content?.type === 'web_fetch_result')
  .map(({ content }) => ({ url: content.url, titolo: content.content?.title ?? null }));

/** Le citazioni di una ricerca hanno l'indirizzo; quelle di una pagina letta solo titolo e numero: si cerca la pagina. */
function indirizzo(citazione, pagine) {
  if (citazione.url) return citazione.url;
  const { document_title: titolo, document_index: i } = citazione;
  const stessa = pagine[i];
  if (stessa && (!titolo || stessa.titolo === titolo)) return stessa.url;
  return titolo ? pagine.find((p) => p.titolo === titolo)?.url : undefined;
}

/** Raccoglie le fonti di un turno, una per indirizzo; nuove() rende quelle non ancora mostrate. */
export function creaFonti() {
  const viste = new Set();
  let daMostrare = [];
  return {
    raccogli(content, messaggi) {
      const pagine = documenti(messaggi);
      for (const c of content.flatMap((b) => (b.type === 'text' ? b.citations ?? [] : []))) {
        const url = indirizzo(c, pagine);
        if (!url || viste.has(url)) continue;
        viste.add(url);
        daMostrare = [...daMostrare, { tipo: 'fonte', titolo: c.title ?? c.document_title ?? url, url, citato: c.cited_text ?? '' }];
      }
    },
    nuove() {
      const adesso = daMostrare;
      daMostrare = [];
      return adesso;
    },
  };
}
