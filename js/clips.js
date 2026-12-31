// Highlight videos from official YouTube channels, served by /api/highlights.
const cache = new Map();
const decode = (s) => String(s).replace(/&#39;/g, "'").replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');

export function highlights(league) {
  const hit = cache.get(league);
  if (hit && Date.now() - hit.at < 36e5) return hit.job;
  const job = fetch(`/api/highlights?league=${league}`).then(async (res) => {
    if (!res.ok) throw new Error('unavailable');
    return (await res.json()).videos
      .filter((v) => /^[\w-]{11}$/.test(v.id))
      .map((v) => ({ id: v.id, league, title: decode(v.title), channel: decode(v.channel), date: new Date(v.published) }));
  }).catch(() => { cache.delete(league); return []; });
  cache.set(league, { at: Date.now(), job });
  return job;
}
export const HIGHLIGHT_LEAGUES = ['nfl', 'nba', 'mlb', 'nhl', 'mls', 'epl', 'cfb', 'cbb'];
