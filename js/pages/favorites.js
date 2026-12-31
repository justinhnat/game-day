import { LEAGUES } from '../espn.js';
import { favorites, byStart, upcomingOnly } from '../data.js';
import { prefs } from '../store.js';
import { esc, img, empty, favButton, gameGrid, section } from '../ui.js';

export default function favoritesPage() {
  const teams = prefs.teams();
  return {
    title: 'Favorites',
    html: `<div class="page-head"><h1>Favorites</h1><small>Saved in this browser only.</small></div>
      <section class="block"><header><h2>Teams</h2><a href="#/search">Add a team</a></header>
        ${teams.length ? `<div class="grid tiles">${teams.map((t) => `<div class="card tile glow">${img(t.logo, 'logo mid')}<div><a href="#/team/${t.league}/${esc(t.id)}"><strong>${esc(t.name)}</strong></a><small>${esc(LEAGUES[t.league].label)}</small></div>${favButton(t)}</div>`).join('')}</div>` : empty('You are not following any teams.')}</section>
      <section class="block"><header><h2>Leagues on your home page</h2></header><div class="chips wrap">${Object.entries(LEAGUES).map(([k, l]) => {
      const on = prefs.leagues().includes(k);
      return `<button class="chip ${on ? 'on' : ''}" data-act="league" data-k="${k}" aria-pressed="${on}">${esc(l.label)}</button>`;
    }).join('')}</div></section>
      ${section('Next games for your teams', 'next', '#/upcoming', 'game', 3)}
      <p><button class="btn" data-act="reset">Reset to the Philly and Penn State defaults</button></p>`,
    sections: {
      async next() {
        if (!teams.length) return empty('Follow a team to see its schedule.');
        const list = (await favorites()).flatMap((t) => t.games.filter(upcomingOnly).slice(0, 2)).sort(byStart);
        return gameGrid(list, 'No games scheduled yet.');
      },
    },
  };
}
