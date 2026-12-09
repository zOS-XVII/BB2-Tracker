// Dati salvati nel browser (IndexedDB): le ROM, per non doverle riscegliere ogni volta, e i save state.
// Non lasciano mai il computer di chi gioca.

const DB = 'bb2-tracker';
const ROM = 'rom';
const STATI = 'stati';

function apri() {
  return new Promise((ok, ko) => {
    const r = indexedDB.open(DB, 2);
    r.onupgradeneeded = () => {
      const db = r.result;
      if (!db.objectStoreNames.contains(ROM)) db.createObjectStore(ROM, { keyPath: 'id' });
      if (!db.objectStoreNames.contains(STATI)) db.createObjectStore(STATI, { keyPath: 'id' });
    };
    r.onsuccess = () => ok(r.result);
    r.onerror = () => ko(r.error);
  });
}

function richiesta(negozio, modo, fn) {
  return apri().then((db) => new Promise((ok, ko) => {
    const tx = db.transaction(negozio, modo);
    const r = fn(tx.objectStore(negozio));
    tx.oncomplete = () => { ok(r?.result); db.close(); };
    tx.onerror = () => { ko(tx.error); db.close(); };
  }));
}

// ------------------------------------------------------------------ ROM

export function idRom(file, codice) {
  return `${codice}-${file.size}-${file.name}`;
}

/** Salva la ROM (il File stesso: il browser lo conserva come file). */
export function salvaRom(file, info) {
  const id = idRom(file, info.codice);
  return richiesta(ROM, 'readwrite', (s) => s.put({ id, nome: file.name, dimensione: file.size, codice: info.codice, titolo: info.titolo, quando: Date.now(), file }))
    .then(() => id);
}

/** Elenco delle ROM salvate, dalla più recente (senza il contenuto). */
export async function elencoRom() {
  const tutte = (await richiesta(ROM, 'readonly', (s) => s.getAll())) ?? [];
  return tutte.map(({ file, ...resto }) => resto).sort((a, b) => b.quando - a.quando);
}

export async function prendiRom(id) {
  const r = await richiesta(ROM, 'readonly', (s) => s.get(id));
  if (r) await richiesta(ROM, 'readwrite', (s) => s.put({ ...r, quando: Date.now() }));
  return r?.file ?? null;
}

export function rimuoviRom(id) {
  return richiesta(ROM, 'readwrite', (s) => s.delete(id));
}

// ------------------------------------------------------------------ save state (9 slot per ROM)

// Indice leggero degli slot (localStorage): slot -> data, per i menu senza leggere gli stati (~10 MB l'uno).
function indice(rom) {
  try { return JSON.parse(localStorage.getItem('bb2t:slot:' + rom) || '{}'); } catch { return {}; }
}

export async function salvaStato(rom, slot, dati, sav = null) {
  const quando = Date.now();
  await richiesta(STATI, 'readwrite', (s) => s.put({ id: `${rom}#${slot}`, rom, slot, quando, dati, sav }));
  const i = indice(rom);
  i[slot] = quando;
  try { localStorage.setItem('bb2t:slot:' + rom, JSON.stringify(i)); } catch { /* niente */ }
}

export async function eliminaStato(rom, slot) {
  await richiesta(STATI, 'readwrite', (s) => s.delete(`${rom}#${slot}`));
  const i = indice(rom);
  delete i[slot];
  try { localStorage.setItem('bb2t:slot:' + rom, JSON.stringify(i)); } catch { /* niente */ }
}

export function leggiStato(rom, slot) {
  return richiesta(STATI, 'readonly', (s) => s.get(`${rom}#${slot}`));
}

/** Gli slot occupati di una ROM: { slot: data di salvataggio }. */
export function slotOccupati(rom) {
  return indice(rom);
}
