import { LEAGUES } from './espn.js';
import { prefs } from './store.js';

export const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const safeUrl = (u) => (/^https?:\/\//.test(u) ? esc(u.replace(/^http:/, 'https:')) : '#');
export const fmtDay = (d) => d.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });
export const fmtTime = (d) => d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
export const dayLabel = (d) => {
  const diff = Math.round((new Date(d).setHours(0, 0, 0, 0) - new Date().setHours(0, 0, 0, 0)) / 864e5);
  return diff === 0 ? 'Today' : diff === 1 ? 'Tomorrow' : diff === -1 ? 'Yesterday' : fmtDay(d);
};

const PATHS = {
  home: 'M3 11.5 12 4l9 7.5M5.5 10v9.5h13V10', calendar: 'M4 6h16v14H4zM4 10h16M8 3v5M16 3v5', play: 'M4 5h16v14H4zM10 9l5 3-5 3z',
  chat: 'M4 5h16v11H9l-5 4z', star: 'm12 4 2.4 5 5.6.8-4 3.9 1 5.5-5-2.7-5 2.7 1-5.5-4-3.9 5.6-.8z', search: 'M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14zM16.5 16.5 21 21',
  news: 'M5 4h14v16H5zM8 8h8M8 12h8M8 16h5',
  theme: 'M20 14.5A8.5 8.5 0 0 1 9.5 4 8.5 8.5 0 1 0 20 14.5z', send: 'M4 12 20 4l-5 16-3.5-6.5z', arrow: 'M5 12h14M13 6l6 6-6 6',
};
export const icon = (n) => `<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="${PATHS[n]}"/></svg>`;

export const img = (src, cls = 'logo') => (src
  ? `<img class="${cls}" src="${safeUrl(src)}" alt="" loading="lazy" decoding="async" width="32" height="32">`
  : `<span class="${cls} blank"></span>`);

export const empty = (text) => `<p class="empty">${esc(text)}</p>`;
export const failed = (text = "Couldn't load this.") => `<div class="empty error" role="alert">${esc(text)} <button class="btn small" data-act="retry">Retry</button></div>`;
export const skeleton = (n = 3, kind = 'game') => `<div class="grid ${kind}s" aria-busy="true">${`<div class="skel ${kind}"></div>`.repeat(n)}</div>`;

export const section = (title, slot, more, kind, count) => `<section class="block">
  <header><h2>${esc(title)}</h2>${more ? `<a href="${more}">See all ${icon('arrow')}</a>` : ''}</header>
  <div data-slot="${slot}">${skeleton(count, kind)}</div></section>`;

export const statusText = (g) => (g.state === 'pre' && !g.called ? `${dayLabel(g.date)} · ${g.timeTBD ? 'TBD' : fmtTime(g.date)}` : g.detail || 'Status unavailable');

export function scoreCard(g, big = false) {
  const row = (t) => `<div class="side ${g.state === 'post' && !t.winner ? 'dim' : ''}">${img(t.logo)}
    <span class="name">${t.rank ? `<small>#${t.rank}</small> ` : ''}${esc(t.name)}${t.record ? ` <small>${esc(t.record)}</small>` : ''}</span>
    <b>${g.state === 'pre' ? '' : esc(t.score === '' ? '–' : t.score)}</b></div>`;
  return `<a class="card game ${big ? 'hero' : ''} ${prefs.isTeam(g.league, g.home.id) || prefs.isTeam(g.league, g.away.id) ? 'glow' : ''}" href="#/game/${g.league}/${esc(g.id)}" style="--a:${g.away.color};--h:${g.home.color}">
    <div class="meta"><span class="${g.state === 'in' ? 'live' : ''}">${g.state === 'in' ? '<i class="dot"></i>LIVE · ' : ''}${esc(statusText(g))}</span><span>${esc(LEAGUES[g.league].label)}${g.tv ? ` · ${esc(g.tv)}` : ''}</span></div>
    ${row(g.away)}${row(g.home)}</a>`;
}
export const gameGrid = (list, none, big) => (list.length ? `<div class="grid games">${list.map((g) => scoreCard(g, big)).join('')}</div>` : empty(none));

export function newsList(list, none = 'No news available right now.') {
  if (!list.length) return empty(none);
  return `<div class="grid newss">${list.map((a) => `<a class="card news" href="${safeUrl(a.url)}" target="_blank" rel="noopener">
    <div class="pic">${a.image ? `<img src="${safeUrl(a.image)}" alt="" loading="lazy" decoding="async">` : ''}</div>
    <div><h3>${esc(a.title)}</h3><p>${esc(a.summary)}</p><small>${esc(a.source)} · ${Number.isNaN(+a.date) ? 'Date unavailable' : fmtDay(a.date)} · ${esc(LEAGUES[a.league].label)}</small></div></a>`).join('')}</div>`;
}

// NFL and NBA uploads are often blocked in embeds, so those open on YouTube.
const external = (v) => v.league === 'nfl' || v.channel === 'NBA';
export function videoCard(v, featured = false) {
  const url = `https://www.youtube.com/watch?v=${v.id}`;
  const thumb = `<img src="https://i.ytimg.com/vi/${v.id}/hqdefault.jpg" alt="" loading="lazy" decoding="async"><span class="playbtn">${icon('play')}</span>`;
  return `<figure class="card video ${featured ? 'featured' : ''}">
    ${external(v)
    ? `<a class="screen" href="${url}" target="_blank" rel="noopener" aria-label="Watch on YouTube: ${esc(v.title)}">${thumb}</a>`
    : `<button class="screen" data-act="play" data-id="${v.id}" data-title="${esc(v.title)}" aria-label="Play: ${esc(v.title)}">${thumb}</button>`}
    <figcaption><strong>${esc(v.title)}</strong><small>${esc(v.channel)} · ${fmtDay(v.date)} · <a href="${url}" target="_blank" rel="noopener">${external(v) ? 'Opens on YouTube' : 'YouTube'}</a></small></figcaption></figure>`;
}

export const favButton = (team) => {
  const on = prefs.isTeam(team.league, team.id);
  return `<button class="btn small fav ${on ? 'on' : ''}" data-act="fav" data-team="${esc(JSON.stringify(team))}" aria-pressed="${on}">${icon('star')} ${on ? 'Following' : 'Follow'}</button>`;
};

export const chips = (name, options, current) => `<div class="chips" role="group">${options.map(([k, label]) => `<button class="chip ${k === current ? 'on' : ''}" data-act="filter" data-name="${name}" data-k="${esc(k)}" aria-pressed="${k === current}">${esc(label)}</button>`).join('')}</div>`;

// Ad placements stay completely hidden until AdSense is set up. Add ?ads=preview to see them.
export const ADS = { enabled: false };
export const ad = (kind) => (ADS.enabled || new URLSearchParams(location.search).get('ads') === 'preview'
  ? `<aside class="ad ${kind}" data-ad="${kind}"><small>Advertisement</small></aside>` : '');
