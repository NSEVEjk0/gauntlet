import { chromium } from 'playwright-core';
const browser = await chromium.launch({ executablePath: '/root/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome', args: ['--no-sandbox'] });
const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
await page.goto('http://127.0.0.1:3100', { waitUntil: 'networkidle' });
await page.waitForTimeout(500);
const out = await page.evaluate(() => {
  const vw = window.innerWidth;
  const bad = [];
  document.querySelectorAll('*').forEach((el) => {
    const r = el.getBoundingClientRect();
    if (r.width > 0 && (r.right > vw + 1 || r.left < -1)) {
      const cs = getComputedStyle(el);
      bad.push({ tag: el.tagName, cls: el.className?.toString().slice(0, 80), left: Math.round(r.left), right: Math.round(r.right), width: Math.round(r.width), overflow: cs.overflowX });
    }
  });
  return { vw, sw: document.documentElement.scrollWidth, bad: bad.slice(0, 25) };
});
console.log(JSON.stringify(out, null, 1));
await browser.close();
