<p align="center">
  <img src="docs/images/logo.svg" width="72" alt="EasyRead">
</p>
<h1 align="center">EasyRead Plus</h1>
<p align="center"><b>把英文论文，读成舒服的中文。</b><br>
导入 PDF，后台逐页翻译；公式、表格照原文排好，随时对照原文，边读边划线、记笔记、提问。<br>
本地运行，论文和笔记只存在你自己的电脑上。</p>

> **关于本仓库**：EasyRead Plus 是 [EasyRead](https://github.com/Edwardxlai/easyread)（作者 [@Edwardxlai](https://github.com/Edwardxlai)，MIT 协议）的非官方增强版，基于原项目 v1.0.0 修改，新增论文脉络（段落主旨、章节脉络、核心论点、图表关系）、随文看图、原文阅读模式等。核心设计归功于原作者，来源、改动和第三方许可见 [NOTICE.md](NOTICE.md)。本仓库与原作者无关，问题请在本仓库反馈。

<p align="center"><a href="https://edwardxlai.github.io/easyread/demo/"><b>▶ 在线试读一篇（原项目演示）</b></a> · <a href="https://edwardxlai.github.io/easyread/">原项目主页</a> · <a href="https://github.com/xiuyangFeng/easyread-plus">本仓库</a></p>

<p align="center">
  <a href="https://github.com/Edwardxlai/easyread"><img src="https://img.shields.io/badge/基于-EasyRead%20v1.0.0-2f6070" alt="基于 EasyRead v1.0.0"></a>
  <a href="https://github.com/xiuyangFeng/easyread-plus/actions/workflows/test.yml"><img src="https://github.com/xiuyangFeng/easyread-plus/actions/workflows/test.yml/badge.svg" alt="测试"></a>
  <img src="https://img.shields.io/badge/Windows%20%7C%20macOS%20%7C%20Linux-本地运行-2f6070" alt="平台">
  <img src="https://img.shields.io/badge/license-MIT-lightgrey" alt="MIT">
</p>

<p align="center"><img src="docs/images/pages.jpg" width="860" alt="译文和原页对照"></p>

## 它和“把 PDF 丢给翻译软件”有什么不一样

- **像读一本排好版的中文书。** 宋体正文、舒服的行宽和行距，公式用 KaTeX 按原文重排，表格是三线表，参考文献保留原文。
- **随时核对原文。** 一键切“对照”，每段下面附英文；顶栏“原文”打开原文面板，可以看 PDF 原页（跟着阅读位置翻页，框出当前段落），也可以看排好版的英文原文（高亮当前段，点英文段落中文跳过去）。喜欢读英文的话，顶栏切到“原文”：正文整篇换成英文，右边照样开脉络和看图。
- **理清论文脉络。** 右上角“脉络”：让设置里的模型按章节读一遍译文，给每段写一句主旨，标出它是“问题、方法、结果……”、和上一段是递进还是转折。宽屏时主旨排在正文左边的留白里；面板里是全文故事线、每节一行的全景条、按章节排开的段落卡片，以及 3–6 个核心论点和支撑它们的段落、图、表（证据单薄的会标出来），点哪条跳回原文。按 `S` 进入“只看主旨”，两分钟扫完整篇的论证骨架。面板的“图表”页是结果链（段落 → 图 → 表的证据顺序，带缩略图）和图表关系弧线图（对照、递进、推广……）。主旨可以双击改，能导出成 Markdown。
- **边读边看图。** 读到提到“图 7”“图 8”的段落，右侧上半部分自动放出这些图（两张时按长宽比自动并排或上下叠，三张以上一张大图加一排小图，可“聚焦”其中一张），下半部分是这段前后的脉络、这些图和别的图表 / 结果之间的关系、它们所在的结果链，点哪个就在上面换图或跳回原文，中间分隔条可拖；正文里点“图 N”也在右侧打开，不用跳走。顶栏“看图”或按 `F` 手动开关，面板里可以关掉“自动”。
- **顺着引用读下去。** 作者-年份制引用（Smith et al., 2020）和 [7] 一样能悬停、点击；参考文献每条能看“正文里在哪几处引用了它”，已经在文献库里的直接打开，不在的一键导入或去 Google Scholar 搜。文献库认得出论文之间的引用关系：谁引用了库里的谁。
- **缩写和图表不用翻来翻去。** 原文里定义过的缩写（WSS、CFD……）悬停就看到全称和中文译法；按 `I` 一屏摊开全部图和表，点哪张回哪里。
- **翻译和解释分开。** 正文只放忠实的译文；AI 的解释、回答放在页边，一眼就能分清哪句是论文说的。
- **边读边问 AI。** 右侧“问 AI”面板实时对话，回答逐字流出来；可以一次引用好几段（选中文字拖进输入框就行）。问“我标红的那些公式有什么联系”，它会按颜色找出你的划线。可以开多个对话，模型单独选：Claude、GPT（Codex）、DeepSeek、通义、本机 Ollama……好的回答一键放到页边。
- **边读边批注。** 选中文字四色荧光笔或下划线、写笔记、提问；问题一键让 AI 回答，笔记可以让 AI 点评。所有笔记按原文顺序汇总，可以勾选导出成 Markdown（放进 Obsidian、Notion）。
- **译文可以改。** 双击一段直接改；术语表里改一个译法，全文替换。
- **不只是 arXiv。** 拖进任何 PDF；或者填 arXiv 编号、DOI、论文标题、论文网页（OpenReview、ACL、NeurIPS、bioRxiv、PMC、期刊页面），自动找到公开的 PDF 并补全作者、年份、出处。
- **文献库。** 侧栏像聊天软件：论文和分类都能置顶；自己建分类（右键改名、删除，把论文拖进去），内置分类可以隐藏；最近阅读、搜索、未读 / 在读 / 已读、星标、阅读进度、复制引用（GB/T 7714、APA、BibTeX）、**导出重排中文 PDF**（可选纯中文、中英双语对照、附带笔记与 AI 批注）或单文件离线 HTML 发给别人。点开论文默认在新标签页，可以同时读好几篇；列表头可切回当前页。快捷键可以自定义。
- **笔记跨论文汇总。** 文献库侧栏“全部笔记”把所有论文的划线、笔记、问题放在一处，可筛选、搜索、随机回顾、导出 Markdown；“阅读统计”看每天读了多久、连续几天、读完几篇。多选几篇论文可以批量改状态和分类、导出 BibTeX，或者生成一张**文献对比表**（研究问题、核心论点、我的笔记），写综述时直接贴进去。
- **不会丢东西。** 每次修改先存在浏览器，本地服务确认写进文件才删；翻译方后来改了你改过的段落，只提示，不覆盖。

<p align="center"><img src="docs/images/chat.jpg" width="860" alt="边读边问 AI"></p>

<p align="center"><img src="docs/images/library.jpg" width="860" alt="文献库"></p>

## 翻译用什么模型：你来选

| 引擎 | 要什么 | 说明 |
|---|---|---|
| **Claude Code**（推荐） | 装好并登录 [Claude Code](https://docs.claude.com/en/docs/claude-code/setup) | 不用 Key，用你订阅的额度；会自己看原页图核对公式，译文最好 |
| **Codex CLI** | 装好并登录 [Codex](https://github.com/openai/codex) | 不用 Key，用 ChatGPT 账号 |
| **免费模型**：Ollama / LM Studio | 本机装 [Ollama](https://ollama.com) 或 [LM Studio](https://lmstudio.ai) | 完全离线、免费，推荐 qwen3:8b / 14b |
| **免费模型**：智谱 GLM-4.5-Flash / 硅基流动 / 魔搭 / Groq / Cerebras / GitHub Models / Gemini / OpenRouter | API Key（免费注册） | 开源模型（Qwen3、GLM、Llama、DeepSeek）免费调用或有免费额度 |
| **付费 API**：DeepSeek / 通义千问 / Kimi / OpenAI / Anthropic | API Key | 一篇 20 页论文通常几毛钱到几块钱 |

不想让它导入后马上翻译，在设置里关掉“导入后自动开始翻译”就行，之后可以让对话里的 agent 来译。

设置里会自动检测本机装了什么，点“试译一句”马上知道能不能用。某一页翻译失败（限流、网络、额度）会自动重试，还不行就先跳过、接着译后面的页，最后一键“重试失败的页”。

<p align="center"><img src="docs/images/settings.jpg" width="640" alt="设置"></p>

## 安装

需要 [Python 3.10+](https://www.python.org/downloads/)。

`git clone https://github.com/xiuyangFeng/easyread-plus.git`（或者在本仓库页面点 Code → Download ZIP 解压）。

**Windows**：双击 `start.cmd`。第一次会自动装好环境（一分钟左右），之后双击直接打开。

**macOS / Linux**：在解压出来的目录里运行

```bash
./start.sh
```

每次推送都会在 Windows、macOS、Linux 上自动装一遍、跑测试、启动一次（见上面的“测试”徽章）。

**或者用 pip**（数据放在 `~/EasyRead`）：

```bash
pip install git+https://github.com/xiuyangFeng/easyread-plus
easyread
```

浏览器会打开 `http://127.0.0.1:8765`。服务只监听本机。

## 怎么用

1. 右上角“设置”选翻译引擎。
2. 把 PDF 拖进窗口；或者粘贴 arXiv 编号、arXiv / OpenReview 链接、PDF 直链（在文献库页面直接 `Ctrl+V` 也行）。长论文可以选“只译正文”或“前几页”。
3. 翻译在后台一页页进行，已译的部分马上能读，没译到的页先显示原页。
4. 读的时候点一下段落出现操作条；选中文字可以划线、写笔记、提问。按 `?` 看全部快捷键。

## 和 AI agent 一起读

EasyRead 自带命令行，Claude Code / Codex 这类 agent 可以在对话里直接读你的笔记和问题、把回答写到对应段落旁边，也可以亲自翻译或重译某几页。技能说明在 [`skill/paper-reading/SKILL.md`](skill/paper-reading/SKILL.md)，把这个目录放进 `~/.claude/skills/` 或 `~/.codex/skills/` 即可。

```bash
easyread list                          # 列出文献库
easyread import 论文.pdf                # 或 arXiv 编号 / 链接
easyread status ID                     # 进度、我改过的译文、笔记、待回答的问题
easyread discuss ID --from 回答.json    # 把讨论写到页边
easyread export ID                     # 导出单文件离线 HTML
easyread export ID --pdf               # 导出重排中文 PDF（可加 --bi 双语对照、--notes 含批注）
```

完整命令见 `easyread --help`，数据格式见 [docs/data-format.md](docs/data-format.md)。

## 常见问题

**翻译到一半失败了？** 文献库里点这篇，右侧“翻译”一栏会写原因和失败的页，点“重试”。“翻译记录”里有每一批的详细情况；设置底部“运行日志”能看到服务本身的日志。

**多并发翻译会冲突吗？** 底层 PDF 渲染与原页切图已内置线程安全互斥锁与句柄释放，多并发与视觉识图模式下均可稳定运行。

**用 Claude Code 要挂梯子吗？** 和你平时在终端里用 `claude` 一样：平时要，这里也要。不想折腾就选“免费模型”里的智谱、硅基流动或本机 Ollama，国内直连。

**Claude Code 额度用完了？** 等额度恢复后点“重试”，或者在设置里临时换成 API / Ollama，已经译好的页不会重译。

**数据存在哪？** 全在本机。从源码运行时在项目目录的 `library/`；pip 安装后在 `~/EasyRead/library/`。每篇论文一个文件夹，里面是原 PDF、原页图和几个 JSON（译文、你的笔记、AI 讨论、对话记录），设置和界面偏好在 `config.json`、`prefs.json`。可以直接备份或同步。为什么不用数据库见 [docs/data-format.md](docs/data-format.md#为什么用-json-文件而不是数据库)。

**能导出成中文 PDF 或离线网页发给别人吗？**
- **导出中文 PDF**：在文献库右键论文（或右侧详情面板、阅读页右上角 `Aa` 面板 / 左侧“说明”抽屉 / 笔记面板“导出”）点“导出中文 PDF”，可选“纯中文译文”或“中英双语对照”，并可勾选是否附带划线、笔记与 AI 批注；会自动从原页裁出高清插图，排版为包含宋体正文、矢量 KaTeX 公式和三线表的 A4 PDF。命令行也可直接用 `easyread export ID --pdf [--bi] [--notes] [-o 路径.pdf]`。
- **导出离线 HTML**：文献库里右键 → “导出离线 HTML”，得到一个单文件网页，公式和原页图都在里面。想放到网站上（比如 GitHub Pages），用 `easyread demo ID --out 目录`，图片会另存成文件、按需加载，还会带上问 AI 的对话记录。

## 开发

没有前端构建：`easyread/web/` 下是纯 HTML/CSS/JS，改完刷新即可。后端只用 Python 标准库加 PDF 处理库。

```bash
python -m unittest discover tests         # 翻译调度等单元测试
node tests/e2e.cjs library/<论文ID>       # 浏览器端到端测试（需要 Playwright 和一篇已译好的论文）
```

设计取舍见 [docs/design.md](docs/design.md)，版本变化见 [CHANGELOG.md](CHANGELOG.md)。

## 许可与致谢

MIT，见 [LICENSE](LICENSE)。本项目基于 Edward（[@Edwardxlai](https://github.com/Edwardxlai)）的 [EasyRead](https://github.com/Edwardxlai/easyread)（MIT，版权人 LiangXiLin）修改，原作者的版权声明保留在 LICENSE 里；来源、主要改动和第三方组件许可见 [NOTICE.md](NOTICE.md)。公式渲染用 [KaTeX](https://katex.org)（MIT）。

在线演示用的论文是 Rafailov 等人的 *Direct Preference Optimization: Your Language Model is Secretly a Reward Model*（[arXiv:2305.18290](https://arxiv.org/abs/2305.18290)，CC BY 4.0），中文译文由 EasyRead 调用 Claude 生成，演示里的划线和笔记是示例。
