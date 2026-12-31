// Server-side only, so the YouTube key never reaches the browser or the repo.
// Accepts a fixed list of teams (no free-form searches) and caches for 6 hours to protect the quota.
const TEAMS = {
  nfl: 'Philadelphia Eagles',
  mlb: 'Philadelphia Phillies',
  nba: 'Philadelphia 76ers',
  nhl: 'Philadelphia Flyers',
  cfb: 'Penn State football',
  cbb: 'Penn State basketball',
  mls: 'Philadelphia Union',
};

// A title has to name the team, or the clip is dropped.
const MATCH = {
  nfl: /eagles/i, mlb: /phillies/i, nba: /76ers|sixers/i, nhl: /flyers/i,
  cfb: /penn state/i, cbb: /penn state/i, mls: /philadelphia union/i,
};

module.exports = async (req, res) => {
  const params = new URL(req.url, 'http://localhost').searchParams;
  const team = params.get('team');
  // Extra parameters would skip the cache and burn quota, so reject them.
  if ([...params.keys()].join() !== 'team' || !Object.hasOwn(TEAMS, team)) return res.status(400).json({ videos: [] });
  const key = process.env.YOUTUBE_API_KEY;
  if (!key) return res.status(503).json({ videos: [] });

  const query = new URLSearchParams({
    part: 'snippet', type: 'video', maxResults: '15', safeSearch: 'strict',
    videoEmbeddable: 'true', videoSyndicated: 'true', // only clips that can play inside the app
    q: `${TEAMS[team]} highlights`,
    publishedAfter: new Date(Date.now() - 30 * 864e5).toISOString().slice(0, 10) + 'T00:00:00Z',
  });
  try {
    const r = await fetch(`https://www.googleapis.com/youtube/v3/search?${query}`, { headers: { 'x-goog-api-key': key } });
    if (!r.ok) throw new Error(String(r.status));
    const { items = [] } = await r.json();
    res.setHeader('Cache-Control', 'public, s-maxage=21600, stale-while-revalidate=3600');
    return res.status(200).json({
      videos: items.filter((v) => MATCH[team].test(v.snippet.title)).slice(0, 3).map((v) => ({ id: v.id.videoId, title: v.snippet.title, channel: v.snippet.channelTitle })),
    });
  } catch {
    res.setHeader('Cache-Control', 'public, s-maxage=900');
    return res.status(200).json({ videos: [] });
  }
};
