# Game Day

A sports hub for the teams you follow, built with plain HTML, CSS and JavaScript (no framework, no build step).

**Live:** https://game-day-zeta.vercel.app

## Features

- Home page with featured, live and upcoming games, your teams, highlights and news
- League pages for NFL, NBA, MLB, NHL, soccer (MLS and Premier League) and college football and basketball
- **What to know** and ESPN's recap teaser on finished game pages, with recaps listed on Home
- Drag to reorder your teams
- Game pages with line score, team comparison, scoring summary, player stats and recent form, when the data source provides them
- Schedule grouped by date with league, team and text filters, in your local time
- Highlights from official YouTube channels
- Talk: a chat-style assistant that answers from live data (rule-based, not an AI model)
- Favorite teams and leagues, recently viewed games and theme, saved in your browser
- Dark and light themes, mobile layout, installable as a PWA

## How it works

| Path | What it does |
| --- | --- |
| `js/espn.js` | Data adapter and cache. The only file that knows ESPN's response shapes |
| `js/app.js` | Router; fills each page section independently with loading and error states |
| `js/pages/` | One file per page |
| `js/talk.js`, `js/assistant.js` | Turn data into plain-English answers |
| `api/highlights.js` | Serverless function that reads official YouTube channels |
| `vercel.json` | Same-origin fallback route to ESPN |

## Setup

Deploy to Vercel. For highlights, add a `YOUTUBE_API_KEY` environment variable (YouTube Data API v3). The key stays on the server.

To run the front end locally: `python3 -m http.server` and open `http://localhost:8000` (highlights need the Vercel function).

## Advertising

Ad placements are built in but switched off (`ADS` in `js/ui.js`). Append `?ads=preview` to the URL to see where they go. Before monetizing: confirm that your data source's terms allow commercial use (ESPN's endpoints are unofficial and undocumented), and complete the privacy and contact pages.

## Disclaimer

Not affiliated with ESPN, YouTube, or any league or team.
