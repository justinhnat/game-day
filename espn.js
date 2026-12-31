// Data adapter: the only file that knows ESPN's shapes. Swap sources here.
const HOSTS = ['https://site.api.espn.com', '/espn']; // direct, then same-origin rewrite (vercel.json)

export const LEAGUES = {
  nfl: { label: 'NFL',        path: 'football/nfl' },
  cfb: { label: 'College FB', path: 'football/college-football' },
  nba: { label: 'NBA',        path: 'basketball/nba' },
  cbb: { label: 'College BB', path: 'basketball/mens-college-basketball' },
  mlb: { label: 'MLB',        path: 'baseball/mlb' },
  nhl: { label: 'NHL',        path: 'hockey/nhl' },
  mls: { label: 'MLS',        path: 'soccer/usa.1', soccer: true },
};

async function get(path) {
  let error;
  for (const host of HOSTS) {
    try {
      const res = await fetch(host + path);
      if (res.ok) return await res.json();
      error = new Error(`ESPN answered ${res.status}`);
    } catch (e) { error = e; }
  }
  throw error;
}
const site = (lg, rest) => get(`/apis/site/v2/sports/${LEAGUES[lg].path}/${rest}`);

export function normalizeGame(e, lg) {
  const c = e.competitions?.[0];
  if (!c) return null;
  const status = c.status || e.status || {};
  const side = (s) => {
    const x = c.competitors.find((t) => t.homeAway === s) || {};
    const t = x.team || {};
    const score = typeof x.score === 'object' ? x.score?.displayValue : x.score;
    return {
      id: String(t.id ?? x.id ?? ''),
      name: t.shortDisplayName || t.displayName || t.abbreviation || 'TBD',
      logo: t.logo || t.logos?.[0]?.href || '',
      score: score ?? '',
      winner: !!x.winner,
      rank: x.curatedRank?.current <= 25 ? x.curatedRank.current : null,
    };
  };
  const tv = (c.broadcasts || []).flatMap((b) => b.names || [b.media?.shortName]).filter(Boolean);
  return {
    id: String(e.id), league: lg, date: new Date(e.date),
    state: status.type?.state || 'pre',
    detail: status.type?.shortDetail || '',
    timeTBD: e.timeValid === false || c.timeValid === false,
    called: ['STATUS_POSTPONED', 'STATUS_CANCELED'].includes(status.type?.name),
    tv: [...new Set(tv)].join(', '),
    home: side('home'), away: side('away'),
  };
}
const games = (json, lg) => (json.events || []).map((e) => normalizeGame(e, lg)).filter(Boolean);

export async function teamBundle(fav) {
  const { league: lg, id } = fav;
  const soccer = LEAGUES[lg].soccer;
  const [info, sched, extra, news] = await Promise.allSettled([
    site(lg, `teams/${id}`),
    site(lg, `teams/${id}/schedule`),
    soccer ? site(lg, `teams/${id}/schedule?fixture=true`) : Promise.resolve({ events: [] }),
    site(lg, `news?team=${id}&limit=12`),
  ]);
  if (info.status === 'rejected') throw info.reason;
  const team = info.value.team;
  const all = new Map();
  const add = (list) => list.forEach((g) => all.set(g.id, g));
  for (const s of [sched, extra]) if (s.status === 'fulfilled') add(games(s.value, lg));
  // In the postseason the default schedule can hold no finished games yet.
  if (!soccer && ![...all.values()].some((g) => g.state === 'post')) {
    try { add(games(await site(lg, `teams/${id}/schedule?seasontype=2`), lg)); } catch {}
  }
  add(games({ events: team.nextEvent || [] }, lg).filter((g) => !all.has(g.id)));
  const nickname = team.shortDisplayName || team.name;
  const words = [nickname, team.name, team.displayName].filter(Boolean).map((w) => w.toLowerCase());
  return {
    fav,
    teamId: String(team.id),
    name: team.displayName,
    short: nickname,
    color: /^[0-9a-f]{6}$/i.test(team.color) ? `#${team.color}` : '#3b82f6',
    logo: team.logos?.[0]?.href || '',
    record: team.record?.items?.[0]?.summary || sched.value?.team?.recordSummary || '',
    standing: team.standingSummary || sched.value?.team?.standingSummary || '',
    games: [...all.values()].sort((a, b) => a.date - b.date),
    news: (news.value?.articles || [])
      .filter((a) => words.some((w) => `${a.headline} ${a.description}`.toLowerCase().includes(w)))
      .slice(0, 3)
      .map((a) => ({ title: a.headline, url: a.links?.web?.href || '', date: new Date(a.published) })),
  };
}
