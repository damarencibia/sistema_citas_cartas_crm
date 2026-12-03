import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';

const base = 'https://nexo-marketplace-dun.vercel.app';
const out = 'C:/Users/David/AppData/Local/Temp/opencode/vercel-dist';
const queue = new Set();
const seen = new Set();

mkdirSync(out, { recursive: true });
const html = await (await fetch(base)).text();
writeFileSync(join(out, 'index.html'), html.replace(/<script id="vite-plugin-pwa:register-sw"[^>]*><\/script>/, ''));
for (const m of html.matchAll(/(?:src|href)="(\/assets\/[^"]+)"/g)) queue.add(m[1]);

while (queue.size) {
  const p = queue.values().next().value;
  queue.delete(p);
  if (seen.has(p)) continue;
  seen.add(p);
  const res = await fetch(base + p);
  if (!res.ok) {
    console.log('FAIL', p, res.status);
    continue;
  }
  const buf = Buffer.from(await res.arrayBuffer());
  const file = join(out, p.replace(/^\//, ''));
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, buf);
  if (p.endsWith('.js')) {
    for (const m of buf.toString('utf8').matchAll(/assets\/[A-Za-z0-9_.-]+\.(?:js|css)/g)) {
      queue.add('/' + m[0]);
    }
  }
}
console.log('downloaded', seen.size, 'assets');
