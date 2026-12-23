// Every room at eye level from the spot a walker lands on, plus the view from above: node rooms.mjs <project> <design> <layout> <day|evening> <out name> [width]
import { execFileSync } from 'child_process'; import path from 'path'; import fs from 'fs';
const [dir, look, plan, light, name, w] = process.argv.slice(2), here = path.dirname(new URL(import.meta.url).pathname);
const code = `const r = []; await T.setLook('${look}', '${plan}'); T.setLight('${light}'); T.goTo('all', true); r.push(T.snap()); T.setWalk(true); for (const q of T.ROOMS) { T.standAt(T.VIEWS['r:' + q.id].spot); r.push(T.snap()); } return r;`;
const o = execFileSync('node', [here + '/shot.mjs', dir, '900x640', name, code]).toString(); process.stdout.write(o.split('\n').filter((l) => !/\.jpg$/.test(l)).join('\n')); const f = o.split('\n').filter((l) => /\.jpg$/.test(l));
console.log(execFileSync('python3', [here + '/sheet.py', path.join(path.resolve(dir), 'shots', name + '.jpg'), '3', w || '640', ...f]).toString().trim()); f.forEach((q) => fs.unlinkSync(q));
