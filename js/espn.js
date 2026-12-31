// Data layer: the only file that knows ESPN's shapes. Swap sources here.
const HOSTS = ['https://site.api.espn.com', '/espn']; // direct, then same-origin rewrite (vercel.json)

export const LEAGUES = {
  nfl: { label: 'NFL',            path: 'football/nfl' },
  nba: { label: 'NBA',            path: 'basketball/nba' },
  mlb: { label: 'MLB',            path: 'baseball/mlb' },
  nhl: { label: 'NHL',            path: 'hockey/nhl' },
  mls: { label: 'MLS',            path: 'soccer/usa.1', soccer: true },
  epl: { label: 'Premier League', path: 'soccer/eng.1', soccer: true },
  cfb: { label: 'College FB',     path: 'football/college-football' },
  cbb: { label: 'College BB',     path: 'basketball/mens-college-basketball' },
};

const MIN = 6e4;
const cache = new Map();   // path -> { at, data }
const pending = new Map(); // path -> promise, so two sections never fetch the same thing twice
export const health = { staleSince: null };

async function download(path) {
  const failures = [];
  for (const host of HOSTS) {
    const via = host.startsWith('http') ? 'direct' : 'fallback';
    try {
      const res = await fetch(host + path, { signal: AbortSignal.timeout(9000) });
      if (res.ok) return await res.json();
      failures.push(`${via}: ESPN answered ${res.status}`);
    } catch (e) { failures.push(`${via}: ${e.name === 'TimeoutError' ? 'timed out' : e.message}`); }
  }
  throw new Error(failures.join('; '));
}

function get(path, ttl) {
  const hit = cache.get(path);
  if (hit && Date.now() - hit.at < ttl) return Promise.resolve(hit.data);
  if (pending.has(path)) return pending.get(path);
  const job = download(path).then((data) => {
    cache.set(path, { at: Date.now(), data });
    health.staleSince = null;
    return data;
  }).catch((e) => {
    if (!hit) throw e;
    health.staleSince = hit.at; // keep showing the last good copy, and say so
    return hit.data;
  }).finally(() => pending.delete(path));
  pending.set(path, job);
  return job;
}
const site = (lg, rest, ttl) => get(`/apis/site/v2/sports/${LEAGUES[lg].path}/${rest}`, ttl);

const logoOf = (t) => t?.logo || t?.logos?.[0]?.href || '';
const colorOf = (c) => (/^[0-9a-f]{6}$/i.test(c) ? `#${c}` : '#3b82f6');

export function normalizeGame(e, lg) {
  const c = e.competitions?.[0];
  if (!c) return null;
  const status = c.status || e.status || {};
  const side = (s) => {
    const x = c.competitors?.find((t) => t.homeAway === s) || {};
    const t = x.team || {};
    const score = typeof x.score === 'object' ? x.score?.displayValue : x.score;
    return {
      id: String(t.id ?? x.id ?? ''),
      name: t.shortDisplayName || t.displayName || t.abbreviation || 'TBD',
      full: t.displayName || t.shortDisplayName || 'TBD',
      abbr: t.abbreviation || '',
      logo: logoOf(t),
      color: colorOf(t.color),
      score: score ?? '',
      winner: !!x.winner,
      record: x.records?.[0]?.summary || x.record?.[0]?.summary || x.record?.[0]?.displayValue || '',
      lines: (x.linescores || []).map((l) => l.displayValue ?? l.value ?? ''),
      rank: x.curatedRank?.current <= 25 ? x.curatedRank.current : null,
    };
  };
  const tv = (c.broadcasts || []).flatMap((b) => b.names || [b.media?.shortName]).filter(Boolean);
  return {
    id: String(e.id), league: lg, date: new Date(c.date || e.date),
    state: status.type?.state || 'pre',
    detail: status.type?.shortDetail || status.type?.detail || '',
    timeTBD: e.timeValid === false || c.timeValid === false,
    called: ['STATUS_POSTPONED', 'STATUS_CANCELED'].includes(status.type?.name),
    tv: [...new Set(tv)].join(', '),
    venue: c.venue?.fullName || '',
    recap: (c.headlines || []).find((h) => h.type === 'Recap')?.shortLinkText || '',
    home: side('home'), away: side('away'),
  };
}
const games = (json, lg) => (json.events || []).map((e) => normalizeGame(e, lg)).filter(Boolean);

export const ymd = (d) => `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}`;

// days = 0 means today only; negative looks back.
export async function scoreboard(lg, days = 0) {
  const from = new Date();
  const on = (offset) => ymd(new Date(from.getTime() + offset * 864e5));
  const load = async (dates) => games(await site(lg, `scoreboard?dates=${dates}&limit=200`, days ? 10 * MIN : 25e3), lg);
  if (!days) return load(on(0));
  const first = Math.min(0, days);
  try {
    return await load(`${on(first)}-${on(Math.max(0, days))}`);
  } catch {
    // ESPN sometimes rejects date ranges (seen on soccer), so ask one day at a time.
    const results = await Promise.allSettled(Array.from({ length: Math.abs(days) + 1 }, (_, i) => load(on(first + i))));
    if (results.every((r) => r.status === 'rejected')) throw results[0].reason;
    return results.flatMap((r) => (r.status === 'fulfilled' ? r.value : []));
  }
}

export async function teamList(lg) {
  const json = await site(lg, 'teams?limit=1000', 24 * 60 * MIN);
  return (json.sports?.[0]?.leagues?.[0]?.teams || []).map(({ team }) => ({
    league: lg, id: String(team.id), name: team.displayName, short: team.shortDisplayName || team.name,
    abbr: team.abbreviation || '', logo: logoOf(team),
  }));
}

const article = (a) => ({
  title: a.headline || '', summary: a.description || '', url: a.links?.web?.href || '',
  image: a.images?.[0]?.url || '', date: new Date(a.published), source: 'ESPN',
});
export async function news(lg, teamId) {
  const json = await site(lg, `news?limit=12${teamId ? `&team=${encodeURIComponent(teamId)}` : ''}`, 10 * MIN);
  return (json.articles || []).map((a) => ({ ...article(a), league: lg })).filter((a) => a.title && a.url);
}

export async function teamBundle(fav) {
  const { league: lg, id } = fav;
  const soccer = LEAGUES[lg].soccer;
  const [info, sched, extra, feed] = await Promise.allSettled([
    site(lg, `teams/${id}`, 5 * MIN),
    site(lg, `teams/${id}/schedule`, 5 * MIN),
    soccer ? site(lg, `teams/${id}/schedule?fixture=true`, 5 * MIN) : Promise.resolve({ events: [] }),
    news(lg, id),
  ]);
  // The schedule response also describes the team, so a missing profile isn't fatal.
  const team = info.value?.team || sched.value?.team;
  if (!team) throw info.reason;
  const all = new Map();
  const add = (list) => list.forEach((g) => all.set(g.id, g));
  for (const s of [sched, extra]) if (s.status === 'fulfilled') add(games(s.value, lg));
  // In the postseason the default schedule can hold no finished games yet.
  if (!soccer && ![...all.values()].some((g) => g.state === 'post')) {
    try { add(games(await site(lg, `teams/${id}/schedule?seasontype=2`, 60 * MIN), lg)); } catch {}
  }
  add(games({ events: team.nextEvent || [] }, lg).filter((g) => !all.has(g.id)));
  const nickname = team.shortDisplayName || team.name;
  const words = [nickname, team.name, team.displayName].filter(Boolean).map((w) => w.toLowerCase());
  return {
    fav,
    teamId: String(team.id),
    name: team.displayName,
    short: nickname,
    color: colorOf(team.color),
    logo: logoOf(team),
    record: team.record?.items?.[0]?.summary || sched.value?.team?.recordSummary || '',
    standing: team.standingSummary || sched.value?.team?.standingSummary || '',
    games: [...all.values()].sort((a, b) => a.date - b.date),
    news: (feed.value || []).filter((a) => words.some((w) => `${a.title} ${a.summary}`.toLowerCase().includes(w))),
  };
}

// Full game page. Anything ESPN leaves out comes back empty, never filled in.
// Quick facts for a finished game, built only from ESPN's numbers: the result and each side's top performer.
function whatToKnow(game, leaders) {
  if (game.state !== 'post' || game.called) return [];
  const [w, l] = Number(game.home.score) > Number(game.away.score) ? [game.home, game.away] : [game.away, game.home];
  const extra = /\b\d?OT\b/.test(game.detail) ? ' in overtime' : /\bSO\b/.test(game.detail) ? ' in a shootout' : /pens?\b/i.test(game.detail) ? ' on penalties' : '';
  const facts = [Number(w.score) === Number(l.score) && !w.winner && !l.winner
    ? `${w.name} and ${l.name} tied ${w.score}-${l.score}.`
    : l.winner ? `${l.name} beat ${w.name} ${l.score}-${w.score}${extra}.` : `${w.name} beat ${l.name} ${w.score}-${l.score}${extra}.`];
  for (const t of leaders || []) {
    const cat = t.leaders?.find((c) => c.leaders?.[0]?.athlete && Number(c.leaders[0].displayValue) !== 0);
    const top = cat?.leaders[0];
    if (!top) continue;
    const stat = /^[\d.]+$/.test(top.displayValue) ? `${top.displayValue} ${(cat.displayName || cat.name || '').toLowerCase().replace(Number(top.displayValue) === 1 ? /s$/ : /$^/, '')}` : `${cat.displayName || cat.name}: ${top.displayValue}`;
    facts.push(`${t.team?.abbreviation || t.team?.displayName}: ${top.athlete.displayName}, ${stat}.`);
  }
  return facts;
}

export async function gameDetail(lg, id) {
  const json = await site(lg, `summary?event=${encodeURIComponent(id)}`, 25e3);
  const head = json.header;
  const game = head && normalizeGame({ ...head, date: head.competitions?.[0]?.date }, lg);
  if (!game) throw new Error('No data for this game');
  const teamStats = new Map((json.boxscore?.teams || []).map((t) => [String(t.team?.id), t.statistics || []]));
  const flat = (list) => list.flatMap((s) => (s.stats ? s.stats.map((x) => ({ ...x, group: s.displayName || s.name })) : [s]))
    .map((s) => ({ label: `${s.group ? `${s.group}: ` : ''}${s.label || s.displayName || s.abbreviation || s.name || ''}`, value: s.displayValue }))
    .filter((s) => s.label && s.value !== undefined && s.value !== '');
  const away = flat(teamStats.get(game.away.id) || []);
  const home = new Map(flat(teamStats.get(game.home.id) || []).map((s) => [s.label, s.value]));
  const comparison = away.filter((s) => home.has(s.label)).map((s) => ({ label: s.label, away: s.value, home: home.get(s.label) }));

  // Football lists scoringPlays, most sports flag plays, soccer uses keyEvents.
  const scored = (list) => (list || []).filter((p) => p.scoringPlay);
  const plays = json.scoringPlays?.length ? json.scoringPlays : scored(json.plays).length ? scored(json.plays) : scored(json.keyEvents);
  const scoring = plays.map((p) => ({
    when: [p.period?.displayValue || (p.period?.number ? `P${p.period.number}` : ''), p.clock?.displayValue].filter(Boolean).join(' · '),
    team: p.team?.abbreviation || p.team?.displayName || '',
    text: p.text || p.shortText || '',
    score: p.awayScore !== undefined && p.homeScore !== undefined ? `${p.awayScore}-${p.homeScore}` : '',
  })).filter((p) => p.text);

  const players = (json.boxscore?.players || []).flatMap((t) => (t.statistics || []).map((group) => ({
    team: t.team?.displayName || '',
    title: group.name ? group.name[0].toUpperCase() + group.name.slice(1) : group.type || 'Players',
    labels: group.labels || group.names || [],
    rows: (group.athletes || []).filter((a) => a.stats?.length).map((a) => ({ name: a.athlete?.shortName || a.athlete?.displayName || '', stats: a.stats })),
  }))).filter((g) => g.rows.length);

  const recent = (json.lastFiveGames || []).map((t) => ({
    team: t.team?.displayName || '',
    games: (t.events || []).map((e) => ({
      result: e.gameResult || '', score: e.score || '', opponent: `${e.atVs || ''} ${e.opponent?.abbreviation || ''}`.trim(),
      date: e.gameDate ? new Date(e.gameDate) : null,
    })),
  })).filter((t) => t.games.length);

  // ESPN's own recap only (teaser and link, not the full story). Previews are ignored.
  const a = json.article;
  const recap = game.state === 'post' && a?.type === 'Recap' && String(a.gameId) === String(id) && a.headline ? {
    title: a.headline,
    summary: (a.description || '').replace(/^[\s—–-]+/, ''),
    url: a.links?.web?.href || '',
    source: a.source || 'ESPN',
  } : null;

  return { game, comparison, scoring, players, recent, recap, know: whatToKnow(game, json.leaders) };
}
