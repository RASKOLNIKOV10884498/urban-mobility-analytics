// Run against the same static files that GitHub Pages serves.
const { chromium } = require('playwright');
const { resolve } = require('node:path');
const { pathToFileURL } = require('node:url');
const assert = require('node:assert/strict');

async function exercise(page, width) {
  const body = page.locator('body');
  assert.match(await body.innerText(), /1,016,954/);
  await page.locator('#month').selectOption({index: 1});
  assert.doesNotMatch(await page.locator('#results').innerText(), /1,016,954/);
  await page.locator('#reset').press('Enter');
  assert.match(await page.locator('#results').innerText(), /1,016,954/);
}

async function verify(browser, width) {
  const page = await browser.newPage({ viewport: { width, height: 900 }, reducedMotion: 'reduce' });
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  page.setDefaultTimeout(10000);
  await page.goto(pathToFileURL(resolve(__dirname, '../../_site/index.html')).href);
  await page.waitForFunction(() => document.body.innerText.includes('1,016,954'));
  await page.addScriptTag({ path: require.resolve('axe-core/axe.min.js') });
  const violations = await page.evaluate(async () => {
    const results = await window.axe.run(document, {
      runOnly: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']
    });
    return results.violations.map(rule => [rule.id, rule.helpUrl, rule.nodes.map(n => n.target)]);
  });
  assert.deepEqual(violations, [], 'Accessibility issues at ' + width + 'px: ' + JSON.stringify(violations));
  const fits = () => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth);
  assert.ok(await fits(), 'Horizontal overflow at ' + width);
  await page.keyboard.press('Tab');
  assert.ok(await page.evaluate(() => {
    const el = document.activeElement;
    const box = el.getBoundingClientRect();
    return el !== document.body && box.right > 0 && box.left < innerWidth && box.width > 0;
  }), 'First tab stop must be on screen');
  await exercise(page, width);
  assert.ok(await fits(), 'Horizontal overflow after keyboard interaction at ' + width);
  assert.deepEqual(errors, []);
  await page.close();
  console.log('Passed dashboard checks at ' + width + 'px');
}

(async () => {
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH });
  try {
    for (const width of [1440, 375]) await verify(browser, width);
  } finally {
    await browser.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
