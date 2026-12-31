import { LEAGUES, teamBundle } from './espn.js';
import { talkingPoints } from './talk.js';
import { highlights } from './clips.js';

const TEAMS = [
  { league: 'nfl', id: 'phi', name: 'Philadelphia Eagles' },
  { league: 'mlb', id: 'phi', name: 'Philadelphia Phillies' },
  { league: 'nba', id: 'phi', name: 'Philadelphia 76ers' },
  { league: 'nhl', id: 'phi', name: 'Philadelphia Flyers' },
  { league: 'cfb', id: '213', name: 'Penn State Football' },
  { league: 'cbb', id: '213', name: 'Penn State Basketball' },
  { league: 'mls', id: '10739', name: 'Philadelphia Union' },
];
const store = {
  get(k, d) { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} },
};
const state = {
  tab: 'talk',
  teams: [],       // loaded bundles
  errors: [],
};
const view = document.querySelector('#view');
const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const safeUrl = (u) => (/^https:\/\//.test(u) ? esc(u) : '#');
const img = (src, cls = 'logo') => (src ? `<img class="${cls}" src="${safeUrl(src)}" alt="" loading="lazy">` : `<span class="${cls}"></span>`);
const fmtDay = (d) => d.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });
const fmtTime = (d) => d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
function gameRow(g) {
  const row = (t) => `<div class="side ${g.state === 'post' && !t.winner ? 'dim' : ''}">${img(t.logo)}<span>${t.rank ? `<small>#${t.rank}</small> ` : ''}${esc(t.name)}</span><b>${g.state === 'pre' ? '' : esc(t.score)}</b></div>`;
  const status = g.state === 'pre' && !g.called ? `${fmtDay(g.date)} · ${g.timeTBD ? 'TBD' : fmtTime(g.date)}` : g.detail;
  const close = g.state === 'in' && Math.abs(g.home.score - g.away.score) <= ({ nba: 6, cbb: 6, nfl: 8, cfb: 8 }[g.league] ?? 1);
  return `<article class="game">
    <div class="meta"><span class="${g.state === 'in' ? 'live' : ''}">${g.state === 'in' ? 'LIVE · ' : ''}${esc(status)}</span><span>${close ? 'Close game · ' : ''}${esc(g.tv)}</span></div>
    ${row(g.away)}${row(g.home)}</article>`;
}

function teamCard(t) {
  const p = talkingPoints(t);
  return `<article class="card" style="--team:${t.color}">
    <header>${img(t.logo, 'logo big')}<div><h2>${esc(t.name)}</h2><span class="pill">${p.live ? 'Live now' : p.quiet ? 'Quiet' : esc(p.mood?.tag || LEAGUES[t.fav.league].label)}</span>${t.record ? `<p class="record">${p.quiet ? 'Last listed record' : 'Record'}: <b>${esc(t.record)}</b>${t.standing && !p.quiet ? ` · ${esc(t.standing)}` : ''}</p>` : ''}</div></header>
    ${p.score ? `<p class="headline">${esc(p.score)}</p>` : ''}
    <ul>${p.lines.map((l) => `<li>${esc(l)}</li>`).join('')}</ul>
    ${t.news.length ? `<details><summary>In the news</summary>${t.news.map((n) => `<a href="${safeUrl(n.url)}" target="_blank" rel="noopener">${esc(n.title)}<small>${fmtDay(n.date)}</small></a>`).join('')}</details>` : ''}
  </article>`;
}

async function loadTeams() {
  const results = await Promise.allSettled(TEAMS.map(teamBundle));
  const old = new Map(state.teams.map((t) => [t.fav.league + t.fav.id, t]));
  state.errors = [];
  state.teams = results.map((r, i) => {
    if (r.status === 'fulfilled') return r.value;
    state.errors.push(TEAMS[i].name);
    return old.get(TEAMS[i].league + TEAMS[i].id);
  }).filter(Boolean);
}

function briefing() {
  const now = new Date();
  const today = [], live = [], recent = [];
  for (const t of state.teams) {
    const p = talkingPoints(t, now);
    if (p.live) live.push(t.short);
    else if (p.next && p.next.date.toDateString() === now.toDateString()) today.push(`${t.short} (${p.next.timeTBD ? 'TBD' : fmtTime(p.next.date)})`);
    if (p.last && now - p.last.date < 2 * 864e5) recent.push(t.short);
  }
  const bits = [];
  if (live.length) bits.push(`Live now: ${live.join(', ')}.`);
  if (today.length) bits.push(`Playing later today: ${today.join(', ')}.`);
  if (recent.length) bits.push(`Just played: ${recent.join(', ')}.`);
  if (!state.teams.length && state.errors.length) return "Couldn't reach the sports data, so there's nothing to report yet.";
  return bits.join(' ') || 'Quiet day. None of your teams play today.';
}

const errorNote = () => (state.errors.length ? `<p class="error">Couldn't update ${esc(state.errors.join(', '))}. <button data-act="retry">Retry</button></p>` : '');

const views = {
  async talk() {
    await loadTeams();
    // Teams with something happening go first.
    const rank = (t) => { const p = talkingPoints(t); return p.live ? 0 : p.quiet ? 2 : 1; };
    return () => `${errorNote()}<section class="brief"><h1>Your 30-second catch-up</h1><p>${esc(briefing())}</p></section>
      <div class="grid">${[...state.teams].sort((a, b) => rank(a) - rank(b)).map(teamCard).join('')}</div>`;
  },
  async schedule() {
    await loadTeams();
    const now = Date.now();
    const list = state.teams.flatMap((t) => t.games.filter((g) => g.state !== 'post' && !g.called && g.date > now - 6 * 36e5).slice(0, 5)).sort((a, b) => a.date - b.date);
    return () => `${errorNote()}<h1>Coming up</h1>
      <div class="grid">${list.map(gameRow).join('') || '<p class="muted">No games scheduled yet.</p>'}</div>`;
  },
  async clips() {
    const all = await Promise.all(TEAMS.map(async (t) => ({ ...t, videos: await highlights(t.league) })));
    // NFL and NBA uploads are often blocked in embeds, so those are thumbnails that open YouTube.
    const screen = (v, league) => league === 'nfl' || v.channel === 'NBA'
      ? `<a class="thumb" href="${safeUrl(v.url)}" target="_blank" rel="noopener" aria-label="Watch on YouTube"><img src="https://i.ytimg.com/vi/${v.url.slice(-11)}/hqdefault.jpg" alt="" loading="lazy"><span>▶</span></a>`
      : `<iframe src="https://www.youtube-nocookie.com/embed/${v.url.slice(-11)}" title="${esc(v.title)}" loading="lazy" allow="encrypted-media; picture-in-picture; fullscreen" allowfullscreen referrerpolicy="strict-origin-when-cross-origin"></iframe>`;
    const player = (league) => (v) => `<figure class="clip">${screen(v, league)}
      <figcaption>${esc(v.title)}<small>${esc(v.channel)} · <a href="${safeUrl(v.url)}" target="_blank" rel="noopener">Watch on YouTube</a></small></figcaption></figure>`;
    const sections = all.filter((t) => t.videos.length).map((t) => `<h1>${esc(t.name)}</h1><div class="grid">${t.videos.map(player(t.league)).join('')}</div>`).join('');
    return () => sections || '<p class="muted">No highlights available right now.</p>';
  },
};
const leaguePicker = () => `<nav class="chips">${Object.entries(LEAGUES).map(([k, l]) => `<button data-act="league" data-k="${k}" class="${k === state.league ? 'on' : ''}">${l.label}</button>`).join('')}</nav>`;

let token = 0, timer;
async function render({ quiet = false } = {}) {
  const mine = ++token;
  clearTimeout(timer);
  if (!quiet) view.innerHTML = '<p class="muted loading">Loading…</p>';
  try {
    const draw = await views[state.tab]();
    if (mine !== token) return;
    const open = [...view.querySelectorAll('details')].map((d) => d.open);
    view.innerHTML = draw();
    view.querySelectorAll('details').forEach((d, i) => { d.open = !!open[i]; });
  } catch (e) {
    if (mine !== token) return;
    if (!quiet) view.innerHTML = `<p class="error">Couldn't load data (${esc(e.message)}). <button data-act="retry">Retry</button></p>`;
  }
  // Poll every 30s during live games, otherwise every 5 minutes.
  if (state.tab !== 'clips') timer = setTimeout(() => document.hidden || render({ quiet: true }), view.querySelector('.live') || state.teams.some((t) => t.games.some((g) => g.state === 'in')) ? 30000 : 300000);
}

document.addEventListener('click', (e) => {
  const b = e.target.closest('button');
  if (!b) return;
  const { tab, act } = b.dataset;
  if (tab) { state.tab = tab; document.querySelectorAll('[data-tab]').forEach((x) => x.classList.toggle('on', x === b)); render(); }
  if (act === 'retry') render();
  if (b.id === 'theme') setTheme(document.documentElement.dataset.theme === 'light' ? 'dark' : 'light');
});
document.addEventListener('visibilitychange', () => !document.hidden && state.tab !== 'clips' && render({ quiet: true }));

function setTheme(t) { document.documentElement.dataset.theme = t; store.set('theme', t); }
setTheme(store.get('theme', matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark'));
render();
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js');
