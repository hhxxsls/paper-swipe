# PaperSwipe

**Swipe through research papers like short videos.**
**像刷短视频一样刷论文。**

Open it on your phone: https://hhxxsls.github.io/paper-swipe/

PaperSwipe is a mobile-first web app for researchers. Each screen shows one paper as a card you can judge in about ten seconds: a one-sentence summary, a catchy but accurate headline, the main figure when it is openly available, and six fixed lines covering background, question, methods, data, results and discussion.

PaperSwipe 是一个给科研人员用的手机网页。每一屏是一篇论文的卡片，十秒左右就能判断值不值得细读：一句话总结、一个吸引人但不夸大的标题、主图（开放获取时显示原图），以及背景、问题、方法、数据、结果、讨论各一句。

## Gestures / 手势

| Gesture | What it does | 作用 |
| --- | --- | --- |
| Swipe up or down | Next or previous paper | 切换上一篇、下一篇 |
| Swipe right | Open the original paper | 打开论文原文 |
| Swipe left | Ask AI about this paper | 就这篇论文向 AI 提问 |
| Double tap | Like | 喜欢 |
| Tap the figure | Enlarge it | 放大主图 |

The buttons under each card do the same things: like, save, not interested, ask AI, read the paper.

## How to start / 如何开始

1. Open the link above on your phone. To use it like an app, choose "Add to Home Screen" in your browser menu.
2. Pick your fields or describe your topic in your own words (English or Chinese).
3. Open Settings and paste your own AI key. Supported: Claude, OpenAI, Gemini, and any OpenAI-compatible service such as DeepSeek. Tap "Test key" to check it.
4. Go back to Papers and start swiping. Without a key you will see five demo papers.

中文步骤：用手机打开上面的链接（可在浏览器菜单里"添加到主屏幕"）；选择领域或输入研究方向；在设置里填入自己的 AI Key 并点"测试 Key"；回到首页开始刷。没有 Key 时会显示五篇示例论文。

## Where the papers come from / 文章从哪来

The pipeline follows the idea behind [OpenScholar](https://arxiv.org/abs/2411.14199): the AI never recalls papers from memory. It searches real databases first, then selects and summarizes.

1. **Plan.** The AI turns your interests into several English search queries.
2. **Retrieve.** Queries go to open scholarly databases (OpenAlex, with Europe PMC and Crossref as fallback). Every paper is real and comes with its real citation count, venue and date.
3. **Score.** Interest match 35%, quality 35% (citations compared within the same field and year), freshness 20%, exploration 10%. Retracted papers, records without an abstract, corrections and editorials are removed.
4. **Rerank.** The AI reads titles and abstracts and drops off-topic or low-quality papers.
5. **Write.** The AI writes the card from that paper's abstract only.
6. **Check.** A second pass compares the card with the abstract and fixes anything unsupported.

The feed mixes recent high-impact papers, papers from the last few months, a few classics, and some exploration. Likes, saves, opening a paper, asking AI about it, how long you stay on a card, and "not interested" all adjust what comes next.

文章不由 AI 凭记忆给出，而是先到开放学术数据库检索真实论文，再由算法打分、AI 精排、AI 依据摘要生成卡片并自检。你的喜欢、收藏、打开原文、提问、停留时间和"不感兴趣"都会影响后面的推荐。

## Privacy and cost / 隐私与费用

- There is no server. Your AI key, likes, saves and reading history stay in your own browser.
- The key is sent only to the AI provider you choose. Set a spending limit on it with your provider.
- Each reader uses their own key and pays for their own usage. A card costs roughly 1,500 to 3,000 tokens with a small model (about double with the check step on).

PaperSwipe 没有服务器。Key、喜欢、收藏和浏览记录都只保存在你自己的浏览器里，Key 只会发给你选择的 AI 服务商。每位读者使用并承担自己 Key 的费用。

## Known limits / 已知限制

- **Figures.** Original figures appear only for open-access papers whose images can be reached (Copernicus, Springer Nature and BMC open access, PLOS, and papers with full text in Europe PMC). Other papers show a generated cover.
- **Summaries.** Cards are written from the abstract, so details missing from the abstract are marked "Not stated in abstract". Summaries are AI-generated; the paper is the authority.
- **Asking AI.** Answers use the full text when it is open access in Europe PMC, otherwise only the abstract.
- **Opening papers.** The original page opens in a new tab, because most publishers do not allow their pages to be embedded.
- **No sync.** Data does not follow you to another device.
- **Search allowance.** OpenAlex gives a small daily allowance without a key. Add a free OpenAlex key in Settings for more, or let the app fall back to Europe PMC and Crossref.

## Files / 文件

| File | Purpose |
| --- | --- |
| `index.html`, `styles.css`, `app.js` | The app |
| `demo.js` | Demo cards shown before a key is added |
| `sw.js`, `manifest.webmanifest`, `icon.svg` | Home-screen install and offline shell |

It is a static site with no build step. To run it locally, serve the folder with any static server and open `index.html`.
