'use strict';
/* PaperSwipe: static, no backend. Papers come from open scholarly databases;
   the reader's own AI key plans searches, reranks, and writes the cards. */

// ---------- storage ----------
const store = {
  get(k, d) { try { const v = localStorage.getItem('ps.' + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem('ps.' + k, JSON.stringify(v)); } catch (e) { /* storage full or blocked */ } },
  clear() { try { Object.keys(localStorage).filter(k => k.startsWith('ps.')).forEach(k => localStorage.removeItem(k)); } catch (e) {} }
};

const PROVIDERS = {
  anthropic: { name: 'Claude (Anthropic)', model: 'claude-haiku-5-5' },
  openai: { name: 'OpenAI', model: 'gpt-5-mini', base: 'https://api.openai.com/v1' },
  gemini: { name: 'Gemini (Google)', model: 'gemini-2.5-flash' },
  compat: { name: 'OpenAI-compatible (DeepSeek, etc.)', model: '', base: '' }
};
const FIELDS = [
  ['Ecology', '生态学'], ['Remote sensing', '遥感'], ['Climate science', '气候科学'], ['Earth system science', '地球系统科学'],
  ['Hydrology', '水文学'], ['Soil science', '土壤学'], ['Machine learning', '机器学习'], ['Neuroscience', '神经科学'],
  ['Genomics', '基因组学'], ['Molecular biology', '分子生物学'], ['Public health', '公共卫生'], ['Materials science', '材料科学'],
  ['Chemistry', '化学'], ['Physics', '物理学'], ['Astronomy', '天文学'], ['Robotics', '机器人'],
  ['Economics', '经济学'], ['Psychology', '心理学']
];

const settings = Object.assign({ provider: 'anthropic', key: '', model: '', baseUrl: '', ui: 'en', card: 'en', oaKey: '', preprints: true, verify: true, reader: true }, store.get('settings', {}));
let interests = store.get('interests', null);            // { tags: [], text: '' }
let profile = store.get('profile', {});                  // term -> weight, learned from feedback
let venuePenalty = store.get('venuePenalty', {});
let seen = store.get('seen', []);
let liked = store.get('liked', {});
let saved = store.get('saved', {});
let cardCache = store.get('cards', {});
const saveSettings = () => store.set('settings', settings);

// ---------- i18n ----------
const T = {
  en: {
    'nav.feed': 'Papers', 'nav.library': 'Library', 'nav.settings': 'Settings',
    'int.title': 'What do you want to read about?', 'int.lede': 'Pick fields, describe your topic, or both. You can change this any time.',
    'int.free': 'Your topic, in your own words', 'int.freePh': 'e.g. soil hydrogen uptake, urban green infrastructure',
    'int.go': 'Show me papers', 'int.need': 'Pick at least one field or type a topic.',
    'lib.title': 'Library', 'lib.saved': 'Saved', 'lib.liked': 'Liked', 'lib.empty': 'Nothing here yet. Save or like a paper and it shows up here.',
    'lib.remove': 'Remove', 'lib.export': 'Export as BibTeX',
    'set.title': 'Settings', 'set.ai': 'AI key', 'set.aiHint': 'Your key stays in this browser and is sent only to the provider you choose. Set a spending limit on it with your provider.',
    'set.provider': 'Provider', 'set.key': 'API key', 'set.keyPh': 'Paste your key', 'set.model': 'Model', 'set.base': 'API base URL',
    'set.test': 'Test key', 'set.testing': 'Testing…', 'set.ok': 'Key works.', 'set.fail': 'Did not work: ',
    'set.lang': 'Language', 'set.ui': 'Interface', 'set.card': 'Cards',
    'set.papers': 'Papers', 'set.preprints': 'Include preprints (newest work, not peer reviewed)',
    'set.verify': 'Double-check each card against the abstract (uses about twice the tokens)',
    'set.oaKey': 'OpenAlex key (optional)', 'set.oaHint': 'Free at openalex.org. Without it the daily search allowance is small and PaperSwipe falls back to Europe PMC and Crossref.',
    'set.editInt': 'Change my interests', 'set.data': 'Your data', 'set.dataHint': 'Likes, saves and reading history live only in this browser.',
    'set.reset': 'Erase everything on this device', 'set.resetConfirm': 'Tap again to erase',
    'feed.demo': 'These are demo papers. ', 'feed.demoLink': 'Add your AI key', 'feed.demoEnd': ' to get papers in your field.',
    'feed.plan': 'Planning searches for your interests…', 'feed.search': 'Searching scholarly databases…', 'feed.rank': 'Picking the best papers…',
    'feed.none': 'No papers found for these interests. Try broader terms.', 'feed.err': 'Something went wrong: ', 'feed.retry': 'Try again', 'feed.settings': 'Open settings',
    'feed.more': 'Finding more papers…', 'feed.end': 'You have seen everything for now. Change your interests or come back later.',
    'card.writing': 'Writing the summary…', 'card.failed': 'Could not summarize this paper: ', 'card.retry': 'Retry',
    'card.read': 'Read paper', 'card.like': 'Like', 'card.save': 'Save', 'card.hide': 'Not interested', 'card.swipe': 'Open paper', 'card.swipeChat': 'Ask AI',
    'card.ai': 'AI-generated summary. The paper is the authority.', 'card.cites': 'citations', 'card.preprint': 'Preprint', 'card.oa': 'Open access', 'card.demo': 'Demo',
    'card.figure': 'Figure from the paper', 'card.all': 'any field', 'card.chat': 'Ask AI about this paper',
    'tips.text': 'Swipe up for the next paper. Swipe right to open it, left to ask AI. Double-tap to like.', 'tips.ok': 'Got it',
    'chat.ph': 'Ask about this paper…', 'chat.send': 'Send', 'chat.back': 'Back to the card', 'chat.thinking': 'Thinking…',
    'chat.needKey': 'Add your AI key in Settings to ask questions about a paper.', 'chat.err': 'Could not get an answer: ',
    'chat.full': 'Answering from the full text', 'chat.abs': 'Only the abstract was found. Add the PDF to ask about details.', 'chat.loading': 'Looking for the full text…',
    'chat.pdf': 'Add PDF', 'chat.pdfSwap': 'Use another PDF', 'chat.pdfReading': 'Reading the PDF…', 'chat.pdfFail': 'Could not read this PDF: ', 'chat.pdfEmpty': 'no text found (it may be a scanned copy)',
    'src.epmc': 'Europe PMC', 'src.oa': 'open-access copy', 'src.pdf': 'your PDF',
    'set.reader': 'For AI chat, fetch open-access full text through the Jina Reader service (the paper\'s link is sent to r.jina.ai)',
    'chat.q1': 'Explain the method in simple terms', 'chat.q2': 'What are the main limitations?', 'chat.q3': 'What data did they use, and from where?',
    'row.background': 'Background', 'row.question': 'Question', 'row.methods': 'Methods', 'row.data': 'Data', 'row.results': 'Results', 'row.discussion': 'Discussion'
  },
  zh: {
    'nav.feed': '刷论文', 'nav.library': '收藏', 'nav.settings': '设置',
    'int.title': '你想看哪个方向的论文？', 'int.lede': '可以点选领域，也可以自己描述，两者都填也行。之后随时能改。',
    'int.free': '用自己的话描述研究方向', 'int.freePh': '例如：soil hydrogen uptake、城市绿色基础设施',
    'int.go': '开始刷论文', 'int.need': '请至少选一个领域或输入一个方向。',
    'lib.title': '收藏', 'lib.saved': '收藏', 'lib.liked': '喜欢', 'lib.empty': '这里还没有内容。收藏或喜欢一篇论文后会出现在这里。',
    'lib.remove': '移除', 'lib.export': '导出为 BibTeX',
    'set.title': '设置', 'set.ai': 'AI Key', 'set.aiHint': 'Key 只保存在这个浏览器里，只会发给你选择的服务商。建议在服务商那里给它设置消费上限。',
    'set.provider': '服务商', 'set.key': 'API Key', 'set.keyPh': '粘贴你的 Key', 'set.model': '模型', 'set.base': 'API 地址',
    'set.test': '测试 Key', 'set.testing': '测试中…', 'set.ok': 'Key 可用。', 'set.fail': '不可用：',
    'set.lang': '语言', 'set.ui': '界面语言', 'set.card': '卡片语言',
    'set.papers': '论文', 'set.preprints': '包含预印本（最新，但未经同行评审）',
    'set.verify': '每张卡片对照摘要再核对一遍（token 消耗约翻倍）',
    'set.oaKey': 'OpenAlex Key（可选）', 'set.oaHint': '在 openalex.org 免费申请。不填时每天可检索的量很小，会自动改用 Europe PMC 和 Crossref。',
    'set.editInt': '修改我的兴趣', 'set.data': '你的数据', 'set.dataHint': '喜欢、收藏和浏览记录只保存在这个浏览器里。',
    'set.reset': '清除本机所有数据', 'set.resetConfirm': '再点一次确认清除',
    'feed.demo': '现在看到的是示例论文。', 'feed.demoLink': '填入你的 AI Key', 'feed.demoEnd': '后即可刷到自己领域的论文。',
    'feed.plan': '正在根据你的兴趣规划检索…', 'feed.search': '正在检索学术数据库…', 'feed.rank': '正在挑选最好的论文…',
    'feed.none': '没有找到相关论文，试试更宽泛的关键词。', 'feed.err': '出错了：', 'feed.retry': '重试', 'feed.settings': '打开设置',
    'feed.more': '正在找更多论文…', 'feed.end': '暂时都看完了。可以修改兴趣，或者过段时间再来。',
    'card.writing': '正在生成总结…', 'card.failed': '这篇论文总结失败：', 'card.retry': '重试',
    'card.read': '阅读原文', 'card.like': '喜欢', 'card.save': '收藏', 'card.hide': '不感兴趣', 'card.swipe': '打开原文', 'card.swipeChat': '问 AI',
    'card.ai': 'AI 生成，以原文为准。', 'card.cites': '次引用', 'card.preprint': '预印本', 'card.oa': '开放获取', 'card.demo': '示例',
    'card.figure': '论文原图', 'card.all': '全部领域', 'card.chat': '就这篇论文问 AI',
    'tips.text': '上滑看下一篇，右滑打开原文，左滑问 AI，双击喜欢。', 'tips.ok': '知道了',
    'chat.ph': '问问这篇论文的细节…', 'chat.send': '发送', 'chat.back': '返回卡片', 'chat.thinking': '思考中…',
    'chat.needKey': '请先在设置里填入 AI Key，才能就论文提问。', 'chat.err': '没能得到回答：',
    'chat.full': '正在依据全文回答', 'chat.abs': '只找到摘要。添加 PDF 后可以问细节。', 'chat.loading': '正在查找全文…',
    'chat.pdf': '添加 PDF', 'chat.pdfSwap': '换一个 PDF', 'chat.pdfReading': '正在读取 PDF…', 'chat.pdfFail': '无法读取这个 PDF：', 'chat.pdfEmpty': '没有提取到文字（可能是扫描版）',
    'src.epmc': 'Europe PMC', 'src.oa': '开放获取版本', 'src.pdf': '你添加的 PDF',
    'set.reader': 'AI 对话时，通过 Jina Reader 服务获取开放获取全文（会把论文链接发送给 r.jina.ai）',
    'chat.q1': '用简单的话解释一下方法', 'chat.q2': '这项研究的主要局限是什么？', 'chat.q3': '用了哪些数据，来自哪里？',
    'row.background': '背景', 'row.question': '问题', 'row.methods': '方法', 'row.data': '数据', 'row.results': '结果', 'row.discussion': '讨论'
  }
};
const t = k => (T[settings.ui] || T.en)[k] || T.en[k] || k;
function applyI18n() {
  document.documentElement.lang = settings.ui === 'zh' ? 'zh-CN' : 'en';
  document.querySelectorAll('[data-i18n]').forEach(el => { el.textContent = t(el.dataset.i18n); });
  document.querySelectorAll('[data-i18n-ph]').forEach(el => { el.placeholder = t(el.dataset.i18nPh); });
}

// ---------- helpers ----------
const $ = (s, r = document) => r.querySelector(s);
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const stripTags = s => String(s || '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
const safeUrl = u => (/^https?:\/\//i.test(u || '') ? u : '#');
const daysAgo = n => new Date(Date.now() - n * 864e5).toISOString().slice(0, 10);
const hash = s => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; };
const STOP = new Set('the and for with from that this are was were has have had not but its into than their which can may using use used between among over under more most also these those such our new via based study studies results result data analysis effect effects during across within both they been being will how what when where while per two one three high low large small'.split(' '));
const tokens = s => [...new Set(String(s || '').toLowerCase().match(/[a-z][a-z0-9-]{2,}/g) || [])].filter(w => !STOP.has(w));

async function fetchJSON(url, opts) {
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), 30000);
  try {
    const r = await fetch(url, Object.assign({ signal: ctl.signal }, opts));
    const text = await r.text();
    let body = null;
    try { body = JSON.parse(text); } catch (e) { /* not JSON */ }
    if (!r.ok) {
      const msg = (body && (body.error && (body.error.message || body.error) || body.message)) || text.slice(0, 200) || r.statusText;
      const err = new Error(r.status + ' ' + (typeof msg === 'string' ? msg : JSON.stringify(msg)));
      err.status = r.status;
      throw err;
    }
    return body;
  } finally { clearTimeout(timer); }
}

// ---------- AI providers ----------
function currentModel() { return settings.model || PROVIDERS[settings.provider].model; }
async function callAI(system, user, plain) {
  const msgs = Array.isArray(user) ? user : [{ role: 'user', content: user }];
  const key = settings.key.trim();
  const model = currentModel();
  if (!key) throw new Error('No API key');
  if (!model) throw new Error('No model name set');
  if (settings.provider === 'anthropic') {
    const r = await fetchJSON('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-api-key': key, 'anthropic-version': '2023-06-01', 'anthropic-dangerous-direct-browser-access': 'true' },
      body: JSON.stringify({ model, max_tokens: 2000, system, messages: msgs })
    });
    return (r.content || []).filter(b => b.type === 'text').map(b => b.text).join('');
  }
  if (settings.provider === 'gemini') {
    const r = await fetchJSON('https://generativelanguage.googleapis.com/v1beta/models/' + encodeURIComponent(model) + ':generateContent', {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-goog-api-key': key },
      body: JSON.stringify(Object.assign({ systemInstruction: { parts: [{ text: system }] }, contents: msgs.map(m => ({ role: m.role === 'assistant' ? 'model' : 'user', parts: [{ text: m.content }] })) }, plain ? {} : { generationConfig: { responseMimeType: 'application/json' } }))
    });
    const c = r.candidates && r.candidates[0];
    return c && c.content && c.content.parts ? c.content.parts.map(p => p.text || '').join('') : '';
  }
  const base = (settings.provider === 'openai' ? PROVIDERS.openai.base : settings.baseUrl.trim()).replace(/\/+$/, '');
  if (!base) throw new Error('No API base URL set');
  const r = await fetchJSON(base + '/chat/completions', {
    method: 'POST',
    headers: { 'content-type': 'application/json', authorization: 'Bearer ' + key },
    body: JSON.stringify({ model, messages: [{ role: 'system', content: system }].concat(msgs) })
  });
  return r.choices && r.choices[0] && r.choices[0].message ? r.choices[0].message.content || '' : '';
}
function parseJSON(text) {
  const s = String(text || '').replace(/```(?:json)?/gi, '');
  const a = s.indexOf('{'), b = s.lastIndexOf('}');
  if (a < 0 || b <= a) throw new Error('AI did not return JSON');
  const body = s.slice(a, b + 1);
  try { return JSON.parse(body); }
  catch (e) { return JSON.parse(body.replace(/,\s*([}\]])/g, '$1').replace(/[\u201c\u201d]/g, '"')); }
}
async function askJSON(system, user) {
  try { return parseJSON(await callAI(system, user)); }
  catch (e) { if (e.status) throw e; return parseJSON(await callAI(system, user + '\n\nReturn one valid JSON object and nothing else.')); }
}

// ---------- step 1: plan searches ----------
function interestText() { return [...(interests.tags || []), interests.text || ''].filter(Boolean).join('; '); }
async function planQueries() {
  const keyStr = interestText();
  const cached = store.get('plan', null);
  if (cached && cached.for === keyStr) return cached;
  let plan;
  try {
    const j = await askJSON(
      'You help researchers search the scholarly literature. Reply with JSON only.',
      'A reader describes their research interests (any language): "' + keyStr + '".\n' +
      'Write 4 English literature-search queries, 2 to 4 words each, that together cover the core topic, a common synonym, and important sub-directions. No boolean operators, no punctuation.\n' +
      'Also give up to 12 lowercase single-word English keywords typical of papers the reader wants.\n' +
      'JSON: {"queries":["..."],"terms":["..."]}'
    );
    plan = { for: keyStr, queries: (j.queries || []).map(String).filter(Boolean).slice(0, 5), terms: (j.terms || []).map(s => String(s).toLowerCase()).slice(0, 12) };
  } catch (e) {
    if (e.status) throw e;
    plan = { for: keyStr, queries: [], terms: [] };
  }
  if (!plan.queries.length) plan.queries = [...(interests.tags || []), interests.text].filter(Boolean).slice(0, 4);
  if (!plan.terms.length) plan.terms = tokens(plan.queries.join(' '));
  store.set('plan', plan);
  return plan;
}

// ---------- step 2: retrieve from open databases ----------
const cleanQ = q => String(q).replace(/[,:|"()]/g, ' ').replace(/\s+/g, ' ').trim();
let openAlexDown = false;

function invertAbstract(idx) {
  if (!idx) return '';
  const out = [];
  for (const w in idx) for (const pos of idx[w]) out[pos] = w;
  return out.join(' ');
}
async function openAlex(q, bucket, page) {
  const f = ['title_and_abstract.search:' + cleanQ(q), 'has_abstract:true', 'is_retracted:false',
    'type:' + (settings.preprints ? 'article|review|preprint' : 'article|review')];
  let sort = 'cited_by_count:desc', per = 20;
  if (bucket === 'top') f.push('from_publication_date:' + daysAgo(730));
  if (bucket === 'new') { f.push('from_publication_date:' + daysAgo(120), 'to_publication_date:' + daysAgo(0)); sort = 'publication_date:desc'; per = 15; }
  if (bucket === 'classic') { f.push('to_publication_date:' + daysAgo(731)); per = 6; }
  const select = 'id,doi,display_name,publication_date,cited_by_count,cited_by_percentile_year,primary_location,open_access,authorships,abstract_inverted_index,type';
  const base = 'https://api.openalex.org/works?filter=' + encodeURIComponent(f.join(',')) + '&sort=' + sort + '&per_page=' + per + '&page=' + page +
    (settings.oaKey.trim() ? '&api_key=' + encodeURIComponent(settings.oaKey.trim()) : '');
  let j;
  try { j = await fetchJSON(base + '&select=' + select); }
  catch (e) { if (e.status === 400) j = await fetchJSON(base); else throw e; }
  return (j.results || []).map(w => {
    const loc = w.primary_location || {};
    const pct = w.cited_by_percentile_year && typeof w.cited_by_percentile_year.min === 'number' ? w.cited_by_percentile_year.min / 100 : null;
    const doi = w.doi ? String(w.doi).replace(/^https?:\/\/doi\.org\//i, '') : '';
    const au = (w.authorships || []).map(a => a.author && a.author.display_name).filter(Boolean);
    return { id: doi ? doi.toLowerCase() : w.id, doi, title: stripTags(w.display_name), abstract: invertAbstract(w.abstract_inverted_index),
      date: w.publication_date || '', venue: (loc.source && loc.source.display_name) || '', authors: au.slice(0, 1), many: au.length > 1,
      cites: w.cited_by_count || 0, pct, oa: !!(w.open_access && w.open_access.is_oa), oaUrl: (w.open_access && w.open_access.oa_url) || '', url: doi ? 'https://doi.org/' + doi : (loc.landing_page_url || w.id),
      type: w.type || 'article', bucket, src: 'OpenAlex' };
  });
}
async function europePMC(q, bucket, page) {
  let query = '(' + cleanQ(q) + ') AND HAS_ABSTRACT:Y';
  if (!settings.preprints) query += ' NOT SRC:PPR';
  let sort = 'CITED desc';
  if (bucket === 'top') query += ' AND FIRST_PDATE:[' + daysAgo(730) + ' TO ' + daysAgo(0) + ']';
  if (bucket === 'new') { query += ' AND FIRST_PDATE:[' + daysAgo(120) + ' TO ' + daysAgo(0) + ']'; sort = 'P_PDATE_D desc'; }
  if (bucket === 'classic') query += ' AND FIRST_PDATE:[1950-01-01 TO ' + daysAgo(731) + ']';
  const j = await fetchJSON('https://www.ebi.ac.uk/europepmc/webservices/rest/search?query=' + encodeURIComponent(query) +
    '&format=json&resultType=core&pageSize=' + (bucket === 'classic' ? 6 : 18) + '&sort=' + encodeURIComponent(sort) + (page > 1 ? '&page=' + page : ''));
  return ((j.resultList && j.resultList.result) || []).map(r => {
    const au = String(r.authorString || '').replace(/\.$/, '').split(', ').filter(Boolean);
    const doi = r.doi || '';
    return { id: doi ? doi.toLowerCase() : r.source + ':' + r.id, doi, title: stripTags(r.title).replace(/\.$/, ''), abstract: stripTags(r.abstractText),
      date: r.firstPublicationDate || (r.pubYear ? r.pubYear + '-01-01' : ''), venue: (r.journalInfo && r.journalInfo.journal && r.journalInfo.journal.title) || (r.bookOrReportDetails && r.bookOrReportDetails.publisher) || '',
      authors: au.slice(0, 1), many: au.length > 1, cites: r.citedByCount || 0, pct: null, oa: r.isOpenAccess === 'Y', pmcid: r.pmcid || '',
      url: doi ? 'https://doi.org/' + doi : 'https://europepmc.org/article/' + r.source + '/' + r.id, type: r.source === 'PPR' ? 'preprint' : 'article', bucket, src: 'Europe PMC' };
  });
}
async function crossref(q, bucket, page) {
  const f = ['has-abstract:true', 'type:journal-article'];
  if (bucket === 'top') f.push('from-pub-date:' + daysAgo(730));
  if (bucket === 'new') f.push('from-pub-date:' + daysAgo(120));
  if (bucket === 'classic') f.push('until-pub-date:' + daysAgo(731));
  const rows = bucket === 'classic' ? 6 : 18;
  const j = await fetchJSON('https://api.crossref.org/works?query=' + encodeURIComponent(cleanQ(q)) + '&filter=' + f.join(',') + '&rows=' + rows + '&offset=' + (page - 1) * rows +
    (bucket === 'new' ? '' : '&sort=is-referenced-by-count&order=desc') + '&select=DOI,title,abstract,author,container-title,issued,is-referenced-by-count');
  return ((j.message && j.message.items) || []).map(r => {
    const dp = (r.issued && r.issued['date-parts'] && r.issued['date-parts'][0]) || [];
    const date = dp[0] ? [dp[0], String(dp[1] || 1).padStart(2, '0'), String(dp[2] || 1).padStart(2, '0')].join('-') : '';
    const au = (r.author || []).map(a => [a.given, a.family].filter(Boolean).join(' ')).filter(Boolean);
    return { id: String(r.DOI).toLowerCase(), doi: r.DOI, title: stripTags((r.title || [])[0]), abstract: stripTags(r.abstract).replace(/^abstract\s*/i, ''), date,
      venue: (r['container-title'] || [])[0] || '', authors: au.slice(0, 1), many: au.length > 1, cites: r['is-referenced-by-count'] || 0, pct: null, oa: false,
      url: 'https://doi.org/' + r.DOI, type: 'article', bucket, src: 'Crossref' };
  });
}
async function retrieve(queries, topPage, newPage) {
  const jobs = [];
  const add = (fn, q, b) => jobs.push(fn(q, b, b === 'new' ? newPage : topPage).catch(e => { if (fn === openAlex) openAlexDown = true; return []; }));
  const plan = (fn) => { queries.forEach((q, i) => { add(fn, q, 'top'); add(fn, q, 'new'); if (i === 0) add(fn, q, 'classic'); }); };
  let found = [];
  if (!openAlexDown) { plan(openAlex); found = (await Promise.all(jobs)).flat(); }
  if (found.length < 12) {
    jobs.length = 0; plan(europePMC); plan(crossref);
    found = found.concat((await Promise.all(jobs)).flat());
  }
  const byId = new Map();
  for (const p of found) {
    if (!p.title || p.abstract.length < 200) continue;
    if (/^(correction|erratum|corrigendum|retraction|editorial|author correction|publisher correction)\b/i.test(p.title)) continue;
    const k = p.id || p.title.toLowerCase();
    const old = byId.get(k);
    if (!old || (p.pct != null && old.pct == null)) byId.set(k, old ? Object.assign(p, { bucket: old.bucket }) : p);
  }
  return [...byId.values()];
}

// ---------- step 3: score ----------
function scorePaper(p, seed) {
  const ageDays = p.date ? Math.max(1, (Date.now() - Date.parse(p.date)) / 864e5) : 900;
  const w = term => (profile[term] || 0) + (seed.has(term) ? 1 : 0);
  let raw = 0;
  for (const tk of tokens(p.title)) raw += 2 * w(tk);
  for (const tk of tokens(p.abstract)) raw += w(tk);
  const match = Math.max(0, Math.min(1, 1 - Math.exp(-raw / 6)));
  let quality;
  if (p.pct != null) quality = p.pct;
  else if (ageDays < 180 && p.cites < 3) quality = 0.5;                       // too new to judge by citations
  else quality = Math.min(1, Math.log10(1 + p.cites / Math.max(ageDays / 365, 0.5)) / Math.log10(51));
  if (ageDays < 180 && quality < 0.5) quality = 0.5;
  const fresh = Math.exp(-ageDays / 540);
  const penalty = Math.min(0.3, (venuePenalty[p.venue] || 0) * 0.1);
  p.score = 0.35 * match + 0.35 * quality + 0.2 * fresh + 0.1 * Math.random() - penalty;
  return p;
}

// ---------- step 4: AI rerank ----------
async function rerank(cands) {
  const top = cands.slice().sort((a, b) => b.score - a.score).slice(0, 36);
  if (top.length < 4) return top;
  try {
    const lines = top.map((p, i) => '[' + i + '] ' + p.title + ' | ' + (p.venue || 'unknown venue') + ' | ' + p.date.slice(0, 4) + ' | ' + p.cites + ' citations | ' + p.abstract.slice(0, 260));
    const j = await askJSON(
      'You are a senior researcher screening papers for a colleague. Reply with JSON only.',
      'Reader interests: "' + interestText() + '".\nRate every paper 0-10. Combine (a) relevance to the interests and (b) research quality: rigor, credible venue, substantive contribution. ' +
      'Give 0-3 to off-topic papers, paper-mill or predatory-venue work, and abstracts with no real findings. For very recent papers with few citations, judge by venue and substance.\n' +
      'JSON: {"r":[[index,score],...]} covering all ' + top.length + ' papers.\n\n' + lines.join('\n')
    );
    const s = new Map((j.r || []).map(x => [Number(x[0]), Number(x[1])]));
    top.forEach((p, i) => { const ai = s.has(i) ? s.get(i) : 5; p.ai = ai; p.score = 0.5 * p.score + 0.5 * ai / 10; });
    return top.filter(p => p.ai >= 4);
  } catch (e) { if (e.status) throw e; return top; }
}
function mixBuckets(list) {
  const b = { top: [], new: [], classic: [] };
  list.sort((x, y) => y.score - x.score).forEach(p => (b[p.bucket] || b.top).push(p));
  const pattern = ['top', 'new', 'top', 'top', 'new', 'classic', 'top', 'new', 'top', 'any'];
  const out = [];
  let guard = 0;
  while ((b.top.length || b.new.length || b.classic.length) && guard++ < 500) {
    for (const slot of pattern) {
      let src = b[slot];
      if (!src || !src.length) src = [b.top, b.new, b.classic].filter(a => a.length).sort((x, y) => y.length - x.length)[0];
      if (!src) break;
      out.push(slot === 'any' ? src.splice(Math.floor(Math.random() * src.length), 1)[0] : src.shift());
    }
  }
  return out;
}

// ---------- step 5 and 6: write and verify cards ----------
const ROWS = ['background', 'question', 'methods', 'data', 'results', 'discussion'];
const CARD_KEYS = ['tldr', 'hook', ...ROWS];
// Cards are requested as tagged lines, not JSON: quotes inside a sentence (common in Chinese
// and in paper titles) break JSON, while <tag>text</tag> survives them.
const BI = () => settings.card === 'bi';
const cardTags = () => (BI() ? CARD_KEYS.flatMap(k => [k + '_en', k + '_zh']) : CARD_KEYS);
function langRule() {
  if (settings.card === 'zh') return 'Write every line in Simplified Chinese. Keep key technical terms in English in parentheses after the Chinese term. If the abstract does not state something, write exactly: 摘要未提及';
  if (BI()) return 'Tags ending in _en hold an English sentence. Tags ending in _zh hold a Simplified Chinese explanation of the same sentence that keeps key technical terms in English. If the abstract does not state something, write "Not stated in abstract" in the _en tag and "摘要未提及" in the _zh tag.';
  return 'Write every line in English. If the abstract does not state something, write exactly: Not stated in abstract';
}
const CARD_SYSTEM = 'You write swipe-card summaries of research papers for busy researchers. Use ONLY the title and abstract provided. Never add numbers, claims, methods or datasets that are not in the abstract. Reply with the requested tagged lines only: no JSON, no Markdown, no commentary.';
function formatSpec() {
  return 'Output format, one line per tag, in this order, and nothing else:\n' + cardTags().map(k => '<' + k + '>...</' + k + '>').join('\n');
}
function cardPrompt(p) {
  return 'Paper title: ' + p.title + '\nVenue: ' + (p.venue || 'unknown') + '\nAbstract: ' + p.abstract.slice(0, 4000) + '\n\n' +
    'Write these parts:\n' +
    '- tldr: one sentence, at most 25 words, saying who found what.\n' +
    '- hook: a catchy headline of at most 14 words that makes a researcher want to read on. It must stay accurate: no claim beyond the abstract, no exaggeration.\n' +
    '- background, question, methods, data, results, discussion: one sentence each, at most 30 words. "data" = the datasets, samples or study sites. "results" = the main finding with its key number if the abstract gives one. "discussion" = the implication or limitation the authors state.\n' +
    langRule() + '\n\n' + formatSpec();
}
function parseTagged(text) {
  const src = String(text || '');
  const grab = tag => {
    let m = new RegExp('<' + tag + '>([\\s\\S]*?)</' + tag + '>', 'i').exec(src);
    if (!m) m = new RegExp('<' + tag + '>([^<]*)', 'i').exec(src);          // closing tag forgotten
    return m ? m[1].replace(/\s+/g, ' ').trim() : '';
  };
  const card = {};
  for (const k of CARD_KEYS) card[k] = BI() ? { en: grab(k + '_en'), zh: grab(k + '_zh') } : grab(k);
  return card;
}
function toTagged(card) {
  return CARD_KEYS.map(k => (BI() ? '<' + k + '_en>' + (card[k].en || '') + '</' + k + '_en>\n<' + k + '_zh>' + (card[k].zh || '') + '</' + k + '_zh>' : '<' + k + '>' + card[k] + '</' + k + '>')).join('\n');
}
function validCard(c) {
  const ok = v => (typeof v === 'string' && v.trim()) || (v && typeof v === 'object' && (v.en || v.zh));
  return c && CARD_KEYS.every(k => ok(c[k]));
}
async function writeCard(p) {
  const k = p.id + '|' + settings.card;
  if (cardCache[k]) return cardCache[k];
  let card = parseTagged(await callAI(CARD_SYSTEM, cardPrompt(p), true));
  if (!validCard(card)) card = parseTagged(await callAI(CARD_SYSTEM, cardPrompt(p) + '\n\nEvery tag must be present and filled.', true));
  if (!validCard(card)) throw new Error('The AI returned an incomplete summary');
  if (settings.verify) {
    try {
      const fixed = parseTagged(await callAI(CARD_SYSTEM,
        'Abstract: ' + p.abstract.slice(0, 4000) + '\n\nDraft card:\n' + toTagged(card) + '\n\n' +
        'Check every line against the abstract. Fix any number, claim, method or dataset the abstract does not support, and tone down a hook that overstates the finding. Keep the same tags and language. Return the corrected card (unchanged if everything is supported).\n\n' + formatSpec(), true));
      if (validCard(fixed)) card = fixed;
    } catch (e) { /* keep the draft */ }
  }
  cardCache[k] = card;
  const keys = Object.keys(cardCache);
  if (keys.length > 150) keys.slice(0, keys.length - 150).forEach(x => delete cardCache[x]);
  store.set('cards', cardCache);
  return card;
}

// Main figure. An <img> needs a predictable public URL, so this works for open-access papers only:
// (a) publishers whose figure URLs follow from the DOI, (b) full text held by Europe PMC.
const PLOS = { pone: 'plosone', pbio: 'plosbiology', pcbi: 'ploscompbiol', pgen: 'plosgenetics', pmed: 'plosmedicine', ppat: 'plospathogens', pntd: 'plosntds', pclm: 'climate', pwat: 'water' };
function doiOf(p) { return p.doi || ((/^https?:\/\/doi\.org\/(.+)$/i.exec(p.url || '') || [])[1] || ''); }
function patternFigures(p) {
  const doi = doiOf(p), out = [];
  let m = /^10\.5194\/([a-z]+)-(\d+)-(\d+)-(\d{4})$/i.exec(doi);            // Copernicus journals (all open access)
  if (m) {
    const j = m[1].toLowerCase(), stem = 'https://' + j + '.copernicus.org/articles/' + m[2] + '/' + m[3] + '/' + m[4] + '/' + j + '-' + m[2] + '-' + m[3] + '-' + m[4];
    out.push(stem + '-f01-web.png', stem + '-avatar-web.png');
  }
  m = /^10\.(?:1038|1007|1186)\/s(\d{5})-(\d{3})-(\d{4,5})-[0-9a-z]$/i.exec(doi);   // Springer Nature, BMC
  if (m && (p.oa || /^10\.1186\//.test(doi))) {
    const stem = 'https://media.springernature.com/lw685/springer-static/image/art%3A' + encodeURIComponent(doi) + '/MediaObjects/' + parseInt(m[1], 10) + '_' + (2000 + parseInt(m[2], 10)) + '_' + parseInt(m[3], 10) + '_Fig1_HTML';
    out.push(stem + '.png', stem + '.jpg');
  }
  m = /^10\.1371\/journal\.([a-z]+)\.\d+$/i.exec(doi);                       // PLOS (all open access)
  if (m && PLOS[m[1].toLowerCase()]) out.push('https://journals.plos.org/' + PLOS[m[1].toLowerCase()] + '/article/figure/image?size=medium&id=' + doi + '.g001');
  return out;
}
const epmcCache = new Map();
function epmcDoc(p) {                       // parsed open-access full text from Europe PMC, or null
  if (epmcCache.has(p.id)) return epmcCache.get(p.id);
  const job = (async () => {
    try {
      let pmc = p.pmcid;
      const doi = doiOf(p);
      if (!pmc && doi) {
        const j = await fetchJSON('https://www.ebi.ac.uk/europepmc/webservices/rest/search?query=' + encodeURIComponent('DOI:"' + doi + '" AND OPEN_ACCESS:Y') + '&format=json&resultType=lite&pageSize=1');
        const r = j.resultList && j.resultList.result && j.resultList.result[0];
        pmc = r && r.pmcid;
      }
      if (!pmc) return null;
      const res = await fetch('https://www.ebi.ac.uk/europepmc/webservices/rest/' + encodeURIComponent(pmc) + '/fullTextXML');
      if (!res.ok) return null;
      const doc = new DOMParser().parseFromString(await res.text(), 'application/xml');
      return doc.querySelector('parsererror') ? null : { pmc, doc };
    } catch (e) { return null; }
  })();
  epmcCache.set(p.id, job);
  return job;
}
async function epmcFigures(p) {
  const r = await epmcDoc(p);
  const g = r && r.doc.querySelector('fig graphic');
  if (!g) return [];
  const href = g.getAttribute('xlink:href') || g.getAttributeNS('http://www.w3.org/1999/xlink', 'href');
  if (!href || /[\/\\:]/.test(href)) return [];
  const file = encodeURIComponent(href) + (/\.(jpe?g|png|gif)$/i.test(href) ? '' : '.jpg');
  return ['https://europepmc.org/articles/' + r.pmc + '/bin/' + file, 'https://www.ncbi.nlm.nih.gov/pmc/articles/' + r.pmc + '/bin/' + file];
}
// Full text for the chat, tried in order: Europe PMC XML, then an open-access copy read through
// a reader service (plain fetch of publisher pages is blocked by browsers), then the reader's own PDF.
const TEXT_LIMIT = 60000;
async function oaLocation(p) {
  if (typeof p.oaUrl === 'string') return p.oaUrl;
  const doi = doiOf(p);
  if (!doi) return '';
  try {
    const j = await fetchJSON('https://api.openalex.org/works/doi:' + encodeURIComponent(doi) + '?select=open_access' + (settings.oaKey.trim() ? '&api_key=' + encodeURIComponent(settings.oaKey.trim()) : ''));
    return (p.oaUrl = (j.open_access && j.open_access.oa_url) || '');
  } catch (e) { return ''; }
}
async function readerText(url) {
  if (!/^https?:\/\//i.test(url)) return '';
  try {
    const ctl = new AbortController();
    const timer = setTimeout(() => ctl.abort(), 45000);
    const res = await fetch('https://r.jina.ai/' + url, { signal: ctl.signal });
    clearTimeout(timer);
    if (!res.ok) return '';
    const text = (await res.text()).replace(/!\[[^\]]*\]\([^)]*\)/g, ' ').replace(/\]\([^)]*\)/g, ']').replace(/[ \t]+/g, ' ').trim();
    // must look like an article body, not a landing page, cookie wall or captcha
    const looksFull = text.length > 9000 && /\b(methods?|methodology|materials|results|discussion|conclusions?)\b/i.test(text);
    return looksFull ? text : '';
  } catch (e) { return ''; }
}
async function fullText(p) {
  const r = await epmcDoc(p);
  const body = r && r.doc.querySelector('body');
  if (body) {
    body.querySelectorAll('table-wrap, fig, ref-list, xref').forEach(n => n.remove());
    const text = body.textContent.replace(/\s+/g, ' ').trim();
    if (text.length > 3000) return { text: text.slice(0, TEXT_LIMIT), src: 'epmc' };
  }
  if (settings.reader) {
    const url = await oaLocation(p);
    const text = url ? await readerText(url) : '';
    if (text) return { text: text.slice(0, TEXT_LIMIT), src: 'oa' };
  }
  return { text: '', src: '' };
}
let pdfLib = null;
function loadPdfLib() {               // PDF.js 6.2 (Apache-2.0), shipped with the app in vendor/pdfjs
  if (!pdfLib) pdfLib = import('./vendor/pdfjs/pdf.min.mjs').then(lib => { lib.GlobalWorkerOptions.workerSrc = './vendor/pdfjs/pdf.worker.min.mjs'; return lib; })
    .catch(e => { pdfLib = null; throw new Error('could not load the PDF reader'); });
  return pdfLib;
}
async function pdfText(file) {
  const lib = await loadPdfLib();
  const pdf = await lib.getDocument({ data: await file.arrayBuffer() }).promise;
  let out = '';
  for (let n = 1; n <= pdf.numPages && out.length < TEXT_LIMIT; n++) {
    const tc = await (await pdf.getPage(n)).getTextContent();
    out += tc.items.map(i => i.str).join(' ') + '\n';
  }
  return out.replace(/[ \t]+/g, ' ').trim().slice(0, TEXT_LIMIT);
}

// ---------- feedback ----------
function learn(p, delta) {
  for (const tk of tokens(p.title)) profile[tk] = Math.max(-3, Math.min(3, (profile[tk] || 0) + delta * 0.3));
  const keys = Object.keys(profile);
  if (keys.length > 600) keys.sort((a, b) => Math.abs(profile[a]) - Math.abs(profile[b])).slice(0, keys.length - 600).forEach(k => delete profile[k]);
  store.set('profile', profile);
}
function markSeen(id) {
  if (seen.includes(id)) return;
  seen.push(id);
  if (seen.length > 3000) seen = seen.slice(-3000);
  store.set('seen', seen);
}

// ---------- views ----------
let currentView = '';
function show(view) {
  currentView = view;
  if (typeof closeChat === 'function' && chatItem) closeChat();
  ['interests', 'feed', 'library', 'settings'].forEach(v => { $('#view-' + v).hidden = v !== view; });
  $('#nav').hidden = view === 'interests' && !interests;
  document.querySelectorAll('#nav button').forEach(b => { if (b.dataset.view === view) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current'); });
  if (view === 'library') renderLibrary();
  if (view === 'settings') renderSettings();
  if (view === 'interests') renderInterests();
  if (view === 'feed') { renderChip(); if (feedDirty) startFeed(); else fitSoon(); }
}

// Interests
let pickedTags = new Set();
function renderInterests() {
  pickedTags = new Set((interests && interests.tags) || []);
  $('#interest-text').value = (interests && interests.text) || '';
  $('#int-error').hidden = true;
  $('#tags').innerHTML = FIELDS.map(([en, zh]) => '<button type="button" class="tag" data-tag="' + esc(en) + '" aria-pressed="' + pickedTags.has(en) + '">' + esc(settings.ui === 'zh' ? zh : en) + '</button>').join('');
}
$('#tags').addEventListener('click', e => {
  const b = e.target.closest('.tag'); if (!b) return;
  const on = !pickedTags.has(b.dataset.tag);
  if (on) pickedTags.add(b.dataset.tag); else pickedTags.delete(b.dataset.tag);
  b.setAttribute('aria-pressed', on);
});
$('#int-go').addEventListener('click', () => {
  const text = $('#interest-text').value.trim();
  if (!pickedTags.size && !text) { $('#int-error').textContent = t('int.need'); $('#int-error').hidden = false; return; }
  interests = { tags: [...pickedTags], text };
  store.set('interests', interests);
  feedDirty = true;
  show('feed');
});
function renderChip() {
  const parts = [...((interests && interests.tags) || []).map(en => { const f = FIELDS.find(x => x[0] === en); return f && settings.ui === 'zh' ? f[1] : en; }), (interests && interests.text) || ''].filter(Boolean);
  $('#edit-interests').textContent = (parts.join(', ') || t('card.all')) + ' ✎';
}
$('#edit-interests').addEventListener('click', () => show('interests'));

// ---------- feed ----------
let feed = [];            // { p, card, state: 'idle'|'loading'|'ready'|'error', err, fig }
let pool = [];
let newPage = 1;          // newest papers: start from page 1 every session
let lastRaw = 0;          // how many papers the last database round returned
let feedDirty = true;
let demoMode = false;
let loadingMore = false;
let exhausted = false;
let activeIndex = -1;
let activeSince = 0;
let runId = 0;
const feedEl = $('#feed');
const statusEl = $('#feed-status');

function setStatus(html) {
  statusEl.hidden = !html; feedEl.hidden = !!html;
  statusEl.innerHTML = html || '';
  if (!html) { fitSoon(); showTips(); }
}
const spinner = msg => '<div class="spinner"></div><p>' + esc(msg) + '</p>';
function failStatus(e) {
  const authy = e && (e.status === 401 || e.status === 403 || e.status === 404 || /key|model|base url/i.test(e.message || ''));
  setStatus('<p>' + esc(t('feed.err') + (e && e.message || e)) + '</p><button class="btn primary" type="button" data-act="retry-feed">' + esc(t('feed.retry')) + '</button>' +
    (authy ? '<button class="btn" type="button" data-act="go-settings">' + esc(t('feed.settings')) + '</button>' : ''));
}
statusEl.addEventListener('click', e => {
  const a = e.target.closest('[data-act]'); if (!a) return;
  if (a.dataset.act === 'retry-feed') { feedDirty = true; startFeed(); }
  if (a.dataset.act === 'go-settings') show('settings');
});

async function startFeed() {
  feedDirty = false;
  const my = ++runId;
  feed = []; pool = []; newPage = 1; exhausted = false; activeIndex = -1; openAlexDown = false;
  feedEl.innerHTML = '';
  demoMode = !settings.key.trim();
  const banner = $('#banner');
  banner.hidden = !demoMode;
  if (demoMode) {
    banner.innerHTML = esc(t('feed.demo')) + '<button type="button" id="banner-go">' + esc(t('feed.demoLink')) + '</button>' + esc(t('feed.demoEnd'));
    $('#banner-go').addEventListener('click', () => show('settings'));
    feed = window.PS_DEMO.map(d => ({ p: Object.assign({ demo: true, abstract: '' }, d.p), demoCard: d.card, state: 'ready', figs: patternFigures(d.p) }));
    setStatus('');
    feed.forEach((_, i) => appendCard(i));
    return;
  }
  try {
    setStatus(spinner(t('feed.plan')));
    const plan = await planQueries();
    if (my !== runId) return;
    setStatus(spinner(t('feed.search')));
    const got = await fillPool(plan, my);
    if (my !== runId) return;
    if (!got) { setStatus('<p>' + esc(t(seen.length ? 'feed.end' : 'feed.none')) + '</p><button class="btn" type="button" data-act="retry-feed">' + esc(t('feed.retry')) + '</button>'); return; }
    setStatus('');
    takeFromPool(10);
  } catch (e) { if (my === runId) failStatus(e); }
}
async function fillPool(plan, my) {
  // The page reached for well-cited papers is remembered, so a returning reader gets fresh ones.
  const seed = new Set(plan.terms);
  let kept = [];
  for (let round = 0; round < 3 && !kept.length; round++) {
    const skip = new Set(seen);
    const raw = await retrieve(plan.queries, plan.page || 1, newPage);
    lastRaw = raw.length;
    plan.page = lastRaw ? (plan.page || 1) + 1 : 1;       // ran out: start over next time
    newPage++;
    store.set('plan', plan);
    if (!lastRaw) break;
    const cands = raw.filter(p => !skip.has(p.id) && !feed.some(f => f.p.id === p.id) && !pool.some(q => q.id === p.id));
    if (!cands.length) continue;
    cands.forEach(p => scorePaper(p, seed));
    if (my === runId && !feed.length) setStatus(spinner(t('feed.rank')));
    kept = await rerank(cands);
  }
  pool = pool.concat(mixBuckets(kept));
  return kept.length;
}
function takeFromPool(n) {
  const start = feed.length;
  pool.splice(0, n).forEach(p => feed.push({ p, state: 'idle', figs: patternFigures(p) }));
  for (let i = start; i < feed.length; i++) appendCard(i);
  if (start === 0 && feed.length) ensureCards(0);
}
async function loadMore() {
  if (loadingMore || demoMode || exhausted) return;
  loadingMore = true;
  const my = runId;
  try {
    if (pool.length < 4) {
      const got = await fillPool(await planQueries(), my);
      if (!got && !pool.length && !lastRaw) exhausted = true;
    }
    if (my === runId) takeFromPool(8);
    if (my === runId && exhausted && !pool.length && !feedEl.querySelector('.end')) {
      const end = document.createElement('section');
      end.className = 'card end';
      end.innerHTML = '<div class="feed-status" style="height:100%"><p>' + esc(t('feed.end')) + '</p></div>';
      feedEl.appendChild(end);
    }
  } catch (e) { /* keep what we have; next scroll retries */ }
  loadingMore = false;
}

// card rendering
const ICON = {
  like: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20.5s-7.5-4.6-7.5-10.2A4.3 4.3 0 0 1 12 7.6a4.3 4.3 0 0 1 7.5 2.7c0 5.6-7.5 10.2-7.5 10.2z"/></svg>',
  save: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 3.5h10a1 1 0 0 1 1 1V21l-6-4-6 4V4.5a1 1 0 0 1 1-1z"/></svg>',
  hide: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="8.5"/><path d="M6 18 18 6"/></svg>',
  chat: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 5.5h14a1.5 1.5 0 0 1 1.5 1.5v8a1.5 1.5 0 0 1-1.5 1.5h-6.5L8 20v-3.5H5A1.5 1.5 0 0 1 3.5 15V7A1.5 1.5 0 0 1 5 5.5z"/></svg>'
};
function textOf(v) {
  if (v && typeof v === 'object') return esc(v.en || '') + (v.zh ? '<span class="zh">' + esc(v.zh) + '</span>' : '');
  return esc(v);
}
function plainOf(v) { return v && typeof v === 'object' ? (v.en || v.zh || '') : String(v || ''); }
function cardFor(item) {
  if (item.demoCard) {
    if (settings.card === 'bi') { const o = {}; CARD_KEYS.forEach(k => { o[k] = { en: item.demoCard.en[k], zh: item.demoCard.zh[k] }; }); return o; }
    return item.demoCard[settings.card] || item.demoCard.en;
  }
  return item.card;
}
function metaHTML(p) {
  const bits = [];
  if (p.venue) bits.push('<span>' + esc(p.venue) + '</span>');
  if (p.date) bits.push('<span>' + esc(p.date.slice(0, 4)) + '</span>');
  if (p.authors && p.authors[0]) bits.push('<span>' + esc(p.authors[0]) + (p.many ? ' et al.' : '') + '</span>');
  if (typeof p.cites === 'number') bits.push('<span>' + p.cites.toLocaleString() + ' ' + esc(t('card.cites')) + '</span>');
  if (p.type === 'preprint') bits.push('<span class="badge">' + esc(t('card.preprint')) + '</span>');
  if (p.oa) bits.push('<span class="badge oa">' + esc(t('card.oa')) + '</span>');
  if (p.demo) bits.push('<span class="badge">' + esc(t('card.demo')) + '</span>');
  return bits.join('');
}
function cardHTML(item) {
  const p = item.p, c = cardFor(item);
  let head, body;
  if (item.state === 'ready' && c) {
    head = '<p class="tldr">' + textOf(c.tldr) + '</p><h2 class="hook">' + textOf(c.hook) + '</h2><p class="orig">' + esc(p.title) + '</p>';
    body = '<dl class="six">' + ROWS.map(k => '<div' + (k === 'results' ? ' class="key"' : '') + '><dt>' + esc(t('row.' + k)) + '</dt><dd>' + textOf(c[k]) + '</dd></div>').join('') + '</dl>';
  } else {
    head = '<p class="tldr">' + (item.state === 'error'
      ? esc(t('card.failed') + item.err) + ' <button class="btn" type="button" data-act="retry-card">' + esc(t('card.retry')) + '</button>'
      : '<span class="shimmer">' + esc(t('card.writing')) + '</span>') + '</p><h2 class="hook">' + esc(p.title) + '</h2>';
    body = '<div class="abstract">' + esc(p.abstract) + '</div>';
  }
  const year = p.date ? p.date.slice(0, 4) : '';
  const fig = '<figure class="fig"><div class="cover"><canvas data-seed="' + esc(p.id) + '" width="420" height="170"></canvas><span>' + esc(p.venue || '') + '</span><b>' + esc(year) + '</b></div>' +
    (item.figs && item.figs.length ? '<img src="' + esc(safeUrl(item.figs[0])) + '" data-n="0" alt="' + esc(t('card.figure')) + '" referrerpolicy="no-referrer">' : '') + '</figure>';
  const on = (map) => (map[p.id] ? 'true' : 'false');
  return '<div class="open-hint" aria-hidden="true">' + esc(t('card.swipe')) + ' →</div><div class="open-hint chat-hint" aria-hidden="true">← ' + esc(t('card.swipeChat')) + '</div><article class="card-inner">' +
    '<div class="card-scroll"><header class="card-head">' + head + '</header>' + fig + body + '</div>' +
    '<div class="meta">' + metaHTML(p) + (item.state === 'ready' && c ? '<span class="ai-note">' + esc(t('card.ai')) + '</span>' : '') + '</div>' +
    '<div class="actions">' +
    '<button class="act like" type="button" data-act="like" aria-pressed="' + on(liked) + '" aria-label="' + esc(t('card.like')) + '" title="' + esc(t('card.like')) + '">' + ICON.like + '</button>' +
    '<button class="act save" type="button" data-act="save" aria-pressed="' + on(saved) + '" aria-label="' + esc(t('card.save')) + '" title="' + esc(t('card.save')) + '">' + ICON.save + '</button>' +
    '<button class="act" type="button" data-act="hide" aria-label="' + esc(t('card.hide')) + '" title="' + esc(t('card.hide')) + '">' + ICON.hide + '</button>' +
    '<button class="act" type="button" data-act="chat" aria-label="' + esc(t('card.chat')) + '" title="' + esc(t('card.chat')) + '">' + ICON.chat + '</button>' +
    '<a class="read" data-act="read" href="' + esc(safeUrl(p.url)) + '" target="_blank" rel="noopener">' + esc(t('card.read')) + ' →</a>' +
    '</div></article>';
}
function paintCover(root) {
  root.querySelectorAll('canvas[data-seed]').forEach(cv => {
    const h = hash(cv.dataset.seed), ctx = cv.getContext('2d');
    if (!ctx) return;
    const hue = 205 + (h % 60), W = cv.width, H = cv.height;
    const g = ctx.createLinearGradient(0, 0, W, H);
    g.addColorStop(0, 'hsl(' + hue + ' 62% 38%)'); g.addColorStop(1, 'hsl(' + (hue + 28) + ' 55% 26%)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = 'rgba(255,255,255,.28)'; ctx.lineWidth = 1.5;
    let seed = h;
    const rnd = () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296; };
    for (let line = 0; line < 3; line++) {
      ctx.beginPath();
      let y = H * (0.3 + 0.2 * line);
      for (let x = 0; x <= W; x += 14) { y += (rnd() - 0.5) * 16; y = Math.max(12, Math.min(H - 30, y)); if (x === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y); }
      ctx.stroke();
    }
  });
}
// Fit each card to the screen: start from a scale based on the card's size, then shrink text
// and the figure step by step until the six rows no longer overflow.
function fitCard(el) {
  const inner = el.querySelector('.card-inner'), six = el.querySelector('.six'), sc = el.querySelector('.card-scroll');
  if (!inner || !el.clientHeight) return;
  const h = el.clientHeight, w = el.clientWidth;
  let s = Math.max(0.86, Math.min(1.3, Math.min(h / 640, w / 372)));
  let fig = Math.max(64, Math.min(150, h * 0.17));
  const apply = () => { inner.style.setProperty('--s', s.toFixed(3)); inner.style.setProperty('--fig', Math.round(fig / s) + 'px'); };
  inner.classList.remove('no-fig');
  apply();
  if (!six) return;
  const over = () => sc.scrollHeight > sc.clientHeight + 1;
  const real = !!el.querySelector('.fig img.ok');           // a real figure is never dropped
  sc.classList.remove('scrolls');
  let guard = 0;
  while (over() && guard++ < 30) {
    if (fig > (real ? 110 : 72)) fig -= 12;                   // 1. smaller figure (never removed)
    else if (s > 0.9) s -= 0.03;                              // 2. slightly smaller text
    else { sc.classList.add('scrolls'); break; }              // 3. the card scrolls for the rest
    apply();
  }
}
function fitAll() { feedEl.querySelectorAll('.card').forEach(fitCard); }
let fitTimer = 0;
const fitSoon = () => { clearTimeout(fitTimer); fitTimer = setTimeout(fitAll, 80); };
window.addEventListener('resize', fitSoon);
window.addEventListener('orientationchange', fitSoon);
if (document.fonts && document.fonts.ready) document.fonts.ready.then(fitSoon);

function appendCard(i) {
  const el = document.createElement('section');
  el.className = 'card'; el.dataset.i = i;
  el.innerHTML = cardHTML(feed[i]);
  feedEl.appendChild(el);
  paintCover(el); wireImage(el); fitCard(el);
  observer.observe(el);
}
function refreshCard(i) {
  const el = feedEl.querySelector('.card[data-i="' + i + '"]');
  if (!el) return;
  el.innerHTML = cardHTML(feed[i]);
  paintCover(el); wireImage(el); fitCard(el);
}
function wireImage(el) {
  const img = el.querySelector('.fig img');
  if (!img) return;
  const item = feed[Number(el.dataset.i)];
  const ok = () => { if (img.naturalWidth > 40) { img.classList.add('ok'); fitCard(el); } else bad(); };
  const bad = () => {
    const n = Number(img.dataset.n) + 1;
    if (item && item.figs && n < item.figs.length) { img.dataset.n = n; img.src = safeUrl(item.figs[n]); }
    else { if (item) item.figs = []; img.remove(); fitCard(el); }
  };
  img.addEventListener('load', ok);
  img.addEventListener('error', bad);
  if (img.complete && img.naturalWidth) ok();
}
async function ensureCard(i) {
  const item = feed[i];
  if (!item || item.state !== 'idle') return;
  item.state = 'loading';
  const my = runId;
  epmcFigures(item.p).then(more => {
    if (!more.length || my !== runId) return;
    const had = item.figs && item.figs.length;
    item.figs = (item.figs || []).concat(more);
    if (!had) refreshCard(i);
  });
  try { item.card = await writeCard(item.p); item.state = 'ready'; }
  catch (e) { item.state = 'error'; item.err = e.message || String(e); }
  if (my === runId) refreshCard(i);
}
function ensureCards(i) { for (let k = i; k <= i + 3; k++) ensureCard(k); }

const observer = new IntersectionObserver(entries => {
  entries.forEach(en => { if (en.isIntersecting && en.intersectionRatio > 0.6) setActive(Number(en.target.dataset.i)); });
}, { root: feedEl, threshold: [0.6] });
function setActive(i) {
  if (i === activeIndex) return;
  const prev = feed[activeIndex];
  if (prev && !prev.p.demo && !prev.judged) {
    const secs = (Date.now() - activeSince) / 1000;
    if (secs < 3) learn(prev.p, -0.2); else if (secs > 15) learn(prev.p, 0.3);
  }
  activeIndex = i; activeSince = Date.now();
  const item = feed[i];
  if (item && !item.p.demo) markSeen(item.p.id);
  ensureCards(i);
  if (i >= feed.length - 3) loadMore();
}

function snapshot(item) {
  const c = cardFor(item) || {};
  const p = item.p;
  return { id: p.id, title: p.title, hook: plainOf(c.hook) || p.title, tldr: plainOf(c.tldr), venue: p.venue, date: p.date, authors: p.authors, many: p.many, doi: p.doi || '', url: p.url, at: Date.now() };
}
function toggle(map, name, item, btn, weight) {
  const id = item.p.id;
  if (map[id]) delete map[id]; else { map[id] = snapshot(item); if (!item.p.demo) learn(item.p, weight); item.judged = true; }
  store.set(name, map);
  btn.setAttribute('aria-pressed', map[id] ? 'true' : 'false');
}
function openPaper(item) {
  if (!item.p.demo) { learn(item.p, 1.5); item.judged = true; }
  const url = safeUrl(item.p.url);
  if (url === '#') return;
  const w = window.open(url, '_blank', 'noopener');
  if (!w) location.href = url;
}
feedEl.addEventListener('click', e => {
  const a = e.target.closest('[data-act]'); if (!a) return;
  const cardEl = a.closest('.card'); const i = Number(cardEl.dataset.i); const item = feed[i];
  const act = a.dataset.act;
  if (act === 'like') toggle(liked, 'liked', item, a, 1);
  if (act === 'save') toggle(saved, 'saved', item, a, 1.5);
  if (act === 'read' && !item.p.demo) { learn(item.p, 1.5); item.judged = true; }
  if (act === 'chat') openChat(item);
  if (act === 'retry-card') { item.state = 'idle'; refreshCard(i); ensureCard(i); }
  if (act === 'hide') {
    if (!item.p.demo) { learn(item.p, -2); if (item.p.venue) { venuePenalty[item.p.venue] = (venuePenalty[item.p.venue] || 0) + 1; store.set('venuePenalty', venuePenalty); } }
    item.judged = true;
    const next = cardEl.nextElementSibling;
    if (next) { next.scrollIntoView({ behavior: 'smooth' }); setTimeout(() => { observer.unobserve(cardEl); cardEl.remove(); }, 450); }
    else { cardEl.style.opacity = '.4'; loadMore(); }
  }
});
const lightbox = document.createElement('div');
lightbox.className = 'lightbox'; lightbox.hidden = true;
lightbox.innerHTML = '<img alt="">';
$('#app').appendChild(lightbox);
lightbox.addEventListener('click', () => { lightbox.hidden = true; });
feedEl.addEventListener('click', e => {
  const img = e.target.closest('.fig img.ok'); if (!img) return;
  lightbox.querySelector('img').src = img.src;
  lightbox.hidden = false;
});
function likeCard(cardEl) {
  const item = feed[Number(cardEl.dataset.i)], btn = cardEl.querySelector('[data-act="like"]');
  if (item && btn && !liked[item.p.id]) toggle(liked, 'liked', item, btn, 1);
}
feedEl.addEventListener('dblclick', e => {
  const cardEl = e.target.closest('.card'); if (!cardEl || e.target.closest('[data-act], .fig img')) return;
  likeCard(cardEl);
});
let lastTap = { el: null, t: 0 };
// pull the card to the right to open the paper
let drag = null;
feedEl.addEventListener('touchstart', e => {
  const cardEl = e.target.closest('.card'); if (!cardEl || e.touches.length !== 1) return;
  drag = { el: cardEl, inner: cardEl.querySelector('.card-inner'), plain: !e.target.closest('[data-act], .fig img'), x: e.touches[0].clientX, y: e.touches[0].clientY, dx: 0, locked: null };
}, { passive: true });
feedEl.addEventListener('touchmove', e => {
  if (!drag) return;
  const dx = e.touches[0].clientX - drag.x, dy = e.touches[0].clientY - drag.y;
  if (drag.locked == null && (Math.abs(dx) > 12 || Math.abs(dy) > 12)) drag.locked = Math.abs(dx) > Math.abs(dy) * 1.5 ? 'x' : 'y';
  if (drag.locked !== 'x') return;
  drag.dx = dx;
  drag.el.classList.toggle('to-chat', dx < 0);
  drag.inner.style.transform = 'translateX(' + Math.max(-160, Math.min(dx * 0.7, 160)) + 'px)';
}, { passive: true });
function endDrag() {
  if (!drag) return;
  const d = drag; drag = null;
  d.inner.style.transition = 'transform .2s ease';
  d.inner.style.transform = '';
  setTimeout(() => { d.inner.style.transition = ''; }, 220);
  if (d.locked == null && d.plain) {                       // a tap: two quick ones on the same card = like
    const now = Date.now();
    if (lastTap.el === d.el && now - lastTap.t < 320) { likeCard(d.el); lastTap = { el: null, t: 0 }; }
    else lastTap = { el: d.el, t: now };
  }
  if (d.locked === 'x' && d.dx > 90) openPaper(feed[Number(d.el.dataset.i)]);
  if (d.locked === 'x' && d.dx < -90) openChat(feed[Number(d.el.dataset.i)]);
}
feedEl.addEventListener('touchend', endDrag);
feedEl.addEventListener('touchcancel', () => { if (drag) { drag.dx = 0; endDrag(); } });
feedEl.addEventListener('keydown', e => {
  const cur = feedEl.querySelector('.card[data-i="' + activeIndex + '"]'); if (!cur) return;
  if (e.key === 'ArrowDown' && cur.nextElementSibling) { e.preventDefault(); cur.nextElementSibling.scrollIntoView({ behavior: 'smooth' }); }
  if (e.key === 'ArrowUp' && cur.previousElementSibling) { e.preventDefault(); cur.previousElementSibling.scrollIntoView({ behavior: 'smooth' }); }
  if (e.key === 'ArrowRight') openPaper(feed[activeIndex]);
  if (e.key === 'ArrowLeft') openChat(feed[activeIndex]);
});

// ---------- chat about one paper ----------
const chatEl = document.createElement('section');
chatEl.className = 'chat'; chatEl.hidden = true;
chatEl.innerHTML = '<header class="chat-head"><button type="button" class="act" id="chat-back"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14.5 5.5 8 12l6.5 6.5"/></svg></button><div><p class="chat-title"></p><p class="chat-note"><span id="chat-src"></span> <button type="button" id="chat-pdf" hidden></button></p></div><input type="file" id="chat-file" accept="application/pdf,.pdf" hidden></header>' +
  '<div class="chat-log" id="chat-log"></div><div class="chat-sugg" id="chat-sugg"></div>' +
  '<form class="chat-form" id="chat-form"><textarea id="chat-input" rows="1"></textarea><button class="btn primary" type="submit" id="chat-send"></button></form>';
$('#app').appendChild(chatEl);
let chatItem = null, chatBusy = false;
function closeChat() { chatEl.hidden = true; chatItem = null; }
$('#chat-back', chatEl).addEventListener('click', closeChat);
function renderChat() {
  const log = $('#chat-log', chatEl), msgs = chatItem.chat;
  log.innerHTML = msgs.map(m => '<div class="msg ' + (m.role === 'user' ? 'me' : 'ai') + (m.err ? ' err' : '') + '">' + esc(m.content).replace(/\n/g, '<br>') + '</div>').join('') +
    (chatBusy ? '<div class="msg ai"><span class="shimmer">' + esc(t('chat.thinking')) + '</span></div>' : '');
  log.scrollTop = log.scrollHeight;
  $('#chat-sugg', chatEl).hidden = msgs.length > 0 || !settings.key.trim();
}
async function openChat(item) {
  if (!item) return;
  chatItem = item;
  if (!item.chat) item.chat = [];
  if (!item.p.demo && !item.chatted) { item.chatted = true; item.judged = true; learn(item.p, 1); }
  chatEl.hidden = false;
  $('#chat-back', chatEl).setAttribute('aria-label', t('chat.back'));
  $('.chat-title', chatEl).textContent = item.p.title;
  showSource(item);
  $('#chat-input', chatEl).placeholder = t('chat.ph');
  $('#chat-send', chatEl).textContent = t('chat.send');
  $('#chat-sugg', chatEl).innerHTML = ['chat.q1', 'chat.q2', 'chat.q3'].map(k => '<button type="button" class="tag">' + esc(t(k)) + '</button>').join('');
  const hasKey = !!settings.key.trim();
  $('#chat-form', chatEl).hidden = !hasKey;
  renderChat();
  if (!hasKey) { $('#chat-log', chatEl).innerHTML = '<div class="msg ai">' + esc(t('chat.needKey')) + '</div><button class="btn" type="button" id="chat-settings">' + esc(t('feed.settings')) + '</button>'; return; }
  await loadText(item);
  if (chatItem === item) showSource(item);
}
function loadText(item) {
  if (!item.textJob) item.textJob = fullText(item.p).then(r => { if (item.textSrc !== 'pdf') { item.text = r.text; item.textSrc = r.src; } });
  return item.textJob;
}
function showSource(item, msg) {
  const src = $('#chat-src', chatEl), btn = $('#chat-pdf', chatEl);
  const ready = item.text !== undefined;
  src.textContent = msg || (!ready ? t('chat.loading') : item.text ? t('chat.full') + ' (' + t('src.' + item.textSrc) + ')' : t('chat.abs'));
  btn.hidden = !settings.key.trim() || (!ready && !msg);
  btn.textContent = t(item.text ? 'chat.pdfSwap' : 'chat.pdf');
}
$('#chat-pdf', chatEl).addEventListener('click', () => $('#chat-file', chatEl).click());
$('#chat-file', chatEl).addEventListener('change', async e => {
  const file = e.target.files && e.target.files[0], item = chatItem;
  e.target.value = '';
  if (!file || !item) return;
  showSource(item, t('chat.pdfReading'));
  try {
    const text = await pdfText(file);
    if (text.length < 500) throw new Error(t('chat.pdfEmpty'));
    item.text = text; item.textSrc = 'pdf';
    if (chatItem === item) showSource(item);
  } catch (err) { if (chatItem === item) showSource(item, t('chat.pdfFail') + (err.message || err)); }
});
async function sendChat(q) {
  const item = chatItem;
  q = String(q || '').trim();
  if (!item || !q || chatBusy) return;
  item.chat.push({ role: 'user', content: q });
  chatBusy = true; renderChat();
  try {
    await loadText(item);
    if (chatItem === item) showSource(item);
    const c = cardFor(item);
    const source = 'Title: ' + item.p.title + '\nVenue: ' + (item.p.venue || 'unknown') + ', ' + (item.p.date || '').slice(0, 4) +
      (item.p.abstract ? '\nAbstract: ' + item.p.abstract : (c ? '\nSummary: ' + CARD_KEYS.map(k => plainOf(c[k])).join(' ') : '')) +
      (item.text ? '\n\nFull text (may be truncated):\n' + item.text : '');
    const system = 'You help a researcher understand ONE paper. The paper text is below. ' +
      (item.text
        ? 'You have the full text: answer from it with specifics (numbers, sample sizes, equations, datasets, section names). If the full text really does not contain the answer, say so in one sentence. '
        : 'You only have the abstract. Answer everything the abstract supports. For details beyond it, do not refuse and do not apologize: give the relevant general background knowledge and mark it clearly as "general knowledge, not from this paper". Mention at most once in the conversation that adding the PDF with the button at the top lets you answer from the full text. ') +
      'Never present a guess as something the paper says. Reply in the language of the question. Be concise: a short paragraph or a few short lines, plain text, no Markdown.\n\n' + source;
    const answer = await callAI(system, item.chat.filter(m => !m.err).map(m => ({ role: m.role, content: m.content })), true);
    item.chat.push({ role: 'assistant', content: (answer || '').trim() || '…' });
  } catch (e) { item.chat.push({ role: 'assistant', content: t('chat.err') + (e.message || e), err: true }); }
  chatBusy = false;
  if (chatItem === item) renderChat();
}
$('#chat-form', chatEl).addEventListener('submit', e => { e.preventDefault(); const i = $('#chat-input', chatEl); const q = i.value; i.value = ''; sendChat(q); });
$('#chat-input', chatEl).addEventListener('keydown', e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); $('#chat-form', chatEl).requestSubmit(); } });
chatEl.addEventListener('click', e => {
  if (e.target.closest('#chat-settings')) { closeChat(); show('settings'); }
  const s = e.target.closest('#chat-sugg .tag'); if (s) sendChat(s.textContent);
});
let chatSwipe = null;                       // swipe right on the chat to go back to the card
chatEl.addEventListener('touchstart', e => { chatSwipe = { x: e.touches[0].clientX, y: e.touches[0].clientY }; }, { passive: true });
chatEl.addEventListener('touchend', e => {
  if (!chatSwipe) return;
  const dx = e.changedTouches[0].clientX - chatSwipe.x, dy = e.changedTouches[0].clientY - chatSwipe.y;
  chatSwipe = null;
  if (dx > 90 && Math.abs(dy) < 50) closeChat();
});

// keep the chat box above the on-screen keyboard
if (window.visualViewport) {
  const vv = window.visualViewport;
  const place = () => { chatEl.style.bottom = Math.max(0, window.innerHeight - vv.height - vv.offsetTop) + 'px'; const log = $('#chat-log', chatEl); log.scrollTop = log.scrollHeight; };
  vv.addEventListener('resize', place); vv.addEventListener('scroll', place);
}

// one-time gesture tips
const tipsEl = document.createElement('div');
tipsEl.className = 'tips'; tipsEl.hidden = true;
$('#view-feed').appendChild(tipsEl);
function showTips() {
  if (store.get('tips', false)) return;
  tipsEl.innerHTML = '<span>' + esc(t('tips.text')) + '</span><button type="button">' + esc(t('tips.ok')) + '</button>';
  tipsEl.hidden = false;
}
tipsEl.addEventListener('click', e => { if (e.target.closest('button')) { tipsEl.hidden = true; store.set('tips', true); fitSoon(); } });

// ---------- library ----------
let libTab = 'saved';
function renderLibrary() {
  const map = libTab === 'saved' ? saved : liked;
  $('#seg-saved').setAttribute('aria-selected', libTab === 'saved');
  $('#seg-liked').setAttribute('aria-selected', libTab === 'liked');
  const items = Object.values(map).sort((a, b) => b.at - a.at);
  $('#lib-export').hidden = !items.length;
  $('#lib-list').innerHTML = items.length ? items.map(s =>
    '<li><a href="' + esc(safeUrl(s.url)) + '" target="_blank" rel="noopener">' + esc(s.hook) + '</a>' +
    (s.tldr ? '<p>' + esc(s.tldr) + '</p>' : '') +
    '<p>' + esc(s.title) + '</p>' +
    '<div class="row"><span>' + esc([s.venue, (s.date || '').slice(0, 4)].filter(Boolean).join(' · ')) + '</span><button type="button" data-remove="' + esc(s.id) + '">' + esc(t('lib.remove')) + '</button></div></li>').join('')
    : '<li class="empty">' + esc(t('lib.empty')) + '</li>';
}
$('#seg-saved').addEventListener('click', () => { libTab = 'saved'; renderLibrary(); });
$('#seg-liked').addEventListener('click', () => { libTab = 'liked'; renderLibrary(); });
$('#lib-list').addEventListener('click', e => {
  const b = e.target.closest('[data-remove]'); if (!b) return;
  const map = libTab === 'saved' ? saved : liked;
  delete map[b.dataset.remove]; store.set(libTab, map); renderLibrary();
  const idx = feed.findIndex(f => f.p.id === b.dataset.remove);
  if (idx >= 0) refreshCard(idx);
});
function bibtex(items) {
  return items.map((s, n) => {
    const year = (s.date || '').slice(0, 4);
    const first = ((s.authors && s.authors[0]) || 'paper').split(/\s+/).pop().replace(/[^A-Za-z]/g, '') || 'paper';
    const f = [['title', s.title], ['author', (s.authors && s.authors[0] ? s.authors[0] + (s.many ? ' and others' : '') : '')], ['journal', s.venue], ['year', year], ['doi', s.doi], ['url', s.url]]
      .filter(x => x[1]).map(x => '  ' + x[0] + ' = {' + String(x[1]).replace(/[{}]/g, '') + '}');
    return '@article{' + first.toLowerCase() + year + (n + 1) + ',\n' + f.join(',\n') + '\n}';
  }).join('\n\n');
}
$('#lib-export').addEventListener('click', () => {
  const items = Object.values(libTab === 'saved' ? saved : liked).sort((a, b) => b.at - a.at);
  const blob = new Blob([bibtex(items)], { type: 'application/x-bibtex' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob); a.download = 'paperswipe-' + libTab + '.bib';
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
});

// ---------- settings ----------
function renderSettings() {
  const sel = $('#set-provider');
  if (!sel.options.length) sel.innerHTML = Object.keys(PROVIDERS).map(k => '<option value="' + k + '">' + esc(PROVIDERS[k].name) + '</option>').join('');
  sel.value = settings.provider;
  $('#set-key').value = settings.key;
  $('#set-model').value = settings.model;
  $('#set-model').placeholder = PROVIDERS[settings.provider].model || 'model name';
  $('#set-base').value = settings.baseUrl;
  $('#row-base').hidden = settings.provider !== 'compat';
  $('#set-ui').value = settings.ui;
  $('#set-card').value = settings.card;
  $('#set-preprints').checked = settings.preprints;
  $('#set-verify').checked = settings.verify;
  $('#set-reader').checked = settings.reader;
  $('#set-oakey').value = settings.oaKey;
  $('#set-test-out').textContent = '';
}
function bind(id, key, ev, after) {
  $(id).addEventListener(ev, e => {
    settings[key] = e.target.type === 'checkbox' ? e.target.checked : e.target.value;
    saveSettings();
    if (after) after();
  });
}
const dirty = () => { feedDirty = true; };
bind('#set-provider', 'provider', 'change', () => { settings.model = ''; saveSettings(); renderSettings(); dirty(); });
bind('#set-key', 'key', 'input', dirty);
bind('#set-model', 'model', 'input');
bind('#set-base', 'baseUrl', 'input');
bind('#set-ui', 'ui', 'change', () => { applyI18n(); renderSettings(); dirty(); });
bind('#set-card', 'card', 'change', dirty);
bind('#set-preprints', 'preprints', 'change', dirty);
bind('#set-verify', 'verify', 'change');
bind('#set-reader', 'reader', 'change');
bind('#set-oakey', 'oaKey', 'input', dirty);
$('#set-interests').addEventListener('click', () => show('interests'));
$('#set-test').addEventListener('click', async () => {
  const out = $('#set-test-out');
  out.textContent = t('set.testing');
  try { await callAI('Reply with JSON only.', 'Return {"ok":true}'); out.textContent = t('set.ok'); }
  catch (e) { out.textContent = t('set.fail') + (e.message || e); }
});
let resetArmed = false;
$('#set-reset').addEventListener('click', e => {
  if (!resetArmed) { resetArmed = true; e.target.textContent = t('set.resetConfirm'); setTimeout(() => { resetArmed = false; e.target.textContent = t('set.reset'); }, 4000); return; }
  store.clear(); location.reload();
});

// ---------- boot ----------
document.querySelectorAll('#nav button').forEach(b => b.addEventListener('click', () => show(b.dataset.view)));
applyI18n();
show(interests ? 'feed' : 'interests');
if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
