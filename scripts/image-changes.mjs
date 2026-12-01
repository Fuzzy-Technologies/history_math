import {execFileSync} from 'node:child_process';
import {isDeepStrictEqual} from 'node:util';

const sha = /^[a-f0-9]{40}$/;
const inventoryPath = /^site\/_data\/(?:image_assets\.json|article_image_assets\/[^/]+\.json)$/;
const publicationPath = 'site/_data/image_publication.json';
const exceptionsPath = 'site/_data/image_size_exceptions.json';
const imageFile = /^site\/.+\.(?:png|jpe?g|jfif|gif|webp|svgz?|avif|apng|ico|bmp|tiff?|heic|heif|jxl)$/i;

const git = (root, ...args) => execFileSync('git', args, {cwd: root, encoding: 'utf8',
  stdio: ['ignore', 'pipe', 'pipe'], maxBuffer: 16 * 1024 * 1024});

export function isImagePath(path) {
  return path.startsWith('/') && !path.includes('\\') && !path.split('/').includes('..') && imageFile.test('site' + path);
}

export function trackedImagePaths(root) {
  return git(root, 'ls-files', '-z', '--', 'site').split('\0').filter(file => imageFile.test(file)).map(file => file.slice(4));
}

export function imageChanges(root, base, mergedHead) {
  if (!sha.test(base || '') || /^0+$/.test(base)) throw new Error('No image comparison base');
  const head = git(root, 'rev-parse', 'HEAD').trim();
  let comparison = head;
  if (mergedHead) {
    if (!sha.test(mergedHead) || git(root, 'show', '-s', '--format=%P', mergedHead).trim() !== `${base} ${head}`) {
      throw new Error('PR merge revision does not match the base and checked head');
    }
    comparison = mergedHead;
  }
  const changes = git(root, 'diff', '--name-status', '--no-renames', '-z', base, comparison).split('\0');
  const paths = new Set();
  const files = new Set();
  const owners = new Set();
  for (let index = 0; index + 1 < changes.length; index += 2) {
    const [status, file] = changes.slice(index, index + 2);
    files.add(file);
    if (imageFile.test(file)) paths.add(file.slice(4));
    if (!inventoryPath.test(file) && file !== publicationPath && file !== exceptionsPath) continue;
    const read = revision => {
      const value = JSON.parse(git(root, 'show', `${revision}:${file}`));
      return file === publicationPath ? value.replacements : value;
    };
    const before = status === 'A' ? {} : read(base);
    const after = status === 'D' ? {} : read(comparison);
    for (const path of new Set([...Object.keys(before), ...Object.keys(after)])) {
      if (isDeepStrictEqual(before[path], after[path])) continue;
      if (inventoryPath.test(file)) owners.add(path);
      if (!inventoryPath.test(file) || before[path] === undefined || after[path] === undefined) {
        paths.add(path);
        for (const variant of (before[path] ?? after[path])?.variants ?? []) paths.add(variant.path);
        continue;
      }
      const {variants: oldVariants = [], ...oldOriginal} = before[path] ?? {};
      const {variants: newVariants = [], ...newOriginal} = after[path] ?? {};
      if (!isDeepStrictEqual(oldOriginal, newOriginal)) paths.add(path);
      const oldByPath = new Map(oldVariants.map(variant => [variant.path, variant]));
      const newByPath = new Map(newVariants.map(variant => [variant.path, variant]));
      for (const variant of new Set([...oldByPath.keys(), ...newByPath.keys()])) {
        if (!isDeepStrictEqual(oldByPath.get(variant), newByPath.get(variant))) paths.add(variant);
      }
    }
  }
  return {paths, files, owners};
}
