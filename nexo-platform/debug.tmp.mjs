import { chromium } from '@playwright/test';

const edgePath = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';
const url = 'http://localhost:4173';
const outDir = 'C:\\Users\\David\\AppData\\Local\\Temp\\opencode';

const browser = await chromium.launch({ executablePath: edgePath, headless: true });

async function capture(name, viewport) {
  const context = await browser.newContext({ viewport, colorScheme: 'light' });
  const page = await context.newPage();
  const logs = [];
  page.on('console', (m) => logs.push(`[console:${m.type()}] ${m.text()}`));
  page.on('pageerror', (e) => logs.push(`[pageerror] ${e.message}\n${e.stack ?? ''}`));
  page.on('requestfailed', (r) => logs.push(`[requestfailed] ${r.url()} :: ${r.failure()?.errorText}`));
  const resp = await page.goto(url, { waitUntil: 'networkidle', timeout: 60000 }).catch((e) => {
    logs.push(`[goto error] ${e.message}`);
    return null;
  });
  await page.waitForTimeout(4000);
  await page.screenshot({ path: `${outDir}\\${name}.png` });
  const state = await page.evaluate(() => ({
    title: document.title,
    bodyText: document.body.innerText.slice(0, 600),
    appChildren: document.getElementById('app')?.children.length ?? -1,
    html: document.getElementById('app')?.innerHTML.slice(0, 500),
    bg: getComputedStyle(document.body).backgroundColor,
  }));
  console.log(`\n===== ${name} status=${resp?.status() ?? 'n/a'} =====`);
  console.log(JSON.stringify(state, null, 2));
  console.log(logs.join('\n') || '(no console output)');
  await context.close();
}

await capture('vercel-desktop', { width: 1440, height: 900 });
await capture('vercel-mobile', { width: 390, height: 844 });
await browser.close();
