// AI Daily Briefing — PWA Settings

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

function timeAgo(ts) {
  if (!ts) return '';
  const mins = Math.floor((Date.now() - ts) / 60000);
  if (mins < 1)  return 'just now';
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  return hrs < 24 ? `${hrs}h ago` : `${Math.floor(hrs / 24)}d ago`;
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
    analyzing:  ['fetching', 'Analyzing with Gemini…'],
    error:      ['error',    'Last refresh failed'],
    no_api_key: ['none',     'API key not configured'],
  };

  const [dotClass, label] = labels[status] || ['none', 'Not configured'];
  dot.classList.add(dotClass);
  text.textContent = label;
  upd.textContent  = lastUpdate ? `Last updated ${timeAgo(lastUpdate)}` : '';
}

function load() {
  const { apiKey = '', model = 'gemini-2.0-flash', status, lastUpdate } =
    Store.get(['apiKey', 'model', 'status', 'lastUpdate']);

  if (apiKey) document.getElementById('api-key').value = apiKey;
  document.getElementById('model-select').value = model;
  updateStatusDisplay({ status, lastUpdate });
}

document.getElementById('save-btn').addEventListener('click', () => {
  const apiKey = document.getElementById('api-key').value.trim();
  const model  = document.getElementById('model-select').value;

  if (!apiKey) { showMsg('Please enter your API key.', 'error'); return; }
  if (!apiKey.startsWith('AIza')) { showMsg('Gemini API key should start with AIza…', 'error'); return; }

  // Reset lastUpdate to force a fresh fetch on next page load
  Store.set({ apiKey, model, lastUpdate: 0 });
  showMsg('✅ Settings saved! Loading briefing…', 'success');
  setTimeout(() => { window.location.href = 'index.html'; }, 800);
});

document.getElementById('refresh-btn').addEventListener('click', () => {
  Store.set({ lastUpdate: 0 }); // mark stale so index.html triggers a fetch
  window.location.href = 'index.html';
});

// PWA install prompt
let deferredInstallPrompt = null;
window.addEventListener('beforeinstallprompt', e => {
  e.preventDefault();
  deferredInstallPrompt = e;
  document.getElementById('install-card').style.display = '';
});

document.getElementById('install-btn')?.addEventListener('click', async () => {
  if (!deferredInstallPrompt) return;
  deferredInstallPrompt.prompt();
  const { outcome } = await deferredInstallPrompt.userChoice;
  if (outcome === 'accepted') {
    document.getElementById('install-card').style.display = 'none';
  }
  deferredInstallPrompt = null;
});

load();
