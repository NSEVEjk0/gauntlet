import { chromium } from 'playwright-core';
const exe = '/root/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome';
const base = process.argv[2] || 'http://127.0.0.1:3100';
const browser = await chromium.launch({ executablePath: exe, args: ['--no-sandbox', '--disable-dev-shm-usage'] });
const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
const errors = [];
page.on('console', (m) => { if (m.type() === 'error') errors.push(`[console] ${m.text()}`); });
page.on('pageerror', (e) => errors.push(`[pageerror] ${e.message}`));
await page.goto(base, { waitUntil: 'networkidle', timeout: 30000 });
await page.waitForTimeout(600);
const t0 = Date.now();
await page.getByRole('button', { name: /Run live gauntlet/ }).click();
await page.waitForFunction(() => {
  const t = document.querySelector('.phase-pill')?.textContent || '';
  return t.includes('Run complete');
}, null, { timeout: 90000 });
await page.waitForTimeout(1200);
const report = await page.evaluate(() => {
  const text = (sel) => Array.from(document.querySelectorAll(sel)).map((e) => e.textContent?.trim()).filter(Boolean);
  return {
    phase: document.querySelector('.phase-pill')?.textContent?.trim(),
    metrics: text('.metric').slice(0, 6),
    lanesVerified: document.querySelectorAll('.lane-verified').length,
    lanesClear: document.querySelectorAll('.lane-clear').length,
    laneFirst: document.querySelectorAll('.lane-first').length,
    findings: document.querySelectorAll('.finding-card').length,
    baselineStats: text('.baseline-stats .stat-value'),
    defenseChanges: document.querySelectorAll('.check-list li').length,
    guardrails: document.querySelectorAll('.guardrail-chip').length,
    regressionRows: document.querySelectorAll('.reg-row').length,
    regBlocked: document.querySelectorAll('.reg-row.reg-blocked').length,
    verdict: document.querySelector('.verdict-title')?.textContent?.trim(),
    benchRows: document.querySelectorAll('.bench-table tbody tr').length,
    buttons: Array.from(document.querySelectorAll('.hero-actions button')).map((b) => ({ text: b.textContent?.trim(), disabled: b.disabled })),
    overflow: document.documentElement.scrollWidth > window.innerWidth,
  };
});
console.log('elapsed', ((Date.now() - t0) / 1000).toFixed(1), 's');
console.log(JSON.stringify(report, null, 1));
console.log('errors:', errors);
await page.screenshot({ path: '/tmp/gauntlet-live.png', fullPage: true });
await browser.close();
