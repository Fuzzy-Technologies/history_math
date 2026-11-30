# Development protocol

Version: 1.4. Project: Mathematics with Mansur (`history_math`). This owner-controlled contract applies to human contributors and automation. Its initial creation is authorized by the prototype task; future changes require owner instruction.

## Architecture and authority

The pipeline reads existing FELab metadata and NAS originals, prepares public Markdown/assets in this repository, and builds them through Jekyll. FELab is used only as a read-only source of existing article metadata and digests; images come from each original article's corresponding NAS directories. Do not add code, branches, targets, production Works or cache records to the private FELab for this site. NAS remains the source of truth for original author material. This repository owns the article schema, templates, checks, documentation and the single editable publication derivative. Private reconciliation evidence stays in ignored local files here. No SQLite/FTS, locks, NAS paths, local session state or full `.felab.json` may be exported. [ADR 0001](docs/adr/0001-archive-article-pilot.md) describes the owner-authorized review pilot; production publication still requires human approval.

## Change process

1. Inspect live HEAD, worktree and repository instructions.
2. Define the affected content, layout or infrastructure contract.
3. Make a focused change on `feature/*` branched from `master`.
4. Run relevant source checks and inspect the diff. Use fast source and template checks for layout and logic changes.
5. Push without history rewriting and open a PR to `master`. Assign it to `Tim55667757`, add the `documentation` label, and verify both fields. The owner-authorized article preparation exception below permits replacing a pinned article branch after verified external storage.
6. For article PRs, obtain Timur's final `Approved`, complete the delegated publication preparation and current-head CI checks, then merge into `master` on his behalf. For other PRs, follow their explicit merge authorization. The article merge starts the existing Pages deployment; no second promotion PR is required.

For article PRs, Timur may edit the existing branch directly or request corrections from the agent. When satisfied with the complete bilingual package, images and listed editorial questions, he posts a new PR discussion comment or submits an overall review whose main body contains only `Approved` from `Tim55667757` (the review may have GitHub state `COMMENTED`). On 2026-10-19 he explicitly delegated the subsequent technical preparation and merge to the agent, superseding the earlier requirement that he merge articles himself. No additional confirmation is needed for that approved package.

Treat the comment as the owner's editorial decision and permission to publish the reviewed revision. Verify its author and actual comment/review context; prefer a submitted review's explicit `commit_id` when pinning the reviewed source commit, and retain the approval comment URL and source commit with the review data. An unqualified approval accepts the current wording: remaining questions may be recorded as accepted with that evidence, without inventing historical answers. An agent-written record or a green check is never a substitute for real owner approval. If the reviewed revision cannot be established, stop before publication and obtain a new approval.

After approval, preserve the reviewed prose, formulas, captions, translations and image bytes. The agent may finalize publication status and approval metadata, calculate the required package digests, refresh the PR description and transition it out of draft without asking for another approval. Any subsequent editorial or image change requires renewed review and a new `Approved`; editing an old approval comment is not a new approval. Recheck the live head and successful required CI for the final commit before merging with an expected-head SHA. Follow the master publication run and report the actual site/PDF result or a concrete blocker. The existing guarded cleanup handles eligible merged branches.

Never merge a PR, publish a release/tag, or change visibility without explicit authorization. Do not enable auto-merge or repository-wide automatic branch deletion. The guarded existing cleanup workflow deletes only eligible merged feature branches into `master`.

The owner has explicitly authorized preparation automation and parallel processing of article PRs #56–#245. Article-original storage releases use only `article-originals-*` tags anchored to clean `master`, immutable content-addressed asset names, and verified SHA-256 receipts. They are storage containers, not product releases or approval to publish articles. Preparation may replace an unmerged same-repository article branch with a clean commit after all excluded originals have been publicly downloaded and verified. Use a pinned head and an atomic lease; stop on concurrent changes. Retain the PR number, texts, dates, previews, pending editorial review, assignees and labels. Never rewrite `master`, remove source originals from NAS, or claim GitHub has purged old PR objects.

When processing an article, the editorial agent explicitly dispatches `article-prepare.yml` from `master` with that single PR number. Opening a PR alone runs source CI. Wait for the preparation receipt and verify `Prototype checks` on its applied head before continuing review or publication. A paused wave or publication monitor remains paused until the owner resumes it. See [the preparation command](docs/article-preparation.md#contributor-workflow).

Feature and PR checks validate source data. On 2026-10-21 the owner authorized a light path for article Markdown, article-owned images and review/image manifests: keep source/schema, approval, image hash and Markdown checks, and omit unrelated regression suites. Code, layout, new pages/sections and unclassified changes require the full source contract suite. Site rendering and PDF generation remain in the owner-approved `master` publication workflow. Every publication still validates the actual built URLs/assets, language indexes, complete catalog coverage and output size before upload. See [publication performance](docs/PUBLICATION_PERFORMANCE.md). This follows the owner's instruction to avoid feature-site builds and browser checks during preparation.

Every PR, including publication PRs and drafts, must have `Tim55667757` as an assignee and the `documentation` label. Add these fields without replacing other assignees or labels. The PR metadata workflow applies this rule on opening and reopening; contributors must still verify it. Historical PRs were reconciled at the owner's request.

## Languages and editorial claims

The README, source code, comments and technical documentation must be written in English. Other languages belong only in localized site content, UI text and locale-specific test fixtures. Default locale and original article language are independent. Do not require English-first drafting or fabricate translations. Every public page has its own canonical URL. Only existing published counterparts share `translation_key` and hreflang.

Adapt both new and archival Russian articles for English-speaking readers. Preserve the author's voice, mathematical meaning and historical distinctions. Use the terminology, spelling and mathematical notation that readers would encounter in contemporary English-language scholarly and popular science publications. For example, write the Russian decimal `3,14` as `3.14` in English prose, equations and captions. Preserve the wording and notation of historical quotations when they are part of the evidence, and explain them in the surrounding prose.

For poetry quoted in either direction (Russian to English or English to Russian), look first for a published professional translation into the target language. Check the quoted lines against the edition, name the translator or translators and cite the source. When the argument turns on the poet's wording, include the relevant original alongside the translation. If a suitable published translation cannot be found, identify any editorial rendering as such.

Automation comments, summaries, recommendations and generated PR descriptions use local message dictionaries. Read the actual PR head branch, including forks: a lowercase terminal `-ru` selects Russian, a lowercase terminal `-en` selects English, and every other name falls back to English. Intermediate `ru`, uppercase suffixes and `-ru-fix` do not select Russian. This rule never changes article `lang`; check codes and required CI names remain stable. Technical success means that editorial review is pending, not that scientific review or publication approval has occurred.

Demo content must remain visibly marked and must not be attributed as authored scholarship by Mansur or Timur. Do not invent historical sources or license the authors' work. Keep factual claims grounded in actual supplied materials when real articles replace demos.

## UI and asset rules

Use the owner-requested sepia science-magazine design: ivory paper, dark brown ink, restrained copper accents, engraved illustrations and readable Cyrillic typography. Draw on mid-century editorial composition while keeping mobile reading vertical and comfortable. Avoid company-site neon effects. The owner-authorized Yandex.Metrika counter `113730251` runs only in production; development, editorial previews and PDF rendering must not send analytics. Production browser checks stub the counter's network requests. All local paths must use the project base path. Keep shared layouts separate from Markdown article bodies. Respect reduced motion, keyboard focus, semantic navigation and responsive reading.

## Validation and evidence

### Original image size policy (owner instruction, 2026-10-30)

`docs/IMAGE_SIZE_POLICY.md` is mandatory for published content and every open article PR. MB means 1,000,000 bytes. Keep originals below 10 MB where practicable; at 10 MB report a recommendation, at 13 MB require a critical warning and a one-use exception documented in the PR, and reject any image above 15 MB without an override. Exceptions bind one exact SHA-256 and size and cannot authorize later replacements. Normalize oversized raster downloads to JPEG without resizing, using the highest quality that fits the hard limit and 4:4:4 chroma sampling. Preserve source evidence and verify generated dimensions, hashes, public URLs and original-download controls before retiring the replaced stored objects.

The owner explicitly authorized this technical image normalization for existing publications and all 28 remaining article PRs. This does not approve pending articles for publication or authorize editorial text/date changes. The technical normalization and its original-to-JPEG receipts must remain separate from editorial approval evidence.

Changes affecting source/publication contracts need mutation tests for rejected inputs. Validate built URLs, assets, languages, canonical/hreflang and indexes. Verify literal `$...$` and `$$...$$` through Markdown into the browser. Check search case, Cyrillic Yo/Ye equivalence, empty queries and no-result behavior, plus safe archive rotation. The owner paused browser and visual regression runs. Automated source checks have a five-minute ceiling. Article/image-only updates retain the light source and output gates.

CI must succeed for the current PR SHA. The mere presence of a workflow is not evidence it ran. Cleanup mocks prove decision logic only; a real merged event remains unverified until an owner-approved merge. Production workflow guards must reject non-master refs even on manual dispatch. Do not claim the site was published when only a PR or artifact exists.
