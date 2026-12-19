import { chromium } from 'playwright-core';
const exe = '/root/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome';
const base = process.argv[2] || 'http://127.0.0.1:3100';
const browser = await chromium.launch({ executablePath: exe, args: ['--no-sandbox', '--disable-dev-shm-usage'] });
const errors = [];
async function shot(name, viewport, action) {
  const page = await browser.newPage({ viewport });
  page.on('console', (m) => { if (m.type() === 'error') errors.push(`[console] ${m.text()}`); });
  page.on('pageerror', (e) => errors.push(`[pageerror] ${e.message}`));
  await page.goto(base, { waitUntil: 'networkidle', timeout: 30000 });
  await page.waitForTimeout(800);
  if (action) await action(page);
  await page.screenshot({ path: `/tmp/${name}.png`, fullPage: true });
  const overflow = await page.evaluate(() => ({ sw: document.documentElement.scrollWidth, iw: window.innerWidth, sh: document.documentElement.scrollHeight }));
  console.log(name, 'overflow', overflow);
  await page.close();
}
await shot('gauntlet-initial', { width: 1440, height: 1000 });
await shot('gauntlet-mobile', { width: 390, height: 844 });
await shot('gauntlet-replay', { width: 1440, height: 1000 }, async (page) => {
  await page.getByRole('button', { name: 'Replay recorded run' }).click();
  await page.waitForFunction(() => document.querySelector('.phase-pill')?.textContent?.includes('Run complete') || document.querySelector('.phase-pill')?.textContent?.includes('Recorded run'), null, { timeout: 45000 });
  await page.waitForTimeout(1000);
});
console.log('errors:', errors);
await browser.close();
