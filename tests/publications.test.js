import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import {loadStore, select} from '../scripts/store.mjs';

const lock = JSON.parse(readFileSync('store.lock.json'));
const {data, schema, view} = await loadStore(lock);
const original = '11792892f19677fc53c8032a76ae9765ae51c1b6';
const replay = async url => Buffer.from(JSON.stringify(url.endsWith('/schema.v1.json') ? schema : data));

test('The migration preserves every localized field, edition, seller and image in order', {
  skip: lock.revision !== original
}, () => {
  // Frozen migration fixture only. Never read by the store adapter.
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
  await assert.rejects(loadStore(lock, {read: replay}), /Incompatible v1 schema/);
  const read = async url => Buffer.from(JSON.stringify(url.endsWith('/schema.v1.json') ? schema : {}, null, 2) + '\n');
  await assert.rejects(loadStore(lock, {read}), /SHA-256 mismatch/);
});
