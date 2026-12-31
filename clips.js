// Highlight links. If the server has no key or YouTube fails, cards simply show none.
const cache = new Map();
const decode = (s) => String(s).replace(/&#39;/g, "'").replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');

export async function highlights(league) {
  const hit = cache.get(league);
  if (hit && Date.now() - hit.at < 36e5) return hit.videos;
  try {
    const res = await fetch(`/api/highlights?team=${league}`);
    if (!res.ok) return [];
    const videos = (await res.json()).videos
      .filter((v) => /^[\w-]{11}$/.test(v.id))
      .map((v) => ({ url: `https://www.youtube.com/watch?v=${v.id}`, title: decode(v.title), channel: decode(v.channel) }));
    cache.set(league, { at: Date.now(), videos });
    return videos;
  } catch { return []; }
}
