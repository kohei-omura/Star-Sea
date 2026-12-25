// 会話シーン
import { STORY } from './story.js';
import { charById } from './data.js';
import * as stage from './stage.js';
import { se, bgm } from './audio.js';
import { $, el, on, ic, esc, sleep, sheet, hidden } from './ui.js';
import { S, save } from './state.js';
let cur = null;
export function playStory(k, o = {}) {
  const st = STORY[k]; if (!st) return Promise.resolve(); return new Promise(res => {
    const sc = $('#talk'); sc.innerHTML = `<button class="skip" data-a="talkskip">${ic('skip')}スキップ</button><div class="tb"><b class="nm"></b><p></p><i class="nx">${ic('next')}</i></div>`; sc.classList.add('on'); document.body.classList.add('in-battle'); stage.setEnv(st.env); stage.setView({ y: .42, h: .46, hu: { y: .5, h: .72 } }); stage.preload(st.s.map(q => q[0]).filter(q => typeof q === 'number')); if (o.bgm !== 0) bgm('story'); let i = -1, typing = 0, id = null, full = '';
    const end = () => { if (!cur) return; cur = null; clearInterval(typing); sc.classList.remove('on'); sc.onclick = null; document.body.classList.remove('in-battle'); S.seen[k] = 1; save(); res(); }; cur = { end };
    const show = () => { if (++i >= st.s.length) return end(); const [w, t, a] = st.s[i], tb = $('.tb', sc), p = $('p', tb), nm = $('.nm', tb); full = t.replace(/\{P\}/g, S.name || 'オラクル'); if (typeof w === 'number') { nm.textContent = charById(w).name; if (id !== w) { id = w; stage.showChar(w, { pop: true, keep: true }); } if (a) setTimeout(() => stage.play(a, 1.1), 90); } else { nm.textContent = w === 'b' ? '？？？' : ''; if (w === 'n' && i === 0) { stage.clearModel(true); id = null; } } nm.classList.toggle('no', w === 'n'); tb.className = 'tb ' + (w === 'n' ? 'nar' : w === 'b' ? 'bos' : ''); if (w === 'b') { se('roar'); stage.quake(.08); } p.textContent = ''; let n = 0; clearInterval(typing); typing = setInterval(() => { n++; p.textContent = full.slice(0, n); if (n % 2) se('text'); if (n >= full.length) { clearInterval(typing); typing = 0; } }, 34); };
    sc.onclick = (e) => { if (e.target.closest('[data-a]')) return; if (typing) { clearInterval(typing); typing = 0; $('.tb p', sc).textContent = full; } else { se('page'); show(); } }; show(); const me = cur; setTimeout(() => { if (cur === me && hidden(sc)) { console.warn('会話画面が隠されているため飛ばします'); end(); } }, 1200);   // 見えない会話で止まらないように
  });
}
on({ talkskip: () => cur?.end() });
