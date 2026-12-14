import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import {download, loadStore, select} from '../scripts/store.mjs';

const lock = JSON.parse(readFileSync('store.lock.json'));
// Preserve the reviewed bytes. Re-serializing JSON can change a valid schema digest.
const files = new Map();
const {data, schema, view} = await loadStore(lock, {read: async url => {
  const bytes = await download(url);
  files.set(url, bytes);
  return bytes;
}});
const original = '11792892f19677fc53c8032a76ae9765ae51c1b6';
const withdrawal = 'a695e178e2f9d0170799df95d763581ded3406db';

test('The migration preserves every localized field, edition, seller and image in order', {
  skip: ![original, withdrawal].includes(lock.revision)
}, () => {
  // Compare all products, including the archived calendar, with the frozen migration fixture.
  const restored = structuredClone(data);
  for (const item of restored.items) delete item.sale_status;
  const view = select(restored, schema, {ids: restored.items.map(i => i.id), categories: []});
  const baseline = JSON.parse(readFileSync('site/_data/publications.json'));
  assert.equal(view.shop.url, baseline.shop_url);
  for (const lang of ['en', 'ru']) assert.equal(view.shop.label[lang], baseline.ui[lang].shop_label);
  assert.deepEqual(view.items.map(item => item.id), ['algebra', 'history', 'equations', 'calendar-2026', 'road-of-life']);
  assert.doesNotMatch(JSON.stringify(view), /₽|руб(?:лей|ля|ль)|\b(?:price|rubles)\b/i);
  const manifest = JSON.parse(readFileSync('site/_data/image_assets.json'));
  let buttons = 0, previews = 0;
  view.items.forEach((item, index) => {
    const old = baseline.items[index];
    for (const key of ['id', 'title', 'subtitle', 'author', 'kind', 'description']) assert.deepEqual(item[key], old[key]);
    assert.deepEqual(item.formats.map(({id, enabled, title, links, note}) => ({
      id, enabled, title, links: links.map(({label, url}) => ({label, url})), ...(note ? {note} : {})
    })), old.offers);
    for (const format of item.formats) buttons += format.links.length;
    const names = [old.cover, ...(old.gallery || []).map(image => image.image)];
    const images = [item.cover, ...(item.gallery || [])];
    assert.equal(images.length, names.length);
    images.forEach((image, i) => {
      const file = names[i];
      const entry = manifest['/assets/images/publications/' + file];
      assert.ok(image.url.endsWith('/' + entry.sha256 + '/' + file));
      for (const key of ['width', 'height', 'bytes']) assert.equal(image[key], entry[key]);
      if (i) assert.deepEqual(image.caption, old.gallery[i - 1].caption);
      assert.deepEqual(image.previews.map(p => p.width), entry.variants.map(p => p.width));
      previews += image.previews.length;
    });
  });
  assert.equal(buttons, 12);
  assert.equal(previews, 20);
});

test('Withdrawal overrides explicit IDs and categories without losing the product or its sellers', {
  skip: lock.revision === original
}, () => {
  const copy = structuredClone(data);
  const [book, other] = copy.items;
  book.category = 'fixture';
  book.sale_status = 'withdrawn';
  other.sale_status = 'active';
  const selection = {ids: [book.id, other.id], categories: ['fixture']};
  assert.deepEqual(select(copy, schema, selection).items.map(i => i.id), [other.id]);
  assert.throws(() => select(copy, schema, {ids: [book.id], categories: []}), /Empty/);
  assert.throws(() => select(copy, schema, {ids: [], categories: ['fixture']}), /Empty/);
  book.sale_status = 'active';
  const restored = select(copy, schema, selection);
  assert.ok(restored.items.some(i => i.id === book.id));
  book.sale_status = 'unknown';
  assert.throws(() => select(copy, schema, selection), /Invalid v1 data/);
});

test('The 2026 calendar remains selected and can return in its original position', {
  skip: lock.revision !== withdrawal
}, () => {
  const copy = structuredClone(data);
  const calendar = copy.items.find(i => i.id === 'calendar-2026');
  assert.equal(calendar.sale_status, 'withdrawn');
  assert.ok(lock.ids.includes(calendar.id));
  assert.deepEqual(view.items.map(i => i.id), ['algebra', 'history', 'equations', 'road-of-life']);
  assert.doesNotMatch(JSON.stringify(view), /calendar-2026|tribute\.tg\/p\/zvp/);
  calendar.sale_status = 'active';
  const restored = select(copy, schema, lock);
  assert.deepEqual(restored.items.map(i => i.id), ['algebra', 'history', 'equations', 'calendar-2026', 'road-of-life']);
  assert.equal(restored.items[3].formats[0].links[0].url, 'https://web.tribute.tg/p/zvp');
});

test('The lock selects real items and the build has no runtime catalog dependency', () => {
  assert.ok(view.items.length);
  for (const item of view.items) {
    assert.ok(item.formats.length);
    for (const format of item.formats) {
      assert.ok(format.enabled && format.links.length);
      assert.ok(format.links.every(link => link.enabled && link.url.startsWith('https://')));
      if (format.direct) assert.equal(format.direct.enabled, false);
    }
  }
  const template = readFileSync('site/_includes/publications.html', 'utf8');
  assert.match(template, /site\.data\.store\.items/);
  assert.doesNotMatch(template, /site\.data\.publications|<script|fetch\(/);
});

test('Category and ID allowlists form a union, with stable order and disabled formats and links hidden', () => {
  const copy = structuredClone(data);
  const [book, other] = copy.items;
  book.category = 'fixture';
  book.order = Math.max(...copy.items.map(i => i.order)) + 1;
  const format = book.formats[0];
  const next = Math.max(...format.links.map(l => l.order)) + 1;
  format.links.unshift({...format.links[0], enabled: false, order: next});
  book.formats.push({...format, direct: undefined, id: 'hidden', enabled: false,
    order: Math.max(...book.formats.map(f => f.order)) + 1});
  const result = select(copy, schema, {ids: [other.id], categories: ['fixture']});
  assert.deepEqual(result.items.map(i => i.id), [other.id, book.id]);
  assert.ok(!result.items[1].formats.some(f => f.id === 'hidden'));
  assert.ok(result.items[1].formats.every(f => f.links.every(l => l.enabled)));
});

test('Invalid, empty, incomplete and unsafe catalogs fail closed', () => {
  for (const mutate of [
    c => c.items.splice(0),
    c => c.items.push(c.items[0]),
    c => c.schema_version++,
    c => delete c.items[0].title.ru,
    c => c.items[0].cover.previews.reverse(),
    c => c.items[0].formats.forEach(f => f.enabled = false),
    c => c.items[0].formats[0].links.forEach(l => l.enabled = false),
    c => c.items[0].formats[0].links[0].url = 'https://example.org/file.pdf',
    c => c.items[0].formats[0].direct = {enabled: true, offer_id: 'test', fulfillment: 'shipping'},
    c => c.items[0].email = 'private'
  ]) {
    const copy = structuredClone(data);
    mutate(copy);
    assert.throws(() => select(copy, schema, lock));
  }
  assert.throws(() => select(data, schema, {categories: [], ids: []}), /Empty/);
  assert.throws(() => select(data, schema, {categories: ['missing'], ids: lock.ids}), /Missing category/);
  assert.throws(() => select(data, schema, {categories: [], ids: ['missing']}), /Missing product/);
});

test('A failed or incompatible download never falls back to local cards or a moving ref', async () => {
  await assert.rejects(loadStore({...lock, revision: 'master'}), /full company commit/);
  await assert.rejects(loadStore(lock, {read: async () => { throw Error('unavailable'); }}), /unavailable/);
  const corrupt = name => async url => url.endsWith(name) ? Buffer.from('{}') : files.get(url);
  await assert.rejects(loadStore(lock, {read: corrupt('schema.v1.json')}), /Incompatible v1 schema/);
  await assert.rejects(loadStore(lock, {read: corrupt('catalog.v1.json')}), /SHA-256 mismatch/);
});
