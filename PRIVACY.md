# Privacy Policy — AI Daily Briefing

**Last updated: April 2026**

AI Daily Briefing ("the extension") is a Chrome extension that delivers a daily AI news digest powered by the Claude API.

---

## What data the extension collects

The extension collects **no personal data**.

The only information stored is:

| Data | Where it's stored | Purpose |
|---|---|---|
| Your Anthropic API key | Locally in `chrome.storage.local` | To call the Claude API on your behalf |
| Your model preference | Locally in `chrome.storage.local` | To remember your settings |
| The generated news report | Locally in `chrome.storage.local` | To display on your new tab page |

All of this data lives exclusively on your device. It is never transmitted to the extension developer or any third party other than Anthropic (see below).

---

## Third-party services

### Anthropic API
The extension sends requests to `https://api.anthropic.com` to generate your news briefing. These requests include:
- A list of recent AI news article titles and summaries (sourced from public RSS feeds)
- Your API key (as an authentication header)

These requests are governed by [Anthropic's Privacy Policy](https://www.anthropic.com/privacy).

### Public RSS feeds
The extension fetches publicly available RSS feeds from:
- TechCrunch (`techcrunch.com`)
- VentureBeat (`venturebeat.com`)
- The Verge (`theverge.com`)
- Wired (`wired.com`)
- Ars Technica (`arstechnica.com`)
- The Next Web (`thenextweb.com`)

These are standard public HTTP requests, identical to visiting those websites in a browser.

---

## What the extension does NOT do

- Does not collect your browsing history
- Does not track which articles you click
- Does not send your API key to anyone other than Anthropic
- Does not use analytics or crash reporting
- Does not share any data with the extension developer

---

## Data storage and deletion

All data is stored locally using Chrome's `storage.local` API. To delete it:

1. Go to `chrome://extensions`
2. Find AI Daily Briefing and click **Remove**

This permanently deletes all locally stored data.

---

## Changes to this policy

If this policy changes materially, the extension version will be updated and the change will be noted in the changelog.

---

## Contact

For questions or concerns, open an issue at:
`https://github.com/yourusername/ai-news-extension/issues`
