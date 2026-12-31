import { LEAGUES, scoreboard, standings, teamBundle, teamList } from './espn.js';
import { talkingPoints, sides } from './talk.js';

const DEFAULTS = [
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
  favs: store.get('favs', DEFAULTS),
  spoilers: store.get('spoilerFree', false),
  league: 'nfl',
  day: new Date(),
  teams: [],       // loaded bundles
  errors: [],
};
const $ = (s) => document.querySelector(s);
const view = $('#view');
const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const safeUrl = (u) => (/^https:\/\//.test(u) ? esc(u) : '#');
const img = (src, cls = 'logo') => (src ? `<img class="${cls}" src="${safeUrl(src)}" alt="" loading="lazy">` : `<span class="${cls}"></span>`);
const fmtDay = (d) => d.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });
const fmtTime = (d) => d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
const ymd = (d) => `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}`;

function gameRow(g) {
  const hide = state.spoilers && g.state !== 'pre';
  const row = (t) => `<div class="side ${!hide && g.state === 'post' && !t.winner ? 'dim' : ''}">${img(t.logo)}<span>${t.rank ? `<small>#${t.rank}</small> ` : ''}${esc(t.name)}</span><b>${g.state === 'pre' ? '' : hide ? '–' : esc(t.score)}</b></div>`;
  const status = g.state === 'pre' && !g.called ? `${fmtDay(g.date)} · ${g.timeTBD ? 'TBD' : fmtTime(g.date)}` : hide && g.state === 'post' ? 'Final' : g.detail;
  const close = g.state === 'in' && !hide && Math.abs(g.home.score - g.away.score) <= ({ nba: 6, cbb: 6, nfl: 8, cfb: 8 }[g.league] ?? 1);
  return `<article class="game">
    <div class="meta"><span class="${g.state === 'in' ? 'live' : ''}">${g.state === 'in' ? 'LIVE · ' : ''}${esc(status)}</span><span>${close ? 'Close game · ' : ''}${esc(g.tv)}</span></div>
    ${row(g.away)}${row(g.home)}</article>`;
}

function teamCard(t) {
  const p = talkingPoints(t);
  const hidden = state.spoilers && p.score;
  const lines = state.spoilers ? p.lines.filter((l) => l.startsWith('Next') || l.startsWith('Nothing')) : p.lines;
  return `<article class="card" style="--team:${t.color}">
    <header>${img(t.logo, 'logo big')}<div><h2>${esc(t.name)}</h2><span class="pill">${p.live ? 'Live now' : p.quiet ? 'Quiet' : esc((!state.spoilers && p.mood?.tag) || LEAGUES[t.fav.league].label)}</span></div></header>
    ${hidden ? '<p class="headline muted">Score hidden (spoiler-free)</p>' : p.score ? `<p class="headline">${esc(p.score)}</p>` : ''}
    <ul>${lines.map((l) => `<li>${esc(l)}</li>`).join('')}</ul>
    ${p.mood && !state.spoilers ? `<p class="say"><small>Safe thing to say</small>“${esc(p.mood.say)}”</p>` : ''}
    ${t.news.length && !state.spoilers ? `<details><summary>In the news</summary>${t.news.map((n) => `<a href="${safeUrl(n.url)}" target="_blank" rel="noopener">${esc(n.title)}<small>${fmtDay(n.date)}</small></a>`).join('')}</details>` : ''}
  </article>`;
}

async function loadTeams() {
  const results = await Promise.allSettled(state.favs.map(teamBundle));
  const old = new Map(state.teams.map((t) => [t.fav.league + t.fav.id, t]));
  state.errors = [];
  state.teams = results.map((r, i) => {
    if (r.status === 'fulfilled') return r.value;
    state.errors.push(state.favs[i].name);
    return old.get(state.favs[i].league + state.favs[i].id);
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
    return () => `${errorNote()}<div class="bar"><h1>Coming up</h1><button data-act="ics">Add to calendar</button></div>
      <div class="grid">${list.map(gameRow).join('') || '<p class="muted">No games scheduled yet.</p>'}</div>`;
  },
  async scores() {
    const list = await scoreboard(state.league, ymd(state.day));
    const mine = new Set(state.teams.filter((t) => t.fav.league === state.league).flatMap((t) => t.games.map((g) => g.id)));
    const order = { in: 0, pre: 1, post: 2 };
    list.sort((a, b) => mine.has(b.id) - mine.has(a.id) || order[a.state] - order[b.state] || a.date - b.date);
    return () => `${leaguePicker()}<div class="bar"><button data-act="prev" aria-label="Previous day">‹</button><h1>${fmtDay(state.day)}</h1><button data-act="next" aria-label="Next day">›</button></div>
      <div class="grid">${list.map(gameRow).join('') || '<p class="muted">No games this day.</p>'}</div>`;
  },
  async standings() {
    const lg = state.league;
    if (lg === 'usmnt') return () => `${leaguePicker()}<p class="muted">Friendlies have no standings.</p>`;
    const tables = await standings(lg);
    const cols = LEAGUES[lg].soccer ? [['gamesPlayed', 'GP'], ['wins', 'W'], ['ties', 'D'], ['losses', 'L'], ['points', 'PTS']]
      : lg === 'nhl' ? [['wins', 'W'], ['losses', 'L'], ['otLosses', 'OTL'], ['points', 'PTS']]
      : lg === 'cfb' ? [['overall', 'Overall'], ['vs. Conf.', 'Big Ten']]
      : [['wins', 'W'], ['losses', 'L'], ['winPercent', 'PCT']];
    const mine = new Set(state.teams.filter((t) => t.fav.league === lg).map((t) => t.teamId));
    return () => `${leaguePicker()}${tables.map((tb) => `<h1>${esc(tb.name)}</h1><div class="scroll"><table><tr><th>Team</th>${cols.map((c) => `<th>${c[1]}</th>`).join('')}</tr>
      ${tb.rows.map((r) => `<tr class="${mine.has(r.id) ? 'mine' : ''}"><td>${img(r.logo)}${esc(r.name)}</td>${cols.map(([k]) => `<td>${esc(r.s[k] ?? '–')}</td>`).join('')}</tr>`).join('')}</table></div>`).join('') || '<p class="muted">No standings yet.</p>'}`;
  },
  async teams() {
    return () => `<h1>Your teams</h1><ul class="favs">${state.favs.map((f, i) => `<li><span>${esc(f.name)} <small>${LEAGUES[f.league].label}</small></span><button data-act="remove" data-i="${i}">Remove</button></li>`).join('')}</ul>
      <h1>Add a team</h1><div class="bar"><select id="addLeague" aria-label="League"><option value="">League…</option>${Object.entries(LEAGUES).map(([k, l]) => `<option value="${k}">${l.label}</option>`).join('')}</select>
      <select id="addTeam" aria-label="Team" disabled><option>Team…</option></select></div>
      <button data-act="reset">Restore Philly + Penn State</button>`;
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
    if (!quiet) view.innerHTML = `${['scores', 'standings'].includes(state.tab) ? leaguePicker() : ''}<p class="error">Couldn't load data (${esc(e.message)}). <button data-act="retry">Retry</button></p>`;
  }
  // Poll every 30s during live games, otherwise every 5 minutes.
  if (state.tab !== 'teams') timer = setTimeout(() => document.hidden || render({ quiet: true }), view.querySelector('.live') || state.teams.some((t) => t.games.some((g) => g.state === 'in')) ? 30000 : 300000);
}

function exportCalendar() {
  const stamp = (d) => d.toISOString().replace(/[-:]|\.\d{3}/g, '');
  const text = (s) => s.replace(/[\\;,]/g, '\\$&');
  const events = state.teams.flatMap((t) => t.games.filter((g) => g.state === 'pre' && !g.called && !g.timeTBD && g.date > Date.now()).map((g) => {
    const { them, home } = sides(g, t.teamId);
    return ['BEGIN:VEVENT', `UID:${g.league}-${g.id}@gameday`, `DTSTAMP:${stamp(new Date())}`, `DTSTART:${stamp(g.date)}`, 'DURATION:PT3H',
      `SUMMARY:${text(`${t.short} ${home ? 'vs' : 'at'} ${them.name}`)}`, `DESCRIPTION:${text(g.tv ? `TV: ${g.tv}` : '')}`, 'END:VEVENT'].join('\r\n');
  }));
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//gameday//EN', ...events, 'END:VCALENDAR'].join('\r\n')], { type: 'text/calendar' }));
  a.download = 'my-games.ics';
  a.click();
}

document.addEventListener('click', (e) => {
  const b = e.target.closest('button');
  if (!b) return;
  const { tab, act, k, i } = b.dataset;
  if (tab) { state.tab = tab; document.querySelectorAll('[data-tab]').forEach((x) => x.classList.toggle('on', x === b)); render(); }
  if (act === 'league') { state.league = k; render(); }
  if (act === 'prev' || act === 'next') { state.day = new Date(state.day.getFullYear(), state.day.getMonth(), state.day.getDate() + (act === 'next' ? 1 : -1)); render(); }
  if (act === 'retry') render();
  if (act === 'ics') exportCalendar();
  if (act === 'remove') { state.favs.splice(Number(i), 1); saveFavs(); }
  if (act === 'reset') { state.favs = [...DEFAULTS]; saveFavs(); }
  if (b.id === 'theme') setTheme(document.documentElement.dataset.theme === 'light' ? 'dark' : 'light');
  if (b.id === 'spoiler') { state.spoilers = !state.spoilers; store.set('spoilerFree', state.spoilers); syncSpoiler(); render(); }
});
function saveFavs() { store.set('favs', state.favs); state.teams = []; render(); }

document.addEventListener('change', async (e) => {
  if (e.target.id === 'addLeague' && e.target.value) {
    const sel = $('#addTeam');
    sel.disabled = true;
    try {
      const list = await teamList(e.target.value);
      sel.innerHTML = '<option value="">Team…</option>' + list.map((t) => `<option value="${esc(t.id)}" data-l="${t.league}">${esc(t.name)}</option>`).join('');
      sel.disabled = false;
    } catch { sel.innerHTML = "<option>Couldn't load teams</option>"; }
  }
  if (e.target.id === 'addTeam' && e.target.value) {
    const o = e.target.selectedOptions[0];
    const fav = { league: o.dataset.l, id: o.value, name: o.textContent };
    if (!state.favs.some((f) => f.league === fav.league && f.id === fav.id)) state.favs.push(fav);
    saveFavs();
  }
});
document.addEventListener('visibilitychange', () => !document.hidden && state.tab !== 'teams' && render({ quiet: true }));

function setTheme(t) { document.documentElement.dataset.theme = t; store.set('theme', t); }
function syncSpoiler() { $('#spoiler').setAttribute('aria-pressed', state.spoilers); }
setTheme(store.get('theme', matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark'));
syncSpoiler();
render();
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js');
