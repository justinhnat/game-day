// Turns raw team data into things you can actually say. Rule-based, so it costs nothing.
const DAY = 864e5;
const when = (d) => d.toLocaleDateString('en-US', { weekday: 'long', month: 'short', day: 'numeric' });
const time = (d) => d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });

export function sides(game, teamId) {
  const home = game.home.id === String(teamId);
  return { us: home ? game.home : game.away, them: home ? game.away : game.home, home };
}
export function result(game, teamId) {
  const { us, them } = sides(game, teamId);
  const a = Number(us.score), b = Number(them.score);
  if (us.winner || a > b) return 'W';
  if (them.winner || b > a) return 'L';
  return 'T';
}
export function streak(finished, teamId) {
  let kind = null, n = 0;
  for (let i = finished.length - 1; i >= 0; i--) {
    const r = result(finished[i], teamId);
    if (kind && r !== kind) break;
    kind = r; n++;
  }
  return { kind, n };
}
export function mood(record, league) {
  const p = String(record).split('-').map(Number);
  if (p.length < 2 || p.some(Number.isNaN)) return null;
  const [w, x, y = 0] = p;
  const total = w + x + y;
  if (total < 5) return null;
  const soccer = ['mls', 'epl', 'ucl', 'usmnt'].includes(league); // W-D-L
  const pct = soccer ? (3 * w + x) / (3 * total) : (w + y / 2) / total; // third number: tie, or NHL overtime loss (half credit)
  if (pct >= 0.6) return { tag: 'Good season', say: "They're looking really good this year." };
  if (pct >= 0.45) return { tag: 'Up and down', say: "Feels like they could go either way this year." };
  return { tag: 'Rough season', say: "Rough year, huh?" };
}

export function talkingPoints(t, now = new Date()) {
  const id = t.teamId;
  const live = t.games.find((g) => g.state === 'in');
  const finished = t.games.filter((g) => g.state === 'post' && !g.called);
  const last = finished.at(-1);
  const next = t.games.find((g) => g.state === 'pre' && !g.called && g.date > now - DAY / 4);
  const quiet = !live && (!last || now - last.date > 21 * DAY) && (!next || next.date - now > 21 * DAY);
  const out = { live, last, next, quiet, mood: quiet ? null : mood(t.record, t.fav.league), lines: [], score: null };

  if (live) {
    const { us, them } = sides(live, id);
    const a = Number(us.score), b = Number(them.score);
    out.score = `The ${t.short} are playing right now, ${a > b ? 'up' : a < b ? 'down' : 'tied'} ${us.score}-${them.score} against ${them.name} (${live.detail}).`;
  } else if (last && !quiet) {
    const { us, them } = sides(last, id);
    const r = result(last, id);
    const verb = r === 'W' ? 'beat' : r === 'L' ? 'lost to' : 'tied';
    out.score = `The ${t.short} ${verb} ${them.name} ${us.score}-${them.score} on ${when(last.date)}.`;
  }
  if (quiet) out.lines.push(`Nothing going on right now: the ${t.short} haven't played in a while.`);
  if (t.record && !quiet) out.lines.push(`They're ${t.record}${t.standing ? `, ${t.standing}` : ''}.`);
  const s = streak(finished, id);
  if (!quiet && s.n >= 3 && s.kind !== 'T') out.lines.push(`They've ${s.kind === 'W' ? 'won' : 'lost'} ${s.n} straight.`);
  if (next) {
    const { them, home } = sides(next, id);
    out.lines.push(`Next: ${home ? 'home vs' : 'away at'} ${them.name}, ${when(next.date)}${next.timeTBD ? '' : ` at ${time(next.date)}`}${next.tv ? ` on ${next.tv}` : ''}.`);
  }
  return out;
}
