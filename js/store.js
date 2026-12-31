// Preferences live in this browser only (localStorage). There are no accounts.
const read = (k, d) => { try { return JSON.parse(localStorage.getItem('gd.' + k)) ?? d; } catch { return d; } };
const write = (k, v) => { try { localStorage.setItem('gd.' + k, JSON.stringify(v)); } catch {} };

const CDN = 'https://a.espncdn.com/i/teamlogos';
const LOGOS = {
  nfl: `${CDN}/nfl/500/phi.png`, mlb: `${CDN}/mlb/500/phi.png`, nba: `${CDN}/nba/500/phi.png`, nhl: `${CDN}/nhl/500/phi.png`,
  cfb: `${CDN}/ncaa/500/213.png`, cbb: `${CDN}/ncaa/500/213.png`, mls: `${CDN}/soccer/500/10739.png`,
};
const DEFAULT_TEAMS = [
  ['nfl', '21', 'Philadelphia Eagles', 'Eagles'], ['mlb', '22', 'Philadelphia Phillies', 'Phillies'],
  ['nba', '20', 'Philadelphia 76ers', '76ers'], ['nhl', '15', 'Philadelphia Flyers', 'Flyers'],
  ['cfb', '213', 'Penn State Football', 'Penn State'], ['cbb', '213', 'Penn State Basketball', 'Penn State'],
  ['mls', '10739', 'Philadelphia Union', 'Union'],
].map(([league, id, name, short]) => ({ league, id, name, short, logo: LOGOS[league] }));

export const prefs = {
  teams: () => read('teams', DEFAULT_TEAMS),
  isTeam: (lg, id) => prefs.teams().some((t) => t.league === lg && t.id === String(id)),
  toggleTeam(team) {
    const list = prefs.teams();
    const rest = list.filter((t) => !(t.league === team.league && t.id === String(team.id)));
    write('teams', rest.length < list.length ? rest : [...list, { ...team, id: String(team.id) }]);
  },
  // Rearranges the listed teams; any not listed (e.g. one that failed to load) keep their slot.
  reorderTeams(keys) {
    const list = prefs.teams();
    const key = (t) => `${t.league}:${t.id}`;
    const byKey = new Map(list.map((t) => [key(t), t]));
    const moved = keys.map((k) => byKey.get(k)).filter(Boolean);
    let i = 0;
    write('teams', list.map((t) => (keys.includes(key(t)) ? moved[i++] : t)));
  },
  leagues: () => read('leagues', ['nfl', 'nba', 'mlb', 'nhl', 'mls']),
  toggleLeague(lg) {
    const list = prefs.leagues();
    write('leagues', list.includes(lg) ? list.filter((x) => x !== lg) : [...list, lg]);
  },
  recent: () => read('recent', []),
  viewed(game) {
    write('recent', [game, ...prefs.recent().filter((g) => g.id !== game.id)].slice(0, 6));
  },
  theme: () => read('theme', 'dark'),
  setTheme: (t) => write('theme', t),
  reset() { for (const k of ['teams', 'leagues', 'recent']) try { localStorage.removeItem('gd.' + k); } catch {} },
};
