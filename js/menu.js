// Barra dei menu stile melonDS (File, Sistema, Vista, Config, Aiuto): sempre visibile sopra il gioco.
// La struttura è una funzione che si ricalcola a ogni apertura, così voci e spunte sono sempre aggiornate.
//
// Voce: { t: testo, tasto?: 'Ctrl+O', fai?: () => {}, spunta?: bool, disattiva?: bool, sotto?: Voce[] } oppure '-' (separatore)

function esc(s) {
  return String(s).replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);
}

export function creaMenu(barra, struttura) {
  let aperto = null;   // indice del menu aperto

  function chiudi() {
    aperto = null;
    barra.querySelectorAll('.menu-tendina').forEach((x) => x.remove());
    barra.querySelectorAll('.menu-titolo').forEach((x) => x.classList.remove('on'));
  }

  function lista(voci) {
    const ul = document.createElement('ul');
    ul.className = 'menu-tendina';
    ul.setAttribute('role', 'menu');
    for (const v of voci) {
      const li = document.createElement('li');
      if (v === '-') { li.className = 'sep'; ul.appendChild(li); continue; }
      li.setAttribute('role', 'menuitem');
      li.className = (v.disattiva ? 'off ' : '') + (v.sotto ? 'ha-sotto' : '');
      li.innerHTML = `<span class="spunta">${v.spunta ? '✓' : ''}</span><span class="testo">${esc(v.t)}</span>` +
        `<span class="tasto">${v.sotto ? '›' : esc(v.tasto ?? '')}</span>`;
      if (v.sotto) {
        li.addEventListener('mouseenter', () => {
          li.parentElement.querySelectorAll(':scope > li > .menu-tendina').forEach((x) => x.remove());
          const sub = lista(v.sotto);
          sub.classList.add('sub');
          li.appendChild(sub);
        });
      } else if (!v.disattiva) {
        li.addEventListener('click', (e) => {
          e.stopPropagation();
          chiudi();
          v.fai?.();
        });
      }
      ul.appendChild(li);
    }
    return ul;
  }

  function apri(i, titolo) {
    chiudi();
    aperto = i;
    titolo.classList.add('on');
    const menu = struttura()[i];
    titolo.parentElement.appendChild(lista(menu.voci));
  }

  function disegna() {
    barra.innerHTML = '';
    struttura().forEach((m, i) => {
      const box = document.createElement('div');
      box.className = 'menu-box';
      const b = document.createElement('button');
      b.className = 'menu-titolo';
      b.textContent = m.t;
      b.addEventListener('click', (e) => { e.stopPropagation(); if (aperto === i) chiudi(); else apri(i, b); });
      b.addEventListener('mouseenter', () => { if (aperto !== null && aperto !== i) apri(i, b); });
      box.appendChild(b);
      barra.appendChild(box);
    });
  }

  document.addEventListener('click', (e) => { if (!barra.contains(e.target)) chiudi(); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') chiudi(); });
  disegna();
  return { ridisegna: disegna, chiudi };
}

/** Finestra di dialogo semplice (titolo + contenuto HTML), chiusa con ✕, Esc o clic fuori. */
export function dialogo(titolo, html, { largo = false, quandoChiude } = {}) {
  const sfondo = document.createElement('div');
  sfondo.className = 'dialogo-sfondo';
  sfondo.innerHTML = `<div class="dialogo${largo ? ' largo' : ''}" role="dialog" aria-label="${esc(titolo)}">
    <header><b>${esc(titolo)}</b><button class="chiudi" aria-label="Chiudi">✕</button></header>
    <div class="corpo">${html}</div></div>`;
  const chiudi = () => { sfondo.remove(); document.removeEventListener('keydown', esc_); quandoChiude?.(); };
  const esc_ = (e) => { if (e.key === 'Escape') chiudi(); };
  sfondo.querySelector('.chiudi').addEventListener('click', chiudi);
  sfondo.addEventListener('click', (e) => { if (e.target === sfondo) chiudi(); });
  document.addEventListener('keydown', esc_);
  document.body.appendChild(sfondo);
  return { el: sfondo.querySelector('.corpo'), chiudi };
}
