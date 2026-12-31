import { answer, suggestions } from '../assistant.js';
import { esc, icon } from '../ui.js';

const log = []; // kept while the app is open
const bubble = (m) => m.typing
  ? '<div class="msg bot typing" aria-label="Looking that up"><i></i><i></i><i></i></div>'
  : `<div class="msg ${m.me ? 'me' : 'bot'} ${m.error ? 'error' : ''}">${esc(m.text)}${m.link ? `<a href="${esc(m.link.href)}">${esc(m.link.text)} →</a>` : ''}${m.error ? ` <button class="btn small" data-act="resend" data-q="${esc(m.q)}">Try again</button>` : ''}</div>`;

function draw() {
  const box = document.querySelector('#log');
  if (!box) return;
  box.innerHTML = log.length ? log.map(bubble).join('') : '<div class="msg bot">Ask me about a team and I\'ll give you the score, the next game, or something to say about them.</div>';
  box.scrollTop = box.scrollHeight;
}

let busy = false;
export async function ask(q) {
  q = q.trim().slice(0, 200);
  if (!q || busy) return;
  busy = true;
  log.push({ me: true, text: q }, { typing: true });
  draw();
  try {
    const replies = await answer(q);
    log.pop();
    log.push(...replies);
  } catch {
    log.pop();
    log.push({ error: true, q, text: "I couldn't reach the sports data, so I can't answer that yet." });
  }
  busy = false;
  draw();
}

export default function talk() {
  return {
    title: 'Talk',
    html: `<div class="chat">
      <div class="page-head"><h1>Talk</h1><small>Answers are built from live ESPN data, not an AI model.</small></div>
      <div id="log" class="log" aria-live="polite"></div>
      <div class="chips">${suggestions().map((s) => `<button class="chip" data-act="suggest">${esc(s)}</button>`).join('')}</div>
      <form id="ask" autocomplete="off"><input name="q" maxlength="200" placeholder="Ask about a team…" aria-label="Your question"><button class="btn primary" aria-label="Send">${icon('send')}</button></form>
    </div>`,
    mounted: draw,
    sections: {},
  };
}
