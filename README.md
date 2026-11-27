# EasyRead Plus

让你更舒服地读论文。导入 PDF，第一段译好就能开始读。遇到难句，展开原文或对照 PDF，在段落旁划线、记笔记、问 AI。也可以直接读英文原文。

> **关于本仓库**：EasyRead Plus 是 [EasyRead](https://github.com/Edwardxlai/easyread)（作者 [@Edwardxlai](https://github.com/Edwardxlai)，MIT 协议）的非官方增强版，基于原项目 v1.5.0 修改，加上了论文脉络、随文看图、缩写释义、全部笔记、阅读统计、文献对比表等（见下文）。核心设计归功于原作者，来源、改动和第三方许可见 [NOTICE.md](NOTICE.md)。本仓库与原作者无关，问题请在[本仓库](https://github.com/xiuyangFeng/easyread-plus/issues)反馈。

[下载](https://github.com/xiuyangFeng/easyread-plus/releases/latest) · [原项目在线试读](https://edwardxlai.github.io/easyread/demo/) · [原项目主页](https://edwardxlai.github.io/easyread/) · [English](README.en.md)

![译文与 PDF 原页对照](docs/images/pages.jpg)

## 安装

从上方下载 Windows 安装程序（`.exe`）、Apple 芯片 Mac 安装包（`.dmg`）或 Linux 应用（`.AppImage`）。首次打开遇到系统提示时，见[分平台安装说明](docs/guide.md#安装)。

<a id="run-from-source"></a>

也可以用 Python 3.10+ 从源码启动。Windows 双击 `start.cmd`，macOS 或 Linux 运行 `./start.sh`。

## 读第一篇论文

1. 把 PDF 拖进文献库，输入 arXiv 编号，或粘贴博客链接。选择目标语言，也可以直接读原文。
2. 要翻译或提问时，在设置中选择已登录的受支持 CLI，或配置模型 API。文献库存放在本机，翻译和提问会把相关内容交给所选模型处理。
3. 在侧栏并排看 PDF、写笔记。想找以前读过的内容，在文献库点「全库问 AI」，从回答中的引文回到原段落。

## EasyRead Plus 多了什么

- **论文脉络**：顶栏「脉络」（`G`）让设置里的模型按章节读一遍译文，给每段写一句主旨，标出角色（问题、方法、结果……）和与上一段的承接。宽屏时主旨排在正文左边，`S` 进入「只看主旨」快速扫论证骨架；侧栏里是全文故事线、章节全景、核心论点与证据、图表关系和结果链，点哪条回到原文。主旨可以双击改，能导出 Markdown；设置里可选翻译完自动生成。
- **随文看图**：读到提到「图 N」的段落，侧栏「随文看图」（`F`）放出这些图，下面是本段前后的脉络和图表之间的关系。
- **读得更顺**：原文定义过的缩写悬停看全称；表格一键复制成 Excel / Markdown / CSV，公式复制 LaTeX；朗读（`V`）和自动滚动（`W`）；整篇导出 Markdown，或按阅读页重排导出译文 PDF（可双语对照、带批注）。
- **文献库**：侧栏「全部笔记」汇总所有论文的划线、笔记、问题，可筛选、随机回顾、导出；「阅读统计」看每天读了多久、连续几天、读完几篇；搜索框同时搜全部论文的正文；批量操作里的「对比表」把几篇论文的故事线、核心论点和我的笔记并排；设置里可以下载全库备份。

用法见[使用指南](docs/guide.md#easyread-plus-新增功能)。

[完整使用指南](docs/guide.md) · [贡献指南](CONTRIBUTING.md) · [版本记录](CHANGELOG.md) · [贡献者](docs/guide.md#贡献者) · [MIT 许可及演示论文署名](docs/guide.md#许可)
