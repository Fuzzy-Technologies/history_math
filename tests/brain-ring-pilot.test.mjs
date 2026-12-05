import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {parse} from 'yaml';
import {
  answerTimes, assignPair, createGame, defaultAnswerTime, hasAnswer, initialOrder, levels, makeSchedule, moveItem, questionsPerRound,
} from '../site/assets/brain-ring-game.js';

const read = (name) => parse(readFileSync(new URL(`../site/_data/brain_ring/${name}.yaml`, import.meta.url), 'utf8'));
const banks = ['ru', 'en'].map(read);


function seeded(seed) {
  return () => {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    return seed / 2 ** 32;
  };
}

function key(question) {
  const answer = question.answer;
  switch (question.format) {
    case 'short_input': return answer.accepted[0];
    case 'single_choice':
    case 'multiple_choice': return answer.correct;
    case 'matching': return answer.pairs;
    case 'ordering': return answer.order;
  }
}

test('skipping records one mistake and each new timed question starts at the chosen limit', () => {
  for (const bank of banks) {
    for (const answerTime of answerTimes) {
      let now = 0;
      const game = createGame(bank, {mode: 'timed', difficulty: 'beginner', rounds: 1, answerTime},
        {clock: () => now, random: seeded(31)});
      const {question} = game.state();
      assert.equal(game.state().timeLeft, answerTime * 1000);
      now += 250;
      assert.ok(game.skip());
      const skipped = game.state();
      assert.equal(skipped.last.attempt, null);
      assert.equal(skipped.last.outcome, 'incorrect');
      assert.equal(skipped.last.feedback.answer, question.answer_text);
      assert.equal(skipped.points, 0);
      assert.equal(skipped.mistakes.length, 1);
      assert.equal(game.skip(), false);
      now += 15000;
      assert.ok(game.advance());
      assert.equal(game.state().timeLeft, answerTime * 1000);
      now += 100;
      assert.ok(game.submit(key(game.state().question)));
      assert.ok(game.advance());
      assert.equal(game.state().timeLeft, answerTime * 1000);
      assert.equal(game.state().points, 1);
    }
  }
  const game = createGame(banks[0], {mode: 'practice', difficulty: 'beginner', rounds: 1});
  assert.ok(game.skip());
  assert.equal(game.state().mistakes.length, 1);
  assert.equal(game.state().last.outcome, 'incorrect');
  assert.equal(game.state().timeLeft, null);
});

test('a timed round break has its own countdown and expires into one fresh question', () => {
  for (const answerTime of answerTimes) {
    let now = 0;
    const limit = answerTime * 1000;
    const game = createGame(banks[0], {mode: 'timed', rounds: 2, difficulty: 'progressive', answerTime},
      {clock: () => now, random: seeded(31)});
    for (let index = 0; index < questionsPerRound; index += 1) {
      now += 250;
      assert.ok(index < 3 ? game.submit(key(game.state().question)) : game.skip());
      if (game.state().nextStartsRound) now += limit * 2;
      assert.ok(game.advance());
    }
    const breakState = game.state();
    assert.equal(breakState.phase, 'intermission');
    assert.equal(breakState.round, 1);
    assert.equal(breakState.rounds[0].points, 3);
    assert.equal(breakState.timeLeft, limit);
    assert.equal(breakState.mistakes.length, 3);

    now += limit - 1;
    assert.equal(game.expire(), false);
    assert.equal(game.state().timeLeft, 1);
    now += 1;
    assert.equal(game.submit(key(breakState.question)), false);
    assert.equal(game.skip(), false);
    assert.equal(game.state().phase, 'intermission');
    assert.ok(game.expire());
    assert.equal(game.expire(), false);
    assert.equal(game.advance(), false);
    const next = game.state();
    assert.equal(next.phase, 'answer');
    assert.equal(next.round, 2);
    assert.equal(next.position, 1);
    assert.equal(next.timeLeft, limit);
    assert.equal(next.points, breakState.points);
    assert.deepEqual(next.mistakes, breakState.mistakes);
  }
});

test('both complete banks have five automatically scored formats and a full pool for each difficulty', () => {
  const formats = ['matching', 'multiple_choice', 'ordering', 'short_input', 'single_choice'];
  for (const {questions} of banks) {
    for (const level of levels) {
      assert.ok(questions.filter((question) => question.difficulty === level).length >= 3 * questionsPerRound);
    }
    assert.deepEqual([...new Set(questions.map((question) => question.format))].sort(), formats);
    for (const question of questions) {
      assert.ok(hasAnswer(question, key(question)), question.id);
      if (question.format === 'short_input') {
        assert.ok(question.answer.accepted.some(answer => answer.length <= 120), question.id);
      }
    }
  }
});

test('each playable source question scores through the game with its saved answer key', () => {
  for (const bank of banks) {
    for (const question of bank.questions) {
      const singleQuestionBank = {...bank, questions: [question]};
      const options = {mode: 'practice', rounds: 1, difficulty: question.difficulty};
      const game = createGame(singleQuestionBank, options, {roundSize: 1});
      assert.equal(game.submit(key(question)), true, question.id);
      assert.equal(game.state().last.outcome, 'correct', question.id);
      assert.equal(game.state().points, 1, question.id);
    }
  }
});

test('phone numbers and lock codes accept common separators in the correct digit order', () => {
  const cases = [
    ['br-2025-02-22-q01', [
      '24-361', '24 361', '24361', '2 4 3 6 1',
      '2, 4, 3, 6, 1', '2/4/3/6/1', '2-4-3-6-1', '2;4;3;6;1',
    ], '2/4/3/1/6'],
    ['br-2025-03-08-q01', ['5396', '5 3 9 6', '5-3-9-6', '5/3/9/6', '5;3;9;6', '5, 3, 9, 6'], '5369'],
  ];
  for (const bank of banks) {
    for (const [id, correct, wrong] of cases) {
      const question = bank.questions.find(({source_id}) => source_id === id);
      const singleQuestionBank = {...bank, questions: [question]};
      const options = {mode: 'practice', rounds: 1, difficulty: question.difficulty};
      for (const [value, points] of [...correct.map(value => [value, 1]), [wrong, 0]]) {
        const game = createGame(singleQuestionBank, options, {roundSize: 1});
        assert.ok(game.submit(value), `${question.id}: ${value}`);
        assert.equal(game.state().points, points, `${question.id}: ${value}`);
      }
    }
  }
});

test('conditional distractors keep their original yes or no answer key', () => {
  for (const bank of banks) {
    for (const question of bank.questions) {
      const {options, correct} = question.answer;
      const distractors = options?.filter(({id}) => id.startsWith('condition-'));
      if (!distractors?.length) continue;
      assert.ok(options.some(({text}) => /^(Да|Yes)$/.test(text)), question.id);
      assert.ok(options.some(({text}) => /^(Нет|No)$/.test(text)), question.id);
      assert.ok(distractors.every(({id}) => id !== correct), question.id);
      for (const {id} of distractors) {
        const singleQuestionBank = {...bank, questions: [question]};
        const game = createGame(singleQuestionBank, {mode: 'practice', rounds: 1, difficulty: question.difficulty}, {roundSize: 1});
        assert.ok(game.submit(id));
        assert.equal(game.state().last.outcome, 'incorrect', question.id);
      }
    }
  }
});

test('the Plato and Luzin stories are playable in both languages', () => {
  const plato = 'br-2025-04-26-q01';
  const luzin = 'br-2026-02-28-q03';
  for (const bank of banks) {
    const questions = bank.questions;
    const silentTeacher = questions.find(({source_id}) => source_id === plato);
    const continuum = questions.find(({source_id}) => source_id === luzin);
    assert.equal(silentTeacher.difficulty, 'intermediate');
    assert.equal(continuum.difficulty, 'expert');
    assert.match(silentTeacher.prompt, /по преданию|according to tradition/i);
    assert.deepEqual(silentTeacher.links, []);
    assert.match(continuum.digest, /Виленкин|Vilenkin/);
    assert.match(continuum.digest, /2005, (?:с|p)\. 86/);
  }
});

test('the schedule rotates difficulty, balances topics and formats, and varies between games', () => {
  for (const bank of banks) {
    const options = {difficulty: 'progressive', rounds: 3};
    const schedule = makeSchedule(bank.questions, options, seeded(1));
    assert.notDeepEqual(schedule, makeSchedule(bank.questions, options, seeded(22)));
    for (const [index, level] of levels.entries()) {
      const round = schedule.filter((entry) => entry.round === index + 1);
      assert.equal(round.length, 6);
      assert.ok(round.every((entry) => entry.level === level));
      assert.ok(new Set(round.map(({question}) => question.topic)).size >= 3);
      assert.ok(new Set(round.map(({question}) => question.format)).size >= 2);
    }
    assert.equal(new Set(schedule.map(({question}) => question.source_id)).size, schedule.length);
  }
});

test('a rare format can earn preference only among the next three shuffled candidates', () => {
  const options = {difficulty: 'beginner', rounds: 1};
  const common = Array.from({length: 12}, (_, index) => ({
    source_id: `common-${index}`, difficulty: 'beginner', topic: 'geometry', format: 'single_choice',
  }));
  const rare = {...common[0], source_id: 'rare', format: 'ordering'};
  const retainInputOrder = () => 0.999999;
  const late = makeSchedule([...common, rare], options, retainInputOrder);
  assert.ok(late.every(({question}) => question !== rare));
  const [first, second, ...rest] = common;
  const early = makeSchedule([first, second, rare, ...rest], options, retainInputOrder);
  assert.deepEqual(early.slice(0, 2).map(({question}) => question), [first, rare]);
});

test('expert rounds borrow at most two intermediate questions only when the expert pool is short', () => {
  for (const {questions} of banks) {
    const options = {difficulty: 'expert', rounds: 3};
    const expert = questions.filter(question => question.difficulty === 'expert');
    const intermediate = questions.filter(question => question.difficulty === 'intermediate');
    for (const count of [18, 15, 12]) {
      const schedule = makeSchedule([...expert.slice(0, count), ...intermediate], options, seeded(31));
      assert.equal(schedule.length, 18);
      assert.equal(new Set(schedule.map(({question}) => question.source_id)).size, 18);
      for (const round of [1, 2, 3]) {
        const entries = schedule.filter(entry => entry.round === round);
        assert.ok(entries.every(entry => entry.level === 'expert'));
        assert.equal(entries.filter(({question}) => question.difficulty === 'intermediate').length, (18 - count) / 3);
      }
    }
    assert.throws(() => makeSchedule([...expert.slice(0, 11), ...intermediate], options, seeded(31)), /Insufficient/);
  }
});

test('full games complete in both languages and modes for every round count and difficulty', () => {
  for (const bank of banks) {
    for (const mode of ['timed', 'practice']) {
      for (const difficulty of ['progressive', ...levels]) {
        for (const rounds of [1, 2, 3]) {
          let elapsed = 0;
          const seen = new Set();
          const game = createGame(bank, {mode, difficulty, rounds}, {
            clock: () => elapsed,
            random: seeded(5071),
          });
          const total = rounds * 6;
          for (let n = 0; n < total; n += 1) {
            const {question, timeLeft, level, phase} = game.state();
            assert.equal(phase, 'answer');
            assert.equal(level, difficulty === 'progressive' ? levels[Math.floor(n / 6)] : difficulty);
            assert.ok(!seen.has(question.source_id));
            seen.add(question.source_id);
            assert.equal(game.advance(), false);
            if (mode === 'timed') {
              assert.equal(timeLeft, defaultAnswerTime * 1000);
            } else {
              assert.equal(timeLeft, null);
              elapsed += 300000;
              assert.equal(game.expire(), false);
            }

            if (mode === 'timed' && n === 0) {
              elapsed += timeLeft;
              assert.equal(game.submit(key(question)), false);
              assert.equal(game.state().last.outcome, 'timeout');
              assert.equal(game.state().last.feedback.answer, question.answer_text);
            } else {
              assert.equal(game.submit(key(question)), true);
              assert.equal(game.submit(key(question)), false);
              assert.equal(game.state().last.feedback.points, 1);
            }

            assert.equal(game.state().timeLeft, null);
            assert.equal(game.state().index, n);
            assert.equal(game.advance(), true);
            if ((n + 1) % questionsPerRound === 0 && n + 1 < total) {
              const pause = game.state();
              assert.equal(pause.phase, 'intermission');
              assert.equal(pause.index, n);
              if (mode === 'practice') {
                assert.equal(pause.timeLeft, null);
                elapsed += 300000;
                assert.equal(game.expire(), false);
                assert.equal(game.state().phase, 'intermission');
              }
              assert.ok(game.advance());
            }
          }
          const result = game.state();
          assert.equal(result.phase, 'complete');
          assert.equal(result.points, total - (mode === 'timed' ? 1 : 0));
          assert.equal(result.mistakes.length, mode === 'timed' ? 1 : 0);
          assert.equal(game.advance(), false);
        }
      }
    }
  }
});

test('incomplete answers do not use the attempt, and mistakes keep the submitted answer', () => {
  for (const bank of banks) {
    const game = createGame(bank, {mode: 'practice', difficulty: 'intermediate', rounds: 1}, {
      random: seeded(12),
    });

    while (game.state().phase !== 'complete') {
      const {question} = game.state();
      const answer = question.answer;
      assert.equal(game.submit(''), false);
      if (question.format === 'matching') {
        const [first, second] = answer.left;
        const pairs = {...answer.pairs, [first.id]:answer.pairs[second.id], [second.id]:answer.pairs[first.id]};
        assert.equal(game.submit(pairs), true);
        assert.deepEqual(game.state().last.attempt, pairs);
      } else if (question.format === 'short_input') {
        assert.equal(game.submit('unmatched input'), true);
      } else if (question.format === 'ordering') {
        assert.equal(game.submit(moveItem(answer.order, 0, 1)), true);
      } else if (question.format === 'single_choice') {
        game.submit(answer.options.find(({id}) => id !== answer.correct).id);
      } else {
        game.submit([answer.options.find(({id}) => !answer.correct.includes(id)).id]);
      }
      assert.equal(game.state().last.outcome, 'incorrect');
      assert.equal(game.state().last.feedback.points, 0);
      assert.equal(game.state().last.feedback.answer, question.answer_text);
      assert.equal(game.advance(), true);
    }

    assert.equal(game.state().mistakes.length, 6);
    assert.equal(game.state().points, 0);
  }
});

test('tapping pairs and moving order items preserves unique choices', () => {
  assert.deepEqual(assignPair({a: '1'}, 'b', '1'), {b: '1'});
  assert.deepEqual(assignPair({b: '1'}, 'b', '1'), {});
  assert.deepEqual(assignPair({b: '1'}, 'a', '2'), {a: '2', b: '1'});
  const items = [{id: 'a'}, {id: 'b'}, {id: 'c'}];
  assert.notDeepEqual(initialOrder(items, ['a','b','c'], () => .999), ['a','b','c']);
  assert.deepEqual(moveItem(['a','b','c'], 1, -1), ['b','a','c']);
  assert.deepEqual(moveItem(['a','b','c'], 0, -1), ['a','b','c']);
});

test('a submitted answer uses one attempt and a late answer records a timeout', () => {
  const options = {mode: 'timed', difficulty: 'beginner', rounds: 1};
  let elapsed = 0;
  const game = createGame(banks[0], options, {clock: () => elapsed});
  elapsed = 1600;
  const answer = key(game.state().question);
  assert.equal(game.submit(answer), true);
  assert.equal(game.state().last.feedback.points, 1);
  assert.equal(game.state().last.timeLeft, game.state().timeLimit - elapsed);
  assert.equal(game.submit(answer), false);
  game.advance();
  elapsed += game.state().timeLimit;
  assert.equal(game.submit(key(game.state().question)), false);
  assert.equal(game.state().last.outcome, 'timeout');
});
