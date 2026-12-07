<p align="center"><a href="../../README.md">English</a> · <a href="README.it.md">Italiano</a> · <a href="README.es.md">Español</a> · <a href="README.fr.md">Français</a> · <a href="README.de.md">Deutsch</a> · <b>Português (BR)</b> · <a href="README.pt-PT.md">Português (PT)</a> · <a href="README.sq.md">Shqip</a> · <a href="README.nl.md">Nederlands</a> · <a href="README.pl.md">Polski</a> · <a href="README.ro.md">Română</a> · <a href="README.tr.md">Türkçe</a> · <a href="README.el.md">Ελληνικά</a> · <a href="README.ru.md">Русский</a> · <a href="README.uk.md">Українська</a> · <a href="README.ja.md">日本語</a> · <a href="README.ko.md">한국어</a> · <a href="README.zh-CN.md">简体中文</a></p>

<p align="center"><img src="banner.png" alt="Idea Designer: plante uma ideia de uma linha no seu projeto e receba um design que cabe nele" width="100%"></p>

<p align="center"><a href="https://github.com/diofisk/idea-designer/releases/latest/download/Idea-Designer-Setup.exe"><picture><source media="(prefers-color-scheme: dark)" srcset="btn-download-dark.png"><img src="btn-download-light.png" height="40" alt="Baixar para Windows"></picture></a>&nbsp;<a href="https://ideadesigner.app"><picture><source media="(prefers-color-scheme: dark)" srcset="btn-site-dark.png"><img src="btn-site-light.png" height="40" alt="ideadesigner.app"></picture></a>&nbsp;<a href="https://github.com/diofisk/idea-designer/discussions"><picture><source media="(prefers-color-scheme: dark)" srcset="btn-talk-dark.png"><img src="btn-talk-light.png" height="40" alt="Discussions"></picture></a>&nbsp;<a href="https://ko-fi.com/diofisk"><picture><source media="(prefers-color-scheme: dark)" srcset="btn-coffee-dark.png"><img src="btn-coffee-light.png" height="40" alt="Me pague um café"></picture></a></p>

<p align="center">
  <a href="https://github.com/diofisk/idea-designer/releases/latest"><img src="https://img.shields.io/github/v/release/diofisk/idea-designer?style=flat-square&logo=github&label=release&color=5b9dff" alt="Versão mais recente"></a>
  <a href="https://github.com/diofisk/idea-designer/releases"><img src="https://img.shields.io/github/downloads/diofisk/idea-designer/total?style=flat-square&label=downloads&color=5b9dff" alt="Downloads"></a>
  <a href="../../LICENSE"><img src="https://img.shields.io/badge/licence-AGPL--3.0-5b9dff?style=flat-square" alt="Licença: AGPL-3.0"></a>
  <img src="https://img.shields.io/badge/Windows-10%20%C2%B7%2011-5b9dff?style=flat-square&logo=windows&logoColor=white" alt="Windows 10 e 11">
  <img src="https://img.shields.io/badge/price-free-7fd1a2?style=flat-square" alt="Preço: gratuito">
  <a href="https://github.com/diofisk/idea-designer/stargazers"><img src="https://img.shields.io/github/stars/diofisk/idea-designer?style=flat-square&logo=github&color=5b9dff" alt="Estrelas"></a>
</p>

> [!NOTE]
> **Saiu o Idea Designer 0.1.0, a primeira versão pública.** Gratuito, de código aberto, para Windows 10 e 11, rodando no seu próprio Claude Code, Codex ou OpenCode. [Veja o que tem nele](https://github.com/diofisk/idea-designer/releases/tag/v0.1.0) · [O que há de novo desde então](../../CHANGELOG.md) (em inglês)

> O Idea Designer é gratuito, e funciona à base de café. Se ele economizou uma tarde sua de prompts, um café garante que a próxima versão continue vindo ☕
>
> <a href="https://ko-fi.com/diofisk"><picture><source media="(prefers-color-scheme: dark)" srcset="btn-coffee-dark.png"><img src="btn-coffee-light.png" height="36" alt="Me pague um café"></picture></a>

> [!TIP]
> Venha dar um oi!
>
> | | |
> |:--|:--|
> | <a href="https://github.com/diofisk/idea-designer/discussions"><img src="https://img.shields.io/github/discussions/diofisk/idea-designer?style=flat-square&logo=github&label=discussions&color=5b9dff" alt="Discussions"></a> | Ideias, perguntas e rodadas que valem a pena mostrar vão para a aba [Discussions](https://github.com/diofisk/idea-designer/discussions) |
> | <a href="https://github.com/diofisk/idea-designer/issues"><img src="https://img.shields.io/github/issues/diofisk/idea-designer?style=flat-square&logo=github&label=issues&color=5b9dff" alt="Issues"></a> | Algo quebrou? Abra uma [issue](https://github.com/diofisk/idea-designer/issues/new/choose) |
> | <a href="https://github.com/diofisk"><img src="https://img.shields.io/github/followers/diofisk?style=flat-square&logo=github&label=followers&color=24292f" alt="Seguidores no GitHub"></a> | Mais projetos no [GitHub](https://github.com/diofisk) |
> | <a href="https://github.com/diofisk/idea-designer/stargazers"><img src="https://img.shields.io/badge/%E2%AD%90-star%20it-f5b73c?style=flat-square" alt="Dê uma estrela"></a> | Não dá para pagar um café? Uma estrela ajuda mais do que você imagina |

<h3 align="center">Peça ideias a um chat e você recebe ideias que serviriam para o projeto de qualquer um.</h3>

<p align="center">O problema não é o chat: ele nunca viu o seu projeto. O <b>Idea Designer</b> começa pelo lado oposto.<br>Primeiro ele lê o seu projeto, depois desenha a ideia para que ela caiba nele.</p>

<p align="center"><a href="#get-it">Baixar</a> · <a href="#what-it-does">O que ele faz</a> · <a href="#engines">Motores</a> · <a href="#prompts">Os prompts</a> · <a href="#run-from-source">Rodar a partir do código-fonte</a> · <a href="#coffee">Café</a></p>

Aponte o app para uma pasta (ou um endereço do GitHub), digite uma semente de uma linha, e ele lê o que existe ali, imagina direções em duas sessões separadas, dá nota a todas pelos mesmos critérios e desenha a que você escolher com os arquivos e os nomes do seu próprio projeto, até chegar a um prompt que você pode colar no seu agente de programação.

Funciona com qualquer projeto que more numa pasta: software recebe o tratamento mais profundo, e textos, game design, negócios, pesquisa e material didático funcionam do mesmo jeito.

![Três cartas que voltaram para um roguelike de código aberto, cada uma com sua nota e o motivo de ter vencido](../screenshot.png)

*Uma rodada real em Shattered Pixel Dungeon (código aberto, não é um jogo deste autor), com a semente “ideias que só poderiam existir neste projeto”. Uma frase do design que saiu dela: “Meu Guerreiro morto ensinou Vontade de Ferro ao meu Ladino.”*

<a id="get-it"></a>

## ⬇️ Baixar

- **Baixe o instalador:** [Idea-Designer-Setup.exe](https://github.com/diofisk/idea-designer/releases/latest/download/Idea-Designer-Setup.exe). É o que a maioria das pessoas quer. Windows 10 ou 11.
- **Sem instalar?** O [Idea-Designer-Portable.exe](https://github.com/diofisk/idea-designer/releases/latest/download/Idea-Designer-Portable.exe) roda de onde você o colocar.
- **Ou rode a partir do código-fonte:** veja [Rodar a partir do código-fonte](#run-from-source) abaixo.

> **"O Windows protegeu o computador"?** O app ainda não é assinado com um certificado pago, então o Windows avisa, como faz com qualquer app novo de um desenvolvedor pequeno. Clique em **Mais informações** e depois em **Executar assim mesmo**. Todo o código a partir do qual ele é feito está aqui.

O app é gratuito. Ele não tem IA própria: ele comanda o **seu próprio** Claude Code, Codex ou OpenCode, na sua conta, e é essa conta que paga o que uma rodada usa. Os modelos da casa do OpenCode (`opencode/*`) são gratuitos.

<a id="what-it-does"></a>

## ✨ O que ele faz

| | Etapa | O que acontece |
|---|---|---|
| 🔍 | **Explorar** | Um agente somente leitura descobre que tipo de projeto é, lê o projeto (arquivos de instruções, manifestos, estrutura, o próprio código ou material, o histórico do git) e escreve um briefing do projeto que você pode conferir e corrigir. |
| 💡 | **Divergir** | Duas sessões que nunca se veem imaginam direções candidatas, cada uma sendo a semente reinterpretada a partir do que o projeto já é. |
| ⚖️ | **Julgar** | Um crítico dá nota a cada candidata pelos critérios e fica com três, cada uma com o motivo de ter vencido. As outras ficam guardadas com o motivo de terem perdido. |
| 📐 | **Expandir** | Você escolhe uma; o agente reabre os arquivos em que ela se apoia e escreve o design completo. |
| 📦 | **Entrega** | O que você leva adiante, de acordo com o tipo de projeto: um prompt para o Claude Code (software, videogames), um pacote de playtest (jogos de tabuleiro, livros-jogo), um briefing de revisão (escrita, manuais, ensino, game design), um plano de ação (negócios) ou um protocolo de estudo (pesquisa). Um clique troca para outro tipo. |

Mais coisas que valem para ele:

- 🔒 **Somente leitura quer dizer somente leitura.** Os agentes exploram o seu projeto sem alterá-lo: um comando de shell que gravaria um arquivo, apagaria algo, rodaria outro programa ou leria o seu ambiente é recusado antes de rodar, a leitura de arquivos fica restrita à pasta do projeto, e as configurações de agente, os plugins e os hooks do próprio projeto não são carregados. Nada é gravado dentro do projeto, nunca; o que uma rodada produz vai para `Documents\Idea Designer` (o botão **Abrir documentos**).
- 🧠 **Ele se lembra de cada projeto.** Um projeto é lido uma vez e a leitura é reaproveitada para cada semente, desde que pouca coisa tenha mudado. As vencedoras de rodadas anteriores são julgadas junto com as novas candidatas, o histórico do git do projeto mostra quais designs foram construídos, e uma ideia deixada de lado porque faltava algo ao projeto volta sozinha quando o projeto muda.
- 🃏 **Três cartas, não uma resposta só.** Desenhe uma, depois as outras duas, ou mesmo uma das ideias deixadas de lado, sem pagar de novo pela exploração.
- 📄 **PDFs.** Um livro de regras, um livro-jogo ou um manual é lido como texto por um modelo pequeno; imagens das páginas só se você pedir (motor Claude).
- ⏸️ **Fechar o app não faz perder nada.** Uma rodada esperando por você continua esperando quando você reabre o app; uma rodada interrompida no meio de uma etapa mostra **Retomar**, e só aquela etapa roda de novo.
- 🌍 **Dezoito idiomas** para o app, e resultados traduzidos para o idioma que você escolher.
- 🙈 **Nada vai para o autor.** O seu projeto é lido no seu computador pela sua ferramenta de IA, na sua conta. O app não conversa com nenhum servidor próprio.

<a id="engines"></a>

## 🔌 Motores

| Motor | Como roda | Login | Observações |
|---|---|---|---|
| Claude (padrão) | Claude Agent SDK com Claude Code, incluído, sem precisar instalar | Chave de API nas Configurações, ou o login do Claude Code nesta máquina | Orçamento por etapa, limite de turnos, JSON verificado por esquema, custo em dólares informado |
| Codex CLI | `codex exec --json` num sandbox somente leitura | `codex login` com o ChatGPT | O esforço corresponde a `model_reasoning_effort`; tokens informados, sem custo em dólares. No Windows, os comandos só rodam quando `~/.codex/config.toml` define `[windows] sandbox = "elevated"` (ou `"unelevated"`); o app repassa essa configuração e, sem ela, as etapas somente leitura recebem no prompt um snapshot do repositório |
| OpenCode | `opencode run --format json` com edições e gravações pelo shell negadas | `opencode auth login` para cada provedor | Qualquer `provider/model` de `opencode models`; os modelos `opencode/*` são gratuitos |

Cada ferramenta roda sem modificações, com a sua própria conta; o login continua sendo feito na página ou no comando do próprio provedor, e o Idea Designer nunca vê a sua senha. O instalador do Windows tem uma página, "Choose your AI tools" (Escolha suas ferramentas de IA), onde você marca quais das três instalar; uma ferramenta que já está no computador fica como está. Na primeira vez que você abre o app, a mesma lista aparece como um assistente (o exe portátil não tem instalador, então ali o assistente é a porta de entrada), e **Configurar motores…** nas Configurações abre o assistente de novo.

As Configurações listam os modelos atuais de cada motor, deixam você escolher um modelo e um esforço para cada etapa e mostram mais ou menos quanto uma rodada vai custar. **Testar o motor selecionado** faz uma chamada real, bem pequena.

<a id="run-from-source"></a>

## 🛠️ Rodar a partir do código-fonte

As instruções para desenvolvedores estão em inglês, no [README original](../../README.md#run-from-source).

<a id="prompts"></a>

## 📝 Os prompts

A explicação dos prompts para desenvolvedores está em inglês, no [README original](../../README.md#prompts).

## 🤝 Como contribuir

Issues e pull requests são bem-vindos: um bug, um prompt que julga mal o seu tipo de projeto, uma palavra errada em um dos dezoito idiomas (as traduções foram escritas por um modelo e poucas foram lidas por um falante nativo), uma build para Mac ou Linux. Rode `npm run typecheck` e `npm test` antes de enviar uma mudança. `CLAUDE.md` e `.claude/rules/` explicam como o código está organizado e por que cada coisa foi decidida.

<a id="coffee"></a>

## ☕ Café

O Idea Designer é gratuito, e vai continuar gratuito. Se ele economizou uma tarde sua de prompts e você estiver a fim, pode [pagar um café para o autor no Ko-fi](https://ko-fi.com/diofisk) (também pelo botão **Sponsor** desta página). Um espresso custa uns €1,20 na Itália, então o seu café rende mais do que você imagina.

Um café não desbloqueia nada, porque nada está bloqueado: o app é o mesmo para todo mundo. O que você ganha é um obrigado. Se quiser, diga na sua mensagem do Ko-fi o nome que você quer ver aqui, e ele entra no mural abaixo.

<a href="https://ko-fi.com/diofisk"><picture><source media="(prefers-color-scheme: dark)" srcset="btn-coffee-dark.png"><img src="btn-coffee-light.png" height="40" alt="Me pague um café"></picture></a>

### 💛 Movido a café de

*Ninguém ainda. O primeiro nome neste mural pode ser o seu.*

## 📜 Licença

O Idea Designer é software livre sob a [GNU Affero General Public License, versão 3 ou posterior](../../LICENSE). © 2026 Dionis Kolaj.

Em palavras simples, que não são a licença: use para o que quiser, estude, modifique, compartilhe. Se você repassar uma versão modificada, ou rodar uma como serviço para outras pessoas, a sua versão tem que ser de código aberto sob a mesma licença. **O que você faz com ele é seu**: os briefings, as cartas, os designs e as entregas que uma rodada escreve não são cobertos pela licença.

O [`NOTICE`](../../NOTICE) traz os detalhes, entre eles a permissão para combinar o app com o Claude Agent SDK e o Claude Code da Anthropic, que continuam sob os termos da própria Anthropic. Claude e Claude Code são marcas da Anthropic; Codex é da OpenAI; OpenCode é dos seus autores. O Idea Designer não é afiliado a nenhum deles nem endossado por nenhum deles.

*Esta tradução foi feita com IA; se algo soar errado, abra uma issue.*
