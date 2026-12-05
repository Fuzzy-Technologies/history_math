# Brain Ring

Open the game from the localized journal menu or directly at `/ru/brain-ring/` or `/brain-ring/`. When a mouse passes over the menu entry, a square cover follows the pointer inside the viewport. Both editions appear in the sitemap.

For an offline review, build the Jekyll site and run `node scripts/brain-ring-preview.mjs /path/to/preview _site`. Keep the two generated HTML files together so the language switcher can open either one.

## Editing questions

Edit `site/_data/brain_ring/ru.yaml` and `en.yaml` in a text editor. Keep `source_id` stable across editions and formulations. Use the same difficulty in both editions for a shared source question. Each locale draws from its entire bank using the question's difficulty.

The page embeds the corresponding bank as masked UTF-8 bytes encoded in Base64. The browser decodes it locally for play and feedback. The mask is public and the source YAML remains public.

| Field                                         | Use                                                                                                                                                                      |
| --------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `prompt`                                      | The question players see.                                                                                                                                                |
| `review_label`                                | A question-specific caption of one to three words in the bank's language, shown on the mistake review button.                                                            |
| `answer`                                      | The answer key for the chosen format. For short input, keep each accepted variant as a separate string. Quote numeric and punctuation-only variants.                     |
| `answer.input`                                | Optional normalization for `digit_sequence`, `unordered_integer_pair`, `words`, `unordered_words`, `spelling`, `formula`, `quantity`, `speed`, `percent`, or `fraction`. |
| `answer_text`                                 | The shortest useful canonical answer. Put dates, biographies and proofs in the explanation.                                                                              |
| `digest`, `author_explanation`, `author_note` | Explanation and optional source material under one heading, open initially when present. Keep distinct supplementary information only.                                   |
| `links`                                       | Optional localized journal publication links with `title` and `url` entries.                                                                                             |

Short input ignores capitalization and normalizes grouped digits, apostrophes, dash variants and ё/е. Use `words` to match all the words in a textual answer in order, and `unordered_words` when their order carries no meaning. Both treat punctuation and whitespace as separators and require exactly the words of one accepted variant. Keep inflections and synonyms as explicit variants. For selected terms, `spelling` also allows punctuation between words and one typo in a word of at least six letters.

Use `unordered_integer_pair` when either order of two integers is valid. Players can separate them with spaces, a comma, a semicolon, “and” or “и”. Keep ordered sequences on their own scoring rules.

Use `digit_sequence` for phone numbers and lock codes. Players can omit separators or use spaces, commas, slashes, dashes and semicolons between digits. Every digit must match in order.

Use the literal answer list for punctuation or notation questions. Quantities can omit their primary unit. A different unit needs an explicit equivalent answer, such as `5000 m` alongside `5 km`. Fraction answers accept equivalent fractions and any explicitly listed decimal values. Use `single_choice` for formulas and worked answers. Questions marked `choice_kind: person` or `worked_answer` have 4, 6 or 8 options for beginner, intermediate or expert difficulty.

## Game and cards

Each round draws six unused source IDs and favors varied topics and formats among the first three eligible questions in the shuffled pool. If there are too few expert questions for the remaining expert rounds, each expert round can use up to two intermediate questions. In timed mode, every question starts with the selected 30, 45 or 60 seconds. The default is 45 seconds. The countdown and the dial show the same remaining second and stop when the player submits an answer, skips the question or runs out of time. A skip uses the attempt, shows the correct answer and appears in the mistakes review. Practice uses the same questions without a timer.

The dial window uses separate drums for the minute and each second digit. Only the changing seconds roll. The painted colon stays fixed.

On narrow screens, selecting a mistake scrolls to its review panel. **Back to mistakes** returns to the selected cell.

Between rounds, the results panel shows the score for the completed round and the running total from the second round onward. Continue starts the next round early. In timed mode, the next round also starts automatically after a fresh countdown of the selected duration.

The total score determines the result card. Scores in the encouragement range receive the encouragement card alone.

| Result                        | One round | Two rounds | Three rounds |
| ----------------------------- | --------- | ---------- | ------------ |
| Encouragement card            | 0         | 0–2        | 0–4          |
| Brain Ring Player             | 1         | 3          | 5            |
| Puzzle Enthusiast             | 2         | 4–5        | 6–8          |
| Inventor                      | 3         | 6–7        | 9–11         |
| Mathematics Scholar           | 4         | 8–9        | 12–14        |
| History of Mathematics Expert | 5         | 10–11      | 15–17        |
| Brain Ring Master             | 6         | 12         | 18           |

The results show individual round scores. A topic distinction requires two or more correct answers in that topic and at least 75% accuracy. The card's comic uses an illustrated character for the rank and a prop from the distinction or the player's strongest correct topic. The card labels the prop with the distinction name or the player's best topic. The portraits are fictional figures drawn in the journal's engraving style.

The card starts with «Игрок» or “Gamer” and inherits the current journal theme. Players can edit the name and choose Parchment, Indigo or Night. **Download** saves the image as a PNG. **Share card** opens the system picker with the current image and a generated caption that includes the score, any rank and topic, and the direct game URL. The receiving app controls how it imports the image and caption.

The settings screen uses the localized square engravings approved for the announcement. Their WebP derivatives serve the settings screen and menu preview. The full-size JPEGs are available in the image viewer and provide the link preview artwork for sharing, including on Telegram. During play and on the results screen, the Russian banner uses the owner-supplied illustration and the English banner localizes its title. The offline preview embeds the same covers, and the card renderer uses the published journal logo in the corresponding language.

Run `node --test tests/brain-ring*.test.mjs` to exercise both languages, all modes and rounds, answer handling and award thresholds.

## Award previews

These PNGs illustrate all six ranks, all eight topic distinctions, the encouragement card, and the three card designs.

| Topic                    | Score | Design    | Russian PNG                                         | English PNG                                         |
| ------------------------ | ----- | --------- | --------------------------------------------------- | --------------------------------------------------- |
| Geometry                 | 6/6   | Parchment | [Preview](previews/brain-ring/ru/geometry.png)      | [Preview](previews/brain-ring/en/geometry.png)      |
| History                  | 5/6   | Night     | [Preview](previews/brain-ring/ru/history.png)       | [Preview](previews/brain-ring/en/history.png)       |
| Logic                    | 4/6   | Indigo    | [Preview](previews/brain-ring/ru/logic.png)         | [Preview](previews/brain-ring/en/logic.png)         |
| Arithmetic               | 2/6   | Parchment | [Preview](previews/brain-ring/ru/arithmetic.png)    | [Preview](previews/brain-ring/en/arithmetic.png)    |
| Algebra                  | 6/12  | Night     | [Preview](previews/brain-ring/ru/algebra.png)       | [Preview](previews/brain-ring/en/algebra.png)       |
| Combinatorics            | 6/6   | Indigo    | [Preview](previews/brain-ring/ru/combinatorics.png) | [Preview](previews/brain-ring/en/combinatorics.png) |
| Measures and instruments | 5/6   | Parchment | [Preview](previews/brain-ring/ru/measurement.png)   | [Preview](previews/brain-ring/en/measurement.png)   |
| Mathematical language    | 5/18  | Night     | [Preview](previews/brain-ring/ru/language.png)      | [Preview](previews/brain-ring/en/language.png)      |
| Encouragement            | 0/6   | Parchment | [Preview](previews/brain-ring/ru/retry.png)         | [Preview](previews/brain-ring/en/retry.png)         |
