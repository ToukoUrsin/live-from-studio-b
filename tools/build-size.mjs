// Build size only (same measure as tools/make-numbers.mjs): builds the site and updates numbers.json "build". node tools/build-size.mjs
import fs from 'node:fs'; import path from 'node:path'; import zlib from 'node:zlib'; import { execSync } from 'node:child_process';
execSync('npm run build', { stdio: 'ignore' });
const files = []; const walk = d => { for (const f of fs.readdirSync(d)) { const p = path.join(d, f); if (fs.statSync(p).isDirectory()) walk(p); else files.push(p); } }; walk('site');
const size = re => files.filter(f => re.test(f)).reduce((s, f) => s + fs.statSync(f).size, 0);
const js = files.filter(f => /\.js$/.test(f)); const kb = b => Math.round(b / 1024);
const build = { jsKB: kb(js.reduce((s, f) => s + fs.statSync(f).size, 0)), jsGzipKB: kb(js.reduce((s, f) => s + zlib.gzipSync(fs.readFileSync(f)).length, 0)), audioKB: kb(size(/\.mp3$/)), siteKB: kb(size(/./)), files: files.length };
const n = JSON.parse(fs.readFileSync('numbers.json', 'utf8')); n.build = build; fs.writeFileSync('numbers.json', JSON.stringify(n, null, 1) + '\n');
console.log(JSON.stringify(build));
