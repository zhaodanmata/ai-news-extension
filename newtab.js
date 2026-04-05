// AI Daily Briefing — New Tab Page Logic

// ─── Utilities ───────────────────────────────────────────────────────────────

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
    weekday: 'long', month: 'long', day: 'numeric', year: 'numeric'
  });
}

// ─── Rendering helpers ────────────────────────────────────────────────────────

function renderArrow() {
  return `<svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M7 17L17 7"/><path d="M7 7h10v10"/></svg>`;
}

function renderCard(item, opts = {}) {
  const href = item.url && item.url !== 'N/A' ? item.url : null;
  const tag  = item.tag || item.sector || item.category || '';

  return `
    <a class="card" ${href ? `href="${href}" target="_blank" rel="noopener"` : ''}>
      ${tag ? `<span class="card-tag">${tag}</span>` : ''}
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
    <a class="news-item" ${href ? `href="${href}" target="_blank" rel="noopener"` : ''}>
      <div class="news-item-left">
        <span class="news-title">${escHtml(item.title)}</span>
        ${item.description ? `<span class="news-desc">${escHtml(item.description)}</span>` : ''}
      </div>
      <span class="news-source">${escHtml(item.source || '')}</span>
    </a>`;
}

function escHtml(str) {
  return String(str || '')
    .replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;')
    .replace(/"/g,'&quot;').replace(/'/g,'&#39;');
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

// ─── State rendering ──────────────────────────────────────────────────────────

function showOnly(id) {
  ['state-setup', 'state-loading', 'state-error', 'state-ready'].forEach(sid => {
    $(sid).style.display = sid === id ? '' : 'none';
  });
}

function renderReport(report) {
  $('hero-headline').textContent = report.headline || 'Daily AI Briefing';
  $('hero-summary').textContent  = report.executiveSummary || '';

  renderSection('must-try-list',  null,              report.mustTry,          item => renderCard(item));
  renderSection('watch-out-list', null,              report.watchOut,         item => renderCard(item));
  renderSection('new-models-list','new-models-section', report.newModels,     item => renderCard(item));
  renderSection('industry-list',  'industry-section',   report.industryAdoption, item => renderCard(item));
  renderSection('other-list',     'other-section',      report.otherNews,     item => renderNewsItem(item));

  showOnly('state-ready');
}

function renderLoading(status) {
  const titles = {
    fetching:  'Fetching AI news…',
    analyzing: 'Analyzing with Claude…'
  };
  const descs = {
    fetching:  'Scanning TechCrunch, VentureBeat, The Verge, and more',
    analyzing: 'Claude is reading and categorizing today\'s AI news'
  };
  $('loading-title').textContent = titles[status] || 'Loading…';
  $('loading-desc').textContent  = descs[status]  || '';
  showOnly('state-loading');
}

// ─── Main ────────────────────────────────────────────────────────────────────

function applyState({ status, report, lastUpdate, error }) {
  $('last-update').textContent = lastUpdate ? `Updated ${timeAgo(lastUpdate)}` : '';

  if (status === 'no_api_key') { showOnly('state-setup'); return; }
  if (status === 'fetching' || status === 'analyzing') {
    // Show existing report behind a soft loading state if we have one
    if (report) {
      renderReport(report);
    } else {
      renderLoading(status);
    }
    return;
  }
  if (status === 'error') {
    $('error-msg').textContent = error || 'Unknown error. Please try again.';
    // Still show an old report if one exists
    if (report) { renderReport(report); return; }
    showOnly('state-error');
    return;
  }
  if (status === 'ready' && report) {
    renderReport(report);
    return;
  }
  // Fallback: trigger a fresh fetch
  showOnly('state-loading');
}

async function refresh() {
  const btn = $('refresh-btn');
  btn.classList.add('spinning');
  btn.disabled = true;

  showToast('⚡ Refreshing AI news…');

  try {
    await chrome.runtime.sendMessage({ type: 'REFRESH' });
  } catch (e) {
    console.error(e);
  }
}

function init() {
  // Set date
  $('header-date').textContent = formatDate();

  // Load initial state
  chrome.storage.local.get(['status', 'report', 'lastUpdate', 'error'], applyState);

  // Live updates from background
  chrome.storage.onChanged.addListener((changes) => {
    chrome.storage.local.get(['status', 'report', 'lastUpdate', 'error'], (data) => {
      applyState(data);
      const btn = $('refresh-btn');
      if (data.status !== 'fetching' && data.status !== 'analyzing') {
        btn.classList.remove('spinning');
        btn.disabled = false;
        if (data.status === 'ready' && changes.report) {
          showToast('✅ Briefing updated!');
        }
      }
    });
  });

  // Buttons
  $('refresh-btn').addEventListener('click', refresh);
  $('retry-btn')?.addEventListener('click', refresh);

  $('settings-btn').addEventListener('click', () => {
    chrome.runtime.openOptionsPage();
  });
  $('setup-btn')?.addEventListener('click', () => {
    chrome.runtime.openOptionsPage();
  });

  // Auto-refresh last-update every minute
  setInterval(() => {
    chrome.storage.local.get('lastUpdate', ({ lastUpdate }) => {
      if (lastUpdate) $('last-update').textContent = `Updated ${timeAgo(lastUpdate)}`;
    });
  }, 60000);
}

document.addEventListener('DOMContentLoaded', init);
