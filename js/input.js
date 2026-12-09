// Tastiera: tasti del DS (rimappabili) e scorciatoie stile melonDS.
// EmulatorJS ascolta la tastiera solo quando il gioco ha il focus: qui la gestiamo noi su tutta la pagina
// e passiamo i tasti al nucleo con simulateInput. Il gamepad resta gestito da EmulatorJS.
import { opz } from './opzioni.js';

/** Indici dei pulsanti libretro usati da EmulatorJS. */
export const PULSANTI = { B: 0, Y: 1, Select: 2, Start: 3, Su: 4, Giu: 5, Sinistra: 6, Destra: 7, A: 8, X: 9, L: 10, R: 11 };

/** Nome leggibile di un tasto (e.code). */
export function nomeTasto(code) {
  if (!code) return '—';
  const speciali = {
    IntlBackslash: '<', ControlLeft: 'Ctrl sin.', ControlRight: 'Ctrl des.', ShiftLeft: 'Shift sin.', ShiftRight: 'Shift des.',
    AltLeft: 'Alt', AltRight: 'Alt Gr', ArrowUp: '↑', ArrowDown: '↓', ArrowLeft: '←', ArrowRight: '→',
    Space: 'Spazio', Enter: 'Invio', Backspace: '⌫', Tab: 'Tab', Escape: 'Esc',
  };
  if (speciali[code]) return speciali[code];
  if (code.startsWith('Key')) return code.slice(3);
  if (code.startsWith('Digit')) return code.slice(5);
  if (code.startsWith('Numpad')) return 'Num ' + code.slice(6);
  return code;
}

/**
 * @param {object} az azioni: premi(indice, giu), salvaStato(n), caricaStato(n), annullaCaricamento(),
 *   avantiVeloce(attivo), pausa(), reset(), apriRom(), schermoIntero(), screenshot()
 */
export function avviaTastiera(az) {
  let catturaTasto = null;   // quando il dialogo "Tasti" aspetta un tasto
  const premuti = new Set();

  const suTasto = (e, giu) => {
    const dentroCampo = /^(INPUT|TEXTAREA|SELECT)$/.test(e.target?.tagName) && e.target.type !== 'checkbox';
    if (catturaTasto) {
      if (giu) { e.preventDefault(); e.stopPropagation(); const f = catturaTasto; catturaTasto = null; f(e.code); }
      return;
    }
    if (dentroCampo) return;

    // scorciatoie (solo alla pressione)
    const f = /^F([1-9])$/.exec(e.code);
    if (giu && f) {
      e.preventDefault();
      if (!e.repeat) (e.shiftKey ? az.salvaStato : az.caricaStato)(+f[1]);
      return;
    }
    if (e.code === 'F12' && giu) { e.preventDefault(); if (!e.repeat) az.annullaCaricamento(); return; }
    if (e.code === 'Tab') {
      e.preventDefault();
      if (!e.repeat) az.avantiVeloce(giu);
      return;
    }
    if (giu && !e.repeat && e.ctrlKey && e.code === 'KeyO') { e.preventDefault(); az.apriRom(); return; }
    if (giu && !e.repeat && e.ctrlKey && e.code === 'KeyR') { e.preventDefault(); az.reset(); return; }
    if (giu && !e.repeat && e.code === 'KeyP' && !e.ctrlKey) { e.preventDefault(); az.pausa(); return; }
    if (giu && !e.repeat && e.code === 'F11') { e.preventDefault(); az.schermoIntero(); return; }
    if (giu && !e.repeat && e.code === 'F10') { e.preventDefault(); az.screenshot(); return; }

    // tasti del DS
    const tasti = opz().tasti;
    for (const [nome, code] of Object.entries(tasti)) {
      if (code === e.code) {
        e.preventDefault();
        e.stopPropagation();
        if (giu && premuti.has(code)) return;
        if (giu) premuti.add(code); else premuti.delete(code);
        az.premi(PULSANTI[nome], giu);
      }
    }
  };
  window.addEventListener('keydown', (e) => suTasto(e, true), true);
  window.addEventListener('keyup', (e) => suTasto(e, false), true);
  // finestra che perde il focus: rilascia tutto (niente tasti "incastrati")
  window.addEventListener('blur', () => {
    for (const code of premuti) {
      const nome = Object.entries(opz().tasti).find(([, c]) => c === code)?.[0];
      if (nome) az.premi(PULSANTI[nome], false);
    }
    premuti.clear();
    az.avantiVeloce(false);
  });

  return {
    /** Il prossimo tasto premuto viene passato a `fn` invece che al gioco (per rimappare). */
    aspettaTasto(fn) { catturaTasto = fn; },
    annullaAttesa() { catturaTasto = null; },
  };
}
