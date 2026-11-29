# Brain Ring

The journal links to the game at `/ru/brain-ring/` and `/brain-ring/`. The two editions share the same static player. Build an offline HTML file for review with `node scripts/brain-ring-preview.mjs /path/to/brain-ring-preview.html` after `npm ci`. The file includes both languages and the three images needed by the game.

## Editing questions

Edit `site/_data/brain_ring/ru.yaml` and `en.yaml` in a text editor. Keep `source_id` stable across editions and formulations. Use the same difficulty in both editions for a shared source question. The level lists in `pilot.yaml` select questions and order the tiers. The English edition skips IDs absent from its bank.

| Field                                         | Use                                                                                                                                                  |
| --------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------- |
| `prompt`                                      | The question players see.                                                                                                                            |
| `answer`                                      | The answer key for the chosen format. For short input, keep each accepted variant as a separate string. Quote numeric and punctuation-only variants. |
| `answer.input`                                | Optional short-input normalization: `formula`, `quantity`, `speed` or `percent`.                                                                     |
| `answer_text`                                 | The shortest useful canonical answer. Put dates, biographies and proofs in the explanation.                                                          |
| `digest`, `author_explanation`, `author_note` | Explanation and optional source material, displayed under one collapsible heading. Keep distinct supplementary information only.                     |
| `links`                                       | Optional localized journal publication links with `title` and `url` entries.                                                                         |

Short input always ignores capitalization and repeated whitespace. Formula mode also accepts equivalent keyboard spellings for operators and exponents. Quantity answers can omit units. Keep ordinary word inflections as explicit variants. Use `single_choice` for answers that are difficult to type. Questions marked `choice_kind: person` have 4, 6 or 8 options for beginner, intermediate or expert difficulty. Use `self_check` for genuine worked solutions.

## Game and cards

Each round draws six unused source IDs and favors varied topics and formats. The timed mode uses one turn of the owl's stopwatch per 60 seconds. Answer windows are 45, 60, 75 or 120 seconds depending on the format. The interface stops timing when an answer is submitted or the time expires. Practice uses the same questions without a timer.

The results show scores by round. Perfect scores earn Brain Ring Master, scores from 75% earn Mathematics Expert, and scores from 50% earn Solution Seeker. All other scores earn Brain Ring Player. A topic distinction requires two or more correct answers in that topic and at least 75% accuracy.

For example, 6/6 earns Brain Ring Master. A score of 14/18 with 3/4 history answers right earns Mathematics Expert and Mathematical History Explorer. A score of 3/6 earns Solution Seeker. Users can export a PNG in Parchment, Copper or Night. Sharing uses the device's share sheet where image sharing is available and falls back to the score and a link.

The game banner uses the owner-supplied Brain Ring illustration. The result cards use resized copies of the published Russian and English journal logos. The files in `site/assets/brain-ring/` are local WebP derivatives. Runtime game assets and data are served by Pages.

Run `node --test tests/brain-ring*.test.mjs` to exercise both languages, all modes and rounds, answer handling and award thresholds.
