// Messaggi a schermo stile melonDS: testo arcobaleno in alto a sinistra sopra il gioco, che svanisce da solo.
// Se lo stesso messaggio arriva di nuovo mentre è visibile (es. Shift+F1 premuto di continuo) non si accumula:
// la riga esistente si rinnova e mostra quante volte è successo (×3).

const DURATA = 2500;    // ms visibile
const SVANISCE = 400;   // ms di dissolvenza
const MAX_RIGHE = 5;

let contenitore = null;
const righe = new Map();   // testo -> { el, volte, timer }

export function montaOsd(dove) {
  contenitore = document.createElement('div');
  contenitore.className = 'osd';
  contenitore.setAttribute('aria-live', 'polite');
  dove.appendChild(contenitore);
}

function arcobaleno(testo, inizio) {
  const f = document.createDocumentFragment();
  let i = 0;
  for (const c of testo) {
    const s = document.createElement('span');
    s.textContent = c;
    if (c !== ' ') s.style.color = `hsl(${(inizio + i * 23) % 360} 95% 72%)`;
    f.appendChild(s);
    i++;
  }
  return f;
}

function programmaUscita(r, testo) {
  clearTimeout(r.timer);
  r.el.classList.remove('via');
  r.timer = setTimeout(() => {
    r.el.classList.add('via');
    r.timer = setTimeout(() => { r.el.remove(); righe.delete(testo); }, SVANISCE);
  }, DURATA);
}

/** Mostra un messaggio (se il contenitore è montato). */
export function osd(testo) {
  if (!contenitore) return;
  let r = righe.get(testo);
  if (r) {
    r.volte++;
    r.el.querySelector('.volte').textContent = ` ×${r.volte}`;
    contenitore.prepend(r.el);           // torna in cima
  } else {
    const el = document.createElement('div');
    el.className = 'osd-riga';
    el.appendChild(arcobaleno(testo, (righe.size * 47 + Date.now() / 20) % 360));
    const v = document.createElement('b');
    v.className = 'volte';
    el.appendChild(v);
    contenitore.prepend(el);
    r = { el, volte: 1, timer: 0 };
    righe.set(testo, r);
    // troppe righe: via le più vecchie
    while (righe.size > MAX_RIGHE) {
      const [vecchio, rv] = [...righe].at(-1);
      clearTimeout(rv.timer);
      rv.el.remove();
      righe.delete(vecchio);
    }
  }
  programmaUscita(r, testo);
}

/** Contatore FPS fisso in alto a destra (null = nascosto). */
let fpsEl = null;
export function fps(valore) {
  if (!contenitore) return;
  if (valore == null) { fpsEl?.remove(); fpsEl = null; return; }
  if (!fpsEl) {
    fpsEl = document.createElement('div');
    fpsEl.className = 'osd-fps';
    contenitore.parentElement.appendChild(fpsEl);
  }
  fpsEl.textContent = `${valore} FPS`;
  fpsEl.classList.toggle('basso', valore < 55);
}
