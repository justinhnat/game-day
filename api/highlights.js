// Server-side only, so the YouTube key never reaches the browser or the repo.
// Reads recent uploads from a fixed list of official channels (about 1 quota unit per call,
// versus 100 for a search) and caches the result for 6 hours.
const official = {
  nfl: [{ handle: 'NFL', name: /^nfl$/i, pages: 8 }, { handle: 'Eagles', name: /^(philadelphia )?eagles$/i }],
  nba: [{ handle: 'NBA', name: /^nba$/i, pages: 8 }, { handle: 'sixers', name: /^(philadelphia )?(76ers|sixers)$/i }],
  mlb: [{ handle: 'MLB', name: /^mlb$/i, pages: 8 }, { handle: 'Phillies', name: /^(philadelphia )?phillies$/i }],
  nhl: [{ id: 'UCqFMzb-4AUf6WAIbl132QKA', pages: 3 }, { handle: 'NHLFlyers', name: /^(philadelphia )?flyers$/i }],
  mls: [{ id: 'UCSZbXT5TLLW_i-5W8FZpFsg', pages: 3 }, { handle: 'PhiladelphiaUnion', name: /^philadelphia union$/i }],
  epl: [{ handle: 'premierleague', name: /^premier league$/i, pages: 2 }],
  cfb: [{ id: 'UCXnslB_TwYqScBRf4bPf3vA', pages: 2 }, { id: 'UCzRWWsFjqHk1an4OnVPsl9g', pages: 2 }],
  cbb: [{ id: 'UC93aXowsPvStnLBpOLy1Lqg', pages: 2 }],
};
const HIGHLIGHT = /highlight|recap|condensed|goals|best|top \d+|plays|every /i;
const OTHER_SPORT = /volleyball|wrestling|softball|lacrosse|gymnastics|women/i;

async function youtube(path, params, key) {
  const r = await fetch(`https://www.googleapis.com/youtube/v3/${path}?${new URLSearchParams(params)}`, { headers: { 'x-goog-api-key': key } });
  if (!r.ok) throw new Error(String(r.status));
  return r.json();
}

async function uploads(channel, key) {
  let playlist = channel.id && 'UU' + channel.id.slice(2);
  if (!playlist) {
    const { items = [] } = await youtube('channels', { part: 'snippet,contentDetails', forHandle: channel.handle }, key);
    // A handle that resolves to anything but the expected channel is ignored.
    if (!items[0] || !channel.name.test(items[0].snippet.title.trim())) return [];
    playlist = items[0].contentDetails.relatedPlaylists.uploads;
  }
  const out = [];
  let pageToken = '';
  for (let i = 0; i < (channel.pages || 1); i++) {
    const json = await youtube('playlistItems', { part: 'snippet', playlistId: playlist, maxResults: '50', ...(pageToken && { pageToken }) }, key);
    out.push(...(json.items || []));
    pageToken = json.nextPageToken;
    if (!pageToken) break;
  }
  return out;
}

module.exports = async (req, res) => {
  const params = new URL(req.url, 'http://localhost').searchParams;
  const league = params.get('league');
  // Extra parameters would skip the cache and burn quota, so reject them.
  if ([...params.keys()].join() !== 'league' || !Object.hasOwn(official, league)) return res.status(400).json({ videos: [] });
  const key = process.env.YOUTUBE_API_KEY;
  if (!key) return res.status(503).json({ videos: [] });

  const results = await Promise.allSettled(official[league].map((c) => uploads(c, key)));
  if (results.every((r) => r.status === 'rejected')) {
    res.setHeader('Cache-Control', 'public, s-maxage=900');
    return res.status(502).json({ videos: [] });
  }
  const videos = results.flatMap((r) => r.value || [])
    .map(({ snippet: s }) => ({ id: s.resourceId?.videoId, title: s.title, channel: s.channelTitle, published: s.publishedAt }))
    .filter((v) => v.id && HIGHLIGHT.test(v.title) && !(league.startsWith('c') && OTHER_SPORT.test(v.title)))
    .sort((a, b) => b.published.localeCompare(a.published));
  // Keep every Philadelphia / Penn State clip, then top up with the newest from the league.
  const local = /eagles|phillies|76ers|sixers|flyers|philadelphia|penn state/i;
  const picked = [...videos.filter((v) => local.test(`${v.title} ${v.channel}`)).slice(0, 30), ...videos.filter((v) => !local.test(`${v.title} ${v.channel}`)).slice(0, 30)]
    .sort((a, b) => b.published.localeCompare(a.published));
  res.setHeader('Cache-Control', 'public, s-maxage=21600, stale-while-revalidate=3600');
  return res.status(200).json({ videos: picked });
};
