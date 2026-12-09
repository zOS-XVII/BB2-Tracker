// Tipi nell'ordine dei giochi (lo stesso della ROM): nomi, colori ed efficacia (regole moderne, con il Folletto).

export const TIPI_EN = ['Normal', 'Fighting', 'Flying', 'Poison', 'Ground', 'Rock', 'Bug', 'Ghost', 'Steel', 'Fire', 'Water', 'Grass', 'Electric', 'Psychic', 'Ice', 'Dragon', 'Dark', 'Fairy'];
export const TIPI_IT = ['Normale', 'Lotta', 'Volante', 'Veleno', 'Terra', 'Roccia', 'Coleottero', 'Spettro', 'Acciaio', 'Fuoco', 'Acqua', 'Erba', 'Elettro', 'Psico', 'Ghiaccio', 'Drago', 'Buio', 'Folletto'];
export const COLORI = ['#9fa19f', '#ff8000', '#81b9ef', '#9141cb', '#915121', '#afa981', '#91a119', '#704170', '#60a1b8', '#e62829', '#2980ef', '#3fa129', '#fac000', '#ef4179', '#3dcef3', '#5060e1', '#624d4e', '#ef70ef'];

const [NOR, LOT, VOL, VEL, TER, ROC, COL, SPE, ACC, FUO, ACQ, ERB, ELE, PSI, GHI, DRA, BUI, FOL] = TIPI_EN.map((_, i) => i);

// attacco -> { difesa: moltiplicatore } (solo i valori diversi da 1)
const TABELLA = {
  [NOR]: { [ROC]: 0.5, [SPE]: 0, [ACC]: 0.5 },
  [LOT]: { [NOR]: 2, [VOL]: 0.5, [VEL]: 0.5, [ROC]: 2, [COL]: 0.5, [SPE]: 0, [ACC]: 2, [PSI]: 0.5, [GHI]: 2, [BUI]: 2, [FOL]: 0.5 },
  [VOL]: { [LOT]: 2, [ROC]: 0.5, [COL]: 2, [ACC]: 0.5, [ERB]: 2, [ELE]: 0.5 },
  [VEL]: { [VEL]: 0.5, [TER]: 0.5, [ROC]: 0.5, [SPE]: 0.5, [ACC]: 0, [ERB]: 2, [FOL]: 2 },
  [TER]: { [VOL]: 0, [VEL]: 2, [ROC]: 2, [COL]: 0.5, [ACC]: 2, [FUO]: 2, [ERB]: 0.5, [ELE]: 2 },
  [ROC]: { [LOT]: 0.5, [VOL]: 2, [TER]: 0.5, [COL]: 2, [ACC]: 0.5, [FUO]: 2, [GHI]: 2 },
  [COL]: { [LOT]: 0.5, [VOL]: 0.5, [VEL]: 0.5, [SPE]: 0.5, [ACC]: 0.5, [FUO]: 0.5, [ERB]: 2, [PSI]: 2, [BUI]: 2, [FOL]: 0.5 },
  [SPE]: { [NOR]: 0, [SPE]: 2, [PSI]: 2, [BUI]: 0.5 },
  [ACC]: { [ROC]: 2, [ACC]: 0.5, [FUO]: 0.5, [ACQ]: 0.5, [ELE]: 0.5, [GHI]: 2, [FOL]: 2 },
  [FUO]: { [ROC]: 0.5, [COL]: 2, [ACC]: 2, [FUO]: 0.5, [ACQ]: 0.5, [ERB]: 2, [GHI]: 2, [DRA]: 0.5 },
  [ACQ]: { [TER]: 2, [ROC]: 2, [FUO]: 2, [ACQ]: 0.5, [ERB]: 0.5, [DRA]: 0.5 },
  [ERB]: { [VOL]: 0.5, [VEL]: 0.5, [TER]: 2, [ROC]: 2, [COL]: 0.5, [ACC]: 0.5, [FUO]: 0.5, [ACQ]: 2, [ERB]: 0.5, [DRA]: 0.5 },
  [ELE]: { [VOL]: 2, [TER]: 0, [ACQ]: 2, [ERB]: 0.5, [ELE]: 0.5, [DRA]: 0.5 },
  [PSI]: { [LOT]: 2, [VEL]: 2, [ACC]: 0.5, [PSI]: 0.5, [BUI]: 0 },
  [GHI]: { [VOL]: 2, [TER]: 2, [ACC]: 0.5, [FUO]: 0.5, [ACQ]: 0.5, [ERB]: 2, [GHI]: 0.5, [DRA]: 2 },
  [DRA]: { [ACC]: 0.5, [DRA]: 2, [FOL]: 0 },
  [BUI]: { [LOT]: 0.5, [SPE]: 2, [PSI]: 2, [BUI]: 0.5, [FOL]: 0.5 },
  [FOL]: { [LOT]: 2, [VEL]: 0.5, [ACC]: 0.5, [FUO]: 0.5, [DRA]: 2, [BUI]: 2 },
};

/** Moltiplicatore di una mossa del tipo `attacco` contro un Pokémon dei tipi `difesa` (array di 1 o 2 tipi). */
export function efficacia(attacco, difesa) {
  return difesa.reduce((m, d) => m * (TABELLA[attacco]?.[d] ?? 1), 1);
}

export function nomeTipo(i, lingua) {
  return (lingua === 'it' ? TIPI_IT : TIPI_EN)[i] ?? '?';
}
