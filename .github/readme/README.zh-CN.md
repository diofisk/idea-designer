<p align="center"><a href="../../README.md">English</a> · <a href="README.it.md">Italiano</a> · <a href="README.es.md">Español</a> · <a href="README.fr.md">Français</a> · <a href="README.de.md">Deutsch</a> · <a href="README.pt-BR.md">Português (BR)</a> · <a href="README.pt-PT.md">Português (PT)</a> · <a href="README.sq.md">Shqip</a> · <a href="README.nl.md">Nederlands</a> · <a href="README.pl.md">Polski</a> · <a href="README.ro.md">Română</a> · <a href="README.tr.md">Türkçe</a> · <a href="README.el.md">Ελληνικά</a> · <a href="README.ru.md">Русский</a> · <a href="README.uk.md">Українська</a> · <a href="README.ja.md">日本語</a> · <a href="README.ko.md">한국어</a> · <b>简体中文</b></p>

<p align="center"><img src="banner.png" alt="Idea Designer：把一句话的想法种进你的项目，拿回一份与它契合的设计" width="100%"></p>

<p align="center"><a href="https://github.com/diofisk/idea-designer/releases/latest/download/Idea-Designer-Setup.exe"><picture><source media="(prefers-color-scheme: dark)" srcset="btn-download-dark.png"><img src="btn-download-light.png" height="40" alt="下载 Windows 版"></picture></a>&nbsp;<a href="https://ideadesigner.app"><picture><source media="(prefers-color-scheme: dark)" srcset="btn-site-dark.png"><img src="btn-site-light.png" height="40" alt="ideadesigner.app"></picture></a>&nbsp;<a href="https://github.com/diofisk/idea-designer/discussions"><picture><source media="(prefers-color-scheme: dark)" srcset="btn-talk-dark.png"><img src="btn-talk-light.png" height="40" alt="Discussions"></picture></a>&nbsp;<a href="https://ko-fi.com/diofisk"><picture><source media="(prefers-color-scheme: dark)" srcset="btn-coffee-dark.png"><img src="btn-coffee-light.png" height="40" alt="请我喝杯咖啡"></picture></a></p>

<p align="center">
  <a href="https://github.com/diofisk/idea-designer/releases/latest"><img src="https://img.shields.io/github/v/release/diofisk/idea-designer?style=flat-square&logo=github&label=release&color=5b9dff" alt="最新版本"></a>
  <a href="https://github.com/diofisk/idea-designer/releases"><img src="https://img.shields.io/github/downloads/diofisk/idea-designer/total?style=flat-square&label=downloads&color=5b9dff" alt="下载量"></a>
  <a href="../../LICENSE"><img src="https://img.shields.io/badge/licence-AGPL--3.0-5b9dff?style=flat-square" alt="许可证：AGPL-3.0"></a>
  <img src="https://img.shields.io/badge/Windows-10%20%C2%B7%2011-5b9dff?style=flat-square&logo=windows&logoColor=white" alt="Windows 10 和 11">
  <img src="https://img.shields.io/badge/price-free-7fd1a2?style=flat-square" alt="价格：免费">
  <a href="https://github.com/diofisk/idea-designer/stargazers"><img src="https://img.shields.io/github/stars/diofisk/idea-designer?style=flat-square&logo=github&color=5b9dff" alt="星标"></a>
</p>

> [!NOTE]
> **Idea Designer 0.1.0 发布了，这是第一个公开版本。** 免费、开源，支持 Windows 10 和 11，运行在你自己的 Claude Code、Codex 或 OpenCode 上。[看看有什么新内容](https://github.com/diofisk/idea-designer/releases/tag/v0.1.0) · [此后的更新](../../CHANGELOG.md)（英文）

> Idea Designer 是免费的，它靠咖啡运转。如果它帮你省下了一下午写提示词的时间，一杯咖啡能让下一个版本继续到来 ☕
>
> <a href="https://ko-fi.com/diofisk"><picture><source media="(prefers-color-scheme: dark)" srcset="btn-coffee-dark.png"><img src="btn-coffee-light.png" height="36" alt="请我喝杯咖啡"></picture></a>

> [!TIP]
> 来打个招呼吧！
>
> | | |
> |:--|:--|
> | <a href="https://github.com/diofisk/idea-designer/discussions"><img src="https://img.shields.io/github/discussions/diofisk/idea-designer?style=flat-square&logo=github&label=discussions&color=5b9dff" alt="Discussions"></a> | 想法、问题和值得一看的运行结果，请发到 [Discussions](https://github.com/diofisk/idea-designer/discussions) |
> | <a href="https://github.com/diofisk/idea-designer/issues"><img src="https://img.shields.io/github/issues/diofisk/idea-designer?style=flat-square&logo=github&label=issues&color=5b9dff" alt="Issues"></a> | 有东西坏了？开一个 [issue](https://github.com/diofisk/idea-designer/issues/new/choose) |
> | <a href="https://github.com/diofisk"><img src="https://img.shields.io/github/followers/diofisk?style=flat-square&logo=github&label=followers&color=24292f" alt="GitHub 关注者"></a> | 更多项目在 [GitHub](https://github.com/diofisk) 上 |
> | <a href="https://github.com/diofisk/idea-designer/stargazers"><img src="https://img.shields.io/badge/%E2%AD%90-star%20it-f5b73c?style=flat-square" alt="点个星标"></a> | 请不了咖啡？点个星标，帮助比你想象的要大 |

<h3 align="center">找聊天机器人要点子，得到的点子放进谁的项目都行。</h3>

<p align="center">问题不在聊天机器人：它从来没见过你的项目。<b>Idea Designer</b> 反过来做。<br>它先读你的项目，再把想法设计得与之契合。</p>

<p align="center"><a href="#get-it">获取</a> · <a href="#what-it-does">它能做什么</a> · <a href="#engines">引擎</a> · <a href="#prompts">提示词</a> · <a href="#run-from-source">从源码运行</a> · <a href="#coffee">咖啡</a></p>

指定一个文件夹（或一个 GitHub 地址），输入一句话的种子，它就会读懂里面已有的东西，在两个彼此独立的会话里构想方向，用同一套评分标准给它们打分，再用你项目自己的文件和名称，把你选中的那个设计出来，一直到一段可以直接粘贴给编程智能体的提示词。

只要项目放在一个文件夹里，它就能用：软件得到的处理最深入，写作、游戏设计、商业、研究和教学材料也都按同样的方式处理。

![为一款开源 roguelike 返回的三张卡片，每张都有分数和它胜出的理由](../screenshot.png)

*在 Shattered Pixel Dungeon（开源游戏，不是本作者的作品）上的一次真实运行，种子是“只可能存在于这个项目里的点子”。由此产生的设计中的一句原话：“我死去的战士教会了我的盗贼钢铁意志。”*

<a id="get-it"></a>

## ⬇️ 获取

- **下载安装程序：** [Idea-Designer-Setup.exe](https://github.com/diofisk/idea-designer/releases/latest/download/Idea-Designer-Setup.exe)。大多数人要的就是这个。支持 Windows 10 或 11。
- **不想安装？** [Idea-Designer-Portable.exe](https://github.com/diofisk/idea-designer/releases/latest/download/Idea-Designer-Portable.exe) 放在哪里就能从哪里运行。
- **或者从源码运行：** 见下方的[从源码运行](#run-from-source)。

> **看到“Windows 已保护你的电脑”？** 这个应用还没有用付费证书签名，所以 Windows 会像对待任何小开发者的新应用一样发出警告。点击 **更多信息**，再点击 **仍要运行**。构建它的代码全都在这里。

应用是免费的。它自己没有 AI：它驱动的是 **你自己的** Claude Code、Codex 或 OpenCode，用的是你的账号，一次运行用掉的费用也由这个账号支付。OpenCode 的自家模型（`opencode/*`）是免费的。

<a id="what-it-does"></a>

## ✨ 它能做什么

| | 步骤 | 会发生什么 |
|---|---|---|
| 🔍 | **探索** | 一个只读智能体先判断这是什么类型的项目，然后通读它（说明文件、清单文件、结构、代码或材料本身、git 历史），写出一份你可以检查和修改的项目简报。 |
| 💡 | **发散** | 两个彼此看不到对方的会话各自构想候选方向，每个方向都是透过项目已有的样子重新诠释的种子。 |
| ⚖️ | **评审** | 一位评审者按评分标准给每个候选打分，留下三个，每个都附上胜出的理由。其余的也会保留，并附上落选的理由。 |
| 📐 | **展开** | 你选一个，智能体重新打开它所依赖的文件，写出完整的设计。 |
| 📦 | **交接** | 你接下来要带走的东西，按项目类型匹配：给 Claude Code 的提示词（软件、电子游戏）、试玩包（桌面游戏、游戏书）、修订说明（写作、手册、教学、游戏设计）、行动计划（商业）或研究方案（研究）。点一下就能换成另一种。 |

它还有这些特点：

- 🔒 **只读就是只读。** 智能体探索你的项目但不会改动它：会写文件、删除、运行其他程序或读取环境变量的 shell 命令在执行前就会被拒绝，读文件仅限于项目文件夹内，项目自己的智能体设置、插件和钩子都不会被加载。项目里永远不会被写入任何东西；一次运行产出的内容会保存到 `Documents\Idea Designer`（ **打开文档** 按钮）。
- 🧠 **它记得每个项目。** 一个项目只读一次，只要变化不大，这次通读就会在每个种子上复用。之前运行的胜出者会和新的候选放在一起评审，项目的 git 历史会说明哪些设计被做出来了，而因为项目缺了什么而被搁置的点子，会在项目变化之后自己回来。
- 🃏 **三张卡片，而不是一个答案。** 设计完一个，还可以设计另外两个，或者硬是设计一个被搁置的点子，不用再为探索付一次钱。
- 📄 **PDF。** 规则书、游戏书或手册由一个小模型当作文本来读；只有在你要求时才会看页面图片（Claude 引擎）。
- ⏸️ **关掉应用什么也不会丢。** 正在等你的运行，重新打开后还在等你；在某一步中途被打断的运行会显示 **恢复**，并且只重跑那一步。
- 🌍 应用支持 **十八种语言**，结果也会翻译成你选择的语言。
- 🙈 **什么都不会发给作者。** 你的项目在你的电脑上，由你的 AI 工具、用你的账号读取。应用不和任何自己的服务器通信。

<a id="engines"></a>

## 🔌 引擎

| 引擎 | 运行方式 | 登录 | 说明 |
|---|---|---|---|
| Claude（默认） | 带 Claude Code 的 Claude Agent SDK，已内置，无需安装 | 在设置里填 API 密钥，或使用这台电脑上的 Claude Code 登录 | 每步预算、轮数上限、经过 schema 校验的 JSON，报告美元费用 |
| Codex CLI | 在只读沙箱中运行 `codex exec --json` | 用 ChatGPT 执行 `codex login` | 思考强度对应 `model_reasoning_effort`；报告 token 数，不报告美元费用。在 Windows 上，只有当 `~/.codex/config.toml` 设置了 `[windows] sandbox = "elevated"`（或 `"unelevated"`）时命令才会运行；应用会把这个设置原样传过去，没有它的话，只读步骤会在提示词里拿到一份仓库快照来代替 |
| OpenCode | 禁止编辑和 shell 写入的 `opencode run --format json` | 每个提供商各自 `opencode auth login` | 可用 `opencode models` 里的任意 `provider/model`；`opencode/*` 模型免费 |

每个工具都原样运行，用的是你自己的账号；登录始终在提供商自己的页面或命令里完成，Idea Designer 永远看不到你的密码。Windows 安装程序里有一页叫 “Choose your AI tools”（选择你的 AI 工具），你可以勾选要安装三者中的哪几个；电脑上已有的工具会保持原样。首次启动时，同一个列表会以向导的形式打开（便携版 exe 没有安装程序，所以那里向导就是入口），设置里的 **设置引擎…** 可以再次打开它。

设置里列出了每个引擎当前的模型，让你为每一步选择模型和思考强度，并显示一次运行大概要花多少钱。 **测试所选引擎** 会做一次很小的真实调用。

<a id="run-from-source"></a>

## 🛠️ 从源码运行

开发者说明只有英文版，请看[英文 README](../../README.md#run-from-source)。

<a id="prompts"></a>

## 📝 提示词

关于提示词的开发者说明只有英文版，请看[英文 README](../../README.md#prompts)。

## 🤝 参与贡献

欢迎提交 issue 和 pull request：一个 bug、一个在你这类项目上评审得不好的提示词、十八种语言之一里的用词错误（这些翻译是模型写的，读过它们的母语者很少），或者一个 Mac 或 Linux 版本。提交改动前请运行 `npm run typecheck` 和 `npm test`。`CLAUDE.md` 和 `.claude/rules/` 说明了代码是怎么组织的，以及每个决定背后的原因。

<a id="coffee"></a>

## ☕ 咖啡

Idea Designer 是免费的，也会一直免费。如果它帮你省下了一下午写提示词的时间，而你又乐意的话，可以[在 Ko-fi 上请作者喝杯咖啡](https://ko-fi.com/diofisk)（也可以用这个页面上的 **Sponsor** 按钮）。在意大利，一杯浓缩咖啡大约 1.20 欧元，所以它能走得比你想象的更远。

一杯咖啡解锁不了任何东西，因为本来就没有任何东西被锁住：应用对每个人都一样。你会得到的是一声谢谢。愿意的话，在 Ko-fi 留言里写上你想显示的名字，它就会出现在下面的墙上。

<a href="https://ko-fi.com/diofisk"><picture><source media="(prefers-color-scheme: dark)" srcset="btn-coffee-dark.png"><img src="btn-coffee-light.png" height="40" alt="请我喝杯咖啡"></picture></a>

### 💛 感谢这些人的咖啡

*还没有人。这面墙上的第一个名字可能就是你。*

## 📜 许可证

Idea Designer 是自由软件，采用 [GNU Affero 通用公共许可证第 3 版或更高版本](../../LICENSE)。© 2026 Dionis Kolaj.

用大白话说（这并不是许可证本身）：拿它做什么都行，研究它、修改它、分享它。如果你把修改过的版本传给别人，或者把它作为服务提供给其他人，你的版本必须以同一许可证开源。 **你用它做出来的东西归你所有**：一次运行写出的简报、卡片、设计和交接文档不受这个许可证约束。

[`NOTICE`](../../NOTICE) 里有详细说明，其中包括允许将本应用与 Anthropic 的 Claude Agent SDK 和 Claude Code 结合使用的许可，而这两者仍受 Anthropic 自己的条款约束。Claude 和 Claude Code 是 Anthropic 的商标；Codex 是 OpenAI 的商标；OpenCode 是其作者的商标。Idea Designer 与它们中的任何一方都没有关联，也未获得它们的认可。

*本翻译由 AI 完成；如果哪里读起来不对，请开一个 issue。*
