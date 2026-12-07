<p align="center"><a href="../../README.md">English</a> · <a href="README.it.md">Italiano</a> · <a href="README.es.md">Español</a> · <a href="README.fr.md">Français</a> · <a href="README.de.md">Deutsch</a> · <a href="README.pt-BR.md">Português (BR)</a> · <a href="README.pt-PT.md">Português (PT)</a> · <a href="README.sq.md">Shqip</a> · <a href="README.nl.md">Nederlands</a> · <a href="README.pl.md">Polski</a> · <b>Română</b> · <a href="README.tr.md">Türkçe</a> · <a href="README.el.md">Ελληνικά</a> · <a href="README.ru.md">Русский</a> · <a href="README.uk.md">Українська</a> · <a href="README.ja.md">日本語</a> · <a href="README.ko.md">한국어</a> · <a href="README.zh-CN.md">简体中文</a></p>

<p align="center"><img src="banner.png" alt="Idea Designer: plantează o idee de un rând în proiectul tău și primești un design care i se potrivește" width="100%"></p>

<p align="center"><a href="https://github.com/diofisk/idea-designer/releases/latest/download/Idea-Designer-Setup.exe"><picture><source media="(prefers-color-scheme: dark)" srcset="btn-download-dark.png"><img src="btn-download-light.png" height="40" alt="Descarcă pentru Windows"></picture></a>&nbsp;<a href="https://ideadesigner.app"><picture><source media="(prefers-color-scheme: dark)" srcset="btn-site-dark.png"><img src="btn-site-light.png" height="40" alt="ideadesigner.app"></picture></a>&nbsp;<a href="https://github.com/diofisk/idea-designer/discussions"><picture><source media="(prefers-color-scheme: dark)" srcset="btn-talk-dark.png"><img src="btn-talk-light.png" height="40" alt="Discussions"></picture></a>&nbsp;<a href="https://ko-fi.com/diofisk"><picture><source media="(prefers-color-scheme: dark)" srcset="btn-coffee-dark.png"><img src="btn-coffee-light.png" height="40" alt="Cumpără-mi o cafea"></picture></a></p>

<p align="center">
  <a href="https://github.com/diofisk/idea-designer/releases/latest"><img src="https://img.shields.io/github/v/release/diofisk/idea-designer?style=flat-square&logo=github&label=release&color=5b9dff" alt="Ultima versiune"></a>
  <a href="https://github.com/diofisk/idea-designer/releases"><img src="https://img.shields.io/github/downloads/diofisk/idea-designer/total?style=flat-square&label=downloads&color=5b9dff" alt="Descărcări"></a>
  <a href="../../LICENSE"><img src="https://img.shields.io/badge/licence-AGPL--3.0-5b9dff?style=flat-square" alt="Licență: AGPL-3.0"></a>
  <img src="https://img.shields.io/badge/Windows-10%20%C2%B7%2011-5b9dff?style=flat-square&logo=windows&logoColor=white" alt="Windows 10 și 11">
  <img src="https://img.shields.io/badge/price-free-7fd1a2?style=flat-square" alt="Preț: gratuit">
  <a href="https://github.com/diofisk/idea-designer/stargazers"><img src="https://img.shields.io/github/stars/diofisk/idea-designer?style=flat-square&logo=github&color=5b9dff" alt="Stele"></a>
</p>

> [!NOTE]
> **A apărut Idea Designer 0.1.0, prima versiune publică.** Gratuit, open source, pentru Windows 10 și 11, pe propriul tău Claude Code, Codex sau OpenCode. [Vezi ce conține](https://github.com/diofisk/idea-designer/releases/tag/v0.1.0) · [Ce e nou de atunci](../../CHANGELOG.md) (în engleză)

> Idea Designer e gratuit și merge cu cafea. Dacă ți-a scutit o după-amiază de prompturi, o cafea ține următoarea versiune pe drum ☕
>
> <a href="https://ko-fi.com/diofisk"><picture><source media="(prefers-color-scheme: dark)" srcset="btn-coffee-dark.png"><img src="btn-coffee-light.png" height="36" alt="Cumpără-mi o cafea"></picture></a>

> [!TIP]
> Treci pe aici și salută!
>
> | | |
> |:--|:--|
> | <a href="https://github.com/diofisk/idea-designer/discussions"><img src="https://img.shields.io/github/discussions/diofisk/idea-designer?style=flat-square&logo=github&label=discussions&color=5b9dff" alt="Discussions"></a> | Ideile, întrebările și rulările care merită arătate merg în fila [Discussions](https://github.com/diofisk/idea-designer/discussions) |
> | <a href="https://github.com/diofisk/idea-designer/issues"><img src="https://img.shields.io/github/issues/diofisk/idea-designer?style=flat-square&logo=github&label=issues&color=5b9dff" alt="Issues"></a> | S-a stricat ceva? Deschide un [issue](https://github.com/diofisk/idea-designer/issues/new/choose) |
> | <a href="https://github.com/diofisk"><img src="https://img.shields.io/github/followers/diofisk?style=flat-square&logo=github&label=followers&color=24292f" alt="Urmăritori pe GitHub"></a> | Mai multe proiecte pe [GitHub](https://github.com/diofisk) |
> | <a href="https://github.com/diofisk/idea-designer/stargazers"><img src="https://img.shields.io/badge/%E2%AD%90-star%20it-f5b73c?style=flat-square" alt="Dă-i o stea"></a> | Nu poți cumpăra o cafea? O stea ajută mai mult decât ai crede |

<h3 align="center">Ceri idei unui chat și primești idei care s-ar potrivi în proiectul oricui.</h3>

<p align="center">Problema nu e chatul: el nu ți-a văzut niciodată proiectul. <b>Idea Designer</b> pornește invers.<br>Mai întâi îți citește proiectul, apoi face designul ideii așa încât să i se potrivească.</p>

<p align="center"><a href="#get-it">Descarcă</a> · <a href="#what-it-does">Ce face</a> · <a href="#engines">Motoare</a> · <a href="#prompts">Prompturile</a> · <a href="#run-from-source">Rulare din codul sursă</a> · <a href="#coffee">Cafea</a></p>

Îl îndrepți spre un folder (sau o adresă GitHub), scrii o sămânță de un rând, iar el citește ce e acolo, imaginează direcții în două sesiuni separate, le punctează pe toate după aceeași grilă și face designul celei pe care o alegi, cu fișierele și numele proiectului tău, până la un prompt pe care îl poți lipi în agentul tău de programare.

Funcționează cu orice proiect care stă într-un folder: software-ul primește tratamentul cel mai profund, iar scrisul, game designul, afacerile, cercetarea și materialele didactice merg la fel.

![Trei carduri întoarse pentru un roguelike open source, fiecare cu punctajul lui și motivul pentru care a câștigat](../screenshot.png)

*O rulare reală pe Shattered Pixel Dungeon (open source, nu e jocul acestui autor), cu sămânța „idei care ar putea exista doar în acest proiect”. Un rând din designul care a ieșit: „Războinicul meu mort l-a învățat pe Hoțul meu Voința de Fier.”*

<a id="get-it"></a>

## ⬇️ Descarcă

- **Descarcă programul de instalare:** [Idea-Designer-Setup.exe](https://github.com/diofisk/idea-designer/releases/latest/download/Idea-Designer-Setup.exe). Pe acesta îl vor cei mai mulți. Windows 10 sau 11.
- **Fără instalare?** [Idea-Designer-Portable.exe](https://github.com/diofisk/idea-designer/releases/latest/download/Idea-Designer-Portable.exe) rulează de oriunde îl pui.
- **Sau rulează-l din codul sursă:** vezi [Rulare din codul sursă](#run-from-source) mai jos.

> **„Windows a protejat PC-ul”?** Aplicația nu e încă semnată cu un certificat plătit, așa că Windows avertizează, cum face cu orice aplicație nouă de la un dezvoltator mic. Apasă **Mai multe informații**, apoi **Rulează oricum**. Codul din care e construită e tot aici.

Aplicația e gratuită. Nu are AI proprie: pune la treabă **propriul tău** Claude Code, Codex sau OpenCode, pe contul tău, iar acel cont plătește ce consumă o rulare. Modelele casei din OpenCode (`opencode/*`) sunt gratuite.

<a id="what-it-does"></a>

## ✨ Ce face

| | Pas | Ce se întâmplă |
|---|---|---|
| 🔍 | **Explorare** | Un agent doar-citire își dă seama ce fel de proiect e, îl citește (fișiere de instrucțiuni, manifeste, structură, codul sau materialul propriu-zis, istoricul git) și scrie un rezumat al proiectului pe care îl poți verifica și corecta. |
| 💡 | **Imaginare** | Două sesiuni care nu se văd niciodată una pe alta imaginează direcții candidate, fiecare fiind sămânța reinterpretată prin ceea ce proiectul este deja. |
| ⚖️ | **Evaluare** | Un critic punctează fiecare candidată după grilă și păstrează trei, fiecare cu motivul pentru care a câștigat. Restul rămân păstrate, cu motivul pentru care au pierdut. |
| 📐 | **Design** | Alegi una; agentul redeschide fișierele pe care se sprijină și scrie designul complet. |
| 📦 | **Predare** | Ce iei mai departe, potrivit cu felul proiectului: un prompt pentru Claude Code (software, jocuri video), un pachet de playtest (jocuri de masă, cărți-joc), un ghid de revizuire (scris, manuale, predare, game design), un plan de acțiune (business) sau un protocol de studiu (cercetare). Un clic trece la alt fel. |

Ce mai e adevărat despre ea:

- 🔒 **Doar citire înseamnă doar citire.** Agenții îți explorează proiectul fără să-l schimbe: o comandă de shell care ar scrie un fișier, ar șterge ceva, ar porni alt program sau ți-ar citi mediul e refuzată înainte să ruleze, citirea fișierelor rămâne în folderul proiectului, iar setările de agent, pluginurile și hookurile proiectului nu se încarcă. Nimic nu se scrie vreodată în proiect; ce produce o rulare ajunge în `Documents\Idea Designer` (butonul **Deschide documentele**).
- 🧠 **Ține minte fiecare proiect.** Un proiect e citit o dată, iar citirea e refolosită pentru fiecare sămânță, cât timp s-au schimbat puține lucruri. Câștigătoarele rulărilor anterioare sunt evaluate alături de noile candidate, istoricul git al proiectului arată ce designuri au fost construite, iar o idee pusă deoparte pentru că proiectului îi lipsea ceva revine singură după ce proiectul s-a schimbat.
- 🃏 **Trei carduri, nu un singur răspuns.** Fă designul unuia, apoi al celorlalte două, sau chiar al uneia dintre ideile puse deoparte, fără să plătești din nou explorarea.
- 📄 **PDF-uri.** Un regulament, o carte-joc sau un manual e citit ca text de un model mic; imagini ale paginilor doar dacă le ceri (motorul Claude).
- ⏸️ **Dacă închizi aplicația, nu pierzi nimic.** O rulare care te așteaptă te așteaptă și când redeschizi aplicația; o rulare întreruptă în mijlocul unui pas arată **Reia** și doar pasul acela rulează din nou.
- 🌍 **Optsprezece limbi** pentru aplicație și rezultate traduse în limba pe care o alegi.
- 🙈 **Nimic nu ajunge la autor.** Proiectul tău e citit pe calculatorul tău de instrumentul tău de AI, pe contul tău. Aplicația nu vorbește cu niciun server al ei.

<a id="engines"></a>

## 🔌 Motoare

| Motor | Cum rulează | Autentificare | Note |
|---|---|---|---|
| Claude (implicit) | Claude Agent SDK cu Claude Code, inclus, fără instalare | Cheie API în Setări, sau autentificarea Claude Code de pe acest calculator | Buget pe pas, limită de ture, JSON verificat după schemă, cost în dolari raportat |
| Codex CLI | `codex exec --json` într-un sandbox doar-citire | `codex login` cu ChatGPT | Efortul corespunde lui `model_reasoning_effort`; tokenii sunt raportați, fără cost în dolari. Pe Windows, comenzile rulează doar când `~/.codex/config.toml` setează `[windows] sandbox = "elevated"` (sau `"unelevated"`); aplicația transmite setarea mai departe, iar fără ea pașii doar-citire primesc în prompt un instantaneu al depozitului |
| OpenCode | `opencode run --format json` cu editările și scrierile din shell interzise | `opencode auth login` pentru fiecare furnizor | Orice `provider/model` din `opencode models`; modelele `opencode/*` sunt gratuite |

Fiecare instrument rulează nemodificat, cu propriul tău cont; autentificarea rămâne pagina sau comanda furnizorului, iar Idea Designer nu îți vede niciodată parola. Programul de instalare pentru Windows are o pagină, „Choose your AI tools” (Alege-ți instrumentele de AI), unde bifezi care dintre cele trei să fie instalate; un instrument care e deja pe calculator rămâne cum e. La prima pornire, aceeași listă se deschide ca asistent (exe-ul portabil nu are program de instalare, așa că acolo asistentul e calea de intrare), iar **Configurează motoarele…** din Setări îl deschide din nou.

Setările arată modelele actuale pentru fiecare motor, te lasă să alegi un model și un efort pentru fiecare pas și arată cam cât va costa o rulare. **Testează motorul selectat** face un apel real, foarte mic.

<a id="run-from-source"></a>

## 🛠️ Rulare din codul sursă

Instrucțiunile pentru dezvoltatori sunt în engleză, în [README-ul original](../../README.md#run-from-source).

<a id="prompts"></a>

## 📝 Prompturile

Explicațiile despre prompturi pentru dezvoltatori sunt în engleză, în [README-ul original](../../README.md#prompts).

## 🤝 Contribuții

Issue-urile și pull requesturile sunt binevenite: un bug, un prompt care evaluează prost felul tău de proiect, un cuvânt greșit într-una dintre cele optsprezece limbi (traducerile au fost scrise de un model și puține au fost citite de un vorbitor nativ), un build pentru Mac sau Linux. Rulează `npm run typecheck` și `npm test` înainte să trimiți o modificare. `CLAUDE.md` și `.claude/rules/` spun cum e organizat codul și de ce s-a decis fiecare lucru.

<a id="coffee"></a>

## ☕ Cafea

Idea Designer e gratuit și va rămâne gratuit. Dacă ți-a scutit o după-amiază de prompturi și ai chef, poți să-i [cumperi autorului o cafea pe Ko-fi](https://ko-fi.com/diofisk) (sau din butonul **Sponsor** de pe această pagină). Un espresso costă cam 1,20 € în Italia, deci cafeaua ta ajunge mai departe decât ai crede.

O cafea nu deblochează nimic, pentru că nimic nu e blocat: aplicația e aceeași pentru toată lumea. Ce primești e un mulțumesc. Dacă vrei, scrie în mesajul de pe Ko-fi numele pe care vrei să-l vezi afișat și ajunge pe zidul de mai jos.

<a href="https://ko-fi.com/diofisk"><picture><source media="(prefers-color-scheme: dark)" srcset="btn-coffee-dark.png"><img src="btn-coffee-light.png" height="40" alt="Cumpără-mi o cafea"></picture></a>

### 💛 Alimentat cu cafea de la

*Nimeni încă. Primul nume de pe acest zid poate fi al tău.*

## 📜 Licență

Idea Designer este software liber sub [GNU Affero General Public License, versiunea 3 sau ulterioară](../../LICENSE). © 2026 Dionis Kolaj.

Pe înțelesul tuturor, în cuvinte care nu sunt licența: folosește-l pentru orice, studiază-l, modifică-l, distribuie-l. Dacă dai mai departe o versiune modificată sau o rulezi ca serviciu pentru alți oameni, versiunea ta trebuie să fie open source sub aceeași licență. **Ce faci cu el e al tău**: rezumatele, cardurile, designurile și predările pe care le scrie o rulare nu sunt acoperite de licență.

[`NOTICE`](../../NOTICE) are detaliile, printre ele permisiunea de a combina aplicația cu Claude Agent SDK și Claude Code de la Anthropic, care rămân sub termenii proprii ai Anthropic. Claude și Claude Code sunt mărci ale Anthropic; Codex este al OpenAI; OpenCode este al autorilor săi. Idea Designer nu este afiliat cu niciunul dintre ei și nici susținut de vreunul.

*Această traducere a fost făcută cu AI; dacă ceva sună greșit, deschide un issue.*
