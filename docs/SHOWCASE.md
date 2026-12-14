# Showcase data and rollback

Both public routes, /showcase/ and /ru/showcase/, are static Jekyll pages.
The unchanged journal CSS and image viewer belong here. Product data comes
from the [company catalog](https://github.com/Fuzzy-Technologies/fuzzy-technologies.github.io/tree/a695e178e2f9d0170799df95d763581ded3406db/store)
at the exact commit in [store.lock.json](../store.lock.json).

## Build

Run `npm ci` before `bundle exec jekyll build` from the repository root.
The Showcase generator calls `node scripts/store.mjs` once per build. It reads
only the public JSON and Draft 7 schema from raw.githubusercontent.com, checks
the full commit ID, SHA-256 digests, version, shape, IDs, orders and preview
mapping, then selects the union of the local category and item ID allowlists.
The journal opts into five IDs. Catalog 1.1.0 publishes four of them.
The item field `sale_status: "withdrawn"` takes precedence over both lists.
The 2026 calendar keeps its ID, images and offers in the company catalog.
An omitted status means `active`. To restore a product, mark it active in
the company catalog, check its offers and update the pin below. Only enabled
formats and external links are rendered. Direct offers remain disabled in v1.

The build aborts on a download or validation error, a missing selection, an
empty result, or a mismatch in rendered product IDs and seller URLs. No
browser fetch, token, shared styles, remote code or local catalog fallback is
involved. The existing deploy job needs a successful build and artifact upload.
A failed build leaves the last Pages deployment serving readers.

## Update

1. Merge the company catalog PR and obtain the full 40-character commit SHA.
   Check the source diff and published media before updating the journal.
2. On a journal feature branch, adjust `ids` or `categories` in the lock if
   needed. Run `node scripts/store.mjs --pin <company-commit-sha>`. It checks
   both files and updates only the lock. A schema digest change needs an
   explicit compatibility review in the consumer before that command can pass.
3. Review `git diff -- store.lock.json`, run `node --test tests/publications.test.js`,
   inspect both locales and merge via PR. Check the Pages run and live pages.
   Other consumers, including Academy, should keep their own pin and selection.

## Recovery

Restore the last working lock on a feature branch with
`git restore --source=<good-journal-commit> -- store.lock.json`, test and
merge via PR. This works even if a newer company catalog is already published.
The adapter accepts both reviewed schema digests. Rolling back to 1.0.0
also restores the calendar because that revision predates withdrawal.
If GitHub raw delivery is unavailable, the current Pages site stays live.
Retry the build after recovery. For a full rollback of this initial migration,
revert the journal migration squash commit in a PR. The original
`site/_data/publications.json` remains intact as a frozen migration fixture.
Do not update its cards or use it as an automatic fallback.
