import { LEAGUES } from '../espn.js';
import { prefs } from '../store.js';
import { highlights } from '../clips.js';
import { talkingPoints } from '../talk.js';
import { boards, favorites, headlines, gather, mine, byStart, dedupe } from '../data.js';
import { esc, img, section, gameGrid, newsList, videoCard, empty, ad, statusText, icon } from '../ui.js';

// Today's boards for the leagues you follow, plus any favorite team playing today.
const today = () => {
  const leagues = dedupe([...prefs.leagues(), ...prefs.teams().map((t) => t.league)], (x) => x);
  return boards(leagues.length ? leagues : ['nfl', 'nba', 'mlb', 'nhl']);
};
// Live first, then your teams, then ranked matchups.
const score = (g) => (g.state === 'in' ? 100 : 0) + (mine(g) ? 50 : 0) + (g.home.rank || g.away.rank ? 10 : 0) + (g.state === 'pre' ? 5 : 0);

function teamTile(t) {
  const p = talkingPoints(t);
  const g = p.live || (p.next && p.next.date - Date.now() < 30 * 864e5 ? p.next : p.last);
  const home = g && g.home.id === t.teamId;
  const them = g && (home ? g.away : g.home);
  const line = !g ? 'No games listed' : `${home ? 'vs' : '@'} ${them.name} · ${g.state === 'post' ? `${g.detail} ${(home ? g.home : g.away).score}-${them.score}` : statusText(g)}`;
  return `<a class="card tile glow ${p.live ? 'is-live' : ''}" style="--team:${t.color}" href="#/team/${t.fav.league}/${esc(t.teamId)}">
    ${img(t.logo, 'logo mid')}<div><strong>${esc(t.short)}</strong> <small>${esc(t.record)}</small><span class="${p.live ? 'live' : ''}">${esc(line)}</span></div></a>`;
}

export default function home() {
  const shortcuts = [['nfl', 'NFL'], ['nba', 'NBA'], ['mlb', 'MLB'], ['nhl', 'NHL'], ['soccer', 'Soccer'], ['cfb', 'College FB'], ['cbb', 'College BB']];
  const recent = prefs.recent();
  return {
    title: 'Home',
    html: `<nav class="shortcuts" aria-label="League shortcuts">${shortcuts.map(([k, l]) => `<a href="#/league/${k}">${l}</a>`).join('')}</nav>
      ${ad('banner')}
      <div class="layout"><div>
        ${section('Featured games', 'featured', '', 'game', 3)}
        ${section('My teams', 'teams', '#/favorites', 'tile', 4)}
        ${section('Live now', 'live', '', 'game', 2)}
        ${section("Today's upcoming games", 'today', '#/upcoming', 'game', 3)}
        ${ad('in-content')}
        ${section('Featured highlights', 'clips', '#/highlights', 'video', 3)}
        ${section('Top stories', 'news', '#/news', 'news', 4)}
      </div>
      <aside class="side-col">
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
      async live() {
        return gameGrid((await today()).filter((g) => g.state === 'in').slice(0, 9), 'Nothing is live right now.');
      },
      async today() {
        return gameGrid((await today()).filter((g) => g.state === 'pre' && !g.called).sort((a, b) => mine(b) - mine(a) || byStart(a, b)).slice(0, 6), 'No more games scheduled today.');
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
