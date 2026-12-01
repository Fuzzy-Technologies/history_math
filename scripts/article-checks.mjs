import {readFileSync, existsSync, realpathSync, readdirSync} from 'node:fs';
import {resolve, relative, sep} from 'node:path';
import {createHash} from 'node:crypto';
import {runInNewContext} from 'node:vm';
import Ajv from 'ajv';
import {topicKey} from '../site/assets/core.js';
import {parseArticle} from './article-frontmatter.mjs';
import {hasTitleEmoji} from './article-title.mjs';
import {articleUrl} from './article-url.mjs';
import {checkReview} from './article-review.mjs';
import {externalEntry, imageInventory, validateExternalOriginal} from './external-originals.mjs';

const katexModule = {exports: {}};
runInNewContext(readFileSync(new URL('../site/assets/vendor/katex/katex.min.js', import.meta.url), 'utf8'), {module: katexModule, exports: katexModule.exports});
const katex = katexModule.exports;
const schema = JSON.parse(readFileSync(new URL('../schemas/article-v1.schema.json', import.meta.url)));
const topicLabels = new Map(JSON.parse(readFileSync(new URL('../site/_data/topics.json', import.meta.url))).map(label => [topicKey(label), label]));
const validate = new Ajv({allErrors: true, strict: false}).compile(schema);

export {parseArticle};

export function checkArticle(text, file, root, identities = new Set(), {verifyBytes = true, inventory} = {}) {
  const findings = [];
  const add = (code, detail, line = 1, severity = 'error') => findings.push({code, severity, file, line, detail});
  let article;
  try { article = parseArticle(text); } catch (error) { add('HM_METADATA', error.message); return {findings}; }
  const {data, body, bodyLine} = article;
  const metadataLine = value => text.slice(0, text.indexOf(String(value))).split('\n').length;
  if (!validate(data)) for (const error of validate.errors) add('HM_METADATA', `${error.instancePath || '/'} ${error.message}`);
  if (!data || typeof data !== 'object') return {findings};
  if (typeof data.title === 'string' && hasTitleEmoji(data.title)) {
    add('HM_METADATA', 'Use plain text without emoji in the article title', metadataLine('title:'));
  }
  if (data.lang === 'ru' !== String(data.permalink).startsWith('/ru/')) add('HM_METADATA', 'lang / permalink');
  if (Array.isArray(data.authors) && data.author !== data.authors.join(', ')) add('HM_METADATA', 'author must display the authors array');
  for (const value of [data.date, data.updated, data.original_publication?.date].filter(Boolean)) {
    try {
      if (new Date(value).toISOString().slice(0, 10) !== value) add('HM_METADATA', `Invalid calendar date: ${value}`);
    } catch { add('HM_METADATA', `Invalid calendar date: ${value}`); }
  }
  for (const key of [`id:${data.article_id}:${data.lang}`, `url:${articleUrl(data.permalink, data.lang)}`, `translation:${data.translation_key}:${data.lang}`]) {
    if (identities.has(key)) add('HM_IDENTIFIER', key);
    identities.add(key);
  }
  let externalInventory = inventory;
  const safeAsset = (path, line) => {
    if (typeof path !== 'string' || !/^\/assets\/images\/[a-z0-9-]+\/[A-Za-z0-9._-]+$/.test(path) || path.includes('..')) { add('HM_PATH', String(path), line); return; }
    const target = resolve(root, 'site', '.' + path);
    if (!existsSync(target)) {
      try {
        externalInventory ??= imageInventory(root);
        if (verifyBytes) externalEntry(root, path, externalInventory);
        else if (!validateExternalOriginal(path, externalInventory[path])) throw new Error(`Missing original image: ${path}`);
      }
      catch (error) { add('HM_IMAGE', `${path}: ${error.message}`, line); }
      return;
    }
    if (!realpathSync(target).startsWith(realpathSync(resolve(root, 'site')) + sep)) add('HM_PATH', path, line);
  };
  for (const key of ['preview_image', 'cover_image', 'hero_image']) if (data[key]) safeAsset(data[key], 1);
  const figures = new Map();
  for (const figure of data.figures ?? []) {
    if (figures.has(figure.id)) add('HM_IDENTIFIER', figure.id);
    figures.set(figure.id, figure);
    if (['alt', 'source', 'rights_basis'].some(key => typeof figure[key] !== 'string' || !figure[key].trim())) add('HM_FIGURE', figure.id);
    safeAsset(figure.path, metadataLine(figure.path));
  }
  const rolePaths = new Set(['preview_image', 'cover_image', 'hero_image'].map(key => data[key]).filter(Boolean));
  for (const path of rolePaths) if (![...figures.values()].some(figure => figure.path === path)) add('HM_FIGURE', `Image role lacks provenance inventory: ${path}`);
  const used = new Set();
  if (data.hero_image) {
    const hero = [...figures.values()].find(figure => figure.path === data.hero_image);
    if (hero) {
      used.add(hero.id);
      if (hero.alt !== data.hero_alt || hero.caption !== data.hero_caption) add('HM_FIGURE', 'Hero caption and alternative text must match its figure inventory');
    }
  }
  const clean = body.replace(/```[\s\S]*?```|`[^`\n]*`/g, match => match.replace(/[^\n]/g, ' '));
  const lineAt = index => bodyLine + body.slice(0, index).split('\n').length - 1;
  for (const match of clean.matchAll(/\{%\s*include\s+article-figure.html\s+id="([a-z0-9-]+)"\s*%\}/g)) {
    if (!figures.has(match[1])) add('HM_FIGURE', match[1], lineAt(match.index));
    if (used.has(match[1])) add('HM_IDENTIFIER', match[1], lineAt(match.index));
    used.add(match[1]);
  }
  for (const id of figures.keys()) if (!used.has(id) && !rolePaths.has(figures.get(id).path)) add('HM_FIGURE', `Unused figure: ${id}`);
  if (/<\/?(?:script|iframe|img|figure|table|style)\b/i.test(clean) || /!\[[^\]]*\]\(/.test(clean)) add('HM_STRUCTURE', 'Use shared article-figure includes; raw active/media HTML is unsupported');
  const withoutIncludes = clean.replace(/\{%\s*include\s+article-figure.html\s+id="[a-z0-9-]+"\s*%\}/g, '');
  if (/\{%|\{\{/.test(withoutIncludes)) add('HM_STRUCTURE', 'Only the documented shared figure include is allowed');
  if (/\\\\[A-Za-z0-9-]+\\|[A-Za-z]:\\|\.felab\.json|runtime\.sqlite|ОПУБЛИКОВАТЬ В|ОПУБЛИКОВАТЬ ВТОРЫМ|ОПУБЛИКОВАТЬ ТРЕТЬИМ/.test(text)) add('HM_STRUCTURE', 'Private paths or operational metadata must remain outside public Git');
  if (/^#\s+/m.test(clean)) add('HM_STRUCTURE', 'Use H2 sections beneath the shared H1 title');
  for (const heading of clean.matchAll(/^ {0,3}#{2,6}[ \t]+(.+)$/gm)) {
    if (hasTitleEmoji(heading[1])) add('HM_STRUCTURE', 'Use plain text without emoji in section headings', lineAt(heading.index));
  }
  for (const tag of Array.isArray(data.tags) && data.status === 'draft' ? data.tags : []) {
    const canonical = topicLabels.get(topicKey(tag));
    if (canonical && canonical !== tag) add('HM_METADATA', `Prefer the canonical topic label: ${canonical} (received ${tag})`, 1, 'warning');
  }
  if (data.lang === 'ru' && data.series === 'Персоналии' && !(Array.isArray(data.tags) && data.tags.some(tag => topicKey(tag) === topicKey('Персоналии')))) add('HM_METADATA', 'Biographies require the Персоналии tag');
  const anchors = new Set([...clean.matchAll(/\{#([A-Za-z][A-Za-z0-9_-]*)\}/g)].map(x => x[1]));
  for (const id of used) anchors.add(id);
  const notes = new Set([...clean.matchAll(/^\[\^([^\]]+)\]:/gm)].map(x => x[1]));
  for (const match of clean.matchAll(/\[\^([^\]]+)\](?!:)/g)) if (!notes.has(match[1])) add('HM_LINK', `[^${match[1]}]`, lineAt(match.index));
  for (const match of clean.matchAll(/\[[^\]]+\]\(#([^\)]+)\)/g)) if (!anchors.has(match[1])) add('HM_LINK', `#${match[1]}`, lineAt(match.index));
  for (const match of clean.matchAll(/\[[^\]]+\]\(([^\)]+)\)/g)) {
    if (!/^(?:https:\/\/|mailto:|#)/.test(match[1])) add('HM_PATH', match[1], lineAt(match.index));
  }
  const references = new Set([...clean.matchAll(/^\[([^\]^]+)\]:\s+\S/gm)].map(x => x[1].toLowerCase()));
  for (const match of clean.matchAll(/\[([^\]]+)\]\[([^\]]*)\]/g)) {
    const reference = (match[2] || match[1]).toLowerCase();
    if (!references.has(reference)) add('HM_LINK', `[${reference}]`, lineAt(match.index));
  }
  const visibleLinks = clean
    .replace(/\]\(\s*<?https?:\/\/[^\s)]+(?:\s+"[^"\n]*")?\s*\)/gi, match => match.replace(/[^\n]/g, ' '))
    .replace(/^ {0,3}\[[^\]^]+\]:[ \t]*(?:<https?:\/\/[^>\n]+>|https?:\/\/\S+)/gmi, match => match.replace(/[^\n]/g, ' '));
  for (const match of visibleLinks.matchAll(/(?:https?:\/\/|www\.)[^\s<>]+/gi)) {
    add('HM_LINK', 'Use descriptive link text instead of a visible URL', lineAt(match.index));
  }
  const mathPattern = /\$\$([\s\S]*?)\$\$|(?<![\\$])\$(?!\$)([^\n$]*?)\$(?!\$)/g;
  let formulaCount = 0;
  function checkMath(source, location, inlineOnly = false) {
    const remaining = source.replace(mathPattern, (match, display, inline, offset) => {
      formulaCount++;
      if (inlineOnly && display !== undefined) add('HM_MATH', 'Figure captions support inline math only', location(offset));
      try { katex.renderToString((display ?? inline).trim(), {displayMode: display !== undefined, throwOnError: true, trust: false, strict: 'error'}); }
      catch (error) { add('HM_MATH', error.message, location(offset)); }
      return match.replace(/[^\n]/g, ' ');
    });
    if (/(?<!\\)\$/.test(remaining) || /\\(?:begin|end)\{/.test(remaining)) add('HM_MATH', 'Unmatched delimiters or LaTeX outside dollar math');
  }
  checkMath(clean, lineAt);
  for (const id of used) {
    const caption = figures.get(id)?.caption;
    if (typeof caption === 'string' && caption.includes('$')) {
      checkMath(caption, () => metadataLine(caption), true);
    }
  }
  if (formulaCount > 0 && data.math !== true) add('HM_MATH', 'math: true is required');
  return {...article, findings, formulaCount, figureCount: used.size};
}

export function checkContract(root) {
  const failure = [{code: 'HM_CONTRACT', severity: 'error', file: 'schemas/article-v1.schema.json'}];
  try {
    const lock = JSON.parse(readFileSync(resolve(root, 'schemas/contract-lock.json'), 'utf8').replace(/^\uFEFF/, ''));
    const bytes = readFileSync(resolve(root, 'schemas/article-v1.schema.json'));
    const contract = JSON.parse(bytes);
    const hash = createHash('sha256').update(bytes).digest('hex');
    return lock.version === 1 && lock.repository === 'Fuzzy-Technologies/history_math'
      && lock.canonical_path === 'schemas/article-v1.schema.json'
      && contract.$id === 'urn:history-math:article:1' && hash === lock.sha256 ? [] : failure;
  } catch {
    return failure;
  }
}

export function articleFiles(root) {
  const files = [];
  const visit = directory => {
    for (const entry of readdirSync(directory, {withFileTypes: true})) {
      const target = resolve(directory, entry.name);
      if (entry.isSymbolicLink()) throw new Error('Article source paths cannot contain symbolic links');
      if (entry.isDirectory()) visit(target);
      else if (entry.isFile() && entry.name.endsWith('.md')) files.push(relative(root, target).split(sep).join('/'));
    }
  };
  visit(resolve(root, 'site/_articles'));
  return files.sort();
}

export function checkSources(root, files = articleFiles(root), language, scope) {
  const identities = new Set();
  const findings = checkContract(root);
  const articles = [];
  const inventory = imageInventory(root);
  for (const file of files) {
    const text = readFileSync(resolve(root, file), 'utf8');
    let parsed;
    try { parsed = parseArticle(text); }
    catch (error) { findings.push({code: 'HM_METADATA', severity: 'error', file, line: 1, detail: error.message}); continue; }
    if (parsed.data.schema_version !== 1) {
      if (!/^site\/_articles\/demo-(?:abacus|area|geometry|reading|notation)\.md$/.test(file)) findings.push({code: 'HM_METADATA', severity: 'error', file, line: 1, detail: 'schema_version: 1 is required for new article packages'});
      continue;
    }
    const data = parsed.data;
    const sources = [...(Array.isArray(data.figures) ? data.figures.map(figure => figure?.path) : []),
      data.preview_image, data.cover_image, data.hero_image];
    const verifyBytes = !scope || scope.files.has(file) || scope.files.has(`reviews/${data.article_id}.json`) ||
      sources.some(path => typeof path === 'string' && (scope.paths.has(path) || scope.owners.has(path) ||
        inventory[path]?.variants?.some(variant => scope.paths.has(variant.path))));
    const options = {verifyBytes, inventory};
    const result = checkArticle(text, file, root, identities, options);
    findings.push(...result.findings);
    if (result.data) findings.push(...checkReview(text, result.data, root, language, options));
    articles.push({file, id: result.data?.article_id, url: articleUrl(result.data?.permalink, result.data?.lang), formulas: result.formulaCount, figures: result.figureCount});
  }
  return {findings, articles};
}
