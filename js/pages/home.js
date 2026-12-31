import { LEAGUES, gameDetail } from '../espn.js';
import { prefs } from '../store.js';
import { sortable } from '../reorder.js';
import { talkingPoints } from '../talk.js';
import { boards, favorites, mine, byStart, dedupe } from '../data.js';
import { esc, img, section, gameGrid, empty, ad, statusText, dayLabel } from '../ui.js';

// Only the leagues your teams play in: Home is about your teams.
const myLeagues = () => dedupe(prefs.teams().map((t) => t.league), (x) => x);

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

const SPORTS = { nfl: 'Football', nba: 'Basketball', mlb: 'Baseball', nhl: 'Hockey', mls: 'Soccer', epl: 'Soccer', cfb: 'College football', cbb: 'College basketball' };
function teamTile(t) {
  const p = talkingPoints(t);
  const g = p.live || (p.next && p.next.date - Date.now() < 30 * 864e5 ? p.next : p.last);
  const home = g && g.home.id === t.teamId;
  const them = g && (home ? g.away : g.home);
  const line = !g ? 'No games listed' : `${home ? 'vs' : '@'} ${them.name} · ${g.state === 'post' ? `${g.detail} ${(home ? g.home : g.away).score}-${them.score}` : statusText(g)}`;
  const [word, tone] = verdict(t.fav.league, t.record);
  return `<div class="sortable" data-sort="${t.fav.league}:${esc(t.fav.id)}"><a class="card tile ${p.live ? 'glow is-live' : ''}" style="--team:${t.color}" href="#/team/${t.fav.league}/${esc(t.teamId)}">
    ${img(t.logo, 'logo mid')}<div><strong>${esc(t.short)}</strong> <em class="sport">${SPORTS[t.fav.league]}</em> <small>${esc(t.record)}${t.record ? ` <b class="verdict ${tone}">${word}</b>` : ''}</small><span class="${p.live ? 'live' : ''}">${esc(line)}</span></div></a><button type="button" class="grip" aria-label="Move ${esc(t.short)} ${SPORTS[t.fav.league]}: drag, or use arrow keys">⠿</button></div>`;
}

export default function home() {
  return {
    title: 'Home',
    mounted() {
      const box = document.querySelector('[data-slot=teams]');
      sortable(box, (keys) => {
        prefs.reorderTeams(keys);
        box.lastHtml = null; // the next refresh redraws in the saved order
      });
    },
    html: `<div data-slot="live"></div>
      ${section('Catch up', 'recaps', '', 'wide', 1)}
      ${section('My teams', 'teams', '#/favorites', 'tile', 4)}
      <p><a href="#/upcoming">All games and schedules</a></p>
      ${ad('in-content')}`,
    sections: {
      async teams() {
        if (!prefs.teams().length) return empty('Follow a team to see it here.');
        return `<div class="grid tiles">${(await favorites()).map(teamTile).join('')}</div>`;
      },
      // Shown only while one of your teams is playing.
      async live() {
        const list = (await boards(myLeagues())).filter((g) => g.state === 'in' && mine(g)).sort(byStart);
        return list.length ? `<section class="block"><header><h2>Live now</h2></header>${gameGrid(list)}</section>` : '';
      },
      async recaps() {
        // A week back, so weekly teams still show.
        const list = (await boards(myLeagues(), -6))
          .filter((g) => g.state === 'post' && g.recap && mine(g))
          .sort((a, b) => b.date - a.date);
        // One game per team: the latest is the one people ask about.
        const seen = new Set();
        const latest = list.filter((g) => {
          const keys = [g.home, g.away].filter((t) => prefs.isTeam(g.league, t.id)).map((t) => `${g.league}:${t.id}`);
          const fresh = keys.some((k) => !seen.has(k));
          keys.forEach((k) => seen.add(k));
          return fresh;
        });
        // The result and top players, from the game page's data. If that fails, the score line still shows.
        const facts = await Promise.all(latest.map((g) => gameDetail(g.league, g.id).then((d) => d.know, () => [])));
        if (!list.length) return empty('No recaps for your teams in the past week.');
        return `<div class="card panel">${latest.map((g, i) => {
          const [result = `${g.away.name} ${g.away.score}, ${g.home.name} ${g.home.score}.`, ...stars] = facts[i];
          return `<a class="row catch" href="#/game/${g.league}/${esc(g.id)}"><span><strong>${esc(result)}</strong>${stars.length ? `<span>${esc(stars.join(' '))}</span>` : ''}<small class="rec">${esc(`${dayLabel(g.date)} · ${LEAGUES[g.league].label} · ${g.recap}`)}</small></span></a>`;
        }).join('')}</div>`;
      },
    },
  };
}
