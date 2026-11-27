# NOTICE · 来源与致谢

## 本项目的来源

**EasyRead Plus** 是 [EasyRead](https://github.com/Edwardxlai/easyread) 的**非官方**衍生版本。

- 原项目：EasyRead，作者 Edward（GitHub [@Edwardxlai](https://github.com/Edwardxlai)），版权人 LiangXiLin，以 [MIT 协议](https://github.com/Edwardxlai/easyread/blob/main/LICENSE) 发布；原项目的贡献者见[使用指南](docs/guide.md#贡献者)。
- 本仓库基于原项目 **v1.5.0**（[`3a75f60`](https://github.com/Edwardxlai/easyread/commit/3a75f6086f60450c0fbf8521660ad79f6bb1bec9)，2026-11-25）修改，提交历史接在原项目的提交之后，可以逐条看到改了什么。更早基于 v1.0.0 的版本保留在 `fork/v1.0-final` 分支。
- 翻译流程、阅读器、文献库、桌面版、数据格式等核心设计都来自原作者和原项目的贡献者，在此致谢。本仓库新增和改动的部分见下文和 [CHANGELOG.md](CHANGELOG.md) 最上面的“EasyRead Plus”一节。
- 本版本由 xiuyangFeng 维护，与原作者无关；出现的问题请在本仓库反馈，不要打扰原项目。版本检查和桌面版自动更新指向本仓库的 Release，原项目之后的新版本需要合并进来才会有。
- “EasyRead”这个名字归原作者，本仓库用“EasyRead Plus”以示区分。

## 本仓库的主要改动（相对 EasyRead v1.5.0）

- **论文脉络**：模型按章节给每段写一句主旨，标出角色（问题 / 方法 / 结果……）和与上一段的承接；全文故事线、章节全景、核心论点与证据、图表关系与结果链；正文旁显示主旨、“只看主旨”；可以改、可以导出。
- **随文看图**：侧栏标签，读到“图 N”时显示这些图，下面是本段脉络和图表关系。
- **导出译文 PDF**：按阅读页重排成 A4，用本机 Chrome / Edge 打印，可带批注和双语对照。
- **阅读**：缩写释义、表格与公式复制、朗读与自动滚动、整篇导出 Markdown、阅读时长记录。
- **文献库**：全部笔记、阅读统计、库内全文搜索、文献对比表、全库备份、按阅读进度 / 时长排序。
- **修复**：写请求被拒（令牌过期）时没读请求体，残留的字节会被当成同一连接上的下一个请求。

## 第三方组件

| 组件 | 用途 | 许可 |
|---|---|---|
| [KaTeX](https://katex.org)（`easyread/web/vendor/katex/`） | 渲染公式 | MIT，见 `easyread/web/vendor/katex/LICENSE` 和下文 |
| markdown-it、Tiptap、Markmap、React 等（`easyread/web/vendor/markdown-it.js`、`note-libraries.js`） | Markdown、论文笔记编辑器、思维导图 | 各自的开源许可，全文见 `easyread/web/vendor/note-libraries.LICENSE.txt` |
| [Electron](https://www.electronjs.org)、electron-builder、PyInstaller | 桌面版打包（构建时下载，不随本仓库分发） | 各自的开源许可 |
| [pypdfium2](https://github.com/pypdfium2-team/pypdfium2)、[pdfplumber](https://github.com/jsvine/pdfplumber)、[Pillow](https://python-pillow.org)、[pypdf](https://github.com/py-pdf/pypdf)、[Beautiful Soup](https://www.crummy.com/software/BeautifulSoup/)、truststore、certifi | PDF 渲染与解析、网页导入、证书（安装时从 PyPI 下载，不随本仓库分发） | 各自的开源许可 |

在线演示（`docs/demo/`）用的论文是 Rafailov 等人的 *Direct Preference Optimization: Your Language Model is Secretly a Reward Model*（[arXiv:2305.18290](https://arxiv.org/abs/2305.18290)），以 [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) 发布；中文译文由模型生成，属于对原文的改编，演示里的划线和笔记是示例。该演示来自原项目。

### KaTeX 许可

```
The MIT License (MIT)

Copyright (c) 2013-2020 Khan Academy and other contributors

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN
THE SOFTWARE.
```
