# PaperSwipe

Swipe through research papers like short videos. 像刷短视频一样刷论文。

Live site: https://hhxxsls.github.io/paper-swipe/

## How it works

1. You pick fields or describe your topic.
2. Your own AI key (Claude, OpenAI, Gemini, or any OpenAI-compatible service) turns that into search queries.
3. Papers are retrieved from open scholarly databases (OpenAlex, with Europe PMC and Crossref as fallback), so every paper is real and carries real citation counts.
4. A scoring step (interest match 35%, quality 35%, freshness 20%, exploration 10%) and an AI rerank pick the best ones.
5. The AI writes each card from the paper's abstract only, then checks it against the abstract.

Likes, saves, opening a paper, and how long you stay on a card adjust what comes next.

## Privacy

There is no server. Your key, likes, saves and history stay in your browser. The key is sent only to the AI provider you choose.

## Files

- `index.html`, `styles.css`, `app.js`: the app
- `demo.js`: demo cards shown before a key is added
- `sw.js`, `manifest.webmanifest`, `icon.svg`: install to home screen and offline shell
