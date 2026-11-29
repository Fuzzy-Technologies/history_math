import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { parse } from "yaml";
import { getBrainRingFeedback, matchesShortAnswer } from "../site/assets/brain-ring-feedback.js";

const colonSource = "br-2023-09-16-q02";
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
      assert.ok(question.digest.trim(), question.id);
      const publication = bank.language === "ru" ? /^\/ru\/publications\/.+-ru\/$/ : /^\/publications\/.+-en\/$/;
      for (const { title, url } of question.links) {
        assert.ok(title.trim(), question.id);
        assert.match(url, publication, question.id);
      }
      if (question.format === "short_input") {
        assert.ok(question.answer.accepted.length > 0, question.id);
        assert.ok(question.answer.accepted.every((value) => typeof value === "string" && value.trim()), question.id);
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
});

test("the bank uses distinct explanations and scales person choices to the level", () => {
  const sizes = {beginner:4, intermediate:6, expert:8};
  for (const bank of Object.values(banks)) {
    for (const question of bank.questions) {
      const feedback = getBrainRingFeedback(bank.feedback, question, "incorrect");
      assert.ok(feedback.explanations.length, question.id);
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
