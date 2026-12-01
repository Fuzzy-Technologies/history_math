import {mkdir, readdir, readFile, writeFile} from 'node:fs/promises';
import {dirname, posix, resolve} from 'node:path';

const output = resolve(process.argv[2] ?? 'brain-ring-preview');
const site = resolve(process.argv[3] ?? '_site');
const source = new URL('../site/', import.meta.url);
const assets = (path, encoding = 'utf8') => readFile(new URL(path, source), encoding);
const dataURL = (type, bytes) => `data:${type};base64,${bytes}`;
const imageURL = async (name) => {
  const extension = name.split('.').at(-1);
  const type = extension === 'svg' ? 'svg+xml' : extension;
  return dataURL(`image/${type}`, await assets(`assets/${name}`, 'base64'));
};
const questionScripts = ['feedback', 'game', 'awards'].map(name => `assets/brain-ring-${name}.js`);
const game = (await Promise.all([...questionScripts, 'assets/brain-ring.js'].map(path => assets(path))))
  .map(code => code.replace(/^import .*?;\n|^export (?=function |const )/gm, ''))
  .join('\n').replaceAll('</script', '<\\/script');

async function portableModule(path) {
  let code = await assets(path);
  const specifiers = new Set([...code.matchAll(/['"](\.\/[^'"]+\.js)['"]/g)].map(match => match[1]));
  for (const specifier of specifiers) {
    const module = await portableModule(posix.join(dirname(path), specifier));
    code = code.replaceAll("'" + specifier + "'", "'" + dataURL('text/javascript', Buffer.from(module).toString('base64')) + "'");
  }
  return code.replaceAll('</script', '<\\/script');
}

let css = (await Promise.all(['style', 'catalog', 'brain-ring'].map(name => assets(`assets/${name}.css`)))).join('\n');
const paperGrain = 'images/paper-grain.svg';
css = css.replaceAll(`url("${paperGrain}")`, `url("${await imageURL(paperGrain)}")`);
for (const [whole, path] of new Map([...css.matchAll(/url\(["']?(fonts\/[^)"']+)["']?\)/g)].map(match => match.slice(0, 2)))) {
  css = css.replaceAll(whole, `url("${dataURL('font/woff2', await assets(`assets/${path}`, 'base64'))}")`);
}

// Allow the journal viewer to download the cover embedded in a local HTML file.
const app = (await portableModule('assets/app.js'))
  .replace("target.protocol === 'blob:'", "['blob:', 'data:'].includes(target.protocol)");
const assetImages = Object.fromEntries(await Promise.all([
  'brain-ring/logo-small.webp', 'brain-ring/Brain-ring-5.png', 'brain-ring/logo-en-small.webp',
  'brain-ring/Brain-ring-5-en.png', 'brain-ring/journal-ru.webp',
  'brain-ring/journal-en.webp',
  'images/favicon-m2.svg', 'brain-ring/telegram.svg', 'brain-ring/vk.svg',
  'brain-ring/whatsapp.svg', 'brain-ring/facebook.svg',
].map(async name => [name, await imageURL(name)])));

const awardFiles = await readdir(new URL('assets/brain-ring/awards/', source));
const embeddedAwardArt = Object.fromEntries(await Promise.all(awardFiles
  .filter(name => name.endsWith('.webp'))
  .map(async name => [name.slice(0, -5), await imageURL(`brain-ring/awards/${name}`)])));

const journalImages = JSON.parse(await assets('_data/image_assets.json'));
for (const [name, locale] of [['Math-with-Mansur-logo-ru.png', 'ru'], ['Math-with-Mansur-logo.png', 'en']]) {
  const path = 'images/' + name;
  const derivative = assetImages[`brain-ring/journal-${locale}.webp`];
  assetImages[path] = derivative;
  for (const {path: variant} of journalImages['/assets/' + path]?.variants ?? []) {
    assetImages[variant.replace('/assets/', '')] = derivative;
  }
}

await mkdir(output, {recursive: true});
for (const locale of ['ru', 'en']) {
  const page = locale === 'ru' ? 'ru/brain-ring/index.html' : 'brain-ring/index.html';
  const awardLogo = await imageURL(locale === 'ru' ? 'images/Math-with-Mansur-logo-ru.png' : 'images/Math-with-Mansur-logo.png');
  let html = await readFile(resolve(site, page), 'utf8');
  if (!html.includes('id="brain-ring"') || !html.includes('class="theme-toggle"') || !html.includes('id="image-viewer"')) {
    throw new Error(`Missing game or journal shell in ${page}`);
  }
  const slug = locale === 'ru' ? 'brain-ring-ru.html' : 'brain-ring-en.html';
  html = html
    .replace(/<link[^>]*rel="(?:stylesheet|preload)"[^>]*>/g, '')
    .replace(/<script type="module" src="[^"]*\/assets\/app\.js[^"]*"><\/script>/,
      () => `<style>${css}</style><script type="module">\n${app}\n</script>`)
    .replace(/<script type="module" src="[^"]*\/assets\/brain-ring\.js[^"]*"><\/script>/,
      () => `<script type="module">\n${game}\n</script>`)
    .replace(/<script\b[^>]*>[\s\S]*?<\/script>/g, tag => tag.includes('ym(113730251,') ? '' : tag)
    .replace(/<noscript><div><img src="https:\/\/mc\.yandex\.ru\/watch\/[^"]+"[^>]*><\/div><\/noscript>/g, '')
    .replace(/(<img\b[^>]*?)\s+srcset="[^"]*"/g, '$1')
    .replace(/href="(?:\/history_math)?\/(ru\/)?brain-ring\/"/g, (_, ru) =>
      `href="brain-ring-${ru ? 'ru' : 'en'}.html"`)
    .replace(/href="(?:\/history_math)?\//g, 'href="https://history-math.org/')
    .replace(/data-award-logo="[^"]*"/, () => `data-award-logo="${awardLogo}"`)
    .replace(/((?:src|href|data-original)=")(?:https:\/\/history-math\.org)?(?:\/history_math)?\/assets\/([^"?]+)(?:\?[^"]*)?"/g,
      (whole, start, name) => assetImages[name] ? `${start}${assetImages[name]}"` : whole)
    .replace('id="brain-ring"', () => {
      const icons = ['telegram', 'vk', 'whatsapp', 'facebook'].map(icon => `data-${icon}-icon="${assetImages[`brain-ring/${icon}.svg`]}"`);
      return `id="brain-ring" data-portable="true" data-embedded-award-art='${JSON.stringify(embeddedAwardArt)}' ${icons.join(' ')}`;
    });
  await writeFile(resolve(output, slug), html);
  console.log(resolve(output, slug));
}
