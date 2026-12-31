import { LEAGUES, teamList } from '../espn.js';
import { highlights } from '../clips.js';
import { boards, headlines, gather, byStart, upcomingOnly } from '../data.js';
import { esc, img, section, gameGrid, newsList, videoCard, empty, favButton, ad } from '../ui.js';
import { prefs } from '../store.js';

export default function league(key) {
  const leagues = key === 'soccer' ? ['mls', 'epl'] : [key];
  if (!leagues.every((l) => Object.hasOwn(LEAGUES, l))) return null;
  const title = key === 'soccer' ? 'Soccer' : LEAGUES[key].label;
  return {
    title,
    html: `<div class="page-head"><h1>${esc(title)}</h1><div>${leagues.map((l) => {
      const on = prefs.leagues().includes(l);
      return `<button class="btn small ${on ? 'on' : ''}" data-act="league" data-k="${l}" aria-pressed="${on}">${on ? '✓ On your home page' : 'Add to home page'}${leagues.length > 1 ? `: ${LEAGUES[l].label}` : ''}</button>`;
    }).join(' ')}</div></div>
      ${section('Scores today', 'scores', '', 'game', 6)}
      ${section('Coming up this week', 'next', '#/upcoming', 'game', 3)}
      ${ad('in-content')}
      ${section('Highlights', 'clips', '#/highlights', 'video', 3)}
      ${section('News', 'news', '', 'news', 4)}
      ${section('Teams', 'teams', '', 'tile', 8)}`,
    sections: {
      async scores() { return gameGrid((await boards(leagues)).sort(byStart), 'No games today.'); },
      async next() {
        const tomorrow = new Date().setHours(24, 0, 0, 0);
        return gameGrid((await boards(leagues, 7)).filter((g) => upcomingOnly(g) && g.date >= tomorrow).sort(byStart), 'No games listed for the next 7 days.');
      },
      async clips() {
        const list = (await gather(leagues.map(highlights))).sort((a, b) => b.date - a.date).slice(0, 6);
        return list.length ? `<div class="grid videos">${list.map((v) => videoCard(v)).join('')}</div>` : empty('No highlights available right now.');
      },
      async news() { return newsList(await headlines(leagues, 8)); },
      async teams() {
        const list = await gather(leagues.map(teamList));
        return `<div class="grid tiles">${list.map((t) => `<div class="card tile ${prefs.isTeam(t.league, t.id) ? 'glow' : ''}">${img(t.logo, 'logo mid')}<div><a href="#/team/${t.league}/${esc(t.id)}"><strong>${esc(t.name)}</strong></a></div>${favButton(t)}</div>`).join('')}</div>`;
      },
    },
  };
}
