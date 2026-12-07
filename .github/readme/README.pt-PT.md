<p align="center"><a href="../../README.md">English</a> · <a href="README.it.md">Italiano</a> · <a href="README.es.md">Español</a> · <a href="README.fr.md">Français</a> · <a href="README.de.md">Deutsch</a> · <a href="README.pt-BR.md">Português (BR)</a> · <b>Português (PT)</b> · <a href="README.sq.md">Shqip</a> · <a href="README.nl.md">Nederlands</a> · <a href="README.pl.md">Polski</a> · <a href="README.ro.md">Română</a> · <a href="README.tr.md">Türkçe</a> · <a href="README.el.md">Ελληνικά</a> · <a href="README.ru.md">Русский</a> · <a href="README.uk.md">Українська</a> · <a href="README.ja.md">日本語</a> · <a href="README.ko.md">한국어</a> · <a href="README.zh-CN.md">简体中文</a></p>

<p align="center"><img src="banner.png" alt="Idea Designer: planta uma ideia de uma linha no teu projeto e recebe um design feito à medida dele" width="100%"></p>

<p align="center"><a href="https://github.com/diofisk/idea-designer/releases/latest/download/Idea-Designer-Setup.exe"><picture><source media="(prefers-color-scheme: dark)" srcset="btn-download-dark.png"><img src="btn-download-light.png" height="40" alt="Transferir para Windows"></picture></a>&nbsp;<a href="https://ideadesigner.app"><picture><source media="(prefers-color-scheme: dark)" srcset="btn-site-dark.png"><img src="btn-site-light.png" height="40" alt="ideadesigner.app"></picture></a>&nbsp;<a href="https://github.com/diofisk/idea-designer/discussions"><picture><source media="(prefers-color-scheme: dark)" srcset="btn-talk-dark.png"><img src="btn-talk-light.png" height="40" alt="Discussions"></picture></a>&nbsp;<a href="https://ko-fi.com/diofisk"><picture><source media="(prefers-color-scheme: dark)" srcset="btn-coffee-dark.png"><img src="btn-coffee-light.png" height="40" alt="Paga-me um café"></picture></a></p>

<p align="center">
  <a href="https://github.com/diofisk/idea-designer/releases/latest"><img src="https://img.shields.io/github/v/release/diofisk/idea-designer?style=flat-square&logo=github&label=release&color=5b9dff" alt="Versão mais recente"></a>
  <a href="https://github.com/diofisk/idea-designer/releases"><img src="https://img.shields.io/github/downloads/diofisk/idea-designer/total?style=flat-square&label=downloads&color=5b9dff" alt="Transferências"></a>
  <a href="../../LICENSE"><img src="https://img.shields.io/badge/licence-AGPL--3.0-5b9dff?style=flat-square" alt="Licença: AGPL-3.0"></a>
  <img src="https://img.shields.io/badge/Windows-10%20%C2%B7%2011-5b9dff?style=flat-square&logo=windows&logoColor=white" alt="Windows 10 e 11">
  <img src="https://img.shields.io/badge/price-free-7fd1a2?style=flat-square" alt="Preço: gratuito">
  <a href="https://github.com/diofisk/idea-designer/stargazers"><img src="https://img.shields.io/github/stars/diofisk/idea-designer?style=flat-square&logo=github&color=5b9dff" alt="Estrelas"></a>
</p>

> [!NOTE]
> **Já saiu o Idea Designer 0.1.0, a primeira versão pública.** Gratuito, de código aberto, para Windows 10 e 11, a funcionar com o teu próprio Claude Code, Codex ou OpenCode. [Vê o que traz](https://github.com/diofisk/idea-designer/releases/tag/v0.1.0) · [O que há de novo desde então](../../CHANGELOG.md) (em inglês)

> O Idea Designer é gratuito, e funciona a café. Se te poupou uma tarde de prompts, um café faz com que a próxima versão continue a chegar ☕
>
> <a href="https://ko-fi.com/diofisk"><picture><source media="(prefers-color-scheme: dark)" srcset="btn-coffee-dark.png"><img src="btn-coffee-light.png" height="36" alt="Paga-me um café"></picture></a>

> [!TIP]
> Aparece e diz olá!
>
> | | |
> |:--|:--|
> | <a href="https://github.com/diofisk/idea-designer/discussions"><img src="https://img.shields.io/github/discussions/diofisk/idea-designer?style=flat-square&logo=github&label=discussions&color=5b9dff" alt="Discussions"></a> | Ideias, perguntas e execuções que valha a pena mostrar vão para o separador [Discussions](https://github.com/diofisk/idea-designer/discussions) |
> | <a href="https://github.com/diofisk/idea-designer/issues"><img src="https://img.shields.io/github/issues/diofisk/idea-designer?style=flat-square&logo=github&label=issues&color=5b9dff" alt="Issues"></a> | Alguma coisa avariou? Abre uma [issue](https://github.com/diofisk/idea-designer/issues/new/choose) |
> | <a href="https://github.com/diofisk"><img src="https://img.shields.io/github/followers/diofisk?style=flat-square&logo=github&label=followers&color=24292f" alt="Seguidores no GitHub"></a> | Mais projetos no [GitHub](https://github.com/diofisk) |
> | <a href="https://github.com/diofisk/idea-designer/stargazers"><img src="https://img.shields.io/badge/%E2%AD%90-star%20it-f5b73c?style=flat-square" alt="Dá uma estrela"></a> | Não podes pagar um café? Uma estrela ajuda mais do que pensas |

<h3 align="center">Pede ideias a um chat e recebes ideias que serviriam ao projeto de qualquer pessoa.</h3>

<p align="center">O problema não é o chat: ele nunca viu o teu projeto. O <b>Idea Designer</b> começa ao contrário.<br>Primeiro lê o teu projeto, depois desenha a ideia para que encaixe nele.</p>

<p align="center"><a href="#get-it">Obter</a> · <a href="#what-it-does">O que faz</a> · <a href="#engines">Motores</a> · <a href="#prompts">Os prompts</a> · <a href="#run-from-source">Correr a partir do código-fonte</a> · <a href="#coffee">Café</a></p>

Indica-lhe uma pasta (ou um endereço do GitHub), escreve uma semente de uma linha, e a aplicação lê o que lá está, imagina direções em duas sessões separadas, avalia-as todas com a mesma grelha e desenha a que escolheres com os ficheiros e os nomes do teu próprio projeto, até chegar a um prompt que podes colar no teu agente de programação.

Funciona com qualquer projeto que viva numa pasta: o software recebe o tratamento mais aprofundado, e a escrita, o design de jogos, o negócio, a investigação e o material de ensino funcionam da mesma maneira.

![Três cartões devolvidos para um roguelike de código aberto, cada um com a sua pontuação e a razão por que ganhou](../screenshot.png)

*Uma execução real em Shattered Pixel Dungeon (de código aberto, não é um jogo deste autor), com a semente «ideias que só poderiam existir neste projeto». Uma frase do design que daí resultou: «O meu Guerreiro morto ensinou Vontade de Ferro ao meu Ladino.»*

<a id="get-it"></a>

## ⬇️ Obter

- **Transfere o instalador:** [Idea-Designer-Setup.exe](https://github.com/diofisk/idea-designer/releases/latest/download/Idea-Designer-Setup.exe). É o que a maioria das pessoas quer. Windows 10 ou 11.
- **Sem instalação?** O [Idea-Designer-Portable.exe](https://github.com/diofisk/idea-designer/releases/latest/download/Idea-Designer-Portable.exe) corre a partir de onde o puseres.
- **Ou corre-o a partir do código-fonte:** vê [Correr a partir do código-fonte](#run-from-source), mais abaixo.

> **«O Windows protegeu o seu PC»?** A aplicação ainda não está assinada com um certificado pago, por isso o Windows avisa, como faz com qualquer aplicação nova de um pequeno programador. Clica em **Mais informações** e depois em **Executar mesmo assim**. O código a partir do qual é feita está todo aqui.

A aplicação é gratuita. Não tem IA própria: põe a trabalhar o **teu próprio** Claude Code, Codex ou OpenCode, com a tua conta, e é essa conta que paga o que uma execução gasta. Os modelos da casa do OpenCode (`opencode/*`) são gratuitos.

<a id="what-it-does"></a>

## ✨ O que faz

| | Passo | O que acontece |
|---|---|---|
| 🔍 | **Explorar** | Um agente só de leitura percebe que tipo de projeto é, lê-o (ficheiros de instruções, manifestos, estrutura, o próprio código ou material, o histórico do git) e escreve um resumo do projeto que podes rever e corrigir. |
| 💡 | **Divergir** | Duas sessões que nunca se veem imaginam direções candidatas, cada uma delas a semente reinterpretada à luz do que o projeto já é. |
| ⚖️ | **Julgar** | Um crítico avalia cada candidata pela grelha e fica com três, cada uma com a razão por que ganhou. As restantes ficam guardadas com a razão por que perderam. |
| 📐 | **Expandir** | Escolhes uma; o agente volta a abrir os ficheiros em que ela se apoia e escreve o design completo. |
| 📦 | **Entrega** | O que levas a seguir, à medida do tipo de projeto: um prompt para o Claude Code (software, videojogos), um kit de playtest (jogos de tabuleiro, livros-jogo), um guia de revisão (escrita, manuais, ensino, design de jogos), um plano de ação (negócio) ou um protocolo de estudo (investigação). Um clique muda para outro tipo. |

E há mais:

- 🔒 **Só de leitura quer dizer só de leitura.** Os agentes exploram o teu projeto sem o alterar: um comando de shell que escreveria um ficheiro, apagaria algo, poria outro programa a correr ou leria o teu ambiente é recusado antes de correr, a leitura de ficheiros fica limitada à pasta do projeto, e as definições de agente, os plugins e os hooks do próprio projeto não são carregados. Nunca nada é escrito dentro do projeto; o que uma execução produz vai para `Documents\Idea Designer` (o botão **Abrir documentos**).
- 🧠 **Lembra-se de cada projeto.** Um projeto é lido uma vez e essa leitura volta a ser usada para cada semente, desde que pouco tenha mudado. As vencedoras de execuções anteriores são julgadas ao lado das novas candidatas, o histórico do git do projeto diz que designs chegaram a ser construídos, e uma ideia posta de lado porque faltava algo ao projeto volta sozinha quando o projeto muda.
- 🃏 **Três cartões, não uma única resposta.** Desenha um, depois os outros dois, ou até uma das ideias postas de lado, sem voltar a pagar a exploração.
- 📄 **PDFs.** Um livro de regras, um livro-jogo ou um manual é lido como texto por um modelo pequeno; imagens das páginas só se as pedires (motor Claude).
- ⏸️ **Fechar a aplicação não faz perder nada.** Uma execução à tua espera continua à espera quando voltas a abrir a aplicação; uma execução interrompida a meio de um passo mostra **Retomar**, e só esse passo volta a correr.
- 🌍 **Dezoito línguas** para a aplicação, e resultados traduzidos para a língua que escolheres.
- 🙈 **Nada vai para o autor.** O teu projeto é lido no teu computador pela tua ferramenta de IA, com a tua conta. A aplicação não fala com nenhum servidor próprio.

<a id="engines"></a>

## 🔌 Motores

| Motor | Como corre | Início de sessão | Notas |
|---|---|---|---|
| Claude (predefinido) | Claude Agent SDK com Claude Code, incluído, sem nada para instalar | Chave de API nas Definições, ou a sessão do Claude Code iniciada neste computador | Orçamento por passo, limite de turnos, JSON validado por esquema, custo em dólares indicado |
| Codex CLI | `codex exec --json` numa sandbox só de leitura | `codex login` com o ChatGPT | O esforço corresponde a `model_reasoning_effort`; tokens indicados, sem custo em dólares. No Windows, os comandos só correm quando `~/.codex/config.toml` define `[windows] sandbox = "elevated"` (ou `"unelevated"`); a aplicação passa essa definição e, sem ela, os passos só de leitura recebem no prompt um instantâneo do repositório |
| OpenCode | `opencode run --format json` com edições e escritas pela shell recusadas | `opencode auth login` para cada fornecedor | Qualquer `provider/model` de `opencode models`; os modelos `opencode/*` são gratuitos |

Cada ferramenta corre sem alterações, com a tua própria conta; o início de sessão continua a fazer-se na página ou com o comando do próprio fornecedor, e o Idea Designer nunca vê a tua palavra-passe. O instalador do Windows tem uma página, "Choose your AI tools" (Escolhe as tuas ferramentas de IA), onde marcas quais das três queres instalar; uma ferramenta que já esteja no computador fica como está. No primeiro arranque, a mesma lista abre-se como assistente (o exe portátil não tem instalador, por isso aí é o assistente que serve de entrada), e **Configurar motores…** nas Definições volta a abri-lo.

As Definições mostram os modelos atuais de cada motor, deixam-te escolher um modelo e um esforço para cada passo e mostram mais ou menos quanto vai custar uma execução. **Testar o motor selecionado** faz uma chamada real, muito pequena.

<a id="run-from-source"></a>

## 🛠️ Correr a partir do código-fonte

As instruções para programadores estão em inglês, no [README original](../../README.md#run-from-source).

<a id="prompts"></a>

## 📝 Os prompts

A explicação dos prompts para programadores está em inglês, no [README original](../../README.md#prompts).

## 🤝 Contribuir

Issues e pull requests são bem-vindos: um bug, um prompt que julga mal o teu tipo de projeto, uma palavra errada numa das dezoito línguas (as traduções foram escritas por um modelo e poucas foram lidas por um falante nativo), uma build para Mac ou Linux. Corre `npm run typecheck` e `npm test` antes de enviares uma alteração. O `CLAUDE.md` e a pasta `.claude/rules/` explicam como o código está organizado e porque é que cada coisa foi decidida.

<a id="coffee"></a>

## ☕ Café

O Idea Designer é gratuito, e vai continuar a sê-lo. Se te poupou uma tarde de prompts e te apetecer, podes [pagar um café ao autor no Ko-fi](https://ko-fi.com/diofisk) (também pelo botão **Sponsor** desta página). Um café custa cerca de 1,20 € em Itália, por isso rende mais do que pensarias.

Um café não desbloqueia nada, porque nada está bloqueado: a aplicação é igual para toda a gente. O que ganhas é um agradecimento. Se quiseres, diz na tua mensagem do Ko-fi o nome que queres ver aqui, e ele vai para o mural aqui em baixo.

<a href="https://ko-fi.com/diofisk"><picture><source media="(prefers-color-scheme: dark)" srcset="btn-coffee-dark.png"><img src="btn-coffee-light.png" height="40" alt="Paga-me um café"></picture></a>

### 💛 Movido a café de

*Ainda ninguém. O primeiro nome neste mural pode ser o teu.*

## 📜 Licença

O Idea Designer é software livre sob a [GNU Affero General Public License, versão 3 ou posterior](../../LICENSE). © 2026 Dionis Kolaj.

Por palavras simples, que não são a licença: usa-o para o que quiseres, estuda-o, altera-o, partilha-o. Se passares a outros uma versão alterada, ou a puseres a funcionar como serviço para outras pessoas, a tua versão tem de ser de código aberto sob a mesma licença. **O que fazes com ele é teu**: os resumos, cartões, designs e entregas que uma execução escreve não estão abrangidos pela licença.

O [`NOTICE`](../../NOTICE) tem os pormenores, entre eles a permissão para combinar a aplicação com o Claude Agent SDK e o Claude Code da Anthropic, que continuam sob os termos da própria Anthropic. Claude e Claude Code são marcas da Anthropic; Codex é da OpenAI; OpenCode é dos seus autores. O Idea Designer não é afiliado a nenhum deles nem tem o apoio de nenhum deles.

*Esta tradução foi feita com IA; se alguma coisa soar mal, abre uma issue.*
