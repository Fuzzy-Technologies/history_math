import {basename} from 'node:path';
import {pathToFileURL} from 'node:url';
import {configuredClient, responseBytes} from './s3-media.mjs';
import {applyCleanup, mediaVersions, verifyCurrentMedia} from './media-cleanup.mjs';
import {currentPublication, currentReferences, guardedHeads, rawReferenceBlob, referenceIdentity} from './media-cleanup-references.mjs';

export function retirementKeys(input) {
  const keys = [...new Set((input ?? '').trim().split(/\s+/))];
  const route = /^pdf\/[a-f0-9]{64}\/(hm-(?:tt-)?[a-f0-9]{12})-(ru|en)\.pdf$/;
  if (!keys.every(key => route.test(key)) || new Set(keys.map(key => route.exec(key)[1])).size !== 1) {
    throw new Error('Specify exact PDF keys for one bilingual article');
  }
  return keys;
}

async function retire() {
  const keys = retirementKeys(process.env.RETIRED_PDF_KEYS);
  if (process.env.GITHUB_EVENT_NAME !== 'workflow_dispatch' || process.env.GITHUB_REF !== 'refs/heads/master') throw new Error('Manual master dispatch required');
  const live = await currentPublication({pages: false});
  const references = await currentReferences({root: process.cwd(), readBlob: rawReferenceBlob});
  if (references.master_sha !== process.env.GITHUB_SHA) throw new Error('Master changed since dispatch');
  const protectedKeys = new Set([...live.protectedKeys, ...references.keys, ...references.versions.map(item => item.key)]);
  if (keys.some(key => protectedKeys.has(key))) throw new Error('A requested PDF is still referenced');
  for (const name of new Set(keys.map(key => basename(key)))) {
    const current = live.pdfObjects.filter(obj => obj.filename === name);
    if (current.length !== 1) throw new Error('Missing unique replacement for ' + name);
    await verifyCurrentMedia(current);
    const slug = name.slice(0, -4);
    const page = 'https://history-math.org/' + (slug.endsWith('-ru') ? 'ru/' : '') + 'publications/' + slug + '/';
    const html = await responseBytes(await fetch(page, {redirect: 'error', cache: 'no-store', signal: AbortSignal.timeout(60000)}), 5000000);
    if (!html.toString('utf8').includes('href="' + current[0].url + '"')) throw new Error('Live article link differs from replacement');
  }

  const guard = async () => {
    if (referenceIdentity(await guardedHeads()) !== referenceIdentity(references) ||
        (await currentPublication({pages: false})).digest !== live.digest) throw new Error('Live publication or source references changed');
  };
  const client = configuredClient();
  try {
    const now = Date.now();
    const versions = await mediaVersions(client, now, keys);
    const deletions = versions.filter(item => keys.includes(item.key));
    const plan = {version: 2, policy: 'current-only-v1', generated_at: new Date(now).toISOString(),
      deletions, retained: [], protected_keys: [...protectedKeys], pinned_versions: []};
    await guard();
    await applyCleanup(client, plan, {guard, journal: async result => console.log(JSON.stringify(result))});
    const remaining = await mediaVersions(client, Date.now(), keys);
    if (remaining.some(item => keys.includes(item.key))) throw new Error('Requested versions remain in storage');
    console.log('Confirmed absent:', keys.join(', '));
  } finally { client.destroy(); }
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) await retire();
