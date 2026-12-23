// Shared by the checks and the light export: a small file server inside the process (so nothing has to be kept running) and a headless browser with WebGL.
import { createRequire } from 'module'; import http from 'http'; import fs from 'fs'; import path from 'path'; import { execSync } from 'child_process';
const TYPE = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.webp': 'image/webp', '.json': 'application/json', '.woff2': 'font/woff2' };
export function serve(dir) {
  return new Promise((ok) => { const s = http.createServer((q, r) => { const f = path.join(dir, decodeURIComponent(q.url.split('?')[0])); fs.readFile(f, (e, d) => { if (e) { r.writeHead(404); r.end(); return; } r.writeHead(200, { 'content-type': TYPE[path.extname(f)] || 'application/octet-stream' }); r.end(d); }); }).listen(0, '127.0.0.1', () => ok({ url: 'http://127.0.0.1:' + s.address().port, close: () => s.close() })); });
}
function find(name) { // Playwright from the working folder, the global modules or a tools folder
  const roots = [process.cwd() + '/', '/opt/npm-tools/']; try { roots.push(execSync('npm root -g').toString().trim() + '/'); } catch (e) { /* no npm */ }
  for (const r of roots) for (const n of name) try { return createRequire(r + 'x.js')(n); } catch (e) { try { return createRequire(r + 'node_modules/x.js')(n); } catch (e2) { /* next */ } }
  throw new Error('Playwright is not installed: npm i playwright && npx playwright install chromium');
}
export async function browser() { const { chromium } = find(['playwright', 'playwright-core']); return chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }); }
export function vendor(dir) { // three.js r128 for the local test page; the published page takes it from cdnjs
  const f = path.join(dir, 'vendor', 'three.min.js'); if (fs.existsSync(f)) return; fs.mkdirSync(path.dirname(f), { recursive: true }); const t = fs.mkdtempSync('/tmp/three-'); execSync('npm pack three@0.128.0 --silent && tar xzf three-0.128.0.tgz package/build/three.min.js', { cwd: t }); fs.copyFileSync(path.join(t, 'package/build/three.min.js'), f);
}
