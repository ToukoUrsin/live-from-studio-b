// node tools/svg2png.mjs in.svg out.png  (playwright; run through drun)
import fs from 'node:fs'; import { chromium } from 'playwright';
const [inp, out] = process.argv.slice(2); const svg = fs.readFileSync(inp, 'utf8');
const w = +svg.match(/width="([\d.]+)"/)[1], h = +svg.match(/height="([\d.]+)"/)[1];
const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: Math.ceil(w), height: Math.ceil(h) } });
await p.setContent('<body style="margin:0">' + svg + '</body>'); await p.screenshot({ path: out }); await b.close(); console.log(out);
