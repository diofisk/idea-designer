// © 2026 Dionis Kolaj. Free software under the GNU AGPL, version 3 or later; see LICENSE.
// Every word of the website, in English and Italian. scripts/website-pages.mjs builds the pages from it; the app
// screens drawn in the story are in website/scripts/main.js. Strings may hold the page's own markup (<mark>, <strong>,
// <a>) and are written into the page as they are.

// Where the app and its source are (Idea Designer is free and open source). The download is the
// installer of the repository's latest release, straight to the file, so a click downloads it: every release must
// attach it under this same name (.claude/rules/build.md). The licence page links the full licence text there and at
// gnu.org. These are written into the pages as ordinary links, so they work without the script.
export const LINKS = {
  source: 'https://github.com/diofisk/idea-designer',
  download: 'https://github.com/diofisk/idea-designer/releases/latest/download/Idea-Designer-Setup.exe',
  licence: 'https://github.com/diofisk/idea-designer/blob/main/LICENSE',
  agpl: 'https://www.gnu.org/licenses/agpl-3.0.html',
};

export const TEXT = {
  en: {
    lang: 'en',
    title: 'Idea Designer · Turn a one-line idea into a design that fits your project',
    description:
      'Point Idea Designer at a project, plant a one-line seed, and it reads what is there, imagines directions, judges them and designs the one you pick, down to a ready-to-use handoff. Windows, runs on your own Claude Code, Codex or OpenCode. Free and open source.',
    ogTitle: 'Idea Designer · Plant a seed. Get a design that fits.',
    ogDesc: 'A one-line idea in, a design made for your project out. Windows, your own AI, free and open source.',
    skip: 'Skip to the content',
    home: 'Idea Designer, back to the top',
    navHow: 'How it works',
    navFree: 'Open source',
    navFaq: 'FAQ',
    barCta: 'Download',
    other: { label: 'IT', title: 'Leggi in italiano' },
    storyLabel: 'What Idea Designer does',
    word: 'seed',
    pos: '(n.)',
    def: 'the one-line idea you start from.',
    lead: 'Idea Designer grows it into <strong>a design that fits your project.</strong>',
    ctaDownload: 'Download for Windows',
    ctaSource: 'Source on GitHub',
    heroSmall: 'Free and open source. For Windows. Runs on your own Claude Code, Codex or OpenCode.',
    cue: 'Scroll',
    ghosts: ['Read', 'Imagine', 'Judge', 'Design', 'Handoff', 'Remember'],
    chapters: [
      { tag: '01 · Read', h: 'Point it at a project. <mark>It reads what is really there.</mark>', p: 'Code, a novel, a game design, a business plan, a course: any folder, or a GitHub address. It works out what kind of project it is and writes a brief of who it is for, how it is built and the words it uses. You check the brief before anything else happens.' },
      { tag: '02 · Imagine', h: 'Two sessions. <mark>Directions you would not have listed.</mark>', p: 'Two independent sessions imagine from your seed and your project, each on its own, so you get different directions, not one thought said twice. Every idea starts from something that is already there.' },
      { tag: '03 · Judge', h: 'Every idea scored. <mark>The best three come back.</mark>', p: 'A rubric scores each candidate: does it fit, can it be built, does it go somewhere new, does it hold to your seed. Three cards come back with the reason each one won. The ideas that lost are there too, with why.' },
      { tag: '04 · Design', h: 'You pick a card. <mark>It designs it for your project.</mark>', p: "The full design, in your project's names and conventions: what it is, how it works, what changes where, and what to watch out for. Want another one? Design the second card from the same run." },
      { tag: '05 · Handoff', h: 'Ready for the next step. <mark>Copy, paste, build.</mark>', p: 'Software gets a prompt ready for Claude Code. A game gets a playtest packet, writing a revision brief, a business a plan, research a protocol. Every file is also saved in your Documents, one click away.' },
      { tag: '06 · Remember', h: 'It remembers. <mark>Each run starts where the last one left off.</mark>', p: 'Each project keeps its reading, its ideas and what came of them: built, started or left behind. Earlier winners compete with new ideas, and ideas set aside come back when the reason they lost no longer holds.' },
    ],
    whoLabel: 'Who it is for',
    whoTitle: 'Anyone with a project <mark>and a hunch about where it goes next.</mark>',
    who: [
      ['Developers', 'A feature that fits your architecture, with a prompt to build it.'],
      ['Game designers', 'Mechanics that suit your game, with a packet to playtest them.'],
      ['Writers', 'A revision that serves your story, not a template.'],
      ['Founders', 'An idea for your product, turned into a plan.'],
      ['Researchers and teachers', 'A study or a lesson built on the material you have.'],
    ],
    whyLabel: 'Why it is different',
    whyTitle: 'Not a blank chat. <mark>A designer that knows your project.</mark>',
    why: [
      ['It knows your project', 'Ideas use your names and follow your patterns, because it reads your work first.'],
      ['It never touches your work', 'Every step only reads. Results go to their own folder in Documents.'],
      ['Your own AI, no second bill', 'Claude Code, Codex or OpenCode, signed in with the account you have.'],
      ['You stay in charge', 'Check the brief, pick the card, design another, stop and resume.'],
      ['Your language', 'The app in 18 languages, results translated into 35.'],
      ['It keeps learning the project', 'What you built and what you dropped shape the next run.'],
    ],
    outro: 'You plant the seed. <mark>Idea Designer grows the design.</mark>',
    freeLabel: 'Free and open source',
    useLabel: 'Use it',
    useBig: 'Free',
    useText: 'The whole app, with nothing to unlock. Install it, point it at a project and plant a seed.',
    buildLabel: 'Build on it',
    buildBig: 'Open source',
    buildText: 'The code and the prompts are public, under the GNU AGPL. If you build on it, your version must be open source too.',
    freeNote: 'What you design with it is yours. You pay only your own AI provider for the runs. <a href="licence.html">What the license means</a>.',
    // Shown only once COFFEE in website/scripts/main.js holds a link, which goes on the button ([data-coffee-link]).
    coffee: 'Idea Designer is free, and the seed asks for nothing. Its author runs on coffee.',
    coffeeBtn: 'Buy me a coffee',
    facts: ['Windows', 'Free and open source', 'Your own AI', '18 languages', 'Never touches your project'],
    faqLabel: 'Questions',
    faqTitle: 'Before you try it',
    faq: [
      ['Which AI do I need?', 'One of Claude Code, Codex or OpenCode, signed in with your own account. The setup wizard installs and signs in to the one you choose. Claude Code is recommended.'],
      ['Can’t I just ask Claude for ideas?', 'You can, and you will get a list. Here is what a chat does not do. It does not read your whole project first and let you check what it understood. It does not imagine in two separate sessions, so the first idea anchors the rest. It does not score every idea against the same rubric and keep the ones that lost, with the reason. It does not design the winner in your project’s own names and hand it off in the form the next step needs. And it forgets. Idea Designer remembers which designs you went on to build, lets earlier winners compete with new ideas, and brings back set-aside ideas when the reason they lost no longer holds. The easiest way to compare is to try it: run it on a project you know, with the seed you would have typed into the chat.'],
      ['Will the ideas stick to what I asked?', 'Yes. Every idea grows from your seed and from what is already in your project. The rubric first reads what kind of answer your seed asks for, something new and bigger or a practical fix, and weighs the ideas to match. By default an idea may take your seed somewhere you did not expect, if that serves the people your project is for. To hold every idea to the letter, turn on Hold to the seed in Settings: each idea must meet every condition your seed sets and keep the character of your project, and one that misses either cannot win.'],
      ['What if I do not know what to ask?', 'Start from a ready-made seed: the menu under the seed box has 19, grouped by what you want, from the best improvements overall to something that is not working or something bigger. They work for any kind of project, and you can edit the text before you run.'],
      ['Can I use an API key instead of a subscription?', 'Yes, with every engine. In Settings you can save an Anthropic key for Claude Code, an OpenAI key for Codex, and keys for any of OpenCode’s providers, such as OpenRouter, Google or Groq. Keys are encrypted on your computer and go only to that engine.'],
      ['Is it really free?', 'Yes. Idea Designer is free and open source, with nothing to unlock. The AI work is done by your own tool and counts toward your own plan or API usage, the same as when you use that tool directly. Settings shows what each step uses.'],
      ['Can I change it or build on it?', 'Yes. The source is on GitHub under the GNU AGPL, version 3 or later. You can read it, change it and share it. If you distribute your version, or run a changed version as a service over a network, you must publish its source under the same license. What you design with the app is yours: the license covers the app, not what it makes. See the <a href="licence.html">license page</a>.'],
      ['Is my project sent to you?', "No. Idea Designer reads your project on your computer and never sends it to us: the app contacts no server of ours at all. Your AI tool reads it to do its work, under that tool's own terms."],
      ['Will it change my files?', 'Never. Every step only reads your project. What a run produces is saved in its own folder in your Documents.'],
      ['Windows says it protected my PC. Is it safe?', 'The installer is not signed with a paid certificate yet, so Windows warns about it as it does for any new app from a small developer. Click <strong>More info</strong>, then <strong>Run anyway</strong>. The code it is built from is public on GitHub.'],
      ['Does it work for projects that are not code?', 'Yes. It recognises novels, game designs, business plans, research and courses, and the handoff fits: a revision brief, a playtest packet, a plan, a protocol.'],
      ['Does it work offline?', 'Your AI tool needs the internet, so a run does too. Idea Designer itself has no server of its own to reach.'],
      ['Mac or Linux?', 'Windows only for now.'],
      ['Windows says it protected my PC. Is it safe?', 'Yes. Windows shows that message for apps it has not seen many times yet. Click More info, then Run anyway. The installer comes from the project’s releases page on GitHub, where you can read the source too.'],
    ],
    rights: '© 2026 Dionis Kolaj. Free and open source under the GNU AGPL.',
    foot: { licence: 'License', privacy: 'Privacy', contact: 'Contact', legal: 'Legal notice', source: 'GitHub' },
    trademarks: 'Claude and Claude Code are trademarks of Anthropic; Codex, ChatGPT and OpenAI are trademarks of OpenAI. Idea Designer works with them but is not affiliated with or endorsed by them.',
    updated: 'Last updated 30 November 2026',
    legalHome: 'Idea Designer, home',
  },

  it: {
    lang: 'it',
    title: 'Idea Designer · Da un’idea di una riga a un design su misura per il tuo progetto',
    description:
      'Indica a Idea Designer un progetto, pianta un seme di una riga: legge quello che c’è, immagina direzioni, le giudica e progetta quella che scegli, fino a una consegna pronta da usare. Per Windows, funziona con il tuo Claude Code, Codex o OpenCode. Gratuito e open source.',
    ogTitle: 'Idea Designer · Pianta un seme. Ottieni un design su misura.',
    ogDesc: 'Entra un’idea di una riga, esce un design fatto per il tuo progetto. Windows, la tua AI, gratuito e open source.',
    skip: 'Vai al contenuto',
    home: 'Idea Designer, torna in cima',
    navHow: 'Come funziona',
    navFree: 'Open source',
    navFaq: 'Domande',
    barCta: 'Scarica',
    other: { label: 'EN', title: 'Read in English' },
    storyLabel: 'Cosa fa Idea Designer',
    word: 'seme',
    pos: '(s.m.)',
    def: 'l’idea di una riga da cui parti.',
    lead: 'Idea Designer lo fa crescere fino a <strong>un design su misura per il tuo progetto.</strong>',
    ctaDownload: 'Scarica per Windows',
    ctaSource: 'Codice su GitHub',
    heroSmall: 'Gratuito e open source. Per Windows. Funziona con il tuo Claude Code, Codex o OpenCode.',
    cue: 'Scorri',
    ghosts: ['Legge', 'Immagina', 'Giudica', 'Progetta', 'Consegna', 'Ricorda'],
    chapters: [
      { tag: '01 · Legge', h: 'Indicagli un progetto. <mark>Legge quello che c’è davvero.</mark>', p: 'Codice, un romanzo, un game design, un business plan, un corso: qualsiasi cartella, o un indirizzo GitHub. Capisce che tipo di progetto è e scrive un brief: per chi è, come è fatto, le parole che usa. Tu controlli il brief prima che succeda altro.' },
      { tag: '02 · Immagina', h: 'Due sessioni. <mark>Direzioni che non avresti messo in lista.</mark>', p: 'Due sessioni indipendenti immaginano a partire dal tuo seme e dal tuo progetto, ognuna per conto suo: direzioni diverse, non la stessa idea detta due volte. Ogni idea parte da qualcosa che c’è già.' },
      { tag: '03 · Giudica', h: 'Ogni idea ha un punteggio. <mark>Tornano le tre migliori.</mark>', p: 'Una griglia di valutazione dà un punteggio a ogni candidata: si adatta, si può costruire, porta in un posto nuovo, resta fedele al seme? Tornano tre carte, ognuna con il motivo per cui ha vinto. Ci sono anche le idee scartate, con il perché.' },
      { tag: '04 · Progetta', h: 'Scegli una carta. <mark>Diventa un design su misura.</mark>', p: 'Il design completo, con i nomi e le convenzioni del tuo progetto: cos’è, come funziona, cosa cambia e dove, a cosa fare attenzione. Ne vuoi un altro? Progetta la seconda carta nello stesso giro.' },
      { tag: '05 · Consegna', h: 'Pronto per il passo dopo. <mark>Copia, incolla, costruisci.</mark>', p: 'Il software riceve un prompt pronto per Claude Code. Un gioco riceve un pacchetto per il playtest, un testo una traccia di revisione, un’attività un piano, una ricerca un protocollo. Ogni file è salvato anche nei tuoi Documenti, a un clic.' },
      { tag: '06 · Ricorda', h: 'Si ricorda. <mark>Ogni giro riparte da dove era rimasto l’ultimo.</mark>', p: 'Ogni progetto conserva la sua lettura, le sue idee e com’è andata a finire: costruite, iniziate o lasciate lì. Le vincitrici di prima sfidano le idee nuove, e le idee scartate tornano quando il motivo per cui avevano perso non vale più.' },
    ],
    whoLabel: 'Per chi è',
    whoTitle: 'Per chiunque abbia un progetto <mark>e un’intuizione su dove portarlo.</mark>',
    who: [
      ['Sviluppatori', 'Una funzionalità adatta alla tua architettura, con un prompt per costruirla.'],
      ['Game designer', 'Meccaniche adatte al tuo gioco, con un pacchetto per testarle.'],
      ['Scrittori', 'Una revisione al servizio della tua storia, non un modello preconfezionato.'],
      ['Founder', 'Un’idea per il tuo prodotto, trasformata in un piano.'],
      ['Ricercatori e insegnanti', 'Uno studio o una lezione costruiti sul materiale che hai.'],
    ],
    whyLabel: 'Perché è diverso',
    whyTitle: 'Non una chat vuota. <mark>Un designer che conosce il tuo progetto.</mark>',
    why: [
      ['Conosce il tuo progetto', 'Le idee usano i tuoi nomi e seguono le tue abitudini, perché prima legge il tuo lavoro.'],
      ['Non tocca mai il tuo lavoro', 'Ogni passo legge soltanto. I risultati vanno in una cartella a parte, nei Documenti.'],
      ['La tua AI, nessun secondo abbonamento', 'Claude Code, Codex o OpenCode, con l’account che hai già.'],
      ['Decidi tu', 'Controlli il brief, scegli la carta, ne progetti un’altra, fermi e riprendi.'],
      ['La tua lingua', 'L’app in 18 lingue, i risultati tradotti in 35.'],
      ['Impara il progetto', 'Quello che hai costruito e quello che hai lasciato perdere guidano il giro successivo.'],
    ],
    outro: 'Tu pianti il seme. <mark>Idea Designer fa crescere il design.</mark>',
    freeLabel: 'Gratuito e open source',
    useLabel: 'Usalo',
    useBig: 'Gratis',
    useText: 'Tutto Idea Designer, senza niente da sbloccare. Installalo, indicagli un progetto e pianta un seme.',
    buildLabel: 'Costruiscici sopra',
    buildBig: 'Open source',
    buildText: 'Il codice e i prompt sono pubblici, con licenza GNU AGPL. Se ci costruisci sopra, anche la tua versione deve essere open source.',
    freeNote: 'Quello che progetti con Idea Designer è tuo. Paghi solo il tuo fornitore di AI per i giri. <a href="licence.html">Cosa prevede la licenza</a>.',
    coffee: 'Idea Designer è gratis, e il seme non chiede niente. Chi lo ha fatto va a caffè.',
    coffeeBtn: 'Offrimi un caffè',
    facts: ['Windows', 'Gratuito e open source', 'La tua AI', '18 lingue', 'Non tocca mai il tuo progetto'],
    faqLabel: 'Domande',
    faqTitle: 'Prima di provarlo',
    faq: [
      ['Quale AI mi serve?', 'Una tra Claude Code, Codex e OpenCode, con il tuo account. La procedura guidata installa quella che scegli e ti fa accedere. Consigliamo Claude Code.'],
      ['Non basta chiedere idee a Claude?', 'Puoi farlo, e otterrai un elenco. Ecco cosa una chat non fa. Non legge prima tutto il tuo progetto lasciandoti controllare cosa ha capito. Non immagina in due sessioni separate, quindi la prima idea condiziona le altre. Non dà a ogni idea un punteggio con gli stessi criteri, né tiene quelle scartate con il motivo. Non progetta la vincitrice con i nomi del tuo progetto e non la consegna nella forma che serve al passo successivo. E dimentica. Idea Designer ricorda quali design hai poi realizzato, mette in gara le vincitrici di prima con le idee nuove e ripropone le idee messe da parte quando il motivo per cui avevano perso non vale più. Il modo più semplice per confrontare è provarlo: usalo su un progetto che conosci, con il seme che avresti scritto nella chat.'],
      ['Le idee restano su quello che ho chiesto?', 'Sì. Ogni idea nasce dal tuo seme e da quello che c’è già nel progetto. I criteri di giudizio leggono prima che tipo di risposta chiede il tuo seme, qualcosa di nuovo e più grande o un miglioramento pratico, e pesano le idee di conseguenza. Di base un’idea può portare il seme in una direzione inattesa, se serve alle persone a cui il progetto si rivolge. Per tenere ogni idea alla lettera, attiva Fedeltà al seme nelle Impostazioni: ogni idea deve rispettare tutte le condizioni del seme e mantenere il carattere del progetto, e una che manca l’una o l’altra cosa non può vincere.'],
      ['E se non so cosa chiedere?', 'Parti da un seme già pronto: il menu sotto la casella del seme ne ha 19, raggruppati per quello che vuoi, dai miglioramenti più utili a qualcosa che non funziona o a qualcosa di più grande. Vanno bene per ogni tipo di progetto, e puoi modificare il testo prima di partire.'],
      ['Posso usare una chiave API invece di un abbonamento?', 'Sì, con ogni motore. Nelle Impostazioni puoi salvare una chiave Anthropic per Claude Code, una chiave OpenAI per Codex e le chiavi di qualsiasi fornitore di OpenCode, come OpenRouter, Google o Groq. Le chiavi restano cifrate sul tuo computer e vanno solo a quel motore.'],
      ['È davvero gratis?', 'Sì. Idea Designer è gratuito e open source, senza niente da sbloccare. Il lavoro dell’AI lo fa il tuo strumento e conta sul tuo piano o sul tuo consumo API, come quando lo usi direttamente. Le Impostazioni mostrano cosa usa ogni passo.'],
      ['Posso modificarlo o costruirci sopra?', 'Sì. Il codice è su GitHub con licenza GNU AGPL, versione 3 o successive. Puoi leggerlo, modificarlo e condividerlo. Se distribuisci la tua versione, o ne offri una modificata come servizio in rete, devi pubblicarne il codice con la stessa licenza. Quello che progetti con l’app resta tuo: la licenza riguarda l’app, non quello che produce. Leggi la <a href="licence.html">pagina della licenza</a>.'],
      ['Il mio progetto viene inviato a voi?', 'No. Idea Designer legge il tuo progetto sul tuo computer e non ce lo invia mai: l’app non contatta nessun nostro server. Lo legge il tuo strumento di AI per fare il suo lavoro, secondo i suoi termini.'],
      ['Modificherà i miei file?', 'Mai. Ogni passo legge soltanto il tuo progetto. Quello che produce un giro viene salvato in una cartella a parte, nei tuoi Documenti.'],
      ['Windows dice di aver protetto il PC. È sicuro?', 'L’installer non è ancora firmato con un certificato a pagamento, quindi Windows avvisa come fa con ogni app nuova di uno sviluppatore piccolo. Clicca <strong>Ulteriori informazioni</strong>, poi <strong>Esegui comunque</strong>. Il codice da cui è costruito è pubblico su GitHub.'],
      ['Funziona con progetti che non sono codice?', 'Sì. Riconosce romanzi, game design, business plan, ricerche e corsi, e la consegna si adatta: una traccia di revisione, un pacchetto per il playtest, un piano, un protocollo.'],
      ['Funziona offline?', 'Il tuo strumento di AI ha bisogno di internet, quindi anche un giro. Idea Designer in sé non ha nessun server suo da raggiungere.'],
      ['Mac o Linux?', 'Per ora solo Windows.'],
      ['Windows dice di aver protetto il PC. È sicuro?', 'Sì. Windows mostra quel messaggio per le app che non ha ancora visto molte volte. Clicca Ulteriori informazioni, poi Esegui comunque. L’installazione arriva dalla pagina delle release del progetto su GitHub, dove puoi leggere anche il codice.'],
    ],
    rights: '© 2026 Dionis Kolaj. Gratuito e open source, con licenza GNU AGPL.',
    foot: { licence: 'Licenza', privacy: 'Privacy', contact: 'Contatti', legal: 'Note legali', source: 'GitHub' },
    trademarks: 'Claude e Claude Code sono marchi di Anthropic; Codex, ChatGPT e OpenAI sono marchi di OpenAI. Idea Designer funziona con loro ma non è affiliato né approvato da loro.',
    updated: 'Ultimo aggiornamento: 30 novembre 2026',
    legalHome: 'Idea Designer, home',
  },
};

/**
 * The legal pages' text. The licence page is a plain summary of the GNU AGPL (2026-11-30); the licence itself is
 * LICENSE in the repository, in English (the text that applies), which the page links.
 */
export const LEGAL = {
  en: {
    licenceTitle: 'License',
    licence: `<p>Idea Designer is free and open source software. © 2026 Dionis Kolaj.</p>
<p>It is released under the GNU Affero General Public License, version 3 or any later version (AGPL-3.0-or-later). This page says in plain words what that means. It is a summary, not the license itself.</p>
<h2>What you can do</h2>
<ul>
<li>Use Idea Designer for free, for any purpose.</li>
<li>Read its code and its prompts, change them, and share your version.</li>
</ul>
<h2>What it asks of you</h2>
<p>If you pass Idea Designer on to others, changed or not, you do it under the same license and make the source available. If you run a changed version as a service people use over a network, you offer them its source too. In short: a version built on Idea Designer must be open source as well.</p>
<h2>What you design is yours</h2>
<p>The license covers the app, not what it makes. The briefs, ideas, designs and handoffs from your runs are yours.</p>
<h2>Other components</h2>
<p>The Claude Agent SDK and Claude Code, made by Anthropic and bundled with the app, stay under Anthropic's own terms. Other components stay under their own licenses.</p>
<h2>The full text</h2>
<p>The <a href="${LINKS.licence}" rel="noopener">full license text</a> is in the <a href="${LINKS.source}" rel="noopener">repository</a>, and on <a href="${LINKS.agpl}" rel="noopener">gnu.org</a>. The English license text is the one that applies. As it says, Idea Designer comes with no warranty.</p>`,
    privacyTitle: 'Privacy policy',
    privacy: `<p>Idea Designer is made by Dionis Kolaj, who is responsible for the personal data described here. You can reach him at <span data-email></span>.</p>
<h2>Your projects stay on your computer</h2>
<p>Idea Designer reads your projects on your own computer and never sends them, or anything it produces from them, to us. The app contacts no server of ours at all: there is no account and no usage data is sent to us. To do its work it uses the AI tool you choose (Claude Code, Codex or OpenCode), signed in with your own account: requests go from your computer to that provider, and what it receives is governed by its terms and privacy policy, not ours.</p>
<h2>This website</h2>
<p>The site uses no cookies, no analytics and no tracking. It is hosted by Cloudflare, which processes your IP address to deliver the pages and protect them from abuse.</p>
<h2>The download and the source</h2>
<p>The app and its source code are on GitHub. When you follow a link there, GitHub's own privacy policy applies.</p>
<h2>Who else handles your data</h2>
<p>Cloudflare hosts this site for us. It may process the data described under “This website” outside the European Union, including in the United States, under the European Commission's standard contractual clauses or the EU-US Data Privacy Framework.</p>
<h2>Your rights</h2>
<p>You can ask for a copy of your data, its correction or deletion, or object to its use, by writing to <span data-email></span>. You can also complain to your data protection authority; in Italy, the Garante per la protezione dei dati personali.</p>`,
    legalTitle: 'Legal notice',
    legal: `<p>This website and Idea Designer are made and run by:</p>
<p><strong>Dionis Kolaj</strong><br>Email: <span data-email></span></p>
<h2>License</h2>
<p>Idea Designer is free and open source software under the GNU AGPL, version 3 or later. See the <a href="licence.html">license page</a>.</p>
<h2>Trademarks</h2>
<p>Claude and Claude Code are trademarks of Anthropic, PBC; Codex, ChatGPT and OpenAI are trademarks of OpenAI; OpenCode belongs to its owners. Idea Designer works with these products but is not affiliated with, sponsored or endorsed by their owners. Idea Designer and its seed character belong to Dionis Kolaj.</p>
<h2>Open-source components</h2>
<p>The app includes open-source components under their own licenses; the app lists them in Settings. This site uses the fonts Bricolage Grotesque, Inter and JetBrains Mono under the SIL Open Font License 1.1: <a href="LICENSE_ROOT/assets/fonts/LICENSE-bricolage-grotesque.txt">Bricolage Grotesque</a>, <a href="LICENSE_ROOT/assets/fonts/LICENSE-inter.txt">Inter</a>, <a href="LICENSE_ROOT/assets/fonts/LICENSE-jetbrains-mono.txt">JetBrains Mono</a>.</p>`,
    contactTitle: 'Contact',
    contact: `<p>Questions, problems, or something you would like Idea Designer to do: write to <span data-email></span>.</p>
<p>Idea Designer is made by Dionis Kolaj.</p>`,
  },
  it: {
    licenceTitle: 'Licenza',
    licence: `<p>Idea Designer è software libero e open source. © 2026 Dionis Kolaj.</p>
<p>È distribuito con la GNU Affero General Public License, versione 3 o successive (AGPL-3.0-or-later). Questa pagina spiega in parole semplici cosa vuol dire. È un riassunto, non la licenza.</p>
<h2>Cosa puoi fare</h2>
<ul>
<li>Usare Idea Designer gratis, per qualsiasi scopo.</li>
<li>Leggere il codice e i prompt, modificarli e condividere la tua versione.</li>
</ul>
<h2>Cosa ti chiede</h2>
<p>Se dai Idea Designer ad altri, modificato o no, lo fai con la stessa licenza e ne rendi disponibile il codice. Se offri una versione modificata come servizio che altri usano in rete, metti a loro disposizione anche il suo codice. In breve: anche una versione costruita su Idea Designer deve essere open source.</p>
<h2>Quello che progetti è tuo</h2>
<p>La licenza riguarda l’app, non quello che produce. I brief, le idee, i design e le consegne dei tuoi giri sono tuoi.</p>
<h2>Altri componenti</h2>
<p>Claude Agent SDK e Claude Code, realizzati da Anthropic e inclusi nell’app, restano soggetti ai termini di Anthropic. Gli altri componenti restano soggetti alle loro licenze.</p>
<h2>Il testo completo</h2>
<p>Il <a href="${LINKS.licence}" rel="noopener">testo completo della licenza</a> è nel <a href="${LINKS.source}" rel="noopener">repository</a> e su <a href="${LINKS.agpl}" rel="noopener">gnu.org</a>. La licenza è scritta in inglese, ed è il testo inglese a valere. Come dice la licenza, Idea Designer è fornito senza garanzie.</p>`,
    privacyTitle: 'Informativa sulla privacy',
    privacy: `<p>Idea Designer è realizzato da Dionis Kolaj, titolare del trattamento dei dati personali descritti qui. Puoi scrivergli a <span data-email></span>.</p>
<h2>I tuoi progetti restano sul tuo computer</h2>
<p>Idea Designer legge i tuoi progetti sul tuo computer e non invia mai a noi né i progetti né quello che produce a partire da essi. L’app non contatta nessun nostro server: non c’è un account e non ci arriva nessun dato sull’uso. Per lavorare usa lo strumento di AI che scegli (Claude Code, Codex o OpenCode), con il tuo account: le richieste vanno dal tuo computer a quel fornitore, e quello che riceve è regolato dai suoi termini e dalla sua informativa, non dai nostri.</p>
<h2>Questo sito</h2>
<p>Il sito non usa cookie, statistiche né tracciamento. È ospitato da Cloudflare, che tratta il tuo indirizzo IP per consegnare le pagine e proteggerle dagli abusi.</p>
<h2>Il download e il codice</h2>
<p>L’app e il suo codice sono su GitHub. Quando segui un link che porta lì, vale l’informativa sulla privacy di GitHub.</p>
<h2>Chi altro tratta i tuoi dati</h2>
<p>Cloudflare ospita questo sito per nostro conto. Può trattare i dati descritti in «Questo sito» fuori dall’Unione Europea, anche negli Stati Uniti, sulla base delle clausole contrattuali standard della Commissione europea o dell’EU-US Data Privacy Framework.</p>
<h2>I tuoi diritti</h2>
<p>Puoi chiedere una copia dei tuoi dati, la loro rettifica o cancellazione, oppure opporti al loro uso, scrivendo a <span data-email></span>. Puoi anche presentare reclamo al Garante per la protezione dei dati personali.</p>`,
    legalTitle: 'Note legali',
    legal: `<p>Questo sito e Idea Designer sono realizzati e gestiti da:</p>
<p><strong>Dionis Kolaj</strong><br>Email: <span data-email></span></p>
<h2>Licenza</h2>
<p>Idea Designer è software libero e open source, con licenza GNU AGPL, versione 3 o successive. Leggi la <a href="licence.html">pagina della licenza</a>.</p>
<h2>Marchi</h2>
<p>Claude e Claude Code sono marchi di Anthropic, PBC; Codex, ChatGPT e OpenAI sono marchi di OpenAI; OpenCode appartiene ai suoi titolari. Idea Designer funziona con questi prodotti ma non è affiliato, sponsorizzato né approvato dai loro titolari. Idea Designer e il suo personaggio del seme appartengono a Dionis Kolaj.</p>
<h2>Componenti open source</h2>
<p>L’app include componenti open source con le loro licenze, elencati nelle Impostazioni dell’app. Questo sito usa i caratteri Bricolage Grotesque, Inter e JetBrains Mono con la SIL Open Font License 1.1: <a href="LICENSE_ROOT/assets/fonts/LICENSE-bricolage-grotesque.txt">Bricolage Grotesque</a>, <a href="LICENSE_ROOT/assets/fonts/LICENSE-inter.txt">Inter</a>, <a href="LICENSE_ROOT/assets/fonts/LICENSE-jetbrains-mono.txt">JetBrains Mono</a>.</p>`,
    contactTitle: 'Contatti',
    contact: `<p>Domande, problemi, o qualcosa che vorresti facesse Idea Designer: scrivi a <span data-email></span>.</p>
<p>Idea Designer è realizzato da Dionis Kolaj.</p>`,
  },
};
