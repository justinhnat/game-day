import { LEAGUES } from '../espn.js';
import { boards, favorites, gather, dedupe, byStart, mine, upcomingOnly } from '../data.js';
import { prefs } from '../store.js';
import { esc, chips, scoreCard, empty, dayLabel, skeleton } from '../ui.js';

const filter = { league: 'all', team: 'all', q: '' };

export default function upcoming() {
  // A week of league schedules, plus 30 days for the teams you follow.
  const load = () => gather([
    boards(Object.keys(LEAGUES), 7),
    prefs.teams().length ? favorites().then((ts) => ts.flatMap((t) => t.games.filter((g) => g.date < Date.now() + 30 * 864e5))) : Promise.resolve([]),
  ]).then((all) => dedupe(all.filter(upcomingOnly), (g) => g.league + g.id).sort(byStart));
  const teams = prefs.teams();
  return {
    title: 'Upcoming',
    html: `<div class="page-head"><h1>Upcoming</h1><small>Times are shown in your local time zone.</small></div>
      <nav class="shortcuts" aria-label="League pages">${[['nfl', 'NFL'], ['nba', 'NBA'], ['mlb', 'MLB'], ['nhl', 'NHL'], ['soccer', 'Soccer'], ['cfb', 'College FB'], ['cbb', 'College BB']].map(([k, l]) => `<a href="#/league/${k}">${l} scores</a>`).join('')}</nav>
      <div class="filters">
        ${chips('league', [['all', 'All leagues'], ...Object.entries(LEAGUES).map(([k, l]) => [k, l.label])], filter.league)}
        <div class="controls">
          <select data-filter="team" aria-label="Team filter"><option value="all">All teams</option><option value="mine" ${filter.team === 'mine' ? 'selected' : ''}>My teams</option>${teams.map((t) => `<option value="${t.league}:${esc(t.id)}" ${filter.team === `${t.league}:${t.id}` ? 'selected' : ''}>${esc(t.name)}</option>`).join('')}</select>
          <input type="search" data-filter="q" value="${esc(filter.q)}" placeholder="Search teams or TV channel" aria-label="Search games">
        </div>
      </div>
      <div data-slot="list">${skeleton(6)}</div>`,
    filter,
    sections: {
      async list() {
        const q = filter.q.trim().toLowerCase();
        const list = (await load()).filter((g) => (filter.league === 'all' || g.league === filter.league)
          && (filter.team === 'all' || (filter.team === 'mine' ? mine(g) : [g.home.id, g.away.id].some((id) => `${g.league}:${id}` === filter.team)))
          && (!q || `${g.home.full} ${g.away.full} ${g.home.abbr} ${g.away.abbr} ${g.tv}`.toLowerCase().includes(q)));
        if (!list.length) return empty('No games match those filters.');
        const days = new Map();
        for (const g of list.slice(0, 150)) {
          const key = dayLabel(g.date);
          if (!days.has(key)) days.set(key, []);
          days.get(key).push(g);
        }
        return [...days].map(([day, gs]) => `<h2 class="day">${esc(day)}</h2><div class="grid games">${gs.map((g) => scoreCard(g)).join('')}</div>`).join('')
          + (list.length > 150 ? empty('Showing the first 150 games. Use the filters to narrow it down.') : '');
      },
    },
  };
}
