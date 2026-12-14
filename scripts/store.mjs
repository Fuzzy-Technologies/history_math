import {createHash} from 'node:crypto';
import {readFile, writeFile} from 'node:fs/promises';
import {setTimeout as delay} from 'node:timers/promises';
import {pathToFileURL} from 'node:url';
import Ajv from 'ajv';

const lockPath = new URL('../store.lock.json', import.meta.url);
const source = 'https://raw.githubusercontent.com/Fuzzy-Technologies/fuzzy-technologies.github.io/';
// A pin update must never silently change the rules used to accept catalog data.
const schemaDigests = new Set([
  'aac4a328c2c2c627e5231fbbfe80e38945300359addfb4e70f185f7ede06172c', // Original v1 for rollback
  '897f8d99e00833a0bff85b0d9fb7e6fa87ca842c968d47481ed23d323fb394dc'  // Optional sale_status
]);
const digest = bytes => createHash('sha256').update(bytes).digest('hex');
const byOrder = (a, b) => a.order - b.order;

export async function download(url) {
  for (let attempt = 1; attempt <= 3; attempt++) {
    try {
      const response = await fetch(url, {redirect: 'error', signal: AbortSignal.timeout(15000)});
      if (!response.ok) throw Error('HTTP ' + response.status);
      return Buffer.from(await response.arrayBuffer());
    } catch (error) {
      if (attempt === 3) throw Error('Cannot fetch ' + url + ' (' + error.message + ')');
      await delay(500 * attempt);
    }
  }
}

function unique(rows, key, scope) {
  const values = rows.map(row => row[key]);
  if (new Set(values).size !== values.length) throw Error('Duplicate ' + key + ' in ' + scope);
}

export function select(data, schema, {categories, ids}) {
  const ajv = new Ajv({strict: true});
  if (!ajv.validate(schema, data)) throw Error('Invalid v1 data: ' + ajv.errorsText());
  if (![categories, ids].every(list => Array.isArray(list) && list.every(x => typeof x === 'string'))) {
    throw Error('Expected category and product ID lists');
  }
  unique(data.items, 'id', 'catalog');
  unique(data.items, 'order', 'catalog');
  const direct = [];
  for (const item of data.items) {
    unique(item.formats, 'id', item.id);
    unique(item.formats, 'order', item.id);
    for (const format of item.formats) {
      unique(format.links, 'order', item.id + '/' + format.id);
      if (format.direct) direct.push(format.direct);
    }
    for (const image of [item.cover, ...(item.gallery || [])]) {
      const name = image.url.split('/').at(-1);
      let last = 0;
      for (const {width, url} of image.previews) {
        if (width <= last || width > image.width || !url.endsWith('/' + name + '-' + width + '.webp')) {
          throw Error('Invalid preview for ' + item.id + '/' + name);
        }
        last = width;
      }
    }
  }
  unique(direct, 'offer_id', 'catalog');
  for (const id of ids) {
    if (!data.items.some(item => item.id === id)) throw Error('Missing product ' + id);
  }
  for (const category of categories) {
    if (!data.items.some(item => item.category === category)) throw Error('Missing category ' + category);
  }
  const items = data.items.filter(item =>
    (item.sale_status === undefined || item.sale_status === 'active') &&
    (ids.includes(item.id) || categories.includes(item.category))).sort(byOrder);
  if (!items.length) throw Error('Empty Showcase selection');
  return {shop: data.shop, items: items.map(item => {
    const formats = item.formats.filter(f => f.enabled).sort(byOrder);
    if (!formats.length) throw Error('No formats for ' + item.id);
    return {...item, formats: formats.map(format => {
      const links = format.links.filter(link => link.enabled).sort(byOrder);
      if (!links.length) throw Error('No active seller for ' + item.id + '/' + format.id);
      return {...format, links};
    })};
  })};
}

export async function loadStore(lock, {pin, read = download} = {}) {
  const revision = pin ?? lock.revision;
  if (!/^[a-f0-9]{40}$/.test(revision)) throw Error('A full company commit SHA is required');
  const [catalog, schema] = await Promise.all(['catalog.v1.json', 'schema.v1.json']
    .map(name => read(source + revision + '/store/' + name)));
  if (!schemaDigests.has(digest(schema))) throw Error('Incompatible v1 schema. Review the consumer before upgrading.');
  const sha256 = digest(catalog);
  if (!pin && lock.sha256 !== sha256) throw Error('Catalog SHA-256 mismatch at ' + revision);
  const data = JSON.parse(catalog);
  const view = select(data, JSON.parse(schema), lock);
  if (!pin && lock.version !== data.version) throw Error('Wrong catalog version at ' + revision);
  return {view, lock: {...lock, revision, version: data.version, sha256}, data, schema: JSON.parse(schema)};
}

async function main(args) {
  if (args.length && (args.length !== 2 || args[0] !== '--pin')) throw Error('Usage: node scripts/store.mjs [--pin COMMIT]');
  const result = await loadStore(JSON.parse(await readFile(lockPath)), {pin: args[1]});
  if (args.length) {
    await writeFile(lockPath, JSON.stringify(result.lock, null, 2) + '\n');
    console.log('Pinned catalog ' + result.lock.version + ' at ' + result.lock.revision);
  } else {
    console.log(JSON.stringify(result.view));
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main(process.argv.slice(2)).catch(error => {
    console.error('Showcase build stopped: ' + error.message + '. Verify store.lock.json and GitHub availability.');
    process.exitCode = 1;
  });
}
