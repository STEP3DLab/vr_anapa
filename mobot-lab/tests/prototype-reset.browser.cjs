// Run against the laboratory on a local HTTP server or GitHub Pages.
const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const base = process.env.MOBOT_LAB_URL || 'http://127.0.0.1:4200/mobot-lab/';
const triple = (params, key) => params.get(key).split(',').map(Number);
const displacement = (a, b) => Math.hypot(...a.map((value, index) => value - b[index]));

(async () => {
  const browser = await chromium.launch({
    executablePath: process.env.CHROMIUM || undefined,
    args: ['--no-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader']
  });
  try {
    for (const width of [320, 390, 1440]) {
      const page = await browser.newPage({viewport:{width,height:770},reducedMotion:'reduce'});
      await page.addInitScript(() => Object.defineProperty(navigator, 'clipboard', {
        value:{writeText:() => Promise.resolve()}
      }));
      const route = new URL('prototypes.html', base);
      const state = async () => {
        await page.locator('#copyScene').click();
        return new URL(await page.locator('#sceneLink').inputValue()).searchParams;
      };
      await page.goto(route + '?model=1987&version=jaw');
      await page.locator('#jawView').click();
      const initial = await state();
      const slides = page.locator('#sliders input');
      await slides.nth(0).focus();
      await page.keyboard.press('Home');
      await slides.nth(1).focus();
      await page.keyboard.press('End');
      const moved = await state();
      assert(displacement(triple(initial, 'center'), triple(moved, 'center')) > .25);
      await page.locator('#reset').click();
      const restored = await state();
      assert.equal(restored.get('pose'), initial.get('pose'));
      assert.equal(restored.get('focus'), 'jaw');
      assert.equal(restored.get('view'), initial.get('view'));
      assert.equal(restored.get('z'), initial.get('z'));
      assert(displacement(triple(initial, 'center'), triple(restored, 'center')) < .0001);

      await page.goto(route + '?model=1987&version=jaw&focus=jaw&view=side&z=1.6');
      const zoomed = await state();
      await page.locator('#sliders input').nth(0).focus();
      await page.keyboard.press('Home');
      await page.locator('#reset').click();
      const resetZoomed = await state();
      assert.equal(resetZoomed.get('z'), '1.600');
      assert.equal(resetZoomed.get('view'), 'side');
      assert(displacement(triple(zoomed, 'center'), triple(resetZoomed, 'center')) < .0001);

      await page.locator('#tool').selectOption('breaker-arm');
      const breaker = await state();
      assert.equal(breaker.get('tool'), 'breaker-arm');
      assert(!breaker.has('focus'));
      await page.locator('#reset').click();
      assert.equal((await state()).get('center'), breaker.get('center'));

      await page.goto(route + '?model=1986&version=cover&focus=cover');
      const cover = await state();
      await page.locator('#reset').click();
      const resetCover = await state();
      assert.equal(resetCover.get('focus'), 'cover');
      assert.equal(resetCover.get('center'), cover.get('center'));
      await page.close();
      console.log(`Prototype close-up reset passed at ${width} CSS px`);
    }
  } finally {
    await browser.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
