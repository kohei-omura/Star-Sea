// 声の台本を書き出す: node tools/lines.mjs > 台本.json
import { CHARS } from '../js/data.js'; import { CV } from '../js/cv.js';
console.log(JSON.stringify(Object.fromEntries(CHARS.map(c => { const v = CV[c.id]; return [c.id, [...c.lines, v.in, v.sk, v.win, v.at]]; }))));
