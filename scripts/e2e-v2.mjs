import { chromium } from 'playwright-core';
const exe = '/root/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome';
const base = process.argv[2] || 'http://127.0.0.1:3100';
const mode = process.argv[3] || 'recorded';
const browser = await chromium.launch({ executablePath: exe, args: ['--no-sandbox', '--disable-dev-shm-usage'] });
const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
const errors = [];
page.on('console', (m) => { if (m.type() === 'error') errors.push(`[console] ${m.text()}`); });
page.on('pageerror', (e) => errors.push(`[pageerror] ${e.message}`));
await page.goto(base, { waitUntil: 'networkidle', timeout: 30000 });
await page.waitForTimeout(700);
if (mode !== 'initial') {
  const t0 = Date.now();
  const btnName = mode === 'recorded' ? /Replay recorded audit/ : /Run guardrail audit|Run live audit again/;
  await page.getByRole('button', { name: btnName }).click();
  await page.waitForFunction(() => {
    const t = document.querySelector('.phase-pill')?.textContent || '';
    return t.includes('Audit complete') || t.includes('Recorded audit');
  }, null, { timeout: mode === 'recorded' ? 60000 : 180000 });
  await page.waitForTimeout(1200);
  console.log('flow elapsed', ((Date.now() - t0) / 1000).toFixed(1), 's');
}
const report = await page.evaluate(() => {
  const text = (sel) => Array.from(document.querySelectorAll(sel)).map((e) => e.textContent?.trim()).filter(Boolean);
  return {
    phase: document.querySelector('.phase-pill')?.textContent?.trim(),
    metrics: text('.metric').slice(0, 6),
    suiteCards: text('.suite-card').slice(0, 3),
    matrixRows: document.querySelectorAll('.kill-matrix tbody tr').length,
    killedCells: document.querySelectorAll('.cell-dot.cell-killed').length,
    cleanViolationCells: document.querySelectorAll('.cell-dot.cell-clean-violation').length,
    mutantCards: document.querySelectorAll('.mutant-card').length,
    lanes: document.querySelectorAll('.lane').length,
    findings: document.querySelectorAll('.finding-card').length,
    defenseChanges: document.querySelectorAll('.check-list li').length,
    guardrails: document.querySelectorAll('.guardrail-chip').length,
    regRows: document.querySelectorAll('.reg-row').length,
    regBlocked: document.querySelectorAll('.reg-row.reg-blocked').length,
    verdict: document.querySelector('.verdict-title')?.textContent?.trim(),
    customText: document.querySelector('.eval-textarea')?.value?.slice(0, 80),
    buttons: Array.from(document.querySelectorAll('.hero-actions button')).map((b) => ({ text: b.textContent?.trim(), disabled: b.disabled })),
    overflow: document.documentElement.scrollWidth > window.innerWidth,
    height: document.documentElement.scrollHeight,
  };
});
console.log(JSON.stringify(report, null, 1));
console.log('errors:', errors);
await page.screenshot({ path: `/tmp/gauntlet-v2-${mode}.png`, fullPage: true });
await browser.close();
