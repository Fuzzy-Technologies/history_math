import {recordRequestFailure} from './request-failures.mjs';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {loadStore} from '../scripts/store.mjs';

let pinnedStore;

export async function expectedShowcase() {
  pinnedStore ??= loadStore(JSON.parse(readFileSync('store.lock.json')));
  return (await pinnedStore).view;
}

export async function runShowcaseChecks({browser, origin, evidence, axe, report, checked}) {
  const view = await expectedShowcase();
  const ids = view.items.map(item => 'book-' + item.id);
  const images = view.items.reduce((count, item) => count + 1 + (item.gallery?.length || 0), 0);
  const sellers = view.items.flatMap(item => item.formats.flatMap(f => f.links.map(l => l.url)));
  for (const language of ['ru', 'en']) for (const theme of ['light', 'dark']) for (const width of [320, 1440]) {
    const context = await browser.newContext({viewport: {width, height: 1000}, colorScheme: theme, reducedMotion: 'reduce'});
    const page = await context.newPage();
    page.on('pageerror', error => report.consoleErrors.push(error.message));
    page.on('requestfailed', request => recordRequestFailure(report, request));
    const path = language === 'ru' ? '/ru/showcase/' : '/showcase/';
    await page.goto(origin + '/history_math' + path, {waitUntil: 'networkidle'});
    assert.equal(await page.locator('.book-gallery img').count(), images);
    assert.doesNotMatch(await page.locator('main').innerText(), /₽|\bprice\b|руб(?:лей|ля|ль)/i);
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
    assert.deepEqual(await page.locator('.showcase-book').evaluateAll(books => books.map(book => book.id)), ids);
    assert.equal(await page.locator('#book-algebra [data-edition="ebook"] a').first().getAttribute('href'), 'https://web.tribute.tg/p/byD');
    assert.equal(await page.locator('#book-algebra [data-edition="gift"] a').first().getAttribute('href'), 'https://www.avito.ru/moskva/knigi_i_zhurnaly/kniga_bibliya_matematika_ot_mansura_gilmullina_8302534325');
    assert.deepEqual(await page.locator('.book-offer a').evaluateAll(links => links.map(a => a.getAttribute('href'))), sellers);
    for (const image of await page.locator('.book-gallery img').all()) {
      await image.scrollIntoViewIfNeeded();
      await image.evaluate(image => image.decode());
      assert.ok(await image.evaluate(image => image.naturalWidth > 0 && image.getBoundingClientRect().width > 0));
    }
    const cover = page.locator('#book-algebra .book-cover button');
    await cover.click();
    assert.equal(await page.locator('#image-viewer').evaluate(dialog => dialog.open), true);
    await page.locator('.viewer-canvas img').evaluate(image => image.decode());
    await page.locator('[data-viewer-action="in"]').click();
    await page.keyboard.press('Escape');
    assert.equal(await cover.evaluate(button => button === document.activeElement), true);
    await page.addScriptTag({content: axe});
    const audit = await page.evaluate(async () => window.axe.run(document, {runOnly: {type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21aa']}}));
    report.accessibility.push({name: `Showcase ${language} ${theme} ${width}`, violations: audit.violations});
    assert.deepEqual(audit.violations.map(item => ({id: item.id, targets: item.nodes.map(node => node.target)})), []);
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
    await page.screenshot({path: `${evidence}/publications-${language}-${theme}-${width}.jpg`, fullPage: true});
    checked(`Showcase ${language} ${theme} ${width}: ${ids.length} works, ${images} real images, edition links, no prices, cover zoom and WCAG AA`);
    await context.close();
  }
}
