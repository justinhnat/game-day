# Game Day

A personal sports dashboard that answers one question: what do I need to know to talk about Philly and Penn State sports today?

**Live app:** https://game-day-zeta.vercel.app

## Features

- **30-second catch-up:** which teams are live, playing today or just played
- **Team cards** for the Eagles, Phillies, 76ers, Flyers, Union, and Penn State football and basketball, with latest score, record, streak, next game and recent headlines
- **Highlights tab** that plays recent clips in the app (NFL and official NBA clips open on YouTube, since embeds of them are often blocked), using the YouTube Data API
- **Upcoming games** with start times and TV channels
- **Auto-refresh** every 30 seconds during live games, every 5 minutes otherwise
- **Installable** on a phone home screen, with light and dark themes

## How it works

Plain HTML, CSS and JavaScript modules. No framework or build step. One small serverless function (`api/highlights.js`) keeps the YouTube API key private, accepts only a fixed list of teams and caches results to protect the quota. If a direct request to ESPN fails, the app retries through a Vercel rewrite.

| File | Role |
|---|---|
| `espn.js` | Fetches ESPN data and normalizes it into one game format across sports |
| `talk.js` | Turns that data into plain-English summaries using simple rules |
| `app.js` | Renders the three views and handles refreshing |
| `sw.js` | Service worker that caches the app shell for offline loading |

Data comes from ESPN's unofficial endpoints, which can change without notice. Keeping that code in `espn.js` means a different source can be swapped in without rewriting the interface. Team data loads independently, so one failed request doesn't blank the page.

## Run it locally

```
python3 -m http.server 8000
```

Then open http://localhost:8000. Highlights need the Vercel function with a `YOUTUBE_API_KEY` environment variable, so they stay hidden locally.

Hosted on Vercel, which redeploys on every push to `main`.
