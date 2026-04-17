// AI Daily Briefing — PWA App Logic

// ─── Storage (localStorage wrapper) ──────────────────────────────────────────

const Store = {
  get(keys) {
    const arr = Array.isArray(keys) ? keys : [keys];
    const result = {};
    for (const key of arr) {
      const raw = localStorage.getItem(`adb_${key}`);
      if (raw !== null) {
        try { result[key] = JSON.parse(raw); } catch { result[key] = raw; }
      }
    }
    return result;
  },
  set(obj) {
    for (const [k, v] of Object.entries(obj)) {
      localStorage.setItem(`adb_${k}`, JSON.stringify(v));
    }
  },
};

// ─── Constants ────────────────────────────────────────────────────────────────

const RSS_FEEDS = [
  { name: 'TechCrunch AI',  url: 'https://techcrunch.com/category/artificial-intelligence/feed/' },
  { name: 'VentureBeat AI', url: 'https://venturebeat.com/category/ai/feed/' },
  { name: 'The Verge AI',   url: 'https://www.theverge.com/rss/ai-artificial-intelligence/index.xml' },
  { name: 'Wired AI',       url: 'https://www.wired.com/feed/category/artificial-intelligence/latest/rss' },
  { name: 'Ars Technica',   url: 'https://feeds.arstechnica.com/arstechnica/index' },
  { name: 'The Next Web',   url: 'https://thenextweb.com/feed/' },
];

const REFRESH_INTERVAL_MS = 6 * 60 * 60 * 1000; // 6 hours

// corsproxy.io transparently proxies requests to bypass browser CORS restrictions
const CORS_PROXY = 'https://corsproxy.io/?';

// ─── RSS Parsing ──────────────────────────────────────────────────────────────

function extractTag(xml, tag) {
  const cdata = xml.match(new RegExp(`<${tag}[^>]*><!\\[CDATA\\[([\\s\\S]*?)\\]\\]>`, 'i'));
  if (cdata) return cdata[1].trim();
  const normal = xml.match(new RegExp(`<${tag}[^>]*>([\\s\\S]*?)<\\/${tag}>`, 'i'));
  if (normal) return normal[1].trim();
  if (tag === 'link') {
    const atom = xml.match(/<link[^>]+href="([^"]+)"/i);
    if (atom) return atom[1];
  }
  return '';
}

function decodeEntities(text) {
  return text
    .replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&apos;/g, "'")
    .replace(/&nbsp;/g, ' ').replace(/&#(\d+);/g, (_, n) => String.fromCharCode(n));
}

function stripHtml(text) {
  return text.replace(/<[^>]+>/g, ' ').replace(/\s{2,}/g, ' ').trim();
}

function parseRSS(xml, sourceName) {
  const articles = [];
  const itemRegex = /<item>([\s\S]*?)<\/item>/g;
  let match;
  while ((match = itemRegex.exec(xml)) !== null && articles.length < 12) {
    const item  = match[1];
    const title = decodeEntities(stripHtml(extractTag(item, 'title')));
    const link  = decodeEntities(extractTag(item, 'link')).trim();
    const desc  = decodeEntities(stripHtml(extractTag(item, 'description'))).substring(0, 400);
    const date  = extractTag(item, 'pubDate') || extractTag(item, 'dc:date') || '';
    if (title.length > 5) articles.push({ title, link, description: desc, pubDate: date, source: sourceName });
  }
  return articles;
}

async function fetchFeed(feed) {
  try {
    const res = await fetch(CORS_PROXY + encodeURIComponent(feed.url));
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const text = await res.text();
    return parseRSS(text, feed.name);
  } catch (e) {
    console.warn(`[AI Briefing] Feed failed (${feed.name}):`, e.message);
    return [];
  }
}

// ─── Gemini API ────────────────────────────────────────────────────────────────

async function callGemini(apiKey, model, articles) {
  const today = new Date().toLocaleDateString('en-US', {
    weekday: 'long', year: 'numeric', month: 'long', day: 'numeric',
  });

  const articleList = articles
    .map((a, i) => `${i + 1}. [${a.source}] ${a.title}\n${a.description}\nURL: ${a.link || 'N/A'}`)
    .join('\n\n');

  const prompt = `You are a senior AI technology analyst producing a daily briefing for knowledge workers. Today is ${today}.

Analyze the following AI news articles and return a structured JSON report.

ARTICLES:
${articleList}

Return ONLY a valid JSON object with this exact structure (no markdown, no explanation):

{
  "date": "${today}",
  "headline": "Compelling one-line summary of today's most important AI development",
  "executiveSummary": "2-3 sentences covering the most impactful AI developments today and their significance",
  "mustTry": [
    {
      "title": "Name of tool, model, or product to try",
      "description": "What it does and why it's worth trying right now (2-3 sentences)",
      "url": "exact URL from article",
      "source": "source name",
      "tag": "Tool|Model|App|Service|Feature"
    }
  ],
  "watchOut": [
    {
      "title": "Issue or concern title",
      "description": "What this means and why it matters for daily life or work (2-3 sentences)",
      "url": "exact URL from article",
      "source": "source name",
      "tag": "Privacy|Safety|Jobs|Regulation|Ethics|Security"
    }
  ],
  "newModels": [
    {
      "title": "Model name and releasing organization",
      "description": "Key capabilities, benchmarks, and what makes it notable (2-3 sentences)",
      "url": "exact URL from article",
      "source": "source name",
      "isOpenSource": false
    }
  ],
  "industryAdoption": [
    {
      "title": "Company or sector adoption headline",
      "description": "How AI is being applied and its real-world impact (2-3 sentences)",
      "url": "exact URL from article",
      "source": "source name",
      "sector": "Healthcare|Finance|Education|Legal|Manufacturing|Media|Retail|Other"
    }
  ],
  "otherNews": [
    {
      "title": "Article title",
      "description": "1-2 sentence summary",
      "url": "exact URL from article",
      "source": "source name"
    }
  ]
}

Categorization rules:
- "mustTry": 2–5 items. New AI tools/apps/models people should try TODAY. Must be actionable and accessible.
- "watchOut": 1–4 items. Genuine concerns: job displacement, privacy risks, regulation, AI safety issues, security vulnerabilities.
- "newModels": 0–6 items. New model RELEASES by any company (GPT, Claude, Gemini, Llama, Mistral, etc.). Include open-source flag.
- "industryAdoption": 1–4 items. Notable enterprise or sector deployments of AI. Focus on real-world impact.
- "otherNews": 3–8 items. Everything else noteworthy.
- Only include items that appear in the provided articles. Use exact URLs. Skip items with no URL.`;

  const res = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [{ parts: [{ text: prompt }] }],
        generationConfig: { temperature: 0.3, maxOutputTokens: 4096 },
      }),
    }
  );

  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error?.message || `API error ${res.status}`);
  }

  const data = await res.json();
  const text = data.candidates?.[0]?.content?.parts?.[0]?.text || '';
  const jsonMatch = text.match(/\{[\s\S]*\}/);
  if (!jsonMatch) throw new Error('No JSON in Gemini response');
  return JSON.parse(jsonMatch[0]);
}

// ─── Main orchestrator ────────────────────────────────────────────────────────

async function fetchAndProcess() {
  const { apiKey, model = 'gemini-2.0-flash' } = Store.get(['apiKey', 'model']);

  if (!apiKey) {
    Store.set({ status: 'no_api_key' });
    applyState(Store.get(['status', 'report', 'lastUpdate', 'error']));
    return;
  }

  Store.set({ status: 'fetching' });
  applyState(Store.get(['status', 'report', 'lastUpdate', 'error']));

  try {
    const results = await Promise.allSettled(RSS_FEEDS.map(fetchFeed));
    let articles = results.flatMap(r => r.status === 'fulfilled' ? r.value : []);

    if (articles.length === 0) {
      throw new Error('All RSS feeds failed to load. Check your internet connection.');
    }

    articles.sort((a, b) => {
      const ta = new Date(a.pubDate).getTime() || 0;
      const tb = new Date(b.pubDate).getTime() || 0;
      return tb - ta;
    });
    articles = articles.slice(0, 45);

    Store.set({ status: 'analyzing' });
    applyState(Store.get(['status', 'report', 'lastUpdate', 'error']));

    const report = await callGemini(apiKey, model, articles);

    Store.set({ status: 'ready', report, lastUpdate: Date.now(), error: null });
    applyState(Store.get(['status', 'report', 'lastUpdate', 'error']));
    showToast('✅ Briefing updated!');
  } catch (e) {
    console.error('[AI Briefing] Error:', e.message);
    Store.set({ status: 'error', error: e.message, lastUpdate: Date.now() });
    applyState(Store.get(['status', 'report', 'lastUpdate', 'error']));
  } finally {
    const btn = $('refresh-btn');
    if (btn) { btn.classList.remove('spinning'); btn.disabled = false; }
  }
}

// ─── Utilities ────────────────────────────────────────────────────────────────

function $(id) { return document.getElementById(id); }

function timeAgo(ts) {
  if (!ts) return '';
  const mins = Math.floor((Date.now() - ts) / 60000);
  if (mins < 1)  return 'just now';
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24)  return `${hrs}h ago`;
  return `${Math.floor(hrs / 24)}d ago`;
}

function showToast(msg, duration = 2800) {
  const t = $('toast');
  t.textContent = msg;
  t.classList.add('show');
  setTimeout(() => t.classList.remove('show'), duration);
}

function formatDate() {
  return new Date().toLocaleDateString('en-US', {
    weekday: 'long', month: 'long', day: 'numeric', year: 'numeric',
  });
}

// ─── Rendering ────────────────────────────────────────────────────────────────

function renderArrow() {
  return `<svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M7 17L17 7"/><path d="M7 7h10v10"/></svg>`;
}

function escHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

function renderCard(item) {
  const href = item.url && item.url !== 'N/A' ? item.url : null;
  const tag  = item.tag || item.sector || '';
  return `
    <a class="card" ${href ? `href="${escHtml(href)}" target="_blank" rel="noopener"` : ''}>
      ${tag ? `<span class="card-tag">${escHtml(tag)}</span>` : ''}
      ${item.isOpenSource ? '<span class="card-tag" style="margin-left:6px">Open Source</span>' : ''}
      <div class="card-title">${escHtml(item.title)}</div>
      <div class="card-desc">${escHtml(item.description || '')}</div>
      <div class="card-footer">
        <span class="card-source">${escHtml(item.source || '')}</span>
        ${href ? `<span class="card-link">Read ${renderArrow()}</span>` : ''}
      </div>
    </a>`;
}

function renderNewsItem(item) {
  const href = item.url && item.url !== 'N/A' ? item.url : null;
  return `
    <a class="news-item" ${href ? `href="${escHtml(href)}" target="_blank" rel="noopener"` : ''}>
      <div class="news-item-left">
        <span class="news-title">${escHtml(item.title)}</span>
        ${item.description ? `<span class="news-desc">${escHtml(item.description)}</span>` : ''}
      </div>
      <span class="news-source">${escHtml(item.source || '')}</span>
    </a>`;
}

function renderSection(listId, sectionId, items, renderer) {
  const el = $(listId);
  if (!items || items.length === 0) {
    if (sectionId) $(sectionId).style.display = 'none';
    return;
  }
  if (sectionId) $(sectionId).style.display = '';
  el.innerHTML = items.map(renderer).join('');
}

function showOnly(id) {
  ['state-setup', 'state-loading', 'state-error', 'state-ready'].forEach(sid => {
    $(sid).style.display = sid === id ? '' : 'none';
  });
}

function renderReport(report) {
  $('hero-headline').textContent = report.headline || 'Daily AI Briefing';
  $('hero-summary').textContent  = report.executiveSummary || '';

  renderSection('must-try-list',   null,                 report.mustTry,          renderCard);
  renderSection('watch-out-list',  null,                 report.watchOut,         renderCard);
  renderSection('new-models-list', 'new-models-section', report.newModels,        renderCard);
  renderSection('industry-list',   'industry-section',   report.industryAdoption, renderCard);
  renderSection('other-list',      'other-section',      report.otherNews,        renderNewsItem);

  showOnly('state-ready');
}

function renderLoading(status) {
  const titles = { fetching: 'Fetching AI news…', analyzing: 'Analyzing with Gemini…' };
  const descs  = {
    fetching:  'Scanning TechCrunch, VentureBeat, The Verge, and more',
    analyzing: 'Gemini is reading and categorizing today\'s AI news',
  };
  $('loading-title').textContent = titles[status] || 'Loading…';
  $('loading-desc').textContent  = descs[status]  || '';
  showOnly('state-loading');
}

function applyState({ status, report, lastUpdate, error }) {
  $('last-update').textContent = lastUpdate ? `Updated ${timeAgo(lastUpdate)}` : '';

  if (!status || status === 'no_api_key') { showOnly('state-setup'); return; }
  if (status === 'fetching' || status === 'analyzing') {
    if (report) { renderReport(report); return; }
    renderLoading(status);
    return;
  }
  if (status === 'error') {
    if (report) { renderReport(report); return; }
    $('error-msg').textContent = error || 'Unknown error. Please try again.';
    showOnly('state-error');
    return;
  }
  if (status === 'ready' && report) {
    renderReport(report);
    return;
  }
  showOnly('state-loading');
}

// ─── Init ─────────────────────────────────────────────────────────────────────

async function refresh() {
  const btn = $('refresh-btn');
  btn.classList.add('spinning');
  btn.disabled = true;
  showToast('⚡ Refreshing AI news…');
  await fetchAndProcess();
}

function init() {
  $('header-date').textContent = formatDate();

  const state = Store.get(['status', 'report', 'lastUpdate', 'error']);
  applyState(state);

  // Auto-refresh if stale or no data yet
  const { lastUpdate, apiKey, status } = Store.get(['lastUpdate', 'apiKey', 'status']);
  const isStale = !lastUpdate || (Date.now() - lastUpdate) > REFRESH_INTERVAL_MS;
  if (apiKey && isStale && status !== 'fetching' && status !== 'analyzing') {
    fetchAndProcess();
  }

  $('refresh-btn').addEventListener('click', refresh);
  $('retry-btn')?.addEventListener('click', refresh);
  $('settings-btn').addEventListener('click', () => { window.location.href = 'settings.html'; });
  $('setup-btn')?.addEventListener('click',   () => { window.location.href = 'settings.html'; });

  setInterval(() => {
    const { lastUpdate: lu } = Store.get(['lastUpdate']);
    if (lu) $('last-update').textContent = `Updated ${timeAgo(lu)}`;
  }, 60000);

  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('./sw.js').catch(console.error);
  }
}

document.addEventListener('DOMContentLoaded', init);
