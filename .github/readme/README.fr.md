<p align="center"><a href="../../README.md">English</a> · <a href="README.it.md">Italiano</a> · <a href="README.es.md">Español</a> · <b>Français</b> · <a href="README.de.md">Deutsch</a> · <a href="README.pt-BR.md">Português (BR)</a> · <a href="README.pt-PT.md">Português (PT)</a> · <a href="README.sq.md">Shqip</a> · <a href="README.nl.md">Nederlands</a> · <a href="README.pl.md">Polski</a> · <a href="README.ro.md">Română</a> · <a href="README.tr.md">Türkçe</a> · <a href="README.el.md">Ελληνικά</a> · <a href="README.ru.md">Русский</a> · <a href="README.uk.md">Українська</a> · <a href="README.ja.md">日本語</a> · <a href="README.ko.md">한국어</a> · <a href="README.zh-CN.md">简体中文</a></p>

<p align="center"><img src="banner.png" alt="Idea Designer : plantez une idée d'une ligne dans votre projet, recevez une conception qui lui va" width="100%"></p>

<p align="center"><a href="https://github.com/diofisk/idea-designer/releases/latest/download/Idea-Designer-Setup.exe"><picture><source media="(prefers-color-scheme: dark)" srcset="btn-download-dark.png"><img src="btn-download-light.png" height="40" alt="Télécharger pour Windows"></picture></a>&nbsp;<a href="https://ideadesigner.app"><picture><source media="(prefers-color-scheme: dark)" srcset="btn-site-dark.png"><img src="btn-site-light.png" height="40" alt="ideadesigner.app"></picture></a>&nbsp;<a href="https://github.com/diofisk/idea-designer/discussions"><picture><source media="(prefers-color-scheme: dark)" srcset="btn-talk-dark.png"><img src="btn-talk-light.png" height="40" alt="Discussions"></picture></a>&nbsp;<a href="https://ko-fi.com/diofisk"><picture><source media="(prefers-color-scheme: dark)" srcset="btn-coffee-dark.png"><img src="btn-coffee-light.png" height="40" alt="Offrez-moi un café"></picture></a></p>

<p align="center">
  <a href="https://github.com/diofisk/idea-designer/releases/latest"><img src="https://img.shields.io/github/v/release/diofisk/idea-designer?style=flat-square&logo=github&label=release&color=5b9dff" alt="Dernière version"></a>
  <a href="https://github.com/diofisk/idea-designer/releases"><img src="https://img.shields.io/github/downloads/diofisk/idea-designer/total?style=flat-square&label=downloads&color=5b9dff" alt="Téléchargements"></a>
  <a href="../../LICENSE"><img src="https://img.shields.io/badge/licence-AGPL--3.0-5b9dff?style=flat-square" alt="Licence : AGPL-3.0"></a>
  <img src="https://img.shields.io/badge/Windows-10%20%C2%B7%2011-5b9dff?style=flat-square&logo=windows&logoColor=white" alt="Windows 10 et 11">
  <img src="https://img.shields.io/badge/price-free-7fd1a2?style=flat-square" alt="Prix : gratuit">
  <a href="https://github.com/diofisk/idea-designer/stargazers"><img src="https://img.shields.io/github/stars/diofisk/idea-designer?style=flat-square&logo=github&color=5b9dff" alt="Étoiles"></a>
</p>

> [!NOTE]
> **Idea Designer 0.1.0 est sorti, la première version publique.** Gratuit, open source, pour Windows 10 et 11, avec votre propre Claude Code, Codex ou OpenCode. [Voir ce qu'il contient](https://github.com/diofisk/idea-designer/releases/tag/v0.1.0) · [Les nouveautés depuis](../../CHANGELOG.md) (en anglais)

> Idea Designer est gratuit, et il marche au café. S'il vous a épargné un après-midi de prompts, un café aide la prochaine version à arriver ☕
>
> <a href="https://ko-fi.com/diofisk"><picture><source media="(prefers-color-scheme: dark)" srcset="btn-coffee-dark.png"><img src="btn-coffee-light.png" height="36" alt="Offrez-moi un café"></picture></a>

> [!TIP]
> Venez dire bonjour !
>
> | | |
> |:--|:--|
> | <a href="https://github.com/diofisk/idea-designer/discussions"><img src="https://img.shields.io/github/discussions/diofisk/idea-designer?style=flat-square&logo=github&label=discussions&color=5b9dff" alt="Discussions"></a> | Les idées, les questions et les runs qui valent le coup d'être montrés vont dans les [Discussions](https://github.com/diofisk/idea-designer/discussions) |
> | <a href="https://github.com/diofisk/idea-designer/issues"><img src="https://img.shields.io/github/issues/diofisk/idea-designer?style=flat-square&logo=github&label=issues&color=5b9dff" alt="Issues"></a> | Quelque chose a cassé ? Ouvrez une [issue](https://github.com/diofisk/idea-designer/issues/new/choose) |
> | <a href="https://github.com/diofisk"><img src="https://img.shields.io/github/followers/diofisk?style=flat-square&logo=github&label=followers&color=24292f" alt="Abonnés GitHub"></a> | D'autres projets sur [GitHub](https://github.com/diofisk) |
> | <a href="https://github.com/diofisk/idea-designer/stargazers"><img src="https://img.shields.io/badge/%E2%AD%90-star%20it-f5b73c?style=flat-square" alt="Mettez une étoile"></a> | Pas de café possible ? Une étoile aide plus qu'on ne le croit |

<h3 align="center">Demandez des idées à un chat et vous obtenez des idées qui iraient au projet de n'importe qui.</h3>

<p align="center">Le chat n'est pas le problème : il n'a jamais vu votre projet. <b>Idea Designer</b> part dans l'autre sens.<br>Il lit d'abord votre projet, puis conçoit l'idée pour qu'elle y trouve sa place.</p>

<p align="center"><a href="#get-it">Le télécharger</a> · <a href="#what-it-does">Ce qu'il fait</a> · <a href="#engines">Moteurs</a> · <a href="#prompts">Les prompts</a> · <a href="#run-from-source">Lancer depuis les sources</a> · <a href="#coffee">Café</a></p>

Indiquez-lui un dossier (ou une adresse GitHub), tapez une graine d'une ligne, et il lit ce qui s'y trouve, imagine des pistes dans deux sessions séparées, les note toutes avec une même grille, et conçoit celle que vous choisissez avec les fichiers et les noms de votre propre projet, jusqu'à un prompt à coller dans votre agent de code.

Il fonctionne avec tout projet qui tient dans un dossier : le logiciel est traité le plus en profondeur, et l'écriture, le game design, le business, la recherche et le matériel pédagogique fonctionnent de la même façon.

![Trois cartes revenues pour un roguelike open source, chacune avec sa note et la raison pour laquelle elle a gagné](../screenshot.png)

*Un vrai run sur Shattered Pixel Dungeon (open source, ce n'est pas un jeu de l'auteur), avec la graine « des idées qui ne pourraient exister que dans ce projet ». Une phrase de la conception qui en est sortie : « Mon Guerrier mort a appris Volonté de fer à mon Voleur. »*

<a id="get-it"></a>

## ⬇️ Le télécharger

- **Téléchargez l'installeur :** [Idea-Designer-Setup.exe](https://github.com/diofisk/idea-designer/releases/latest/download/Idea-Designer-Setup.exe). C'est celui que veulent la plupart des gens. Windows 10 ou 11.
- **Pas d'installation ?** [Idea-Designer-Portable.exe](https://github.com/diofisk/idea-designer/releases/latest/download/Idea-Designer-Portable.exe) se lance depuis l'endroit où vous le mettez.
- **Ou lancez-le depuis les sources :** voir [Lancer depuis les sources](#run-from-source) plus bas.

> **« Windows a protégé votre ordinateur » ?** L'application n'est pas encore signée avec un certificat payant, donc Windows prévient, comme pour toute nouvelle application d'un petit développeur. Cliquez sur **Informations complémentaires**, puis sur **Exécuter quand même**. Le code à partir duquel elle est construite est entièrement ici.

L'application est gratuite. Elle n'a pas d'IA à elle : elle pilote **votre propre** Claude Code, Codex ou OpenCode, avec votre compte, et c'est ce compte qui paie ce qu'un run consomme. Les modèles maison d'OpenCode (`opencode/*`) sont gratuits.

<a id="what-it-does"></a>

## ✨ Ce qu'il fait

| | Étape | Ce qui se passe |
|---|---|---|
| 🔍 | **Explorer** | Un agent en lecture seule détermine de quel type de projet il s'agit, le lit (fichiers d'instructions, manifestes, structure, le code ou le contenu lui-même, l'historique git) et rédige un brief du projet que vous pouvez vérifier et corriger. |
| 💡 | **Imaginer** | Deux sessions qui ne se voient jamais imaginent des pistes candidates, chacune étant la graine réinterprétée à travers ce que le projet est déjà. |
| ⚖️ | **Juger** | Un critique note chaque candidate avec la grille et en garde trois, chacune avec la raison pour laquelle elle a gagné. Les autres sont conservées avec la raison pour laquelle elles ont perdu. |
| 📐 | **Concevoir** | Vous en choisissez une ; l'agent rouvre les fichiers sur lesquels elle s'appuie et rédige la conception complète. |
| 📦 | **Relais** | Ce que vous emportez ensuite, selon le type de projet : un prompt pour Claude Code (logiciel, jeux vidéo), un kit de playtest (jeux de plateau, livres-jeux), un brief de révision (écriture, manuels, enseignement, game design), un plan d'action (business) ou un protocole d'étude (recherche). Un clic passe à un autre type. |

Autres choses vraies :

- 🔒 **Lecture seule veut dire lecture seule.** Les agents explorent votre projet sans le modifier : une commande shell qui écrirait un fichier, supprimerait, lancerait un autre programme ou lirait votre environnement est refusée avant de s'exécuter, la lecture des fichiers reste limitée au dossier du projet, et les réglages d'agent, les plugins et les hooks propres au projet ne sont pas chargés. Rien n'est jamais écrit dans le projet ; ce qu'un run produit va dans `Documents\Idea Designer` (le bouton **Ouvrir les documents**).
- 🧠 **Il se souvient de chaque projet.** Un projet est lu une fois et cette lecture sert pour chaque graine, tant que peu de choses ont changé. Les gagnantes des runs précédents sont jugées avec les nouvelles candidates, l'historique git du projet indique quelles conceptions ont été réalisées, et une idée écartée parce qu'il manquait quelque chose au projet revient d'elle-même une fois le projet changé.
- 🃏 **Trois cartes, pas une seule réponse.** Concevez-en une, puis les deux autres, ou même une des idées écartées, sans repayer l'exploration.
- 📄 **PDF.** Un livret de règles, un livre-jeu ou un manuel est lu comme du texte par un petit modèle ; les images des pages seulement si vous le demandez (moteur Claude).
- ⏸️ **Fermer l'application ne fait rien perdre.** Un run qui vous attend vous attend encore quand vous rouvrez ; un run coupé au milieu d'une étape affiche **Reprendre** et seule cette étape est refaite.
- 🌍 **Dix-huit langues** pour l'application, et des résultats traduits dans la langue de votre choix.
- 🙈 **Rien ne part chez l'auteur.** Votre projet est lu sur votre ordinateur par votre outil d'IA, avec votre compte. L'application ne parle à aucun serveur à elle.

<a id="engines"></a>

## 🔌 Moteurs

| Moteur | Comment il tourne | Connexion | Remarques |
|---|---|---|---|
| Claude (par défaut) | Claude Agent SDK avec Claude Code, inclus, rien à installer | Clé API dans les Paramètres, ou la connexion Claude Code de cet ordinateur | Budget par étape, limite de tours, JSON vérifié par un schéma, coût en dollars affiché |
| Codex CLI | `codex exec --json` dans un sandbox en lecture seule | `codex login` avec ChatGPT | L'effort correspond à `model_reasoning_effort` ; les tokens sont affichés, pas le coût en dollars. Sous Windows, les commandes ne s'exécutent que si `~/.codex/config.toml` définit `[windows] sandbox = "elevated"` (ou `"unelevated"`) ; l'application transmet ce réglage, et sans lui les étapes en lecture seule reçoivent à la place un instantané du dépôt dans le prompt |
| OpenCode | `opencode run --format json` avec les modifications et les écritures shell refusées | `opencode auth login` pour chaque fournisseur | N'importe quel `provider/model` de `opencode models` ; les modèles `opencode/*` sont gratuits |

Chaque outil tourne sans modification, avec votre propre compte ; la connexion reste la page ou la commande du fournisseur, et Idea Designer ne voit jamais votre mot de passe. L'installeur Windows a une page, « Choose your AI tools » (choisissez vos outils d'IA), où vous cochez lesquels des trois installer ; un outil déjà présent sur l'ordinateur est laissé tel quel. Au premier lancement, la même liste s'ouvre sous forme d'assistant (l'exe portable n'a pas d'installeur, c'est donc par l'assistant qu'on entre), et **Configurer les moteurs…** dans les Paramètres le rouvre.

Les Paramètres listent les modèles actuels de chaque moteur, vous laissent choisir un modèle et un effort pour chaque étape, et montrent à peu près ce que coûtera un run. **Tester le moteur choisi** fait un vrai appel, minuscule.

<a id="run-from-source"></a>

## 🛠️ Lancer depuis les sources

Les instructions pour les développeurs sont en anglais : vous les trouverez dans le [README en anglais](../../README.md#run-from-source).

<a id="prompts"></a>

## 📝 Les prompts

Les instructions sur les prompts, pour les développeurs, sont en anglais : vous les trouverez dans le [README en anglais](../../README.md#prompts).

## 🤝 Contribuer

Les issues et les pull requests sont les bienvenues : un bug, un prompt qui juge mal votre type de projet, un mot faux dans l'une des dix-huit langues (les traductions ont été écrites par un modèle et peu ont été relues par une personne de langue maternelle), une version pour Mac ou Linux. Lancez `npm run typecheck` et `npm test` avant d'envoyer une modification. `CLAUDE.md` et `.claude/rules/` expliquent comment le code est organisé et pourquoi chaque chose a été décidée.

<a id="coffee"></a>

## ☕ Café

Idea Designer est gratuit, et il le restera. S'il vous a épargné un après-midi de prompts et que l'envie vous en prend, vous pouvez [offrir un café à l'auteur sur Ko-fi](https://ko-fi.com/diofisk) (c'est aussi le bouton **Sponsor** de cette page). Un espresso coûte environ 1,20 € en Italie, donc il va plus loin qu'on ne le croit.

Un café ne débloque rien, parce que rien n'est bloqué : l'application est la même pour tout le monde. Ce qu'il vous apporte, c'est un merci. Si vous le souhaitez, indiquez dans votre message Ko-fi le nom que vous voulez voir affiché, et il ira sur le mur ci-dessous.

<a href="https://ko-fi.com/diofisk"><picture><source media="(prefers-color-scheme: dark)" srcset="btn-coffee-dark.png"><img src="btn-coffee-light.png" height="40" alt="Offrez-moi un café"></picture></a>

### 💛 Carburé au café de

*Personne pour l'instant. Le premier nom sur ce mur pourrait être le vôtre.*

## 📜 Licence

Idea Designer est un logiciel libre sous la [GNU Affero General Public License, version 3 ou ultérieure](../../LICENSE). © 2026 Dionis Kolaj.

En mots simples, qui ne sont pas la licence : utilisez-le pour ce que vous voulez, étudiez-le, modifiez-le, partagez-le. Si vous distribuez une version modifiée, ou en faites tourner une comme service pour d'autres personnes, votre version doit être open source sous la même licence. **Ce que vous faites avec est à vous** : les briefs, cartes, conceptions et relais qu'écrit un run ne sont pas couverts par la licence.

[`NOTICE`](../../NOTICE) donne les détails, dont la permission de combiner l'application avec le Claude Agent SDK et Claude Code d'Anthropic, qui restent sous les conditions propres d'Anthropic. Claude et Claude Code sont des marques d'Anthropic ; Codex est celle d'OpenAI ; OpenCode, celle de ses auteurs. Idea Designer n'est affilié à aucun d'eux ni approuvé par aucun d'eux.

*Cette traduction a été faite avec l'IA ; si quelque chose sonne faux, ouvrez une issue.*
