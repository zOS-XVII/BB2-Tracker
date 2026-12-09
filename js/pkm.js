// I Pokémon in memoria nei giochi di quinta generazione (Nero/Bianco, Nero 2/Bianco 2): 220 byte cifrati.
//   0x00 PID (u32), 0x06 checksum (u16)
//   0x08-0x87: 4 blocchi da 32 byte, rimescolati in base al PID e cifrati con un generatore partito dal checksum
//   0x88-0xDB: dati da lotta (livello, PS, statistiche), cifrati con un generatore partito dal PID
// Un Pokémon decifrato è valido se la somma delle 64 parole dei blocchi coincide con il checksum.

export const DIM_PKM = 0xdc;

// ordine dei blocchi A,B,C,D per ciascuno dei 24 valori di ((PID >> 13) & 31) % 24
const ORDINI = [
  'ABCD', 'ABDC', 'ACBD', 'ACDB', 'ADBC', 'ADCB', 'BACD', 'BADC', 'BCAD', 'BCDA', 'BDAC', 'BDCA',
  'CABD', 'CADB', 'CBAD', 'CBDA', 'CDAB', 'CDBA', 'DABC', 'DACB', 'DBAC', 'DBCA', 'DCAB', 'DCBA',
];

function prng(seme) {
  let s = seme >>> 0;
  return () => {
    s = (Math.imul(s, 0x41c64e6d) + 0x6073) >>> 0;
    return s >>> 16;
  };
}

/**
 * Decifra un Pokémon (Uint8Array di 220 byte, o 136 senza dati da lotta).
 * @returns {Uint8Array|null} i byte in chiaro, con i blocchi in ordine A,B,C,D; null se il checksum non torna
 */
export function decifra(b) {
  if (b.length < 0x88) return null;
  const dv = new DataView(b.buffer, b.byteOffset, b.byteLength);
  const pid = dv.getUint32(0, true);
  const checksum = dv.getUint16(6, true);
  const out = new Uint8Array(b.length);
  out.set(b.subarray(0, 8));
  const o = new DataView(out.buffer);
  // blocchi: decifra
  const r = prng(checksum);
  const chiaro = new Uint16Array(64);
  let somma = 0;
  for (let i = 0; i < 64; i++) {
    chiaro[i] = dv.getUint16(8 + i * 2, true) ^ r();
    somma = (somma + chiaro[i]) & 0xffff;
  }
  if (somma !== checksum) return null;
  // blocchi: rimetti in ordine A,B,C,D
  const ordine = ORDINI[((pid >>> 13) & 31) % 24];
  for (let k = 0; k < 4; k++) {
    const dove = ordine.indexOf('ABCD'[k]);   // il blocco k-esimo (A..D) si trova in posizione `dove`
    for (let i = 0; i < 16; i++) o.setUint16(8 + k * 32 + i * 2, chiaro[dove * 16 + i], true);
  }
  // dati da lotta
  if (b.length >= DIM_PKM) {
    const r2 = prng(pid);
    for (let i = 0; i < (DIM_PKM - 0x88) / 2; i++) o.setUint16(0x88 + i * 2, dv.getUint16(0x88 + i * 2, true) ^ r2(), true);
  }
  return out;
}

/** I campi utili di un Pokémon decifrato. */
export function leggiPkm(c) {
  const dv = new DataView(c.buffer, c.byteOffset, c.byteLength);
  const iv = dv.getUint32(0x38, true);
  const p = {
    pid: dv.getUint32(0, true),
    specie: dv.getUint16(0x08, true),
    strumento: dv.getUint16(0x0a, true),
    idAllenatore: dv.getUint16(0x0c, true),
    esperienza: dv.getUint32(0x10, true),
    amicizia: c[0x14],
    abilitaByte: c[0x15],
    ev: [c[0x18], c[0x19], c[0x1a], c[0x1c], c[0x1d], c[0x1b]],          // PS Att Dif AttSp DifSp Vel
    mosse: [0, 1, 2, 3].map((i) => dv.getUint16(0x28 + i * 2, true)),
    pp: [0, 1, 2, 3].map((i) => c[0x30 + i]),
    iv: [0, 5, 10, 20, 25, 15].map((s) => (iv >>> s) & 31),            // PS Att Dif AttSp DifSp Vel
    uovo: !!((iv >>> 30) & 1),
    femmina: !!(c[0x40] & 2), senzaSesso: !!(c[0x40] & 4),
    forma: c[0x40] >>> 3,
    natura: c[0x41],
    abilitaNascosta: !!(c[0x42] & 1),
    luogoUovo: dv.getUint16(0x7e, true),
    luogoIncontro: dv.getUint16(0x80, true),
    livelloIncontro: c[0x84] & 0x7f,
  };
  if (c.length >= DIM_PKM) {
    // stato a bit come nei giochi (0-2 sonno, 3 veleno, 4 scottatura, 5 congelamento, 6 paralisi, 7 tossina) ->
    // stesso numero della lotta (bw2.js): 1 paralisi, 2 sonno, 3 congelamento, 4 scottatura, 5 veleno
    const s = dv.getUint32(0x88, true);
    p.stato = s & 7 ? 2 : s & 0x40 ? 1 : s & 0x20 ? 3 : s & 0x10 ? 4 : s & 0x88 ? 5 : 0;
    p.tossico = !!(s & 0x80);
    p.livello = c[0x8c];
    p.ps = dv.getUint16(0x8e, true);
    p.psMax = dv.getUint16(0x90, true);
    p.stat = [p.psMax, dv.getUint16(0x92, true), dv.getUint16(0x94, true), dv.getUint16(0x98, true), dv.getUint16(0x9a, true), dv.getUint16(0x96, true)];
  }
  return p;
}

/** Cifra un Pokémon in chiaro (blocchi in ordine A,B,C,D): l'inverso di decifra, per i test. */
export function cifra(c) {
  const dv = new DataView(c.buffer, c.byteOffset, c.byteLength);
  const pid = dv.getUint32(0, true);
  const parole = new Uint16Array(64);
  for (let i = 0; i < 64; i++) parole[i] = dv.getUint16(8 + i * 2, true);
  let somma = 0;
  for (const w of parole) somma = (somma + w) & 0xffff;
  const out = new Uint8Array(c.length);
  out.set(c.subarray(0, 8));
  const o = new DataView(out.buffer);
  o.setUint16(6, somma, true);
  const ordine = ORDINI[((pid >>> 13) & 31) % 24];
  const r = prng(somma);
  for (let dove = 0; dove < 4; dove++) {
    const k = 'ABCD'.indexOf(ordine[dove]);
    for (let i = 0; i < 16; i++) o.setUint16(8 + dove * 32 + i * 2, parole[k * 16 + i] ^ r(), true);
  }
  if (c.length >= DIM_PKM) {
    const r2 = prng(pid);
    for (let i = 0; i < (DIM_PKM - 0x88) / 2; i++) o.setUint16(0x88 + i * 2, dv.getUint16(0x88 + i * 2, true) ^ r2(), true);
  }
  return out;
}
