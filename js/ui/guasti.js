// Gli errori come li legge il proprietario. Quelli di programmazione restano nella console: qui si dice solo che è andata storta.

const NOSTRO_DIFETTO = 'Qualcosa non ha funzionato dentro GOLD. Riprova.';

export const messaggioDi = (errore) => ((errore?.codice || errore?.constructor === Error) && errore.message ? errore.message : NOSTRO_DIFETTO);
