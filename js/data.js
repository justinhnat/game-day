// Shared loaders used by several pages. A league that fails is skipped, not faked.
import { scoreboard, teamBundle, news } from './espn.js';
import { prefs } from './store.js';

export async function gather(jobs) {
  const results = await Promise.allSettled(jobs);
  if (results.length && results.every((r) => r.status === 'rejected')) throw results[0].reason;
  return results.flatMap((r) => (r.status === 'fulfilled' ? r.value : []));
}
export const boards = (leagues, days = 0) => gather(leagues.map((lg) => scoreboard(lg, days)));
export const favorites = () => gather(prefs.teams().map((t) => teamBundle(t).then((b) => [b])));

export async function headlines(leagues, limit = 8) {
  const all = await gather(leagues.map((lg) => news(lg)));
  return dedupe(all, (a) => a.url).sort((a, b) => b.date - a.date).slice(0, limit);
}
export const dedupe = (list, key) => [...new Map(list.map((x) => [key(x), x])).values()];
export const byStart = (a, b) => a.date - b.date;
export const mine = (g) => prefs.isTeam(g.league, g.home.id) || prefs.isTeam(g.league, g.away.id);
export const upcomingOnly = (g) => g.state !== 'post' && !g.called && g.date > Date.now() - 6 * 36e5;
