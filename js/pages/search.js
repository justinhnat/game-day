import { LEAGUES, teamList } from '../espn.js';
import { boards, headlines, gather } from '../data.js';
import { esc, img, empty, favButton, gameGrid, newsList } from '../ui.js';

const filter = { q: '' };

export default function search() {
  return {
    title: 'Search',
    html: `<div class="page-head"><h1>Search</h1></div>
      <input class="searchbox" type="search" data-filter="q" value="${esc(filter.q)}" placeholder="Search teams, today's games and headlines" aria-label="Search" autofocus>
      <div data-slot="results"></div>`,
    filter,
    sections: {
      async results() {
        const q = filter.q.trim().toLowerCase();
        if (q.length < 2) return empty('Type at least two letters.');
        const has = (s) => s.toLowerCase().includes(q);
        const all = Object.keys(LEAGUES);
        const [teams, games, stories] = await Promise.all([
          gather(all.map(teamList)), boards(all).catch(() => []), headlines(all, 200).catch(() => []),
        ]);
        const t = teams.filter((x) => has(x.name) || x.abbr.toLowerCase() === q).slice(0, 24);
        const g = games.filter((x) => has(`${x.home.full} ${x.away.full}`)).slice(0, 9);
        const n = stories.filter((x) => has(`${x.title} ${x.summary}`)).slice(0, 8);
        if (!t.length && !g.length && !n.length) return empty('Nothing found.');
        return `${t.length ? `<h2 class="day">Teams</h2><div class="grid tiles">${t.map((x) => `<div class="card tile">${img(x.logo, 'logo mid')}<div><a href="#/team/${x.league}/${esc(x.id)}"><strong>${esc(x.name)}</strong></a><small>${esc(LEAGUES[x.league].label)}</small></div>${favButton(x)}</div>`).join('')}</div>` : ''}
          ${g.length ? `<h2 class="day">Today's games</h2>${gameGrid(g)}` : ''}
          ${n.length ? `<h2 class="day">Headlines</h2>${newsList(n)}` : ''}`;
      },
    },
  };
}
