// Scarica i dati della nuova guida di Boundless Black 2 (https://low-priority.github.io/boundless-black-2-Data/)
// e scrive data/guida2.json: dove si trovano MT e MN, tutor di mosse (cocci) e chi le impara, mosse che mancano
// alla guida della wiki, traduzioni italiane (dal dizionario della guida stessa).
//
//   node tools/guida2.mjs
//
// Il file prodotto è piccolo e va nel repository; la guida non serve a chi usa il tracker.
import { mkdtempSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const SITO = 'https://low-priority.github.io/boundless-black-2-Data/';
const dati = async (p) => { const r = await fetch(SITO + p); if (!r.ok) throw new Error(`${p}: ${r.status}`); return r; };

const manifest = await (await dati('data/manifest.json')).json();
const tutors = await (await dati('data/en/tutors.json')).json();
const dex = await (await dati('data/en/dex.json')).json();
const dizionario = await (await dati('data/i18n/it.json')).json();
// il traduttore della guida (i18n.js) si usa così com'è, da una cartella temporanea
const cartella = mkdtempSync(join(tmpdir(), 'bb2-guida2-'));
writeFileSync(join(cartella, 'i18n.js'), await (await dati('i18n.js')).text());
const I = createRequire(import.meta.url)(join(cartella, 'i18n.js'));
const it = I.translatePage('tutors', tutors, dizionario).data;

// nomi dei luoghi come nella mappa della wiki (la traduzione delle MT della guida ne usa altri qua e là)
const CORREZIONI = [['Centro Commerciale 9', 'Magazzini Nove'], ['Cantiere di Zondopoli', 'Cantiere Zondopoli'],
  ['Grotta Fonte', 'Falda Sotterranea'], ['Castello di N', 'Palazzo di N'], ['Lentopoli', 'Poggiovento']];
const corretto = (x) => CORREZIONI.reduce((a, [da, a2]) => a.split(da).join(a2), x);
const traduzioni = {};
const tr = (en, x) => { if (en && x && en !== x) traduzioni[en] = corretto(x); };

// MT e MN: dove si trovano in Boundless Black 2
const mt = {};
tutors.tms.forEach((t, i) => {
  const x = it.tms[i];
  mt[t.c] = { m: t.m, en: t.w, it: corretto(x.w), tag: t.tag || '' };
  tr(t.w, x.w);
});

// tutor: gruppi (cocci rossi, blu, gialli, verdi, speciali) e mosse
const COLORI = { 1: '#d04040', 2: '#3f78d8', 3: '#d8b020', 4: '#3f9f4f', 5: '#9a5fd0' };
const gruppi = tutors.tutorGroups.map((g, i) => {
  const x = it.tutorGroups[i];
  tr(g.name, x.name); tr(g.loc, x.loc);
  return { id: g.id, en: g.name, it: x.name, luogo: g.loc, colore: COLORI[g.id] ?? '#888' };
});
const tutor = tutors.tutors.map((t, i) => {
  const x = it.tutors[i];
  if (typeof t[1] === 'string') tr(t[1], x[1]);
  tr(t[3], x[3]);
  return t;                                   // [gruppo, costo (cocci) o nome del tutor speciale, mossa, luogo]
});

// chi impara cosa dal tutor (dai dati del Pokédex della guida: [gruppo, costo, mossa])
const imparano = {};
for (const m of dex.mons) if (m.tut?.length) imparano[m.k] = m.tut.map(([g, , id]) => [g, id]);
// MT/MN di ogni Pokémon: la nuova guida ne ha molte di più (la wiki le sostituisce con queste)
const mtMon = {};
// (compatte: «1 2 h3» = MT01, MT02, MN03; la mossa si ricava da mt)
for (const m of dex.mons) {
  if (!m.tm?.length || m.same) continue;
  if (m.tm.some(([c, id]) => mt[c]?.m !== id)) throw new Error(`MT diversa da quella dell'elenco: ${m.n}`);
  mtMon[m.k] = m.tm.map(([c]) => (c.startsWith('HM') ? 'h' : '') + parseInt(c.slice(2), 10)).join(' ');
}

// le mosse (anche quelle che mancano alla guida della wiki: Incendio, Idrocannone...)
const mosse = {};
for (const [id, m] of Object.entries(tutors.moves)) {
  mosse[id] = m.slice(0, 6);                  // [nome, tipo, categoria, potenza, precisione, PP]
  tr(m[0], it.moves[id]?.[0]);
}

const out = {
  nota: `Generato da tools/guida2.mjs dalla guida ${SITO} (versione ${manifest.version}).`,
  versione: manifest.version,
  mt, gruppi, tutor, imparano, mtMon, mosse, traduzioni,
};
const dest = join(dirname(fileURLToPath(import.meta.url)), '..', 'data', 'guida2.json');
writeFileSync(dest, JSON.stringify(out));
console.log(`scritto ${dest}: ${Object.keys(mt).length} MT/MN, ${tutor.length} tutor, ${Object.keys(imparano).length} Pokémon, ${Object.keys(traduzioni).length} traduzioni`);
