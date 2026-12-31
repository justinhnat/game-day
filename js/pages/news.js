import { LEAGUES } from '../espn.js';
import { headlines } from '../data.js';
import { prefs } from '../store.js';
import { chips, newsList, skeleton, ad } from '../ui.js';

const filter = { league: 'mine' };

export default function newsPage() {
  return {
    title: 'News',
    html: `<div class="page-head"><h1>News</h1><small>Headlines and summaries from ESPN. Each story opens on espn.com.</small></div>
      <div class="filters">${chips('league', [['mine', 'My leagues'], ...Object.entries(LEAGUES).map(([k, l]) => [k, l.label])], filter.league)}</div>
      ${ad('in-content')}<div data-slot="list">${skeleton(6, 'news')}</div>`,
    filter,
    sections: {
      async list() {
        const leagues = filter.league === 'mine' ? prefs.leagues() : [filter.league];
        return newsList(await headlines(leagues.length ? leagues : ['nfl'], 30));
      },
    },
  };
}
