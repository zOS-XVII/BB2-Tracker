// Testi dei giochi Pokémon di quinta generazione (file di messaggi dentro i NARC a/0/0/2 e a/0/0/3).
//
// Formato di un file: u16 sezioni, u16 righe, u32 dimensione, u32 (0), u32 offset delle sezioni.
// Ogni sezione: u32 dimensione, poi per ogni riga { u32 offset dalla sezione, u16 caratteri, u16 ? }, poi i testi.
// Ogni riga è cifrata carattere per carattere (UTF-16): si decifra dall'ultimo carattere, che in chiaro vale
// 0xFFFF (fine riga), e la chiave ruota di 3 bit a ogni carattere.

/** Le righe di un file di testo (array di stringhe), o null se il formato non torna. */
export function leggiTesti(dati) {
  if (!dati || dati.length < 16) return null;
  const dv = new DataView(dati.buffer, dati.byteOffset, dati.byteLength);
  const sezioni = dv.getUint16(0, true);
  const righe = dv.getUint16(2, true);
  if (sezioni < 1 || sezioni > 8 || righe > 20000) return null;
  const inizio = dv.getUint32(12, true);
  if (inizio + 4 + righe * 8 > dati.length) return null;
  const out = [];
  for (let i = 0; i < righe; i++) {
    const off = inizio + dv.getUint32(inizio + 4 + i * 8, true);
    const n = dv.getUint16(inizio + 4 + i * 8 + 4, true);
    if (off + n * 2 > dati.length || n === 0) { out.push(''); continue; }
    const car = new Uint16Array(n);
    for (let j = 0; j < n; j++) car[j] = dv.getUint16(off + j * 2, true);
    let chiave = car[n - 1] ^ 0xffff;
    for (let j = n - 1; j >= 0; j--) {
      car[j] ^= chiave;
      chiave = ((chiave >>> 3) | (chiave << 13)) & 0xffff;
    }
    out.push(decodifica(car));
  }
  return out;
}

/** Caratteri del gioco -> testo leggibile (le variabili e i comandi di formato si saltano). */
function decodifica(car) {
  let s = '';
  for (let i = 0; i < car.length; i++) {
    const c = car[i];
    if (c === 0xffff) break;
    if (c === 0xfffe) { s += '\n'; continue; }
    if (c === 0xf000) { i += 1 + (car[i + 2] ?? 0); continue; }   // variabile: comando + argomenti
    if (c === 0x246d) { s += '♂'; continue; }
    if (c === 0x246e) { s += '♀'; continue; }
    if (c < 0x20 || (c >= 0xd800 && c < 0xe000)) continue;
    s += String.fromCharCode(c);
  }
  return s;
}
