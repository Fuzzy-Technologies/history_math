import {readFileSync, writeFileSync, mkdirSync} from 'node:fs';
import {resolve} from 'node:path';
import {spawnSync} from 'node:child_process';
import {checkSources, checkArticle} from './article-checks.mjs';
import {digestProblems} from './article-digest.mjs';
import {parseArticle} from './article-frontmatter.mjs';
import {checkBrowser} from './article-browser.mjs';
import {reportLanguage, overall, humanReport, checksForProfile} from './article-messages.mjs';
import {imageInventory} from './external-originals.mjs';
import {imageSizeFindings, publicationReplacements, publicationSizeExceptions, unmanagedImageFindings} from './image-publication.mjs';
import {imageChanges, trackedImagePaths} from './image-changes.mjs';

const root = resolve('.');
const args = process.argv.slice(2);
const profile = args.includes('--source-only') ? 'source' : 'full';
const option = (key, fallback) => args.includes(key) ? args[args.indexOf(key) + 1] : fallback;
const branch = option('--branch', process.env.PR_HEAD_REF ?? process.env.GITHUB_HEAD_REF ?? spawnSync('git', ['branch', '--show-current'], {encoding: 'utf8'}).stdout.trim());
const commit = option('--commit', process.env.PR_HEAD_SHA ?? spawnSync('git', ['rev-parse', 'HEAD'], {encoding: 'utf8'}).stdout.trim());
const report = {version: 1, profile, commit, branch, language: reportLanguage(branch), checks: Object.fromEntries(checksForProfile(profile).map(key => [key, 'not_run'])), findings: [], articles: [], pages: []};
if (process.env.GITHUB_RUN_ID && process.env.GITHUB_REPOSITORY) report.artifact_url = `${process.env.GITHUB_SERVER_URL ?? 'https://github.com'}/${process.env.GITHUB_REPOSITORY}/actions/runs/${process.env.GITHUB_RUN_ID}`;
mkdirSync('test-results', {recursive: true});
const python = option('--python', process.env.PYTHON_EXECUTABLE ?? 'python3');
const run = (code, executable, params, timeout = 180000, input) => {
  const result = spawnSync(executable, params, {encoding: 'utf8', shell: false, timeout, input, env: {...process.env, PYTHONIOENCODING: 'utf-8'}});
  if (result.error || result.status !== 0) {
    // Diagnostics contain only the public checkout and its tool output, never editorial source locations.
    report.findings.push({code, severity: 'error', detail: (result.error?.message ?? (result.stderr + result.stdout)).slice(-6000)});
    return false;
  }
  return true;
};
try {
  let scope;
  if (process.env.IMAGE_BASE_SHA) {
    try {
      scope = imageChanges(root, process.env.IMAGE_BASE_SHA, process.env.IMAGE_MERGE_SHA);
      console.log(`Image checks: ${scope.paths.size} changed image paths`);
    } catch (error) {
      console.log(`Image comparison unavailable; checking the full inventory: ${error.message.split('\n')[0]}`);
    }
  }
  const verifyImages = process.env.VERIFY_IMAGE_BYTES === 'true';
  const source = checkSources(root, undefined, report.language, verifyImages ? scope : undefined);
  run('HM_MARKDOWN', python, ['tools/markdown_tables.py']);
  report.findings.push(...source.findings);
  if (verifyImages) {
    run('HM_IMAGE', python, scope ? ['tools/image_assets.py', '--paths-from-stdin'] : ['tools/image_assets.py'],
      120000, scope && JSON.stringify([...scope.paths]));
  }
  if (!scope || scope.paths.size) {
    const inventory = imageInventory(root);
    const exceptions = publicationSizeExceptions(root);
    report.findings.push(...imageSizeFindings(inventory, publicationReplacements(root), exceptions, scope?.paths));
    if (scope || verifyImages) {
      report.findings.push(...unmanagedImageFindings(root, inventory, exceptions, scope?.paths ?? trackedImagePaths(root)));
    }
  }
  report.articles = source.articles;
  for (const article of source.articles) {
    const {data} = parseArticle(readFileSync(resolve(root, article.file), 'utf8'));
    for (const detail of digestProblems(data.description, data.lang)) {
      report.findings.push({code: 'HM_DIGEST', severity: 'error', file: article.file, line: 1, detail});
    }
  }
  for (const template of ['templates/article.md', 'templates/minimal-article.md']) {
    report.findings.push(...checkArticle(readFileSync(template, 'utf8'), template, root).findings.filter(x => x.severity === 'error'));
  }
  report.checks.source = report.findings.some(x => x.severity === 'error') ? 'fail' : 'pass';
  if (profile === 'full' && report.checks.source === 'pass') {
    const preview = resolve(option('--preview-dir', 'test-results/article-preview'));
    if (args.includes('--existing-preview')) {
      const manifest = JSON.parse(readFileSync(resolve(preview, 'review-build.json')));
      if (manifest.commit !== commit) throw new Error('Preview commit does not match the checked commit');
      report.checks.build = manifest.jekyll === 'pass' ? 'pass' : 'not_run';
    } else {
      report.checks.build = run('HM_BUILD', option('--bundle', 'bundle'), ['exec', 'jekyll', 'build', '--config', '_config.yml,_config.reference.yml,_config.review.yml', '--trace']) ? 'pass' : 'fail';
      if (report.checks.build === 'pass') writeFileSync(resolve(preview, 'review-build.json'), JSON.stringify({commit, jekyll: 'pass'}));
    }
    if (report.checks.build === 'pass') {
      report.checks.output = run('HM_OUTPUT', option('--python', process.env.PYTHON_EXECUTABLE ?? 'python3'), ['scripts/check_site.py', preview, '/history_math', 'https://fuzzy-technologies.github.io']) ? 'pass' : 'fail';
      const browser = await checkBrowser(preview, report.articles, resolve('test-results/article-screenshots'));
      report.findings.push(...browser.findings); report.pages = browser.pages;
      report.checks.browser = browser.findings.length ? 'fail' : 'pass';
    }
  }
} catch (error) { report.findings.push({code: 'HM_REQUIRED', severity: 'error', detail: error.message}); }
for (const [check, state] of Object.entries(report.checks)) if (state === 'not_run') report.findings.push({code: 'HM_REQUIRED', severity: 'warning', detail: check});
report.result = overall(report);
writeFileSync('test-results/article-report.json', JSON.stringify(report, null, 2));
writeFileSync('test-results/article-report.md', humanReport(report));
if (process.env.GITHUB_STEP_SUMMARY) writeFileSync(process.env.GITHUB_STEP_SUMMARY, humanReport(report), {flag: 'a'});
console.log(humanReport(report));
process.exitCode = report.result === 'pass' ? 0 : 1;
