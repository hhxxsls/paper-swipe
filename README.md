# PaperSwipe

**Swipe through research papers like short videos.** 像刷短视频一样刷论文。

One paper per screen. A one-line takeaway, a headline, the main figure, then six sentences: background, question, methods, data, results, discussion. Ten seconds to decide if it is worth your evening.

**Try it:** https://hhxxsls.github.io/paper-swipe/ (open on your phone, then "Add to Home Screen")

<p align="center">
  <img src="docs/1-interests.png" width="250" alt="Pick your fields or describe your topic">
  <img src="docs/2-card.png" width="250" alt="A paper card with headline, figure and six sentences">
  <img src="docs/3-bilingual.png" width="250" alt="A bilingual English and Chinese card">
</p>

## Four gestures 四个手势

| Gesture | What happens |
| --- | --- |
| Swipe up / down 上下滑 | Next or previous paper 下一篇、上一篇 |
| Swipe right 右滑 | Open the original paper 打开原文 |
| Swipe left 左滑 | Ask AI about this paper 就这篇论文问 AI |
| Double tap 双击 | Like 喜欢 |

Like, save, "not interested", opening a paper, asking about it, and how long you stay on a card all tune what comes next.

<p align="center">
  <img src="docs/4-chat.png" width="250" alt="Ask AI about a paper">
  <img src="docs/5-library.png" width="250" alt="Saved and liked papers">
  <img src="docs/6-settings.png" width="250" alt="Settings with your own AI key">
</p>

## Where the papers come from 论文从哪来

Every paper is real. The AI never recalls papers from memory.

1. **Plan.** Your AI key turns your interests into search queries.
2. **Retrieve.** Queries run against open scholarly databases: OpenAlex, with Europe PMC and Crossref as fallback. Each paper arrives with its real citation count, venue and date.
3. **Score.** Interest match 35%, quality 35% (citations compared within the same year), freshness 20%, exploration 10%.
4. **Rerank.** The AI reads titles and abstracts and drops off-topic or low-quality work.
5. **Write.** The AI writes the card from that paper's abstract only.
6. **Check.** A second pass checks every claim on the card against the abstract.

The feed mixes recent high-impact papers, brand-new papers, a few classics, and the occasional paper from a neighboring field.

## Bring your own key 使用自己的 Key

PaperSwipe has no server. You paste your own key in Settings and pay your provider directly.

- Claude (Anthropic), OpenAI, Gemini, or any OpenAI-compatible service such as DeepSeek
- Your key, likes, saves and history stay in your browser
- Interface in English or 中文; cards in English, 中文, or both

No key yet? The app opens with five demo papers so you can try the gestures first.

## Good to know 已知限制

- Main figures show only for open-access papers. Others get a generated cover.
- For paywalled papers the AI sees only the abstract, so summaries and chat answers are limited to it.
- Summaries are AI-generated. The paper is the authority.
- Data does not sync between devices.

## Files

`index.html`, `styles.css`, `app.js` are the app. `demo.js` holds the demo cards. `sw.js`, `manifest.webmanifest` and `icon.svg` make it installable.
