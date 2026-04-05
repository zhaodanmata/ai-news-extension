// AI Daily Briefing — Background Service Worker
// Fetches RSS feeds, calls Claude API, and stores the daily report.

const RSS_FEEDS = [
  { name: 'TechCrunch AI',  url: 'https://techcrunch.com/category/artificial-intelligence/feed/' },
  { name: 'VentureBeat AI', url: 'https://venturebeat.com/category/ai/feed/' },
  { name: 'The Verge AI',   url: 'https://www.theverge.com/rss/ai-artificial-intelligence/index.xml' },
  { name: 'Wired AI',       url: 'https://www.wired.com/feed/category/artificial-intelligence/latest/rss' },
  { name: 'Ars Technica',   url: 'https://feeds.arstechnica.com/arstechnica/index' },
  { name: 'The Next Web',   url: 'https://thenextweb.com/feed/' },
];

const REFRESH_INTERVAL_HOURS = 6;

// ─── Lifecycle ───────────────────────────────────────────────────────────────

chrome.runtime.onInstalled.addListener(() => {
  chrome.alarms.create('refresh', { periodInMinutes: REFRESH_INTERVAL_HOURS * 60 });
  fetchAndProcess();
});

chrome.alarms.onAlarm.addListener((alarm) => {
  if (alarm.name === 'refresh') fetchAndProcess();
});

chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
  if (msg.type === 'REFRESH') {
    fetchAndProcess().then(() => sendResponse({ ok: true })).catch(e => sendResponse({ ok: false, error: e.message }));
    return true; // async response
  }
  if (msg.type === 'GET_STATUS') {
    chrome.storage.local.get(['status', 'report', 'lastUpdate', 'error'], sendResponse);
    return true;
  }
});

// ─── RSS Parsing (regex-based — DOMParser unavailable in service workers) ────

function extractTag(xml, tag) {
  // CDATA variant
  const cdata = xml.match(new RegExp(`<${tag}[^>]*><!\\[CDATA\\[([\\s\\S]*?)\\]\\]>`, 'i'));
  if (cdata) return cdata[1].trim();
  // Normal variant
  const normal = xml.match(new RegExp(`<${tag}[^>]*>([\\s\\S]*?)<\\/${tag}>`, 'i'));
  if (normal) return normal[1].trim();
  // Self-closing link (RSS quirk)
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
    const item = match[1];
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
    const res = await fetch(feed.url, { headers: { 'User-Agent': 'Mozilla/5.0 (compatible)' } });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const text = await res.text();
    return parseRSS(text, feed.name);
  } catch (e) {
    console.warn(`[AI Briefing] Feed failed (${feed.name}):`, e.message);
    return [];
  }
}

// ─── Claude API ──────────────────────────────────────────────────────────────

async function callClaude(apiKey, model, articles) {
  const today = new Date().toLocaleDateString('en-US', {
    weekday: 'long', year: 'numeric', month: 'long', day: 'numeric'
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

  const res = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-api-key': apiKey,
      'anthropic-version': '2023-06-01',
      'anthropic-dangerous-direct-browser-access': 'true'
    },
    body: JSON.stringify({
      model,
      max_tokens: 4096,
      messages: [{ role: 'user', content: prompt }]
    })
  });

  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error?.message || `API error ${res.status}`);
  }

  const data = await res.json();
  const text = data.content?.[0]?.text || '';

  // Extract JSON (Claude may wrap in ```json blocks)
  const jsonMatch = text.match(/\{[\s\S]*\}/);
  if (!jsonMatch) throw new Error('Claude returned no JSON');
  return JSON.parse(jsonMatch[0]);
}

// ─── Main orchestrator ────────────────────────────────────────────────────────

async function fetchAndProcess() {
  const { apiKey, model = 'claude-opus-4-6' } = await chrome.storage.local.get(['apiKey', 'model']);

  if (!apiKey) {
    await chrome.storage.local.set({ status: 'no_api_key' });
    return;
  }

  await chrome.storage.local.set({ status: 'fetching' });

  try {
    // Fetch all feeds in parallel
    const results = await Promise.allSettled(RSS_FEEDS.map(fetchFeed));
    let articles = results.flatMap(r => r.status === 'fulfilled' ? r.value : []);

    if (articles.length === 0) {
      throw new Error('All RSS feeds failed to load. Check your internet connection.');
    }

    // Sort by recency, cap at 45 articles for the prompt
    articles.sort((a, b) => {
      const ta = new Date(a.pubDate).getTime() || 0;
      const tb = new Date(b.pubDate).getTime() || 0;
      return tb - ta;
    });
    articles = articles.slice(0, 45);

    await chrome.storage.local.set({ status: 'analyzing' });

    const report = await callClaude(apiKey, model, articles);

    await chrome.storage.local.set({
      status: 'ready',
      report,
      lastUpdate: Date.now(),
      error: null
    });

    console.log('[AI Briefing] Report generated successfully.');
  } catch (e) {
    console.error('[AI Briefing] Error:', e.message);
    await chrome.storage.local.set({
      status: 'error',
      error: e.message,
      lastUpdate: Date.now()
    });
  }
}
