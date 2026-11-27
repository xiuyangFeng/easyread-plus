# EasyRead Plus

Read papers at your own pace. Drop in a PDF and start reading as soon as the first translated passage appears. Compare a passage with the original page, highlight it, leave a note or ask a question in the margin. You can also read the English original.

> **About this repository**: EasyRead Plus is an unofficial extended version of [EasyRead](https://github.com/Edwardxlai/easyread) by [@Edwardxlai](https://github.com/Edwardxlai) (MIT License). It is based on EasyRead v1.5.0 and adds paper outlines, follow-along figures, abbreviation hints, library-wide notes, reading stats and paper comparison tables (see below). The core design is the original author's; see [NOTICE.md](NOTICE.md) for origin, changes and third-party licenses. This repository is not affiliated with the original author, so please report issues [here](https://github.com/xiuyangFeng/easyread-plus/issues).

[Download](https://github.com/xiuyangFeng/easyread-plus/releases/latest) · [Original demo](https://edwardxlai.github.io/easyread/demo/) · [Original project site](https://edwardxlai.github.io/easyread/en/) · [简体中文](README.md)

![Translated text alongside the original PDF](docs/images/en/hero.png)

## Install

Choose the Windows installer (`.exe`), Apple silicon Mac disk image (`.dmg`) or Linux AppImage from the download page. See the [installation guide](docs/guide.en.md#install) for first-launch instructions.

<a id="run-from-source"></a>

To run from source with Python 3.10+, double-click `start.cmd` on Windows or run `./start.sh` on macOS or Linux.

## Read your first paper

1. Drop in a PDF, enter an arXiv ID, or paste a blog URL. Pick a translation language or read the original.
2. For translation or questions, select a supported CLI you are signed in to, or configure a model API in Settings. Your library lives on your computer. The selected model receives the material needed for your request.
3. Open the PDF and your notes side by side. To find something you read earlier, choose **Ask the library** and follow a citation back to its passage.

## What EasyRead Plus adds

- **Paper outline**: **Outline** in the top bar (`G`) has the model in Settings read the translation section by section and write a one-line gist for each paragraph, labelled with its role (problem, method, result…) and how it follows the previous one. On wide screens the gists sit to the left of the text; `S` switches to **Gists only** to skim the argument. The side panel shows the storyline, a section overview, key claims with their evidence, figure relations and result chains; click any item to return to the text. Double-click a gist to edit it, export the outline as Markdown, or generate it automatically after translation.
- **Follow figures**: at a paragraph that mentions a figure, **Follow figures** in the side panel (`F`) shows it, with the local outline and figure relations below.
- **Smoother reading**: hover an abbreviation to see its full form; copy tables to Excel, Markdown or CSV and formulas as LaTeX; read aloud (`V`) and auto-scroll (`W`); export the whole paper as Markdown, or as a re-typeset translation PDF (optionally bilingual, with notes).
- **Library**: **All notes** gathers highlights, notes and questions from every paper with filters, random review and export; **Reading stats** shows daily reading time, streaks and finished papers; the search box also searches the full text of every paper; **Compare** in batch actions puts storylines, key claims and your notes side by side; Settings can download a backup of the whole library.

See the [user guide](docs/guide.en.md#easyread-plus-additions).

[User guide](docs/guide.en.md) · [Contributing](CONTRIBUTING.md) · [Changelog](CHANGELOG.md) · [Contributors](docs/guide.en.md#contributors) · [License and demo paper credit](docs/guide.en.md#license)
