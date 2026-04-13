// AI Daily Briefing — Settings Page

function timeAgo(ts) {
  if (!ts) return '';
  const mins = Math.floor((Date.now() - ts) / 60000);
  if (mins < 1)  return 'just now';
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  return hrs < 24 ? `${hrs}h ago` : `${Math.floor(hrs/24)}d ago`;
}

function showMsg(text, type) {
  const el = document.getElementById('status-msg');
  el.textContent = text;
  el.className = `status-msg ${type}`;
  setTimeout(() => { el.className = 'status-msg'; }, 4000);
}

function updateStatusDisplay({ status, lastUpdate }) {
  const dot  = document.getElementById('status-dot');
  const text = document.getElementById('status-text');
  const upd  = document.getElementById('last-update-text');

  dot.className = 'status-dot';

  const labels = {
    ready:      ['ready',    'Briefing ready'],
    fetching:   ['fetching', 'Fetching news…'],
    analyzing:  ['fetching', 'Analyzing with Claude…'],
    error:      ['error',    'Last refresh failed'],
    no_api_key: ['none',     'API key not configured'],
  };

  const [dotClass, label] = labels[status] || ['none', 'Unknown'];
  dot.classList.add(dotClass);
  text.textContent = label;
  upd.textContent  = lastUpdate ? `Last updated ${timeAgo(lastUpdate)}` : '';
}

async function load() {
  const { apiKey = '', model = 'claude-opus-4-6', status, lastUpdate } =
    await chrome.storage.local.get(['apiKey', 'model', 'status', 'lastUpdate']);

  if (apiKey) {
    document.getElementById('api-key').value = apiKey;
  }
  document.getElementById('model-select').value = model;
  updateStatusDisplay({ status, lastUpdate });
}

document.getElementById('save-btn').addEventListener('click', async () => {
  const apiKey = document.getElementById('api-key').value.trim();
  const model  = document.getElementById('model-select').value;

  if (!apiKey) {
    showMsg('Please enter your API key.', 'error');
    return;
  }
  if (!apiKey.startsWith('AIza')) {
    showMsg('Gemini API key should start with AIza…', 'error');
    return;
  }

  await chrome.storage.local.set({ apiKey, model });
  showMsg('✅ Settings saved! Fetching your first briefing…', 'success');

  // Trigger a refresh
  chrome.runtime.sendMessage({ type: 'REFRESH' }).catch(() => {});
});

document.getElementById('refresh-btn').addEventListener('click', async () => {
  const btn = document.getElementById('refresh-btn');
  btn.textContent = 'Refreshing…';
  btn.disabled = true;

  try {
    await chrome.runtime.sendMessage({ type: 'REFRESH' });
    showMsg('⚡ Refresh started!', 'success');
  } catch (e) {
    showMsg('Failed to start refresh.', 'error');
  } finally {
    setTimeout(() => { btn.textContent = 'Refresh Now'; btn.disabled = false; }, 2000);
  }
});

document.getElementById('back-link').addEventListener('click', (e) => {
  e.preventDefault();
  window.close();
});

// Watch for status changes
chrome.storage.onChanged.addListener(() => {
  chrome.storage.local.get(['status', 'lastUpdate'], updateStatusDisplay);
});

// Open external links via window.open (extension pages block plain target=_blank)
document.querySelectorAll('a.ext-link').forEach(link => {
  link.addEventListener('click', (e) => {
    e.preventDefault();
    window.open(link.dataset.url, '_blank', 'noopener');
  });
});

load();
