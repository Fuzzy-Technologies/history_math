import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { parse } from "yaml";
import { getBrainRingFeedback, matchesShortAnswer, normalizeShortAnswer } from "../site/assets/brain-ring-feedback.js";

const colonSource = "br-2023-09-16-q02";
const platoSource = "br-2025-04-26-q01";
const banks = Object.fromEntries(["ru", "en"].map((language) => {
  const file = new URL(`../site/_data/brain_ring/${language}.yaml`, import.meta.url);
  return [language, parse(readFileSync(file, "utf8"))];
}));

test("short input accepts the colon and phrases without regard to case or spacing", () => {
  const russian = banks.ru.questions.find(({ source_id }) => source_id === colonSource);
  const english = banks.en.questions.find(({ source_id }) => source_id === colonSource);
  for (const value of ["   ДВОЕТОЧИЕ  ", "в двоеточии", " :", "В\t:", "НЕ ПОСТАВИЛ  ДВОЕТОЧИЕ\nГДЕ НУЖНО",
    "после двадцать пропущено двоеточие", "забыл поставить двоеточие после слова «двадцать»"]) {
    assert.ok(matchesShortAnswer(value, russian.answer.accepted), value);
  }
  for (const value of [":", "   A COLON ", "HE FORGOT  THE COLON AFTER TWENTY"]) {
    assert.ok(matchesShortAnswer(value, english.answer.accepted), value);
  }
  for (const value of ["", "  ", ";", "запятая", "двоеточие уже стоит", "colon is present"]) {
    assert.equal(matchesShortAnswer(value, russian.answer.accepted), false, value);
    assert.equal(matchesShortAnswer(value, english.answer.accepted), false, value);
  }
  assert.equal(matchesShortAnswer("n", ["n!"]), false);
});

test("all outcomes share the explanation and the publication in the edition language", () => {
  const source = "br-2023-09-02-q02";
  for (const bank of Object.values(banks)) {
    const question = bank.questions.find(({ source_id }) => source_id === source);
    assert.ok(question.links.length > 0);
    const right = getBrainRingFeedback(bank.feedback, question, "correct");
    assert.equal(right.points, 1);
    assert.equal(right.answer, null);
    for (const outcome of ["incorrect", "timeout"]) {
      const result = getBrainRingFeedback(bank.feedback, question, outcome);
      assert.equal(result.points, 0);
      assert.equal(result.answer, question.answer_text);
      assert.deepEqual(result.explanations, right.explanations);
      assert.deepEqual(result.links, right.links);
    }
    assert.throws(() => getBrainRingFeedback(bank.feedback, question, "unknown"), RangeError);
  }
});

test("questions have unique source IDs, explanations and correctly localized publication paths", () => {
  const ids = new Set(banks.ru.questions.map(({ source_id }) => source_id));
  for (const bank of Object.values(banks)) {
    const ownIds = new Set();
    for (const question of bank.questions) {
      assert.ok(ids.has(question.source_id), question.id);
      assert.ok(!ownIds.has(question.source_id), question.id);
      assert.ok(question.source_ids.includes(question.source_id), question.id);
      ownIds.add(question.source_id);
      assert.match(question.review_label, /^\S+(?: \S+){0,2}$/u, question.id);
      assert.equal(Boolean(question.digest.trim()), question.source_id !== platoSource, question.id);
      const publication = bank.language === "ru" ? /^\/ru\/publications\/.+-ru\/$/ : /^\/publications\/.+-en\/$/;
      for (const { title, url } of question.links) {
        assert.ok(title.trim(), question.id);
        assert.match(url, publication, question.id);
      }
      if (question.format === "short_input") {
        assert.ok(question.answer.accepted.length > 0, question.id);
        assert.ok(question.answer.accepted.every((value) => typeof value === "string" && value.trim()), question.id);
        assert.ok(matchesShortAnswer(question.answer_text, question.answer.accepted, question.answer.input), question.id);
      }
    }
  }
});

test("formula input accepts keyboard notation without erasing mathematical distinctions", () => {
  const hanoi = ["2ⁿ − 1"];
  for (const value of ["2^n - 1", " 2 ^ N  — 1 ", "2**n–1", "2^( n ) - 1"]) {
    assert.ok(matchesShortAnswer(value, hanoi, "formula"), value);
  }
  for (const value of ["2n - 1", "2^(n-1)", "2^n + 1", "2^m - 1"]) {
    assert.equal(matchesShortAnswer(value, hanoi, "formula"), false, value);
  }
  assert.ok(matchesShortAnswer("101 — 10^2 = 1", ["101 − 10² = 1"], "formula"));
  assert.equal(matchesShortAnswer("101-102=1", ["101 − 10² = 1"], "formula"), false);
});

test("decimal and quantity input accepts optional compatible units", () => {
  for (const value of ["4.6", "4,6", "4,6 КМЧ", " 4.6  km / h ", "4.60 километра в час"]) {
    assert.ok(matchesShortAnswer(value, ["4,6 км/ч"], "speed"), value);
  }
  assert.equal(matchesShortAnswer("4,6 м/с", ["4,6 км/ч"], "speed"), false);
  assert.ok(matchesShortAnswer("5км", ["5 км"], "quantity"));
  assert.equal(matchesShortAnswer("5 м", ["5 км"], "quantity"), false);
  assert.ok(matchesShortAnswer("2 centimetres", ["2 см"], "quantity"));
  assert.ok(matchesShortAnswer("10 MIN.", ["10 минут"], "quantity"));
  assert.ok(matchesShortAnswer("7.50 degrees", ["7,5°"], "quantity"));
  assert.ok(matchesShortAnswer("5000 metres", ["5 км", "5000 м"], "quantity"));
  assert.ok(matchesShortAnswer("5\u202f000 metres", ["5 км", "5000 м"], "quantity"));
  assert.equal(matchesShortAnswer("5000", ["5 км", "5000 м"], "quantity"), false);
  assert.equal(matchesShortAnswer("7.50000000000000001°", ["7.5°"], "quantity"), false);
  assert.equal(matchesShortAnswer("125 m", ["125%"], "percent"), false);
});

test("short inputs accept equivalent notation without guessing words or accepting nearby values", () => {
  for (const response of ["1/6", " 6 / 36 ", "⅙", "2⁄12"]) {
    assert.ok(matchesShortAnswer(response, ["1/6"], "fraction"), response);
  }
  for (const response of ["1/5", "0/0", "1/0", "1 6", "16.7%"]) {
    assert.equal(matchesShortAnswer(response, ["1/6"], "fraction"), false, response);
  }
  assert.ok(matchesShortAnswer("5\u202f050", ["5050"]));
  assert.equal(matchesShortAnswer("50 50", ["5050"]), false);
  assert.ok(matchesShortAnswer("ПЕТР.", ["Пётр"]));
  assert.ok(matchesShortAnswer("ARCHIMEDES’ SCREW", ["Archimedes' screw"]));
  assert.equal(matchesShortAnswer("кватернионометр", ["кватернион"]), false);
});

test("editorial fixes accept intended variants and reject answers to a different question", () => {
  const cases = [
    ["ru", "br-2024-09-28-q02", ["Без формул", "ФОРМУЛ."], ["без чисел"]],
    ["en", "br-2024-09-28-q02", ["Without formulae", "No formulas."], ["no equations"]],
    ["ru", "br-2023-09-16-q01", ["11", "одиннадцать"], ["4", "12"]],
    ["en", "br-2024-01-13-q01", ["The first fly", "FIRST."], ["the second fly"]],
    ["en", "br-2024-02-24-q03", ["a litre", "1 L"], ["1"]],
    ["ru", "br-2024-02-03-q02", ["79479479", "947947"], ["47947947"]],
  ];
  for (const [language, id, correct, incorrect] of cases) {
    const question = banks[language].questions.find(({source_id}) => source_id === id);
    const match = (value) => matchesShortAnswer(value, question.answer.accepted, question.answer.input);
    for (const value of correct) assert.ok(match(value), `${id}: ${value}`);
    for (const value of incorrect) assert.equal(match(value), false, `${id}: ${value}`);
  }
});

test("the owl verse accepts pi and listed approximations in either edition", () => {
  for (const bank of Object.values(banks)) {
    const question = bank.questions.find(({source_id}) => source_id === "br-2025-05-24-q03");
    const {accepted, input} = question.answer;
    for (const value of ["π", "пи", " PI ", "22 / 7", "44⁄14", "3,14", "3.1400", "3,142857"]) {
      assert.ok(matchesShortAnswer(value, accepted, input), `${bank.language}: ${value}`);
    }
    for (const value of ["e", "7/22", "22/0", "3", "3.15", "3.14 m"]) {
      assert.equal(matchesShortAnswer(value, accepted, input), false, value);
    }
  }
});

test("the integer equation accepts both positive solutions and the cube vertex has exactly three edges", () => {
  for (const bank of Object.values(banks)) {
    const equation = bank.questions.find(({source_id}) => source_id === "br-2023-12-30-q02");
    for (const answer of ["1, 4, 7", "2, 1, 9", "(2,1,9)", "2 1 9"]) {
      assert.ok(matchesShortAnswer(answer, equation.answer.accepted), answer);
    }
    assert.equal(matchesShortAnswer("1, 2, 3", equation.answer.accepted), false);
    const vertex = bank.questions.find(({source_id}) => source_id === "br-2026-06-27-q03");
    assert.ok(matchesShortAnswer("3", vertex.answer.accepted));
    assert.equal(matchesShortAnswer("2", vertex.answer.accepted), false);
  }
});

test("spelling tolerance accepts small typos for selected terms and requires the whole answer", () => {
  const en = banks.en.questions.find(({source_id}) => source_id === "br-2025-11-22-q03").answer;
  for (const value of ["russian abacus", "RU abacus", "rusian abacus", "The Russain abacus", "Russian abacuss",
    "A RUSSIAN  ABACUS!", "schoti"]) {
    assert.ok(matchesShortAnswer(value, en.accepted, en.input), value);
  }
  for (const value of ["Chinese abacus", "Russian calculator", "not a Russian abacus", "RU", "1 abacus", "Rusian abacuss"]) {
    assert.equal(matchesShortAnswer(value, en.accepted, en.input), false, value);
  }
  const ru = banks.ru.questions.find(({source_id}) => source_id === "br-2025-11-22-q03").answer;
  assert.ok(matchesShortAnswer("Руские счеты", ru.accepted, ru.input));
  assert.equal(matchesShortAnswer("Китайские счёты", ru.accepted, ru.input), false);
  assert.equal(matchesShortAnswer("rusian abacus", en.accepted), false);
});

test("both editions accept Fibonacci by itself and a missing doubled consonant", () => {
  const sourceIds = ["br-2025-01-25-q03", "br-2025-10-18-q03", "br-2026-11-21-q01"];
  const cases = {
    ru: [["Фибоначчи", "фибоначчи", "ФИБОНАЧИ", "последовательность Фибоначи"], ["Люка", "ряд", "Фибоначчи и Люка"]],
    en: [["Fibonacci", "fibonacci", "FIBONACI", "the Fibonaci sequence"], ["Lucas", "sequence", "Fibonacci and Lucas"]],
  };
  for (const [language, [correct, incorrect]] of Object.entries(cases)) {
    for (const sourceId of sourceIds) {
      const {accepted, input} = banks[language].questions.find(({source_id}) => source_id === sourceId).answer;
      for (const value of correct) assert.ok(matchesShortAnswer(value, accepted, input), `${sourceId}: ${value}`);
      for (const value of incorrect) assert.equal(matchesShortAnswer(value, accepted, input), false, value);
    }
  }
});

test("accepted short answers keep the terms that distinguish the result", () => {
  const cases = [
    ["ru", "br-2024-06-15-q02", "арифметическая", "прогрессия"],
    ["en", "br-2024-06-15-q02", "arithmetic", "progression"],
    ["ru", "br-2025-05-31-q01", "факториал", "восклицание"],
    ["ru", "br-2026-07-25-q02", "окружность", "круг"],
    ["en", "br-2026-07-25-q02", "circle", "disk"],
    ["ru", "br-2026-06-27-q01", "Мёбиуса", "поверхность"],
    ["en", "br-2026-06-27-q01", "Möbius", "strip"],
    ["ru", "br-2026-03-07-q03", "109", "110"],
    ["en", "br-2026-01-17-q03", "-2.8%", "+2.8%"],
  ];
  for (const [language, sourceId, correct, incorrect] of cases) {
    const {accepted, input} = banks[language].questions.find(({source_id}) => source_id === sourceId).answer;
    assert.ok(matchesShortAnswer(correct, accepted, input), correct);
    assert.equal(matchesShortAnswer(incorrect, accepted, input), false, incorrect);
  }
});

test("the three family roles match in any order with punctuation and whitespace", () => {
  const roles = {ru: ["дед", "отец", "сын"], en: ["grandfather", "father", "son"]};
  const extra = {ru: "мать", en: "mother"};
  const orders = [[0, 1, 2], [0, 2, 1], [1, 0, 2], [1, 2, 0], [2, 0, 1], [2, 1, 0]];
  for (const [language, words] of Object.entries(roles)) {
    const {accepted, input} = banks[language].questions.find(({source_id}) => source_id === "br-2026-08-22-q02").answer;
    for (const order of orders) {
      for (const separator of [",", ", ", ";", ".", " , ", " ".repeat(150), " "]) {
        const answer = order.map(index => words[index]).join(separator).toUpperCase();
        assert.ok(matchesShortAnswer(answer, accepted, input), `${language}: ${answer}`);
      }
    }
    for (const wrong of [[...words, extra[language]], [...words, words[0]], words.slice(0, 2)]) {
      assert.equal(matchesShortAnswer(wrong.join(","), accepted, input), false, wrong.join(","));
    }
  }
});

test("word separators are flexible while ordered answers and notation keep their meaning", () => {
  const cases = [
    ["ru", "br-2024-02-17-q02", "локоть,фут;дюйм", "дюйм фут локоть"],
    ["en", "br-2024-02-17-q02", "cubit.foot;inch", "inch foot cubit"],
    ["ru", "br-2026-11-28-q03", "гамильтона,пути", "эйлеров путь"],
    ["ru", "br-2026-11-28-q03", "гамильтонов;путь", "гамильтонов граф"],
    ["en", "br-2026-11-28-q03", "Hamiltonian.path", "Eulerian path"],
    ["en", "br-2026-08-22-q02", "grandfather, father, and son", "grandfather father son mother"],
    ["ru", "br-2026-06-27-q02", "путь;Эйлера", "путь Гамильтона"],
    ["ru", "br-2025-01-25-q03", "Последовательность;Фибоначи", "последовательность Люка"],
    ["ru", colonSource, ":", "в"],
    ["ru", "br-2025-05-31-q01", "n!", "n"],
  ];
  for (const [language, id, correct, incorrect] of cases) {
    const {accepted, input} = banks[language].questions.find(({source_id}) => source_id === id).answer;
    assert.ok(matchesShortAnswer(correct, accepted, input), `${id}: ${correct}`);
    assert.equal(matchesShortAnswer(incorrect, accepted, input), false, `${id}: ${incorrect}`);
  }
});

test("selected quantities and fractions accept written-out values", () => {
  const cases = [
    ["ru", "br-2023-09-16-q03", "четыре целых шесть десятых километра в час"],
    ["en", "br-2023-09-16-q03", "four point six kilometers per hour"],
    ["ru", "br-2026-07-11-q03", "семь с половиной градусов"],
    ["en", "br-2026-07-11-q03", "seven and a half degrees"],
    ["ru", "br-2026-10-17-q03", "одна шестая"],
    ["en", "br-2026-10-17-q03", "one-sixth"],
    ["ru", "br-2026-11-14-q02", "пять тысяч пятьдесят"],
    ["en", "br-2026-11-14-q02", "five thousand and fifty"],
  ];
  for (const [language, id, value] of cases) {
    const {accepted, input} = banks[language].questions.find(({source_id}) => source_id === id).answer;
    assert.ok(matchesShortAnswer(value, accepted, input), value);
  }
});

test("choice labels and structured keys are well-formed throughout both editorial banks", () => {
  function ids(items, questionId) {
    assert.ok(items.length >= 2, questionId);
    const keys = new Set(items.map(({id}) => id));
    assert.equal(keys.size, items.length, questionId);
    const labels = new Set(items.map(({text}) => normalizeShortAnswer(text)));
    assert.ok(!labels.has(""), questionId);
    assert.equal(labels.size, items.length, questionId);
    return keys;
  }
  for (const bank of Object.values(banks)) {
    for (const {id, topic, prompt, format, answer} of bank.questions) {
      assert.ok(bank.topics[topic] && prompt.trim(), id);
      if (format === "single_choice") assert.ok(ids(answer.options, id).has(answer.correct), id);
      if (format === "multiple_choice") {
        const options = ids(answer.options, id);
        assert.ok(answer.correct.length >= 2, id);
        assert.equal(new Set(answer.correct).size, answer.correct.length, id);
        assert.ok(answer.correct.every((key) => options.has(key)), id);
      }
      if (format === "matching") {
        const left = ids(answer.left, id);
        const right = ids(answer.right, id);
        assert.deepEqual(new Set(Object.keys(answer.pairs)), left, id);
        assert.deepEqual(new Set(Object.values(answer.pairs)), right, id);
        assert.equal(left.size, right.size, id);
      }
      if (format === "ordering") {
        const items = ids(answer.items, id);
        assert.equal(answer.order.length, items.size, id);
        assert.deepEqual(new Set(answer.order), items, id);
      }
    }
  }
});
test("the bank uses distinct explanations and scales person choices to the level", () => {
  const sizes = {beginner:4, intermediate:6, expert:8};
  for (const bank of Object.values(banks)) {
    for (const question of bank.questions) {
      const feedback = getBrainRingFeedback(bank.feedback, question, "incorrect");
      assert.equal(Boolean(feedback.explanations.length), question.source_id !== platoSource, question.id);
      if (["person", "worked_answer"].includes(question.choice_kind)) {
        assert.equal(question.answer.options.length, sizes[question.difficulty], question.id);
        assert.ok(question.answer.options.some(({id, text}) => id === question.answer.correct && text === question.answer_text));
      }
    }
  }
  const compass = banks.ru.questions.find(({source_id}) => source_id === "br-2025-06-14-q02");
  const result = getBrainRingFeedback(banks.ru.feedback, compass, "incorrect");
  assert.equal(result.answer, "Нет");
  assert.equal(result.explanations.length, 1);
  assert.match(result.explanations[0], /Гаусса/);
});

test("unordered integer pairs accept common separators and require both values", () => {
  const pairs = [
    ["br-2026-07-18-q02", 2, 3], ["br-2025-02-02-q03", 13, 14],
    ["br-2026-04-25-q03", 2, 6], ["br-2023-09-09-q03", 10, 5],
  ];
  for (const bank of Object.values(banks)) {
    for (const [source, a, b] of pairs) {
      const {answer} = bank.questions.find(q => q.source_id === source);
      const match = value => matchesShortAnswer(value, answer.accepted, answer.input);
      for (const sep of [" ", ",", ", ", "; ", " и ", " and "]) {
        assert.ok(match(a + sep + b));
        assert.ok(match(b + sep + a));
      }
      for (const value of [String(a), String(a) + b, a + "/" + b, a + " " + a, a + " " + b + " 1"]) {
        assert.equal(match(value), false, value);
      }
      if (source === "br-2023-09-09-q03") assert.ok(match("10+5"));
      else assert.equal(match(a + "+" + b), false);
    }
  }
  assert.equal(matchesShortAnswer("3 2", ["2, 3"]), false);
});
