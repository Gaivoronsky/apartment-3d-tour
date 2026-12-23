// Hours of sun by room through the year, worked out by the page itself: node sun.mjs <project> [day-month ...]
// The quickest check of `north`, `turn` and `place`: compare it with what the documents or the owner say about the windows.
import { execFileSync } from 'child_process'; import path from 'path';
const [dir, ...dates] = process.argv.slice(2), here = path.dirname(new URL(import.meta.url).pathname), L = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
const days = (dates.length ? dates : ['21-3', '22-6', '22-9', '22-12']).map((s) => { const [d, m] = s.split('-').map(Number); return [s, L.slice(0, m - 1).reduce((a, b) => a + b, 0) + d]; });
const code = `const t = (h) => { const m = Math.round(h * 60); return Math.floor(m / 60) + ':' + String(m % 60).padStart(2, '0'); }, side = (o) => { const a = (({ n: 0, e: 90, s: 180, w: 270 })[o.outer] - T.ev('NORTH') * 180 / Math.PI + 720) % 360; return ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'][Math.round(a / 45) % 8]; }, out = [];
  out.push('place ' + T.PLACE.lat + ', ' + T.PLACE.lon + '; windows: ' + T.PANES.map((p) => p.r.id + ' ' + side(p.o) + (p.street ? '' : ' (through the balcony)')).join(', '));
  for (const [name, d] of ${JSON.stringify(days)}) { const q = T.dayTimes(d), h = T.sunHours(d); out.push(name + ': ' + (q.all ? 'polar ' + q.all : 'sun from ' + t(q.up) + ' to ' + t(q.down) + ', at noon ' + Math.round(q.best) + ' degrees high')); for (const r of T.SUNROOMS) out.push('    ' + r.id.padEnd(10) + (h[r.id].filter((s) => s[1] - s[0] >= 10).map((s) => t(s[0] / 60) + '-' + t(s[1] / 60)).join(', ') || 'no sun')); } return out.join('\\n');`;
process.stdout.write(execFileSync('node', [here + '/shot.mjs', dir, '300x200', 'sun', code]).toString());
