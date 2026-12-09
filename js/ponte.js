// Collegamento con BB2 Ponte, il programma che legge la RAM del DS da melonDS (solo su questo PC, 127.0.0.1).

export const INDIRIZZO_PONTE = 'http://127.0.0.1:47123';

/** Stato del ponte: { app, versione, melonds, pid, ram, titolo, codice, dimRam, errore } oppure null se non risponde. */
export async function statoPonte() {
  try {
    const r = await fetch(INDIRIZZO_PONTE + '/stato', { cache: 'no-store' });
    return r.ok ? await r.json() : null;
  } catch {
    return null;
  }
}

/** La RAM del DS letta da melonDS attraverso il ponte (stessa interfaccia, ma asincrona). */
export class RamRemota {
  constructor() {
    this.remota = true;
    this.base = 0;
  }
  async leggi(indirizzo, n) {
    const r = await fetch(`${INDIRIZZO_PONTE}/leggi?addr=0x${(indirizzo >>> 0).toString(16)}&len=${n}`, { cache: 'no-store' });
    if (!r.ok) throw new Error('RAM non disponibile');
    return new Uint8Array(await r.arrayBuffer());
  }
  /** Più pezzi in una sola richiesta: [[indirizzo, lunghezza], ...] → un Uint8Array per pezzo. */
  async leggiMolti(pezzi) {
    const r = await fetch(INDIRIZZO_PONTE + '/leggi', { method: 'POST', body: JSON.stringify(pezzi), cache: 'no-store' });
    if (!r.ok) throw new Error('RAM non disponibile');
    const tutto = new Uint8Array(await r.arrayBuffer());
    let o = 0;
    return pezzi.map(([, n]) => { const p = tutto.subarray(o, o + n); o += n; return p; });
  }
}
