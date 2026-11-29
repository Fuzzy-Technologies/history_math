import {readFile, writeFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {parse} from 'yaml';

const site = new URL('../site/', import.meta.url);
const read = (path, encoding = 'utf8') => readFile(new URL(path, site), encoding);
const destination = resolve(process.argv[2] ?? 'brain-ring-preview.html');

const [template, css, pilot, ...localized] = await Promise.all([
  read('_includes/brain-ring-page.html'),
  read('assets/brain-ring.css'),
  read('_data/brain_ring/pilot.yaml').then(parse),
  ...['ru', 'en'].map((language) => read(`_data/brain_ring/${language}.yaml`).then(parse)),
]);
const questions = new Set(Object.values(pilot.levels).flat());
const banks = Object.fromEntries(localized.map(({language, title, topics, feedback, questions: items}) => [
  language, {title, topics, feedback, questions: items.filter(({source_id}) => questions.has(source_id))},
]));

const [logo, awardRu, awardEn, ...scripts] = await Promise.all([
  ...['logo', 'journal-ru', 'journal-en'].map((name) => read(`assets/brain-ring/${name}.webp`, 'base64')),
  ...['feedback', 'game', 'awards'].map((name) => read(`assets/brain-ring-${name}.js`)),
  read('assets/brain-ring.js'),
]);
const data = JSON.stringify({pilot, banks}).replaceAll('<', '\\u003c');
const runtime = scripts.map((script) => script.replace(/^import .*?;\n|^export (?=function |const )/gm, ''))
  .join('\n').replaceAll('</script', '<\\/script');

const html = template
  .replaceAll('{{ page.lang }}', 'ru')
  .replace('{{ page.title | escape }}', banks.ru.title)
  .replace(/^  <link rel="(?:canonical|alternate)"[^\n]+\n/gm, '')
  .replace(/<link rel="stylesheet"[^\n]+>/u, () => `<style>\n${css}</style>`)
  .replace('data-link-base="{{ site.baseurl | escape }}"', 'data-portable="true"')
  .replace("{{ '/assets/brain-ring/logo.webp' | relative_url }}", `data:image/webp;base64,${logo}`)
  .replace("{{ '/assets/brain-ring/journal-ru.webp' | relative_url }}", `data:image/webp;base64,${awardRu}`)
  .replace("{{ '/assets/brain-ring/journal-en.webp' | relative_url }}", `data:image/webp;base64,${awardEn}`)
  .replace(/<noscript>.*?<\/noscript>/u, '<noscript>Для игры нужен JavaScript. / JavaScript is required to play.</noscript>')
  .replace('{% include brain-ring-pilot-data.html %}', () => data)
  .replace(/<script type="module" src="[^\n]+><\/script>/u, () => `<script type="module">\n${runtime}</script>`);

if (/\{[{%]/u.test(html)) throw new Error('Unexpected Liquid markup in the standalone preview');
await writeFile(destination, html);
console.log(destination);
