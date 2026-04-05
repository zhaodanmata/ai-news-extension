# ⚡ AI Daily Briefing

A Chrome extension that replaces your new tab with a beautiful, Claude-powered daily digest of the most important AI news — curated, categorized, and summarized automatically.

![AI Daily Briefing](https://img.shields.io/badge/Chrome-Extension-4285F4?logo=googlechrome&logoColor=white)
![Manifest V3](https://img.shields.io/badge/Manifest-V3-green)
![Powered by Claude](https://img.shields.io/badge/Powered%20by-Claude%20AI-blueviolet)

---

## What it does

Every time you open a new tab, you see a freshly generated AI news briefing with five focused sections:

| Section | What's in it |
|---|---|
| ✅ **Must Try** | New AI tools, models, and apps worth exploring today |
| ⚠️ **Watch Out** | Privacy risks, job impact, regulation, AI safety concerns |
| 🤖 **New Model Releases** | Every new model drop — with open-source flag |
| 🏢 **Industry Adoption** | Real-world AI deployments across sectors |
| 📰 **More AI News** | Everything else noteworthy |

The briefing auto-refreshes every 6 hours in the background. You can also refresh manually at any time.

---

## News sources

- TechCrunch AI
- VentureBeat AI
- The Verge AI
- Wired AI
- Ars Technica
- The Next Web

---

## Installation

### From the Chrome Web Store
*(Coming soon)*

### Developer mode (manual install)

1. Clone this repo:
   ```bash
   git clone https://github.com/yourusername/ai-news-extension.git
   cd ai-news-extension
   ```

2. Generate the icons:
   ```bash
   python3 create_icons.py
   ```

3. Open Chrome and go to `chrome://extensions`

4. Enable **Developer mode** (toggle in the top right)

5. Click **Load unpacked** and select the `ai-news-extension` folder

6. Click the ⚡ icon in your toolbar → **Settings**

7. Paste your [Claude API key](https://console.anthropic.com/settings/keys) and save

---

## Setup

You need a Claude API key from [Anthropic](https://console.anthropic.com/settings/keys). New accounts get free credits to start.

In the extension Settings you can choose your model:

| Model | Quality | Cost per briefing |
|---|---|---|
| Claude Opus 4.6 | Best | ~$0.02 |
| Claude Sonnet 4.6 | Great | ~$0.01 |
| Claude Haiku 4.5 | Good | ~$0.003 |

---

## Privacy

- Your API key is stored **locally** in `chrome.storage.local` — never on any server
- News is fetched directly from public RSS feeds
- The only external service contacted is Anthropic's API (to summarize the news)
- No analytics, no tracking, no data collection

See [PRIVACY.md](PRIVACY.md) for the full privacy policy.

---

## Tech stack

- **Chrome Extension** Manifest V3
- **Service Worker** for background RSS fetching and scheduling
- **Claude API** (`claude-opus-4-6` by default) for intelligent summarization
- Vanilla JS + CSS — no build step, no dependencies

---

## Contributing

Pull requests welcome. Some ideas:

- [ ] Add more news sources
- [ ] Custom source configuration in Settings
- [ ] Keyword filtering (e.g. only show news about specific companies)
- [ ] Export briefing as PDF or email
- [ ] Firefox support

---

## License

MIT
