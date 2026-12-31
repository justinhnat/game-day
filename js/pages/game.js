import { LEAGUES, gameDetail } from '../espn.js';
import { prefs } from '../store.js';
import { esc, safeUrl, img, empty, section, statusText, fmtDay, fmtTime } from '../ui.js';

const NA = 'Not available for this game yet.';

export default function game(lg, id) {
  if (!Object.hasOwn(LEAGUES, lg) || !/^\w+$/.test(id)) return null;
  let job, at = 0;
  const data = () => {
    if (Date.now() - at > 5000) { at = Date.now(); job = gameDetail(lg, id); }
    return job;
  };
  return {
    title: 'Game',
    html: `<a class="back" href="#/league/${lg}">← ${esc(LEAGUES[lg].label)}</a>
      <div data-slot="head"><div class="skel board"></div></div>
      <div data-slot="recap"></div>
      <details class="more"><summary>Full stats</summary>
      ${section('Team comparison', 'compare', '', 'wide', 1)}
      ${section('Scoring summary', 'scoring', '', 'wide', 1)}
      ${section('Player stats', 'players', '', 'wide', 1)}
      ${section('Recent form', 'recent', '', 'wide', 1)}
      </details>`,
    sections: {
      async head() {
        const { game: g } = await data();
        prefs.viewed({ id: g.id, league: lg, label: `${g.away.abbr || g.away.name} @ ${g.home.abbr || g.home.name}` });
        const team = (t) => `<a class="club" href="#/team/${lg}/${esc(t.id)}">${img(t.logo, 'logo huge')}<strong>${esc(t.name)}</strong><small>${esc(t.record)}</small></a>`;
        const lines = Math.max(g.away.lines.length, g.home.lines.length);
        return `<div class="card board" style="--a:${g.away.color};--h:${g.home.color}">
          <p class="${g.state === 'in' ? 'live' : 'muted'}">${g.state === 'in' ? '<i class="dot"></i>LIVE · ' : ''}${esc(statusText(g))}</p>
          <div class="matchup">${team(g.away)}<b class="big">${g.state === 'pre' ? 'vs' : `${esc(g.away.score)} – ${esc(g.home.score)}`}</b>${team(g.home)}</div>
          <p class="muted">${esc([g.state === 'pre' ? '' : `${fmtDay(g.date)} ${fmtTime(g.date)}`, g.venue, g.tv].filter(Boolean).join(' · '))}</p>
          ${lines ? `<div class="scroll"><table><thead><tr><th></th>${Array.from({ length: lines }, (_, i) => `<th>${i + 1}</th>`).join('')}<th>T</th></tr></thead><tbody>${[g.away, g.home].map((t) => `<tr><th>${esc(t.abbr || t.name)}</th>${Array.from({ length: lines }, (_, i) => `<td>${esc(t.lines[i] ?? '')}</td>`).join('')}<td><b>${esc(t.score)}</b></td></tr>`).join('')}</tbody></table></div>` : ''}</div>`;
      },
      async recap() {
        const { game: g, recap, know } = await data();
        if (g.state !== 'post' || g.called) return '';
        const facts = `<section class="block"><div class="card panel"><h2>What to know</h2><ul>${know.map((f) => `<li>${esc(f)}</li>`).join('')}</ul></div></section>`;
        if (!recap) return `${facts}<section class="block">${empty('ESPN has no recap for this game yet.')}</section>`;
        return `${facts}<section class="block"><div class="card panel"><small class="muted">Recap · ${esc(recap.source)}</small><h2>${esc(recap.title)}</h2>
          ${recap.summary ? `<p>${esc(recap.summary)}</p>` : ''}
          ${recap.url ? `<a href="${safeUrl(recap.url)}" target="_blank" rel="noopener">Read the full recap on ESPN</a>` : ''}</div></section>`;
      },
      async compare() {
        const { game: g, comparison } = await data();
        if (!comparison.length) return empty(NA);
        return `<div class="card scroll"><table class="compare">${g.state === 'pre' ? '<caption>Season figures. The game has not started.</caption>' : ''}
          <thead><tr><th>${esc(g.away.abbr)}</th><th>Stat</th><th>${esc(g.home.abbr)}</th></tr></thead>
          <tbody>${comparison.map((s) => `<tr><td>${esc(s.away)}</td><th>${esc(s.label)}</th><td>${esc(s.home)}</td></tr>`).join('')}</tbody></table></div>`;
      },
      async scoring() {
        const { scoring } = await data();
        return scoring.length ? `<ol class="card plays">${scoring.map((p) => `<li><small>${esc([p.when, p.team].filter(Boolean).join(' · '))}</small><span>${esc(p.text)}</span><b>${esc(p.score)}</b></li>`).join('')}</ol>` : empty(NA);
      },
      async players() {
        const { players } = await data();
        return players.length ? players.map((t, i) => `<details class="card" data-key="p${i}" ${i === 0 ? 'open' : ''}><summary>${esc(t.team)} · ${esc(t.title)}</summary><div class="scroll"><table>
          <thead><tr><th>Player</th>${t.labels.map((l) => `<th>${esc(l)}</th>`).join('')}</tr></thead>
          <tbody>${t.rows.map((r) => `<tr><th>${esc(r.name)}</th>${r.stats.map((s) => `<td>${esc(s)}</td>`).join('')}</tr>`).join('')}</tbody></table></div></details>`).join('') : empty(NA);
      },
      async recent() {
        const { recent } = await data();
        return recent.length ? `<div class="grid wides">${recent.map((t) => `<div class="card panel"><h3>${esc(t.team)}</h3>${t.games.map((g) => `<div class="row"><span><i class="res ${g.result === 'W' ? 'w' : g.result === 'L' ? 'l' : ''}">${esc(g.result || '–')}</i> ${esc(g.opponent)}</span><small>${esc(g.score)}${g.date ? ` · ${fmtDay(g.date)}` : ''}</small></div>`).join('')}</div>`).join('')}</div>` : empty(NA);
      },
    },
  };
}
