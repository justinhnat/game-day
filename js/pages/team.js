import { LEAGUES, teamBundle } from '../espn.js';
import { talkingPoints } from '../talk.js';
import { upcomingOnly } from '../data.js';
import { esc, img, section, gameGrid, newsList, favButton } from '../ui.js';

export default function team(lg, id) {
  if (!Object.hasOwn(LEAGUES, lg) || !/^\w+$/.test(id)) return null;
  const data = () => teamBundle({ league: lg, id });
  return {
    title: 'Team',
    html: `<a class="back" href="#/league/${lg}">← ${esc(LEAGUES[lg].label)}</a><div data-slot="head"><div class="skel board"></div></div>
      ${section('Upcoming', 'next', '#/upcoming', 'game', 3)}${section('Recent results', 'last', '', 'game', 3)}${section('In the news', 'news', '', 'news', 2)}`,
    sections: {
      async head() {
        const t = await data();
        const p = talkingPoints(t);
        const saved = { league: lg, id: t.teamId, name: t.name, short: t.short, logo: t.logo };
        return `<div class="card team-head" style="--team:${t.color}">${img(t.logo, 'logo huge')}<div><h1>${esc(t.name)}</h1>
          <p class="muted">${t.record ? `${p.quiet ? 'Last listed record' : 'Record'} <b>${esc(t.record)}</b>` : 'Record unavailable'}${t.standing && !p.quiet ? ` · ${esc(t.standing)}` : ''}</p></div>${favButton(saved)}
          <ul>${[p.score, ...p.lines].filter(Boolean).map((l) => `<li>${esc(l)}</li>`).join('')}</ul></div>`;
      },
      async next() { return gameGrid((await data()).games.filter(upcomingOnly).slice(0, 6), 'No games scheduled yet.'); },
      async last() { return gameGrid((await data()).games.filter((g) => g.state === 'post' && !g.called).slice(-6).reverse(), 'No finished games listed.'); },
      async news() { return newsList((await data()).news.slice(0, 6), 'No recent stories about this team.'); },
    },
  };
}
