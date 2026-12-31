import { LEAGUES } from '../espn.js';
import { prefs } from '../store.js';
import { sortable } from '../reorder.js';
import { highlights } from '../clips.js';
import { talkingPoints } from '../talk.js';
import { boards, favorites, headlines, gather, mine, byStart, dedupe } from '../data.js';
import { esc, img, section, gameGrid, newsList, videoCard, empty, ad, statusText, icon, dayLabel } from '../ui.js';

// Today's boards for the leagues you follow, plus any favorite team playing today.
const today = () => {
  const leagues = dedupe([...prefs.leagues(), ...prefs.teams().map((t) => t.league)], (x) => x);
  return boards(leagues.length ? leagues : ['nfl', 'nba', 'mlb', 'nhl']);
};
// Live first, then your teams, then ranked matchups.
const score = (g) => (g.state === 'in' ? 100 : 0) + (mine(g) ? 50 : 0) + (g.home.rank || g.away.rank ? 10 : 0) + (g.state === 'pre' ? 5 : 0);

// Rough verdict from the record. Cutoffs differ because each sport's records mean different things.
const CUTS = { nhl: [0.62, 0.55, 0.48, 0.4], mlb: [0.58, 0.53, 0.47, 0.42], mls: [0.6, 0.5, 0.4, 0.3], other: [0.7, 0.55, 0.45, 0.3] };
const WORDS = [['Great', 'up'], ['Good', 'up'], ['Average', 'mid'], ['Struggling', 'down'], ['Bad', 'down']];
function verdict(league, record) {
  const [a, b, c = 0] = String(record || '').split('-').map(Number);
  let games = a + b + c;
  if (!(games >= 5)) return ['Too early', 'mid'];
  // NHL: third number is overtime losses (1 point). NFL/college: ties. MLS is wins-draws-losses.
  let pct = (a + c / 2) / games;
  if (league === 'mls') pct = (a * 3 + b) / (games * 3);
  const cut = (CUTS[league] || CUTS.other).findIndex((min) => pct >= min);
  return WORDS[cut < 0 ? 4 : cut];
}

function seasonRow(t) {
  const [word, tone] = verdict(t.fav.league, t.record);
  return `<a class="row" data-team="${t.fav.league}:${esc(t.fav.id)}" href="#/team/${t.fav.league}/${esc(t.teamId)}"><span>${esc(t.fav.name || t.short)}<small class="rec">${esc(t.record || 'No record listed')}</small></span><b class="verdict ${t.record ? tone : 'mid'}">${t.record ? word : '–'}</b></a>`;
}

const SPORTS = { nfl: 'Football', nba: 'Basketball', mlb: 'Baseball', nhl: 'Hockey', mls: 'Soccer', epl: 'Soccer', cfb: 'College football', cbb: 'College basketball' };
// Your teams first, then by start time.
const mineFirst = (a, b) => mine(b) - mine(a) || byStart(a, b);

function teamTile(t) {
  const p = talkingPoints(t);
  const g = p.live || (p.next && p.next.date - Date.now() < 30 * 864e5 ? p.next : p.last);
  const home = g && g.home.id === t.teamId;
  const them = g && (home ? g.away : g.home);
  const line = !g ? 'No games listed' : `${home ? 'vs' : '@'} ${them.name} · ${g.state === 'post' ? `${g.detail} ${(home ? g.home : g.away).score}-${them.score}` : statusText(g)}`;
  return `<div class="sortable" data-sort="${t.fav.league}:${esc(t.fav.id)}"><a class="card tile glow ${p.live ? 'is-live' : ''}" style="--team:${t.color}" href="#/team/${t.fav.league}/${esc(t.teamId)}">
    ${img(t.logo, 'logo mid')}<div><strong>${esc(t.short)}</strong> <em class="sport">${SPORTS[t.fav.league]}</em> <small>${esc(t.record)}</small><span class="${p.live ? 'live' : ''}">${esc(line)}</span></div></a><button type="button" class="grip" aria-label="Move ${esc(t.short)} ${SPORTS[t.fav.league]}: drag, or use arrow keys">⠿</button></div>`;
}

export default function home() {
  const shortcuts = [['nfl', 'NFL'], ['nba', 'NBA'], ['mlb', 'MLB'], ['nhl', 'NHL'], ['soccer', 'Soccer'], ['cfb', 'College FB'], ['cbb', 'College BB']];
  const recent = prefs.recent();
  return {
    title: 'Home',
    mounted() {
      const box = document.querySelector('[data-slot=teams]');
      sortable(box, (keys) => {
        prefs.reorderTeams(keys);
        box.lastHtml = null; // the next refresh redraws in the saved order
        const season = document.querySelector('[data-slot=season]');
        const rows = new Map([...season.querySelectorAll('[data-team]')].map((r) => [r.dataset.team, r]));
        keys.forEach((k) => rows.has(k) && season.append(rows.get(k)));
        season.lastHtml = null;
      });
    },
    html: `<nav class="shortcuts" aria-label="League shortcuts">${shortcuts.map(([k, l]) => `<a href="#/league/${k}">${l}</a>`).join('')}</nav>
      ${ad('banner')}
      <div class="layout"><div>
        ${section('Featured games', 'featured', '', 'game', 3)}
        ${section('My teams', 'teams', '#/favorites', 'tile', 4)}
        ${section('Live now', 'live', '', 'game', 2)}
        ${section("Today's upcoming games", 'today', '#/upcoming', 'game', 3)}
        ${section("Today's final scores", 'finals', '', 'game', 3)}
        ${section('Game recaps', 'recaps', '', 'wide', 1)}
        ${ad('in-content')}
        ${section('Featured highlights', 'clips', '#/highlights', 'video', 3)}
        ${section('Top stories', 'news', '#/news', 'news', 4)}
      </div>
      <aside class="side-col">
        <section class="card panel"><h2>Season check</h2><div data-slot="season">${empty('Loading…')}</div></section>
        <section class="card panel"><h2>Recently viewed</h2>${recent.length ? recent.map((g) => `<a class="row" href="#/game/${esc(g.league)}/${esc(g.id)}"><span>${esc(g.label)}</span><small>${esc(LEAGUES[g.league]?.label)}</small></a>`).join('') : empty('Games you open show up here.')}</section>
        <a class="card panel promo" href="#/talk"><h2>${icon('chat')} Talk sports</h2><p>Ask about your teams and get something to say.</p></a>
        ${ad('sidebar')}
      </aside></div>`,
    sections: {
      async featured() {
        const list = (await today()).sort((a, b) => score(b) - score(a) || byStart(a, b)).slice(0, 3);
        return gameGrid(list, 'No games on the board today.', true);
      },
      async teams() {
        if (!prefs.teams().length) return empty('Follow a team to see it here.');
        return `<div class="grid tiles">${(await favorites()).map(teamTile).join('')}</div>`;
      },
      async season() {
        if (!prefs.teams().length) return empty('Follow a team to see how it’s doing.');
        return (await favorites()).map(seasonRow).join('');
      },
      async live() {
        return gameGrid((await today()).filter((g) => g.state === 'in').sort(mineFirst), 'Nothing is live right now.');
      },
      async today() {
        return gameGrid((await today()).filter((g) => g.state === 'pre' && !g.called).sort(mineFirst), 'No more games scheduled today.');
      },
      async finals() {
        return gameGrid((await today()).filter((g) => g.state === 'post').sort(mineFirst), 'No finished games yet today.');
      },
      async recaps() {
        const leagues = dedupe([...prefs.leagues(), ...prefs.teams().map((t) => t.league)], (x) => x);
        // A week back, so weekly teams still show. Your teams first, then newest.
        const list = (await boards(leagues.length ? leagues : ['nfl', 'nba', 'mlb', 'nhl'], -6))
          .filter((g) => g.state === 'post' && g.recap)
          .sort((a, b) => mine(b) - mine(a) || b.date - a.date).slice(0, 6);
        if (!list.length) return empty('No recaps from the past week.');
        return `<div class="card panel">${list.map((g) => `<a class="row" href="#/game/${g.league}/${esc(g.id)}"><span>${esc(g.recap)}<small class="rec">${esc(`${g.away.abbr} ${g.away.score}, ${g.home.abbr} ${g.home.score} · ${dayLabel(g.date)} · ${LEAGUES[g.league].label}`)}</small></span></a>`).join('')}</div>`;
      },
      async clips() {
        const leagues = dedupe(prefs.teams().map((t) => t.league), (x) => x);
        const all = await gather((leagues.length ? leagues : ['nfl', 'nba']).map(highlights));
        const names = prefs.teams().map((t) => t.short.toLowerCase());
        const rank = (v) => (names.some((n) => `${v.title} ${v.channel}`.toLowerCase().includes(n)) ? 1 : 0);
        const list = all.sort((a, b) => rank(b) - rank(a) || b.date - a.date).slice(0, 3);
        return list.length ? `<div class="grid videos">${list.map((v) => videoCard(v)).join('')}</div>` : empty('No highlights available right now.');
      },
      async news() {
        return newsList(await headlines(prefs.leagues().length ? prefs.leagues() : ['nfl', 'nba'], 6));
      },
    },
  };
}
