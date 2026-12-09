// Accesso alla RAM del Nintendo DS emulato.
//
// EmulatorJS non espone la memoria del gioco, ma il nucleo melonDS gira in WebAssembly: la RAM principale
// del DS (4 MB, indirizzi 0x02000000-0x023FFFFF) è un blocco dentro la memoria WebAssembly del nucleo.
// 1. catturiamo le memorie WebAssembly intercettando WebAssembly.instantiate (va fatto PRIMA di caricare l'emulatore);
// 2. troviamo dove inizia la RAM del DS: all'avvio il DS copia l'intestazione della ROM in 0x027FFE00
//    (= offset 0x3FFE00 della RAM, che si ripete ogni 4 MB) e il codice ARM9 all'indirizzo indicato
//    nell'intestazione. Un blocco che ha entrambe le cose al posto giusto è la RAM.

const MEMORIE = new Set();
const RAM_DIM = 0x400000;
const OFF_INTESTAZIONE = 0x3ffe00;

/** Da chiamare prima di caricare EmulatorJS. */
export function catturaMemorieWasm() {
  if (WebAssembly.__bb2) return;
  WebAssembly.__bb2 = true;
  const raccogli = (risultato, imports) => {
    const istanza = risultato?.instance ?? risultato;
    for (const v of Object.values(istanza?.exports ?? {})) if (v instanceof WebAssembly.Memory) MEMORIE.add(v);
    for (const modulo of Object.values(imports ?? {})) {
      for (const v of Object.values(modulo ?? {})) if (v instanceof WebAssembly.Memory) MEMORIE.add(v);
    }
  };
  const inst = WebAssembly.instantiate;
  WebAssembly.instantiate = async function (fonte, imports, ...resto) {
    const r = await inst.call(this, fonte, imports, ...resto);
    raccogli(r, imports);
    return r;
  };
  const instStream = WebAssembly.instantiateStreaming;
  if (instStream) {
    WebAssembly.instantiateStreaming = async function (fonte, imports, ...resto) {
      const r = await instStream.call(this, fonte, imports, ...resto);
      raccogli(r, imports);
      return r;
    };
  }
}

function uguali(a, ia, b, ib, n) {
  for (let i = 0; i < n; i++) if (a[ia + i] !== b[ib + i]) return false;
  return true;
}

/** Cerca `ago` dentro `pagliaio` (solo le prime occorrenze, al massimo `max`). */
function cerca(pagliaio, ago, max = 64) {
  const out = [];
  const primo = ago[0];
  const fine = pagliaio.length - ago.length;
  let i = pagliaio.indexOf(primo);
  while (i !== -1 && i <= fine && out.length < max) {
    if (uguali(pagliaio, i, ago, 0, ago.length)) out.push(i);
    i = pagliaio.indexOf(primo, i + 1);
  }
  return out;
}

/** La RAM del DS dentro una memoria WebAssembly: lettura e scrittura per indirizzo DS. */
export class RamDS {
  constructor(memoria, base) {
    this.memoria = memoria;
    this.base = base;
  }
  /** La vista va ricreata se la memoria WebAssembly cresce (il vecchio buffer viene staccato). */
  get u8() {
    const buf = this.memoria.buffer;
    if (this._buf !== buf) {
      this._buf = buf;
      this._u8 = new Uint8Array(buf, this.base, RAM_DIM);
      this._dv = new DataView(buf, this.base, RAM_DIM);
    }
    return this._u8;
  }
  get dv() {
    void this.u8;
    return this._dv;
  }
  static off(indirizzo) {
    return (indirizzo >>> 0) & (RAM_DIM - 1);
  }
  leggi8(a) { return this.u8[RamDS.off(a)]; }
  leggi16(a) { return this.dv.getUint16(RamDS.off(a), true); }
  leggi32(a) { return this.dv.getUint32(RamDS.off(a), true); }
  scrivi8(a, v) { this.u8[RamDS.off(a)] = v; }
  scrivi16(a, v) { this.dv.setUint16(RamDS.off(a), v, true); }
  scrivi32(a, v) { this.dv.setUint32(RamDS.off(a), v >>> 0, true); }
  blocco(a, n) { const o = RamDS.off(a); return this.u8.slice(o, o + n); }
}

/**
 * Trova la RAM del DS confrontando la memoria dell'emulatore con l'intestazione e il codice ARM9 della ROM.
 * @param {Uint8Array} rom i primi byte della ROM bastano se contengono intestazione e ARM9 (meglio la ROM intera)
 * @returns {{ram: RamDS, dettagli: object} | null}
 */
export function trovaRam(rom) {
  const dv = new DataView(rom.buffer, rom.byteOffset, rom.byteLength);
  const arm9Rom = dv.getUint32(0x20, true);
  const arm9Ram = dv.getUint32(0x28, true);
  const intestazione = rom.subarray(0, 0x40);   // titolo, codice gioco, offset: abbastanza unico
  const prova = [];
  for (const mem of MEMORIE) {
    const heap = new Uint8Array(mem.buffer);
    for (const p of cerca(heap, intestazione)) {
      const base = p - OFF_INTESTAZIONE;
      if (base < 0 || base + RAM_DIM > heap.length) continue;
      // il codice ARM9 copiato in RAM: confronto 256 byte all'inizio e dopo la "secure area" (primi 2 KB,
      // che nei giochi commerciali può cambiare all'avvio); vale il blocco più simile
      const offArm9 = (arm9Ram >>> 0) - 0x02000000;
      let simili = 0;
      for (const salto of [0, 0x800]) {
        let n = 0;
        if (offArm9 >= 0 && offArm9 + salto + 256 < RAM_DIM && arm9Rom + salto + 256 <= rom.length) {
          for (let i = 0; i < 256; i++) if (heap[base + offArm9 + salto + i] === rom[arm9Rom + salto + i]) n++;
        }
        simili = Math.max(simili, n);
      }
      prova.push({ mem, base, simili });
    }
  }
  prova.sort((a, b) => b.simili - a.simili);
  const migliore = prova[0];
  if (!migliore || migliore.simili < 200) {
    return { ram: null, dettagli: { memorie: MEMORIE.size, candidati: prova.length, migliore: migliore?.simili ?? 0 } };
  }
  return {
    ram: new RamDS(migliore.mem, migliore.base),
    dettagli: { memorie: MEMORIE.size, candidati: prova.length, base: migliore.base, arm9Uguali: migliore.simili },
  };
}

export function numeroMemorie() {
  return MEMORIE.size;
}
