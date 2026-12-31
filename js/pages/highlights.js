import { LEAGUES } from '../espn.js';
import { highlights, HIGHLIGHT_LEAGUES } from '../clips.js';
import { gather } from '../data.js';
import { prefs } from '../store.js';
import { esc, chips, videoCard, empty, skeleton, ad } from '../ui.js';

const filter = { league: 'all', team: 'all', shown: 12 };

export default function highlightsPage() {
  const teams = prefs.teams();
  return {
    title: 'Highlights',
    html: `<div class="page-head"><h1>Highlights</h1><small>Official league and team channels on YouTube.</small></div>
      <div class="filters">
        ${chips('league', [['all', 'All leagues'], ...HIGHLIGHT_LEAGUES.map((k) => [k, LEAGUES[k].label])], filter.league)}
        <div class="controls"><select data-filter="team" aria-label="Team filter"><option value="all">All teams</option>${teams.map((t) => `<option value="${t.league}:${esc(t.id)}" ${filter.team === `${t.league}:${t.id}` ? 'selected' : ''}>${esc(t.name)}</option>`).join('')}</select></div>
      </div>
      <div data-slot="list">${skeleton(6, 'video')}</div>`,
    filter,
    sections: {
      async list() {
        const team = teams.find((t) => `${t.league}:${t.id}` === filter.team);
        const leagues = team ? [team.league] : filter.league === 'all' ? HIGHLIGHT_LEAGUES : [filter.league];
        let list = (await gather(leagues.map(highlights))).sort((a, b) => b.date - a.date);
        if (team) list = list.filter((v) => `${v.title} ${v.channel}`.toLowerCase().includes(team.short.toLowerCase()));
        if (!list.length) return empty('No highlights available for that choice right now.');
        const names = teams.map((t) => t.short.toLowerCase());
        const first = list.find((v) => names.some((n) => `${v.title} ${v.channel}`.toLowerCase().includes(n))) || list[0];
        const rest = list.filter((v) => v !== first);
        return `${videoCard(first, true)}${ad('in-content')}<div class="grid videos">${rest.slice(0, filter.shown).map((v) => videoCard(v)).join('')}</div>
          ${rest.length > filter.shown ? '<p class="center"><button class="btn" data-act="more">Show more</button></p>' : ''}`;
      },
    },
  };
}
