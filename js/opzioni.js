// Impostazioni dell'emulatore ricordate nel browser (localStorage).

const CHIAVE = 'bb2t:opzioni';

// Tasti del DS: e.code della tastiera (tasti fisici, così "<" e Ctrl sinistro funzionano su ogni layout).
// Predefiniti come nel melonDS dell'autore del progetto.
export const TASTI_PREDEFINITI = {
  A: 'KeyS', B: 'KeyA', X: 'ControlLeft', Y: 'IntlBackslash',
  L: 'KeyQ', R: 'KeyW', Select: 'KeyZ', Start: 'KeyX',
  Su: 'ArrowUp', Giu: 'ArrowDown', Sinistra: 'ArrowLeft', Destra: 'ArrowRight',
};

const PREDEFINITE = {
  tasti: TASTI_PREDEFINITI,
  disposizione: 'Top/Bottom',   // melonds_screen_layout
  distanza: '0',                // melonds_screen_gap (pixel)
  rotazione: 0,                 // 0, 90, 180, 270 gradi
  velocita: 3,                  // avanti veloce: 2, 3, 4 o 0 (massima)
  volume: 0.5,
  muto: false,
  osd: true,
  pannello: true,               // pannello del tracker a destra
  grafica: 'nitido',               // nitido | morbido | hq2 | hq4 | crt (filtri di EmulatorJS)
  multithread: true,            // usato solo se il browser lo permette (pagina isolata)
  mostraFps: true,
  savConStato: false,           // a ogni Shift+F scarica anche il .sav dello slot
};

let opzioni = (() => {
  try {
    const salvate = JSON.parse(localStorage.getItem(CHIAVE) || '{}');
    return { ...PREDEFINITE, ...salvate, tasti: { ...TASTI_PREDEFINITI, ...(salvate.tasti || {}) } };
  } catch {
    return { ...PREDEFINITE };
  }
})();

export function opz() {
  return opzioni;
}
export function impostaOpz(chiave, valore) {
  opzioni = { ...opzioni, [chiave]: valore };
  try { localStorage.setItem(CHIAVE, JSON.stringify(opzioni)); } catch { /* niente */ }
}
