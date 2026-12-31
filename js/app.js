import { health } from './espn.js';
import { prefs } from './store.js';
import { failed, icon, fmtTime } from './ui.js';
import home from './pages/home.js';
import league from './pages/league.js';
import game from './pages/game.js';
import team from './pages/team.js';
import upcoming from './pages/upcoming.js';
import highlightsPage from './pages/highlights.js';
import newsPage from './pages/news.js';
import search from './pages/search.js';
import favoritesPage from './pages/favorites.js';
import talk, { ask } from './pages/talk.js';

const ROUTES = { home, league, game, team, upcoming, highlights: highlightsPage, news: newsPage, search, favorites: favoritesPage, talk };
const view = document.querySelector('#view');
const banner = document.querySelector('#stale');
let page, token = 0, timer;

// Fill one part of the page. Unchanged HTML is left alone so videos and scroll positions survive refreshes.
async function fill(name, quiet = false) {
  const mine = token;
  const el = () => view.querySelector(`[data-slot="${name}"]`);
  let html;
  try { html = await page.sections[name](); } catch (e) {
    if (quiet) return;
    console.error(name, e);
    html = failed(`Couldn't reach the data source. (${e?.message || e})`);
  }
  const target = el();
  if (mine !== token || !target || target.lastHtml === html) return;
  if (quiet && target.querySelector('iframe')) return; // never interrupt a playing video
  if (quiet && target.querySelector('.dragging')) return; // or a drag in progress
  const open = new Map([...target.querySelectorAll('details[data-key]')].map((d) => [d.dataset.key, d.open]));
  target.innerHTML = html;
  target.lastHtml = html;
  target.querySelectorAll('details[data-key]').forEach((d) => { if (open.has(d.dataset.key)) d.open = open.get(d.dataset.key); });
}
const fillAll = (quiet) => Promise.all(Object.keys(page.sections).map((n) => fill(n, quiet))).then(showHealth);

function showHealth() {
  banner.hidden = !health.staleSince;
  if (health.staleSince) banner.textContent = `Live data is unreachable. Showing what was loaded at ${fmtTime(new Date(health.staleSince))}.`;
}
function schedule() {
  clearTimeout(timer);
  const mine = token;
  // 30s while something on screen is live, otherwise every 5 minutes.
  timer = setTimeout(async () => {
    if (!document.hidden) await fillAll(true);
    if (mine === token) schedule();
  }, view.querySelector('.live') ? 30000 : 300000);
}

async function render({ keepScroll = false } = {}) {
  token++;
  const [, name = 'home', ...args] = location.hash.split('/').map(decodeURIComponent);
  page = ROUTES[name]?.(...args) || home();
  const route = ROUTES[name] ? name : 'home';
  const section = route === 'league' ? `league/${args[0]}` : route;
  document.querySelectorAll('[data-nav]').forEach((a) => {
    const on = a.dataset.nav === section;
    a.classList.toggle('on', on);
    if (on) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
  });
  document.title = page.title === 'Home' ? 'Game Day' : `${page.title} · Game Day`;
  const y = scrollY;
  view.innerHTML = `<div class="${keepScroll ? '' : 'enter'}">${page.html}</div>`;
  scrollTo(0, keepScroll ? y : 0);
  page.mounted?.();
  await fillAll(false);
  schedule();
}

document.addEventListener('click', (e) => {
  const b = e.target.closest('button');
  if (!b) return;
  const { act, k, name } = b.dataset;
  if (b.id === 'theme') return setTheme(prefs.theme() === 'light' ? 'dark' : 'light');
  if (act === 'retry') render({ keepScroll: true });
  if (act === 'fav') { prefs.toggleTeam(JSON.parse(b.dataset.team)); render({ keepScroll: true }); }
  if (act === 'league') { prefs.toggleLeague(k); render({ keepScroll: true }); }
  if (act === 'reset') { prefs.reset(); render(); }
  if (act === 'suggest') ask(b.textContent);
  if (act === 'resend') ask(b.dataset.q);
  if (act === 'more') { page.filter.shown += 12; fill('list'); }
  if (act === 'filter') {
    page.filter[name] = k;
    if (name === 'league' && 'team' in page.filter) { page.filter.team = 'all'; const s = view.querySelector('select[data-filter=team]'); if (s) s.value = 'all'; }
    b.parentElement.querySelectorAll('button').forEach((x) => { x.classList.toggle('on', x === b); x.setAttribute('aria-pressed', x === b); });
    fill('list');
  }
  if (act === 'play') {
    const frame = document.createElement('iframe');
    frame.className = 'screen';
    frame.src = `https://www.youtube-nocookie.com/embed/${b.dataset.id}?autoplay=1`;
    frame.title = b.dataset.title;
    frame.allow = 'autoplay; encrypted-media; picture-in-picture; fullscreen';
    frame.allowFullscreen = true;
    frame.referrerPolicy = 'strict-origin-when-cross-origin';
    b.replaceWith(frame);
  }
});

let typing;
document.addEventListener('input', (e) => {
  const key = e.target.dataset?.filter;
  if (!key || !page.filter) return;
  page.filter[key] = e.target.value;
  if (key === 'team' && e.target.value !== 'all' && 'league' in page.filter) {
    page.filter.league = 'all';
    view.querySelectorAll('[data-name=league]').forEach((x) => x.classList.toggle('on', x.dataset.k === 'all'));
  }
  clearTimeout(typing);
  typing = setTimeout(() => fill(page.sections.results ? 'results' : 'list'), 200);
});
document.addEventListener('submit', (e) => {
  if (e.target.id !== 'ask') return;
  e.preventDefault();
  ask(e.target.q.value);
  e.target.reset();
});
// Broken images leave their box in place, so nothing jumps.
document.addEventListener('error', (e) => { if (e.target.tagName === 'IMG') e.target.style.visibility = 'hidden'; }, true);
document.addEventListener('visibilitychange', () => { if (!document.hidden && page) fillAll(true); });
addEventListener('hashchange', () => render());

function setTheme(t) {
  document.documentElement.dataset.theme = t;
  document.querySelector('meta[name=theme-color]').content = t === 'light' ? '#f4f6fa' : '#0a0f1c';
  prefs.setTheme(t);
}
document.querySelectorAll('[data-icon]').forEach((el) => el.insertAdjacentHTML('afterbegin', icon(el.dataset.icon)));
setTheme(prefs.theme());
render();
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js');
