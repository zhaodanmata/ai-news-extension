// AI Daily Briefing — Popup

function timeAgo(ts) {
  if (!ts) return '';
  const mins = Math.floor((Date.now() - ts) / 60000);
  if (mins < 1)  return 'Updated just now';
  if (mins < 60) return `Updated ${mins}m ago`;
  const h = Math.floor(mins / 60);
  return `Updated ${h}h ago`;
}

function render({ status, report, lastUpdate }) {
  const dot  = document.getElementById('dot');
  const text = document.getElementById('status-text');
  const hl   = document.getElementById('headline');
  const upd  = document.getElementById('last-update');

  dot.className = 'dot';

  const map = {
    ready:      ['ready',    'Briefing ready'],
    fetching:   ['fetching', 'Fetching news…'],
    analyzing:  ['fetching', 'Analyzing with Claude…'],
    error:      ['error',    'Last refresh failed'],
    no_api_key: ['none',     'Setup required'],
  };

  const [cls, label] = map[status] || ['none', 'Not started'];
  dot.classList.add(cls);
  text.textContent = label;
  upd.textContent  = lastUpdate ? timeAgo(lastUpdate) : '';

  if (report?.headline) {
    hl.textContent = report.headline;
    hl.style.display = '';
  } else {
    hl.style.display = 'none';
  }
}

document.getElementById('open-btn').addEventListener('click', () => {
  chrome.tabs.create({ url: 'chrome://newtab' });
  window.close();
});

document.getElementById('refresh-btn').addEventListener('click', async () => {
  const btn = document.getElementById('refresh-btn');
  btn.textContent = 'Refreshing…';
  btn.disabled = true;
  chrome.runtime.sendMessage({ type: 'REFRESH' }).catch(() => {});
  setTimeout(() => { btn.textContent = '↻ Refresh Now'; btn.disabled = false; }, 3000);
});

document.getElementById('settings-btn').addEventListener('click', () => {
  chrome.runtime.openOptionsPage();
  window.close();
});

chrome.storage.local.get(['status', 'report', 'lastUpdate'], render);
