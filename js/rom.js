// Lettura di una ROM Nintendo DS: intestazione, file system interno (NitroFS) e archivi NARC.
// Tutto avviene nel browser: la ROM non lascia mai il computer di chi gioca.
// La ROM di Nero 2 pesa ~512 MB: si leggono dal file solo i pezzi che servono (Blob.slice).

const dec = new TextDecoder('latin1');

/** Una ROM letta a pezzi da un File/Blob. */
export class Rom {
  constructor(blob) {
    this.blob = blob;
    this.nome = blob.name ?? 'rom.nds';
    this.dimensione = blob.size;
  }
  async leggi(off, n) {
    return new Uint8Array(await this.blob.slice(off, off + n).arrayBuffer());
  }
  /** Intestazione + codice ARM9: quanto serve per riconoscere la RAM del DS. */
  async inizio() {
    const h = intestazione(await this.leggi(0, 0x200));
    const fine = Math.min(this.dimensione, Math.max(0x200, h.arm9.rom + 0x1000));
    return this.leggi(0, fine);
  }
  async apri() {
    this.h = intestazione(await this.leggi(0, 0x200));
    const fnt = await this.leggi(this.h.fnt.off, this.h.fnt.dim);
    const fat = await this.leggi(this.h.fat.off, this.h.fat.dim);
    this.file = fileSystem(fnt, fat);
    return this;
  }
  /** Contenuto di un file interno (es. 'a/0/1/6'). */
  async file_(percorso) {
    const pos = this.file?.get(percorso);
    return pos ? this.leggi(pos[0], pos[1] - pos[0]) : null;
  }
  async narc(percorso) {
    const dati = await this.file_(percorso);
    if (!dati) return null;
    try {
      return new Narc(dati);
    } catch {
      return null;
    }
  }
}

/** I campi dell'intestazione che servono (formato standard delle cartucce DS). */
export function intestazione(b) {
  const dv = new DataView(b.buffer, b.byteOffset, b.byteLength);
  const testo = (o, n) => dec.decode(b.subarray(o, o + n)).replace(/\0+$/, '');
  return {
    titolo: testo(0, 12),
    codice: testo(12, 4),
    produttore: testo(16, 2),
    versione: b[0x1e],
    arm9: { rom: dv.getUint32(0x20, true), ram: dv.getUint32(0x28, true), dim: dv.getUint32(0x2c, true) },
    fnt: { off: dv.getUint32(0x40, true), dim: dv.getUint32(0x44, true) },
    fat: { off: dv.getUint32(0x48, true), dim: dv.getUint32(0x4c, true) },
    dimensioneUsata: dv.getUint32(0x80, true),
  };
}

/** Nero 2 / Bianco 2: codice gioco IRE? / IRD? (l'ultima lettera è la regione). */
export function giocoRiconosciuto(codice, titolo = '') {
  // IMWE: il codice che usa Boundless Black 2 (versione NDSi Enhanced di Black 2)
  const gioco = { IRE: 'Pokémon Black 2', IRD: 'Pokémon White 2', IMW: 'Pokémon Boundless Black 2' }[codice.slice(0, 3)]
    ?? (titolo === 'POKEMON B2' ? 'Pokémon Black 2' : titolo === 'POKEMON W2' ? 'Pokémon White 2' : null);
  const regione = {
    O: 'USA/EUR (EN)', E: 'USA', P: 'EUR', I: 'ITA', D: 'GER', F: 'FRA', S: 'SPA', J: 'JPN', K: 'KOR',
  }[codice[3]] ?? codice[3];
  return { gioco, regione };
}

/** File system interno: percorso -> [inizio, fine] nella ROM. */
export function fileSystem(fnt, fat) {
  const dvn = new DataView(fnt.buffer, fnt.byteOffset, fnt.byteLength);
  const dvf = new DataView(fat.buffer, fat.byteOffset, fat.byteLength);
  const posizione = (id) => [dvf.getUint32(id * 8, true), dvf.getUint32(id * 8 + 4, true)];
  const file = new Map();
  if (fnt.length < 8) return file;
  const nDir = dvn.getUint16(6, true);
  if (nDir === 0 || nDir > 4096) return file;

  const visita = (dirId, percorso, profondita) => {
    if (profondita > 32) return;
    const base = (dirId & 0xfff) * 8;
    let p = dvn.getUint32(base, true);
    let idFile = dvn.getUint16(base + 4, true);
    while (p < fnt.length) {
      const len = fnt[p++];
      if (!len) break;
      const nome = dec.decode(fnt.subarray(p, p + (len & 0x7f)));
      p += len & 0x7f;
      if (len & 0x80) {
        const sotto = dvn.getUint16(p, true);
        p += 2;
        visita(sotto, percorso + nome + '/', profondita + 1);
      } else if ((idFile + 1) * 8 <= fat.length) {
        file.set(percorso + nome, posizione(idFile++));
      }
    }
  };
  visita(0xf000, '', 0);
  return file;
}

/** Un archivio NARC: elenco dei suoi file interni. */
export class Narc {
  constructor(dati) {
    this.dati = dati;
    const dv = new DataView(dati.buffer, dati.byteOffset, dati.byteLength);
    if (dec.decode(dati.subarray(0, 4)) !== 'NARC') throw new Error('non è un NARC');
    let p = dv.getUint16(0x0c, true);   // fine dell'intestazione NARC
    const blocchi = {};
    for (let i = 0; i < 3 && p + 8 <= dati.length; i++) {
      const firma = dec.decode(dati.subarray(p, p + 4));
      const dim = dv.getUint32(p + 4, true);
      blocchi[firma] = { p, dim };
      if (!dim) break;
      p += dim;
    }
    const btaf = blocchi.BTAF;
    const gmif = blocchi.GMIF;
    if (!btaf || !gmif) throw new Error('NARC senza BTAF/GMIF');
    const n = dv.getUint16(btaf.p + 8, true);
    const inizioDati = gmif.p + 8;
    this.voci = [];
    for (let i = 0; i < n; i++) {
      const a = dv.getUint32(btaf.p + 12 + i * 8, true);
      const b = dv.getUint32(btaf.p + 16 + i * 8, true);
      this.voci.push([inizioDati + a, inizioDati + b]);
    }
  }
  get numero() { return this.voci.length; }
  voce(i) {
    const [a, b] = this.voci[i];
    return this.dati.subarray(a, b);
  }
}
