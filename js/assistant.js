// Answers sports questions from live data. Rule-based: no AI model, no cost, nothing invented.
import { LEAGUES, teamBundle, teamList } from './espn.js';
import { talkingPoints, sides } from './talk.js';
import { favorites, gather } from './data.js';
import { prefs } from './store.js';
import { fmtDay, fmtTime, dayLabel } from './ui.js';

const WORDS = { football: ['nfl', 'cfb'], basketball: ['nba', 'cbb'], baseball: ['mlb'], hockey: ['nhl'], soccer: ['mls', 'epl'] };

export const suggestions = () => {
  const [a, b, c] = prefs.teams().map((t) => t.short);
  return ['Catch me up', "What's on today?", a && `What should I say about the ${a}?`, b && `When do the ${b} play next?`, c && `Did the ${c} win?`].filter(Boolean);
};

const has = (text, phrase) => new RegExp(`(^|\\W)${phrase.toLowerCase().replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}($|\\W)`).test(text);

async function findTeams(q) {
  const match = (list) => list.filter((t) => has(q, t.name) || has(q, t.short) || (t.league === 'nba' && t.short === '76ers' && has(q, 'sixers')));
  let found = match(prefs.teams());
  if (!found.length) found = match(await gather(['nfl', 'nba', 'mlb', 'nhl', 'mls', 'epl'].map(teamList)));
  const sport = Object.keys(WORDS).find((w) => has(q, w));
  if (sport) found = found.filter((t) => WORDS[sport].includes(t.league));
  return found.slice(0, 2);
}

const whenText = (g) => `${dayLabel(g.date)}${g.timeTBD ? ' (time TBD)' : ` at ${fmtTime(g.date)}`}${g.tv ? ` on ${g.tv}` : ''}`;
const vs = (g, id) => { const { them, home } = sides(g, id); return `${home ? 'home against' : 'away at'} ${them.name}`; };

function about(t, q) {
  const p = talkingPoints(t);
  const link = { href: `#/team/${t.fav.league}/${t.teamId}`, text: `${t.name} page` };
  if (/\b(next|when|schedule|play again|upcoming)\b/.test(q)) {
    return { text: p.next ? `The ${t.short} play next ${whenText(p.next)}, ${vs(p.next, t.teamId)}.` : `ESPN doesn't list an upcoming ${t.short} game right now.`, link };
  }
  if (/\b(score|win|won|lose|lost|last|result)\b/.test(q)) {
    return { text: p.score || `I don't have a recent ${t.short} result.`, link };
  }
  if (/\b(record|standing|season|doing|good)\b/.test(q)) {
    return { text: t.record ? `The ${t.name} are ${t.record}${t.standing && !p.quiet ? `, ${t.standing}` : ''}${p.quiet ? ' (last listed record)' : ''}.` : `No record is listed for the ${t.short}.`, link };
  }
  if (/\b(news|happening|headline)\b/.test(q)) {
    const n = t.news.slice(0, 3);
    return { text: n.length ? n.map((a) => `• ${a.title} (ESPN, ${fmtDay(a.date)})`).join('\n') : `No recent ESPN stories about the ${t.short}.`, link };
  }
  const lines = [p.score, t.record && !p.quiet ? `They're ${t.record}.` : '', ...p.lines, t.news[0] ? `Latest story: "${t.news[0].title}" (ESPN).` : ''].filter(Boolean);
  return { text: lines.join(' ') || `I don't have anything recent on the ${t.short}.`, link };
}

async function roundup(todayOnly) {
  if (!prefs.teams().length) return { text: 'Follow a team first and I can catch you up.', link: { href: '#/search', text: 'Find teams' } };
  const teams = await favorites();
  const lines = [];
  const now = new Date();
  for (const t of teams) {
    const p = talkingPoints(t, now);
    const name = `${t.short}${t.fav.league === 'cfb' ? ' football' : t.fav.league === 'cbb' ? ' basketball' : ''}`;
    if (p.live) lines.push(`• ${p.score}`);
    else if (p.next && p.next.date.toDateString() === now.toDateString()) lines.push(`• ${name} play ${whenText(p.next).replace('Today', 'today')}, ${vs(p.next, t.teamId)}.`);
    else if (!todayOnly && p.last && !p.quiet && now - p.last.date < 4 * 864e5) lines.push(`• ${p.score}`);
  }
  return { text: [...new Set(lines)].join('\n') || (todayOnly ? 'None of your teams play today.' : 'Quiet stretch: none of your teams have played in the last few days.'), link: { href: '#/upcoming', text: 'Full schedule' } };
}

export async function answer(question) {
  const q = question.toLowerCase().trim();
  const found = await findTeams(q);
  if (found.length) {
    const bundles = await Promise.all(found.map(teamBundle));
    return bundles.map((t) => about(t, q));
  }
  if (/catch me up|recap|what did i miss|summary/.test(q)) return [await roundup(false)];
  if (/today|tonight|who('s| is)? playing|what('s| is) on/.test(q)) return [await roundup(true)];
  return [{ text: `I can answer about teams' scores, next games, records, news and what to say about them, across ${Object.values(LEAGUES).map((l) => l.label).join(', ')}. Try one of the suggestions below, or name a team.` }];
}
