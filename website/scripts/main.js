// © 2026 Dionis Kolaj. Free software under the GNU AGPL, version 3 or later; see LICENSE.
// The story on the home page: which chapter is in view sets the backdrop's colour (each wipes in over the last), the
// header's tone, the app window's screen and how far the seed has grown. Without this script the page still reads
// top to bottom, with each chapter's screen under its text on narrow screens. The pages themselves are made by
// scripts/website-pages.mjs (the download and GitHub links are written there); the words drawn in the app's window
// are here, in English and Italian.

// The support address, shown on the legal and contact pages wherever [data-email] is.
const CONTACT = 'support@ideadesigner.app';
// The "buy me a coffee" page, an https address (the author's Ko-fi page). A plain link: Ko-fi's own button and widget
// load a script and set cookies, which the site's headers and its privacy page rule out. While it is empty the
// coffee line on the home page ([data-coffee]) stays hidden.
const COFFEE = 'https://ko-fi.com/diofisk';

const LANG = document.documentElement.lang === 'it' ? 'it' : 'en';

const W = {
  en: {
    noEmail: 'the address on our contact page (coming soon)',
    titles: ['is-odd', 'Reading', 'Imagining', 'Judging', 'Designing', 'Handoff', 'Your ideas'],
    project: 'A small JavaScript library · read 2 days ago',
    plant: 'Plant a seed',
    seed: 'make it friendlier for beginners',
    know: 'What should it know?',
    note: 'Most users copy the README example and leave.',
    designIt: 'Design it',
    runWith: 'Claude Code · Opus · each step on its recommended effort',
    turn: 'Your turn',
    question: 'Does this sound like your project?',
    looksRight: 'Looks right, continue',
    edit: 'Edit the brief',
    sections: [['Kind', 'Software library, JavaScript'], ['Identity', 'A tiny, dependable check people learn from'], ['Stack and shape'], ['Conventions and taste'], ['Vocabulary'], ['Hooks for new ideas']],
    nextSteps: 'for the next steps',
    imagining: 'Imagining',
    sessions: '2 sessions',
    session: ['Session A', 'Session B'],
    ideasA: ['Errors that say what to type instead', 'A first-run example that runs as written', 'Explain the edge cases the README skips', 'Types that read like a sentence'],
    ideasB: ['A playground page linked from npm', 'One honest table of what counts as odd', 'Warnings for the strings people pass by mistake', 'A changelog written for beginners'],
    threeCards: 'Three cards',
    fromN: 'from 16 candidates',
    recommended: 'Recommended',
    cards: [['Errors that teach', 'Say what went wrong and what to type instead.'], ['A first example that works', "The README's first lines run as written."], ['The odd table', 'One table of every input and its answer.']],
    setAside: '12 ideas set aside, each with the reason',
    designed: 'Designed',
    heads: ['What it is', 'How it works', 'What changes where', 'What to watch out for'],
    prompt: 'Claude Code prompt',
    copy: 'Copy',
    openDocs: 'Open documents',
    code: '<b>Goal</b>\nMake every error in is-odd say what went wrong and what to type instead.\n\n<b>Where</b>\nindex.js: the input checks at the top. test.js: one case per message.\n\n<b>Done when</b>\nPassing "3" says: expected a number, got the string "3". Try Number("3").',
    ideas: 'is-odd · ideas',
    rows: [['Errors that teach', 'Built', 'green'], ['A first example that works', 'Started', 'blue'], ['The odd table', 'Designed', ''], ['A playground page', 'Set aside · may return', 'amber']],
    judgedAgainst: 'The next run judges new ideas against these.',
  },
  it: {
    noEmail: 'l’indirizzo nella pagina Contatti (in arrivo)',
    titles: ['is-odd', 'Lettura', 'Immagina', 'Giudizio', 'Design', 'Consegna', 'Le tue idee'],
    project: 'Una piccola libreria JavaScript · letta 2 giorni fa',
    plant: 'Pianta un seme',
    seed: 'rendila più amichevole per chi inizia',
    know: 'Cosa deve sapere?',
    note: 'Quasi tutti copiano l’esempio del README e se ne vanno.',
    designIt: 'Progettalo',
    runWith: 'Claude Code · Opus · ogni passo con l’impegno consigliato',
    turn: 'Tocca a te',
    question: 'Ti sembra il tuo progetto?',
    looksRight: 'Sembra giusto, continua',
    edit: 'Modifica il brief',
    sections: [['Tipo', 'Libreria software, JavaScript'], ['Identità', 'Un controllo minuscolo e affidabile da cui si impara'], ['Stack e forma'], ['Convenzioni e gusto'], ['Vocabolario'], ['Agganci per idee nuove']],
    nextSteps: 'per i passi successivi',
    imagining: 'Immagina',
    sessions: '2 sessioni',
    session: ['Sessione A', 'Sessione B'],
    ideasA: ['Errori che dicono cosa scrivere invece', 'Un primo esempio che gira così com’è', 'Spiegare i casi limite che il README salta', 'Tipi che si leggono come una frase'],
    ideasB: ['Una pagina playground collegata da npm', 'Una tabella onesta di cosa conta come dispari', 'Avvisi per le stringhe passate per sbaglio', 'Un changelog scritto per chi inizia'],
    threeCards: 'Tre carte',
    fromN: 'da 16 candidate',
    recommended: 'Consigliata',
    cards: [['Errori che insegnano', 'Dicono cosa è andato storto e cosa scrivere invece.'], ['Un primo esempio che funziona', 'Le prime righe del README girano così come sono.'], ['La tabella dei dispari', 'Una tabella con ogni input e la sua risposta.']],
    setAside: '12 idee scartate, ognuna con il motivo',
    designed: 'Progettata',
    heads: ['Cos’è', 'Come funziona', 'Cosa cambia e dove', 'A cosa fare attenzione'],
    prompt: 'Prompt per Claude Code',
    copy: 'Copia',
    openDocs: 'Apri documenti',
    code: '<b>Obiettivo</b>\nFai in modo che ogni errore di is-odd dica cosa è andato storto e cosa scrivere invece.\n\n<b>Dove</b>\nindex.js: i controlli dell’input in cima. test.js: un caso per messaggio.\n\n<b>Fatto quando</b>\nPassando "3" dice: atteso un numero, ricevuta la stringa "3". Prova Number("3").',
    ideas: 'is-odd · idee',
    rows: [['Errori che insegnano', 'Costruita', 'green'], ['Un primo esempio che funziona', 'Iniziata', 'blue'], ['La tabella dei dispari', 'Progettata', ''], ['Una pagina playground', 'Scartata · può tornare', 'amber']],
    judgedAgainst: 'Il prossimo giro giudica le idee nuove contro queste.',
  },
}[LANG];

(() => {
  // ---------------------------------------------------------------- the support address and the coffee line
  for (const el of document.querySelectorAll('[data-email]')) {
    if (CONTACT) el.innerHTML = `<a href="mailto:${CONTACT}">${CONTACT}</a>`;
    else el.textContent = W.noEmail;
  }
  if (/^https:\/\//.test(COFFEE)) {
    for (const line of document.querySelectorAll('[data-coffee]')) {
      for (const a of line.querySelectorAll('[data-coffee-link]')) {
        a.href = COFFEE;
        a.rel = 'noopener';
      }
      line.hidden = false;
    }
  }

  const story = document.getElementById('story');
  if (!story) return;

  // ---------------------------------------------------------------- the seed, as it grows
  const LEAF = 'M0 0 C0 -6 5 -9 11 -9 C11 -3 7 0 0 0 Z';
  const BODY = 'M24 46 C13.5 46 8 40 8 33 C8 26.5 14 22 24 22 C34 22 40 26.5 40 33 C40 40 34.5 46 24 46 Z';
  const seedSvg = (size = 48) =>
    `<svg class="seed" viewBox="0 0 48 48" width="${size}" height="${size}" aria-hidden="true">` +
    '<path class="s-stem" d="M24 23 V11"/>' +
    `<path class="s-leaf g1" d="${LEAF}" transform="translate(24 14)"/>` +
    `<path class="s-leaf g2" d="${LEAF}" transform="translate(24 16) scale(-1 1)"/>` +
    '<path class="s-flower g3" d="M24 1 L26 6.5 L31.5 8.5 L26 10.5 L24 16 L22 10.5 L16.5 8.5 L22 6.5 Z"/>' +
    `<path class="s-body" d="${BODY}"/><circle class="s-eye" cx="19" cy="33.5" r="2.1"/><circle class="s-eye" cx="29" cy="33.5" r="2.1"/></svg>`;
  const seedBig = document.getElementById('seedBig');
  seedBig.innerHTML = seedSvg(120);
  const stem = seedBig.querySelector('.s-stem');
  function grow(level) {
    stem.setAttribute('d', level === 0 ? 'M24 23 V18.5' : level === 3 ? 'M24 23 V11' : 'M24 23 V15');
    // The leaves sit just under the top of the stem, which is taller once it flowers (as in the app's buddy.ts).
    const top = level === 3 ? 11 : 15;
    seedBig.querySelector('.g1').setAttribute('transform', `translate(24 ${top + 3})`);
    seedBig.querySelector('.g2').setAttribute('transform', `translate(24 ${top + 5}) scale(-1 1)`);
    seedBig.querySelectorAll('.g1, .g2, .g3').forEach((el) => {
      const need = Number(el.className.baseVal.match(/g(\d)/)[1]);
      el.classList.toggle('hide', level < need);
    });
    seedBig.classList.toggle('bob', level > 0 && level < 3);
  }

  // ---------------------------------------------------------------- the app's screens, drawn
  const lines = [94, 81, 97, 88, 72, 90, 64, 86];
  const SCREENS = [
    `<h4>is-odd</h4>
     <p class="hint">${W.project}</p>
     <div class="box"><p class="hint">${W.plant}</p><p style="margin-top:6px;font-size:15px;color:var(--text)">${W.seed}</p></div>
     <div class="box"><p class="hint">${W.know}</p><p style="margin-top:6px;color:var(--text-2)">${W.note}</p></div>
     <div class="turn" style="background:none;border-color:var(--line)"><div class="row"><span class="mini-btn">${W.designIt}</span><span class="hint" style="align-self:center">${W.runWith}</span></div></div>`,
    `<div class="turn"><span class="pill green" style="align-self:flex-start">${W.turn}</span><b style="color:var(--text)">${W.question}</b>
       <div class="row"><span class="mini-btn">${W.looksRight}</span><span class="mini-btn ghosted">${W.edit}</span></div></div>
     <div class="box" style="padding:0">${W.sections
       .map(([b, s], i) => `<div class="sect${s ? ' open' : ''}"${i === W.sections.length - 1 ? ' style="border:0"' : ''}><b>${b}</b> ${s ?? (i < 5 ? `<span class="pill">${W.nextSteps}</span>` : '')}</div>`)
       .join('')}</div>`,
    `<h4>${W.imagining} <span class="pill blue">${W.sessions}</span></h4>
     <div class="two">${[W.ideasA, W.ideasB]
       .map((ideas, s) => `<div class="stream"><p class="hint">${W.session[s]}</p>${ideas.map((t, i) => `<div style="transition-delay:${0.1 + s * 0.1 + i * 0.25}s">${t}</div>`).join('')}</div>`)
       .join('')}</div>`,
    `<h4>${W.threeCards} <span class="pill blue">${W.fromN}</span></h4>
     <div class="cards3">${W.cards
       .map(([b, s], i) => `<div class="card${i === 0 ? ' top' : ''}">${i === 0 ? `<span class="pill blue" style="align-self:flex-start">${W.recommended}</span>` : ''}<b>${b}</b>${s}<div class="score"><i style="--w:${[92, 84, 77][i]}%"></i></div></div>`)
       .join('')}</div>
     <p class="hint">${W.setAside}</p>`,
    `<h4>${W.cards[0][0]} <span class="pill green">${W.designed}</span></h4>
     <div class="doc">${W.heads.map((h, i) => `<span class="h">${h}</span>${lines.slice(i * 2, i * 2 + (i === 1 ? 3 : 2)).map((w) => `<span class="ln" style="width:${w}%"></span>`).join('')}`).join('')}</div>`,
    `<h4>${W.prompt} <span class="pill">${W.copy}</span> <span class="pill">${W.openDocs}</span></h4>
     <div class="code">${W.code}</div>`,
    `<h4>${W.ideas}</h4>
     ${W.rows.map(([t, s, c]) => `<div class="list-row">${seedSvg(18)}<span class="t">${t}</span><span class="pill ${c}">${s}</span></div>`).join('')}
     <p class="hint">${W.judgedAgainst}</p>`,
  ];
  const TITLES = W.titles.map((t) => `Idea Designer · ${t}`);
  const screen = document.getElementById('screen');
  screen.innerHTML = SCREENS.map((html, i) => `<div class="scr" data-i="${i}">${html}</div>`).join('');
  const screens = [...screen.querySelectorAll('.scr')];
  const title = document.getElementById('appwinTitle');

  // On narrow screens each chapter carries its own copy of its screen.
  const caps = [...story.querySelectorAll('.cap')];
  for (const cap of caps) {
    const i = Number(cap.dataset.i);
    const shot = document.createElement('div');
    shot.className = 'cap-shot appwin';
    shot.setAttribute('aria-hidden', 'true');
    shot.innerHTML = `<div class="appwin-bar"><i></i><i></i><i></i><span>${TITLES[i]}</span></div><div class="appwin-screen"><div class="scr on">${SCREENS[i]}</div></div>`;
    cap.append(shot);
  }

  // ---------------------------------------------------------------- the chapter in view
  const layers = [...story.querySelectorAll('.layer')];
  const bar = document.getElementById('bar');
  let current = -1;
  function show(i) {
    if (i === current) return;
    current = i;
    const cap = caps[i];
    story.dataset.tone = cap.dataset.tone;
    caps.forEach((c) => c.classList.toggle('on', c === cap));
    layers.forEach((l) => l.classList.toggle('in', Number(l.dataset.i) <= i));
    screens.forEach((s) => s.classList.toggle('on', Number(s.dataset.i) === i));
    title.textContent = TITLES[i];
    grow(Number(cap.dataset.grow));
  }

  function pick() {
    const mid = window.innerHeight * 0.5;
    let best = 0;
    for (const cap of caps) if (cap.getBoundingClientRect().top < mid) best = Number(cap.dataset.i);
    show(best);
    const past = window.scrollY > story.offsetTop + story.offsetHeight - 80;
    bar.dataset.tone = past ? 'ink' : caps[best].dataset.tone;
    bar.classList.toggle('scrolled', window.scrollY > 10);
  }
  let ticking = false;
  addEventListener('scroll', () => {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(() => {
      ticking = false;
      pick();
    });
  }, { passive: true });
  addEventListener('resize', pick);
  // A link to a chapter (index.html#judge) lands on it at once, with the right colour and screen.
  const target = location.hash && document.getElementById(location.hash.slice(1));
  if (target) target.scrollIntoView({ behavior: 'instant', block: 'start' });
  pick();
  requestAnimationFrame(() => caps[0].classList.add('ready'));
})();
